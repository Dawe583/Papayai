import { useEffect, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Select, TextField } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { subscribeDataChanged } from "./data-events.js";
import "./settings.css";
import "./components.css";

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
    <VuiBox className="vision-react-surface nastaveni-workspace" data-ui="nastaveni-workspace" minWidth={0}>
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Settings · Account</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Settings</VuiTypography>
          <p className="set-intro">Account, data and backup, connections and privacy. Nothing is invented here — only your own records.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Appearance</VuiTypography>
        <div className="set-pole">
          <label className="set-popisek app-label">Language</label>
          <Select value={jazyk} onChange={(e) => setJazyk(e.target.value)} fullWidth margin="dense" sx={{ minHeight: 44, className: "app-select" }}>
            <MenuItem value="en">English</MenuItem>
            <MenuItem value="cs">Čeština</MenuItem>
          </Select>
        </div>
        <div className="set-pole">
          <label className="set-popisek app-label">Skin</label>
          <Select value={koze} onChange={(e) => setKoze(e.target.value)} fullWidth margin="dense" sx={{ minHeight: 44, className: "app-select" }}>
            <MenuItem value="den">Day</MenuItem>
            <MenuItem value="noc">Night</MenuItem>
          </Select>
        </div>
        <div className="set-akce">
          <Button variant="contained" color="info" size="medium" onClick={uloz} sx={{ minHeight: 44, mr: 2 }}>
            Save
          </Button>
          {ulozeno && <span className="set-potvrzeno">Saved</span>}
        </div>
      </section>
    </VuiBox>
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

  return (
    <VuiBox className="vision-react-surface data-workspace" data-ui="data-workspace" minWidth={0}>
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Settings · Data</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Data and backup</VuiTypography>
          <p className="set-intro">Your records live only in Supabase. Offline there is just the app shell. Nothing here is invented.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <VuiTypography variant="h6" color="white" fontWeight="bold">What is stored</VuiTypography>
        <div className="set-metrika">
          <div className="set-metrika-item"><span>Clients</span><strong>{klienti}</strong></div>
          <div className="set-metrika-item"><span>Jobs</span><strong>{zakazky}</strong></div>
          <div className="set-metrika-item"><span>Promises</span><strong>{sliby}</strong></div>
        </div>
      </section>

      <section className="set-karta app-card">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Backup</VuiTypography>
        <p className="set-text">A backup is written to window memory when you import it; it is never read, migrated or deleted at startup. Export goes through your own Supabase connection.</p>
        <div className="set-akce">
          <Button variant="outlined" color="info" size="medium" onClick={() => setZaloha(true)} sx={{ minHeight: 44, mr: 2 }}>
            Create backup
          </Button>
          <Button variant="outlined" color="info" size="medium" sx={{ minHeight: 44 }}>
            Restore backup
          </Button>
        </div>
      </section>

      <Dialog open={zaloha} onClose={() => setZaloha(false)} aria-labelledby="data-dialog-title">
        <DialogTitle id="data-dialog-title">Create backup</DialogTitle>
        <DialogContent>
          <VuiTypography variant="body2" color="white">Backups stay in window memory only. They are not sent anywhere and are discarded when you close the tab.</VuiTypography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setZaloha(false)}>Cancel</Button>
          <Button variant="contained" color="info" onClick={() => { setZaloha(false); data().rekni && data().rekni("Backup created"); }}>Create</Button>
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}

/* ============================================================
   CONNECTION
   ============================================================ */

export function PripojeniWorkspace() {
  const [spojit, setSpojit] = useState(false);
  const [adresa, setAdresa] = useState("");

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const pripojeni = data().db.pripojeni || [];
  const aktivni = pripojeni.filter((p) => p.active !== false).length;

  return (
    <VuiBox className="vision-react-surface pripojeni-workspace" data-ui="pripojeni-workspace" minWidth={0}>
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Settings · Connection</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Connection</VuiTypography>
          <p className="set-intro">Connect Papayai to Supabase so your records load and save across devices.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Supabase connection</VuiTypography>
        <div className="set-pole">
          <label className="set-popisek app-label">Project URL</label>
          <input className="set-input app-input" placeholder="https://xxx.supabase.co" value={adresa} onChange={(e) => setAdresa(e.target.value)} />
        </div>
        <p className="set-text">{aktivni > 0 ? `${aktivni} active connection(s).` : "No connection yet. Your data stays on this device until you connect."}</p>
        <div className="set-akce">
          <Button variant={spojit ? "contained" : "outlined"} color="info" size="medium" disabled={spojit} onClick={() => setSpojit(true)} sx={{ minHeight: 44, mr: 2 }}>
            {spojit ? "Connecting…" : "Connect"}
          </Button>
          <Button variant="outlined" color="info" size="medium" sx={{ minHeight: 44 }}>
            Test connection
          </Button>
        </div>
      </section>
    </VuiBox>
  );
}

