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
import { configured, currentUser, getSupabaseAsync, onAuthStateChange } from "./client";
import {
  buildRestoreOutboxPlan,
  appendFocusSession,
  buildRestoreData,
  createRecord,
  localDate,
  mergeCollection,
  mergeCollectionWipeAware,
  softDeleteRecord,
  softDeleteRecords,
  updateRecord as patchRecord,  COLLECTION_KEYS,
} from "./records";
import {
  clearWorkspaceIDB,
  computeAttentionCount,
  readWorkspaceIDB,
  reconcileWorkspace,
  requestPersistentStorage,
  syncAppBadge,
  WORKSPACE_KEY,
  writeWorkspaceIDB,
} from "./idb";
import {
  SYNC_TABLES,
  enqueueOutbox,
  planBackfillEntries,
  flushOutbox,
  isDeadLetter,
  pullAllCollections,
  pullReadOnlyLeads,
  readOutbox,
  writeOutbox,
  mergeOutboxEntries,
  withOutboxLock,
} from "./supabaseSync";
import {
  buildLeadConversion,
  buildProposalConversion,
  shouldBlockLeadMutation,
} from "./growth";
import { cleanupOrphanAttachments } from "./vault.js";
import { accountStorageKey, scopedStorage } from "./storageScope.js";

const StoreContext = createContext(null);
/* Test seam: DOM smoke testy formularu (src/testFormSmoke.test.js) potrebuji
   minimalni provider bez supabase bootu. Produkce pouziva StoreProvider. */
export { StoreContext };

/* Jednou za session: automaticke uklizeni orphan priloh po prvnim
   uspesnem syncu (review misc low). Module-level flag je zamer - sweep
   ma bezet jednou bez ohledu na remounty provideru. */
let vaultSweepDone = false;

/* EMPTY je odvozen z kanonickeho COLLECTION_KEYS v records.js - jediny
   zdroj pravdy pro vsechny vrstvy (2026-12 invariant). */
const EMPTY = Object.fromEntries(COLLECTION_KEYS.map((key) => [key, []]));


const CACHE_KEY = "papayai-cache-v2";
const WIPE_KEY = "papayai-cache-wipe-v1";
function readWipeTs(userId = null) {
  try {
    const raw = scopedLocalStorage(userId)?.getItem(WIPE_KEY);
    const ts = raw ? Date.parse(raw) : NaN;
    return Number.isNaN(ts) ? 0 : ts;
  } catch {
    return 0;
  }
}
const LAST_SYNC_KEY = "papayai-last-sync-v1";

function scopedLocalStorage(userId) {
  try {
    return scopedStorage(globalThis.localStorage, userId);
  } catch {
    return null;
  }
}

function workspaceStorageKey(userId) {
  return accountStorageKey(WORKSPACE_KEY, userId);
}

function readCache(userId = null) {
  const storage = scopedLocalStorage(userId);
  if (!storage) return { ...EMPTY };
  try {
    const raw = storage.getItem(CACHE_KEY);
    return raw ? { ...EMPTY, ...JSON.parse(raw) } : { ...EMPTY };
  } catch {
    return { ...EMPTY };
  }
}

function writeCache(data, userId = null) {
  try {
    scopedLocalStorage(userId)?.setItem(CACHE_KEY, JSON.stringify(data));
  } catch {
    /* private mode - jen pamet */
  }
}

function readLastSync(userId = null) {
  try {
    return scopedLocalStorage(userId)?.getItem(LAST_SYNC_KEY) || null;
  } catch {
    return null;
  }
}

