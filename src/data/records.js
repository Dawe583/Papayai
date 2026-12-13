/* D95 - cista logika mistnich zaznamu: vytvoreni, uprava, mekke smazani,
   slouceni se serverem a validace vstupu. Zadny React ani DOM; soubor
   nacte prosty node --test.
   Tvar radku kopiruje sloupce tabulek v supabase/migrations/0001_zaklad.sql,
   aby budouci sync byl obycejny upsert. */

import { lockInvoiceFx, normalizeInvoiceCurrency } from "./invoiceCurrency.js";

const FAZE_MAX = 7;

/* Cas zmeny jako ISO text. Prijima Date, cislo i text. */
function iso(now) {
  return (now instanceof Date ? now : new Date(now)).toISOString();
}

function seznam(list) {
  return Array.isArray(list) ? list : [];
}

function orez(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

/* Prazdny volitelny text se uklada jako null, stejne jako prazdny sloupec. */
function textNeboNull(value) {
  const s = orez(value);
  return s === "" ? null : s;
}

/* Mistni id. randomUUID chybi mimo secure context, proto fallback. */
export function newId(cryptoImpl = globalThis.crypto) {
  if (cryptoImpl && typeof cryptoImpl.randomUUID === "function") {
    return "local-" + cryptoImpl.randomUUID();
  }
  return (
    "local-" +
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).slice(2, 10) +
    Math.random().toString(36).slice(2, 10)
  );
}

/* Datum RRRR-MM-DD v mistnim case, vhodne pro sloupce typu date. */
export function localDate(now = new Date()) {
  const d = now instanceof Date ? now : new Date(now);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + month + "-" + day;
}

/* Novy radek kolekce. Klient dostane datum prvniho kontaktu (sloupec prvni).
   id, zmeneno a smazano urcuje vzdy tato funkce, ne volajici. */
/* Obnova zalohy: kazdy radek dostane cerstve znemeno. Bez toho by mergeCollection
   pri pristim pullu posuzoval radky podle puvodniho casu a novejsi serverove
   verze by obnovu tise prepsaly zpet. Cista funkce, zadny zapis ani sync. */
export function buildRestoreData(input, keys, now = new Date()) {
  const src = input && typeof input === "object" ? input : {};
  const stamp = (now instanceof Date ? now : new Date(now)).toISOString();
  const out = {};
  for (const key of Array.isArray(keys) ? keys : []) {
    const rows = Array.isArray(src[key]) ? src[key] : [];
    out[key] = rows.map((row) =>
      row && typeof row === "object" && row.id ? { ...row, zmeneno: stamp } : row
    );
  }
  return out;
}

export function createRecord(collection, fields, now = new Date()) {
  const base = collection === "clients" ? { prvni: localDate(now) } : {};
  return { ...base, ...fields, id: newId(), zmeneno: iso(now), smazano: false };
}

/* Zmena radku podle id. Nezname id vraci puvodni seznam beze zmeny. */
export function updateRecord(list, id, patch, now = new Date()) {
  const rows = seznam(list);
  if (!rows.some((row) => row && row.id === id)) return rows;
  return rows.map((row) =>
    row && row.id === id ? { ...row, ...patch, id: row.id, zmeneno: iso(now) } : row
  );
}

/* Mekke smazani: radek zustava, aby se smazani dalo propsat na server. */
export function softDeleteRecord(list, id, now = new Date()) {
  return updateRecord(list, id, { smazano: true }, now);
}

export function softDeleteRecords(list, ids, now = new Date()) {
  const rows = seznam(list);
  const targets = new Set(Array.isArray(ids) ? ids : []);
  if (targets.size === 0) return { rows, deleted: [] };

  const changedAt = iso(now);
  const deleted = [];
  const nextRows = rows.map((row) => {
    if (!row || row.smazano || !targets.has(row.id)) return row;
    const updated = { ...row, smazano: true, zmeneno: changedAt };
    deleted.push(updated);
    return updated;
  });
  return deleted.length > 0 ? { rows: nextRows, deleted } : { rows, deleted };
}

/* Cas zmeny jako cislo. Chybejici nebo necitelny cas je nejstarsi mozny. */
function casZmeny(row) {
  const t = Date.parse(row && row.zmeneno);
  return Number.isNaN(t) ? -Infinity : t;
}

/* Slouceni jedne kolekce. Paruje se podle id, radek jen v lokalu zustava,
   pri shode id vyhrava novejsi zmeneno (pri rovnosti server).
   server === null znamena, ze nacteni selhalo: lokal zustava beze zmeny.

   Volitelny `options.pendingKeys` (Set retezcu "collection:id") implementuje
   outbox-aware merge: lokalni edit, ktery jeste ceka ve fronte, by se pri
   pullu mohl ztratit, kdyby serverova verze nesla novsi zmeneno (napr. po
   flushi jineho zarizeni). Radek s pending zapisem v outboxu proto vzdycky
   vyhrava lokalni verzi - po uspesnem flushi pending zanikne a merge se
   vrati k cistemu LWW (review 2026-11, issue #54). Trigger dotkni_se uz
   zmeneno neprestempluje - klientem nesene casy editaci se zachovavaji,
   migrace 20261129140000. */
/* Vlna 37 audit - wipe-aware varianta mergeCollection. clearAllData v jednom
   tabu zapise wipe timestamp; radky, ktere v cache chybi a vznikly pred wipem,
   se pri merge zahodi - jinak by zapis ve druhem tabu resuscitoval smazana
   data. Radky pritomne v cache resi LWW jako vzdy; radky vznikle po wipu
   preziji. wipeTs null/0/NaN = zadny wipe, chovani identicke mergeCollection. */
export function mergeCollectionWipeAware(local, server, wipeTs, options = {}) {
  const threshold = Number.isFinite(wipeTs) ? wipeTs : 0;
  if (threshold <= 0) return mergeCollection(local, server, options);
  const serverIds = new Set(
    seznam(server)
      .filter((row) => row && row.id != null)
      .map((row) => String(row.id))
  );
  const filtered = seznam(local).filter((row) => {
    if (!row || row.id == null) return true;
    if (serverIds.has(String(row.id))) return true;
    return casZmeny(row) > threshold;
  });
  return mergeCollection(filtered, server, options);
}

export function mergeCollection(local, server, options = {}) {
  const mistni = seznam(local);
  if (!Array.isArray(server)) return mistni;

  const collection = typeof options.collection === "string" ? options.collection : null;
  const pendingKeys = options.pendingKeys instanceof Set ? options.pendingKeys : null;
  const isPending = (row) =>
    collection !== null &&
    pendingKeys !== null &&
    row &&
    row.id != null &&
    pendingKeys.has(collection + ":" + String(row.id));

  /* Dedupe podle id: duplicitni id v lokalnich i serverovych datech se
     propisovaly dal a zdvojovaly radky v UI i agregacich (review store low).
     Vyhrava zaznam s novejsim zmeneno, pri rovnosti prvni vyskyt. */
  const dedupe = (rows) => {
    const byId = new Map();
    const out = [];
    for (const row of rows) {
      if (!row || row.id == null) {
        out.push(row);
        continue;
      }
      const key = String(row.id);
      const pos = byId.get(key);
      if (pos === undefined) {
        byId.set(key, out.length);
        out.push(row);
      } else if (casZmeny(row) > casZmeny(out[pos])) {
        out[pos] = row;
      }
    }
    return out;
  };
  const mistniUniq = dedupe(mistni);

  const podleId = new Map();
  for (const row of mistniUniq) {
    if (row && row.id != null) podleId.set(String(row.id), row);
  }

  const naServeru = new Set();
  const slouceno = dedupe(server).map((row) => {
    if (!row || row.id == null) return row;
    naServeru.add(String(row.id));
    const muj = podleId.get(String(row.id));
    if (!muj) return row;
    if (isPending(muj)) return muj;
    /* Shoda razitek: implicitne vyhrava server/cache (konzervativni pro pull).
       V merge-on-write ceste zapsat() je lokalni strana vzdy cerstvejsi zapis
       tehoz radku (batch loop v jednom microtasku sdili ms razitko), proto
       preferLocal obraci tie-break - bez nej finalni persistovany stav
       posledniho zapisu davky prepsal vzdy zapis prvni (vlna 40 audit bug:
       recurring auto-issue persistoval posledniFakturace prvni periody). */
    if (casZmeny(muj) > casZmeny(row)) return muj;
    if (casZmeny(muj) === casZmeny(row) && options.preferLocal === true) return muj;
    return row;
  });

  /* Mistni radky bez protejsku jdou na zacatek, jsou to nejnovejsi zapisy. */
  const jenMistni = mistniUniq.filter((row) => !row || row.id == null || !naServeru.has(String(row.id)));
  return [...jenMistni, ...slouceno];
}

/* Outbox plan pro obnovu zalohy. Restore je uplny snapshot: kazdy radek
   zalohy dostane update (nebo remove, je-li oznaceny smazano) a kazdy radek,
   ktery lokalne existoval, ale v zaloze chybi, dostane tombstone - jinak by
   se po pushu znovu objevil na serveru i na ostatnich zarizenich. Fronta se
   buduje od nuly, stare pending mutace se zahazuji (review store medium).
   Cista funkce: vraci pole {collection, id, op, record} veci k enqueue. */
export function buildRestoreOutboxPlan(previous, restored, collections, serverIds, now) {
  /* Tombstony musi nest cerstve zmeneno (final review high #1): bez nej je
     sync povazuje za legacy bez kauzality, probe na zivem serverovem radku
     je konzervativne dropne a pritom je ackne - delete se na server nikdy
     nepropsal a radek se po pullu vzkrisil. Rozhodnuti smazat pada v okamzik
     restore, proto cas restore (stejny jako re-stamp obnovenych radku). */
  const stamp =
    now instanceof Date
      ? now.toISOString()
      : typeof now === "string" && now
        ? now
        : new Date().toISOString();
  const plan = [];
  const keys = Array.isArray(collections) ? collections : [];
  for (const collection of keys) {
    const backupIds = new Set(
      seznam(restored && restored[collection])
        .filter((row) => row && typeof row === "object" && row.id)
        .map((row) => String(row.id))
    );
    for (const row of seznam(restored && restored[collection])) {
      if (!row || typeof row !== "object" || !row.id) continue;
      plan.push({
        collection,
        id: row.id,
        op: row.smazano === true ? "remove" : "update",
        record: row,
      });
    }
    for (const row of seznam(previous && previous[collection])) {
      if (!row || typeof row !== "object" || !row.id) continue;
      if (backupIds.has(String(row.id))) continue;
      plan.push({
        collection,
        id: row.id,
        op: "remove",
        record: { id: row.id, smazano: true, zmeneno: stamp },
      });
    }
    /* Server-only radky (review store medium reziduum): radek vznikly na
       jinem zarizeni po poslednim syncu v previous neni, takze by tombstone
       nedostal a po pushu by zil dal. Volitelny ctyrty parametr serverIds
       (Set id per kolekce z fetchServerIds) je pokryje. Best-effort: bez
       serverIds se chovani nemeni. */
    const serverSet = serverIds && serverIds[collection];
    if (serverSet && typeof serverSet.has === "function") {
      for (const id of serverSet) {
        if (backupIds.has(String(id))) continue;
        plan.push({
          collection,
          id: String(id),
          op: "remove",
          record: { id: String(id), smazano: true, zmeneno: stamp },
        });
      }
    }
  }
  return plan;
}

