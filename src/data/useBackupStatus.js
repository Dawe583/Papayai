import { useMemo, useSyncExternalStore } from "react";
import { BACKUP_EVENT, backupStaleness, readLastBackupAt } from "./backupMeta.js";

function subscribe(onChange) {
  window.addEventListener(BACKUP_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(BACKUP_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/* Staci prvni zivy zaznam. Zahrnuje i nove kolekce bez dalsiho seznamu klicu. */
export function useBackupStatus(data, userId) {
  const backupAt = useSyncExternalStore(subscribe, () => readLastBackupAt(userId));
  return useMemo(() => {
    const hasRows = data && Object.values(data).some(
      (rows) => Array.isArray(rows) && rows.some((row) => row && !row.smazano)
    );
    return backupStaleness(backupAt, hasRows ? 1 : 0);
  }, [backupAt, data]);
}
