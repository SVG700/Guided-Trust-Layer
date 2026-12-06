import { useEffect, useRef, useState } from "react";
import { ApiError, call, signed, type CheckResult, type Lang } from "../../lib/api";
import { rupees, when } from "../../lib/format";
import { speak, stopSpeaking, type Spoken } from "../../lib/voice";
import { Icons } from "../../ui/Shell";
import { Tag, TrustBadge } from "../../ui/kit";
import { readCall } from "../../lib/callctx";
import { FocusSheet } from "./Flow";
import { type Key, t } from "./i18n";
import { CallLockPanel } from "./Lock";

export type Checked = CheckResult & { sigOk: boolean | null; offline?: boolean };
export interface CheckCtx {
  outletId: string; previousVpa: string | null; trustedContact: string;
  demoCall?: { call_active: boolean; screen_share: boolean };  // web demo: the simulated call, where no phone reports one
}

const SIGN = { absent: "signAbsent", present_format_valid: "signPresent", present_malformed: "signMalformed" } as const;
const UNLOCK_MS = 1500;
/** Green only on a result whose signature checked out here: a failed, missing or uncheckable seal shows "not confirmed". */
export const shownState = (state: CheckResult["signal"]["state"], sigOk: boolean | null | undefined) =>
  state === "VERIFIED" && sigOk !== true ? "UNVERIFIED" : state;  // a warning's pay button never works in the first moment: no reflex taps

