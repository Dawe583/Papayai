/* D106 - Offline Document & Receipt Vault v IndexedDB (papayai-blobs-v1).
   Bezpecna validace velikosti (max 8 MB) a MIME typu, pametovy fallback
   pri chybejici IndexedDB v testech nebo soukromem rezimu. Jen ASCII. */

import { newId } from "./records.js";

export const VAULT_DB_NAME = "papayai-blobs-v1";
const VAULT_DB_VERSION = 1;
export const VAULT_STORE = "attachments";
export const VAULT_INDEX_ENTITY = "entityKey";
export const MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024;

export const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/csv",
  "application/json",
];

const EXT_TO_MIME = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  txt: "text/plain",
  csv: "text/csv",
  json: "application/json",
};

/* Pametovy fallback je sdileny napric ucty a drzi File objekty (do 8 MB/kus)
   po celou session - zamerne: slouzi jen kdyz je IndexedDB nedostupna
   (private mode/testy) a alternativa je okamzita ztrata blobu. Spravce
   pristupu je accountScope ve vsech ctenich. Orphan bloby: smazani entity
   (zakazky/klienta) necaskuje mazani priloh, protoze entities nevidi na
   vault a prilohy k sobe nemaji TTL. Kaskadove mazani pri delete entity
   zustava mimo scope (mazaci cesty store prilohy neznaji), ale orphans
   uklizet lze zpetne: cleanupOrphanAttachments projede vault a smaze
   prilohy, jejichz entita uz v datech neexistuje (nebo je soft-smazana). */
const DEFAULT_MEMORY_VAULT = new Map();

/* Cap pametoveho fallbacku (review misc low): bez nej by az 8 MB File objekty
   zustaly pripnute po celou session a dlouhe prace bez IndexedDB (private
   mode) by zratovaly pamet. Limit drzi pocet polozek i celkovou velikost;
   nejstarsi zaznamy se evictuji. Data-loss tradeoff je vedome prijaty -
   memory fallback je sam o sobe ephemeral (prezije jen do zavreni tabu),
   takze evicce meni jen cas ztraty, ne jeji existenci. Persistentni cesta
   (IndexedDB) cap nema. */
const MEMORY_VAULT_MAX_ENTRIES = 20;
const MEMORY_VAULT_MAX_BYTES = 32 * 1024 * 1024;

function memoryVaultPut(store, id, item) {
  if (!store || typeof store.set !== "function") return;
  store.set(id, item);
  /* Map iteruje v poradi vlozeni - prvni zaznam je nejstarsi. */
  while (store.size > MEMORY_VAULT_MAX_ENTRIES) {
    const oldest = store.keys().next();
    if (oldest.done) break;
    store.delete(oldest.value);
  }
  let total = 0;
  for (const row of store.values()) {
    total += (row && row.size) || 0;
  }
  while (total > MEMORY_VAULT_MAX_BYTES && store.size > 1) {
    const oldest = store.keys().next();
    if (oldest.done) break;
    const row = store.get(oldest.value);
    total -= (row && row.size) || 0;
    store.delete(oldest.value);
  }
}

function cleanStr(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

/* Slozi stabilni klic entity typu "job:<id>", "client:<id>", "invoice:<id>". */
export function makeEntityKey(entityType, entityId) {
  const type = cleanStr(entityType).toLowerCase();
  const id = cleanStr(entityId);
  if (!type || !id) return "";
  return type + ":" + id;
}

/* Formatovani velikosti souboru pro UI (B, KB, MB). */
export function formatFileSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  if (n < 1024) return Math.round(n) + " B";
  if (n < 1024 * 1024) {
    return (n / 1024).toFixed(1).replace(/\.0$/, "") + " KB";
  }
  return (n / (1024 * 1024)).toFixed(1).replace(/\.0$/, "") + " MB";
}

/* Normalizuje MIME typ ze souboru nebo pripony (bez parametru charset). */
export function normalizeMimeType(file, fallbackName = "") {
  if (!file || typeof file !== "object") return "";
  const rawType = cleanStr(file.type).split(";")[0].trim().toLowerCase();
  if (rawType === "image/jpg") return "image/jpeg";
  if (rawType) return rawType;

  const fileName = cleanStr(file.name || fallbackName).toLowerCase();
  const dotIdx = fileName.lastIndexOf(".");
  if (dotIdx > 0 && dotIdx < fileName.length - 1) {
    const ext = fileName.slice(dotIdx + 1);
    return EXT_TO_MIME[ext] || "";
  }
  return "";
}

