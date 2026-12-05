import { useState } from "react";
import { call, type Me } from "../../lib/api";
import { ago, rupees } from "../../lib/format";
import { Bars, Card, ErrorNote, Segmented, Stat, useLoad } from "../../ui/kit";
import { DashShell, Icons } from "../../ui/Shell";
import { AuditView, IssuersView, MerchantsView } from "./Admin";
import { RECON, STATES, StateTag, Status, type CheckRow } from "./common";
import { EvidenceView, ReconView } from "./Evidence";
import { BusinessCard, IntelView, type Business } from "./Intel";
import "./bank.css";

interface Overview {
  checks_by_state: Record<string, number>; checks_by_rule: Record<string, number>; payments_by_recon: Record<string, number>;
  overrides: number; approved_after_warning_value_paise: number; open_place_reports: number; issuers: number; merchants: number;
  audit_chain_intact: boolean; audit_broken_at: number | null;
}

// Four places, one job each: how it's going, one case at a time, what the bank pushes and shares, who may vouch.
const NAV = [
  { key: "overview", label: "Overview", icon: Icons.chart },
  { key: "cases", label: "Cases", icon: Icons.file },
  { key: "intel", label: "Intelligence", icon: Icons.bell },
  { key: "network", label: "Network", icon: Icons.shield },
];
const HEAD: Record<string, [string, string]> = {
  overview: ["Trust desk", "Every payment is checked first. This is what the checks said, and what happened to the money."],
  cases: ["Cases", "One check at a time: the signed evidence pack, and the payment it led to."],
  intel: ["Intelligence", "Risk feeds in before the PIN, privacy-safe signals out, and what it is worth."],
  network: ["Network", "Who may vouch for shops, flagged merchants, and the tamper-evident log of every action."],
};

export default function BankApp({ me }: { me: Me }) {
  const [view, setView] = useState("overview");
  const [sel, setSel] = useState<string | null>(null);
  const ov = useLoad(() => call<Overview>("/bank/overview"), [], 8000);
  const biz = useLoad(() => call<{ business: Business }>("/bank/intel").then((r) => r.business), [], 8000);
  const ck = useLoad(() => call<{ checks: CheckRow[] }>("/bank/checks?limit=200").then((r) => r.checks), [], 8000);
  const reload = () => { ov.reload(); ck.reload(); biz.reload(); };
  const [net, setNet] = useState<"issuers" | "merchants" | "audit">("issuers");
  const [mode, setMode] = useState<"evidence" | "payment">("evidence");
  const go = (v: string, id?: string, m?: "evidence" | "payment") => {
    if (id) setSel(id); if (m) setMode(m);
    if (v === "audit") { setNet("audit"); v = "network"; }
    setView(v); scrollTo({ top: 0 });
  };
  const unpaid = (ov.data?.payments_by_recon.PARTIAL ?? 0) + (ov.data?.payments_by_recon.MISMATCH ?? 0);

  const [h, sub] = HEAD[view];
  return (
    <DashShell me={me} product="Bank console" current={view} onNav={(k) => go(k)} title={h} subtitle={sub}
      nav={NAV.map((n) => (n.key === "cases" ? { ...n, count: unpaid } : n))}
      actions={<button className="btn sm" onClick={reload}>Refresh</button>}>
      <ErrorNote error={ov.error || ck.error} />
      {view === "overview" && <OverviewView o={ov.data} checks={ck.data} go={go} biz={biz.data ?? undefined} />}
      {view === "intel" && <IntelView />}
      {view === "cases" && <div className="stack-lg">
        <Segmented label="Case view" value={mode} onChange={setMode} options={[["evidence", "Evidence pack"], ["payment", "Payment & reconciliation"]]} />
        {mode === "evidence" ? <EvidenceView checks={ck.data} sel={sel} setSel={setSel} />
          : <ReconView checks={ck.data} sel={sel} setSel={setSel} onChange={reload} />}
      </div>}
      {view === "network" && <div className="stack-lg">
        <Segmented label="Network view" value={net} onChange={setNet} options={[["issuers", "Issuers"], ["merchants", "Merchants"], ["audit", "Audit log"]]} />
        {net === "issuers" ? <IssuersView onChange={reload} /> : net === "merchants" ? <MerchantsView /> : <AuditView />}
      </div>}
    </DashShell>
  );
}

function OverviewView({ o, checks, go, biz }: { o: Overview | null; checks: CheckRow[] | null; go: (v: string, id?: string, m?: "evidence" | "payment") => void; biz?: Business }) {
  if (!o) return <p className="empty">Loading…</p>;
  const total = Object.values(o.checks_by_state).reduce((a, b) => a + b, 0);
  const pays = Object.values(o.payments_by_recon).reduce((a, b) => a + b, 0);
  const warned = (o.checks_by_state.CAUTION ?? 0) + (o.checks_by_state.STOP_ADVISED ?? 0);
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
        <Card title="Reconciliation" action={<button className="btn sm ghost" onClick={() => go("cases", undefined, "payment")}>Open</button>}>
          <ReconMeter by={o.payments_by_recon} />
        </Card>
        <BusinessCard b={biz} />
      </div>

      <Card title="Latest checks" action={<button className="btn sm ghost" onClick={() => go("cases")}>See all</button>}>
        {checks?.length ? (
          <div className="table-wrap"><table className="table"><tbody>
            {checks.slice(0, 5).map((c) => (
              <tr key={c.id} className="clickable" onClick={() => go("cases", c.id, "evidence")}>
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
