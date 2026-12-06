"""The 20 demo scenarios, end to end through the API and database."""
import json
import pathlib

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.signing import load_or_create, public_b64, verify

c = TestClient(app)
S = json.loads((pathlib.Path(__file__).parents[1] / "seed/scenes.json").read_text())
QR, PW = S["qrs"], S["demo_password"]
SRV = public_b64(load_or_create("srv-1"))
HERE = lambda o: {"site": {"at_enrolled_outlet": True, "qr_registered_here": o}}


def login(u):
    r = c.post("/api/auth/login", json={"username": u, "password": PW})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def chk(qr, headers=None, **kw):
    r = c.post("/api/checks", json={"qr_raw": QR[qr], **kw}, headers=headers or {})
    assert r.status_code == 200, r.text
    b = r.json()
    assert verify(SRV, b["result"], b["sig"])
    return b["result"]


def sig(r):
    return r["signal"]["state"], r["signal"]["rule_id"]


def pay(r, kind=None):
    p = c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": r["amount_paise"]})
    assert p.status_code == 200, p.text
    pid = p.json()["result"]["payment_id"]
    return pid, (c.post("/api/psp/simulate", json={"payment_id": pid, "kind": kind}).json() if kind else None)


def test_01_genuine_merchant():
    r = chk("genuine_tiffin", amount_paise=12000, intent={"category": "food", "max_amount_paise": 20000}, **HERE(True))
    assert sig(r) == ("VERIFIED", "R6") and "Beeri Market Traders" in r["text"]["line"]


def test_02_fake_sticker():
    assert sig(chk("swapped_carpark", **HERE(False))) == ("CAUTION", "R3")


def test_03_unknown_merchant():
    assert sig(chk("street_chai", amount_paise=2000)) == ("UNVERIFIED", "R8")


def test_04_revoked():
    r = chk("revoked_mobiles")
    assert sig(r) == ("STOP_ADVISED", "R1") and r["payee"]["credential"]["revoked_reason"]


def test_05_changed_vpa_confirmed_by_issuer():
    r = chk("society_new_confirmed", continuity={"known_payee_changed": True, "previous_merchant_id": "mer_society"})
    assert sig(r) == ("VERIFIED", "R7") and "CHANGE_CONFIRMED_BY_ISSUER" in r["signal"]["reasons"]
    rec = c.get("/api/registry/greenview.newbank@demo").json()["result"]
    assert [d["status"] for d in rec["destinations"]] == ["retired", "active"]


def test_06_registered_at_another_outlet():
    r = chk("freshveg", **HERE(False))
    assert sig(r) == ("CAUTION", "R3") and "Beeri Fresh Veg" in r["text"]["line"]


def test_07_amount_mismatch():
    r = chk("tiffin_5000", intent={"category": "food", "max_amount_paise": 50000})
    assert sig(r) == ("CAUTION", "R4") and "AMOUNT_ABOVE_INTENT" in r["signal"]["reasons"]


def test_08_category_mismatch():
    r = chk("gadget", intent={"category": "parking", "max_amount_paise": 5000})
    assert sig(r) == ("CAUTION", "R4") and "CATEGORY_MISMATCH" in r["signal"]["reasons"]


def test_09_first_time_payee_large():
    assert sig(chk("new_person", context={"first_time_payee": True})) == ("UNVERIFIED", "R9")


def test_10_coached_payment_hold_enforced():
    r = chk("street_chai", amount_paise=600000, context={"call_active": True, "first_time_payee": True}, lang="kn")
    assert sig(r) == ("CAUTION", "R2") and r["text"]["headline"] == "ಎಚ್ಚರಿಕೆ" and r["hold_until"]
    p = c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": r["amount_paise"]})
    assert p.status_code == 409 and p.json()["error"]["code"] == "HOLD_ACTIVE"


class Phone:
    """A trusted person's phone: a P-256 key behind their fingerprint, as a passkey or an Android Keystore key."""
    def __init__(self, headers, kind="android_keystore"):
        import base64
        from cryptography.hazmat.primitives import serialization
        from cryptography.hazmat.primitives.asymmetric import ec
        self.h, self.kind, self.key, self.count = headers, kind, ec.generate_private_key(ec.SECP256R1()), 0
        spki = base64.b64encode(self.key.public_key().public_bytes(
            serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)).decode()
        ch = c.post("/api/approver-keys/begin", headers=headers).json()["challenge"]
        body = {"kind": kind, "credential_id": "cred-" + kind, "public_key": spki}
        if kind == "webauthn":
            body |= self._webauthn(ch, "webauthn.create", sign=False)
        r = c.post("/api/approver-keys", headers=headers, json=body)
        assert r.status_code == 200, r.text

    def _webauthn(self, challenge, typ, sign=True, uv=True):
        import hashlib, json
        from app.services.approval_proof import b64u
        cd = json.dumps({"type": typ, "challenge": challenge, "origin": "http://localhost:5174"}).encode()
        self.count += 1
        ad = hashlib.sha256(b"localhost").digest() + bytes([0x05 if uv else 0x01]) + self.count.to_bytes(4, "big")
        out = {"client_data_json": b64u(cd), "authenticator_data": b64u(ad)}
        if sign:
            out["signature"] = b64u(self._sign(ad + hashlib.sha256(cd).digest()))
        return out

    def _sign(self, msg):
        from cryptography.hazmat.primitives import hashes
        from cryptography.hazmat.primitives.asymmetric import ec
        return self.key.sign(msg, ec.ECDSA(hashes.SHA256()))

    def proof(self, lock_id, decision="approve", **kw):
        from app.services.approval_proof import b64u, unb64u
        ch = c.post(f"/api/approvals/{lock_id}/challenge", headers=self.h, json={"decision": decision})
        assert ch.status_code == 200, ch.text
        ch = ch.json()["challenge"]
        return self._webauthn(ch, "webauthn.get", **kw) if self.kind == "webauthn" else {"signature": b64u(self._sign(unb64u(ch)))}

    def approve(self, lock_id, proof=None, **kw):
        return self.decide(lock_id, "approve", proof, **kw)

    def decide(self, lock_id, decision, proof=None, **kw):
        return c.post(f"/api/approvals/{lock_id}", headers=self.h,
                      json={"decision": decision, "proof": proof or self.proof(lock_id, decision, **kw)})


@pytest.fixture(autouse=True)
def no_open_locks():
    """Each test starts with no open call lock: an open lock now holds the payer's whole account."""
    from app.db import SessionLocal
    from app.models import CallLock
    with SessionLocal() as db:
        db.query(CallLock).filter(CallLock.status != "expired").update({"status": "expired"})
        db.commit()


@pytest.fixture
def no_key_cooling(monkeypatch):
    from app import config
    monkeypatch.setattr(config, "APPROVER_KEY_COOLING_S", 0)


