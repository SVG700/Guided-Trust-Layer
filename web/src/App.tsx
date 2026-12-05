import { lazy, Suspense, useEffect, useState } from "react";
import { isApp, login as signIn, me as fetchMe, pane, type Me } from "./lib/api";
import { launchInfo } from "./lib/upi";
import Home, { DEMO_LOGIN } from "./Home";
import { Toaster } from "./ui/kit";
import { Guard } from "./ui/Shell";
import scenes from "../../seed/scenes.json";
// CSS stays in one eager file: the apps share classes across folders (.bk-kpi in the shop app, .shop and .stage-in in
// Sandbox UPI…), so only the JS is split per app.
import "./apps/customer/customer.css";
import "./apps/bank/bank.css";
import "./apps/issuer/issuer.css";
import "./apps/merchant/merchant.css";
import "./apps/sandbox/sandbox.css";

// One chunk per app, so a payer never downloads the consoles and a console never downloads the payer app.
const CustomerApp = lazy(() => import("./apps/customer/CustomerApp"));
const BankApp = lazy(() => import("./apps/bank/BankApp"));
const IssuerApp = lazy(() => import("./apps/issuer/IssuerApp"));
const MerchantApp = lazy(() => import("./apps/merchant/MerchantApp"));
const SandboxApp = lazy(() => import("./apps/sandbox/SandboxApp"));
const Stage = lazy(() => import("./Stage"));
const LockStage = lazy(() => import("./Stage").then((m) => ({ default: m.LockStage })));

// Sandbox UPI is the same bundle: the Android app's second launcher activity, or #/sandbox?pay=<upi link> in a browser.
const sandboxHash = () => location.hash.startsWith("#/sandbox")
  ? { uri: new URLSearchParams(location.hash.split("?")[1] ?? "").get("pay") } : null;

// One bundle, five apps: payer (#/), shop owner (#/merchant), issuer portal (#/issuer), bank console (#/bank), Sandbox UPI.
let signingIn = false, autoFailed = false, throttled = false;
// Car park owner: scenario 2 (swapped sticker) raises its plate alert, the clearest shop-side moment.
const DEMO_USER = { merchant: "carpark", issuer: "bmta", bank: "bankadmin" } as const;
// Stage panes for the payer app: the payer is Asha; "ravi" is her trusted person, who releases her call locks.
const PANE_PAYER: Record<string, string> = { payer: "asha", ravi: "ravi" };
const ROLE_HOME: Record<string, string> = { customer: "#/", merchant: "#/merchant", issuer: "#/issuer", bank: "#/bank" };
export default function App() {
  const [hash, setHash] = useState(location.hash || "#/");
  const [user, setUser] = useState<Me | null | undefined>(undefined);
  const [, rerender] = useState(0);
  const [sandbox, setSandbox] = useState<{ uri: string | null } | null | undefined>(isApp() ? undefined : sandboxHash());
  useEffect(() => { if (isApp()) launchInfo().then((i) => setSandbox(i.sandbox ? { uri: i.uri } : null)); }, []);
  useEffect(() => {
    const on = () => { setHash(location.hash || "#/"); if (!isApp()) setSandbox(sandboxHash()); };
    addEventListener("hashchange", on);
    fetchMe().then(setUser);
    return () => removeEventListener("hashchange", on);
  }, []);
  if (sandbox === undefined) return null;
  if (sandbox) return <><Suspense fallback={null}><SandboxApp key={sandbox.uri ?? ""} uri={sandbox.uri} /></Suspense><Toaster /></>;
  if (user === undefined) return null;

  // The Android app is the payer app only: shop, issuer and bank consoles and the stage view stay on the web.
  const role = isApp() ? undefined : (["merchant", "issuer", "bank"] as const).find((r) => hash.startsWith(`#/${r}`));
  if (hash.startsWith("#/stage") && !isApp()) return <Suspense fallback={null}><Stage /></Suspense>;
  if (hash.startsWith("#/lock-demo") && !isApp()) return <Suspense fallback={null}><LockStage /></Suspense>;
  // A stage pane signs itself in as that role's demo user, so the projector view needs no clicks (local demo builds only).
  const paneUser = !DEMO_LOGIN ? undefined : role ? DEMO_USER[role] : !isApp() ? PANE_PAYER[pane() ?? ""] : undefined;
  if (paneUser && pane() && (role ? user?.role !== role : user?.username !== paneUser) && !autoFailed) {
    if (!signingIn) {
      signingIn = true;
      signIn(paneUser, scenes.demo_password).then((u) => { throttled = false; setUser(u); })
        .catch((e) => {
          // The login limit (10 a minute per address) can trip when several stage tabs open at once: wait, then retry.
          if (e?.status === 429) { throttled = true; setTimeout(() => rerender((n) => n + 1), 12_000); } else autoFailed = true;
          rerender((n) => n + 1);
        }).finally(() => { signingIn = false; });
    }
    return <p className="empty" role="status" style={{ padding: 32 }}>
      {throttled ? "Too many sign-ins in the last minute. Retrying in a few seconds…" : "Signing in the demo account…"}</p>;
  }
  const login = <Home user={user} want={role} onLogin={(u) => { setUser(u); location.hash = ROLE_HOME[u.role] ?? "#/"; }} />;
  const page = hash.startsWith("#/login") ? login
    : role ? (user?.role === role ? (role === "bank" ? <BankApp me={user} /> : role === "issuer" ? <IssuerApp me={user} /> : <MerchantApp me={user} />) : login)
    : <CustomerApp me={user} />;
  // Consoles and the sign-in page are pages (they scroll); the payer app is an app (fixed to the screen).
  document.documentElement.classList.toggle("page", hash.startsWith("#/login") || !!role);

  return (
    <>
      <Guard whole key={role ?? "payer"}><Suspense fallback={null}>{page}</Suspense></Guard>
      <Toaster />
    </>
  );
}
