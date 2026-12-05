import { useState, type FormEvent, type ReactNode } from "react";
import { call } from "../../lib/api";
import { ago, title, when } from "../../lib/format";
import { Icons } from "../../ui/Shell";
import { Card, ErrorNote, Sheet, Tag, toast } from "../../ui/kit";

export interface Cred { id: string; level: number; status: string; issuer: string; issued_at: string; expires_at: string;
  revoked_reason: string | null; plate: number | null }
export interface Dest { id: string; vpa: string; status: string; outlet_id: string | null; credential: Cred | null }
export interface Outlet { id: string; names: Record<string, string>; address: string | null; msid: string | null; lat: number; lon: number; radius_m: number }
export interface Merchant { id: string; display_name: string; legal_name: string | null; category: string | null; family: string;
  status: string; gstin: string | null; udyam: string | null; outlets: Outlet[]; destinations: Dest[] }
export interface AuditEv { seq: number; at: string; actor: string; action: string; object_id: string | null; detail: Record<string, unknown>; hash: string }

const CATEGORIES: [string, string][] = [["5814", "Food & tiffin"], ["5411", "Grocery"], ["5912", "Pharmacy"], ["5732", "Electronics"], ["7523", "Parking"]];
const daysLeft = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / 86400000);

/** Credential status chip; "expiring" when active but under 30 days left. */
export function CredTag({ c }: { c: Cred | null }) {
  if (!c) return <Tag value="none">no credential</Tag>;
  if (c.status === "active" && daysLeft(c.expires_at) < 30) return <Tag value="pending">expires in {daysLeft(c.expires_at)} d</Tag>;
  return <Tag value={c.status} />;
}

/** Merchant list with a search box. */
export function MerchantList({ merchants, onOpen, onNew, can }: { merchants: Merchant[]; onOpen: (id: string) => void; onNew: () => void; can: boolean }) {
  const [q, setQ] = useState("");
  const rows = merchants.filter((m) => (m.display_name + m.destinations.map((d) => d.vpa).join(" ")).toLowerCase().includes(q.toLowerCase()));
  return (
    <Card title={`${merchants.length} shops you vouch for`} action={
      <div className="row">
        <input className="input" style={{ minHeight: 38, width: 220 }} placeholder="Search name or UPI ID" aria-label="Search merchants" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn ink sm" onClick={onNew} disabled={!can}>+ Register merchant</button>
      </div>}>
      {!rows.length ? <p className="empty">{merchants.length ? "No shop matches that search." : "No merchants yet. Register the first shop you have visited."}</p> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Shop</th><th>Category</th><th>Outlets</th><th>Payment accounts</th><th>Credential</th></tr></thead>
          <tbody>{rows.map((m) => {
            const live = m.destinations.filter((d) => d.status === "active");
            const worst = live.map((d) => d.credential).find((c) => c?.status !== "active") ?? live[0]?.credential ?? null;
            return (
              <tr key={m.id} className="clickable" tabIndex={0} onClick={() => onOpen(m.id)} onKeyDown={(e) => e.key === "Enter" && onOpen(m.id)}>
                <td><div style={{ fontWeight: 600 }}>{m.display_name}</div><div className="tiny faint">{m.legal_name ?? title(m.family)}</div></td>
                <td>{m.category ? title(m.category) : "—"}</td>
                <td className="num">{m.outlets.length}</td>
                <td><span className="mono iss-nowrap">{live[0]?.vpa ?? "—"}</span>{live.length > 1 && <span className="tiny faint"> +{live.length - 1}</span>}</td>
                <td><CredTag c={worst} /></td>
              </tr>);
          })}</tbody>
        </table></div>)}
    </Card>
  );
}

type Action = { kind: "revoke" | "plate"; d: Dest } | { kind: "outlet" } | { kind: "attest" } | null;

