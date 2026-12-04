import { useState } from "react";
import { call, type Me } from "../../lib/api";
import { ago, rupees, title, when } from "../../lib/format";
import { Bars, Card, ErrorNote, Segmented, Sheet, Stat, useLoad } from "../../ui/kit";
import { DashShell, Icons } from "../../ui/Shell";
import { AuditView, IssuersView, MerchantsView } from "./Admin";
import { RECON, RULES, STATES, StateTag, Status, openPrintable, ruleLabel, type CheckRow } from "./common";
import { EvidenceView, ReconView } from "./Evidence";
import { BusinessCard, IntelView, type Business } from "./Intel";
import "./bank.css";

interface Overview {
  checks_by_state: Record<string, number>; checks_by_rule: Record<string, number>; payments_by_recon: Record<string, number>;
  overrides: number; approved_after_warning_value_paise: number; open_place_reports: number; issuers: number; merchants: number;
  audit_chain_intact: boolean; audit_broken_at: number | null;
}

const NAV = [
  { key: "overview", label: "Overview", icon: Icons.chart },
  { key: "intel", label: "Intelligence", icon: Icons.bell },
  { key: "checks", label: "Checks & payments", icon: Icons.list },
  { key: "evidence", label: "Evidence packs", icon: Icons.file },
  { key: "recon", label: "Reconciliation", icon: Icons.swap },
  { key: "audit", label: "Audit log", icon: Icons.link },
  { key: "issuers", label: "Issuers", icon: Icons.shield },
  { key: "merchants", label: "Merchants", icon: Icons.store },
];
const HEAD: Record<string, [string, string]> = {
  overview: ["Trust desk", "Every payment is checked first. This is what the checks said, and what happened to the money."],
  intel: ["Intelligence", "Risk feeds in before the PIN, privacy-safe signals out, and what it is worth."],
  checks: ["Checks & payments", "Newest first. Open a row for the reasons and the payment it led to."],
  evidence: ["Evidence packs", "The signed record of one check and its payment, for disputes and the 1930 helpline."],
  recon: ["Reconciliation", "Approved payments against what the payment provider reports back."],
  audit: ["Audit log", "Hash-chained: each entry seals the one before it."],
  issuers: ["Issuers", "Who may vouch for merchants. Suspending one makes every credential it signed count as stale."],
  merchants: ["Merchants", "A partner flag forces STOP ADVISED on every check of that merchant."],
};

export default function BankApp({ me }: { me: Me }) {
  const [view, setView] = useState("overview");
  const [sel, setSel] = useState<string | null>(null);
  const ov = useLoad(() => call<Overview>("/bank/overview"), [], 8000);
  const biz = useLoad(() => call<{ business: Business }>("/bank/intel").then((r) => r.business), [], 8000);
  const ck = useLoad(() => call<{ checks: CheckRow[] }>("/bank/checks?limit=200").then((r) => r.checks), [], 8000);
  const reload = () => { ov.reload(); ck.reload(); biz.reload(); };
  const go = (v: string, id?: string) => { if (id) setSel(id); setView(v); scrollTo({ top: 0 }); };
  const unpaid = (ov.data?.payments_by_recon.PARTIAL ?? 0) + (ov.data?.payments_by_recon.MISMATCH ?? 0);

  const [h, sub] = HEAD[view];
  return (
    <DashShell me={me} product="Bank console" current={view} onNav={(k) => go(k)} title={h} subtitle={sub}
      nav={NAV.map((n) => (n.key === "recon" ? { ...n, count: unpaid } : n))}
      actions={<button className="btn sm" onClick={reload}>Refresh</button>}>
      <ErrorNote error={ov.error || ck.error} />
      {view === "overview" && <OverviewView o={ov.data} checks={ck.data} go={go} biz={biz.data ?? undefined} />}
      {view === "intel" && <IntelView />}
      {view === "checks" && <ChecksView checks={ck.data} go={go} />}
      {view === "evidence" && <EvidenceView checks={ck.data} sel={sel} setSel={setSel} />}
      {view === "recon" && <ReconView checks={ck.data} sel={sel} setSel={setSel} onChange={reload} />}
      {view === "audit" && <AuditView />}
      {view === "issuers" && <IssuersView onChange={reload} />}
      {view === "merchants" && <MerchantsView />}
    </DashShell>
  );
}