export function isImageMime(mime) {
  return ["image/png", "image/jpeg", "image/webp"].includes(cleanStr(mime).toLowerCase());
}

export function isPdfMime(mime) {
  return cleanStr(mime).toLowerCase() === "application/pdf";
}

export function isPreviewableMime(mime) {
  return isImageMime(mime) || isPdfMime(mime);
}

/* Validace prilohy pred ulozenim (max 8 MB, povolene MIME typy). */
export function validateAttachment(file, fallbackName = "") {
  if (!file || typeof file !== "object") {
    return { ok: false, error: "Select a file to attach.", mime: "", size: 0, name: "" };
  }
  const size = Number(file.size);
  if (!Number.isFinite(size) || size < 0) {
    return { ok: false, error: "Invalid file size.", mime: "", size: 0, name: "" };
  }
  if (size > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      error: "File exceeds the 8 MB limit.",
      mime: "",
      size,
      name: cleanStr(file.name || fallbackName) || "attachment",
    };
  }
  const mime = normalizeMimeType(file, fallbackName);
  if (!ALLOWED_MIME_TYPES.includes(mime)) {
    return {
      ok: false,
      error: "Unsupported file type. Allowed: PDF, PNG, JPG, WebP, TXT, CSV, JSON.",
      mime,
      size,
      name: cleanStr(file.name || fallbackName) || "attachment",
    };
  }
  const name = cleanStr(file.name || fallbackName) || "attachment";
  return { ok: true, error: "", mime, size, name };
}

function openVaultDB(idbFactory) {
  if (!idbFactory || typeof idbFactory.open !== "function") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = idbFactory.open(VAULT_DB_NAME, VAULT_DB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db) return;
          let store;
          if (!db.objectStoreNames || !db.objectStoreNames.contains(VAULT_STORE)) {
            store = db.createObjectStore(VAULT_STORE, { keyPath: "id" });
          } else if (req.transaction) {
            store = req.transaction.objectStore(VAULT_STORE);
          }
          if (
            store &&
            typeof store.createIndex === "function" &&
            (!store.indexNames || !store.indexNames.contains(VAULT_INDEX_ENTITY))
          ) {
            store.createIndex(VAULT_INDEX_ENTITY, VAULT_INDEX_ENTITY, { unique: false });
          }
        } catch {
          /* upgrade selhal, onerror nebo fallback vyresi pokracovani */
        }
      };
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function closeVaultDB(db) {
  try {
    if (db && typeof db.close === "function") db.close();
  } catch {
    /* zavreni nesmi shodit aplikaci */
  }
}

function sortAttachmentsDesc(rows) {
  return [...rows].sort((a, b) => {
    const ta = Date.parse((a && a.createdAt) || "");
    const tb = Date.parse((b && b.createdAt) || "");
    if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) return tb - ta;
    return 0;
  });
}

async function readAttachmentFromIDB(id, idbFactory) {
  const db = await openVaultDB(idbFactory);
  if (!db) return null;
  return new Promise((resolve) => {
    let done = false;
    const finish = (row) => {
      if (done) return;
      done = true;
      closeVaultDB(db);
      resolve(row || null);
    };
    try {
      const tx = db.transaction(VAULT_STORE, "readonly");
      const req = tx.objectStore(VAULT_STORE).get(id);
      req.onsuccess = () => finish(req.result && typeof req.result === "object" ? req.result : null);
      req.onerror = () => finish(null);
      tx.onabort = () => finish(null);
      tx.onerror = () => finish(null);
    } catch {
      finish(null);
    }
  });
}

function resolveOptions(options) {
  const opts = options && typeof options === "object" ? options : {};
  const userId = cleanStr(opts.userId);
  return {
    idbFactory: Object.prototype.hasOwnProperty.call(opts, "idbFactory")
      ? opts.idbFactory
      : globalThis.indexedDB,
    memoryStore: opts.memoryStore instanceof Map ? opts.memoryStore : DEFAULT_MEMORY_VAULT,
    accountScope: userId ? "user:" + userId : "guest",
    now: opts.now instanceof Date ? opts.now : opts.now ? new Date(opts.now) : new Date(),
  };
}

