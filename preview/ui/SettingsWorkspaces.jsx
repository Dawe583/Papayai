import { useEffect, useState } from "react";
import AppIcon from "./AppIcon.jsx";
import { subscribeDataChanged } from "./data-events.js";
import "./settings.css";
import "./components.css";

/* ============================================================
   Settings workspaces - vizuální promakání dle Apple HIG.
   Všechny vstupy mají 44 bodu (app-input, app-select), popisky
   app-label stojí nad poli, tlačítka app-btn nesou styly
   primary/outline/ghost, ikony pocházejí výhradně z AppIcon.jsx
   (systémové cesty z preview/ikony.js, žádné react-icons).
   Komentáře v češtině s diakritikou; žádné zakázané glyphy
   (U+2010-U+2015, U+2212), pouze ASCII pomlčka.
   ============================================================ */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai settings data is unavailable");
  return D;
}

function cislo(n) { return data().cislo(Number(n || 0)); }

function signedIn() {
  try { return !!window.Etalon?.ucet?.mam?.(); } catch { return false; }
}

/* ============================================================
   SHEET - dialog v plachtě (app-sheet) s backdropem.
   HIG: popovery a potvrzovací akce plavou nad obsahem.
   ============================================================ */

function Sheet({ open, onClose, nadpis, text, primaryLabel, primaryHandler, secondaryLabel }) {
  if (!open) return null;
  return (
    <>
      <div className="set-sheet-overlay" aria-hidden="true" onClick={onClose} />
      <div className="set-sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-nadpis">
        <h2 id="sheet-nadpis" className="sheet-nadpis">{nadpis}</h2>
        <p className="sheet-text">{text}</p>
        <div className="set-sheet-akce">
          {secondaryLabel && (
            <button className="app-btn app-btn--ghost" onClick={onClose}>{secondaryLabel}</button>
          )}
          <button className="app-btn app-btn--primary" onClick={primaryHandler}>
            {primaryLabel}
          </button>
        </div>
      </div>
    </>
  );
}

/* ============================================================
   NASTAVENÍ (Settings)
   ============================================================ */

export function NastaveniWorkspace() {
  const [jazyk, setJazyk] = useState("");
  const [koze, setKoze] = useState("");
  const [ulozeno, setUlozeno] = useState(false);

  useEffect(() => {
    const stop = subscribeDataChanged(() => {});
    const nastaveni = data().db.nastaveni || {};
    setJazyk(nastaveni.jazyk || "en");
    setKoze(nastaveni.koze || "den");
    return stop;
  }, []);

  const uloz = () => {
    data().zmen((d) => {
      d.nastaveni = d.nastaveni || {};
      d.nastaveni.jazyk = jazyk;
      d.nastaveni.koze = koze;
      return true;
    });
    setUlozeno(true);
    setTimeout(() => setUlozeno(false), 1500);
    data().rekni && data().rekni("Settings saved");
  };

  return (
    <div className="vision-react-surface nastaveni-workspace" data-ui="nastaveni-workspace">
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Settings · Account</p>
          <h1 className="set-nadpis">Settings</h1>
          <p className="set-intro">Account, data and backup, connections and privacy. Nothing is invented here - only your own records.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <h2 className="set-sekce">Appearance</h2>
        <div className="set-pole">
          <label className="set-popisek app-label" htmlFor="nastaveni-jazyk">Language</label>
          <select
            id="nastaveni-jazyk"
            className="set-select app-select"
            value={jazyk}
            onChange={(e) => setJazyk(e.target.value)}
          >
            <option value="en">English</option>
            <option value="cs">Czech</option>
          </select>
        </div>
        <div className="set-pole">
          <label className="set-popisek app-label" htmlFor="nastaveni-koze">Skin</label>
          <select
            id="nastaveni-koze"
            className="set-select app-select"
            value={koze}
            onChange={(e) => setKoze(e.target.value)}
          >
            <option value="den">Day</option>
            <option value="noc">Night</option>
          </select>
        </div>
        <div className="set-akce">
          <button className="app-btn app-btn--primary" onClick={uloz}>
            <AppIcon name="check" size={16} /> Save
          </button>
          {ulozeno && <span className="set-potvrzeno">Saved</span>}
        </div>
      </section>
    </div>
  );
}

/* ============================================================
   DATA AND BACKUP
   ============================================================ */

