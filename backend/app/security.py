"""Auth (password + server-side sessions), role checks, rate limiting, security headers."""
import hashlib
import hmac
import secrets
import time
from collections import defaultdict, deque
from datetime import timedelta

from fastapi import Depends, Header, HTTPException, Request
from sqlalchemy.orm import Session as DB

from .config import LOGIN_LIMIT_PER_MIN, RATE_LIMIT_PER_MIN, SESSION_HOURS
from .db import get_db
from .models import Session, User, now

ITER = 240_000


def hash_password(pw: str) -> str:
    salt = secrets.token_bytes(16)
    return f"pbkdf2${ITER}${salt.hex()}${hashlib.pbkdf2_hmac('sha256', pw.encode(), salt, ITER).hex()}"


def check_password(pw: str, stored: str) -> bool:
    _, it, salt, digest = stored.split("$")
    calc = hashlib.pbkdf2_hmac("sha256", pw.encode(), bytes.fromhex(salt), int(it)).hex()
    return hmac.compare_digest(calc, digest)


def _th(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()  # only the hash is stored


def new_session(db: DB, user: User) -> str:
    token = secrets.token_urlsafe(32)
    db.add(Session(token_hash=_th(token), user_id=user.id, expires_at=now() + timedelta(hours=SESSION_HOURS)))
    db.commit()
    return token


def end_session(db: DB, token: str):
    db.query(Session).filter_by(token_hash=_th(token)).delete()
    db.commit()


def _bearer(authorization: str | None) -> str | None:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return None


def current_user(authorization: str | None = Header(None), db: DB = Depends(get_db)) -> User | None:
    token = _bearer(authorization)
    if not token:
        return None
    s = db.get(Session, _th(token))
    if not s or s.expires_at < now():
        return None
    return db.get(User, s.user_id)


def require(*roles: str):
    def dep(user: User | None = Depends(current_user)) -> User:
        if not user:
            raise HTTPException(401, "sign in required")
        if user.role not in roles:
            raise HTTPException(403, "not allowed for this role")
        return user
    return dep


_hits: dict[str, deque] = defaultdict(deque)


def rate_limited(key: str, limit: int = RATE_LIMIT_PER_MIN, window: float = 60.0) -> bool:
    # shortcut: in-process sliding window; use Redis (docker-compose) when running more than one worker.
    q, t = _hits[key], time.monotonic()
    while q and t - q[0] > window:
        q.popleft()
    if len(q) >= limit:
        return True
    q.append(t)
    return False


SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Cache-Control": "no-store",
    "Permissions-Policy": "camera=(self), microphone=(self), geolocation=(self)",
}


async def security_middleware(request: Request, call_next):
    ip = request.client.host if request.client else "?"
    login = request.url.path.endswith("/auth/login")
    # Signed-in calls are limited per session (several apps behind one Wi-Fi or proxy share an IP); logins per IP.
    auth = request.headers.get("authorization", "")
    # Made-up tokens still share a per-IP ceiling (5x), so they cannot buy unlimited fresh buckets.
    if not request.url.path.startswith("/api"):
        over = False
    elif auth.startswith("Bearer ") and not login:
        over = rate_limited(f"{ip}:authed", 5 * RATE_LIMIT_PER_MIN) or \
            rate_limited("tok:" + hashlib.sha256(auth.encode()).hexdigest()[:16], RATE_LIMIT_PER_MIN)
    else:
        over = rate_limited(f"{ip}:{'login' if login else 'api'}", LOGIN_LIMIT_PER_MIN if login else RATE_LIMIT_PER_MIN)
    if over:
        from fastapi.responses import JSONResponse
        return JSONResponse({"error": {"code": "RATE_LIMITED", "detail": "too many requests"}}, status_code=429)
    resp = await call_next(request)
    resp.headers.update(SECURITY_HEADERS)
    return resp
