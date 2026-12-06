import { useEffect, useState } from "react";
import { apiUrl, call, token, type Lang } from "../../lib/api";
import { ago, rupees, when } from "../../lib/format";
import { verifySigned } from "../../lib/sig";
import { Icons } from "../../ui/Shell";
import { Tag, toast } from "../../ui/kit";
import { FocusSheet } from "./Flow";
import { CATEGORIES, type Key, t } from "./i18n";
import { shownState } from "./Signal";
import { activity } from "./Tabs";

const catName = (k: string, lang: Lang) => CATEGORIES.find(([c]) => c === k)?.[1][lang] ?? k;

export interface Approved { payment_id: string; envelope: any; envelope_sig: string; upi_deeplink: string; sigOk: boolean | null }

/** Opens the evidence pack HTML with the session token (a plain link could not carry it). */
export async function openEvidence(checkId: string, lang: Lang = "en") {
  const r = await fetch(apiUrl(`/evidence/${checkId}.html`), { headers: token() ? { Authorization: `Bearer ${token()}` } : {} }).catch(() => null);
  if (!r?.ok) return toast(t(lang, "evidenceFail"));
  window.open(URL.createObjectURL(new Blob([await r.text()], { type: "text/html" })), "_blank", "noopener");
}

/** Same signed record, another channel: branch staff scan this to open the evidence pack (no app or login needed). */
function BranchQR({ checkId, lang }: { checkId: string; lang: Lang }) {
  const [src, setSrc] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);
  useEffect(() => {
    if (!open || src) return;
    fetch(apiUrl(`/evidence/${checkId}/qr.png`), { headers: token() ? { Authorization: `Bearer ${token()}` } : {} })
      .then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => setSrc(URL.createObjectURL(b))).catch(() => toast(t(lang, "branchFail")));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="env-card rise" style={{ ["--d" as any]: 3 }}>
      <div className="row between"><p className="eyebrow">{t(lang, "branchTitle")}</p>
        <button className="btn ghost sm" aria-expanded={open} onClick={() => setOpen(!open)}>{t(lang, open ? "hide" : "showQr")}</button></div>
      {open ? <div className="branch-qr">{src ? <img src={src} alt={t(lang, "branchAlt")} width={176} height={176} /> : <p className="tiny faint">{t(lang, "makingQr")}</p>}
        <p className="tiny faint">{t(lang, "branchHow")}</p></div>
        : <p className="tiny faint">{t(lang, "branchHint")}</p>}
    </section>
  );
}

const STATUS: Record<string, [Key, string]> = {
  approved: ["stApproved", "pending"], pending: ["stPending", "pending"], success: ["stSuccess", "success"],
  failed: ["stFailed", "failed"], reversed: ["stReversed", "reversed"], cancelled: ["stCancelled", "failed"],
  exception: ["stException", "failed"],  // paid, but to another account, a part amount, or too late
};
// What the payer told us (payer_status): their word, shown as theirs, never as the bank's.
const SAID: Record<string, [Key, string]> = {
  success: ["saidPaid", "pending"], pending: ["saidPending", "pending"], failed: ["saidFailed", "failed"], cancelled: ["saidCancelled", "failed"],
};
// The gateway's event names and the pause's outcome, said in the payer's language.
const EVENT: Record<string, Key> = { success: "stSuccess", pending: "stPending", failure: "stFailed", reversal: "stReversed", cancelled: "stCancelled" };
const HOLD = ["waited", "asked_ok", "asked_stop", "skipped", "contact_approved", "cooled_off"];
const reconName = (r: string, lang: Lang) => ["MATCHED", "MISMATCH", "PARTIAL", "UNVERIFIED"].includes(r) ? t(lang, `rc_${r}` as Key) : r.toLowerCase();
const WAITING = ["approved", "pending"];  // the receipt keeps asking the gateway while the result is open
const POLL_FOR = 120_000;                 // then stops: a real UPI app never reports to us, so waiting longer shows nothing new
const RISKY = (d: any) => ["CAUTION", "STOP_ADVISED", "UNVERIFIED"].includes(d.envelope.signal.state) || d.user_override
  || ["MISMATCH", "REVERSED", "UNVERIFIED"].includes(d.recon_status) || d.psp_status === "exception";

