"""Issuer actions: issue, renew, replace plate, revoke, approve account changes. All audited."""
from datetime import timedelta

from sqlalchemy.orm import Session as DB

from .. import audit
from ..models import ChangeRequest, Credential, Destination, Issuer, now
from ..signing import load_or_create, sign
from .registry import latest_credential


def iso(d) -> str:
    return d.replace(microsecond=0).isoformat() + "Z"


def issue(db: DB, issuer: Issuer, dest: Destination, level: int, actor: str, days: int = 90, plate: int = 1,
          note: str = "issued") -> Credential:
    # shortcut: issuer private keys live in backend/keys; production keeps them in each issuer's HSM/KMS.
    old = latest_credential(db, dest)
    if old and old.status == "active":
        old.status = "superseded"
    t = now()
    payload = {"v": 1, "vpa": dest.vpa, "merchant_id": dest.merchant_id, "outlet_id": dest.outlet_id,
               "level": level, "issuer": issuer.id, "plate": plate, "issued_at": iso(t),
               "expires_at": iso(t + timedelta(days=days))}
    c = Credential(destination_id=dest.id, issuer_id=issuer.id, level=level, payload=payload,
                   sig_b64=sign(load_or_create(issuer.id), payload), issued_at=t, expires_at=t + timedelta(days=days))
    db.add(c)
    db.flush()
    audit.record(db, actor, f"credential.{note}", c.id, {"vpa": dest.vpa, "level": level, "plate": plate})
    return c


def revoke(db: DB, cred: Credential, reason: str, actor: str):
    cred.status, cred.revoked_reason, cred.revoked_at = "revoked", reason, now()
    audit.record(db, actor, "credential.revoked", cred.id, {"reason": reason, "vpa": cred.payload["vpa"]})


def approve_change(db: DB, req: ChangeRequest, issuer: Issuer, actor: str) -> Destination:
    old = db.query(Destination).filter_by(vpa=req.old_vpa).first()
    new = Destination(merchant_id=req.merchant_id, outlet_id=old.outlet_id if old else None, vpa=req.new_vpa)
    db.add(new)
    db.flush()
    level = latest_credential(db, old).level if old and latest_credential(db, old) else 2
    issue(db, issuer, new, level, actor, note="issued_for_change")
    if old:
        old.status = "retired"
        if (c := latest_credential(db, old)) and c.status == "active":
            c.status = "superseded"
    req.status, req.decided_by, req.decided_at = "approved", actor, now()
    audit.record(db, actor, "change.approved", req.id, {"old": req.old_vpa, "new": req.new_vpa})
    return new
