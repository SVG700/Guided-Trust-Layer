import { useState } from "react";
import { call, isApp, logout, server, setServer, type Lang, type Me } from "../../lib/api";
import { ago } from "../../lib/format";
import { metres, regularPayees, type Directory } from "../../lib/local";
import { Icons } from "../../ui/Shell";
import { Segmented, Tag } from "../../ui/kit";
import { t } from "./i18n";

export function Nearby({ dir, lang, offline }: { dir: Directory | null; lang: Lang; offline: boolean }) {
  const [here, setHere] = useState<{ lat: number; lon: number } | null>(null);
  const [err, setErr] = useState("");
  if (!dir) return <div className="screen"><p className="empty">Loading the signed shop list…</p></div>;
  const list = [...dir.outlets].map((o) => ({ o, d: here ? metres(here, o) : null })).sort((a, b) => (a.d ?? 0) - (b.d ?? 0));
  return (
    <div className="screen stage-in">
      <div className="row between">
        <h2 className="display d-md">{t(lang, "nearbyTitle")}</h2>
        {offline && <Tag value="CAUTION">{t(lang, "offline")}</Tag>}
      </div>
      <p className="small muted">Shop list signed by the server {dir.sigOk ? "✓" : dir.sigOk === null ? "(not checkable here)" : "(signature failed)"} · {ago(dir.issued_at)}. Your location is used on this phone only.</p>
      <button className="btn" onClick={() => navigator.geolocation.getCurrentPosition(
        (p) => setHere({ lat: p.coords.latitude, lon: p.coords.longitude }), (e) => setErr(e.message))}>{Icons.pin}{t(lang, "useLocation")}</button>
      {err && <p className="notice bad">{err}</p>}
      <Ondc />
      <div className="stack" style={{ gap: 8 }}>
        {list.map(({ o, d }) => (
          <div key={o.outlet_id} className="shop">
            <div className="ic">{(o.names[lang] ?? o.names.en)[0]}</div>
            <div style={{ minWidth: 0 }}><div style={{ fontWeight: 600 }}>{o.names[lang] ?? o.names.en}</div>
              <div className="tiny faint">{o.issuer_name} · I{o.identity_level}</div></div>
            <div className="tiny faint num">{d == null ? o.category : d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1)} km`}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The same verified-shop list as an ONDC-style on_search catalogue, so any ONDC buyer app could show "verified by". */
function Ondc() {
  const [json, setJson] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  async function toggle() {
    if (!open && !json) setJson(JSON.stringify((await call("/ondc/search").catch(() => ({ result: "offline" }))).result, null, 2));
    setOpen(!open);
  }
  return (
    <div className="card tight stack">
      <div className="row between"><span className="small"><b>ONDC format</b> · simulated</span>
        <button className="btn ghost sm" onClick={toggle}>{open ? "Hide" : "Show catalogue"}</button></div>
      <p className="tiny faint">This list is also published as an ONDC <span className="mono">on_search</span> catalogue with a
        <span className="mono"> gtl:verified_by</span> tag, so ONDC buyer apps can show who vouches for each shop.</p>
      {open && <pre className="mono tiny ondc-json">{json ?? "Loading…"}</pre>}
    </div>
  );
}

export interface ActivityItem { check_id: string; at: string; name: string; state: string; amount: number | null; payment_id?: string }
export const activity = (): ActivityItem[] => JSON.parse(localStorage.getItem("gtl.activity") ?? "[]");
const saveActivity = (a: ActivityItem[]) => localStorage.setItem("gtl.activity", JSON.stringify(a.slice(0, 50)));
export const logActivity = (a: ActivityItem) => saveActivity([a, ...activity()]);
export const attachPayment = (check_id: string, payment_id: string, amount: number) =>
  saveActivity(activity().map((a) => (a.check_id === check_id ? { ...a, payment_id, amount } : a)));

export function Settings({ lang, setLang, scale, setScale, contact, me }:
  { lang: Lang; setLang: (l: Lang) => void; scale: string; setScale: (s: string) => void; contact: string; me: Me | null }) {
  return (
    <div className="screen stage-in">
      <h2 className="display d-md">{t(lang, "profile")}</h2>
      <div className="card tight row between">
        <div><p style={{ fontWeight: 600 }}>{me?.display_name ?? "Guest"}</p><p className="tiny faint">{me ? "Signed in" : "Checks work without an account"}</p></div>
        {me ? <button className="btn sm" onClick={async () => { await logout(); location.reload(); }}>Sign out</button>
            : <a className="btn sm ink" href="#/login">Sign in</a>}
      </div>
      <div className="card tight stack">
        <h3 className="section-title">Language</h3>
        <Segmented label="Language" value={lang} onChange={setLang} options={[["en", "English"], ["kn", "ಕನ್ನಡ"], ["hi", "हिंदी"]]} />
        <p className="tiny faint">Tulu is planned next.</p>
      </div>
      <div className="card tight stack">
        <h3 className="section-title">Text size</h3>
        <Segmented label="Text size" value={scale} onChange={setScale} options={[["1", "A"], ["1.15", "A+"], ["1.3", "A++"]]} />
        <p className="tiny faint">Light and dark follow your phone's setting automatically.</p>
      </div>
      {(isApp() || server()) && <ServerField />}
      <div className="card tight stack">
        <h3 className="section-title">Trusted person</h3>
        <p>{contact}</p><p className="tiny faint">Gets a message only when you press "Ask someone".</p>
      </div>
      <div className="card tight stack">
        <h3 className="section-title">Regular payees (Payee Continuity)</h3>
        {regularPayees().map((r) => <div key={r.vpa} className="row between"><span>{r.name}</span><span className="mono faint">{r.vpa}</span></div>)}
      </div>
      <div className="card tight stack">
        <h3 className="section-title">Your data</h3>
        <p className="small"><b>Stays on this phone:</b> your location, payment history, regular payees.</p>
        <p className="small"><b>Sent for a check:</b> the QR text, the amount, and a few yes/no answers (at a registered shop? is this QR registered here? on a call?).</p>
        <p className="small"><b>Never sent:</b> your UPI PIN, bank account, contacts or GPS coordinates. Money goes through your own UPI app, never through us.</p>
      </div>
    </div>
  );
}

/** Android app only: where the laptop backend is (changes with the Wi-Fi network). */
function ServerField() {
  const [v, setV] = useState(server());
  return (
    <form className="card tight stack" onSubmit={(e) => { e.preventDefault(); setServer(v); location.reload(); }}>
      <h3 className="section-title">Server (laptop address)</h3>
      <input className="input mono" value={v} onChange={(e) => setV(e.target.value)} placeholder="http://192.168.1.5:8000" inputMode="url" autoCapitalize="off" />
      <button className="btn sm">Save and reload</button>
      <p className="tiny faint">Laptop and phone must be on the same Wi-Fi or hotspot.</p>
    </form>
  );
}
