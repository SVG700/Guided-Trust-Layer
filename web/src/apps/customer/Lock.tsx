import { useEffect, useRef, useState } from "react";
import { ApiError, call, type Lang, type LockInfo, type Me } from "../../lib/api";
import { canUseKeys, decideWithKey, enrolKey, keyOnThisDevice, type KeyStatus } from "../../lib/approverKey";
import { canSenseCalls, watchCall } from "../../lib/callctx";
import { rupees, when } from "../../lib/format";
import { Icons } from "../../ui/Shell";
import { FocusSheet } from "./Flow";
import { type Key, t } from "./i18n";

const FINAL = (l: LockInfo) => l.released || l.status === "declined" || l.status === "expired";
const SETTLED = (l: LockInfo) => l.released || l.status === "expired";  // a stop can be reopened: keep watching it
/** The server stopped it after too many wrong call-back codes: nobody said stop. (The note is the server's, in English.) */
const byCodes = (l: LockInfo) => l.status === "declined" && l.note === "too many wrong call-back codes";

/** Polls a lock (payer) or the approvals list (trusted person) until it settles. */
function usePoll<T>(path: string | null, every: number, stop: (v: T) => boolean, init: T) {
  const [v, setV] = useState<T>(init);
  useEffect(() => { if (path) call<T>(path).then(setV).catch(() => {}); }, [path]);  // at once, then every few seconds
  useEffect(() => {
    if (!path || stop(v)) return;
    // A hidden tab or a hidden stage pane (width 0) skips its turn: nobody is looking, and the server has other work.
    const id = setInterval(() => { if (!document.hidden && innerWidth > 0) call<T>(path).then(setV).catch(() => {}); }, every);
    return () => clearInterval(id);
  }, [path, v]); // eslint-disable-line react-hooks/exhaustive-deps
  return [v, setV] as const;
}

