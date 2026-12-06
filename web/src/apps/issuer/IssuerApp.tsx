import { useState } from "react";
import { call, type Me } from "../../lib/api";
import { ago, title, when } from "../../lib/format";
import { DashShell, Icons } from "../../ui/Shell";
import { Bars, Card, ErrorNote, Segmented, Sheet, Stat, Tag, toast, useLoad } from "../../ui/kit";
import { EventList, MerchantDetail, MerchantForm, MerchantList, OrgForm, type AuditEv, type Merchant } from "./Merchants";
import "./issuer.css";

interface IssuerMe {
  issuer: { id: string; name: string; kind: string; accredited: boolean; about: string | null; contact: string | null; region: string | null; public_key_b64: string };
  stats: { merchants: number; outlets: number; active_credentials: number; revoked_credentials: number; pending_changes: number; open_reports: number };
  reports: { id: string; outlet_id: string; reason: string; hour: string; status: string }[];
  revalidation_requests: { outlet_id: string; at: string; note: string | null }[];
}
interface ChangeReq { id: string; merchant: string; merchant_id: string; old_vpa: string; new_vpa: string; reason: string | null; status: string; requested_at: string }

type Page = "overview" | "merchants" | "changes" | "history";

export default function IssuerApp({ me }: { me: Me }) {
  const [page, setPage] = useState<Page>("overview");
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"merchant" | "org" | null>(null);
  // Polled like the lists: a payer's place report or a shop's revalidation request must reach a stage pane without a reload.
  const info = useLoad(() => call<IssuerMe>("/issuer/me"), [], 6000);
  const ms = useLoad(() => call<{ merchants: Merchant[] }>("/issuer/merchants"), [], 6000);
  const crs = useLoad(() => call<{ requests: ChangeReq[] }>("/issuer/change-requests"), [], 6000);
  const hist = useLoad(() => call<{ events: AuditEv[] }>("/issuer/history"), [], 10000);
  const reload = () => { info.reload(); ms.reload(); crs.reload(); hist.reload(); };

  const can = info.data?.issuer.accredited ?? false;
  const merchants = ms.data?.merchants ?? [];
  const pending = (crs.data?.requests ?? []).filter((r) => r.status === "pending");
  const outletName = (id: string) => merchants.flatMap((m) => m.outlets.map((o) => [o.id, `${o.names.en}`] as const)).find(([k]) => k === id)?.[1] ?? id;
  const go = (p: Page, id: string | null = null) => { setPage(p); setOpen(id); scrollTo(0, 0); };
  const current = open ? merchants.find((m) => m.id === open) : undefined;

  const heads: Record<Page, [string, string]> = {
    overview: [info.data?.issuer.name ?? me.display_name, "Who you vouch for, and what needs your attention today."],
    merchants: ["Merchants", "Shops you have verified, their outlets and the UPI accounts you vouch for."],
    changes: ["Account changes", "A shop asked to switch its UPI ID. Check with the owner in person or by a known number before approving."],
    history: ["History", "Every action by your organisation, in a tamper-evident chain."],
  };

  return (
    <DashShell me={me} product="Issuer portal" current={page} onNav={(k) => go(k as Page)}
      nav={[
        { key: "overview", label: "Overview", icon: Icons.home },
        { key: "merchants", label: "Merchants", icon: Icons.store },
        { key: "changes", label: "Account changes", icon: Icons.swap, count: pending.length },
        { key: "history", label: "History", icon: Icons.clock },
      ]}
      title={heads[page][0]} subtitle={heads[page][1]}
      actions={<>
        <button className="btn ghost sm" onClick={() => setSheet("org")}>Register a new organisation</button>
        {!(page === "merchants" && !current) && /* the merchant list has its own */
          <button className="btn ink" disabled={!can} onClick={() => setSheet("merchant")}>+ Register merchant</button>}
      </>}>
      <div className="stack-lg iss-page">
      {info.data && !can && (
        <div className="notice warn iss-banner" role="status">
          <b>Not accredited yet.</b> A bank admin must accredit {info.data.issuer.name} before it can register shops or issue credentials.
          Until then you can view your records and revoke anything you issued earlier; payers see your old credentials as out of date.
        </div>)}
      <ErrorNote error={info.error ?? ms.error ?? crs.error ?? hist.error} />

      {page === "overview" && info.data && (
        <Overview d={info.data} merchants={merchants} pending={pending} outletName={outletName} onGo={go} />)}

      {page === "merchants" && (current
        ? <MerchantDetail m={current} events={hist.data?.events ?? []} can={can} onBack={() => go("merchants")} onChanged={reload} />
        : <MerchantList merchants={merchants} can={can} onOpen={(id) => go("merchants", id)} onNew={() => setSheet("merchant")} />)}

      {page === "changes" && <Changes reqs={crs.data?.requests ?? []} can={can} onChanged={reload} />}

      {page === "history" && <History events={hist.data?.events ?? []} />}
      </div>

      <Sheet open={sheet === "merchant"} onClose={() => setSheet(null)} title="Register a merchant">
        <MerchantForm onDone={(m) => { setSheet(null); reload(); go("merchants", m.id); }} />
      </Sheet>
      <Sheet open={sheet === "org"} onClose={() => setSheet(null)} title="Register a new organisation">
        <OrgForm onDone={() => setSheet(null)} />
      </Sheet>
    </DashShell>
  );
}