/** One merchant: outlets, payment accounts with credentials, and its slice of the audit trail. */
export function MerchantDetail({ m, events, can, onBack, onChanged }:
  { m: Merchant; events: AuditEv[]; can: boolean; onBack: () => void; onChanged: () => void }) {
  const [sheet, setSheet] = useState<Action>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const outletName = (id: string | null) => (id ? m.outlets.find((o) => o.id === id)?.names.en ?? id : "All outlets (shared)");
  const ids = new Set<string>([m.id, ...m.outlets.map((o) => o.id), ...m.destinations.flatMap((d) => [d.id, d.credential?.id ?? ""])]);
  const vpas = new Set(m.destinations.map((d) => d.vpa));
  const mine = events.filter((e) => ids.has(e.object_id ?? "") || vpas.has(String(e.detail.vpa ?? "")) || e.detail.merchant === m.id
    || vpas.has(String(e.detail.old ?? "")));

  async function renew(c: Cred) {
    setBusy(c.id);
    try { await call(`/issuer/credentials/${c.id}/renew`, {}); toast("Credential renewed for 90 days"); onChanged(); }
    catch (e: any) { toast(e.message); } finally { setBusy(null); }
  }

  return (
    <div className="stack-lg iss-page">
      <div className="row"><button className="btn ghost sm" onClick={onBack}>← All merchants</button></div>
      <div className="grid-2 iss-detail">
        <Card dark>
          <div className="eyebrow">{title(m.family)} · {m.category ? title(m.category) : "uncategorised"}</div>
          <h2 className="display d-lg" style={{ margin: "10px 0 18px" }}>{m.display_name}</h2>
          <dl className="kv">
            <dt>Legal name</dt><dd>{m.legal_name ?? "—"}</dd>
            <dt>Status</dt><dd><Tag value={m.status} /></dd>
            <dt>GSTIN</dt><dd className="mono">{m.gstin ?? "—"}</dd>
            <dt>Udyam</dt><dd className="mono">{m.udyam ?? "—"}</dd>
            <dt>Merchant ID</dt><dd className="mono">{m.id}</dd>
          </dl>
        </Card>
        <Card title="Outlets" action={<button className="btn sm" disabled={!can} onClick={() => setSheet({ kind: "outlet" })}>{Icons.pin} Add outlet</button>}>
          {!m.outlets.length ? <p className="empty">No outlets yet. Add one to vouch for a physical place (I3).</p> : (
            <div className="stack">{m.outlets.map((o) => (
              <div key={o.id} className="iss-row">
                <div className="grow"><div style={{ fontWeight: 600 }}>{o.names.en}</div>
                  <div className="tiny faint">{[o.names.kn, o.names.hi].filter(Boolean).join(" · ")}</div>
                  <div className="small muted">{o.address ?? "No address"}</div></div>
                <div className="tiny faint" style={{ textAlign: "right" }}>
                  {o.msid ? <div>Store ID <span className="mono">{o.msid}</span></div> : <div>No store ID</div>}
                  <div className="num">{o.lat.toFixed(4)}, {o.lon.toFixed(4)} · {o.radius_m} m</div></div>
              </div>))}</div>)}
        </Card>
      </div>

      <Card title="Payment accounts and credentials" action={<button className="btn ink sm" disabled={!can} onClick={() => setSheet({ kind: "attest" })}>{Icons.shield} Attest an account</button>}>
        {!m.destinations.length ? <p className="empty">No UPI account attested yet.</p> : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>UPI ID</th><th>Where</th><th>Level</th><th>Plate</th><th>Expires</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{m.destinations.map((d) => {
              const c = d.credential;
              const live = d.status === "active" && c && c.status !== "revoked";
              return (
                <tr key={d.id}>
                  <td><span className="mono iss-nowrap">{d.vpa}</span></td>
                  <td className="small">{outletName(d.outlet_id)}</td>
                  <td>{c ? <span className="tag plain">I{c.level}</span> : "—"}</td>
                  <td className="num">{c?.plate ? `#${c.plate}` : "—"}</td>
                  <td className="small num iss-nowrap">{c ? new Date(c.expires_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—"}</td>
                  <td>{d.status !== "active" ? <Tag value={d.status} /> : <CredTag c={c} />}{c?.revoked_reason && <div className="tiny faint" style={{ marginTop: 4 }}>{c.revoked_reason}</div>}</td>
                  <td>{live && c && (
                    <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                      <button className="btn sm" disabled={!can || busy === c.id} onClick={() => renew(c)}>Renew</button>
                      <button className="btn sm" disabled={!can} onClick={() => setSheet({ kind: "plate", d })}>Replace plate</button>
                      <button className="btn sm ghost iss-danger" onClick={() => setSheet({ kind: "revoke", d })}>Revoke</button>
                    </div>)}</td>
                </tr>);
            })}</tbody>
          </table></div>)}
        {!can && <p className="tiny faint" style={{ marginTop: 10 }}>You can still revoke: an organisation may always withdraw its own vouching.</p>}
      </Card>

      <Card title="History for this shop">
        <EventList events={mine} empty="No recorded actions for this shop yet." />
      </Card>

      <Sheet open={sheet?.kind === "outlet"} onClose={() => setSheet(null)} title="Add an outlet">
        <OutletForm onDone={() => { setSheet(null); onChanged(); }} path={`/issuer/merchants/${m.id}/outlets`} />
      </Sheet>
      <Sheet open={sheet?.kind === "attest"} onClose={() => setSheet(null)} title="Attest a payment account">
        <AttestForm m={m} onDone={() => { setSheet(null); onChanged(); }} />
      </Sheet>
      <Sheet open={sheet?.kind === "plate"} onClose={() => setSheet(null)} title="Replace the QR plate">
        {sheet?.kind === "plate" && <PlateConfirm d={sheet.d} onDone={() => { setSheet(null); onChanged(); }} />}
      </Sheet>
      <Sheet open={sheet?.kind === "revoke"} onClose={() => setSheet(null)} title="Revoke this credential">
        {sheet?.kind === "revoke" && <RevokeForm d={sheet.d} onDone={() => { setSheet(null); onChanged(); }} />}
      </Sheet>
    </div>
  );
}

export function EventList({ events, empty }: { events: AuditEv[]; empty: string }) {
  if (!events.length) return <p className="empty">{empty}</p>;
  return (
    <div className="table-wrap"><table className="table">
      <thead><tr><th>When</th><th>Action</th><th>Details</th><th>Record</th></tr></thead>
      <tbody>{events.map((e) => (
        <tr key={e.seq}>
          <td className="small num iss-nowrap" title={when(e.at)}>{ago(e.at)}</td>
          <td style={{ fontWeight: 600 }}>{title(e.action.replace(".", " "))}</td>
          <td className="small muted">{describe(e.detail)}</td>
          <td className="tiny faint mono iss-nowrap" title={`hash ${e.hash}`}>#{e.seq} · {e.hash.slice(0, 8)}</td>
        </tr>))}</tbody>
    </table></div>
  );
}

function describe(d: Record<string, unknown>) {
  if (d.old && d.new) return <><span className="mono iss-nowrap">{String(d.old)}</span> → <span className="mono iss-nowrap">{String(d.new)}</span></>;
  // Nested values (a bank file's before/after) read as "status watching, owner Risk desk"; codes read as words.
  const val = (v: unknown): string => typeof v === "object" && v ? Object.entries(v).filter(([, x]) => x != null && x !== "").map(([a, x]) => `${a} ${val(x)}`).join(", ")
    : /^[A-Z][A-Z_]+$/.test(String(v)) ? title(String(v)).replace(/^Qr\b/, "QR") : String(v);
  const parts = Object.entries(d).filter(([, v]) => v != null && v !== "" && val(v) !== "")
    .map(([k, v]) => `${k === "level" ? "I" + v : k === "plate" ? "plate #" + v : k === "vpa" || k === "name" || k === "reason" ? val(v) : `${k}: ${val(v)}`}`);
  return parts.join(" · ") || "—";
}

// ---------- Forms ----------

function useSubmit(onDone: () => void) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = (fn: () => Promise<unknown>, msg: string) => async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setErr(null);
    try { await fn(); toast(msg); onDone(); } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };
  return { err, busy, run };
}