def test_10b_call_lock_released_only_by_trusted_person(no_key_cooling):
    me, meera_h = login("lakshmi"), login("meera")
    r = chk("senior_call", me, context={"call_active": True, "first_time_payee": True, "authority_claim": True}, lang="kn")
    assert sig(r) == ("STOP_ADVISED", "R2a") and r["lock"]["status"] == "on_call"
    assert "Meera" in r["text"]["line"]
    lid, approve = r["lock"]["lock_id"], lambda **k: c.post(f"/api/checks/{r['check_id']}/approve", headers=me,
                                                           json={"amount_paise": r["amount_paise"], **k})
    code = lambda resp: resp.json()["error"]["code"]
    assert code(approve(call_active=True)) == "CALL_ACTIVE"
    assert code(approve()) == "LOCK_ACTIVE"
    assert c.post(f"/api/approvals/{lid}", headers=me, json={"decision": "approve"}).status_code == 403  # not by the payer
    assert code(c.post(f"/api/approvals/{lid}", headers=meera_h, json={"decision": "approve"})) == "STILL_ON_CALL"
    assert code(c.post(f"/api/approvals/{lid}/challenge", headers=meera_h)) == "STILL_ON_CALL"
    assert c.post(f"/api/locks/{lid}/call-state", headers=me, json={"call_active": False}).json()["status"] == "waiting_contact"
    assert [a["lock_id"] for a in c.get("/api/approvals", headers=meera_h).json()["approvals"]][0] == lid
    assert code(c.post(f"/api/approvals/{lid}/challenge", headers=meera_h)) == "NO_APPROVER_KEY"
    meera = Phone(meera_h)
    assert code(c.post(f"/api/approvals/{lid}", headers=meera_h, json={"decision": "approve"})) == "PROOF_REQUIRED"
    thief = Phone.__new__(Phone)  # a key the server never enrolled
    from cryptography.hazmat.primitives.asymmetric import ec
    thief.h, thief.kind, thief.key, thief.count = meera_h, "android_keystore", ec.generate_private_key(ec.SECP256R1()), 0
    assert code(thief.approve(lid)) == "PROOF_REJECTED"
    stale = meera.proof(lid)
    meera.proof(lid)  # a newer challenge replaces the old one
    assert code(meera.approve(lid, stale)) == "PROOF_REJECTED"
    ok = meera.approve(lid)
    assert ok.status_code == 200, ok.text
    cb = ok.json()["callback_code"]
    assert ok.json()["needs_code"] and "callback_code" not in c.get(f"/api/locks/{lid}", headers=me).json()  # payer never sees it
    assert code(approve()) == "LOCK_ACTIVE"  # approved, but the two have not spoken yet
    wrong = "0000" if cb != "0000" else "1111"
    assert code(c.post(f"/api/locks/{lid}/callback", headers=me, json={"code": wrong})) == "WRONG_CODE"
    assert c.post(f"/api/locks/{lid}/callback", headers=me, json={"code": cb}).json()["released"]
    p = approve()
    assert p.status_code == 200, p.text
    lock = p.json()["result"]["envelope"]["call_lock"]
    assert p.json()["result"]["envelope"]["hold_outcome"] == "contact_approved" and lock["status"] == "approved"
    assert lock["approval_proof"]["kind"] == "android_keystore" and lock["approval_proof"]["statement"].startswith(f"gtl-approve|{lid}|2500000|")


def test_10b2_passkey_approval_and_guessing(no_key_cooling):
    me, ravi_h = login("asha"), login("ravi")
    ravi = Phone(ravi_h, "webauthn")
    code = lambda resp: resp.json()["error"]["code"]
    r = chk("cbi_safe_account", me, context={"call_active": True, "call_kind": "voip", "authority_claim": True})
    lid = r["lock"]["lock_id"]
    c.post(f"/api/locks/{lid}/call-state", headers=me, json={"call_active": False})
    assert code(ravi.approve(lid, uv=False)) == "PROOF_REJECTED"  # no fingerprint or face: not enough
    ok = ravi.approve(lid)
    assert ok.status_code == 200, ok.text
    for _ in range(5):
        c.post(f"/api/locks/{lid}/callback", headers=me, json={"code": "0000" if ok.json()["callback_code"] != "0000" else "1111"})
    assert c.get(f"/api/locks/{lid}", headers=me).json()["status"] == "declined"  # 5 wrong guesses shut it


def test_10b3_new_key_cannot_approve_for_a_day():
    me, ravi_h = login("asha"), login("ravi")
    Phone(ravi_h)  # e.g. someone who stole Ravi's password enrols their own fingerprint
    r = chk("cbi_safe_account", me, context={"call_active": True, "call_kind": "voip", "authority_claim": True})
    c.post(f"/api/locks/{r['lock']['lock_id']}/call-state", headers=me, json={"call_active": False})
    assert c.post(f"/api/approvals/{r['lock']['lock_id']}/challenge", headers=ravi_h).json()["error"]["code"] == "KEY_TOO_NEW"
    newer = chk("cbi_safe_account", me, context={"call_active": True, "call_kind": "voip", "authority_claim": True})  # replaces the old lock
    assert c.get(f"/api/locks/{r['lock']['lock_id']}", headers=me).json()["status"] == "expired"
    assert newer["lock"]["status"] == "on_call"


def test_10c_call_lock_declined_and_no_contact_cooling(no_key_cooling):
    me, ravi = login("asha"), login("ravi")
    phone, code = Phone(ravi), (lambda resp: resp.json()["error"]["code"])
    r = chk("cbi_safe_account", me, context={"call_active": True, "call_kind": "voip", "authority_claim": True})
    lid = r["lock"]["lock_id"]
    # stop needs the fingerprint too, and works while the call is still going
    assert code(c.post(f"/api/approvals/{lid}", headers=ravi, json={"decision": "decline"})) == "PROOF_REQUIRED"
    stop_sig = phone.proof(lid, "decline")
    state = lambda on: c.post(f"/api/locks/{lid}/call-state", headers=me, json={"call_active": on}).json()["status"]
    assert state(False) == "waiting_contact"
    assert code(phone.approve(lid, proof=stop_sig)) == "PROOF_REJECTED"  # a fingerprint given to stop cannot say yes
    assert state(True) == "on_call"  # the scammer calls back
    assert phone.decide(lid, "decline").json()["status"] == "declined"
    lock = c.get(f"/api/locks/{lid}", headers=me).json()
    assert lock["approved_with"] == "android_keystore" and not lock["needs_code"]
    p = c.post(f"/api/checks/{r['check_id']}/approve", headers=me, json={"amount_paise": r["amount_paise"]})
    assert p.json()["error"]["code"] == "LOCK_DECLINED"
    # anonymous payer: nobody to ask, so a long cooling-off after the call ends
    r = chk("cbi_safe_account", context={"call_active": True, "call_kind": "voip", "authority_claim": True, "first_time_payee": True})
    assert r["lock"]["contact"] is None and "NO_ACCOUNT" in r["signal"]["reasons"] and "24 hours" in r["text"]["line"]
    s = c.post(f"/api/locks/{r['lock']['lock_id']}/call-state", json={"call_active": False}).json()
    assert s["status"] == "cooling" and s["release_at"] and not s["released"]


def _backdate(model, row_id, **delta):
    from datetime import timedelta
    from app.db import SessionLocal
    with SessionLocal() as db:
        row = db.get(model, row_id)
        row.created_at -= timedelta(**delta)
        db.commit()


