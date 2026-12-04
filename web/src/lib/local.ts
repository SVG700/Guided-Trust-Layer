// Everything here stays on the phone: payment history, regular payees, location, cached directory.
const read = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "") ?? d; } catch { return d; } };
const write = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));

export const paidBefore = (pa: string) => read<string[]>("gtl.paid", []).includes(pa);
export const rememberPaid = (pa: string) => write("gtl.paid", [...new Set([...read<string[]>("gtl.paid", []), pa])]);

export interface Regular { label: string; vpa: string; merchant_id: string; name: string }
// Demo seed: the housing society this person pays every month.
const DEFAULT_REGULAR: Regular[] = [{ label: "society", vpa: "greenview.society@demo", merchant_id: "mer_society", name: "Greenview" }];
export const regularPayees = () => read("gtl.regular", DEFAULT_REGULAR);

/** Payee Continuity: does this QR look like a payee I already pay, at a different destination? */
export function continuity(pa: string, pn: string | null, category: string | null) {
  const name = (pn ?? "").toLowerCase();
  const hit = regularPayees().find((r) => r.label === category || name.includes(r.name.toLowerCase()));
  return hit && hit.vpa !== pa
    ? { known_payee_changed: true, previous_merchant_id: hit.merchant_id, previous_vpa: hit.vpa }
    : { known_payee_changed: false, previous_merchant_id: null, previous_vpa: null };
}

export interface DirOutlet { outlet_id: string; names: Record<string, string>; lat: number; lon: number; radius_m: number;
  registered_pa: string[]; address: string; merchant_id: string; category: string | null;
  identity_level: number; issuer_name: string | null; issuer_kind: string | null; [k: string]: unknown }
export interface Directory { region: string; issued_at: string; expires_at: string; outlets: DirOutlet[]; sigOk: boolean | null }

export const cachedDirectory = () => read<Directory | null>("gtl.directory", null);
export const cacheDirectory = (d: Directory) => write("gtl.directory", d);

/** Place Check against the signed directory: only two booleans leave the phone. */
export function site(outlets: DirOutlet[], outletId: string, pa: string) {
  const o = outlets.find((x) => x.outlet_id === outletId);
  return { at_enrolled_outlet: !!o, qr_registered_here: !!o && o.registered_pa.includes(pa) };
}

export function metres(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180;
  const x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r), y = (b.lat - a.lat) * r;
  return Math.hypot(x, y) * 6371000;
}
export const nearestOutlet = (outlets: DirOutlet[], lat: number, lon: number) =>
  outlets.find((o) => metres({ lat, lon }, o) <= o.radius_m)?.outlet_id ?? "";

/** The registered shop the phone is standing in, or "" (no fix in 5 s, denied, or not inside any circle). */
export const outletHere = (outlets: DirOutlet[]) => new Promise<string>((done) => {
  if (!navigator.geolocation || !outlets.length) return done("");
  navigator.geolocation.getCurrentPosition((p) => done(nearestOutlet(outlets, p.coords.latitude, p.coords.longitude)),
    () => done(""), { enableHighAccuracy: true, timeout: 5000, maximumAge: 60000 });
});
