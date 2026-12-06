// Sandbox UPI: a demo UPI app with a pretend bank account. It opens upi://pay links like any UPI app, but no real
// bank or money is involved and it never asks for a real UPI PIN. Its result reaches Guided Trust as a signed gateway event.
import { useEffect, useState } from "react";
import { apiUrl, isApp } from "../../lib/api";
import { rupees, when } from "../../lib/format";
import { finishSandbox } from "../../lib/upi";
import { Segmented, toast } from "../../ui/kit";
import "./sandbox.css";

const KEY = "sbx.token";
interface Txn { id: string; payee_vpa: string; payee_name: string; amount_paise: number; status: string; reason: string | null; utr: string; payment_id: string | null; at: string }
interface Account { vpa: string; name: string; bank: string; account: string; balance_paise: number; locked: boolean; txns: Txn[] }
interface Link { pa: string; pn: string; am: string; tr: string }
type Outcome = "success" | "failure" | "pending";

async function sbx<T>(path: string, body?: unknown): Promise<T> {
  // Same cold-start rule as lib/api call(): a sleeping server answers 503 with a non-JSON page and never ran the request.
  const deadline = Date.now() + 90_000;
  let r: Response;
  for (;;) {
    r = await fetch(apiUrl("/sandbox" + path), {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", "X-Sandbox-Token": localStorage.getItem(KEY) ?? "" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch(() => { throw new Error("Can't reach the server. Check the Wi-Fi and the server address in Guided Trust → Profile."); });
    if (r.status !== 503 || (r.headers.get("content-type") ?? "").includes("json") || Date.now() > deadline) break;
    await new Promise((ok) => setTimeout(ok, 3000));
  }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) {
    // "PIN_LOCKED: too many…" → code PIN_LOCKED, message "Too many…" (the code drives the screen, the words are for people).
    const detail = String(d.error?.detail ?? "request failed"), code = detail.match(/^([A-Z_]+): /)?.[1];
    const msg = detail.replace(/^[A-Z_]+: /, "");
    throw Object.assign(new Error(msg.charAt(0).toUpperCase() + msg.slice(1)), { status: r.status, code });
  }
  return d;
}

/** upi://pay?pa=..&pn=..&am=..&tr=.. → its fields (null if it is not a pay link). */
export function readLink(uri: string | null): Link | null {
  if (!uri || !/^upi:\/\/pay\?/i.test(uri)) return null;
  const q = new URLSearchParams(uri.slice(uri.indexOf("?") + 1));
  const pa = (q.get("pa") ?? "").trim();
  return pa ? { pa, pn: q.get("pn") ?? "", am: q.get("am") ?? "", tr: q.get("tr") ?? "" } : null;
}

export default function SandboxApp({ uri }: { uri: string | null }) {
  const [acct, setAcct] = useState<Account | null | undefined>(undefined);
  const [err, setErr] = useState("");
  const [link, setLink] = useState<Link | null>(readLink(uri));
  const fromLink = !!readLink(uri);
  const load = () => (localStorage.getItem(KEY) ? sbx<Account>("/me").then(setAcct) : Promise.resolve(setAcct(null)))
    .catch((e) => { if (e.status === 401) { localStorage.removeItem(KEY); setAcct(null); } else setErr(e.message); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="phone-stage solo">
      <div className="phone">
        <div className="phone-screen sbx">
          <div className="sbx-flag" role="note">SANDBOX · demo money only · not a real UPI app</div>
          {err && <p className="notice bad" role="alert" style={{ margin: 16 }}>{err} <button className="btn sm" onClick={() => { setErr(""); load(); }}>Retry</button></p>}
          {acct === undefined && !err ? <p className="empty" style={{ padding: 24 }}>Opening Sandbox UPI…</p>
            : acct === null ? <Setup onDone={(a) => setAcct(a)} />
            : acct && link ? <Pay acct={acct} link={link} fromLink={fromLink} onBack={() => { setLink(null); load(); }}
                                  onPaid={(a) => setAcct({ ...acct, balance_paise: a })} onLocked={() => setAcct({ ...acct, locked: true })} />
            : acct && <Home acct={acct} onPay={setLink} onChange={setAcct} />}
        </div>
      </div>
    </div>
  );
}

function Setup({ onDone }: { onDone: (a: Account) => void }) {
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [pin2, setPin2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ok = name.trim().length >= 2 && /^\d{4}(\d{2})?$/.test(pin) && pin === pin2;
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const a = await sbx<Account & { token: string }>("/accounts", { name: name.trim(), pin });
      localStorage.setItem(KEY, a.token); onDone(a);
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <form className="screen stage-in" onSubmit={go}>
      <div className="sbx-logo" aria-hidden="true">S</div>
      <h1 className="display d-md">Set up Sandbox UPI</h1>
      <p className="muted">You get a pretend bank account with <b>₹10,000 of demo money</b> and a sandbox UPI ID. Payments made here
        are shown to Guided Trust like a real payment gateway would report them.</p>
      <label className="field">Your name
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoComplete="off" placeholder="e.g. Asha" /></label>
      <label className="field">Make up a demo PIN (4 or 6 digits)
        <input className="input mono" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} /></label>
      <label className="field">Type the demo PIN again
        <input className="input mono" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={pin2}
          onChange={(e) => setPin2(e.target.value.replace(/\D/g, ""))} aria-invalid={!!pin2 && pin !== pin2} /></label>
      {pin2 && pin !== pin2 && <p className="field-err" role="alert">The two PINs are different.</p>}
      <p className="notice warn">Never use your real UPI PIN here. This is a demo app: pick a new number.</p>
      {err && <p className="notice bad" role="alert">{err}</p>}
      <button className="btn ink lg block" disabled={!ok || busy}>{busy ? "Creating…" : "Create sandbox account"}</button>
    </form>
  );
}

function Home({ acct, onPay, onChange }: { acct: Account; onPay: (l: Link) => void; onChange: (a: Account) => void }) {
  const [show, setShow] = useState(false);
  const [vpa, setVpa] = useState("");
  const [amt, setAmt] = useState("");
  const vpaOk = /^[a-z0-9._-]{2,256}@[a-z][a-z0-9.-]{1,63}$/i.test(vpa.trim());
  const amtOk = /^\d{1,6}(\.\d{1,2})?$/.test(amt) && Number(amt) > 0;
  return (
    <div className="screen stage-in">
      <div className="sbx-card">
        <p className="tiny">{acct.bank} · {acct.account}</p>
        <p className="tiny">Demo balance</p>
        <p className="display d-lg num">{show ? rupees(acct.balance_paise) : "₹ • • • •"}</p>
        <div className="row between">
          <span className="mono small">{acct.vpa}</span>
          <button className="btn sm" onClick={() => setShow(!show)}>{show ? "Hide" : "Check balance"}</button>
        </div>
      </div>
      <form className="card tight stack" onSubmit={(e) => { e.preventDefault(); if (vpaOk && amtOk) onPay({ pa: vpa.trim(), pn: "", am: Number(amt).toFixed(2), tr: "" }); }}>
        <h3 className="section-title">Pay to a UPI ID</h3>
        <input className="input mono" value={vpa} onChange={(e) => setVpa(e.target.value)} placeholder="name@okaxis" autoCapitalize="off" autoComplete="off" aria-label="UPI ID" />
        <input className="input num" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^\d.]/g, ""))} placeholder="Amount in ₹" inputMode="decimal" aria-label="Amount" />
        <button className="btn ink" disabled={!vpaOk || !amtOk}>Continue</button>
        <p className="tiny faint">Paying from Guided Trust? Check the payee there first: it opens this app with the payee and amount filled in.</p>
      </form>
      <div className="stack" style={{ gap: 8 }}>
        <div className="row between"><h3 className="section-title">History</h3>
          <button className="btn ghost sm" onClick={() => sbx<Account>("/topup", { amount_paise: 5_000_00 }).then(onChange).catch((e) => toast(e.message))}>Add ₹5,000 demo money</button></div>
        {acct.txns.length === 0 ? <p className="empty">No payments yet.</p> : acct.txns.map((t) => (
          <div key={t.id} className="shop">
            <div className={`ic sbx-${t.status}`}>{t.status === "success" ? "✓" : t.status === "failed" ? "✕" : "…"}</div>
            <div style={{ minWidth: 0 }}><div style={{ fontWeight: 600 }}>{t.payee_name}</div>
              <div className="tiny faint">{when(t.at)} · UTR {t.utr}{t.payment_id ? " · Guided Trust" : ""}</div></div>
            <div className="num" style={{ fontWeight: 600 }}>−{rupees(t.amount_paise)}</div>
          </div>
        ))}
      </div>
      <p className="tiny faint">{acct.name} · Sandbox UPI. Demo money only; nothing here touches a real bank.</p>
    </div>
  );
}

