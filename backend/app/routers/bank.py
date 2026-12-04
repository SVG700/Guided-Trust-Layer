"""Bank / admin dashboard API, plus the simulated payment provider (PSP) webhook."""
from collections import Counter

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import Field
from sqlalchemy.orm import Session as DB

from .. import audit
from ..audit import verify_chain
from ..db import get_db
from ..models import AuditEvent, Check, Issuer, Merchant, Payment, PlaceReport, User
from ..schemas import Strict, signed
from ..security import current_user, require
from ..services import evidence, payments
from ..services.registry import issuer_summary

from . import intel

router = APIRouter(prefix="/api")
bank_only = require("bank")


@router.get("/bank/overview")
def overview(user: User = Depends(bank_only), db: DB = Depends(get_db)):
    checks, pays = db.query(Check).all(), db.query(Payment).all()
    ok, broken_at = verify_chain(db)
    return {"checks_by_state": Counter(c.signal["state"] for c in checks),
            "checks_by_rule": Counter(c.signal["rule_id"] for c in checks),
            "payments_by_recon": Counter(p.recon_status or "AWAITING" for p in pays),
            "overrides": sum(p.user_override for p in pays),
            "approved_after_warning_value_paise": sum(p.amount_paise for p in pays if p.user_override),
            "open_place_reports": db.query(PlaceReport).filter_by(status="open").count(),
            "issuers": db.query(Issuer).count(), "merchants": db.query(Merchant).count(),
            "audit_chain_intact": ok, "audit_broken_at": broken_at, "simulated": True}


@router.get("/bank/checks")
def list_checks(user: User = Depends(bank_only), db: DB = Depends(get_db), limit: int = 100):
    rows = db.query(Check).order_by(Check.created_at.desc()).limit(min(limit, 500)).all()
    paid = {p.check_id: p for p in db.query(Payment).filter(Payment.check_id.in_([c.id for c in rows]))}
    return {"checks": [{"id": c.id, "at": c.created_at.isoformat() + "Z", "vpa": c.parsed["pa"],
                        "payee": c.payee.get("display_name"), "merchant_id": c.payee.get("merchant_id"), "state": c.signal["state"], "rule": c.signal["rule_id"],
                        "reasons": c.signal["reasons"], "amount_paise": c.amount_paise,
                        "payment": (p := paid.get(c.id)) and {"id": p.id, "psp_status": p.psp_status,
                                                               "recon_status": p.recon_status, "override": p.user_override}}
                       for c in rows]}


@router.get("/bank/issuers")
def issuers(user: User = Depends(bank_only), db: DB = Depends(get_db)):
    return {"issuers": [issuer_summary(i) | {"created_at": i.created_at.isoformat() + "Z",
                                              "merchants": db.query(Merchant).filter_by(issuer_id=i.id).count()}
                        for i in db.query(Issuer).order_by(Issuer.created_at)]}


@router.get("/bank/merchants")
def merchants(user: User = Depends(bank_only), db: DB = Depends(get_db)):
    return {"merchants": [{"id": m.id, "display_name": m.display_name, "category": m.category, "partner_flag": m.partner_flag,
                           "issuer": m.issuer.name if m.issuer else None, "vpas": [d.vpa for d in m.destinations if d.status == "active"]}
                          for m in db.query(Merchant).order_by(Merchant.display_name)]}


class AccreditIn(Strict):
    accredited: bool


@router.post("/bank/issuers/{issuer_id}/accreditation")
def accredit(issuer_id: str, req: AccreditIn, user: User = Depends(bank_only), db: DB = Depends(get_db)):
    """Suspending an issuer makes every credential it signed count as stale, instantly."""
    i = db.get(Issuer, issuer_id) or _404()
    i.accredited = req.accredited
    audit.record(db, user.id, "issuer.accredited" if req.accredited else "issuer.suspended", i.id)
    db.commit()
    return issuer_summary(i)


class FlagIn(Strict):
    flagged: bool
    reason: str = Field(max_length=200)


@router.post("/bank/merchants/{merchant_id}/flag")
def flag(merchant_id: str, req: FlagIn, user: User = Depends(bank_only), db: DB = Depends(get_db)):
    m = db.get(Merchant, merchant_id) or _404()
    m.partner_flag = req.flagged
    audit.record(db, user.id, "merchant.flagged" if req.flagged else "merchant.unflagged", m.id, {"reason": req.reason})
    db.commit()
    return {"id": m.id, "partner_flag": m.partner_flag}


@router.get("/bank/audit")
def audit_log(user: User = Depends(bank_only), db: DB = Depends(get_db), limit: int = 200):
    ok, broken_at = verify_chain(db)
    rows = db.query(AuditEvent).order_by(AuditEvent.seq.desc()).limit(min(limit, 1000)).all()
    return {"intact": ok, "broken_at": broken_at,
            "events": [{"seq": a.seq, "at": a.at.isoformat() + "Z", "actor": a.actor, "action": a.action,
                        "object_id": a.object_id, "detail": a.detail, "hash": a.hash} for a in rows]}


def _evidence_allowed(c: Check, user: User | None):
    # Bank staff see all; a signed-in customer sees their own; anonymous checks are reachable by their unguessable id.
    if c.user_id and not (user and (user.role == "bank" or user.id == c.user_id)):
        raise HTTPException(403, "not allowed")


@router.get("/evidence/{check_id}.html", response_class=HTMLResponse)
def get_evidence_html(check_id: str, k: str | None = None, db: DB = Depends(get_db),
                      user: User | None = Depends(current_user)):
    c = db.get(Check, check_id) or _404()
    if not (k and intel.qr_key_ok(c.id, k)):  # the branch QR carries a server-signed key, so staff need no login
        _evidence_allowed(c, user)
    body = signed(evidence.build(db, c))
    return evidence.as_html(body["result"], body["sig"])


@router.get("/evidence/{check_id}")
def get_evidence(check_id: str, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    c = db.get(Check, check_id) or _404()
    _evidence_allowed(c, user)
    return signed(evidence.build(db, c))


# --- Simulated payment provider -------------------------------------------------------------

class SimulateIn(Strict):
    payment_id: str = Field(max_length=40)
    kind: str = Field(pattern="^(pending|success|failure|reversal)$")
    amount_paise: int | None = Field(None, gt=0)
    vpa: str | None = Field(None, max_length=320)  # override to demo a MISMATCH


@router.post("/psp/simulate")
def simulate(req: SimulateIn, db: DB = Depends(get_db)):
    """Stands in for the PSP: signs an event with the mock PSP key and delivers it to our own webhook."""
    p = db.get(Payment, req.payment_id) or _404()
    ev = payments.ingest(db, payments.simulate(p, req.kind, req.amount_paise, req.vpa))
    db.commit()
    return {"event_id": ev.event_id, "type": ev.type, "recon_status": ev.recon_status, "utr": ev.utr,
            "psp_status": p.psp_status, "simulated": True}


@router.post("/psp/webhook")
def webhook(body: dict, db: DB = Depends(get_db)):
    ev = payments.ingest(db, body)
    db.commit()
    return {"event_id": ev.event_id, "recon_status": ev.recon_status, "sig_valid": ev.sig_valid}


def _404():
    raise HTTPException(404, "not found")
