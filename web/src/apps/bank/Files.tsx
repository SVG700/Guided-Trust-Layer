// Shop files: the bank tracks shops, not single payments. One file per registered shop (all its UPI IDs, old and new)
// or per unregistered UPI ID. Open a file to see that shop's checks and payments, and assign an owner, status and note.
import { useEffect, useMemo, useState } from "react";
import { call } from "../../lib/api";
import { ago, rupees } from "../../lib/format";
import { Card, ErrorNote, Segmented, Stat, Tag, toast, useLoad } from "../../ui/kit";
import { StateTag, type CheckRow } from "./common";
import { EvidenceView, ReconView } from "./Evidence";

interface FileMeta { owner: string | null; status: Status; note: string; updated_by: string; updated_at: string }
interface FilesData { files: Record<string, FileMeta>; staff: string[] }
interface Merchant { id: string; display_name: string; issuer: string | null; vpas: string[]; partner_flag: boolean }
type Status = "open" | "watching" | "escalated" | "cleared";

export interface Shop {
  key: string; name: string; registered: boolean; issuer: string | null; flagged: boolean; vpas: string[]; checks: CheckRow[];
  warnings: number; stops: number; paid: number; paidPaise: number; problems: number; last: string; latest: string;
}

export const fileKey = (c: CheckRow) => c.merchant_id ?? `vpa:${c.vpa}`;
const RANK: Record<string, number> = { STOP_ADVISED: 3, CAUTION: 2, UNVERIFIED: 1, VERIFIED: 0 };
const PROBLEM = new Set(["PARTIAL", "MISMATCH", "REVERSED"]);
const STATUS: [Status, string, string][] = [  // value, label, tone (a Tag value that carries the colour)
  ["open", "Open", "superseded"], ["watching", "Watching", "CAUTION"], ["escalated", "Escalated", "STOP_ADVISED"], ["cleared", "Cleared", "VERIFIED"]];
const FileTag = ({ s }: { s: Status }) => { const [, l, tone] = STATUS.find(([k]) => k === s)!; return <Tag value={tone}>{l}</Tag>; };

/** Checks arrive newest first, so a shop's first check is its latest activity. */
function groupShops(checks: CheckRow[], merchants: Merchant[]): Shop[] {
  const by = new Map<string, CheckRow[]>();
  for (const c of checks) by.set(fileKey(c), [...(by.get(fileKey(c)) ?? []), c]);
  return [...by].map(([key, cs]) => {
    const m = merchants.find((x) => x.id === key);
    const paid = cs.filter((c) => ["success", "exception"].includes(c.payment?.psp_status ?? "")); // exception: money moved, not as approved
    return {
      key, checks: cs, registered: !!m, issuer: m?.issuer ?? null, flagged: !!m?.partner_flag,
      // The name the payer saw: the registry's, else the name written in the QR, else the UPI ID itself.
      name: m?.display_name ?? cs.find((c) => c.payee)?.payee ?? cs.find((c) => c.pn)?.pn ?? cs[0].vpa,
      vpas: [...new Set([...(m?.vpas ?? []), ...cs.map((c) => c.vpa)])],
      warnings: cs.filter((c) => c.state === "CAUTION").length, stops: cs.filter((c) => c.state === "STOP_ADVISED").length,
      paid: paid.length, paidPaise: paid.reduce((s, c) => s + (c.amount_paise ?? 0), 0),
      problems: cs.filter((c) => PROBLEM.has(c.payment?.recon_status ?? "") || c.payment?.psp_status === "exception").length,
      last: cs[0].at, latest: cs[0].state,
    };
  });
}

const needsLook = (s: Shop, f?: FileMeta) =>
  f?.status === "cleared" ? false : f?.status === "escalated" || f?.status === "watching" || s.stops + s.warnings + s.problems > 0;

