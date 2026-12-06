// Stage view for the projector: the payer phone beside the bank, shop owner and issuer consoles, all live on one
// backend, so one action (a swapped sticker, a revoked shop, a bank risk flag) visibly reaches every screen.
import { useRef, useState } from "react";
import { CHAPTERS, SCENARIOS } from "./apps/customer/scenarios";
import { apiUrl } from "./lib/api";
import { Mark, Toaster, toast } from "./ui/kit";

const PANES = [
  { key: "bank", tab: "Bank", title: "Bank trust desk", src: "/?pane=bank#/bank" },
  { key: "merchant", tab: "Shop owner", title: "Campus Car Park (owner)", src: "/?pane=merchant#/merchant" },
  { key: "contact", tab: "Trusted person", title: "Ravi, Asha's brother: the only one who can release her call lock", src: "/?pane=ravi#/" },
  { key: "issuer", tab: "Issuer", title: "Beeri Market Traders' Assn. (vouches for Anna's Tiffin)", src: "/?pane=issuer#/issuer" },
];
const LOOPS: [number, string][] = [[1, "Verified shop"], [2, "Swapped sticker"], [21, "Mule account"], [22, "'CBI' video call: lock"], [10, "Coached senior (ಕನ್ನಡ)"], [4, "Revoked shop"]];
// What the audience should look at for each headline moment, and which side pane shows it (0 shop owner, 1 trusted person, 2 issuer).
const CUE: Record<number, [string, number?]> = {
  1: ["Payer: VERIFIED, and the name of the association that vouches for this shop. Try it: Issuer → Anna's Tiffin → Revoke, then run it again.", 2],
  2: ["Payer: CAUTION, this QR is not registered at this counter. Shop owner: warned in the same minute.", 0],
  21: ["Payer: NOT CONFIRMED, nobody knows this UPI ID. Now Bank → Intelligence → Push, and run it again: STOP before the PIN."],
  10: ["Payer: Kannada screen and voice. ₹25,000 to a new payee during a call: a 30-second pause that says hang up first. Pay while still on the call and it locks.", 1],
  22: ["Payer: STOP, locked. Tap 'I have hung up'. Trusted person: Ravi approves with his fingerprint (passkey), then reads Asha a 4-digit code on a call. She types it: her account is free again and the blocked payment is cancelled.", 1],
  23: ["'Hang up and pay now', ₹8,000: the call ended 2 minutes ago, so a pause. Under ₹10,000 it never locks.", 1],
  24: ["The caller asks Asha to share her screen: a new account, ₹25,000, screen shared on a live call. Locked until Ravi decides.", 1],
  4: ["Payer: STOP ADVISED. Its issuer withdrew this shop, so every payment app sees it on the next scan.", 2],
  13: ["Shop owner: the plate alert lands within seconds.", 0],
  14: ["Shop owner → Money in → check the screenshot's amount: no credit found.", 0],
};

