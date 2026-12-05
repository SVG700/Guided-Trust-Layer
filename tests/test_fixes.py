"""Regression tests for the 5 Dec audit fixes (BUG-nn ids in reports/App audit end to end.md) and the lock review."""
import os
import pathlib
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import pytest

from test_api import PW, QR, Phone, c, chk, login, pay

code = lambda r: r.json()["error"]["code"]


def kirana_paid(amount, kind=None):
    return pay(chk("genuine_kirana", amount_paise=amount), kind)


def screenshot(amount):
    r = c.post("/api/merchant/screenshot-check", headers=login("kirana"), json={"amount_paise": amount})
    assert r.status_code == 200, r.text
    return r.json()["result"]


def status(pid):
    return c.get(f"/api/payments/{pid}").json()


def test_bug01_payers_word_never_becomes_provider_success():
    pid, _ = kirana_paid(12345, "failure")
    b = c.post(f"/api/payments/{pid}/upi-result", json={"status": "success", "source": "payer"}).json()
    assert b["psp_status"] == "failed" and b["payer_status"] == "success"
    assert screenshot(12345)["found"] is False
    pid2, _ = kirana_paid(12346)  # no gateway event at all (the real Android flow): no 500, nothing found
    c.post(f"/api/payments/{pid2}/upi-result", json={"status": "success", "source": "upi_app", "response": "Status=SUCCESS"})
    assert screenshot(12346)["found"] is False


def test_bug08_wrong_payee_or_part_payment_is_not_success():
    pid, _ = kirana_paid(12347)
    c.post("/api/psp/simulate", json={"payment_id": pid, "kind": "success", "vpa": "thief@demo"})
    assert (status(pid)["psp_status"], status(pid)["recon_status"]) == ("exception", "MISMATCH")
    pid2, _ = kirana_paid(12348)
    c.post("/api/psp/simulate", json={"payment_id": pid2, "kind": "success", "amount_paise": 1})
    assert status(pid2)["psp_status"] == "exception"
    assert screenshot(12347)["found"] is False and screenshot(12348)["found"] is False
    pid3, ev = kirana_paid(12349, "success")
    hit = screenshot(12349)
    assert hit["found"] and hit["utr"] == ev["utr"] and hit["payment_id"] is None  # the shop never gets the id (BUG-10)


def test_bug02_simulated_gateway_needs_bank_when_demo_psp_off(monkeypatch):
    from app import config
    pid, _ = pay(chk("street_chai", amount_paise=2000))
    assert c.post("/api/psp/simulate", json={"payment_id": pid, "kind": "success", "amount_paise": 10**12}).status_code == 422
    monkeypatch.setattr(config, "DEMO_PSP", False)
    assert code(c.post("/api/psp/simulate", json={"payment_id": pid, "kind": "success"})) == "DEMO_PSP_OFF"
    assert code(c.post("/api/psp/simulate", headers=login("asha"), json={"payment_id": pid, "kind": "success"})) == "DEMO_PSP_OFF"
    ok = c.post("/api/psp/simulate", headers=login("bankadmin"), json={"payment_id": pid, "kind": "success"})
    assert ok.status_code == 200 and ok.json()["recon_status"] == "MATCHED"


def test_bug03_demo_password_refused_for_staff_when_demo_logins_off(monkeypatch):
    from app import config
    monkeypatch.setattr(config, "DEMO_LOGINS", False)
    for staff in ("bankadmin", "bmta", "kirana"):
        r = c.post("/api/auth/login", json={"username": staff, "password": PW})
        assert r.status_code == 403 and code(r) == "DEMO_LOGIN_OFF"
    assert c.post("/api/auth/login", json={"username": "asha", "password": PW}).status_code == 200  # payers still can