/* Skutecne kalendarni datum ve tvaru RRRR-MM-DD. */
function jeDatum(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return (
    d.getUTCFullYear() === Number(m[1]) &&
    d.getUTCMonth() === Number(m[2]) - 1 &&
    d.getUTCDate() === Number(m[3])
  );
}

/* Validace zakazky. Vraci objekt { pole: anglicka zprava }, prazdny = platne. */
export function validateJob(input) {
  const v = input || {};
  const errors = {};

  if (orez(v.nazev) === "") errors.nazev = "Enter a job name.";

  const cena = orez(v.cena);
  if (cena !== "") {
    const n = Number(cena);
    if (!Number.isFinite(n) || n < 0) errors.cena = "Price must be a number, 0 or more.";
  }

  const faze = orez(v.faze);
  const f = Number(faze);
  if (faze === "" || !Number.isInteger(f) || f < 0 || f > FAZE_MAX) {
    errors.faze = "Choose one of the listed phases.";
  }

  const hourlyRate = orez(v.hourlyRate);
  if (hourlyRate !== "") {
    const hr = Number(hourlyRate);
    if (!Number.isFinite(hr) || hr < 0) errors.hourlyRate = "Hourly rate must be a number, 0 or more.";
  }

  /* Fakturacni zaokrouhleni: jen povolene incrementy v minutach, prazdne =
     exact billing. Obecne cislo ne - neznamena to nic standardniho a v UI
     je select, takze sem validne dorazi jen hodnoty z nabidky nebo importu. */
  const zaokr = orez(v.zaokrouhleni);
  if (zaokr !== "") {
    const z = Number(zaokr);
    if (![5, 10, 15, 30, 60].includes(z)) {
      errors.zaokrouhleni = "Rounding must be one of 5, 10, 15, 30 or 60 minutes.";
    }
  }

  const termin = orez(v.termin);
  if (termin !== "" && !jeDatum(termin)) {
    errors.termin = "Deadline must be a valid date in the format YYYY-MM-DD.";
  }

  /* zaloha/odhad jdou do numerickych DB sloupcu - neciselna hodnota z quick
     editu nebo importu by poisonovala batch upsert (review store low). */
  for (const [field, label] of [["zaloha", "Deposit"], ["odhad", "Estimate"]]) {
    const raw = orez(v[field]);
    if (raw !== "") {
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0) errors[field] = label + " must be a number, 0 or more.";
    }
  }

  return errors;
}

/* Validace klienta. Stejny tvar vysledku jako validateJob. */
export function validateClient(input) {
  const v = input || {};
  const errors = {};
  if (orez(v.jmeno) === "") errors.jmeno = "Enter a client name.";
  return errors;
}

/* Normalizuje polozky checklistu zakazky a vynecha prazdne texty. */
function normalizovatChecklist(list) {
  if (!Array.isArray(list)) return [];
  const items = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const text = orez(item.text);
    if (text === "") continue;
    const idRaw = orez(item.id);
    items.push({
      id: idRaw || newId(),
      text,
      done: Boolean(item.done),
    });
  }
  return items;
}

/* Prida novou polozku na konec checklistu zakazky bez mutace vstupu. */
export function addChecklistItem(checklist, text) {
  const rows = seznam(checklist);
  const clean = orez(text);
  if (clean === "") return [...rows];
  return [
    ...rows,
    {
      id: newId(),
      text: clean,
      done: false,
    },
  ];
}

/* Prepne priznak done u polozky checklistu podle id bez mutace vstupu. */
export function toggleChecklistItem(checklist, itemId) {
  const rows = seznam(checklist);
  const target = String(itemId ?? "");
  if (!rows.some((item) => item && String(item.id) === target)) return rows;
  return rows.map((item) =>
    item && String(item.id) === target ? { ...item, done: !Boolean(item.done) } : item
  );
}

/* Odstrani polozku checklistu podle id bez mutace vstupu. */
export function removeChecklistItem(checklist, itemId) {
  const rows = seznam(checklist);
  const target = String(itemId ?? "");
  if (!rows.some((item) => item && String(item.id) === target)) return rows;
  return rows.filter((item) => Boolean(item) && String(item.id) !== target);
}

export const CHECKLIST_PRESETS = Object.freeze([
  {
    id: "web-launch",
    label: "+ Web Launch",
    items: [
      "Discovery & architecture scope",
      "Design system & responsive UI",
      "Core implementation & CMS setup",
      "Performance, accessibility & SEO check",
      "DNS, SSL & production deploy",
      "Client handover & post-launch QA",
    ],
  },
  {
    id: "ai-agent-build",
    label: "+ AI Agent Build",
    items: [
      "Workflow mapping & prompt spec",
      "Data sources & tool integrations",
      "Guardrails & fallback handling",
      "Evaluation dataset & accuracy test",
      "Rate limits, logging & deployment",
      "Team walkthrough & monitoring",
    ],
  },
  {
    id: "ux-seo-audit",
    label: "+ UX & SEO Audit",
    items: [
      "Heuristic UX & funnel review",
      "Mobile usability & touch targets",
      "Core Web Vitals & speed trace",
      "Technical SEO, schema & metadata",
      "Prioritized action roadmap",
    ],
  },
]);

/* Prida profesni kroky ze sablony do checklistu bez duplicit a mutace vstupu. */
export function applyChecklistPreset(checklist, presetId) {
  const rows = seznam(checklist);
  const preset = CHECKLIST_PRESETS.find((item) => item.id === presetId);
  if (!preset) return [...rows];

  const seen = new Set(
    rows
      .map((item) => orez(item && item.text).toLowerCase())
      .filter(Boolean)
  );
  const additions = [];
  for (const label of preset.items) {
    const clean = orez(label);
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    additions.push({ id: newId(), text: clean, done: false });
  }
  return additions.length === 0 ? [...rows] : [...rows, ...additions];
}

/* Prevod overeneho vstupu formulare na sloupce tabulky zakazky vcetne
   dalsiKrok a checklist (0001_zaklad.sql). */
export function jobFields(input, existingJob) {
  const v = input || {};
  const cena = orez(v.cena);
  const dalsiKrok =
    v.dalsiKrok === undefined
      ? existingJob && existingJob.dalsiKrok != null
        ? textNeboNull(existingJob.dalsiKrok)
        : null
      : textNeboNull(v.dalsiKrok);
  const checklist = Array.isArray(v.checklist)
    ? normalizovatChecklist(v.checklist)
    : v.checklist === undefined && existingJob && Array.isArray(existingJob.checklist)
      ? existingJob.checklist.map((item) => (item && typeof item === "object" ? { ...item } : item))
      : [];
  /* cenatyp/odhad jsou DB sloupce (D110 A2). cenatyp zna jen fixed/hourly,
     jina hodnota se nezapise. Pri undefined editace zachova existujici
     hodnotu, stejne jako u dalsiKrok. */
  const cenatypRaw = orez(v.cenatyp ?? v.cenaTyp);
  const cenatypValid = cenatypRaw === "fixed" || cenatypRaw === "hourly" ? cenatypRaw : null;
  const cenatyp =
    v.cenatyp === undefined && v.cenaTyp === undefined
      ? existingJob && (existingJob.cenatyp || existingJob.cenaTyp) != null
        ? (orez(existingJob.cenatyp ?? existingJob.cenaTyp) || null)
        : null
      : cenatypValid;
  const odhadRaw = orez(v.odhad);
  const odhad =
    v.odhad === undefined
      ? existingJob && existingJob.odhad != null && Number.isFinite(Number(existingJob.odhad))
        ? Number(existingJob.odhad)
        : null
      : odhadRaw === "" || !Number.isFinite(Number(odhadRaw))
        ? null
        : Number(odhadRaw);
  /* Hodinova sazba zije v data.hourlyRate (D110 A2). data se merge-preservuji
     z existujici zakazky - sessions a ostatni klice zustavaji. 0/prazdne
     maze sazbu (billing bez sazby se nevystavuje). */
  const data = existingJob && existingJob.data && typeof existingJob.data === "object"
    ? { ...existingJob.data }
    : {};
  /* Vytvoreno zakazky zapisujeme pri prvnim vytvoreni do data JSONB -
     prezije sync (sloupce zakazky created_at nemaji) a Insights metrika
     "created in last 30 days" tak nemusi fallbackovat na termin. Editace
     hodnotu zachova, protoze data se merge-preservuji. */
  if (data.vytvoreno == null || data.vytvoreno === "") {
    const zdedene = existingJob && (existingJob.vytvoreno || existingJob.created_at);
    data.vytvoreno = zdedene ? String(zdedene).slice(0, 10) : localDate(new Date());
  }
  const hourlyRaw = orez(v.hourlyRate);
  if (hourlyRaw !== "" && Number.isFinite(Number(hourlyRaw)) && Number(hourlyRaw) > 0) {
    data.hourlyRate = Math.round(Number(hourlyRaw));
  } else if (v.hourlyRate !== undefined) {
    delete data.hourlyRate;
  }
  /* Fakturacni increment: opt-in rounding nahoru pri fakturaci casu. Prazdne/
     vymazane = exact. Ulozeno v data.zaokrouhleni, raw sessions netknute. */
  const zaokrRaw = orez(v.zaokrouhleni);
  if (zaokrRaw !== "" && Number.isFinite(Number(zaokrRaw)) && Number(zaokrRaw) >= 2) {
    data.zaokrouhleni = Math.floor(Number(zaokrRaw));
  } else if (v.zaokrouhleni !== undefined) {
    delete data.zaokrouhleni;
  }
  /* zaloha je DB sloupec stejne jako odhad - bez normalizace by se hodnota
     z formulare zahodila a deposit invoicing zustal nedostupny i po zadani
     castky (E2E 2026-12: feature byla pul-hotova, form ani jobFields zalohu
     neznaly). Prazdne = null, validaci cisla dela validateJob. */
  const zalohaRaw = orez(v.zaloha);
  const zaloha =
    v.zaloha === undefined
      ? existingJob && existingJob.zaloha != null && Number.isFinite(Number(existingJob.zaloha))
        ? Number(existingJob.zaloha)
        : null
      : zalohaRaw === "" || !Number.isFinite(Number(zalohaRaw))
        ? null
        : Number(zalohaRaw);
  return {
    nazev: orez(v.nazev),
    klient: textNeboNull(v.klient),
    faze: Number(orez(v.faze)),
    cena: cena === "" ? null : Number(cena),
    termin: textNeboNull(v.termin),
    dalsiKrok,
    checklist,
    cenatyp,
    odhad,
    zaloha,
    data,
  };
}