export function FilesView({ checks, open, setOpen, sel, setSel, mode, setMode, onChange }: {
  checks: CheckRow[] | null; open: string | null; setOpen: (k: string | null) => void; sel: string | null; setSel: (id: string | null) => void;
  mode: "evidence" | "payment"; setMode: (m: "evidence" | "payment") => void; onChange: () => void;
}) {
  const ms = useLoad(() => call<{ merchants: Merchant[] }>("/bank/merchants").then((r) => r.merchants), []);
  const fs = useLoad(() => call<FilesData>("/bank/files"), [], 8000);
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"look" | "all" | "assigned">("look");
  const shops = useMemo(() => (checks && ms.data ? groupShops(checks, ms.data) : null), [checks, ms.data]);
  if (!shops || !fs.data) return <><ErrorNote error={ms.error || fs.error} /><p className="empty">Loading shop files…</p></>;
  const meta = fs.data.files;

  const shop = open ? shops.find((s) => s.key === open) : null;
  if (shop) return <FileView shop={shop} meta={meta[shop.key]} staff={fs.data.staff} back={() => { setOpen(null); setSel(null); }}
    onSaved={fs.reload} {...{ sel, setSel, mode, setMode, onChange }} />;

  const term = q.trim().toLowerCase();
  const rows = shops
    .filter((s) => !term || s.name.toLowerCase().includes(term) || s.vpas.some((v) => v.includes(term)))
    .filter((s) => show === "all" || (show === "assigned" ? !!meta[s.key]?.owner : needsLook(s, meta[s.key])))
    .sort((a, b) => Number(meta[b.key]?.status === "escalated") - Number(meta[a.key]?.status === "escalated")
      || RANK[b.latest] - RANK[a.latest] || b.last.localeCompare(a.last));
  return (
    <div className="stack-lg">
      <div className="row wrap between">
        <input className="input bk-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search shop files"
               placeholder="Search a shop or UPI ID" autoCapitalize="off" spellCheck={false} />
        <Segmented label="Which shop files" value={show} onChange={setShow}
          options={[["look", "Needs a look"], ["all", `All ${shops.length}`], ["assigned", "Assigned"]]} />
      </div>
      <Card title={`${rows.length} shop file${rows.length === 1 ? "" : "s"}`} action={<span className="faint small">from the latest {checks!.length} checks</span>}>
        {rows.length ? (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Shop</th><th>Latest verdict</th><th className="num">Checks</th><th className="num">Warnings</th>
              <th className="num">Paid</th><th className="num">Problems</th><th>File</th><th>Last activity</th></tr></thead>
            <tbody>{rows.map((s) => { const f = meta[s.key]; return (
              <tr key={s.key} className="clickable" tabIndex={0} onClick={() => setOpen(s.key)} onKeyDown={(e) => e.key === "Enter" && setOpen(s.key)}>
                <td><b>{s.name}</b><div className="mono faint">{s.vpas[0]}{s.vpas.length > 1 && ` +${s.vpas.length - 1}`}</div>
                  <div className="tiny faint">{s.registered ? `Registered · ${s.issuer ?? "issuer"}` : "Not registered"}</div></td>
                <td><StateTag s={s.latest} /></td>
                <td className="num">{s.checks.length}</td>
                <td className="num">{s.warnings + s.stops || <span className="faint">0</span>}</td>
                <td className="num">{rupees(s.paidPaise)}<div className="tiny faint">{s.paid} payment{s.paid === 1 ? "" : "s"}</div></td>
                <td className="num">{s.problems ? <b style={{ color: "var(--stop)" }}>{s.problems}</b> : <span className="faint">0</span>}</td>
                <td>{f ? <><FileTag s={f.status} /><div className="tiny faint">{f.owner ?? "Unassigned"}</div></> : <span className="faint small">New</span>}</td>
                <td className="small faint">{ago(s.last)}</td>
              </tr>); })}</tbody>
          </table></div>
        ) : <p className="empty">{term ? `No shop matches “${q}”.` : show === "look" ? "Nothing needs a look. Every shop is verified, or its file is cleared." : "No shop files yet."}</p>}
      </Card>
    </div>
  );
}

