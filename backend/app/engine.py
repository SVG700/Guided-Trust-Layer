"""Decision engine: a pure function from evidence to one of four trust states.

No I/O, no imports from the rest of the app. The LLM never reaches this file.
Rule table: design/03-build-spec.md §5 (first match wins).
"""
from dataclasses import dataclass


@dataclass(frozen=True)
class Intent:
    category: str | None
    max_amount_paise: int | None
    direction: str  # "pay" | "receive"


@dataclass(frozen=True)
class DecisionInput:
    identity_level: int
    presence_level: int
    revoked: bool
    partner_flag: bool
    at_enrolled_outlet: bool
    qr_registered_here: bool
    payee_category: str | None
    amount_paise: int | None
    intent: Intent | None
    call_active: bool
    screen_share: bool
    qr_from_image: bool
    first_time_payee: bool
    collect_request: bool = False
    receive_lure: bool = False
    typical_amount_paise: int = 50_000
    known_payee_changed: bool = False
    change_confirmed_by_issuer: bool = False
    msid_mismatch: bool = False  # QR names a store id that this VPA is not registered to
    call_kind: str | None = None  # "cellular" | "voip": from the phone's audio mode, metadata only, never audio
    recent_call_s: int | None = None  # seconds since the last call ended; scammers say "hang up and pay"
    authority_claim: bool = False  # the payer confirmed (twice) that police / CBI / RBI / court / customs asked for this
    remote_access: bool = False  # a remote-control app (AnyDesk, TeamViewer...) installed in the last 24 hours
    payee_vetted: bool = False  # server: paid before, or first checked off any call over 24 hours ago: never locked
    payee_marked: bool = False  # server: this payee was first entered during a call in the last 72 hours
    ignored_hang_up: bool = False  # server: a pause told them to hang up; still on a call, they tried again


RECENT_CALL_S = 1800  # a call that ended under 30 minutes ago still counts as coaching
LOCK_FLOOR = 10_000_00  # a lock needs at least this much going to a new account
GOV_CATEGORIES = {"government"}  # real fees and fines: "an officer asked" is true there, so never a lock


@dataclass(frozen=True)
class Decision:
    state: str
    action: str
    rule_id: str
    reasons: tuple[str, ...]


SMALL = 2_000_00
HIGH_FLOOR = 5_000_00


def decide(i: DecisionInput) -> Decision:
    amt = i.amount_paise or 0
    coaching = i.call_active or i.screen_share
    recent = i.recent_call_s is not None and 0 <= i.recent_call_s <= RECENT_CALL_S
    high = amt > max(3 * i.typical_amount_paise, HIGH_FLOOR)
    cat_mismatch = amt_mismatch = False
    if i.intent and i.intent.direction == "pay":
        cat_mismatch = bool(i.intent.category and i.payee_category and i.intent.category != i.payee_category)
        amt_mismatch = bool(i.intent.max_amount_paise and amt > i.intent.max_amount_paise)
    mismatch = cat_mismatch or amt_mismatch
    risky = coaching or recent or i.payee_marked or high or i.qr_from_image

    # Evidence reasons, shown in the evidence pack; the UI picks one headline.
    ev = []
    if i.call_active: ev.append("COACHING_CALL")
    if i.screen_share: ev.append("COACHING_SCREEN_SHARE")
    if (i.call_active or recent) and i.call_kind == "voip": ev.append("CALL_VOIP")
    if recent and not i.call_active: ev.append("CALL_RECENTLY_ENDED")
    if i.authority_claim: ev.append("AUTHORITY_CLAIM")
    if i.remote_access: ev.append("REMOTE_ACCESS_APP")
    if i.payee_marked and not (i.call_active or recent): ev.append("PAYEE_FIRST_SEEN_ON_CALL")
    if i.ignored_hang_up: ev.append("STAYED_ON_CALL")
    if i.first_time_payee: ev.append("FIRST_TIME_PAYEE")
    if high: ev.append("HIGH_AMOUNT")
    if i.qr_from_image: ev.append("QR_FROM_IMAGE")
    if i.change_confirmed_by_issuer: ev.append("CHANGE_CONFIRMED_BY_ISSUER")
    if i.payee_category is None: ev.append("CATEGORY_UNKNOWN")

    def out(state, action, rule, *lead):
        return Decision(state, action, rule, tuple(dict.fromkeys([*lead, *ev])))

    if i.revoked or i.partner_flag:
        return out("STOP_ADVISED", "ADVISE_STOP", "R1", "REVOKED" if i.revoked else "PARTNER_FLAG")
    # R2a digital-arrest lock: built for precision, so a call alone never locks. It takes call context, a new
    # account, at least LOCK_FLOOR, and one pattern genuine payers almost never show (each gate to be proven at
    # >= 95% precision in shadow mode before it locks for real). Released only off the call, by the trusted person.
    on_call = coaching or recent or i.payee_marked
    new = i.first_time_payee and not i.payee_vetted
    officer = i.authority_claim and i.payee_category not in GOV_CATEGORIES  # G1
    screen_control = i.call_active and (i.screen_share or i.remote_access)  # G2
    if on_call and new and amt >= LOCK_FLOOR and (officer or screen_control or i.ignored_hang_up):  # G4 last
        return out("STOP_ADVISED", "LOCK_OFF_CALL", "R2a", "CALL_LOCK")
    if i.known_payee_changed and not i.change_confirmed_by_issuer:
        return out("CAUTION", "HOLD_CONFIRM_CHANGE", "R1b", "PAYEE_ACCOUNT_CHANGED")
    # R2 pause: 30 seconds and "hang up first"; the payer may still pay. Big ones lock if they stay on the call (G4).
    if on_call and new and (high or i.call_kind == "voip" or i.screen_share or i.remote_access or i.authority_claim):
        return out("CAUTION", "HOLD_ASK_SOMEONE", "R2", *(["HANG_UP_OR_LOCK"] if amt >= LOCK_FLOOR else []))
    if (i.at_enrolled_outlet and not i.qr_registered_here) or i.msid_mismatch:
        return out("CAUTION", "CONFIRM_PLACE", "R3", "MSID_MISMATCH" if i.msid_mismatch else "QR_NOT_REGISTERED_HERE")
    if mismatch:
        return out("CAUTION", "EXPLAIN_CONFIRM", "R4",
                   *(["CATEGORY_MISMATCH"] if cat_mismatch else []), *(["AMOUNT_ABOVE_INTENT"] if amt_mismatch else []))
    if i.collect_request or i.receive_lure or (i.intent and i.intent.direction == "receive"):
        return out("CAUTION", "DIRECTION_WARN", "R5", "COLLECT_REQUEST" if i.collect_request else "DIRECTION_SENDING")
    if i.identity_level >= 2 and i.presence_level >= 2 and not risky:
        return out("VERIFIED", "FAST_LANE", "R6", "ISSUER_CONFIRMED_HERE")
    if i.identity_level >= 2:
        return out("VERIFIED", "PASS_WITH_BADGE", "R7", "ISSUER_CONFIRMED")
    if amt <= SMALL and not risky:
        return out("UNVERIFIED", "NUDGE", "R8", "NO_RECORD")
    return out("UNVERIFIED", "CONFIRM", "R9", "NO_RECORD")