const F = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) =>
  <label className="field">{label}{children}{hint && <span className="tiny faint" style={{ fontWeight: 500 }}>{hint}</span>}</label>;

type OutletDraft = { en: string; kn: string; hi: string; address: string; lat: string; lon: string; radius_m: string; msid: string };
const NEW_OUTLET: OutletDraft = { en: "", kn: "", hi: "", address: "", lat: "12.8070", lon: "74.8795", radius_m: "40", msid: "" };
const outletBody = (o: OutletDraft) => ({
  names: Object.fromEntries(Object.entries({ en: o.en, kn: o.kn, hi: o.hi }).filter(([, v]) => v.trim())),
  address: o.address || null, lat: Number(o.lat), lon: Number(o.lon), radius_m: Number(o.radius_m) || 40, msid: o.msid || null,
});

function OutletFields({ o, set }: { o: OutletDraft; set: (o: OutletDraft) => void }) {
  const up = (k: keyof OutletDraft) => (e: { target: { value: string } }) => set({ ...o, [k]: e.target.value });
  return (
    <div className="stack">
      <F label="Shop name on the board (English)"><input required value={o.en} onChange={up("en")} /></F>
      <div className="grid-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <F label="Name in Kannada"><input value={o.kn} onChange={up("kn")} lang="kn" /></F>
        <F label="Name in Hindi"><input value={o.hi} onChange={up("hi")} lang="hi" /></F>
      </div>
      <F label="Address"><input value={o.address} onChange={up("address")} placeholder="Market Road, Beeri" /></F>
      <div className="grid-3" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
        <F label="Latitude"><input required inputMode="decimal" value={o.lat} onChange={up("lat")} /></F>
        <F label="Longitude"><input required inputMode="decimal" value={o.lon} onChange={up("lon")} /></F>
        <F label="Radius (m)"><input inputMode="numeric" value={o.radius_m} onChange={up("radius_m")} /></F>
      </div>
      <F label="Store ID on the QR (msid)" hint="Optional. Letters and digits, up to 20. Lets us catch copied QR text."><input value={o.msid} onChange={up("msid")} maxLength={20} pattern="[A-Za-z0-9]{1,20}" /></F>
    </div>
  );
}

