import { Component, type ReactNode, useEffect, useState } from "react";
import { ApiError, call, isApp, pane, signed, type Lang, type LockInfo, type Me } from "../../lib/api";
import { verifySigned } from "../../lib/sig";
import { rupees } from "../../lib/format";
import { cacheDirectory, cachedDirectory, continuity, outletHere, paidBefore, rememberPaid, site, type Directory } from "../../lib/local";
import { Icons } from "../../ui/Shell";
import { Card, Mark, Tag } from "../../ui/kit";
import { readCall } from "../../lib/callctx";
import { type UpiReply } from "../../lib/upi";
import { type Approved, EnvelopeView, History } from "./Envelope";
import { HandoffStage, IntentStage, qrParam, ScanStage, TapStage, VerifyStage } from "./Flow";
import HomeTab from "./HomeTab";
import { t } from "./i18n";
import { CHAPTERS, QRS, SCENARIOS, type Scenario, type Sensors } from "./scenarios";
import { ApprovalPopup, Approvals, CallLockPanel, MyLocks, useApprovals } from "./Lock";
import Signal, { shownState, type CheckCtx, type Checked } from "./Signal";
import { attachPayment, logActivity, type Look, Nearby, Settings } from "./Tabs";
import "./customer.css";

type Tab = "home" | "history" | "shops" | "profile";
// One payment, layer by layer: capture (scan/tap) → intent → verify → signal → hand-off to the UPI app → envelope.
type Stage = "scan" | "tap" | "intent" | "verify" | "signal" | "handoff" | "receipt";
const NO_SENSORS: Sensors = { call_active: false, screen_share: false, qr_from_image: false, collect_request: false,
                              voip_call: false, call_ended_2_min_ago: false, payer_said_an_officer_asked: false, remote_access_app: false };

/** Call state for the check: the Android app reads the phone's audio mode; on the web the demo panel stands in. */
async function callContext(s: Sensors) {
  const live = await readCall();
  if (live) return { call_active: live.call_active, screen_share: live.screen_share, call_kind: live.call_kind,
                     recent_call_s: live.recent_call_s, remote_access: live.remote_access };
  return { call_active: s.call_active, screen_share: s.screen_share, remote_access: !!s.remote_access_app,
           call_kind: s.call_active || s.call_ended_2_min_ago ? (s.voip_call ? "voip" : "cellular") : null,
           recent_call_s: s.call_ended_2_min_ago && !s.call_active ? 120 : null };
}

