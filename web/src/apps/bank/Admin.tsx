import { useState } from "react";
import { call } from "../../lib/api";
import { ago, title, when } from "../../lib/format";
import { Card, ErrorNote, Sheet, Tag, toast, useLoad } from "../../ui/kit";
import { short } from "./common";

interface AuditEv { seq: number; at: string; actor: string; action: string; object_id: string | null; detail: Record<string, unknown>; hash: string }
const loadAudit = () => call<{ intact: boolean; broken_at: number | null; events: AuditEv[] }>("/bank/audit?limit=1000");

export function AuditView() {
  const a = useLoad(loadAudit, [], 8000);
  const [q, setQ] = useState("");
  if (!a.data) return <><ErrorNote error={a.error} /><p className="empty">Loading…</p></>;
  const rows = a.data.events.filter((e) => !q || `${e.actor} ${e.action} ${e.object_id}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="stack-lg">
      <div className={`notice ${a.data.intact ? "ok" : "bad"}`} role="status">
        {a.data.intact ? `✓ Chain intact: all ${a.data.events.length} entries verified, each hash seals the one before it.`
          : `✕ Chain broken at entry #${a.data.broken_at}. Entries from there on may have been edited or removed.`}
      </div>
      <Card title={`${rows.length} ${rows.length === 1 ? "entry" : "entries"}`} action={
        <input className="input" style={{ maxWidth: 260, minHeight: 38 }} placeholder="Filter actor, action, object" aria-label="Filter audit log" value={q} onChange={(e) => setQ(e.target.value)} />}>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Seq</th><th>Time</th><th>Actor</th><th>Action</th><th>Object</th><th>Hash</th></tr></thead>
          <tbody>{rows.map((e) => (
            <tr key={e.seq} className={a.data!.broken_at === e.seq ? "selected" : ""}>
              <td className="num">#{e.seq}</td>
              <td className="small" title={e.at} style={{ whiteSpace: "nowrap" }}>{when(e.at)}</td>
              <td className="mono" style={{ whiteSpace: "nowrap" }}>{e.actor}</td>
              <td>{e.action}{Object.keys(e.detail ?? {}).length > 0 && <div className="tiny faint">{fmtDetail(e.detail)}</div>}</td>
              <td className="mono">{e.object_id ?? "—"}</td>
              <td className="bk-hash" title={e.hash}>{short(e.hash)}</td>
            </tr>))}</tbody>
        </table></div>
      </Card>
    </div>
  );
}
const fmtDetail = (d: Record<string, unknown>) => Object.entries(d).map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`).join(" · ");

interface Issuer { id: string; name: string; kind: string; accredited: boolean; about?: string; contact?: string; created_at: string; merchants: number }

export function IssuersView({ onChange }: { onChange: () => void }) {
  const is = useLoad(() => call<{ issuers: Issuer[] }>("/bank/issuers").then((r) => r.issuers));
  const [confirm, setConfirm] = useState<Issuer | null>(null);
  const [busy, setBusy] = useState(false);
  const set = async (i: Issuer, accredited: boolean) => {
    setBusy(true);
    try {
      await call(`/bank/issuers/${i.id}/accreditation`, { accredited });
      toast(accredited ? `${i.name} re-accredited` : `${i.name} suspended: its credentials now count as stale`);
      setConfirm(null); is.reload(); onChange();
    } catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };
  if (!is.data) return <><ErrorNote error={is.error} /><p className="empty">Loading…</p></>;
  return (
    <>
      <div className="grid-2">
        {is.data.map((i) => (
          <Card key={i.id} dark={!i.accredited}>
            <div className="stack">
              <div className="row between" style={{ alignItems: "flex-start" }}>
                <div className="stack" style={{ gap: 4 }}><p className="eyebrow">{title(i.kind)}</p><h3 className="bk-tile-title">{i.name}</h3></div>
                <Tag value={i.accredited ? "accredited" : "suspended"} />
              </div>
              {i.about && <p className="small muted">{i.about}</p>}
              {i.contact && <p className="tiny faint">{i.contact}</p>}
              <div className="row between wrap">
                <span className="small"><b className="num">{i.merchants}</b> <span className="muted">merchant{i.merchants === 1 ? "" : "s"} vouched</span></span>
                {i.accredited
                  ? <button className="btn sm" onClick={() => setConfirm(i)}>Suspend</button>
                  : <button className="btn sm ink" disabled={busy} onClick={() => set(i, true)}>Re-accredit</button>}
              </div>
            </div>
          </Card>))}
      </div>
      <Sheet open={!!confirm} onClose={() => setConfirm(null)} title="Suspend this issuer?">
        {confirm && <div className="stack">
          <p><b>{confirm.name}</b> vouches for {confirm.merchants} merchant{confirm.merchants === 1 ? "" : "s"}.</p>
          <p className="notice warn">Every credential it signed will count as stale immediately. Payers checking those merchants will no longer see them as Verified until you re-accredit.</p>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="btn ghost" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="btn danger" disabled={busy} onClick={() => set(confirm, false)}>Suspend issuer</button>
          </div>
        </div>}
      </Sheet>
    </>
  );
}

interface Mer { id: string; name: string; issuer: string | null; flagged: boolean | null; reason?: string; at?: string }

export function MerchantsView() {
  // Flag state comes from the bank API; the audit log adds the latest reason and time.
  const ms = useLoad(async () => {
    const [list, au] = await Promise.all([call("/bank/merchants"), loadAudit()]);
    const by = new Map<string, Mer>(list.merchants.map((m: any) =>
      [m.id, { id: m.id, name: m.display_name, issuer: m.issuer, flagged: m.partner_flag }]));
    for (const e of [...au.events].reverse()) if ((e.action === "merchant.flagged" || e.action === "merchant.unflagged") && by.has(e.object_id!))
      by.set(e.object_id!, { ...by.get(e.object_id!)!, reason: String(e.detail.reason ?? ""), at: e.at });
    return [...by.values()].sort((a, b) => Number(!!b.flagged) - Number(!!a.flagged) || a.name.localeCompare(b.name));
  });
  const [edit, setEdit] = useState<{ m: Mer; flag: boolean } | null>(null);
  const [other, setOther] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!edit || !reason.trim()) return;
    setBusy(true);
    try {
      await call(`/bank/merchants/${encodeURIComponent(edit.m.id)}/flag`, { flagged: edit.flag, reason: reason.trim() });
      toast(edit.flag ? `${edit.m.name} flagged: checks now advise STOP` : `${edit.m.name} unflagged`);
      setEdit(null); setReason(""); ms.reload();
    } catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };

  if (!ms.data) return <><ErrorNote error={ms.error} /><p className="empty">Loading…</p></>;
  return (
    <div className="stack-lg">
      <Card title={`${ms.data.length} merchants`} action={<span className="faint small">all registered merchants</span>}>
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Merchant</th><th>Vouched by</th><th>Partner flag</th><th /></tr></thead>
          <tbody>{ms.data.map((m) => (
            <tr key={m.id}>
              <td><b>{m.name}</b><div className="mono faint">{m.id}</div></td>
              <td className="small">{m.issuer ?? "—"}</td>
              <td>{m.flagged ? <><Tag value="STOP_ADVISED">flagged</Tag>{m.at && <div className="tiny faint">{m.reason} · {ago(m.at)}</div>}</>
                : m.flagged === false && m.at ? <span className="small muted">cleared {ago(m.at)}</span> : <span className="faint small">—</span>}</td>
              <td style={{ textAlign: "right" }}>
                <button className={`btn sm ${m.flagged ? "" : "ghost"}`} onClick={() => { setReason(""); setEdit({ m, flag: !m.flagged }); }}>{m.flagged ? "Unflag" : "Flag"}</button>
              </td>
            </tr>))}</tbody>
        </table></div>
      </Card>
      <Card tight title="Flag by merchant ID" action={<span className="faint small">for merchants not in the directory</span>}>
        <form className="row" onSubmit={(e) => { e.preventDefault(); other.trim() && (setReason(""), setEdit({ m: { id: other.trim(), name: other.trim(), issuer: null, flagged: null }, flag: true })); }}>
          <input className="input grow" placeholder="mer_…" aria-label="Merchant ID" value={other} onChange={(e) => setOther(e.target.value)} />
          <button className="btn" disabled={!other.trim()}>Flag…</button>
        </form>
      </Card>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={edit?.flag ? "Flag merchant" : "Remove flag"}>
        {edit && <form className="stack" onSubmit={(e) => { e.preventDefault(); submit(); }}>
          <p><b>{edit.m.name}</b> <span className="mono faint">{edit.m.id}</span></p>
          {edit.flag && <p className="notice bad">Every check of this merchant will advise STOP (rule R1) until the flag is removed.</p>}
          <label className="field">Reason (required, goes into the audit log)
            <textarea required maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={edit.flag ? "e.g. Complaints of fake refund calls" : "e.g. Investigation closed"} autoFocus />
          </label>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="btn ghost" onClick={() => setEdit(null)}>Cancel</button>
            <button className={`btn ${edit.flag ? "danger" : "ink"}`} disabled={busy || !reason.trim()}>{edit.flag ? "Flag merchant" : "Remove flag"}</button>
          </div>
        </form>}
      </Sheet>
    </div>
  );
}
