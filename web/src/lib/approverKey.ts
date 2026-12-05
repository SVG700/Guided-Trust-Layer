// The trusted person's approval key: P-256, locked behind their fingerprint or face, never leaves their phone.
// Browser: a passkey (WebAuthn, platform authenticator). Android app: a Keystore key unlocked by BiometricPrompt.
import { registerPlugin } from "@capacitor/core";
import { call, type LockInfo, type Me } from "./api";
import { canSenseCalls } from "./callctx";

export interface KeyStatus { enrolled: boolean; kind?: string; credential_id?: string; usable?: boolean; usable_at?: string;
  devices?: number; kinds?: string[]; credential_ids?: string[] }
type KeyRef = { kind: string; credential_id: string };

// Keys this phone or browser made (Keystore aliases, passkey ids). Each device keeps its own, so a second one never
// replaces the first, and a device that made none is asked to set up instead of getting a prompt it cannot answer.
const ALIASES = "gtl.approver.aliases";
const myAliases = (): string[] => { try { return JSON.parse(localStorage.getItem(ALIASES) ?? "[]"); } catch { return []; } };
const remember = (id: string) => localStorage.setItem(ALIASES, JSON.stringify([...myAliases().filter((a) => a !== id), id]));
/** Whether this phone or browser made one of the person's active keys. */
export const keyOnThisDevice = (k: KeyStatus | null | undefined) => !!k?.enrolled &&
  (k.credential_ids ?? [k.credential_id ?? ""]).some((c) => myAliases().includes(c));

const Native = registerPlugin<{
  enroll(o: { alias: string }): Promise<{ publicKey: string }>;
  sign(o: { alias: string; challenge: string; title: string; subtitle: string }): Promise<{ signature: string }>;
}>("ApproverKey");

const bytes = (b: ArrayBuffer) => String.fromCharCode(...new Uint8Array(b));
const b64 = (b: ArrayBuffer) => btoa(bytes(b));
const b64u = (b: ArrayBuffer) => b64(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));

const native = canSenseCalls;  // the Android app
export const canUseKeys = () => native() || !!window.PublicKeyCredential;

/** Make this phone's approval key and register its public half. */
export async function enrolKey(me: Me): Promise<KeyStatus> {
  const b = await call<{ challenge: string; user_handle: string; username: string; display_name: string }>("/approver-keys/begin", {});
  if (native()) {
    const alias = `gtl.approver.${me.id}.${b.challenge.slice(0, 8)}`;  // unique per phone
    const r = await Native.enroll({ alias });
    remember(alias);
    return call("/approver-keys", { kind: "android_keystore", credential_id: alias, public_key: r.publicKey });
  }
  const cred = await navigator.credentials.create({ publicKey: {
    rp: { name: "Guided Trust Layer", id: location.hostname },
    user: { id: unb64u(b.user_handle), name: b.username, displayName: b.display_name },
    challenge: unb64u(b.challenge), pubKeyCredParams: [{ type: "public-key", alg: -7 }],  // ES256 = P-256
    // A key bound to this device's own fingerprint sensor (Touch ID / Windows Hello / Android), not a synced passkey:
    // "discouraged" + the client-device hint let Chrome go straight to the sensor instead of asking where to save it.
    authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "discouraged", requireResidentKey: false },
    attestation: "none", timeout: 60_000, hints: ["client-device"],
  } as PublicKeyCredentialCreationOptions }) as PublicKeyCredential | null;
  if (!cred) throw new Error("No key was made");
  const res = cred.response as AuthenticatorAttestationResponse;
  const spki = res.getPublicKey();
  if (!spki) throw new Error("This browser cannot make a P-256 key");
  remember(b64u(cred.rawId));
  return call("/approver-keys", { kind: "webauthn", credential_id: b64u(cred.rawId), public_key: b64(spki),
                                  client_data_json: b64u(res.clientDataJSON), authenticator_data: b64u(res.getAuthenticatorData()) });
}

/** Sign the server's one-time challenge for this decision (after fingerprint or face) and send it. Yes and stop both need it. */
export async function decideWithKey(lockId: string, decision: "approve" | "decline", note: string, label: string): Promise<LockInfo & { callback_code?: string }> {
  const ch = await call<{ challenge: string; key: KeyRef; keys?: KeyRef[] }>(`/approvals/${lockId}/challenge`, { decision });
  const keys = ch.keys ?? [ch.key];  // every device the person set up; this one signs with its own
  const title = decision === "approve" ? "Approve this payment" : "Stop this payment";
  let proof: Record<string, string>;
  if (native()) {
    const mine = keys.filter((k) => k.kind === "android_keystore");
    const alias = mine.find((k) => myAliases().includes(k.credential_id))?.credential_id
      ?? mine.find((k) => k.credential_id.split(".").length === 3)?.credential_id;  // set up before per-phone aliases
    if (!alias) throw new Error("This phone is not set up for fingerprint approval yet: tap \"Set up on this phone\" first");
    proof = { ...(await Native.sign({ alias, challenge: ch.challenge, title, subtitle: label })), credential_id: alias };
  } else {
    const ids = keys.filter((k) => k.kind === "webauthn" && myAliases().includes(k.credential_id));
    if (!ids.length) throw new Error("This browser is not set up for fingerprint approval yet: tap \"Set up on this phone too\" first");
    let a: PublicKeyCredential | null;
    try {
      a = await navigator.credentials.get({ publicKey: {
        challenge: unb64u(ch.challenge), rpId: location.hostname, userVerification: "required", timeout: 60_000,
        allowCredentials: ids.map((k) => ({ type: "public-key" as const, id: unb64u(k.credential_id), transports: ["internal" as const] })),
        hints: ["client-device"],
      } as PublicKeyCredentialRequestOptions }) as PublicKeyCredential | null;
    } catch (e) {
      if ((e as Error).name === "NotAllowedError")
        throw new Error("Fingerprint not completed. Nothing was decided. If this browser was never set up, tap \"Set up on this phone\" first");
      throw e;
    }
    if (!a) throw new Error("Not approved");
    const r = a.response as AuthenticatorAssertionResponse;
    proof = { client_data_json: b64u(r.clientDataJSON), authenticator_data: b64u(r.authenticatorData), signature: b64u(r.signature),
              credential_id: b64u(a.rawId) };
  }
  return call(`/approvals/${lockId}`, { decision, note, proof });
}
