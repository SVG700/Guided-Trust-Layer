"""Hash-chained audit log. verify_chain() detects any edited or deleted row."""
import hashlib

from sqlalchemy.orm import Session as DB

from .models import AuditEvent, now
from .signing import canonical

GENESIS = "0" * 64


def _digest(prev: str, at, actor, action, object_id, detail) -> str:
    body = canonical({"prev": prev, "at": at.isoformat(), "actor": actor, "action": action,
                      "object": object_id, "detail": detail})
    return hashlib.sha256(body).hexdigest()


def record(db: DB, actor: str, action: str, object_id: str | None = None, detail: dict | None = None):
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