/* Ulozi prilohu do IndexedDB papayai-blobs-v1 (nebo pametoveho fallbacku). */
export async function saveAttachment({ entityType, entityId, file, name } = {}, options = {}) {
  const entityKey = makeEntityKey(entityType, entityId);
  if (!entityKey) {
    return { ok: false, error: "Missing target record." };
  }
  const check = validateAttachment(file, name);
  if (!check.ok) {
    return { ok: false, error: check.error };
  }

  const { idbFactory, memoryStore, accountScope, now } = resolveOptions(options);
  const item = {
    id: "att-" + newId().replace(/^local-/, ""),
    accountScope,
    entityKey,
    entityType: cleanStr(entityType).toLowerCase(),
    entityId: cleanStr(entityId),
    name: check.name,
    mime: check.mime,
    size: check.size,
    createdAt: now.toISOString(),
    blob: file,
  };

  const db = await openVaultDB(idbFactory);
  if (!db) {
    /* IndexedDB je nedostupna (private mode, blokovana) - trvale ulozeni
       nelze zarucit. Polozka zustane v pameti pro aktualni session, ale
       volajici musi vedet, ze prezije jen do zavreni tabu (issue #58). */
    memoryVaultPut(memoryStore, item.id, item);
    try {
      console.warn("papayai vault: IndexedDB unavailable, attachment kept in memory only -", item.id);
    } catch { /* konzole nesmi shodit aplikaci */ }
    return {
      ok: false,
      item,
      storage: "memory",
      error: "Persistent browser storage is unavailable. The attachment will be lost when the tab closes.",
    };
  }

  const written = await new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      closeVaultDB(db);
      resolve(ok);
    };
    try {
      const tx = db.transaction(VAULT_STORE, "readwrite");
      const store = tx.objectStore(VAULT_STORE);
      const req = store.put(item);
      if ("oncomplete" in tx) {
        tx.oncomplete = () => finish(true);
      } else {
        req.onsuccess = () => finish(true);
      }
      req.onerror = () => finish(false);
      tx.onabort = () => finish(false);
      tx.onerror = () => finish(false);
    } catch {
      finish(false);
    }
  });

  if (!written) {
    /* Silent downgrade do volatile memory byl ztrata dat: blob zmizel po
       reloadu, ale volajici hlasil uspech a uzivatel veril, ze priloha
       existuje (issue #58). Pametovy fallback se pouziva jen jako docasny
       buffer pro aktualni session, ale vysledek je ok:false, aby se
       uzivateli oznamilo, ze trvale ulozeni selhalo. */
    try {
      console.warn("papayai vault: IndexedDB write failed, attachment kept in memory only -", item.id);
    } catch { /* konzole nesmi shodit aplikaci */ }
    memoryVaultPut(memoryStore, item.id, item);
    return {
      ok: false,
      item,
      storage: "memory",
      error: "Attachment could not be saved permanently (browser storage is unavailable or full). It will be lost when the tab closes.",
    };
  }
  return { ok: true, item, storage: "idb" };
}

