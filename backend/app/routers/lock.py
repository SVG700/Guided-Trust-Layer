"""R2a digital-arrest lock: the payer's phone reports call state; only the trusted person or a long cooling-off
releases the payment. No button on the payer's phone does.

Release takes three proofs: the call has ended (the payer's phone), the trusted person approved with their fingerprint
or face on their own phone (a signature over this lock, amount and payee), and the two of them spoke on a fresh call
(the payer types the code the trusted person reads out)."""
import hmac
import secrets
import time
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy.orm import Session as DB

from .. import audit, config
from ..db import get_db
from ..engine import RECENT_CALL_S
from ..models import ApproverKey, CallLock, Check, LockApproval, Payment, TrustedLink, TrustedRequest, User, now
from ..services import approval_proof as proof
from ..schemas import Strict
from ..security import current_user

router = APIRouter(prefix="/api")


def contact_for(db: DB, user: User | None) -> tuple[User | None, str | None]:
    """The payer's trusted person, if one was set long enough ago to be trusted. Returns (contact, why_not)."""
    if not user:
        return None, "NO_ACCOUNT"
    _promote(db, user)
    link = db.get(TrustedLink, user.id)
    if not link:
        return None, "NO_TRUSTED_PERSON"
    if (now() - link.set_at).total_seconds() < config.CONTACT_CHANGE_S:
        return None, "TRUSTED_PERSON_TOO_NEW"  # a scammer on the line cannot install themselves as the approver
    return db.get(User, link.contact_user_id), None


def _tainted(c: Check) -> bool:
    """This check happened during or just after a call (or was paused or locked for one)."""
    x, r = c.inputs.get("context") or {}, (c.inputs.get("context") or {}).get("recent_call_s")
    return bool(x.get("call_active") or x.get("screen_share") or (r is not None and r <= RECENT_CALL_S)
                or c.signal.get("rule_id") in ("R2", "R2a"))


def payee_history(db: DB, user: User | None, vpa: str, call_active: bool, client_first_time: bool,
                  verified_merchant: bool) -> dict:
    """What the server knows about this payer and payee; the phone's own claims are not trusted for these."""
    if not user:  # anonymous: no history to go on
        return dict(first_time_payee=client_first_time and not verified_merchant, payee_vetted=verified_merchant,
                    payee_marked=False, ignored_hang_up=False)
    t = now()
    # Established: a payment made off any call over a day ago. Tranches paid during a scam never count.
    vetted = verified_merchant or any(
        p.created_at <= t - timedelta(days=1) and not _tainted(p.check)
        for p in db.query(Payment).filter(Payment.user_id == user.id, Payment.vpa == vpa)) or (not call_active and any(
        # Off any call, within an hour of the trusted person approving this payee (fingerprint + code typed), the
        # payer may start the genuine payment again. On a call it locks as always: a replayed scam still stops.
        lk.check.parsed.get("pa") == vpa and (r := released_at(lk)) is not None and t - r <= timedelta(hours=1)
        for lk in db.query(CallLock).filter(CallLock.user_id == user.id, CallLock.status == "approved",
                                            CallLock.created_at >= t - timedelta(days=1))))
    # shortcut: filters the payer's last 72 hours of checks in Python; index the payee VPA for real volume.
    recent = [c for c in db.query(Check).filter(Check.user_id == user.id, Check.created_at >= t - timedelta(hours=72))
              if c.parsed.get("pa") == vpa]
    last = max(recent, key=lambda c: c.created_at, default=None)  # the latest try at this payee was a big pause
    ignored = call_active and last is not None and last.signal.get("rule_id") == "R2" \
        and "HANG_UP_OR_LOCK" in last.signal.get("reasons", []) and 30 <= (t - last.created_at).total_seconds() <= RECENT_CALL_S
    return dict(first_time_payee=not vetted, payee_vetted=vetted,
                payee_marked=not vetted and any(_tainted(c) for c in recent), ignored_hang_up=ignored)


def open_lock(db: DB, check: Check, user: User | None, contact: User | None, on_call: bool) -> CallLock:
    if user:  # a new check replaces this payer's older open locks: one request at a time for the trusted person
        for old in db.query(CallLock).filter(CallLock.user_id == user.id,
                                             CallLock.status.in_(("on_call", "waiting_contact", "cooling", "approved"))):
            if released_at(old) is None:  # approved but its code never typed: its code must not linger on their screen
                old.status = "expired"
    lk = CallLock(check_id=check.id, user_id=user and user.id, contact_user_id=contact and contact.id)
    db.add(lk)
    _call_state(lk, on_call)
    db.flush()
    audit.record(db, user.id if user else "anonymous", "lock.opened", lk.id,
                 {"check_id": check.id, "contact": contact and contact.username, "status": lk.status})
    return lk


