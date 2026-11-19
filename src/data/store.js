/* D96/D100 - React store: IndexedDB odolne uloziste + Supabase obousmerna synchronizace + Offline Outbox. */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { configured, currentUser, getSupabase, onAuthStateChange } from "./client";
import {
  appendFocusSession,
  createRecord,
  localDate,
  mergeCollection,
  softDeleteRecord,
  updateRecord as patchRecord,
} from "./records";
import {
  clearWorkspaceIDB,
  computeAttentionCount,
  readWorkspaceIDB,
  reconcileWorkspace,
  requestPersistentStorage,
  syncAppBadge,
  workspacesEqual,
  writeWorkspaceIDB,
} from "./idb";
import {
  SYNC_TABLES,
  enqueueOutbox,
  flushOutbox,
  pullAllCollections,
  readOutbox,
  writeOutbox,
} from "./supabaseSync";

const StoreContext = createContext(null);

const EMPTY = {
  jobs: [],
  invoices: [],
  clients: [],
  notes: [],
  promises: [],
  deadlines: [],
  payments: [],
  subscriptions: [],
  activities: [],
};

const CACHE_KEY = "papayai-cache-v2";
const LAST_SYNC_KEY = "papayai-last-sync-v1";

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

function readLastSync() {
  try {
    return localStorage.getItem(LAST_SYNC_KEY) || null;
  } catch {
    return null;
  }
}

function writeLastSync(ts) {
  try {
    if (ts) localStorage.setItem(LAST_SYNC_KEY, ts);
  } catch {
    /* private mode */
  }
}

const LABELS = {
  jobs: "Job",
  invoices: "Invoice",
  clients: "Client",
  notes: "Note",
  promises: "Promise",
  deadlines: "Deadline",
  payments: "Payment",
  subscriptions: "Subscription",
  activities: "Activity",
};