function OverviewView({ o, checks, go, biz }: { o: Overview | null; checks: CheckRow[] | null; go: (v: string, id?: string) => void; biz?: Business }) {
  if (!o) return <p className="empty">Loading…</p>;
  const total = Object.values(o.checks_by_state).reduce((a, b) => a + b, 0);
  const pays = Object.values(o.payments_by_recon).reduce((a, b) => a + b, 0);
  const warned = (o.checks_by_state.CAUTION ?? 0) + (o.checks_by_state.STOP_ADVISED ?? 0);
  const rules = [...RULES.map(([k]) => k), ...Object.keys(o.checks_by_rule).filter((k) => !RULES.some(([r]) => r === k))];
  const topRule = Object.entries(o.checks_by_rule).sort((a, b) => b[1] - a[1])[0]?.[0];
  return (
    <div className="stack-lg">
      <div className="bk-kpi">
        <Card tight><Stat value={total} label="Checks run" hint={`${pays} led to a payment`} /></Card>
        <Card tight><Stat value={warned} label="Warnings shown" hint={total ? `${Math.round((warned / total) * 100)}% of checks` : "—"} /></Card>
        <Card tight><Stat value={o.overrides} label="Paid despite a warning" hint="user overrides" /></Card>
        <Card tight><Stat value={o.open_place_reports} label="Open place reports" hint="QR not registered here" /></Card>
      </div>

      <div className="bk-hero">
        <Card title="Checks by trust state" action={<span className="faint small">{total} total</span>}>
          <Bars data={STATES.map(([k, l]) => [l, o.checks_by_state[k] ?? 0])} highlight={stateLabelMax(o.checks_by_state)} />
        </Card>
        <Card dark>
          <div className="bk-chain">
            <div className="row between"><p className="eyebrow">Audit chain</p>{Icons.link}</div>
            <div>
              <div className="big">{o.audit_chain_intact ? "Intact" : "Broken"}</div>
              <p className="small" style={{ color: "var(--on-tile-2)", marginTop: 8 }}>
                {o.audit_chain_intact ? "Every entry's hash matches the one before it. Nothing was edited or removed."
                  : `The hash chain breaks at entry #${o.audit_broken_at}. Records from there on cannot be trusted.`}</p>
            </div>
            <div className="divider" style={{ background: "rgba(255,255,255,.12)" }} />
            <div className="row between">
              <div><div className="tiny" style={{ color: "var(--on-tile-2)" }}>Approved after a warning</div>
                <div className="bk-tile-title num">{rupees(o.approved_after_warning_value_paise)}</div></div>
              <button className="btn sm" onClick={() => go("audit")}>Open log</button>
            </div>
          </div>
        </Card>
      </div>

      <div className="bk-hero">
        <Card title="Checks by rule" action={topRule && <span className="faint small">most common: {topRule} · {ruleLabel(topRule)}</span>}>
          <Bars data={rules.map((r) => [r, o.checks_by_rule[r] ?? 0])} highlight={topRule} />
        </Card>
        <Card title="Reconciliation" action={<button className="btn sm ghost" onClick={() => go("recon")}>Open</button>}>
          <ReconMeter by={o.payments_by_recon} />
        </Card>
      </div>
      <BusinessCard b={biz} />

      <Card title="Latest checks" action={<button className="btn sm ghost" onClick={() => go("checks")}>See all</button>}>
        {checks?.length ? (
          <div className="table-wrap"><table className="table"><tbody>
            {checks.slice(0, 5).map((c) => (
              <tr key={c.id} className="clickable" onClick={() => go("evidence", c.id)}>
                <td className="faint small">{ago(c.at)}</td><td><b>{c.payee ?? "Unknown payee"}</b><div className="mono faint">{c.vpa}</div></td>
                <td><StateTag s={c.state} /></td><td className="num">{rupees(c.amount_paise)}</td>
                <td><Status v={c.payment?.recon_status} /></td>
              </tr>))}
          </tbody></table></div>
        ) : <p className="empty">No checks yet. Run a few from the payer app (#/pay).</p>}
      </Card>
    </div>
  );
}

const stateLabelMax = (by: Record<string, number>) => {
  const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0]?.[0];
  return STATES.find(([k]) => k === top)?.[1];
};

function ReconMeter({ by }: { by: Record<string, number> }) {
  const total = Object.values(by).reduce((a, b) => a + b, 0);
  if (!total) return <p className="empty">No payments yet.</p>;
  const rows = RECON.filter(([k]) => by[k]);
  return (
    <div className="stack">
      <div className="row" style={{ alignItems: "baseline" }}><span className="display d-lg num">{total}</span><span className="muted small">payments</span></div>
      <div className="meter" role="img" aria-label={rows.map(([k, l]) => `${l} ${by[k]}`).join(", ")} style={{ height: 14 }}>
        {rows.map(([k, , c]) => <span key={k} style={{ width: `${(by[k] / total) * 100}%`, background: c }} />)}
      </div>
      <div className="bk-legend">
        {rows.map(([k, l, c]) => <div key={k}><span className="bk-dot" style={{ background: c }} />{l}<b>{by[k]}</b></div>)}
      </div>
    </div>
  );
}

function ChecksView({ checks, go }: { checks: CheckRow[] | null; go: (v: string, id?: string) => void }) {
  const [f, setF] = useState<"all" | "warned" | "paid">("all");
  const [open, setOpen] = useState<CheckRow | null>(null);
  if (!checks) return <p className="empty">Loading…</p>;
  const rows = checks.filter((c) => f === "all" || (f === "paid" ? c.payment : c.state === "CAUTION" || c.state === "STOP_ADVISED"));
  return (
    <Card title={`${rows.length} checks`} action={<Segmented label="Filter checks" value={f} onChange={setF}
      options={[["all", "All"], ["warned", "Warnings"], ["paid", "With payment"]]} />}>
      {rows.length ? (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Time</th><th>Payee</th><th>VPA</th><th>Signal</th><th>Rule</th><th>Amount</th><th>PSP</th><th>Recon</th></tr></thead>
          <tbody>{rows.map((c) => (
            <tr key={c.id} className={`clickable ${open?.id === c.id ? "selected" : ""}`} tabIndex={0}
              onClick={() => setOpen(c)} onKeyDown={(e) => e.key === "Enter" && setOpen(c)}>
              <td className="small num" title={c.at}>{when(c.at)}</td>
              <td><b>{c.payee ?? <span className="faint">Unknown</span>}</b></td>
              <td className="mono">{c.vpa}</td>
              <td><StateTag s={c.state} /></td>
              <td title={ruleLabel(c.rule)}><span className="tag plain">{c.rule}</span></td>
              <td className="num">{rupees(c.amount_paise)}{c.payment?.override && <div className="tiny" style={{ color: "var(--stop)" }}>override</div>}</td>
              <td><Status v={c.payment?.psp_status} /></td>
              <td><Status v={c.payment?.recon_status} /></td>
            </tr>))}</tbody>
        </table></div>
      ) : <p className="empty">Nothing here yet.</p>}

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.payee ?? "Unknown payee"}>
        {open && (
          <div className="stack">
            <div className="row wrap"><StateTag s={open.state} /><span className="tag plain">{open.rule} · {ruleLabel(open.rule)}</span></div>
            <dl className="kv">
              <dt>Checked</dt><dd>{when(open.at)} ({ago(open.at)})</dd>
              <dt>Pays to</dt><dd className="mono">{open.vpa}</dd>
              <dt>Amount</dt><dd className="num">{rupees(open.amount_paise)}</dd>
              <dt>Check ID</dt><dd className="mono">{open.id}</dd>
            </dl>
            <p className="eyebrow">Why</p>
            <div className="bk-reasons">{open.reasons.map((r) => <span key={r} className="tag plain">{title(r)}</span>)}</div>
            <p className="eyebrow" style={{ marginTop: 8 }}>Payment</p>
            {open.payment ? (
              <div className="card tight dark">
                <dl className="kv">
                  <dt>Payment ID</dt><dd className="mono">{open.payment.id}</dd>
                  <dt>PSP status</dt><dd>{open.payment.psp_status ?? "awaiting provider"}</dd>
                  <dt>Reconciliation</dt><dd>{open.payment.recon_status ?? "—"}</dd>
                  <dt>Override</dt><dd>{open.payment.override ? "Yes: paid despite the warning" : "No"}</dd>
                </dl>
              </div>
            ) : <p className="notice">No payment was approved from this check.</p>}
            <div className="row wrap" style={{ marginTop: 8 }}>
              <button className="btn ink" onClick={() => go("evidence", open.id)}>Evidence pack</button>
              {open.payment && <button className="btn" onClick={() => go("recon", open.id)}>Reconcile</button>}
              <button className="btn ghost" onClick={() => openPrintable(open.id)}>Printable</button>
            </div>
          </div>
        )}
      </Sheet>
    </Card>
  );
}
