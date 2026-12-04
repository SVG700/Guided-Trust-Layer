// Verifies Ed25519-signed API results against the pinned server key.
import { SERVER_PUBLIC_KEY_B64 } from "./pubkey";

// Must match backend canonical(): sorted keys, no spaces, UTF-8 as-is.
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return "[" + v.map(canonical).join(",") + "]";
  if (v && typeof v === "object")
    return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + canonical((v as Record<string, unknown>)[k])).join(",") + "}";
  return JSON.stringify(v);
}

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
let keyPromise: Promise<CryptoKey> | undefined;

/** true / false, or null when this browser has no Ed25519 WebCrypto (show "could not check here"). */
export async function verifySigned({ result, sig }: { result: unknown; sig: string }): Promise<boolean | null> {
  try {
    keyPromise ??= crypto.subtle.importKey("raw", b64(SERVER_PUBLIC_KEY_B64), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "Ed25519" }, await keyPromise, b64(sig), new TextEncoder().encode(canonical(result)));
  } catch {
    keyPromise = undefined;
    return null;
  }
}
