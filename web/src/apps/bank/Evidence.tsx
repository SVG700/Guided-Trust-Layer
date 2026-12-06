import { useState } from "react";
import { call } from "../../lib/api";
import { rupees, title, when } from "../../lib/format";
import { verifySigned } from "../../lib/sig";
import { Card, ErrorNote, Tag, toast, useLoad } from "../../ui/kit";
import { StateTag, Status, download, openPrintable, ruleLabel, short, type CheckRow } from "./common";

/** Fetches a signed pack, keeping {result, sig} for download and checking the signature in this browser. */
async function loadPack(id: string) {
  const raw = await call<{ result: any; sig: string }>(`/evidence/${id}`);
  return { raw, pack: raw.result, sigOk: await verifySigned(raw) };
}

function Picker({ rows, sel, setSel, empty, recon }: { rows: CheckRow[]; sel: string | null; setSel: (id: string) => void; empty: string; recon?: boolean }) {
  return (
    <Card tight title={`${rows.length} to pick from`}>
      {rows.length ? (
        <div className="bk-pick">
          {rows.map((c) => (
            <button key={c.id} aria-current={sel === c.id} onClick={() => setSel(c.id)}>
              <div className="row between"><b className="small">{c.payee ?? c.pn ?? "Unknown payee"}</b><span className="small num">{rupees(c.amount_paise)}</span></div>
              <div className="row between"><span className="tiny faint mono">{c.vpa}</span>
                {recon ? <Status v={c.payment?.recon_status ?? c.payment?.psp_status} /> : <StateTag s={c.state} />}</div>
            </button>))}
        </div>
      ) : <p className="empty">{empty}</p>}
    </Card>
  );
}

const Seal = ({ ok, yes, no, none }: { ok: boolean | null | undefined; yes: string; no: string; none?: string }) =>
  <div className={`bk-seal ${ok == null ? "plain" : ok ? "ok" : "bad"}`}>{ok == null ? "○" : ok ? "✓" : "✕"} {ok == null ? none : ok ? yes : no}</div>;

export function EvidenceView({ checks, sel, setSel }: { checks: CheckRow[] | null; sel: string | null; setSel: (id: string) => void }) {
  const id = sel ?? checks?.[0]?.id ?? null;
  const ev = useLoad(() => (id ? loadPack(id) : Promise.resolve(null)), [id]);
  if (!checks) return <p className="empty">Loading…</p>;
  const d = ev.data, p = d?.pack, c = p?.check, pay = p?.payment;
  return (
    <div className="bk-split">
      <Picker rows={checks} sel={id} setSel={setSel} empty="No checks yet." />
      <div className="stack-lg">
        <ErrorNote error={ev.error} />
        {!id ? <p className="empty">Pick a check.</p> : !p || p.check.id !== id ? <p className="empty">Loading pack…</p> : (<>
          <Card>
            <div className="row between wrap" style={{ alignItems: "flex-start" }}>
              <div className="stack" style={{ gap: 6 }}>
                <p className="eyebrow">Evidence pack · simulated · <span className="mono" style={{ textTransform: "none", letterSpacing: 0 }}>{p.evidence_id}</span></p>
                <h2 className="display d-lg">{c.payee?.display_name ?? c.parsed.pn ?? "Unknown payee"}</h2>
                <div className="row wrap"><StateTag s={c.signal.state} /><span className="tag plain">{c.signal.rule_id} · {ruleLabel(c.signal.rule_id)}</span></div>
              </div>
              <div className="row wrap">
                <button className="btn" onClick={() => download(`${p.evidence_id}.json`, d!.raw)}>Download</button>
                <button className="btn ink" onClick={() => openPrintable(id)}>Open printable</button>
              </div>
            </div>
            <div className="grid-2" style={{ marginTop: 18 }}>
              <Seal ok={d!.sigOk} yes="Signature verified in this browser" no="Signature does NOT match" none="This browser can't check Ed25519" />
              <Seal ok={p.audit_chain_intact} yes="Audit chain intact" no="Audit chain broken" />
            </div>
          </Card>

          <CaseNote id={id} />

          <div className="grid-2">
            <Card title="Check">
              <dl className="kv">
                <dt>Checked</dt><dd>{when(c.at)}</dd>
                <dt>Channel</dt><dd>{c.channel ?? "—"}</dd>
                <dt>Pays to</dt><dd className="mono">{c.parsed.pa}</dd>
                <dt>Name on QR</dt><dd>{c.parsed.pn ?? "—"}</dd>
                <dt>QR signed</dt><dd>{title(c.parsed.sign_status ?? "absent")}</dd>
                <dt>Stated intent</dt><dd>{fmtIntent(c.inputs?.intent)}</dd>
                <dt>Shown to user</dt><dd>{c.shown_to_user?.headline ? <><b>{c.shown_to_user.headline}</b> {c.shown_to_user.line}</> : "—"}</dd>
              </dl>
            </Card>
            <Card title="Payee & signal">
              <dl className="kv">
                <dt>Registry name</dt><dd>{c.payee?.display_name ?? "Not in registry"}</dd>
                <dt>Who vouches</dt><dd>{c.payee?.issuer?.name ?? "Nobody"}{c.payee?.issuer && !c.payee.issuer.accredited && <> <Tag value="suspended" /></>}</dd>
                <dt>Identity / presence</dt><dd>L{c.payee?.identity_level ?? 0} / L{c.payee?.presence_level ?? 0}</dd>
                <dt>Credential</dt><dd>{c.payee?.credential ? <span className="mono">{c.payee.credential.id}</span> : "—"}</dd>
                <dt>Action</dt><dd>{title(c.signal.action)}</dd>
                <dt>Reasons</dt><dd><div className="bk-reasons">{c.signal.reasons.map((r: string) => <span key={r} className="tag plain">{title(r)}</span>)}</div></dd>
              </dl>
            </Card>
          </div>

          <div className="grid-2">
            <Card title="Payment envelope">
              {pay ? <Envelope pay={pay} /> : <p className="empty">No payment was approved from this check.</p>}
            </Card>
            <Card dark title="PSP timeline">
              <ol className="bk-tl">{p.timeline.map((t: any, i: number) => (
                <li key={i}><div><div className="small">{t.what}</div><div className="tiny faint">{when(t.at)}</div></div></li>))}</ol>
            </Card>
          </div>

          <Card title="Audit trail for this check" action={<span className="faint small">{p.audit.length} {p.audit.length === 1 ? "entry" : "entries"}</span>}>
            {p.audit.length ? <div className="table-wrap"><table className="table">
              <thead><tr><th>Seq</th><th>Time</th><th>Actor</th><th>Action</th><th>Hash</th></tr></thead>
              <tbody>{p.audit.map((a: any) => <tr key={a.seq}><td className="num">#{a.seq}</td><td className="small">{when(a.at)}</td>
                <td className="mono">{a.actor}</td><td>{a.action}</td><td className="bk-hash" title={a.hash}>{short(a.hash)}</td></tr>)}</tbody>
            </table></div> : <p className="empty">No audit entries reference this check.</p>}
          </Card>
        </>)}
      </div>
    </div>
  );
}

