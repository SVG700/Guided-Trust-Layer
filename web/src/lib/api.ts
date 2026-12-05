import { verifySigned } from "./sig";

// The stage view (#/stage) shows four apps at once as iframes of one tab; each pane keeps its own sign-in.
export const pane = () => new URLSearchParams(location.search).get("pane");
const TOKEN = pane() ? `gtl.token.${pane()}` : "gtl.token";
export const token = () => sessionStorage.getItem(TOKEN);
export const setToken = (t: string | null) => (t ? sessionStorage.setItem(TOKEN, t) : sessionStorage.removeItem(TOKEN));

// In the Android app the page is served from the phone itself, so the API is on the laptop: http://<laptop-ip>:8000.
// In the browser it stays same-origin ("" → Vite proxies /api).
export const isApp = () => !!(window as any).Capacitor?.isNativePlatform?.();
export const server = () => localStorage.getItem("gtl.server") ?? import.meta.env.VITE_GTL_SERVER ?? "";
export const setServer = (s: string) => localStorage.setItem("gtl.server", s.trim().replace(/\/+$/, ""));
export const apiUrl = (path: string) => server() + "/api" + path;

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export async function call<T = any>(path: string, body?: unknown, method?: string): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token()) headers.Authorization = `Bearer ${token()}`;
  // Free Render sleeps when idle: while it wakes (~50 s) its proxy answers 503 with a loading page and never runs
  // the request, so retrying (even a POST) is safe. Give up after 90 s.
  const deadline = Date.now() + 90_000;
  let r: Response;
  for (;;) {
    try {
      r = await fetch(apiUrl(path), { method: method ?? (body !== undefined ? "POST" : "GET"), headers,
                                      body: body !== undefined ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60000) });
    } catch {
      // No answer or no network: a TypeError, so callers treat it as "offline" instead of spinning forever.
      throw new TypeError(`Can't reach the server${server() ? ` at ${server()}` : ""}. Check the internet connection and try again.`);
    }
    const waking = r.status === 503 && !(r.headers.get("content-type") ?? "").includes("json");
    if (!waking || Date.now() > deadline) break;
    await new Promise((ok) => setTimeout(ok, 3000));
  }
  const data = await r.json().catch(() => undefined);
  // A 200 that is not JSON is a captive portal or a proxy page, not our server: never treat it as an answer.
  if (r.ok && data === undefined) throw new TypeError("The network answered with a web page instead of the server. Sign in to the Wi-Fi, or switch to mobile data.");
  const code = data?.error?.code ?? "ERROR";
  if (!r.ok) throw new ApiError(r.status, code, PLAIN[code] ?? friendly(data?.error?.detail) ?? `Request failed (${r.status}). Try again.`);
  return data;
}

const PLAIN: Record<string, string> = {
  BUSY: "The server is busy. Try again in a moment.",
  TOO_LARGE: "That is too much to send at once. Shorten it and try again.",
  AMOUNT_REQUIRED: "Check again with the amount: the check must see it before you pay.",
};
/** "TOO_SOON: ask again in a minute" → "Ask again in a minute": the code stays on ApiError.code for the program. */
const friendly = (d: unknown) => typeof d === "string" ? d.replace(/^[A-Z][A-Z_]+:\s*/, "").replace(/^./, (c) => c.toUpperCase()) : undefined;

export type Signed<T> = T & { sigOk: boolean | null };

/** Calls an endpoint that returns {result, sig}; checks the signature in the browser. */
export async function signed<T = any>(path: string, body?: unknown): Promise<Signed<T>> {
  const data = await call(path, body);
  if (!data?.result || typeof data.result !== "object") throw new Error("The server sent an incomplete answer. Try again.");
  return { ...data.result, sigOk: await verifySigned(data) };
}

export type Role = "customer" | "merchant" | "issuer" | "bank";
export interface Me { id: string; username: string; display_name: string; role: Role; lang: Lang;
  issuer_id: string | null; merchant_id: string | null; trusted_contact: string | null }
export type Lang = "en" | "kn" | "hi";

export async function login(username: string, password: string): Promise<Me> {
  const r = await call<{ token: string; user: Me }>("/auth/login", { username, password });
  setToken(r.token);
  return r.user;
}
export async function logout() {
  await call("/auth/logout", {}).catch(() => {});
  setToken(null);
}
export const me = () => (token() ? call<Me>("/auth/me").catch(() => null) : Promise.resolve(null));

// --- Shared result types --------------------------------------------------------------
export type TrustState = "VERIFIED" | "UNVERIFIED" | "CAUTION" | "STOP_ADVISED";
export interface IssuerSummary { id: string; name: string; kind: string; about?: string; contact?: string; accredited: boolean; [k: string]: unknown }
export interface OutletSummary { id: string; names: Record<string, string>; address: string; msid: string | null }
export interface CheckResult {
  check_id: string; issued_at: string; amount_paise: number | null; direction: string;
  parsed: { pa: string; pn: string | null; mc: string | null; tr: string | null; tn: string | null; msid: string | null;
            mode_label: string | null; sign_status: "absent" | "present_format_valid" | "present_malformed" };
  payee: { found: boolean; merchant_id: string | null; display_name: string | null; category: string | null;
           outlet: OutletSummary | null; shared_vpa: boolean; identity_level: number; presence_level: number; status: string;
           issuer: IssuerSummary | null;
           credential: { id: string; level: number; expires_at: string; plate: number; revoked_reason: string | null } | null };
  signal: { state: TrustState; action: string; rule_id: string; reasons: string[] };
  text: { headline: string; line: string; voice_line: string; direction: string; [k: string]: string };
  hold_until: string | null;
  lock?: LockInfo | null;
}
/** R2a digital-arrest lock (backend/app/routers/lock.py). */
export interface LockInfo {
  lock_id: string; check_id: string; status: "on_call" | "waiting_contact" | "cooling" | "approved" | "declined" | "expired"; released: boolean;
  contact: { username: string; display_name: string } | null; payer: { username: string; display_name: string } | null;
  payee: { vpa: string; display_name: string | null }; amount_paise: number | null; reasons: string[];
  context: Record<string, unknown> | null; created_at: string; call_ended_at: string | null; release_at: string | null;
  decided_at: string | null; note: string | null; needs_code: boolean; approved_with: string | null;
}
