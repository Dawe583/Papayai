/* D115 - SyncHealthDialog: prehled stavu synchronizace, offline outboxu podle
   kolekci, dead-letter polozek a posledni chyby s rychlymi akcemi Sync now
   a Cloud settings. UI anglicky, komentare cesky bez diakritiky. */
import { useContext } from "react";
import { Cloud, CloudOff, RefreshCw } from "lucide-react";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import Button from "./ui/Button";
import { StoreContext } from "../data/store";
import { summarizeSyncHealth } from "../data/syncHealth";
import { readLastBackupAt, backupStaleness, backupStalenessLabel } from "../data/backupMeta";

export default function SyncHealthDialog({
  open,
  onClose,
  sync,
  outboxEntries = [],
  summary: providedSummary,
}) {
  const store = useContext(StoreContext);
  const signedIn = store ? (store.scopeLoaded ? Boolean(store.user?.id) : null) : null;
  const baseSync =
    sync ||
    (store
      ? {
          syncing: store.syncing,
          pendingCount: store.pendingCount,
          syncError: store.syncError,
          online: store.online,
          lastSyncedAt: store.lastSyncedAt,
        }
      : {});
  /* Stejny merge jako SyncStatus: predany sync prop signedIn nenosi, takze
     se vzdy doplni ze store - jinak by signed-out stav v dialogu nevznikl. */
  const effectiveSync = {
    ...baseSync,
    signedIn: baseSync.signedIn !== undefined ? baseSync.signedIn : signedIn,
  };

  const summary = providedSummary || summarizeSyncHealth(effectiveSync, outboxEntries);
  const online = "online" in effectiveSync ? Boolean(effectiveSync.online) : true;
  const syncing = Boolean(effectiveSync.syncing);
  const syncError =
    typeof effectiveSync.syncError === "string" ? effectiveSync.syncError.trim() : "";
  const canSync = Boolean(store && typeof store.syncNow === "function");

  /* Backup staleness primo v sync dialogu: user sem klikne z pill, zatimco do
     Settings skoro nikdy nechodi - a ztrata dat je pro neprihlaseneho usera
     nejvetsi realne riziko (2 tydny prace jen v IndexedDB, produkce 2026-12). */
  const workspaceRows = store && store.data
    ? Object.values(store.data).reduce(
        (sum, rows) => sum + (Array.isArray(rows) ? rows.filter((r) => r && !r.smazano).length : 0),
        0
      )
    : 0;
  const backupInfo = backupStalenessLabel(backupStaleness(readLastBackupAt(), workspaceRows));

  const handleSyncNow = () => {
    if (!online || syncing || !canSync) return;
    store.syncNow({ silent: false });
  };

  const handleCloudSettings = () => {
    onClose?.();
    if (typeof window !== "undefined") {
      window.location.hash = "#settings";
      /* Settings je dlouha stranka a cloud panel je uprostred - bez scrollu
         by user pristal na vrcholu a hledal. Retry protoze hash navigace
         meni view asynchronne (React render). */
      const scrollToCloud = (attempts) => {
        const el = document.getElementById("cloud-sync-heading");
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        if (attempts > 0) window.setTimeout(() => scrollToCloud(attempts - 1), 100);
      };
      window.setTimeout(() => scrollToCloud(10), 50);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle id="sync-health-title">
        <div className="sync-health-head">
          <span>Sync health</span>
          <span className="sync-health-badge" data-tone={summary.tone} role="status">
            <span
              className={"sync-health-badge__dot" + (syncing ? " is-pulsing" : "")}
              aria-hidden="true"
            />
            {summary.headline}
          </span>
        </div>
      </DialogTitle>

      <DialogContent>
        <div className="sync-health-body">
          <p className="sync-health-detail">{summary.detail}</p>

          <div className="sync-health-grid" aria-label="Sync metrics">
            <div className="sync-health-stat">
              <span className="sync-health-stat__label">Connection</span>
              <span className="sync-health-stat__value sync-health-stat__value--inline">
                {online ? (
                  <Cloud size={15} className="sync-health-icon--ok" aria-hidden="true" />
                ) : (
                  <CloudOff size={15} className="sync-health-icon--error" aria-hidden="true" />
                )}
                {online ? "Online" : "Offline"}
              </span>
            </div>

            <div className="sync-health-stat">
              <span className="sync-health-stat__label">Last sync</span>
              <span className="sync-health-stat__value sync-health-stat__value--sm">
                {summary.lastSyncedLabel}
              </span>
            </div>

            <div className="sync-health-stat">
              <span className="sync-health-stat__label">Pending changes</span>
              <span className="sync-health-stat__value">{summary.pendingCount}</span>
            </div>

            <div className="sync-health-stat">
              <span className="sync-health-stat__label">Failed items</span>
              <span
                className={
                  "sync-health-stat__value" +
                  (summary.deadLetterCount > 0 ? " sync-health-stat__value--danger" : "")
                }
              >
                {summary.deadLetterCount}
              </span>
            </div>

            <div className="sync-health-stat">
              <span className="sync-health-stat__label">Local backup</span>
              <span
                className={
                  "sync-health-stat__value sync-health-stat__value--sm" +
                  (backupInfo.tone !== "ok" ? " sync-health-stat__value--danger" : "")
                }
              >
                {backupInfo.text
                  ? backupInfo.tone === "error"
                    ? "Never exported"
                    : backupInfo.tone === "warning"
                      ? "Stale"
                      : "Recent"
                  : "No data yet"}
              </span>
            </div>
          </div>

          {backupInfo.tone !== "ok" && backupInfo.text ? (
            <div className="sync-health-alert" role="alert">
              <div className="sync-health-alert__title">Backup your data</div>
              <div className="sync-health-alert__msg">
                {backupInfo.text} Export takes seconds: Settings → Local data &amp; backup → Export backup.
              </div>
            </div>
          ) : null}

          {summary.pendingCount > 0 && summary.byCollection.length > 0 ? (
            <section className="sync-health-section" aria-label="Pending changes by collection">
              <h3 className="sync-health-section__title">Outbox by collection</h3>
              <ul className="sync-health-list">
                {summary.byCollection.map((row) => (
                  <li key={row.collection} className="sync-health-list__row">
                    <span className="sync-health-list__name">{row.label}</span>
                    <span className="sync-health-list__meta">
                      {row.deadLetters > 0 ? (
                        <span className="sync-health-list__err">
                          {row.deadLetters} failed
                        </span>
                      ) : null}
                      <span className="sync-health-list__count">{row.count}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {syncError ? (
            <div className="sync-health-alert" role="alert">
              <div className="sync-health-alert__title">Last sync error</div>
              <div className="sync-health-alert__msg">{syncError}</div>
            </div>
          ) : null}

          {summary.deadLetterCount > 0 ? (
            <div className="sync-health-alert" role="alert">
              <div className="sync-health-alert__title">
                {summary.deadLetterCount} dead-letter{" "}
                {summary.deadLetterCount === 1 ? "item" : "items"}
              </div>
              <div className="sync-health-alert__msg">
                These changes exceeded the retry limit. Open Cloud settings to retry or discard them.
              </div>
            </div>
          ) : null}
        </div>
      </DialogContent>

      <DialogActions className="ui-dialog__actions sync-health-actions">
        {summary.tone === "signed-out" ? (
          /* Signed-out: sync je bez prihlaseni k nicemu - primarni akci je
             cesta k prihlaseni, Sync now schovame aby netakitl. */
          <>
            <Button variant="outlined" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="contained"
              onClick={handleCloudSettings}
              className="sync-health-actions__settings"
            >
              Sign in to sync
            </Button>
          </>
        ) : (
          <>
            <Button variant="text" onClick={handleCloudSettings} className="sync-health-actions__settings">
              Cloud settings
            </Button>
            <Button variant="outlined" onClick={onClose}>
              Close
            </Button>
            <Button
              variant="contained"
              startIcon={<RefreshCw size={15} aria-hidden="true" />}
              disabled={!online || syncing || !canSync}
              onClick={handleSyncNow}
            >
              {syncing ? "Syncing..." : "Sync now"}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
