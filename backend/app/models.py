"""Database schema. Money is integer paise; times are UTC. One source of truth for all four apps."""
import uuid
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)  # stored naive UTC (SQLite has no tz)


def uid(prefix: str):
    return lambda: f"{prefix}_{uuid.uuid4().hex[:12]}"


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("usr"))
    username: Mapped[str] = mapped_column(String(64), unique=True)
    display_name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(16))  # customer | merchant | issuer | bank
    password_hash: Mapped[str] = mapped_column(String(200))
    lang: Mapped[str] = mapped_column(String(4), default="en")
    issuer_id: Mapped[str | None] = mapped_column(ForeignKey("issuers.id"))
    merchant_id: Mapped[str | None] = mapped_column(ForeignKey("merchants.id"))
    trusted_contact: Mapped[str | None] = mapped_column(String(120))


class Session(Base):
    __tablename__ = "sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    expires_at: Mapped[datetime] = mapped_column(DateTime)


class Issuer(Base):
    __tablename__ = "issuers"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("iss"))
    name: Mapped[str] = mapped_column(String(160))
    kind: Mapped[str] = mapped_column(String(32))  # acquirer | psp | local_association | institution
    region: Mapped[str] = mapped_column(String(32), default="mlr-demo")
    public_key_b64: Mapped[str] = mapped_column(String(64))
    accredited: Mapped[bool] = mapped_column(Boolean, default=True)
    contact: Mapped[str | None] = mapped_column(String(160))
    about: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Merchant(Base):
    __tablename__ = "merchants"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("mer"))
    display_name: Mapped[str] = mapped_column(String(160))
    legal_name: Mapped[str | None] = mapped_column(String(160))
    family: Mapped[str] = mapped_column(String(16), default="merchant")  # merchant | institution | person
    category: Mapped[str | None] = mapped_column(String(32))
    mcc: Mapped[str | None] = mapped_column(String(4))
    gstin: Mapped[str | None] = mapped_column(String(15))
    udyam: Mapped[str | None] = mapped_column(String(19))
    issuer_id: Mapped[str | None] = mapped_column(ForeignKey("issuers.id"))
    status: Mapped[str] = mapped_column(String(16), default="active")  # pending | active | suspended
    partner_flag: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    issuer: Mapped["Issuer | None"] = relationship()
    outlets: Mapped[list["Outlet"]] = relationship(back_populates="merchant")
    destinations: Mapped[list["Destination"]] = relationship(back_populates="merchant")


class Outlet(Base):
    __tablename__ = "outlets"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("out"))
    merchant_id: Mapped[str] = mapped_column(ForeignKey("merchants.id"))
    names: Mapped[dict] = mapped_column(JSON)  # {en, kn, hi}
    address: Mapped[str | None] = mapped_column(String(240))
    lat: Mapped[float] = mapped_column(Float)
    lon: Mapped[float] = mapped_column(Float)
    radius_m: Mapped[int] = mapped_column(Integer, default=40)
    msid: Mapped[str | None] = mapped_column(String(20))
    enrolled: Mapped[bool] = mapped_column(Boolean, default=True)
    merchant: Mapped[Merchant] = relationship(back_populates="outlets")


class Destination(Base):
    """A payment destination (VPA). outlet_id NULL = shared across all the merchant's outlets."""
    __tablename__ = "destinations"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("dst"))
    merchant_id: Mapped[str] = mapped_column(ForeignKey("merchants.id"))
    outlet_id: Mapped[str | None] = mapped_column(ForeignKey("outlets.id"))
    vpa: Mapped[str] = mapped_column(String(320), unique=True)
    status: Mapped[str] = mapped_column(String(16), default="active")  # active | retired
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    merchant: Mapped[Merchant] = relationship(back_populates="destinations")
    outlet: Mapped["Outlet | None"] = relationship()


class Credential(Base):
    __tablename__ = "credentials"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("cred"))
    destination_id: Mapped[str] = mapped_column(ForeignKey("destinations.id"))
    issuer_id: Mapped[str] = mapped_column(ForeignKey("issuers.id"))
    level: Mapped[int] = mapped_column(Integer)  # 2 issuer-signed, 3 issuer-signed outlet credential
    payload: Mapped[dict] = mapped_column(JSON)
    sig_b64: Mapped[str] = mapped_column(String(120))
    issued_at: Mapped[datetime] = mapped_column(DateTime)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    status: Mapped[str] = mapped_column(String(16), default="active")  # active | revoked | superseded
    revoked_reason: Mapped[str | None] = mapped_column(String(200))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime)
    destination: Mapped[Destination] = relationship()
    issuer: Mapped[Issuer] = relationship()