/** The payer's side of the R2a lock: hang up, then the trusted person decides. No override button exists. */
export function CallLockPanel({ lock: first, lang, busy, onBack }: {
  lock: LockInfo; lang: Lang; busy: boolean; onBack: () => void;
}) {
  const [lock, setLock] = usePoll<LockInfo>(`/locks/${first.lock_id}`, 2000, SETTLED, first);
  const report = (call_active: boolean, screen_share = false, source = "phone") =>
    call<LockInfo>(`/locks/${lock.lock_id}/call-state`, { call_active, screen_share, source }).then(setLock).catch(() => {});
  // Android: the phone's own call state moves the lock. In a browser the demo button stands in for it.
  useEffect(() => watchCall((c) => report(c.call_active, c.screen_share)), []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (lock.released) { const id = setTimeout(onBack, 4000); return () => clearTimeout(id); } }, [lock.released]); // eslint-disable-line react-hooks/exhaustive-deps
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const sendCode = () => {
    setErr("");
    call<LockInfo>(`/locks/${lock.lock_id}/callback`, { code }).then(setLock)
      .catch((e) => e instanceof ApiError && e.code === "WRONG_CODE" && / 0 tries/.test(e.message)  // the last try stopped it
        ? call<LockInfo>(`/locks/${lock.lock_id}`).then(setLock) : setErr(plain(e)))
      .catch(() => {}).finally(() => setCode(""));
  };
  // The server's words are English: say the two everyday errors in the payer's language.
  const plain = (e: any) => e instanceof ApiError && e.code === "WRONG_CODE" ? t(lang, "wrongCode").replace("{n}", e.message.match(/\d+/)?.[0] ?? "")
    : e instanceof ApiError && e.code === "TOO_SOON" ? t(lang, "askTooSoon") : e.message;
  const who = lock.contact?.display_name;
  const onCall = lock.status === "on_call";
  const decided = lock.status === "approved" || lock.status === "declined";
  const steps: [string, "done" | "now" | "todo"][] = [
    [t(lang, "lockHangUp"), onCall || (lock.status === "declined" && !lock.call_ended_at) ? (onCall ? "now" : "todo") : "done"],
    [lock.contact ? (lock.status === "approved" ? `${who} ${t(lang, "stepVerified")}` : byCodes(lock) ? t(lang, "stepCodesStop") : lock.status === "expired" ? t(lang, "apReplaced") : lock.status === "declined" ? `${who} ${t(lang, "saidStop")}`
      : `${t(lang, "lockWait")}: ${who}`) : `${t(lang, "lockCooling")}${lock.release_at ? ` · ${when(lock.release_at, lang)}` : ""}`,
     onCall || lock.status === "declined" ? (onCall ? "todo" : "now") : (lock.contact ? decided : FINAL(lock)) ? "done" : "now"],
    ...(lock.contact ? [[t(lang, "stepCode"), lock.released ? "done" : lock.needs_code ? "now" : "todo"] as [string, "done" | "now" | "todo"]] : []),
  ];
  return (
    <div className="stack lock-panel" aria-live="polite">
      <p className="eyebrow">{Icons.shield} {t(lang, "lockTitle")}</p>
      <ol className="lock-steps">
        {steps.map(([label, st], i) => <li key={i} className={st}><span>{st === "done" ? "✓" : i + 1}</span>{label}</li>)}
      </ol>
      {lock.status === "declined" && <p className="notice bad" role="alert">{byCodes(lock) ? t(lang, "lockCodesStop")
        : `${t(lang, "lockNo")}${lock.note ? `: "${lock.note}"` : ""}`}</p>}
      {lock.status === "declined" && lock.contact && (
        <div className="stack">
          <p className="tiny muted">{t(lang, "askAgainHint")}</p>
          <button className="btn block" disabled={busy} onClick={() => { setErr(""); call<LockInfo>(`/locks/${lock.lock_id}/ask-again`, {}).then(setLock).catch((e) => setErr(plain(e))); }}>
            {t(lang, "askAgain")}: {who}</button>
        </div>
      )}
      {lock.needs_code && (
        <div className="stack">
          <p className="notice warn">{who} {t(lang, "lockCodeAsk")}</p>
          <div className="row">
            <input className="grow code-input num" inputMode="numeric" maxLength={4} value={code} aria-label={t(lang, "codeAria")}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="0000" />
            <button className="btn ink" disabled={code.length !== 4} onClick={sendCode}>{t(lang, "unlock")}</button>
          </div>
        </div>
      )}
      {err && <p className="notice bad" role="alert">{err}</p>}
      {lock.released && <p className="notice ok" role="status">{t(lang, "lockOk")}</p>}
      {/* Unlocked frees the account, it never pays the blocked payment: back to Home, no pay button */}
      <button className="btn ink lg block" onClick={onBack}>{t(lang, lock.released ? "backHome" : "dontPay")}</button>
      {onCall && !canSenseCalls() && <>
        <button className="btn block" onClick={() => report(false, false, "demo")}>{t(lang, "iHungUp")}</button>
        <p className="tiny faint" style={{ textAlign: "center" }}>{t(lang, "demoHangNote")}</p>
      </>}
      {!lock.released && lock.status !== "declined" && lock.status !== "expired" && !lock.needs_code && <p className="tiny faint" style={{ textAlign: "center" }}>{t(lang, "lockNoButton")}</p>}
    </div>
  );
}

/** The payer's own locked payments, on Home: the way back to one after leaving its screen. */
export function MyLocks({ me, lang, onOpen }: { me: Me | null; lang: Lang; onOpen: (l: LockInfo) => void }) {
  const [{ locks }] = usePoll<{ locks: LockInfo[] }>(me ? "/locks/mine" : null, 4000, () => false, { locks: [] });
  if (!me || !locks.length) return null;
  const status = (l: LockInfo) => {
    const who = l.contact?.display_name ?? "";
    return l.released ? t(lang, "lockOk") : l.status === "on_call" ? t(lang, "lockHangUp")
      : byCodes(l) ? t(lang, "stepCodesStop") : l.status === "declined" ? t(lang, "lockNo") : l.needs_code ? t(lang, "stepCode")
      : l.status === "cooling" ? `${t(lang, "lockCooling")}${l.release_at ? ` · ${when(l.release_at, lang)}` : ""}` : `${t(lang, "lockWait")}: ${who}`;
  };
  // Compact rows, like Recent payments: a stopped payment from last night must not push Scan & Pay off the screen.
  return (
    <section className="stack my-locks home-band" style={{ gap: 8 }} aria-label={t(lang, "lockTitle")}>
      <p className="eyebrow">{Icons.shield} {t(lang, "lockTitle")}</p>
      {locks.map((l) => {
        const live = !l.released && l.status !== "declined";
        return (
          <button key={l.lock_id} className={`tx my-lock ${live ? "open" : ""}`} onClick={() => onOpen(l)}>
            <div className={`tx-ic ${l.released ? "s-VERIFIED" : live ? "s-STOP_ADVISED" : ""}`} aria-hidden="true">{Icons.shield}</div>
            <div style={{ minWidth: 0 }}><div className="tx-name">{l.payee.display_name ?? l.payee.vpa}</div>
              <div className="tiny">{status(l)}</div><div className="tiny faint">{when(l.created_at, lang)}</div></div>
            <div style={{ textAlign: "right" }}><div className="num" style={{ fontWeight: 600 }}>{rupees(l.amount_paise)}</div>
              <div className="tiny muted">{t(lang, "open")} ›</div></div>
          </button>
        );
      })}
    </section>
  );
}

