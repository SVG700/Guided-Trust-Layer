import { useEffect, useRef, useState } from "react";
import { call, isApp, type Lang } from "../../lib/api";
import { verifySigned } from "../../lib/sig";
import { rupees } from "../../lib/format";
import { canTap, readTag } from "../../lib/nfc";
import { canScan, startScan } from "../../lib/scan";
import { canPayForResult, forResult, openWithChooser, payForResult, UTR, type UpiReply } from "../../lib/upi";
import { canListen, listen } from "../../lib/voice";
import { Icons } from "../../ui/Shell";
import { Mark, Sheet } from "../../ui/kit";
import { CATEGORIES, t } from "./i18n";
import { QRS } from "./scenarios";
import type { Checked } from "./Signal";

export const qrParam = (qr: string, k: string) => new URLSearchParams(qr.split("?")[1] ?? "").get(k);
const label = (qr: string) => qrParam(qr, "pn") ?? qrParam(qr, "pa") ?? "QR";
const buzz = (ms = 12) => navigator.vibrate?.(ms);
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const UPI_PAY = /^upi:\/\/pay\?/i;  // the only kind of code this app pays: anything else (a website, Wi-Fi, text) is refused at once

/** Top bar shared by every flow screen: close on the left, step dots in the middle. */
export function FlowBar({ step, onClose, dark, lang }: { step: number; onClose: () => void; dark?: boolean; lang: Lang }) {
  return (
    <header className={`flow-bar ${dark ? "on-dark" : ""}`}>
      <button className="btn ghost icon-btn" onClick={onClose} aria-label={t(lang, "close")}>✕</button>
      <ol className="steps" aria-label={t(lang, "stepOf").replace("{n}", String(step))}>{[1, 2, 3, 4].map((i) => <li key={i} className={i < step ? "done" : i === step ? "now" : ""} />)}</ol>
      <span style={{ width: 44 }} />
    </header>
  );
}