class ChangeRequest(Base):
    """A merchant asks to move payments to a new VPA. Only the issuer can approve."""
    __tablename__ = "change_requests"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("chg"))
    merchant_id: Mapped[str] = mapped_column(ForeignKey("merchants.id"))
    old_vpa: Mapped[str] = mapped_column(String(320))
    new_vpa: Mapped[str] = mapped_column(String(320))
    reason: Mapped[str | None] = mapped_column(String(240))
    status: Mapped[str] = mapped_column(String(16), default="pending")  # pending | approved | rejected
    requested_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    decided_by: Mapped[str | None] = mapped_column(String(40))
    decided_at: Mapped[datetime | None] = mapped_column(DateTime)
    merchant: Mapped[Merchant] = relationship()


class Check(Base):
    """One trust check (scan → signal). Retained for the evidence pack; no location stored."""
    __tablename__ = "checks"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("chk"))
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"))
    qr_raw: Mapped[str] = mapped_column(Text)
    channel: Mapped[str] = mapped_column(String(8))
    parsed: Mapped[dict] = mapped_column(JSON)
    inputs: Mapped[dict] = mapped_column(JSON)  # intent, context, site booleans, continuity
    payee: Mapped[dict] = mapped_column(JSON)
    signal: Mapped[dict] = mapped_column(JSON)
    text: Mapped[dict] = mapped_column(JSON)
    amount_paise: Mapped[int | None] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class Payment(Base):
    __tablename__ = "payments"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("pay"))
    check_id: Mapped[str] = mapped_column(ForeignKey("checks.id"), index=True, unique=True)  # one payment per check
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"))
    vpa: Mapped[str] = mapped_column(String(320))
    amount_paise: Mapped[int] = mapped_column(Integer)
    tr: Mapped[str] = mapped_column(String(40))  # our transaction reference, sent to the PSP
    envelope: Mapped[dict] = mapped_column(JSON)
    envelope_sig: Mapped[str] = mapped_column(String(120))
    nonce: Mapped[str] = mapped_column(String(40), unique=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    user_override: Mapped[bool] = mapped_column(Boolean, default=False)
    hold_outcome: Mapped[str | None] = mapped_column(String(32))  # waited | asked_ok | asked_stop | skipped
    # Written only by signed gateway events: approved|pending|success|failed|reversed|exception (paid, but not as approved)
    psp_status: Mapped[str] = mapped_column(String(16), default="approved")
    payer_status: Mapped[str | None] = mapped_column(String(16))  # what the phone said happened: never proof of payment
    recon_status: Mapped[str | None] = mapped_column(String(16))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    check: Mapped[Check] = relationship()
    events: Mapped[list["PspEvent"]] = relationship(back_populates="payment", order_by="PspEvent.received_at")


class PspEvent(Base):
    __tablename__ = "psp_events"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("evt"))
    event_id: Mapped[str] = mapped_column(String(64), unique=True)  # idempotency key
    payment_id: Mapped[str | None] = mapped_column(ForeignKey("payments.id"))
    type: Mapped[str] = mapped_column(String(16))  # pending | success | failure | reversal
    vpa: Mapped[str] = mapped_column(String(320))
    amount_paise: Mapped[int] = mapped_column(Integer)
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    tr: Mapped[str | None] = mapped_column(String(40))
    utr: Mapped[str] = mapped_column(String(24))
    raw: Mapped[dict] = mapped_column(JSON)
    sig_valid: Mapped[bool] = mapped_column(Boolean)
    recon_status: Mapped[str] = mapped_column(String(16))
    received_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    payment: Mapped["Payment | None"] = relationship(back_populates="events")