export function StoreProvider({ children }) {
  const [data, setData] = useState(readCache);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(() => readOutbox().length);
  const [lastSyncedAt, setLastSyncedAt] = useState(readLastSync);
  const [syncError, setSyncError] = useState("");
  const [online, setOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine !== false : true
  );
  const [toast, setToast] = useState(null);
  const [storagePersisted, setStoragePersisted] = useState(null);

  const toastTimer = useRef(null);
  const dataRef = useRef(data);
  dataRef.current = data;
  const syncInFlight = useRef(false);
  const persistRequested = useRef(false);
  const resetEpoch = useRef(0);

  const zajistitTrvaleUloziste = useCallback(() => {
    if (persistRequested.current) return;
    persistRequested.current = true;
    requestPersistentStorage().then((granted) => {
      setStoragePersisted(granted);
    });
  }, []);

  const ulozitOdolne = useCallback(
    (next, userWrite = true) => {
      writeCache(next);
      writeWorkspaceIDB(next);
      dataRef.current = next;
      if (userWrite) {
        zajistitTrvaleUloziste();
      }
    },
    [zajistitTrvaleUloziste]
  );

  const notify = useCallback((message, tone = "info") => {
    setToast({ message, tone, at: Date.now() });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  /* D96 - asynchronni nacteni a slouceni s IndexedDB po prvnim vykresleni. */
  useEffect(() => {
    let aktivni = true;
    const epoch = resetEpoch.current;
    readWorkspaceIDB().then((idbRecord) => {
      if (!aktivni || resetEpoch.current !== epoch) return;
      setData((prev) => {
        const merged = { ...EMPTY, ...reconcileWorkspace(prev, idbRecord) };
        if (Array.isArray(prev.subscriptions) || Array.isArray(idbRecord && idbRecord.subscriptions)) {
          merged.subscriptions = mergeCollection(prev.subscriptions, idbRecord && idbRecord.subscriptions);
        }
        const zmeneno = !workspacesEqual(prev, merged);
        writeCache(merged);
        writeWorkspaceIDB(merged);
        dataRef.current = merged;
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

  const syncNow = useCallback(
    async ({ silent = false } = {}) => {
      const client = getSupabase();
      if (!client) return { ok: false, reason: "unconfigured" };
      if (syncInFlight.current) return { ok: false, reason: "busy" };

      syncInFlight.current = true;
      setSyncing(true);
      setLoading(true);
      setSyncError("");

      try {
        const u = await currentUser();
        setUser(u);
        const currentOutbox = readOutbox();
        setPendingCount(currentOutbox.length);

        if (!u) {
          if (!silent) notify("Sign in to sync with Supabase.", "info");
          return { ok: false, reason: "unauthenticated" };
        }

        const flushRes = await flushOutbox(client, currentOutbox, { data: dataRef.current });
        setPendingCount(flushRes.remaining.length);

        const pulled = await pullAllCollections(client);
        setData((prev) => {
          const next = { ...EMPTY, ...prev };
          for (const key of Object.keys(SYNC_TABLES)) {
            next[key] = mergeCollection(prev[key], pulled.collections[key]);
          }
          ulozitOdolne(next, false);
          return next;
        });
        zajistitTrvaleUloziste();

        const allErrors = [...(flushRes.errors || []), ...(pulled.errors || [])];
        if (allErrors.length > 0) {
          const msg = allErrors[0];
          setSyncError(msg);
          if (!silent) notify("Sync finished with warnings: " + msg, "error");
          return { ok: false, errors: allErrors };
        }

        const ts = new Date().toISOString();
        setLastSyncedAt(ts);
        writeLastSync(ts);
        if (!silent) {
          const pushed = flushRes.flushedCount || 0;
          notify(
            pushed > 0 ? "Synced " + pushed + " queued change(s)" : "Synced with Supabase",
            "success"
          );
        }
        return { ok: true, flushedCount: flushRes.flushedCount };
      } catch (err) {
        const msg = (err && err.message) || "Sync failed.";
        setSyncError(msg);
        if (!silent) notify(msg, "error");
        return { ok: false, errors: [msg] };
      } finally {
        syncInFlight.current = false;
        setSyncing(false);
        setLoading(false);
      }
    },
    [notify, ulozitOdolne, zajistitTrvaleUloziste]
  );

  const refresh = useCallback(() => syncNow({ silent: true }), [syncNow]);

  /* Tichy flush outboxu na pozadi pri online mutaci. */
  const scheduleBackgroundFlush = useCallback(() => {
    const client = getSupabase();
    if (!client) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    if (syncInFlight.current) return;
    window.setTimeout(async () => {
      const u = await currentUser();
      if (!u) return;
      const box = readOutbox();
      if (box.length === 0) return;
      const res = await flushOutbox(client, box, { data: dataRef.current });
      setPendingCount(res.remaining.length);
      if (res.ok) {
        const ts = new Date().toISOString();
        setLastSyncedAt(ts);
        writeLastSync(ts);
        setSyncError("");
      } else if (res.errors && res.errors.length > 0) {
        setSyncError(res.errors[0]);
      }
    }, 150);
  }, []);

  useEffect(() => {
    syncNow({ silent: true });

    const unsubAuth = onAuthStateChange((event, session) => {
      const nextUser = (session && session.user) || null;
      setUser(nextUser);
      if (nextUser && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED")) {
        syncNow({ silent: true });
      }
    });

    const onOnline = () => {
      setOnline(true);
      syncNow({ silent: true });
    };
    const onOffline = () => setOnline(false);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      unsubAuth();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [syncNow]);

  /* D96 - pocet polozek po splatnosti a synchronizace odznaku ikony aplikace. */
  const attentionCount = useMemo(() => computeAttentionCount(data, localDate()), [data]);

  useEffect(() => {
    syncAppBadge(attentionCount);
  }, [data, attentionCount]);

  const queueMutation = useCallback(
    (collection, op, record) => {
      if (!record || !record.id) return;
      const nextOutbox = enqueueOutbox(readOutbox(), {
        collection,
        id: record.id,
        op,
        record,
      });
      writeOutbox(nextOutbox);
      setPendingCount(nextOutbox.length);
      scheduleBackgroundFlush();
    },
    [scheduleBackgroundFlush]
  );

  const zapsat = (collection, change) => {
    setData((prev) => {
      const next = { ...prev, [collection]: change(prev[collection] || []) };
      ulozitOdolne(next, true);
      return next;
    });
  };

  const znama = (collection) => Object.prototype.hasOwnProperty.call(SYNC_TABLES, collection);

  const existuje = (collection, id) =>
    znama(collection) && (dataRef.current[collection] || []).some((row) => row && row.id === id);

  const addNote = (text) => {
    const trimmed = String(text || "").trim();
    if (!trimmed) return null;
    const now = new Date();
    const note = createRecord(
      "notes",
      { text: trimmed, cas: now.toISOString(), kdy: now.toISOString() },
      now
    );
    zapsat("notes", (rows) => [note, ...rows]);
    queueMutation("notes", "create", note);
    notify("Note saved", "success");
    return note;
  };

  const addRecord = (collection, fields) => {
    if (!znama(collection)) return null;
    const record = createRecord(collection, fields);
    zapsat(collection, (rows) => [record, ...rows]);
    queueMutation(collection, "create", record);
    notify(LABELS[collection] + " saved", "success");
    return record;
  };

  const addRecords = (collection, fieldsList) => {
    if (!znama(collection) || !Array.isArray(fieldsList) || fieldsList.length === 0) {
      return [];
    }
    const now = new Date();
    const created = fieldsList.map((fields) => createRecord(collection, fields, now));
    zapsat(collection, (rows) => [...created, ...rows]);
    let box = readOutbox();
    for (const record of created) {
      box = enqueueOutbox(box, { collection, id: record.id, op: "create", record }, now);
    }
    writeOutbox(box);
    setPendingCount(box.length);
    scheduleBackgroundFlush();
    const singular = LABELS[collection].toLowerCase();
    const label = created.length === 1 ? singular : singular + "s";
    notify("Imported " + created.length + " " + label, "success");
    return created;
  };

  const updateRecord = (collection, id, patch) => {
    if (!existuje(collection, id)) return false;
    let updatedRow = null;
    zapsat(collection, (rows) => {
      const nextRows = patchRecord(rows, id, patch);
      updatedRow = nextRows.find((r) => r && r.id === id) || null;
      return nextRows;
    });
    if (updatedRow) queueMutation(collection, "update", updatedRow);
    notify(LABELS[collection] + " saved", "success");
    return true;
  };

  const removeRecord = (collection, id) => {
    if (!existuje(collection, id)) return false;
    let deletedRow = null;
    zapsat(collection, (rows) => {
      const nextRows = softDeleteRecord(rows, id);
      deletedRow = nextRows.find((r) => r && r.id === id) || null;
      return nextRows;
    });
    if (deletedRow) queueMutation(collection, "remove", deletedRow);
    notify(LABELS[collection] + " deleted", "success");
    return true;
  };

  const createSubscription = (fields) => addRecord("subscriptions", fields);
  const updateSubscription = (id, patch) => updateRecord("subscriptions", id, patch);
  const deleteSubscription = (id) => removeRecord("subscriptions", id);

  const logFocusSession = (jobId, sessionInput) => {
    const job = (dataRef.current.jobs || []).find((j) => j && j.id === jobId);
    if (!job) return false;
    const nextData = appendFocusSession(job, sessionInput);
    if (!nextData) return false;
    let updatedJob = null;
    zapsat("jobs", (rows) => {
      const nextRows = patchRecord(rows, jobId, { data: nextData });
      updatedJob = nextRows.find((r) => r && r.id === jobId) || null;
      return nextRows;
    });
    if (updatedJob) queueMutation("jobs", "update", updatedJob);
    notify("Focus block logged", "success");
    return true;
  };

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

  const clearAllData = () => {
    resetEpoch.current += 1;
    const cleared = { ...EMPTY };
    setData(cleared);
    writeCache(cleared);
    clearWorkspaceIDB();
    dataRef.current = cleared;
    writeOutbox([]);
    setPendingCount(0);
    notify("Workspace cleared", "success");
  };

  const value = {
    data,
    attentionCount,
    storagePersisted,
    user,
    loading,
    syncing,
    pendingCount,
    lastSyncedAt,
    syncError,
    online,
    toast,
    configured,
    refresh,
    syncNow,
    notify,
    addNote,
    addRecord,
    addRecords,
    updateRecord,
    removeRecord,
    createSubscription,
    updateSubscription,
    deleteSubscription,
    logFocusSession,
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
