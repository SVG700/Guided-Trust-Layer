"""Bank / admin dashboard API, plus the simulated payment provider (PSP) webhook."""
from collections import Counter

import re

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session as DB

from .. import audit, config
from ..audit import verify_chain
from ..db import get_db
from ..models import AuditEvent, CaseFile, Check, Issuer, Merchant, Payment, PlaceReport, User, now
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
    rows = db.query(Check).order_by(Check.created_at.desc()).limit(max(1, min(limit, 500))).all()
    paid = {p.check_id: p for p in db.query(Payment).filter(Payment.check_id.in_([c.id for c in rows]))}
    return {"checks": [{"id": c.id, "at": c.created_at.isoformat() + "Z", "vpa": c.parsed["pa"],
                        "payee": c.payee.get("display_name"), "pn": c.parsed.get("pn"), "merchant_id": c.payee.get("merchant_id"), "state": c.signal["state"], "rule": c.signal["rule_id"],
                        "reasons": c.signal["reasons"], "amount_paise": c.amount_paise,
                        "payment": (p := paid.get(c.id)) and {"id": p.id, "psp_status": p.psp_status,
                                                               "recon_status": p.recon_status, "override": p.user_override}}
                       for c in rows]}


# Shop files: the bank tracks shops, not single payments. The console groups checks by shop (merchant id, or the
# UPI ID when the payee is not registered); this table holds only each file's owner, status and note.
FILE_STATUS = ("open", "watching", "escalated", "cleared")
TEAMS = ("Risk desk", "Disputes team", "Branch operations")


def staff(db: DB) -> list[str]:
    return [u.display_name for u in db.query(User).filter_by(role="bank").order_by(User.display_name)] + list(TEAMS)


def _file(f: CaseFile) -> dict:
    return {"owner": f.owner, "status": f.status, "note": f.note, "updated_by": f.updated_by,
            "updated_at": f.updated_at.isoformat() + "Z"}


@router.get("/bank/files")
def files(user: User = Depends(bank_only), db: DB = Depends(get_db)):
    return {"files": {f.key: _file(f) for f in db.query(CaseFile)}, "staff": staff(db), "statuses": FILE_STATUS}


class FileIn(Strict):
    owner: str | None = Field(None, max_length=120)
    status: str = Field(pattern="^(open|watching|escalated|cleared)$")
    note: str = Field("", max_length=500)


@router.post("/bank/files/{key}")
def update_file(key: str, req: FileIn, user: User = Depends(bank_only), db: DB = Depends(get_db)):
    if not (db.get(Merchant, key) or (key.startswith("vpa:") and re.match(intel.VPA, key[4:]))):
        raise HTTPException(404, "no such shop")
    if req.owner is not None and req.owner not in staff(db):
        raise HTTPException(422, "owner must be a bank team member")
    f = db.get(CaseFile, key) or CaseFile(key=key, updated_by=user.id)
    before = {"owner": f.owner, "status": f.status, "note": f.note}
    f.owner, f.status, f.note, f.updated_by, f.updated_at = req.owner, req.status, req.note.strip(), user.display_name, now()
    db.add(f)
    audit.record(db, user.id, "file.updated", key, {"before": before, "after": {"owner": f.owner, "status": f.status, "note": f.note}})
    db.commit()
    return _file(f)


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
    rows = db.query(AuditEvent).order_by(AuditEvent.seq.desc()).limit(max(1, min(limit, 1000))).all()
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
    amount_paise: int | None = Field(None, gt=0, le=10_000_000_00)
    vpa: str | None = Field(None, max_length=320)  # override to demo a MISMATCH


@router.post("/psp/simulate")
def simulate(req: SimulateIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """Stands in for the PSP: signs an event with the mock PSP key and delivers it to our own webhook."""
    if not config.DEMO_PSP and not (user and user.role == "bank"):  # it mints provider-signed "paid" events
        raise HTTPException(403, "DEMO_PSP_OFF: only bank staff can drive the simulated gateway on this server")
    p = db.get(Payment, req.payment_id) or _404()
    ev = payments.ingest(db, payments.simulate(p, req.kind, req.amount_paise, req.vpa))
    db.commit()
    return {"event_id": ev.event_id, "type": ev.type, "recon_status": ev.recon_status, "utr": ev.utr,
            "psp_status": p.psp_status, "simulated": True}


class PspEventIn(BaseModel):
    # strict: the signature covers the values exactly as sent, so nothing is coerced; unknown fields are refused
    model_config = ConfigDict(extra="forbid", strict=True)
    event_id: str = Field(min_length=1, max_length=64)
    type: Literal["pending", "success", "failure", "reversal"]
    tr: str = Field(max_length=40)
    vpa: str = Field(max_length=320)
    amount_paise: int = Field(ge=0, le=10_000_000_00)
    currency: str = Field(max_length=3)
    utr: str = Field(max_length=24)
    occurred_at: str | None = Field(None, max_length=40)
    sandbox: bool | None = None
    source: str | None = Field(None, max_length=40)


class WebhookIn(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    event: PspEventIn
    sig: str = Field("", max_length=200)  # unsigned events are kept as evidence, never trusted
    key_id: str | None = Field(None, max_length=40)


@router.post("/psp/webhook")
def webhook(body: WebhookIn, db: DB = Depends(get_db)):
    ev = payments.ingest(db, body.model_dump(exclude_unset=True))  # exactly the fields sent: what the PSP signed
    db.commit()
    return {"event_id": ev.event_id, "recon_status": ev.recon_status, "sig_valid": ev.sig_valid}


def _404():
    raise HTTPException(404, "not found")
