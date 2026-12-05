"""Bank intelligence desk: risk feeds in (MuleHunter-style), privacy-safe signals out (DPIP-style), AI case notes,
an ONDC-format search over the verified-shop registry, and the branch hand-off QR. SIMULATED integrations."""
import hashlib
import json
import io
import os
import re
from collections import Counter
from datetime import timedelta
from urllib.parse import quote

import qrcode
from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import Response
from pydantic import Field
from sqlalchemy.orm import Session as DB

from .. import audit
from ..db import get_db
from ..config import ROOT
from ..models import CallLock, Check, Credential, Destination, Issuer, Payment, PlaceReport, RiskFlag, User, now
from ..schemas import Strict, signed
from ..security import current_user, require
from ..services import casenote, evidence, issuance
from ..services.registry import directory, latest_credential
from ..signing import load_or_create, public_b64, sign, verify

router = APIRouter(prefix="/api")
bank_only = require("bank")
PUBLIC_URL = (os.getenv("GTL_PUBLIC_URL") or "").rstrip("/")  # QR host; else the request's own host
VPA = r"^[a-z0-9._-]{2,256}@[a-z][a-z0-9.-]{1,63}$"


def flagged(db: DB, vpa: str) -> RiskFlag | None:
    return db.query(RiskFlag).filter_by(vpa=vpa.lower(), active=True).order_by(RiskFlag.created_at.desc()).first()


def _flag(f: RiskFlag) -> dict:
    return {"id": f.id, "vpa": f.vpa, "source": f.source, "reason": f.reason, "active": f.active,
            "at": f.created_at.isoformat() + "Z"}


class FeedIn(Strict):
    vpas: list[str] = Field(min_length=1, max_length=200)
    source: str = Field("MuleHunter.AI (simulated)", max_length=80)
    reason: str = Field("Suspected mule account", max_length=200)


@router.post("/bank/risk-feed")
def push_feed(req: FeedIn, user: User = Depends(bank_only), db: DB = Depends(get_db)):
    """Ingest a list of risky UPI IDs. From the next check on, paying any of them shows STOP ADVISED before the PIN."""
    added = []
    for v in {v.strip().lower() for v in req.vpas}:
        if not re.match(VPA, v):
            raise HTTPException(422, f"INVALID_VPA: {v[:60]}")
        if not flagged(db, v):
            f = RiskFlag(vpa=v, source=req.source, reason=req.reason, flagged_by=user.id)
            db.add(f)
            db.flush()
            audit.record(db, user.id, "risk.flagged", f.id, {"vpa": v, "source": req.source})
            added.append(f)
    db.commit()
    return {"added": [_flag(f) for f in added], "at": now().isoformat() + "Z"}


@router.post("/bank/risk-flags/{flag_id}/clear")
def clear_flag(flag_id: str, user: User = Depends(bank_only), db: DB = Depends(get_db)):
    f = db.get(RiskFlag, flag_id) or _404()
    f.active = False
    audit.record(db, user.id, "risk.cleared", f.id, {"vpa": f.vpa})
    db.commit()
    return _flag(f)


@router.get("/bank/intel")
def intel(user: User = Depends(bank_only), db: DB = Depends(get_db)):
    flags = db.query(RiskFlag).order_by(RiskFlag.created_at.desc()).limit(100).all()
    active = [f for f in flags if f.active]
    checks = db.query(Check).filter(Check.created_at >= min(f.created_at for f in active)).all() if active else []
    stopped = Counter(c.parsed["pa"] for c in checks if "BANK_RISK_FLAG" in c.signal["reasons"])
    return {"flags": [_flag(f) | {"checks_stopped": stopped[f.vpa] if f.active else 0} for f in flags],
            "dpip": dpip_signals(db)["result"], "business": business(db)}


def _h(vpa: str) -> str:
    return "sha256:" + hashlib.sha256(vpa.lower().encode()).hexdigest()[:16]


def dpip_signals(db: DB) -> dict:
    """Privacy-safe signals another platform (e.g. RBIH's DPIP) could pull: counts by place and rule, and hashed
    identifiers of payees our users were warned about. No payer identity, no coordinates, no raw UPI IDs."""
    since = now() - timedelta(days=7)
    checks = db.query(Check).filter(Check.created_at >= since).all()
    warned = Counter(c.parsed["pa"] for c in checks if c.signal["state"] in ("CAUTION", "STOP_ADVISED"))
    reports = db.query(PlaceReport).filter(PlaceReport.created_at >= since).all()
    return signed({
        "schema": "gtl.signals/v1", "window": "7d", "generated_at": now().isoformat() + "Z", "simulated": True,
        "checks_by_state": dict(Counter(c.signal["state"] for c in checks)),
        "warnings_by_rule": dict(Counter(c.signal["rule_id"] for c in checks if c.signal["state"] != "VERIFIED")),
        # shortcut: plain SHA-256 prefix; production would use a keyed hash agreed with the receiving platform.
        "warned_payees": [{"payee": _h(v), "warnings": n} for v, n in warned.most_common(20)],
        "place_reports_by_outlet": dict(Counter(r.outlet_id for r in reports)),
        "revocations": db.query(Credential).filter(Credential.status == "revoked").count(),
        "privacy": "aggregates and hashed payee IDs only; no payer data, no location",
    })


@router.get("/dpip/signals")
def get_dpip(user: User = Depends(bank_only), db: DB = Depends(get_db)):
    return dpip_signals(db)


