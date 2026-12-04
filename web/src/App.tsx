import { useEffect, useState } from "react";
import { isApp, me as fetchMe, type Me } from "./lib/api";
import { launchInfo } from "./lib/upi";
import Home from "./Home";
import { Toaster } from "./ui/kit";
import CustomerApp from "./apps/customer/CustomerApp";
import SandboxApp from "./apps/sandbox/SandboxApp";

// Sandbox UPI is the same bundle: the Android app's second launcher activity, or #/sandbox?pay=<upi link> in a browser.
const sandboxHash = () => location.hash.startsWith("#/sandbox")
  ? { uri: new URLSearchParams(location.hash.split("?")[1] ?? "").get("pay") } : null;

// Merchant, issuer and bank apps are locked for now (code kept in src/apps/*); only the payer app is served.
// shortcut: hard lock; to re-enable, lazy-import MerchantApp/IssuerApp/BankApp and route #/merchant, #/issuer, #/bank to them by role.
export default function App() {
  const [hash, setHash] = useState(location.hash || "#/");
  const [user, setUser] = useState<Me | null | undefined>(undefined);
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

  const page = hash.startsWith("#/login")
    ? <Home user={user} onLogin={(u) => { setUser(u); location.hash = "#/"; }} />
    : <CustomerApp me={user} />;

  return (
    <>
      {page}
      <Toaster />
    </>
  );
}