/** The transaction envelope: what you approved, what our check said, and what the payment gateway reported. */
export function EnvelopeView({ id, fresh, lang, onClose }: { id: string; fresh?: boolean; lang: Lang; onClose: () => void }) {
  const [d, setD] = useState<any>(null);
  const [sigOk, setSigOk] = useState<boolean | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const load = () => call(`/payments/${id}`).then(async (x) => { setSigOk(await verifySigned({ result: x.envelope, sig: x.envelope_sig })); setD(x); })
    .catch((e) => setErr(e.message));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const [since] = useState(Date.now);
  const [polling, setPolling] = useState(true);
  const open = d && WAITING.includes(d.psp_status) && polling;
  useEffect(() => {  // every 3 s while the bank has not answered, for two minutes; a final status (or leaving) stops it
    if (!open) return;
    const t = setInterval(() => {
      if (Date.now() - since > POLL_FOR) return setPolling(false);
      if (document.visibilityState === "visible") call(`/payments/${id}`).then(setD).catch(() => {});
    }, 3000);
    return () => clearInterval(t);
  }, [open, id, since]);

  if (err) return <div className="stage stage-in"><div className="screen"><p className="notice bad" role="alert">{err}</p>
    <button className="btn" onClick={() => { setErr(null); load(); }}>{t(lang, "tryAgain")}</button><button className="btn" onClick={onClose}>{t(lang, "back")}</button></div></div>;
  if (!d) return <div className="stage"><p className="empty">{t(lang, "openingEnv")}</p></div>;
  const e = d.envelope, [statusKey] = STATUS[d.psp_status] ?? [null, ""], statusText = statusKey ? t(lang, statusKey) : d.psp_status;
  // No gateway answer yet: the headline is what the payer said (labelled as theirs), else "waiting".
  const said = d.psp_status === "approved" ? SAID[d.payer_status] : undefined;
  const [headKey, tone] = said ?? STATUS[d.psp_status] ?? [null, ""], headText = headKey ? t(lang, headKey) : d.psp_status;
  const risky = RISKY(d), paid = d.psp_status === "success" || said?.[0] === "saidPaid";
  // Reconciliation is worth a second badge only when it says something the status does not ("matched", "mismatch").
  const recon = d.recon_status && ![d.psp_status, statusText.toLowerCase()].includes(d.recon_status.toLowerCase()) ? d.recon_status : null;

  return (
    <div className="stage stage-in">
      <header className="flow-bar"><button className="btn ghost icon-btn" onClick={onClose} aria-label={t(lang, "back")}>←</button>
        <span className="eyebrow">{t(lang, "envTitle")}</span><span style={{ width: 44 }} /></header>
      <div className="screen">
        <section className={`receipt-hero ${fresh ? "fresh" : ""} tone-${tone}`}>
          <div className="seal" aria-hidden="true">
            {paid ? <svg viewBox="0 0 48 48" className="vf-tick"><path d="M13 25 L21 33 L36 16" /></svg>
              : d.psp_status === "failed" || d.psp_status === "reversed" || d.psp_status === "exception" || tone === "failed" ? <span className="seal-x">{d.psp_status === "exception" ? "!" : "✕"}</span> : <span className="seal-wait" />}
          </div>
          <p className="display d-lg num">{rupees(e.amount_paise)}</p>
          <p className="muted">{t(lang, "to")} <b>{e.payee.display_name ?? e.payee.vpa}</b></p>
          <div className="row wrap" style={{ justifyContent: "center" }} aria-live="polite"><Tag value={tone}>{headText}</Tag>{recon && <Tag value={recon}>{reconName(recon, lang)}</Tag>}</div>
          {said && <p className="tiny faint">{t(lang, "notConfirmed")}</p>}
          {open && !said && <p className="tiny faint">{t(lang, "stWaitingNote")}</p>}
        </section>
        {d.psp_status === "exception" && <p className="notice bad" role="alert">{t(lang, "exceptionNote")}</p>}

        {risky && !d.report && (
          <button className="golden rise" onClick={() => setReporting(true)}>
            <span className="g-ic">!</span>
            <span><b>{t(lang, "reportNow")}</b><span className="tiny">{t(lang, "goldenHour")}</span></span>
          </button>
        )}
        {d.report && <p className="notice ok">{t(lang, "reported")} · <b className="mono">{d.report.ref}</b> · {ago(d.report.at, lang)}. {t(lang, d.report.status === "emailed" ? "demoEmailed" : "demoSaved")}</p>}

        <section className="env-card rise" style={{ ["--d" as any]: 1 }}>
          <p className="eyebrow">{t(lang, "gateway")}</p>
          <dl className="kv">
            <dt>UTR</dt><dd className="mono">{d.utr ?? t(lang, ["failed", "cancelled"].includes(d.psp_status) ? "utrNone" : "utrNotYet")}</dd>
            <dt>{t(lang, "ourRef")}</dt><dd className="mono">{d.tr}</dd>
            <dt>{t(lang, "toUpiId")}</dt><dd className="mono">{d.vpa}</dd>
            <dt>{t(lang, "approvedAt")}</dt><dd>{when(d.created_at, lang)}</dd>
            <dt>{t(lang, "bankStatus")}</dt><dd>{statusText}{recon ? ` · ${reconName(recon, lang)}` : ""}</dd>
            {SAID[d.payer_status] && <><dt>{t(lang, "youReported")}</dt><dd>{t(lang, SAID[d.payer_status][0])}</dd></>}
            {d.events.some((ev: any) => ev.source === "sandbox_upi") && <><dt>{t(lang, "paidWith")}</dt><dd>{t(lang, "sandboxMoney")}</dd></>}
          </dl>
          {d.events.length > 0 && <ol className="timeline">{d.events.map((ev: any, i: number) => (
            <li key={i}><span className="dot" /><span><b>{EVENT[ev.type] ? t(lang, EVENT[ev.type]) : ev.type}</b> · {rupees(ev.amount_paise)}{ev.utr && <> · UTR <span className="mono">{ev.utr}</span></>}<span className="tiny faint" style={{ display: "block" }}>{when(ev.at, lang)} · {t(lang, ev.sig_valid ? "gwSigned" : "sigFail")}</span></span></li>
          ))}</ol>}
          {d.upi_results?.length > 0 && <><p className="eyebrow" style={{ marginTop: 12 }}>{t(lang, "upiLog")}</p>
            <ol className="timeline">{d.upi_results.map((u: any, i: number) => (
              <li key={i}><span className="dot" /><span><b>{EVENT[u.status] ? t(lang, EVENT[u.status]) : u.status}</b> · {t(lang, u.source === "upi_app" ? "byUpiApp" : "youToldUs")}
                {u.response_code && <> · code <span className="mono">{u.response_code}</span></>}
                {u.txn_id && <> · txn <span className="mono">{u.txn_id}</span></>}
                {u.approval_ref && <> · UPI ref <span className="mono">{u.approval_ref}</span></>}
                <span className="tiny faint" style={{ display: "block" }}>{when(u.at, lang)}</span></span></li>
            ))}</ol></>}
        </section>

        <section className="env-card rise" style={{ ["--d" as any]: 2 }}>
          <p className="eyebrow">{t(lang, "ourCheck")}</p>
          <dl className="kv">
            <dt>{t(lang, "verdict")}</dt><dd><Tag value={shownState(e.signal.state, sigOk)}>{t(lang, `v${shownState(e.signal.state, sigOk)}` as Key)}</Tag> {t(lang, "rule")} {e.signal.rule_id}</dd>
            <dt>{t(lang, "payeeLevel")}</dt><dd>I{e.payee.identity_level ?? 0}</dd>
            {e.intent?.category && <><dt>{t(lang, "youSaid")}</dt><dd>{catName(e.intent.category, lang)}{e.intent.max_amount_paise ? ` · ${t(lang, "upTo")} ${rupees(e.intent.max_amount_paise)}` : ""}</dd></>}
            <dt>{t(lang, "warning")}</dt><dd>{t(lang, d.user_override ? "paidAfterWarning" : "none")}{e.hold_outcome ? ` · ${t(lang, "pause")}: ${HOLD.includes(e.hold_outcome) ? t(lang, `ho_${e.hold_outcome}` as Key) : e.hold_outcome.replaceAll("_", " ")}` : ""}</dd>
            <dt>{t(lang, "envelope")}</dt><dd>{t(lang, sigOk === null ? "sigNA" : sigOk ? "sealed" : "sigFail")}</dd>
          </dl>
        </section>
        <BranchQR key={d.check_id} checkId={d.check_id} lang={lang} />
      </div>
      <div className="stage-foot">
        {!d.report && !risky && <button className="btn report block" onClick={() => setReporting(true)}><span className="g-ic" aria-hidden="true">!</span>{t(lang, "report")}</button>}
        <div className="row">
          <button className="btn grow" onClick={() => openEvidence(d.check_id, lang)}>{Icons.file}{t(lang, "evidence")}</button>
          <button className="btn ink grow" onClick={onClose}>{t(lang, "done")}</button>
        </div>
      </div>
      <FocusSheet open={reporting} onClose={() => setReporting(false)} title={t(lang, "report")}>
        <Report id={id} amount={e.amount_paise} lang={lang} onSent={() => load()} />
      </FocusSheet>
    </div>
  );
}