export default function CustomerApp({ me }: { me: Me | null }) {
  // The language chosen in Profile stays on this phone, per account; demo scenes switch it only for their own run.
  const langKey = `gtl.lang.${me?.username ?? "guest"}`;
  const ownLang = () => (["en", "kn", "hi"].find((l) => l === localStorage.getItem(langKey)) as Lang | undefined) ?? me?.lang ?? "en";
  const [lang, setLang] = useState<Lang>(ownLang);
  const chooseLang = (l: Lang) => { localStorage.setItem(langKey, l); setLang(l); };
  const [scale, setScale] = useState(localStorage.getItem("gtl.scale") ?? "1");
  const [look, setLook] = useState<Look>(localStorage.getItem("gtl.look") === "silver" ? "silver" : "obsidian");
  const [tab, setTab] = useState<Tab>("home");
  const approvals = useApprovals(me);  // requests where I am someone's trusted person
  const [myLock, setMyLock] = useState<LockInfo | null>(null);  // a locked payment reopened from Home
  const review = (lockId: string) => {
    setStage(null); setTab("home");
    setTimeout(() => document.getElementById(`approval-${lockId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  };
  const [dir, setDir] = useState<Directory | null>(null);
  // Offline only when the phone says so (or the demo switch): one failed request must not lock payments until a reload.
  const [offline, setOffline] = useState(!navigator.onLine);

  // the payment being made
  const [stage, setStage] = useState<Stage | null>(null);
  const [via, setVia] = useState<"scan" | "tap" | "typed">("scan");
  const [qr, setQr] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  const [authority, setAuthority] = useState(false);  // the payer said an officer / bank asked for this
  const [amt, setAmt] = useState("");
  const [job, setJob] = useState<Promise<Checked> | null>(null);
  const [res, setRes] = useState<Checked | null>(null);
  const [ctx, setCtx] = useState<CheckCtx | null>(null);
  const [paid, setPaid] = useState<Approved | null>(null);
  const [envelope, setEnvelope] = useState<{ id: string; fresh: boolean } | null>(null);

  // demo controls (simulated phone signals)
  const [outlet, setOutlet] = useState("");
  const [sensors, setSensors] = useState<Sensors>(NO_SENSORS);
  const [firstTime, setFirstTime] = useState<boolean | null>(null);
  const [regular, setRegular] = useState(false);
  const [scene, setScene] = useState<Scenario | null>(null);

  useEffect(() => { document.documentElement.style.setProperty("--text-scale", scale); localStorage.setItem("gtl.scale", scale); }, [scale]);
  useEffect(() => { localStorage.setItem("gtl.look", look); }, [look]);
  useEffect(() => {
    cachedDirectory().then((d) => setDir((now) => now ?? d));
    call<{ result: Directory; sig: string }>("/directory?region=mlr-demo")
      .then(async (raw) => { const sigOk = await verifySigned(raw); if (sigOk === false) return; setDir({ ...raw.result, sigOk }); cacheDirectory(raw); })
      .catch(() => {});  // keep the saved list
    const off = () => setOffline(true), on = () => setOffline(false);
    addEventListener("offline", off); addEventListener("online", on);
    return () => { removeEventListener("offline", off); removeEventListener("online", on); };
  }, []);

  function home() { setStage(null); setRes(null); setPaid(null); setJob(null); setEnvelope(null); setScene(null); }
  function start(kind: "scan" | "tap") { home(); setQr(""); setCat(null); setAuthority(false); setAmt(""); setVia(kind); setStage(kind); }
  // A typed UPI ID goes through the same check as a scanned QR, straight to "how much and what for".
  function payId(id: string) { home(); setQr(`upi://pay?pa=${encodeURIComponent(id).replace("%40", "@")}&cu=INR`); setCat(null); setAuthority(false); setAmt(""); setVia("typed"); setStage("intent"); }

  async function check(o: { qr: string; cat: string | null; amt: string; offline: boolean; lang: Lang; channel: "scan" | "tap" | "typed" }): Promise<Checked> {
    const pa = (qrParam(o.qr, "pa") ?? "").toLowerCase(), pn = qrParam(o.qr, "pn");  // UPI IDs are case-insensitive
    const paise = Math.round(parseFloat(o.amt) * 100) || null;
    const cont = regular ? continuity(pa, pn, o.cat) : { known_payee_changed: false, previous_merchant_id: null, previous_vpa: null };
    // Where am I? The demo panel decides in scenes and the browser; the phone app asks GPS. Coordinates never leave the phone.
    const here = outlet || (!scene && isApp() ? await outletHere(dir?.outlets ?? []) : "");
    setCtx({ outletId: here, previousVpa: cont.previous_vpa, trustedContact: me?.trusted_contact ?? t(o.lang, "yourTrusted"),
             demoCall: { call_active: sensors.call_active, screen_share: sensors.screen_share } });
    if (o.offline) return offlineCheck(pa, pn, paise, here, dir, o.lang);
    try {
      const r = await signed<Checked>("/checks", {
        qr_raw: o.qr, channel: sensors.qr_from_image ? "image" : o.channel, amount_paise: paise, lang: o.lang,
        intent: o.cat || paise ? { category: o.cat, max_amount_paise: paise, direction: "pay" } : null,
        context: { collect_request: sensors.collect_request, first_time_payee: firstTime ?? !paidBefore(pa),
                   ...await callContext(sensors), authority_claim: authority || !!sensors.payer_said_an_officer_asked },
        site: site(dir?.outlets ?? [], here, pa), continuity: cont,
      });
      logActivity({ check_id: r.check_id, at: r.issued_at, name: r.payee.display_name ?? pn ?? pa, state: shownState(r.signal.state, r.sigOk), amount: r.amount_paise });
      return r;
    } catch (e) {
      // No server: this one check falls back to the saved, signed shop list (never stronger than "listed", and no paying).
      if (e instanceof TypeError && dir) return offlineCheck(pa, pn, paise, here, dir, o.lang);
      throw e;
    }
  }

  function verify(o: Parameters<typeof check>[0]) { setStage("verify"); setJob(check(o)); }

  async function onResult(r: Checked) {
    setRes(r); setStage("signal");
    if (scene?.then?.startsWith("pay-") && !r.offline && r.sigOk === true) {  // payment-side demo scenes approve straight away
      const p = await signed<Approved>(`/checks/${r.check_id}/approve`, { amount_paise: r.amount_paise }).catch(() => null);
      if (p) approved(r, p);  // else the verdict screen stays, with its own Continue button
    }
  }
  const [lockErr, setLockErr] = useState("");
  async function payLocked() {  // Pay on a lock reopened from Home: the same server checks as on the verdict screen
    if (!myLock) return;
    setLockErr("");
    try {
      const live = await readCall();
      const p = await signed<Approved>(`/checks/${myLock.check_id}/approve`, { amount_paise: myLock.amount_paise,
        call_active: live?.call_active ?? false, screen_share: live?.screen_share ?? false });
      approved({ check_id: myLock.check_id, parsed: { pa: myLock.payee.vpa } } as Checked, p);
      setMyLock(null);
    } catch (e: any) { setLockErr(e instanceof ApiError && e.code === "CHECK_EXPIRED" ? t(lang, "lockExpired")
      : e instanceof ApiError && e.code === "ACCOUNT_ON_HOLD" ? t(lang, "accountHold") : e.message); }
  }
  function approved(r: Checked, p: Approved) {
    rememberPaid(r.parsed.pa); attachPayment(r.check_id, p.payment_id, p.envelope.amount_paise);
    setPaid(p); setStage("handoff");
  }
  async function outcome(kind: string, upi?: UpiReply, utr?: string) {
    if (!paid) return;
    // The gateway already reported (Sandbox UPI or a PSP webhook): its signed event is the result; nothing to log or simulate.
    if (kind === "gateway") { setEnvelope({ id: paid.payment_id, fresh: true }); setStage("receipt"); return; }
    // Log every outcome, cancel and failure included: the UPI app's own reply when we have it, else what the payer said.
    const status = upi?.status ?? ({ success: "success", pending: "pending", failure: "failure", cancel: "cancelled", reversal: "success" } as Record<string, string>)[kind] ?? "unknown";
    await call(`/payments/${paid.payment_id}/upi-result`, { status, source: upi ? "upi_app" : "payer", response: upi?.response ?? "", utr: utr ?? null })
      .catch(() => {}); // a lost log line must not trap the payer on this screen
    // Real money in the phone app: never invent gateway events. Demo scenes and the browser drive the simulated gateway.
    if (!upi && (scene || !isApp())) {
      const seq = kind === "reversal" ? ["success", "reversal"] : kind === "cancel" ? [] : [kind];
      try { for (const k of seq) await call("/psp/simulate", { payment_id: paid.payment_id, kind: k }); }
      catch { /* the receipt shows what the gateway really said, and keeps checking */ }
    }
    setEnvelope({ id: paid.payment_id, fresh: true }); setStage("receipt");
  }

  function play(s: Scenario) {
    // Shop-owner scenes: 13 runs its check here (that raises the owner's alert); 14 happens in the shop owner app only.
    // Inside the stage view the shop owner pane is already on screen; on its own, open it in a new tab.
    if (s.then === "merchant" && window === window.top) open("/?pane=merchant#/merchant", "_blank");
    if (s.then === "merchant" && !s.qr) { home(); setScene(s); return; }
    home(); setScene({ ...s });  // a new object, so replaying the same scene runs its check again
    const o = { qr: s.qr ? QRS[s.qr] : "", cat: s.category ?? null, amt: s.rupees ? String(s.rupees) : "", offline: !!s.offline,
                lang: s.lang ?? lang, channel: "scan" as const };
    setQr(o.qr); setCat(o.cat); setAuthority(false); setAmt(o.amt); setOutlet(s.outlet ?? ""); setRegular(!!s.regular);
    setSensors({ ...NO_SENSORS, ...s.sensors }); setFirstTime(s.sensors?.first_time_payee ?? false);
    setLang(s.lang ?? ownLang());  // a Kannada scene must not leave the next scenes in Kannada
    setOffline(!!s.offline);
    setTab("home");
  }
  // The stage view (#/stage) drives this pane's scenarios from outside the phone frame.
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.type !== "gtl.play") return;
      const s = SCENARIOS.find((x) => x.n === e.data.n);
      if (s) play(s);
    };
    addEventListener("message", on);
    return () => removeEventListener("message", on);
  });
  // play() sets state; run the check once that state has landed so check() reads the scene's sensors.
  useEffect(() => {
    if (scene && !stage && scene.qr) verify({ qr: QRS[scene.qr], cat: scene.category ?? null, amt: scene.rupees ? String(scene.rupees) : "",
                                              offline: !!scene.offline, lang: scene.lang ?? lang, channel: "scan" });
  }, [scene]); // eslint-disable-line react-hooks/exhaustive-deps

  // A real UPI ID registered with seed/add_live_shop.py: paying it moves real money.
  const live = (dir?.outlets ?? []).filter((o) => o.merchant_id === "mer_live")
    .map((o) => ({ name: o.names.en, qr: `upi://pay?pa=${o.registered_pa[0]}&pn=${encodeURIComponent(o.names.en)}&cu=INR` }));
  const flow = stage === "scan" ? <ScanStage lang={lang} live={live} onClose={home} onCode={(q) => { setQr(q); setStage("intent"); }} />
    : stage === "tap" ? <TapStage lang={lang} live={live} onClose={home} onCode={(q) => { setQr(q); setStage("intent"); }} />
    : stage === "intent" ? <IntentStage {...{ lang, qr, cat, setCat, amt, setAmt, authority, setAuthority }} onBack={home}
                             onCheck={() => verify({ qr, cat, amt, offline, lang, channel: via })} />
    : stage === "verify" && job ? <VerifyStage lang={lang} pa={qrParam(qr, "pa") ?? ""} job={job} onResult={onResult} onBack={home} />
    : stage === "signal" && res && ctx ? <div className="stage stage-in signal-stage"><Signal key={res.check_id} res={res} ctx={ctx} lang={lang} onBack={home} onApproved={(p) => approved(res, p)}
        onRecheck={(a) => { setAmt(a); verify({ qr, cat, amt: a, offline, lang, channel: via }); }} /></div>
    : stage === "handoff" && paid ? <HandoffStage lang={lang} p={paid} auto={scene?.then?.slice(4)} onOutcome={outcome} />
    : stage === "receipt" && envelope ? <EnvelopeView id={envelope.id} fresh lang={lang} onClose={home} />
    : null;

  return (
    <div className="phone-stage">
      <div className="phone">
        <div className={`phone-screen glass ${look === "silver" ? "silver" : ""}`}>
          <div className="room" aria-hidden="true" />
          <Boundary key={`${stage}-${tab}-${!!myLock}-${!!envelope}`} lang={lang} onHome={() => { home(); setMyLock(null); setTab("home"); }}>
          {flow ?? (myLock ? (
            <div className="stage stage-in">
              <header className="flow-bar"><button className="btn ghost icon-btn" onClick={() => setMyLock(null)} aria-label={t(lang, "back")}>←</button>
                <span className="eyebrow">{t(lang, "lockTitle")}</span><span style={{ width: 44 }} /></header>
              <div className="screen">
                <p className="display d-lg num">{rupees(myLock.amount_paise)}</p>
                <p className="small">→ <b>{myLock.payee.display_name ?? myLock.payee.vpa}</b> <span className="mono faint">{myLock.payee.vpa}</span></p>
                {lockErr && <p className="notice bad" role="alert">{lockErr}</p>}
                <CallLockPanel key={myLock.lock_id} lock={myLock} lang={lang} busy={false} onPay={payLocked} onBack={() => setMyLock(null)} />
              </div>
            </div>
          ) : envelope ? <EnvelopeView id={envelope.id} lang={lang} onClose={() => setEnvelope(null)} /> : (
            <>
              <header className="app-bar">
                <div className="row brand-mark"><Mark size={28} /><b>Guided Trust Layer</b></div>
                <div className="row" style={{ gap: 6 }}>
                  {offline && <Tag value="CAUTION">{t(lang, "offline")}</Tag>}
                  <button className="avatar sm" onClick={() => setTab("profile")} aria-label={t(lang, "profile")}>{(me?.display_name ?? "G")[0]}</button>
                </div>
              </header>
              <div className="tab-body" key={tab}>
                {tab === "home" && <MyLocks me={me} lang={lang} onOpen={setMyLock} />}
                {tab === "home" && <Approvals me={me} lang={lang} data={approvals} />}
                {tab === "home" && <HomeTab me={me} lang={lang} onScan={() => start("scan")} onTap={() => start("tap")} onPayId={payId}
                                            onOpen={(id) => setEnvelope({ id, fresh: false })} onAll={() => setTab("history")} />}
                {tab === "history" && <History lang={lang} onOpen={(id) => setEnvelope({ id, fresh: false })} />}
                {tab === "shops" && <Nearby dir={dir} lang={lang} offline={offline} />}
                {tab === "profile" && <Settings me={me} lang={lang} setLang={chooseLang} scale={scale} setScale={setScale} look={look} setLook={setLook} />}
              </div>
              <nav className="tabbar" aria-label={t(lang, "home")}>
                <TabBtn k="home" icon={Icons.home} {...{ tab, setTab, lang }} />
                <TabBtn k="history" icon={Icons.clock} {...{ tab, setTab, lang }} />
                <button className="fab" onClick={() => start("scan")} aria-label={t(lang, "scanPay")}>{Icons.scan}</button>
                <TabBtn k="shops" icon={Icons.pin} {...{ tab, setTab, lang }} />
                <TabBtn k="profile" icon={Icons.users} {...{ tab, setTab, lang }} />
              </nav>
            </>
          ))}
          </Boundary>
        </div>
      </div>

      <ApprovalPopup data={approvals} lang={lang} onReview={review} />
      {pane() !== "ravi" && <DemoPanel {...{ scene, play, outlet, setOutlet, sensors, setSensors, offline, setOffline, regular, setRegular, firstTime, setFirstTime, dir }} />}
    </div>
  );
}

