/* D86 - nastaveni: vzhled, ucet, pripojeni. Data jen ze store a Supabase. */
import React, { useEffect, useState } from "react";
import { Monitor, Sun, Moon, UserRound, LogOut, Wifi, WifiOff } from "lucide-react";
import { useStore } from "../data/store";
import { configured, currentUser, signIn, signOut } from "../data/client";

const TEMA_KEY = "papayai-theme";

/* Tri volby vzhledu. "system" prenecha rozhodnuti na prefers-color-scheme. */
const THEMES = [
  { id: "system", label: "System", Icon: Monitor },
  { id: "light", label: "Light", Icon: Sun },
  { id: "dark", label: "Dark", Icon: Moon },
];

/* Ulzenou volbu nacteme z localStorage, neznamy pad k systemu. */
function nacteneTema() {
  try {
    const v = localStorage.getItem(TEMA_KEY);
    return THEMES.some((t) => t.id === v) ? v : "system";
  } catch {
    return "system";
  }
}

export default function Settings() {
  const { notify, refresh } = useStore();
  const [theme, setTheme] = useState(nacteneTema);
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  /* data-theme je hack pro budouci CSS, trida "dark" je rucni prepinani
     vedle media dotazu prefers-color-scheme. CSS se zde nemeni. */
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    document.body.classList.toggle("dark", theme === "dark");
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

  const vybratTema = (id) => {
    setTheme(id);
    try {
      localStorage.setItem(TEMA_KEY, id);
    } catch {
      /* soukromy rezim, vzhled jen v pameti */
    }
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
          <h2>Appearance</h2>
        </div>
        <div className="app-card">
          <div role="group" aria-label="Appearance theme" style={{ display: "flex", flexWrap: "wrap", gap: "var(--s1)" }}>
            {THEMES.map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                className="app-nav-btn"
                aria-pressed={theme === id}
                onClick={() => vybratTema(id)}
              >
                <Icon size={20} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="app-section">
        <div className="app-section-head">
          <h2>
            <UserRound size={20} aria-hidden="true" /> Account
          </h2>
        </div>
        <div className="app-card">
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
        </div>
      </section>

      <section className="app-section">
        <div className="app-section-head">
          <h2>Connection</h2>
        </div>
        <div className="app-card">
          <p role="status" style={{ display: "flex", alignItems: "center", gap: "var(--s1)", margin: 0 }}>
            {configured ? <Wifi size={20} aria-hidden="true" /> : <WifiOff size={20} aria-hidden="true" />}
            {configured ? "Supabase is configured." : "Supabase is not configured."}
          </p>
        </div>
      </section>
    </div>
  );
}
