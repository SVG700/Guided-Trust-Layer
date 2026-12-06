import { useEffect, useRef, useState, type FormEvent } from "react";
import { call, signed, type IssuerSummary, type Me, type OutletSummary } from "../../lib/api";
import { ago, rupees, when } from "../../lib/format";
import { DashShell, Icons } from "../../ui/Shell";
import { Card, ErrorNote, Segmented, Sheet, Stat, Tag, toast, TrustBadge, useLoad } from "../../ui/kit";
import "./merchant.css";

// Shapes from backend/app/routers/merchant.py
interface Credential { id: string; level: number; status: string; issuer: string; issued_at: string; expires_at: string;
  revoked_reason: string | null; plate: number | null }
interface Dest { vpa: string; status: string; shared: boolean; credential: Credential | null }
interface Report { id: string; reason: string; hour: string; status: string }
interface Plate { outlet: OutletSummary; status: "OK" | "ALERT"; reports_24h: number; open_reports: Report[];
  destinations: Dest[]; last_verified_scan: string | null }
interface Change { id: string; old_vpa: string; new_vpa: string; status: string; requested_at: string }
interface MeData { merchant: { id: string; display_name: string; category: string; status: string; gstin: string | null; udyam: string | null };
  issuer: IssuerSummary | null; plates: Plate[]; change_requests: Change[] }
interface Credit { payment_id: string; amount_paise: number; vpa: string; tr: string; psp_status: string; recon_status: string | null;
  utr: string | null; at: string }
interface Ledger { linked: boolean; account?: string; since?: string; expires_at?: string; refreshed_at?: string;
  today?: { total_paise: number; count: number; checked: number; by_app: Record<string, number> };
  credits?: { ref: string; at: string; amount_paise: number; app: string; payer: string; vpa: string; checked: boolean }[] }

type Page = "counter" | "money" | "account";
type Pending = { kind: "tamper"; report: Report; outlet: string } | { kind: "revalidate"; outlet: string; name: string };

const REASON: Record<string, string> = {
  QR_NOT_REGISTERED_HERE: "A customer scanned a QR at your counter that is not registered to your shop.",
};
const CRED_LABEL: Record<string, string> = { active: "Verified", stale: "Needs renewal", revoked: "Revoked", none: "Not verified" };

export default function MerchantApp({ me }: { me: Me }) {
  const [page, setPage] = useState<Page>("counter");
  const mine = useLoad(() => signed<MeData>("/merchant/me"), [], 4000);
  const credits = useLoad(() => signed<{ credits: Credit[] }>("/merchant/credits"), [], 8000);
  const ledger = useLoad(() => signed<Ledger>("/merchant/ledger"), [], 15000);
  const d = mine.data;
  const alerts = d?.plates.flatMap((p) => p.open_reports.map((r) => ({ r, p }))) ?? [];

  // Live demo: tell the owner the moment a new warning lands.
  const seen = useRef<number | null>(null);
  useEffect(() => {
    if (!d) return;
    if (seen.current !== null && alerts.length > seen.current) toast("New alert: a customer was warned at your counter");
    seen.current = alerts.length;
  }, [d, alerts.length]);

  const nav = [
    { key: "counter", label: "Counter", icon: Icons.plate, count: alerts.length },
    { key: "money", label: "Money in", icon: Icons.coin },
    { key: "account", label: "Account", icon: Icons.swap },
  ];
  const head: Record<Page, [string, string]> = {
    counter: ["Your counter", "Is every scan of your QR plate reaching your account?"],
    money: ["Money in", "Only payments your bank has confirmed. A screenshot is not proof."],
    account: ["Payment account", "Your issuer must approve any change before customers see it."],
  };

  return (
    <DashShell me={me} product="Shop owner" nav={nav} current={page} onNav={(k) => setPage(k as Page)}
      title={head[page][0]} subtitle={head[page][1]}
      actions={d && <span className="tiny faint" title="Data signed by the trust server">
        {d.sigOk ? "Signed data, verified" : d.sigOk === false ? "Signature check failed" : "Unsigned"}</span>}>
      <ErrorNote error={mine.error} />
      {!d ? !mine.error && <p className="empty">Loading your shop…</p>
        : page === "counter" ? <Plates d={d} alerts={alerts.length} credits={credits.data?.credits} ledger={ledger.data} onDone={mine.reload} />
        : page === "money" ? <div className="stack-lg"><Screenshot linked={!!ledger.data?.linked} />
            <BankLink l={ledger.data} error={ledger.error} reload={ledger.reload} />
            {ledger.data && !ledger.data.linked && <Credits list={credits.data?.credits} error={credits.error} />}</div>
        : <AccountChange d={d} onDone={mine.reload} />}
    </DashShell>
  );
}