type Person = { username: string; display_name: string };
/** Someone naming a new trusted person (backend/app/routers/lock.py): pending until accepted, then a day's wait. */
export interface TrustedReq { id: string; status: "pending" | "accepted"; payer: Person; contact: Person; created_at: string;
  accepted_at: string | null; active_from: string | null }
export type ApprovalList = { approvals: (LockInfo & { callback_code?: string })[]; key?: KeyStatus; asks?: TrustedReq[]; leaving?: TrustedReq[] };

/** One poll of the trusted person's requests, shared by the Home cards and the pop-up on every tab. */
export function useApprovals(me: Me | null) {
  const [list, setList] = usePoll<ApprovalList>(me ? "/approvals" : null, 2500, () => false, { approvals: [] });
  const refresh = () => call<ApprovalList>("/approvals").then(setList).catch(() => {});
  // A stopped request that comes back (the payer asked again) is a new round, so it pops up again.
  const round = useRef<Record<string, number>>({}), last = useRef<Record<string, string>>({});
  for (const a of list.approvals) {
    if (a.status === "declined" && last.current[a.lock_id] !== "declined") round.current[a.lock_id] = (round.current[a.lock_id] ?? 0) + 1;
    last.current[a.lock_id] = a.status;
  }
  const key = (id: string, status: string) => `${id}:${round.current[id] ?? 0}:${status}`;
  const [seen, setSeen] = useState<string[]>([]);  // pop-ups already shown (or requests I opened myself)
  const isSeen = (a: { lock_id: string; status: string }) => seen.includes(key(a.lock_id, a.status));
  /** status: only this step ("Later" while they are on the call still pops up when they hang up); none: every step. */
  const markSeen = (id: string, status?: string) =>
    setSeen((s) => [...s, ...(status ? [status] : ["on_call", "waiting_contact"]).map((st) => key(id, st))]);
  return { list, refresh, isSeen, markSeen };
}

const isOpen = (a: LockInfo) => a.status === "on_call" || a.status === "waiting_contact";
const keyName = (k: string | null): Key => (k === "webauthn" ? "passkey" : "phoneKey");

