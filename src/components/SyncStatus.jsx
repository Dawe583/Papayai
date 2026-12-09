/* D95/D115 - trvaly klikatelny indikator stavu synchronizace. Sdili Sidebar
   (desktop) a MenuSheet (mobil). Klik otevre SyncHealthDialog s rozpadem
   outboxu a rychlym Sync now. Zachovava zpetnou kompatibilitu bez StoreProvideru. */
import { useContext, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { StoreContext } from "../data/store";
import { readOutbox } from "../data/supabaseSync";
import { scopedStorage } from "../data/storageScope";
import { summarizeSyncHealth } from "../data/syncHealth";
import SyncHealthDialog from "./SyncHealthDialog";

function readScopedOutbox(userId) {
  try {
    if (typeof globalThis.localStorage === "undefined") return [];
    const storage = scopedStorage(globalThis.localStorage, userId);
    return readOutbox(storage);
  } catch {
    return [];
  }
}

function SyncStatus({ sync }) {
  const store = useContext(StoreContext);
  const [open, setOpen] = useState(false);

  const userId = store?.user?.id ?? null;
  /* signedIn je tri-state: null dokud se auth nerozolvedl (scopeLoaded=false),
     az pak z nej dela varovny stav signed-out - jinak by pri startu probliklo
     varovani i prihlasenym. */
  const signedIn = store ? (store.scopeLoaded ? Boolean(userId) : null) : null;
  /* Sidebar/MenuSheet predavaji sync prop bez signedIn - proto se store hodnota
     mergeuje do kazde vetve, explicitni prop signedIn ma prednost (testy). */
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
  const effectiveSync = {
    ...baseSync,
    signedIn: baseSync.signedIn !== undefined ? baseSync.signedIn : signedIn,
  };

  const { syncing, pendingCount, syncError, lastSyncedAt } = effectiveSync;

  /* Outbox neni reaktivni state ve store; cteme pri otevreni dialogu a pri zmene
     poctu/syncu, aby rozpad kolekci odpovidal aktualni fronte. */
  const outboxEntries = useMemo(
    () => readScopedOutbox(userId),
    [open, userId, pendingCount, syncing, lastSyncedAt]
  );

  const summary = useMemo(
    () => summarizeSyncHealth(effectiveSync, outboxEntries),
    [effectiveSync, outboxEntries]
  );

  const pillTone =
    summary.tone === "offline" || summary.tone === "error"
      ? "error"
      : summary.tone === "syncing" || summary.tone === "pending" || summary.tone === "signed-out"
        ? "pending"
        : "ok";

  const label =
    summary.tone === "signed-out"
      ? "Not signed in"
      : summary.tone === "offline"
        ? "Offline - local only"
        : summary.tone === "error"
          ? syncError
            ? "Sync error"
            : summary.headline
          : summary.tone === "syncing"
            ? "Syncing..."
            : summary.tone === "pending"
              ? `${summary.pendingCount} pending`
              : "Synced";

  return (
    <>
      <button
        type="button"
        className="sync-status sync-status--btn"
        data-tone={pillTone}
        title={summary.detail}
        aria-label={summary.detail}
        aria-haspopup="dialog"
        aria-expanded={open}
        role="status"
        onClick={() => setOpen(true)}
      >
        <span className={"sync-status__dot" + (syncing ? " is-pulsing" : "")} aria-hidden="true" />
        <span className="sync-status__label">{label}</span>
        <ChevronRight size={14} className="sync-status__chev" aria-hidden="true" />
      </button>
      <SyncHealthDialog
        open={open}
        onClose={() => setOpen(false)}
        sync={effectiveSync}
        outboxEntries={outboxEntries}
        summary={summary}
      />
    </>
  );
}

export default SyncStatus;
