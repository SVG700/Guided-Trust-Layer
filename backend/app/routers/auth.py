from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import Field
from sqlalchemy.orm import Session as DB

from .. import audit
from ..db import get_db
from ..models import Issuer, User
from ..schemas import Strict
from ..security import _bearer, check_password, current_user, end_session, hash_password, new_session
from ..signing import load_or_create, public_b64

router = APIRouter(prefix="/api/auth")


class LoginIn(Strict):
    username: str = Field(max_length=64)
    password: str = Field(max_length=128)


def me_dict(u: User) -> dict:
    return {"id": u.id, "username": u.username, "display_name": u.display_name, "role": u.role, "lang": u.lang,
            "issuer_id": u.issuer_id, "merchant_id": u.merchant_id, "trusted_contact": u.trusted_contact}


@router.post("/login")
def login(req: LoginIn, db: DB = Depends(get_db)):
    u = db.query(User).filter_by(username=req.username).first()
    if not u or not check_password(req.password, u.password_hash):
        audit.record(db, req.username, "auth.login_failed")
        db.commit()
        raise HTTPException(401, "wrong username or password")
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
def register_issuer(req: RegisterIssuerIn, db: DB = Depends(get_db)):
    """Organisation self-registration. Starts NOT accredited: a bank admin must accredit before its credentials count."""
    if db.query(User).filter_by(username=req.username).first():
        raise HTTPException(409, "username taken")
    iss = Issuer(name=req.organisation, kind=req.kind, contact=req.contact, accredited=False, public_key_b64="")
    db.add(iss)
    db.flush()
    iss.public_key_b64 = public_b64(load_or_create(iss.id))
    u = User(username=req.username, display_name=req.organisation, role="issuer", issuer_id=iss.id,
             password_hash=hash_password(req.password))
    db.add(u)
    audit.record(db, req.username, "issuer.registered", iss.id, {"name": req.organisation, "kind": req.kind})
    db.commit()
    return {"issuer_id": iss.id, "accredited": False}