function Overview({ d, merchants, pending, outletName, onGo }: {
  d: IssuerMe; merchants: Merchant[]; pending: ChangeReq[]; outletName: (id: string) => string; onGo: (p: Page, id?: string | null) => void }) {
  const creds = merchants.flatMap((m) => m.destinations.filter((x) => x.status === "active").map((x) => x.credential)).filter((c) => !!c);
  const soon = creds.filter((c) => c!.status === "active" && new Date(c!.expires_at).getTime() - Date.now() < 30 * 86400000).length;
  const levels: [string, number][] = [
    ["I3 visited", creds.filter((c) => c!.status === "active" && c!.level === 3).length],
    ["I2 docs only", creds.filter((c) => c!.status === "active" && c!.level === 2).length],
    ["Expiring", soon],
    ["Out of date", creds.filter((c) => c!.status === "stale").length],
    ["Revoked", d.stats.revoked_credentials],
  ];
  const s = d.stats;
  return (
    <div className="stack-lg iss-page">
      <div className="grid-4 iss-stats">
        <Card tight><Stat value={s.merchants} label="Merchants" hint={`${s.outlets} outlets`} /></Card>
        <Card tight><Stat value={s.active_credentials} label="Active credentials" hint={`${s.revoked_credentials} revoked`} /></Card>
        <Card tight><Stat value={s.open_reports} label="Open place reports" hint={s.open_reports ? "payers flagged a shop" : "nothing flagged"} /></Card>
        <Card tight><Stat value={s.pending_changes} label="Pending account changes" hint={s.pending_changes ? "waiting for you" : "all decided"} /></Card>
      </div>

      <div className="grid-2" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.5fr)" }}>
        <Card dark>
          <div className="eyebrow">{title(d.issuer.kind)} · {d.issuer.region ?? "no region"}</div>
          <h2 className="display d-md" style={{ margin: "10px 0 6px" }}>{d.issuer.accredited ? "Accredited issuer" : "Awaiting accreditation"}</h2>
          <p className="small muted" style={{ marginBottom: 18 }}>{d.issuer.about ?? "Vouches for local payees."}</p>
          <dl className="kv">
            <dt>Status</dt><dd>{d.issuer.accredited ? "Credentials you sign count for payers" : "Your signatures are not trusted yet"}</dd>
            <dt>Contact</dt><dd>{d.issuer.contact ?? "—"}</dd>
            <dt>Signing key</dt><dd className="mono" title={d.issuer.public_key_b64}>{d.issuer.public_key_b64.slice(0, 22)}…</dd>
          </dl>
          {pending.length > 0 && <button className="btn ink" style={{ marginTop: 20 }} onClick={() => onGo("changes")}>Review {pending.length} account change{pending.length > 1 ? "s" : ""}</button>}
        </Card>
        <Card title="Credentials you have issued" action={<span className="tiny faint">current accounts only</span>}>
          <Bars data={levels} highlight="I3 visited" />
        </Card>
      </div>

      <div className="grid-2">
        <Card title="Place reports from payers">
          {!d.reports.length ? <p className="empty">No open reports. Payers can flag a shop when the plate or place looks wrong.</p> : (
            <div className="stack">{d.reports.map((r) => (
              <div key={r.id} className="iss-row">
                <div className="grow"><div style={{ fontWeight: 600 }}>{outletName(r.outlet_id)}</div>
                  <div className="small muted">{title(r.reason).replace(/^Qr\b/, "QR")} · in the hour from {when(r.hour)}</div></div>
                <Tag value={r.status} />
              </div>))}</div>)}
        </Card>
        <Card title="Revalidation requests">
          {!d.revalidation_requests.length ? <p className="empty">No shop has asked you to re-check it.</p> : (
            <div className="stack">{d.revalidation_requests.map((r, i) => {
              const m = merchants.find((x) => x.outlets.some((o) => o.id === r.outlet_id));
              return (
                <div key={i} className="iss-row">
                  <div className="grow"><div style={{ fontWeight: 600 }}>{outletName(r.outlet_id)}</div>
                    <div className="small muted">{r.note ?? "Asked for a fresh visit"} · {ago(r.at)}</div></div>
                  {m && <button className="btn sm" onClick={() => onGo("merchants", m.id)}>Open</button>}
                </div>);
            })}</div>)}
        </Card>
      </div>
    </div>
  );
}