def _call_state(lk: CallLock, on_call: bool) -> None:
    if lk.status in ("approved", "declined", "expired"):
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
        return lk.approval.callback_at if lk.approval and lk.approval.callback_ok else None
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
            "decided_at": z(lk.decided_at), "note": lk.note,
            "needs_code": lk.status == "approved" and not (lk.approval and lk.approval.callback_ok),
            "approved_with": lk.approval and lk.approval.proof and lk.approval.proof["kind"]}


def _own_lock(db: DB, lock_id: str, user: User | None) -> CallLock:
    lk = db.get(CallLock, lock_id)
    if not lk:
        raise HTTPException(404, "not found")
    if lk.user_id and not (user and user.id == lk.user_id):
        raise HTTPException(403, "not your payment")
    return lk


REOPEN_WINDOW = timedelta(hours=24)
ASK_AGAIN_GAP_S = 60  # the payer can ask again a minute after a stop: enough to stop a scammer hammering the button


def _reopen(db: DB, lk: CallLock, actor: str, by: str) -> CallLock:
    """A stop is not the end: the same payment can go back to the trusted person, who decides again (fingerprint)."""
    if lk.status != "declined":
        raise HTTPException(409, f"NOT_STOPPED: {lk.status}")
    if now() - lk.created_at > REOPEN_WINDOW:
        raise HTTPException(409, "TOO_OLD: check the payment again")
    lk.status = "waiting_contact" if lk.call_ended_at else "on_call"
    lk.decided_at, lk.note = None, None
    if lk.approval:  # the old answer (and its fingerprint proof) stays in the audit log only
        a = lk.approval
        a.nonce = a.challenge_expires = a.key_id = a.proof = a.callback_code = a.callback_at = None
        a.callback_ok, a.attempts = False, 0
    audit.record(db, actor, "lock.reopened", lk.id, {"by": by, "status": lk.status})
    db.commit()
    return lk


