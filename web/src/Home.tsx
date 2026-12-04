import { useState, type ReactNode } from "react";
import scenes from "../../seed/scenes.json";
import { login, logout, type Me } from "./lib/api";
import { Icons } from "./ui/Shell";
import { Card, ErrorNote, Mark } from "./ui/kit";

const LOCKED: { title: string; icon: ReactNode }[] = [
  { title: "Shop owner", icon: Icons.store }, { title: "Issuer portal", icon: Icons.shield }, { title: "Bank console", icon: Icons.chart },
];

export default function Home({ user, onLogin }: { user: Me | null; onLogin: (u: Me) => void }) {
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({ username: "", password: "" });
  const [busy, setBusy] = useState(false);

  async function go(username: string, password: string) {
    setErr(null); setBusy(true);
    try { onLogin(await login(username, password)); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <main style={{ maxWidth: 1180, margin: "0 auto", padding: "32px 20px 60px" }} className="stack-lg">
      <header className="row between">
        <div className="row"><Mark size={34} /><b className="display" style={{ fontSize: "1.6rem" }}>Guided Trust Layer</b></div>
        {user && <div className="row"><span className="small muted">Signed in as {user.display_name}</span>
          <button className="btn sm" onClick={async () => { await logout(); location.reload(); }}>Sign out</button></div>}
      </header>

      <section className="grid-2" style={{ alignItems: "stretch" }}>
        <Card dark className="stack-lg">
          <p className="eyebrow">Universal payee trust layer for UPI</p>
          <h1 className="display" style={{ fontSize: "clamp(3rem, 6vw, 5.2rem)" }}>Know who you're paying, before you pay.</h1>
          <p className="muted" style={{ maxWidth: "46ch" }}>Local associations, banks and institutions vouch for the shops they know. Every UPI app can check that
            a QR belongs to that shop, at that counter, for what you meant to pay. Location never leaves the phone.</p>
          <div className="row wrap"><span className="tag dark plain">Works with any UPI app</span><span className="tag dark plain">English · ಕನ್ನಡ · हिंदी</span><span className="tag dark plain">Signed results</span></div>
        </Card>
        <Card title="Sign in" className="stack">
          <form className="stack" onSubmit={(e) => { e.preventDefault(); go(form.username, form.password); }}>
            <label className="field">Username<input autoComplete="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} /></label>
            <label className="field">Password<input type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
            <ErrorNote error={err} />
            <button className="btn ink lg" disabled={busy || !form.username}>Sign in</button>
          </form>
          <p className="tiny faint">Demo accounts use the seeded test password. Pick a role below to sign in as its demo user.</p>
        </Card>
      </section>

      <section className="grid-4">
        <Card className="stack" title={<span className="row" style={{ gap: 8 }}>{Icons.scan}Payer</span>}>
          <p className="small muted">Scan or tap, get a clear verdict, pay in your own UPI app, keep a signed envelope of every payment.</p>
          <div className="row wrap">
            <button className="btn ink sm" disabled={busy} onClick={() => go("asha", scenes.demo_password)}>Open as Asha</button>
            <a className="btn sm" href="#/">Without signing in</a>
          </div>
        </Card>
        {LOCKED.map((a) => (
          <Card key={a.title} className="stack locked" title={<span className="row" style={{ gap: 8 }}>{a.icon}{a.title}</span>}>
            <p className="small muted">Locked for now while we focus on the payer experience.</p>
            <span className="tag plain">Locked</span>
          </Card>
        ))}
      </section>
    </main>
  );
}
