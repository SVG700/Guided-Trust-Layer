import { useEffect, useState } from "react";
import { isApp, login as signIn, me as fetchMe, pane, type Me } from "./lib/api";
import { launchInfo } from "./lib/upi";
import Home from "./Home";
import { Toaster } from "./ui/kit";
import CustomerApp from "./apps/customer/CustomerApp";
import BankApp from "./apps/bank/BankApp";
import IssuerApp from "./apps/issuer/IssuerApp";
import MerchantApp from "./apps/merchant/MerchantApp";
import SandboxApp from "./apps/sandbox/SandboxApp";
import Stage, { LockStage } from "./Stage";
import scenes from "../../seed/scenes.json";

// Sandbox UPI is the same bundle: the Android app's second launcher activity, or #/sandbox?pay=<upi link> in a browser.
const sandboxHash = () => location.hash.startsWith("#/sandbox")
  ? { uri: new URLSearchParams(location.hash.split("?")[1] ?? "").get("pay") } : null;

// One bundle, five apps: payer (#/), shop owner (#/merchant), issuer portal (#/issuer), bank console (#/bank), Sandbox UPI.
let signingIn = false, autoFailed = false;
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
    const on = () => setHash(location.hash || "#/");
    addEventListener("hashchange", on);
    fetchMe().then(setUser);
    return () => removeEventListener("hashchange", on);
  }, []);
  if (sandbox === undefined) return null;
  if (sandbox) return <><SandboxApp uri={sandbox.uri} /><Toaster /></>;
  if (user === undefined) return null;

  // The Android app is the payer app only: shop, issuer and bank consoles and the stage view stay on the web.
  const role = isApp() ? undefined : (["merchant", "issuer", "bank"] as const).find((r) => hash.startsWith(`#/${r}`));
  if (hash.startsWith("#/stage") && !isApp()) return <Stage />;
  if (hash.startsWith("#/lock-demo") && !isApp()) return <LockStage />;
  // A stage pane signs itself in as that role's demo user, so the projector view needs no clicks.
  const paneUser = role ? DEMO_USER[role] : !isApp() ? PANE_PAYER[pane() ?? ""] : undefined;
  if (paneUser && pane() && (role ? user?.role !== role : user?.username !== paneUser) && !autoFailed) {
    if (!signingIn) {
      signingIn = true;
      signIn(paneUser, scenes.demo_password).then(setUser)
        .catch(() => { autoFailed = true; rerender((n) => n + 1); }).finally(() => { signingIn = false; });
    }
    return null;
  }
  const login = <Home user={user} want={role} onLogin={(u) => { setUser(u); location.hash = ROLE_HOME[u.role] ?? "#/"; }} />;
  const page = hash.startsWith("#/login") ? login
    : role ? (user?.role === role ? (role === "bank" ? <BankApp me={user} /> : role === "issuer" ? <IssuerApp me={user} /> : <MerchantApp me={user} />) : login)
    : <CustomerApp me={user} />;
  // Consoles and the sign-in page are pages (they scroll); the payer app is an app (fixed to the screen).
  document.documentElement.classList.toggle("page", hash.startsWith("#/login") || !!role);

  return (
    <>
      {page}
      <Toaster />
    </>
  );
}
