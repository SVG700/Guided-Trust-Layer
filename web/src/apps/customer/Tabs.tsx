import { useState } from "react";
import { isApp, logout, server, setServer, type Lang, type Me } from "../../lib/api";
import { ago } from "../../lib/format";
import { metres, read, regularPayees, type Directory } from "../../lib/local";
import { Icons } from "../../ui/Shell";
import { Segmented, Tag } from "../../ui/kit";
import { t } from "./i18n";

export function Nearby({ dir, lang, offline }: { dir: Directory | null; lang: Lang; offline: boolean }) {
  const [here, setHere] = useState<{ lat: number; lon: number } | null>(null);
  const [err, setErr] = useState("");
  if (!dir) return <div className="screen"><p className="empty">{t(lang, offline ? "noSavedList" : "loadingShops")}</p></div>;
  const list = [...dir.outlets].map((o) => ({ o, d: here ? metres(here, o) : null })).sort((a, b) => (a.d ?? 0) - (b.d ?? 0));
  return (
    <div className="screen stage-in">
      <div className="row between">
        <h2 className="display d-md">{t(lang, "nearbyTitle")}</h2>
        {offline && <Tag value="CAUTION">{t(lang, "offline")}</Tag>}
      </div>
      <p className="small muted">{t(lang, "shopsSigned")} {t(lang, dir.sigOk ? "sigOk" : dir.sigOk === null ? "sigNA" : "sigFail")} · {ago(dir.issued_at)}. {t(lang, "locLocal")}</p>
      <button className="btn" onClick={() => { setErr(""); navigator.geolocation?.getCurrentPosition(
        (p) => setHere({ lat: p.coords.latitude, lon: p.coords.longitude }), () => setErr(t(lang, "locErr")), { timeout: 10000 }); }}>{Icons.pin}{t(lang, "useLocation")}</button>
      {err && <p className="notice bad" role="alert">{err}</p>}
      <div className="stack" style={{ gap: 8 }}>
        {list.map(({ o, d }) => (
          <div key={o.outlet_id} className="shop">
            <div className="ic">{(o.names[lang] ?? o.names.en)[0]}</div>
            <div style={{ minWidth: 0 }}><div style={{ fontWeight: 600 }}>{o.names[lang] ?? o.names.en}</div>
              <div className="tiny faint">{o.issuer_name ?? t(lang, "noIssuer")} · I{o.identity_level}</div></div>
            <div className="tiny faint num">{d == null ? o.category : d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1)} km`}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export interface ActivityItem { check_id: string; at: string; name: string; state: string; amount: number | null; payment_id?: string }
// A corrupt saved value must not blank Home and History: anything that is not a list of checks reads as empty.
export const activity = (): ActivityItem[] => { const a = read<any>("gtl.activity", []); return Array.isArray(a) ? a.filter((x) => x?.check_id && x.at && typeof x.name === "string") : []; };
const saveActivity = (a: ActivityItem[]) => localStorage.setItem("gtl.activity", JSON.stringify(a.slice(0, 50)));
export const logActivity = (a: ActivityItem) => saveActivity([a, ...activity()]);
export const attachPayment = (check_id: string, payment_id: string, amount: number) =>
  saveActivity(activity().map((a) => (a.check_id === check_id ? { ...a, payment_id, amount } : a)));

export type Look = "obsidian" | "silver";
const LOOKS: [Look, "lookDark" | "lookSilver"][] = [["obsidian", "lookDark"], ["silver", "lookSilver"]];

export function Settings({ lang, setLang, scale, setScale, look, setLook, contact, me }:
  { lang: Lang; setLang: (l: Lang) => void; scale: string; setScale: (s: string) => void; look: Look; setLook: (l: Look) => void; contact: string; me: Me | null }) {
  return (
    <div className="screen stage-in">
      <h2 className="display d-md">{t(lang, "profile")}</h2>
      <div className="card tight row between">
        <div><p style={{ fontWeight: 600 }}>{me?.display_name ?? t(lang, "guest")}</p><p className="tiny faint">{t(lang, me ? "signedIn" : "noAccount")}</p></div>
        {me ? <button className="btn sm" onClick={async () => { await logout(); location.reload(); }}>{t(lang, "signOut")}</button>
            : <a className="btn sm ink" href="#/login">{t(lang, "signIn")}</a>}
      </div>
      <div className="card tight stack">
        <h3 className="section-title">{t(lang, "appearance")}</h3>
        <div className="look-grid" role="radiogroup" aria-label={t(lang, "appearance")}>
          {LOOKS.map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={look === k} className="look" onClick={() => setLook(k)}>
              <span className={`look-view ${k === "silver" ? "silver" : ""}`} aria-hidden="true"><i /></span><b>{t(lang, l)}</b>
            </button>
          ))}
        </div>
        <p className="tiny faint">{t(lang, "lookNote")}</p>
      </div>
      <div className="card tight stack">
        <h3 className="section-title">{t(lang, "language")}</h3>
        <Segmented label={t(lang, "language")} value={lang} onChange={setLang} options={[["en", "English"], ["kn", "ಕನ್ನಡ"], ["hi", "हिंदी"]]} />
        <p className="tiny faint">{t(lang, "tuluNext")}</p>
      </div>
      <div className="card tight stack">
        <h3 className="section-title">{t(lang, "textSize")}</h3>
        <Segmented label={t(lang, "textSize")} value={scale} onChange={setScale} options={[["1", "A"], ["1.15", "A+"], ["1.3", "A++"]]} />
      </div>
      {(isApp() || server()) && <ServerField lang={lang} />}
      <div className="card tight stack">
        <h3 className="section-title">{t(lang, "trustedPerson")}</h3>
        <p>{contact || t(lang, "notSet")}</p><p className="tiny faint">{t(lang, "trustedNote")}</p>
      </div>
      <div className="card tight stack">
        <h3 className="section-title">{t(lang, "regulars")}</h3>
        {regularPayees().map((r) => <div key={r.vpa} className="row between wrap"><span>{r.name}</span><span className="mono faint">{r.vpa}</span></div>)}
      </div>
      <div className="card tight stack">
        <h3 className="section-title">{t(lang, "yourData")}</h3>
        <p className="small"><b>{t(lang, "dataStays")}</b> {t(lang, "dataStaysL")}</p>
        <p className="small"><b>{t(lang, "dataSent")}</b> {t(lang, "dataSentL")}</p>
        <p className="small"><b>{t(lang, "dataNever")}</b> {t(lang, "dataNeverL")}</p>
      </div>
    </div>
  );
}

/** Android app only: where the laptop backend is (changes with the Wi-Fi network). */
function ServerField({ lang }: { lang: Lang }) {
  const [v, setV] = useState(server());
  return (
    <form className="card tight stack" onSubmit={(e) => { e.preventDefault(); setServer(v); location.reload(); }}>
      <h3 className="section-title">{t(lang, "serverTitle")}</h3>
      <input className="input mono" value={v} onChange={(e) => setV(e.target.value)} placeholder="http://192.168.1.5:8000" inputMode="url" autoCapitalize="off" aria-label={t(lang, "serverTitle")} />
      <button className="btn sm">{t(lang, "saveReload")}</button>
      <p className="tiny faint">{t(lang, "sameWifi")}</p>
    </form>
  );
}
