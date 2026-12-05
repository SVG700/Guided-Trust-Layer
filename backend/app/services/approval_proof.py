"""Proof that the trusted person, on their own phone, approved this exact payment.

Their phone holds a P-256 private key that only works after their fingerprint or face: a passkey (WebAuthn, in a
browser) or an Android Keystore key (the APK). The server keeps the public key and checks a signature over a one-time
challenge that names the lock, the amount and the payee, so a yes for one payment cannot be replayed for another.
"""
import base64
import hashlib
import json
from urllib.parse import urlparse

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec

from .. import config


class ProofError(Exception):
    pass


def b64u(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def unb64u(s: str) -> bytes:
    try:
        return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))
    except Exception:
        raise ProofError("MALFORMED_PROOF")


def statement(lock_id: str, amount_paise: int | None, vpa: str, nonce: str, decision: str = "approve") -> str:
    return f"gtl-{decision}|{lock_id}|{amount_paise or 0}|{vpa}|{nonce}"


def challenge(stmt: str) -> bytes:
    return hashlib.sha256(stmt.encode()).digest()


def public_key(spki_b64: str) -> ec.EllipticCurvePublicKey:
    try:
        k = serialization.load_der_public_key(base64.b64decode(spki_b64))
    except Exception:
        raise ProofError("BAD_PUBLIC_KEY")
    if not isinstance(k, ec.EllipticCurvePublicKey) or k.curve.name != "secp256r1":
        raise ProofError("BAD_PUBLIC_KEY: P-256 only")
    return k


def _verify(spki_b64: str, sig: bytes, msg: bytes) -> None:
    try:
        public_key(spki_b64).verify(sig, msg, ec.ECDSA(hashes.SHA256()))
    except InvalidSignature:
        raise ProofError("BAD_SIGNATURE")


def _client_data(p: dict, kind: str, expected: bytes) -> tuple[bytes, str]:
    raw = unb64u(p.get("client_data_json") or "")
    try:
        cd = json.loads(raw)
    except ValueError:
        raise ProofError("MALFORMED_PROOF")
    if not isinstance(cd, dict) or not isinstance(cd.get("origin", ""), str):  # e.g. a JSON list: a 422, not a 500
        raise ProofError("MALFORMED_PROOF")
    if cd.get("type") != kind:
        raise ProofError("WRONG_CEREMONY")
    if unb64u(cd.get("challenge", "")) != expected:
        raise ProofError("WRONG_CHALLENGE")
    host = urlparse(cd.get("origin", "")).hostname
    if host not in config.WEBAUTHN_RP_IDS:
        raise ProofError("WRONG_ORIGIN")
    return raw, host


def _auth_data(p: dict, host: str) -> tuple[bytes, int]:
    ad = unb64u(p.get("authenticator_data") or "")
    if len(ad) < 37 or ad[:32] != hashlib.sha256(host.encode()).digest():
        raise ProofError("WRONG_RP")
    if not ad[32] & 0x01 or not ad[32] & 0x04:  # UP: a person was there; UV: fingerprint, face or screen lock checked
        raise ProofError("USER_NOT_VERIFIED")
    return ad, int.from_bytes(ad[33:37], "big")


def check_enrolment(kind: str, p: dict, expected: bytes) -> None:
    """A new passkey: made on this site, for this enrolment, with the person verified."""
    if kind != "webauthn":
        # shortcut: Android keys are accepted as sent; verify the Key Attestation chain (hardware-backed,
        # user-auth-required) before real use.
        return
    _, host = _client_data(p, "webauthn.create", expected)
    _auth_data(p, host)
    # shortcut: attestation "none" and the public key from getPublicKey() is trusted; parse the CBOR attested
    # credential data to cross-check it before real use.


def verify(kind: str, spki_b64: str, sign_count: int, p: dict, expected: bytes) -> int:
    """Check one approval. Returns the authenticator's new signature counter."""
    sig = unb64u(p.get("signature") or "")
    if kind == "android_keystore":  # the Keystore signs the challenge itself, after BiometricPrompt
        _verify(spki_b64, sig, expected)
        return sign_count
    if kind != "webauthn":
        raise ProofError("UNKNOWN_KEY_KIND")
    raw, host = _client_data(p, "webauthn.get", expected)
    ad, count = _auth_data(p, host)
    if count and count <= sign_count:
        raise ProofError("KEY_CLONED: signature counter went backwards")
    _verify(spki_b64, sig, ad + hashlib.sha256(raw).digest())
    return count
