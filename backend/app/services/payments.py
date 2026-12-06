"""Intent Envelope, simulated payment provider (PSP), reconciliation. SIMULATED: no real money moves."""
import base64
import hashlib
import secrets
import uuid
from datetime import timedelta
from urllib.parse import quote

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DB

from .. import audit
from ..config import ENVELOPE_TTL_S, HOLD_S
from ..models import CallLock, Check, Payment, PspEvent, now
from ..routers.lock import released_at
from ..signing import load_or_create, public_b64, sign, verify

PSP_KEY_ID = "mockpsp-1"


STOP_HOLD = timedelta(minutes=30)  # after the trusted person says stop, the scammer often pushes a second account


def holding_lock(db: DB, user_id: str, check_id: str | None = None) -> CallLock | None:
    """The payer's other lock that still holds their account: waiting on the call or on the trusted person,
    approved but the call-back code not typed yet, cooling off, or stopped in the last 30 minutes."""
    t = now()
    for lk in db.query(CallLock).filter(CallLock.user_id == user_id, CallLock.check_id != check_id,
                                        CallLock.status != "expired", CallLock.created_at >= t - timedelta(days=1)):
        if lk.status == "declined":
            if lk.decided_at and t - lk.decided_at < STOP_HOLD:
                return lk
        elif released_at(lk) is None:
            return lk
    return None


def iso(d) -> str:
    return d.replace(microsecond=0).isoformat() + "Z"


def create(db: DB, check: Check, user_id: str | None, amount_paise: int, hold_outcome: str | None,
           on_call: bool = False) -> Payment:
    """Approve a checked payment. Change control: amount and payee come only from the signed check."""
    t = now()
    lock = None
    if check.signal["action"] == "LOCK_OFF_CALL":  # R2a: no override on the payer's phone
        lock = db.query(CallLock).filter_by(check_id=check.id).first()
        if on_call:
            raise HTTPException(409, "CALL_ACTIVE: hang up first. Nobody genuine asks for money on a call")
        if lock is None or lock.status == "declined":
            raise HTTPException(409, "LOCK_DECLINED: your trusted person said stop")
        if lock.status == "expired":
            raise HTTPException(409, "CHECK_EXPIRED: a newer check replaced this one")
        if released_at(lock) is None:
            raise HTTPException(409, f"LOCK_ACTIVE: {lock.status}")
        # Unlocking frees the account; the payment that was blocked never goes out. If it was genuine the payer
        # starts a new one, and a payee the trusted person approved no longer locks for a day (payee_history).
        raise HTTPException(409, "LOCKED_PAYMENT_CANCELLED: this payment was blocked and is cancelled. "
                                 "Your account is free again; start a new payment if it was genuine")
    if user_id and holding_lock(db, user_id, check.id):  # while one payment is locked, nothing else goes out either
        raise HTTPException(409, "ACCOUNT_ON_HOLD: a locked payment is waiting for your trusted person. "
                                 "No payment can go out until it is settled")
    start = released_at(lock) if lock else check.created_at  # a lock may outlast the check's 5 minutes
    if (t - start).total_seconds() > ENVELOPE_TTL_S:
        raise HTTPException(409, "CHECK_EXPIRED: scan again")
    if not check.amount_paise:  # the decision never saw an amount: a high one could slip past the call lock
        raise HTTPException(409, "AMOUNT_REQUIRED: check again with the amount")
    if amount_paise != check.amount_paise:
        raise HTTPException(409, "CHANGE_VOIDS_APPROVAL: amount differs from what was checked")
    if on_call and "HANG_UP_OR_LOCK" in check.signal["reasons"]:  # G4: the pause said hang up; checking again locks it
        raise HTTPException(409, "STILL_ON_CALL: hang up first. Paying while still on this call locks the payment")
    if check.signal["action"].startswith("HOLD") and (t - check.created_at).total_seconds() < HOLD_S:
        raise HTTPException(409, "HOLD_ACTIVE: wait for the cooling-off to finish")
    if amount_paise <= 0:
        raise HTTPException(422, "amount must be positive")
    if db.query(Payment).filter_by(check_id=check.id).first():
        raise HTTPException(409, "ALREADY_APPROVED: one payment per check")
    override = check.signal["state"] in ("CAUTION", "STOP_ADVISED")
    nonce = base64.urlsafe_b64encode(secrets.token_bytes(16)).decode().rstrip("=")
    tr = f"GTL{secrets.token_hex(6).upper()}"
    env = {"v": 1, "check_id": check.id, "nonce": nonce, "issued_at": iso(t),
           "expires_at": iso(t + timedelta(seconds=ENVELOPE_TTL_S)), "sandbox": True,
           "payee": {"vpa": check.parsed["pa"], "display_name": check.payee.get("display_name"),
                     "identity_level": check.payee.get("identity_level")},
           "amount_paise": amount_paise, "currency": "INR", "direction": "SENDING", "tr": tr,
           "intent": check.inputs.get("intent"), "signal": check.signal, "user_override": override,
           "hold_outcome": hold_outcome,
           "call_lock": lock and {"lock_id": lock.id, "status": lock.status, "contact_user_id": lock.contact_user_id,
                                  "call_ended_at": lock.call_ended_at and iso(lock.call_ended_at),
                                  "released_at": iso(released_at(lock)),
                                  "approval_proof": lock.approval and lock.approval.proof},
           "qr_raw_sha256": hashlib.sha256(check.qr_raw.encode()).hexdigest()}
    p = Payment(check_id=check.id, user_id=user_id, vpa=check.parsed["pa"], amount_paise=amount_paise, tr=tr,
                envelope=env, envelope_sig=sign(load_or_create("srv-1"), env), nonce=nonce,
                expires_at=t + timedelta(seconds=ENVELOPE_TTL_S), user_override=override, hold_outcome=hold_outcome)
    db.add(p)
    try:
        db.flush()
    except IntegrityError:  # a double tap or retry approved this check a moment ago (unique check_id)
        db.rollback()
        raise HTTPException(409, "ALREADY_APPROVED: one payment per check")
    audit.record(db, user_id or "anonymous", "payment.approved", p.id,
                 {"vpa": p.vpa, "amount_paise": amount_paise, "signal": check.signal["state"], "override": override})
    return p