function Changes({ reqs, can, onChanged }: { reqs: ChangeReq[]; can: boolean; onChanged: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const pending = reqs.filter((r) => r.status === "pending");
  const done = reqs.filter((r) => r.status !== "pending");
  async function decide(r: ChangeReq, approve: boolean) {
    setBusy(r.id);
    try {
      await call(`/issuer/change-requests/${r.id}`, { approve });
      toast(approve ? `Approved: payers now see ${r.new_vpa} as ${r.merchant}` : "Request rejected; the old account stays current");
      onChanged();
    } catch (e: any) { toast(e.message); } finally { setBusy(null); }
  }
  return (
    <div className="stack-lg iss-page">
      {!pending.length && <Card><p className="empty">No account changes waiting. When a shop asks to move to a new UPI ID it shows up here.</p></Card>}
      {pending.map((r) => (
        <Card key={r.id} title={r.merchant} action={<span className="tiny faint">requested {ago(r.requested_at)}</span>}>
          <div className="iss-swap">
            <div className="iss-vpa"><div className="eyebrow">Current account</div><div className="mono iss-vpa-id">{r.old_vpa}</div>
              <div className="tiny faint">Retired if you approve</div></div>
            <div className="iss-arrow" aria-hidden="true">{Icons.swap}</div>
            <div className="iss-vpa new"><div className="eyebrow">Requested new account</div><div className="mono iss-vpa-id">{r.new_vpa}</div>
              <div className="tiny faint">Gets a fresh credential at the same level</div></div>
          </div>
          <p className="small" style={{ margin: "16px 0" }}><span className="faint">Reason given: </span>{r.reason || "none given"}</p>
          <p className="notice warn small" style={{ marginBottom: 16 }}>Account switches are a common fraud route. Confirm with the owner you know, not with whoever called about it.</p>
          <div className="row">
            <button className="btn ink" disabled={!can || busy === r.id} onClick={() => decide(r, true)}>Approve change</button>
            <button className="btn" disabled={!can || busy === r.id} onClick={() => decide(r, false)}>Reject</button>
          </div>
        </Card>))}
      {done.length > 0 && (
        <Card title="Decided">
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Shop</th><th>From</th><th>To</th><th>Requested</th><th>Outcome</th></tr></thead>
            <tbody>{done.map((r) => (
              <tr key={r.id}><td style={{ fontWeight: 600 }}>{r.merchant}</td><td className="mono iss-nowrap">{r.old_vpa}</td><td className="mono iss-nowrap">{r.new_vpa}</td>
                <td className="small num">{when(r.requested_at)}</td><td><Tag value={r.status} /></td></tr>))}</tbody>
          </table></div>
        </Card>)}
    </div>
  );
}

type Filter = "all" | "credential" | "merchant" | "change";
function History({ events }: { events: AuditEv[] }) {
  const [f, setF] = useState<Filter>("all");
  const match = (a: string) => f === "all" || a.startsWith(f) || (f === "merchant" && /^(outlet|destination)\./.test(a));
  return (
    <Card title={`${events.length} recorded actions`} action={
      <Segmented label="Filter history" value={f} onChange={setF}
        options={[["all", "All"], ["credential", "Credentials"], ["merchant", "Shops"], ["change", "Changes"]]} />}>
      <EventList events={events.filter((e) => match(e.action))} empty="Nothing recorded for this filter." />
    </Card>
  );
}
