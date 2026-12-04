"""Sandbox UPI: a demo payer app with a pretend bank account. SIMULATED: no real bank, no real money.

It opens upi://pay links like any UPI app, asks for a demo PIN (never a real UPI PIN), debits the pretend balance,
and reports to Guided Trust through the same signed gateway event a real PSP webhook would send.
"""
import re
import secrets
from datetime import timedelta
from decimal import Decimal, InvalidOperation
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import Field
from sqlalchemy.orm import Session as DB

from .. import audit
from ..config import ENVELOPE_TTL_S
from ..db import get_db
from ..models import Payment, SandboxAccount, SandboxTxn, now
from ..schemas import Strict
from ..security import _th, check_password, hash_password
from ..services import payments

router = APIRouter(prefix="/api/sandbox", tags=["sandbox upi (simulated)"])
START_BALANCE = 10_000_00  # ₹10,000 of pretend money
MAX_PIN_TRIES = 3
PIN = r"^\d{4}(\d{2})?$"  # 4 or 6 digits, like UPI


def me(x_sandbox_token: str | None = Header(None), db: DB = Depends(get_db)) -> SandboxAccount:
    a = x_sandbox_token and db.query(SandboxAccount).filter_by(token_hash=_th(x_sandbox_token)).first()
    if not a:
        raise HTTPException(401, "SANDBOX_SIGN_IN: set up Sandbox UPI first")
    return a


def _txn(t: SandboxTxn) -> dict:
    return {"id": t.id, "payee_vpa": t.payee_vpa, "payee_name": t.payee_name, "amount_paise": t.amount_paise,
            "status": t.status, "reason": t.reason, "utr": t.utr, "payment_id": t.payment_id,
            "at": t.created_at.isoformat() + "Z"}


def _account(db: DB, a: SandboxAccount) -> dict:
    txns = db.query(SandboxTxn).filter_by(account_id=a.id).order_by(SandboxTxn.created_at.desc()).limit(30)
    return {"vpa": a.vpa, "name": a.name, "bank": "Sandbox Bank", "account": "XXXX4821", "balance_paise": a.balance_paise,
            "locked": a.failed_pins >= MAX_PIN_TRIES, "txns": [_txn(t) for t in txns], "simulated": True}


class NewAccount(Strict):
    name: str = Field(min_length=2, max_length=40)
    pin: str = Field(pattern=PIN)


@router.post("/accounts")
def create_account(req: NewAccount, db: DB = Depends(get_db)):
    slug = re.sub(r"[^a-z]", "", req.name.lower())[:12] or "payer"
    token = secrets.token_urlsafe(32)
    a = SandboxAccount(vpa=f"{slug}{secrets.randbelow(10**4):04d}@sandbox", name=req.name.strip(), balance_paise=START_BALANCE,
                       pin_hash=hash_password(req.pin), token_hash=_th(token))
    db.add(a)
    db.commit()
    return {"token": token, **_account(db, a)}


@router.get("/me")
def account(a: SandboxAccount = Depends(me), db: DB = Depends(get_db)):
    return _account(db, a)


class TopUp(Strict):
    amount_paise: int = Field(gt=0, le=START_BALANCE)


@router.post("/topup")
def topup(req: TopUp, a: SandboxAccount = Depends(me), db: DB = Depends(get_db)):
    a.balance_paise = min(a.balance_paise + req.amount_paise, 10 * START_BALANCE)
    db.commit()
    return _account(db, a)


class PayIn(Strict):
    pa: str = Field(min_length=3, max_length=320)
    pn: str = Field("", max_length=120)
    am: str = Field(max_length=12)  # rupees as in the link, e.g. "20.00"
    tr: str = Field("", max_length=40)
    pin: str = Field(pattern=PIN)
    outcome: Literal["success", "failure", "pending"] = "success"  # what the pretend bank does: for demoing failures


