/* D95 - nastaveni: vzhled, mistni data a JSON zaloha, ucet, pripojeni.
   UI anglicky, komentare cesky bez diakritiky, zadne zakazane pomlcky ani CJK. */
import { useEffect, useMemo, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import {
  Download,
  HardDrive,
  LogOut,
  Monitor,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useStore } from "../data/store";
import { readStorageStatus } from "../data/idb";
import { configured, currentUser, signIn, signOut } from "../data/client";
import { downloadText, toJSON } from "../data/export";
import { localDate, validateWorkspaceBackup } from "../data/records";
import Card from "../components/Card";
import Segmented from "../components/Segmented";

const TEMA_KEY = "papayai-theme";
const MARKET_KEY = "papayai-market-v1";
const PORTFOLIO_KEY = "papayai-portfolio-v1";

const THEMES = [
  { value: "system", label: "System" },
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
];

const LOCAL_COLLECTIONS = [
  { key: "jobs", label: "Jobs" },
  { key: "clients", label: "Clients" },
  { key: "payments", label: "Payments" },
  { key: "invoices", label: "Invoices" },
  { key: "deadlines", label: "Deadlines" },
  { key: "promises", label: "Promises" },
  { key: "notes", label: "Notes" },
];

function nacteneTema() {
  try {
    const v = localStorage.getItem(TEMA_KEY);
    return THEMES.some((t) => t.value === v) ? v : "dark";
  } catch {
    return "dark";
  }
}

function preferujeTmu() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

function rezimTheme(volba) {
  if (volba === "light") return "light";
  if (volba === "dark") return "dark";
  return preferujeTmu() ? "dark" : "light";
}

function nactiJsonKlic(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function aktivniPocet(list) {
  return Array.isArray(list) ? list.filter((r) => r && !r.smazano).length : 0;
}

export default function Settings() {
  const {
    data,
    attentionCount,
    storagePersisted,
    notify,
    refresh,
    replaceAllData,
    clearAllData,
  } = useStore();
  const [theme, setTheme] = useState(nacteneTema);
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [backupError, setBackupError] = useState("");
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [runtime, setRuntime] = useState({
    indexedDBAvailable: typeof indexedDB !== "undefined",
    persisted: null,
    swStatus:
      typeof navigator !== "undefined" && "serviceWorker" in navigator
        ? navigator.serviceWorker.controller
          ? "Active"
          : "Ready"
        : "Unsupported",
    badgeSupported:
      typeof navigator !== "undefined" && typeof navigator.setAppBadge === "function",
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", rezimTheme(theme));
  }, [theme]);

  useEffect(() => {
    let aktivni = true;
    currentUser().then((u) => {
      if (aktivni) setUser(u);
    });
    return () => {
      aktivni = false;
    };
  }, []);

  useEffect(() => {
    let aktivni = true;
    async function zjistitPwaStav() {
      const storage = await readStorageStatus();
      let swStatus = "Unsupported";
      if (typeof navigator !== "undefined" && "serviceWorker" in navigator) {
        swStatus = navigator.serviceWorker.controller ? "Active" : "Ready";
        try {
          if (typeof navigator.serviceWorker.getRegistration === "function") {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg && reg.active) swStatus = "Active";
            else if (reg && (reg.installing || reg.waiting)) swStatus = "Installing";
          }
        } catch {
          /* registrace SW muze byt blokovana v soukromem rezimu */
        }
      }
      if (!aktivni) return;
      setRuntime({
        indexedDBAvailable: storage.indexedDBAvailable,
        persisted: storage.persisted,
        swStatus,
        badgeSupported:
          typeof navigator !== "undefined" && typeof navigator.setAppBadge === "function",
      });
    }
    zjistitPwaStav();
    return () => {
      aktivni = false;
    };
  }, [storagePersisted]);

  const persistentGranted = storagePersisted === true || runtime.persisted === true;

  const pocty = useMemo(
    () =>
      LOCAL_COLLECTIONS.map((col) => ({
        ...col,
        count: aktivniPocet(data && data[col.key]),
      })),
    [data]
  );

  const celkemMistnich = useMemo(
    () => pocty.reduce((sum, item) => sum + item.count, 0),
    [pocty]
  );

  const vybratTema = (value) => {
    setTheme(value);
    try {
      localStorage.setItem(TEMA_KEY, value);
    } catch {
      /* soukromy rezim, vzhled zustava jen v pameti */
    }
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
        notify("Sign in failed.", "error");
        return;
      }
      setUser(await currentUser());
      setPassword("");
      await refresh();
      notify("Signed in.", "success");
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

  const exportovatZalohu = () => {
    setBackupError("");
    const snapshot = {
      version: 1,
      exportedAt: new Date().toISOString(),
      storeData: data,
      marketData: nactiJsonKlic(MARKET_KEY, { watchlist: [], alerts: [] }),
      portfolioHoldings: nactiJsonKlic(PORTFOLIO_KEY, []),
    };
    downloadText(
      toJSON(snapshot),
      "papayai-backup-" + localDate() + ".json",
      "application/json;charset=utf-8"
    );
    notify("Backup exported", "success");
  };

  const importovatZalohu = (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      const overeno = validateWorkspaceBackup(content);
      if (!overeno.ok) {
        setBackupError(overeno.error);
        notify(overeno.error, "error");
        return;
      }
      setBackupError("");
      try {
        if (overeno.marketData !== null) {
          localStorage.setItem(MARKET_KEY, JSON.stringify(overeno.marketData));
        }
        if (overeno.portfolioHoldings !== null) {
          localStorage.setItem(PORTFOLIO_KEY, JSON.stringify(overeno.portfolioHoldings));
        }
      } catch {
        /* soukromy rezim - obnovi se alespon pamet store */
      }
      replaceAllData(overeno.storeData);
      window.dispatchEvent(new Event("storage"));
    };
    reader.onerror = () => {
      const msg = "Could not read backup file.";
      setBackupError(msg);
      notify(msg, "error");
    };
    reader.readAsText(file);
  };

  const potvrditVymazani = () => {
    try {
      localStorage.removeItem(MARKET_KEY);
      localStorage.removeItem(PORTFOLIO_KEY);
    } catch {
      /* soukromy rezim */
    }
    clearAllData();
    setClearDialogOpen(false);
    setBackupError("");
    window.dispatchEvent(new Event("storage"));
  };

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

      <section className="app-section" aria-labelledby="backup-heading">
        <div className="app-section-head">
          <h2 id="backup-heading">
            <HardDrive size={20} aria-hidden="true" /> Local data & backup
          </h2>
          <span className="app-kpi-hint">{celkemMistnich} active records</span>
        </div>
        <Card>
          <div className="form-stack">
            <div className="form-stats" aria-label="Local record counts">
              {pocty.map((item) => (
                <div className="form-stat" key={item.key}>
                  <span className="form-stat__value">{item.count}</span>
                  <span className="form-stat__label">{item.label}</span>
                </div>
              ))}
            </div>

            <div className="form-actions-bar">
              <Button
                variant="contained"
                startIcon={<Download size={18} aria-hidden="true" />}
                onClick={exportovatZalohu}
              >
                Export backup (.json)
              </Button>
              <Button
                component="label"
                variant="outlined"
                startIcon={<Upload size={18} aria-hidden="true" />}
              >
                Import backup (.json)
                <input
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={importovatZalohu}
                />
              </Button>
              <Button
                color="error"
                variant="outlined"
                startIcon={<Trash2 size={18} aria-hidden="true" />}
                onClick={() => setClearDialogOpen(true)}
              >
                Clear local data
              </Button>
            </div>

            {backupError ? (
              <p className="form-error" role="alert">
                {backupError}
              </p>
            ) : null}
          </div>
        </Card>
      </section>

      <section className="app-section" aria-labelledby="pwa-runtime-heading">
        <div className="app-section-head">
          <h2 id="pwa-runtime-heading">
            <ShieldCheck size={20} aria-hidden="true" /> PWA Runtime & Storage
          </h2>
          <span className="app-kpi-hint">
            {attentionCount > 0 ? attentionCount + " overdue badge" : "Badge clear"}
          </span>
        </div>
        <Card>
          <div className="form-stats" role="status" aria-label="PWA Runtime & Storage">
            <div className="form-stat">
              <span className="form-stat__label">IndexedDB</span>
              <span className="form-stat__value">
                {runtime.indexedDBAvailable ? "Active" : "Unavailable"}
              </span>
            </div>
            <div className="form-stat">
              <span className="form-stat__label">Persistent storage</span>
              <span className="form-stat__value">
                {persistentGranted ? "Granted" : "Best-effort"}
              </span>
            </div>
            <div className="form-stat">
              <span className="form-stat__label">Service worker</span>
              <span className="form-stat__value">{runtime.swStatus}</span>
            </div>
            <div className="form-stat">
              <span className="form-stat__label">App badge support</span>
              <span className="form-stat__value">
                {runtime.badgeSupported ? "Supported" : "Unsupported"}
              </span>
            </div>
          </div>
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
            <div className="form-stack">
              <div>{user.email}</div>
              <div className="form-actions-bar">
                <Button
                  variant="outlined"
                  startIcon={<LogOut size={18} aria-hidden="true" />}
                  onClick={odhlasit}
                  disabled={busy}
                >
                  Sign out
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={prihlasit} className="form-stack">
              <div className="form-field">
                <label className="form-label" htmlFor="settings-email">
                  Email
                </label>
                <input
                  id="settings-email"
                  className="form-input"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="settings-password">
                  Password
                </label>
                <input
                  id="settings-password"
                  className="form-input"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              {error ? (
                <p role="alert" className="form-error">
                  {error}
                </p>
              ) : null}
              <div className="form-actions-bar">
                <Button type="submit" variant="contained" disabled={busy}>
                  {busy ? "Signing in..." : "Sign in"}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </section>

      <section className="app-section">
        <div className="app-section-head">
          <h2>Connection</h2>
        </div>
        <Card>
          <p
            role="status"
            style={{ display: "flex", alignItems: "center", gap: "var(--s1)", margin: 0 }}
          >
            {configured ? (
              <Wifi size={20} aria-hidden="true" />
            ) : (
              <WifiOff size={20} aria-hidden="true" />
            )}
            {configured
              ? "Supabase is configured."
              : "Local-first mode active. Supabase is not configured."}
          </p>
        </Card>
      </section>

      {clearDialogOpen ? (
        <Dialog
          open
          onClose={() => setClearDialogOpen(false)}
          fullWidth
          maxWidth="xs"
          aria-labelledby="clear-workspace-title"
        >
          <DialogTitle id="clear-workspace-title">Clear local data?</DialogTitle>
          <DialogContent>
            <p className="record-form__confirm" style={{ paddingInline: 0 }}>
              This removes all locally stored jobs, clients, payments, invoices, deadlines,
              promises, notes, watchlist items, and portfolio holdings from this browser. Export a
              JSON backup first if you want to keep a copy.
            </p>
          </DialogContent>
          <DialogActions className="record-form__actions">
            <Button autoFocus onClick={() => setClearDialogOpen(false)}>
              Keep data
            </Button>
            <Button color="error" variant="contained" onClick={potvrditVymazani}>
              Clear workspace
            </Button>
          </DialogActions>
        </Dialog>
      ) : null}
    </div>
  );
}