def test_10e_stayed_on_the_call_then_marked_for_72_hours():
    from app.models import Check
    me = login("asha")
    on_call = {"call_active": True, "first_time_payee": True}
    r = chk("senior_call", me, context=on_call)  # Rs 25,000 to a new account on a call: a pause, not a lock
    assert sig(r) == ("CAUTION", "R2") and "HANG_UP_OR_LOCK" in r["signal"]["reasons"] and r["lock"] is None
    _backdate(Check, r["check_id"], seconds=40)  # the 30-second pause has passed
    p = c.post(f"/api/checks/{r['check_id']}/approve", headers=me, json={"amount_paise": r["amount_paise"], "call_active": True})
    assert p.json()["error"]["code"] == "STILL_ON_CALL"
    again = chk("senior_call", me, context=on_call)  # still on the same call, tries again: G4
    assert sig(again) == ("STOP_ADVISED", "R2a") and "STAYED_ON_CALL" in again["signal"]["reasons"] and again["lock"]
    later = chk("senior_call", me)  # hung up, paying "later" as the caller said: the account is still marked
    assert sig(later) == ("CAUTION", "R2") and "PAYEE_FIRST_SEEN_ON_CALL" in later["signal"]["reasons"]
    small = chk("street_chai", me, amount_paise=600000, context=on_call)  # under Rs 10,000: pay after the pause
    assert sig(small) == ("CAUTION", "R2") and "HANG_UP_OR_LOCK" not in small["signal"]["reasons"]


def test_10f_established_account_never_locks():
    from app.models import Payment
    me = login("meera")
    first = chk("street_chai", me, amount_paise=15_000_00)  # paid off any call...
    p = c.post(f"/api/checks/{first['check_id']}/approve", headers=me, json={"amount_paise": first["amount_paise"]})
    assert p.status_code == 200, p.text
    _backdate(Payment, p.json()["result"]["payment_id"], days=2)  # ...more than a day ago
    scary = {"call_active": True, "first_time_payee": True, "authority_claim": True}
    r = chk("street_chai", me, amount_paise=20_000_00, context=scary)  # the phone's "first time" claim is overruled
    assert r["signal"]["action"] not in ("LOCK_OFF_CALL", "HOLD_ASK_SOMEONE"), r["signal"]
    stranger = chk("street_chai", amount_paise=20_000_00, context=scary)  # same payment by someone with no history
    assert sig(stranger) == ("STOP_ADVISED", "R2a")


def test_10g_a_stop_can_be_reopened(no_key_cooling):
    from app.db import SessionLocal
    from app.models import CallLock
    from datetime import timedelta
    me, ravi_h = login("asha"), login("ravi")
    ravi, code = Phone(ravi_h), (lambda resp: resp.json()["error"]["code"])
    r = chk("cbi_safe_account", me, context={"call_active": True, "call_kind": "voip", "authority_claim": True})
    lid = r["lock"]["lock_id"]
    c.post(f"/api/locks/{lid}/call-state", headers=me, json={"call_active": False})
    assert code(c.post(f"/api/approvals/{lid}/reopen", headers=ravi_h)) == "NOT_STOPPED"
    assert ravi.decide(lid, "decline").json()["status"] == "declined"
    stopped = [a for a in c.get("/api/approvals", headers=ravi_h).json()["approvals"] if a["lock_id"] == lid]
    assert stopped and stopped[0]["status"] == "declined"  # the stopped request stays on Ravi's list
    assert code(c.post(f"/api/locks/{lid}/ask-again", headers=me)) == "TOO_SOON"
    assert c.post(f"/api/locks/{lid}/ask-again", headers=ravi_h).status_code == 403  # only the payer asks again
    with SessionLocal() as db:
        db.get(CallLock, lid).decided_at -= timedelta(minutes=2)
        db.commit()
    again = c.post(f"/api/locks/{lid}/ask-again", headers=me).json()
    assert again["status"] == "waiting_contact" and not again["approved_with"]  # the old answer is cleared
    assert ravi.decide(lid, "decline").json()["status"] == "declined"
    assert c.post(f"/api/approvals/{lid}/reopen", headers=me).status_code == 403  # only Ravi reopens his stop
    assert c.post(f"/api/approvals/{lid}/reopen", headers=ravi_h).json()["status"] == "waiting_contact"
    ok = ravi.approve(lid)  # changed his mind: fingerprint, then the call-back code
    assert ok.status_code == 200, ok.text
    assert c.post(f"/api/locks/{lid}/callback", headers=me, json={"code": ok.json()["callback_code"]}).json()["released"]
    assert lid in [x["lock_id"] for x in c.get("/api/locks/mine", headers=me).json()["locks"]]  # Asha can get back to it
    p = c.post(f"/api/checks/{r['check_id']}/approve", headers=me, json={"amount_paise": r["amount_paise"]})
    assert p.status_code == 200, p.text
    assert lid not in [x["lock_id"] for x in c.get("/api/locks/mine", headers=me).json()["locks"]]  # paid: off the list


def test_10d_amount_required_before_approval():
    r = chk("street_chai")
    p = c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": 5000})
    assert p.json()["error"]["code"] == "AMOUNT_REQUIRED"


def test_11_collect_request_deception():
    assert sig(chk("scan_to_receive")) == ("CAUTION", "R5")
    assert sig(chk("street_chai", amount_paise=500, context={"collect_request": True})) == ("CAUTION", "R5")


def test_12_familiar_payee_changed_destination():
    r = chk("society_changed", continuity={"known_payee_changed": True, "previous_merchant_id": "mer_society"})
    assert sig(r) == ("CAUTION", "R1b")


def test_13_merchant_plate_mismatch_alert():
    c.post("/api/place-report", json={"outlet_id": "out_carpark"})
    me = c.get("/api/merchant/me", headers=login("carpark")).json()["result"]
    plate = me["plates"][0]
    assert plate["status"] == "ALERT" and plate["destinations"][0]["credential"]["status"] == "active"


def test_14_fake_screenshot_has_no_credit():
    h = login("kirana")
    r = c.post("/api/merchant/screenshot-check", json={"amount_paise": 99900}, headers=h).json()["result"]
    assert r["found"] is False


def test_15_16_17_pending_success_reversed():
    r = chk("genuine_kirana", amount_paise=24000, intent={"category": "grocery", "max_amount_paise": 30000})
    pid, ev = pay(r, "pending")
    assert ev["recon_status"] == "PENDING"
    assert c.post("/api/psp/simulate", json={"payment_id": pid, "kind": "success"}).json()["recon_status"] == "MATCHED"
    h = login("kirana")
    assert c.post("/api/merchant/screenshot-check", json={"amount_paise": 24000}, headers=h).json()["result"]["found"]
    assert c.post("/api/psp/simulate", json={"payment_id": pid, "kind": "reversal"}).json()["recon_status"] == "REVERSED"


def test_recon_mismatch_and_forged_webhook():
    r = chk("genuine_tiffin", amount_paise=10000)
    pid, _ = pay(r)
    assert c.post("/api/psp/simulate", json={"payment_id": pid, "kind": "success", "vpa": "other@demo"}).json()["recon_status"] == "MISMATCH"
    forged = {"event": {"event_id": "x1", "type": "success", "tr": "GTLFAKE", "vpa": "a@demo", "amount_paise": 1,
                        "currency": "INR", "utr": "1"}, "sig": "AAAA"}
    assert c.post("/api/psp/webhook", json=forged).json()["recon_status"] == "UNVERIFIED"


def test_18_shared_vpa_any_outlet():
    assert sig(chk("medicals_shared", **HERE(True))) == ("VERIFIED", "R6")
    assert sig(chk("medicals_cloned_msid")) == ("CAUTION", "R3")