export default function Signal({ res, ctx, lang, onBack, onApproved, onRecheck }: {
  res: Checked; ctx: CheckCtx; lang: Lang; onBack: () => void; onApproved: (payment: any) => void;
  onRecheck: (rupees: string) => void;
}) {
  const { signal, payee, parsed } = res;
  const state = shownState(signal.state, res.sigOk), downgraded = state !== signal.state;
  const text = downgraded ? { ...res.text, headline: t(lang, "notConfirmedHead"), line: res.sigOk === false ? "" : t(lang, "sigUnchecked") } : res.text;
  const warn = signal.state === "CAUTION" || signal.state === "STOP_ADVISED";
  // The hold counts from when this phone got the verdict: the server's length, never the server's clock against ours.
  const [got] = useState(Date.now);
  const holdMs = res.hold_until ? Math.max(0, Date.parse(res.hold_until) - Date.parse(res.issued_at)) : 0;
  const holdEnd = got + holdMs, ready = Math.max(holdEnd, got + (warn ? UNLOCK_MS : 0));
  const [now, setNow] = useState(Date.now());
  const [voiced, setVoiced] = useState<Spoken | null>(null);
  const shown = useRef(true);
  // A clip that arrives after this screen closed must not speak over the next one.
  const say = () => { if (downgraded) return; speak(text.voice_line, lang, res.offline ? undefined : res.check_id).then((v) => (shown.current ? setVoiced(v) : stopSpeaking())); };
  const [sheet, setSheet] = useState<"vouch" | "ask" | null>(null);
  const [holdOutcome, setHoldOutcome] = useState<string | null>(null);
  const [amount, setAmount] = useState(res.amount_paise ? String(res.amount_paise / 100) : "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const left = Math.max(0, Math.ceil((holdEnd - now) / 1000)), waiting = now < ready;
  const sigBad = res.sigOk === false;  // changed on the way, or not from our server: never pay on it

  useEffect(() => {
    say();
    if (signal.rule_id === "R3" && ctx.outletId && !res.offline)
      call("/place-report", { outlet_id: ctx.outletId }).catch(() => {}); // anonymous: outlet + reason + hour
    return () => { shown.current = false; stopSpeaking(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!waiting) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [waiting]);

  async function approve() {
    setErr(""); setBusy(true);
    try {
      const paise = res.amount_paise ?? Math.round(parseFloat(amount) * 100);
      if (!paise || paise <= 0) throw new Error(t(lang, "enterAmount"));
      if (res.amount_paise == null) return onRecheck(String(paise / 100));  // the rules must see the amount (a high one can lock)
      // A lock needs the phone off the call now; a big pause too. (The web demo's "I have hung up" only ends a lock's call.)
      const live = (await readCall()) ?? (res.lock ? null : ctx.demoCall);
      const p = await signed("/checks/" + res.check_id + "/approve",
        { amount_paise: paise, hold_outcome: res.hold_until ? (holdOutcome ?? "waited") : null,
          call_active: live?.call_active ?? false, screen_share: live?.screen_share ?? false });
      onApproved(p);
    } catch (e: any) {
      const code = e instanceof ApiError ? e.code : "";
      if (code === "STILL_ON_CALL") return onRecheck(String((res.amount_paise ?? 0) / 100));  // checking again on the call locks it
      if (code === "AMOUNT_REQUIRED") return onRecheck(amount);  // the rules must see the amount before any approval
      setErr(code === "CHECK_EXPIRED" ? t(lang, "lockExpired") : code === "HOLD_ACTIVE" ? t(lang, "holdActive") : code === "ACCOUNT_ON_HOLD" ? t(lang, "accountHold") : e.message);
    } finally { setBusy(false); }
  }

  const changed = signal.rule_id === "R1b" || signal.reasons.includes("CHANGE_CONFIRMED_BY_ISSUER");
  return (
    <>
      <div className={`direction-bar ${signal.action === "DIRECTION_WARN" ? "big" : ""}`} aria-live="polite">
        {Icons.swap}{text.direction}
      </div>
      <section className={`signal-hero s-${state}`} aria-live="assertive">
        <TrustBadge state={state} />
        <p className="headline">{text.headline}</p>
        <p className="payee">{payee.display_name ?? parsed.pn ?? parsed.pa}</p>
        {text.line && <p className="line">{text.line}</p>}
        {res.amount_paise != null && <p className="display d-md num">{rupees(res.amount_paise)}</p>}
        <div className="row wrap" style={{ justifyContent: "center" }}>
          {!downgraded && <button className="btn sm" onClick={say}>{Icons.speaker}{t(lang, "replay")}</button>}
          {payee.found && !res.offline && !downgraded && <button className="btn sm" onClick={() => setSheet("vouch")}>{Icons.shield}{t(lang, "whoVouches")}</button>}
        </div>
        {voiced === "none" && <p className="tiny faint">{t(lang, "noVoice")}</p>}
        {voiced === "blocked" && <p className="tiny faint">{t(lang, "tapReplay")}</p>}
      </section>

      <div className="screen">
        {sigBad && <p className="notice bad" role="alert">{t(lang, "sigBad")}</p>}
        {res.offline && <p className="notice warn">{t(lang, "offNotice")} ({when(res.issued_at, lang)})</p>}
        {changed && <Continuity newVpa={parsed.pa} previousVpa={ctx.previousVpa} confirmed={signal.rule_id !== "R1b"} lang={lang} />}

        {res.amount_paise == null && (
          <label className="field">{t(lang, "amountLabel")}
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
          </label>
        )}
        {err && <p className="notice bad" role="alert">{err}</p>}

        {res.lock ? (
          <CallLockPanel lock={res.lock} lang={lang} busy={busy || sigBad} onPay={approve} onBack={onBack} />
        ) : res.offline || sigBad ? (
          <div className="stack">
            {res.offline && <p className="small muted">{t(lang, "offPay")}</p>}
            <button className="btn ink lg block" onClick={onBack}>{t(lang, "backHome")}</button>
            <button className="btn block" onClick={() => onRecheck(amount)}>{t(lang, "checkAgain")}</button>
          </div>
        ) : warn ? (
          <div className="stack">
            <button className="btn ink lg block" onClick={onBack}>{t(lang, "dontPay")}</button>
            {res.hold_until && (
              <div className="row" style={{ padding: "4px 0" }}>
                {left > 0 && <div className="hold-ring" aria-hidden="true" style={{ ["--p" as any]: (1 - left * 1000 / holdMs) * 100 }}><span>{left}</span></div>}
                <div className="grow small muted">{left > 0 ? t(lang, "takeMoment") + ". " : ""}{t(lang, "neverShare")}</div>
              </div>
            )}
            {/* Said once at the start and once at the end, not every second */}
            {holdMs > 0 && <p className="sr-only" aria-live="polite">{waiting ? t(lang, "holdSr").replace("{n}", String(Math.round(holdMs / 1000))) : t(lang, "holdDoneSr")}</p>}
            {res.hold_until && <button className="btn lg block" onClick={() => setSheet("ask")}>{Icons.users}{t(lang, "askSomeone")}</button>}
            <button className="btn block" disabled={waiting || busy} onClick={approve}>
              {left > 0 ? `${t(lang, "payAnyway")} · ${left}s` : t(lang, "payAnyway")}
            </button>
          </div>
        ) : (
          <div className="stack">
            <button className="btn ink lg block" disabled={busy || waiting} onClick={approve}>{t(lang, "continue")}</button>
            <button className="btn block" onClick={onBack}>{t(lang, "cancel")}</button>
          </div>
        )}
        <p className="tiny faint" style={{ textAlign: "center" }}>
          {t(lang, "rule")} {signal.rule_id} · {t(lang, SIGN[parsed.sign_status])} · {t(lang, res.offline ? "sigList" : res.sigOk === null ? "sigNA" : res.sigOk ? "sigOk" : "sigFail")}
        </p>
      </div>

      <FocusSheet open={sheet === "vouch"} onClose={() => setSheet(null)} title={t(lang, "vouchTitle")}>
        <Vouch res={res} lang={lang} />
      </FocusSheet>
      <FocusSheet open={sheet === "ask"} onClose={() => setSheet(null)} title={t(lang, "askSomeone")}>
        <div className="stack">
          <p className="muted">{t(lang, "askSent").replace("{who}", ctx.trustedContact)}</p>
          <div className="card tight flat"><p className="small">"{payee.display_name ?? parsed.pn ?? parsed.pa} · {rupees(res.amount_paise)} · {text.headline}"</p></div>
          <p className="eyebrow">{t(lang, "askWhat")}</p>
          <button className="btn ink block" onClick={() => { setHoldOutcome("asked_stop"); setSheet(null); onBack(); }}>{t(lang, "askStop")}</button>
          <button className="btn block" onClick={() => { setHoldOutcome("asked_ok"); setSheet(null); }}>{t(lang, "askOk")}</button>
          {holdOutcome === "asked_ok" && <p className="tiny muted">{t(lang, "askOkNote")}</p>}
        </div>
      </FocusSheet>
    </>
  );
}

function Vouch({ res, lang }: { res: Checked; lang: Lang }) {
  const { payee, parsed } = res;
  const i = payee.issuer, c = payee.credential;
  return (
    <div className="stack-lg">
      {i ? (
        <div className="card tight dark">
          <p className="eyebrow">{t(lang, "vouchedBy")}</p>
          <p className="display d-md" style={{ marginTop: 6 }}>{i.name}</p>
          <p className="small muted" style={{ marginTop: 6 }}>{i.about}</p>
          <div className="row wrap" style={{ marginTop: 12 }}><Tag value={i.accredited ? "accredited" : "suspended"} /><span className="tag plain">{i.kind.replaceAll("_", " ")}</span></div>
        </div>
      ) : <p className="notice">{t(lang, "noVoucher")}</p>}
      <dl className="kv">
        <dt>{t(lang, "paysTo")}</dt><dd className="mono">{parsed.pa}</dd>
        <dt>{t(lang, "shop")}</dt><dd>{payee.outlet ? `${payee.outlet.names[lang] ?? payee.outlet.names.en} · ${payee.outlet.address}` : payee.shared_vpa ? t(lang, "sharedVpa") : "—"}</dd>
        <dt>{t(lang, "identity")}</dt><dd>I{payee.identity_level} · P{payee.presence_level}</dd>
        <dt>{t(lang, "credential")}</dt><dd>{c ? <><Tag value={payee.status}>{dest(payee.status, lang)}</Tag> #{c.plate} · {t(lang, "validTo")} {when(c.expires_at, lang)}</> : "—"}</dd>
        {c?.revoked_reason && <><dt>{t(lang, "revokedBecause")}</dt><dd>{c.revoked_reason}</dd></>}
        {i?.contact && <><dt>{t(lang, "contactIssuer")}</dt><dd>{String(i.contact)}</dd></>}
      </dl>
      <p className="tiny faint">{t(lang, "levelsNote")}</p>
    </div>
  );
}

const dest = (s: string, lang: Lang) => ["active", "retired", "revoked"].includes(s) ? t(lang, `ds_${s}` as Key) : s;

function Continuity({ newVpa, previousVpa, confirmed, lang }: { newVpa: string; previousVpa: string | null; confirmed: boolean; lang: Lang }) {
  const [rec, setRec] = useState<{ now: any; before: any } | null>(null);
  useEffect(() => {
    const get = (v: string | null) => (v ? signed("/registry/" + encodeURIComponent(v)).catch(() => null) : Promise.resolve(null));
    Promise.all([get(newVpa), get(previousVpa)]).then(([now, before]) => setRec({ now, before }));
  }, [newVpa, previousVpa]);
  const before = rec?.before?.destinations?.find((d: any) => d.vpa === previousVpa);
  const now = rec?.now?.destinations?.find((d: any) => d.vpa === newVpa);
  return (
    <section className="card tight">
      <div className="card-head"><h3>{t(lang, "contTitle")}</h3>{confirmed ? <Tag value="approved">{t(lang, "contConfirmed")}</Tag> : <Tag value="CAUTION">{t(lang, "contNot")}</Tag>}</div>
      <div className="compare">
        <div><span className="eyebrow">{t(lang, "before")}</span><span className="mono">{previousVpa ?? "—"}</span>
          <span className="faint">{before ? `${dest(before.status, lang)} · ${t(lang, "since").replace("{when}", when(before.since, lang))}` : t(lang, "onRecord")}</span></div>
        <div className="now"><span className="eyebrow">{t(lang, "now")}</span><span className="mono">{newVpa}</span>
          <span className="faint">{now ? `${dest(now.status, lang)} · ${t(lang, "since").replace("{when}", when(now.since, lang))}${now.credential ? ` · ${t(lang, "vouched")}` : ""}` : t(lang, "noRecord")}</span></div>
      </div>
      {!confirmed && <p className="small muted" style={{ marginTop: 10 }}>{t(lang, "contCall")}</p>}
    </section>
  );
}