def test_bug11_unsigned_event_cannot_squat_the_real_event_id():
    from app.services import payments
    from app.models import Payment
    from app.db import SessionLocal
    pid, _ = pay(chk("street_chai", amount_paise=2000))
    with SessionLocal() as db:
        real = payments.simulate(db.get(Payment, pid), "success")
    forged = {"event": {**real["event"], "type": "failure"}, "sig": ""}
    assert c.post("/api/psp/webhook", json=forged).json()["sig_valid"] is False
    r = c.post("/api/psp/webhook", json=real).json()
    assert r["sig_valid"] and r["recon_status"] == "MATCHED" and status(pid)["psp_status"] == "success"
    assert c.post("/api/psp/webhook", json=real).json()["event_id"] == r["event_id"]  # a replay changes nothing
    assert len(status(pid)["events"]) == 2


def test_bug16_late_events_cannot_undo_a_final_state():
    pid, _ = pay(chk("street_chai", amount_paise=2000), "reversal")
    c.post("/api/psp/simulate", json={"payment_id": pid, "kind": "success"})
    assert status(pid)["psp_status"] == "reversed"
    pid2, _ = pay(chk("street_chai", amount_paise=2000), "success")
    c.post("/api/psp/simulate", json={"payment_id": pid2, "kind": "pending"})
    c.post("/api/psp/simulate", json={"payment_id": pid2, "kind": "failure"})
    assert status(pid2)["psp_status"] == "success"
    pid3, _ = pay(chk("street_chai", amount_paise=2000), "failure")  # a retry after a decline can still succeed
    c.post("/api/psp/simulate", json={"payment_id": pid3, "kind": "success"})
    assert status(pid3)["psp_status"] == "success"


@pytest.mark.parametrize("body", [
    {"event": "x", "sig": ""},
    {"event": ["x"], "sig": ""},
    {"event": {"event_id": "e1", "type": ["success"], "tr": "t", "vpa": "a@b", "amount_paise": 1, "currency": "INR", "utr": "1"}},
    {"event": {"event_id": {"a": 1}, "type": "success", "tr": "t", "vpa": "a@b", "amount_paise": 1, "currency": "INR", "utr": "1"}},
    {"event": {"event_id": "e1", "type": "success", "tr": "t", "vpa": "a@b", "amount_paise": "100", "currency": "INR", "utr": "1"}},
    {"event": {"event_id": "e1", "type": "success", "tr": "t", "vpa": "a@b", "amount_paise": 10**15, "currency": "INR", "utr": "1"}},
    {"event": {"event_id": "e1", "type": "success", "tr": "t" * 100, "vpa": "a@b", "amount_paise": 1, "currency": "INR", "utr": "1"}},
    {"event": {"event_id": "e1", "type": "success", "tr": "t", "vpa": "a@b", "amount_paise": 1, "currency": "INR", "utr": "1",
               "deep": [[[[[[[[1]]]]]]]]}},
    {"event": {}, "sig": 5},
])
def test_bug17_malformed_webhooks_are_refused_not_500(body):
    assert c.post("/api/psp/webhook", json=body).status_code == 422


def test_bug17_huge_or_deep_bodies_are_refused():
    assert c.post("/api/psp/webhook", content=b"[" * 100_000, headers={"content-type": "application/json"}).status_code == 413
    assert c.post("/api/psp/webhook", content=b"[" * 5_000 + b"]" * 5_000, headers={"content-type": "application/json"}).status_code < 500


def test_bug14_and_bug12_parallel_writes_one_payment_per_check_no_500s_chain_intact():
    checks = [chk("street_chai", amount_paise=2000)["check_id"] for _ in range(3)]
    approve = lambda cid: c.post(f"/api/checks/{cid}/approve", json={"amount_paise": 2000}).status_code
    noise = [lambda: c.post("/api/auth/login", json={"username": "asha", "password": "wrong"}).status_code,
             lambda: c.post("/api/place-report", json={"outlet_id": "out_carpark"}).status_code,
             lambda: c.post("/api/checks", json={"qr_raw": QR["street_chai"], "amount_paise": 500}).status_code]
    jobs = [lambda cid=cid: approve(cid) for cid in checks for _ in range(4)] + noise * 6
    with ThreadPoolExecutor(12) as ex:
        codes = list(ex.map(lambda f: f(), jobs))
    assert all(x < 500 for x in codes), codes
    assert codes[:12].count(200) == 3 and codes[:12].count(409) == 9
    assert c.get("/api/bank/overview", headers=login("bankadmin")).json()["audit_chain_intact"]


