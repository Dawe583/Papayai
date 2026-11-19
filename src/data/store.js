/* D86/D96 - React store. Supabase data + IndexedDB odolne uloziste + teplou
   localStorage cache pro okamzite prvni vykresleni bez bliknuti. */
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { configured, load, currentUser } from "./client";
import {
  createRecord,
  localDate,
  updateRecord as patchRecord,
  softDeleteRecord,
  mergeCollection,
} from "./records.js";
import {
  clearWorkspaceIDB,
  computeAttentionCount,
  readWorkspaceIDB,
  reconcileWorkspace,
  requestPersistentStorage,
  syncAppBadge,
  workspacesEqual,
  writeWorkspaceIDB,
} from "./idb.js";

const StoreContext = createContext(null);

const EMPTY = {
  jobs: [],
  invoices: [],
  clients: [],
  notes: [],
  promises: [],
  deadlines: [],
  payments: [],
};

const CACHE_KEY = "papayai-cache-v2";

function readCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

function writeCache(data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* private mode - jen pamet */
  }
}

const TABLES = {
  jobs: "zakazky",
  invoices: "faktury",
  clients: "klienti",
  notes: "zapisy",
  promises: "sliby",
  deadlines: "ukoly",
  payments: "platby",
};

/* D95 - jmeno kolekce v jednotnem cisle pro kratke zpravy uzivateli. */
const LABELS = {
  jobs: "Job",
  invoices: "Invoice",
  clients: "Client",
  notes: "Note",
  promises: "Promise",
  deadlines: "Deadline",
  payments: "Payment",
};

