/* D95 - nastaveni: vzhled, mistni data a JSON zaloha, ucet, pripojeni.
   UI anglicky, komentare cesky bez diakritiky, zadne zakazane pomlcky ani CJK. */
import { useEffect, useMemo, useRef, useState } from "react";
import Button from "../components/ui/Button";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "../components/ui/Dialog";
import {
  Bell,
  Cloud,
  Landmark,
  ScanLine,
  Download,
  FolderArchive,
  HardDrive,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { useStore } from "../data/store";
import { readStorageStatus } from "../data/idb";
import { readHoldings, writeHoldings } from "../data/portfolio";
import { readMarketState, writeMarketState, MARKET_STORAGE_KEY } from "../data/marketStorage";
import { scopedStorage } from "../data/storageScope";
import { downloadText, toJSON } from "../data/export";
import { writeLastBackupAt, backupStalenessLabel } from "../data/backupMeta";
import { useBackupStatus } from "../data/useBackupStatus";
import { localDate, validateWorkspaceBackup } from "../data/records";
import { getSupabaseAsync } from "../data/client";
import { fetchServerIds } from "../data/supabaseSync";
import AppearanceStudio from "../components/AppearanceStudio";
import BudgetsPanel from "../components/BudgetsPanel";
import CompanyProfileCard from "../components/CompanyProfileCard";
import Card from "../components/Card";
import SupabaseCloudPanel from "../components/SupabaseCloudPanel";
import MorningBriefCard from "../components/MorningBriefCard";
import TeamPanel from "../components/TeamPanel";
import FioBankPanel from "../components/FioBankPanel";
import AiScannerPanel from "../components/AiScannerPanel";
import { exportVaultAttachments, importVaultAttachments, clearVaultAttachments } from "../data/vault";

const PORTFOLIO_KEY = "papayai-portfolio-v1";

const LOCAL_COLLECTIONS = [
  { key: "jobs", label: "Jobs" },
  { key: "clients", label: "Clients" },
  { key: "payments", label: "Payments" },
  { key: "invoices", label: "Invoices" },
  { key: "subscriptions", label: "Subscriptions" },
  { key: "deadlines", label: "Deadlines" },
  { key: "promises", label: "Promises" },
  { key: "notes", label: "Notes" },
  { key: "leads", label: "Leads" },
  { key: "proposals", label: "Proposals" },
  { key: "contracts", label: "Contracts" },
  { key: "contacts", label: "Contacts" },
  { key: "activities", label: "Activities" },
  { key: "assets", label: "Assets" },
];

function aktivniPocet(list) {
  return Array.isArray(list) ? list.filter((r) => r && !r.smazano).length : 0;
}

export default function Settings({ onNavigate }) {
  const {
    data,
    attentionCount,
    storagePersisted,
    user,
    notify,
    online,
    scopeLoaded,
    replaceAllData,
    clearAllData,
  } = useStore();
  const [backupError, setBackupError] = useState("");
  const backupInput = useRef(null);
  const [backupAction, setBackupAction] = useState("");
  const backupBusy = !scopeLoaded || Boolean(backupAction);
  const restoringBackup = backupAction === "restore";
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  /* Validovana zaloha cekajici na potvrzeni - nahrazeni vsech dat je
     nevratna operace a nesmi probehnout jen vyberem souboru (issue #58). */
  const [pendingBackup, setPendingBackup] = useState(null);
  const userId = user?.id ?? null;
  const activeScope = useRef(null);
  useEffect(() => {
    activeScope.current = scopeLoaded ? { userId } : null;
    setPendingBackup(null);
    setClearDialogOpen(false);
    setBackupError("");
    return () => { activeScope.current = null; };
  }, [userId, scopeLoaded]);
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

  const backupVerdikt = backupStalenessLabel(useBackupStatus(data, userId));

  const zobrazitChybu = (message) => {
    setBackupError(message);
    notify(message, "error");
  };

  const exportovatZalohu = async () => {
    setBackupError("");
    const scope = activeScope.current;
    setBackupAction("export");
    try {
      const vault = await exportVaultAttachments({ userId });
      if (scope !== activeScope.current) return;
      const snapshot = {
        version: 1,
        exportedAt: new Date().toISOString(),
        storeData: data,
        marketData: readMarketState(userId),
        portfolioHoldings: readHoldings(userId),
        vaultAttachments: vault.attachments,
      };
      const started = downloadText(toJSON(snapshot), "papayai-backup-" + localDate() + ".json", "application/json;charset=utf-8");
      if (!started) {
        zobrazitChybu("Could not start the backup download. Check your browser settings and try again.");
        return;
      }
      if (vault.errors.length) {
        zobrazitChybu("Incomplete backup: some documents could not be read. Keep your previous backup and retry.");
        return;
      }
      writeLastBackupAt(new Date(), userId);
      notify("Backup download started: " + celkemMistnich + " active records, " + vault.attachments.length + " attachments.",
        celkemMistnich ? "success" : "warning");
    } catch {
      if (scope === activeScope.current) zobrazitChybu("Could not create the backup file. Keep your previous backup and retry.");
    } finally {
      setBackupAction("");
    }
  };

  const importovatZalohu = async (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file || backupBusy) return;
    const scope = activeScope.current;
    setBackupAction("read");
    setBackupError("");
    try {
      const content = await file.text();
      if (scope !== activeScope.current) return;
      const overeno = validateWorkspaceBackup(content);
      if (!overeno.ok) {
        zobrazitChybu(overeno.error);
        return;
      }
      setPendingBackup({ scope, overeno });
    } catch {
      if (scope === activeScope.current) zobrazitChybu("Could not read backup file.");
    } finally {
      setBackupAction("");
    }
  };

  const potvrditObnovu = async () => {
    if (!pendingBackup || backupBusy) return;
    const { scope, overeno } = pendingBackup;
    setPendingBackup(null);
    if (scope !== activeScope.current) return;
    setBackupAction("restore");
    let recordsRestored = false;
    try {
      /* Pred prvnim zapisem dokoncime kontrolu serveru. Host ji nepotrebuje. */
      const warnings = [];
      let serverIds = null;
      if (userId) {
        const supa = online ? await getSupabaseAsync() : null;
        if (scope !== activeScope.current) return;
        const result = supa ? await fetchServerIds(supa).catch(() => null) : null;
        if (scope !== activeScope.current) return;
        serverIds = result?.ids ?? null;
        if (!result?.ok) warnings.push("Some cloud-only rows could not be checked and may reappear.");
      }
      replaceAllData(overeno.storeData, { serverIds, expectedUserId: userId });
      recordsRestored = true;
      if (overeno.marketData && !writeMarketState(overeno.marketData, userId)) warnings.push("Watchlist and alerts were not saved.");
      if (overeno.portfolioHoldings && !writeHoldings(overeno.portfolioHoldings, userId)) warnings.push("Portfolio was not saved.");
      window.dispatchEvent(new Event("storage"));

      /* Zaloha bez priloh nesmi smazat novejsi doklady. */
      let imported = 0;
      if (overeno.vaultAttachments?.length) {
        const result = await importVaultAttachments(overeno.vaultAttachments, { userId });
        if (scope !== activeScope.current) return;
        imported = result.imported;
        const failed = result.skipped + result.errors.length;
        if (failed) warnings.push(failed + " attachments could not be restored.");
        if (result.memoryOnly) warnings.push("Attachments are only in memory. Keep the backup and retry with browser storage enabled.");
      }
      const count = Object.values(overeno.storeData).reduce((sum, rows) => sum + aktivniPocet(rows), 0);
      const summary = "Restored " + count + " active records and " + imported + " attachments.";
      if (warnings.length) setBackupError(warnings.join(" "));
      notify([summary, ...warnings].join(" "), warnings.length ? "warning" : "success");
    } catch {
      if (scope === activeScope.current) zobrazitChybu(recordsRestored
        ? "Records were restored, but additional data could not be saved. Keep your backup and retry."
        : "Backup restore failed. Check your records before trying again.");
    } finally {
      setBackupAction("");
    }
  };

  const potvrditVymazani = () => {
    try {
      const storage = scopedStorage(localStorage, userId);
      storage.removeItem(MARKET_STORAGE_KEY);
      storage.removeItem(PORTFOLIO_KEY);
    } catch {
      /* soukromy rezim */
    }
    /* Vault prilohy (uctenky, doklady) ziji v separatni IndexedDB - bez explicitniho
       clear by na zarizeni zustaly i po "vymazani vsech dat" (privacy bug 2026-12).
       Best-effort async: wipe store je synchronni, prilohy domazeji na pozadi. */
    clearVaultAttachments({ userId }).catch(() => {});
    clearAllData();
    setClearDialogOpen(false);
    setBackupError("");
    window.dispatchEvent(new Event("storage"));
  };

  return (
    <div>
      <AppearanceStudio />

      <CompanyProfileCard />

      {/* Rozpocty kategorii jsou financni preferencni konfigurace -
          patri mezi konfiguracni karty nad datove a sync sekce. */}
      <BudgetsPanel />

      <section className="app-section" aria-labelledby="backup-heading">
        <div className="app-section-head">
          <h2 id="backup-heading">
            <HardDrive size={20} aria-hidden="true" /> Local data &amp; backup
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

            {/* Vault prilohy jsou soucasti zalohy - serializovane
                base64 v JSON. Obnova je additive (nemaze novejsi doklady),
                orphans uklizi cleanupOrphanAttachments (review data medium). */}
            {backupVerdikt.text ? (
              <p
                className={
                  "app-kpi-hint backup-staleness" +
                  (backupVerdikt.tone === "error"
                    ? " backup-staleness--error"
                    : backupVerdikt.tone === "warning"
                      ? " backup-staleness--warning"
                      : "")
                }
                role={backupVerdikt.tone === "error" ? "alert" : "status"}
              >
                {backupVerdikt.text}
              </p>
            ) : null}

            <p className="app-kpi-hint" role="note">
              Backups include workspace records, watchlist, alerts, portfolio holdings and document attachments. Large scans increase the file size.
            </p>

            {restoringBackup ? (
              <p className="app-kpi-hint" role="status">Restore in progress - keep this tab open until the confirmation appears.</p>
            ) : null}

            <div className="form-actions-bar">
              <Button
                variant="contained"
                startIcon={<Download size={18} aria-hidden="true" />}
                onClick={exportovatZalohu}
                disabled={backupBusy}
              >
                {backupAction === "export" ? "Preparing backup…" : "Export backup (.json)"}
              </Button>
              <Button
                onClick={() => backupInput.current?.click()}
                variant="outlined"
                startIcon={<Upload size={18} aria-hidden="true" />}
                disabled={backupBusy}
              >
                {restoringBackup ? "Restoring backup…" : backupAction === "read" ? "Reading file…" : "Import backup (.json)"}
              </Button>
              <input
                ref={backupInput}
                type="file"
                accept=".json,application/json"
                hidden
                disabled={backupBusy}
                onChange={importovatZalohu}
              />
              <Button
                color="error"
                variant="outlined"
                startIcon={<Trash2 size={18} aria-hidden="true" />}
                onClick={() => setClearDialogOpen(true)}
                disabled={backupBusy}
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

      <section className="app-section" aria-labelledby="vault-center-heading">
        <div className="app-section-head">
          <h2 id="vault-center-heading">
            <FolderArchive size={20} aria-hidden="true" /> Document Vault
          </h2>
        </div>
        {/* M1-VAULT: trezor ma vlastni view (#documents) - Settings drzi jen
            navigacni kartu, at neni dvojity render celeho centra. */}
        <Card>
          <p className="app-kpi-hint">
            Every receipt, contract and attachment lives in the Documents view - with filters,
            full-text search, previews, downloads and orphan cleanup.
          </p>
          <div className="form-actions">
            <Button
              variant="outlined"
              onClick={() => {
                if (typeof onNavigate === "function") onNavigate("documents");
                else window.location.hash = "#documents";
              }}
            >
              Open Documents
            </Button>
          </div>
        </Card>
      </section>

      <section className="app-section" aria-labelledby="pwa-runtime-heading">
        <div className="app-section-head">
          <h2 id="pwa-runtime-heading">
            <ShieldCheck size={20} aria-hidden="true" /> PWA Runtime &amp; Storage
          </h2>
          <span className="app-kpi-hint">
            {attentionCount > 0 ? attentionCount + " overdue badge" : "Badge clear"}
          </span>
        </div>
        <Card>
          <div className="form-stats form-stats--runtime" role="status" aria-label="PWA Runtime & Storage">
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

      <section className="app-section" aria-labelledby="morning-brief-heading">
        <div className="app-section-head">
          <h2 id="morning-brief-heading">
            <Bell size={20} aria-hidden="true" /> Morning Brief
          </h2>
        </div>
        <MorningBriefCard />
      </section>

      <section className="app-section" aria-labelledby="cloud-sync-heading">
        <div className="app-section-head">
          <h2 id="cloud-sync-heading">
            <Cloud size={20} aria-hidden="true" /> Cloud Sync &amp; Account
          </h2>
        </div>
        <SupabaseCloudPanel />
      </section>

      <section className="app-section" aria-labelledby="team-heading">
        <div className="app-section-head">
          <h2 id="team-heading">
            <Users size={20} aria-hidden="true" /> Team Workspace
          </h2>
        </div>
        <TeamPanel userId={user && user.id} notify={notify} />
      </section>

      <section className="app-section" aria-labelledby="fio-bank-heading">
        <div className="app-section-head">
          <h2 id="fio-bank-heading">
            <Landmark size={20} aria-hidden="true" /> Fio bank sync
          </h2>
        </div>
        <Card>
          <FioBankPanel userId={user && user.id} online={online} notify={notify} />
        </Card>
      </section>

      <section className="app-section" aria-labelledby="ai-scanner-heading">
        <div className="app-section-head">
          <h2 id="ai-scanner-heading">
            <ScanLine size={20} aria-hidden="true" /> AI receipt scanning
          </h2>
        </div>
        <Card>
          <AiScannerPanel userId={user && user.id} online={online} notify={notify} />
        </Card>
      </section>

      {pendingBackup && scopeLoaded ? (
        <Dialog
          open
          onClose={() => setPendingBackup(null)}
          fullWidth
          maxWidth="xs"
          aria-labelledby="restore-backup-title"
        >
          <DialogTitle id="restore-backup-title">Restore backup?</DialogTitle>
          <DialogContent>
            <p className="record-form__confirm rfc-flat">
              This replaces the current workspace, including records missing from the backup.
              {userId ? " Changes also sync to your other devices." : ""} Attachments not in the file are kept.
              Export a fresh backup first if you are unsure.
            </p>
          </DialogContent>
          <DialogActions className="record-form__actions">
            <Button autoFocus onClick={() => setPendingBackup(null)}>
              Cancel
            </Button>
            <Button color="error" variant="contained" onClick={potvrditObnovu} disabled={restoringBackup}>
              {restoringBackup ? "Restoring…" : "Replace data"}
            </Button>
          </DialogActions>
        </Dialog>
      ) : null}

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
            <p className="record-form__confirm rfc-flat">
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