class PlaceReport(Base):
    """Anonymous place-level report: outlet + reason + hour. No user, no coordinates."""
    __tablename__ = "place_reports"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("rpt"))
    outlet_id: Mapped[str] = mapped_column(ForeignKey("outlets.id"))
    reason: Mapped[str] = mapped_column(String(40))
    hour: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(16), default="open")  # open | reviewed | tamper_reported
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class FraudReport(Base):
    """One-tap report from the payer: a signed packet routed to the bank fraud desk and the 1930 / NCRP complaint (simulated)."""
    __tablename__ = "fraud_reports"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("frd"))
    payment_id: Mapped[str] = mapped_column(ForeignKey("payments.id"), unique=True)
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"))
    reason: Mapped[str] = mapped_column(String(24))
    packet: Mapped[dict] = mapped_column(JSON)
    packet_sig: Mapped[str] = mapped_column(String(120))
    status: Mapped[str] = mapped_column(String(16), default="sent")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class AuditEvent(Base):
    """Append-only, hash-chained: editing any row breaks every later hash."""
    __tablename__ = "audit_events"
    seq: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    at: Mapped[datetime] = mapped_column(DateTime, default=now)
    actor: Mapped[str] = mapped_column(String(80))
    action: Mapped[str] = mapped_column(String(60))
    object_id: Mapped[str | None] = mapped_column(String(60))
    detail: Mapped[dict] = mapped_column(JSON, default=dict)
    prev_hash: Mapped[str] = mapped_column(String(64))
    hash: Mapped[str] = mapped_column(String(64))


class SigningKey(Base):
    """Ed25519 private keys when running on PostgreSQL (cloud hosts wipe local files on restart). SQLite runs keep backend/keys/*.pem."""
    __tablename__ = "signing_keys"
    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    pem: Mapped[str] = mapped_column(Text)


class SandboxAccount(Base):
    """Sandbox UPI: a pretend bank account for the demo payer app. No real bank, no real money, never a real UPI PIN."""
    __tablename__ = "sandbox_accounts"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("sbx"))
    vpa: Mapped[str] = mapped_column(String(80), unique=True)  # <name><4 digits>@sandbox
    name: Mapped[str] = mapped_column(String(60))
    balance_paise: Mapped[int] = mapped_column(Integer)
    pin_hash: Mapped[str] = mapped_column(String(200))  # the demo PIN, hashed like a password
    failed_pins: Mapped[int] = mapped_column(Integer, default=0)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class SandboxTxn(Base):
    __tablename__ = "sandbox_txns"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("sbt"))
    account_id: Mapped[str] = mapped_column(ForeignKey("sandbox_accounts.id"))
    payee_vpa: Mapped[str] = mapped_column(String(320))
    payee_name: Mapped[str] = mapped_column(String(120))
    amount_paise: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(16))  # success | failed | pending
    reason: Mapped[str | None] = mapped_column(String(120))
    utr: Mapped[str] = mapped_column(String(24))
    payment_id: Mapped[str | None] = mapped_column(ForeignKey("payments.id"))  # the Guided Trust payment it settled
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class RiskFlag(Base):
    """A UPI ID flagged by a bank-side intelligence feed (e.g. a mule-account list). It turns every check of it into STOP."""
    __tablename__ = "risk_flags"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("flg"))
    vpa: Mapped[str] = mapped_column(String(320), index=True)
    source: Mapped[str] = mapped_column(String(80))  # e.g. "MuleHunter.AI (simulated)"
    reason: Mapped[str] = mapped_column(String(200))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    flagged_by: Mapped[str] = mapped_column(String(40))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class CaseFile(Base):
    """The bank's file on one shop: a registered merchant (key = merchant id) or an unregistered UPI ID (key = "vpa:<id>").
    Checks and payments are not copied here; the file only carries who owns it and where it stands."""
    __tablename__ = "case_files"
    key: Mapped[str] = mapped_column(String(330), primary_key=True)
    owner: Mapped[str | None] = mapped_column(String(120))
    status: Mapped[str] = mapped_column(String(16), default="open")  # open | watching | escalated | cleared
    note: Mapped[str] = mapped_column(String(500), default="")
    updated_by: Mapped[str] = mapped_column(String(40))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class BankLink(Base):
    """A shop owner's consent to share one bank account's UPI credits with us through an Account Aggregator (SIMULATED)."""
    __tablename__ = "bank_links"
    merchant_id: Mapped[str] = mapped_column(ForeignKey("merchants.id"), primary_key=True)
    consent_id: Mapped[str] = mapped_column(String(40), default=uid("cns"))
    account: Mapped[str] = mapped_column(String(60))          # masked, e.g. "Demo Bank ••4821"
    status: Mapped[str] = mapped_column(String(16), default="active")  # active | revoked
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    fetched_until: Mapped[datetime | None] = mapped_column(DateTime)