function OutletForm({ path, onDone }: { path: string; onDone: () => void }) {
  const [o, setO] = useState(NEW_OUTLET);
  const { err, busy, run } = useSubmit(onDone);
  return (
    <form className="stack-lg" onSubmit={run(() => call(path, outletBody(o)), "Outlet added")}>
      <OutletFields o={o} set={setO} />
      <ErrorNote error={err} />
      <button className="btn ink lg" disabled={busy}>Add outlet</button>
    </form>
  );
}

function LevelPick({ level, set, disabled }: { level: number; set: (n: number) => void; disabled?: boolean }) {
  return (
    <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }} disabled={disabled}>
      <legend className="field" style={{ marginBottom: 6 }}>Identity level you vouch for</legend>
      <label className="check"><input type="radio" name="lvl" checked={level === 3} onChange={() => set(3)} />
        <span><b>I3</b> · we visited the shop and checked its documents at this address</span></label>
      <label className="check"><input type="radio" name="lvl" checked={level === 2} onChange={() => set(2)} />
        <span><b>I2</b> · documents checked, place not visited</span></label>
      <span className="tiny faint">I1 (listed, not signed) is never issued from here. Accounts shared across outlets are always I2.</span>
    </fieldset>
  );
}

function AttestForm({ m, onDone }: { m: Merchant; onDone: () => void }) {
  const [vpa, setVpa] = useState("");
  const [outlet, setOutlet] = useState(m.outlets[0]?.id ?? "");
  const [level, setLevel] = useState(3);
  const { err, busy, run } = useSubmit(onDone);
  return (
    <form className="stack-lg" onSubmit={run(() => call(`/issuer/merchants/${m.id}/destinations`, { vpa: vpa.trim(), outlet_id: outlet || null, level }), "Account attested and credential issued")}>
      <p className="muted small">Confirm the shop owner controls this UPI ID (e.g. a ₹1 test payment you saw arrive). A signed credential is issued straight away.</p>
      <F label="UPI ID"><input required value={vpa} onChange={(e) => setVpa(e.target.value)} placeholder="shopname@bank" autoCapitalize="off" spellCheck={false} /></F>
      <F label="Which outlet takes payments on it">
        <select value={outlet} onChange={(e) => setOutlet(e.target.value)}>
          {m.outlets.map((o) => <option key={o.id} value={o.id}>{o.names.en}</option>)}
          <option value="">All outlets (shared account)</option>
        </select></F>
      <LevelPick level={outlet ? level : 2} set={setLevel} disabled={!outlet} />
      <ErrorNote error={err} />
      <button className="btn ink lg" disabled={busy}>Attest and issue credential</button>
    </form>
  );
}