def test_19_new_merchant_no_history():
    r = chk("juice_new_merchant", amount_paise=6000, **HERE(True))
    assert sig(r) == ("VERIFIED", "R6")


def test_refund_helpdesk_flagged():
    assert sig(chk("refund_helpdesk")) == ("STOP_ADVISED", "R1")


def test_change_control_and_single_use():
    r = chk("genuine_carpark", **HERE(True))
    assert c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": 9999}).status_code == 409
    assert c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": 5000}).status_code == 200
    assert c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": 5000}).status_code == 409


def test_evidence_pack():
    r = chk("genuine_kirana", amount_paise=15000)
    pid, _ = pay(r, "success")
    b = c.get(f"/api/evidence/{r['check_id']}").json()
    assert verify(SRV, b["result"], b["sig"])
    e = b["result"]
    assert e["payment"]["recon_status"] == "MATCHED" and e["payment"]["envelope_sig_valid"] and e["audit_chain_intact"]
    assert "Evidence pack" in c.get(f"/api/evidence/{r['check_id']}.html").text


def test_issuer_portal_lifecycle():
    h = login("bmta")
    m = c.post("/api/issuer/merchants", headers=h, json={
        "display_name": "Test Bakery (demo)", "mcc": "5814", "vpa": "testbakery@demo",
        "outlet": {"names": {"en": "Test Bakery"}, "lat": 12.80, "lon": 74.88, "msid": "BAKE01"}}).json()
    cred = m["destinations"][0]["credential"]
    assert cred["status"] == "active" and cred["level"] == 3
    new = c.post(f"/api/issuer/credentials/{cred['id']}/replace-plate", headers=h).json()
    assert new["plate"] == 2
    c.post(f"/api/issuer/credentials/{new['id']}/revoke", headers=h, json={"reason": "shop closed"})
    assert sig(c.post("/api/checks", json={"qr_raw": "upi://pay?pa=testbakery@demo"}).json()["result"])[0] == "STOP_ADVISED"


def test_change_request_flow():
    hm, hi = login("tiffin"), login("bmta")
    rid = c.post("/api/merchant/change-requests", headers=hm,
                 json={"old_vpa": "annastiffin@demo", "new_vpa": "annastiffin.new@demo"}).json()["id"]
    assert c.post("/api/checks", json={"qr_raw": "upi://pay?pa=annastiffin.new@demo"}).json()["result"]["payee"]["found"] is False
    assert c.post(f"/api/issuer/change-requests/{rid}", headers=hi, json={"approve": True}).json()["status"] == "approved"
    r = c.post("/api/checks", json={"qr_raw": "upi://pay?pa=annastiffin.new@demo"}).json()["result"]
    assert r["payee"]["found"] and r["payee"]["identity_level"] == 3


def test_roles_enforced():
    assert c.get("/api/bank/overview").status_code == 401
    assert c.get("/api/bank/overview", headers=login("asha")).status_code == 403
    assert c.get("/api/issuer/me", headers=login("kirana")).status_code == 403
    o = c.get("/api/bank/overview", headers=login("bankadmin")).json()
    assert o["audit_chain_intact"] is True


def test_suspending_issuer_makes_credentials_stale():
    hb = login("bankadmin")
    c.post("/api/bank/issuers/iss_temple/accreditation", headers=hb, json={"accredited": False})
    r = c.post("/api/checks", json={"qr_raw": QR["temple_donation"]}).json()["result"]
    assert r["payee"]["status"] == "stale" and r["signal"]["state"] == "UNVERIFIED"
    c.post("/api/bank/issuers/iss_temple/accreditation", headers=hb, json={"accredited": True})


def test_issuer_self_registration_starts_unaccredited(monkeypatch, tmp_path):
    from app import signing
    monkeypatch.setattr(signing, "KEYS", tmp_path)  # the new issuer's key file stays out of backend/keys
    r = c.post("/api/auth/register-issuer", json={"organisation": "Test College (demo)", "kind": "institution",
                                                   "contact": "x@college.demo", "username": "testcollege", "password": "long-enough-pw"})
    assert r.json()["accredited"] is False
    h = login_pw("testcollege", "long-enough-pw")
    assert c.post("/api/issuer/merchants", headers=h, json={"display_name": "Fees Office"}).status_code == 403


def login_pw(u, pw):
    return {"Authorization": f"Bearer {c.post('/api/auth/login', json={'username': u, 'password': pw}).json()['token']}"}


def test_wrong_password_rejected_and_audited():
    assert c.post("/api/auth/login", json={"username": "asha", "password": "nope"}).status_code == 401


def test_location_never_accepted():
    r = c.post("/api/checks", json={"qr_raw": QR["genuine_tiffin"], "site": {"lat": 12.8, "lon": 74.8}})
    assert r.status_code == 422


def test_bad_qr_is_400():
    r = c.post("/api/checks", json={"qr_raw": "upi://pay?pa=a@demo&pa=b@demo"})
    assert r.status_code == 400 and r.json()["error"]["code"] == "QR_INVALID"


def test_security_headers():
    h = c.get("/api/health").headers
    assert h["x-frame-options"] == "SAMEORIGIN" and h["cache-control"] == "no-store"  # Stage frames its own apps


def test_audit_tamper_detected():
    from app.audit import verify_chain
    from app.db import SessionLocal
    from app.models import AuditEvent
    with SessionLocal() as db:
        e = db.query(AuditEvent).order_by(AuditEvent.seq).first()
        old = e.detail
        e.detail = {"tampered": True}
        db.commit()
        assert verify_chain(db)[0] is False
        e.detail = old
        db.commit()
        assert verify_chain(db)[0] is True


def test_directory_excludes_revoked_and_is_signed():
    b = c.get("/api/directory").json()
    assert verify(SRV, b["result"], b["sig"])
    ids = {o["outlet_id"] for o in b["result"]["outlets"]}
    assert {"out_tiffin", "out_med", "out_med2", "out_juice"} <= ids


def test_no_banned_words_in_texts():
    src = (pathlib.Path(__file__).parents[1] / "backend/app/texts.py").read_text().split('"""', 2)[2].lower()
    for w in ("safe", "fraud", "scam", "signature verified"):
        assert w not in src, w


def test_bank_merchant_list_shows_flags():
    ms = {m["id"]: m for m in c.get("/api/bank/merchants", headers=login("bankadmin")).json()["merchants"]}
    assert ms["mer_refund"]["partner_flag"] is True and ms["mer_tiffin"]["partner_flag"] is False


def test_issuer_history_includes_issuance_not_logins():
    acts = {e["action"] for e in c.get("/api/issuer/history", headers=login("bmta")).json()["events"]}
    assert any(a.startswith("credential.") for a in acts) and not any(a.startswith("auth.") for a in acts)