def test_bug15_revoked_credential_gets_no_new_plate():
    h = login("bmta")
    m = c.post("/api/issuer/merchants", headers=h, json={
        "display_name": "Plate Test (demo)", "mcc": "5814", "vpa": "platetest@demo",
        "outlet": {"names": {"en": "Plate Test"}, "lat": 12.80, "lon": 74.88, "msid": "PLT01"}}).json()
    cred = m["destinations"][0]["credential"]["id"]
    c.post(f"/api/issuer/credentials/{cred}/revoke", headers=h, json={"reason": "fraud found"})
    assert c.post(f"/api/issuer/credentials/{cred}/replace-plate", headers=h).status_code == 409
    assert c.post("/api/checks", json={"qr_raw": "upi://pay?pa=platetest@demo"}).json()["result"]["signal"]["state"] == "STOP_ADVISED"


def test_bug18_rate_limit_keys_on_the_proxys_hop_not_the_clients():
    from starlette.requests import Request
    from app.security import client_ip
    req = lambda xff: Request({"type": "http", "headers": [(b"x-forwarded-for", xff.encode())] if xff else [],
                               "client": ("10.0.0.1", 1)})
    assert client_ip(req("6.6.6.6, 203.0.113.9")) == "203.0.113.9"  # spoofed first hop ignored
    assert client_ip(req("")) == "10.0.0.1"


def test_bug19_repeat_place_reports_add_nothing():
    from app.db import SessionLocal
    from app.models import PlaceReport
    for _ in range(5):
        assert c.post("/api/place-report", json={"outlet_id": "out_veg"}).status_code == 200
    with SessionLocal() as db:
        assert db.query(PlaceReport).filter_by(outlet_id="out_veg", status="open").count() == 1


def test_bug21_report_email_is_sent_outside_the_write_lock(monkeypatch):
    from app import audit
    from app.services import notify
    seen = []
    monkeypatch.setattr(notify, "email_report", lambda packet: seen.append(audit._append.locked()) or {"status": "emailed"})
    pid, _ = pay(chk("street_chai", amount_paise=2000))
    r = c.post(f"/api/payments/{pid}/report", json={"reason": "scam"}).json()
    assert seen == [False] and r["result"]["delivery"]["status"] == "emailed" and r["result"]["ref"]


def test_bug34_whole_floats_are_signed_like_the_browser_writes_them():
    from app.signing import canonical
    assert canonical({"lat": 13.0, "n": [2.0, 0.5], "m": 1.5}) == b'{"lat":13,"m":1.5,"n":[2,0.5]}'


def test_bug35_unknown_user_costs_a_password_hash_too(monkeypatch):
    from app.routers import auth
    calls = []
    monkeypatch.setattr(auth, "check_password", lambda pw, stored: calls.append(stored) or False)
    assert c.post("/api/auth/login", json={"username": "no-such-user", "password": "x"}).status_code == 401
    assert calls == [auth._NO_USER]


def test_bug36_negative_limit_is_clamped():
    h = login("bankadmin")
    assert len(c.get("/api/bank/checks?limit=-1", headers=h).json()["checks"]) == 1
    assert len(c.get("/api/bank/audit?limit=-1", headers=h).json()["events"]) == 1


def test_bug37_only_ascii_amounts():
    assert c.post("/api/checks", json={"qr_raw": "upi://pay?pa=raju.chai@demo&am=%D9%A1%D9%A2"}).status_code == 400
    h = {"X-Sandbox-Token": c.post("/api/sandbox/accounts", json={"name": "Amt", "pin": "1234"}).json()["token"]}
    for am in ("1e3", "١٢", "Infinity"):
        assert c.post("/api/sandbox/pay", headers=h, json={"pa": "x@okaxis", "am": am, "pin": "1234"}).status_code == 422


