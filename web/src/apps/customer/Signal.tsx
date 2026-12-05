import { useEffect, useState } from "react";
import { call, signed, type CheckResult, type Lang } from "../../lib/api";
import { rupees, when } from "../../lib/format";
import { speak, stopSpeaking, type Spoken } from "../../lib/voice";
import { Icons } from "../../ui/Shell";
import { Sheet, Tag, TrustBadge } from "../../ui/kit";
import { readCall } from "../../lib/callctx";
import { t } from "./i18n";
import { CallLockPanel } from "./Lock";

export type Checked = CheckResult & { sigOk: boolean | null; offline?: boolean };
export interface CheckCtx {
  outletId: string; previousVpa: string | null; trustedContact: string;
  demoCall?: { call_active: boolean; screen_share: boolean };  // web demo: the simulated call, where no phone reports one
}

const SIGN = { absent: "No UPI signature on this QR", present_format_valid: "UPI signature present (not checkable by apps like this)",
               present_malformed: "UPI signature is malformed" } as const;

export default function Signal({ res, ctx, lang, onBack, onApproved, onRecheck }: {
  res: Checked; ctx: CheckCtx; lang: Lang; onBack: () => void; onApproved: (payment: any) => void;
  onRecheck: (rupees: string) => void;
}) {
  const { signal, text, payee, parsed } = res;
  const warn = signal.state === "CAUTION" || signal.state === "STOP_ADVISED";
  const holdEnd = res.hold_until ? new Date(res.hold_until).getTime() : 0;
  const [now, setNow] = useState(Date.now());
  const [voiced, setVoiced] = useState<Spoken | null>(null);
  const say = () => { speak(text.voice_line, lang, res.offline ? undefined : res.check_id).then(setVoiced); };
  const [sheet, setSheet] = useState<"vouch" | "ask" | null>(null);
  const [holdOutcome, setHoldOutcome] = useState<string | null>(null);
  const [amount, setAmount] = useState(res.amount_paise ? String(res.amount_paise / 100) : "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const left = Math.max(0, Math.ceil((holdEnd - now) / 1000));

  useEffect(() => {
    say();
    if (signal.rule_id === "R3" && ctx.outletId && !res.offline)
      call("/place-report", { outlet_id: ctx.outletId }).catch(() => {}); // anonymous: outlet + reason + hour
    return stopSpeaking;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!left) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [left]);

  async function approve() {
    setErr(""); setBusy(true);
    try {
      const paise = res.amount_paise ?? Math.round(parseFloat(amount) * 100);
      if (!paise || paise <= 0) throw new Error("Enter the amount you mean to pay");
      if (res.amount_paise == null) return onRecheck(String(paise / 100));  // the rules must see the amount (a high one can lock)
      // A lock needs the phone off the call now; a big pause too. (The web demo's "I have hung up" only ends a lock's call.)
      const live = (await readCall()) ?? (res.lock ? null : ctx.demoCall);
      const p = await signed("/checks/" + res.check_id + "/approve",
        { amount_paise: paise, hold_outcome: res.hold_until ? (holdOutcome ?? "waited") : null,
          call_active: live?.call_active ?? false, screen_share: live?.screen_share ?? false });
      onApproved(p);
    } catch (e: any) {
      if (e?.code === "STILL_ON_CALL") return onRecheck(String((res.amount_paise ?? 0) / 100));  // checking again on the call locks it
      setErr(e.message);
    } finally { setBusy(false); }
  }

  const changed = signal.rule_id === "R1b" || signal.reasons.includes("CHANGE_CONFIRMED_BY_ISSUER");
  return (
    <>
      <div className={`direction-bar ${signal.action === "DIRECTION_WARN" ? "big" : ""}`} aria-live="polite">
        {Icons.swap}{text.direction}
      </div>
      <section className={`signal-hero s-${signal.state}`} aria-live="assertive">
        <TrustBadge state={signal.state} />
        <p className="headline">{text.headline}</p>
        <p className="payee">{payee.display_name ?? parsed.pn ?? parsed.pa}</p>
        <p className="line">{text.line}</p>
        {res.amount_paise != null && <p className="display d-md num">{rupees(res.amount_paise)}</p>}
        <div className="row wrap" style={{ justifyContent: "center" }}>
          <button className="btn sm" onClick={say}>{Icons.speaker}{t(lang, "replay")}</button>
          {payee.found && !res.offline && <button className="btn sm" onClick={() => setSheet("vouch")}>{Icons.shield}{t(lang, "whoVouches")}</button>}
        </div>
        {voiced === "none" && <p className="tiny faint">This phone has no voice for this language yet.</p>}
        {voiced === "blocked" && <p className="tiny faint">Tap Replay to hear it.</p>}
      </section>

      <div className="screen">
        {res.offline && <p className="notice warn">Checked offline against your saved shop list ({when(res.issued_at)}). Connect to check revocations.</p>}
        {changed && <Continuity newVpa={parsed.pa} previousVpa={ctx.previousVpa} confirmed={signal.rule_id !== "R1b"} />}

        {res.amount_paise == null && (
          <label className="field">Amount (₹)
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
          </label>
        )}
        {err && <p className="notice bad" role="alert">{err}</p>}

        {res.lock ? (
          <CallLockPanel lock={res.lock} lang={lang} busy={busy} onPay={approve} onBack={onBack} />
        ) : warn ? (
          <div className="stack">
            <button className="btn ink lg block" onClick={onBack}>{t(lang, "dontPay")}</button>
            {res.hold_until && (
              <div className="row" style={{ padding: "4px 0" }}>
                {left > 0 && <div className="hold-ring" style={{ ["--p" as any]: ((30 - left) / 30) * 100 }}><span>{left}</span></div>}
                <div className="grow small muted">{left > 0 ? t(lang, "takeMoment") + ". " : ""}{t(lang, "neverShare")}</div>
              </div>
            )}
            {res.hold_until && <button className="btn lg block" onClick={() => setSheet("ask")}>{Icons.users}{t(lang, "askSomeone")}</button>}
            <button className="btn block" disabled={left > 0 || busy || res.offline} onClick={approve}>
              {left > 0 ? `${t(lang, "payAnyway")} · ${left}s` : t(lang, "payAnyway")}
            </button>
          </div>
        ) : (
          <div className="stack">
            <button className="btn ink lg block" disabled={busy || res.offline} onClick={approve}>{t(lang, "continue")}</button>
            <button className="btn block" onClick={onBack}>{t(lang, "cancel")}</button>
          </div>
        )}
        <p className="tiny faint" style={{ textAlign: "center" }}>
          Rule {signal.rule_id} · {SIGN[parsed.sign_status]} · result {res.sigOk === null ? "signature not checkable in this browser" : res.sigOk ? "signed ✓" : "signature FAILED"}
        </p>
      </div>

      <Sheet open={sheet === "vouch"} onClose={() => setSheet(null)} title="Who vouches for this payee">
        <Vouch res={res} />
      </Sheet>
      <Sheet open={sheet === "ask"} onClose={() => setSheet(null)} title={t(lang, "askSomeone")}>
        <div className="stack">
          <p className="muted">We sent the payee name, amount and this warning to <b>{ctx.trustedContact}</b> (simulated). Nothing else is shared.</p>
          <div className="card tight flat"><p className="small">"{payee.display_name ?? parsed.pa} · {rupees(res.amount_paise)} · {text.headline}"</p></div>
          <p className="eyebrow">What did they say?</p>
          <button className="btn ink block" onClick={() => { setHoldOutcome("asked_stop"); setSheet(null); onBack(); }}>They said stop. Don't pay.</button>
          <button className="btn block" onClick={() => { setHoldOutcome("asked_ok"); setSheet(null); }}>They said it is fine</button>
        </div>
      </Sheet>
    </>
  );
}

function Vouch({ res }: { res: Checked }) {
  const { payee, parsed } = res;
  const i = payee.issuer, c = payee.credential;
  return (
    <div className="stack-lg">
      {i ? (
        <div className="card tight dark">
          <p className="eyebrow">Vouched by</p>
          <p className="display d-md" style={{ marginTop: 6 }}>{i.name}</p>
          <p className="small muted" style={{ marginTop: 6 }}>{i.about}</p>
          <div className="row wrap" style={{ marginTop: 12 }}><Tag value={i.accredited ? "accredited" : "suspended"} /><span className="tag plain">{i.kind.replaceAll("_", " ")}</span></div>
        </div>
      ) : <p className="notice">No organisation vouches for this payee.</p>}
      <dl className="kv">
        <dt>Pays to</dt><dd className="mono">{parsed.pa}</dd>
        <dt>Shop</dt><dd>{payee.outlet ? `${payee.outlet.names.en} · ${payee.outlet.address}` : payee.shared_vpa ? "One account for all its outlets" : "—"}</dd>
        <dt>Identity</dt><dd>Level I{payee.identity_level} · presence P{payee.presence_level}</dd>
        <dt>Credential</dt><dd>{c ? <><Tag value={payee.status} /> plate #{c.plate} · valid to {when(c.expires_at)}</> : "none"}</dd>
        {c?.revoked_reason && <><dt>Revoked because</dt><dd>{c.revoked_reason}</dd></>}
        {i?.contact && <><dt>Contact issuer</dt><dd>{String(i.contact)}</dd></>}
      </dl>
      <p className="tiny faint">Identity levels: I1 listed · I2 documents checked · I3 visited in person. This page is checked against the server's signing key in your browser.</p>
    </div>
  );
}

function Continuity({ newVpa, previousVpa, confirmed }: { newVpa: string; previousVpa: string | null; confirmed: boolean }) {
  const [rec, setRec] = useState<{ now: any; before: any } | null>(null);
  useEffect(() => {
    const get = (v: string | null) => (v ? signed("/registry/" + encodeURIComponent(v)).catch(() => null) : Promise.resolve(null));
    Promise.all([get(newVpa), get(previousVpa)]).then(([now, before]) => setRec({ now, before }));
  }, [newVpa, previousVpa]);
  const before = rec?.before?.destinations?.find((d: any) => d.vpa === previousVpa);
  const now = rec?.now?.destinations?.find((d: any) => d.vpa === newVpa);
  return (
    <section className="card tight">
      <div className="card-head"><h3>Your regular payee changed account</h3>{confirmed ? <Tag value="approved">issuer confirmed</Tag> : <Tag value="CAUTION">not confirmed</Tag>}</div>
      <div className="compare">
        <div><span className="eyebrow">Before</span><span className="mono">{previousVpa ?? "—"}</span>
          <span className="faint">{before ? `${before.status} · since ${when(before.since)}` : "on record"}</span></div>
        <div className="now"><span className="eyebrow">Now</span><span className="mono">{newVpa}</span>
          <span className="faint">{now ? `${now.status} · since ${when(now.since)}${now.credential ? " · vouched" : ""}` : "not on any record"}</span></div>
      </div>
      {!confirmed && <p className="small muted" style={{ marginTop: 10 }}>Call the payee on a number you already have before paying the new account.</p>}
    </section>
  );
}
