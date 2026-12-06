"""Customer app API: check a QR, understand intent, approve, place reports, directory, public registry."""
import hashlib
import time
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from pydantic import Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DB

from .. import audit, texts
from ..db import get_db
from ..engine import DecisionInput, Intent, decide
from ..models import AuditEvent, Check, FraudReport, Outlet, Payment, PlaceReport, User, now
from ..schemas import Strict, signed
from ..signing import canonical, load_or_create, sign
from ..security import current_user
from .. import config
from ..services import evidence, notify
from . import intel
from . import lock as call_lock
from ..services import intent as intent_svc
from ..services import payments, tts
from ..services.registry import directory, issuer_summary, lookup, outlet_summary, public_record
from ..upi import parse

router = APIRouter(prefix="/api")


class IntentIn(Strict):
    category: str | None = Field(None, max_length=32)
    max_amount_paise: int | None = Field(None, gt=0, le=10_000_000_00)
    direction: Literal["pay", "receive"] = "pay"


class ContextIn(Strict):
    call_active: bool = False
    screen_share: bool = False
    first_time_payee: bool = False
    qr_from_image: bool = False
    collect_request: bool = False
    typical_amount_paise: int = Field(50_000, gt=0)
    call_kind: Literal["cellular", "voip"] | None = None  # from the phone's audio mode: metadata only, never audio
    recent_call_s: int | None = Field(None, ge=0, le=86_400)  # seconds since the last call ended
    authority_claim: bool = False  # the payer confirmed twice that police / CBI / RBI / court asked for this
    remote_access: bool = False  # a remote-control app installed in the last 24 hours (Android package check)


class SiteIn(Strict):  # two booleans computed on the phone; location never reaches the server
    at_enrolled_outlet: bool = False
    qr_registered_here: bool = False


class ContinuityIn(Strict):
    known_payee_changed: bool = False
    previous_merchant_id: str | None = Field(None, max_length=40)
    previous_vpa: str | None = Field(None, max_length=320)


class CheckIn(Strict):
    qr_raw: str = Field(max_length=2048)
    channel: Literal["scan", "tap", "typed", "image", "link"] = "scan"  # typed = UPI ID entered by the payer
    amount_paise: int | None = Field(None, gt=0, le=10_000_000_00)
    intent: IntentIn | None = None
    context: ContextIn = ContextIn()
    site: SiteIn = SiteIn()
    continuity: ContinuityIn = ContinuityIn()
    lang: Literal["en", "kn", "hi"] = "en"


