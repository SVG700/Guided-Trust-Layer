import { useState } from "react";
import type { Lang, Me } from "../../lib/api";
import { ago, rupees } from "../../lib/format";
import { Icons } from "../../ui/Shell";
import { Tag } from "../../ui/kit";
import { type Key, t } from "./i18n";
import { activity } from "./Tabs";

const LOCALE = { en: "en-IN", kn: "kn-IN", hi: "hi-IN" } as const;
const UPI_ID = /^[A-Za-z0-9._-]{2,256}@[A-Za-z0-9]{2,64}$/;  // same rule as the server's parser

export default function HomeTab({ me, lang, onScan, onTap, onPayId, onOpen, onAll }: {
  me: Me | null; lang: Lang; onScan: () => void; onTap: () => void; onPayId: (id: string) => void; onOpen: (paymentId: string) => void; onAll: () => void;
}) {
  const [id, setId] = useState("");
  const [idErr, setIdErr] = useState("");
  const items = activity();
  const today = new Date();
  const days = [...Array(7)].map((_, i) => { const d = new Date(today); d.setDate(d.getDate() - 6 + i); return d.toDateString(); });
  const week = items.filter((a) => days.includes(new Date(a.at).toDateString()));
  const perDay = days.map((d) => week.filter((a) => new Date(a.at).toDateString() === d).length);
  const checks = week.length, warned = week.filter((a) => a.state === "CAUTION" || a.state === "STOP_ADVISED").length;
  const locale = LOCALE[lang];
  const recent = items.filter((a) => a.payment_id).slice(0, 3);

  return (
    <div className="screen home">
      <div className="greeting rise" style={{ ["--d" as any]: 0 }}>
        <h1 className="display d-lg">{me ? `${t(lang, "hi")}, ${me.display_name.split(" ")[0]}` : t(lang, "hello")}</h1>
        <p className="small faint">{today.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })}</p>
      </div>

      <form className="upi-search rise" style={{ ["--d" as any]: 1 }} role="search" noValidate
            onSubmit={(e) => { e.preventDefault(); const v = id.trim().toLowerCase();
              if (UPI_ID.test(v)) { setIdErr(""); onPayId(v); } else setIdErr(t(lang, "upiIdErr")); }}>
        <label className="upi-field">
          <span className="sr-only">{t(lang, "payToId")}</span>
          <span className="at" aria-hidden="true">@</span>
          <input value={id} onChange={(e) => { setId(e.target.value); setIdErr(""); }} placeholder={t(lang, "upiIdPh")}
                 inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
                 aria-invalid={!!idErr} aria-describedby={idErr ? "upi-id-err" : undefined} />
          <button className="btn ink sm" disabled={!id.trim()}>{t(lang, "checkBtn")}</button>
        </label>
        {idErr && <p id="upi-id-err" className="small field-err" role="alert">{idErr}</p>}
      </form>

      <div className="hero-grid rise" style={{ ["--d" as any]: 2 }}>
        <button className="hero-tile scan" onClick={onScan}>
          <span className="scan-glyph" aria-hidden="true"><i /><i /><i /><i /><b /></span>
          <span className="hero-label">{t(lang, "scanPay")}</span>
          <span className="tiny">{t(lang, "checkedBefore")}</span>
        </button>
        <button className="hero-tile tap" onClick={onTap}>
          <span className="tap-glyph" aria-hidden="true"><span /><span /><span /></span>
          <span className="hero-label">{t(lang, "tapPay")}</span>
          <span className="tiny faint">{t(lang, "nfcTag")}</span>
        </button>
      </div>

      <section className="card tight rise" style={{ ["--d" as any]: 3 }}>
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div><h3 className="eyebrow">{t(lang, "protectedWeek")}</h3><p className="protect-n num">{checks}<small>{t(lang, checks === 1 ? "check1" : "checksN")}</small></p></div>
          <Tag value={warned ? "CAUTION" : "VERIFIED"}>{warned} {t(lang, warned === 1 ? "warning1" : "warningsN")}</Tag>
        </div>
        <div className="mini-bars" role="img" aria-label={`${t(lang, "perDay")}: ${perDay.join(", ")}`}>
          {perDay.map((n, i) => (
            <div key={i} className={`mb ${i === 6 ? "hi" : ""}`}>
              <span style={{ height: `${Math.max(6, (n / Math.max(1, ...perDay)) * 100)}%`, ["--i" as any]: i }} />
              <em>{new Date(days[i]).toLocaleDateString(locale, { weekday: "narrow" })}</em>
            </div>
          ))}
        </div>
      </section>

      <section className="stack rise" style={{ ["--d" as any]: 4, gap: 8 }}>
        <div className="row between"><h3 className="section-title">{t(lang, "recent")}</h3>{items.length > 0 && <button className="btn ghost sm" onClick={onAll}>{t(lang, "viewAll")}</button>}</div>
        {!recent.length && <p className="tiny faint">{t(lang, "envHere")}</p>}
        {recent.map((a) => (
          <button key={a.check_id} className="tx" onClick={() => onOpen(a.payment_id!)}>
            <div className={`tx-ic s-${a.state}`}>{a.name[0]}</div>
            <div style={{ minWidth: 0 }}><div className="tx-name">{a.name}</div><div className="tiny faint">{ago(a.at, lang)}</div></div>
            <div style={{ textAlign: "right" }}><div className="num" style={{ fontWeight: 600 }}>{rupees(a.amount)}</div><Tag value={a.state}>{t(lang, `v${a.state}` as Key)}</Tag></div>
          </button>
        ))}
      </section>

      <p className="tip rise" style={{ ["--d" as any]: 5 }}>{Icons.shield}{t(lang, "neverShare")}</p>

    </div>
  );
}