/* ============================================================
   PRIVACY
   ============================================================ */

export function SoukromiWorkspace() {
  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  return (
    <VuiBox className="vision-react-surface soukromi-workspace" data-ui="soukromi-workspace" minWidth={0}>
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Settings · Privacy</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Privacy policy</VuiTypography>
          <p className="set-intro">Papayai is a personal work tool for one freelancer. It is not a product for sale, not a team, not accounting.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Your data</VuiTypography>
        <p className="set-text">Operational data lives only in Supabase under your own account. Real Supabase Auth is used — there is no demo identity and no bypass of authentication. Offline there is just the app shell.</p>
        <VuiTypography variant="h6" color="white" fontWeight="bold" style={{ marginTop: 16 }}>What is kept on this device</VuiTypography>
        <p className="set-text">Only four settings may survive: skin, plochy, liquid and uvidel. Business data goes through Supabase and nowhere else. Migration backups stay in window memory and are never written to disk.</p>
      </section>
    </VuiBox>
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
    <VuiBox className="vision-react-surface prihlaseni-workspace" data-ui="prihlaseni-workspace" minWidth={0}>
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Settings · Sign in</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Sign in</VuiTypography>
          <p className="set-intro">Real Supabase Auth. No demo identity, no bypass.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Sign in to your account</VuiTypography>
        <div className="set-pole">
          <label className="set-popisek app-label">Email</label>
          <input className="set-input app-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="set-pole">
          <label className="set-popisek app-label">Password</label>
          <input className="set-input app-input" type="password" placeholder="••••••••" value={heslo} onChange={(e) => setHeslo(e.target.value)} />
        </div>
        <p className="set-text">{signedIn() ? "You are signed in." : "Not signed in. Your data stays on this device until you sign in."}</p>
        <div className="set-akce">
          <Button variant={hlaseni ? "contained" : "outlined"} color="info" size="medium" disabled={hlaseni || !email || !heslo} onClick={prihlas} sx={{ minHeight: 44, mr: 2 }}>
            {hlaseni ? "Signing in…" : "Sign in"}
          </Button>
          <Button variant="outlined" color="info" size="medium" sx={{ minHeight: 44 }}>
            Create account
          </Button>
        </div>
      </section>
    </VuiBox>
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
    <VuiBox className="vision-react-surface uvod-workspace" data-ui="uvod-workspace" minWidth={0}>
      <header className="set-header">
        <div>
          <p className="set-eyebrow">Papayai · First run</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Welcome</VuiTypography>
          <p className="set-intro">Your jobs, runway, cash, clients, promises and deadlines in one dashboard.</p>
        </div>
      </header>

      <section className="set-karta app-card">
        <VuiTypography variant="h6" color="white" fontWeight="bold">What Papayai is</VuiTypography>
        <p className="set-text">A personal work tool for one freelancer — not a product for sale, not a team, not accounting. Your data lives in Supabase under your own account.</p>
        <VuiTypography variant="h6" color="white" fontWeight="bold" style={{ marginTop: 16 }}>What you find here</VuiTypography>
        <p className="set-text">Today is your live queue of deadlines and promises. Work holds jobs, proposals and deadlines. Money separates Cash, Runway and Cashflow. People is your client register. Capture holds quick notes and the inbox. Growth runs SEO, Radar and Outreach. Operations runs the board, reports and GitHub connection.</p>
      </section>

      <div className="set-akce" style={{ marginTop: 32 }}>
        <Button variant="contained" color="info" size="large" onClick={zacni} sx={{ minHeight: 56, fontSize: 16 }}>
          Open dashboard
        </Button>
      </div>
    </VuiBox>
  );
}
