import { useEffect, useRef, useState } from "react";
import { call, isApp, type Lang } from "../../lib/api";
import { rupees } from "../../lib/format";
import { canTap, readTag } from "../../lib/nfc";
import { canScan, startScan } from "../../lib/scan";
import { canPayForResult, forResult, openWithChooser, payForResult, UTR, type UpiReply } from "../../lib/upi";
import { canListen, listen } from "../../lib/voice";
import { Icons } from "../../ui/Shell";
import { Mark } from "../../ui/kit";
import { CATEGORIES, t } from "./i18n";
import { QRS } from "./scenarios";
import type { Checked } from "./Signal";

export const qrParam = (qr: string, k: string) => new URLSearchParams(qr.split("?")[1] ?? "").get(k);
const label = (qr: string) => qrParam(qr, "pn") ?? qrParam(qr, "pa") ?? "QR";
const buzz = (ms = 12) => navigator.vibrate?.(ms);
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Top bar shared by every flow screen: close on the left, step dots in the middle. */
export function FlowBar({ step, onClose, dark }: { step: number; onClose: () => void; dark?: boolean }) {
  return (
    <header className={`flow-bar ${dark ? "on-dark" : ""}`}>
      <button className="btn ghost icon-btn" onClick={onClose} aria-label="Close">✕</button>
      <ol className="steps" aria-label={`Step ${step} of 4`}>{[1, 2, 3, 4].map((i) => <li key={i} className={i < step ? "done" : i === step ? "now" : ""} />)}</ol>
      <span style={{ width: 44 }} />
    </header>
  );
}

// ---------- Layer 1a: Scan ----------
export interface Live { name: string; qr: string }

