/* D87 - nastaveni: vzhled, ucet, pripojeni. Data jen ze store a Supabase.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import React, { useEffect, useState } from "react";
import { Monitor, Sun, Moon, UserRound, LogOut, Wifi, WifiOff } from "lucide-react";
import { useStore } from "../data/store";
import { configured, currentUser, signIn, signOut } from "../data/client";
import Card from "../components/Card";
import Segmented from "../components/Segmented";

const TEMA_KEY = "papayai-theme";

/* Tri volby vzhledu pro segmentovany ovladac. Vychozi rezim je tma. */
const THEMES = [
  { value: "system", label: "System" },
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
];

/* Nacteme ulzenou volbu z localStorage, neznamy pad na tmavy rezim. */
function nacteneTema() {
  try {
    const v = localStorage.getItem(TEMA_KEY);
    return THEMES.some((t) => t.value === v) ? v : "dark";
  } catch {
    return "dark";
  }
}

/* Systemovy rezim se resi podle predvolby OS, vychozi je tma. */
function preferujeTmu() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

/* CSS nezna hodnotu system, data-theme dostava vzdy light ci dark. */
function rezimTheme(volba) {
  if (volba === "light") return "light";
  if (volba === "dark") return "dark";
  return preferujeTmu() ? "dark" : "light";
}

export default function Settings() {
  const { notify, refresh } = useStore();
  const [theme, setTheme] = useState(nacteneTema);
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /* data-theme je jediny prepinac, CSS vychazi z tmaveho zakladu. */
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", rezimTheme(theme));
  }, [theme]);

  /* Aktualni uzivatel prijde z Supabase pres client.js, zadna fikce. */
  useEffect(() => {
    let aktivni = true;
    currentUser().then((u) => {
      if (aktivni) setUser(u);
    });
    return () => {
      aktivni = false;
    };
  }, []);

  const vybratTema = (value) => {
    setTheme(value);
    try {
      localStorage.setItem(TEMA_KEY, value);
    } catch {
      /* soukromy rezim, vzhled jen v pameti */
    }
    /* Rekneme Appu, at obnovi i MUI temu bez reloadu. */
    window.dispatchEvent(new CustomEvent("papayai-theme-change"));
  };

  async function prihlasit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const vysledek = await signIn(email.trim(), password);
      if (vysledek && vysledek.error) {
        setError(vysledek.error.message || "Sign in failed.");
        notify("Sign in failed.");
        return;
      }
      setUser(await currentUser());
      setPassword("");
      await refresh();
      notify("Signed in.");
    } catch (err) {
      setError((err && err.message) || "Sign in failed.");
    } finally {
      setBusy(false);
    }
  }

  async function odhlasit() {
    setBusy(true);
    try {
      await signOut();
      setUser(null);
      await refresh();
      notify("Signed out.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <section className="app-section" style={{ marginTop: 0 }}>
        <div className="app-section-head">
          <h2>
            <Monitor size={20} aria-hidden="true" /> Appearance
          </h2>
        </div>
        <Card>
          <Segmented
            label="Appearance theme"
            options={THEMES}
            value={theme}
            onChange={vybratTema}
          />
        </Card>
      </section>

      <section className="app-section">
        <div className="app-section-head">
          <h2>
            <UserRound size={20} aria-hidden="true" /> Account
          </h2>
        </div>
        <Card>
          {user ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
              <div>{user.email}</div>
              <button type="button" className="app-nav-btn" onClick={odhlasit} disabled={busy}>
                <LogOut size={20} aria-hidden="true" />
                Sign out
              </button>
            </div>
          ) : (
            <form onSubmit={prihlasit} style={{ display: "flex", flexDirection: "column", gap: "var(--s2)" }}>
              <label htmlFor="settings-email">Email</label>
              <input
                id="settings-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <label htmlFor="settings-password">Password</label>
              <input
                id="settings-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              {error ? (
                <p role="alert" className="app-kpi-hint">{error}</p>
              ) : null}
              <button type="submit" className="app-nav-btn" disabled={busy}>
                {busy ? "Signing in" : "Sign in"}
              </button>
            </form>
          )}
        </Card>
      </section>

      <section className="app-section">
        <div className="app-section-head">
          <h2>Connection</h2>
        </div>
        <Card>
          <p role="status" style={{ display: "flex", alignItems: "center", gap: "var(--s1)", margin: 0 }}>
            {configured ? <Wifi size={20} aria-hidden="true" /> : <WifiOff size={20} aria-hidden="true" />}
            {configured ? "Supabase is configured." : "Supabase is not configured."}
          </p>
        </Card>
      </section>
    </div>
  );
}