def upi_deeplink(p: Payment) -> str:
    name = p.envelope["payee"].get("display_name") or p.check.parsed.get("pn") or p.vpa
    link = f"upi://pay?pa={quote(p.vpa, safe='@.')}&pn={quote(name)}&am={p.amount_paise // 100}.{p.amount_paise % 100:02d}&cu=INR"
    # tr (order/bill ref) and tn are merchant fields. Sent to a personal UPI ID from another app, GPay/PhonePe
    # can treat it as a risky merchant request and refuse ("scan a valid QR"), so personal payees get the plain link.
    if not p.check.parsed.get("mc"):
        return link
    return f"{link}&tr={p.tr}&tn={quote('Checked by Guided Trust')}"


# What the payer's UPI app said when it handed control back. Reported by the phone, so not proof of payment: it is
# kept in payer_status. Only a signed PSP event (ingest below) writes psp_status.
UPI_STATUS = {"success": "success", "submitted": "pending", "pending": "pending", "failure": "failed",
              "cancelled": "cancelled", "unknown": "approved"}


def upi_fields(response: str) -> dict:
    """Parse 'txnId=..&responseCode=..&Status=..&txnRef=..' (key case varies by app)."""
    out = {}
    for part in response.split("&"):
        k, _, v = part.partition("=")
        if k.strip():
            out[k.strip().lower()] = v.strip()[:120]
    return out


def psp_sign(event: dict) -> dict:
    return {"event": event, "sig": sign(load_or_create(PSP_KEY_ID), event), "key_id": PSP_KEY_ID}


