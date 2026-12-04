// Android app: open the UPI app *for result*, so its reply (Status, responseCode, txnId) comes back and gets logged.
import { registerPlugin } from "@capacitor/core";
import { isApp } from "./api";

export interface UpiReply { status: "success" | "submitted" | "pending" | "failure" | "cancelled" | "unknown"; response: string }

const Upi = registerPlugin<{
  pay(o: { url: string }): Promise<{ resultCode: number; response: string | null; extras: Record<string, string | null> }>;
  open(o: { url: string }): Promise<void>;
  launchInfo(): Promise<{ sandbox: boolean; uri: string | null }>;
  finishWithResult(o: { response: string; status: string }): Promise<void>;
}>("Upi");

/** Android: is this screen the Sandbox UPI app (and with which upi://pay link)? */
export const launchInfo = () => Upi.launchInfo().catch(() => ({ sandbox: false, uri: null }));
/** Sandbox UPI: close and hand the UPI reply back to the app that opened it. */
export const finishSandbox = (response: string, status: string) => Upi.finishWithResult({ response, status });

/** Shows the "Pay with" list every time, so the payer can switch UPI app when one fails. */
export const openWithChooser = (url: string) => Upi.open({ url });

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

// Opening the UPI app *for result* made the payment fail on a real phone (4 Dec: same link, same phones; plain open paid,
// for-result failed with no reply). So the default is a plain open; VITE_GTL_UPI_FOR_RESULT=1 turns the for-result way back on.
export const forResult = import.meta.env.VITE_GTL_UPI_FOR_RESULT === "1";
export const UTR = /^\d{12}$/;  // the 12-digit UPI reference (UTR / RRN) on the UPI app's receipt