function FileView({ shop, meta, staff, back, onSaved, sel, setSel, mode, setMode, onChange }: {
  shop: Shop; meta?: FileMeta; staff: string[]; back: () => void; onSaved: () => void; sel: string | null; setSel: (id: string | null) => void;
  mode: "evidence" | "payment"; setMode: (m: "evidence" | "payment") => void; onChange: () => void;
}) {
  // Only this shop's checks reach the pickers; a selection from another shop falls back to this shop's latest.
  const mine = shop.checks.some((c) => c.id === sel) ? sel : null;
  return (
    <div className="stack-lg">
      <div><button className="btn sm ghost" onClick={back}>← All shop files</button></div>
      <div className="bk-hero">
        <Card>
          <div className="stack">
            <p className="eyebrow">{shop.registered ? `Registered shop · vouched by ${shop.issuer ?? "its issuer"}` : "Not registered · UPI ID only"}</p>
            <h2 className="display d-lg">{shop.name}</h2>
            <div className="row wrap"><StateTag s={shop.latest} />{shop.flagged && <Tag value="STOP_ADVISED">bank flag on</Tag>}
              {shop.vpas.map((v) => <span key={v} className="tag plain mono">{v}</span>)}</div>
            <div className="bk-kpi" style={{ marginTop: 8 }}>
              <Stat value={shop.checks.length} label="Checks" hint={`last ${ago(shop.last)}`} />
              <Stat value={shop.warnings + shop.stops} label="Warnings" hint={`${shop.stops} stop advised`} />
              <Stat value={rupees(shop.paidPaise)} label="Paid" hint={`${shop.paid} payment${shop.paid === 1 ? "" : "s"}`} />
              <Stat value={shop.problems} label="Payment problems" hint="partial, mismatch, reversed or not as approved" />
            </div>
          </div>
        </Card>
        <Assign key={shop.key + (meta?.updated_at ?? "")} shopKey={shop.key} meta={meta} staff={staff} onSaved={onSaved} />
      </div>
      <Segmented label="Shop file view" value={mode} onChange={setMode}
        options={[["evidence", `Checks (${shop.checks.length})`], ["payment", `Payments (${shop.checks.filter((c) => c.payment).length})`]]} />
      {mode === "evidence" ? <EvidenceView checks={shop.checks} sel={mine} setSel={setSel} />
        : <ReconView checks={shop.checks} sel={mine} setSel={setSel} onChange={onChange} />}
    </div>
  );
}

function Assign({ shopKey, meta, staff, onSaved }: { shopKey: string; meta?: FileMeta; staff: string[]; onSaved: () => void }) {
  const [owner, setOwner] = useState(meta?.owner ?? "");
  const [status, setStatus] = useState<Status>(meta?.status ?? "open");
  const [note, setNote] = useState(meta?.note ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setErr(null), [owner, status, note]);
  const changed = owner !== (meta?.owner ?? "") || status !== (meta?.status ?? "open") || note.trim() !== (meta?.note ?? "");
  async function save() {
    setBusy(true); setErr(null);
    try {
      await call(`/bank/files/${encodeURIComponent(shopKey)}`, { owner: owner || null, status, note });
      toast("Shop file updated. The change is in the audit log."); onSaved();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Card title="Assign" action={meta ? <span className="tiny faint">by {meta.updated_by} · {ago(meta.updated_at)}</span> : <span className="tiny faint">new file</span>}>
      <div className="stack">
        <label className="field">Owner
          <select value={owner} onChange={(e) => setOwner(e.target.value)}>
            <option value="">Unassigned</option>
            {staff.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <div className="stack" style={{ gap: 6 }}><span className="small" style={{ fontWeight: 600 }}>Status</span>
          <Segmented label="File status" value={status} onChange={setStatus} options={STATUS.map(([k, l]) => [k, l])} /></div>
        <label className="field">Note
          <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What you found, what happens next" /></label>
        <ErrorNote error={err} />
        <button className="btn ink" disabled={busy || !changed} onClick={save}>{busy ? "Saving…" : "Save"}</button>
      </div>
    </Card>
  );
}
