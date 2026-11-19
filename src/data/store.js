/* D86 - React store. Supabase data + localStorage fallback pro offline. */
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { configured, load, currentUser } from "./client";
import { createRecord, updateRecord as patchRecord, softDeleteRecord, mergeCollection } from "./records";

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
  const toastTimer = useRef(null);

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
        writeCache(next);
        return next;
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    refresh();
  }, []);

  const notify = (message, tone = "info") => {
    setToast({ message, tone, at: Date.now() });
    /* D95 - casovac starsi zpravy nesmi predcasne schovat tu novejsi. */
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  };

  /* D87 - mistni zapis poznamky. Supabase neni nakonfigurovan, takze
     poznamka pretrva v localStorage. Zadne vymyslena data. */
  const addNote = (text) => {
    const trimmed = String(text || "").trim();
    if (!trimmed) return null;
    const now = new Date();
    const note = createRecord("notes", { text: trimmed, cas: now.toISOString() }, now);
    setData((prev) => {
      const next = { ...prev, notes: [note, ...(prev.notes || [])] };
      writeCache(next);
      return next;
    });
    notify("Note saved", "success");
    return note;
  };

  /* D95 - mistni zapisy do kolekci. Kazdy zmeni stav, zapise cache a oznami
     vysledek. Supabase sync zatim neni, radky maji tvar tabulky pro upsert. */
  const zapsat = (collection, change) => {
    setData((prev) => {
      const next = { ...prev, [collection]: change(prev[collection] || []) };
      writeCache(next);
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
    const src = nextData && typeof nextData === "object" ? nextData : {};
    const next = { ...EMPTY };
    for (const key of Object.keys(EMPTY)) {
      next[key] = Array.isArray(src[key]) ? src[key] : [];
    }
    setData(next);
    writeCache(next);
    notify("Backup restored", "success");
    return next;
  };

  /* Vymazani vsech mistnich zaznamu po potvrzeni uzivatelem. */
  const clearAllData = () => {
    const cleared = { ...EMPTY };
    setData(cleared);
    writeCache(cleared);
    notify("Workspace cleared", "success");
  };

  const value = {
    data,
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