/* ---------- Plates ---------- */
function Plates({ d, alerts, credits, ledger, onDone }:
  { d: MeData; alerts: number; credits?: Credit[]; ledger: Ledger | null; onDone: () => void }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const mine = credits?.filter((c) => c.psp_status === "success" && new Date(c.at).toDateString() === new Date().toDateString()) ?? [];
  // A linked bank account sees every UPI app, so its total is the same one Money in shows; else only payments checked through us.
  const today = ledger?.linked && ledger.today ? { paise: ledger.today.total_paise, n: ledger.today.count }
    : { paise: mine.reduce((s, c) => s + c.amount_paise, 0), n: mine.length };
  const lastScan = d.plates.map((p) => p.last_verified_scan).filter(Boolean).sort().at(-1) ?? null;
  return (
    <div className="stack-lg">
      <div className="m-hero">
        <Card dark className="m-status">
          <div className="row" style={{ gap: 20, alignItems: "flex-start" }}>
            <TrustBadge state={alerts ? "CAUTION" : "VERIFIED"} size={72} />
            <div className="stack" style={{ gap: 8 }}>
              <span className="eyebrow">{d.merchant.display_name}</span>
              <h2 className="display d-lg">{alerts ? "Customers were warned at your counter" : "Your counter is clear"}</h2>
              <p className="muted">{alerts
                ? "Someone may have stuck a different QR code over yours. Check the plate now."
                : "Every scan of your plate goes to your registered account."}</p>
            </div>
          </div>
        </Card>
        <Card className="m-stats">
          <Stat value={alerts} label="Open alerts" />
          <Stat value={rupees(today.paise)} label="Received today" hint={`${today.n} payment${today.n === 1 ? "" : "s"}`} />
          <Stat value={lastScan ? ago(lastScan) : "—"} label="Last verified scan" />
        </Card>
      </div>

      {/* Right under the status: the one thing the owner must act on. */}
      {alerts > 0 && <Alerts d={d} onDone={onDone} />}
      {d.plates.map((p) => (
        <Card key={p.outlet.id} title={<span className="row"><span>{p.outlet.names.en}</span><Tag value={p.status}>{p.status === "OK" ? "All good" : "Check plate"}</Tag></span>}
          action={<div className="row wrap">
            <button className="btn sm" onClick={() => setPending({ kind: "revalidate", outlet: p.outlet.id, name: p.outlet.names.en })}>Request revalidation</button>
          </div>}>
          <div className="grid-2">
            <dl className="kv">
              <dt>Business</dt><dd>{d.merchant.display_name}</dd>
              <dt>Outlet</dt><dd>{p.outlet.names.en}<div className="tiny faint">{p.outlet.address}</div></dd>
              <dt>Plate ID</dt><dd className="mono">{p.outlet.msid ?? "—"}</dd>
              <dt>Verified by</dt><dd>{d.issuer?.name ?? "—"}{d.issuer?.accredited && <span className="tiny faint"> · accredited</span>}</dd>
              <dt>Last verified scan</dt><dd>{p.last_verified_scan ? `${when(p.last_verified_scan)} (${ago(p.last_verified_scan)})` : "No verified scan yet"}</dd>
              <dt>Warnings, 24 h</dt><dd>{p.reports_24h}</dd>
            </dl>
            <div className="stack">
              {p.destinations.map((x) => <DestRow key={x.vpa} x={x} />)}
            </div>
          </div>
        </Card>
      ))}
      <ActionSheet pending={pending} onClose={() => setPending(null)} onDone={onDone} />
    </div>
  );
}