@router.get("/locks/mine")
def my_locks(db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """The payer's locked payments from the last day that are not paid yet, so they can always get back to one."""
    if not user:
        return {"locks": []}
    rows = (db.query(CallLock).filter(CallLock.user_id == user.id, CallLock.created_at >= now() - REOPEN_WINDOW,
                                      CallLock.status != "expired")
            .order_by(CallLock.created_at.desc()).limit(10).all())
    paid = {p.check_id for p in db.query(Payment).filter(Payment.check_id.in_([lk.check_id for lk in rows]))}
    out, payees = [], set()
    for lk in rows:  # newest first: only the latest lock per payee, the rest are replaced tries
        vpa = lk.check.parsed.get("pa")
        if vpa not in payees and lk.check_id not in paid and released_at(lk) is None:  # unlocked: account free, off Home
            out.append(lock_dict(db, lk))
        payees.add(vpa)
    return {"locks": out[:3]}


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


@router.post("/approvals/{lock_id}/call-ended")
def contact_saw_call_end(lock_id: str, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """The trusted person called the payer themselves and the scam call is over. Same move as the payer's phone
    sensing the hang-up; if the payer's phone later sees the call again, the lock goes back to on_call."""
    lk = _contact_lock(db, lock_id, user)
    if lk.status == "on_call":
        _call_state(lk, False)
        audit.record(db, user.id, "lock.call_state", lk.id, {"from": "on_call", "to": lk.status, "call_active": False,
                                                              "source": "trusted_person"})
        db.commit()
    return lock_dict(db, lk)


@router.get("/approvals")
def my_approvals(db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """Locks where I am the trusted person: open ones, and those decided in the last hour."""
    if not user:
        raise HTTPException(401, "sign in")
    since = now() - REOPEN_WINDOW
    rows = (db.query(CallLock).filter(CallLock.contact_user_id == user.id, CallLock.created_at >= now() - timedelta(days=1))
            .order_by(CallLock.created_at.desc()).limit(20).all())
    out = []
    for lk in rows:
        if lk.status in ("on_call", "waiting_contact") or (lk.status != "expired" and lk.decided_at and lk.decided_at >= since):
            d = lock_dict(db, lk)
            if d["needs_code"] and lk.approval:  # approvals from before fingerprint proof have none: they stay locked
                d["callback_code"] = lk.approval.callback_code  # for the trusted person to read out on a fresh call
            out.append(d)
    return {"approvals": out, "key": key_status(db, user), **asked_of_me(db, user)}  # Home shows both


MAX_KEYS = 5  # devices one trusted person may approve from (phone, laptop passkey, a new phone ...)


def active_keys(db: DB, user: User) -> list[ApproverKey]:
    """Every device the trusted person set up, newest first. Setting up a second device does not switch off the first."""
    return db.query(ApproverKey).filter_by(user_id=user.id, active=True).order_by(ApproverKey.created_at.desc()).all()


def active_key(db: DB, user: User) -> ApproverKey | None:
    keys = active_keys(db, user)
    return keys[0] if keys else None


def _usable_at(k: ApproverKey):
    return k.created_at + timedelta(seconds=config.APPROVER_KEY_COOLING_S)


def key_status(db: DB, user: User) -> dict:
    keys = active_keys(db, user)
    if not keys:
        return {"enrolled": False}
    k, usable = keys[0], min(_usable_at(x) for x in keys)
    return {"enrolled": True, "key_id": k.id, "kind": k.kind, "credential_id": k.credential_id, "devices": len(keys),
            "kinds": sorted({x.kind for x in keys}), "credential_ids": [x.credential_id for x in keys],
            "created_at": k.created_at.isoformat() + "Z", "usable_at": usable.isoformat() + "Z", "usable": now() >= usable}


@router.get("/approver-keys/me")
def my_key(db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    if not user:
        raise HTTPException(401, "sign in")
    return key_status(db, user)


# shortcut: enrolment challenges live in this process (one worker); move to the database or Redis for more.
_enrol: dict[str, tuple[bytes, float]] = {}


@router.post("/approver-keys/begin")
def begin_enrol(user: User | None = Depends(current_user)):
    if not user:
        raise HTTPException(401, "sign in")
    nonce = secrets.token_bytes(32)
    _enrol[user.id] = (nonce, time.monotonic() + config.CHALLENGE_TTL_S)
    return {"challenge": proof.b64u(nonce), "user_handle": proof.b64u(user.id.encode()), "username": user.username,
            "display_name": user.display_name}


class EnrolIn(Strict):
    kind: Literal["webauthn", "android_keystore"]
    credential_id: str = Field(max_length=400)
    public_key: str = Field(max_length=400)  # base64 SubjectPublicKeyInfo
    client_data_json: str | None = Field(None, max_length=4000)
    authenticator_data: str | None = Field(None, max_length=4000)


@router.post("/approver-keys")
def enrol(req: EnrolIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """Register the fingerprint/face-locked key of this device, with its own cooling-off. Other devices keep working;
    setting up the same device again (same credential id) replaces only that device's key."""
    if not user:
        raise HTTPException(401, "sign in")
    nonce, exp = _enrol.pop(user.id, (b"", 0.0))
    if time.monotonic() > exp:
        raise HTTPException(409, "ENROL_EXPIRED: start again")
    try:
        proof.public_key(req.public_key)
        proof.check_enrolment(req.kind, req.model_dump(), nonce)
    except proof.ProofError as e:
        raise HTTPException(422, str(e))
    for i, old in enumerate(active_keys(db, user)):
        if old.credential_id == req.credential_id or i >= MAX_KEYS - 1:  # same device again, or the oldest past the cap
            old.active = False
    k = ApproverKey(user_id=user.id, kind=req.kind, credential_id=req.credential_id, public_key=req.public_key)
    db.add(k)
    db.flush()
    audit.record(db, user.id, "approver_key.enrolled", k.id, {"kind": req.kind})
    db.commit()
    return key_status(db, user)


def _contact_lock(db: DB, lock_id: str, user: User | None) -> CallLock:
    lk = db.get(CallLock, lock_id)
    if not lk:
        raise HTTPException(404, "not found")
    if not user or user.id != lk.contact_user_id:
        raise HTTPException(403, "only the payer's trusted person can decide")
    if lk.status in ("approved", "declined", "expired"):
        raise HTTPException(409, f"ALREADY_DECIDED: {lk.status}")
    return lk


def _usable_keys(db: DB, user: User) -> list[ApproverKey]:
    keys = active_keys(db, user)
    if not keys:
        raise HTTPException(409, "NO_APPROVER_KEY: set up fingerprint approval first")
    usable = [k for k in keys if now() >= _usable_at(k)]
    if not usable:
        raise HTTPException(409, f"KEY_TOO_NEW: usable from {key_status(db, user)['usable_at']}")
    return usable


class ChallengeIn(Strict):
    decision: Literal["approve", "decline"] = "approve"


@router.post("/approvals/{lock_id}/challenge")
def approval_challenge(lock_id: str, req: ChallengeIn | None = None, db: DB = Depends(get_db),
                       user: User | None = Depends(current_user)):
    """A one-time challenge naming the decision, lock, amount and payee, for the trusted person's phone to sign."""
    decision = (req or ChallengeIn()).decision
    lk = _contact_lock(db, lock_id, user)
    if decision == "approve" and lk.status == "on_call":
        raise HTTPException(409, "STILL_ON_CALL: they must hang up before you can say yes")
    keys = _usable_keys(db, user)
    a = lk.approval or LockApproval(lock_id=lk.id)
    db.add(a)
    a.nonce, a.challenge_expires = proof.b64u(secrets.token_bytes(16)), now() + timedelta(seconds=config.CHALLENGE_TTL_S)
    stmt = proof.statement(lk.id, lk.check.amount_paise, lk.check.parsed["pa"], a.nonce, decision)
    db.commit()
    return {"challenge": proof.b64u(proof.challenge(stmt)), "statement": stmt, "expires_at": a.challenge_expires.isoformat() + "Z",
            "key": {"kind": keys[0].kind, "credential_id": keys[0].credential_id},  # newest: what older apps sign with
            "keys": [{"kind": k.kind, "credential_id": k.credential_id} for k in keys]}


class ProofIn(Strict):
    client_data_json: str | None = Field(None, max_length=4000)
    authenticator_data: str | None = Field(None, max_length=4000)
    signature: str = Field(max_length=400)
    credential_id: str | None = Field(None, max_length=400)  # which of the person's devices signed; older apps leave it out


class DecideIn(Strict):
    decision: Literal["approve", "decline"]
    note: str = Field("", max_length=200)
    proof: ProofIn | None = None  # yes and stop both need the trusted person's fingerprint: a stolen login can do neither


@router.post("/approvals/{lock_id}")
def decide_approval(lock_id: str, req: DecideIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    lk = _contact_lock(db, lock_id, user)
    extra = {}
    if req.decision == "approve" and lk.status == "on_call":
        raise HTTPException(409, "STILL_ON_CALL: they must hang up before you can say yes")
    if not req.proof:
        raise HTTPException(409, "PROOF_REQUIRED: confirm with your fingerprint or face")
    keys, a = _usable_keys(db, user), lk.approval
    if not a or not a.nonce or now() > a.challenge_expires:
        raise HTTPException(409, "CHALLENGE_EXPIRED: try again")
    # the decision is inside the signed statement, so a fingerprint for "stop" cannot be used to say yes
    stmt = proof.statement(lk.id, lk.check.amount_paise, lk.check.parsed["pa"], a.nonce, req.decision)
    # one use, pass or fail, spent in one UPDATE: the same proof sent twice at once cannot pass twice
    if not db.query(LockApproval).filter_by(lock_id=lk.id, nonce=a.nonce).update({"nonce": None}):
        raise HTTPException(409, "CHALLENGE_EXPIRED: try again")
    p = req.proof.model_dump(exclude={"credential_id"})
    tried = [k for k in keys if k.credential_id == req.proof.credential_id] or keys  # unnamed: any of their devices
    k, err = None, None
    for cand in tried:
        try:
            cand.sign_count = proof.verify(cand.kind, cand.public_key, cand.sign_count, p, proof.challenge(stmt))
            k = cand
            break
        except proof.ProofError as e:
            err = err or e
    if not k:
        audit.record(db, user.id, "lock.approval_rejected", lk.id, {"reason": str(err), "key_ids": [x.id for x in tried],
                                                                     "decision": req.decision})
        db.commit()
        raise HTTPException(403, f"PROOF_REJECTED: {err}")
    a.key_id = k.id
    a.proof = {"kind": k.kind, "key_id": k.id, "statement": stmt, **p, "verified_at": now().isoformat() + "Z"}
    if req.decision == "approve":
        a.callback_code = f"{secrets.randbelow(10_000):04d}"
        extra = {"callback_code": a.callback_code}
    lk.status = "approved" if req.decision == "approve" else "declined"
    lk.decided_at, lk.note = now(), req.note or None
    audit.record(db, user.id, f"lock.{lk.status}", lk.id, {"check_id": lk.check_id, "payer": lk.user_id,
                                                            "key_id": lk.approval and lk.approval.key_id})
    db.commit()
    return {**lock_dict(db, lk), **extra}


class CodeIn(Strict):
    code: str = Field(pattern=r"^\d{4}$")


@router.post("/locks/{lock_id}/callback")
def callback_code(lock_id: str, req: CodeIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """The payer types the code their trusted person read out on a fresh call: proof the two actually spoke."""
    lk = _own_lock(db, lock_id, user)
    a = lk.approval
    if lk.status != "approved" or not a or a.callback_ok:
        raise HTTPException(409, f"NO_CODE_EXPECTED: {lk.status}")
    # Count the try in one UPDATE before comparing, so parallel guesses cannot all read the same count and get
    # far more than CALLBACK_TRIES shots at a 4-digit code.
    counted = db.query(LockApproval).filter(LockApproval.lock_id == lk.id, LockApproval.attempts < config.CALLBACK_TRIES) \
        .update({LockApproval.attempts: LockApproval.attempts + 1}, synchronize_session=False)
    db.refresh(a)
    if counted and hmac.compare_digest(req.code, a.callback_code or ""):
        if not a.callback_ok:
            a.callback_ok, a.callback_at = True, now()
            audit.record(db, user.id if user else "anonymous", "lock.callback_ok", lk.id, {})
    else:
        if a.attempts >= config.CALLBACK_TRIES and not a.callback_ok:  # someone is guessing: shut it
            lk.status, lk.note, lk.decided_at = "declined", "too many wrong call-back codes", now()
        audit.record(db, user.id if user else "anonymous", "lock.callback_wrong", lk.id, {"attempts": a.attempts})
        db.commit()
        raise HTTPException(409, f"WRONG_CODE: that is not the code they read. {max(0, config.CALLBACK_TRIES - a.attempts)} tries left")
    db.commit()
    return lock_dict(db, lk)


@router.post("/locks/{lock_id}/ask-again")
def ask_again(lock_id: str, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """The payer sends a stopped payment back to their trusted person for a fresh decision."""
    lk = _own_lock(db, lock_id, user)
    if not lk.contact_user_id:
        raise HTTPException(409, "NO_TRUSTED_PERSON")
    if lk.decided_at and (now() - lk.decided_at).total_seconds() < ASK_AGAIN_GAP_S:
        raise HTTPException(409, "TOO_SOON: ask again in a minute")
    return lock_dict(db, _reopen(db, lk, user.id if user else "anonymous", "payer"))


@router.post("/approvals/{lock_id}/reopen")
def reopen(lock_id: str, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """The trusted person changes their mind about a stop: the request opens again, and they decide with their fingerprint."""
    lk = db.get(CallLock, lock_id)
    if not lk:
        raise HTTPException(404, "not found")
    if not user or user.id != lk.contact_user_id:
        raise HTTPException(403, "only the payer's trusted person can reopen this")
    return lock_dict(db, _reopen(db, lk, user.id, "trusted_person"))


# --- Choosing a trusted person -----------------------------------------------------------------------------------
# The payer names another account; that person accepts on their own phone; CONTACT_CHANGE_S later they take over.
# Until then the old trusted person still decides, so a scammer on the line gains nothing by being named.
OPEN_REQ = ("pending", "accepted")


def _open_request(db: DB, user: User) -> TrustedRequest | None:
    return db.query(TrustedRequest).filter(TrustedRequest.user_id == user.id, TrustedRequest.status.in_(OPEN_REQ)) \
        .order_by(TrustedRequest.created_at.desc()).first()


def _active_from(r: TrustedRequest):
    return r.accepted_at and r.accepted_at + timedelta(seconds=config.CONTACT_CHANGE_S)


def _promote(db: DB, user: User) -> None:
    """An accepted request whose waiting time is over becomes the trusted person."""
    r = _open_request(db, user)
    if not r or r.status != "accepted" or now() < _active_from(r):
        return
    link = db.get(TrustedLink, user.id) or TrustedLink(user_id=user.id)
    db.add(link)
    link.contact_user_id, link.relation, link.set_at = r.contact_user_id, None, r.accepted_at
    r.status = "active"
    user.trusted_contact = db.get(User, r.contact_user_id).display_name
    audit.record(db, user.id, "trusted.active", r.id, {"contact": r.contact_user_id})
    db.flush()


def _person(u: User | None) -> dict | None:
    return u and {"username": u.username, "display_name": u.display_name}


def _req_dict(db: DB, r: TrustedRequest) -> dict:
    z = lambda d: d and d.isoformat() + "Z"
    return {"id": r.id, "status": r.status, "payer": _person(db.get(User, r.user_id)),
            "contact": _person(db.get(User, r.contact_user_id)), "created_at": z(r.created_at),
            "accepted_at": z(r.accepted_at), "active_from": z(_active_from(r))}


@router.get("/trusted-person")
def trusted_person(db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """My trusted person and any change in progress; and requests where someone named me (or is replacing me)."""
    if not user:
        raise HTTPException(401, "sign in")
    _promote(db, user)
    db.commit()
    link = db.get(TrustedLink, user.id)
    r = _open_request(db, user)
    last = db.query(TrustedRequest).filter_by(user_id=user.id).order_by(TrustedRequest.created_at.desc()).first()
    return {"declined": last and last.status == "declined" and _req_dict(db, last),  # so the payer learns they said no
            "active": link and {**_person(db.get(User, link.contact_user_id)), "relation": link.relation,
                                "since": link.set_at.isoformat() + "Z"},
            "change": r and _req_dict(db, r), **asked_of_me(db, user), "key": key_status(db, user),
            "trusted_for": [_person(db.get(User, x.user_id)) for x in db.query(TrustedLink).filter_by(contact_user_id=user.id)]}


def asked_of_me(db: DB, user: User) -> dict:
    """Requests naming me (to accept), and changes that will replace me as someone's trusted person (so I can call them)."""
    mine = [x.user_id for x in db.query(TrustedLink).filter_by(contact_user_id=user.id)]
    others = db.query(TrustedRequest).filter(TrustedRequest.status.in_(OPEN_REQ),
                                              (TrustedRequest.contact_user_id == user.id) | TrustedRequest.user_id.in_(mine)) \
        .filter(TrustedRequest.user_id != user.id).order_by(TrustedRequest.created_at.desc()).limit(10).all()
    others = [x for x in others if x.status == "pending" or now() < _active_from(x)]  # past its wait: already in effect
    return {"asks": [_req_dict(db, x) for x in others if x.contact_user_id == user.id],
            "leaving": [_req_dict(db, x) for x in others if x.contact_user_id != user.id]}


class TrustedIn(Strict):
    username: str = Field(min_length=1, max_length=64)


@router.post("/trusted-person")
def name_trusted_person(req: TrustedIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    if not user:
        raise HTTPException(401, "sign in")
    c = db.query(User).filter_by(username=req.username.strip().lower()).first()
    if not c or c.role != "customer":
        raise HTTPException(404, "NO_SUCH_PERSON: no one uses this app with that username. Check it with them")
    if c.id == user.id:
        raise HTTPException(409, "NOT_YOURSELF: choose someone else. They must be able to stop a payment you are pushed into")
    link = db.get(TrustedLink, user.id)
    if link and link.contact_user_id == c.id:
        raise HTTPException(409, f"ALREADY_TRUSTED: {c.display_name} is already your trusted person")
    if old := _open_request(db, user):
        old.status = "cancelled"
    r = TrustedRequest(user_id=user.id, contact_user_id=c.id)
    db.add(r)
    db.flush()
    audit.record(db, user.id, "trusted.requested", r.id, {"contact": c.id})
    db.commit()
    return trusted_person(db, user)


@router.post("/trusted-person/cancel")
def cancel_trusted_change(db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    if not user:
        raise HTTPException(401, "sign in")
    if r := _open_request(db, user):
        r.status = "cancelled"
        audit.record(db, user.id, "trusted.cancelled", r.id, {})
        db.commit()
    return trusted_person(db, user)


class AnswerIn(Strict):
    accept: bool


@router.post("/trusted-person/requests/{req_id}")
def answer_trusted_request(req_id: str, req: AnswerIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """The named person says yes or no on their own phone. Yes starts the waiting time."""
    r = db.get(TrustedRequest, req_id)
    if not r or not user or r.contact_user_id != user.id:
        raise HTTPException(404, "not found")
    if r.status != "pending":
        raise HTTPException(409, f"ALREADY_ANSWERED: this request was {r.status}")
    r.status, r.accepted_at = ("accepted", now()) if req.accept else ("declined", None)
    audit.record(db, user.id, f"trusted.{r.status}", r.id, {"payer": r.user_id})
    db.commit()
    return trusted_person(db, user)