function writeLastSync(ts, userId = null) {
  try {
    const storage = scopedLocalStorage(userId);
    if (ts) storage?.setItem(LAST_SYNC_KEY, ts);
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
  assets: "Asset",
};


export function StoreProvider({ children }) {
  const [data, setData] = useState(() => ({ ...EMPTY }));
  const [user, setUser] = useState(null);
  const [scopeLoaded, setScopeLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);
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
  const scopeUserId = useRef(undefined);
  const scopeEpoch = useRef(0);
  const scopeReady = useRef(false);
  const scopeActivation = useRef(null);
  const syncRequested = useRef(false);
  const syncUserId = useRef(undefined);
  const authEventEpoch = useRef(0);

  const zajistitTrvaleUloziste = useCallback(() => {
    if (persistRequested.current) return;
    persistRequested.current = true;
    requestPersistentStorage().then((granted) => {
      setStoragePersisted(granted);
    });
  }, []);

  const ulozitOdolne = useCallback(
    (next, userWrite = true, userId = scopeUserId.current ?? null, epoch = scopeEpoch.current) => {
      if (epoch !== scopeEpoch.current || scopeUserId.current !== userId) return false;
      writeCache(next, userId);
      writeWorkspaceIDB(next, undefined, workspaceStorageKey(userId));
      dataRef.current = next;
      if (userWrite) zajistitTrvaleUloziste();
      return true;
    },
    [zajistitTrvaleUloziste]
  );

  /* Zapis outboxu s jednorazovym varovanim, kdyz persistence selze
     (private mode / quota). Bez varovani by uzivatel nevedel, ze neflushnute
     zmeny zmizi pri zavreni tabu (review sync medium). */
  const outboxWarned = useRef(false);
  const persistOutbox = (box, storage, { merge = true } = {}) => {
    /* Cross-tab obrana (review sync high, 2026-11): pri merge=true se tesne
       pred zapisem znovu precte storage a polozky druheho tabu se do vysledku
       slouci by-key - bez toho by soubezny read-modify-write dvou tabu ztratil
       jeden zapis. Enqueue writey merguji; restore/clear a reconcile po flushi
       zapisuji absolutni stav s merge=false, protoze merge by zresurrectoval
       acknute polozky trvale. Vraci skutecne zapsanou frontu, aby
       setPendingCount pocital ze spravne delky.
       Verify-repair (review sync medium reziduum): same-origin taby mohou
       bezet v ruznych procesech, takze read-modify-write nad storage service
       neni atomicky ani v jednom JS tasku - teoreticke mikrosekundove okno
       zustava. Po zapisu proto znovu precteme storage a kdyz nas zapis
       nekdo prepsal (klice nasi fronty chybi), merge+write zopakujeme.
       Max 3 pokusy, vsechno synchronni: okno ztraty se zmensi na soubezne
       zapisy ve stejne mikrosekunde, coz je pod praktickou meritelnosti.
       Formalni mutex nad localStorage neexistuje (Web Locks jsou async a
       outbox API je sync) - tohle je korektnostni oprava, ne prevence. */
    if (!merge) {
      const okDirect = writeOutbox(box, storage);
      if (!okDirect && !outboxWarned.current) {
        outboxWarned.current = true;
        notify("Changes can't be saved permanently in this browser session - they may be lost when the tab closes.", "error");
      }
      return box;
    }
    let finalBox = mergeOutboxEntries(readOutbox(storage), box);
    let ok = writeOutbox(finalBox, storage);
    for (let attempt = 0; ok && attempt < 3; attempt += 1) {
      const after = readOutbox(storage);
      const afterKeys = new Set(
        after.map((x) => x && (x.key || x.collection + ":" + x.id)).filter(Boolean)
      );
      const missing = finalBox.some(
        (x) => x && !afterKeys.has(x.key || x.collection + ":" + x.id)
      );
      if (!missing) break;
      finalBox = mergeOutboxEntries(after, finalBox);
      ok = writeOutbox(finalBox, storage);
    }
    if (!ok && !outboxWarned.current) {
      outboxWarned.current = true;
      notify("Changes can't be saved permanently in this browser session - they may be lost when the tab closes.", "error");
    }
    return finalBox;
  };

  const notify = useCallback((message, tone = "info") => {
    setToast({ message, tone, at: Date.now() });
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  const activateScope = useCallback((nextUser) => {
    const userId = nextUser?.id || null;
    setUser(nextUser || null);
    if (scopeReady.current && scopeUserId.current === userId) {
      return Promise.resolve(scopeEpoch.current);
    }
    if (scopeActivation.current?.userId === userId) {
      return scopeActivation.current.promise;
    }

    const epoch = ++scopeEpoch.current;
    const resetAtStart = resetEpoch.current;
    scopeUserId.current = userId;
    scopeReady.current = false;
    setScopeLoaded(false);
    const empty = { ...EMPTY };
    dataRef.current = empty;
    setData(empty);
    setSyncError("");
    setPendingCount(readOutbox(scopedLocalStorage(userId)).length);
    setLastSyncedAt(readLastSync(userId));
    const local = readCache(userId);
    const idbKey = workspaceStorageKey(userId);

    const promise = (async () => {
      const idbRecord = await readWorkspaceIDB(undefined, idbKey);
      if (epoch !== scopeEpoch.current || resetAtStart !== resetEpoch.current) return null;

      const idbPayload = idbRecord && typeof idbRecord === "object"
        ? Object.prototype.hasOwnProperty.call(idbRecord, "data") ? idbRecord.data : idbRecord
        : null;
      /* reconcileWorkspace pokryva vsechny kolekce vcetne proposals/contracts/
         leads - workaround s EXTRA_IDB_COLLECTIONS uz neni potreba
         (review data medium). idbPayload promenna zustava pro jasnost. */
      void idbPayload;
      const merged = { ...EMPTY, ...reconcileWorkspace(local, idbRecord) };
      const writesDuringLoad = dataRef.current;
      for (const key of Object.keys(EMPTY)) {
        merged[key] = mergeCollection(merged[key], writesDuringLoad[key]);
      }
      writeCache(merged, userId);
      writeWorkspaceIDB(merged, undefined, idbKey);
      dataRef.current = merged;
      setData(merged);
      scopeReady.current = true;
      setScopeLoaded(true);
      if (!persistRequested.current) {
        persistRequested.current = true;
        requestPersistentStorage().then((granted) => setStoragePersisted(granted));
      }
      return epoch;
    })();
    scopeActivation.current = { userId, promise };
    return promise;
  }, []);



  const syncNow = useCallback(
    async ({ silent = false } = {}) => {
      /* Evidence gate: currentUser je pro guesta fast-null bez stahovani
         knihovny (persistovana session neexistuje). Klient se lazy resolvuje
         jen kdyz evidence session existuje - offline guest neplati 232 KB.
         Zbytek flow zustava identicky: scope activate, outbox count a
         unauthenticated bail na puvodnich mistech. */
      const preflightUser = await currentUser();
      if (!preflightUser && !configured) return { ok: false, reason: "unconfigured" };
      /* Klient se resolvuje az v tele z authoritative user objektu - preflight
         je jen levny bail pro guesty. Sign-in mezi preflightem a telem by jinak
         bezel s null klientem (review low #8). */
      if (syncInFlight.current) {
        if ((scopeUserId.current ?? null) !== syncUserId.current) syncRequested.current = true;
        return { ok: false, reason: "busy" };
      }

      syncInFlight.current = true;
      syncUserId.current = scopeUserId.current ?? null;
      setSyncing(true);
      setLoading(true);
      setSyncError("");
      /* Restore/clearAllData inkrementuji resetEpoch, ale scopeEpoch zustava -
         bez teto kontroly by pull-merge beziciho syncu prepsal obnovena data
         (issue #54 high). Kazdy guard proto overuje i reset epochu. */
      const resetAtStart = resetEpoch.current;
      let requestEpoch = null;

      try {
        const u = await currentUser();
        const userId = u?.id || null;
        requestEpoch = await activateScope(u);
        syncUserId.current = userId;
        if (
          requestEpoch === null ||
          requestEpoch !== scopeEpoch.current ||
          scopeUserId.current !== userId ||
          resetAtStart !== resetEpoch.current
        ) {
          return { ok: false, reason: "scope-changed" };
        }
        const storage = scopedLocalStorage(userId);
        const currentOutbox = readOutbox(storage);
        setPendingCount(currentOutbox.length);

        if (!u) {
          if (!silent) notify("Sign in to sync with Supabase.", "info");
          return { ok: false, reason: "unauthenticated" };
        }

        const client = await getSupabaseAsync();
        if (!client) return { ok: false, reason: "unconfigured" };

        /* Cross-tab lock: dva taby nesmi flushovat stejnou frontu soubezne
           (create commit az po tombstone by vzkrisil smazany radek).
           Manualni sync obchazi backoff - uzivatel prave opravil problem. */
        const flushRes = await withOutboxLock(() => flushOutbox(client, currentOutbox, {
          data: dataRef.current,
          expectedUserId: userId,
          storage,
          force: !silent,
        }));
        if (
          requestEpoch !== scopeEpoch.current ||
          scopeUserId.current !== userId ||
          resetAtStart !== resetEpoch.current
        ) {
          return { ok: false, reason: "scope-changed" };
        }
        setPendingCount(flushRes.remaining.length + (flushRes.deadLetterCount || 0));
        if (flushRes.reason === "user-mismatch" || flushRes.reason === "user-unverified") {
          return { ok: false, reason: flushRes.reason };
        }

        const [pulled, pulledLeads] = await Promise.all([
          pullAllCollections(client),
          pullReadOnlyLeads(client),
        ]);
        const latestUser = await currentUser();
        if ((latestUser?.id || null) !== userId) {
          await activateScope(latestUser);
          return { ok: false, reason: "scope-changed" };
        }
        if (
          requestEpoch !== scopeEpoch.current ||
          scopeUserId.current !== userId ||
          resetAtStart !== resetEpoch.current
        ) {
          return { ok: false, reason: "scope-changed" };
        }
        /* Merge a persistence se pocitaji synchronne z dataRef mimo React
           updater - updater musi byt cisty (StrictMode ho muze spustit
           opakovane/zahodit) a dataRef je autoritativni mirror (stejny fix
           jako zapsat, review sync high 2026-11). */
        const mirror = dataRef.current || { ...EMPTY };
        const next = { ...EMPTY, ...mirror };
        /* Outbox-aware merge: radky s pending zapisem ve fronte vyhravaji
           lokalni verzi, protoze server zmeneno prestempluje trigger v
           okamziku upsertu a ciste LWW by pending edit prepsalo zpet
           (review 2026-11, issue #54). */
        const pendingBox = readOutbox(scopedLocalStorage(userId));
        const pendingKeys = new Set(
          pendingBox.filter((x) => x && x.collection && x.id).map((x) => x.key)
        );
        for (const key of Object.keys(SYNC_TABLES)) {
          next[key] = mergeCollection(mirror[key], pulled.collections[key], {
            collection: key,
            pendingKeys,
          });
        }
        if (pulledLeads && pulledLeads.ok && Array.isArray(pulledLeads.leads)) {
          /* Base je next.leads (vysledek workspace sync merge), ne mirror:
             jinak by se zahodily leady syncnute z jineho zarizeni, ktere
             v lokalnim mirroru jeste nejsou (issue #66 integrace). */
          next.leads = mergeCollection(next.leads, pulledLeads.leads);
        }
        ulozitOdolne(next, false, userId, requestEpoch);
        setData((prev) => {
          if (
            requestEpoch !== scopeEpoch.current ||
            scopeUserId.current !== userId ||
            resetAtStart !== resetEpoch.current
          ) return prev;
          return next;
        });
        zajistitTrvaleUloziste();
        /* Initial-backfill (sync po prihlaseni oprava 2026-11-28): radky
           vytvorene pred prvnim prihlasenim nebo offline se drive NIKDY
           nenahraly, protoze sync pushuje jen mutace z outboxu a lokalni
           data oproti prazdnemu serveru bez outbox zaznamu zustala navzdy
           lokalni (produkce mela 0 radku). Po pullu zname serverova id -
           lokalni radky, ktere na serveru chybi, zafrontujeme jako upsert
           a flushneme. Radky, ktere server uz ma, se neresi - LWW merge
           sjednotil obe strany. Tombstony se neposilaji: na serveru nikdy
           neexistovaly. Idempotentni: opakovany sync znovu zatriduje jen
           to, co na serveru stale chybi (neuspesny flush). */
        const mergedState = dataRef.current || {};
        /* Klasifikace je cista funkce v supabaseSync (testovana v node) -
           tady se jen aplikuji jeji vysledky do outboxu. */
        /* Cte se znovu po flushi - flush outbox zmenil (odebral uspesne,
           oznacil attempts), pre-flush snapshot z radku vyse je stary. */
        const outboxAfterFlush = readOutbox(storage);
        const backfillEntries = planBackfillEntries(mergedState, pulled.collections, outboxAfterFlush);
        let backfillBox = outboxAfterFlush;
        for (const entry of backfillEntries) {
          backfillBox = enqueueOutbox(backfillBox, entry);
        }
        const backfillCount = backfillEntries.length;
        if (backfillCount > 0) {
          persistOutbox(backfillBox, storage);
          const backfillRes = await withOutboxLock(() => flushOutbox(client, backfillBox, {
            data: dataRef.current,
            expectedUserId: userId,
            storage,
            force: !silent,
          }));
          if (
            requestEpoch !== scopeEpoch.current ||
            scopeUserId.current !== userId ||
            resetAtStart !== resetEpoch.current
          ) {
            return { ok: false, reason: "scope-changed" };
          }
          flushRes.flushedCount = (flushRes.flushedCount || 0) + (backfillRes.flushedCount || 0);
          flushRes.errors = [...(flushRes.errors || []), ...(backfillRes.errors || [])];
          if (backfillRes.reason === "user-mismatch" || backfillRes.reason === "user-unverified") {
            return { ok: false, reason: backfillRes.reason };
          }
        }
        setPendingCount(readOutbox(storage).length);


        const allErrors = [...(flushRes.errors || []), ...(pulled.errors || [])];
        if (allErrors.length > 0) {
          const msg = allErrors[0];
          setSyncError(msg);
          if (!silent) notify("Sync finished with warnings: " + msg, "error");
          return { ok: false, errors: allErrors };
        }

        const ts = new Date().toISOString();
        setLastSyncedAt(ts);
        writeLastSync(ts, userId);
        if (!silent) {
          const pushed = flushRes.flushedCount || 0;
          notify(
            pushed > 0 ? "Synced " + pushed + " queued change(s)" : "Synced with Supabase",
            "success"
          );
        }
        /* Automaticke uklizeni orphan priloh (review misc low): smazana
           entita nechava prilohy v IndexedDB vaultu, protoze entities na
           vault nevidi. Bez automatickeho sweepu by bloby zraly kvotu
           navzdy - rucni cleanup v Settings existuje, ale nikdo ho nespusti.
           Bezpecne misto: po uspesnem syncu je lokalni store cerstvy sluc
           lokalniho i serveru, takze "entita neexistuje" je pravda, ne
           nacteni do poloviny. Jednou za session (fire-and-forget, chyby
           sync neshodi). */
        if (!vaultSweepDone) {
          vaultSweepDone = true;
          Promise.resolve()
            .then(() =>
              cleanupOrphanAttachments(dataRef.current, { accountScope: userId })
            )
            .then((sweep) => {
              if (sweep && sweep.removed > 0) {
                notify("Vault cleanup removed " + sweep.removed + " orphaned attachment(s).", "info");
              }
            })
            .catch(() => {
              /* sweep je best-effort uklid - nesmi shodit sync */
              vaultSweepDone = false;
            });
        }
        return { ok: true, flushedCount: flushRes.flushedCount };
      } catch (err) {
        const msg = (err && err.message) || "Sync failed.";
        if (requestEpoch === null || requestEpoch === scopeEpoch.current) {
          setSyncError(msg);
          if (!silent) notify(msg, "error");
        }
        return { ok: false, errors: [msg] };
      } finally {
        syncInFlight.current = false;
        syncUserId.current = undefined;
        setSyncing(false);
        setLoading(false);
        if (syncRequested.current) {
          syncRequested.current = false;
          Promise.resolve().then(() => syncNow({ silent: true }));
        }
      }
    },
    [activateScope, notify, ulozitOdolne, zajistitTrvaleUloziste]
  );

  const refresh = useCallback(() => syncNow({ silent: true }), [syncNow]);

  /* Tichy flush outboxu na pozadi pri online mutaci. */
  const scheduleBackgroundFlush = useCallback(() => {
    /* configured je sync flag dostupny bez lazy knihovny - klient samotny
       se resolvuje az uvnitr async timeoutu, takze offline guest nikdy
       neplati stahovani supabase-js. */
    const userId = scopeUserId.current;
    if (!configured || !userId || !scopeReady.current) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;

    window.setTimeout(async () => {
      if (scopeUserId.current !== userId || !scopeReady.current) return;
      if (syncInFlight.current) {
        syncRequested.current = true;
        return;
      }
      const preflightUser = await currentUser();
      if (!preflightUser) return;
      const client = await getSupabaseAsync();
      if (!client) return;
      syncInFlight.current = true;
      syncUserId.current = userId;
      try {
        const u = await currentUser();
        if (u?.id !== userId || scopeUserId.current !== userId) return;
        const storage = scopedLocalStorage(userId);
        const box = readOutbox(storage);
        if (box.length === 0) return;
        const res = await withOutboxLock(() => flushOutbox(client, box, {
          data: dataRef.current,
          expectedUserId: userId,
          storage,
        }));
        if (scopeUserId.current !== userId) return;
        /* Dead-letter polozky zustavaji ve fronte, ale nejsou v remaining
           (preskocily flush) - pocitaji se do pending countu take. */
        setPendingCount(res.remaining.length + (res.deadLetterCount || 0));
        if (res.ok) {
          const ts = new Date().toISOString();
          setLastSyncedAt(ts);
          writeLastSync(ts, userId);
          setSyncError("");
        } else if (res.errors && res.errors.length > 0) {
          setSyncError(res.errors[0]);
        }
      } finally {
        syncInFlight.current = false;
        syncUserId.current = undefined;
        if (syncRequested.current) {
          syncRequested.current = false;
          Promise.resolve().then(() => syncNow({ silent: true }));
        }
      }
    }, 150);
  }, [syncNow]);

  useEffect(() => {
    let active = true;
    const startupEpoch = authEventEpoch.current;
    const unsubAuth = onAuthStateChange((event, session) => {
      const eventEpoch = ++authEventEpoch.current;
      const nextUser = (session && session.user) || null;
      activateScope(nextUser).then(() => {
        if (!active || authEventEpoch.current !== eventEpoch || !nextUser) return;
        if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED" || event === "INITIAL_SESSION") {
          syncNow({ silent: true });
        }
      });
    });

    currentUser()
      .then(async (initialUser) => {
        if (!active || authEventEpoch.current !== startupEpoch) return;
        await activateScope(initialUser);
        if (active && authEventEpoch.current === startupEpoch) syncNow({ silent: true });
      })
      .catch(async () => {
        if (!active || authEventEpoch.current !== startupEpoch) return;
        await activateScope(null);
      });

    const onOnline = () => {
      setOnline(true);
      syncNow({ silent: true });
    };
    const onOffline = () => setOnline(false);

    /* Cross-tab sign-in: supabase persistuje session do localStorage pod
       klicem sb-<ref>-auth-token. storage event striela jen v ostatnich
       tabech, takze guest tab pozna prihlaseni z jineho tabu bez reloadu
       (review medium #5). Resset se resolvuje pres standardni evidence gate
       - zadny zapis, jen cteni. */
    const onStorage = (event) => {
      if (!active || !event.key) return;
      if (!/-auth-token$/.test(event.key)) return;
      if (!event.newValue) {
        /* Cross-tab sign-out (final review #7): odhlaseni v jinem tabu token
           maze (newValue null). Bez obsluhy by tento tab zustal ve scope
           odhlaseneho uzivatele az do reloadu - sync by psal pod cizi
           identitou. Stejna reakce jako same-tab sign-out: guest scope. */
        activateScope(null);
        return;
      }
      currentUser().then((u) => {
        if (!active || !u) return;
        activateScope(u).then(() => {
          if (active) syncNow({ silent: true });
        });
      });
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      unsubAuth();
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [activateScope, syncNow]);

  /* D96 - pocet polozek po splatnosti a synchronizace odznaku ikony aplikace. */
  const attentionCount = useMemo(() => computeAttentionCount(data, localDate()), [data]);

  useEffect(() => {
    syncAppBadge(attentionCount);
  }, [data, attentionCount]);

  const queueMutation = useCallback(
    (collection, op, record) => {
      if (!record || !record.id) return;
      if (!Object.prototype.hasOwnProperty.call(SYNC_TABLES, collection)) return;
      const storage = scopedLocalStorage(scopeUserId.current ?? null);
      const nextOutbox = enqueueOutbox(readOutbox(storage), {
        collection,
        id: record.id,
        op,
        record,
      });
      const persisted = persistOutbox(nextOutbox, storage);
      setPendingCount(persisted.length);
      scheduleBackgroundFlush();
    },
    [scheduleBackgroundFlush]
  );

  const zapsat = (collection, change) => {
    const userId = scopeUserId.current ?? null;
    const epoch = scopeEpoch.current;
    /* Scope guard je synchronni - stejne podminky jako v updateru. Bez nej by
       mirror mutoval dataRef i po zmene scope, zatimco UI zustala netknuta. */
    if (epoch !== scopeEpoch.current || scopeUserId.current !== userId) return;
    /* dataRef se aktualizuje synchronne: React updater se vykonava az batchovane,
       ale outbox payloady se pocitaji z dataRef. Bez zrcadleni by druha okamzita
       mutace tehoz radku prisla o zmeny prvni (review PR61). change se NEAPLIKUJE
       dvakrat na tyz data - mirror a updater pocitaji nezavisle z vlastnich
       vstupu a oba vedou ke stejnemu vysledku. */
    const base = dataRef.current[collection] || [];
    const changed = { ...dataRef.current, [collection]: change(base) };
    /* Vlna 37 audit fix - cross-tab DATA LOSS: write do cache byl plny snapshot
       in-memory stavu. Druhy tab drzi vlastni (starsi) pamet a jeho prvni zapis
       prepal concurrent zapisy prvniho tabu (overeno e2e: klient vytvoreny
       v tabu A zmizel po zapisu platby v tabu B). Fix: pred persistenci se
       in-memory vysledek mergne s aktualne zapsanou cache - mergeCollection
       je LWW per-id se stejnou semantikou jako server sync. Radky zapsane
       druhym tabem preziji; konflikt tehoz radku resi zmeneno jako vzdy.
       Refresh stale UI druheho tabu je separatni problem (bezpecnejsi varianta:
       data se neztrati, i kdyz UI v druhem tabu zobrazuje starou verzi az do
       reloadu). */
    const persisted = readCache(userId);
    const wipeTs = readWipeTs(userId);
    const merged = { ...changed };
    for (const key of Object.keys(EMPTY)) {
      const cacheRows = persisted && Array.isArray(persisted[key]) ? persisted[key] : [];
      if (cacheRows.length === 0 && !Array.isArray(changed[key])) continue;
      merged[key] = mergeCollectionWipeAware(changed[key] || [], cacheRows, wipeTs, { preferLocal: true });
    }
    dataRef.current = merged;
    /* Persistence bezi synchronne z dataRef MIMO React updater (review sync
       high, 2026-11): updaty musi byt ciste funkce - ve StrictMode nebo pri
       opakovanem/zahozenem renderu by writeCache/writeWorkspaceIDB uvnitr
       updateru bezel zdvojene nebo se spustil i pro stav, ktery React zahodi.
       dataRef je autoritativni mirror, takze next stav zname synchronne. */
    ulozitOdolne(dataRef.current, true, userId, epoch);
    setData((prev) => {
      if (epoch !== scopeEpoch.current || scopeUserId.current !== userId) return prev;
      return { ...prev, [collection]: merged[collection] };
    });
  };

  /* Vlna 37 audit - cross-tab live refresh. Bez nej druhy tab ukazoval stale
     data az do reloadu (data se po merge-on-write neztrati, ale uzivatel je
     nevidel). Listener reaguje jen na cache klic aktualniho scope: obsah se
     mergne LWW do dataRef a React stavu se zaktualizuje jen kolekce, ktere se
     zmenily (shallow compare - zadne zbytecne re-rendery pri storage eventech
     jinych aplikaci). Zapis se neprovadi - tim neni loop ani interference
     s rozepsanym formularem (ten je dialog-local state, nerenderuje se znovu
     z hodnot, takze merge ho nerozbije). Wipe-aware: clearAllData v druhem
     tabu zahodi lokalni radky starsi nez wipe. */
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.addEventListener !== "function") return undefined;
    const onStorage = (event) => {
      if (!event || typeof event.key !== "string") return;
      const userId = scopeUserId.current ?? null;
      if (event.key !== accountStorageKey(CACHE_KEY, userId)) return;
      if (!scopeReady.current) return;
      const incoming = readCache(userId);
      const wipeTs = readWipeTs(userId);
      const mirror = dataRef.current;
      const next = { ...mirror };
      let changedAny = false;
      for (const key of Object.keys(EMPTY)) {
        const mergedRows = mergeCollectionWipeAware(mirror[key] || [], incoming[key] || [], wipeTs);
        const prevRows = mirror[key] || [];
        if (
          mergedRows.length !== prevRows.length ||
          mergedRows.some((row, i) => row !== prevRows[i])
        ) {
          next[key] = mergedRows;
          changedAny = true;
        }
      }
      if (!changedAny) return;
      dataRef.current = next;
      const epoch = scopeEpoch.current;
      setData((prev) => {
        if (epoch !== scopeEpoch.current || scopeUserId.current !== userId) return prev;
        return { ...prev, ...next };
      });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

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
    const storage = scopedLocalStorage(scopeUserId.current ?? null);
    let box = readOutbox(storage);
    for (const record of created) {
      box = enqueueOutbox(box, { collection, id: record.id, op: "create", record }, now);
    }
    const persistedBox = persistOutbox(box, storage);
    setPendingCount(persistedBox.length);
    scheduleBackgroundFlush();
    const singular = LABELS[collection].toLowerCase();
    const label = created.length === 1 ? singular : singular + "s";
    notify("Imported " + created.length + " " + label, "success");
    return created;
  };

  const updateRecord = (collection, id, patch, options = {}) => {
    if (!existuje(collection, id)) return false;
    const currentRecord = (dataRef.current[collection] || []).find((row) => row && row.id === id);
    if (shouldBlockLeadMutation(collection, currentRecord)) return false;
    /* Radek pro outbox se spocita synchronne z dataRef - ne uvnitr setData
       updateru. React negarantuje synchronni vykonani updateru (batching,
       concurrent), takze zachyceni v updateru mohlo enqueue tise vynechat
       a edit by se nikdy nesyncnul (review 2026-11, issue #54). */
    const patchedRows = patchRecord(dataRef.current[collection] || [], id, patch);
    const updatedRow = patchedRows.find((r) => r && r.id === id) || null;
    /* UI stav aplikujeme funkcionalne (spravne i pri zbatchovanych updaty),
       outbox payload nese synchronne spocitany radek. */
    zapsat(collection, (rows) => patchRecord(rows, id, patch));
    if (updatedRow) queueMutation(collection, "update", updatedRow);
    /* options.silent pro programaticke vedlejsi zapisy (napr. reconcile
       zaplacenosti faktury po ulozeni platby): bez nej by genericky toast
       vedlejsiho zapisu prebil toast hlavni akce a uzivatel videl "Invoice
       saved" misto "Payment saved" (peer visual-pass drobnost). */
    if (!options || options.silent !== true) notify(LABELS[collection] + " saved", "success");
    return true;
  };

  const removeRecord = (collection, id, options = {}) => {
    if (!existuje(collection, id)) return false;
    const currentRecord = (dataRef.current[collection] || []).find((row) => row && row.id === id);
    if (shouldBlockLeadMutation(collection, currentRecord)) return false;
    /* Stejny duvod jako updateRecord - tombstone se pocita synchronne. */
    const nextRows = softDeleteRecord(dataRef.current[collection] || [], id);
    const deletedRow = nextRows.find((r) => r && r.id === id) || null;
    zapsat(collection, (rows) => softDeleteRecord(rows, id));
    if (deletedRow) queueMutation(collection, "remove", deletedRow);
    /* options.silent pro davkove mazani (demo wipe): bez nej by 20+ zaznamu
       vypadlo 20+ toastu a prebil bychom summary toast hlavni akce. */
    if (!options || options.silent !== true) notify(LABELS[collection] + " deleted", "success");
    return true;
  };

  const removePaymentRecords = (ids) => {
    if (!scopeReady.current || !Array.isArray(ids) || ids.length === 0) return [];
    const userId = scopeUserId.current ?? null;
    const epoch = scopeEpoch.current;
    const { rows, deleted } = softDeleteRecords(dataRef.current.payments, ids);
    if (deleted.length === 0) return [];

    const next = { ...dataRef.current, payments: rows };
    if (!ulozitOdolne(next, true, userId, epoch)) return [];
    setData((prev) =>
      epoch === scopeEpoch.current && scopeUserId.current === userId ? next : prev
    );
    for (const record of deleted) queueMutation("payments", "remove", record);
    notify(deleted.length === 1 ? "Payment deleted" : `${deleted.length} payments deleted`, "success");
    return deleted;
  };

  const createSubscription = (fields) => addRecord("subscriptions", fields);
  const updateSubscription = (id, patch) => updateRecord("subscriptions", id, patch);
  const deleteSubscription = (id) => removeRecord("subscriptions", id);

  /* Konverze leadu na klienta + zakazku (faze 0 Inquiry) v jednom kroku. */
  const convertLeadToJob = (leadId) => {
    const lead = (dataRef.current.leads || []).find((l) => l && !l.smazano && l.id === leadId);
    if (!lead) return { ok: false, error: "Lead not found." };
    if (shouldBlockLeadMutation("leads", lead)) {
      return { ok: false, error: "Imported LinkedIn leads are read-only." };
    }

    /* Konverzni stav se primarne odvozuje z jobu: job.data.sourceLeadId je
       synchronizovany sloupec zaznamu, zatimco patch lead.data.convertedJobId
       se nikdy nesyncnu (leads jsou mimo SYNC_TABLES) a na jinem zarizeni
       neexistuje (review store medium). Lokalni lead patch zustava jen jako
       cache pro aktualni session. */
    const existingJob = (dataRef.current.jobs || []).find(
      (j) => j && !j.smazano && j.data && j.data.sourceLeadId === lead.id
    );
    if (existingJob) {
      return {
        ok: true,
        already: true,
        jobId: existingJob.id,
        clientId: existingJob.klient || (lead.data && lead.data.convertedClientId) || null,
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
    const userId = scopeUserId.current ?? null;
    const epoch = scopeEpoch.current;
    const storage = scopedLocalStorage(userId);

    /* Next stav se pocita synchronne z dataRef a persistence bezi mimo
       updater - React updaty musi byt ciste (stejny fix jako zapsat a
       convertProposalToJob, review sync high 2026-11). */
    const baseState = dataRef.current;
    const next = {
      ...baseState,
      clients: clientCreated ? [clientRecord, ...(baseState.clients || [])] : baseState.clients || [],
      jobs: [jobRecord, ...(baseState.jobs || [])],
      leads: patchRecord(
        baseState.leads || [],
        leadId,
        {
          ...conv.leadPatch,
          data: {
            ...(lead.data || {}),
            convertedClientId: clientRecord.id,
            convertedJobId: jobRecord.id,
            /* Undo konverze potrebuje znat puvodni fazi leadu a jestli klient
               vznikl konverzi (existujiciho klienta nesmime smazat). */
            conversionPrevStav: lead.stav || "new",
            conversionCreatedClient: clientCreated ? true : undefined,
          },
        },
        now
      ),
    };
    if (!ulozitOdolne(next, true, userId, epoch)) {
      return { ok: false, error: "Workspace changed while converting - try again." };
    }
    setData((prev) =>
      epoch === scopeEpoch.current && scopeUserId.current === userId ? next : prev
    );

    let box = readOutbox(storage);
    if (clientCreated) {
      box = enqueueOutbox(box, { collection: "clients", id: clientRecord.id, op: "create", record: clientRecord }, now);
    }
    box = enqueueOutbox(box, { collection: "jobs", id: jobRecord.id, op: "create", record: jobRecord }, now);
    const persistedBox = persistOutbox(box, storage);
    if (epoch === scopeEpoch.current && scopeUserId.current === userId) {
      setPendingCount(persistedBox.length);
      scheduleBackgroundFlush();
    }
    notify("Lead converted to Client & Job", "success");
    return { ok: true, client: clientRecord, job: jobRecord };
  };

  /* Undo konverze leadu: konverze je jedina destruktivni akce bez confirmu -
     omylem vytvoreny klient/job se neda vratit jinak nez rucnim mazanim a lead
     zustane navzdy won. Revert je bezpecny jen dokud na job nevznikla prace
     (sessions) ani faktury; klienta maze jen kdyz ho konverze sama zalozila. */
  const revertLeadConversion = (leadId) => {
    const lead = (dataRef.current.leads || []).find((l) => l && !l.smazano && l.id === leadId);
    if (!lead) return { ok: false, error: "Lead not found." };
    if (shouldBlockLeadMutation("leads", lead)) {
      return { ok: false, error: "Imported LinkedIn leads are read-only." };
    }
    const jobId = lead.data && lead.data.convertedJobId;
    const clientId = lead.data && lead.data.convertedClientId;
    if (!jobId) return { ok: false, error: "Lead is not converted." };
    const job = (dataRef.current.jobs || []).find((j) => j && !j.smazano && j.id === jobId);
    if (!job) return { ok: false, error: "Converted job no longer exists." };
    const sessions = job.data && Array.isArray(job.data.sessions) ? job.data.sessions : [];
    if (sessions.length > 0) {
      return { ok: false, error: "Cannot undo conversion - the job already has tracked time." };
    }
    const linkedInvoices = (dataRef.current.invoices || []).filter(
      (inv) => inv && !inv.smazano && String(inv.zakazka || "") === String(jobId)
    );
    if (linkedInvoices.length > 0) {
      return { ok: false, error: "Cannot undo conversion - the job already has invoices." };
    }
    const otherJobsOnClient = clientId
      ? (dataRef.current.jobs || []).filter(
          (j) => j && !j.smazano && j.id !== jobId && String(j.klient || "") === String(clientId)
        )
      : [];
    const deleteClient =
      Boolean(clientId) && lead.data && lead.data.conversionCreatedClient === true && otherJobsOnClient.length === 0;
    const now = new Date();
    const userId = scopeUserId.current ?? null;
    const epoch = scopeEpoch.current;
    const storage = scopedLocalStorage(userId);
    const baseState = dataRef.current;
    const nextData = { ...(lead.data || {}) };
    delete nextData.convertedClientId;
    delete nextData.convertedJobId;
    const prevStav = lead.data && lead.data.conversionPrevStav ? lead.data.conversionPrevStav : "meeting";
    delete nextData.conversionPrevStav;
    delete nextData.conversionCreatedClient;
    const next = {
      ...baseState,
      clients: deleteClient ? softDeleteRecord(baseState.clients || [], clientId, now) : baseState.clients || [],
      jobs: softDeleteRecord(baseState.jobs || [], jobId, now),
      leads: patchRecord(
        baseState.leads || [],
        leadId,
        { stav: prevStav, data: nextData },
        now
      ),
    };
    if (!ulozitOdolne(next, true, userId, epoch)) {
      return { ok: false, error: "Workspace changed while undoing - try again." };
    }
    setData((prev) =>
      epoch === scopeEpoch.current && scopeUserId.current === userId ? next : prev
    );
    let box = readOutbox(storage);
    const tombstoneJob = (next.jobs || []).find((j) => j && j.id === jobId);
    if (tombstoneJob) {
      box = enqueueOutbox(box, { collection: "jobs", id: jobId, op: "remove", record: tombstoneJob }, now);
    }
    if (deleteClient) {
      const tombstoneClient = (next.clients || []).find((c) => c && c.id === clientId);
      if (tombstoneClient) {
        box = enqueueOutbox(box, { collection: "clients", id: clientId, op: "remove", record: tombstoneClient }, now);
      }
    }
    const persistedBox = persistOutbox(box, storage);
    if (epoch === scopeEpoch.current && scopeUserId.current === userId) {
      setPendingCount(persistedBox.length);
      scheduleBackgroundFlush();
    }
    notify("Conversion undone - lead is back in the pipeline.", "success");
    return { ok: true };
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

    const userId = scopeUserId.current ?? null;
    const epoch = scopeEpoch.current;
    const storage = scopedLocalStorage(userId);
    /* Proposal patch pro outbox se pocita synchronne z dataRef - capture
       uvnitr setData updateru podleha React batchingu a enqueue by se mohl
       tise vynechat (stejny fix jako updateRecord, issue #54). */
    const proposalPatchInput = {
      ...conv.proposalPatch,
      data: {
        ...(proposal.data || {}),
        stav: "approved",
        convertedJobId: jobRecord.id,
        convertedInvoiceId: invoiceRecord ? invoiceRecord.id : null,
        decidedAt: localDate(now),
      },
    };
    const patchedProposals = patchRecord(dataRef.current.proposals || [], proposalId, proposalPatchInput, now);
    const updatedProposal = patchedProposals.find((p) => p && p.id === proposalId) || null;
    /* I/O nesmi bezet uvnitr React state updateru - updater muze bezet vicekrat
       (StrictMode/konkurentni render) a duplikoval by zapisy. Persistence se
       pocita synchronne z dataRef (stejny pattern jako removePaymentRecords).
       Pozor: zadna predcasna dataRef mutace pred sestavenim nextState -
       driv tu bylo pridani jobRecord do dataRef a pak nextState z NOVEHO
       dataRef, coz job/invoice do pole vlozilo dvakrat (vlna 40 audit bug:
       jeden klik na Convert to Job vytvoril duplicitni job a fakturu). */
    const baseState = dataRef.current;
    const nextState = {
      ...baseState,
      jobs: [jobRecord, ...(baseState.jobs || [])],
      invoices: invoiceRecord
        ? [invoiceRecord, ...(baseState.invoices || [])]
        : baseState.invoices || [],
      proposals: patchRecord(baseState.proposals || [], proposalId, proposalPatchInput, now),
    };
    if (!ulozitOdolne(nextState, true, userId, epoch)) {
      return { ok: false, error: "Workspace changed while converting - try again." };
    }
    setData((prev) =>
      epoch === scopeEpoch.current && scopeUserId.current === userId ? nextState : prev
    );

    let box = readOutbox(storage);
    box = enqueueOutbox(box, { collection: "jobs", id: jobRecord.id, op: "create", record: jobRecord }, now);
    if (invoiceRecord) {
      box = enqueueOutbox(box, { collection: "invoices", id: invoiceRecord.id, op: "create", record: invoiceRecord }, now);
    }
    if (updatedProposal) {
      box = enqueueOutbox(box, { collection: "proposals", id: updatedProposal.id, op: "update", record: updatedProposal }, now);
    }
    const persistedBox = persistOutbox(box, storage);
    if (epoch === scopeEpoch.current && scopeUserId.current === userId) {
      setPendingCount(persistedBox.length);
      scheduleBackgroundFlush();
    }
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

  const replaceAllData = (nextData, options = {}) => {
    if ("expectedUserId" in options && (!scopeReady.current || options.expectedUserId !== scopeUserId.current)) {
      throw new Error("The active account changed before restore.");
    }
    resetEpoch.current += 1;
    const src = nextData && typeof nextData === "object" ? nextData : {};
    const next = { ...EMPTY };
    /* Obnova zalohy je explicitni rozhodnuti uzivatele, ze obsah souboru je
       pravda. Bez re-stampu by pristi pull mergeCollection posuzoval radky
       podle puvodniho znemeno a novejsi serverove verze by obnovu tise
       prepsaly; bez outbox fronty by se navic nikdy nepropsala na server.
       Proto kazdy radek dostane cerstve znemeno a zaradi se jako update. */
    const now = new Date();
    const restored = buildRestoreData(src, Object.keys(EMPTY), now);
    for (const key of Object.keys(EMPTY)) {
      next[key] = restored[key];
    }
    /* previous se musi cist PRED ulozitOdolne - to prepise dataRef.current
       na next, takze pozdejsi cteni by vratilo identicky snapshot a tombstony
       za radky chybejici v zaloze by se nikdy negenerovaly (zombie rows
       resurrectujici se na serveru i ostatnich zarizenich). */
    const previous = dataRef.current;
    setData(next);
    ulozitOdolne(next, true);
    const storage = scopedLocalStorage(scopeUserId.current ?? null);
    /* Fronta se NEPIPOJUJE k existujici - obnova zalohy je nova pravda a stare
       pending mutace by ji znehodnotily (review store medium). Zaloha je navic
       uplny snapshot: radky, ktere lokalne existovaly, ale v zaloze chybi,
       se maji smazat - jinak by se po pushu objevily zpet na serveru i na
       ostatnich zarizenich. Generujeme pro ne tombstones. */
    const plan = buildRestoreOutboxPlan(previous, next, Object.keys(SYNC_TABLES), options.serverIds, now);
    let box = [];
    for (const entry of plan) {
      box = enqueueOutbox(box, entry, now);
    }
    persistOutbox(box, storage, { merge: false });
    setPendingCount(box.length);
    scheduleBackgroundFlush();
    scopeReady.current = true;
    setScopeLoaded(true);
    return next;
  };

  const clearAllData = () => {
    resetEpoch.current += 1;
    const cleared = { ...EMPTY };
    setData(cleared);
    const userId = scopeUserId.current ?? null;
    /* Wipe timestamp: bez nej by zapis ve druhem tabu (merge-on-write, vlna 37)
       resuscitoval prave smazana data - merge nevi, ze prazdna cache je zamer.
       Radky starsi nez tento okamzik se pri merge zahazuji. */
    try {
      scopedLocalStorage(userId)?.setItem(WIPE_KEY, new Date().toISOString());
    } catch {
      /* private mode */
    }
    writeCache(cleared, userId);
    clearWorkspaceIDB(undefined, workspaceStorageKey(userId));
    dataRef.current = cleared;
    scopeReady.current = true;
    setScopeLoaded(true);
    writeOutbox([], scopedLocalStorage(userId));
    setPendingCount(0);
    notify("Workspace cleared", "success");
  };

  /* Dead-letter inspekce (review 2026-12): polozky, ktere trvale padaji
     (poison rows - cap 25 pokusu) zustanou ve fronte navzdy a bez UI je
     uzivatel nikdy neuvidi ani nemuze resit. Nabizime retry (reset pokusu)
     a zahozeni (uzivatel bere ztratu zmeny vedomne). */
  const listOutboxDeadLetters = () => {
    const userId = scopeUserId.current ?? null;
    const box = readOutbox(scopedLocalStorage(userId));
    return box.filter(isDeadLetter).map((item) => ({
      key: item.key,
      collection: item.collection,
      id: item.id,
      op: item.op,
      queuedAt: item.queuedAt || null,
      attempts: Number(item.attempts) || 0,
      record: item.record || null,
    }));
  };

  const retryDeadLetter = (key) => {
    const userId = scopeUserId.current ?? null;
    const storage = scopedLocalStorage(userId);
    const box = readOutbox(storage);
    /* R6 (final review): retry musi smazat i nextAttemptAt - jinak backoff
       brana polozku znovu preskoci a manualni retry je fakticky no-op.
       Bezpecnostni invariant z H1 zde nehrozi: creates uz nezavisi na
       citaci attempts, vsechny zapisy jedou CAS arbitraci. */
    const next = box.map((item) =>
      item && item.key === key ? { ...item, attempts: 0, nextAttemptAt: null } : item
    );
    if (next.some((item, i) => item !== box[i])) {
      persistOutbox(next, storage, { merge: false });
      setPendingCount(readOutbox(storage).length);
      scheduleBackgroundFlush();
      notify("Retrying failed sync item", "success");
      return { ok: true };
    }
    return { ok: false, error: "Item not found in outbox." };
  };

  const discardDeadLetter = (key) => {
    const userId = scopeUserId.current ?? null;
    const storage = scopedLocalStorage(userId);
    const box = readOutbox(storage);
    const target = box.find((item) => item && item.key === key);
    if (!target) return { ok: false, error: "Item not found in outbox." };
    const next = box.filter((item) => item && item.key !== key);
    /* merge=false zamerny: zahozeni je absolutni zapis, jinak by merge s
       tim, co si precetl druhy tab, zahozenou polozku zresurrectoval. */
    persistOutbox(next, storage, { merge: false });
    setPendingCount(readOutbox(storage).length);
    notify("Failed sync item discarded - its change will not reach the server", "info");
    return { ok: true, discarded: { collection: target.collection, id: target.id, op: target.op } };
  };


  const value = {
    data,
    scopeLoaded,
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
    removePaymentRecords,
    createSubscription,
    updateSubscription,
    deleteSubscription,
    convertLeadToJob,
    revertLeadConversion,
    convertProposalToJob,
    logFocusSession,
    replaceAllData,
    importData: replaceAllData,
    clearAllData,
    listOutboxDeadLetters,
    retryDeadLetter,
    discardDeadLetter,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore outside StoreProvider");
  return ctx;
}