class BankCredit(Base):
    """One UPI credit from the shop's bank statement. payment_id is set when the payment went through our check."""
    __tablename__ = "bank_credits"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("bcr"))
    merchant_id: Mapped[str] = mapped_column(ForeignKey("merchants.id"), index=True)
    ref: Mapped[str] = mapped_column(String(40))              # bank reference (UTR); unique per merchant
    amount_paise: Mapped[int] = mapped_column(Integer)
    app: Mapped[str] = mapped_column(String(30))              # payer's UPI app, from the payer handle
    payer: Mapped[str] = mapped_column(String(60))            # masked payer UPI ID
    vpa: Mapped[str] = mapped_column(String(320))             # which of the shop's UPI IDs was paid
    payment_id: Mapped[str | None] = mapped_column(String(40))
    at: Mapped[datetime] = mapped_column(DateTime)


class TrustedLink(Base):
    """A payer's trusted person: another account who can release a call lock. Changing it takes a cooling-off,
    so a scammer on the line cannot make the victim name the scammer as the trusted person."""
    __tablename__ = "trusted_links"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), primary_key=True)
    contact_user_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    relation: Mapped[str | None] = mapped_column(String(40))  # "daughter", "brother"
    set_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class TrustedRequest(Base):
    """A payer naming a new trusted person. It counts only after that person accepts on their own phone, and then only
    after CONTACT_CHANGE_S: until then the old trusted person (if any) still decides."""
    __tablename__ = "trusted_requests"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("trq"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    contact_user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[str] = mapped_column(String(16), default="pending")  # pending -> accepted -> active | declined | cancelled
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    accepted_at: Mapped[datetime | None] = mapped_column(DateTime)


class CallLock(Base):
    """R2a digital-arrest lock on one check. No button on the payer's phone releases it."""
    __tablename__ = "call_locks"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("lck"))
    check_id: Mapped[str] = mapped_column(ForeignKey("checks.id"), unique=True)
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"))
    contact_user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), index=True)
    # on_call -> waiting_contact -> approved | declined;  no contact: on_call -> cooling -> (release_at passes);
    # expired: replaced by the payer's newer check
    status: Mapped[str] = mapped_column(String(16), default="on_call")
    call_ended_at: Mapped[datetime | None] = mapped_column(DateTime)
    release_at: Mapped[datetime | None] = mapped_column(DateTime)  # cooling-off end, when there is no trusted person
    decided_at: Mapped[datetime | None] = mapped_column(DateTime)
    note: Mapped[str | None] = mapped_column(String(200))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)
    check: Mapped[Check] = relationship()
    approval: Mapped["LockApproval | None"] = relationship(uselist=False)


class ApproverKey(Base):
    """A trusted person's approval key: P-256, private half locked in their phone behind their fingerprint or face
    (a passkey, or the Android Keystore). The server keeps only the public key."""
    __tablename__ = "approver_keys"
    id: Mapped[str] = mapped_column(String(40), primary_key=True, default=uid("akey"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    kind: Mapped[str] = mapped_column(String(20))  # webauthn | android_keystore
    credential_id: Mapped[str] = mapped_column(String(400))  # base64url; webauthn credential id or keystore alias
    public_key: Mapped[str] = mapped_column(Text)  # base64 SubjectPublicKeyInfo (DER)
    sign_count: Mapped[int] = mapped_column(Integer, default=0)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=now)


class LockApproval(Base):
    """The proof behind a lock release: the one-time challenge, the signature over it, and the call-back code."""
    __tablename__ = "lock_approvals"
    lock_id: Mapped[str] = mapped_column(ForeignKey("call_locks.id"), primary_key=True)
    nonce: Mapped[str | None] = mapped_column(String(64))
    challenge_expires: Mapped[datetime | None] = mapped_column(DateTime)
    key_id: Mapped[str | None] = mapped_column(ForeignKey("approver_keys.id"))
    proof: Mapped[dict | None] = mapped_column(JSON)
    callback_code: Mapped[str | None] = mapped_column(String(8))  # shown to the trusted person only
    callback_ok: Mapped[bool] = mapped_column(Boolean, default=False)
    callback_at: Mapped[datetime | None] = mapped_column(DateTime)  # the lock let go at this moment
    attempts: Mapped[int] = mapped_column(Integer, default=0)
