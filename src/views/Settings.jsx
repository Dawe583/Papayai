/* D95 - nastaveni: vzhled, mistni data a JSON zaloha, ucet, pripojeni.
   UI anglicky, komentare cesky bez diakritiky, zadne zakazane pomlcky ani CJK. */
import { useEffect, useMemo, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import {
  Cloud,
  Download,
  HardDrive,
  Monitor,
  Trash2,
  Upload,
} from "lucide-react";
import { useStore } from "../data/store";
import { downloadText, toJSON } from "../data/export";
import { localDate, validateWorkspaceBackup } from "../data/records";
import Card from "../components/Card";
import Segmented from "../components/Segmented";
import SupabaseCloudPanel from "../components/SupabaseCloudPanel";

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
  { key: "subscriptions", label: "Subscriptions" },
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
  const { data, notify, replaceAllData, clearAllData } = useStore();
  const [theme, setTheme] = useState(nacteneTema);
  const [backupError, setBackupError] = useState("");
  const [clearDialogOpen, setClearDialogOpen] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", rezimTheme(theme));
  }, [theme]);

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

      <section className="app-section" aria-labelledby="cloud-sync-heading">
        <div className="app-section-head">
          <h2 id="cloud-sync-heading">
            <Cloud size={20} aria-hidden="true" /> Cloud Sync & Account
          </h2>
        </div>
        <SupabaseCloudPanel />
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
