// Stage view for the projector: the payer phone beside the bank, shop owner and issuer consoles, all live on one
// backend, so one action (a swapped sticker, a revoked shop, a bank risk flag) visibly reaches every screen.
import { useRef, useState } from "react";
import { SCENARIOS } from "./apps/customer/scenarios";
import { apiUrl } from "./lib/api";
import { Mark, Toaster, toast } from "./ui/kit";

const PANES = [
  { key: "bank", tab: "Bank", title: "Bank trust desk", src: "/?pane=bank#/bank" },
  { key: "merchant", tab: "Shop owner", title: "Campus Car Park (owner)", src: "/?pane=merchant#/merchant" },
  { key: "issuer", tab: "Issuer", title: "Beeri Market Traders' Assn. (vouches for Anna's Tiffin)", src: "/?pane=issuer#/issuer" },
];
const LOOPS: [number, string][] = [[1, "Verified shop"], [2, "Swapped sticker"], [21, "Mule account"], [10, "Coached senior (ಕನ್ನಡ)"], [4, "Revoked shop"]];

export default function Stage() {
  const phone = useRef<HTMLIFrameElement>(null);
  const [n, setN] = useState(1);
  const [side, setSide] = useState(0);
  // Undo the live moments (bank risk flags, a revoked shop) so the next run starts clean. Uses the bank pane's sign-in.
  async function reset() {
    const r = await fetch(apiUrl("/bank/demo-reset"), { method: "POST", headers: { Authorization: `Bearer ${sessionStorage.getItem("gtl.token.bank")}` } });
    const d = r.ok ? await r.json() : null;
    toast(d ? `Demo reset: ${d.cleared_flags} risk flag(s) cleared, ${d.reissued.length} shop(s) re-issued` : "Reset failed: is the bank pane signed in?");
    if (d) play(n);
  }
  const play = (k: number) => { setN(k); phone.current?.contentWindow?.postMessage({ type: "gtl.play", n: k }, location.origin); };
  return (
    <div className="stage-view">
      <header className="stage-bar">
        <div className="row"><Mark size={26} /><b>Guided Trust Layer</b><span className="tag plain">live demo · simulated money</span></div>
        <div className="row wrap" role="group" aria-label="Demo moments">
          {LOOPS.map(([k, l]) => <button key={k} className={`btn sm ${n === k ? "ink" : ""}`} onClick={() => play(k)}>{l}</button>)}
          <select className="input sm" aria-label="All scenarios" value={n} onChange={(e) => play(Number(e.target.value))}>
            {SCENARIOS.map((s) => <option key={s.n} value={s.n}>{s.n}. {s.title}</option>)}
          </select>
          <button className="btn sm ghost" onClick={reset} title="Clear risk flags and re-issue revoked shops">Reset demo</button>
        </div>
      </header>
      <div className="stage-grid">
        <section className="stage-phone"><iframe ref={phone} title="Payer app" src="/?pane=payer#/" /></section>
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