/* Nacte vsechny prilohy pro danou entitu, serazene od nejnovejsi. */
export async function listAttachments(entityType, entityId, options = {}) {
  const entityKey = makeEntityKey(entityType, entityId);
  if (!entityKey) return [];

  const { idbFactory, memoryStore, accountScope } = resolveOptions(options);
  const memMatches = Array.from(memoryStore.values()).filter(
    (row) => row && row.entityKey === entityKey && row.accountScope === accountScope
  );

  const db = await openVaultDB(idbFactory);
  if (!db) {
    return sortAttachmentsDesc(memMatches);
  }

  const idbRows = await new Promise((resolve) => {
    let done = false;
    const finish = (rows) => {
      if (done) return;
      done = true;
      closeVaultDB(db);
      resolve(Array.isArray(rows) ? rows : []);
    };
    try {
      const tx = db.transaction(VAULT_STORE, "readonly");
      const store = tx.objectStore(VAULT_STORE);
      let req;
      if (typeof store.index === "function") {
        try {
          req = store.index(VAULT_INDEX_ENTITY).getAll(entityKey);
        } catch {
          req = typeof store.getAll === "function" ? store.getAll() : null;
        }
      } else if (typeof store.getAll === "function") {
        req = store.getAll();
      }
      if (!req) {
        finish([]);
        return;
      }
      req.onsuccess = () => {
        const res = Array.isArray(req.result) ? req.result : [];
        finish(res.filter((row) => row && row.entityKey === entityKey && row.accountScope === accountScope));
      };
      req.onerror = () => finish([]);
      tx.onabort = () => finish([]);
      tx.onerror = () => finish([]);
    } catch {
      finish([]);
    }
  });

  const byId = new Map();
  for (const row of idbRows) byId.set(row.id, row);
  for (const row of memMatches) byId.set(row.id, row);
  return sortAttachmentsDesc(Array.from(byId.values()));
}

/* Nacte jednu prilohu podle id. */
export async function getAttachment(id, options = {}) {
  const cleanId = cleanStr(id);
  if (!cleanId) return null;

  const { idbFactory, memoryStore, accountScope } = resolveOptions(options);
  if (memoryStore.has(cleanId)) {
    const row = memoryStore.get(cleanId);
    return row && row.accountScope === accountScope ? row : null;
  }

  const row = await readAttachmentFromIDB(cleanId, idbFactory);
  return row && row.accountScope === accountScope ? row : null;
}

/* Smaze prilohu podle id z IndexedDB i pametoveho fallbacku. */
export async function deleteAttachment(id, options = {}) {
  const cleanId = cleanStr(id);
  if (!cleanId) return false;

  const { idbFactory, memoryStore, accountScope } = resolveOptions(options);
  const memoryRow = memoryStore.get(cleanId);
  if (memoryRow && memoryRow.accountScope !== accountScope) return false;
  const idbRow = await readAttachmentFromIDB(cleanId, idbFactory);
  if (idbRow && idbRow.accountScope !== accountScope) return false;
  const hadMem = Boolean(memoryRow && memoryRow.accountScope === accountScope);
  const hadIdb = Boolean(idbRow && idbRow.accountScope === accountScope);
  if (!hadMem && !hadIdb) return false;
  if (hadMem) memoryStore.delete(cleanId);
  if (!hadIdb) return true;

  const db = await openVaultDB(idbFactory);
  if (!db) return hadMem;

  const deletedIdb = await new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      closeVaultDB(db);
      resolve(ok);
    };
    try {
      const tx = db.transaction(VAULT_STORE, "readwrite");
      const store = tx.objectStore(VAULT_STORE);
      const req = store.delete(cleanId);
      if ("oncomplete" in tx) {
        tx.oncomplete = () => finish(true);
      } else {
        req.onsuccess = () => finish(true);
      }
      req.onerror = () => finish(false);
      tx.onabort = () => finish(false);
      tx.onerror = () => finish(false);
    } catch {
      finish(false);
    }
  });

  return deletedIdb || hadMem;
}

/* Smazani VSECH priloh v account scope - pro "Clear local data" wipe.
   Bez teto funkce zustaly uctenky a doklady v IndexedDB i po vymazani
   workspace (privacy bug 2026-12: user prodavajici zarizeni nebo predavajici
   ucet nemel jak se dat zbavit). Vraci pocet smazanych; chyby jsou tiche,
   wipe je best-effort stejne jako zbytek vault vrstvy. */
export async function clearVaultAttachments(options = {}) {
  const rows = await listAllAttachments(options);
  let deleted = 0;
  for (const row of rows) {
    if (row && row.id && (await deleteAttachment(row.id, options))) deleted += 1;
  }
  return deleted;
}

/* Vsechny prilohy v aktualnim account scope - potreba pro cleanup a
   diagnostiku. Slouci IndexedDB i memory fallback, IDB ma prednost. */