function DestRow({ x }: { x: Dest }) {
  const c = x.credential;
  const cs = c?.status ?? "none";
  return (
    <div className="m-dest">
      <div className="row between">
        <span className="eyebrow">Payment account{x.shared ? " · all outlets" : ""}</span>
        <Tag value={x.status === "active" ? cs : x.status}>{x.status === "active" ? CRED_LABEL[cs] ?? cs : x.status === "retired" ? "Replaced" : x.status}</Tag>
      </div>
      <div className="mono m-vpa">{x.vpa}</div>
      {c ? <dl className="kv small">
        <dt>Trust level</dt><dd>Level {c.level}</dd>
        <dt>Plate number</dt><dd>{c.plate ?? "—"}{c.plate && c.plate > 1 && <span className="tiny faint"> · replaces plate {c.plate - 1}</span>}</dd>
        <dt>Issued by</dt><dd>{c.issuer}</dd>
        <dt>Valid</dt><dd>{when(c.issued_at)} → {when(c.expires_at)}</dd>
        {c.revoked_reason && <><dt>Revoked</dt><dd>{c.revoked_reason}</dd></>}
      </dl> : <p className="small muted">No credential yet. Customers see this account as “not confirmed”.</p>}
    </div>
  );
}

/* ---------- Alerts ---------- */
function Alerts({ d, onDone }: { d: MeData; onDone: () => void }) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const list = d.plates.flatMap((p) => p.open_reports.map((r) => ({ r, p })));
  async function reviewed(r: Report) {
    setBusy(r.id);
    try { await call(`/merchant/reports/${r.id}`, { action: "reviewed" }); toast("Marked as reviewed"); onDone(); }
    catch (e) { toast((e as Error).message); }
    finally { setBusy(null); }
  }
  if (!list.length) return (
    <Card><div className="empty stack" style={{ justifyItems: "center" }}>
      <TrustBadge state="VERIFIED" size={56} />
      <p>No open alerts. If a customer is warned at your counter, it shows up here within seconds.</p>
    </div></Card>
  );
  return (
    <div className="stack">
      {list.slice(0, 3).map(({ r, p }) => (
        <Card key={r.id} className="m-alert">
          <div className="row between wrap" style={{ alignItems: "flex-start" }}>
            <div className="stack" style={{ gap: 6 }}>
              <div className="row"><Tag value="ALERT">Customer warned</Tag><span className="tiny faint">{p.outlet.names.en} · in the hour from {when(r.hour)}</span></div>
              <p>{REASON[r.reason] ?? r.reason}</p>
              <p className="small muted">Look at the QR plate at the counter. If a sticker covers it, remove it and report tampering.</p>
            </div>
            <div className="row wrap">
              <button className="btn sm" disabled={busy === r.id} onClick={() => reviewed(r)}>Plate is fine, mark reviewed</button>
              <button className="btn sm ink" onClick={() => setPending({ kind: "tamper", report: r, outlet: p.outlet.names.en })}>Report tampering</button>
            </div>
          </div>
        </Card>
      ))}
      {list.length > 3 && <p className="small faint">{list.length - 3} earlier warning{list.length > 4 ? "s" : ""} at the same counter appear as you review these.</p>}
      <ActionSheet pending={pending} onClose={() => setPending(null)} onDone={onDone} />
    </div>
  );
}