/** The kit Sheet, plus what a keyboard or screen-reader user needs: focus moves in, stays in, and goes back on close. */
export function FocusSheet(p: Parameters<typeof Sheet>[0]) {
  useEffect(() => {
    if (!p.open) return;
    const back = document.activeElement as HTMLElement | null;
    const box = () => document.querySelector<HTMLElement>(".sheet");
    const items = () => [...(box()?.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select, a[href]") ?? [])];
    const id = requestAnimationFrame(() => { const f = items(); (f[1] ?? f[0])?.focus(); });  // f[0] is the close button
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const f = items(), a = document.activeElement;
      if (!f.length) return;
      if (!box()?.contains(a) || (e.shiftKey && a === f[0]) || (!e.shiftKey && a === f[f.length - 1])) {
        e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus();
      }
    };
    addEventListener("keydown", trap);
    return () => { cancelAnimationFrame(id); removeEventListener("keydown", trap); if (back?.isConnected) back.focus(); };
  }, [p.open]);
  return <Sheet {...p} />;
}

// ---------- Layer 1a: Scan ----------
export interface Live { name: string; qr: string }

export function ScanStage({ lang, live, onCode, onClose }: { lang: Lang; live: Live[]; onCode: (qr: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [cam, setCam] = useState<"off" | "on" | "denied" | "failed">("off");
  const [camTry, setCamTry] = useState(0);
  const [locked, setLocked] = useState<string | null>(null);
  const took = useRef(false);  // the camera loop keeps the first render's found(): a ref, not state, stops a second take
  const [notUpi, setNotUpi] = useState(false);

  function found(qr: string) {
    if (took.current) return true;
    if (!UPI_PAY.test(qr.trim())) { setNotUpi(true); return false; }
    took.current = true; setLocked(qr); buzz();
    setTimeout(() => onCode(qr.trim()), calm() ? 0 : 520); // let the frame snap shut before moving on
    return true;
  }
  useEffect(() => {
    if (!canScan() || !video.current) return;
    let stop: (() => void) | undefined, gone = false;
    setCam("off");
    startScan(video.current, found, () => gone)
      .then((s) => { if (gone) s(); else { stop = s; setCam("on"); } })
      .catch((e) => { if (!gone) { console.warn("camera:", e?.name, e?.message); setCam(e?.name === "NotAllowedError" ? "denied" : "failed"); } });
    return () => { gone = true; stop?.(); }; // also releases a camera that opens after the screen closed
  }, [camTry]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stage dark-stage stage-in">
      <FlowBar step={1} onClose={onClose} dark lang={lang} />
      <div className="viewfinder">
        <video ref={video} className={`vf-video ${cam === "on" ? "live" : ""}`} muted playsInline aria-hidden="true" />
        {cam !== "on" && <div className="vf-ambient" aria-hidden="true" />}
        <div className={`vf-frame ${locked ? "locked" : ""}`} aria-hidden="true">
          <i /><i /><i /><i />
          {!locked && <span className="vf-laser" />}
          {locked && <svg className="vf-tick" viewBox="0 0 48 48"><path d="M13 25 L21 33 L36 16" /></svg>}
        </div>
        <p className="vf-hint" aria-live="polite">{locked ? label(locked) : notUpi ? t(lang, "notUpi") : t(lang, "pointCamera")}</p>
        {cam !== "on" && <p className="vf-sub">{t(lang, cam === "denied" ? "camDenied" : cam === "failed" ? "camFailed" : canScan() ? "camStarting" : "camNone")}</p>}
        {(cam === "denied" || cam === "failed") && <button className="btn ghost on-dark" onClick={() => setCamTry((n) => n + 1)}>{t(lang, "camRetry")}</button>}
      </div>
      <div className="tray">
        <p className="eyebrow">{t(lang, "demoQrs")}</p>
        <div className="tray-scroll">
          {live.map((l) => (
            <button key={l.qr} className="qr-pill live" onClick={() => found(l.qr)}>
              <span className="qr-glyph" aria-hidden="true" /><span>{l.name}</span><span className="tiny">{t(lang, "liveMoney")}</span>
            </button>
          ))}
          {Object.entries(QRS).map(([k, v]) => (
            <button key={k} className="qr-pill" onClick={() => found(v)}>
              <span className="qr-glyph" aria-hidden="true" /><span>{label(v)}</span>
              <span className="tiny faint">{k.replaceAll("_", " ")}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Layer 1b: Tap ----------
const TAGS = ["genuine_tiffin", "genuine_kirana", "medicals_shared", "street_chai"];
export function TapStage({ lang, live, onCode, onClose }: { lang: Lang; live: Live[]; onCode: (qr: string) => void; onClose: () => void }) {
  const [got, setGot] = useState<string | null>(null);
  const [nfc, setNfc] = useState<"off" | "on" | "error">("off");
  const took = useRef(false);  // the NFC reader keeps the first render's found(): repeat reads must not pay twice
  function found(qr: string) {
    if (took.current || !UPI_PAY.test(qr.trim())) return;
    took.current = true;
    setGot(qr); buzz(20);
    setTimeout(() => onCode(qr), calm() ? 0 : 700);
  }
  useEffect(() => {
    if (!canTap()) return;
    const ac = new AbortController();
    readTag(found, ac.signal).then(() => setNfc("on")).catch(() => setNfc("error"));
    return () => ac.abort();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stage stage-in">
      <FlowBar step={1} onClose={onClose} lang={lang} />
      <div className="tap-zone">
        <div className={`tap-rings ${got ? "got" : ""}`} aria-hidden="true">
          <span /><span /><span />
          <div className="tap-phone">{got ? <svg viewBox="0 0 48 48" className="vf-tick ink"><path d="M13 25 L21 33 L36 16" /></svg> : <NfcGlyph />}</div>
        </div>
        <h2 className="display d-md" aria-live="polite">{got ? label(got) : t(lang, "holdNear")}</h2>
        <p className="small muted" style={{ maxWidth: "30ch", textAlign: "center" }}>
          {t(lang, nfc === "on" ? "nfcOn" : nfc === "error" ? "nfcError" : "nfcNone")}
        </p>
      </div>
      <div className="tray light">
        <p className="eyebrow">{t(lang, "demoTags")}</p>
        <div className="tray-scroll">
          {live.map((l) => (
            <button key={l.qr} className="qr-pill live" onClick={() => found(l.qr)}>
              <span className="nfc-dot" aria-hidden="true"><NfcGlyph /></span><span>{l.name}</span><span className="tiny">{t(lang, "liveMoney")}</span>
            </button>
          ))}
          {TAGS.map((k) => (
            <button key={k} className="qr-pill" onClick={() => found(QRS[k])}>
              <span className="nfc-dot" aria-hidden="true"><NfcGlyph /></span><span>{label(QRS[k])}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
const NfcGlyph = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
    <path d="M6 8.5a5 5 0 0 1 0 7M9.5 6a9 9 0 0 1 0 12M13 3.5a13 13 0 0 1 0 17" />
  </svg>
);

// ---------- Layer 2: What & how much ----------
export function IntentStage({ lang, qr, cat, setCat, amt, setAmt, authority, setAuthority, onBack, onCheck }: {
  lang: Lang; qr: string; cat: string | null; setCat: (c: string | null) => void; amt: string; setAmt: (a: string) => void;
  authority: boolean; setAuthority: (a: boolean) => void;
  onBack: () => void; onCheck: () => void;
}) {
  const fixed = qrParam(qr, "am");
  const [heard, setHeard] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [asking, setAsking] = useState(false);  // the officer claim is asked twice: tap (or words heard), then Yes
  useEffect(() => { if (fixed) setAmt(fixed); }, [fixed, setAmt]);

  async function voice() {
    setListening(true); setHeard(null);
    try {
      const text = await listen(lang);
      const r = await call("/intent", { text });
      setHeard(text);
      if (r.category) setCat(r.category);
      if (r.authority && !authority) setAsking(true);  // "the CBI officer said...": ask, since "court fee" is genuine too
      if (r.max_amount_paise && !fixed) setAmt(String(r.max_amount_paise / 100));
    } catch (e: any) { setHeard(e.message); } finally { setListening(false); }
  }
  const name = label(qr), pa = qrParam(qr, "pa");
  return (
    <div className="stage stage-in">
      <FlowBar step={2} onClose={onBack} lang={lang} />
      <div className="screen">
        <div className="payee-chip rise" style={{ ["--d" as any]: 0 }}>
          <div className="avatar-lg">{name[0]}</div>
          <div style={{ minWidth: 0 }}><p className="eyebrow">{t(lang, "paying")}</p><p style={{ fontWeight: 600 }}>{name}</p>{name !== pa && <p className="mono faint">{pa}</p>}</div>
        </div>
        <label className="amount-block rise" style={{ ["--d" as any]: 1 }}>
          <span className="eyebrow">{t(lang, "howMuch")}</span>
          <div className="amount-row"><span>₹</span>
            <input className="amount-input num" inputMode="decimal" value={amt} placeholder="0" readOnly={!!fixed}
              onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, ""))} aria-label={t(lang, "amountLabel")} /></div>
          {fixed && <span className="tiny faint">{t(lang, "qrAmount")}</span>}
        </label>
        <div className="stack rise" style={{ ["--d" as any]: 2 }}>
          <div className="row between"><p className="eyebrow">{t(lang, "forWhat")}</p>
            {canListen() && <button className="btn sm" onClick={voice} disabled={listening}>{Icons.mic}{listening ? t(lang, "listening") : t(lang, "say")}</button>}</div>
          {heard && <p className="tiny faint">"{heard}"</p>}
          <div className="chips">
            {CATEGORIES.map(([k, l]) => <button key={k} className="chip" aria-pressed={cat === k} onClick={() => setCat(cat === k ? null : k)}>{l[lang]}</button>)}
          </div>
          <button className="chip" aria-pressed={authority} onClick={() => authority ? setAuthority(false) : setAsking(true)}>{t(lang, "officerAsked")}</button>
          {asking && (
            <div className="notice warn stack" role="group" aria-label={t(lang, "officerAsked")}>
              <p className="small">{t(lang, "officerQ")}</p>
              <div className="row">
                <button className="btn sm ink" onClick={() => { setAuthority(true); setAsking(false); }}>{t(lang, "officerYes")}</button>
                <button className="btn sm" onClick={() => { setAuthority(false); setAsking(false); }}>{t(lang, "officerNo")}</button>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="stage-foot">
        <button className="btn ink lg block" onClick={onCheck}>{Icons.shield}{t(lang, "check")}</button>
        <p className="tiny faint" style={{ textAlign: "center" }}>{t(lang, amt ? "intentHint" : "intentNoAmount")}</p>
      </div>
    </div>
  );
}

// ---------- Layer 3: Verification ----------
const LAYERS = ["layer1", "layer2", "layer3", "layer4", "layer5"] as const;
export function VerifyStage({ lang, pa, job, onResult, onBack }: {
  lang: Lang; pa: string; job: Promise<Checked>; onResult: (r: Checked) => void; onBack: () => void;
}) {
  const [step, setStep] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const each = calm() ? 60 : 300;
    const id = setInterval(() => setStep((s) => Math.min(s + 1, LAYERS.length - 1)), each);
    let live = true;
    Promise.all([job, new Promise((r) => setTimeout(r, each * LAYERS.length))])
      .then(([r]) => { if (!live) return; setStep(LAYERS.length); buzz(); setTimeout(() => live && onResult(r), calm() ? 0 : 380); })
      .catch((e) => live && setErr(e.message));
    return () => { live = false; clearInterval(id); };
  }, [job]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="stage stage-in">
      <FlowBar step={3} onClose={onBack} lang={lang} />
      <div className="verify">
        <div className={`verify-orb ${step >= LAYERS.length ? "sealed" : ""}`} aria-hidden="true">
          <svg viewBox="0 0 120 120"><path className="draw" d="M60 10 L102 25 V57 C102 84 83 102 60 110 C37 102 18 84 18 57 V25 Z" /></svg>
          <Mark size={40} />
        </div>
        <h2 className="display d-md" aria-live="polite">{err ? t(lang, "couldntCheck") : t(lang, "verifying")}</h2>
        <p className="mono faint">{pa}</p>
        <ol className="layers">
          {LAYERS.map((l, i) => (
            <li key={l} className={i < step ? "done" : i === step && !err ? "now" : ""}>
              <span className="dot" aria-hidden="true" /><span>{t(lang, l)}</span>
            </li>
          ))}
        </ol>
        {err && <><p className="notice bad" role="alert">{err}</p><button className="btn" onClick={onBack}>{t(lang, "goBack")}</button></>}
      </div>
    </div>
  );
}

// ---------- Layer 4: Hand-off to the UPI app ----------
/** The link we are about to open must pay exactly what the signed envelope says, to exactly that payee. */
function linkMatches(link: string, e: { payee: { vpa: string }; amount_paise: number }) {
  const am = Math.round(parseFloat(qrParam(link, "am") ?? "") * 100);
  return UPI_PAY.test(link) && (qrParam(link, "pa") ?? "").toLowerCase() === e.payee.vpa.toLowerCase() && am === e.amount_paise;
}

export function HandoffStage({ lang, p, auto, onOutcome }: {
  lang: Lang; p: { payment_id: string; upi_deeplink: string; envelope: any; envelope_sig: string; sigOk: boolean | null }; auto?: string;
  onOutcome: (kind: string, upi?: UpiReply, utr?: string) => void;
}) {
  const e = p.envelope;
  const link = p.upi_deeplink;
  const [envOk, setEnvOk] = useState<boolean | null | undefined>(undefined);  // undefined: still checking
  useEffect(() => { verifySigned({ result: e, sig: p.envelope_sig }).then(setEnvOk); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Open only what this phone checked: a changed, missing or uncheckable seal (or a link that differs from the envelope) never opens.
  const safe = p.sigOk === true && envOk === true && linkMatches(link, e);
  const bad = envOk !== undefined && !safe;  // while the seal is being checked, say "opening" but open nothing
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const left = useRef(false);  // this screen already handed over: never report twice
  // A gateway result (Sandbox UPI, or a PSP webhook) can arrive while the payer is in the UPI app: show the receipt at once.
  // Every 2 s for the first minute, then every 10 s; stops once a final result arrives or the screen closes.
  useEffect(() => {
    if (auto) return;
    const start = Date.now();
    let id = 0, gone = false;
    const tick = () => {
      if (gone || left.current) return;
      const next = () => { if (!gone && !left.current) id = window.setTimeout(tick, Date.now() - start > 60_000 ? 10_000 : 2_000); };
      if (document.visibilityState !== "visible") return next();
      call<{ events: { type: string }[] }>(`/payments/${p.payment_id}`)  // a final result only: "pending" keeps waiting here
        .then((d) => { if (d.events.some((ev) => ev.type !== "pending")) go("gateway"); else next(); }, next);
    };
    id = window.setTimeout(tick, 2_000);
    return () => { gone = true; clearTimeout(id); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (envOk === undefined) return;
    const id = setTimeout(() => {
      setReady(true);
      if (auto) return safe ? go(auto) : undefined;
      if (/Android/i.test(navigator.userAgent) && safe) openUpi(); // real phone: the system shows its UPI app chooser
    }, calm() ? 0 : 1100);
    return () => clearTimeout(id);
  }, [envOk]); // eslint-disable-line react-hooks/exhaustive-deps
  function go(kind: string, upi?: UpiReply, ref?: string) { if (left.current) return; left.current = true; setBusy(true); onOutcome(kind, upi, ref); }
  const [upiErr, setUpiErr] = useState("");
  const [back, setBack] = useState(false);  // the payer came back from the UPI app
  const [utr, setUtr] = useState("");
  const opened = useRef(false);
  useEffect(() => {  // a UPI app gives a third-party app no proof of payment, so on return we ask, and log the answer
    const seen = () => { if (document.visibilityState === "visible" && opened.current) setBack(true); };
    const evs = ["visibilitychange", "resume"] as const;  // "resume": Capacitor's event when the app comes back to the front
    evs.forEach((n) => document.addEventListener(n, seen));
    window.addEventListener("focus", seen);
    return () => { evs.forEach((n) => document.removeEventListener(n, seen)); window.removeEventListener("focus", seen); };
  }, []);
  function openUpi() {
    if (!safe) return;
    opened.current = true;
    if (!(forResult && canPayForResult())) { location.href = link; return; }
    setUpiErr("");
    payForResult(link).then((r) => go(r.status, r))
      .catch((e) => setUpiErr(String(e?.message ?? e).includes("NO_UPI_APP") ? t(lang, "noUpiApp") : String(e?.message ?? e)));
  }
  const utrOk = !utr || UTR.test(utr);
  const [copied, setCopied] = useState("");
  function copy(v: string) { opened.current = true; navigator.clipboard?.writeText(v).then(() => setCopied(v)).catch(() => setCopied("")); }

  return (
    <div className="stage stage-in">
      <FlowBar step={4} onClose={() => go("cancel")} lang={lang} />
      <div className="handoff">
        <div className="bridge" aria-hidden="true">
          <div className="node"><Mark size={44} /><span className="tiny">{t(lang, "checked")}</span></div>
          <div className="wire"><span className="pulse" /></div>
          <div className="node upi"><span className="upi-mark">UPI</span><span className="tiny">{t(lang, "yourApp")}</span></div>
        </div>
        <h2 className="display d-md">{t(lang, bad ? "linkBadTitle" : "opening")}</h2>
        <p className="display d-lg num">{rupees(e.amount_paise)}</p>
        <p className="muted">{t(lang, "to")} {e.payee.display_name ?? e.payee.vpa}</p>
        {!bad ? <div className="lock-row"><span>{Icons.shield}</span>{t(lang, "lockedRow")}</div>
          : <p className="notice bad" role="alert">{t(lang, "linkBad")}</p>}
      </div>
      <div className={`stage-foot ${ready ? "" : "hide"}`}>
        {!safe ? <button className="btn ink lg block" disabled={busy} onClick={() => go("cancel")}>{t(lang, "dontPay")}</button>
        : isApp() && back ? <div className="sim-upi" role="group" aria-label={t(lang, "didItGo")}>
          <p className="eyebrow">{t(lang, "backFromUpi")}</p>
          <label className="tiny faint">{t(lang, "utrLabel")}
            <input className="input mono" inputMode="numeric" maxLength={12} value={utr} placeholder="433812345678"
              onChange={(ev) => setUtr(ev.target.value.replace(/\D/g, ""))} aria-invalid={!utrOk} /></label>
          {!utrOk && <p className="tiny" role="alert">{t(lang, "utrDigits")}</p>}
          <div className="row wrap">
            <button className="btn ink grow" disabled={busy || !utrOk} onClick={() => go("success", undefined, utr || undefined)}>{t(lang, "yesPaid")}</button>
            <button className="btn grow" disabled={busy || !utrOk} onClick={() => go("failure", undefined, utr || undefined)}>{t(lang, "itFailed")}</button>
            <button className="btn grow" disabled={busy} onClick={() => go("cancel")}>{t(lang, "didntPay")}</button>
          </div>
          <p className="tiny faint">{t(lang, "failedHint")}</p>
          <button className="btn block" disabled={busy} onClick={() => { opened.current = true; setBack(false);
            openWithChooser(link).catch(() => { location.href = link; }); }}>{t(lang, "anotherApp")}</button>
          <details className="manual-pay">
            <summary>{t(lang, "manualTitle")}</summary>
            <ol className="tiny">
              <li>{t(lang, "manual1")} <b className="mono">{e.payee.vpa}</b> <button className="btn ghost sm" onClick={() => copy(e.payee.vpa)}>{t(lang, copied === e.payee.vpa ? "copied" : "copy")}</button></li>
              <li>{t(lang, "manual2")}</li>
              <li>{t(lang, "manual3").replace("{amount}", rupees(e.amount_paise))}</li>
            </ol>
          </details>
        </div> : <>
        <a className="btn ink lg block" href={link} onClick={(ev) => { opened.current = true; if (forResult && canPayForResult()) { ev.preventDefault(); openUpi(); } }}>{t(lang, "openUpi")}</a>
        {upiErr && <p className="notice bad" role="alert">{upiErr}</p>}
        {!isApp() && <a className="btn block" href={`#/sandbox?pay=${encodeURIComponent(link)}`} target="_blank" rel="opener"
          onClick={() => { opened.current = true; }}>{t(lang, "sandboxPay")}</a>}
        <div className="sim-upi">
          <p className="eyebrow">{t(lang, isApp() ? "backTapWhat" : "simWhat")}</p>
          <div className="row">
            <button className="btn grow" disabled={busy} onClick={() => go("success")}>{t(lang, "simPaid")}</button>
            <button className="btn grow" disabled={busy} onClick={() => go("pending")}>{t(lang, "simPending")}</button>
            <button className="btn grow" disabled={busy} onClick={() => go("failure")}>{t(lang, "simFailed")}</button>
          </div>
        </div></>}
      </div>
    </div>
  );
}