def simulate(p: Payment, kind: str, amount_paise: int | None = None, vpa: str | None = None,
             utr: str | None = None, source: str = "mock_psp") -> dict:
    """What a PSP webhook would send. kind: pending | success | failure | reversal."""
    return psp_sign({"event_id": f"psp_{secrets.token_hex(8)}", "type": kind, "tr": p.tr, "vpa": vpa or p.vpa,
                     "amount_paise": p.amount_paise if amount_paise is None else amount_paise, "currency": "INR",
                     "utr": utr or f"{secrets.randbelow(10**12):012d}", "occurred_at": iso(now()), "sandbox": True,
                     "source": source})


def reconcile(p: Payment | None, e: dict, sig_ok: bool) -> str:
    if not sig_ok or p is None:
        return "UNVERIFIED"
    if e["type"] == "reversal":
        return "REVERSED"
    if e["type"] in ("pending", "failure"):
        return "PENDING" if e["type"] == "pending" else "FAILED"
    if e["vpa"] != p.vpa or e["currency"] != "INR" or e["amount_paise"] > p.amount_paise:
        return "MISMATCH"
    if e["amount_paise"] < p.amount_paise:
        return "PARTIAL"
    return "MATCHED" if now() <= p.expires_at + timedelta(minutes=30) else "UNVERIFIED"


STATUS = {"pending": "pending", "success": "success", "failure": "failed", "reversal": "reversed"}


def _can_move(old: str, new: str) -> bool:
    """Events can arrive late or out of order: a reversal is final, and a paid payment can only be reversed."""
    if old == "reversed":
        return False
    return new == "reversed" if old in ("success", "exception") else True


def matched_event(p: Payment) -> PspEvent | None:
    """The signed success the money moved on: the right payee, the full amount, in time. Its UTR is the real one."""
    return next((e for e in reversed(p.events) if e.type == "success" and e.sig_valid and e.recon_status == "MATCHED"), None)


def ingest(db: DB, body: dict) -> PspEvent:
    """Webhook handler: verify the PSP signature, dedupe on event_id, reconcile against the envelope."""
    e, sig = body.get("event") or {}, body.get("sig", "")
    required = {"event_id", "type", "tr", "vpa", "amount_paise", "currency", "utr"}
    if not required <= e.keys() or e["type"] not in STATUS:
        raise HTTPException(422, "malformed event")
    sig_ok = verify(public_b64(load_or_create(PSP_KEY_ID)), e, sig)  # before dedupe: a forged event cannot claim an id
    if sig_ok and (existing := db.query(PspEvent).filter_by(event_id=e["event_id"], sig_valid=True).first()):
        return existing  # idempotent replay
    p = db.query(Payment).filter_by(tr=e["tr"]).first()
    status = reconcile(p, e, sig_ok)
    ev = PspEvent(event_id=e["event_id"] if sig_ok else f"unsigned:{uuid.uuid4().hex}", payment_id=p.id if p else None,
                  type=e["type"], vpa=e["vpa"], amount_paise=e["amount_paise"], currency=e["currency"], tr=e["tr"],
                  utr=e["utr"], raw=e, sig_valid=sig_ok, recon_status=status)
    db.add(ev)
    new = STATUS[e["type"]] if e["type"] != "success" or status == "MATCHED" else "exception"  # wrong payee, part, late
    if p and sig_ok and _can_move(p.psp_status, new):
        p.psp_status, p.recon_status = new, status
    try:
        db.flush()
    except IntegrityError:  # the same signed event delivered twice at once: the first one counts
        db.rollback()
        if dup := db.query(PspEvent).filter_by(event_id=e["event_id"]).first():
            return dup
        raise
    audit.record(db, PSP_KEY_ID, "psp.event", ev.id, {"type": e["type"], "recon": status, "sig_valid": sig_ok})
    return ev