function ActionSheet({ pending, onClose, onDone }: { pending: Pending | null; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { setNote(""); setErr(null); }, [pending]);
  if (!pending) return null;
  const tamper = pending.kind === "tamper";
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      if (pending!.kind === "tamper") await call(`/merchant/reports/${pending!.report.id}`, { action: "tamper_reported", note: note || null });
      else await call("/merchant/revalidate", { outlet_id: pending!.outlet, note: note || null });
      toast(tamper ? "Tampering reported to your issuer" : "Revalidation requested");
      onDone(); onClose();
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <Sheet open onClose={onClose} title={tamper ? "Report tampering" : "Request revalidation"}>
      <form className="stack" onSubmit={submit}>
        <p className="muted">{tamper
          ? `Your issuer will be told the QR plate at ${pending.outlet} was tampered with. They can send you a new plate.`
          : `Your issuer will re-check the plate at ${pending.name} and confirm it still points to your account.`}</p>
        <label className="field">Note (optional)
          <textarea maxLength={240} value={note} onChange={(e) => setNote(e.target.value)}
            placeholder={tamper ? "e.g. found a sticker over the QR at 4 pm" : "e.g. plate was replaced last week"} /></label>
        <ErrorNote error={err} />
        <div className="row"><button className="btn ink" disabled={busy}>{tamper ? "Report tampering" : "Send request"}</button>
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button></div>
      </form>
    </Sheet>
  );
}

/* ---------- Credits ---------- */
function Credits({ list, error }: { list?: Credit[]; error: string | null }) {
  if (!list) return error ? <ErrorNote error={error} /> : <p className="empty">Loading payments…</p>;
  const ok = list.filter((c) => c.psp_status === "success");
  return (
    <div className="stack-lg">
      <div className="grid-3">
        <Card><Stat value={rupees(ok.reduce((s, c) => s + c.amount_paise, 0))} label="Confirmed, last 50 payments" /></Card>
        <Card><Stat value={list.filter((c) => c.recon_status === "MATCHED").length} label="Matched to a bill" /></Card>
        <Card><Stat value={list.filter((c) => c.recon_status !== "MATCHED").length} label="Need a look" hint="pending, failed or not matched" /></Card>
      </div>
      <Card title="Recent payments">
        {!list.length ? <p className="empty">No payments yet. Confirmed payments appear here automatically.</p> :
          <div className="table-wrap"><table className="table">
            <thead><tr><th>When</th><th>Amount</th><th>Account</th><th>Bank status</th><th>Reconciled</th><th>UTR</th></tr></thead>
            <tbody>{list.map((c) => (
              <tr key={c.payment_id}>
                <td>{when(c.at)}<div className="tiny faint">{ago(c.at)}</div></td>
                <td className="num" style={{ fontWeight: 600 }}>{rupees(c.amount_paise)}</td>
                <td className="mono">{c.vpa}</td>
                <td><Tag value={c.psp_status} /></td>
                <td><Tag value={c.recon_status} /></td>
                <td className="mono faint">{c.utr ?? "—"}</td>
              </tr>))}</tbody>
          </table></div>}
      </Card>
    </div>
  );
}