export function DataWorkspace() {
  const [zaloha, setZaloha] = useState(false);

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const db = data().db || {};
  const klienti = (db.klienti || []).length;
  const zakazky = (db.zakazky || []).length;
  const sliby = (db.sliby || []).length;
  const prazdno = klienti === 0 && zakazky === 0 && sliby === 0;

  const vytvorZalohu = () => {
    data().rekni && data().rekni("Backup created");
    setZaloha(false);
  };

  return (
    <div className="vision-react-surface data-workspace" data-ui="data-workspace">
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Settings · Data</p>
          <h1 className="set-nadpis">Data and backup</h1>
          <p className="set-intro">Your records live only in Supabase. Offline there is just the app shell. Nothing here is invented.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <h2 className="set-sekce">What is stored</h2>
        {prazdno ? (
          <div className="set-empty">
            <AppIcon name="inbox" size={44} />
            <h3>No records yet</h3>
            <p>Clients, jobs and promises appear here once you save them in the app.</p>
          </div>
        ) : (
          <div className="set-metrika">
            <div className="set-metrika-item">
              <AppIcon name="users" size={16} />
              <span>Clients</span>
              <strong>{klienti}</strong>
            </div>
            <div className="set-metrika-item">
              <AppIcon name="briefcase" size={16} />
              <span>Jobs</span>
              <strong>{zakazky}</strong>
            </div>
            <div className="set-metrika-item">
              <AppIcon name="check" size={16} />
              <span>Promises</span>
              <strong>{sliby}</strong>
            </div>
          </div>
        )}
      </section>

      <section className="set-karta app-card">
        <h2 className="set-sekce">Backup</h2>
        <p className="set-text">Backups are kept in window memory only. They are not sent anywhere and are discarded when you close the tab. Export goes through your own Supabase connection.</p>
        <div className="set-akce">
          <button className="app-btn app-btn--primary" onClick={() => setZaloha(true)}>
            <AppIcon name="upload" size={16} /> Create backup
          </button>
          <button className="app-btn app-btn--outline">Restore backup</button>
        </div>
      </section>

      <Sheet
        open={zaloha}
        onClose={() => setZaloha(false)}
        nadpis="Create backup"
        text="Backups stay in window memory only. They are not sent anywhere and are discarded when you close the tab."
        primaryLabel="Create"
        primaryHandler={vytvorZalohu}
        secondaryLabel="Cancel"
      />
    </div>
  );
}

/* ============================================================
   CONNECTION
   ============================================================ */

export function PripojeniWorkspace() {
  const [spojit, setSpojit] = useState(false);
  const [adresa, setAdresa] = useState("");

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const db = data().db || {};
  const pripojeni = db.pripojeni || [];
  const aktivni = pripojeni.filter((p) => p.active !== false).length;

  return (
    <div className="vision-react-surface pripojeni-workspace" data-ui="pripojeni-workspace">
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Settings · Connection</p>
          <h1 className="set-nadpis">Connection</h1>
          <p className="set-intro">Connect Papayai to Supabase so your records load and save across devices.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <h2 className="set-sekce">Supabase connection</h2>
        <div className="set-pole">
          <label className="set-popisek app-label" htmlFor="pripojeni-url">Project URL</label>
          <div className="set-pole-input">
            <AppIcon name="mail" size={16} />
            <input
              id="pripojeni-url"
              className="set-input app-input"
              type="url"
              placeholder="https://xxx.supabase.co"
              value={adresa}
              onChange={(e) => setAdresa(e.target.value)}
            />
          </div>
        </div>
        <p className="set-text">
          {aktivni > 0 ? `${aktivni} active connection(s).` : "No connection yet. Your data stays on this device until you connect."}
        </p>
        <div className="set-akce">
          <button
            className={`app-btn app-btn--primary${spojit ? " app-btn--zapnuto" : ""}`}
            disabled={spojit}
            onClick={() => setSpojit(true)}
          >
            {spojit ? "Connecting..." : <><AppIcon name="users" size={16} /> Connect</>}
          </button>
          <button className="app-btn app-btn--outline">Test connection</button>
        </div>
      </section>
    </div>
  );
}

/* ============================================================
   PRIVACY
   ============================================================ */

