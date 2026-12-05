// Android app: is a call or screen share on right now, and when did the last call end? Metadata only (audio mode).
import { registerPlugin } from "@capacitor/core";
import { isApp } from "./api";

interface Raw { callActive: boolean; callKind: "cellular" | "voip" | null; lastCallEndedAt: number | null; screenRecording: boolean | null; remoteAccess?: boolean }
const CallContext = registerPlugin<{
  get(): Promise<Raw>;
  addListener(e: "callState", f: (r: Raw) => void): Promise<{ remove(): Promise<void> }>;
}>("CallContext");

/** The check's context fields, or null on the web (the demo panel stands in there). */
export interface CallCtx {
  call_active: boolean; call_kind: "cellular" | "voip" | null; recent_call_s: number | null; screen_share: boolean;
  remote_access: boolean;  // AnyDesk, TeamViewer and the like installed in the last 24 hours
}

const toCtx = (r: Raw): CallCtx => ({
  call_active: r.callActive, call_kind: r.callKind, screen_share: !!r.screenRecording, remote_access: !!r.remoteAccess,
  recent_call_s: r.lastCallEndedAt ? Math.max(0, Math.round((Date.now() - r.lastCallEndedAt) / 1000)) : null,
});

export const canSenseCalls = () => isApp() && /Android/i.test(navigator.userAgent);

export async function readCall(): Promise<CallCtx | null> {
  if (!canSenseCalls()) return null;
  try { return toCtx(await CallContext.get()); } catch { return null; }  // older APK without the plugin
}

/** Calls back on every change of call or screen-recording state. Returns an unsubscribe function. */
export function watchCall(f: (c: CallCtx) => void): () => void {
  if (!canSenseCalls()) return () => {};
  const h = CallContext.addListener("callState", (r) => f(toCtx(r)));
  return () => { h.then((x) => x.remove()).catch(() => {}); };
}
