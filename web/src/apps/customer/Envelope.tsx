import { useEffect, useState } from "react";
import { apiUrl, call, token, type Lang } from "../../lib/api";
import { ago, rupees, when } from "../../lib/format";
import { verifySigned } from "../../lib/sig";
import { Icons } from "../../ui/Shell";
import { Sheet, Tag, toast } from "../../ui/kit";
import { t } from "./i18n";
import { activity } from "./Tabs";

export interface Approved { payment_id: string; envelope: any; envelope_sig: string; upi_deeplink: string; sigOk: boolean | null }

/** Opens the evidence pack HTML with the session token (a plain link could not carry it). */
export async function openEvidence(checkId: string) {
  const r = await fetch(apiUrl(`/evidence/${checkId}.html`), { headers: token() ? { Authorization: `Bearer ${token()}` } : {} });
  if (!r.ok) return toast("Could not open the evidence pack");
  window.open(URL.createObjectURL(new Blob([await r.text()], { type: "text/html" })), "_blank", "noopener");
}

/** Same signed record, another channel: branch staff scan this to open the evidence pack (no app or login needed). */
function BranchQR({ checkId }: { checkId: string }) {
  const [src, setSrc] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  useEffect(() => {
    if (!open || src) return;
    fetch(apiUrl(`/evidence/${checkId}/qr.png`), { headers: token() ? { Authorization: `Bearer ${token()}` } : {} })
      .then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => setSrc(URL.createObjectURL(b))).catch(() => toast("Could not make the branch QR"));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="env-card rise" style={{ ["--d" as any]: 3 }}>
      <div className="row between"><p className="eyebrow">At your bank branch</p>
        <button className="btn ghost sm" onClick={() => setOpen(!open)}>{open ? "Hide" : "Show QR"}</button></div>
      {open ? <div className="branch-qr">{src ? <img src={src} alt="QR code of this payment's evidence pack" width={176} height={176} /> : <p className="tiny faint">Making QR…</p>}
        <p className="tiny faint">Branch staff scan this to see the same signed record: what you approved, the warning shown and the bank reference.</p></div>
        : <p className="tiny faint">Need help in person? Show a QR of this record at any branch.</p>}
    </section>
  );
}

const STATUS: Record<string, [string, string]> = {
  approved: ["Waiting for your bank", "pending"], pending: ["Pending at the bank", "pending"], success: ["Paid", "success"],
  failed: ["Failed", "failed"], reversed: ["Reversed", "reversed"], cancelled: ["Cancelled", "failed"],
};
const RISKY = (d: any) => ["CAUTION", "STOP_ADVISED", "UNVERIFIED"].includes(d.envelope.signal.state) || d.user_override
  || ["MISMATCH", "REVERSED", "UNVERIFIED"].includes(d.recon_status);