const REASONS = [["scam", "rScam"], ["wrong_payee", "rWrong"], ["not_received", "rNotReceived"], ["other", "rOther"]] as const;
const SEND = ["send1", "send2", "send3"] as const;

/** One tap: everything the bank and police need, already filled in. */
function Report({ id, amount, lang, onSent }: { id: string; amount: number; lang: Lang; onSent: () => void }) {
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
        <h3 className="display d-md">{t(lang, "reportSent")}</h3>
        <p className="mono">{pk.ref}</p>
        <p className="small muted">{t(lang, "filedAfter").replace("{n}", String(Math.round(pk.minutes_after_payment)))}{pk.minutes_after_payment <= 60 ? ` ${t(lang, "inGolden")}` : ""}</p>
        <p className={`notice ${pk.delivery?.status === "emailed" ? "ok" : "warn"}`}>
          {pk.delivery?.status === "emailed" ? t(lang, "demoEmailedTo").replace("{to}", pk.delivery.to)
            : t(lang, pk.delivery?.status === "failed" ? "demoMailFail" : pk.mail_draft ? "demoSavedMail" : "demoSaved")}</p>
        {pk.delivery?.status !== "emailed" && pk.mail_draft && (
          <a className="btn primary block" href={pk.mail_draft}>{t(lang, "sendByMail")}</a>
        )}
      </div>
      <ol className="layers" style={{ maxWidth: "none" }}>
        {pk.routed_to.map((r: any) => <li key={r.to} className="done"><span className="dot" /><span><b>{r.to}</b><span className="tiny faint" style={{ display: "block" }}>{r.asks}</span></span></li>)}
      </ol>
      <p className="tiny faint">UTR {pk.payment.utr.join(", ") || "—"} · {rupees(pk.payment.amount_paise)} → {pk.payment.to_vpa} · {t(lang, "packetIncludes")}</p>
      <div className="row wrap">
        <a className="btn danger grow" href="tel:1930">{t(lang, "call1930")}</a>
        <a className="btn grow" href="https://cybercrime.gov.in" target="_blank" rel="noopener noreferrer">cybercrime.gov.in</a>
      </div>
      <p className="tiny faint">{t(lang, "realComplaint")}</p>
    </div>
  );

  return (
    <div className="stack-lg report-form">
      <p className="small muted">{t(lang, "reportIntro").replace("{amount}", rupees(amount))}</p>
      <div className="stack" role="radiogroup" aria-label={t(lang, "whatHappened")}>
        {REASONS.map(([k, l]) => <button key={k} role="radio" aria-checked={reason === k} className="choice" onClick={() => setReason(k)} disabled={step >= 0}>{t(lang, l)}</button>)}
      </div>
      <label className="field">{t(lang, "anythingElse")}<textarea value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder={t(lang, "notePh")} disabled={step >= 0} /></label>
      {step >= 0 && <ol className="layers">{SEND.map((l, i) => <li key={l} className={i < step ? "done" : i === step ? "now" : ""}><span className="dot" /><span>{t(lang, l)}</span></li>)}</ol>}
      {err && <p className="notice bad" role="alert">{err}</p>}
      <button className="btn report lg block" disabled={step >= 0} onClick={send}>{t(lang, step >= 0 ? "sending2" : "sendReport")}</button>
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
      <p className="small muted">{t(lang, "historyIntro")}</p>
      {!items.length && <p className="empty">{t(lang, "noPayments")}</p>}
      <div className="stack" style={{ gap: 8 }}>
        {items.map((a, i) => (
          <button key={a.check_id} className="tx rise" style={{ ["--d" as any]: Math.min(i, 8) }}
            onClick={() => (a.payment_id ? onOpen(a.payment_id) : openEvidence(a.check_id, lang))}>
            <div className={`tx-ic s-${a.state}`}>{a.name[0]}</div>
            <div style={{ minWidth: 0 }}><div className="tx-name">{a.name}</div>
              <div className="tiny faint">{ago(a.at, lang)} · {t(lang, a.payment_id ? "envelopeLc" : "checkedNotPaid")}</div></div>
            <div style={{ textAlign: "right" }}><div className="num" style={{ fontWeight: 600 }}>{rupees(a.amount)}</div><Tag value={a.state}>{t(lang, `v${a.state}` as Key)}</Tag></div>
          </button>
        ))}
      </div>
      {paid.length > 0 && <p className="tiny faint" style={{ textAlign: "center" }}>{t(lang, "storedHere").replace("{n}", String(paid.length))}</p>}
    </div>
  );
}
