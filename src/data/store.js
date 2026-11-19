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
  pullReadOnlyLeads,
  readOutbox,
  writeOutbox,
} from "./supabaseSync";
import { buildLeadConversion, buildProposalConversion } from "./growth";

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
  proposals: [],
  contracts: [],
  leads: [],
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
  proposals: "Proposal",
  contracts: "Contract",
  leads: "Lead",
};

const EXTRA_IDB_COLLECTIONS = ["subscriptions", "activities", "proposals", "contracts", "leads"];

function extraCollectionsEqual(a, b) {
  for (const key of EXTRA_IDB_COLLECTIONS) {
    const listA = Array.isArray(a && a[key]) ? a[key] : [];
    const listB = Array.isArray(b && b[key]) ? b[key] : [];
    if (listA.length !== listB.length) return false;
    for (let i = 0; i < listA.length; i += 1) {
      if (listA[i] !== listB[i] && JSON.stringify(listA[i]) !== JSON.stringify(listB[i])) {
        return false;
      }
    }
  }
  return true;
}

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
        const idbPayload =
          idbRecord && typeof idbRecord === "object"
            ? Object.prototype.hasOwnProperty.call(idbRecord, "data")
              ? idbRecord.data
              : idbRecord
            : null;
        const merged = { ...EMPTY, ...reconcileWorkspace(prev, idbRecord) };
        for (const key of EXTRA_IDB_COLLECTIONS) {
          const idbRows =
            idbPayload && typeof idbPayload === "object" && Array.isArray(idbPayload[key])
              ? idbPayload[key]
              : null;
          merged[key] = mergeCollection(prev[key], idbRows);
        }
        const zmeneno = !workspacesEqual(prev, merged) || !extraCollectionsEqual(prev, merged);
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

        const [pulled, pulledLeads] = await Promise.all([
          pullAllCollections(client),
          pullReadOnlyLeads(client),
        ]);
        setData((prev) => {
          const next = { ...EMPTY, ...prev };
          for (const key of Object.keys(SYNC_TABLES)) {
            next[key] = mergeCollection(prev[key], pulled.collections[key]);
          }
          if (pulledLeads && pulledLeads.ok && Array.isArray(pulledLeads.leads)) {
            next.leads = mergeCollection(prev.leads, pulledLeads.leads);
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
      if (!Object.prototype.hasOwnProperty.call(SYNC_TABLES, collection)) return;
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

  const znama = (collection) => Object.prototype.hasOwnProperty.call(EMPTY, collection);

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

  /* Konverze leadu na klienta + zakazku (faze 0 Inquiry) v jednom kroku. */
  const convertLeadToJob = (leadId) => {
    const lead = (dataRef.current.leads || []).find((l) => l && !l.smazano && l.id === leadId);
    if (!lead) return { ok: false, error: "Lead not found." };

    const existingJobId = lead.data && lead.data.convertedJobId;
    if (
      existingJobId &&
      (dataRef.current.jobs || []).some((j) => j && !j.smazano && j.id === existingJobId)
    ) {
      return {
        ok: true,
        already: true,
        jobId: existingJobId,
        clientId: (lead.data && lead.data.convertedClientId) || null,
      };
    }

    const now = new Date();
    const conv = buildLeadConversion(lead);
    const activeClients = (dataRef.current.clients || []).filter((c) => c && !c.smazano);
    const needleName = String(conv.client.jmeno || "").trim().toLowerCase();
    const matchedClient = needleName
      ? activeClients.find((c) => String(c.jmeno || c.name || "").trim().toLowerCase() === needleName)
      : null;

    const clientCreated = !matchedClient;
    const clientRecord = matchedClient || createRecord("clients", conv.client, now);
    const jobRecord = createRecord("jobs", { ...conv.job, klient: clientRecord.id }, now);

    setData((prev) => {
      const nextClients = clientCreated ? [clientRecord, ...(prev.clients || [])] : prev.clients || [];
      const nextJobs = [jobRecord, ...(prev.jobs || [])];
      const nextLeads = patchRecord(
        prev.leads || [],
        leadId,
        {
          ...conv.leadPatch,
          data: {
            ...(lead.data || {}),
            convertedClientId: clientRecord.id,
            convertedJobId: jobRecord.id,
          },
        },
        now
      );
      const next = {
        ...prev,
        clients: nextClients,
        jobs: nextJobs,
        leads: nextLeads,
      };
      ulozitOdolne(next, true);
      return next;
    });

    let box = readOutbox();
    if (clientCreated) {
      box = enqueueOutbox(box, { collection: "clients", id: clientRecord.id, op: "create", record: clientRecord }, now);
    }
    box = enqueueOutbox(box, { collection: "jobs", id: jobRecord.id, op: "create", record: jobRecord }, now);
    writeOutbox(box);
    setPendingCount(box.length);
    scheduleBackgroundFlush();
    notify("Lead converted to Client & Job", "success");
    return { ok: true, client: clientRecord, job: jobRecord };
  };

  /* Konverze nabidky na zakazku (faze 2 Proposal) a volitelnou zalohovou fakturu. */
  const convertProposalToJob = (proposalId, options = {}) => {
    const proposal = (dataRef.current.proposals || []).find(
      (p) => p && !p.smazano && p.id === proposalId
    );
    if (!proposal) return { ok: false, error: "Proposal not found." };

    const existingJobId = proposal.data && proposal.data.convertedJobId;
    if (
      existingJobId &&
      (dataRef.current.jobs || []).some((j) => j && !j.smazano && j.id === existingJobId)
    ) {
      return {
        ok: true,
        already: true,
        jobId: existingJobId,
        invoiceId: (proposal.data && proposal.data.convertedInvoiceId) || null,
      };
    }

    const now = new Date();
    const activeClients = (dataRef.current.clients || []).filter((c) => c && !c.smazano);
    const rawKlient = proposal.klient || (proposal.data && proposal.data.klient) || null;
    let resolvedClientId = null;
    if (rawKlient) {
      const byId = activeClients.find((c) => c.id === rawKlient);
      if (byId) {
        resolvedClientId = byId.id;
      } else {
        const needle = String(rawKlient).trim().toLowerCase();
        const byName = activeClients.find(
          (c) => String(c.jmeno || c.name || "").trim().toLowerCase() === needle
        );
        resolvedClientId = byName ? byName.id : rawKlient;
      }
    }

    const conv = buildProposalConversion(
      proposal,
      { ...options, clientId: resolvedClientId },
      now
    );
    const jobRecord = createRecord("jobs", conv.job, now);
    const invoiceRecord = conv.invoice
      ? createRecord("invoices", { ...conv.invoice, zakazka: jobRecord.id }, now)
      : null;

    let updatedProposal = null;
    setData((prev) => {
      const nextJobs = [jobRecord, ...(prev.jobs || [])];
      const nextInvoices = invoiceRecord
        ? [invoiceRecord, ...(prev.invoices || [])]
        : prev.invoices || [];
      const nextProposals = patchRecord(
        prev.proposals || [],
        proposalId,
        {
          ...conv.proposalPatch,
          data: {
            ...(proposal.data || {}),
            stav: "approved",
            convertedJobId: jobRecord.id,
            convertedInvoiceId: invoiceRecord ? invoiceRecord.id : null,
          },
        },
        now
      );
      updatedProposal = nextProposals.find((p) => p && p.id === proposalId) || null;
      const next = {
        ...prev,
        jobs: nextJobs,
        invoices: nextInvoices,
        proposals: nextProposals,
      };
      ulozitOdolne(next, true);
      return next;
    });

    let box = readOutbox();
    box = enqueueOutbox(box, { collection: "jobs", id: jobRecord.id, op: "create", record: jobRecord }, now);
    if (invoiceRecord) {
      box = enqueueOutbox(box, { collection: "invoices", id: invoiceRecord.id, op: "create", record: invoiceRecord }, now);
    }
    if (updatedProposal) {
      box = enqueueOutbox(box, { collection: "proposals", id: updatedProposal.id, op: "update", record: updatedProposal }, now);
    }
    writeOutbox(box);
    setPendingCount(box.length);
    scheduleBackgroundFlush();
    notify(invoiceRecord ? "Job & deposit invoice created" : "Proposal converted to Job", "success");
    return { ok: true, job: jobRecord, invoice: invoiceRecord };
  };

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
    convertLeadToJob,
    convertProposalToJob,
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
