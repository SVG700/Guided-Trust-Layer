import { useEffect, useState } from "react";
import { call, type Lang, type LockInfo, type Me } from "../../lib/api";
import { canUseKeys, decideWithKey, enrolKey, type KeyStatus } from "../../lib/approverKey";
import { canSenseCalls, watchCall } from "../../lib/callctx";
import { rupees, when } from "../../lib/format";
import { Icons } from "../../ui/Shell";
import { Sheet } from "../../ui/kit";
import { t } from "./i18n";

const FINAL = (l: LockInfo) => l.released || l.status === "declined" || l.status === "expired";
const SETTLED = (l: LockInfo) => l.released || l.status === "expired";  // a stop can be reopened: keep watching it

/** Polls a lock (payer) or the approvals list (trusted person) until it settles. */
function usePoll<T>(path: string | null, every: number, stop: (v: T) => boolean, init: T) {
  const [v, setV] = useState<T>(init);
  useEffect(() => {
    if (!path || stop(v)) return;
    const id = setInterval(() => call<T>(path).then(setV).catch(() => {}), every);
    return () => clearInterval(id);
  }, [path, v]); // eslint-disable-line react-hooks/exhaustive-deps
  return [v, setV] as const;
}

/** The payer's side of the R2a lock: hang up, then the trusted person decides. No override button exists. */
export function CallLockPanel({ lock: first, lang, busy, onPay, onBack }: {
  lock: LockInfo; lang: Lang; busy: boolean; onPay: () => void; onBack: () => void;
}) {
  const [lock, setLock] = usePoll<LockInfo>(`/locks/${first.lock_id}`, 2000, SETTLED, first);
  const report = (call_active: boolean, screen_share = false, source = "phone") =>
    call<LockInfo>(`/locks/${lock.lock_id}/call-state`, { call_active, screen_share, source }).then(setLock).catch(() => {});
  // Android: the phone's own call state moves the lock. In a browser the demo button stands in for it.
  useEffect(() => watchCall((c) => report(c.call_active, c.screen_share)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const sendCode = () => {
    setErr("");
    call<LockInfo>(`/locks/${lock.lock_id}/callback`, { code }).then(setLock).catch((e) => setErr(e.message)).finally(() => setCode(""));
  };
  const who = lock.contact?.display_name;
  const onCall = lock.status === "on_call";
  const decided = lock.status === "approved" || lock.status === "declined";
  const steps: [string, "done" | "now" | "todo"][] = [
    [t(lang, "lockHangUp"), onCall ? "now" : "done"],
    [lock.contact ? `${t(lang, "lockWait")}: ${who}` : `${t(lang, "lockCooling")}${lock.release_at ? ` · ${when(lock.release_at)}` : ""}`,
     onCall ? "todo" : (lock.contact ? decided : FINAL(lock)) ? "done" : "now"],
    ...(lock.contact ? [[t(lang, "stepCode"), lock.released ? "done" : lock.needs_code ? "now" : "todo"] as [string, "done" | "now" | "todo"]] : []),
  ];
  return (
    <div className="stack lock-panel" aria-live="polite">
      <p className="eyebrow">{Icons.shield} {t(lang, "lockTitle")}</p>
      <ol className="lock-steps">
        {steps.map(([label, st], i) => <li key={i} className={st}><span>{st === "done" ? "✓" : i + 1}</span>{label}</li>)}
      </ol>
      {lock.status === "declined" && <p className="notice bad" role="alert">{t(lang, "lockNo")}{lock.note ? `: "${lock.note}"` : ""}</p>}
      {lock.status === "declined" && lock.contact && (
        <div className="stack">
          <p className="tiny muted">{t(lang, "askAgainHint")}</p>
          <button className="btn block" disabled={busy} onClick={() => { setErr(""); call<LockInfo>(`/locks/${lock.lock_id}/ask-again`, {}).then(setLock).catch((e) => setErr(e.message)); }}>
            {t(lang, "askAgain")}: {who}</button>
        </div>
      )}
      {lock.needs_code && (
        <div className="stack">
          <p className="notice warn">{who} {t(lang, "lockCodeAsk")}</p>
          <div className="row">
            <input className="grow code-input num" inputMode="numeric" maxLength={4} value={code} aria-label="4-digit code"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} placeholder="0000" />
            <button className="btn ink" disabled={code.length !== 4} onClick={sendCode}>{t(lang, "unlock")}</button>
          </div>
        </div>
      )}
      {err && <p className="notice bad" role="alert">{err}</p>}
      {lock.released && <p className="notice ok">{t(lang, "lockOk")}</p>}
      <button className="btn ink lg block" onClick={onBack}>{t(lang, "dontPay")}</button>
      {onCall && !canSenseCalls() && <>
        <button className="btn block" onClick={() => report(false, false, "demo")}>{t(lang, "iHungUp")}</button>
        <p className="tiny faint" style={{ textAlign: "center" }}>Demo button: the Android app senses the call ending itself.</p>
      </>}
      {lock.released
        ? <button className="btn block" disabled={busy} onClick={onPay}>{t(lang, "continue")}</button>
        : lock.status !== "declined" && <p className="tiny faint" style={{ textAlign: "center" }}>{t(lang, "lockNoButton")}</p>}
    </div>
  );
}

/** The payer's own locked payments, on Home: the way back to one after leaving its screen. */
export function MyLocks({ me, lang, onOpen }: { me: Me | null; lang: Lang; onOpen: (l: LockInfo) => void }) {
  const [v] = usePoll<{ locks: LockInfo[] }>(me ? "/locks/mine" : null, 4000, () => false, { locks: [] });
  const [first, setFirst] = useState<LockInfo[] | null>(null);
  useEffect(() => { if (me) call<{ locks: LockInfo[] }>("/locks/mine").then((x) => setFirst(x.locks)).catch(() => {}); }, [me]);
  const locks = v.locks.length || !first ? v.locks : first;
  if (!me || !locks.length) return null;
  const status = (l: LockInfo) => {
    const who = l.contact?.display_name ?? "";
    return l.released ? t(lang, "lockOk") : l.status === "on_call" ? t(lang, "lockHangUp")
      : l.status === "declined" ? t(lang, "lockNo") : l.needs_code ? t(lang, "stepCode")
      : l.status === "cooling" ? `${t(lang, "lockCooling")}${l.release_at ? ` · ${when(l.release_at)}` : ""}` : `${t(lang, "lockWait")}: ${who}`;
  };
  return (
    <div className="stack" style={{ marginBottom: 16 }}>
      {locks.map((l) => (
        <button key={l.lock_id} className={`card tight approval my-lock ${l.released ? "" : "open"}`} onClick={() => onOpen(l)}>
          <span className="eyebrow">{Icons.shield} {t(lang, "lockTitle")}</span>
          <span className="display d-md num">{rupees(l.amount_paise)}</span>
          <span className="small">→ <b>{l.payee.display_name ?? l.payee.vpa}</b></span>
          <span className="small">{status(l)}</span>
          <span className="tiny muted">{when(l.created_at)} · Open ›</span>
        </button>
      ))}
    </div>
  );
}

export type ApprovalList = { approvals: (LockInfo & { callback_code?: string })[]; key?: KeyStatus };

/** One poll of the trusted person's requests, shared by the Home cards and the pop-up on every tab. */
export function useApprovals(me: Me | null) {
  const [list, setList] = usePoll<ApprovalList>(me ? "/approvals" : null, 2500, () => false, { approvals: [] });
  const refresh = () => call<ApprovalList>("/approvals").then(setList).catch(() => {});
  useEffect(() => { if (me) refresh(); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  const [seen, setSeen] = useState<string[]>([]);  // requests the pop-up already showed (or that I opened myself)
  const markSeen = (id: string) => setSeen((s) => [...s, id + "on_call", id + "waiting_contact"]);
  return { list, refresh, seen, markSeen };
}

const isOpen = (a: LockInfo) => a.status === "on_call" || a.status === "waiting_contact";
const keyName = (k: string | null) => (k === "webauthn" ? "passkey" : "phone's fingerprint key");

/** The trusted person's side: requests from the people who named me, with Approve only once they are off the call. */
export function Approvals({ me, data }: { me: Me | null; lang: Lang; data: ReturnType<typeof useApprovals> }) {
  const { list, refresh } = data;
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<string | null>(null);  // the request whose details are open
  if (!me || !list.approvals.length) return null;
  const key = list.key;
  async function act(f: () => Promise<unknown>) {
    setErr(""); setBusy(true);
    try { await f(); setNote(""); await refresh(); }
    catch (e: any) {
      console.warn("approval key:", e?.name, e?.message);
      setErr(e?.name === "NotAllowedError"
        ? "No fingerprint was given, or this device has no approval key yet. Nothing was decided. If you set it up on another device, tap 'Set up on a new phone'."
        : e?.name === "NotSupportedError" || e?.name === "SecurityError" ? `This browser cannot use your fingerprint here (${e.name}). Open the page in Chrome or Safari.`
        : e?.message ?? String(e));
    }
    finally { setBusy(false); }
  }
  const decide = (a: LockInfo, d: "approve" | "decline") =>
    act(() => decideWithKey(a.lock_id, d, note, `${rupees(a.amount_paise)} to ${a.payee.display_name ?? a.payee.vpa}`));
  // Both answers need the fingerprint key: without one, the only button is setting it up.
  const keyGate = !key?.enrolled ? (canUseKeys()
      ? <button className="btn block" disabled={busy} onClick={() => act(() => enrolKey(me))}>{Icons.shield}Set up fingerprint approval on this phone</button>
      : <p className="notice">This browser cannot hold a fingerprint key. Decide from your phone.</p>)
    : !key.usable ? <p className="notice">Your new fingerprint key works from {when(key.usable_at!)}. This 24-hour wait stops someone who stole your password from deciding.</p>
    : null;
  const anyOpen = list.approvals.some(isOpen);
  return (
    <div className="stack" style={{ marginBottom: 16 }}>
      <p className="eyebrow">{Icons.shield} Requests for your OK</p>
      {list.approvals.map((a) => {
        const name = a.payer?.display_name ?? "Someone";
        const open = isOpen(a);
        const stoppedByCodes = a.status === "declined" && a.note === "too many wrong call-back codes";
        const title = open ? `${name} needs your OK`
          : a.status === "approved" ? (a.released ? "Approved · unlocked" : "You said yes")
          : stoppedByCodes ? "Stopped · wrong codes" : a.status === "declined" ? "You said stop" : "Replaced by a newer request";
        return (
          <section key={a.lock_id} id={`approval-${a.lock_id}`} className={`card tight approval ${open ? "open" : ""}`} aria-live="polite">
            <button className="approval-head" aria-expanded={shown === a.lock_id} onClick={() => setShown(shown === a.lock_id ? null : a.lock_id)}>
              <span className="eyebrow">{Icons.shield} {title}</span>
              <span className="display d-md num">{rupees(a.amount_paise)}</span>
              <span className="small">to <b>{a.payee.display_name ?? a.payee.vpa}</b> <span className="mono faint">{a.payee.vpa}</span></span>
              <span className="tiny muted">{shown === a.lock_id ? "Hide details" : "Details"} ›</span>
            </button>
            {shown === a.lock_id && <Details a={a} name={name} />}
            {a.status === "on_call" && <p className="notice bad" style={{ marginTop: 10 }}>{name} is still on the call. Call them yourself now.
              Police, CBI and RBI never ask for money on a call; "digital arrest" does not exist.</p>}
            {open && (
              <div className="stack" style={{ marginTop: 10 }}>
                {err && <p className="notice bad" role="alert">{err}</p>}
                {a.status === "waiting_contact" && <p className="notice warn">Call {name} yourself before you decide. Approve only if you know this payment.</p>}
                <label className="field">Note for them (optional)
                  <input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></label>
                {keyGate ?? <>
                  <button className="btn ink block" disabled={busy} onClick={() => decide(a, "decline")}>{Icons.shield}Stop this payment with fingerprint</button>
                  {a.status === "waiting_contact" &&
                    <button className="btn block" disabled={busy} onClick={() => decide(a, "approve")}>{Icons.shield}I checked. Approve with fingerprint</button>}
                </>}
                {key?.enrolled && canUseKeys() && (
                  <button className="btn sm ghost" disabled={busy} onClick={() => act(() => enrolKey(me))}>
                    Set up on a new phone <span className="tiny faint">· replaces the old key, 24-hour wait</span></button>)}
              </div>
            )}
            {a.callback_code && (
              <div className="stack callback" style={{ marginTop: 10 }}>
                <p className="small"><b>Now call {name} yourself</b> and read out this code. They type it to unlock the payment.</p>
                <p className="display d-lg num code-big" aria-label={`Code ${a.callback_code.split("").join(" ")}`}>{a.callback_code}</p>
                <p className="tiny faint">Only you can see this code. Never send it by message.</p>
              </div>
            )}
            {a.status === "declined" && (
              <div className="stack" style={{ marginTop: 10 }}>
                <p className="tiny muted">{stoppedByCodes ? `${name} typed a wrong code 5 times, so the payment stopped.` : `Stopped${a.approved_with ? ` with your ${keyName(a.approved_with)}` : ""}. The money did not move.`}
                  {" "}If you know this payment is genuine, open it again: you decide with your fingerprint, then read {name} a new code.</p>
                {err && !anyOpen && <p className="notice bad" role="alert">{err}</p>}
                <button className="btn block" disabled={busy} onClick={() => { data.markSeen(a.lock_id); act(() => call(`/approvals/${a.lock_id}/reopen`, {})); }}>Reopen and decide again</button>
              </div>
            )}
            {a.status === "approved" && !a.callback_code && a.approved_with && <p className="tiny muted" style={{ marginTop: 6 }}>
              Approved with your {keyName(a.approved_with)}{a.released ? ` · ${name} typed your code and the payment is unlocked` : ""}.</p>}
          </section>
        );
      })}
    </div>
  );
}

/** Everything the trusted person may want before deciding: who, how much, to whom, why, and what happened when. */
function Details({ a, name }: { a: LockInfo; name: string }) {
  const rows: [string, string | null][] = [
    ["From", name],
    ["Amount", rupees(a.amount_paise)],
    ["To", `${a.payee.display_name ?? "Unknown"} · ${a.payee.vpa}`],
    ["Why it locked", why(a).replace(/^Locked because: /, "")],
    ["Requested", when(a.created_at)],
    ["Call ended", a.call_ended_at ? when(a.call_ended_at) : a.status === "on_call" ? "Still on the call" : null],
    ["Decided", a.decided_at ? when(a.decided_at) : null],
    ["Note", a.note],
    ["Request id", a.lock_id],
  ];
  return (
    <dl className="approval-details">
      {rows.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd className={k === "Request id" ? "mono" : ""}>{v}</dd></div>)}
    </dl>
  );
}

/** A pop-up on any tab when someone needs the trusted person's OK, so a request is never missed. */
export function ApprovalPopup({ data, onReview }: { data: ReturnType<typeof useApprovals>; onReview: (lockId: string) => void }) {
  const next = data.list.approvals.find((a) => isOpen(a) && !data.seen.includes(a.lock_id + a.status));
  useEffect(() => { if (next && "vibrate" in navigator) navigator.vibrate?.([200, 100, 200]); }, [next?.lock_id, next?.status]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!next) return null;
  const name = next.payer?.display_name ?? "Someone";
  const later = () => data.markSeen(next.lock_id);
  return (
    <Sheet open onClose={later} title={`${name} needs your OK`}>
      <div className="stack">
        <p className="display d-md num">{rupees(next.amount_paise)}</p>
        <p className="small">to <b>{next.payee.display_name ?? next.payee.vpa}</b> <span className="mono faint">{next.payee.vpa}</span></p>
        <p className="tiny muted">{why(next)}</p>
        {next.status === "on_call"
          ? <p className="notice bad">{name} is still on the call. Call them yourself now. You can stop the payment straight away.</p>
          : <p className="notice warn">{name} has hung up. Call them yourself, then decide with your fingerprint.</p>}
        <button className="btn ink lg block" onClick={() => { later(); onReview(next.lock_id); }}>{Icons.shield}Review and decide</button>
        <button className="btn block" onClick={later}>Later</button>
      </div>
    </Sheet>
  );
}

function why(a: LockInfo) {
  const r = a.reasons, c = (a.context ?? {}) as Record<string, unknown>;
  const bits = [
    r.includes("AUTHORITY_CLAIM") && "they said an officer asked",
    c.call_kind === "voip" ? "on a WhatsApp-style internet call" : r.includes("COACHING_CALL") && "on a phone call",
    r.includes("CALL_RECENTLY_ENDED") && "a call had just ended",
    r.includes("COACHING_SCREEN_SHARE") && "their screen was being shared",
    r.includes("REMOTE_ACCESS_APP") && "a remote-control app was just installed",
    r.includes("STAYED_ON_CALL") && "they were told to hang up and tried again on the same call",
    r.includes("PAYEE_FIRST_SEEN_ON_CALL") && "this account was first given to them during a call",
    r.includes("FIRST_TIME_PAYEE") && "first payment to this account",
    r.includes("HIGH_AMOUNT") && "much more than they usually pay",
  ].filter(Boolean);
  return `Locked because: ${bits.join(", ")}.`;
}
