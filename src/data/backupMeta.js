/* Export obsahuje jen aktualni prostor. Stary cas bez vlastnika nelze
   priradit ani hostovi, jinak by mohl skryt potrebu prvni zalohy. */
import { accountStorageKey } from "./storageScope.js";

export const BACKUP_AT_KEY = "papayai-last-backup-at-v1";

/* Zaloha starsi nez tyden uz u single-device rezimu neni zaloha - deni se
   meni rychle. */
export const BACKUP_STALE_DAYS = 7;

function storageOrNull() {
  try {
    return typeof globalThis.localStorage !== "undefined" ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function readLastBackupAt(userId) {
  const storage = storageOrNull();
  if (!storage) return null;
  try {
    const raw = storage.getItem(accountStorageKey(BACKUP_AT_KEY, userId));
    if (!raw) return null;
    const ts = Date.parse(raw);
    return Number.isFinite(ts) ? new Date(ts).toISOString() : null;
  } catch {
    return null;
  }
}

export function writeLastBackupAt(now = new Date(), userId) {
  const storage = storageOrNull();
  if (!storage) return;
  try {
    storage.setItem(accountStorageKey(BACKUP_AT_KEY, userId), now.toISOString());
  } catch {
    /* ignore */
  }
  try {
    if (typeof window !== "undefined" && typeof CustomEvent === "function") {
      window.dispatchEvent(new CustomEvent(BACKUP_EVENT));
    }
  } catch {
    /* prostredi bez Event konstruktoru - persist probehl i tak */
  }
}

/* Staleness verdikt. Vstupy: lastBackupAt ISO string|null, rowCount = pocet
   zaznamu v datech (prazdny workspace nema co zalohovat), now pro testy.
   Vystup: {state: "no-data"|"never"|"stale"|"fresh", daysSince: number|null}
   - no-data: zadna data -> zaloha je zbytecna, nic nesignalizujeme
   - never: data jsou a zaloha nikdy nebyla -> nejvetsi riziko
   - stale: zaloha starsi nez BACKUP_STALE_DAYS dni
   - fresh: zaloha ok */
/* Event pro invalidaci memoizovanych verdiktu v listenerech (App attention
   feed): export zalohy zapise lastBackupAt do localStorage mimo React, bez
   eventu by feed ukazoval zastarale riziko az do dalsi zmeny dat. */
export const BACKUP_EVENT = "papayai-backup-change";

export function backupStaleness(lastBackupAt, rowCount, now = new Date()) {
  const rows = Number.isFinite(rowCount) ? rowCount : 0;
  if (rows <= 0) return { state: "no-data", daysSince: null };
  if (!lastBackupAt) return { state: "never", daysSince: null };
  const ts = Date.parse(lastBackupAt);
  if (!Number.isFinite(ts)) return { state: "never", daysSince: null };
  const daysSince = Math.max(0, Math.floor((now.getTime() - ts) / 86400000));
  if (daysSince > BACKUP_STALE_DAYS) return { state: "stale", daysSince };
  return { state: "fresh", daysSince };
}

/* UI copy pro backup sekci - jedna funkcni jednotka, testovatelna. */
export function backupStalenessLabel(verdikt) {
  const state = verdikt && verdikt.state;
  if (state === "never") {
    return {
      tone: "error",
      text: "No backup recorded for this workspace on this device. Export one to keep a separate copy.",
    };
  }
  if (state === "stale") {
    return {
      tone: "warning",
      text: `Last backup is ${verdikt.daysSince} days old - export a fresh one.`,
    };
  }
  if (state === "fresh") {
    const days = verdikt.daysSince;
    return {
      tone: "ok",
      text: days === 0 ? "Backup exported today." : `Backup exported ${days} ${days === 1 ? "day" : "days"} ago.`,
    };
  }
  return { tone: "ok", text: "" };
}