/* Prevod overeneho vstupu formulare na sloupce tabulky klienti. Web neni
   sloupec, proto jde do data.web. Ostatni klice v data zustavaji. */
export function clientFields(input, existingData) {
  const v = input || {};
  const data = { ...(existingData && typeof existingData === "object" ? existingData : {}) };
  const web = orez(v.web);
  if (web === "") delete data.web;
  else data.web = web;
  /* ICO/DIC odberatele pro ceske danove doklady - bez nich je faktura
     nekompletni (PDF je ukazuje, ISDOC mapuje do PartyTaxScheme). */
  for (const key of ["ico", "dic"]) {
    if (key in v) {
      const val = orez(v[key]);
      if (val === "") delete data[key];
      else data[key] = val;
    }
  }
  /* Payment terms: pocet dni splatnosti navrzene pri vystaveni faktury
     (14/30/60, typicky z ramcove smlouvy). Prazdne = default 14 dni
     z paymentTerms.js, nevalidni cislo se neuklada. */
  if ("paymentTermDays" in v) {
    const raw = orez(v.paymentTermDays);
    const n = Number(raw);
    if (raw === "") delete data.paymentTermDays;
    else if (Number.isInteger(n) && n >= 0) data.paymentTermDays = n;
  }
  return {
    jmeno: orez(v.jmeno),
    kontakt: textNeboNull(v.kontakt),
    mesto: textNeboNull(v.mesto),
    poznamka: textNeboNull(v.poznamka),
    data,
  };
}

/* D110 B6 - kontaktni osoby (kolekce contacts / tabulka kontakty).
   Multi-contact support: kazdy klient muze mit nekolik osob s roli,
   mailem a telefonem. Misto plaintext kontakt sloupce, ktery zustava
   legacy fallback. */
export function validateContact(input) {
  const v = input || {};
  const errors = {};
  if (orez(v.jmeno) === "") errors.jmeno = "Enter a contact name.";
  return errors;
}

export function contactFields(input, existingData) {
  const v = input || {};
  const data = kopieDat(existingData);
  /* Poznamka ke kontaktovi zije v data bucketu (poznamka) - edit kontaktu
     ji uklada, detail zobrazuje. Prazdna poznamka se maze, ne uklada. */
  if (v.poznamka !== undefined) {
    const note = textNeboNull(v.poznamka);
    if (note === null) delete data.poznamka;
    else data.poznamka = note;
  }
  return {
    klient: textNeboNull(v.klient),
    jmeno: orez(v.jmeno),
    role: textNeboNull(v.role),
    mail: textNeboNull(v.mail),
    tel: textNeboNull(v.tel),
    data,
  };
}

/* D110 B6-migrace: rozparsovani legacy plaintext kontaktu na strukturovane
   osoby. Mail a telefon se poznaji regexem, zbytek retezce je jmeno. Cisty
   prevod pro jednorazovy import v ContactsPanelu - zadna destrukce originalu. */
export function parseLegacyContact(raw) {
  const s = orez(raw);
  if (s === "") return null;
  let rest = s;
  let mail = "";
  const mailMatch = rest.match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/);
  if (mailMatch) {
    mail = mailMatch[0];
    rest = rest.replace(mailMatch[0], " ");
  }
  let tel = "";
  const telMatch = rest.match(/\+?\d[\d\s\-()\/]{5,}\d/);
  if (telMatch) {
    /* citelny format zachovame (mezery), pomlcky/zavorky/lomitka zahodime -
       tel: odkaz si mezery stripne sam, zobrazeni zustane lidsky citelne. */
    tel = telMatch[0].replace(/[\-()\/]/g, " ").replace(/\s+/g, " ").trim();
    rest = rest.replace(telMatch[0], " ");
  }
  const jmeno = rest.replace(/[,;\-]+/g, " ").replace(/\s+/g, " ").trim();
  return { jmeno, mail, tel };
}

const DRUHY_PLATBY = ["income", "expense"];
const STAVY_FAKTURY = ["unpaid", "paid"];
const CYKLY_PREDPLATNE = ["monthly", "yearly"];
const MENY_PREDPLATNE = ["CZK", "EUR", "USD"];
/* Kolekce zalohy = vsechny store kolekce. Hardcoded seznam zde zustal pozadu
   o growth modul (proposals/contracts/leads/contacts) - validateWorkspaceBackup
   je pri restore TISE zahazoval, takze obnova zalohy mazala CRM pipeline
   (backup data-loss bug, prosinec 2026). Musi odpovidat klicum EMPTY v store.js
   - regresni test v records.test.js to hlida behavioralne. */
/* Kanonicky seznam workspace kolekci - jediny zdroj pravdy pro vsechny
   vrstvy (store EMPTY, sync, idb reconcile, zalohy). Pridavas-li kolekci,
   pridavas ji SEM; invariant test hlida, ze se registry nerozjezdily
   (2026-12: assets v idb reconcile dokazal, ze rozjezd = tichy data-loss). */
export const COLLECTION_KEYS = Object.freeze([
  "jobs",
  "invoices",
  "clients",
  "notes",
  "promises",
  "deadlines",
  "payments",
  "subscriptions",
  "activities",
  "proposals",
  "contracts",
  "leads",
  "contacts",
  "assets",
]);

export const KOLEKCE_ZALOHY = COLLECTION_KEYS;

/* Vlna 36 audit fix: cesky ciselny vstup. Number() odmita "1500,50" i "15 000",
   pritom to jsou pro ceskou OSVC bezne formaty - uzivatel opisuje castku
   z bankovniho vypisu a validace ho posle do neexistujici chyby. Parser:
   mezery/nbsp jsou tisicinne oddelovace, carka je desetinna, tecka zustava
   desetinna (anglicke zadani). Kombinace "1 500,50" funguje; nejednoznacne
   vstupy jako "1,500" cteme jako desetinne (1500.5 je vzdy spatne pro
   tisicinny zapis v CR - carkou se tisice nedeluji). */