/** One broken screen shows a way back instead of a blank phone. */
class Boundary extends Component<{ children: ReactNode; lang: Lang; onHome: () => void }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div className="stage stage-in"><div className="screen">
        <p className="notice bad" role="alert">{t(this.props.lang, "screenBroke")}</p>
        <button className="btn ink block" onClick={this.props.onHome}>{t(this.props.lang, "backHome")}</button>
      </div></div>
    );
  }
}

function TabBtn({ k, icon, tab, setTab, lang }: { k: Tab; icon: React.ReactNode; tab: Tab; setTab: (t: Tab) => void; lang: Lang }) {
  return <button aria-current={tab === k ? "page" : undefined} onClick={() => setTab(k)}>{icon}{t(lang, k)}</button>;
}

/** Offline check (scenario 20): only the saved, signed shop list. No revocation news, so never stronger than "listed". */
function offlineCheck(pa: string, pn: string | null, paise: number | null, outletId: string, saved: Directory | null, lang: Lang): Checked {
  // Only a list this phone verified and that has not expired may say "listed"; anything else knows nothing.
  const dir = saved?.sigOk === true && Date.parse(saved.expires_at) > Date.now() ? saved : null;
  const hit = dir?.outlets.find((o) => o.registered_pa.includes(pa));
  const here = !!hit && (!outletId || hit.outlet_id === outletId);
  const name = hit ? hit.names[lang] ?? hit.names.en : pn ?? pa;
  return {
    check_id: "offline-" + Date.now(), issued_at: dir?.issued_at ?? new Date().toISOString(), amount_paise: paise, direction: "SENDING",
    parsed: { pa, pn, mc: null, tr: null, tn: null, msid: null, mode_label: null, sign_status: "absent" },
    payee: { found: !!hit, merchant_id: hit?.merchant_id ?? null, display_name: hit ? name : null, category: hit?.category ?? null,
             outlet: null, shared_vpa: false, identity_level: hit?.identity_level ?? 0, presence_level: 0, status: hit ? "active" : "none",
             issuer: null, credential: null },
    // Listed is the most an offline check can say: it cannot see revocations or bank flags since the list was saved.
    signal: { state: hit ? "CAUTION" : "UNVERIFIED", action: "CONFIRM", rule_id: "OFFLINE", reasons: ["OFFLINE_DIRECTORY"] },
    text: { headline: t(lang, here ? "offListed" : hit ? "offElsewhere" : "offUnknown"),
            line: here ? `${name} · ${t(lang, "offListedLine")}${hit?.issuer_name ? ` (${hit.issuer_name})` : ""}.`
                 : hit ? `${t(lang, "offElsewhereLine")}: ${name}.` : t(lang, "offUnknownLine"),
            voice_line: t(lang, here ? "offListed" : hit ? "offElsewhere" : "offUnknown"), direction: t(lang, "sending") },
    hold_until: null, sigOk: dir?.sigOk ?? null, offline: true,
  };
}