function PlateConfirm({ d, onDone }: { d: Dest; onDone: () => void }) {
  const { err, busy, run } = useSubmit(onDone);
  const c = d.credential!;
  return (
    <form className="stack-lg" onSubmit={run(() => call(`/issuer/credentials/${c.id}/replace-plate`, {}), `Plate #${(c.plate ?? 1) + 1} issued`)}>
      <p className="muted">Use this when the printed QR plate for <span className="mono">{d.vpa}</span> is lost, damaged or tampered with.</p>
      <dl className="kv">
        <dt>Current plate</dt><dd>#{c.plate ?? 1} · stops being current</dd>
        <dt>New plate</dt><dd>#{(c.plate ?? 1) + 1} · same UPI ID, level I{c.level}, fresh 90 days</dd>
      </dl>
      <ErrorNote error={err} />
      <button className="btn ink lg" disabled={busy}>Issue new plate</button>
    </form>
  );
}

function RevokeForm({ d, onDone }: { d: Dest; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [sure, setSure] = useState(false);
  const { err, busy, run } = useSubmit(onDone);
  const c = d.credential!;
  return (
    <form className="stack-lg" onSubmit={run(() => call(`/issuer/credentials/${c.id}/revoke`, { reason: reason.trim() }), "Credential revoked")}>
      <p className="notice bad">Payers scanning <span className="mono">{d.vpa}</span> will be told to stop. This cannot be undone; to vouch again you must attest a new account.</p>
      <F label="Reason (shown in the record)"><textarea required minLength={3} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)}
        placeholder="e.g. Shop closed; QR reported as replaced by a stranger" /></F>
      <label className="check"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} /> I understand this is permanent</label>
      <ErrorNote error={err} />
      <button className="btn danger lg" disabled={busy || !sure || reason.trim().length < 3}>Revoke credential</button>
    </form>
  );
}