export function parseCzechAmount(value) {
  const s = orez(value);
  if (s === "") return null;
  const cleaned = s.replace(/[\s  ]/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function kladneCisloText(value) {
  const n = parseCzechAmount(value);
  return n !== null && n > 0 ? n : null;
}

function kopieDat(existingData) {
  return existingData && typeof existingData === "object" && !Array.isArray(existingData)
    ? { ...existingData }
    : {};
}

function jeProstyObjekt(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/* Validace platby (tabulka platby). Castka je kladna, smer urcuje druh. */
export function validatePayment(input) {
  const v = input || {};
  const errors = {};

  if (orez(v.popis) === "") errors.popis = "Enter a description.";
  if (kladneCisloText(v.castka) === null) {
    errors.castka = "Amount must be a number greater than 0.";
  }
  if (!DRUHY_PLATBY.includes(orez(v.druh))) {
    errors.druh = "Choose income or expense.";
  }
  const zaplaceno = orez(v.zaplaceno);
  if (!jeDatum(zaplaceno)) {
    errors.zaplaceno = "Date must be a valid date in the format YYYY-MM-DD.";
  }

  return errors;
}

/* Prevod platby na sloupce tabulky platby. Znamenko castky a data.typ drzi
   shodu s metrics.js i Cash.jsx, popis je v data.popis. */
/* D110 B2: DPH rozpad pro platce DPH. castka = castka VCETNE DPH (workflow
   OSVC), sazba v %; zaklad a dph se dopocitaji. Bez sazby se rozpad maze -
   neplatce DPH rozpad neeviduje vubec. */
export function paymentFields(input, existingData) {
  const v = input || {};
  const kind = orez(v.druh) === "expense" ? "expense" : "income";
  const amount = Math.abs(parseCzechAmount(v.castka) || 0);
  const data = kopieDat(existingData);
  data.popis = orez(v.popis);
  data.typ = kind;

  /* D110 A6: editovatelna vazba platba -> faktura. Klic se zapisuje jen
     kdyz je ve vstupu pritomen (formular ji posila vzdy); programaticke
     volani bez klice faktura (zaznamenatPlatbuZFaktury) vazbu z existingData
     zachova. Prazdna hodnota = zadna vazba, klic se maze. */
  if ("faktura" in v) {
    const fakturaId = orez(v.faktura);
    if (fakturaId) data.faktura = fakturaId;
    else delete data.faktura;

  /* Variabilni symbol platby: cesky bankovni standard pro parovani uhrad.
     Vstup "vs" ve formulari; undefined nemeni, prazdny maze - stejny kontrakt
     jako faktura vazba. */
  if ("vs" in v) {
    const vsRaw = orez(v.vs);
    if (vsRaw) data.vs = vsRaw;
    else delete data.vs;
  }
  }

  /* Kategorie nakladu/prijmu (infra, software, kancelar) zije v data
     bucketu - import z banky ji uz nese, formular ji nove umoznuje zadat.
     Prazdna hodnota pole maze, undefined nemeni. */
  if ("kategorie" in v) {
    const kat = textNeboNull(v.kategorie);
    if (kat === null) delete data.kategorie;
    else data.kategorie = kat;
  }

  const rateRaw = orez(v.sazba);
  const rate = rateRaw === "" ? null : Number(rateRaw);
  let zaklad = null;
  let dph = null;
  let sazba = null;
  if (rate !== null && Number.isFinite(rate) && rate > 0 && amount > 0) {
    sazba = rate;
    zaklad = Math.round((amount / (1 + rate / 100)) * 100) / 100;
    dph = Math.round((amount - zaklad) * 100) / 100;
  }

  return {
    zakazka: textNeboNull(v.zakazka),
    cislo: textNeboNull(v.cislo),
    castka: kind === "expense" ? -amount : amount,
    druh: kind,
    zaplaceno: orez(v.zaplaceno),
    zaklad,
    sazba,
    dph,
    data,
  };
}

/* D110 A6: rozhodnuti auto-reconcile zaplacenosti. Soucet navazanych plateb
   vuci castce faktury, pricemz editovana platba se v snapshotu NAHRADI novou
   hodnotou z fields (ne pricte - double count bug: editace platby by ji
   zapocitala jednou se starou a jednou s novou castkou). Jen CZK faktury,
   FX parovani necha matcher. Cista funkce pro testovatelnost. */
export function shouldMarkInvoicePaid(invoice, payments, paymentWithFields) {
  if (!invoice || invoice.stav === "paid" || invoice.zaplaceno) return false;
  const currency = String((invoice.data && invoice.data.mena) || "CZK").toUpperCase();
  const invId = String(invoice.id);
  const editedId = paymentWithFields && paymentWithFields.id != null ? String(paymentWithFields.id) : null;
  const list = Array.isArray(payments) ? payments : [];
  /* Mena platby: data.mena, default CZK. FX faktura se rucne paruje jen
     platbami VE STEJNE mene - tam zadna konverze neni a srovnani je exaktni
     (2026-12: drive se FX faktury rucne neparovaly vubec, i kdyz sla o
     EUR platbu vuci EUR fakture; cross-currency manualni parovani zustava
     konzervativne vylouceno, protoze manualni zaznam nema dokladovany kurz -
     to resi importni matcher s locked rate). */
  const paymentCurrency = (p) =>
    String((p && p.data && p.data.mena) || (p && p.mena) || "CZK").trim().toUpperCase() || "CZK";
  const countsToward = (p) => currency === "CZK" || paymentCurrency(p) === currency;
  let total = 0;
  let editedIncluded = false;
  for (const p of list) {
    if (!p || p.smazano) continue;
    if (String((p.data && p.data.faktura) || "") !== invId) continue;
    if (!countsToward(p)) continue;
    if (editedId !== null && String(p.id) === editedId) {
      total += Math.abs(Number(paymentWithFields.castka) || 0);
      editedIncluded = true;
    } else {
      total += Math.abs(Number(p.castka) || 0);
    }
  }
  if (!editedIncluded && paymentWithFields && countsToward(paymentWithFields)) {
    total += Math.abs(Number(paymentWithFields.castka) || 0);
  }
  const target = Math.abs(Number(invoice.castka != null ? invoice.castka : invoice.amount) || 0);
  return target > 0 && total + 0.009 >= target;
}

/* Validace faktury (kolekce invoices). Staci cislo nebo popis, zaplacena
   faktura musi mit platne datum uhrady. */
export function validateInvoice(input) {
  const v = input || {};
  const errors = {};

  if (orez(v.cislo) === "" && orez(v.popis) === "") {
    errors.cislo = "Enter an invoice number or description.";
  }
  if (kladneCisloText(v.castka) === null) {
    errors.castka = "Amount must be a number greater than 0.";
  }
  const stav = orez(v.stav);
  if (!STAVY_FAKTURY.includes(stav)) {
    errors.stav = "Choose unpaid or paid.";
  }

  const mena = orez(v.mena || "CZK").toUpperCase();
  if (!["CZK", "EUR", "USD"].includes(mena)) {
    errors.mena = "Choose CZK, EUR, or USD.";
  } else if (mena !== "CZK" && (
    !lockInvoiceFx(
      { castka: v.castka, mena },
      { date: v.kurzDatum, forDate: v.kurzProDatum, rate: v.kurzCzk }
    ) || String(v.kurzProDatum || v.kurzDatum || "") !== String(v.vystaveno || "")
  )) {
    errors.mena = "Historical CZK rate for the invoice date is required.";
  }

  const vystaveno = orez(v.vystaveno);
  if (vystaveno !== "" && !jeDatum(vystaveno)) {
    errors.vystaveno = "Issue date must be a valid date in the format YYYY-MM-DD.";
  }

  const splatnost = orez(v.splatnost);
  if (splatnost !== "" && !jeDatum(splatnost)) {
    errors.splatnost = "Due date must be a valid date in the format YYYY-MM-DD.";
  }

  const zaplaceno = orez(v.zaplaceno);
  if (stav === "paid" && !jeDatum(zaplaceno)) {
    errors.zaplaceno = "Paid date must be a valid date in the format YYYY-MM-DD.";
  }

  return errors;
}

/* Prevod faktury pro ulozeni. Pri nezaplacenem stavu je zaplaceno vzdy null. */
export function invoiceFields(input, existingData) {
  const v = input || {};
  const stav = orez(v.stav) === "paid" ? "paid" : "unpaid";
  const popis = textNeboNull(v.popis);
  const data = kopieDat(existingData);
  if (popis === null) delete data.popis;
  else data.popis = popis;
  const mena = normalizeInvoiceCurrency(v.mena);
  if (mena === "CZK") {
    delete data.mena;
    delete data.kurzDatum;
    delete data.kurzProDatum;
    delete data.kurzCzk;
    delete data.castkaCzk;
  } else {
    const fx = lockInvoiceFx({ castka: v.castka, mena }, { date: v.kurzDatum, forDate: v.kurzProDatum, rate: v.kurzCzk });
    data.mena = mena;
    if (fx) {
      data.kurzDatum = fx.kurzDatum;
      data.kurzProDatum = fx.kurzProDatum;
      data.kurzCzk = fx.kurzCzk;
      data.castkaCzk = fx.castkaCzk;
    } else {
      delete data.kurzDatum;
      delete data.kurzProDatum;
      delete data.kurzCzk;
      delete data.castkaCzk;
    }
  }

  /* D110 B2: sazba DPH na fakture (platce). castka je VCETNE DPH stejne jako
     u plateb; zaklad a dph se dopocitaji pro ISDOC export a PDF. Klic se
     zpracovava jen kdyz je ve vstupu pritomen - programaticke volani bez nej
     (recurring faktury, konverze) existujici sazbu zachova. */
  if ("dphSazba" in v) {
    const rateRaw = orez(v.dphSazba);
    const rate = rateRaw === "" ? null : Number(rateRaw);
    const amount = Math.abs(parseCzechAmount(v.castka) || 0);
    if (rate !== null && Number.isFinite(rate) && rate > 0 && amount > 0) {
      data.dphSazba = rate;
      data.zakladDph = Math.round((amount / (1 + rate / 100)) * 100) / 100;
      data.dphCastka = Math.round((amount - data.zakladDph) * 100) / 100;
    } else {
      delete data.dphSazba;
      delete data.zakladDph;
      delete data.dphCastka;
    }
  }
  return {
    cislo: textNeboNull(v.cislo),
    popis,
    klient: textNeboNull(v.klient),
    zakazka: textNeboNull(v.zakazka),
    castka: Math.abs(parseCzechAmount(v.castka) || 0),
    stav,
    vystaveno: textNeboNull(v.vystaveno),
    splatnost: textNeboNull(v.splatnost),
    zaplaceno: stav === "paid" ? orez(v.zaplaceno) : null,
    data,
  };
}

/* Wrapper pro vytvareni faktur u platce DPH: nova faktura (bez existujicich
   dat) dostane vychozi sazbu 21 %, pokud ji vstup explicitne neresi. Editace
   existujici faktury (existingData) se vychozi sazbou NEdotkne - uzivatel
   ji mohl zamerne vymazat. */
export function invoiceFieldsWithDefaults(input, existingData, options = {}) {
  const v = input || {};
  const isNew = !existingData || Object.keys(existingData).length === 0;
  if (options.vatPayer === true && isNew && !("dphSazba" in v)) {
    return invoiceFields({ ...v, dphSazba: "21" }, existingData);
  }
  return invoiceFields(input, existingData);
}

/* Validace terminu / ukolu (tabulka ukoly, kolekce deadlines). Podporuje
   vstupni aliasy text/nazev a deadline/termin. */
export function validateDeadline(input) {
  const v = input || {};
  const errors = {};

  const title = orez(v.text != null && v.text !== "" ? v.text : v.nazev);
  if (title === "") errors.text = "Enter a deadline title.";

  const deadline = orez(v.deadline != null && v.deadline !== "" ? v.deadline : v.termin);
  if (deadline !== "" && !jeDatum(deadline)) {
    errors.deadline = "Due date must be a valid date in the format YYYY-MM-DD.";
  }

  const priorita = orez(v.priorita);
  if (priorita !== "") {
    const p = Number(priorita);
    if (!Number.isInteger(p) || p < 1 || p > 3) {
      errors.priorita = "Priority must be 1, 2, or 3.";
    }
  }

  return errors;
}

/* Prevod terminu na sloupce tabulky ukoly (0007 + 0011) kompatibilni se
   vsemi prehledy (Dashboard, Activity, Search, metrics). */
export function deadlineFields(input, existingData) {
  const v = input || {};
  const title = orez(v.text != null && v.text !== "" ? v.text : v.nazev);
  const due = textNeboNull(v.deadline != null && v.deadline !== "" ? v.deadline : v.termin);
  const prioritaRaw = orez(v.priorita);
  const poznamka = textNeboNull(v.poznamka);
  const data = kopieDat(existingData);
  if (poznamka === null) delete data.poznamka;
  else data.poznamka = poznamka;
  /* Repeat cyklus pro opakovane deadlines - pouze weekly/monthly, jinak
     se maze. undefined nemeni, prazdny maze - stejny kontrakt jako kategorie. */
  if ("repeat" in v) {
    const repeatRaw = orez(v.repeat);
    if (repeatRaw === "weekly" || repeatRaw === "monthly") data.repeat = repeatRaw;
    else delete data.repeat;
  }
  return {
    text: title,
    priorita: prioritaRaw === "" ? null : Number(prioritaRaw),
    deadline: due,
    hotovo: Boolean(v.hotovo),
    zakazka: textNeboNull(v.zakazka),
    klient: textNeboNull(v.klient),
    data,
  };
}

/* Validace slibu (tabulka sliby, kolekce promises). */
export function validatePromise(input) {
  const v = input || {};
  const errors = {};

  if (orez(v.text) === "") errors.text = "Enter what was promised.";

  const termin = orez(v.termin);
  if (termin !== "" && !jeDatum(termin)) {
    errors.termin = "Target date must be a valid date in the format YYYY-MM-DD.";
  }

  const splneno = orez(v.splneno);
  if (splneno !== "" && !jeDatum(splneno)) {
    errors.splneno = "Fulfilled date must be a valid date in the format YYYY-MM-DD.";
  }

  return errors;
}

/* Prevod slibu na sloupce tabulky sliby. Otevreny slib ma splneno = null. */
export function promiseFields(input, existingData) {
  const v = input || {};
  const poznamka = textNeboNull(v.poznamka);
  const data = kopieDat(existingData);
  if (poznamka === null) delete data.poznamka;
  else data.poznamka = poznamka;
  return {
    text: orez(v.text),
    komu: textNeboNull(v.komu),
    termin: textNeboNull(v.termin),
    splneno: textNeboNull(v.splneno),
    data,
  };
}

/* Rozdeleni CSV textu na radky a bunky vcetne uvozovek a zdvojenych uvozovek. */
function rozdelitCsv(text, oddelovac) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === oddelovac) {
      row.push(cell);
      cell = "";
    } else if (ch === "\r") {
      if (text[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }

  if (inQuotes) return { rows: [], unclosed: true };
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return { rows, unclosed: false };
}

function zjistitOddelovac(text) {
  let carky = 0;
  let stredniky = 0;
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === "\n" || ch === "\r") break;
      if (ch === ",") carky += 1;
      else if (ch === ";") stredniky += 1;
    }
  }
  return stredniky > carky ? ";" : ",";
}

