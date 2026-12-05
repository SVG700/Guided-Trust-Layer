"""Hash-chained audit log. verify_chain() detects any edited or deleted row."""
import hashlib
import threading

from fastapi import HTTPException

from sqlalchemy import event
from sqlalchemy.orm import Session
from sqlalchemy.orm import Session as DB

from .models import AuditEvent, now
from .signing import canonical

GENESIS = "0" * 64


def _digest(prev: str, at, actor, action, object_id, detail) -> str:
    body = canonical({"prev": prev, "at": at.isoformat(), "actor": actor, "action": action,
                      "object": object_id, "detail": detail})
    return hashlib.sha256(body).hexdigest()


# Two requests appending at once would both chain onto the same last entry and fork the log (the stage view's panes
# sign in together). Every write transaction takes this lock before its first write and holds it until it ends, so
# audit rows chain one after another, and the lock is always taken before the database's own write lock (the other
# order deadlocks SQLite into "database is locked").
# shortcut: a process lock, enough for one API worker; several workers or hosts need a DB row lock or a sequence.
_append = threading.Lock()
LOCK_WAIT_S = 30


def _take(session) -> None:
    if session.info.get("audit_lock") or session.info.get("no_audit_lock"):
        return
    if not _append.acquire(timeout=LOCK_WAIT_S):  # never write unlocked: two rows on one prev_hash fork the chain
        raise HTTPException(503, "BUSY: the server is busy, try again")
    session.info["audit_lock"] = True


def record(db: DB, actor: str, action: str, object_id: str | None = None, detail: dict | None = None):
    _take(db)
    last = db.query(AuditEvent).order_by(AuditEvent.seq.desc()).first()
    prev, at, detail = (last.hash if last else GENESIS), now(), detail or {}
    db.add(AuditEvent(at=at, actor=actor, action=action, object_id=object_id, detail=detail, prev_hash=prev,
                      hash=_digest(prev, at, actor, action, object_id, detail)))


def verify_chain(db: DB) -> tuple[bool, int | None]:
    prev = GENESIS
    for e in db.query(AuditEvent).order_by(AuditEvent.seq):
        if e.prev_hash != prev or e.hash != _digest(prev, e.at, e.actor, e.action, e.object_id, e.detail):
            return False, e.seq
        prev = e.hash
    return True, None


@event.listens_for(Session, "before_flush")
def _before_flush(session, _ctx, _instances):
    _take(session)


@event.listens_for(Session, "do_orm_execute")
def _before_bulk_write(state):  # query(...).update() / .delete() write without a flush
    if state.is_update or state.is_delete or state.is_insert:
        _take(state.session)


@event.listens_for(Session, "after_transaction_end")
def _release(session, transaction):
    if transaction.parent is None and session.info.pop("audit_lock", False):
        _append.release()