export default function Stage() {
  const phone = useRef<HTMLIFrameElement>(null);
  // Nothing plays until a moment is picked, so the cue never describes a screen the phone is not showing.
  const [n, setN] = useState<number | null>(null);
  const [side, setSide] = useState(0);
  // Undo the live moments (bank risk flags, a revoked shop) so the next run starts clean. Uses the bank pane's sign-in.
  async function reset() {
    const d = await fetch(apiUrl("/bank/demo-reset"), { method: "POST", headers: { Authorization: `Bearer ${sessionStorage.getItem("gtl.token.bank")}` } })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null);
    toast(d ? `Demo reset: ${d.cleared_flags} risk flag(s) cleared, ${d.closed_alerts} shop alert(s) closed, ${d.reissued.length} shop(s) re-issued` : "Reset failed: is the bank pane signed in?");
    if (d && n !== null) play(n);
  }
  const play = (k: number) => {
    setN(k); if (CUE[k]?.[1] !== undefined) setSide(CUE[k][1]!);
    phone.current?.contentWindow?.postMessage({ type: "gtl.play", n: k }, location.origin);
  };
  const expect = SCENARIOS.find((s) => s.n === n)?.expect;
  const cue = n === null ? "Pick a moment above, or any scenario from the list. The payer phone plays it; the bank, shop owner, trusted person and issuer react live."
    : CUE[n]?.[0] ?? (expect && `Payer should see: ${expect}.`);
  return (
    <div className="stage-view">
      <header className="stage-bar">
        <div className="row"><Mark size={26} /><b>Guided Trust Layer</b><span className="tag plain">live demo · simulated money</span></div>
        <div className="row wrap" role="group" aria-label="Demo moments">
          {LOOPS.map(([k, l]) => <button key={k} className={`btn sm ${n === k ? "ink" : ""}`} onClick={() => play(k)}>{l}</button>)}
          <select className="input sm" aria-label="All scenarios" value={n ?? ""} onChange={(e) => play(Number(e.target.value))}>
            {n === null && <option value="" disabled>All {SCENARIOS.length} scenarios…</option>}
            {CHAPTERS.map(([name, ns]) => <optgroup key={name} label={name}>{ns.map((k) => SCENARIOS.find((s) => s.n === k)!).map((s) =>
              <option key={s.n} value={s.n}>{s.n}. {s.title}</option>)}</optgroup>)}
          </select>
          <button className="btn sm ghost" onClick={reset} title="Clear risk flags and re-issue revoked shops">Reset demo</button>
        </div>
      </header>
      <p className="stage-cue" aria-live="polite">{n !== null && <b>{n}</b>}{cue}</p>
      <div className="stage-grid">
        <section className="stage-phone"><iframe ref={phone} title="Payer app" src="/?pane=payer#/" allow="autoplay" /></section>
        <section className="stage-main"><p className="stage-label">{PANES[0].title}</p><iframe title={PANES[0].title} src={PANES[0].src} /></section>
        <section className="stage-side">
          <div className="row between">
            <div className="row" role="tablist">{PANES.slice(1).map((p, i) => (
              <button key={p.key} role="tab" aria-selected={side === i} className={`btn sm ${side === i ? "ink" : "ghost"}`} onClick={() => setSide(i)}>{p.tab}</button>))}</div>
            <span className="stage-label">{PANES[side + 1].title}</span>
          </div>
          {PANES.slice(1).map((p, i) => <iframe key={p.key} title={p.title} src={p.src} style={{ display: side === i ? "block" : "none" }} />)}
        </section>
      </div>
      <Toaster />
    </div>
  );
}

// Call lock only: Asha's phone and her trusted person Ravi's phone, side by side (#/lock-demo).
const LOCK_SCENES: [number, string, string][] = [
  [22, "'CBI officer' on WhatsApp video", "Locked. Tap 'I have hung up'. Ravi approves with his fingerprint, then reads Asha the 4-digit code he sees. She types it: her account is free again, the blocked payment is cancelled, and her phone returns to Home."],
  [24, "Screen shared on the call", "The caller asks Asha to share her screen. New account, ₹25,000, screen shared on a live call: locked, and the whole account holds until Ravi decides."],
  [10, "Coached senior (ಕನ್ನಡ)", "₹25,000 to a new account on a call: only a 30-second pause that says hang up first. Wait, then tap Pay while still on the call: now it locks."],
];
export function LockStage() {
  const phone = useRef<HTMLIFrameElement>(null);
  const [n, setN] = useState<number | null>(null);
  const play = (k: number) => { setN(k); phone.current?.contentWindow?.postMessage({ type: "gtl.play", n: k }, location.origin); };
  return (
    <div className="stage-view">
      <header className="stage-bar">
        <div className="row"><Mark size={26} /><b>Digital-arrest call lock</b><span className="tag plain">live · simulated money</span></div>
        <div className="row wrap" role="group" aria-label="Lock scenarios">
          {LOCK_SCENES.map(([k, l]) => <button key={k} className={`btn sm ${n === k ? "ink" : ""}`} onClick={() => play(k)}>{l}</button>)}
        </div>
      </header>
      <p className="stage-cue" aria-live="polite">{LOCK_SCENES.find(([k]) => k === n)?.[2] ?? "Pick a scenario above: Asha's phone plays it, and Ravi's phone gets the request."}</p>
      <div className="stage-grid lock-grid">
        <section className="stage-phone"><p className="stage-label">Asha's phone (payer)</p><iframe ref={phone} title="Asha's phone" src="/?pane=payer#/" allow="autoplay" /></section>
        <section className="stage-phone"><p className="stage-label">Ravi's phone (her trusted person)</p><iframe title="Ravi's phone" src="/?pane=ravi#/" allow="publickey-credentials-get *; publickey-credentials-create *" /></section>
      </div>
      <Toaster />
    </div>
  );
}