export function ScanStage({ lang, live, onCode, onClose }: { lang: Lang; live: Live[]; onCode: (qr: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [cam, setCam] = useState<"off" | "on" | "denied" | "failed">("off");
  const [camTry, setCamTry] = useState(0);
  const [locked, setLocked] = useState<string | null>(null);

  function found(qr: string) {
    if (locked) return;
    setLocked(qr); buzz();
    setTimeout(() => onCode(qr), calm() ? 0 : 520); // let the frame snap shut before moving on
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
      <FlowBar step={1} onClose={onClose} dark />
      <div className="viewfinder">
        <video ref={video} className={`vf-video ${cam === "on" ? "live" : ""}`} muted playsInline aria-hidden="true" />
        {cam !== "on" && <div className="vf-ambient" aria-hidden="true" />}
        <div className={`vf-frame ${locked ? "locked" : ""}`} aria-hidden="true">
          <i /><i /><i /><i />
          {!locked && <span className="vf-laser" />}
          {locked && <svg className="vf-tick" viewBox="0 0 48 48"><path d="M13 25 L21 33 L36 16" /></svg>}
        </div>
        <p className="vf-hint" aria-live="polite">{locked ? label(locked) : t(lang, "pointCamera")}</p>
        {cam !== "on" && <p className="vf-sub">{cam === "denied" ? "Camera not allowed. Allow it in phone Settings → Apps → Guided Trust Layer → Permissions, or pick a demo QR below."
          : cam === "failed" ? "Camera didn't start. Close other camera apps and try again, or pick a demo QR below."
          : canScan() ? "Starting camera…" : "This browser can't scan. Pick a demo QR below."}</p>}
        {(cam === "denied" || cam === "failed") && <button className="btn ghost on-dark" onClick={() => setCamTry((n) => n + 1)}>Try camera again</button>}
      </div>
      <div className="tray">
        <p className="eyebrow">Demo QR codes</p>
        <div className="tray-scroll">
          {live.map((l) => (
            <button key={l.qr} className="qr-pill live" onClick={() => found(l.qr)}>
              <span className="qr-glyph" aria-hidden="true" /><span>{l.name}</span><span className="tiny">LIVE · real money</span>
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
  function found(qr: string) {
    if (got) return;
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
      <FlowBar step={1} onClose={onClose} />
      <div className="tap-zone">
        <div className={`tap-rings ${got ? "got" : ""}`} aria-hidden="true">
          <span /><span /><span />
          <div className="tap-phone">{got ? <svg viewBox="0 0 48 48" className="vf-tick ink"><path d="M13 25 L21 33 L36 16" /></svg> : <NfcGlyph />}</div>
        </div>
        <h2 className="display d-md" aria-live="polite">{got ? label(got) : t(lang, "holdNear")}</h2>
        <p className="small muted" style={{ maxWidth: "30ch", textAlign: "center" }}>
          {nfc === "on" ? "NFC is on. Hold the top of your phone near the shop's tag."
            : nfc === "error" ? "Couldn't start NFC. Check it's switched on, or use a demo tag."
            : "This browser has no NFC. Use a demo tag below. The tag carries the same payment link as the QR, and gets the same check."}
        </p>
      </div>
      <div className="tray light">
        <p className="eyebrow">Demo NFC tags</p>
        <div className="tray-scroll">
          {live.map((l) => (
            <button key={l.qr} className="qr-pill live" onClick={() => found(l.qr)}>
              <span className="nfc-dot" aria-hidden="true"><NfcGlyph /></span><span>{l.name}</span><span className="tiny">LIVE · real money</span>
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
      <FlowBar step={2} onClose={onBack} />
      <div className="screen">
        <div className="payee-chip rise" style={{ ["--d" as any]: 0 }}>
          <div className="avatar-lg">{name[0]}</div>
          <div style={{ minWidth: 0 }}><p className="eyebrow">Paying</p><p style={{ fontWeight: 600 }}>{name}</p><p className="mono faint">{pa}</p></div>
        </div>
        <label className="amount-block rise" style={{ ["--d" as any]: 1 }}>
          <span className="eyebrow">{t(lang, "howMuch")}</span>
          <div className="amount-row"><span>₹</span>
            <input className="amount-input num" inputMode="decimal" value={amt} placeholder="0" readOnly={!!fixed}
              onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, ""))} aria-label="Amount in rupees" /></div>
          {fixed && <span className="tiny faint">Amount set by the QR. We'll check it against what you meant.</span>}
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
        <p className="tiny faint" style={{ textAlign: "center" }}>Both are optional, and help us catch a wrong amount or wrong shop.</p>
      </div>
    </div>
  );
}

// ---------- Layer 3: Verification ----------
const LAYERS = ["Reading the QR", "Finding who vouches for this payee", "Checking this place", "Checking your situation", "Sealing the result"];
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
      <FlowBar step={3} onClose={onBack} />
      <div className="verify">
        <div className={`verify-orb ${step >= LAYERS.length ? "sealed" : ""}`} aria-hidden="true">
          <svg viewBox="0 0 120 120"><path className="draw" d="M60 10 L102 25 V57 C102 84 83 102 60 110 C37 102 18 84 18 57 V25 Z" /></svg>
          <Mark size={40} />
        </div>
        <h2 className="display d-md" aria-live="polite">{err ? "Couldn't check" : t(lang, "verifying")}</h2>
        <p className="mono faint">{pa}</p>
        <ol className="layers">
          {LAYERS.map((l, i) => (
            <li key={l} className={i < step ? "done" : i === step && !err ? "now" : ""}>
              <span className="dot" aria-hidden="true" /><span>{l}</span>
            </li>
          ))}
        </ol>
        {err && <><p className="notice bad" role="alert">{err}</p><button className="btn" onClick={onBack}>Go back</button></>}
      </div>
    </div>
  );
}

// ---------- Layer 4: Hand-off to the UPI app ----------
export function HandoffStage({ lang, p, auto, onOutcome }: {
  lang: Lang; p: { payment_id: string; upi_deeplink: string; envelope: any }; auto?: string; onOutcome: (kind: string, upi?: UpiReply, utr?: string) => void;
}) {
  const e = p.envelope;
  const link = p.upi_deeplink;
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const left = useRef(false);  // this screen already handed over: never report twice
  // A gateway result (Sandbox UPI, or a PSP webhook) can arrive while the payer is in the UPI app: show the receipt at once.
  useEffect(() => {
    if (auto) return;
    const id = setInterval(() => {
      if (left.current || document.visibilityState !== "visible") return;
      call<{ events: { type: string }[] }>(`/payments/${p.payment_id}`)  // a final result only: "pending" keeps waiting here
        .then((d) => { if (d.events.some((ev) => ev.type !== "pending") && !left.current) go("gateway"); }).catch(() => {});
    }, 2000);
    return () => clearInterval(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const id = setTimeout(() => {
      setReady(true);
      if (auto) return go(auto);
      if (/Android/i.test(navigator.userAgent)) openUpi(); // real phone: the system shows its UPI app chooser
    }, calm() ? 0 : 1100);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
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
    opened.current = true;
    if (!(forResult && canPayForResult())) { location.href = link; return; }
    setUpiErr("");
    payForResult(link).then((r) => go(r.status, r))
      .catch((e) => setUpiErr(String(e?.message ?? e).includes("NO_UPI_APP") ? "No UPI app found on this phone." : String(e?.message ?? e)));
  }
  const utrOk = !utr || UTR.test(utr);
  const [copied, setCopied] = useState("");
  function copy(v: string) { opened.current = true; navigator.clipboard?.writeText(v).then(() => setCopied(v)).catch(() => setCopied("")); }

  return (
    <div className="stage stage-in">
      <FlowBar step={4} onClose={() => go("cancel")} />
      <div className="handoff">
        <div className="bridge" aria-hidden="true">
          <div className="node"><Mark size={44} /><span className="tiny">Checked</span></div>
          <div className="wire"><span className="pulse" /></div>
          <div className="node upi"><span className="upi-mark">UPI</span><span className="tiny">Your app</span></div>
        </div>
        <h2 className="display d-md">{t(lang, "opening")}</h2>
        <p className="display d-lg num">{rupees(e.amount_paise)}</p>
        <p className="muted">to {e.payee.display_name ?? e.payee.vpa}</p>
        <div className="lock-row"><span>{Icons.shield}</span>Amount and payee are locked. You type your UPI PIN only inside your UPI app.</div>
      </div>
      <div className={`stage-foot ${ready ? "" : "hide"}`}>
        {isApp() && back ? <div className="sim-upi" role="group" aria-label="Did the payment go through?">
          <p className="eyebrow">Back from your UPI app · did the payment go through?</p>
          <label className="tiny faint">UPI reference ID (UTR), 12 digits, from your UPI app's screen (paid or failed) · optional
            <input className="input mono" inputMode="numeric" maxLength={12} value={utr} placeholder="e.g. 433812345678"
              onChange={(ev) => setUtr(ev.target.value.replace(/\D/g, ""))} aria-invalid={!utrOk} /></label>
          {!utrOk && <p className="tiny" role="alert">The UTR has 12 digits.</p>}
          <div className="row">
            <button className="btn ink grow" disabled={busy || !utrOk} onClick={() => go("success", undefined, utr || undefined)}>Yes, paid</button>
            <button className="btn grow" disabled={busy || !utrOk} onClick={() => go("failure", undefined, utr || undefined)}>It failed</button>
            <button className="btn grow" disabled={busy} onClick={() => go("cancel")}>I didn't pay</button>
          </div>
          <p className="tiny faint">Payment failed? Your bank or UPI app declined it, not this check. Try another way:</p>
          <button className="btn block" disabled={busy} onClick={() => { opened.current = true; setBack(false);
            openWithChooser(link).catch(() => { location.href = link; }); }}>Pay with another UPI app</button>
          <details className="manual-pay">
            <summary>Pay by typing the UPI ID (works in every UPI app)</summary>
            <ol className="tiny">
              <li>Copy the UPI ID: <b className="mono">{e.payee.vpa}</b> <button className="btn ghost sm" onClick={() => copy(e.payee.vpa)}>{copied === e.payee.vpa ? "Copied" : "Copy"}</button></li>
              <li>Open any UPI app → <b>Pay to UPI ID</b> → paste it. Your UPI app shows the bank account holder's name, which can differ from the shop name.</li>
              <li>Pay exactly <b>{rupees(e.amount_paise)}</b>, then come back here and tap <b>Yes, paid</b>.</li>
            </ol>
          </details>
        </div> : <>
        <a className="btn ink lg block" href={link} onClick={(ev) => { opened.current = true; if (forResult && canPayForResult()) { ev.preventDefault(); openUpi(); } }}>Open UPI app</a>
        {upiErr && <p className="notice bad" role="alert">{upiErr}</p>}
        {!isApp() && <a className="btn block" href={`#/sandbox?pay=${encodeURIComponent(link)}`} target="_blank" rel="opener"
          onClick={() => { opened.current = true; }}>Pay with Sandbox UPI (demo money)</a>}
        <div className="sim-upi">
          <p className="eyebrow">{isApp() ? "Back from your UPI app? Tap what happened:" : "Simulated UPI app · what happened?"}</p>
          <div className="row">
            <button className="btn grow" disabled={busy} onClick={() => go("success")}>Paid</button>
            <button className="btn grow" disabled={busy} onClick={() => go("pending")}>Pending</button>
            <button className="btn grow" disabled={busy} onClick={() => go("failure")}>Failed</button>
          </div>
        </div></>}
      </div>
    </div>
  );
}