/* ---------- Bank account link (Account Aggregator, simulated) ---------- */
function BankLink({ l, error, reload }: { l: Ledger | null; error: string | null; reload: () => void }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!l) return <ErrorNote error={error} />;
  async function go(approve: boolean) {
    setBusy(true); setErr(null);
    try {
      if (approve) { await call("/merchant/bank-link", { approve: true }); toast("Bank account linked. Every UPI payment is now in one list."); setAsk(false); }
      else { const r = await call<{ deleted: number }>("/merchant/bank-link", undefined, "DELETE"); toast(`Sharing stopped. ${r.deleted} imported lines deleted.`); }
      reload();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }
  if (!l.linked) return (<>
    <Card title="Every payment, from every UPI app">
      <div className="stack">
        <p className="muted">PhonePe, Paytm, Google Pay and BHIM each show only their own payments. Link your bank account and see
          every UPI payment into it in one list, with one total at the end of the day.</p>
        <div><button className="btn ink" onClick={() => setAsk(true)}>Link bank account</button></div>
        <p className="tiny faint">Uses an Account Aggregator consent (simulated in this demo).</p>
      </div>
    </Card>
      <Sheet open={ask} onClose={() => setAsk(false)} title="Share your bank credits?">
        <div className="stack">
          <ul className="m-consent">
            <li><b>What:</b> UPI payments into your account (amount, time, UPI app, reference). Nothing else.</li>
            <li><b>For:</b> 90 days, refreshed during the day. You can stop any time.</li>
            <li><b>When you stop:</b> everything imported is deleted.</li>
          </ul>
          <p className="small muted">With a real bank you approve this in your Account Aggregator app, with an OTP there.
            We never ask for an OTP or PIN. This demo approves here instead.</p>
          <ErrorNote error={err} />
          <button className="btn ink lg" disabled={busy} onClick={() => go(true)}>{busy ? "Linking…" : "Approve consent (simulated)"}</button>
        </div>
      </Sheet>
  </>);
  const t = l.today!;
  const apps = Object.entries(t.by_app).sort((a, b) => b[1] - a[1]);
  return (
    <div className="stack-lg">
      <Card title={`Today · ${l.account}`} action={<span className="tiny faint">refreshed {ago(l.refreshed_at!)} · simulated</span>}>
        <div className="stack">
          <div className="bk-kpi">
            <Stat value={rupees(t.total_paise)} label="Received today" hint={`${t.count} payment${t.count === 1 ? "" : "s"}`} />
            <Stat value={t.checked} label="Checked through us" />
            <Stat value={t.count - t.checked} label="Received directly" hint="paid without our check" />
          </div>
          {apps.length > 0 && <div className="row wrap">{apps.map(([a, v]) =>
            <span key={a} className="tag plain">{a} · {rupees(v)}</span>)}</div>}
        </div>
      </Card>
      <Card title="All UPI payments into your account" action={<div className="row">
        <button className="btn sm ghost" onClick={reload}>Refresh</button>
        <button className="btn sm ghost" disabled={busy} onClick={() => confirm("Stop sharing? Every imported payment line is deleted.") && go(false)}>Stop sharing</button></div>}>
        <ErrorNote error={err} />
        {!l.credits!.length ? <p className="empty">No UPI payments yet today.</p> :
          <div className="table-wrap"><table className="table">
            <thead><tr><th>When</th><th>Amount</th><th>From</th><th>How</th><th>Reference</th></tr></thead>
            <tbody>{l.credits!.map((c) => (
              <tr key={c.ref}>
                <td>{when(c.at)}<div className="tiny faint">{ago(c.at)}</div></td>
                <td className="num" style={{ fontWeight: 600 }}>{rupees(c.amount_paise)}</td>
                <td>{c.checked ? "Customer" : c.app}<div className={`tiny faint ${c.checked ? "" : "mono"}`}>{c.checked ? "any UPI app" : c.payer}</div></td>
                <td>{c.checked ? <Tag value="VERIFIED">Checked through us</Tag> : <span className="tag plain">Received directly</span>}</td>
                <td className="mono faint">{c.ref}</td>
              </tr>))}</tbody>
          </table></div>}
        <p className="tiny faint">Linked {when(l.since!)} · consent ends {when(l.expires_at!)}</p>
      </Card>
    </div>
  );
}

