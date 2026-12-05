"""Issuer & association portal: register merchants/outlets, attest destinations, issue/renew/replace/revoke, approve changes."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import or_
from sqlalchemy.orm import Session as DB

from .. import audit
from ..db import get_db
from ..models import AuditEvent, ChangeRequest, Credential, Destination, Issuer, Merchant, Outlet, PlaceReport, User, now
from ..schemas import Strict, signed
from ..security import require
from ..services import issuance
from ..services.registry import credential_summary, issuer_summary, latest_credential, outlet_summary
from ..upi import ID20, MCC_CATEGORY, VPA

router = APIRouter(prefix="/api/issuer")
issuer_only = require("issuer")


def _issuer(db: DB, user: User, accredited: bool = True) -> Issuer:
    i = db.get(Issuer, user.issuer_id)
    if not i:
        raise HTTPException(404, "no issuer profile")
    if accredited and not i.accredited:
        raise HTTPException(403, "your organisation is not accredited yet; a bank admin must accredit it")
    return i


def _own_merchant(db: DB, i: Issuer, merchant_id: str) -> Merchant:
    m = db.get(Merchant, merchant_id)
    if not m or m.issuer_id != i.id:
        raise HTTPException(404, "merchant not found")
    return m


def _own_cred(db: DB, i: Issuer, cred_id: str) -> Credential:
    c = db.get(Credential, cred_id)
    if not c or c.issuer_id != i.id:
        raise HTTPException(404, "credential not found")
    return c


def merchant_dict(db: DB, m: Merchant) -> dict:
    return {"id": m.id, "display_name": m.display_name, "legal_name": m.legal_name, "category": m.category,
            "family": m.family, "status": m.status, "gstin": m.gstin, "udyam": m.udyam,
            "outlets": [outlet_summary(o) | {"lat": o.lat, "lon": o.lon, "radius_m": o.radius_m} for o in m.outlets],
            "destinations": [{"id": d.id, "vpa": d.vpa, "status": d.status, "outlet_id": d.outlet_id,
                              "credential": credential_summary(latest_credential(db, d))} for d in m.destinations]}


@router.get("/me")
def me(user: User = Depends(issuer_only), db: DB = Depends(get_db)):
    i = _issuer(db, user, accredited=False)
    ms = db.query(Merchant).filter_by(issuer_id=i.id).all()
    out_ids = [o.id for m in ms for o in m.outlets]
    # Current credential of each account only: a revoked one later re-issued is history, not a revoked shop.
    creds = [c for m in ms for d in m.destinations if (c := latest_credential(db, d)) and c.issuer_id == i.id]
    reval = (db.query(AuditEvent).filter(AuditEvent.action == "merchant.revalidation_requested",
                                         AuditEvent.object_id.in_(out_ids)).order_by(AuditEvent.seq.desc()).limit(20).all()
             if out_ids else [])
    reports = (db.query(PlaceReport).filter(PlaceReport.outlet_id.in_(out_ids), PlaceReport.status != "reviewed")
               .order_by(PlaceReport.created_at.desc()).all() if out_ids else [])
    return {"issuer": issuer_summary(i) | {"region": i.region, "public_key_b64": i.public_key_b64},
            "stats": {"merchants": len(ms), "outlets": len(out_ids),
                      "active_credentials": sum(c.status == "active" for c in creds),
                      "revoked_credentials": sum(c.status == "revoked" for c in creds),
                      "pending_changes": db.query(ChangeRequest).filter(ChangeRequest.status == "pending",
                                                                        ChangeRequest.merchant_id.in_([m.id for m in ms])).count(),
                      "open_reports": len(reports)},
            "reports": [{"id": r.id, "outlet_id": r.outlet_id, "reason": r.reason, "hour": r.hour, "status": r.status} for r in reports],
            "revalidation_requests": [{"outlet_id": a.object_id, "at": a.at.isoformat() + "Z", "note": a.detail.get("note")} for a in reval]}


@router.get("/merchants")
def merchants(user: User = Depends(issuer_only), db: DB = Depends(get_db)):
    i = _issuer(db, user, accredited=False)
    return {"merchants": [merchant_dict(db, m) for m in db.query(Merchant).filter_by(issuer_id=i.id).order_by(Merchant.display_name)]}


class OutletIn(Strict):
    names: dict[str, str]
    address: str | None = Field(None, max_length=240)
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    radius_m: int = Field(40, ge=10, le=500)
    msid: str | None = Field(None, max_length=20)


class MerchantIn(Strict):
    display_name: str = Field(min_length=2, max_length=160)
    legal_name: str | None = Field(None, max_length=160)
    family: str = Field("merchant", pattern="^(merchant|institution|person)$")
    mcc: str | None = Field(None, pattern=r"^\d{4}$")
    category: str | None = Field(None, max_length=32)
    gstin: str | None = Field(None, pattern=r"^[0-9A-Z]{15}$")
    udyam: str | None = Field(None, pattern=r"^UDYAM-[A-Z]{2}-\d{2}-\d{7}$")
    outlet: OutletIn | None = None
    vpa: str | None = Field(None, max_length=320)
    level: int = Field(3, ge=2, le=3)


def _outlet(m: Merchant, o: OutletIn) -> Outlet:
    if "en" not in o.names or (o.msid and not ID20.match(o.msid)):
        raise HTTPException(422, "outlet needs an English name; msid must be 1-20 letters/digits")
    return Outlet(merchant_id=m.id, names=o.names, address=o.address, lat=o.lat, lon=o.lon, radius_m=o.radius_m, msid=o.msid)


@router.post("/merchants")
def register_merchant(req: MerchantIn, user: User = Depends(issuer_only), db: DB = Depends(get_db)):
    """Register + verify a merchant, optionally with its first outlet and attested payment destination."""
    i = _issuer(db, user)
    m = Merchant(display_name=req.display_name, legal_name=req.legal_name, family=req.family, mcc=req.mcc,
                 category=req.category or MCC_CATEGORY.get(req.mcc or ""), gstin=req.gstin, udyam=req.udyam, issuer_id=i.id)
    db.add(m)
    db.flush()
    o = None
    if req.outlet:
        o = _outlet(m, req.outlet)
        db.add(o)
        db.flush()
    audit.record(db, user.id, "merchant.registered", m.id, {"name": m.display_name, "gstin": m.gstin, "udyam": m.udyam})
    if req.vpa:
        _attest(db, i, m, req.vpa, o.id if o else None, req.level if o else 2, user.id)
    db.commit()
    return merchant_dict(db, m)


@router.post("/merchants/{merchant_id}/outlets")
def add_outlet(merchant_id: str, req: OutletIn, user: User = Depends(issuer_only), db: DB = Depends(get_db)):
    i = _issuer(db, user)
    m = _own_merchant(db, i, merchant_id)
    o = _outlet(m, req)
    db.add(o)
    db.flush()
    audit.record(db, user.id, "outlet.registered", o.id, {"merchant": m.id})
    db.commit()
    return merchant_dict(db, m)


class AttestIn(Strict):
    vpa: str = Field(max_length=320)
    outlet_id: str | None = Field(None, max_length=40)  # None = shared across all outlets
    level: int = Field(3, ge=2, le=3)


def _attest(db, i, m, vpa, outlet_id, level, actor):
    vpa = vpa.strip().lower()
    if not VPA.match(vpa):
        raise HTTPException(422, "invalid UPI ID")
    if db.query(Destination).filter_by(vpa=vpa).first():
        raise HTTPException(409, "this UPI ID is already registered")
    if outlet_id and outlet_id not in {o.id for o in m.outlets}:
        raise HTTPException(404, "outlet not found")
    d = Destination(merchant_id=m.id, outlet_id=outlet_id, vpa=vpa)
    db.add(d)
    db.flush()
    audit.record(db, actor, "destination.attested", d.id, {"vpa": vpa, "outlet": outlet_id})
    return issuance.issue(db, i, d, level if outlet_id else 2, actor)


@router.post("/merchants/{merchant_id}/destinations")
def attest_destination(merchant_id: str, req: AttestIn, user: User = Depends(issuer_only), db: DB = Depends(get_db)):
    i = _issuer(db, user)
    m = _own_merchant(db, i, merchant_id)
    _attest(db, i, m, req.vpa, req.outlet_id, req.level, user.id)
    db.commit()
    return merchant_dict(db, m)


@router.post("/credentials/{cred_id}/renew")
def renew(cred_id: str, user: User = Depends(issuer_only), db: DB = Depends(get_db)):
    i = _issuer(db, user)
    c = _own_cred(db, i, cred_id)
    if c.status == "revoked":
        raise HTTPException(409, "revoked credentials cannot be renewed; issue a new one")
    new = issuance.issue(db, i, c.destination, c.level, user.id, plate=c.payload.get("plate", 1), note="renewed")
    db.commit()
    return credential_summary(new)


@router.post("/credentials/{cred_id}/replace-plate")
def replace_plate(cred_id: str, user: User = Depends(issuer_only), db: DB = Depends(get_db)):
    """A new physical QR plate: new credential with the next plate number; the old one is superseded."""
    i = _issuer(db, user)
    c = _own_cred(db, i, cred_id)
    if c.status == "revoked":  # a new plate must not bring a revoked payee back to VERIFIED
        raise HTTPException(409, "revoked credentials cannot get a new plate; issue a new one")
    new = issuance.issue(db, i, c.destination, c.level, user.id, plate=c.payload.get("plate", 1) + 1, note="plate_replaced")
    db.commit()
    return credential_summary(new)


class RevokeIn(Strict):
    reason: str = Field(min_length=3, max_length=200)


@router.post("/credentials/{cred_id}/revoke")
def revoke(cred_id: str, req: RevokeIn, user: User = Depends(issuer_only), db: DB = Depends(get_db)):
    i = _issuer(db, user, accredited=False)  # an issuer can always withdraw its own vouching
    c = _own_cred(db, i, cred_id)
    issuance.revoke(db, c, req.reason, user.id)
    db.commit()
    return credential_summary(c)


@router.get("/change-requests")
def change_requests(user: User = Depends(issuer_only), db: DB = Depends(get_db)):
    i = _issuer(db, user, accredited=False)
    rows = (db.query(ChangeRequest).join(Merchant).filter(Merchant.issuer_id == i.id)
            .order_by(ChangeRequest.requested_at.desc()).all())
    return {"requests": [{"id": r.id, "merchant": r.merchant.display_name, "merchant_id": r.merchant_id,
                          "old_vpa": r.old_vpa, "new_vpa": r.new_vpa, "reason": r.reason, "status": r.status,
                          "requested_at": r.requested_at.isoformat() + "Z"} for r in rows]}


class DecideIn(Strict):
    approve: bool


@router.post("/change-requests/{req_id}")
def decide_change(req_id: str, req: DecideIn, user: User = Depends(issuer_only), db: DB = Depends(get_db)):
    i = _issuer(db, user)
    r = db.get(ChangeRequest, req_id)
    if not r or r.merchant.issuer_id != i.id:
        raise HTTPException(404, "request not found")
    if r.status != "pending":
        raise HTTPException(409, "already decided")
    if req.approve:
        if db.query(Destination).filter_by(vpa=r.new_vpa).first():
            raise HTTPException(409, "new UPI ID is already registered")
        issuance.approve_change(db, r, i, user.id)
    else:
        r.status, r.decided_by, r.decided_at = "rejected", user.id, now()
        audit.record(db, user.id, "change.rejected", r.id, {"old": r.old_vpa, "new": r.new_vpa})
    db.commit()
    return {"id": r.id, "status": r.status}


@router.get("/history")
def history(user: User = Depends(issuer_only), db: DB = Depends(get_db)):
    i = _issuer(db, user, accredited=False)
    staff = [u.id for u in db.query(User).filter_by(issuer_id=i.id)]
    ms = db.query(Merchant).filter_by(issuer_id=i.id).all()
    ids = {i.id} | {m.id for m in ms} | {o.id for m in ms for o in m.outlets} \
        | {d.id for m in ms for d in m.destinations} | {r.id for r in db.query(ChangeRequest).filter(ChangeRequest.merchant_id.in_([m.id for m in ms]))} \
        | {c.id for c in db.query(Credential).filter_by(issuer_id=i.id)}
    rows = (db.query(AuditEvent).filter(or_(AuditEvent.actor.in_(staff), AuditEvent.object_id.in_(ids)),
                                        ~AuditEvent.action.startswith("auth."))
            .order_by(AuditEvent.seq.desc()).limit(200).all())
    return {"events": [{"seq": a.seq, "at": a.at.isoformat() + "Z", "actor": a.actor, "action": a.action,
                        "object_id": a.object_id, "detail": a.detail, "hash": a.hash} for a in rows]}
