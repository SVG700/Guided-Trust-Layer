// Android app: open the UPI app *for result*, so its reply (Status, responseCode, txnId) comes back and gets logged.
import { registerPlugin } from "@capacitor/core";
import { isApp } from "./api";

export interface UpiReply { status: "success" | "submitted" | "pending" | "failure" | "cancelled" | "unknown"; response: string }

const Upi = registerPlugin<{ pay(o: { url: string }): Promise<{ resultCode: number; response: string | null; extras: Record<string, string | null> }> }>("Upi");

export const canPayForResult = () => isApp() && /Android/i.test(navigator.userAgent);

/** Reads 'txnId=..&responseCode=..&Status=FAILURE&txnRef=..'; no reply at all means the payer backed out. */
export function readReply(response: string | null, extras: Record<string, string | null> = {}): UpiReply {
  const raw = response || Object.entries(extras).filter(([, v]) => v != null).map(([k, v]) => `${k}=${v}`).join("&");
  const s = (/(?:^|&)status=([^&]*)/i.exec(raw)?.[1] ?? "").trim().toUpperCase();
  const status = s === "SUCCESS" ? "success" : s === "SUBMITTED" ? "submitted" : s.startsWith("PEND") ? "pending"
    : s.startsWith("FAIL") ? "failure" : raw ? "unknown" : "cancelled";
  return { status, response: raw.slice(0, 1000) };
}

export async function payForResult(url: string): Promise<UpiReply> {
  const r = await Upi.pay({ url });
  return readReply(r.response, r.extras);
}

// Build switch VITE_GTL_UPI_CLASSIC=1: the hand-off exactly as in the first build (8d85cc8), to compare on a real phone.
// The link carries our tr/tn and the UPI app opens without waiting for a reply; the payer's tap is still logged.
export const classicHandoff = import.meta.env.VITE_GTL_UPI_CLASSIC === "1";
export const classicLink = (link: string, tr: string) =>
  link.replace(/&(tr|tn)=[^&]*/g, "") + `&tr=${tr}&tn=Checked%20by%20Guided%20Trust`;