/* ---------- Screenshot check ---------- */
function Screenshot({ linked }: { linked: boolean }) {
  const [amt, setAmt] = useState("");
  const [mins, setMins] = useState<"15" | "60" | "240">("15");
  const [res, setRes] = useState<{ found: boolean; utr: string | null; message: string; source: string; amount: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const paise = Math.round(parseFloat(amt) * 100);
  async function check(e: FormEvent) {
    e.preventDefault();
    if (!(paise > 0)) return setErr("Enter the amount shown on the screenshot.");
    setBusy(true); setErr(null);
    try {
      const r = await signed<{ found: boolean; utr: string | null; message: string; source: string }>("/merchant/screenshot-check", { amount_paise: paise, within_minutes: +mins });
      setRes({ ...r, amount: paise });
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <div className="grid-2 m-shot">
      <Card title="What does the screenshot say?">
        <form className="stack" onSubmit={check}>
          <label className="field">Amount on the screenshot (₹)
            <input inputMode="decimal" value={amt} onChange={(e) => { setAmt(e.target.value); setRes(null); }} placeholder="e.g. 240" autoFocus /></label>
          <div className="stack" style={{ gap: 6 }}>
            <span className="field">Paid within the last</span>
            <Segmented label="Time window" value={mins} onChange={(v) => { setMins(v); setRes(null); }}
              options={[["15", "15 min"], ["60", "1 hour"], ["240", "4 hours"]]} />
          </div>
          <ErrorNote error={err} />
          <div><button className="btn ink lg" disabled={busy}>Check payment</button></div>
        </form>
      </Card>
      <Card dark={!!res} className="m-verdict">
        {!res ? <div className="stack"><span className="eyebrow">How it works</span>
          <p className="muted">Fake “payment successful” screenshots are easy to make. We look for a real credit confirmed by your bank, for this exact amount.
            {linked ? " Your linked bank account is searched too, so payments from any UPI app count." : ""}</p></div>
          : <div className="stack" style={{ justifyItems: "start" }}>
            <TrustBadge state={res.found ? "VERIFIED" : "STOP_ADVISED"} size={64} />
            <h2 className="display d-lg">{res.found ? `${rupees(res.amount)} received` : `No ${rupees(res.amount)} payment`}</h2>
            <p className="muted">{res.message}</p>
            {res.found ? <p className="tiny faint">{res.source === "bank" ? "Bank reference" : "UTR"} <span className="mono">{res.utr}</span></p>
              : <p className="small">Do not hand over goods yet. Ask the customer to wait or pay again.</p>}
          </div>}
      </Card>
    </div>
  );
}

/* ---------- Account change ---------- */
function AccountChange({ d, onDone }: { d: MeData; onDone: () => void }) {
  const active = [...new Set(d.plates.flatMap((p) => p.destinations.filter((x) => x.status === "active").map((x) => x.vpa)))];
  const [pick, setOld] = useState(active[0] ?? "");
  const old = active.includes(pick) ? pick : active[0] ?? ""; // after an approved change the old pick is retired
  const [next, setNext] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      await call("/merchant/change-requests", { old_vpa: old, new_vpa: next.trim(), reason: reason || null });
      toast("Request sent to your issuer"); setNext(""); setReason(""); onDone();
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <div className="grid-2">
      <Card title="Request a change">
        <form className="stack" onSubmit={submit}>
          <label className="field">Current account
            <select value={old} onChange={(e) => setOld(e.target.value)}>{active.map((v) => <option key={v}>{v}</option>)}</select></label>
          <label className="field">New account (UPI ID)
            <input required value={next} onChange={(e) => setNext(e.target.value)} placeholder="name@bank" autoComplete="off" spellCheck={false} /></label>
          <label className="field">Why are you changing? (optional)
            <input maxLength={240} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. moved to a current account" /></label>
          <p className="notice small">Until {d.issuer?.name ?? "your issuer"} approves, customers keep paying your current account. You will get a new plate.</p>
          <ErrorNote error={err} />
          <div><button className="btn ink" disabled={busy || !old}>Send for approval</button></div>
        </form>
      </Card>
      <Card title="Your requests">
        {!d.change_requests.length ? <p className="empty">No change requests yet.</p> :
          <div className="stack">{d.change_requests.map((c) => (
            <div key={c.id} className="m-dest">
              <div className="row between"><span className="tiny faint">{when(c.requested_at)}</span>
                <Tag value={c.status}>{c.status === "pending" ? "Waiting for issuer" : c.status === "approved" ? "Approved" : c.status === "rejected" ? "Rejected by issuer" : c.status}</Tag></div>
              <div className="small"><span className="mono faint">{c.old_vpa}</span> → <span className="mono">{c.new_vpa}</span></div>
            </div>))}</div>}
      </Card>
    </div>
  );
}