function normalizovatDatumCsv(raw) {
  const s = orez(raw);
  if (s === "") return "";
  if (jeDatum(s)) return s;
  /* ISO cas ze Stripe nebo banky: YYYY-MM-DDTHH:mm... nebo YYYY-MM-DD HH:mm... */
  if (s.length > 10 && (s[10] === "T" || s[10] === " ") && jeDatum(s.slice(0, 10))) {
    return s.slice(0, 10);
  }
  /* Ceske bankovni datum D.M.RRRR nebo DD.MM.RRRR. */
  const cz = /^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/.exec(s);
  if (cz) {
    const isoDatum =
      cz[3] + "-" + cz[2].padStart(2, "0") + "-" + cz[1].padStart(2, "0");
    if (jeDatum(isoDatum)) return isoDatum;
  }
  return "";
}


/* Kod meny zabudovany primo v hodnote castky, napr. "50CZK", "EUR 120,50" nebo "$99". */
function menaZCastkyCsv(raw) {
  const text = String(raw ?? "").trim().toUpperCase().replace(/KČ|KC/g, "CZK");
  if (!text) return null;
  if (text.includes("€")) return "EUR";
  if (text.includes("$")) return "USD";
  const match = text.match(/^(CZK|EUR|USD)(?![A-Z])|(?<![A-Z])(CZK|EUR|USD)$/);
  return match ? match[1] || match[2] : null;
}

/* Odstraneni menovych znaku z hodnoty castky, aby slo o ciste cislo. */
function stripMenaZCastkyCsv(raw, mena) {
  if (!mena) return raw;
  return String(raw ?? "")
    .replace(/€|\$/g, "")
    .replace(/Kč|KC|KČ/g, "")
    .replace(/CZK|EUR|USD/gi, "");
}
function normalizovatCastkuCsv(raw) {
  let s = orez(raw).replace(/[\s\u00A0\u202F]/g, "");
  if (s === "") return null;
  /* Odstraneni korunove predpony/pripony az po kontrole meny. */
  s = s.replace(/^(CZK|Kč|Kc)/i, "").replace(/(CZK|Kč|Kc)$/i, "");
  if (s.includes(",") && s.includes(".")) {
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      s = s.replace(/,/g, "");
    }
  } else if (s.includes(",")) {
    s = s.replace(",", ".");
  }
  if (!/^[+-]?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) && n !== 0 ? n : null;
}

function urcitDruhCsv(rawType, numericAmount) {
  const t = orez(rawType).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit", "payout", "fee"].includes(t)) {
    return "expense";
  }
  if (["income", "in", "prijem", "credit", "charge", "payment"].includes(t)) {
    return "income";
  }
  return numericAmount < 0 ? "expense" : "income";
}

/* Cisty parser bankovniho / Stripe / obecneho CSV do tvaru paymentFields.
   Nikdy nevymysli chybejici popis, datum ani castku. */
export function parseCashCSV(csvText) {
  if (typeof csvText !== "string") {
    return { rows: [], skipped: 0, errors: ["CSV input must be text."] };
  }
  const cisty = csvText.replace(/^\uFEFF/, "");
  if (orez(cisty) === "") {
    return { rows: [], skipped: 0, errors: [] };
  }

  const oddelovac = zjistitOddelovac(cisty);
  const parsed = rozdelitCsv(cisty, oddelovac);
  if (parsed.unclosed) {
    return { rows: [], skipped: 0, errors: ["CSV contains an unclosed quoted field."] };
  }

  const neprazdne = parsed.rows.filter((r) => r.some((cell) => orez(cell) !== ""));
  if (neprazdne.length === 0) {
    return { rows: [], skipped: 0, errors: [] };
  }

  /* Diakritika se z hlavicek stripne (NFD + combining marks) - ceske bankovni
     exporty (Fio: "Zpráva pro příjemce", "Protiúčet", "Měna") tak matchuji
     ASCII aliasy bez vypisovani vsech variant. */
  const stripDiakritika = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const hlavicka = neprazdne[0].map((h) =>
    stripDiakritika(orez(h).toLowerCase()).replace(/[_-]+/g, " ").replace(/\s+/g, " ")
  );
  const najitSloupec = (aliasy) => hlavicka.findIndex((h) => aliasy.includes(h));

  const idxDatum = najitSloupec([
    "date",
    "datum",
    "zaplaceno",
    "paid_at",
    "paid at",
    "created",
    "booking date",
  ]);
  const idxCastka = najitSloupec(["amount", "castka", "value", "objem"]);
  /* Popis ma per-row fallback: bankovni exporty (Fio) maji vlastni "Popis"
     casto prazdny a skutecny text ve "Zprava pro prijemce". Kandidati jsou
     prioritne razeni - primarni skupina (skutecny popis platby), pak teprve
     counterparty jako posledni zachrana. V ramci skupiny vyhrava poradi sloupcu
     v souboru - zachovava stavajici chovani jednosloupcovych CSV. */
  const POPIS_PRIMARNI = ["description", "popis", "zprava pro prijemce", "note", "title", "memo", "text", "zprava"];
  const POPIS_COUNTERPARTY = ["counterparty name", "nazev protiuctu", "counterparty", "protiucet", "nazev"];
  const idxPopisKandidati = [
    /* Primarni skupina v poradi sloupcu v souboru (zachovava dosavadni chovani),
       counterparty az jako posledni zachrana a v poradi alias priorit - jmeno
       protistrany pred císlem uctu (Fio: "Název protiúčtu" pred "Protiúčet"). */
    ...hlavicka.flatMap((h, i) => (POPIS_PRIMARNI.includes(h) ? [i] : [])),
    ...POPIS_COUNTERPARTY.map((alias) => hlavicka.findIndex((h) => h === alias)).filter((i) => i >= 0),
  ];
  const idxPopis = idxPopisKandidati.length > 0 ? idxPopisKandidati[0] : -1;
  const idxDruh = najitSloupec(["type", "druh", "typ", "kind", "direction"]);
  const idxCislo = najitSloupec(["reference", "cislo", "number", "invoice", "vs"]);
  const idxCurrency = najitSloupec(["currency", "mena", "ccy"]);
  /* Vetvove slozitelsi nazvy sloupcu (Currency Code, Original Currency). */
  const idxMeny = hlavicka.flatMap((header, index) =>
    /(currency|ccy|mena|měna|valuta)/i.test(header) ? [index] : []
  );
  const idxTransactionId = najitSloupec([
    "transaction id", "transaction_id", "transactionid", "booking id", "bank transaction id", "end-to-end id",
  ]);

  if (idxDatum === -1 || idxCastka === -1 || idxPopis === -1) {
    return {
      rows: [],
      skipped: Math.max(0, neprazdne.length - 1),
      errors: ["CSV header must include date, amount, and description columns."],
    };
  }

  const rows = [];

  const errors = [];
  const fallbackOccurrences = new Map();
  let skipped = 0;

  for (let i = 1; i < neprazdne.length; i += 1) {
    const radek = neprazdne[i];
    const cisloRadku = i + 1;
    const rawAmount = radek[idxCastka];
    const rawCurrencies = idxMeny.map((index) => radek[index]);
    const zaplaceno = normalizovatDatumCsv(radek[idxDatum]);
    /* Per-row fallback pres prioritizovane kandidaty - prvni neprazdny vyhrava.
       Fio: Popis prazdny -> Zprava pro prijemce -> teprve pak Nazev protiuctu. */
    const popis = idxPopisKandidati.map((ci) => orez(radek[ci] || "")).find((t) => t !== "") || "";
    /* Mena se resi v poradi: explicitni sloupec, potom kod zabudovany v castce.
       Kdyz chybi oboji, fallback je CZK a dialog vyzada potvrzeni uzivatelem. */
    const columnCurrencyRaw = idxCurrency >= 0
      ? orez(radek[idxCurrency]).toUpperCase()
      : orez(rawCurrencies.find((raw) => orez(raw) !== "") || "").toUpperCase();
    const embedded = menaZCastkyCsv(rawAmount);
    const mena = columnCurrencyRaw || embedded || "CZK";
    const currencyExplicit = Boolean(columnCurrencyRaw) || Boolean(embedded);
    const castkaNum = normalizovatCastkuCsv(embedded ? stripMenaZCastkyCsv(rawAmount, embedded) : rawAmount);
    const transactionId = idxTransactionId >= 0 ? orez(radek[idxTransactionId]) : "";

    if (!zaplaceno) {
      skipped += 1;
      errors.push("Row " + cisloRadku + ": invalid or missing date.");
      continue;
    }
    if (castkaNum === null) {
      skipped += 1;
      errors.push("Row " + cisloRadku + ": invalid or zero amount.");
      continue;
    }
    if (popis === "") {
      skipped += 1;
      errors.push("Row " + cisloRadku + ": missing description.");
      continue;
    }

    if (!["CZK", "EUR", "USD"].includes(mena)) {
      skipped += 1;
      errors.push("Row " + cisloRadku + ": unsupported currency " + mena + ".");
      continue;
    }
    if (columnCurrencyRaw && embedded && columnCurrencyRaw !== embedded) {
      skipped += 1;
      errors.push("Row " + cisloRadku + ": conflicting currency labels " + columnCurrencyRaw + " and " + embedded + ".");
      continue;
    }
    const druh = urcitDruhCsv(idxDruh >= 0 ? radek[idxDruh] : "", castkaNum);
    /* Bankovni reference NIKDY nepatri do cislo: platby_cislo_key je unique
       a sdileny s cisly vlastnich faktur. Patri jen do data.importReference,
       kde ji matching pouziva pro navrh navazani na fakturu. */
    const reference = idxCislo >= 0 ? orez(radek[idxCislo]) : "";
    const signature = JSON.stringify([zaplaceno, castkaNum, mena, reference.toLowerCase(), popis.toLowerCase()]);
    const occurrence = (fallbackOccurrences.get(signature) || 0) + 1;
    fallbackOccurrences.set(signature, occurrence);
    const importKey = transactionId
      ? "bank:" + encodeURIComponent(transactionId)
      : "bank-row:" + encodeURIComponent(signature) + ":" + occurrence;
    const row = paymentFields({
      popis,
      castka: String(Math.abs(castkaNum)),
      druh,
      zaplaceno,
      zakazka: "",
      cislo: "",
    });
    row.data.mena = mena;
    row.data.importKey = importKey;
    row.data.importSource = "cash-csv";
    if (reference) row.data.importReference = reference;
    if (currencyExplicit) row.data.currencyExplicit = true;
    rows.push(row);
  }

  return { rows, skipped, errors };
}

/* Potvrzeni je potreba jen u radku bez jakehokoliv dukladu o mene: importované radky
   bez sloupce meny a bez kodu v castce padaji na default CZK. */
export function cashCsvNeedsCzkConfirmation(rows) {
  return (
    Array.isArray(rows) &&
    rows.some((row) => {
      const mena = String(row?.data?.mena ?? "").trim().toUpperCase();
      return (!mena || mena === "CZK") && !row?.data?.currencyExplicit;
    })
  );
}

/* Potvrzení použije CZK tam, kde měna nebyla explicitně uvedena. */
export function confirmCashCsvRowsAsCzk(rows) {
  return (Array.isArray(rows) ? rows : []).map((row) => {
    if (row?.data?.currencyExplicit) return row;
    return { ...row, data: { ...(row?.data || {}), mena: "CZK" } };
  });
}