function DemoPanel({ scene, play, outlet, setOutlet, sensors, setSensors, offline, setOffline, regular, setRegular, firstTime, setFirstTime, dir }: any) {
  return (
    <aside className="demo-panel stack">
      <Card title="Demo scenarios" action={<span className="tiny faint">tap to run for real</span>}>
        <div className="stack">
          {CHAPTERS.map(([name, ns]) => (
            <section key={name} className="stack" style={{ gap: 2 }}>
              <p className="eyebrow">{name}</p>
              {ns.map((n) => SCENARIOS.find((s) => s.n === n)!).map((s) => (
                <button key={s.n} className="scenario" aria-current={scene?.n === s.n} onClick={() => play(s)}>
                  <span className="n">{s.n}</span>
                  <span><span style={{ fontWeight: 600, display: "block" }}>{s.title}</span>
                    <span className="tiny faint">{s.expect}</span></span>
                </button>
              ))}
            </section>
          ))}
        </div>
      </Card>
      <details className="card tight">
        <summary className="small"><b>Simulated phone signals</b> <span className="tiny faint">· a browser can't see these</span></summary>
        <div className="stack" style={{ marginTop: 12 }}>
          <label className="field">Where am I standing?
            <select value={outlet} onChange={(e) => setOutlet(e.target.value)}>
              <option value="">Not at a registered shop</option>
              {dir?.outlets.map((o: any) => <option key={o.outlet_id} value={o.outlet_id}>{o.names.en}</option>)}
            </select>
          </label>
          {(Object.keys(sensors) as (keyof Sensors)[]).filter((k) => k !== "first_time_payee").map((k) => (
            <label key={k} className="check"><input type="checkbox" checked={!!sensors[k]} onChange={(e) => setSensors({ ...sensors, [k]: e.target.checked })} />{k.replaceAll("_", " ")}</label>
          ))}
          <label className="check"><input type="checkbox" checked={!!firstTime} onChange={(e) => setFirstTime(e.target.checked)} />first time paying this payee</label>
          <label className="check"><input type="checkbox" checked={regular} onChange={(e) => setRegular(e.target.checked)} />compare with my regular payees</label>
          <label className="check"><input type="checkbox" checked={offline} onChange={(e) => setOffline(e.target.checked)} />no internet (use saved list)</label>
        </div>
      </details>
    </aside>
  );
}
