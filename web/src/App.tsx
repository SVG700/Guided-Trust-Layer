import { useEffect, useState } from "react";
import { me as fetchMe, type Me } from "./lib/api";
import Home from "./Home";
import { Toaster } from "./ui/kit";
import CustomerApp from "./apps/customer/CustomerApp";

// Merchant, issuer and bank apps are locked for now (code kept in src/apps/*); only the payer app is served.
// shortcut: hard lock; to re-enable, lazy-import MerchantApp/IssuerApp/BankApp and route #/merchant, #/issuer, #/bank to them by role.
export default function App() {
  const [hash, setHash] = useState(location.hash || "#/");
  const [user, setUser] = useState<Me | null | undefined>(undefined);
  useEffect(() => {
    const on = () => setHash(location.hash || "#/");
    addEventListener("hashchange", on);
    fetchMe().then(setUser);
    return () => removeEventListener("hashchange", on);
  }, []);
  if (user === undefined) return null;

  const page = hash.startsWith("#/login")
    ? <Home user={user} onLogin={(u) => { setUser(u); location.hash = "#/"; }} />
    : <CustomerApp me={user} />;

  return (
    <>
      <div className="sim-banner">Demo · demo shops are fictional · only the LIVE shop moves real money</div>
      {page}
      <Toaster />
    </>
  );
}
