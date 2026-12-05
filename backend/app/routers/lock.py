"""R2a digital-arrest lock: the payer's phone reports call state; only the trusted person (from their own account)
or a long cooling-off releases the payment. No button on the payer's phone does."""
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy.orm import Session as DB

from .. import audit, config
from ..db import get_db
from ..models import CallLock, Check, TrustedLink, User, now
from ..schemas import Strict
from ..security import current_user

router = APIRouter(prefix="/api")


def contact_for(db: DB, user: User | None) -> tuple[User | None, str | None]:
    """The payer's trusted person, if one was set long enough ago to be trusted. Returns (contact, why_not)."""
    if not user:
        return None, "NO_ACCOUNT"
    link = db.get(TrustedLink, user.id)
    if not link:
        return None, "NO_TRUSTED_PERSON"
    if (now() - link.set_at).total_seconds() < config.CONTACT_CHANGE_S:
        return None, "TRUSTED_PERSON_TOO_NEW"  # a scammer on the line cannot install themselves as the approver
    return db.get(User, link.contact_user_id), None


def open_lock(db: DB, check: Check, user: User | None, contact: User | None, on_call: bool) -> CallLock:
    lk = CallLock(check_id=check.id, user_id=user and user.id, contact_user_id=contact and contact.id)
    db.add(lk)
    _call_state(lk, on_call)
    db.flush()
    audit.record(db, user.id if user else "anonymous", "lock.opened", lk.id,
                 {"check_id": check.id, "contact": contact and contact.username, "status": lk.status})
    return lk


def _call_state(lk: CallLock, on_call: bool) -> None:
    if lk.status in ("approved", "declined"):
        return
    if on_call:  # the call came back (scammers call again): start over
        lk.status, lk.call_ended_at, lk.release_at = "on_call", None, None
    elif lk.status == "on_call":
        lk.call_ended_at = now()
        if lk.contact_user_id:
            lk.status = "waiting_contact"
        else:
            lk.status, lk.release_at = "cooling", lk.call_ended_at + timedelta(seconds=config.LOCK_COOLING_S)


def released_at(lk: CallLock):
    """When the lock let go, or None while it holds."""
    if lk.status == "approved":
        return lk.decided_at
    if lk.status == "cooling" and lk.release_at and now() >= lk.release_at:
        return lk.release_at
    return None


def lock_dict(db: DB, lk: CallLock) -> dict:
    c = lk.check
    contact = lk.contact_user_id and db.get(User, lk.contact_user_id)
    payer = lk.user_id and db.get(User, lk.user_id)
    z = lambda d: d and d.isoformat() + "Z"
    return {"lock_id": lk.id, "check_id": lk.check_id, "status": lk.status, "released": released_at(lk) is not None,
            "contact": contact and {"username": contact.username, "display_name": contact.display_name},
            "payer": payer and {"username": payer.username, "display_name": payer.display_name},
            "payee": {"vpa": c.parsed.get("pa"), "display_name": c.payee.get("display_name") or c.parsed.get("pn")},
            "amount_paise": c.amount_paise, "reasons": c.signal["reasons"], "context": c.inputs.get("context"),
            "created_at": z(lk.created_at), "call_ended_at": z(lk.call_ended_at), "release_at": z(lk.release_at),
            "decided_at": z(lk.decided_at), "note": lk.note}


def _own_lock(db: DB, lock_id: str, user: User | None) -> CallLock:
    lk = db.get(CallLock, lock_id)
    if not lk:
        raise HTTPException(404, "not found")
    if lk.user_id and not (user and user.id == lk.user_id):
        raise HTTPException(403, "not your payment")
    return lk


@router.get("/locks/{lock_id}")
def get_lock(lock_id: str, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    return lock_dict(db, _own_lock(db, lock_id, user))


class CallStateIn(Strict):
    call_active: bool
    screen_share: bool = False
    source: Literal["phone", "demo"] = "phone"  # phone: the Android audio mode; demo: the scenario panel


@router.post("/locks/{lock_id}/call-state")
def call_state(lock_id: str, req: CallStateIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """The phone says whether a call or screen share is still on. Hanging up moves the lock to the trusted person."""
    lk = _own_lock(db, lock_id, user)
    before = lk.status
    _call_state(lk, req.call_active or req.screen_share)
    if lk.status != before:
        audit.record(db, user.id if user else "anonymous", "lock.call_state", lk.id,
                     {"from": before, "to": lk.status, "call_active": req.call_active, "screen_share": req.screen_share,
                      "source": req.source})
    db.commit()
    return lock_dict(db, lk)


@router.get("/approvals")
def my_approvals(db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """Locks where I am the trusted person: open ones, and those decided in the last hour."""
    if not user:
        raise HTTPException(401, "sign in")
    since = now() - timedelta(hours=1)
    rows = (db.query(CallLock).filter(CallLock.contact_user_id == user.id, CallLock.created_at >= now() - timedelta(days=1))
            .order_by(CallLock.created_at.desc()).limit(20).all())
    return {"approvals": [lock_dict(db, lk) for lk in rows
                          if lk.status in ("on_call", "waiting_contact") or (lk.decided_at and lk.decided_at >= since)]}


class DecideIn(Strict):
    decision: Literal["approve", "decline"]
    note: str = Field("", max_length=200)


@router.post("/approvals/{lock_id}")
def decide_approval(lock_id: str, req: DecideIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    lk = db.get(CallLock, lock_id)
    if not lk:
        raise HTTPException(404, "not found")
    if not user or user.id != lk.contact_user_id:
        raise HTTPException(403, "only the payer's trusted person can decide")
    if lk.status in ("approved", "declined"):
        raise HTTPException(409, f"ALREADY_DECIDED: {lk.status}")
    if req.decision == "approve" and lk.status == "on_call":
        raise HTTPException(409, "STILL_ON_CALL: they must hang up before you can say yes")
    lk.status = "approved" if req.decision == "approve" else "declined"
    lk.decided_at, lk.note = now(), req.note or None
    audit.record(db, user.id, f"lock.{lk.status}", lk.id, {"check_id": lk.check_id, "payer": lk.user_id})
    db.commit()
    return lock_dict(db, lk)
