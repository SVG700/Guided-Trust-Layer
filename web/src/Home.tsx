import { useState, type ReactNode } from "react";
import scenes from "../../seed/scenes.json";
import { isApp, login, logout, type Me } from "./lib/api";
import { Icons } from "./ui/Shell";
import { Card, ErrorNote, Mark } from "./ui/kit";

// One-tap demo sign-in ("Open as …" and the stage panes). A public build sets VITE_GTL_DEMO_LOGIN=0 to turn it off.
export const DEMO_LOGIN = import.meta.env.VITE_GTL_DEMO_LOGIN !== "0";

// The product in three parts: the payer checks (Pay), local bodies vouch for shops (Vouch), banks act on what they see (Protect).
type Seat = { role: string; title: string; user: string; who: string; about: string };
const PARTS: { key: string; name: string; line: string; icon: ReactNode; seats: Seat[] }[] = [
  { key: "pay", name: "Pay", icon: Icons.scan, line: "The payer scans, hears a clear answer in their language, and pays in their own UPI app.",
    seats: [{ role: "customer", title: "Payer app", user: "asha", who: "Asha", about: "Scan or tap, check, pay. Every payment keeps a signed receipt." }] },
  { key: "vouch", name: "Vouch", icon: Icons.shield, line: "Local bodies that already know the shops say which UPI ID belongs at which counter.",
    seats: [
      { role: "issuer", title: "Issuer portal", user: "bmta", who: "Beeri Market Traders' Assn.", about: "Register shops, sign credentials, approve account changes, revoke in seconds." },
      { role: "merchant", title: "Shop owner", user: "kirana", who: "Demo Kirana Stores", about: "See warnings at your counter, check a payment screenshot, change your UPI ID with issuer approval." },
    ] },
  { key: "protect", name: "Protect", icon: Icons.chart, line: "Banks see every check with its evidence, and push their risk findings to the payer before the PIN.",
    seats: [{ role: "bank", title: "Bank trust desk", user: "bankadmin", who: "Bank risk team", about: "One file per shop with its checks and payments, an owner and a status; the intelligence feed and the audit log." }] },
];

export default function Home({ user, want, onLogin }: { user: Me | null; want?: string; onLogin: (u: Me) => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({ username: "", password: "" });
  const [busy, setBusy] = useState(false);

  async function go(username: string, password: string) {
    setErr(null); setBusy(true);
    try {
      const u = await login(username, password);
      if (app && u.role !== "customer") { await logout(); throw new Error("This app is for payers. Shop, issuer and bank accounts open on the web."); }
      onLogin(u);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }
  // The Android app shows only the payer seat; the other consoles are web-only.
  const app = isApp();
  const parts = app ? PARTS.filter((p) => p.key === "pay") : PARTS;
  const wanted = parts.flatMap((p) => p.seats).find((s) => s.role === want);

  return (
    <main style={{ maxWidth: 1180, margin: "0 auto", padding: "32px 20px 60px" }} className="stack-lg">
      <header className="row between">
        <div className="row"><Mark size={34} /><b className="display" style={{ fontSize: "1.6rem" }}>Guided Trust Layer</b></div>
        {user && <div className="row"><span className="small muted">Signed in as {user.display_name}</span>
          <button className="btn sm" onClick={async () => { await logout(); location.reload(); }}>Sign out</button></div>}
      </header>

      <Card dark className="stack-lg">
        <p className="eyebrow">Payee trust layer for UPI</p>
        <h1 className="display" style={{ fontSize: "clamp(2.8rem, 6vw, 5rem)", maxWidth: "16ch" }}>Know who you're paying, before you pay.</h1>
        <p className="muted" style={{ maxWidth: "56ch" }}>UPI shows you a name. We show you who vouches for that payee, at this counter, for what you meant
          to pay, in your language, before you type the PIN.</p>
        {!app && DEMO_LOGIN && <div className="row wrap">
          <a className="btn lg" href="#/stage">Open the live demo</a>
          <span className="small muted">All four apps side by side, one backend, simulated money.</span>
        </div>}
      </Card>

      {wanted && <p className="notice warn small">The {wanted.title.toLowerCase()} needs its own account. Open it below.</p>}
      <ErrorNote error={err} />

      <section className={app ? "stack" : "grid-3"} style={{ alignItems: "stretch" }}>
        {parts.map((p, i) => (
          <Card key={p.key} className="stack-lg">
            <div className="stack" style={{ gap: 6 }}>
              {!app && <span className="row small faint" style={{ gap: 8 }}>{p.icon}{i + 1} of 3</span>}
              <h2 className="display d-lg">{p.name}</h2>
              <p className="small muted">{p.line}</p>
            </div>
            {p.seats.map((s) => (
              <div key={s.role} className={`stack ${want === s.role ? "want" : ""}`} style={{ gap: 8, paddingTop: 14, borderTop: "1px solid var(--hairline)" }}>
                <b>{s.title}</b>
                <p className="small muted">{s.about}</p>
                <div className="row wrap">
                  {user?.role === s.role ? <a className="btn ink sm" href={s.role === "customer" ? "#/" : `#/${s.role}`}>Open</a>
                    : DEMO_LOGIN && <button className="btn ink sm" disabled={busy} onClick={() => go(s.user, scenes.demo_password)}>Open as {s.who}</button>}
                  {s.role === "customer" && !user && <a className="btn sm" href="#/">Without signing in</a>}
                </div>
              </div>
            ))}
          </Card>
        ))}
      </section>

      <details className="card tight" open={!DEMO_LOGIN}>
        <summary className="small"><b>Sign in with a username</b> <span className="faint">· demo accounts use the seeded test password</span></summary>
        <form className="stack" style={{ marginTop: 14, maxWidth: 420 }} onSubmit={(e) => { e.preventDefault(); go(form.username, form.password); }}>
          <label className="field">Username<input autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></label>
          <label className="field">Password<input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
          <button className="btn ink" disabled={busy || !form.username}>Sign in</button>
        </form>
      </details>
    </main>
  );
}
