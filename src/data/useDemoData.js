/* Demo workspace hook: sdilena logika load/wipe demo datasetu, puvodne
   inline v Dashboard. Extraction umoznuje "Try demo data" v libovolnem
   empty state (Insights, Growth...) bez duplikace vlniteho vkladani.
   Wipe maze PRESNE demo zaznamy (data.demo=true), realna data se nedotkne. */
import { useCallback } from "react";
import { useStore } from "./store";
import {
  buildDemoDataset,
  resolveRecordRefs,
  collectDemoIds,
  countDemoRecords,
  DEMO_LOAD_WAVES,
} from "./demoData";
import { localDate } from "./records";

export function useDemoData() {
  const { data, addRecords, removeRecord, notify } = useStore();
  const demoCount = countDemoRecords(data);

  const loadDemo = useCallback(() => {
    const ds = buildDemoDataset(localDate());
    const idMap = {};
    for (const wave of DEMO_LOAD_WAVES) {
      const rows = ds[wave.key] || [];
      if (rows.length === 0) continue;
      const fields = resolveRecordRefs(rows, wave, idMap);
      const created = addRecords(wave.collection, fields);
      rows.forEach((row, idx) => {
        if (created[idx] && created[idx].id) idMap[row.key] = created[idx].id;
      });
    }
    notify("Demo data loaded - explore the app, then remove them anytime from Dashboard.", "success");
  }, [addRecords, notify]);

  const wipeDemo = useCallback(() => {
    /* Kolekce odvozene z aktualnich dat, ne hardcoded seznam - future-proof
       pro nove kolekce (deadlines/promises/activities/leads/proposals drive
       chybely a wipe nechaval residue). */
    const collections = Object.keys(data || {}).filter((key) => Array.isArray(data[key]));
    const ids = collectDemoIds(data, collections);
    let removed = 0;
    for (const col of collections) {
      for (const id of ids[col] || []) {
        if (removeRecord(col, id, { silent: true })) removed += 1;
      }
    }
    notify(removed > 0 ? "Demo data removed (" + removed + " records)." : "No demo data found.", removed > 0 ? "success" : "info");
  }, [data, removeRecord, notify]);

  return { demoCount, loadDemo, wipeDemo };
}