export function StoreProvider({ children }) {
  const [data, setData] = useState(readCache);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [storagePersisted, setStoragePersisted] = useState(null);
  const toastTimer = useRef(null);
  const persistRequested = useRef(false);
  const resetEpoch = useRef(0);

  const zajistitTrvaleUloziste = () => {
    if (persistRequested.current) return;
    persistRequested.current = true;
    requestPersistentStorage().then((granted) => {
      setStoragePersisted(granted);
    });
  };

  const ulozitOdolne = (next, userWrite = true) => {
    writeCache(next);
    writeWorkspaceIDB(next);
    if (userWrite) {
      zajistitTrvaleUloziste();
    }
  };

  /* D96 - asynchronni nacteni a slouceni s IndexedDB po prvnim vykresleni.
     Automaticky premigruje existujici papayai-cache-v2 a zachova novejsi upravy. */
  useEffect(() => {
    let aktivni = true;
    const epoch = resetEpoch.current;
    readWorkspaceIDB().then((idbRecord) => {
      if (!aktivni || resetEpoch.current !== epoch) return;
      setData((prev) => {
        const merged = reconcileWorkspace(prev, idbRecord);
        const zmeneno = !workspacesEqual(prev, merged);
        writeCache(merged);
        writeWorkspaceIDB(merged);
        return zmeneno ? merged : prev;
      });
      if (!persistRequested.current) {
        persistRequested.current = true;
        requestPersistentStorage().then((granted) => {
          if (aktivni) setStoragePersisted(granted);
        });
      }
    });
    return () => {
      aktivni = false;
    };
  }, []);

  const refresh = async () => {
    if (!configured) return;
    setLoading(true);
    const u = await currentUser();
    setUser(u);
    if (u) {
      /* D95 - server se slucuje s lokalem po kolekcich, nic se neprepisuje.
         Mistni radky zustavaji, pri shode id vyhrava novejsi zmeneno a
         neuspesne nacteni (null) necha kolekci beze zmeny. */
      const loaded = {};
      for (const [key, table] of Object.entries(TABLES)) {
        loaded[key] = await load(table);
      }
      setData((prev) => {
        const next = { ...prev };
        for (const key of Object.keys(TABLES)) {
          next[key] = mergeCollection(prev[key], loaded[key]);
        }
        ulozitOdolne(next, false);
        return next;
      });
      zajistitTrvaleUloziste();
    }
    setLoading(false);
  };

  useEffect(() => {
    refresh();
  }, []);

  /* D96 - pocet polozek po splatnosti a synchronizace odznaku ikony aplikace. */
  const attentionCount = useMemo(() => computeAttentionCount(data, localDate()), [data]);

  useEffect(() => {
    syncAppBadge(attentionCount);
  }, [data, attentionCount]);

  const notify = (message, tone = "info") => {
    setToast({ message, tone, at: Date.now() });
    /* D95 - casovac starsi zpravy nesmi predcasne schovat tu novejsi. */
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  };

  /* D87/D96 - mistni zapis poznamky do localStorage i IndexedDB. */
  const addNote = (text) => {
    const trimmed = String(text || "").trim();
    if (!trimmed) return null;
    const now = new Date();
    const note = createRecord("notes", { text: trimmed, cas: now.toISOString() }, now);
    setData((prev) => {
      const next = { ...prev, notes: [note, ...(prev.notes || [])] };
      ulozitOdolne(next, true);
      return next;
    });
    notify("Note saved", "success");
    return note;
  };

  /* D95/D96 - mistni zapisy do kolekci se zrcadlenim v localStorage i IndexedDB. */
  const zapsat = (collection, change) => {
    setData((prev) => {
      const next = { ...prev, [collection]: change(prev[collection] || []) };
      ulozitOdolne(next, true);
      return next;
    });
  };

  const znama = (collection) => Object.prototype.hasOwnProperty.call(TABLES, collection);

  const existuje = (collection, id) =>
    znama(collection) && (data[collection] || []).some((row) => row && row.id === id);

  /* Vraci novy radek, nebo null pro neznamou kolekci. */
  const addRecord = (collection, fields) => {
    if (!znama(collection)) return null;
    const record = createRecord(collection, fields);
    zapsat(collection, (rows) => [record, ...rows]);
    notify(LABELS[collection] + " saved", "success");
    return record;
  };

  /* Hromadny zapis (napr. CSV import plateb) v jednom prechodu stavu. */
  const addRecords = (collection, fieldsList) => {
    if (!znama(collection) || !Array.isArray(fieldsList) || fieldsList.length === 0) {
      return [];
    }
    const now = new Date();
    const created = fieldsList.map((fields) => createRecord(collection, fields, now));
    zapsat(collection, (rows) => [...created, ...rows]);
    const singular = LABELS[collection].toLowerCase();
    const label = created.length === 1 ? singular : singular + "s";
    notify("Imported " + created.length + " " + label, "success");
    return created;
  };

  /* Vraci true po zapisu, false kdyz radek neexistuje (bez zpravy). */
  const updateRecord = (collection, id, patch) => {
    if (!existuje(collection, id)) return false;
    zapsat(collection, (rows) => patchRecord(rows, id, patch));
    notify(LABELS[collection] + " saved", "success");
    return true;
  };

  /* Mekke smazani: radek zustava v kolekci se smazano = true. */
  const removeRecord = (collection, id) => {
    if (!existuje(collection, id)) return false;
    zapsat(collection, (rows) => softDeleteRecord(rows, id));
    notify(LABELS[collection] + " deleted", "success");
    return true;
  };

  /* Obnoveni celeho mistniho uloziste z overene JSON zalohy. */
  const replaceAllData = (nextData) => {
    resetEpoch.current += 1;
    const src = nextData && typeof nextData === "object" ? nextData : {};
    const next = { ...EMPTY };
    for (const key of Object.keys(EMPTY)) {
      next[key] = Array.isArray(src[key]) ? src[key] : [];
    }
    setData(next);
    ulozitOdolne(next, true);
    notify("Backup restored", "success");
    return next;
  };

  /* Vymazani vsech mistnich zaznamu po potvrzeni uzivatelem. */
  const clearAllData = () => {
    resetEpoch.current += 1;
    const cleared = { ...EMPTY };
    setData(cleared);
    writeCache(cleared);
    clearWorkspaceIDB();
    notify("Workspace cleared", "success");
  };

  const value = {
    data,
    attentionCount,
    storagePersisted,
    user,
    loading,
    toast,
    configured,
    refresh,
    notify,
    addNote,
    addRecord,
    addRecords,
    updateRecord,
    removeRecord,
    replaceAllData,
    importData: replaceAllData,
    clearAllData,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore outside StoreProvider");
  return ctx;
}
