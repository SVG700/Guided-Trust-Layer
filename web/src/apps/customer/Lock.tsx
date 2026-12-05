import { useEffect, useState } from "react";
import { call, type Lang, type LockInfo, type Me } from "../../lib/api";
import { canUseKeys, decideWithKey, enrolKey, type KeyStatus } from "../../lib/approverKey";
import { canSenseCalls, watchCall } from "../../lib/callctx";
import { rupees, when } from "../../lib/format";
import { Icons } from "../../ui/Shell";
import { t } from "./i18n";

const FINAL = (l: LockInfo) => l.released || l.status === "declined" || l.status === "expired";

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
  const [lock, setLock] = usePoll<LockInfo>(`/locks/${first.lock_id}`, 2000, FINAL, first);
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

/** The trusted person's side: requests from the people who named me, with Approve only once they are off the call. */
export function Approvals({ me, lang }: { me: Me | null; lang: Lang }) {
  type List = { approvals: (LockInfo & { callback_code?: string })[]; key?: KeyStatus };
  const [list, setList] = usePoll<List>(me ? "/approvals" : null, 2500, () => false, { approvals: [] });
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (me) call<List>("/approvals").then(setList).catch(() => {}); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!me || !list.approvals.length) return null;
  const key = list.key;
  async function act(f: () => Promise<unknown>) {
    setErr(""); setBusy(true);
    try { await f(); setNote(""); setList(await call("/approvals")); }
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
  return (
    <div className="stack" style={{ marginBottom: 16 }}>
      {list.approvals.map((a) => {
        const name = a.payer?.display_name ?? "Someone";
        const open = a.status === "on_call" || a.status === "waiting_contact";
        return (
          <section key={a.lock_id} className={`card tight approval ${open ? "open" : ""}`} aria-live="polite">
            <p className="eyebrow">{Icons.shield} {open ? `${name} needs your OK` : `You said ${a.status === "approved" ? "yes" : "stop"}`}</p>
            <p className="display d-md num" style={{ margin: "6px 0" }}>{rupees(a.amount_paise)}</p>
            <p className="small">to <b>{a.payee.display_name ?? a.payee.vpa}</b> <span className="mono faint">{a.payee.vpa}</span></p>
            <p className="tiny muted" style={{ marginTop: 6 }}>{why(a)}</p>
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
            {a.approved_with && !a.callback_code && <p className="tiny muted" style={{ marginTop: 6 }}>
              {a.status === "declined" ? "Stopped" : "Approved"} with your {a.approved_with === "webauthn" ? "passkey" : "phone's fingerprint key"}.
              {a.status === "declined" && ` If ${name} checks this payment again, a new request comes here.`}</p>}
            <p className="tiny faint" style={{ marginTop: 8 }}>{when(a.created_at)}</p>
          </section>
        );
      })}
      {err && !list.approvals.some((a) => a.status === "waiting_contact" || a.status === "on_call") && <p className="notice bad" role="alert">{err}</p>}
    </div>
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