const fmtIntent = (i: any) => (!i ? "—" : typeof i === "string" ? i : [i.category, i.direction, i.amount_paise && rupees(i.amount_paise)].filter(Boolean).join(" · ") || "—");

function Envelope({ pay }: { pay: any }) {
  const e = pay.envelope;
  return (
    <dl className="kv">
      <dt>Payment ID</dt><dd className="mono">{pay.id}</dd>
      <dt>Amount</dt><dd className="num"><b>{rupees(pay.amount_paise)}</b> {e?.currency}</dd>
      <dt>Pays to</dt><dd className="mono">{pay.vpa}</dd>
      <dt>Reference</dt><dd className="mono">{pay.tr}</dd>
      <dt>Valid</dt><dd>{when(e?.issued_at)} → {when(e?.expires_at)}</dd>
      <dt>Override</dt><dd>{pay.user_override ? <Tag value="STOP_ADVISED">paid despite warning</Tag> : "No"}</dd>
      <dt>Hold outcome</dt><dd>{pay.hold_outcome ? title(pay.hold_outcome) : "—"}</dd>
      <dt>Envelope sig</dt><dd>{pay.envelope_sig_valid ? "valid (server key srv-1)" : "INVALID"}</dd>
      <dt>Status</dt><dd className="row"><Status v={pay.psp_status} /><Status v={pay.recon_status} /></dd>
      {/* What the payer's phone reported: a claim, never proof; only the signed gateway event moves the money status. */}
      {pay.payer_status && <><dt>Payer's phone said</dt><dd>{title(pay.payer_status)} <span className="tiny faint">(not proof)</span></dd></>}
    </dl>
  );
}

const SIMS: [string, string][] = [["pending", "Pending"], ["success", "Success"], ["failure", "Failure"], ["reversal", "Reversal"]];

export function ReconView({ checks, sel, setSel, onChange }:
  { checks: CheckRow[] | null; sel: string | null; setSel: (id: string) => void; onChange: () => void }) {
  const paid = checks?.filter((c) => c.payment) ?? [];
  const id = paid.some((c) => c.id === sel) ? sel : paid[0]?.id ?? null;
  const ev = useLoad(() => (id ? loadPack(id) : Promise.resolve(null)), [id]);
  const [busy, setBusy] = useState(false);
  if (!checks) return <p className="empty">Loading…</p>;
  const pay = ev.data?.pack.check.id === id ? ev.data?.pack.payment : null;
  const settled = ["success", "exception", "reversed"].includes(pay?.psp_status);

  const sim = async (kind: string, over: { amount_paise?: number; vpa?: string } = {}) => {
    setBusy(true);
    try {
      const r = await call("/psp/simulate", { payment_id: pay.id, kind, ...over });
      toast(`PSP ${r.type}: ${r.recon_status}`);
      ev.reload(); onChange();
    } catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="bk-split">
      <Picker recon rows={paid} sel={id} setSel={setSel} empty="No approved payments yet. Run scenarios 15–17 in the payer app." />
      <div className="stack-lg">
        <ErrorNote error={ev.error} />
        {!id ? <p className="empty">Pick a payment.</p> : !pay ? <p className="empty">Loading…</p> : (<>
          <Card>
            <div className="row between wrap" style={{ alignItems: "flex-start" }}>
              <div className="stack" style={{ gap: 6 }}>
                <p className="eyebrow">Payment record · {pay.tr}</p>
                <h2 className="display d-xl num">{rupees(pay.amount_paise)}</h2>
                <p className="muted">to <span className="mono">{pay.vpa}</span></p>
              </div>
              <div className="stack" style={{ gap: 8, justifyItems: "end" }}>
                <span className="eyebrow">Reconciliation</span>
                {pay.recon_status ? <Tag value={pay.recon_status} /> : <span className="tag">awaiting PSP</span>}
              </div>
            </div>
          </Card>

          <div className="grid-2">
            <Card title="Envelope (what was approved)"><Envelope pay={pay} /></Card>
            <Card dark title="Drive the simulated PSP">
              <div className="stack">
                <p className="small" style={{ color: "var(--on-tile-2)" }}>Sends a webhook signed with the mock PSP key; it is reconciled against the envelope.</p>
                {/* Mirrors backend payments._can_move: a paid payment can only be reversed, a reversal is final. */}
                {settled && <p className="tiny" style={{ color: "var(--on-tile-2)" }}>{pay.psp_status === "reversed" ? "Reversed: final, nothing can change it now."
                  : "Already paid: only a reversal changes it now. Pick a payment awaiting the PSP to try the others."}</p>}
                <div className="row wrap">{SIMS.map(([k, l]) => <button key={k} className="btn sm" disabled={busy || (settled && (k !== "reversal" || pay.psp_status === "reversed"))} onClick={() => sim(k)}>{l}</button>)}</div>
                <div className="divider" />
                <p className="tiny" style={{ color: "var(--on-tile-2)" }}>Wrong settlement demos</p>
                <div className="row wrap">
                  <button className="btn sm" disabled={busy || settled || pay.amount_paise < 2} onClick={() => sim("success", { amount_paise: Math.floor(pay.amount_paise / 2) })}>Short amount → Partial</button>
                  <button className="btn sm" disabled={busy || settled} onClick={() => sim("success", { amount_paise: pay.amount_paise + 10000 })}>Over amount → Mismatch</button>
                  <button className="btn sm" disabled={busy || settled} onClick={() => sim("success", { vpa: "someone.else@demo" })}>Other payee → Mismatch</button>
                </div>
              </div>
            </Card>
          </div>

          <Card title="PSP events" action={<span className="faint small">{pay.events.length} received</span>}>
            {pay.events.length ? <div className="table-wrap"><table className="table">
              <thead><tr><th>Received</th><th>Type</th><th>Amount</th><th>VPA</th><th>UTR</th><th>Signature</th><th>Result</th></tr></thead>
              <tbody>{pay.events.map((e: any, i: number) => (
                <tr key={i}><td className="small">{when(e.at)}</td><td>{e.type}</td>
                  <td className="num" style={e.amount_paise !== pay.amount_paise ? { color: "var(--stop)", fontWeight: 600 } : undefined}>{rupees(e.amount_paise)}</td>
                  <td className="mono" style={e.vpa !== pay.vpa ? { color: "var(--stop)" } : undefined}>{e.vpa}</td>
                  <td className="mono">{e.utr}</td><td>{e.sig_valid ? "valid" : <Tag value="failure">invalid</Tag>}</td>
                  <td><Status v={e.recon_status} /></td></tr>))}</tbody>
            </table></div> : <p className="empty">No PSP events yet. Use the buttons above.</p>}
          </Card>
        </>)}
      </div>
    </div>
  );
}

/** The AI part of the workbench: a four-line case note for the fraud desk. The rules decided; this only writes it up. */
function CaseNote({ id }: { id: string }) {
  const [note, setNote] = useState<{ note: string; by: string; for: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const shown = note?.for === id ? note : null;
  async function write() {
    setBusy(true); setErr(null);
    try { setNote({ ...(await call<{ note: string; by: string }>(`/evidence/${id}/summary`, {})), for: id }); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  return (
    <Card title="Case note for the fraud desk" action={<button className="btn sm ink" disabled={busy} onClick={write}>{busy ? "Writing…" : shown ? "Rewrite" : "Write case note"}</button>}>
      <ErrorNote error={err} />
      {shown ? <div className="stack">
        <p className="bk-note">{shown.note}</p>
        <p className="tiny faint">{shown.by === "claude" ? "Drafted by Claude from the signed evidence pack (masked UPI ID, no payer identity)." : "Drafted from a fixed template (no AI key on this server)."} The verdict itself came from fixed rules. Logged in the audit chain.
          {" "}<button className="btn ghost sm" onClick={() => navigator.clipboard?.writeText(shown.note).then(() => toast("Copied"))}>Copy</button></p>
      </div> : <p className="small muted">One click turns this pack into a four-line note: what happened, why it was flagged, where the money is, and the next step.</p>}
    </Card>
  );
}