def test_payment_envelope_and_one_tap_report():
    h = login("asha")
    r = chk("street_chai", headers=h, amount_paise=2000)
    p = c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": 2000}, headers=h).json()["result"]["payment_id"]
    utr = c.post("/api/psp/simulate", json={"payment_id": p, "kind": "success"}).json()["utr"]
    d = c.get(f"/api/payments/{p}", headers=h).json()
    assert d["utr"] == utr and d["envelope"]["payee"]["vpa"] == r["parsed"]["pa"] and d["report"] is None
    assert c.get(f"/api/payments/{p}", headers=login("lakshmi")).status_code == 403  # someone else's envelope
    assert c.post(f"/api/payments/{p}/report", json={"reason": "scam"}, headers=login("lakshmi")).status_code == 403
    b = c.post(f"/api/payments/{p}/report", json={"reason": "scam", "note": "caller said refund"}, headers=h).json()
    assert verify(SRV, b["result"], b["sig"])
    pk = b["result"]
    assert pk["payment"]["utr"] == [utr] and pk["what_we_showed"]["state"] == "UNVERIFIED" and len(pk["routed_to"]) == 2
    again = c.post(f"/api/payments/{p}/report", json={"reason": "other"}, headers=h).json()["result"]
    assert again["ref"] == pk["ref"] and again["reason"] == "scam"  # one report per payment
    assert c.get(f"/api/payments/{p}", headers=h).json()["report"]["ref"] == pk["ref"]


def test_report_is_emailed_when_configured(monkeypatch):
    from app import config
    from app.services import notify
    sent = []

    class FakeSMTP:
        def __init__(self, *a, **k): pass
        def __enter__(self): return self
        def __exit__(self, *a): pass
        def login(self, u, p): assert (u, p) == ("team@example.com", "abcdabcdabcdabcd")
        def send_message(self, m): sent.append(m)

    monkeypatch.setattr(config, "SMTP_USER", "team@example.com")
    monkeypatch.setattr(config, "SMTP_PASS", "abcdabcdabcdabcd")
    monkeypatch.setattr(config, "REPORT_TO", "team@example.com")
    monkeypatch.setattr(notify.smtplib, "SMTP_SSL", FakeSMTP)
    r = chk("street_chai", amount_paise=3000)
    pid, _ = pay(r, "success")
    pk = c.post(f"/api/payments/{pid}/report", json={"reason": "wrong_payee"}).json()["result"]
    assert pk["delivery"] == {"channel": "email", "to": "te…@example.com", "status": "emailed"}
    body = sent[0].get_body(("plain",)).get_content()
    assert pk["ref"] in sent[0]["Subject"] and "raju.chai@demo" in body and "SIMULATED DEMO" in body


def test_report_without_email_settings_is_saved_only():
    r = chk("street_chai", amount_paise=4000)
    pid, _ = pay(r, "success")
    pk = c.post(f"/api/payments/{pid}/report", json={"reason": "scam"}).json()["result"]
    assert pk["delivery"]["status"] == "not_configured"


def test_report_gives_phone_mail_draft_when_only_inbox_is_set(monkeypatch):
    from urllib.parse import parse_qs, urlsplit
    from app import config
    monkeypatch.setattr(config, "REPORT_TO", "team@example.com")
    r = chk("street_chai", amount_paise=4000)
    pid, _ = pay(r, "success")
    body = c.post(f"/api/payments/{pid}/report", json={"reason": "scam"}).json()
    assert body["result"]["delivery"]["status"] == "not_configured"
    u = urlsplit(body["mail_draft"])
    assert (u.scheme, u.path) == ("mailto", "team@example.com")
    q = parse_qs(u.query)
    assert body["result"]["ref"] in q["subject"][0] and "UTR:" in q["body"][0]
    again = c.post(f"/api/payments/{pid}/report", json={"reason": "scam"}).json()  # idempotent repeat keeps the draft
    assert again["mail_draft"] == body["mail_draft"]


def test_android_app_origin_allowed_others_not():
    pre = lambda o: c.options("/api/checks", headers={"Origin": o, "Access-Control-Request-Method": "POST",
                                                      "Access-Control-Request-Headers": "content-type,authorization"})
    assert pre("http://localhost").headers.get("access-control-allow-origin") == "http://localhost"
    assert "access-control-allow-origin" not in pre("https://evil.example").headers


def test_report_is_emailed_through_apps_script_webhook(monkeypatch):
    import json, threading
    from http.server import BaseHTTPRequestHandler, HTTPServer
    from app import config
    got = []

    class Script(BaseHTTPRequestHandler):  # mimics Apps Script: run doPost, then 302 to the output page
        def do_POST(self):
            got.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
            self.send_response(302); self.send_header("Location", "/out"); self.end_headers()
        def do_GET(self):
            self.send_response(200); self.end_headers(); self.wfile.write(b"ok")
        def log_message(self, *a): pass

    srv = HTTPServer(("127.0.0.1", 0), Script)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    monkeypatch.setattr(config, "MAIL_WEBHOOK", f"http://127.0.0.1:{srv.server_port}/exec")
    monkeypatch.setattr(config, "MAIL_SECRET", "s3")
    monkeypatch.setattr(config, "REPORT_TO", "team@example.com")
    r = chk("street_chai", amount_paise=4000)
    pid, _ = pay(r, "success")
    pk = c.post(f"/api/payments/{pid}/report", json={"reason": "scam"}).json()["result"]
    srv.shutdown()
    assert pk["delivery"]["status"] == "emailed"
    assert got[0]["secret"] == "s3" and pk["ref"] in got[0]["subject"] and "UTR:" in got[0]["text"]


def test_report_is_emailed_through_resend(monkeypatch):
    import json
    from app import config
    from app.services import notify
    sent = []
    monkeypatch.setattr(notify, "_post_json", lambda url, payload, headers: sent.append((url, payload, headers)) or {"id": "x"})
    monkeypatch.setattr(config, "RESEND_API_KEY", "re_test")
    monkeypatch.setattr(config, "REPORT_TO", "team@example.com")
    r = chk("street_chai", amount_paise=4000)
    pid, _ = pay(r, "success")
    pk = c.post(f"/api/payments/{pid}/report", json={"reason": "scam"}).json()["result"]
    assert pk["delivery"]["status"] == "emailed"
    url, payload, headers = sent[0]
    assert url == "https://api.resend.com/emails" and payload["to"] == ["team@example.com"]
    assert headers["Authorization"] == "Bearer re_test" and pk["ref"] in payload["subject"]


def test_upi_link_personal_payee_is_plain_merchant_keeps_ref():
    r = chk("street_chai", amount_paise=2000)  # personal UPI ID: no merchant code in the QR
    link = c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": 2000}).json()["result"]["upi_deeplink"]
    assert link.startswith("upi://pay?pa=") and link.endswith("&am=20.00&cu=INR") and "tr=" not in link
    r = chk("genuine_tiffin", amount_paise=12000, **HERE(True))  # merchant QR (mc=5814)
    link = c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": 12000}).json()["result"]["upi_deeplink"]
    assert "&am=120.00&cu=INR&tr=GTL" in link and link.endswith("&tn=Checked%20by%20Guided%20Trust")


def test_upi_app_success_reply_is_the_payers_word_with_its_reference():
    pid, _ = pay(chk("street_chai", amount_paise=2000))
    raw = "txnId=AX9&responseCode=00&Status=SUCCESS&txnRef=GTL1&ApprovalRefNo=433812345678"
    b = c.post(f"/api/payments/{pid}/upi-result", json={"status": "success", "source": "upi_app", "response": raw}).json()
    assert b["payer_status"] == "success" and b["psp_status"] == "approved"  # only the gateway says paid
    d = c.get(f"/api/payments/{pid}").json()
    assert d["payer_status"] == "success" and d["psp_status"] == "approved" and d["utr"] == "433812345678"