function cashCsvDuplicateDetails(payment) {
  const currency = String(payment?.data?.mena ?? payment?.mena ?? "").trim().toUpperCase() || "CZK";
  if (!["CZK", "EUR", "USD"].includes(currency)) return null;

  const date = String(payment?.zaplaceno ?? payment?.date ?? payment?.datum ?? "").slice(0, 10);
  const amount = Number(payment?.castka ?? payment?.amount);
  const description = String(
    payment?.data?.popis ?? payment?.popis ?? payment?.description ?? ""
  ).trim().replace(/\s+/g, " ");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(amount) || amount === 0 || !description) {
    return null;
  }

  const type = String(payment?.druh ?? payment?.type ?? payment?.kind ?? payment?.data?.typ ?? "")
    .trim()
    .toLowerCase();
  const direction = ["expense", "out", "vydaj", "naklad", "debit", "payout", "fee"].includes(type)
    ? "expense"
    : ["income", "in", "prijem", "credit"].includes(type)
      ? "income"
      : amount < 0
        ? "expense"
        : "income";
  const normalizedDescription = description
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  return {
    key: JSON.stringify([date, direction, Math.abs(amount).toFixed(2), normalizedDescription, currency]),
    match: { date, amount: Math.abs(amount), direction, description, currency },
  };
}

export function findCashCsvDuplicateCandidates(rows, existingPayments) {
  const existingByKey = new Map();
  for (const payment of Array.isArray(existingPayments) ? existingPayments : []) {
    if (!payment || payment.smazano) continue;
    const details = cashCsvDuplicateDetails(payment);
    if (!details) continue;
    const matches = existingByKey.get(details.key) || [];
    matches.push(details.match);
    existingByKey.set(details.key, matches);
  }

  const importsByKey = new Map();
  return (Array.isArray(rows) ? rows : []).map((row, rowIndex) => {
    const details = cashCsvDuplicateDetails(row);
    if (!details) return { rowIndex, existingMatches: [], earlierImportIndexes: [] };

    const earlierImportIndexes = [...(importsByKey.get(details.key) || [])];
    const currentIndexes = importsByKey.get(details.key) || [];
    currentIndexes.push(rowIndex);
    importsByKey.set(details.key, currentIndexes);
    const existingMatches = (existingByKey.get(details.key) || []).map((match) => ({ ...match }));
    return { rowIndex, existingMatches, earlierImportIndexes };
  });
}

export function findCashCsvInvoiceCandidates(rows, invoices) {
  const invoicesByNumber = new Map();
  for (const invoice of Array.isArray(invoices) ? invoices : []) {
    if (
      !invoice ||
      invoice.smazano ||
      invoice.id === null ||
      invoice.id === undefined ||
      invoice.id === "" ||
      invoice.cislo === null ||
      invoice.cislo === undefined
    ) {
      continue;
    }
    const invoiceNumber = String(invoice.cislo).trim();
    if (!invoiceNumber) continue;
    const matches = invoicesByNumber.get(invoiceNumber) || [];
    matches.push({ id: invoice.id, cislo: invoiceNumber });
    invoicesByNumber.set(invoiceNumber, matches);
  }

  return (Array.isArray(rows) ? rows : []).flatMap((row, rowIndex) => {
    const reference = String(row?.data?.importReference ?? "").trim();
    const matches = reference ? invoicesByNumber.get(reference) || [] : [];
    return matches.length > 0 ? [{ rowIndex, reference, invoices: matches.map((item) => ({ ...item })) }] : [];
  });
}

export function cashCsvUndoIds(createdPayments) {
  return (Array.isArray(createdPayments) ? createdPayments : [])
    .map((payment) => payment?.id)
    .filter((id) => id !== null && id !== undefined && id !== "");
}

export function createCashCsvReadGuard() {
  let currentRead = 0;
  return {
    begin() {
      currentRead += 1;
      return currentRead;
    },
    isCurrent(readId) {
      return readId === currentRead;
    },
    invalidate() {
      currentRead += 1;
    },
  };
}

/* Typova validace klicovych poli radku zalohy. Shape kontrola (kolekce, id)
   pozna jen rozbitou strukturu, ale zkorumpovane typy (castka jako text,
   zaplaceno jako cislo) by prosly az do restore a rozpadly finance prepocty.
   Pravidla sdili konvenci validateX funkci: jeDatum pro datumove texty,
   ciselne retezce povazujeme za platne (zpetna kompatibilita starsich zaloh),
   enum cenatyp jen fixed/hourly stejne jako jobFields. Zamitame celou zalohu,
   silent clamp by schoval poskozeni (review live). */
const ZALOHA_CISELNA_POLE = ["castka", "cena", "zaloha", "odhad", "minutes", "minuty", "castkaCzk"];
const ZALOHA_DATUMOVA_POLE = [
  "termin", "zaplaceno", "vystaveno", "splatnost", "datum", "dokonceno",
  "completedAt", "deadline", "zmeneno", "vytvoreno", "created_at", "updated_at",
];
function jeCiselnaHodnotaZalohy(value) {
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "string") return value.trim() !== "" && Number.isFinite(Number(value));
  return false;
}
function jeDatumovaHodnotaZalohy(value) {
  if (typeof value !== "string") return false;
  /* ISO timestampy (zmeneno, created_at) prijimame cele, datum kontrolujeme na prvnich 10 znacich */
  return jeDatum(value.slice(0, 10));
}
function chybaTypuPoleZalohy(item) {
  for (const pole of ZALOHA_CISELNA_POLE) {
    const hodnota = item[pole];
    if (hodnota === undefined || hodnota === null) continue;
    if (!jeCiselnaHodnotaZalohy(hodnota)) return pole;
  }
  for (const pole of ZALOHA_DATUMOVA_POLE) {
    const hodnota = item[pole];
    if (hodnota === undefined || hodnota === null || hodnota === "") continue;
    if (!jeDatumovaHodnotaZalohy(hodnota)) return pole;
  }
  const cenatyp = item.cenatyp !== undefined ? item.cenatyp : item.cenaTyp;
  if (cenatyp !== undefined && cenatyp !== null && cenatyp !== "" && cenatyp !== "fixed" && cenatyp !== "hourly") {
    return "cenatyp";
  }
  return null;
}
/* Overeni a normalizace JSON zalohy pracovniho prostoru. Prijima bud obalku
   { version, exportedAt, storeData, marketData, portfolioHoldings }, nebo
   samotny objekt storeData s alespon jednou znamou kolekci. */
export function validateWorkspaceBackup(rawJson) {
  let parsed = rawJson;
  if (typeof rawJson === "string") {
    if (orez(rawJson) === "") {
      return { ok: false, error: "Backup file is empty." };
    }
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      return { ok: false, error: "Backup file is not valid JSON." };
    }
  }

  if (!jeProstyObjekt(parsed)) {
    return { ok: false, error: "Backup root must be a JSON object." };
  }

  const maObalku = Object.prototype.hasOwnProperty.call(parsed, "storeData");
  const zdrojStore = maObalku ? parsed.storeData : parsed;

  if (!jeProstyObjekt(zdrojStore)) {
    return { ok: false, error: "Workspace store data must be an object." };
  }

  if (!maObalku && !KOLEKCE_ZALOHY.some((key) => Object.prototype.hasOwnProperty.call(zdrojStore, key))) {
    return { ok: false, error: "File does not contain Papayai workspace data." };
  }

  const storeData = {};
  for (const key of KOLEKCE_ZALOHY) {
    const kolekce = zdrojStore[key];
    if (kolekce === undefined) {
      storeData[key] = [];
      continue;
    }
    if (!Array.isArray(kolekce)) {
      return { ok: false, error: 'Collection "' + key + '" must be an array.' };
    }
    if (!kolekce.every(jeProstyObjekt)) {
      return { ok: false, error: 'Collection "' + key + '" contains an invalid record.' };
    }
    for (const item of kolekce) {
      const vadnePole = chybaTypuPoleZalohy(item);
      if (vadnePole !== null) {
        return {
          ok: false,
          error: 'Collection "' + key + '" has a corrupted "' + vadnePole + '" field. Restore rejected.',
        };
      }
    }
    /* Radky bez id by se obnovily lokalne, ale nikdy by nesly syncnout
       (server vyzaduje pk id) a uzivatel by zaznam videl zivym, pritom mrtvym.
       Opravime je cerstvym id misto zamitnuti cele zalohy (review store low). */
    storeData[key] = kolekce.map((item) => {
      const copy = { ...item };
      if (typeof copy.id !== "string" || copy.id.trim() === "") {
        copy.id = newId();
      }
      return copy;
    });
  }


  let marketData = null;
  if (maObalku && parsed.marketData !== undefined && parsed.marketData !== null) {
    if (!jeProstyObjekt(parsed.marketData)) {
      return { ok: false, error: "Market data in backup must be an object." };
    }
    const { watchlist, alerts } = parsed.marketData;
    if (watchlist !== undefined && !Array.isArray(watchlist)) {
      return { ok: false, error: "Market watchlist in backup must be an array." };
    }
    if (alerts !== undefined && !Array.isArray(alerts)) {
      return { ok: false, error: "Market alerts in backup must be an array." };
    }
    marketData = {
      watchlist: Array.isArray(watchlist) ? [...watchlist] : [],
      alerts: Array.isArray(alerts) ? alerts.map((a) => (jeProstyObjekt(a) ? { ...a } : a)) : [],
    };
  }

  let portfolioHoldings = null;
  if (maObalku && parsed.portfolioHoldings !== undefined && parsed.portfolioHoldings !== null) {
    if (!Array.isArray(parsed.portfolioHoldings) || !parsed.portfolioHoldings.every(jeProstyObjekt)) {
      return { ok: false, error: "Portfolio holdings in backup must be an array of records." };
    }
    portfolioHoldings = parsed.portfolioHoldings.map((h) => ({ ...h }));
  }

  /* Vault prilohy (review misc medium): volitelne pole, starsi zalohy ho
     nemaji - chybejici znamena null (nic se neobnovi), pritomne musi byt
     pole validnich serializovanych zaznamu. dataBase64 bez obsahove kontroly
     - dekodovani probehne az pri importu, vadne polozky se preskoci. */
  let vaultAttachments = null;
  if (maObalku && parsed.vaultAttachments !== undefined && parsed.vaultAttachments !== null) {
    if (!Array.isArray(parsed.vaultAttachments)) {
      return { ok: false, error: "Vault attachments in backup must be an array." };
    }
    for (const entry of parsed.vaultAttachments) {
      if (!jeProstyObjekt(entry) || typeof entry.id !== "string" || typeof entry.dataBase64 !== "string") {
        return { ok: false, error: "Vault attachments in backup contain an invalid record." };
      }
    }
    vaultAttachments = parsed.vaultAttachments.map((entry) => ({ ...entry }));
  }

  return {
    ok: true,
    storeData,
    marketData,
    portfolioHoldings,
    vaultAttachments,
  };
}

