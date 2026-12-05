"""Ed25519 signing over canonical JSON. One canonical() for everything we sign."""
import base64
import json
import pathlib

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

KEYS = pathlib.Path(__file__).parents[1] / "keys"


def _js_numbers(o):
    """Whole floats as ints: Python writes 13.0 where the browser's JSON.stringify writes 13, so a signature over an
    outlet at lat 13 would fail in the web app. shortcut: floats under 1e-4 or from 1e16 up are still written
    differently (1e-05 vs 0.00001); no signed value comes near those."""
    if isinstance(o, float) and o.is_integer() and abs(o) < 2 ** 53:
        return int(o)
    if isinstance(o, dict):
        return {k: _js_numbers(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [_js_numbers(v) for v in o]
    return o


def canonical(obj) -> bytes:
    return json.dumps(_js_numbers(obj), sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


_cache: dict[str, Ed25519PrivateKey] = {}


def _new_pem() -> str:
    return Ed25519PrivateKey.generate().private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                                      serialization.NoEncryption()).decode()


def load_or_create(key_id: str) -> Ed25519PrivateKey:
    if key_id not in _cache:
        from .config import DATABASE_URL
        pem = _from_file(key_id) if DATABASE_URL.startswith("sqlite") else _from_db(key_id)
        _cache[key_id] = serialization.load_pem_private_key(pem.encode(), None)
    return _cache[key_id]


def _from_file(key_id: str) -> str:
    KEYS.mkdir(exist_ok=True)
    path = KEYS / f"{key_id}.pem"
    if not path.exists():
        path.write_text(_new_pem())
        path.chmod(0o600)
    return path.read_text()


def _from_db(key_id: str) -> str:
    """Postgres: keys live in the signing_keys table. A local backend/keys/<id>.pem is imported once, so seeding the
    cloud database from a laptop keeps the same keys (and the pinned public key in web/src/lib/pubkey.ts)."""
    from sqlalchemy.exc import IntegrityError
    from .db import SessionLocal
    from .models import SigningKey
    with SessionLocal(info={"no_audit_lock": True}) as db:  # may run inside a request that holds the audit lock
        if row := db.get(SigningKey, key_id):
            return row.pem
        path = KEYS / f"{key_id}.pem"
        db.add(SigningKey(id=key_id, pem=path.read_text() if path.exists() else _new_pem()))
        try:
            db.commit()
        except IntegrityError:  # another worker created it first: use theirs
            db.rollback()
        return db.get(SigningKey, key_id).pem


def public_b64(key: Ed25519PrivateKey) -> str:
    raw = key.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
    return base64.b64encode(raw).decode()


def sign(key: Ed25519PrivateKey, obj) -> str:
    return base64.b64encode(key.sign(canonical(obj))).decode()


def verify(pub_b64: str, obj, sig_b64: str) -> bool:
    try:
        Ed25519PublicKey.from_public_bytes(base64.b64decode(pub_b64)).verify(base64.b64decode(sig_b64), canonical(obj))
        return True
    except (InvalidSignature, ValueError):
        return False
