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
import { localDate, validateWorkspaceBackup } from "../data/records";
import { getSupabase } from "../data/client";
import { fetchServerIds } from "../data/supabaseSync";
import AppearanceStudio from "../components/AppearanceStudio";
import CompanyProfileCard from "../components/CompanyProfileCard";
import Card from "../components/Card";
import SupabaseCloudPanel from "../components/SupabaseCloudPanel";
import MorningBriefCard from "../components/MorningBriefCard";
import TeamPanel from "../components/TeamPanel";
import FioBankPanel from "../components/FioBankPanel";
import AiScannerPanel from "../components/AiScannerPanel";
import { cleanupOrphanAttachments, exportVaultAttachments, importVaultAttachments, listAllAttachments } from "../data/vault";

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
];

function aktivniPocet(list) {
  return Array.isArray(list) ? list.filter((r) => r && !r.smazano).length : 0;
}

export default function Settings() {
  const {
    data,
    attentionCount,
    storagePersisted,
    user,
    notify,
    online,
    replaceAllData,
    clearAllData,
  } = useStore();
  const [backupError, setBackupError] = useState("");
  /* Orphan prilohy: scan pri mountu a po kazdem cleanup. Pocet se ukaze
     az po nacteni - null znamena "jeste nevime" a tlacitko je disabled. */
  const [orphanScan, setOrphanScan] = useState({ loading: true, total: 0, orphans: null });
  const [cleanupBusy, setCleanupBusy] = useState(false);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  /* Validovana zaloha cekajici na potvrzeni - nahrazeni vsech dat je
     nevratna operace a nesmi probehnout jen vyberem souboru (issue #58). */
  const [pendingBackup, setPendingBackup] = useState(null);
  const userId = user?.id ?? null;
  const currentUserId = useRef(userId);
  currentUserId.current = userId;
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

  /* Scan orphan priloh - spousti se pri mountu a po zmene dat (smazana
     entita muze zanechat nove orphans). Zavislost na data je zamerne
     hruba: scan je levny (par indexovanych getAll) a debaunced remount
     v praxi nevznikne, protoze data se meni jen pri user akcich. */
  useEffect(() => {
    let aktivni = true;
    async function scan() {
      const all = await listAllAttachments();
      if (!aktivni) return;
      const source = data && typeof data === "object" ? data : {};
      const live = {
        job: new Set((Array.isArray(source.jobs) ? source.jobs : []).filter((r) => r && r.id && !r.smazano).map((r) => String(r.id))),
        payment: new Set((Array.isArray(source.payments) ? source.payments : []).filter((r) => r && r.id && !r.smazano).map((r) => String(r.id))),
        client: new Set((Array.isArray(source.clients) ? source.clients : []).filter((r) => r && r.id && !r.smazano).map((r) => String(r.id))),
      };
      let orphans = 0;
      for (const row of all) {
        if (!row || typeof row.entityKey !== "string") continue;
        const sep = row.entityKey.indexOf(":");
        if (sep <= 0) continue;
        const type = row.entityKey.slice(0, sep);
        const id = row.entityKey.slice(sep + 1);
        if (live[type] && !live[type].has(id)) orphans += 1;
      }
      setOrphanScan({ loading: false, total: all.length, orphans });
    }
    scan();
    return () => {
      aktivni = false;
    };
  }, [data]);

  const persistentGranted = storagePersisted === true || runtime.persisted === true;

  /* Jednorazova uklid orphans - maze prilohy bez zive entity. Bezpecne:
     neznamy entityType (invoice) zustava, soft-smazane entity se uklizi. */
  const ukliditOrphans = async () => {
    if (cleanupBusy) return;
    setCleanupBusy(true);
    try {
      const res = await cleanupOrphanAttachments(data);
      setOrphanScan((prev) => ({ ...prev, orphans: 0, total: Math.max(0, prev.total - res.removed) }));
      const msg = res.removed > 0
        ? "Removed " + res.removed + " orphaned attachment" + (res.removed === 1 ? "" : "s") + "."
        : "No orphaned attachments found.";
      notify(msg, res.errors.length > 0 ? "error" : "success");
    } catch {
      notify("Cleanup failed - try again.", "error");
    } finally {
      setCleanupBusy(false);
    }
  };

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

  const exportovatZalohu = async () => {
    setBackupError("");
    /* Vault prilohy jdou do zalohy jako base64 (review misc medium) - bez nich
       by obnova na novem zarizeni ztratila vsechny doklady a uctenky. */
    const vault = await exportVaultAttachments({ accountScope: userId });
    const snapshot = {
      version: 1,
      exportedAt: new Date().toISOString(),
      storeData: data,
      marketData: readMarketState(userId),
      portfolioHoldings: readHoldings(userId),
      vaultAttachments: vault.attachments,
    };
    downloadText(
      toJSON(snapshot),
      "papayai-backup-" + localDate() + ".json",
      "application/json;charset=utf-8"
    );
    /* Reportujeme skutecny obsah snapshotu - "success" pri prazdnych
       kolekcich by uzivatele klamal (review views low). */
    const storeTotal = LOCAL_COLLECTIONS.reduce(
      (sum, col) => sum + aktivniPocet(data && data[col.key]),
      0
    );
    const parts = [storeTotal + " record" + (storeTotal === 1 ? "" : "s")];
    if (!snapshot.marketData) parts.push("no market cache");
    if (!Array.isArray(snapshot.portfolioHoldings) || snapshot.portfolioHoldings.length === 0) {
      parts.push("no portfolio");
    }
    parts.push(vault.attachments.length + " attachment" + (vault.attachments.length === 1 ? "" : "s"));
    if (vault.errors.length > 0) {
      parts.push(vault.errors.length + " unreadable attachment" + (vault.errors.length === 1 ? "" : "s"));
    }
    if (storeTotal === 0) {
      notify("Backup exported but the store is empty - nothing to restore (" + parts.join(", ") + ").", "warning");
    } else {
      notify("Backup exported: " + parts.join(", ") + ".", "success");
    }
  };

  const importovatZalohu = (event) => {
    const file = event.target.files && event.target.files[0];
    event.target.value = "";
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      const overeno = validateWorkspaceBackup(content);
      if (currentUserId.current !== userId) {
        setBackupError("Account changed while the backup was loading. Select the file again.");
        return;
      }
      if (!overeno.ok) {
        setBackupError(overeno.error);
        notify(overeno.error, "error");
        return;
      }
      setBackupError("");
      /* Zadne automaticky prepis - uzivatel musi nejdriv potvrdit, protoze
         operace nahradi vsechna lokalni data (issue #58). */
      setPendingBackup(overeno);
    };
    reader.onerror = () => {
      const msg = "Could not read backup file.";
      setBackupError(msg);
      notify(msg, "error");
    };
    reader.readAsText(file);
  };

  const potvrditObnovu = async () => {
    const overeno = pendingBackup;
    setPendingBackup(null);
    if (!overeno) return;
    try {
      if (overeno.marketData !== null) {
        writeMarketState(overeno.marketData, userId);
      }
      if (overeno.portfolioHoldings !== null) {
        writeHoldings(overeno.portfolioHoldings, userId);
      }
    } catch {
      /* soukromy rezim - obnovi se alespon pamet store */
    }
    /* Server-only radky (review store medium reziduum): bez serverIds by
       restore nemazal radky existujici jen na serveru (vznikle na jinem
       zarizeni po poslednim syncu) a po pushu by zily dal. Best-effort:
       offline nebo bez klienta restore probehne jen z lokalniho snapshotu. */
    let serverIds = null;
    const supa = getSupabase();
    if (supa) {
      const idsRes = await fetchServerIds(supa).catch(() => null);
      if (idsRes && idsRes.ids) {
        serverIds = idsRes.ids;
        if (!idsRes.ok) {
          notify("Some server rows could not be checked - restore continues with local data only.", "warning");
        }
      } else {
        notify("Server unreachable - rows existing only in the cloud will not be removed by this restore.", "warning");
      }
    }
    replaceAllData(overeno.storeData, { serverIds });
    window.dispatchEvent(new Event("storage"));
    /* Vault prilohy z backupu (review misc medium). Nasazujeme additive -
       mazat prilohy, ktere v zaloze nejsou, by pri restore ze stareho
       souboru ireversibilne zabilo novejsi doklady; orphans resi
       cleanupOrphanAttachments. Import bezi asynchronne, restore store
       je hotovy okamzite. */
    if (Array.isArray(overeno.vaultAttachments) && overeno.vaultAttachments.length > 0) {
      importVaultAttachments(overeno.vaultAttachments, { accountScope: userId })
        .then((vysledek) => {
          if (vysledek.errors.length > 0) {
            notify(
              "Attachments restored: " + vysledek.imported + ", failed: " + vysledek.errors.length + ".",
              "warning"
            );
          } else {
            notify("Attachments restored: " + vysledek.imported + ".", "success");
          }
        })
        .catch(() => {
          notify("Attachment restore failed - records were restored, vault imports can be retried.", "error");
        });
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
    clearAllData();
    setClearDialogOpen(false);
    setBackupError("");
    window.dispatchEvent(new Event("storage"));
  };

  return (
    <div>
      <AppearanceStudio />

      <CompanyProfileCard />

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
            <p className="app-kpi-hint" role="note">
              Backups include records, settings and vault attachments (receipts, documents) serialized as base64 - expect larger files with many scans.
            </p>

            {/* Orphan attachments: smazana zakazka/platba/klient nechava
                prilohy v IndexedDB vaultu. Cleanup je rucni, bezpecny -
                neznamy entityType se netyka. */}
            <div className="form-stats form-stats--pair" aria-label="Vault attachment status">
              <div className="form-stat">
                <span className="form-stat__value">
                  {orphanScan.loading ? "..." : orphanScan.total}
                </span>
                <span className="form-stat__label">Attachments in vault</span>
              </div>
              <div className="form-stat">
                <span
                  className="form-stat__value"
                  style={{ color: orphanScan.orphans > 0 ? "var(--warning)" : undefined }}
                >
                  {orphanScan.loading ? "..." : orphanScan.orphans}
                </span>
                <span className="form-stat__label">Orphaned</span>
              </div>
            </div>
            {orphanScan.orphans > 0 ? (
              <div className="form-actions-bar">
                <Button
                  variant="outlined"
                  size="small"
                  disabled={cleanupBusy}
                  startIcon={<Trash2 size={16} aria-hidden="true" />}
                  onClick={ukliditOrphans}
                >
                  {cleanupBusy ? "Cleaning..." : "Clean orphaned attachments"}
                </Button>
              </div>
            ) : null}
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

      {pendingBackup ? (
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
              This replaces all locally stored jobs, clients, payments, invoices, deadlines,
              promises, and notes with the contents of the backup file. The current workspace
              data will be overwritten. Export a fresh backup first if you are unsure.
            </p>
          </DialogContent>
          <DialogActions className="record-form__actions">
            <Button autoFocus onClick={() => setPendingBackup(null)}>
              Cancel
            </Button>
            <Button color="error" variant="contained" onClick={potvrditObnovu}>
              Replace data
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