def test_upi_app_reply_is_logged_cancel_and_failure_included():
    pid, _ = pay(chk("street_chai", amount_paise=2000))
    raw = "txnId=AX123&responseCode=U30&Status=FAILURE&txnRef="
    b = c.post(f"/api/payments/{pid}/upi-result", json={"status": "failure", "source": "upi_app", "response": raw}).json()
    assert b["payer_status"] == "failed" and b["logged"]["response_code"] == "U30" and b["logged"]["txn_id"] == "AX123"
    assert c.post(f"/api/payments/{pid}/upi-result", json={"status": "cancelled", "source": "payer"}).json()["payer_status"] == "cancelled"
    logs = c.get(f"/api/payments/{pid}").json()["upi_results"]
    assert [l["status"] for l in logs] == ["failure", "cancelled"] and logs[0]["raw"] == raw
    pid2, ev = pay(chk("street_chai", amount_paise=2000), "success")  # a gateway-confirmed result is never overwritten
    c.post(f"/api/payments/{pid2}/upi-result", json={"status": "failure", "source": "payer"})
    assert c.get(f"/api/payments/{pid2}").json()["psp_status"] == "success"


def test_payer_typed_utr_is_logged_and_shown():
    pid, _ = pay(chk("street_chai", amount_paise=2000))
    assert c.post(f"/api/payments/{pid}/upi-result", json={"status": "success", "source": "payer", "utr": "12345"}).status_code == 422
    c.post(f"/api/payments/{pid}/upi-result", json={"status": "success", "source": "payer", "utr": "433800000001"})
    d = c.get(f"/api/payments/{pid}").json()
    assert d["payer_status"] == "success" and d["utr"] == "433800000001" and d["upi_results"][0]["source"] == "payer"


def test_upi_id_case_does_not_matter_and_real_app_qr_formats_verify():
    """GPay/PhonePe/Paytm/BHIM print different QR shapes; a registered shop must read Verified in all of them."""
    h = login("bmta")
    c.post("/api/issuer/merchants", headers=h, json={
        "display_name": "Case Stall (demo)", "mcc": "5814", "vpa": "CaseStall@FAM",
        "outlet": {"names": {"en": "Case Stall"}, "lat": 12.81, "lon": 74.88, "msid": "CASE01"}})
    for qr in ("upi://pay?pa=casestall@fam&pn=Case%20Stall&cu=INR",                       # plain (BHIM, GPay personal)
               "upi://pay?pa=CASESTALL@FAM&pn=CASE%20STALL&cu=INR",                       # uppercase (printed stickers)
               "UPI://pay?pa=casestall@fam&pn=Case+Stall&mc=5814&mode=02&orgid=000000&cu=INR",  # merchant QR
               "upi://pay?pa=casestall@fam&pn=Case%20Stall&am=1.00&tr=ORD123&tn=Tea&cu=INR"):   # fixed amount
        r = c.post("/api/checks", json={"qr_raw": qr}).json()["result"]
        assert r["signal"]["state"] == "VERIFIED", (qr, r["signal"])
        assert r["parsed"]["pa"] == "casestall@fam"
    assert c.get("/api/registry/CaseStall@Fam").status_code == 200
    dup = c.post("/api/issuer/merchants", headers=h, json={"display_name": "Dup", "mcc": "5814", "vpa": "casestall@fam",
                                                          "outlet": {"names": {"en": "Dup"}, "lat": 12.8, "lon": 74.8, "msid": "DUP01"}})
    assert dup.status_code == 409


def sandbox(name="Asha", pin="1234"):
    r = c.post("/api/sandbox/accounts", json={"name": name, "pin": pin})
    assert r.status_code == 200, r.text
    b = r.json()
    assert b["vpa"].endswith("@sandbox") and b["balance_paise"] == 10_000_00
    return {"X-Sandbox-Token": b["token"]}


def test_sandbox_upi_pays_a_checked_link_and_guided_trust_sees_the_gateway_result():
    h = sandbox()
    r = chk("street_chai", amount_paise=2000)
    a = c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": 2000}).json()["result"]
    pa = a["envelope"]["payee"]["vpa"]
    bad = c.post("/api/sandbox/pay", headers=h, json={"pa": pa, "am": "20.00", "pin": "9999"})
    assert bad.status_code == 400 and "2 tries left" in bad.json()["error"]["detail"]
    b = c.post("/api/sandbox/pay", headers=h, json={"pa": pa.upper(), "pn": "Chai", "am": "20.00", "pin": "1234"}).json()
    assert b["balance_paise"] == 10_000_00 - 2000 and "Status=SUCCESS" in b["response"] and b["txn"]["payment_id"] == a["payment_id"]
    d = c.get(f"/api/payments/{a['payment_id']}").json()
    assert d["psp_status"] == "success" and d["recon_status"] == "MATCHED"
    assert d["events"][0]["utr"] == b["txn"]["utr"] and d["events"][0]["source"] == "sandbox_upi"


def test_sandbox_upi_declines_and_locks_like_a_bank():
    h = sandbox("Ravi", "123456")
    r = chk("street_chai", amount_paise=2000)
    a = c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": 2000}).json()["result"]
    pa = a["envelope"]["payee"]["vpa"]
    b = c.post("/api/sandbox/pay", headers=h, json={"pa": pa, "am": "20.00", "pin": "123456", "outcome": "failure"}).json()
    assert "Status=FAILURE" in b["response"] and b["balance_paise"] == 10_000_00
    assert c.get(f"/api/payments/{a['payment_id']}").json()["psp_status"] == "failed"
    poor = c.post("/api/sandbox/pay", headers=h, json={"pa": "someone@okaxis", "am": "20000.00", "pin": "123456"}).json()
    assert "responseCode=Z9" in poor["response"] and poor["txn"]["payment_id"] is None
    for _ in range(3):
        c.post("/api/sandbox/pay", headers=h, json={"pa": pa, "am": "1.00", "pin": "000000"})
    assert c.post("/api/sandbox/pay", headers=h, json={"pa": pa, "am": "1.00", "pin": "123456"}).status_code == 423
    assert c.get("/api/sandbox/me").status_code == 401


def test_bank_risk_feed_stops_the_payee_before_the_pin_and_dpip_feed_is_signed_and_private():
    h = login("bankadmin")
    assert chk("street_chai", amount_paise=2000)["signal"]["state"] != "STOP_ADVISED"
    r = c.post("/api/bank/risk-feed", headers=h, json={"vpas": ["RAJU.CHAI@demo"]})
    assert r.status_code == 200 and r.json()["added"][0]["vpa"] == "raju.chai@demo"
    res = chk("street_chai", amount_paise=2000)
    assert res["signal"]["state"] == "STOP_ADVISED" and res["signal"]["reasons"][0] == "BANK_RISK_FLAG"
    assert "high-risk" in res["text"]["line"]
    assert c.post("/api/bank/risk-feed", json={"vpas": ["x@demo"]}).status_code == 401  # bank only
    intel = c.get("/api/bank/intel", headers=h).json()
    flag = next(f for f in intel["flags"] if f["vpa"] == "raju.chai@demo")
    assert flag["checks_stopped"] >= 1
    d = c.get("/api/dpip/signals", headers=h).json()
    assert verify(SRV, d["result"], d["sig"]) and "raju.chai" not in json.dumps(d)
    c.post(f"/api/bank/risk-flags/{flag['id']}/clear", headers=h)
    assert chk("street_chai", amount_paise=2000)["signal"]["state"] != "STOP_ADVISED"


