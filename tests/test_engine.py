"""Table-driven tests for the decision engine (design/03-build-spec.md §5, T01-T18)."""
import ast
import pathlib

import pytest

from app.engine import DecisionInput, Intent, decide

R = 100  # paise per rupee


def inp(**kw):
    base = dict(identity_level=0, presence_level=0, revoked=False, partner_flag=False,
                at_enrolled_outlet=False, qr_registered_here=False, payee_category=None,
                amount_paise=None, intent=None, call_active=False, screen_share=False,
                qr_from_image=False, first_time_payee=False)
    base.update(kw)
    return DecisionInput(**base)


def pay(cat, max_rs):
    return Intent(category=cat, max_amount_paise=max_rs * R, direction="pay")


here = dict(at_enrolled_outlet=True, qr_registered_here=True)

CASES = [
    ("T01", inp(identity_level=3, presence_level=2, **here, payee_category="food", amount_paise=120 * R, intent=pay("food", 200)), "VERIFIED", "FAST_LANE", "R6"),
    ("T02", inp(identity_level=3, presence_level=2, **here, payee_category="food", amount_paise=120 * R), "VERIFIED", "FAST_LANE", "R6"),
    ("T03", inp(at_enrolled_outlet=True, amount_paise=50 * R, intent=pay("parking", 50)), "CAUTION", "CONFIRM_PLACE", "R3"),
    ("T04", inp(identity_level=2, presence_level=2, **here, payee_category="parking", amount_paise=50 * R, intent=pay("parking", 50)), "VERIFIED", "FAST_LANE", "R6"),
    ("T05", inp(call_active=True, first_time_payee=True, amount_paise=25_000 * R), "CAUTION", "HOLD_ASK_SOMEONE", "R2"),  # a call alone never locks
    ("T06", inp(identity_level=3, presence_level=2, **here, screen_share=True, amount_paise=15_000 * R), "VERIFIED", "PASS_WITH_BADGE", "R7"),
    ("T07", inp(identity_level=3, presence_level=2, **here, payee_category="food", call_active=True, amount_paise=120 * R), "VERIFIED", "PASS_WITH_BADGE", "R7"),
    ("T08", inp(receive_lure=True, intent=Intent(None, None, "receive"), amount_paise=2_000 * R), "CAUTION", "DIRECTION_WARN", "R5"),
    ("T09", inp(identity_level=2, presence_level=1, payee_category="grocery", amount_paise=240 * R, intent=pay("grocery", 300)), "VERIFIED", "PASS_WITH_BADGE", "R7"),
    ("T10", inp(identity_level=2, revoked=True, call_active=True, first_time_payee=True), "STOP_ADVISED", "ADVISE_STOP", "R1"),
    ("T11", inp(identity_level=2, presence_level=1, payee_category="electronics", intent=pay("parking", 50)), "CAUTION", "EXPLAIN_CONFIRM", "R4"),
    ("T12", inp(identity_level=3, presence_level=2, **here, payee_category="food", amount_paise=5_000 * R, intent=pay("food", 500)), "CAUTION", "EXPLAIN_CONFIRM", "R4"),
    ("T13", inp(amount_paise=40 * R), "UNVERIFIED", "NUDGE", "R8"),
    ("T14", inp(identity_level=1, amount_paise=60 * R, intent=pay("food", 100)), "UNVERIFIED", "NUDGE", "R8"),
    ("T15", inp(identity_level=1, first_time_payee=True, amount_paise=8_000 * R), "UNVERIFIED", "CONFIRM", "R9"),
    ("T16", inp(known_payee_changed=True, amount_paise=3_500 * R), "CAUTION", "HOLD_CONFIRM_CHANGE", "R1b"),
    ("T17", inp(identity_level=2, presence_level=1, known_payee_changed=True, change_confirmed_by_issuer=True, amount_paise=3_500 * R), "VERIFIED", "PASS_WITH_BADGE", "R7"),
    ("T18", inp(identity_level=2, presence_level=0, msid_mismatch=True, amount_paise=100 * R), "CAUTION", "CONFIRM_PLACE", "R3"),
]
new = dict(first_time_payee=True)
on_call = dict(call_active=True, **new)
CASES += [  # R2a lock (call + new account + Rs 10,000 + one gate) vs the R2 pause
    ("T19", inp(**on_call, amount_paise=3_000 * R), "UNVERIFIED", "CONFIRM", "R9"),  # small, nothing else: no pause
    ("T20", inp(**on_call, call_kind="voip", amount_paise=3_000 * R), "CAUTION", "HOLD_ASK_SOMEONE", "R2"),
    ("T21", inp(identity_level=3, presence_level=2, **here, payee_category="food", call_active=True, authority_claim=True, amount_paise=120 * R), "VERIFIED", "PASS_WITH_BADGE", "R7"),
    ("T22", inp(recent_call_s=120, **new, amount_paise=25_000 * R), "CAUTION", "HOLD_ASK_SOMEONE", "R2"),
    ("T23", inp(recent_call_s=3_600, **new, amount_paise=25_000 * R), "UNVERIFIED", "CONFIRM", "R9"),
    ("T24", inp(authority_claim=True, amount_paise=25_000 * R), "UNVERIFIED", "CONFIRM", "R9"),  # no call: no lock
    ("T25", inp(identity_level=2, revoked=True, call_active=True, authority_claim=True), "STOP_ADVISED", "ADVISE_STOP", "R1"),
    ("T26", inp(recent_call_s=60, **new, amount_paise=300 * R), "UNVERIFIED", "CONFIRM", "R9"),
    # G1 officer, G2 screen control, G4 stayed on the call
    ("L01", inp(**on_call, call_kind="voip", authority_claim=True, amount_paise=95_000 * R), "STOP_ADVISED", "LOCK_OFF_CALL", "R2a"),
    ("L02", inp(**on_call, authority_claim=True, payee_category="government", amount_paise=50_000 * R), "CAUTION", "HOLD_ASK_SOMEONE", "R2"),
    ("L03", inp(**on_call, screen_share=True, amount_paise=20_000 * R), "STOP_ADVISED", "LOCK_OFF_CALL", "R2a"),
    ("L04", inp(**on_call, remote_access=True, amount_paise=20_000 * R), "STOP_ADVISED", "LOCK_OFF_CALL", "R2a"),
    ("L05", inp(screen_share=True, **new, amount_paise=20_000 * R), "CAUTION", "HOLD_ASK_SOMEONE", "R2"),  # no live call
    ("L06", inp(**on_call, ignored_hang_up=True, amount_paise=20_000 * R), "STOP_ADVISED", "LOCK_OFF_CALL", "R2a"),
    ("L07", inp(payee_marked=True, **new, authority_claim=True, amount_paise=50_000 * R), "STOP_ADVISED", "LOCK_OFF_CALL", "R2a"),  # hung up, came back later
    ("L08", inp(**on_call, payee_vetted=True, authority_claim=True, amount_paise=95_000 * R), "UNVERIFIED", "CONFIRM", "R9"),  # known account
    ("L09", inp(**on_call, authority_claim=True, amount_paise=9_999 * R), "CAUTION", "HOLD_ASK_SOMEONE", "R2"),  # below Rs 10,000
    ("L10", inp(payee_marked=True, **new, amount_paise=25_000 * R), "CAUTION", "HOLD_ASK_SOMEONE", "R2"),
]
LEGIT = {"T01", "T02", "T04", "T07", "T09", "T13", "T14", "T17"}


