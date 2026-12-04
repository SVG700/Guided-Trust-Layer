import { useEffect, useState } from "react";
import type { Lang, Me } from "../../lib/api";
import { ago, rupees } from "../../lib/format";
import { Icons } from "../../ui/Shell";
import { Sheet, Tag } from "../../ui/kit";
import { t } from "./i18n";
import { activity } from "./Tabs";

// Demo money data. In a real build the balance comes from the bank via the UPI app (needs UPI PIN) or the Account Aggregator.
const DEMO = { balance_paise: 2458040, account: "Demo Bank ••4821" };

const UPI_ID = /^[A-Za-z0-9._-]{2,256}@[A-Za-z0-9]{2,64}$/;  // same rule as the server's parser

export default function HomeTab({ me, lang, onScan, onTap, onPayId, onOpen, onAll }: {
  me: Me | null; lang: Lang; onScan: () => void; onTap: () => void; onPayId: (id: string) => void; onOpen: (paymentId: string) => void; onAll: () => void;
}) {
  const [id, setId] = useState("");
  const [idErr, setIdErr] = useState("");
  const items = activity();
  const [sheet, setSheet] = useState(false);
  const today = new Date();
  const days = [...Array(7)].map((_, i) => { const d = new Date(today); d.setDate(d.getDate() - 6 + i); return d.toDateString(); });
  const perDay = days.map((d) => items.filter((a) => new Date(a.at).toDateString() === d).length);
  const warned = items.filter((a) => a.state === "CAUTION" || a.state === "STOP_ADVISED").length;
  const recent = items.filter((a) => a.payment_id).slice(0, 3);

  return (
    <div className="screen home">
      <div className="greeting rise" style={{ ["--d" as any]: 0 }}>
        <h1 className="display d-lg">{me ? `Hello, ${me.display_name.split(" ")[0]}` : t(lang, "hello")}</h1>
        <p className="small faint">{today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</p>
      </div>

      <form className="upi-search rise" style={{ ["--d" as any]: 1 }} role="search" noValidate
            onSubmit={(e) => { e.preventDefault(); const v = id.trim().toLowerCase();
              if (UPI_ID.test(v)) { setIdErr(""); onPayId(v); } else setIdErr("Enter a UPI ID like name@okaxis"); }}>
        <label className="upi-field">
          <span className="sr-only">Pay to a UPI ID</span>
          <span className="at" aria-hidden="true">@</span>
          <input value={id} onChange={(e) => { setId(e.target.value); setIdErr(""); }} placeholder="Pay to UPI ID, e.g. name@okaxis"
                 inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
                 aria-invalid={!!idErr} aria-describedby={idErr ? "upi-id-err" : undefined} />
          <button className="btn ink sm" disabled={!id.trim()}>Check</button>
        </label>
        {idErr && <p id="upi-id-err" className="small field-err" role="alert">{idErr}</p>}
      </form>

      <div className="hero-grid rise" style={{ ["--d" as any]: 2 }}>
        <button className="hero-tile scan" onClick={onScan}>
          <span className="scan-glyph" aria-hidden="true"><i /><i /><i /><i /><b /></span>
          <span className="hero-label">{t(lang, "scanPay")}</span>
          <span className="tiny">Checked before you pay</span>
        </button>
        <button className="hero-tile tap" onClick={onTap}>
          <span className="tap-glyph" aria-hidden="true"><span /><span /><span /></span>
          <span className="hero-label">{t(lang, "tapPay")}</span>
          <span className="tiny faint">NFC tag</span>
        </button>
      </div>

      <button className="balance-row rise" style={{ ["--d" as any]: 3 }} onClick={() => setSheet(true)}>
        <span><span className="small muted">{t(lang, "balance")}</span><span className="masked num">₹ ••••••</span></span>
        <span className="small faint">Tap to check</span>
      </button>

      <section className="card tight rise" style={{ ["--d" as any]: 4 }}>
        <div className="section-head"><h3>Protected this week</h3><p className="small faint">{items.length} checks · {warned} warnings</p></div>
        <div className="mini-bars" role="img" aria-label={`Checks per day: ${perDay.join(", ")}`}>
          {perDay.map((n, i) => (
            <div key={i} className={`mb ${i === 6 ? "hi" : ""}`}>
              <span style={{ height: `${Math.max(6, (n / Math.max(1, ...perDay)) * 100)}%`, ["--i" as any]: i }} />
              <em>{new Date(days[i]).toLocaleDateString("en-IN", { weekday: "narrow" })}</em>
            </div>
          ))}
        </div>
      </section>

      <section className="stack rise" style={{ ["--d" as any]: 5, gap: 8 }}>
        <div className="row between"><h3 className="section-title">{t(lang, "recent")}</h3>{items.length > 0 && <button className="btn ghost sm" onClick={onAll}>View all</button>}</div>
        {!recent.length && <p className="tiny faint">Your payment envelopes will appear here.</p>}
        {recent.map((a) => (
          <button key={a.check_id} className="tx" onClick={() => onOpen(a.payment_id!)}>
            <div className={`tx-ic s-${a.state}`}>{a.name[0]}</div>
            <div style={{ minWidth: 0 }}><div className="tx-name">{a.name}</div><div className="tiny faint">{ago(a.at)}</div></div>
            <div style={{ textAlign: "right" }}><div className="num" style={{ fontWeight: 600 }}>{rupees(a.amount)}</div><Tag value={a.state} /></div>
          </button>
        ))}
      </section>

      <p className="tip rise" style={{ ["--d" as any]: 6 }}>{Icons.shield}{t(lang, "neverShare")}</p>

      <Sheet open={sheet} onClose={() => setSheet(false)} title={t(lang, "balance")}><Balance /></Sheet>
    </div>
  );
}

function Balance() {
  const [state, setState] = useState<"ask" | "wait" | "shown">("ask");
  const [n, setN] = useState(0);
  useEffect(() => {
    if (state !== "shown") return;
    const start = performance.now(), dur = 700;
    let raf = 0;
    const step = (now: number) => { const k = Math.min(1, (now - start) / dur); setN(Math.round(DEMO.balance_paise * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [state]);
  if (state === "shown") return (
    <div className="stack" style={{ textAlign: "center" }}>
      <p className="display d-xl num">₹{(n / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
      <p className="muted">{DEMO.account} · demo</p>
      <p className="tiny faint">Shown once. We don't store your balance.</p>
    </div>
  );
  return (
    <div className="stack-lg">
      <p className="muted">Your bank shows your balance after you enter your UPI PIN in your UPI app. We never see your PIN.</p>
      <button className="btn ink lg block" disabled={state === "wait"} onClick={() => { setState("wait"); setTimeout(() => setState("shown"), 900); }}>
        {state === "wait" ? "Waiting for your bank…" : "Check in UPI app (simulated)"}</button>
    </div>
  );
}