export function MerchantForm({ onDone }: { onDone: (m: Merchant) => void }) {
  const [f, setF] = useState({ display_name: "", legal_name: "", family: "merchant", mcc: "5814", gstin: "", udyam: "", vpa: "" });
  const [withOutlet, setWithOutlet] = useState(true);
  const [o, setO] = useState(NEW_OUTLET);
  const [level, setLevel] = useState(3);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setErr(null);
    try {
      const m = await call<Merchant>("/issuer/merchants", {
        display_name: f.display_name.trim(), legal_name: f.legal_name || null, family: f.family, mcc: f.mcc || null,
        gstin: f.gstin.trim().toUpperCase() || null, udyam: f.udyam.trim().toUpperCase() || null,
        outlet: withOutlet ? outletBody(o) : null, vpa: f.vpa.trim() || null, level,
      });
      toast(f.vpa ? "Merchant registered and credential issued" : "Merchant registered");
      onDone(m);
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  }
  return (
    <form className="stack-lg" onSubmit={submit}>
      <div className="stack">
        <div className="eyebrow">Who they are</div>
        <F label="Shop name"><input required minLength={2} value={f.display_name} onChange={up("display_name")} placeholder="Anna's Tiffin Room" /></F>
        <F label="Legal name"><input value={f.legal_name} onChange={up("legal_name")} placeholder="If different from the shop name" /></F>
        <div className="grid-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <F label="Type"><select value={f.family} onChange={up("family")}>
            <option value="merchant">Shop / business</option><option value="institution">Institution</option><option value="person">Individual</option></select></F>
          <F label="Category"><select value={f.mcc} onChange={up("mcc")}>
            {CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}<option value="">Other</option></select></F>
          <F label="GSTIN"><input value={f.gstin} onChange={up("gstin")} pattern="[0-9A-Za-z]{15}" placeholder="15 characters" /></F>
          <F label="Udyam number"><input value={f.udyam} onChange={up("udyam")} placeholder="UDYAM-KR-01-0000000" pattern="[Uu][Dd][Yy][Aa][Mm]-[A-Za-z]{2}-\d{2}-\d{7}" /></F>
        </div>
      </div>
      <div className="divider" />
      <div className="stack">
        <label className="check"><input type="checkbox" checked={withOutlet} onChange={(e) => setWithOutlet(e.target.checked)} /><b>Add the shop's first outlet now</b></label>
        {withOutlet && <OutletFields o={o} set={setO} />}
      </div>
      <div className="divider" />
      <div className="stack">
        <div className="eyebrow">Payment account (optional)</div>
        <F label="UPI ID to attest" hint="Leave blank to register now and attest later."><input value={f.vpa} onChange={up("vpa")} placeholder="shopname@bank" autoCapitalize="off" spellCheck={false} /></F>
        {f.vpa && <LevelPick level={withOutlet ? level : 2} set={setLevel} disabled={!withOutlet} />}
      </div>
      <ErrorNote error={err} />
      <button className="btn ink lg" disabled={busy}>Register merchant</button>
    </form>
  );
}

export function OrgForm({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ organisation: "", kind: "local_association", contact: "", username: "", password: "" });
  const [ok, setOk] = useState<string | null>(null);
  const { err, busy, run } = useSubmit(() => setOk(f.username));
  const up = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  if (ok) return (
    <div className="stack-lg iss-page">
      <p className="notice ok">Organisation registered. Sign-in name: <b>{ok}</b>.</p>
      <p className="muted">It starts <b>not accredited</b>: it can sign in and look around, but nothing it vouches for counts until a bank admin accredits it.</p>
      <button className="btn ink" onClick={onDone}>Done</button>
    </div>);
  return (
    <form className="stack-lg" onSubmit={run(() => call("/auth/register-issuer", f), "Organisation registered")}>
      <p className="muted small">For a traders' association, temple trust, bank or payments company that wants to vouch for local payees.</p>
      <F label="Organisation name"><input required minLength={3} value={f.organisation} onChange={up("organisation")} /></F>
      <F label="Kind"><select value={f.kind} onChange={up("kind")}>
        <option value="local_association">Local association</option><option value="institution">Institution</option>
        <option value="acquirer">Acquiring bank</option><option value="psp">Payments company (PSP)</option></select></F>
      <F label="Public contact"><input required value={f.contact} onChange={up("contact")} placeholder="office@association.example" /></F>
      <div className="grid-2" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <F label="Sign-in name"><input required pattern="[a-z0-9._\-]{3,64}" value={f.username} onChange={up("username")} autoCapitalize="off" /></F>
        <F label="Password" hint="At least 10 characters"><input required type="password" minLength={10} value={f.password} onChange={up("password")} autoComplete="new-password" /></F>
      </div>
      <ErrorNote error={err} />
      <button className="btn ink lg" disabled={busy}>Register organisation</button>
    </form>
  );
}