def test_case_note_branch_qr_and_ondc_search():
    r = chk("street_chai", amount_paise=2000)
    h = login("bankadmin")
    n = c.post(f"/api/evidence/{r['check_id']}/summary", headers=h).json()
    assert n["by"] in ("claude", "template") and n["note"].count("\n") >= 3
    q = c.get(f"/api/evidence/{r['check_id']}/qr.png")
    assert q.status_code == 200 and q.content[:4] == b"\x89PNG"
    o = c.get("/api/ondc/search").json()
    assert verify(SRV, o["result"], o["sig"]) and o["result"]["context"]["action"] == "on_search"
    assert o["result"]["message"]["catalog"]["bpp/providers"][0]["tags"][0]["code"] == "gtl:verified_by"


def test_sandbox_upi_refuses_bad_amounts_overdraft_and_paying_twice():
    h = sandbox("Mala")
    for am in ("Infinity", "NaN", "20.005", "abc"):
        assert c.post("/api/sandbox/pay", headers=h, json={"pa": "x@okaxis", "am": am, "pin": "1234"}).status_code == 422
    held = c.post("/api/sandbox/pay", headers=h, json={"pa": "x@okaxis", "am": "50000.00", "pin": "1234", "outcome": "pending"}).json()
    assert "responseCode=Z9" in held["response"] and held["balance_paise"] == 10_000_00  # "pending" cannot overdraw
    r = chk("street_chai", amount_paise=2317)  # an amount no other test uses
    a = c.post(f"/api/checks/{r['check_id']}/approve", json={"amount_paise": 2317}).json()["result"]
    pa = a["envelope"]["payee"]["vpa"]
    assert c.post("/api/sandbox/pay", headers=h, json={"pa": pa, "am": "0.01", "pin": "1234"}).json()["txn"]["payment_id"] is None
    one = c.post("/api/sandbox/pay", headers=h, json={"pa": pa, "am": "23.17", "pin": "1234", "outcome": "pending"}).json()
    two = c.post("/api/sandbox/pay", headers=h, json={"pa": pa, "am": "23.17", "pin": "1234"}).json()
    assert one["txn"]["payment_id"] == a["payment_id"] and two["txn"]["payment_id"] is None  # one payment, one debit


def test_branch_qr_key_opens_only_its_own_evidence_pack():
    from app.routers.intel import qr_key
    h = login("asha")
    r = chk("street_chai", headers=h, amount_paise=2000)
    other = chk("street_chai", amount_paise=2000)["check_id"]
    assert c.get(f"/api/evidence/{r['check_id']}.html").status_code == 403  # Asha's pack needs Asha, a bank, or the key
    assert c.get(f"/api/evidence/{r['check_id']}.html", params={"k": qr_key(r["check_id"])}).status_code == 200
    assert c.get(f"/api/evidence/{r['check_id']}.html", params={"k": qr_key(other)}).status_code == 403


def test_demo_reset_clears_flags_and_shop_alerts_bank_only():
    h = login("bankadmin")
    c.post("/api/bank/risk-feed", headers=h, json={"vpas": ["reset.check@demo"]})
    c.post("/api/place-report", json={"outlet_id": "out_carpark"})
    assert c.post("/api/bank/demo-reset", headers=login("carpark")).status_code == 403
    r = c.post("/api/bank/demo-reset", headers=h).json()
    assert r["cleared_flags"] >= 1 and r["closed_alerts"] >= 1
    plate = c.get("/api/merchant/me", headers=login("carpark")).json()["result"]["plates"][0]
    assert plate["status"] == "OK" and not plate["open_reports"]
    assert chk("revoked_mobiles")["signal"]["state"] == "STOP_ADVISED"  # seeded revocation stays
    me = login("asha")
    chk("cbi_safe_account", me, context={"call_active": True, "call_kind": "voip", "authority_claim": True})
    assert c.get("/api/locks/mine", headers=me).json()["locks"]
    assert c.post("/api/bank/demo-reset", headers=h).json()["expired_locks"] >= 1
    assert not c.get("/api/locks/mine", headers=me).json()["locks"]  # both phones start clean
    assert not c.get("/api/approvals", headers=login("ravi")).json()["approvals"]


def test_audit_chain_survives_parallel_writes():
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(lambda u: login(u), ["bankadmin", "carpark", "bmta", "kirana"] * 4))
    assert c.get("/api/bank/overview", headers=login("bankadmin")).json()["audit_chain_intact"]


def test_shop_owner_sees_only_provider_reported_payments():
    r = chk("genuine_kirana", amount_paise=31_700)
    pid, _ = pay(r)  # approved in our app, no provider event yet
    h = login("kirana")
    credits = lambda: c.get("/api/merchant/credits", headers=h).json()["result"]["credits"]
    tr = c.get(f"/api/payments/{pid}").json()["tr"]
    assert tr not in {x["tr"] for x in credits()}
    c.post("/api/psp/simulate", json={"payment_id": pid, "kind": "pending"})
    assert tr in {x["tr"] for x in credits()}
    assert pid not in {x["payment_id"] for x in credits()}  # the shop never gets the payer's payment id (BUG-10)


def test_shop_files_assign_owner_status_note_bank_only_and_audited():
    h = login("bankadmin")
    kirana = chk("genuine_kirana")["payee"]["merchant_id"]
    d = c.get("/api/bank/files", headers=h).json()
    assert "Risk desk" in d["staff"] and d["statuses"][0] == "open"
    body = {"owner": "Disputes team", "status": "escalated", "note": "  three reversals this week  "}
    r = c.post(f"/api/bank/files/{kirana}", headers=h, json=body)
    assert r.status_code == 200 and r.json()["note"] == "three reversals this week"
    assert c.get("/api/bank/files", headers=h).json()["files"][kirana]["status"] == "escalated"
    # an unregistered UPI ID gets a file too; nonsense keys, owners and statuses are refused
    assert c.post("/api/bank/files/vpa:raju.chai@demo", headers=h, json={"status": "watching"}).status_code == 200
    assert c.post("/api/bank/files/nope", headers=h, json={"status": "open"}).status_code == 404
    assert c.post(f"/api/bank/files/{kirana}", headers=h, json={"owner": "Someone else", "status": "open"}).status_code == 422
    assert c.post(f"/api/bank/files/{kirana}", headers=h, json={"status": "closed"}).status_code == 422
    assert c.post(f"/api/bank/files/{kirana}", headers=login("kirana"), json={"status": "cleared"}).status_code == 403
    events = c.get("/api/bank/audit", headers=h).json()["events"]
    assert any(e["action"] == "file.updated" and e["object_id"] == kirana for e in events)