def _guided_payment(db: DB, req: PayIn, paise: int) -> Payment | None:
    """The Guided Trust payment this link came from: by its reference if the link has one, else the newest approved
    payment to the same UPI ID for the same amount (personal-payee links carry no reference)."""
    # Only payments still waiting on a bank, to the same UPI ID for the same amount, that Sandbox UPI has not paid yet.
    paid = db.query(SandboxTxn.payment_id).filter(SandboxTxn.payment_id.isnot(None), SandboxTxn.status != "failed")
    q = db.query(Payment).filter(Payment.psp_status.in_(("approved", "cancelled", "failed")), Payment.id.notin_(paid),
                                 Payment.vpa == req.pa.strip().lower(), Payment.amount_paise == paise)
    if req.tr:
        return q.filter_by(tr=req.tr).first()
    # shortcut: personal-payee links carry no reference, so two payers sending the same amount to the same UPI ID
    # within the window can be confused; a real PSP matches on its own transaction id.
    since = now() - timedelta(seconds=ENVELOPE_TTL_S + 600)  # the 5-minute envelope plus time spent in the UPI app
    return q.filter(Payment.created_at >= since).order_by(Payment.created_at.desc()).first()


@router.post("/pay")
def pay(req: PayIn, a: SandboxAccount = Depends(me), db: DB = Depends(get_db)):
    try:
        d = Decimal(req.am)
        if not d.is_finite() or d != d.quantize(Decimal("0.01")):
            raise ValueError
        paise = int(d * 100)
    except (InvalidOperation, ValueError, OverflowError):
        raise HTTPException(422, "INVALID_AMOUNT: amount must be like 20.00")
    if not 0 < paise <= 1_00_000_00:
        raise HTTPException(422, "INVALID_AMOUNT: ₹0.01 to ₹1,00,000")
    if a.failed_pins >= MAX_PIN_TRIES:
        raise HTTPException(423, "PIN_LOCKED: too many wrong PINs; set up Sandbox UPI again")
    if not check_password(req.pin, a.pin_hash):
        a.failed_pins += 1
        db.commit()
        left = MAX_PIN_TRIES - a.failed_pins
        raise HTTPException(400, f"WRONG_PIN: incorrect PIN, {left} {'try' if left == 1 else 'tries'} left" if left else
                            "PIN_LOCKED: too many wrong PINs; set up Sandbox UPI again")
    a.failed_pins = 0

    kind, reason, code = req.outcome, None, "00"
    # shortcut: read-then-write on balance and PIN tries; fine for one demo phone, use a conditional UPDATE for real load.
    if kind != "failure" and paise > a.balance_paise:
        kind, reason, code = "failure", "Insufficient balance", "Z9"
    elif kind == "failure":
        reason, code = "Declined by the bank (sandbox)", "U30"
    elif kind == "pending":
        reason, code = "Bank is taking longer than usual", "BT"
    if kind != "failure":
        a.balance_paise -= paise  # pending holds the money, like a real UPI timeout

    utr = f"{secrets.randbelow(10**12):012d}"
    p = _guided_payment(db, req, paise)
    t = SandboxTxn(account_id=a.id, payee_vpa=req.pa.strip().lower(), payee_name=req.pn or req.pa, amount_paise=paise,
                   status={"success": "success", "failure": "failed", "pending": "pending"}[kind], reason=reason, utr=utr,
                   payment_id=p and p.id)
    db.add(t)
    if p:  # tell Guided Trust through the same signed gateway event a real PSP webhook sends
        payments.ingest(db, payments.simulate(p, kind, amount_paise=paise, vpa=t.payee_vpa, utr=utr, source="sandbox_upi"))
    audit.record(db, a.id, "sandbox.pay", t.id, {"vpa": t.payee_vpa, "amount_paise": paise, "status": t.status,
                                                  "utr": utr, "payment_id": t.payment_id})
    db.commit()
    status = {"success": "SUCCESS", "failure": "FAILURE", "pending": "SUBMITTED"}[kind]
    reply = f"txnId={t.id}&responseCode={code}&Status={status}&txnRef={req.tr or t.id}&ApprovalRefNo={utr}"
    return {"txn": _txn(t), "response": reply, "balance_paise": a.balance_paise, "simulated": True}