@pytest.mark.parametrize("cid,i,state,action,rule", CASES, ids=[c[0] for c in CASES])
def test_case(cid, i, state, action, rule):
    d = decide(i)
    assert (d.state, d.action, d.rule_id) == (state, action, rule), d


def test_legit_set_never_warns():
    for cid, i, *_ in CASES:
        if cid in LEGIT:
            assert decide(i).state not in ("CAUTION", "STOP_ADVISED"), cid


def test_change_confirmed_reason():
    assert "CHANGE_CONFIRMED_BY_ISSUER" in decide(next(c[1] for c in CASES if c[0] == "T17")).reasons


def test_engine_imports_nothing_from_app():
    tree = ast.parse((pathlib.Path(__file__).parents[1] / "backend/app/engine.py").read_text())
    mods = [n.module for n in ast.walk(tree) if isinstance(n, ast.ImportFrom)]
    mods += [a.name for n in ast.walk(tree) if isinstance(n, ast.Import) for a in n.names]
    assert not any(m and ("app" in m or "intent" in m or "registry" in m) for m in mods), mods


def case(cid):
    return decide(next(c[1] for c in CASES if c[0] == cid))


def test_lock_reasons():
    r = case("L07").reasons
    assert r[0] == "CALL_LOCK" and "PAYEE_FIRST_SEEN_ON_CALL" in r and "AUTHORITY_CLAIM" in r
    assert "CALL_VOIP" in case("L01").reasons and "STAYED_ON_CALL" in case("L06").reasons
    assert "HANG_UP_OR_LOCK" in case("T22").reasons and "HANG_UP_OR_LOCK" not in case("T20").reasons


def test_genuine_on_call_payments_never_lock():
    """A call, a big amount, a new account, even all three: without a scam pattern it is at most a pause."""
    for amt in (500, 5_000, 25_000, 2_00_000):
        for extra in ({}, {"call_kind": "voip"}, {"recent_call_s": 300}):
            assert decide(inp(**on_call, amount_paise=amt * R, **extra)).action != "LOCK_OFF_CALL", (amt, extra)
