"""Payee registry lookups: identity level (I0-I3), presence (P0-P2), credential status, who vouches."""
from dataclasses import dataclass, field

from sqlalchemy.orm import Session as DB

from ..models import Credential, Destination, Merchant, Outlet, now
from ..signing import verify


@dataclass
class Lookup:
    found: bool = False
    merchant: Merchant | None = None
    destination: Destination | None = None
    outlet: Outlet | None = None  # None + found = shared VPA (all outlets)
    credential: Credential | None = None
    status: str = "none"  # active | revoked | stale | retired | none
    identity_level: int = 0
    presence_level: int = 0
    reasons: list[str] = field(default_factory=list)

    @property
    def issuer(self):
        return self.credential.issuer if self.credential else (self.merchant.issuer if self.merchant else None)


def credential_status(c: Credential | None) -> str:
    if not c:
        return "none"
    if c.status == "revoked":
        return "revoked"
    if c.status == "superseded":
        return "superseded"  # replaced by a newer plate or account; never counts as current
    if c.status != "active" or c.expires_at < now() or not c.issuer.accredited:
        return "stale"
    if not verify(c.issuer.public_key_b64, c.payload, c.sig_b64):
        return "stale"  # forged or tampered credential is never shown as current
    return "active"


def latest_credential(db: DB, dest: Destination) -> Credential | None:
    return (db.query(Credential).filter_by(destination_id=dest.id)
            .order_by(Credential.issued_at.desc()).first())


def lookup(db: DB, vpa: str, msid: str | None, at_outlet: bool, registered_here: bool) -> Lookup:
    dest = db.query(Destination).filter_by(vpa=vpa).first()
    if not dest:
        # An unknown VPA wearing a registered shop's store id is cloned QR text.
        if msid and db.query(Outlet).filter_by(msid=msid).first():
            return Lookup(reasons=["NO_RECORD", "MSID_MISMATCH"])
        return Lookup(reasons=["NO_RECORD"])
    m, cred = dest.merchant, latest_credential(db, dest)
    lk = Lookup(found=True, merchant=m, destination=dest, outlet=dest.outlet, credential=cred)
    if dest.status == "retired":
        lk.status, lk.reasons = "retired", ["DESTINATION_RETIRED"]
        return lk
    lk.status = credential_status(cred) if cred else ("active" if m.status == "active" else "none")
    if lk.status == "active":
        lk.identity_level = cred.level if cred else 1  # listed without a signed credential = I1
    elif lk.status == "stale":
        lk.reasons.append("STALE_STATUS")
    outlets = [dest.outlet] if dest.outlet else list(m.outlets)
    # msid, when present, must name one of this destination's outlets (catches cloned QR text).
    msid_ok = msid is None or any(o.msid == msid for o in outlets)
    if not msid_ok:
        lk.reasons.append("MSID_MISMATCH")
    if outlets and msid_ok and lk.identity_level >= 1:
        lk.presence_level = 2 if (at_outlet and registered_here) else 1
    return lk


def public_record(db: DB, vpa: str) -> dict | None:
    """What anyone can see about a VPA: who vouches, where, status, and the merchant's other destinations."""
    dest = db.query(Destination).filter_by(vpa=vpa).first()
    if not dest:
        return None
    m = dest.merchant
    hist = []
    for d in sorted(m.destinations, key=lambda d: d.created_at):
        c = latest_credential(db, d)
        hist.append({"vpa": d.vpa, "status": d.status, "since": d.created_at.isoformat() + "Z",
                     "credential": credential_summary(c)})
    return {"merchant_id": m.id, "display_name": m.display_name, "category": m.category, "family": m.family,
            "issuer": issuer_summary(m.issuer), "outlet": outlet_summary(dest.outlet),
            "outlets": [outlet_summary(o) for o in m.outlets], "destinations": hist}


def issuer_summary(i) -> dict | None:
    return i and {"id": i.id, "name": i.name, "kind": i.kind, "accredited": i.accredited, "about": i.about,
                  "contact": i.contact}


def outlet_summary(o) -> dict | None:
    return o and {"id": o.id, "names": o.names, "address": o.address, "msid": o.msid}


def credential_summary(c) -> dict | None:
    return c and {"id": c.id, "level": c.level, "status": credential_status(c), "issuer": c.issuer.name,
                  "issued_at": c.issued_at.isoformat() + "Z", "expires_at": c.expires_at.isoformat() + "Z",
                  "revoked_reason": c.revoked_reason, "plate": c.payload.get("plate")}


def directory(db: DB) -> list[dict]:
    out = []
    for o in db.query(Outlet).filter_by(enrolled=True):
        m = o.merchant
        dests = [d for d in m.destinations if d.status == "active" and d.outlet_id in (None, o.id)]
        live = [d for d in dests if credential_status(latest_credential(db, d)) == "active"]
        if not live:
            continue
        level = max(latest_credential(db, d).level for d in live)
        out.append({"outlet_id": o.id, "merchant_id": m.id, "names": o.names, "address": o.address,
                    "category": m.category, "lat": o.lat, "lon": o.lon, "radius_m": o.radius_m,
                    "registered_pa": sorted(d.vpa for d in live), "identity_level": level,
                    "issuer_name": m.issuer.name if m.issuer else None, "issuer_kind": m.issuer.kind if m.issuer else None,
                    # ONDC on_search-shaped mock item; tag names unverified, we are not on ONDC.
                    "ondc": {"descriptor": {"name": o.names["en"]}, "category_id": m.category,
                             "locations": [{"gps": f"{o.lat},{o.lon}", "address": o.address}]}})
    return out
