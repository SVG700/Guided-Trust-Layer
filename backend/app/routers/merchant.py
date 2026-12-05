"""Merchant app API: QR plate check, alerts, verified credits, screenshot check, account-change requests, bank link."""
from collections import Counter
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy.orm import Session as DB

from .. import audit
from ..db import get_db
from ..models import BankCredit, BankLink, ChangeRequest, Check, Destination, Merchant, Payment, PlaceReport, PspEvent, User, now
from ..schemas import Strict, signed
from ..security import require
from ..services import aa, payments
from ..services.registry import credential_summary, issuer_summary, latest_credential, outlet_summary
from ..upi import VPA

router = APIRouter(prefix="/api/merchant")
merchant_only = require("merchant")


def _merchant(db: DB, user: User) -> Merchant:
    m = db.get(Merchant, user.merchant_id)
    if not m:
        raise HTTPException(404, "no merchant profile")
    return m


@router.get("/me")
def me(user: User = Depends(merchant_only), db: DB = Depends(get_db)):
    m = _merchant(db, user)
    since = now() - timedelta(hours=24)
    out_ids = [o.id for o in m.outlets]
    reports = db.query(PlaceReport).filter(PlaceReport.outlet_id.in_(out_ids)).order_by(PlaceReport.created_at.desc()).all()
    vpas = [d.vpa for d in m.destinations]
    last_checks = (db.query(Check).filter(Check.parsed["pa"].as_string().in_(vpas))
                   .order_by(Check.created_at.desc()).limit(50).all()) if vpas else []
    plates = []
    for o in m.outlets:
        dests = [d for d in m.destinations if d.outlet_id in (None, o.id)]
        open_r = [r for r in reports if r.outlet_id == o.id and r.status == "open"]
        recent = [r for r in open_r if r.created_at >= since]
        verified_here = [c for c in last_checks if c.signal["state"] == "VERIFIED" and c.parsed["pa"] in {d.vpa for d in dests}]
        plates.append({
            "outlet": outlet_summary(o),
            "status": "ALERT" if open_r else "OK",
            "reports_24h": len(recent),
            "open_reports": [{"id": r.id, "reason": r.reason, "hour": r.hour, "status": r.status} for r in open_r],
            "destinations": [{"vpa": d.vpa, "status": d.status, "shared": d.outlet_id is None,
                              "credential": credential_summary(latest_credential(db, d))} for d in dests],
            "last_verified_scan": verified_here[0].created_at.isoformat() + "Z" if verified_here else None,
        })
    changes = db.query(ChangeRequest).filter_by(merchant_id=m.id).order_by(ChangeRequest.requested_at.desc()).all()
    return signed({"merchant": {"id": m.id, "display_name": m.display_name, "category": m.category, "status": m.status,
                                "gstin": m.gstin, "udyam": m.udyam},
                   "issuer": issuer_summary(m.issuer), "plates": plates,
                   "change_requests": [{"id": c.id, "old_vpa": c.old_vpa, "new_vpa": c.new_vpa, "status": c.status,
                                        "requested_at": c.requested_at.isoformat() + "Z"} for c in changes]})


@router.get("/credits")
def credits(user: User = Depends(merchant_only), db: DB = Depends(get_db)):
    """Only provider-confirmed credits appear here; a screenshot can never create one."""
    m = _merchant(db, user)
    vpas = [d.vpa for d in m.destinations]
    # A payer approving in our app is not money: list a payment only once the payment provider has reported on it.
    pays = (db.query(Payment).filter(Payment.vpa.in_(vpas), Payment.events.any(PspEvent.sig_valid.is_(True)))
            .order_by(Payment.created_at.desc()).limit(50).all())
    # payment_id carries our reference (tr), not the payment's id: with that id a shop could open the payer's record
    # (call context, intent) and file the payer's fraud report for them.
    return signed({"credits": [{"payment_id": p.tr, "amount_paise": p.amount_paise, "vpa": p.vpa, "tr": p.tr,
                                "psp_status": p.psp_status, "recon_status": p.recon_status,
                                "utr": (e := payments.matched_event(p)) and e.utr,
                                "at": p.created_at.isoformat() + "Z"} for p in pays]})