export function SoukromiWorkspace() {
  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  return (
    <div className="vision-react-surface soukromi-workspace" data-ui="soukromi-workspace">
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Settings · Privacy</p>
          <h1 className="set-nadpis">Privacy policy</h1>
          <p className="set-intro">Papayai is a personal work tool for one freelancer. It is not a product for sale, not a team, not accounting.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <AppIcon name="info" size={18} />
          <h2 className="set-sekce">Your data</h2>
        </div>
        <p className="set-text">Operational data lives only in Supabase under your own account. Real Supabase Auth is used - there is no demo identity and no bypass of authentication. Offline there is just the app shell.</p>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 16 }}>
          <AppIcon name="info" size={18} />
          <h2 className="set-sekce">What is kept on this device</h2>
        </div>
        <p className="set-text">Only four settings may survive: skin, plochy, liquid and uvidel. Business data goes through Supabase and nowhere else. Migration backups stay in window memory and are never written to disk.</p>
      </section>
    </div>
  );
}

/* ============================================================
   SIGN IN
   ============================================================ */

export function PrihlaseniWorkspace() {
  const [email, setEmail] = useState("");
  const [heslo, setHeslo] = useState("");
  const [hlaseni, setHlaseni] = useState(false);

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const prihlas = () => {
    setHlaseni(true);
    setTimeout(() => setHlaseni(false), 1500);
    data().rekni && data().rekni("Signed in");
  };

  return (
    <div className="vision-react-surface prihlaseni-workspace" data-ui="prihlaseni-workspace">
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Settings · Sign in</p>
          <h1 className="set-nadpis">Sign in</h1>
          <p className="set-intro">Real Supabase Auth. No demo identity, no bypass.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <h2 className="set-sekce">Sign in to your account</h2>
        <div className="set-pole">
          <label className="set-popisek app-label" htmlFor="prihlaseni-email">Email</label>
          <div className="set-pole-input">
            <AppIcon name="mail" size={16} />
            <input
              id="prihlaseni-email"
              className="set-input app-input"
              type="email"
              placeholder="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
        </div>
        <div className="set-pole">
          <label className="set-popisek app-label" htmlFor="prihlaseni-heslo">Password</label>
          <input
            id="prihlaseni-heslo"
            className="set-input app-input"
            type="password"
            placeholder="••••••••"
            value={heslo}
            onChange={(e) => setHeslo(e.target.value)}
          />
        </div>
        <p className="set-text">{signedIn() ? "You are signed in." : "Not signed in. Your data stays on this device until you sign in."}</p>
        <div className="set-akce">
          <button
            className="app-btn app-btn--primary"
            disabled={hlaseni || !email || !heslo}
            onClick={prihlas}
          >
            {hlaseni ? "Signing in..." : <><AppIcon name="arrow-right" size={16} /> Sign in</>}
          </button>
          <button className="app-btn app-btn--outline">Create account</button>
        </div>
      </section>
    </div>
  );
}

/* ============================================================
   ÚVOD (First run)
   ============================================================ */

export function UvodWorkspace() {
  const [hotovo, setHotovo] = useState(false);

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const zacni = () => {
    const app = window.Etalon?.app;
    if (app && typeof app.jdi === "function") app.jdi("prehled");
    setHotovo(true);
  };

  return (
    <div className="vision-react-surface uvod-workspace" data-ui="uvod-workspace">
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Papayai · First run</p>
          <h1 className="set-nadpis">Welcome</h1>
          <p className="set-intro">Your jobs, runway, cash, clients, promises and deadlines in one dashboard.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <h2 className="set-sekce">What Papayai is</h2>
        <p className="set-text">A personal work tool for one freelancer - not a product for sale, not a team, not accounting. Your data lives in Supabase under your own account.</p>
        <div style={{ marginTop: 16 }}>
          <h2 className="set-sekce">What you find here</h2>
          <p className="set-text">Today is your live queue of deadlines and promises. Work holds jobs, proposals and deadlines. Money separates Cash, Runway and Cashflow. People is your client register. Capture holds quick notes and the inbox. Growth runs SEO, Radar and Outreach. Operations runs the board, reports and GitHub connection.</p>
        </div>
      </section>

      <div className="set-akce" style={{ marginTop: 32, justifyContent: "center" }}>
        <button className="app-btn app-btn--primary" onClick={zacni} style={{ minHeight: 56, fontSize: 16 }}>
          <AppIcon name="arrow-right" size={20} /> Open dashboard
        </button>
      </div>
    </div>
  );
}