/** The transaction envelope: what you approved, what our check said, and what the payment gateway reported. */
export function EnvelopeView({ id, fresh, lang, onClose }: { id: string; fresh?: boolean; lang: Lang; onClose: () => void }) {
  const [d, setD] = useState<any>(null);
  const [sigOk, setSigOk] = useState<boolean | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const load = () => call(`/payments/${id}`).then((x) => { setD(x); verifySigned({ result: x.envelope, sig: x.envelope_sig }).then(setSigOk); })
    .catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (err) return <div className="stage stage-in"><div className="screen"><p className="notice bad">{err}</p><button className="btn" onClick={onClose}>Back</button></div></div>;
  if (!d) return <div className="stage"><p className="empty">Opening envelope…</p></div>;
  const e = d.envelope, [statusText, tone] = STATUS[d.psp_status] ?? [d.psp_status, ""];
  const risky = RISKY(d), paid = d.psp_status === "success";
  // Reconciliation is worth a second badge only when it says something the status does not ("matched", "mismatch").
  const recon = d.recon_status && ![d.psp_status, statusText.toLowerCase()].includes(d.recon_status.toLowerCase()) ? d.recon_status : null;

  return (
    <div className="stage stage-in">
      <header className="flow-bar"><button className="btn ghost icon-btn" onClick={onClose} aria-label="Back">←</button>
        <span className="eyebrow">Transaction envelope</span><span style={{ width: 44 }} /></header>
      <div className="screen">
        <section className={`receipt-hero ${fresh ? "fresh" : ""} tone-${tone}`}>
          <div className="seal" aria-hidden="true">
            {paid ? <svg viewBox="0 0 48 48" className="vf-tick"><path d="M13 25 L21 33 L36 16" /></svg>
              : d.psp_status === "failed" || d.psp_status === "reversed" ? <span className="seal-x">✕</span> : <span className="seal-wait" />}
          </div>
          <p className="display d-lg num">{rupees(e.amount_paise)}</p>
          <p className="muted">to <b>{e.payee.display_name ?? e.payee.vpa}</b></p>
          <div className="row wrap" style={{ justifyContent: "center" }}><Tag value={tone}>{statusText}</Tag>{recon && <Tag value={recon}>{recon.toLowerCase()}</Tag>}</div>
        </section>

        {risky && !d.report && (
          <button className="golden rise" onClick={() => setReporting(true)}>
            <span className="g-ic">!</span>
            <span><b>Something wrong? Report it now</b><span className="tiny">Reports in the first hour have the best chance of freezing the money.</span></span>
          </button>
        )}
        {d.report && <p className="notice ok">Reported · ref <b className="mono">{d.report.ref}</b> · {ago(d.report.at)}. {d.report.status === "emailed" ? "Demo: e-mailed to the team inbox in place of the bank and 1930." : "Demo: saved on our server."}</p>}

        <section className="env-card rise" style={{ ["--d" as any]: 1 }}>
          <p className="eyebrow">Payment gateway</p>
          <dl className="kv">
            <dt>UTR</dt><dd className="mono">{d.utr ?? (["failed", "cancelled"].includes(d.psp_status) ? "none, payment did not complete" : "not issued yet")}</dd>
            <dt>Our reference</dt><dd className="mono">{d.tr}</dd>
            <dt>To UPI ID</dt><dd className="mono">{d.vpa}</dd>
            <dt>Approved</dt><dd>{when(d.created_at)}</dd>
            <dt>Bank status</dt><dd>{statusText}{recon ? ` · ${recon.toLowerCase()}` : ""}</dd>
            {d.events.some((ev: any) => ev.source === "sandbox_upi") && <><dt>Paid with</dt><dd>Sandbox UPI · demo money</dd></>}
          </dl>
          {d.events.length > 0 && <ol className="timeline">{d.events.map((ev: any, i: number) => (
            <li key={i}><span className="dot" /><span><b>{ev.type}</b> · {rupees(ev.amount_paise)} · UTR <span className="mono">{ev.utr}</span><span className="tiny faint" style={{ display: "block" }}>{when(ev.at)} · {ev.sig_valid ? "signed by gateway ✓" : "signature FAILED"}</span></span></li>
          ))}</ol>}
          {d.upi_results?.length > 0 && <><p className="eyebrow" style={{ marginTop: 12 }}>UPI app log</p>
            <ol className="timeline">{d.upi_results.map((u: any, i: number) => (
              <li key={i}><span className="dot" /><span><b>{u.status}</b> · {u.source === "upi_app" ? "reported by your UPI app" : "you told us"}
                {u.response_code && <> · code <span className="mono">{u.response_code}</span></>}
                {u.txn_id && <> · txn <span className="mono">{u.txn_id}</span></>}
                {u.approval_ref && <> · UPI ref <span className="mono">{u.approval_ref}</span></>}
                <span className="tiny faint" style={{ display: "block" }}>{when(u.at)}</span></span></li>
            ))}</ol></>}
        </section>

        <section className="env-card rise" style={{ ["--d" as any]: 2 }}>
          <p className="eyebrow">Our check before you paid</p>
          <dl className="kv">
            <dt>Verdict</dt><dd><Tag value={e.signal.state} /> rule {e.signal.rule_id}</dd>
            <dt>Payee level</dt><dd>I{e.payee.identity_level ?? 0}</dd>
            {e.intent?.category && <><dt>You said</dt><dd>{e.intent.category}{e.intent.max_amount_paise ? ` · up to ${rupees(e.intent.max_amount_paise)}` : ""}</dd></>}
            <dt>Warning</dt><dd>{d.user_override ? "You paid after a warning" : "None"}{e.hold_outcome ? ` · hold: ${e.hold_outcome.replace("_", " ")}` : ""}</dd>
            <dt>Envelope</dt><dd>{sigOk === null ? "signature not checkable in this browser" : sigOk ? "sealed and signed ✓" : "signature FAILED"}</dd>
          </dl>
        </section>
        <BranchQR key={d.check_id} checkId={d.check_id} />
      </div>
      <div className="stage-foot">
        {!d.report && !risky && <button className="btn report block" onClick={() => setReporting(true)}><span className="g-ic" aria-hidden="true">!</span>{t(lang, "report")}</button>}
        <div className="row">
          <button className="btn grow" onClick={() => openEvidence(d.check_id)}>{Icons.file}Evidence</button>
          <button className="btn ink grow" onClick={onClose}>{t(lang, "done")}</button>
        </div>
      </div>
      <Sheet open={reporting} onClose={() => setReporting(false)} title={t(lang, "report")}>
        <Report id={id} amount={e.amount_paise} onSent={() => load()} />
      </Sheet>
    </div>
  );
}

const REASONS = [["scam", "It was a scam / fraud"], ["wrong_payee", "Sent to the wrong person"], ["not_received", "Shop says it didn't arrive"], ["other", "Something else"]] as const;
const SEND = ["Sealing envelope + evidence", "Sending to your bank's fraud desk", "Filing the 1930 cybercrime complaint"];