class ScreenshotIn(Strict):
    amount_paise: int = Field(gt=0)
    within_minutes: int = Field(15, ge=1, le=240)


@router.post("/screenshot-check")
def screenshot_check(req: ScreenshotIn, user: User = Depends(merchant_only), db: DB = Depends(get_db)):
    """A customer shows a 'payment successful' screenshot: is there a matching provider-confirmed credit?"""
    m = _merchant(db, user)
    since = now() - timedelta(minutes=req.within_minutes)
    # Only a provider-signed success that matched (this shop, the full amount, in time) counts. The payer's own
    # "paid" never sets psp_status, and the payment id is never handed to the shop.
    hit = next(filter(None, map(payments.matched_event, db.query(Payment).filter(
        Payment.vpa.in_([d.vpa for d in m.destinations]), Payment.amount_paise == req.amount_paise,
        Payment.psp_status == "success", Payment.recon_status == "MATCHED", Payment.created_at >= since))), None)
    if hit:
        return signed({"found": True, "payment_id": None, "utr": hit.utr, "source": "provider",
                       "message": "Payment received and confirmed by the provider."})
    # With a linked bank account, a customer who paid from any UPI app without our check is found too.
    link = _link(db, m)
    if link:
        aa.fetch(db, m, link)
        db.commit()
        credit = (db.query(BankCredit).filter(BankCredit.merchant_id == m.id, BankCredit.amount_paise == req.amount_paise,
                                              BankCredit.at >= since).order_by(BankCredit.at.desc()).first())
        if credit:
            return signed({"found": True, "payment_id": None, "utr": credit.ref, "source": "bank",
                           "message": f"Payment received in your bank account ({credit.app})."})
    return signed({"found": False, "payment_id": None, "utr": None, "source": "bank" if link else "provider",
                   "message": "No matching payment received" + (" in your bank account" if link else "")
                              + ". A screenshot is not proof: wait for this screen."})


# ---------- Bank account link (Account Aggregator, SIMULATED) ----------
CONSENT_DAYS = 90


def _link(db: DB, m: Merchant) -> BankLink | None:
    link = db.get(BankLink, m.id)
    return link if link and link.status == "active" and link.expires_at > now() else None


class LinkIn(Strict):
    approve: bool


@router.post("/bank-link")
def link_bank(req: LinkIn, user: User = Depends(merchant_only), db: DB = Depends(get_db)):
    """The owner approved the consent: UPI credits into one account, refreshed daily, for 90 days, revocable."""
    m = _merchant(db, user)
    if not req.approve:
        raise HTTPException(422, "consent not approved")
    old = db.get(BankLink, m.id)
    if old:
        db.delete(old)
        db.flush()
    link = BankLink(merchant_id=m.id, account=aa.account_for(m), created_at=now(),
                    expires_at=now() + timedelta(days=CONSENT_DAYS))
    db.add(link)
    db.flush()
    n = aa.fetch(db, m, link)
    audit.record(db, user.id, "bank_link.consented", link.consent_id, {"merchant": m.id, "days": CONSENT_DAYS, "imported": n})
    db.commit()
    return ledger(user, db)


@router.delete("/bank-link")
def unlink_bank(user: User = Depends(merchant_only), db: DB = Depends(get_db)):
    """Withdrawing consent stops fetching and deletes every imported line."""
    m = _merchant(db, user)
    link = db.get(BankLink, m.id)
    if not link or link.status != "active":
        raise HTTPException(404, "no active bank link")
    gone = db.query(BankCredit).filter_by(merchant_id=m.id).delete()
    link.status = "revoked"
    audit.record(db, user.id, "bank_link.revoked", link.consent_id, {"merchant": m.id, "deleted": gone})
    db.commit()
    return {"ok": True, "deleted": gone}