/** The trusted person's side: requests from the people who named me, with Approve only once they are off the call. */
export function Approvals({ me, lang, data }: { me: Me | null; lang: Lang; data: ReturnType<typeof useApprovals> }) {
  const { list, refresh } = data;
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [errAt, setErrAt] = useState("lock");  // which card the error belongs to: "lock" or a trusted-person request
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<string | null>(null);  // the request whose details are open
  const [showOld, setShowOld] = useState(false);  // older decided requests, folded away
  const asks = list.asks ?? [], leaving = list.leaving ?? [];
  if (!me || !(list.approvals.length || asks.length || leaving.length)) return null;
  const key = list.key;
  async function act(f: () => Promise<unknown>, at = "lock") {
    setErr(""); setErrAt(at); setBusy(true);
    try { await f(); setNote(""); await refresh(); }
    catch (e: any) {
      console.warn("approval key:", e?.name, e?.message);
      setErr(e?.name === "NotAllowedError" ? t(lang, "fpNone")
        : e?.name === "NotSupportedError" || e?.name === "SecurityError" ? `${t(lang, "fpUnsupported")} (${e.name})`
        : e?.message ?? String(e));
      refresh().catch(() => {});  // the request may have changed meanwhile (replaced, cancelled): show what is true now
    }
    finally { setBusy(false); }
  }
  // A phone or browser with no key of its own sets one up first (one fingerprint), then decides (a second one).
  const decide = (a: LockInfo, d: "approve" | "decline") =>
    act(async () => (keyOnThisDevice(key) ? null : await enrolKey(me), decideWithKey(a.lock_id, d, note, `${rupees(a.amount_paise)} → ${a.payee.display_name ?? a.payee.vpa}`)))
      // after a yes, bring the card with the call-back code into view (older cards can push it off screen)
      .then(() => setTimeout(() => (document.querySelector(`#approval-${a.lock_id} .callback`) ?? document.getElementById(`approval-${a.lock_id}`))
        ?.scrollIntoView({ block: "center", behavior: "smooth" }), 200));
  // Both answers need a fingerprint. Stop and Approve always show; a device with no key sets one up on the first tap.
  const keyGate = !canUseKeys() ? <p className="notice">{t(lang, "noKeyBrowser")}</p>
    : keyOnThisDevice(key) && !key?.usable ? <p className="notice">{t(lang, "keyWait").replace("{when}", when(key?.usable_at ?? "", lang))}</p>
    : null;
  const anyOpen = list.approvals.some(isOpen);
  // Open requests first and the two latest decisions; older ones fold away so the live request is never buried.
  const recent = list.approvals.filter((a, i, all) => isOpen(a) || all.filter((x) => !isOpen(x)).indexOf(a) < 2);
  const older = list.approvals.filter((a) => !recent.includes(a));
  return (
    <div className="stack home-band">
      <p className="eyebrow">{Icons.shield} {t(lang, "reqTitle")}</p>
      {leaving.map((r) => <p key={r.id} className="notice warn">
        {t(lang, "leaving").replaceAll("{name}", r.payer.display_name).replace("{other}", r.contact.display_name)}</p>)}
      {asks.map((r) => {
        const name = r.payer.display_name, answer = (accept: boolean) => act(() => call(`/trusted-person/requests/${r.id}`, { accept }), r.id);
        return (
          <section key={r.id} id={`approval-${r.id}`} className={`card tight approval stack ${r.status === "pending" ? "open" : ""}`} aria-live="polite">
            <p className="eyebrow">{Icons.users} {t(lang, r.status === "pending" ? "askTitle" : "askAccepted").replace("{name}", name)}</p>
            {r.status === "pending" ? <>
              <p className="small">{t(lang, "askBody")}</p>
              {err && errAt === r.id && <p className="notice bad" role="alert">{err}</p>}
              <button className="btn ink block" disabled={busy} onClick={() => answer(true)}>{t(lang, "askAccept")}</button>
              <button className="btn block" disabled={busy} onClick={() => answer(false)}>{t(lang, "askDecline")}</button>
            </> : <>
              <p className="small">{t(lang, "askFrom").replace("{name}", name).replace("{when}", when(r.active_from, lang))}</p>
              {err && errAt === r.id && <p className="notice bad" role="alert">{err}</p>}
              {!keyOnThisDevice(key) && canUseKeys() &&
                <button className="btn block" disabled={busy} onClick={() => act(() => enrolKey(me), r.id)}>{Icons.shield}{t(lang, "setupFp")}</button>}
            </>}
          </section>
        );
      })}
      {[...recent, ...(showOld ? older : [])].map((a) => {
        const name = a.payer?.display_name ?? t(lang, "someone");
        const open = isOpen(a);
        const stoppedByCodes = byCodes(a);
        const title = open ? t(lang, "needsOk").replace("{name}", name)
          : t(lang, a.status === "approved" ? (a.released ? "apUnlocked" : "apYes")
            : stoppedByCodes ? "apWrongCodes" : a.status === "declined" ? "apStop" : "apReplaced");
        return (
          <section key={a.lock_id} id={`approval-${a.lock_id}`} className={`card tight approval ${open ? "open" : ""}`} aria-live="polite">
            <button className="approval-head" aria-expanded={shown === a.lock_id} onClick={() => setShown(shown === a.lock_id ? null : a.lock_id)}>
              <span className="eyebrow">{Icons.shield} {title}</span>
              <span className="display d-md num">{rupees(a.amount_paise)}</span>
              <span className="small">{t(lang, "to")} <b>{a.payee.display_name ?? a.payee.vpa}</b> <span className="mono faint">{a.payee.vpa}</span></span>
              <span className="tiny muted">{t(lang, shown === a.lock_id ? "hideDetails" : "details")} ›</span>
            </button>
            {shown === a.lock_id && <Details a={a} name={name} lang={lang} />}
            {a.status === "on_call" && <p className="notice bad" style={{ marginTop: 10 }}>{t(lang, "stillOnCall").replace("{name}", name)}</p>}
            {open && (
              <div className="stack" style={{ marginTop: 10 }}>
                {err && errAt === "lock" && <p className="notice bad" role="alert">{err}</p>}
                {a.status === "waiting_contact" && <p className="notice warn">{t(lang, "callFirst").replace("{name}", name)}</p>}
                {a.status === "on_call" &&  // he rang her himself and the scam call is over: that ticks her "hang up" step
                  <button className="btn block" disabled={busy} onClick={() => act(() => call(`/approvals/${a.lock_id}/call-ended`, {}))}>
                    {t(lang, "callEndedBtn").replace("{name}", name)}</button>}
                <label className="field">{t(lang, "noteLabel")}
                  <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></label>
                {keyGate ?? <>
                  <button className="btn ink block" disabled={busy} onClick={() => decide(a, "decline")}>{Icons.shield}{t(lang, "stopFp")}</button>
                  {a.status === "waiting_contact" &&
                    <button className="btn block" disabled={busy} onClick={() => decide(a, "approve")}>{Icons.shield}{t(lang, "approveFp")}</button>}
                </>}
              </div>
            )}
            {a.callback_code && (
              <div className="stack callback" style={{ marginTop: 10 }}>
                <p className="small">{t(lang, "readCode").replace("{name}", name)}</p>
                <p className="display d-lg num code-big" aria-label={a.callback_code.split("").join(" ")}>{a.callback_code}</p>
                <p className="tiny faint">{t(lang, "codeSecret")}</p>
              </div>
            )}
            {a.status === "declined" && (
              <div className="stack" style={{ marginTop: 10 }}>
                <p className="tiny muted">{stoppedByCodes ? t(lang, "wrongCodes").replace("{name}", name)
                  : `${t(lang, "stopped")}${a.approved_with ? ` · ${t(lang, keyName(a.approved_with))}` : ""}. ${t(lang, "moneyStayed")}`}
                  {" "}{t(lang, "reopenHint").replace("{name}", name)}</p>
                {err && errAt === "lock" && !anyOpen && <p className="notice bad" role="alert">{err}</p>}
                <button className="btn block" disabled={busy} onClick={() => { data.markSeen(a.lock_id); act(() => call(`/approvals/${a.lock_id}/reopen`, {})); }}>{t(lang, "reopen")}</button>
              </div>
            )}
            {a.status === "approved" && !a.callback_code && a.approved_with && <p className="tiny muted" style={{ marginTop: 6 }}>
              {t(lang, "approvedWith")} · {t(lang, keyName(a.approved_with))}{a.released ? ` · ${t(lang, "unlockedBy").replace("{name}", name)}` : ""}.</p>}
          </section>
        );
      })}
      {older.length > 0 && <button className="btn sm ghost" onClick={() => setShowOld(!showOld)}>
        {t(lang, "earlier")} ({older.length}) {showOld ? "▴" : "▾"}</button>}
    </div>
  );
}