/* Validace predplatneho (tabulka predplatne, kolekce subscriptions). */
export function validateSubscription(input) {
  const v = input || {};
  const errors = {};

  if (orez(v.nazev) === "") errors.nazev = "Enter a subscription name.";
  if (kladneCisloText(v.castka) === null) {
    errors.castka = "Amount must be a number greater than 0.";
  }

  const cyklus = orez(v.cyklus || "monthly");
  if (!CYKLY_PREDPLATNE.includes(cyklus)) {
    errors.cyklus = "Choose monthly or yearly.";
  }

  const mena = orez(v.mena || "CZK").toUpperCase();
  if (!MENY_PREDPLATNE.includes(mena)) {
    errors.mena = "Choose CZK, EUR, or USD.";
  }

  const dalsi = orez(v.dalsi);
  if (dalsi !== "" && !jeDatum(dalsi)) {
    errors.dalsi = "Next billing date must be YYYY-MM-DD.";
  }

  return errors;
}

/* Prevod predplatneho na sloupce tabulky predplatne. */
export function subscriptionFields(input, existingData) {
  const v = input || {};
  const cyklus = orez(v.cyklus) === "yearly" ? "yearly" : "monthly";
  const menaRaw = orez(v.mena || "CZK").toUpperCase();
  const mena = MENY_PREDPLATNE.includes(menaRaw) ? menaRaw : "CZK";
  const kategorie = textNeboNull(v.kategorie);
  const data = kopieDat(existingData);
  data.cyklus = cyklus;
  data.mena = mena;
  if (kategorie === null) delete data.kategorie;
  else data.kategorie = kategorie;
  return {
    nazev: orez(v.nazev),
    castka: Math.abs(parseCzechAmount(v.castka) || 0),
    dalsi: textNeboNull(v.dalsi),
    poznamka: textNeboNull(v.poznamka),
    data,
  };
}

/* Posun data dalsi platby o N mesicu/let od KOTVOVEHO data. Iterativni
   volani clampovaneho vysledku zpet do sebe zpusobuje drift: predplatne ze
   31.1. by se po unoru posunulo na 28. a zustalo tam navzdy (review domain
   medium). Proto `periods` pocita od puvodni kotvy - den v mesici se clampuje
   az v cilovem mesici, ale kotva se meni jen tehdy, kdyz uzivatel zmeni
   zaznam, ne kazdou iteraci. */
