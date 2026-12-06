import { apiUrl, token, type TrustState } from "../../lib/api";
import { title } from "../../lib/format";
import { Tag, toast } from "../../ui/kit";

export interface CheckRow {
  id: string; at: string; vpa: string; payee: string | null; pn?: string | null; merchant_id: string | null; state: TrustState; rule: string; reasons: string[];
  amount_paise: number | null;
  payment: { id: string; psp_status: string | null; recon_status: string | null; override: boolean } | null;
}

export const STATES: [TrustState, string][] = [
  ["VERIFIED", "Verified"], ["UNVERIFIED", "Not confirmed"], ["CAUTION", "Caution"], ["STOP_ADVISED", "Stop advised"]];
export const stateLabel = (s: string) => STATES.find(([k]) => k === s)?.[1] ?? title(s);
export const StateTag = ({ s }: { s: string }) => <Tag value={s}>{stateLabel(s)}</Tag>;

// Mirrors backend/app/engine.py decide(): first matching rule wins.
export const RULES: [string, string][] = [
  ["R1", "Revoked or flagged"], ["R2a", "Call lock (digital arrest)"], ["R1b", "Payee account changed"], ["R2", "Coached / first-time payee"],
  ["R3", "QR not registered here"], ["R4", "Category or amount mismatch"], ["R5", "Wrong direction / collect"],
  ["R6", "Confirmed at this place"], ["R7", "Confirmed by issuer"], ["R8", "Small, no record"], ["R9", "No record"]];
export const ruleLabel = (r: string) => RULES.find(([k]) => k === r)?.[1] ?? r;

// Recon statuses in the order a reader scans them; colour only where it carries trust meaning.
export const RECON: [string, string, string][] = [
  ["MATCHED", "Matched", "var(--verified)"], ["PENDING", "Pending", "var(--caution)"], ["PARTIAL", "Partial", "var(--caution-ink)"],
  ["MISMATCH", "Mismatch", "var(--stop)"], ["REVERSED", "Reversed", "#7A1B15"], ["FAILED", "Failed", "var(--ink-2)"],
  ["UNVERIFIED", "Unverified", "var(--unverified)"], ["AWAITING", "Awaiting PSP", "var(--ink-3)"]];

export const Status = ({ v }: { v: string | null | undefined }) => (v ? <Tag value={v} /> : <span className="faint small">—</span>);
export const short = (h: string) => h.slice(0, 8) + "…";

/** Opens the printable pack with the session token (a plain link could not carry it). */
// noopener: the pack's window gets no handle on this page or a copy of its session token.
export async function openPrintable(checkId: string) {
  try {
    const r = await fetch(apiUrl(`/evidence/${checkId}.html`), { headers: token() ? { Authorization: `Bearer ${token()}` } : {} });
    if (!r.ok) throw new Error();
    const url = URL.createObjectURL(new Blob([await r.text()], { type: "text/html" }));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  } catch { toast("Could not open the evidence pack. Check the connection and try again."); }
}

export function download(name: string, data: unknown) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