export async function listAllAttachments(options = {}, readErrors = null) {
  const { idbFactory, memoryStore, accountScope } = resolveOptions(options);
  const memRows = Array.from(memoryStore.values()).filter(
    (row) => row && row.accountScope === accountScope
  );

  const db = await openVaultDB(idbFactory);
  if (!db) {
    if (idbFactory) readErrors?.push({ message: "Vault unavailable" });
    return sortAttachmentsDesc(memRows);
  }

  const idbRows = await new Promise((resolve) => {
    let done = false;
    const finish = (rows) => {
      if (done) return;
      done = true;
      closeVaultDB(db);
      if (!rows) readErrors?.push({ message: "Vault read failed" });
      resolve(Array.isArray(rows) ? rows : []);
    };
    try {
      const tx = db.transaction(VAULT_STORE, "readonly");
      const store = tx.objectStore(VAULT_STORE);
      const req = typeof store.getAll === "function" ? store.getAll() : null;
      if (!req) {
        finish(null);
        return;
      }
      req.onsuccess = () => {
        const res = Array.isArray(req.result) ? req.result : [];
        finish(res.filter((row) => row && row.accountScope === accountScope));
      };
      req.onerror = () => finish(null);
      tx.onabort = () => finish(null);
      tx.onerror = () => finish(null);
    } catch {
      finish(null);
    }
  });

  const byId = new Map();
  for (const row of idbRows) byId.set(row.id, row);
  for (const row of memRows) byId.set(row.id, row);
  return sortAttachmentsDesc(Array.from(byId.values()));
}

/* Zpetna uklid orphan priloh: entita typu job/payment/client/proposal/contract
   uz neexistuje (nebo je soft-smazena), priloha v IDB ale zustava a zere
   kvotu. Entitytype mimo tyto kolekce (invoice apod.) se konzervativne
   preskoci - bez zname kolekce nelze bezpecne rozhodnout. Vraci pocitadla
   pro UI report. */
const ORPHAN_COLLECTIONS = {
  job: "jobs",
  payment: "payments",
  client: "clients",
  proposal: "proposals",
  contract: "contracts",
};

export async function cleanupOrphanAttachments(data, options = {}) {
  const source = data && typeof data === "object" ? data : {};
  const liveIds = {};
  for (const [entityType, collection] of Object.entries(ORPHAN_COLLECTIONS)) {
    const rows = Array.isArray(source[collection]) ? source[collection] : [];
    liveIds[entityType] = new Set(rows.filter((row) => row && row.id && !row.smazano).map((row) => String(row.id)));
  }

  const all = await listAllAttachments(options);
  const result = { scanned: all.length, removed: 0, errors: [] };
  for (const row of all) {
    if (!row || typeof row.entityKey !== "string") continue;
    const sep = row.entityKey.indexOf(":");
    if (sep <= 0) continue;
    const entityType = row.entityKey.slice(0, sep);
    const entityId = row.entityKey.slice(sep + 1);
    const live = liveIds[entityType];
    if (!live) continue; /* neznamy typ - konzervativne zustava */
    if (live.has(entityId)) continue;
    try {
      const ok = await deleteAttachment(row.id, options);
      if (ok) result.removed += 1;
    } catch (err) {
      result.errors.push({ id: row.id, message: (err && err.message) || "delete failed" });
    }
  }
  return result;
}

/* --- Backup export/import priloh (review misc medium: backup omitoval vault) ---
   Bloby se serializuji jako base64. Export cteme pres listAllAttachments,
   import zapisuje raw put se zachovanim id/createdAt - restore semantika
   je "zaloha je pravda" pro existujici prilohy, neduplikuje zaznamy.
   Bez browserovych API (FileReader/atob nemusi existovat v testech). */

function bytesToBase64(bytes) {
  let out = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    out += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  }
  /* btoa je v browseru i novem Node; fallback pro prostredi bez nej. */
  if (typeof btoa === "function") return btoa(out);
  return Buffer.from(bytes).toString("base64");
}

