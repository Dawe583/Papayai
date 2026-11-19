/* D86 - React store. Supabase data + localStorage fallback pro offline. */
import React, { createContext, useContext, useEffect, useState } from "react";
import { configured, load, currentUser } from "./client";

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
    /* private mode - jen pamět */
  }
}

const TABLES = {
  jobs: "zakazky",
  invoices: "faktury",
  clients: "klienti",
  notes: "zapisky",
  promises: "sliby",
  deadlines: "ukoly",
  payments: "platby",
};

export function StoreProvider({ children }) {
  const [data, setData] = useState(readCache);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const refresh = async () => {
    if (!configured) return;
    setLoading(true);
    const u = await currentUser();
    setUser(u);
    if (u) {
      const next = { ...EMPTY };
      for (const [key, table] of Object.entries(TABLES)) {
        next[key] = await load(table);
      }
      setData(next);
      writeCache(next);
    }
    setLoading(false);
  };

  useEffect(() => {
    refresh();
  }, []);

  const notify = (message, tone = "info") => {
    setToast({ message, tone, at: Date.now() });
    window.setTimeout(() => setToast(null), 3600);
  };

  /* D87 - mistni zapis poznamky. Supabase neni nakonfigurovan, takze
     poznamka pretrva v localStorage. Zadne vymyslena data. */
  const addNote = (text) => {
    const trimmed = String(text || "").trim();
    if (!trimmed) return null;
    const note = { id: "local-" + Date.now(), text: trimmed, cas: new Date().toISOString() };
    setData((prev) => {
      const next = { ...prev, notes: [note, ...(prev.notes || [])] };
      writeCache(next);
      return next;
    });
    notify("Note saved", "success");
    return note;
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
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore outside StoreProvider");
  return ctx;
}