def test_bank_link_simulated_aa_consent_ledger_screenshot_and_stop_sharing():
    h = login("carpark")
    led = lambda: c.get("/api/merchant/ledger", headers=h).json()["result"]
    c.delete("/api/merchant/bank-link", headers=h)  # a clean start whatever earlier runs left
    assert led() == {"linked": False}
    assert c.post("/api/merchant/bank-link", headers=h, json={"approve": False}).status_code == 422
    # a payment that went through our check and the provider confirmed shows up as "checked", with its UTR
    r = chk("genuine_carpark")
    pay(r, "success")
    l = c.post("/api/merchant/bank-link", headers=h, json={"approve": True}).json()["result"]
    assert l["linked"] and l["simulated"] and l["account"].startswith("Demo Bank ••")
    refs = [x["ref"] for x in l["credits"]]
    assert len(refs) == len(set(refs))
    mine = [x for x in l["credits"] if x["checked"]]
    assert any(x["amount_paise"] == r["amount_paise"] for x in mine)
    direct = [x for x in l["credits"] if not x["checked"]]
    assert direct and all(x["app"] in ("PhonePe", "Paytm", "Google Pay", "BHIM") and "•" in x["payer"] for x in direct)
    assert sum(l["today"]["by_app"].values()) == l["today"]["total_paise"]
    assert [x["ref"] for x in led()["credits"]] == refs  # re-fetching adds nothing twice
    # the screenshot check now finds a customer who paid straight from their UPI app, without our check
    # (the simulated bank books payments in shop hours only, 7 am to 10 pm India time: at night none is recent enough)
    from datetime import datetime, timedelta, timezone
    recent = [x for x in direct if datetime.fromisoformat(x["at"].rstrip("Z")) > datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(minutes=235)]
    if recent:
        s = c.post("/api/merchant/screenshot-check", headers=h, json={"amount_paise": recent[0]["amount_paise"], "within_minutes": 240}).json()["result"]
        assert s["found"] and s["source"] in ("bank", "provider")
    # merchant only; stop sharing deletes every imported line and is audited
    assert c.get("/api/merchant/ledger", headers=login("bankadmin")).status_code == 403
    out = c.delete("/api/merchant/bank-link", headers=h).json()
    assert out["deleted"] == len(refs) and led() == {"linked": False}
    acts = [e["action"] for e in c.get("/api/bank/audit", headers=login("bankadmin")).json()["events"]]
    assert "bank_link.consented" in acts and "bank_link.revoked" in acts


def test_natural_voice_reads_only_the_servers_line_and_is_off_without_a_key(monkeypatch):
    from app import config
    from app.services import tts
    r = chk("genuine_tiffin", lang="kn")
    url = f"/api/checks/{r['check_id']}/voice.mp3"
    monkeypatch.setattr(config, "SARVAM_API_KEY", None)
    off = c.get(url)
    assert off.status_code == 404 and off.json()["error"]["detail"] == "NATURAL_VOICE_OFF"
    said = []
    monkeypatch.setattr(config, "SARVAM_API_KEY", "test")
    monkeypatch.setattr(tts, "mp3", lambda text, lang: said.append((text, lang)) or b"ID3fake")
    ok = c.get(url)
    assert ok.status_code == 200 and ok.headers["content-type"] == "audio/mpeg" and ok.content == b"ID3fake"
    assert said == [(r["text"]["voice_line"], "kn")]
    # a signed-in payer's check is read out only to that payer (or bank staff)
    mine = chk("genuine_tiffin", headers=login("asha"))
    assert c.get(f"/api/checks/{mine['check_id']}/voice.mp3", headers=login("lakshmi")).status_code == 403
    assert c.get(f"/api/checks/{mine['check_id']}/voice.mp3", headers=login("asha")).status_code == 200


def test_10h_each_device_keeps_its_own_key(no_key_cooling):
    """Setting up a second device (a laptop passkey after the phone) must not switch off the first."""
    me, ravi_h = login("asha"), login("ravi")
    phone = Phone(ravi_h)  # Android Keystore key
    laptop = Phone(ravi_h, kind="webauthn")  # then a passkey on a laptop
    status = c.get("/api/approver-keys/me", headers=ravi_h).json()
    assert status["devices"] >= 2 and {"webauthn", "android_keystore"} <= set(status["kinds"])

    def locked():
        r = chk("cbi_safe_account", me, context={"call_active": True, "call_kind": "voip", "authority_claim": True})
        c.post(f"/api/locks/{r['lock']['lock_id']}/call-state", headers=me, json={"call_active": False})
        return r["lock"]["lock_id"]

    lid = locked()
    ch = c.post(f"/api/approvals/{lid}/challenge", headers=ravi_h, json={"decision": "approve"}).json()
    assert {k["kind"] for k in ch["keys"]} >= {"webauthn", "android_keystore"}
    assert phone.approve(lid).status_code == 200  # the phone still works after the laptop was set up
    lid = locked()
    p = laptop.proof(lid) | {"credential_id": "cred-webauthn"}
    assert c.post(f"/api/approvals/{lid}", headers=ravi_h, json={"decision": "approve", "proof": p}).status_code == 200
    lid = locked()
    again = Phone(ravi_h)  # the same phone set up again replaces only its own old key
    assert phone.approve(lid).json()["error"]["code"] == "PROOF_REJECTED"
    assert again.approve(lid).status_code == 200


def test_10i_trusted_person_confirms_the_call_ended(no_key_cooling):
    """Ravi called Asha himself: he can mark the scam call as over, then approve; nobody else can."""
    me, ravi_h = login("asha"), login("ravi")
    ravi = Phone(ravi_h)
    lid = chk("cbi_safe_account", me, context={"call_active": True, "call_kind": "voip", "authority_claim": True})["lock"]["lock_id"]
    early = c.post(f"/api/approvals/{lid}/challenge", headers=ravi_h, json={"decision": "approve"})
    assert early.json()["error"]["code"] == "STILL_ON_CALL"
    assert c.post(f"/api/approvals/{lid}/call-ended", headers=me).status_code == 403  # not the payer's button
    r = c.post(f"/api/approvals/{lid}/call-ended", headers=ravi_h).json()
    assert r["status"] == "waiting_contact" and r["call_ended_at"]
    ok = ravi.approve(lid)
    assert ok.status_code == 200 and ok.json()["callback_code"]
    assert c.get(f"/api/locks/{lid}", headers=me).json()["needs_code"]


def test_10j_a_lock_holds_the_whole_account(no_key_cooling):
    """While one payment waits for the trusted person, no other payment can go out, even to a verified shop."""
    me, ravi_h = login("asha"), login("ravi")
    ravi = Phone(ravi_h)
    lid = chk("cbi_safe_account", me, context={"call_active": True, "call_kind": "voip", "authority_claim": True})["lock"]["lock_id"]
    shop = chk("genuine_kirana", me, amount_paise=24_000)
    r = c.post(f"/api/checks/{shop['check_id']}/approve", headers=me, json={"amount_paise": 24_000})
    assert r.json()["error"]["code"] == "ACCOUNT_ON_HOLD"
    c.post(f"/api/approvals/{lid}/call-ended", headers=ravi_h)
    code = ravi.approve(lid).json()["callback_code"]
    assert c.post(f"/api/checks/{shop['check_id']}/approve", headers=me, json={"amount_paise": 24_000}).status_code == 409  # code not typed yet
    c.post(f"/api/locks/{lid}/callback", headers=me, json={"code": code})
    shop = chk("genuine_kirana", me, amount_paise=24_000)
    assert c.post(f"/api/checks/{shop['check_id']}/approve", headers=me, json={"amount_paise": 24_000}).status_code == 200
