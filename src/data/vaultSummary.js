/* M2 - cista logika centralniho Document Vault prehledu: spojeni priloh
   z IndexedDB s rodicovskymi zaznamy ve storeData, detekce osirelych
   priloh (chybici nebo soft-smazany rodic), pocty podle typu a soucet
   velikosti v bytech. Bez Reactu a DOM, pouze ASCII. */

import { money } from "./format.js";

const ENTITY_CONFIG = {
  payment: { collection: "payments", label: "Payment", route: "#cash" },
  job: { collection: "jobs", label: "Job", route: "#jobs" },
  client: { collection: "clients", label: "Client", route: "#clients" },
  invoice: { collection: "invoices", label: "Invoice", route: "#cash" },
};

function cleanStr(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

/* Extrahuje dvojici (entityType, entityId) z prilohy, s fallbackem na entityKey. */
function parseEntityRef(attachment) {
  let entityType = cleanStr(attachment && attachment.entityType).toLowerCase();
  let entityId = cleanStr(attachment && attachment.entityId);
  if ((!entityType || !entityId) && typeof (attachment && attachment.entityKey) === "string") {
    const sep = attachment.entityKey.indexOf(":");
    if (sep > 0) {
      if (!entityType) entityType = cleanStr(attachment.entityKey.slice(0, sep)).toLowerCase();
      if (!entityId) entityId = cleanStr(attachment.entityKey.slice(sep + 1));
    }
  }
  return { entityType, entityId };
}

/* Sestavi mapy zivych (nesmazanych) zaznamu podle id pro rychle vyhledavani O(1). */
function indexLiveRecords(storeData) {
  const src = storeData && typeof storeData === "object" ? storeData : {};
  const maps = {};
  for (const [type, cfg] of Object.entries(ENTITY_CONFIG)) {
    const map = new Map();
    const rows = Array.isArray(src[cfg.collection]) ? src[cfg.collection] : [];
    for (const row of rows) {
      if (!row || row.id == null || row.smazano) continue;
      map.set(String(row.id), row);
    }
    maps[type] = map;
  }
  return maps;
}

/* Citelny popisek rodicovskeho zaznamu pro zobrazeni v seznamu priloh. */
function formatParentLabel(entityType, parent, entityId) {
  if (!parent) return null;
  if (entityType === "payment") {
    const desc =
      cleanStr(parent.data && parent.data.popis) ||
      cleanStr(parent.popis) ||
      cleanStr(parent.cislo);
    const amountNum =
      parent.castka !== null && parent.castka !== undefined && parent.castka !== ""
        ? Number(parent.castka)
        : NaN;
    const currency =
      cleanStr(parent.data && parent.data.mena) || cleanStr(parent.mena) || "CZK";
    const amountText = Number.isFinite(amountNum) ? money(amountNum, currency) : "";
    if (desc && amountText) return desc + " (" + amountText + ")";
    if (desc) return desc;
    if (amountText) return "Payment " + amountText;
    return "Payment #" + entityId;
  }
  if (entityType === "job") {
    return cleanStr(parent.nazev) || cleanStr(parent.name) || "Job #" + entityId;
  }
  if (entityType === "client") {
    return (
      cleanStr(parent.jmeno) ||
      cleanStr(parent.name) ||
      cleanStr(parent.firma) ||
      "Client #" + entityId
    );
  }
  if (entityType === "invoice") {
    const num = cleanStr(parent.cislo);
    const desc = cleanStr(parent.data && parent.data.popis) || cleanStr(parent.popis);
    if (num && desc) return num + " - " + desc;
    if (num) return num;
    if (desc) return desc;
    return "Invoice #" + entityId;
  }
  return null;
}

function normalizedSize(att) {
  const raw = Number(att && att.size);
  if (Number.isFinite(raw) && raw > 0) return raw;
  const blobSize = Number(att && att.blob && att.blob.size);
  if (Number.isFinite(blobSize) && blobSize > 0) return blobSize;
  return 0;
}

/* Spoji seznam priloh se storeData, oznaci osirele zaznamy, spocita pocty
   podle typu a celkovou velikost v bytech. Vstupni pole ani objekty nemutuje. */
export function buildVaultItems(attachments, storeData) {
  const rows = Array.isArray(attachments) ? attachments : [];
  const liveMaps = indexLiveRecords(storeData);
  const counts = {
    all: 0,
    payment: 0,
    job: 0,
    client: 0,
    invoice: 0,
    orphaned: 0,
  };
  let totalBytes = 0;
  const items = [];

  for (const att of rows) {
    if (!att || typeof att !== "object") continue;
    const { entityType, entityId } = parseEntityRef(att);
    const cfg = ENTITY_CONFIG[entityType] || null;
    const liveMap = cfg ? liveMaps[entityType] : null;
    const parent = liveMap && entityId ? liveMap.get(entityId) || null : null;
    const orphaned = !parent;
    const size = normalizedSize(att);

    counts.all += 1;
    if (entityType in counts && entityType !== "all" && entityType !== "orphaned") {
      counts[entityType] += 1;
    }
    if (orphaned) {
      counts.orphaned += 1;
    }
    totalBytes += size;

    items.push({
      ...att,
      id: cleanStr(att.id),
      name: cleanStr(att.name) || "Unnamed attachment",
      mime: cleanStr(att.mime),
      size,
      createdAt: cleanStr(att.createdAt),
      entityType,
      entityId,
      entityLabel: cfg ? cfg.label : "Document",
      parentLabel: orphaned ? null : formatParentLabel(entityType, parent, entityId),
      parentRoute: orphaned || !cfg ? null : cfg.route,
      orphaned,
    });
  }

  return { items, counts, totalBytes };
}

/* Filtruje polozky z buildVaultItems podle kategorie: all, payment, job,
   client, invoice, orphaned. Pri neznamem/prazdnem filtru vraci vse. */
export function filterVaultItems(items, filter) {
  if (!Array.isArray(items)) return [];
  const key = cleanStr(filter).toLowerCase();
  if (!key || key === "all") return items.slice();
  if (key === "orphaned") return items.filter((item) => Boolean(item && item.orphaned));
  return items.filter((item) => Boolean(item && item.entityType === key));
}

/* Textove hledani v prilohach: nazev souboru, nadrazena entita (faktura,
   zakazka, klient), typ. Pri desitkach dokladu za rok nejrychlejsi cesta
   ke konkretni uctence (M1-VAULT). */
export function searchVaultItems(items, query) {
  if (!Array.isArray(items)) return [];
  const q = cleanStr(query).toLowerCase();
  if (!q) return items.slice();
  return items.filter((item) => {
    if (!item) return false;
    return [item.name, item.parentLabel, item.entityLabel]
      .filter(Boolean)
      .some((s) => String(s).toLowerCase().includes(q));
  });
}