function base64ToBytes(text) {
  if (typeof atob === "function") {
    const bin = atob(text);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  return new Uint8Array(Buffer.from(text, "base64"));
}

async function blobToBase64(blob) {
  if (!blob || typeof blob.arrayBuffer !== "function") return null;
  const buf = await blob.arrayBuffer();
  return bytesToBase64(new Uint8Array(buf));
}

/* Vrati {attachments, totalBytes, errors}. attachments: pole serializovanych
   zaznamu {id, entityType, entityId, name, mime, size, createdAt, dataBase64}.
   Prilohy bez citelneho blobu se preskakuji do errors, export nezhavaruje. */
export async function exportVaultAttachments(options = {}) {
  const attachments = [];
  const errors = [];
  const rows = await listAllAttachments(options, errors);
  let totalBytes = 0;
  for (const row of rows) {
    try {
      const dataBase64 = await blobToBase64(row && row.blob);
      if (!dataBase64) {
        errors.push({ id: row && row.id, message: "blob unreadable" });
        continue;
      }
      totalBytes += row.size || 0;
      attachments.push({
        id: row.id,
        entityType: row.entityType,
        entityId: row.entityId,
        name: row.name,
        mime: row.mime,
        size: row.size,
        createdAt: row.createdAt,
        dataBase64,
      });
    } catch (err) {
      errors.push({ id: row && row.id, message: (err && err.message) || "read failed" });
    }
  }
  return { attachments, totalBytes, errors };
}

async function putRawAttachment(db, item) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      resolve(ok);
    };
    try {
      const tx = db.transaction(VAULT_STORE, "readwrite");
      const store = tx.objectStore(VAULT_STORE);
      /* Kontrola vlastnika a zapis musi byt v jedne transakci. */
      const read = store.get(item.id);
      read.onerror = () => finish(false);
      read.onsuccess = () => {
        if (read.result && read.result.accountScope !== item.accountScope) {
          finish(false);
          return;
        }
        try {
          const put = store.put(item);
          put.onerror = () => finish(false);
          if ("oncomplete" in tx) tx.oncomplete = () => finish(true);
          else put.onsuccess = () => finish(true);
        } catch {
          finish(false);
        }
      };
      tx.onabort = () => finish(false);
      tx.onerror = () => finish(false);
    } catch {
      finish(false);
    }
  });
}

/* Import serializovanych priloh z backupu. Zapisuje primo (zachova id a
   createdAt); scope se prevezme z options/accountScope importere - priloha
   patri tomu, kdo zalohu obnovuje. memoryOnly znamena netrvaly zapis. */
export async function importVaultAttachments(entries, options = {}) {
  const result = { imported: 0, skipped: 0, errors: [] };
  if (!Array.isArray(entries)) return result;
  const { idbFactory, memoryStore, accountScope } = resolveOptions(options);
  const db = await openVaultDB(idbFactory);
  result.memoryOnly = !db;
  try {
    for (const entry of entries) {
      if (!entry || typeof entry.id !== "string" || typeof entry.dataBase64 !== "string") {
        result.skipped += 1;
        continue;
      }
      try {
        const bytes = base64ToBytes(entry.dataBase64);
        if (!bytes.length || bytes.length > MAX_ATTACHMENT_BYTES) {
          result.errors.push({ id: entry.id, message: "Invalid attachment size" });
          continue;
        }
        const blob = new Blob([bytes], { type: cleanStr(entry.mime) || "application/octet-stream" });
        const item = {
          id: entry.id,
          accountScope,
          entityKey: makeEntityKey(entry.entityType, entry.entityId),
          entityType: cleanStr(entry.entityType).toLowerCase(),
          entityId: cleanStr(entry.entityId),
          name: cleanStr(entry.name) || "attachment",
          mime: cleanStr(entry.mime) || "application/octet-stream",
          size: bytes.length,
          createdAt: cleanStr(entry.createdAt) || new Date().toISOString(),
          blob,
        };
        if (!db) {
          const existing = memoryStore.get(item.id);
          if (existing && existing.accountScope !== accountScope) {
            result.errors.push({ id: entry.id, message: "Attachment id already in use" });
            continue;
          }
          memoryVaultPut(memoryStore, item.id, item);
          result.imported += 1;
          continue;
        }
        const ok = await putRawAttachment(db, item);
        if (ok) result.imported += 1;
        else result.errors.push({ id: entry.id, message: "idb write failed" });
      } catch (err) {
        result.errors.push({ id: entry.id, message: (err && err.message) || "decode failed" });
      }
    }
  } finally {
    closeVaultDB(db);
  }
  return result;
}
