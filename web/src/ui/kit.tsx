import { useEffect, useState, type ReactNode } from "react";
import type { TrustState } from "../lib/api";

export function Card({ title, action, dark, tight, children, className = "" }:
  { title?: ReactNode; action?: ReactNode; dark?: boolean; tight?: boolean; children?: ReactNode; className?: string }) {
  return (
    <section className={`card ${dark ? "dark" : ""} ${tight ? "tight" : ""} ${className}`}>
      {(title || action) && <div className="card-head"><h3>{title}</h3>{action}</div>}
      {children}
    </section>
  );
}

export function Stat({ value, label, hint }: { value: ReactNode; label: ReactNode; hint?: ReactNode }) {
  return <div className="stat"><span className="value num">{value}</span><span className="label">{label}</span>{hint && <span className="tiny faint">{hint}</span>}</div>;
}

export function Segmented<T extends string>({ value, options, onChange, label }:
  { value: T; options: [T, ReactNode][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map(([k, l]) => <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)}>{l}</button>)}
    </div>
  );
}

const TONE: Record<string, string> = {
  active: "ok", VERIFIED: "ok", MATCHED: "ok", approved: "ok", OK: "ok", success: "ok", accredited: "ok", reviewed: "ok",
  CAUTION: "warn", pending: "warn", PENDING: "warn", PARTIAL: "warn", stale: "warn", ALERT: "warn", open: "warn", superseded: "plain",
  STOP_ADVISED: "bad", revoked: "bad", MISMATCH: "bad", REVERSED: "bad", FAILED: "bad", rejected: "bad", suspended: "bad", failure: "bad",
  tamper_reported: "bad", retired: "plain", reversed: "bad", failed: "bad", approved_by_user: "plain", exception: "bad",
};
// The gateway said success, but not as approved: the wrong account, a part amount, or too late.
const LABEL: Record<string, [string, string]> = { exception: ["needs review", "Paid, but not as approved: wrong account, part amount or too late"] };
// A status the server hasn't filled yet (e.g. no reconciliation until the bank reports) arrives as null.
export function Tag({ value, children }: { value: string | null | undefined; children?: ReactNode }) {
  if (!value) return <span className="tag plain">{children ?? "awaiting"}</span>;
  return <span className={`tag ${TONE[value] ?? ""}`} title={LABEL[value]?.[1]}>{children ?? LABEL[value]?.[0] ?? value.replaceAll("_", " ").toLowerCase()}</span>;
}

export function Bars({ data, highlight }: { data: [string, number][]; highlight?: string }) {
  const max = Math.max(1, ...data.map(([, v]) => v));
  return (
    <div className="bars" role="img" aria-label={data.map(([k, v]) => `${k} ${v}`).join(", ")}>
      {data.map(([k, v]) => (
        <div key={k} className={`bar ${k === highlight ? "hi" : ""}`}>
          <div className="fill-wrap"><div className="fill" style={{ height: `${Math.max(4, (v / max) * 100)}%` }} /></div>
          <div><div className="val num">{v}</div><div className="lbl" title={k}>{k}</div></div>
        </div>
      ))}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined} onClick={(e) => e.stopPropagation()}>
        <div className="row between" style={{ marginBottom: 16 }}>
          <h2 className="display d-md">{title}</h2>
          <button className="btn ghost icon-btn" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Server errors arrive as "CODE: detail"; people see the detail as a sentence, and a few bare codes in words. */
const WORDS: Record<string, string> = {
  "request body too large": "That is too much to send at once. Shorten it and try again.",
  "too many requests": "Too many requests in the last minute. Wait a moment and try again.",
};
export const plain = (m: string) => {
  const d = m.replace(/^[A-Z][A-Z_]+:\s*/, "");
  const w = WORDS[d] ?? d;
  return w.charAt(0).toUpperCase() + w.slice(1);
};
let pushToast: (m: string) => void = () => {};
export const toast = (m: string) => pushToast(plain(m));
export function Toaster() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    pushToast = (m) => { setMsg(m); setTimeout(() => setMsg((x) => (x === m ? null : x)), 3200); };
  }, []);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
}

/** Loads data with a reload function; errors become a message, not a crash. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = [], pollMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true, busy = false, last = 0;
    const run = () => {
      busy = true; last = Date.now();
      fn().then((d) => live && (setData(d), setError(null))).catch((e) => live && setError(plain(e.message))).finally(() => { busy = false; });
    };
    // Polls skip a tick while the last reply is pending, while the tab is hidden, or while this page is a hidden stage
    // pane (an iframe under display:none has no width); showing it again refreshes at once.
    const shown = () => !document.hidden && innerWidth > 0;
    const tick = () => { if (!busy && shown()) run(); };
    const wake = () => { if (Date.now() - last > 1500) tick(); };
    run();
    const t = pollMs ? setInterval(tick, pollMs) : undefined;
    if (pollMs) { addEventListener("visibilitychange", wake); addEventListener("resize", wake); }
    return () => { live = false; clearInterval(t); removeEventListener("visibilitychange", wake); removeEventListener("resize", wake); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, error, reload: () => setN((x) => x + 1) };
}

export const ErrorNote = ({ error }: { error: string | null }) => (error ? <p className="notice bad" role="alert">{plain(error)}</p> : null);

// Shape + glyph + colour per state, so it still reads in greyscale (02-experience §3).
const SHIELD = "M60 8 L104 24 V58 C104 86 84 104 60 112 C36 104 16 86 16 58 V24 Z";
export function TrustBadge({ state, size = 112 }: { state: TrustState; size?: number }) {
  const p = { width: size, height: size, viewBox: "0 0 120 120", role: "img" as const };
  if (state === "VERIFIED")
    return <svg {...p} aria-label="verified shield"><path d={SHIELD} fill="var(--verified)" />
      <path d="M38 60 L54 76 L84 44" stroke="#fff" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  if (state === "CAUTION")
    return <svg {...p} aria-label="caution triangle"><path d="M60 10 L112 104 H8 Z" fill="var(--caution)" stroke="var(--on-caution)" strokeWidth="4" strokeLinejoin="round" />
      <path d="M60 44 V70" stroke="var(--on-caution)" strokeWidth="10" strokeLinecap="round" /><circle cx="60" cy="88" r="6" fill="var(--on-caution)" /></svg>;
  if (state === "STOP_ADVISED")
    return <svg {...p} aria-label="stop octagon"><path d="M38 6 H82 L114 38 V82 L82 114 H38 L6 82 V38 Z" fill="var(--stop)" />
      <path d="M40 60 H80" stroke="#fff" strokeWidth="12" strokeLinecap="round" /></svg>;
  return <svg {...p} aria-label="not confirmed dashed shield"><path d={SHIELD} fill="var(--unverified-tint)" stroke="var(--unverified)" strokeWidth="6" strokeDasharray="12 8" />
    <text x="60" y="80" textAnchor="middle" fontSize="52" fontWeight="700" fill="var(--unverified)" fontFamily="var(--font-ui)">?</text></svg>;
}

export function Mark({ size = 28 }: { size?: number }) {
  // Brand mark: a check-shield built from two strokes. Original, not derived from any product.
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="10" fill="var(--ink)" />
      <path d="M16 6.5 L24 9.5 V16 C24 21 20.5 24.4 16 25.5 C11.5 24.4 8 21 8 16 V9.5 Z" fill="none" stroke="var(--on-tile)" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M12.2 16 L15 18.8 L20 13.2" fill="none" stroke="var(--on-tile)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
