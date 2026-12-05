// Intelligence desk: bank risk feeds in (MuleHunter-style), privacy-safe signals out (DPIP-style), and the business case.
import { useState } from "react";
import { apiUrl, call } from "../../lib/api";
import { ago, rupees } from "../../lib/format";
import { Card, ErrorNote, Stat, toast, useLoad } from "../../ui/kit";

interface Flag { id: string; vpa: string; source: string; reason: string; active: boolean; at: string; checks_stopped: number }
export interface Business { checks: number; warnings: number; heeded_warnings: number; held_back_paise: number; revenue_paise: number;
  price_check_paise: number; price_pack_paise: number; dispute_cost_paise: number }
interface Intel { flags: Flag[]; dpip: any; business: Business }

// Demo list: scenario 21's QR (easycash.agent77) plus two more mule-style IDs.
const DEMO_FEED = ["easycash.agent77@demo", "quickrefund.help@demo", "kyc.update2026@demo"];

export function IntelView() {
  const d = useLoad(() => call<Intel>("/bank/intel"), [], 5000);
  const [text, setText] = useState(DEMO_FEED.join("\n"));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [json, setJson] = useState(false);
  async function push() {
    setBusy(true); setErr(null);
    try {
      const vpas = text.split(/[\s,]+/).map((v) => v.trim()).filter(Boolean);
      const r = await call<{ added: Flag[] }>("/bank/risk-feed", { vpas, source: "MuleHunter.AI (simulated)", reason: "Suspected mule account" });
      toast(r.added.length ? `${r.added.length} UPI ID(s) flagged. Payers now see STOP before the PIN.` : "Already flagged.");
      d.reload();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  async function clear(f: Flag) {
    try { await call(`/bank/risk-flags/${f.id}/clear`, {}); toast(`Cleared ${f.vpa}`); d.reload(); } catch (e: any) { toast(e.message); }
  }
  const flags = d.data?.flags ?? [];
  const sig = d.data?.dpip;
  return (
    <div className="stack-lg">
      <ErrorNote error={d.error || err} />
      <div className="bk-hero">
        <Card title="Risk feed in · before the PIN" action={<span className="tag plain">simulated MuleHunter.AI</span>}>
          <div className="stack">
            <p className="small muted">Bank-side models already find mule accounts. This puts that finding in front of the payer at the moment
              it matters: the next person who scans or types one of these UPI IDs hears <b>STOP ADVISED</b> in their language, before
              they open their UPI app.</p>
            <label className="field">UPI IDs, one per line
              <textarea className="input mono" rows={4} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></label>
            <div className="row wrap">
              <button className="btn ink" disabled={busy || !text.trim()} onClick={push}>{busy ? "Pushing…" : "Push to every payer app"}</button>
              <span className="tiny faint">Each flag is written to the hash-chained audit log.</span>
            </div>
          </div>
        </Card>
        <BusinessCard b={d.data?.business} />
      </div>

      <Card title={`Active flags (${flags.filter((f) => f.active).length})`}>
        {flags.length ? (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>UPI ID</th><th>Source</th><th>Flagged</th><th>Payments stopped</th><th /></tr></thead>
            <tbody>{flags.map((f) => (
              <tr key={f.id} style={f.active ? undefined : { opacity: 0.5 }}>
                <td className="mono">{f.vpa}</td><td className="small">{f.source}<div className="tiny faint">{f.reason}</div></td>
                <td className="small">{ago(f.at)}</td>
                <td className="num"><b>{f.checks_stopped}</b>{f.checks_stopped > 0 && <span className="tiny faint"> checks warned</span>}</td>
                <td>{f.active ? <button className="btn sm ghost" onClick={() => clear(f)}>Clear</button> : <span className="tag plain">cleared</span>}</td>
              </tr>))}</tbody>
          </table></div>
        ) : <p className="empty">No flags yet. Push the demo list above, then run scenario 21 (or pay easycash.agent77@demo) in the payer app.</p>}
      </Card>

      <Card title="Signals out · for DPIP and ONDC" action={<div className="row wrap">
        <a className="btn sm ghost" href={apiUrl("/ondc/search")} target="_blank" rel="noreferrer" title="The verified-shop registry as an ONDC on_search catalogue (simulated)">ONDC catalogue</a>
        <button className="btn sm ghost" onClick={() => setJson(!json)}>{json ? "Summary" : "Raw signed JSON"}</button></div>}>
        {!sig ? <p className="empty">Loading…</p> : json ? <pre className="mono small bk-json">{JSON.stringify(sig, null, 2)}</pre> : (
          <div className="stack">
            <p className="small muted">What the shared platform gets from us every few minutes: a signed, 7-day summary with <b>no payer data,
              no location and no raw UPI IDs</b> (payees are hashed). Our registry is the positive list (who is vouched for, where);
              DPIP holds the negative list. Together a bank sees both.</p>
            <div className="bk-kpi">
              <Card tight><Stat value={Object.values(sig.checks_by_state ?? {}).reduce((a: number, b: any) => a + b, 0)} label="Checks (7 days)" /></Card>
              <Card tight><Stat value={(sig.warned_payees ?? []).length} label="Payees warned about" hint="hashed IDs" /></Card>
              <Card tight><Stat value={Object.values(sig.place_reports_by_outlet ?? {}).reduce((a: number, b: any) => a + b, 0)} label="Place reports" hint="QR not registered here" /></Card>
              <Card tight><Stat value={sig.revocations ?? 0} label="Revocations" hint="issuer withdrew a shop" /></Card>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}

/** Live unit economics from this console's own numbers. Prices are stated assumptions, not quotes. */
export function BusinessCard({ b }: { b?: Business }) {
  if (!b) return <Card title="Business case"><p className="empty">Loading…</p></Card>;
  return (
    <Card dark title="Business case · live" action={<span className="tag dark plain">assumptions</span>}>
      <div className="stack">
        <div className="row between"><span className="small">Warnings payers acted on</span><b className="num">{b.heeded_warnings} of {b.warnings}</b></div>
        <div className="row between"><span className="small">Money held back by those warnings</span><b className="num">{rupees(b.held_back_paise)}</b></div>
        <div className="divider" style={{ background: "rgba(255,255,255,.12)" }} />
        <div className="row between"><span className="small">Bank pays per check</span><b className="num">{rupees(b.price_check_paise)}</b></div>
        <div className="row between"><span className="small">This demo's checks would bill</span><b className="num">{rupees(b.revenue_paise)}</b></div>
        <div className="row between"><span className="small">Evidence pack vs handling one dispute</span>
          <b className="num">{rupees(b.price_pack_paise)} vs {rupees(b.dispute_cost_paise)}</b></div>
        <p className="tiny" style={{ color: "var(--on-tile-2)" }}>Payers and shops pay nothing. Banks and payment apps pay per check (first-time or changed payees only)
          and per evidence pack; issuers subscribe. Pilot target: 500 shops in Mangaluru with one bank.</p>
      </div>
    </Card>
  );
}