function Pay({ acct, link, fromLink, onBack, onPaid, onLocked }: { acct: Account; link: Link; fromLink: boolean; onBack: () => void; onPaid: (bal: number) => void; onLocked: () => void }) {
  const [am, setAm] = useState(link.am);
  const [pin, setPin] = useState("");
  const [outcome, setOutcome] = useState<Outcome>("success");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState<{ txn: Txn; response: string } | null>(null);
  const amOk = /^\d{1,6}(\.\d{1,2})?$/.test(am) && Number(am) > 0;
  const name = link.pn || link.pa;

  async function pay(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr("");
    try {
      const r = await sbx<{ txn: Txn; response: string; balance_paise: number }>("/pay",
        { pa: link.pa, pn: link.pn, am: Number(am).toFixed(2), tr: link.tr, pin, outcome });
      setDone(r); onPaid(r.balance_paise);
    } catch (x: any) { setErr(x.message); setPin(""); if (x.code === "PIN_LOCKED") onLocked(); } finally { setBusy(false); }
  }
  // Back to the app that opened this link, with the standard UPI reply (or "cancelled": no reply).
  function leave(response: string, status: string) {
    if (fromLink && isApp()) return finishSandbox(response, status);
    if (fromLink && window.opener) return window.close();
    onBack();
  }

  if (done) {
    const t = done.txn;
    const ok = t.status === "success";
    return (
      <div className="screen stage-in sbx-result">
        <div className={`sbx-tick sbx-${t.status}`} aria-hidden="true">{ok ? "✓" : t.status === "failed" ? "✕" : "…"}</div>
        <h1 className="display d-md">{ok ? "Payment successful" : t.status === "failed" ? "Payment failed" : "Payment pending"}</h1>
        <p className="display d-lg num">{rupees(t.amount_paise)}</p>
        <p className="muted">to {t.payee_name}<br /><span className="mono small">{t.payee_vpa}</span></p>
        {t.reason && <p className="notice warn">{t.reason}</p>}
        <dl className="sbx-dl">
          <dt>UPI reference (UTR)</dt><dd className="mono">{t.utr}</dd>
          <dt>From</dt><dd className="mono">{acct.vpa}</dd>
          <dt>Guided Trust</dt><dd>{t.payment_id ? "Result sent through the payment gateway" : "Not a Guided Trust payment"}</dd>
        </dl>
        <p className="tiny faint">SANDBOX · no real money moved.</p>
        <button className="btn ink lg block" onClick={() => leave(done.response, t.status)}>{fromLink ? "Done · back to Guided Trust" : "Done"}</button>
      </div>
    );
  }

  return (
    <form className="screen stage-in" onSubmit={pay}>
      <p className="eyebrow">Paying</p>
      <div className="row" style={{ gap: 12 }}>
        <div className="sbx-logo sm" aria-hidden="true">{name[0]?.toUpperCase()}</div>
        <div style={{ minWidth: 0 }}><p style={{ fontWeight: 600 }}>{name}</p><p className="mono tiny faint">{link.pa}</p></div>
      </div>
      {link.am ? <p className="display d-lg num">{rupees(Math.round(Number(link.am) * 100))}</p>
        : <label className="field">Amount in ₹<input className="input num" value={am} inputMode="decimal" onChange={(e) => setAm(e.target.value.replace(/[^\d.]/g, ""))} /></label>}
      {link.am && <p className="tiny faint">Amount set by the app that sent you here; it can't be changed.</p>}
      <div className="card tight stack">
        <h3 className="section-title">Pretend bank's answer (demo)</h3>
        <Segmented label="Bank answer" value={outcome} onChange={setOutcome}
          options={[["success", "Approve"], ["failure", "Decline"], ["pending", "Delay"]]} />
      </div>
      <label className="field">Enter your demo PIN · from {acct.bank} {acct.account}
        <input className="input mono sbx-pin" type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={pin} autoFocus
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} disabled={acct.locked} /></label>
      <p className="tiny faint">The demo PIN you made up for Sandbox UPI, never your real UPI PIN.</p>
      {acct.locked ? <p className="notice bad" role="alert">Locked after 3 wrong PINs.{" "}
        <button type="button" className="btn sm" onClick={() => { localStorage.removeItem(KEY); location.reload(); }}>Set up again</button></p>
        : err && <p className="notice bad" role="alert">{err}</p>}
      <button className="btn ink lg block" disabled={busy || !amOk || !/^\d{4}(\d{2})?$/.test(pin) || acct.locked}>
        {busy ? "Paying…" : `Pay ${amOk ? rupees(Math.round(Number(am) * 100)) : ""}`}</button>
      <button type="button" className="btn block" disabled={busy} onClick={() => leave("", "cancelled")}>Cancel</button>
    </form>
  );
}
