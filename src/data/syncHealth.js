/* D115 - cista sumarizace stavu synchronizace a offline outboxu pro SyncStatus
   a SyncHealthDialog. Bez Reactu a DOM, testovatelne primo pres node --test. */
import { isDeadLetter } from "./supabaseSync.js";

const COLLECTION_LABELS = {
  clients: "Clients",
  jobs: "Jobs",
  invoices: "Invoices",
  payments: "Payments",
  deadlines: "Deadlines",
  promises: "Promises",
  notes: "Notes",
  subscriptions: "Subscriptions",
  activities: "Activities",
  proposals: "Proposals",
  contracts: "Contracts",
  contacts: "Contacts",
  leads: "Leads",
};

export function collectionLabel(collection) {
  const key = String(collection || "").trim();
  if (!key) return "Other";
  if (COLLECTION_LABELS[key]) return COLLECTION_LABELS[key];
  return key.charAt(0).toUpperCase() + key.slice(1);
}

export function formatLastSynced(lastSyncedAt) {
  if (lastSyncedAt === null || lastSyncedAt === undefined || lastSyncedAt === "") {
    return "Never synced";
  }
  const date = lastSyncedAt instanceof Date ? lastSyncedAt : new Date(lastSyncedAt);
  if (Number.isNaN(date.getTime())) return "Never synced";
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function plural(count, one, many) {
  return count === 1 ? one : many;
}

/* Sestavi prehled zdravi synchronizace z runtime stavu store a surovych polozek
   outboxu. Zadny vymysleny stav: dead-letter pocita vyhradne pres isDeadLetter. */
export function summarizeSyncHealth(sync, outboxEntries) {
  const s = sync && typeof sync === "object" ? sync : {};
  const online = "online" in s ? Boolean(s.online) : true;
  const syncing = Boolean(s.syncing);
  const syncError = typeof s.syncError === "string" ? s.syncError.trim() : "";

  const entries = Array.isArray(outboxEntries)
    ? outboxEntries.filter((item) => item && typeof item === "object" && item.collection)
    : [];

  const buckets = new Map();
  let deadLetterCount = 0;

  for (const item of entries) {
    const col = String(item.collection).trim();
    const dead = isDeadLetter(item);
    if (dead) deadLetterCount += 1;
    let row = buckets.get(col);
    if (!row) {
      row = {
        collection: col,
        label: collectionLabel(col),
        count: 0,
        deadLetters: 0,
      };
      buckets.set(col, row);
    }
    row.count += 1;
    if (dead) row.deadLetters += 1;
  }

  const byCollection = [...buckets.values()].sort(
    (a, b) => b.count - a.count || a.collection.localeCompare(b.collection)
  );

  const rawPending = Number(s.pendingCount);
  const fallbackPending = Number.isFinite(rawPending) && rawPending > 0 ? Math.floor(rawPending) : 0;
  const pendingCount = entries.length > 0 ? entries.length : fallbackPending;

  const lastSyncedLabel = formatLastSynced(s.lastSyncedAt);

  let tone = "ok";
  let headline = "All synced";
  let detail =
    lastSyncedLabel !== "Never synced"
      ? `Last synced ${lastSyncedLabel}.`
      : "All changes synced.";

  /* Odhlaseny stav ma nejvyssi prioritu: data zustavaji jen v prohlizeci a zelene
     "Synced" by uzivatele klamalo (produkce 2026-12-09 - user 2 tydny bez zalohy
     cloudu, protoze pilulka tvrdila ze je vse synchronizovano). signedIn je
     tri-state: true/false rozhodne, null/undefined = auth se jeste nerozolvedl,
     nevarujeme. */
  if (s.signedIn === false) {
    tone = "signed-out";
    headline = "Not signed in";
    detail =
      pendingCount > 0
        ? `Data is stored only on this device and ${pendingCount} ${plural(pendingCount, "change", "changes")} cannot sync. Sign in to sync to the cloud, or export a JSON backup in Settings.`
        : "Data is stored only on this device. Sign in to sync to the cloud, or export a JSON backup in Settings.";
  } else if (!online) {
    tone = "offline";
    headline = "Offline";
    detail =
      pendingCount > 0
        ? `No network connection. ${pendingCount} ${plural(pendingCount, "change", "changes")} queued locally until you are back online.`
        : "No network connection. Changes stay on this device until you are back online.";
  } else if (syncError || deadLetterCount > 0) {
    tone = "error";
    if (syncError) {
      headline = "Sync error";
      detail =
        deadLetterCount > 0
          ? `Last sync failed: ${syncError} (${deadLetterCount} failing ${plural(deadLetterCount, "item", "items")} in outbox).`
          : `Last sync failed: ${syncError}.`;
    } else {
      headline = `${deadLetterCount} failing ${plural(deadLetterCount, "item", "items")}`;
      detail = `${deadLetterCount} queued ${plural(deadLetterCount, "change", "changes")} reached the retry limit. Open Cloud settings to retry or discard.`;
    }
  } else if (syncing) {
    tone = "syncing";
    headline = "Syncing...";
    detail =
      pendingCount > 0
        ? `Syncing ${pendingCount} pending ${plural(pendingCount, "change", "changes")} to cloud.`
        : "Refreshing data from cloud.";
  } else if (pendingCount > 0) {
    tone = "pending";
    headline = `${pendingCount} pending`;
    detail = `${pendingCount} ${plural(pendingCount, "change", "changes")} waiting to sync.`;
  }

  return {
    tone,
    headline,
    detail,
    pendingCount,
    deadLetterCount,
    byCollection,
    lastSyncedLabel,
  };
}