# Pricing assumptions shown on the console (design/01-uniqueness-and-moat.md; labelled as assumptions in the UI).
PRICE_CHECK_PAISE, PRICE_PACK_PAISE, DISPUTE_COST_PAISE = 5, 30_00, 300_00


def business(db: DB) -> dict:
    checks = db.query(Check).all()
    paid = {p.check_id for p in db.query(Payment)}
    heeded = [c for c in checks if c.signal["state"] in ("CAUTION", "STOP_ADVISED") and c.id not in paid]
    return {"checks": len(checks), "warnings": sum(c.signal["state"] in ("CAUTION", "STOP_ADVISED") for c in checks),
            "heeded_warnings": len(heeded), "held_back_paise": sum(c.amount_paise or 0 for c in heeded),
            "revenue_paise": len(checks) * PRICE_CHECK_PAISE,
            "price_check_paise": PRICE_CHECK_PAISE, "price_pack_paise": PRICE_PACK_PAISE,
            "dispute_cost_paise": DISPUTE_COST_PAISE}


@router.post("/evidence/{check_id}/summary")
def case_note(check_id: str, user: User = Depends(bank_only), db: DB = Depends(get_db)):
    c = db.get(Check, check_id) or _404()
    out = casenote.draft(evidence.build(db, c))
    audit.record(db, user.id, "case.note", c.id, {"by": out["by"]})
    db.commit()
    return out


@router.get("/evidence/{check_id}/qr.png")
def branch_qr(check_id: str, request: Request, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """QR of the printable evidence pack, for the payer to show at a bank branch: the same signed record on another channel."""
    c = db.get(Check, check_id) or _404()
    if c.user_id and not (user and (user.role == "bank" or user.id == c.user_id)):
        raise HTTPException(403, "not allowed")
    base = PUBLIC_URL or str(request.base_url).rstrip("/")
    img = qrcode.make(f"{base}/api/evidence/{c.id}.html?k={quote(qr_key(c.id))}", box_size=8, border=2)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return Response(buf.getvalue(), media_type="image/png", headers={"Cache-Control": "private, max-age=3600"})


@router.get("/ondc/search")
def ondc_search(category: str | None = None, db: DB = Depends(get_db)):
    """The verified-shop registry as an ONDC-style on_search catalogue (Beckn shape). SIMULATED: we are not an ONDC
    participant; the tag 'gtl:verified_by' carries who vouches, which ONDC's own registry does not provide for shops."""
    shops = [s for s in directory(db) if not category or s["category"] == category]
    return signed({"context": {"domain": "ONDC:RET10", "action": "on_search", "bpp_id": "trust.guidedtrust.demo",
                               "core_version": "1.2.0", "timestamp": now().isoformat() + "Z", "simulated": True},
                   "message": {"catalog": {"bpp/descriptor": {"name": "Guided Trust verified shops"},
                                           "bpp/providers": [{
                                               "id": s["outlet_id"], "descriptor": {"name": s["names"]["en"]},
                                               "category_id": s["category"],
                                               "locations": [{"gps": f"{s['lat']},{s['lon']}", "address": s["address"]}],
                                               "payments": [{"type": "UPI", "vpa": v} for v in s["registered_pa"]],
                                               "tags": [{"code": "gtl:verified_by", "list": [
                                                   {"code": "issuer", "value": s["issuer_name"]},
                                                   {"code": "identity_level", "value": f"I{s['identity_level']}"}]}]}
                                               for s in shops]}}})


def qr_key(check_id: str) -> str:
    """Server-signed key for one evidence pack: whoever holds the printed QR may read that one pack, nothing else."""
    return sign(load_or_create("srv-1"), {"evidence": check_id})


def qr_key_ok(check_id: str, k: str) -> bool:
    return verify(public_b64(load_or_create("srv-1")), {"evidence": check_id}, k)


def reset_demo_moments(db: DB, actor: str) -> dict:
    """Undo the live demo moments: clear bank risk flags, close open shop alerts, re-issue credentials revoked in the demo.
    Credentials the seed revokes on purpose (scenario 4) stay revoked. Call locks are expired so both phones start clean.
    History and the audit log are kept."""
    scenes = json.loads((ROOT / "seed/scenes.json").read_text())
    keep = {d["vpa"] for m in scenes["merchants"] for d in m["destinations"] if d.get("revoke")}
    flags = db.query(RiskFlag).filter_by(active=True).all()
    for f in flags:
        f.active = False
        audit.record(db, actor, "risk.cleared", f.id, {"vpa": f.vpa})
    reports = db.query(PlaceReport).filter_by(status="open").all()
    for r in reports:
        r.status = "reviewed"
    if reports:
        audit.record(db, actor, "reports.closed", "demo-reset", {"count": len(reports)})
    locks = db.query(CallLock).filter(CallLock.status != "expired").update({"status": "expired"})
    if locks:
        audit.record(db, actor, "locks.expired", "demo-reset", {"count": locks})
    reissued = []
    for dest in db.query(Destination).all():
        c = latest_credential(db, dest)
        if c and c.status == "revoked" and dest.vpa not in keep:
            issuance.issue(db, db.get(Issuer, c.issuer_id), dest, c.level, actor, plate=c.payload.get("plate", 1),
                           note="reissued")
            reissued.append(dest.vpa)
    db.commit()
    return {"cleared_flags": len(flags), "closed_alerts": len(reports), "expired_locks": locks, "reissued": reissued}


@router.post("/bank/demo-reset")
def demo_reset(user: User = Depends(bank_only), db: DB = Depends(get_db)):
    return reset_demo_moments(db, user.id)


def _404():
    raise HTTPException(404, "not found")