/** Everything the trusted person may want before deciding: who, how much, to whom, why, and what happened when. */
function Details({ a, name, lang }: { a: LockInfo; name: string; lang: Lang }) {
  const rows: [Key, string | null][] = [
    ["dFrom", name],
    ["dAmount", rupees(a.amount_paise)],
    ["dTo", `${a.payee.display_name ?? "—"} · ${a.payee.vpa}`],
    ["dWhy", why(a, lang)],
    ["dRequested", when(a.created_at, lang)],
    ["dCallEnded", a.call_ended_at ? when(a.call_ended_at, lang) : a.status === "on_call" ? t(lang, "dStillOn") : null],
    ["dDecided", a.decided_at ? when(a.decided_at, lang) : null],
    ["dNote", byCodes(a) ? t(lang, "apWrongCodes") : a.note],
    ["dId", a.lock_id],
  ];
  return (
    <dl className="approval-details">
      {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{t(lang, k)}</dt><dd className={k === "dId" ? "mono" : ""}>{v}</dd></div>)}
    </dl>
  );
}

/** A pop-up on any tab when someone needs the trusted person's OK, so a request is never missed. */
export function ApprovalPopup({ data, lang, onReview }: { data: ReturnType<typeof useApprovals>; lang: Lang; onReview: (lockId: string) => void }) {
  const next = data.list.approvals.find((a) => isOpen(a) && !data.isSeen(a));
  const ask = next ? undefined : data.list.asks?.find((r) => r.status === "pending" && !data.isSeen({ lock_id: r.id, status: r.status }));
  useEffect(() => { if (next && "vibrate" in navigator) navigator.vibrate?.([200, 100, 200]); }, [next?.lock_id, next?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  if (ask) {
    const later = () => data.markSeen(ask.id, "pending");
    return (
      <FocusSheet open onClose={later} title={t(lang, "askTitle").replace("{name}", ask.payer.display_name)}>
        <div className="stack" role="alert">
          <p className="small">{t(lang, "askBody")}</p>
          <button className="btn ink lg block" onClick={() => { later(); onReview(ask.id); }}>{t(lang, "reviewDecide")}</button>
          <button className="btn block" onClick={later}>{t(lang, "later")}</button>
        </div>
      </FocusSheet>
    );
  }
  if (!next) return null;
  const name = next.payer?.display_name ?? t(lang, "someone");
  const later = () => data.markSeen(next.lock_id, next.status);
  return (
    <FocusSheet open onClose={later} title={t(lang, "needsOk").replace("{name}", name)}>
      <div className="stack" role="alert">
        <p className="display d-md num">{rupees(next.amount_paise)}</p>
        <p className="small">{t(lang, "to")} <b>{next.payee.display_name ?? next.payee.vpa}</b> <span className="mono faint">{next.payee.vpa}</span></p>
        <p className="tiny muted">{t(lang, "lockedBecause")}: {why(next, lang)}</p>
        {next.status === "on_call"
          ? <p className="notice bad">{t(lang, "popupOnCall").replace("{name}", name)}</p>
          : <p className="notice warn">{t(lang, "popupHungUp").replace("{name}", name)}</p>}
        <button className="btn ink lg block" onClick={() => { data.markSeen(next.lock_id); onReview(next.lock_id); }}>{Icons.shield}{t(lang, "reviewDecide")}</button>
        <button className="btn block" onClick={later}>{t(lang, "later")}</button>
      </div>
    </FocusSheet>
  );
}

const WHY: [string, Key][] = [
  ["AUTHORITY_CLAIM", "wOfficer"], ["COACHING_CALL", "wCall"], ["CALL_RECENTLY_ENDED", "wCallEnded"], ["COACHING_SCREEN_SHARE", "wScreen"],
  ["REMOTE_ACCESS_APP", "wRemote"], ["STAYED_ON_CALL", "wStayed"], ["PAYEE_FIRST_SEEN_ON_CALL", "wFirstOnCall"],
  ["FIRST_TIME_PAYEE", "wFirstTime"], ["HIGH_AMOUNT", "wHigh"],
];
function why(a: LockInfo, lang: Lang) {
  const voip = (a.context as Record<string, unknown> | null)?.call_kind === "voip";
  const bits = WHY.filter(([r]) => a.reasons.includes(r)).map(([r, k]) => t(lang, r === "COACHING_CALL" && voip ? "wVoip" : k));
  if (voip && !a.reasons.includes("COACHING_CALL")) bits.splice(a.reasons.includes("AUTHORITY_CLAIM") ? 1 : 0, 0, t(lang, "wVoip"));
  return bits.join(", ") || "—";
}

type TrustedState = { declined?: TrustedReq | false | null; active: (Person & { relation: string | null; since: string }) | null; change: TrustedReq | null;
  trusted_for: Person[]; key: KeyStatus };
const TP_ERR: Record<string, Key> = { NO_SUCH_PERSON: "tpNoSuch", NOT_YOURSELF: "tpSelf", ALREADY_TRUSTED: "tpAlready" };

/** Profile: who my trusted person is, and naming a new one (they accept on their phone; a day later they take over). */
export function TrustedPersonCard({ me, lang }: { me: Me | null; lang: Lang }) {
  const [s, setS] = usePoll<TrustedState | null>(me ? "/trusted-person" : null, 4000, () => false, null);
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const go = (path: string, body: object) => {
    setErr(""); setBusy(true);
    call<TrustedState>(path, body).then((v) => { setS(v); setName(""); })
      .catch((e) => setErr(e instanceof ApiError && TP_ERR[e.code] ? t(lang, TP_ERR[e.code]) : e.message)).finally(() => setBusy(false));
  };
  const cur = s?.active, ch = s?.change, mine = keyOnThisDevice(s?.key);
  const [fpErr, setFpErr] = useState("");
  const setUp = () => { setFpErr(""); setBusy(true); enrolKey(me!).then((key) => s && setS({ ...s, key }))
    .catch((e) => setFpErr(e?.name === "NotAllowedError" ? t(lang, "fpNone") : e?.message ?? String(e))).finally(() => setBusy(false)); };
  return (<>
    <div className="card tight stack" id="trusted-person">
      <h3 className="section-title">{t(lang, "trustedPerson")}</h3>
      {!me ? <p className="small">{t(lang, "trustedSignIn")}</p> : <>
        <p style={{ fontWeight: 600 }}>{s ? cur?.display_name ?? t(lang, "notSet") : "…"}</p>
        {!ch && s?.declined && <p className="notice bad">{t(lang, "tpDeclined").replace("{name}", s.declined.contact.display_name)}</p>}
        {ch && (
          <div className="notice warn stack tp-change" style={{ gap: 8 }}>
            <p className="small">{ch.status === "pending" ? t(lang, "tpPending").replace("{name}", ch.contact.display_name)
              : `${t(lang, "tpAccepted").replace("{name}", ch.contact.display_name).replace("{when}", when(ch.active_from, lang))} ${
                  cur ? t(lang, "tpUntilOld").replace("{name}", cur.display_name) : t(lang, "tpUntilNone")}`}</p>
            <button className="btn sm" disabled={busy} onClick={() => go("/trusted-person/cancel", {})}>{t(lang, "tpCancel")}</button>
          </div>
        )}
        <form className="stack" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); go("/trusted-person", { username: name.trim() }); }}>
          <label className="field">{t(lang, cur || ch ? "tpChange" : "tpChoose")}
            <input value={name} maxLength={64} onChange={(e) => { setName(e.target.value); setErr(""); }} placeholder={t(lang, "tpUserPh")}
                   autoCapitalize="off" autoCorrect="off" spellCheck={false} aria-invalid={!!err} /></label>
          {err && <p className="notice bad" role="alert">{err}</p>}
          <button className="btn sm ink" disabled={busy || !name.trim()}>{t(lang, "tpAsk")}</button>
        </form>
        <p className="tiny faint">{t(lang, "trustedNote")} {t(lang, "tpRule")}</p>
      </>}
    </div>
    {me && !!s?.trusted_for.length && (
      <div className="card tight stack approval" id="fingerprint-approval">
        <h3 className="section-title">{t(lang, "fpTitle")}</h3>
        <p className="small">{t(lang, "fpFor").replace("{names}", s.trusted_for.map((p) => p.display_name).join(", "))}</p>
        <p className={`notice ${mine ? "ok" : "warn"}`}>{t(lang, mine ? "fpReady" : "fpNotHere")}
          {mine && s.key.usable === false ? ` ${t(lang, "keyWait").replace("{when}", when(s.key.usable_at, lang))}` : ""}</p>
        {fpErr && <p className="notice bad" role="alert">{fpErr}</p>}
        {canUseKeys() ? <button className={`btn sm ${mine ? "" : "ink"}`} disabled={busy} onClick={setUp}>
            {Icons.shield}{t(lang, mine ? "newPhone" : "setupFp")}</button>
          : <p className="tiny faint">{t(lang, "noKeyBrowser")}</p>}
      </div>
    )}
  </>);
}