def test_bug38_issuer_registration_rate_limited(monkeypatch, tmp_path):
    from app import signing
    monkeypatch.setattr(signing, "KEYS", tmp_path)  # issuer keys from this test stay out of backend/keys
    ip = {"X-Forwarded-For": "198.51.100.38"}
    reg = lambda i: c.post("/api/auth/register-issuer", headers=ip, json={
        "organisation": f"Org {i}", "kind": "institution", "contact": "x@y.demo", "username": f"rl-org-{i}", "password": "long-enough-pw"})
    assert [reg(i).status_code for i in range(6)] == [200] * 5 + [429]


def test_bug57_render_without_database_url_refuses_to_start():
    env = {k: v for k, v in os.environ.items() if k != "DATABASE_URL"} | {"RENDER": "true", "GTL_IGNORE_DOTENV": "1"}
    backend = pathlib.Path(__file__).parents[1] / "backend"
    r = subprocess.run([sys.executable, "-c", "import app.config"], cwd=backend, env=env, capture_output=True, text=True)
    assert r.returncode != 0 and "DATABASE_URL is not set" in r.stderr


def test_bug59_health_touches_the_database():
    assert c.get("/api/health").json()["ok"] is True


# ---- call lock review -----------------------------------------------------------------------------------------

@pytest.fixture
def released_lock(monkeypatch):
    """Asha's coached payment, locked, call ended, Ravi approved with his fingerprint: the call-back code is next."""
    from app import config
    monkeypatch.setattr(config, "APPROVER_KEY_COOLING_S", 0)
    me, ravi_h = login("asha"), login("ravi")
    ravi = Phone(ravi_h)
    lid = chk("cbi_safe_account", me, context={"call_active": True, "call_kind": "voip", "authority_claim": True})["lock"]["lock_id"]
    c.post(f"/api/locks/{lid}/call-state", headers=me, json={"call_active": False})
    return me, ravi, lid


def test_lock_same_fingerprint_proof_sent_twice_passes_once(released_lock):
    me, ravi, lid = released_lock
    proof = ravi.proof(lid)
    with ThreadPoolExecutor(4) as ex:
        codes = sorted(ex.map(lambda _: ravi.approve(lid, proof).status_code, range(4)))
    assert codes.count(200) == 1, codes


def test_lock_parallel_callback_guesses_get_only_five_tries(released_lock):
    me, ravi, lid = released_lock
    right = ravi.approve(lid).json()["callback_code"]
    wrong = [f"{i:04d}" for i in range(40) if f"{i:04d}" != right][:30]
    with ThreadPoolExecutor(10) as ex:
        list(ex.map(lambda g: c.post(f"/api/locks/{lid}/callback", headers=me, json={"code": g}), wrong))
    lk = c.get(f"/api/locks/{lid}", headers=me).json()
    assert lk["status"] == "declined" and lk["decided_at"]
    assert c.post(f"/api/locks/{lid}/callback", headers=me, json={"code": right}).status_code == 409


def test_lock_malformed_passkey_data_is_refused_not_500(released_lock):
    from app.services.approval_proof import b64u
    me, ravi, lid = released_lock
    passkey = Phone(ravi.h, "webauthn")
    for cd in (b"[1, 2]", b'{"type": "webauthn.get", "origin": 5}', b'"text"'):
        passkey.proof(lid)  # a fresh challenge each time: a failed proof spends it
        r = c.post(f"/api/approvals/{lid}", headers=ravi.h, json={"decision": "approve", "proof": {
            "client_data_json": b64u(cd), "authenticator_data": b64u(b"x" * 37), "signature": b64u(b"sig")}})
        assert r.status_code == 403 and "MALFORMED_PROOF" in r.json()["error"]["detail"], r.text