@router.get("/ledger")
def ledger(user: User = Depends(merchant_only), db: DB = Depends(get_db)):
    """One history of money in, whichever UPI app the customer used. Refreshes from the bank on every read."""
    m = _merchant(db, user)
    link = _link(db, m)
    if not link:
        return signed({"linked": False})
    aa.fetch(db, m, link)
    db.commit()
    rows = db.query(BankCredit).filter_by(merchant_id=m.id).order_by(BankCredit.at.desc()).limit(100).all()
    ist = timedelta(hours=5, minutes=30)  # "today" is the shop's day in India, not the server's UTC day
    today = [r for r in rows if (r.at + ist).date() == (now() + ist).date()]
    by_app = Counter()
    for r in today:
        by_app[r.app] += r.amount_paise
    return signed({
        "linked": True, "simulated": True, "account": link.account, "consent_id": link.consent_id,
        "since": link.created_at.isoformat() + "Z", "expires_at": link.expires_at.isoformat() + "Z",
        "refreshed_at": link.fetched_until.isoformat() + "Z",
        "today": {"total_paise": sum(r.amount_paise for r in today), "count": len(today),
                  "checked": sum(1 for r in today if r.payment_id), "by_app": dict(by_app)},
        "credits": [{"ref": r.ref, "at": r.at.isoformat() + "Z", "amount_paise": r.amount_paise, "app": r.app,
                     "payer": r.payer, "vpa": r.vpa, "checked": bool(r.payment_id)} for r in rows]})


class ReportAction(Strict):
    action: str = Field(pattern="^(reviewed|tamper_reported)$")
    note: str | None = Field(None, max_length=240)


@router.post("/reports/{report_id}")
def act_on_report(report_id: str, req: ReportAction, user: User = Depends(merchant_only), db: DB = Depends(get_db)):
    m = _merchant(db, user)
    r = db.get(PlaceReport, report_id)
    if not r or r.outlet_id not in {o.id for o in m.outlets}:
        raise HTTPException(404, "report not found")
    r.status = req.action
    audit.record(db, user.id, f"place.{req.action}", r.id, {"outlet": r.outlet_id, "note": req.note})
    db.commit()
    return {"ok": True}


class RevalidateIn(Strict):
    outlet_id: str = Field(max_length=40)
    note: str | None = Field(None, max_length=240)


@router.post("/revalidate")
def request_revalidation(req: RevalidateIn, user: User = Depends(merchant_only), db: DB = Depends(get_db)):
    m = _merchant(db, user)
    if req.outlet_id not in {o.id for o in m.outlets}:
        raise HTTPException(404, "outlet not found")
    audit.record(db, user.id, "merchant.revalidation_requested", req.outlet_id, {"merchant": m.id, "note": req.note})
    db.commit()
    return {"ok": True}


class ChangeIn(Strict):
    old_vpa: str = Field(max_length=320)
    new_vpa: str = Field(max_length=320)
    reason: str | None = Field(None, max_length=240)


@router.post("/change-requests")
def request_change(req: ChangeIn, user: User = Depends(merchant_only), db: DB = Depends(get_db)):
    m = _merchant(db, user)
    req.old_vpa, req.new_vpa = req.old_vpa.strip().lower(), req.new_vpa.strip().lower()
    if req.old_vpa not in {d.vpa for d in m.destinations if d.status == "active"}:
        raise HTTPException(422, "old account is not one of your active accounts")
    if not VPA.match(req.new_vpa) or db.query(Destination).filter_by(vpa=req.new_vpa).first():
        raise HTTPException(422, "new account is invalid or already registered")
    c = ChangeRequest(merchant_id=m.id, old_vpa=req.old_vpa, new_vpa=req.new_vpa, reason=req.reason)
    db.add(c)
    db.flush()
    audit.record(db, user.id, "change.requested", c.id, {"old": req.old_vpa, "new": req.new_vpa})
    db.commit()
    return {"id": c.id, "status": c.status}
