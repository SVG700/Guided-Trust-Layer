import { Component, type ReactNode } from "react";
import { logout, type Me } from "../lib/api";
import { Mark } from "./kit";

export interface NavItem { key: string; label: string; icon: ReactNode; count?: number }

/** Dashboard layout used by the merchant, issuer and bank apps. */
export function DashShell({ me, product, nav, current, onNav, title, subtitle, actions, children }: {
  me: Me; product: string; nav: NavItem[]; current: string; onNav: (k: string) => void;
  title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="dash">
      <aside className="card side" aria-label={`${product} navigation`}>
        <div className="brand"><Mark /><div><b>Guided Trust Layer</b><div className="tiny faint">{product}</div></div></div>
        <nav className="stack" style={{ gap: 4 }}>
          {nav.map((n) => (
            <button key={n.key} className="nav-item" aria-current={current === n.key ? "page" : undefined} onClick={() => onNav(n.key)}>
              {n.icon}<span>{n.label}</span>{!!n.count && <span className="count">{n.count}</span>}
            </button>
          ))}
        </nav>
        <div className="side-foot">
          <div className="who"><div className="avatar">{initials(me.display_name)}</div>
            <div className="grow"><div className="small" style={{ fontWeight: 600 }}>{me.display_name}</div><div className="tiny faint">{me.role}</div></div></div>
          <button className="btn sm" onClick={async () => { await logout(); location.hash = "#/"; location.reload(); }}>Sign out</button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <div className="stack" style={{ gap: 6 }}>
            <h1 className="display d-xl">{title}</h1>
            {subtitle && <p className="muted">{subtitle}</p>}
          </div>
          {actions && <div className="row wrap">{actions}</div>}
        </header>
        <Guard key={current}>{children}</Guard>
      </main>
    </div>
  );
}

/** One broken section shows a note instead of blanking the whole console; moving to another section clears it. */
export class Guard extends Component<{ children: ReactNode; whole?: boolean }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  render() {
    if (!this.state.err) return this.props.children;
    // whole: the app itself crashed (App.tsx), so there is no other section to pick; offer a reload instead of a blank page.
    return this.props.whole
      ? <div className="notice bad" role="alert" style={{ margin: 24 }}>Something went wrong on this screen ({this.state.err.message}).{" "}
          <button className="btn sm" onClick={() => location.reload()}>Reload</button></div>
      : <p className="notice bad" role="alert">This section hit an error ({this.state.err.message}). Pick another section, or reload the page.</p>;
  }
}

export const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).filter((c) => c && /\p{L}/u.test(c)).slice(0, 2).join("").toUpperCase();

// Small line icons (1.6px stroke, 24 grid). Drawn for this app.
const I = (d: ReactNode) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
export const Icons = {
  home: I(<><path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" /></>),
  plate: I(<><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M8 8h3v3H8zM13 8h3v3h-3zM8 13h3v3H8zM14 14h2v2" /></>),
  bell: I(<><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>),
  coin: I(<><circle cx="12" cy="12" r="8" /><path d="M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4M12 8v1.5M12 15.5V17" /></>),
  swap: I(<><path d="M5 8h13l-3-3M19 16H6l3 3" /></>),
  store: I(<><path d="M4 9l1.5-4h13L20 9M4 9v10h16V9M4 9h16M9 19v-5h6v5" /></>),
  shield: I(<><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /><path d="m9 12 2 2 4-4" /></>),
  list: I(<><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></>),
  chart: I(<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>),
  file: I(<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>),
  link: I(<><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>),
  users: I(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6" /></>),
  scan: I(<><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" /></>),
  pin: I(<><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" /><circle cx="12" cy="10" r="2.5" /></>),
  clock: I(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>),
  mic: I(<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></>),
  speaker: I(<><path d="M4 9.5h3.5L12 5v14l-4.5-4.5H4z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" /></>),
  play: I(<><path d="M7 5v14l11-7z" /></>),
};