/** One tap: everything the bank and police need, already filled in. */
function Report({ id, amount, onSent }: { id: string; amount: number; onSent: () => void }) {
  const [reason, setReason] = useState<string>("scam");
  const [note, setNote] = useState("");
  const [step, setStep] = useState(-1);
  const [pk, setPk] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  async function send() {
    setErr(null); setStep(0);
    const tick = setInterval(() => setStep((s) => Math.min(s + 1, SEND.length - 1)), 420);
    try {
      const [r] = await Promise.all([call<any>(`/payments/${id}/report`, { reason, note }), new Promise((ok) => setTimeout(ok, 420 * SEND.length))]);
      setStep(SEND.length); setPk({ ...r.result, mail_draft: r.mail_draft }); onSent(); navigator.vibrate?.(20);
    } catch (e: any) { setErr(e.message); setStep(-1); } finally { clearInterval(tick); }
  }

  if (pk) return (
    <div className="stack-lg stage-in">
      <div className="sent-badge"><svg viewBox="0 0 48 48" className="vf-tick"><path d="M13 25 L21 33 L36 16" /></svg></div>
      <div className="stack" style={{ textAlign: "center", gap: 6 }}>
        <h3 className="display d-md">Report sent</h3>
        <p className="mono">{pk.ref}</p>
        <p className="small muted">Filed {pk.minutes_after_payment} min after the payment{pk.minutes_after_payment <= 60 ? ", inside the golden hour" : ""}.</p>
        <p className={`notice ${pk.delivery?.status === "emailed" ? "ok" : "warn"}`}>
          {pk.delivery?.status === "emailed" ? `Demo: e-mailed to ${pk.delivery.to} in place of the bank and 1930.`
            : pk.delivery?.status === "failed" ? "Demo: saved, but the e-mail could not be sent. Check the mail settings."
            : "Demo: saved on our server. Tap below to e-mail it from your phone."}</p>
        {pk.delivery?.status !== "emailed" && pk.mail_draft && (
          <a className="btn primary block" href={pk.mail_draft}>Send report by Gmail</a>
        )}
      </div>
      <ol className="layers" style={{ maxWidth: "none" }}>
        {pk.routed_to.map((r: any) => <li key={r.to} className="done"><span className="dot" /><span><b>{r.to}</b><span className="tiny faint" style={{ display: "block" }}>{r.asks}</span></span></li>)}
      </ol>
      <p className="tiny faint">Includes UTR {pk.payment.utr.join(", ") || "—"}, {rupees(pk.payment.amount_paise)} to {pk.payment.to_vpa}, the warning we showed, and the evidence hash.</p>
      <div className="row">
        <a className="btn danger grow" href="tel:1930">Call 1930 now</a>
        <a className="btn grow" href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer">cybercrime.gov.in</a>
      </div>
      <p className="tiny faint">A real complaint still needs your call or the portal; this packet makes it a two-minute job.</p>
    </div>
  );

  return (
    <div className="stack-lg report-form">
      <p className="small muted">We'll send the sealed envelope for this {rupees(amount)} payment: UTR, payee UPI ID, time, the warning we showed, and the evidence pack.</p>
      <div className="stack" role="radiogroup" aria-label="What happened?">
        {REASONS.map(([k, l]) => <button key={k} role="radio" aria-checked={reason === k} className="choice" onClick={() => setReason(k)} disabled={step >= 0}>{l}</button>)}
      </div>
      <label className="field">Anything else? (optional)<textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="e.g. caller said he was from the bank" disabled={step >= 0} /></label>
      {step >= 0 && <ol className="layers">{SEND.map((l, i) => <li key={l} className={i < step ? "done" : i === step ? "now" : ""}><span className="dot" /><span>{l}</span></li>)}</ol>}
      {err && <p className="notice bad" role="alert">{err}</p>}
      <button className="btn report lg block" disabled={step >= 0} onClick={send}>{step >= 0 ? "Sending…" : "Send to bank + cybercrime"}</button>
    </div>
  );
}

/** Payment history: every envelope on this phone, newest first. */
export function History({ lang, onOpen }: { lang: Lang; onOpen: (paymentId: string) => void }) {
  const items = activity();
  const paid = items.filter((a) => a.payment_id);
  return (
    <div className="screen stage-in">
      <h2 className="display d-md">{t(lang, "history")}</h2>
      <p className="small muted">Every payment keeps a sealed envelope. Open one to see gateway details or report a problem.</p>
      {!items.length && <p className="empty">No payments yet. Scan a QR to start.</p>}
      <div className="stack" style={{ gap: 8 }}>
        {items.map((a, i) => (
          <button key={a.check_id} className="tx rise" style={{ ["--d" as any]: Math.min(i, 8) }}
            onClick={() => (a.payment_id ? onOpen(a.payment_id) : openEvidence(a.check_id))}>
            <div className={`tx-ic s-${a.state}`}>{a.name[0]}</div>
            <div style={{ minWidth: 0 }}><div className="tx-name">{a.name}</div>
              <div className="tiny faint">{ago(a.at)} · {a.payment_id ? "envelope" : "checked, not paid"}</div></div>
            <div style={{ textAlign: "right" }}><div className="num" style={{ fontWeight: 600 }}>{rupees(a.amount)}</div><Tag value={a.state} /></div>
          </button>
        ))}
      </div>
      {paid.length > 0 && <p className="tiny faint" style={{ textAlign: "center" }}>{paid.length} envelope{paid.length > 1 ? "s" : ""} stored on this phone</p>}
    </div>
  );
}
