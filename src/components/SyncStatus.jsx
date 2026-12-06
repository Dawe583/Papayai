/* D95 - trvaly indikator stavu synchronizace. Sdili Sidebar (desktop)
   a MenuSheet (mobil). Klidny ink-on-paper design podle direction.md. */
/* SyncStatus: trvale vidi stav synchronizace - bez ni uzivatel netusi, ze
   data zustavaji jen lokalne (offline / server error / pending outbox).
   Klidny ink-on-paper design: jedna tecka + kratky label, zadny krik.
   tone: ok (synced), pending (ceka ve fronte), error (chyba/offline). */
function SyncStatus({ sync }) {
  const { syncing, pendingCount, syncError, online, lastSyncedAt } = sync || {};
  let tone = "ok";
  let label = "Synced";
  if (!online) {
    tone = "error";
    label = "Offline - local only";
  } else if (syncError) {
    tone = "error";
    label = "Sync error";
  } else if (pendingCount > 0) {
    tone = "pending";
    label = syncing ? "Syncing..." : `${pendingCount} pending`;
  } else if (syncing) {
    tone = "pending";
    label = "Syncing...";
  }
  const detail = !online
    ? "No network connection. Changes stay on this device until you are back online."
    : syncError
      ? `Last sync failed: ${syncError}. Open Settings to retry.`
      : pendingCount > 0
        ? `${pendingCount} change(s) waiting to sync.`
        : lastSyncedAt
          ? `Last synced ${new Date(lastSyncedAt).toLocaleString("en-GB")}.`
          : "All changes synced.";
  return (
    <div className="sync-status" data-tone={tone} title={detail} aria-label={detail} role="status">
      <span className={"sync-status__dot" + (syncing ? " is-pulsing" : "")} aria-hidden="true" />
      <span className="sync-status__label">{label}</span>
    </div>
  );
}

export default SyncStatus;
