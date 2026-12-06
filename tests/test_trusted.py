"""Choosing a trusted person: named by the payer, accepted on the other person's phone, counted only after a day."""
from test_api import c, chk, login, sig

code = lambda r: r.json()["error"]["code"]
state = lambda h: c.get("/api/trusted-person", headers=h).json()


def test_t01_name_accept_cancel_and_errors():
    ravi, meera = login("ravi"), login("meera")
    assert state(ravi)["active"] is None and state(ravi)["change"] is None
    assert code(c.post("/api/trusted-person", headers=ravi, json={"username": "nobody"})) == "NO_SUCH_PERSON"
    assert code(c.post("/api/trusted-person", headers=ravi, json={"username": "kirana"})) == "NO_SUCH_PERSON"  # a shop
    assert code(c.post("/api/trusted-person", headers=ravi, json={"username": "ravi"})) == "NOT_YOURSELF"
    assert c.post("/api/trusted-person", json={"username": "meera"}).status_code == 401
    s = c.post("/api/trusted-person", headers=ravi, json={"username": " Meera "}).json()
    assert s["change"]["status"] == "pending" and s["change"]["contact"]["username"] == "meera" and s["active"] is None
    ask = state(meera)["asks"][0]
    assert ask["payer"]["username"] == "ravi" and ask["status"] == "pending"
    assert c.post(f"/api/trusted-person/requests/{ask['id']}", headers=ravi, json={"accept": True}).status_code == 404  # not his to answer
    assert c.post("/api/trusted-person/cancel", headers=ravi).json()["change"] is None
    assert state(meera)["asks"] == []
    assert code(c.post(f"/api/trusted-person/requests/{ask['id']}", headers=meera, json={"accept": True})) == "ALREADY_ANSWERED"
    # asked again, she says no
    c.post("/api/trusted-person", headers=ravi, json={"username": "meera"})
    rid = state(meera)["asks"][0]["id"]
    c.post(f"/api/trusted-person/requests/{rid}", headers=meera, json={"accept": False})
    assert state(ravi)["change"] is None and state(ravi)["active"] is None
    assert state(ravi)["declined"]["contact"]["username"] == "meera"  # he is told she said no


def test_t02_new_person_waits_a_day_old_one_keeps_deciding(monkeypatch):
    from app import config
    monkeypatch.setattr(config, "APPROVER_KEY_COOLING_S", 0)
    asha, ravi, meera = login("asha"), login("ravi"), login("meera")
    c.post("/api/trusted-person", headers=asha, json={"username": "meera"})
    rid = state(meera)["asks"][0]["id"]
    assert state(ravi)["leaving"][0]["contact"]["username"] == "meera"  # Ravi sees he is being replaced
    s = c.post(f"/api/trusted-person/requests/{rid}", headers=meera, json={"accept": True}).json()
    assert s["asks"][0]["status"] == "accepted" and s["asks"][0]["active_from"]
    mine = state(asha)
    assert mine["active"]["username"] == "ravi" and mine["change"]["status"] == "accepted" and mine["change"]["active_from"]
    # mid-call change: the lock still goes to Ravi, Meera cannot decide it
    r = chk("cbi_safe_account", asha, context={"call_active": True, "call_kind": "voip", "authority_claim": True, "first_time_payee": True})
    assert sig(r) == ("STOP_ADVISED", "R2a") and r["lock"]["contact"]["username"] == "ravi"
    lid = r["lock"]["lock_id"]
    c.post(f"/api/locks/{lid}/call-state", headers=asha, json={"call_active": False})
    assert c.post(f"/api/approvals/{lid}/challenge", headers=meera).status_code == 403
    assert lid not in [a["lock_id"] for a in c.get("/api/approvals", headers=meera).json()["approvals"]]
    # a day later Meera takes over
    monkeypatch.setattr(config, "CONTACT_CHANGE_S", 0)
    after = state(asha)
    assert after["active"]["username"] == "meera" and after["change"] is None
    assert c.get("/api/auth/me", headers=asha).json()["trusted_contact"].startswith("Meera")
    r2 = chk("cbi_safe_account", asha, context={"call_active": True, "call_kind": "voip", "authority_claim": True, "first_time_payee": True})
    assert r2["lock"]["contact"]["username"] == "meera"
    # put Ravi back for the other tests and the demo
    monkeypatch.setattr(config, "CONTACT_CHANGE_S", 24 * 3600)
    c.post("/api/trusted-person", headers=asha, json={"username": "ravi"})
    c.post(f"/api/trusted-person/requests/{state(ravi)['asks'][0]['id']}", headers=ravi, json={"accept": True})
    monkeypatch.setattr(config, "CONTACT_CHANGE_S", 0)
    assert state(asha)["active"]["username"] == "ravi"
    assert code(c.post("/api/trusted-person", headers=asha, json={"username": "ravi"})) == "ALREADY_TRUSTED"


def test_t03_a_newer_check_retires_an_approved_lock_whose_code_was_never_typed(monkeypatch):
    from app import config
    from test_api import Phone
    monkeypatch.setattr(config, "APPROVER_KEY_COOLING_S", 0)
    me, meera = login("lakshmi"), login("meera")
    on_call = {"call_active": True, "call_kind": "voip", "authority_claim": True, "first_time_payee": True}
    lid = chk("cbi_safe_account", me, context=on_call)["lock"]["lock_id"]
    c.post(f"/api/locks/{lid}/call-state", headers=me, json={"call_active": False})
    assert Phone(meera).approve(lid).json()["callback_code"]
    chk("cbi_safe_account", me, context=on_call)
    assert c.get(f"/api/locks/{lid}", headers=me).json()["status"] == "expired"
    assert lid not in [a["lock_id"] for a in c.get("/api/approvals", headers=meera).json()["approvals"]]  # its code is gone
