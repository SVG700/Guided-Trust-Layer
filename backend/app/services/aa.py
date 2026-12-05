"""SIMULATED Account Aggregator fetch: the shop's bank statement, reduced to UPI credits.

Real life: the shop owner approves a consent in an AA app (with OTP there), the bank (FIP) sends the encrypted statement
to us (FIU), and we keep only UPI credits. Here the "bank" is this module: it returns
  - every payment to the shop that went through our check and the provider reported as success (same UTR), and
  - credits paid directly from other UPI apps, generated deterministically per 20-minute slot, so re-fetching never
    duplicates or changes history.
"""
import hashlib
import random
from datetime import datetime, timedelta

from sqlalchemy.orm import Session as DB

from ..models import BankCredit, BankLink, Merchant, Payment, now
from .payments import matched_event

SLOT = timedelta(minutes=20)
FIRST_FETCH = timedelta(hours=8)  # on linking, pull the day so far
APPS = [("ybl", "PhonePe"), ("ibl", "PhonePe"), ("paytm", "Paytm"), ("ptyes", "Paytm"), ("okaxis", "Google Pay"),
        ("oksbi", "Google Pay"), ("okicici", "Google Pay"), ("upi", "BHIM")]
NAMES = ["ravi", "meena", "arjun", "fatima", "deepa", "joseph", "suresh", "anita", "karthik", "nisha"]
RUPEES = [20, 30, 40, 50, 60, 80, 100, 120, 150, 200, 240, 300, 450]
APP_BY_HANDLE = dict(APPS)


def account_for(m: Merchant) -> str:
    return f"Demo Bank ••{int(hashlib.sha256(m.id.encode()).hexdigest(), 16) % 9000 + 1000}"


def mask(vpa: str) -> str:
    name, _, handle = vpa.partition("@")
    return f"{name[:2]}•••@{handle}"


def _slot_index(t: datetime) -> int:
    return int((t - datetime(2020, 1, 1)).total_seconds() // SLOT.total_seconds())


def fetch(db: DB, m: Merchant, link: BankLink) -> int:
    """Pull credits from the last fetch up to now. Returns how many new credits were stored."""
    end = min(now(), link.expires_at)
    start = link.fetched_until or (link.created_at - FIRST_FETCH)
    have = {r for (r,) in db.query(BankCredit.ref).filter_by(merchant_id=m.id)}
    vpas = [d.vpa for d in m.destinations]
    new = []
    # 1. Payments that went through our check: the bank statement carries the same UTR the provider reported.
    # shortcut: a later reversal is not mirrored as a debit line; a real statement import would read debits too.
    for p in db.query(Payment).filter(Payment.vpa.in_(vpas), Payment.psp_status == "success", Payment.created_at <= end):
        e = matched_event(p)  # the signed, matched success: a later unsigned or partial event is not the bank line
        if e and e.utr not in have:
            new.append(BankCredit(merchant_id=m.id, ref=e.utr, amount_paise=p.amount_paise, app="Checked through us",
                                  payer="—", vpa=p.vpa, payment_id=p.id, at=e.received_at or p.created_at))
            have.add(e.utr)
    # 2. Customers who paid the QR directly from their UPI app, without our check.
    if vpas:
        for k in range(_slot_index(start), _slot_index(end) + 1):
            rng = random.Random(f"{m.id}:{k}")
            if rng.random() > 0.45:
                continue
            at = datetime(2020, 1, 1) + SLOT * k + timedelta(seconds=rng.randrange(int(SLOT.total_seconds())))
            ref = str(int(hashlib.sha256(f"{m.id}:{k}".encode()).hexdigest(), 16))[:12]
            ist_hour = (at + timedelta(hours=5, minutes=30)).hour
            if not (start <= at <= end) or ref in have or not 7 <= ist_hour < 22:  # shop hours, India time
                continue
            handle, app = rng.choice(APPS)
            new.append(BankCredit(merchant_id=m.id, ref=ref, amount_paise=rng.choice(RUPEES) * 100, app=app,
                                  payer=mask(f"{rng.choice(NAMES)}{rng.randrange(10, 99)}@{handle}"),
                                  vpa=rng.choice(vpas), payment_id=None, at=at))
            have.add(ref)
    db.add_all(new)
    link.fetched_until = end
    return len(new)