@router.get("/checks/{check_id}/voice.mp3")
def check_voice(check_id: str, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """The verdict read aloud in a natural voice. Speaks only the line this server wrote for this check."""
    if not tts.enabled():
        raise HTTPException(404, "NATURAL_VOICE_OFF")
    c = db.get(Check, check_id)
    if not c:
        raise HTTPException(404, "not found")
    if c.user_id and not (user and (user.role == "bank" or user.id == c.user_id)):
        raise HTTPException(403, "not allowed")
    try:
        audio = tts.mp3(c.text["voice_line"], c.text.get("lang", "en"))
    except Exception:
        raise HTTPException(502, "voice service unavailable")
    return Response(audio, media_type="audio/mpeg", headers={"Cache-Control": "private, max-age=86400"})


@router.post("/checks")
@router.post("/verify-payee")  # v1 name, kept for the boot camp build
def check(req: CheckIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    q = parse(req.qr_raw)
    amount = q.am_paise or req.amount_paise  # an amount fixed in the QR wins
    lk = lookup(db, q.pa, q.msid, req.site.at_enrolled_outlet, req.site.qr_registered_here)
    m = lk.merchant
    intent = Intent(req.intent.category, req.intent.max_amount_paise, req.intent.direction) if req.intent else None
    changed = req.continuity.known_payee_changed
    confirmed = changed and lk.status == "active" and lk.identity_level >= 2 and m is not None \
        and m.id == req.continuity.previous_merchant_id
    category = (m.category if m else None) or q.category
    risk = intel.flagged(db, q.pa)  # bank intelligence feed (e.g. mule accounts): STOP before the PIN
    hist = call_lock.payee_history(db, user, q.pa, req.context.call_active, req.context.first_time_payee,
                                   lk.status == "active" and lk.identity_level >= 2)

    d = decide(DecisionInput(
        identity_level=lk.identity_level, presence_level=lk.presence_level, revoked=lk.status == "revoked",
        partner_flag=bool(m and m.partner_flag) or risk is not None, at_enrolled_outlet=req.site.at_enrolled_outlet,
        qr_registered_here=req.site.qr_registered_here, payee_category=category, amount_paise=amount,
        intent=intent, call_active=req.context.call_active, screen_share=req.context.screen_share,
        qr_from_image=req.context.qr_from_image or req.channel not in ("scan", "tap", "typed"),  # tap = NFC tag at the counter
        collect_request=req.context.collect_request, remote_access=req.context.remote_access, **hist,
        receive_lure=q.receive_lure, typical_amount_paise=req.context.typical_amount_paise,
        known_payee_changed=changed, change_confirmed_by_issuer=confirmed,
        msid_mismatch="MSID_MISMATCH" in lk.reasons, call_kind=req.context.call_kind,
        recent_call_s=req.context.recent_call_s, authority_claim=req.context.authority_claim))
    locked = d.action == "LOCK_OFF_CALL"
    contact, no_contact = call_lock.contact_for(db, user) if locked else (None, None)

    sign_reason = {"absent": "SIGN_ABSENT", "present_format_valid": "SIGN_PRESENT_UNCHECKED",
                   "present_malformed": "SIGN_MALFORMED"}[q.sign_status]
    elsewhere = ["QR_REGISTERED_ELSEWHERE"] if d.rule_id == "R3" and lk.outlet else []
    flag_reason = ["BANK_RISK_FLAG"] if risk and not (m and m.partner_flag) else []
    reasons = list(dict.fromkeys([*flag_reason, *d.reasons, *lk.reasons, *elsewhere, sign_reason]))
    if flag_reason and "PARTNER_FLAG" in reasons:
        reasons.remove("PARTNER_FLAG")
    issuer = lk.issuer
    name = m.display_name if m else None
    payee = {"found": lk.found, "merchant_id": m and m.id, "display_name": name, "category": category,
             "family": m and m.family, "outlet": outlet_summary(lk.outlet), "shared_vpa": lk.found and lk.outlet is None,
             "identity_level": lk.identity_level, "presence_level": lk.presence_level, "status": lk.status,
             "issuer": issuer_summary(issuer),
             "credential": lk.credential and {"id": lk.credential.id, "level": lk.credential.level,
                                              "expires_at": lk.credential.expires_at.isoformat() + "Z",
                                              "plate": lk.credential.payload.get("plate"),
                                              "revoked_reason": lk.credential.revoked_reason}}
    text = texts.render(d.state, d.action, reasons, req.lang, name, issuer and issuer.name, amount, intent, category,
                        elsewhere=lk.outlet.names.get(req.lang, lk.outlet.names["en"]) if elsewhere else None,
                        contact=contact and contact.display_name, cooling_hours=config.LOCK_COOLING_S // 3600)
    if no_contact:
        reasons.append(no_contact)
    signal = {"state": d.state, "action": d.action, "rule_id": d.rule_id, "reasons": reasons}
    parsed = {k: getattr(q, k) for k in ("pa", "pn", "mc", "tr", "tn", "cu", "mode", "mode_label", "orgid",
                                        "mid", "msid", "mtid", "sign_status")}
    row = Check(user_id=user and user.id, qr_raw=q.raw, channel=req.channel, parsed=parsed,
                inputs=req.model_dump(include={"intent", "context", "site", "continuity", "lang"}),
                payee=payee, signal=signal, text=text, amount_paise=amount)
    db.add(row)
    db.flush()
    audit.record(db, user.id if user else "anonymous", "check.created", row.id, {"vpa": q.pa, "state": d.state, "rule": d.rule_id})
    lock = locked and call_lock.open_lock(db, row, user, contact, req.context.call_active or req.context.screen_share)
    db.commit()
    return signed({"check_id": row.id, "verify_id": row.id, "issued_at": row.created_at.isoformat() + "Z",
                   "simulated": True, "amount_paise": amount, "direction": "SENDING", "parsed": parsed,
                   "payee": payee, "signal": signal, "text": text,
                   "hold_until": (row.created_at + timedelta(seconds=30)).isoformat() + "Z" if d.action.startswith("HOLD") else None,
                   "lock": call_lock.lock_dict(db, lock) if lock else None})


class IntentText(Strict):
    text: str = Field(max_length=200)


@router.post("/intent")
def parse_intent(req: IntentText):
    return intent_svc.parse(req.text)  # transcript is not stored


class ApproveIn(Strict):
    amount_paise: int = Field(gt=0, le=10_000_000_00)
    hold_outcome: Literal["waited", "asked_ok", "asked_stop", "skipped"] | None = None
    call_active: bool = False  # the phone's call state at the moment of approval: a call lock needs both False
    screen_share: bool = False


@router.post("/checks/{check_id}/approve")
def approve(check_id: str, req: ApproveIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    c = db.get(Check, check_id) or _404()
    if c.user_id and (not user or user.id != c.user_id):
        raise HTTPException(403, "not your check")
    p = payments.create(db, c, user and user.id, req.amount_paise, req.hold_outcome,
                        on_call=req.call_active or req.screen_share)
    db.commit()
    return signed({"payment_id": p.id, "envelope": p.envelope, "envelope_sig": p.envelope_sig,
                   "upi_deeplink": payments.upi_deeplink(p), "simulated": True})


def _own_payment(db: DB, payment_id: str, user: User | None) -> Payment:
    p = db.get(Payment, payment_id) or _404()
    # Same rule as the evidence pack: owner or bank; anonymous payments are reachable by their unguessable id.
    if p.user_id and not (user and (user.role == "bank" or user.id == p.user_id)):
        raise HTTPException(403, "not your payment")
    return p


def _events(p: Payment) -> list[dict]:
    return [{"type": e.type, "utr": e.utr, "amount_paise": e.amount_paise, "vpa": e.vpa, "recon_status": e.recon_status,
             "sig_valid": e.sig_valid, "source": (e.raw or {}).get("source"), "at": e.received_at.isoformat() + "Z"} for e in p.events]


@router.get("/payments/{payment_id}")
def payment_status(payment_id: str, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """The transaction envelope as the payer sees it: what was approved, and what the payment gateway reported."""
    p = _own_payment(db, payment_id, user)
    r = db.query(FraudReport).filter_by(payment_id=p.id).first()
    upi = [{"at": a.at.isoformat() + "Z", **a.detail} for a in db.query(AuditEvent)
           .filter_by(action="payment.upi_result", object_id=p.id).order_by(AuditEvent.seq)]
    return {"payment_id": p.id, "psp_status": p.psp_status, "payer_status": p.payer_status,
            "recon_status": p.recon_status, "amount_paise": p.amount_paise,
            "vpa": p.vpa, "tr": p.tr, "check_id": p.check_id, "created_at": p.created_at.isoformat() + "Z",
            "envelope": p.envelope, "envelope_sig": p.envelope_sig, "user_override": p.user_override, "events": _events(p),
            "utr": next((e.utr for e in reversed(p.events) if e.type in ("success", "pending")), None)  # a pending payment has its UTR too
                   or next((u["approval_ref"] for u in reversed(upi) if u.get("status") == "success" and u.get("approval_ref")), None),
            "upi_results": upi,
            "report": r and {"ref": r.id, "status": r.status, "at": r.created_at.isoformat() + "Z"}}


class UpiResultIn(Strict):
    status: Literal["success", "submitted", "pending", "failure", "cancelled", "unknown"]
    source: Literal["upi_app", "payer"]  # upi_app: the UPI app's own reply; payer: the payer tapped what happened
    response: str = Field("", max_length=1000)  # the UPI app's raw reply, kept as evidence
    app: str | None = Field(None, max_length=120)
    utr: str | None = Field(None, pattern=r"^\d{12}$")  # typed by the payer from the UPI app's receipt


@router.post("/payments/{payment_id}/upi-result")
def upi_result(payment_id: str, req: UpiResultIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """Log every outcome of the hand-off, cancelled and failed included, in the tamper-evident audit log."""
    p = _own_payment(db, payment_id, user)
    f = payments.upi_fields(req.response)
    detail = {"status": req.status, "source": req.source, "app": req.app, "amount_paise": p.amount_paise, "vpa": p.vpa,
              "response_code": f.get("responsecode"), "txn_id": f.get("txnid"), "txn_ref": f.get("txnref"),
              "approval_ref": req.utr or f.get("approvalrefno") or f.get("approvalref"), "raw": req.response}
    audit.record(db, user.id if user else "anonymous", "payment.upi_result", p.id, detail)
    p.payer_status = payments.UPI_STATUS[req.status]  # the phone's word, kept apart: psp_status is the gateway's alone
    db.commit()
    return {"payment_id": p.id, "psp_status": p.psp_status, "payer_status": p.payer_status, "logged": detail}


class ReportIn(Strict):
    reason: Literal["scam", "wrong_payee", "not_received", "other"]
    note: str = Field("", max_length=500)


@router.post("/payments/{payment_id}/report")
def report(payment_id: str, req: ReportIn, db: DB = Depends(get_db), user: User | None = Depends(current_user)):
    """One tap: package the envelope, the warning shown, the gateway events (UTR) and the evidence hash, sign it,
    and route it to the bank fraud desk and the 1930 / NCRP complaint. SIMULATED: only e-mailed to the team inbox, if configured."""
    p = _own_payment(db, payment_id, user)
    if r := db.query(FraudReport).filter_by(payment_id=p.id).first():
        return {**signed(r.packet), "mail_draft": notify.draft_link(r.packet)}  # idempotent: one report per payment
    t, c = now(), p.check
    pack = evidence.build(db, c)
    packet = {
        "ref": None, "reported_at": t.isoformat() + "Z", "reason": req.reason, "note": req.note, "simulated": True,
        "minutes_after_payment": round((t - p.created_at).total_seconds() / 60, 1),
        "payment": {"id": p.id, "tr": p.tr, "utr": [e.utr for e in p.events], "amount_paise": p.amount_paise, "currency": "INR",
                    "to_vpa": p.vpa, "to_name": c.payee.get("display_name") or c.parsed.get("pn"),
                    "approved_at": p.created_at.isoformat() + "Z", "psp_status": p.psp_status, "recon_status": p.recon_status},
        "what_we_showed": {"state": c.signal["state"], "rule": c.signal["rule_id"], "reasons": c.signal["reasons"],
                           "headline": c.text.get("headline"), "user_override": p.user_override, "hold_outcome": p.hold_outcome},
        "context": c.inputs.get("context"),
        "evidence_sha256": hashlib.sha256(canonical(pack)).hexdigest(),
        "routed_to": [
            {"to": "Your bank's fraud desk", "asks": "raise a dispute and ask the receiving bank to hold the funds"},
            {"to": "National Cybercrime Reporting Portal (1930)", "asks": "complaint pre-filled with UTR, payee and amount"},
        ],
    }
    r = FraudReport(payment_id=p.id, user_id=user and user.id, reason=req.reason, packet={}, packet_sig="",
                    status="saved")
    db.add(r)
    try:
        db.flush()
    except IntegrityError:  # the same report sent twice at once: answer with the first
        db.rollback()
        r = db.query(FraudReport).filter_by(payment_id=p.id).first()
        return {**signed(r.packet), "mail_draft": notify.draft_link(r.packet)}
    packet["ref"] = r.id
    r.packet, r.packet_sig = packet, sign(load_or_create("srv-1"), packet)
    audit.record(db, user.id if user else "anonymous", "fraud.reported", p.id,
                 {"ref": r.id, "reason": req.reason, "amount_paise": p.amount_paise, "state": c.signal["state"]})
    db.commit()  # saved first: the e-mail below can take 20 s and must not hold the database's write lock
    packet = {**packet, "delivery": notify.email_report(packet)}  # demo: the team inbox stands in for the bank and 1930
    r.status = {"emailed": "emailed", "failed": "email_failed"}.get(packet["delivery"]["status"], "saved")
    r.packet, r.packet_sig = packet, sign(load_or_create("srv-1"), packet)
    db.commit()
    return {**signed(packet), "mail_draft": notify.draft_link(packet)}  # unsigned extra: phone's mail app fallback


class PlaceReportIn(Strict):
    outlet_id: str = Field(max_length=40)
    reason: Literal["QR_NOT_REGISTERED_HERE"] = "QR_NOT_REGISTERED_HERE"


@router.post("/place-report")
def place_report(req: PlaceReportIn, db: DB = Depends(get_db)):
    if not db.get(Outlet, req.outlet_id):
        raise HTTPException(404, "unknown outlet")
    hour = now().strftime("%Y-%m-%dT%H:00Z")
    # One open report per shop per hour: repeats add nothing, so one client cannot flood a shop's alert list.
    # shortcut: reports are anonymous and unattested, so this bounds a flood but cannot tell a real report from a fake.
    if not db.query(PlaceReport).filter_by(outlet_id=req.outlet_id, reason=req.reason, hour=hour, status="open").first():
        db.add(PlaceReport(outlet_id=req.outlet_id, reason=req.reason, hour=hour))
        audit.record(db, "anonymous", "place.reported", req.outlet_id, {"reason": req.reason})
        db.commit()
    return {"ok": True}


@router.get("/directory")
def get_directory(region: str = "mlr-demo", db: DB = Depends(get_db)):
    if region != "mlr-demo":
        raise HTTPException(404, "unknown region")
    # The directory takes ~47 queries; across regions (Render US <-> Supabase Mumbai) that is seconds. It changes rarely.
    if _dir_cache and time.monotonic() - _dir_cache[0] < config.DIRECTORY_CACHE_S:
        return _dir_cache[1]
    t = now()
    out = signed({"region": region, "issued_at": t.isoformat() + "Z",
                  "expires_at": (t + timedelta(hours=24)).isoformat() + "Z", "outlets": directory(db)})
    _dir_cache[:] = [time.monotonic(), out]
    return out


_dir_cache: list = []


@router.get("/registry/{vpa}")
def registry_record(vpa: str, db: DB = Depends(get_db)):
    """Who vouches for this VPA, its outlet, and the merchant's previous/new destinations (Payee Continuity)."""
    return signed(public_record(db, vpa.lower()) or _404())


def _404():
    raise HTTPException(404, "not found")
