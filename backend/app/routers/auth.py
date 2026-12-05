import json
import secrets

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DB

from .. import audit, config
from ..db import get_db
from ..models import Issuer, User
from ..schemas import Strict
from ..security import _bearer, check_password, client_ip, current_user, end_session, hash_password, new_session, rate_limited
from ..signing import load_or_create, public_b64

router = APIRouter(prefix="/api/auth")
_NO_USER = hash_password(secrets.token_hex(16))  # checked when the username is unknown, so both answers take as long
_scenes = config.ROOT / "seed" / "scenes.json"
DEMO_PASSWORD = json.loads(_scenes.read_text()).get("demo_password") if _scenes.exists() else None
STAFF = ("bank", "issuer", "merchant")


class LoginIn(Strict):
    username: str = Field(max_length=64)
    password: str = Field(max_length=128)


def me_dict(u: User) -> dict:
    return {"id": u.id, "username": u.username, "display_name": u.display_name, "role": u.role, "lang": u.lang,
            "issuer_id": u.issuer_id, "merchant_id": u.merchant_id, "trusted_contact": u.trusted_contact}


@router.post("/login")
def login(req: LoginIn, db: DB = Depends(get_db)):
    u = db.query(User).filter_by(username=req.username).first()
    if not check_password(req.password, u.password_hash if u else _NO_USER) or not u:
        audit.record(db, req.username, "auth.login_failed")
        db.commit()
        raise HTTPException(401, "wrong username or password")
    if not config.DEMO_LOGINS and u.role in STAFF and DEMO_PASSWORD and req.password == DEMO_PASSWORD:
        audit.record(db, u.id, "auth.demo_login_refused")
        db.commit()
        raise HTTPException(403, "DEMO_LOGIN_OFF: the shared demo password does not open staff accounts on this server")
    token = new_session(db, u)
    audit.record(db, u.id, "auth.login")
    db.commit()
    return {"token": token, "user": me_dict(u)}


@router.post("/logout")
def logout(authorization: str | None = Header(None), db: DB = Depends(get_db)):
    if t := _bearer(authorization):
        end_session(db, t)
    return {"ok": True}


@router.get("/me")
def me(user: User | None = Depends(current_user)):
    if not user:
        raise HTTPException(401, "not signed in")
    return me_dict(user)


class RegisterIssuerIn(Strict):
    organisation: str = Field(min_length=3, max_length=160)
    kind: str = Field(pattern="^(acquirer|psp|local_association|institution)$")
    contact: str = Field(max_length=160)
    username: str = Field(pattern=r"^[a-z0-9._-]{3,64}$")
    password: str = Field(min_length=10, max_length=128)


@router.post("/register-issuer")
def register_issuer(req: RegisterIssuerIn, request: Request, db: DB = Depends(get_db)):
    """Organisation self-registration. Starts NOT accredited: a bank admin must accredit before its credentials count."""
    if rate_limited(f"{client_ip(request)}:register", 5, 3600):  # each one makes a signing key
        raise HTTPException(429, "RATE_LIMITED: too many registrations, try again later")
    if db.query(User).filter_by(username=req.username).first():
        raise HTTPException(409, "username taken")
    pw = hash_password(req.password)  # before any write: the slow hash must not hold the write lock
    iss = Issuer(name=req.organisation, kind=req.kind, contact=req.contact, accredited=False, public_key_b64="")
    db.add(iss)
    db.flush()
    iss.public_key_b64 = public_b64(load_or_create(iss.id))
    u = User(username=req.username, display_name=req.organisation, role="issuer", issuer_id=iss.id,
             password_hash=pw)
    db.add(u)
    audit.record(db, req.username, "issuer.registered", iss.id, {"name": req.organisation, "kind": req.kind})
    try:
        db.commit()
    except IntegrityError:  # the same username registered a moment ago by a parallel request
        db.rollback()
        raise HTTPException(409, "username taken")
    return {"issuer_id": iss.id, "accredited": False}