export function advanceSubscriptionDate(anchorDate, cyklus = "monthly", periods = 1, now = new Date()) {
  const base = jeDatum(orez(anchorDate)) ? orez(anchorDate) : localDate(now);
  const parts = base.split("-").map(Number);
  const year = parts[0];
  const month = parts[1] - 1;
  const day = parts[2];
  const count = Number.isInteger(periods) && periods > 0 ? periods : 1;
  const targetMonth = cyklus === "yearly" ? month : month + count;
  const targetYear = cyklus === "yearly" ? year + count : year + Math.floor(targetMonth / 12);
  const normalizedMonth = ((targetMonth % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDayOfTargetMonth);
  const next = new Date(Date.UTC(targetYear, normalizedMonth, clampedDay));
  return next.toISOString().slice(0, 10);
}

/* Mesicni soucet pravidelnych nakladu (rocni deleno 12). */
export function monthlySubscriptionBurn(subscriptions) {
  const rows = seznam(subscriptions).filter((s) => s && !s.smazano);
  const byCurrency = {};
  let total = 0;
  for (const s of rows) {
    const amount = Math.abs(Number(s.castka));
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const cycle = (s.data && s.data.cyklus) || s.cyklus || "monthly";
    const monthly = cycle === "yearly" ? amount / 12 : amount;
    const currency = ((s.data && s.data.mena) || s.mena || "CZK").toUpperCase();
    byCurrency[currency] = (byCurrency[currency] || 0) + monthly;
    if (currency === "CZK") total += monthly;
  }
  return { totalCzk: total, byCurrency, count: rows.length };
}

/* Pridani odpracovaneho Focus bloku do job.data.sessions. */
export function appendFocusSession(job, sessionInput, now = new Date()) {
  const s = sessionInput || {};
  const minutes = Math.round(Number(s.minutes));
  if (!Number.isFinite(minutes) || minutes <= 0) return null;
  const existingData = kopieDat(job && job.data);
  const existingSessions = Array.isArray(existingData.sessions) ? existingData.sessions : [];
  const entry = {
    id: newId(),
    minutes,
    note: orez(s.note) || null,
    startedAt: s.startedAt ? iso(s.startedAt) : iso(now),
    savedAt: iso(now),
  };
  return {
    ...existingData,
    sessions: [...existingSessions, entry],
  };
}

/* Soucet odpracovanych minut ze zakazky (job.data.sessions). */
export function jobFocusMinutes(job) {
  const sessions = job && job.data && Array.isArray(job.data.sessions) ? job.data.sessions : [];
  let total = 0;
  for (const item of sessions) {
    const m = Number(item && item.minutes);
    if (Number.isFinite(m) && m > 0) total += m;
  }
  return total;
}

/* Uhrazena castka prirazena zakazce bez dvojiteho zapocteni faktur a plateb. */
export function jobPaidAmount(job, payments, invoices) {
  if (!job || !job.id) return 0;
  const jobId = String(job.id);
  const livePayments = seznam(payments).filter((p) => p && !p.smazano);
  const liveInvoices = seznam(invoices).filter((f) => f && !f.smazano);

  let paid = 0;
  const linkedInvoiceIds = new Set();
  const linkedInvoiceNumbers = new Set();

  for (const p of livePayments) {
    if (String(p.zakazka || "") !== jobId) continue;
    const rawTyp = orez(
      p.druh || (p.data && p.data.typ) || p.typ || p.type || p.kind
    ).toLowerCase();
    const rawAmt = Number(p.castka != null ? p.castka : p.amount);
    const isOut =
      ["expense", "out", "vydaj", "naklad", "debit"].includes(rawTyp) ||
      (!["income", "in", "prijem", "credit"].includes(rawTyp) && rawAmt < 0);
    if (isOut) continue;
    if (Number.isFinite(rawAmt)) paid += Math.abs(rawAmt);
    if (p.data && p.data.faktura) linkedInvoiceIds.add(String(p.data.faktura));
    if (p.cislo) linkedInvoiceNumbers.add(String(p.cislo));
  }

  for (const f of liveInvoices) {
    if (String(f.zakazka || "") !== jobId) continue;
    const status = orez(f.stav || f.status).toLowerCase();
    const isPaid = status === "paid" || status === "zaplaceno" || (status !== "unpaid" && Boolean(f.zaplaceno));
    if (!isPaid) continue;
    if (f.id && linkedInvoiceIds.has(String(f.id))) continue;
    if (f.cislo && linkedInvoiceNumbers.has(String(f.cislo))) continue;
    const amt = Number(f.castka != null ? f.castka : f.amount);
    if (Number.isFinite(amt)) paid += Math.abs(amt);
  }

  return paid;
}

/* Efektivni hodinova sazba (uhrazeno / hodiny), nebo null bez dat. */
export function jobEffectiveHourlyRate(job, payments, invoices) {
  const minutes = jobFocusMinutes(job);
  if (minutes <= 0) return null;
  const paid = jobPaidAmount(job, payments, invoices);
  if (paid <= 0) return null;
  return Math.round(paid / (minutes / 60));
}

/* --- D106: CRM Interaction Timeline (aktivity) --- */

export const ACTIVITY_TYPES = ["Call", "Email", "Meeting", "Note"];

export function normalizeActivityType(raw) {
  const s = orez(raw).toLowerCase();
  if (s === "call" || s === "hovor") return "Call";
  if (s === "email" || s === "mail") return "Email";
  if (s === "meeting" || s === "schuzka") return "Meeting";
  return "Note";
}

function activityTypeToDb(raw) {
  const ui = normalizeActivityType(raw);
  if (ui === "Call") return "hovor";
  if (ui === "Email") return "mail";
  if (ui === "Meeting") return "schuzka";
  return "poznamka";
}

function activityTimestamp(row) {
  if (!row || typeof row !== "object") return -Infinity;
  const fromData = row.data && typeof row.data === "object" ? row.data.datum : null;
  const candidates = [
    fromData,
    row.datum,
    row.kdy && row.cas ? row.kdy + "T" + row.cas + ":00" : null,
    row.kdy,
    row.zmeneno,
  ];
  for (const val of candidates) {
    if (!val) continue;
    const ms = Date.parse(String(val));
    if (Number.isFinite(ms)) return ms;
  }
  return -Infinity;
}

export function activityFields(input, now = new Date()) {
  const v = input || {};
  const klient = textNeboNull(v.klient);
  const text = orez(v.text);
  if (!klient || text === "") return null;

  const nowDate = now instanceof Date ? now : new Date(now);
  const typ = normalizeActivityType(v.typ || v.druh);
  const datumIso = v.datum ? iso(v.datum) : iso(nowDate);
  const kdy = localDate(v.datum ? new Date(datumIso) : nowDate);
  const hh = String(nowDate.getHours()).padStart(2, "0");
  const mm = String(nowDate.getMinutes()).padStart(2, "0");
  const cas = orez(v.cas) || hh + ":" + mm;
  const data = kopieDat(v.data);
  data.typ = typ;
  data.datum = datumIso;

  return {
    klient,
    zakazka: textNeboNull(v.zakazka),
    typ,
    druh: activityTypeToDb(typ),
    text,
    datum: datumIso,
    kdy,
    cas,
    kdo: orez(v.kdo),
    data,
  };
}

export function clientActivityTimeline(activities, clientId) {
  const id = orez(clientId);
  if (!id) return [];
  return seznam(activities)
    .filter((a) => a && !a.smazano && String(a.klient || "") === id)
    .sort((a, b) => {
      const diff = activityTimestamp(b) - activityTimestamp(a);
      if (Number.isFinite(diff) && diff !== 0) return diff;
      return 0;
    });
}

/* --- W20: Rucni CRM poznamky (client communication log) ---
   Automaticke aktivity pise system (faktura vytvorena, reminder odeslan),
   manual note pise freelancer sam: "klient slibil zaplatit do pateku",
   "jednani o rozsireni zakazky", "novy kontakt Martin misto Jana". Odliseni
   pres data.source = "manual" - timeline ikona a badge se ridi podle nej. */

/* Validace + shape rucni poznamky pro addRecord("activities", ...).
   Text i clientId jsou povinne, jinak null - prazdna poznamka by jen sumela
   v timeline. Deleguje na activityFields, pridava manual znacku do data. */
export function clientNoteFields(input, existingData) {
  const v = input || {};
  const text = orez(v.text);
  const clientId = orez(v.clientId != null ? v.clientId : v.klient);
  if (text === "" || clientId === "") return null;
  const fields = activityFields({ klient: clientId, typ: "Note", text }, v.now);
  if (!fields) return null;
  const data = kopieDat(existingData);
  for (const key of Object.keys(fields.data || {})) data[key] = fields.data[key];
  data.source = "manual";
  return { ...fields, data };
}

/* Sjednocena casova osa klienta: manual notes i automaticke aktivity
   chronologicky desc (nejnovejsi nahore). Kazdy radek dostane neblokove
   priznak isManualNote podle data.source / legacy data bez manual znacky
   zustavaji automaticka. */
export function clientTimelineWithNotes(activities, clientId) {
  return clientActivityTimeline(activities, clientId).map((row) => {
    const source = row && row.data && row.data.source;
    return { ...row, isManualNote: source === "manual" };
  });
}

/* --- D106: Smart Notes (pinning, vyhledavani, 1-klik prevod na termin) --- */

export function isNotePinned(note) {
  return Boolean(note && note.data && note.data.pinned);
}

export function toggleNotePinPatch(note) {
  const data = kopieDat(note && note.data);
  if (data.pinned) delete data.pinned;
  else data.pinned = true;
  return { data };
}

export function sortAndFilterNotes(notes, query = "") {
  const q = orez(query).toLowerCase();
  return seznam(notes)
    .filter((n) => {
      if (!n || n.smazano) return false;
      if (!q) return true;
      const body = String(n.text || n.poznamka || n.note || n.content || n.prepis || "").toLowerCase();
      return body.includes(q);
    })
    .sort((a, b) => {
      const pa = isNotePinned(a);
      const pb = isNotePinned(b);
      if (pa !== pb) return pa ? -1 : 1;
      const ta = Date.parse((a && (a.cas || a.kdy || a.zmeneno)) || "");
      const tb = Date.parse((b && (b.cas || b.kdy || b.zmeneno)) || "");
      if (Number.isFinite(ta) && Number.isFinite(tb)) return tb - ta;
      if (Number.isFinite(ta)) return -1;
      if (Number.isFinite(tb)) return 1;
      return 0;
    });
}

export function noteToDeadlinePayload(note) {
  if (!note || typeof note !== "object") return null;
  const raw = note.text ?? note.poznamka ?? note.note ?? note.content ?? note.prepis ?? "";
  const clean = orez(raw);
  if (clean === "") return null;
  const data = note.id ? { fromNoteId: String(note.id) } : {};
  return {
    text: clean,
    priorita: null,
    deadline: null,
    hotovo: false,
    zakazka: null,
    klient: null,
    data,
  };
}

/* Opakovane deadlines: po dokonceni se zrodi dalsi instance. Typicke pro
   mesicni uzavierky, tydenni reporty a kvartalni danove kontroly. Payload je
   pripraveny pro deadlineFields/addRecord - hotovo false, deadline posunuty
   podle cyklu. Bez repeat priznaku vraci null. */
export function recurringDeadlineSpawn(deadline) {
  if (!deadline || typeof deadline !== "object") return null;
  const repeat = deadline.data && deadline.data.repeat;
  if (repeat !== "weekly" && repeat !== "monthly") return null;
  const due = String(deadline.deadline || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return null;
  const step = new Date(due + "T00:00:00Z");
  if (Number.isNaN(step.getTime())) return null;
  if (repeat === "weekly") {
    step.setUTCDate(step.getUTCDate() + 7);
  } else {
    /* Monthly advance s clampnutim: setUTCMonth(31.1 + 1) by overflowl na
       3.3. a preskocil unor (vlna 43 soak). Posun na cilovy mesic se dnem
       omezenym na jeho posledni den - VAT deadline 31.1. -> 28.2., ne 3.3.
       Stejna konvence jako advancePeriod v recurringInvoices/subscriptions. */
    const totalMonths = step.getUTCFullYear() * 12 + step.getUTCMonth() + 1;
    const targetYear = Math.floor(totalMonths / 12);
    const targetMonth = totalMonths % 12;
    const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
    const clampedDay = Math.min(step.getUTCDate(), lastDay);
    step.setTime(Date.UTC(targetYear, targetMonth, clampedDay));
  }
  return {
    text: deadline.text || "",
    priorita: deadline.priorita != null ? deadline.priorita : null,
    deadline: step.toISOString().slice(0, 10),
    hotovo: false,
    zakazka: deadline.zakazka || null,
    klient: deadline.klient || null,
    data: { ...(deadline.data || {}) },
  };
}

/* Job template payload: opakovane typy zakazek (web redesign, logo, retainer)
   maji stejny checklist, cenatyp a sazbu. Freelancer vybere sablonu misto
   prepisovani 5 policek. Payload je pripraveny pro jobFields - nazev je
   "klient - sablona" pro rychlou identifikaci. */
export function jobTemplatePayload(template, klientNazev) {
  if (!template || typeof template !== "object") return null;
  const nazev = orez(template.nazev);
  if (!nazev) return null;
  const payload = {
    nazev: klientNazev ? orez(klientNazev) + " - " + nazev : nazev,
  };
  const cenatyp = orez(template.cenatyp);
  if (cenatyp === "fixed" || cenatyp === "hourly") payload.cenatyp = cenatyp;
  if (template.sazba != null && Number.isFinite(Number(template.sazba))) {
    payload.sazba = Number(template.sazba);
  }
  if (template.cena != null && Number.isFinite(Number(template.cena))) {
    payload.cena = Number(template.cena);
  }
  if (Array.isArray(template.checklist) && template.checklist.length) {
    payload.checklist = template.checklist
      .filter((item) => item && orez(item.text))
      .map((item) => ({ text: orez(item.text), done: false }));
  }
  return payload;
}

/* ICS export deadlines (RFC 5545): import do Google/Apple/Outlook kalendare.
   Freelancer planuje kapacitu v kalendari, ne v task listu - deadlines musi
   byt videt vedle callu. All-day events, hotovo se preskakuje (nesmi zdilt
   hotove veci), bez terminu nema smysl exportovat. CRLF radky jsou povinne. */
export function deadlinesToICS(deadlines = [], { invoices } = {}) {
  const escape = (value) =>
    String(value == null ? "" : value)
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\n/g, "\\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Papayai//Deadlines//CS",
    "CALSCALE:GREGORIAN",
  ];
  for (const d of deadlines || []) {
    if (!d || d.hotovo || d.smazano) continue;
    const due = String(d.deadline || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) continue;
    const dtstart = due.replace(/-/g, "");
    /* DTEND je exkluzivni - all-day event na jeden den konci nasledujici den. */
    const end = new Date(due + "T00:00:00Z");
    end.setUTCDate(end.getUTCDate() + 1);
    const dtend = end.toISOString().slice(0, 10).replace(/-/g, "");
    const uid = String(d.id || dtstart) + "@papayai";
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + uid,
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z",
      "DTSTART;VALUE=DATE:" + dtstart,
      "DTEND;VALUE=DATE:" + dtend,
      "SUMMARY:" + escape(d.text || "Deadline"),
      ...(d.poznamka ? ["DESCRIPTION:" + escape(d.poznamka)] : []),
      "END:VEVENT"
    );
  }
  /* Nezaplacene faktury se splatnosti - freelancer chce due dates v kalendari
     vedle ukolu (2026-12 rozsireni). Volitelny druhy parametr, zpetne kompatibilni. */
  for (const inv of Array.isArray(invoices) ? invoices : []) {
    if (!inv || inv.smazano || inv.zaplaceno) continue;
    if ((inv.stav || "").toLowerCase() === "paid") continue;
    const due = String(inv.splatnost || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) continue;
    const dtstart = due.replace(/-/g, "");
    const end = new Date(due + "T00:00:00Z");
    end.setUTCDate(end.getUTCDate() + 1);
    const dtend = end.toISOString().slice(0, 10).replace(/-/g, "");
    const castka = Number(inv.castka);
    const detail = Number.isFinite(castka) && castka !== 0
      ? "Amount: " + castka + " " + (inv.mena || "CZK")
      : null;
    lines.push(
      "BEGIN:VEVENT",
      "UID:invoice-" + String(inv.id || dtstart) + "@papayai",
      "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z",
      "DTSTART;VALUE=DATE:" + dtstart,
      "DTEND;VALUE=DATE:" + dtend,
      "SUMMARY:" + escape("Invoice due: " + (inv.cislo || "invoice")),
      ...(detail ? ["DESCRIPTION:" + escape(detail)] : []),
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldIcsLine).join("\r\n");
}

/* RFC 5545 folding na 75 oktetu: dlouhe ceske nazvy ukolu by jinak produkovaly
   nevalidni radky pro striktni parsery. Pokracovaci radka zacina mezerou;
   multibyte znak se nikdy netrhne uprostred (UTF-8 continuation 10xxxxxx). */
export function foldIcsLine(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts = [];
  let start = 0;
  let budget = 75;
  while (start < bytes.length) {
    let end = Math.min(start + budget, bytes.length);
    while (end > start && end < bytes.length && (bytes[end] & 0xc0) === 0x80) end -= 1;
    parts.push((parts.length === 0 ? "" : " ") + new TextDecoder().decode(bytes.slice(start, end)));
    start = end;
    budget = 74;
  }
  return parts.join("\r\n");
}


/* Rychle posunuti terminu (+1 den / +1 tyden) bez otevreni formulare.
   Freelancer casto odklada - jeden klik misto editace. Posun je od
   aktualniho terminu; kdyz je termin v minulosti (overdue), posun je od
   dneska, aby novy termin vysel do budoucnosti. Bez validniho terminu nebo
   nekladneho poctu dni vraci null. */
export function postponeDeadlinePatch(deadline, days) {
  if (!deadline || typeof deadline !== "object") return null;
  if (!Number.isFinite(days) || days <= 0) return null;
  const due = String(deadline.deadline || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return null;
  const base = new Date(due + "T00:00:00Z");
  if (Number.isNaN(base.getTime())) return null;
  const now = new Date();
  const todayUtc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  if (base < todayUtc) base.setTime(todayUtc.getTime());
  base.setUTCDate(base.getUTCDate() + days);
  return { deadline: base.toISOString().slice(0, 10) };
}

/* Hromadne upravy terminu (bulk actions v Tasks). Vraci patch object pro
   updateRecord - merge existujicich dat s patch hodnotami. Null/undefined
   hodnoty v patch se ignoruji, ostatni pole zaznamu se zachovaji. */
export function bulkDeadlinePatch(deadline, patch) {
  if (!deadline || typeof deadline !== "object") return null;
  if (!patch || typeof patch !== "object") return null;
  const merged = { ...deadline };
  for (const key of ["hotovo", "deadline", "priorita"]) {
    if (patch[key] !== null && patch[key] !== undefined) merged[key] = patch[key];
  }
  delete merged.id;
  delete merged.vytvoreno;
  delete merged.upraveno;
  return merged;
}
