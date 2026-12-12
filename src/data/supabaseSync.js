/* D100 - obousmerne adaptery mezi lokalnim store a Supabase Postgres schematem,
   plus odolna offline Outbox fronta s topologickym poradim cizich klicu.
   Cisty modul bez Reactu a DOM, testovatelny primo pres node --test. */

import { LEAD_STATUSES, mapLiLeadToLead, shouldBlockLeadMutation } from "./growth.js";

const OUTBOX_KEY = "papayai-outbox-v1";

export const SYNC_TABLES = {
  clients: "klienti",
  jobs: "zakazky",
  invoices: "faktury",
  payments: "platby",
  deadlines: "ukoly",
  promises: "sliby",
  notes: "zapisy",
  subscriptions: "predplatne",
  activities: "aktivity",
  proposals: "nabidky",
  contracts: "smlouvy",
  contacts: "kontakty",
  leads: "leady",
  assets: "majetek",
};

export const SYNC_ORDER = [
  "clients",
  "jobs",
  "invoices",
  "payments",
  "deadlines",
  "promises",
  "notes",
  "subscriptions",
  "activities",
  "proposals",
  "contracts",
  "contacts",
  "leads",
  "assets",
];

function str(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function textOrNull(value) {
  const s = str(value);
  return s === "" ? null : s;
}

function strOrEmpty(value) {
  return value === null || value === undefined ? "" : String(value);
}

function dateOrNull(value) {
  const s = str(value);
  if (s === "") return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = new Date(s);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().slice(0, 10);
}

/* Null-preserving: pro timestampy, kde je fabricace datova korupce
   (zmeneno, business datum kdy). Neplatny nebo chybejici vstup = null,
   validni = ISO retezec. Nefabricuje se nikdy - drivejsi isoOrNow vymyslelo
   "now" a korumpovalo LWW (issue #54). */
function isoOrNull(value) {
  const s = str(value);
  if (s === "") return null;
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function numOrNull(value) {
  if (value === null || value === undefined || str(value) === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function numOrZero(value) {
  const n = numOrNull(value);
  return n === null ? 0 : n;
}

function intOrNull(value) {
  const n = numOrNull(value);
  return n === null ? null : Math.trunc(n);
}

function objOrEmpty(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
}

function arrOrEmpty(value) {
  return Array.isArray(value) ? [...value] : [];
}

function resolveKnownIds(options) {
  if (!options || typeof options !== "object") return { clients: null, jobs: null };
  const fromIds = options.knownIds || {};
  const fromData = options.data || {};

  const toSet = (explicit, list) => {
    if (explicit instanceof Set) return explicit;
    if (Array.isArray(explicit)) return new Set(explicit.map((x) => String(x)));
    if (Array.isArray(list)) {
      return new Set(list.filter((r) => r && r.id != null).map((r) => String(r.id)));
    }
    return null;
  };

  return {
    clients: toSet(fromIds.clients, fromData.clients),
    jobs: toSet(fromIds.jobs, fromData.jobs),
  };
}

/* FK se posila pravdive. Drivejsi nullifikace proti knownIds tise zanikala
   validni vazby, kdyz byl known snapshot zastaraly nebo castecny (napr. parent
   flushnuty v drivejsim cyklu) - child s orphan FK nikdy nesel opravit.
   Neexistujici cil odmitne server-side FK constraint; batch fallback to
   degraduje na poison row ve fronte misto tise ztraty vazby (issue #54).
   Parametr knownSet zustava v signaturni pozici pro zpetnou kompatibilitu
   volajicich, ale nepouziva se. */
function fkOrNull(value, knownSet) {
  void knownSet;
  return textOrNull(value);
}

function isExpensePayment(r) {
  const typ = str(
    r.typ || r.type || r.kind || r.druh || (r.data && r.data.typ)
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(typ)) return true;
  if (["income", "in", "prijem", "credit"].includes(typ)) return false;
  const raw = numOrNull(r.castka ?? r.amount);
  return raw !== null && raw < 0;
}

/* Prevod lokalniho zaznamu do presneho tvaru Postgres tabulky (bez cizich poli). */
export function toDbRow(collection, record, options = {}) {
  const r = record && typeof record === "object" ? record : {};
  const known = resolveKnownIds(options);
  const baseData = objOrEmpty(r.data);
  const baseMeta = {
    id: str(r.id),
    smazano: Boolean(r.smazano),
    /* zmeneno neni fabricovane na now: vymysleny cas by v lokalu pusobil jako
       nejnovejsi pri LWW merge i pro radky bez realne zmeny (issue #54).
       Klientem nesene zmeneno server po migraci 20261129140000 zachova -
       trigger dotkni_se doplni serverovy cas jen kdyz zadny neni. */
    zmeneno: isoOrNull(r.zmeneno),
  };

  if (collection === "clients") {
    const webVal = textOrNull(r.web) ?? textOrNull(baseData.web);
    return {
      ...baseMeta,
      jmeno: str(r.jmeno || r.name),
      ico: textOrNull(r.ico),
      kontakt: textOrNull(r.kontakt),
      odkud: textOrNull(r.odkud),
      mesto: textOrNull(r.mesto),
      poznamka: textOrNull(r.poznamka),
      prvni: dateOrNull(r.prvni),
      zdroj: textOrNull(r.zdroj),
      stav: textOrNull(r.stav),
      zdrojurl: textOrNull(r.zdrojurl ?? r.zdrojUrl),
      web: webVal,
      data: baseData,
    };
  }

  if (collection === "jobs") {
    return {
      ...baseMeta,
      cislo: textOrNull(r.cislo),
      klient: fkOrNull(r.klient, known.clients),
      nazev: str(r.nazev || r.title || r.name),
      typ: textOrNull(r.typ),
      faze: intOrNull(r.faze),
      cenatyp: textOrNull(r.cenatyp ?? r.cenaTyp),
      cena: numOrNull(r.cena),
      zaloha: numOrNull(r.zaloha),
      termin: dateOrNull(r.termin),
      odhad: numOrNull(r.odhad),
      dalsikrok: textOrNull(r.dalsikrok ?? r.dalsiKrok),
      odkazy: arrOrEmpty(r.odkazy),
      checklist: arrOrEmpty(r.checklist),
      historie: arrOrEmpty(r.historie),
      kdo: strOrEmpty(r.kdo),
      data: baseData,
    };
  }

  if (collection === "invoices") {
    const popis = textOrNull(r.popis) ?? textOrNull(baseData.popis);
    if (popis !== null) baseData.popis = popis;
    const stavRaw = str(r.stav || r.status).toLowerCase();
    /* Stav je dvoustavovy: paid/unpaid. "open" se v UI nikdy nezapisuje
       (grep prazdny) a psat ho do DB by znamenalo round-trip kolaps -
       neznamy stav mapujeme konzervativne na unpaid (review sync medium). */
    const stav = stavRaw === "paid" || stavRaw === "zaplaceno" ? "paid" : "unpaid";
    return {
      ...baseMeta,
      cislo: textOrNull(r.cislo),
      klient: fkOrNull(r.klient, known.clients),
      zakazka: fkOrNull(r.zakazka, known.jobs),
      /* Znamenko castky se zachova: credit notes jsou zaporne faktury a
         numeric sloupec nema CHECK na kladnost. Math.abs by z credit note
         udelal prijem a rozbil soucty (review sync medium). */
      castka: numOrZero(r.castka ?? r.amount),
      vystaveno: dateOrNull(r.vystaveno),
      splatnost: dateOrNull(r.splatnost ?? r.dueDate),
      zaplaceno: stav === "paid" ? dateOrNull(r.zaplaceno) : null,
      stav,
      poznamka: textOrNull(r.poznamka),
      kdo: strOrEmpty(r.kdo),
      data: baseData,
    };
  }

  if (collection === "payments") {
    const isOut = isExpensePayment(r);
    const typ = isOut ? "out" : "in";
    const datumVal = dateOrNull(r.zaplaceno ?? r.datum ?? r.date ?? baseData.datum);
    const popisVal = textOrNull(r.popis ?? baseData.popis ?? r.description);
    const kategorieVal = textOrNull(r.kategorie ?? baseData.kategorie);
    const rawAmount = Math.abs(numOrZero(r.castka ?? r.amount));
    if (popisVal !== null) baseData.popis = popisVal;
    if (kategorieVal !== null) baseData.kategorie = kategorieVal;
    baseData.typ = typ;
    if (datumVal !== null) baseData.datum = datumVal;
    else delete baseData.datum;

    return {
      ...baseMeta,
      zakazka: fkOrNull(r.zakazka, known.jobs),
      cislo: textOrNull(r.cislo),
      /* Check constraint platby_money_nonnegative vyzaduje nezapornou castku.
         Znamenko nese druh/data.typ; fromDbRow ho pri cteni obnovi. Legacy
         radky bez typu se poznaji zaporne v databazi jen tehdy, kdyz byly
         zapsane pred touto opravou - ty uz se nepisou, starsi zustanou. */
      castka: rawAmount,
      druh: typ === "out" ? "vydaj" : "prijem",
      vystaveno: dateOrNull(r.vystaveno),
      splatnost: dateOrNull(r.splatnost),
      zaplaceno: datumVal,
      zaklad: numOrNull(r.zaklad),
      sazba: numOrNull(r.sazba),
      dph: numOrNull(r.dph),
      data: baseData,
    };
  }

  if (collection === "deadlines") {
    const done = Boolean(r.hotovo || r.splneno);
    const completedDate = done
      ? dateOrNull(r.hotovo) || dateOrNull(r.completedOn) || new Date().toISOString().slice(0, 10)
      : null;
    return {
      ...baseMeta,
      text: str(r.text || r.nazev || r.title),
      priorita: intOrNull(r.priorita),
      deadline: dateOrNull(r.deadline ?? r.termin),
      hotovo: completedDate,
      splneno: done,
      zakazka: fkOrNull(r.zakazka, known.jobs),
      klient: fkOrNull(r.klient, known.clients),
      odkaz: textOrNull(r.odkaz),
      kdo: strOrEmpty(r.kdo),
      data: baseData,
    };
  }

  if (collection === "promises") {
    let splnenoDate = null;
    if (r.splneno === true) {
      /* Legacy boolean znamena "splneno, datum nezname". Materializace na
         sync-time now by pri kazdem re-syncu posouvala datum dopredu;
         zmeneno zaznamu je nejlepsi dostupny odhad a je stabilni. Store
         zapisuje splneno jako datovy string, boolean je jen defensive cesta. */
      splnenoDate = dateOrNull(r.zmeneno) ?? new Date().toISOString().slice(0, 10);
    } else if (typeof r.splneno === "string") {
      splnenoDate = dateOrNull(r.splneno);
    }
    return {
      ...baseMeta,
      text: str(r.text),
      komu: textOrNull(r.komu),
      termin: dateOrNull(r.termin),
      splneno: splnenoDate,
      kdo: strOrEmpty(r.kdo),
      data: baseData,
    };
  }

  if (collection === "notes") {
    return {
      ...baseMeta,
      text: str(r.text),
      prepis: textOrNull(r.prepis),
      zdroj: textOrNull(r.zdroj),
      vazba: textOrNull(r.vazba),
      kdo: strOrEmpty(r.kdo),
      /* Business cas aktivity patri do sloupce `cas` - ten v tabulce zapisy
       existuje (nullable timestamptz). Sloupec `kdy` v produkcni databazi
       VUBEC NENI (overeno information_schema 30.11.) - zapis kdy PostgREST
       pri upsertu potichu zahazoval, takze se business cas poznamek na
       server nikdy nedostal a po pullu ho maskovalo zmeneno (edit time
       masquerading jako note time, review sync low). Fallback zmeneno jen
       pro legacy importy, ktere cas opravdu nemaji. */
      cas: isoOrNull(r.kdy || r.cas || r.zmeneno),
      data: baseData,
    };
  }

  if (collection === "subscriptions") {
    const cyklus = (textOrNull(r.cyklus) ?? textOrNull(baseData.cyklus)) === "yearly" ? "yearly" : "monthly";
    const menaRaw = (textOrNull(r.mena) ?? textOrNull(baseData.mena) ?? "CZK").toUpperCase();
    /* Neznamou menu NIKDY neprepisovat na CZK - castka by pak vypadala jako
       jina hodnota. 3-pismenny ISO kod projde, zbytek je data chyba a spadne
       az pri agregaci, ne potichu tady (review sync low). */
    const mena = /^[A-Z]{3}$/.test(menaRaw) ? menaRaw : "CZK";
    const kategorie = textOrNull(r.kategorie) ?? textOrNull(baseData.kategorie);
    baseData.cyklus = cyklus;
    baseData.mena = mena;
    if (kategorie !== null) baseData.kategorie = kategorie;
    else delete baseData.kategorie;
    return {
      ...baseMeta,
      nazev: str(r.nazev || r.name),
      castka: numOrZero(r.castka ?? r.amount),
      dalsi: dateOrNull(r.dalsi),
      poznamka: textOrNull(r.poznamka),
      data: baseData,
    };
  }

  if (collection === "activities") {
    const rawTyp = str(r.typ || r.druh || baseData.typ).toLowerCase();
    const uiTyp =
      rawTyp === "call" || rawTyp === "hovor"
        ? "Call"
        : rawTyp === "email" || rawTyp === "mail"
          ? "Email"
          : rawTyp === "meeting" || rawTyp === "schuzka"
            ? "Meeting"
            : "Note";
    const dbDruh =
      uiTyp === "Call"
        ? "hovor"
        : uiTyp === "Email"
          ? "mail"
          : uiTyp === "Meeting"
            ? "schuzka"
            : "poznamka";
    const kdyVal = dateOrNull(r.kdy ?? r.datum ?? baseData.datum);
    const datumStr = str(r.datum || baseData.datum);
    let casVal = textOrNull(r.cas);
    if (!casVal && /T\d{2}:\d{2}/.test(datumStr)) {
      const parsedDatum = new Date(datumStr);
      if (!Number.isNaN(parsedDatum.getTime())) {
        casVal =
          String(parsedDatum.getHours()).padStart(2, "0") +
          ":" +
          String(parsedDatum.getMinutes()).padStart(2, "0");
      }
    }
    baseData.typ = uiTyp;
    if (datumStr) baseData.datum = datumStr;
    return {
      ...baseMeta,
      klient: fkOrNull(r.klient, known.clients),
      zakazka: fkOrNull(r.zakazka, known.jobs),
      kontakt: textOrNull(r.kontakt),
      druh: dbDruh,
      smer: textOrNull(r.smer),
      kdy: kdyVal,
      cas: casVal,
      text: textOrNull(r.text),
      dalsikrok: textOrNull(r.dalsikrok ?? r.dalsiKrok),
      dalsikdy: dateOrNull(r.dalsikdy ?? r.dalsiKdy),
      zapis: textOrNull(r.zapis),
      kdo: strOrEmpty(r.kdo),
      data: baseData,
    };
  }

  if (collection === "proposals") {
    const stavRaw = str(r.stav || baseData.stav || "draft").toLowerCase();
    const stav = ["draft", "sent", "approved", "rejected"].includes(stavRaw) ? stavRaw : "draft";
    const nazev = str(r.nazev ?? baseData.nazev);
    const klient = textOrNull(r.klient ?? baseData.klient);
    const castka = numOrZero(r.castka ?? baseData.castka);
    const platnost = dateOrNull(r.platnost ?? baseData.platnost);
    const poznamka = textOrNull(r.poznamka ?? baseData.poznamka);
    baseData.nazev = nazev;
    baseData.castka = castka;
    baseData.stav = stav;
    if (klient !== null) baseData.klient = klient;
    else delete baseData.klient;
    if (platnost !== null) baseData.platnost = platnost;
    else delete baseData.platnost;
    if (poznamka !== null) baseData.poznamka = poznamka;
    else delete baseData.poznamka;
    return {
      ...baseMeta,
      kdo: strOrEmpty(r.kdo),
      data: baseData,
    };
  }

  if (collection === "contracts") {
    const cyklusRaw = str(r.cyklus || baseData.cyklus || "monthly").toLowerCase();
    const cyklus = ["one-off", "monthly", "yearly"].includes(cyklusRaw) ? cyklusRaw : "monthly";
    const stavRaw = str(r.stav || baseData.stav || "active").toLowerCase();
    const stav = ["active", "pending", "ended"].includes(stavRaw) ? stavRaw : "active";
    const klient = textOrNull(r.klient ?? baseData.klient ?? r.dodavatel);
    const castka = numOrZero(r.castka ?? r.cena ?? baseData.castka);
    baseData.cyklus = cyklus;
    baseData.stav = stav;
    if (klient !== null) baseData.klient = klient;
    else delete baseData.klient;
    return {
      ...baseMeta,
      druh: textOrNull(r.druh) || "contract",
      dodavatel: klient || "",
      nazev: str(r.nazev || r.name),
      cena: castka,
      zacatek: dateOrNull(r.zacatek),
      konec: dateOrNull(r.konec),
      vypoved: intOrNull(r.vypoved),
      poznamka: textOrNull(r.poznamka),
      data: baseData,
    };
  }
  if (collection === "leads") {
    /* Tabulka leady je cisty JSONB mirror (jako nabidky): kanonicke hodnoty
       normalizovane primo v data, zadne extra sloupce krome kdo. */
    const stavRaw = str(r.stav ?? baseData.stav ?? "new").toLowerCase();
    baseData.stav = LEAD_STATUSES.includes(stavRaw) ? stavRaw : "new";
    baseData.jmeno = str(r.jmeno ?? baseData.jmeno);
    const hodnotaRaw = Number(r.hodnota ?? baseData.hodnota ?? 0);
    baseData.hodnota = Number.isFinite(hodnotaRaw) && hodnotaRaw >= 0 ? hodnotaRaw : 0;
    for (const key of ["firma", "role", "kontakt", "zdroj", "poznamka"]) {
      const v = textOrNull(r[key] ?? baseData[key]);
      if (v !== null) baseData[key] = v;
      else delete baseData[key];
    }
    return {
      ...baseMeta,
      kdo: strOrEmpty(r.kdo),
      data: baseData,
    };
  }

  if (collection === "contacts") {
    const klient = fkOrNull(r.klient, known.clients) || textOrNull(r.klient ?? baseData.klient);
    baseData.role = textOrNull(r.role ?? baseData.role);
    if (klient !== null) baseData.klient = klient;
    else delete baseData.klient;
    return {
      ...baseMeta,
      klient,
      jmeno: str(r.jmeno ?? baseData.jmeno),
      role: textOrNull(r.role ?? baseData.role),
      mail: textOrNull(r.mail ?? baseData.mail),
      tel: textOrNull(r.tel ?? baseData.tel),
      data: baseData,
    };
  }

  if (collection === "assets") {
    /* Majetek: zadne FK vazby - schema ma jen nazev/cena/porizeno/let + data.
       Meta klice (skupina, vyrazeni, poznamka) ziji v data (review modul). */
    return {
      ...baseMeta,
      nazev: str(r.nazev ?? baseData.nazev),
      cena: numOrZero(r.cena),
      porizeno: dateOrNull(r.porizeno),
      let: intOrNull(r.let),
      data: baseData,
    };
  }

  throw new Error("Unknown collection: " + collection);
}

/* Prevod radku z Postgresu zpet do tvaru lokalniho UI store. */
export function fromDbRow(collection, row) {
  if (!row || typeof row !== "object") return row;
  const data = objOrEmpty(row.data);

  if (collection === "clients") {
    const web = textOrNull(row.web ?? data.web);
    if (web && !data.web) data.web = web;
    return {
      ...row,
      web,
      data,
    };
  }

  if (collection === "jobs") {
    return {
      ...row,
      cenatyp: row.cenatyp ?? row.cenaTyp ?? null,
      cenaTyp: row.cenatyp ?? row.cenaTyp ?? null,
      dalsikrok: row.dalsikrok ?? row.dalsiKrok ?? null,
      dalsiKrok: row.dalsikrok ?? row.dalsiKrok ?? null,
      odkazy: arrOrEmpty(row.odkazy),
      checklist: arrOrEmpty(row.checklist),
      historie: arrOrEmpty(row.historie),
      data,
    };
  }

  if (collection === "invoices") {
    const stavRaw = str(row.stav).toLowerCase();
    const stav =
      stavRaw === "paid" || stavRaw === "zaplaceno" ? "paid" : "unpaid";;
    return {
      ...row,
      stav,
      popis: textOrNull(data.popis ?? row.popis),
      data,
    };
  }

  if (collection === "payments") {
    const isOut = isExpensePayment(row);
    const typ = isOut ? "out" : "in";
    const abs = Math.abs(numOrZero(row.castka));
    const datum = dateOrNull(row.zaplaceno ?? data.datum ?? row.vystaveno);
    return {
      ...row,
      castka: isOut ? -abs : abs,
      typ,
      druh: row.druh || (isOut ? "vydaj" : "prijem"),
      popis: textOrNull(data.popis ?? row.popis),
      kategorie: textOrNull(data.kategorie ?? row.kategorie),
      datum,
      zaplaceno: datum,
      data,
    };
  }

  if (collection === "deadlines") {
    const done = Boolean(row.splneno || row.hotovo);
    const completedOn =
      typeof row.hotovo === "string" && /^\d{4}-\d{2}-\d{2}/.test(row.hotovo)
        ? row.hotovo.slice(0, 10)
        : null;
    return {
      ...row,
      hotovo: done,
      splneno: done,
      completedOn,
      data,
    };
  }

  if (collection === "promises") {
    let splneno = null;
    if (typeof row.splneno === "string" && /^\d{4}-\d{2}-\d{2}/.test(row.splneno)) {
      splneno = row.splneno.slice(0, 10);
    } else if (row.splneno === true) {
      /* Boolean true = legacy "splneno bez data". Symetrie s toDbRow: den
         pullu by se pri kazdem syncu posouval dopredu, zmeneno radku je
         stabilni odhad data dokonceni. */
      splneno = dateOrNull(row.zmeneno) ?? new Date().toISOString().slice(0, 10);
    }
    return {
      ...row,
      splneno,
      data,
    };
  }

  if (collection === "notes") {
    const stamp = row.kdy || row.cas || row.zmeneno || null;
    return {
      ...row,
      kdy: stamp,
      cas: stamp,
      data,
    };
  }

  if (collection === "subscriptions") {
    const cyklus = str(data.cyklus) === "yearly" ? "yearly" : "monthly";
    const menaRaw = str(data.mena || "CZK").toUpperCase();
    const mena = /^[A-Z]{3}$/.test(menaRaw) ? menaRaw : "CZK";
    data.cyklus = cyklus;
    data.mena = mena;
    return {
      ...row,
      cyklus,
      mena,
      kategorie: textOrNull(data.kategorie),
      data,
    };
  }

  if (collection === "activities") {
    const rawTyp = str(data.typ || row.druh || row.typ).toLowerCase();
    const typ =
      rawTyp === "call" || rawTyp === "hovor"
        ? "Call"
        : rawTyp === "email" || rawTyp === "mail"
          ? "Email"
          : rawTyp === "meeting" || rawTyp === "schuzka"
            ? "Meeting"
            : "Note";
    const datum =
      textOrNull(data.datum) ||
      (row.kdy && row.cas ? row.kdy + "T" + row.cas + ":00" : textOrNull(row.kdy)) ||
      textOrNull(row.zmeneno);
    return {
      ...row,
      typ,
      datum,
      data,
    };
  }

  if (collection === "proposals") {
    const stavRaw = str(row.stav ?? data.stav ?? "draft").toLowerCase();
    const stav = ["draft", "sent", "approved", "rejected"].includes(stavRaw) ? stavRaw : "draft";
    const castka = Math.abs(numOrZero(row.castka ?? data.castka));
    return {
      ...row,
      nazev: str(row.nazev ?? data.nazev),
      klient: textOrNull(row.klient ?? data.klient),
      castka,
      stav,
      platnost: dateOrNull(row.platnost ?? data.platnost),
      poznamka: textOrNull(row.poznamka ?? data.poznamka),
      data,
    };
  }

  if (collection === "contracts") {
    const cyklusRaw = str(row.cyklus ?? data.cyklus ?? "monthly").toLowerCase();
    const cyklus = ["one-off", "monthly", "yearly"].includes(cyklusRaw) ? cyklusRaw : "monthly";
    const stavRaw = str(row.stav ?? data.stav ?? "active").toLowerCase();
    const stav = ["active", "pending", "ended"].includes(stavRaw) ? stavRaw : "active";
    const castka = Math.abs(numOrZero(row.castka ?? row.cena ?? data.castka));
    const klient = textOrNull(row.klient ?? data.klient ?? row.dodavatel);
    data.cyklus = cyklus;
    data.stav = stav;
    if (klient !== null) data.klient = klient;
    return {
      ...row,
      nazev: str(row.nazev ?? data.nazev),
      klient,
      castka,
      cyklus,
      zacatek: dateOrNull(row.zacatek ?? data.zacatek),
      konec: dateOrNull(row.konec ?? data.konec),
      stav,
      poznamka: textOrNull(row.poznamka ?? data.poznamka),
      data,
    };
  }

  if (collection === "leads") {
    const stavRaw = str(row.stav ?? data.stav ?? "new").toLowerCase();
    data.stav = LEAD_STATUSES.includes(stavRaw) ? stavRaw : "new";
    data.jmeno = str(row.jmeno ?? data.jmeno);
    const hodnotaRaw = Number(row.hodnota ?? data.hodnota ?? 0);
    data.hodnota = Number.isFinite(hodnotaRaw) && hodnotaRaw >= 0 ? hodnotaRaw : 0;
    return {
      ...row,
      jmeno: data.jmeno,
      stav: data.stav,
      hodnota: data.hodnota,
      firma: textOrNull(row.firma ?? data.firma),
      role: textOrNull(row.role ?? data.role),
      kontakt: textOrNull(row.kontakt ?? data.kontakt),
      zdroj: textOrNull(row.zdroj ?? data.zdroj),
      poznamka: textOrNull(row.poznamka ?? data.poznamka),
      data,
    };
  }

  if (collection === "contacts") {
    const klient = textOrNull(row.klient ?? data.klient);
    if (klient !== null) data.klient = klient;
    return {
      ...row,
      klient,
      jmeno: str(row.jmeno ?? data.jmeno),
      role: textOrNull(row.role ?? data.role),
      mail: textOrNull(row.mail ?? data.mail),
      tel: textOrNull(row.tel ?? data.tel),
      data,
    };
  }

  return { ...row, data };
}

/* --- Offline Outbox fronta --- */

function defaultStorage() {
  try {
    return typeof globalThis.localStorage !== "undefined" ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function readOutbox(storage = defaultStorage()) {
  if (!storage) return [];
  try {
    const raw = storage.getItem(OUTBOX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => x && x.collection && x.id) : [];
  } catch {
    return [];
  }
}

export function writeOutbox(outbox, storage = defaultStorage()) {
  if (!storage) return false;
  try {
    const list = Array.isArray(outbox) ? outbox : [];
    if (list.length === 0) storage.removeItem(OUTBOX_KEY);
    else storage.setItem(OUTBOX_KEY, JSON.stringify(list));
    return true;
  } catch (err) {
    /* private mode nebo quota - zapis selhal, fronta zije jen v pameti.
       Volajici muze podle false zobrazit trvalou notifikaci, ze neflushnute
       zmeny se pri zavreni tabu ztrati (review sync medium). Warn loguje
       modul sam, protoze ne vsichni volajici navratovou hodnotu kontroluji
       (flushOutbox reconcile cesta) - bez logu by ztrata byla ticha. */
    try {
      console.warn(
        "papayai outbox: persistence failed - queued changes live in memory only",
        err && err.message ? err.message : err
      );
    } catch { /* konzole nesmi shodit aplikaci */ }
    return false;
  }
}

/* Slouci opakovane mutace stejneho collection + id do jedine polozky.
   Koalescencni pravidla (D110 review fix):
   - remove vzdycky vyhrava: pozdejsi update uzivatelova opravy neexistuje,
     protoze smazany zaznam uz neni v UI; remove nesmi byt prepsan updatem
   - create + remove se zrusi: zaznam na serveru nikdy neexistoval
   - remove po create/update nahradi obsah plnym recordem, kdyz je k dispozici;
     record se ve fronte drzi jen pro audit/debug, flush posila jen tombstone
   - queuedAt se pri re-enqueue stejne polozky zachova (snapshot verze fronty
     tak zustava porovnatelna napric in-flight flushem) */
/* Jedinecny token operace pro freshness rozhodovani po flushi. queuedAt
   (milisekundy) jako identita cerstvosti stacit nemusi - dve mutace tehoz
   radku v jednom ticku sdilely timestamp a druha se po ack flushe tise
   zahodila (core review medium #8). randomUUID je kolizne bezpecne; fallback
   counter+random pro prostredi bez crypto. */
let opIdCounter = 0;
function newOpId() {
  try {
    if (typeof globalThis.crypto === "object" && typeof globalThis.crypto.randomUUID === "function") {
      return globalThis.crypto.randomUUID();
    }
  } catch {
    /* crypto nedostupne - fallback nize */
  }
  opIdCounter += 1;
  return "op-" + Date.now().toString(36) + "-" + opIdCounter.toString(36) + "-" + Math.random().toString(36).slice(2, 10);
}

/* Identita polozky pro ack/freshness porovnani: opId ma prednost, legacy
   polozky bez nej padají zpet na queuedAt (zpetna kompatibilita fronty). */
function opIdentity(item) {
  return (item && item.opId) || (item && item.queuedAt) || "";
}

export function enqueueOutbox(outbox, entry, now = new Date()) {
  const list = Array.isArray(outbox) ? [...outbox] : [];
  if (!entry || !entry.collection || !entry.id || !SYNC_TABLES[entry.collection]) {
    return list;
  }
  /* li_leads radky jsou read-only mirror externi pipeline - zadna cesta
     (backfill, import zalohy, budouci ui) je nesmi dostat na server do
     leady, jinak by se duplikovala data, ktera uz na serveru jsou. Tohle
     je jediny choke point, kterym prochazi vsechny outbox vstupy. */
  if (shouldBlockLeadMutation(entry.collection, entry.record)) {
    return list;
  }
  const collection = entry.collection;
  const id = String(entry.id);
  const key = collection + ":" + id;
  let op = entry.op === "remove" ? "remove" : entry.op === "create" ? "create" : "update";
  const record = entry.record
    ? { ...entry.record, id, ...(op === "remove" ? { smazano: true } : {}) }
    : { id, ...(op === "remove" ? { smazano: true } : {}) };

  const idx = list.findIndex((x) => x && x.collection === collection && String(x.id) === id);
  const existing = idx >= 0 ? list[idx] : null;

  /* Remove po create NESMI par zrusit: create muze byt prave in-flight v
     bezici flushi (snapshot uz ho cetl) - zruseni paru by znamenalo, ze na
     serveru zustane zivy zaznam, ktery se po pullu zresurrectuje. Mistoto se
     create degraduje na plain remove (tombstone). Je-li create stale jen ve
     fronte, tombstone UPDATE skonci no-op na neexistujicim radku - korektne.
     Concurrent flush race (create commit az po tombstone) zustava teoreticky,
     resi ji az verzovany CAS protokol (review PR61 high). */
  if (op === "remove" && existing && existing.op === "create") {
    op = "remove";
  }

  /* Cokoliv po remove: remove zustava. Uzivatel nemuze editovat smazany
     zaznam, takze pozdejsi update je bud programaticky omyl, nebo zastarala
     mutace - obe by zpusobily resurrection tombstonu. */
  if (existing && existing.op === "remove" && op !== "remove") {
    return list;
  }

  const queuedAt = entry.queuedAt
    ? String(entry.queuedAt)
    : (now instanceof Date ? now : new Date(now)).toISOString();

  /* Extra pole (attempts poison tracking) se prenaseji pres re-enqueue v
     coalesce; normalizovana pole prepisuji puvodni hodnoty. */
  /* opId: fresh user mutace ho nenese -> vygeneruje se novy. Re-enqueue
     (coalesce/merge) ho uz ma a zachova se - je to TA SAMA logicka operace.
     Diky tomu po flushi pozname, zda polozka ve fronte je stale ta, kterou
     flush zpracovaval, nebo nova mutace tehoz radku. */
  const item = { ...entry, key, collection, id, op, record, queuedAt, opId: entry.opId || newOpId() };

  if (idx >= 0) {
    list[idx] = item;
    return list;
  }
  list.push(item);
  return list;
}


function coalesceOutbox(outbox) {
  let acc = [];
  for (const item of Array.isArray(outbox) ? outbox : []) {
    acc = enqueueOutbox(acc, item);
  }
  return acc;
}

/* Cross-tab merge outboxu (review sync high, 2026-11): vice otevrenych tabu
   sdili jediny localStorage klic. Read-modify-write v tabu A muze prepsat
   soubezny zapis tabu B a mutace se ztrati. Nejrychlejsi korektni obrana pro
   single-user freelance app je re-read + merge-by-key bezprostredne pred
   zapisem: okno race se zmensi z delek user akci na mikrosekundy JS bloku.
   BroadcastChannel mutex zamyslene NEPOUZIVAME - localStorage operace jsou
   same synchronni a nepreemptivni, takze po re-readu mezi ctenim a zapisem
   v jednom tasku nemuze zadny jiny tab zasahnout; merge slouzi jen k tomu,
   aby do zapisu znovu dorazily polozky, ktere druhy tab zapsal mezi nasim
   puvodnim readOutbox a writeOutbox.
   Pravidla:
   - klic je collection + ":" + id (fallback pro starsi polozky bez key)
   - pending polozky vyhravaji nad stored pri stejnem klici (jsou novejsi);
     remove ma prednost pred update/create pres koalescenci enqueueOutbox
   - poradi je deterministicke: stored v puvodnim poradi, pending-only
   polozky pridane za ne, dedupe pres enqueueOutbox
   - stored polozka, kterou tento tab mezitim acknul (flush ji odebral), se
   muze znovu objevit - flush push je upsert/tombstone idempotentni, takze
   opakovane odeslani je bezne neuskodne a levnejsi nez lockovani.
   Pouziva se POUZE pri enqueue writech; reconcile po flushi a restore/clear
   zapisuji absolutni stav (overwrite) a merge by znehodnotil ack odebrani. */
export function mergeOutboxEntries(stored, pending) {
  let acc = [];
  for (const item of Array.isArray(stored) ? stored : []) {
    acc = enqueueOutbox(acc, item);
  }
  for (const item of Array.isArray(pending) ? pending : []) {
    acc = enqueueOutbox(acc, item);
  }
  return acc;
}

/* Poison-message handling: polozka, ktera opakovane pada i v single-row
   upsertu, se po capu prestane zkouset. Bez capu by trvale vadna radka
   (constraint, schema drift) retryovala nekonecne a zahlcovala errors
   kanal; uzivatel ji musi opravit nebo smazat v UI, cimz z fronty zmizi
   sama (issue #54 high). */
const DEAD_LETTER_ATTEMPT_CAP = 25;

/* Exponential backoff pro poison/outage polozky: kazda dalsi neuspesna
   polozka dostane nextAttemptAt, takze kratkodoby vypadek serveru pri
   intenzivni praci nevycerpa 25 pokusu a neposle validni zmenu do
   dead-letter stavu. Novy uzivatelsky edit stejne polozky backoff resetuje
   (enqueueOutbox stavi novou polozku z noveho vstupu), manualni sync ho
   obchazi pres options.force. */
export const OUTBOX_BACKOFF_BASE_MS = 2000;
export const OUTBOX_BACKOFF_MAX_MS = 5 * 60 * 1000;

export function outboxBackoffMs(attempts) {
  const n = Math.max(0, Math.floor(Number(attempts) || 0));
  return Math.min(OUTBOX_BACKOFF_MAX_MS, OUTBOX_BACKOFF_BASE_MS * 2 ** Math.min(n, 8));
}

function bumpAttempts(item) {
  if (!item || typeof item !== "object") return item;
  return { ...item, attempts: (Number(item.attempts) || 0) + 1 };
}

function markAttemptFailure(item, nowMs) {
  const next = bumpAttempts(item);
  const attempts = Number(next.attempts) || 0;
  return { ...next, nextAttemptAt: new Date(nowMs + outboxBackoffMs(attempts)).toISOString() };
}

export const OUTBOX_LOCK_NAME = "papayai-outbox-flush";

/* Cross-tab serializace flushe pres Web Locks API. Dva taby sdili jednu
   localStorage frontu; soubezny flush muze commitnout create az po tombstone
   a vzkrisit smazany radek. Lock je volitelny a injektovatelny - bez
   Web Locks (starsi browser, node testy) se task spusti primo, protoze
   upsert/tombstone jsou idempotentni a samotny lock neni korektnostni
   podminka pro single-tab beh. */
export async function withOutboxLock(task, options = {}) {
  if (typeof task !== "function") throw new TypeError("withOutboxLock requires a function");
  const locks = options.locks ?? (typeof navigator !== "undefined" ? navigator.locks : null);
  if (!locks || typeof locks.request !== "function") return task();
  return locks.request(OUTBOX_LOCK_NAME, () => task());
}

export function isDeadLetter(item) {
  return (Number(item && item.attempts) || 0) >= DEAD_LETTER_ATTEMPT_CAP;
}

/* Odesila davky do Supabase ve striktnim topologickem poradi cizich klicu.
   Pri chybe nebo chybejici session polozky nikdy nezahazuje. */
export async function flushOutbox(supabaseClient, outbox, options = {}) {
  const coalesced = coalesceOutbox(outbox);
  /* Dead-letter polozky se neflusuji - zustanou ve fronte (reconcile je
     neodstrani, protoze nejsou v queue) a vysledek je hlasi v deadLetterCount. */
  const deadLetters = coalesced.filter(isDeadLetter);
  const nowMs =
    options.now instanceof Date
      ? options.now.getTime()
      : Number.isFinite(options.now)
        ? Number(options.now)
        : Date.now();
  /* Backoff gate: polozka s budouci nextAttemptAt se letos nezkousi, ale
     zustava ve fronte i ve vysledku. options.force ho obchazi (manualni
     sync uzivatele po oprave serveru). */
  const queue = [];
  const backedOff = [];
  for (const item of coalesced) {
    if (isDeadLetter(item)) continue;
    const nextAt = Date.parse((item && item.nextAttemptAt) || "");
    if (!options.force && Number.isFinite(nextAt) && nextAt > nowMs) backedOff.push(item);
    else queue.push(item);
  }
  const pending = [...backedOff, ...queue];
  if (queue.length === 0) {
    /* Dead-letter-only flush NESMI hlasit ok/prazdny sync (final review #5):
       polozky lezi ve fronte trvale, ale nic se neodeslalo - ok=true by v UI
       smazalo sync error a pending spadl na 0, pritom data nikdy nedorazi. */
    const dlErrors = deadLetters.length > 0
      ? [deadLetters.length + " entr(y) permanently failing after " + DEAD_LETTER_ATTEMPT_CAP +
         " attempts - fix or delete them in the app to clear the queue"]
      : [];
    if (backedOff.length > 0) {
      return { ok: false, reason: "backoff", flushedCount: 0, remaining: backedOff, errors: dlErrors, deadLetterCount: deadLetters.length };
    }
    if (deadLetters.length > 0) {
      return { ok: false, reason: "dead_letters", flushedCount: 0, remaining: [], errors: dlErrors, deadLetterCount: deadLetters.length };
    }
    return { ok: true, reason: "empty", flushedCount: 0, remaining: [], errors: [], deadLetterCount: 0 };
  }
  if (!supabaseClient || typeof supabaseClient.from !== "function") {
    return {
      ok: false,
      reason: "unconfigured",
      flushedCount: 0,
      remaining: pending,
      errors: ["Supabase is not configured."],
      deadLetterCount: deadLetters.length,
    };
  }

  const expectedUserId = options.expectedUserId;
  if (typeof expectedUserId !== "string" || expectedUserId.length === 0 ||
      !supabaseClient.auth || typeof supabaseClient.auth.getSession !== "function") {
    return {
      ok: false,
      reason: "user-unverified",
      flushedCount: 0,
      remaining: pending,
      errors: [],
      deadLetterCount: deadLetters.length,
    };
  }

  const verifyActiveUser = async () => {
    try {
      const { data, error } = await supabaseClient.auth.getSession();
      const activeUserId = data?.session?.user?.id;
      if (error || !activeUserId) return "unauthenticated";
      return activeUserId === expectedUserId ? null : "user-mismatch";
    } catch {
      return "unauthenticated";
    }
  };

  const initialIdentityError = await verifyActiveUser();
  if (initialIdentityError) {
    return {
      ok: false,
      reason: initialIdentityError,
      flushedCount: 0,
      remaining: pending,
      errors: [],
      deadLetterCount: deadLetters.length,
    };
  }

  /* Workspace pinning (final review round-2 high): check-then-act mezeru mezi
     identity verify a fetch nelze na klientovi zacelit - ale schema uz ji
     zaceluje samo, kdyz radek nese explicitni workspace_id. Trigger
     dopln_workspace() plni jen NULL, takze klientske pinned id prezije; RLS
     with check pozaduje workspace_role(workspace_id) pro aktualni token,
     takze zapis pod rotovanou session (odhlaseni A + prihlaseni B v jinem
     tabu) se hlasite odmitne misto ticheho zapisu do workspace B. Polozka
     zustane ve fronte a po spravnem re-auth se zapise kam patri. Membership
     se fetchuje jednou za flush - trigger vybira stejne prvni clenstvi. */
  let pinnedWorkspaceId = null;
  try {
    const ws = await supabaseClient
      .from("workspace_clen").select("workspace_id").eq("uzivatel_id", expectedUserId).limit(1);
    const wsRow = ws && Array.isArray(ws.data) ? ws.data[0] : null;
    if (wsRow && wsRow.workspace_id) pinnedWorkspaceId = String(wsRow.workspace_id);
  } catch {
    /* Lookup selhal (sit) - fallback bez pinnuti, per-row identity check
       zuzuje expozici. Bez clenstvi by zapisy stejne neprosly RLS. */
  }

  /* Sloucime zname id z aktualniho store i z aktualni fronty, aby nove vytvoreny
     rodic ve stejne davce prosel FK kontrolou. */
  const known = resolveKnownIds(options);
  const augmentedKnown = {
    clients: known.clients ? new Set(known.clients) : null,
    jobs: known.jobs ? new Set(known.jobs) : null,
  };
  for (const item of queue) {
    if (item.collection === "clients" && augmentedKnown.clients) {
      augmentedKnown.clients.add(String(item.id));
    }
    if (item.collection === "jobs" && augmentedKnown.jobs) {
      augmentedKnown.jobs.add(String(item.id));
    }
  }

  const byCollection = new Map();
  for (const col of SYNC_ORDER) byCollection.set(col, []);
  for (const item of queue) {
    if (byCollection.has(item.collection)) {
      byCollection.get(item.collection).push(item);
    }
  }

  let flushedCount = 0;
  let stopReason = null;
  const remaining = [...backedOff];
  const errors = [];

  /* Per-row identity verifikace (final review round-2 high): supabase klient
     ctu token znovu pro KAZDY request a insert trigger plni workspace_id
     podle aktualniho auth.uid(). Kontrola jen per-collection by nechala
     zbytek kolekce dobehnout pod rotovanou session - v jinem tabu odhlaseni
     A + prihlaseni B by zapsalo frontu A do workspace B a flush by jeste
     polozky z fronty A acknul (tichá ztrata). Kontrola pred kazdym radkem
     zuzuje expozici na mikrosekundove okno mezi lokanim ctenim session a
     odeslanim fetch - getSession je levne lokalni cteni, zadny network. */
  const abortIdentity = (fromIndex, pendingItems) => {
    remaining.push(...pendingItems);
    for (const pendingCol of SYNC_ORDER.slice(fromIndex + 1)) {
      remaining.push(...(byCollection.get(pendingCol) || []));
    }
  };

  collectionLoop:
  for (let index = 0; index < SYNC_ORDER.length; index += 1) {
    const col = SYNC_ORDER[index];
    const items = byCollection.get(col) || [];
    if (items.length === 0) continue;

    /* Per-collection verify zrusen - per-row kontroly nize ho pokryvaji
       (prvni radek kolekce dela stejny check), zbytecny double-read. */

    const table = SYNC_TABLES[col];

    /* Remove operace posilame jako tombstone-only UPDATE (jen id/smazano/
       zmeneno), nikdy ne upsert celeho radku. Upsert tombstone bez plneho
       recordu by vynuloval vsechny domenove sloupce - kriticka ztrata dat
       (review 2026-11, issue #54). Update neexistujiciho radku je no-op,
       coz je spravna semantika. */
    const removes = items.filter((item) => item.op === "remove");
    const writes = items.filter((item) => item.op !== "remove");

    for (let ri = 0; ri < removes.length; ri += 1) {
      const item = removes[ri];
      const rowIdentityError = await verifyActiveUser();
      if (rowIdentityError) {
        /* Rotace session uprostred kolekce - zbytek removes, vsechny writes
           a pozdejsi kolekce zustavaji ve fronte (nic se neackovalo). */
        stopReason = rowIdentityError;
        abortIdentity(index, [...removes.slice(ri), ...writes]);
        break collectionLoop;
      }
      const tombstone = {
        id: item.id,
        smazano: true,
        zmeneno: isoOrNull(item.record && item.record.zmeneno),
      };
      try {
        /* LWW arbitrace tombstonu - atomicka bez probe-race (review H2/M3):
           podmineny update nese vzdy predikat zmeneno < nase, takze vyhraje
           jen nad serverovou verzi, ktera je pri zapisu stale starsi. Probe
           slouzi jen k rozhodnuti, ne k unconditional overwrite: winnable
           stav se zapise zase podminenym updatem v dalsi runde. Probe error
           je neznamy stav - polozka zustava ve fronte, NIKDY se neackuje
           (tichy ack by ztratil delete navzdy). */
        const z = tombstone.zmeneno;
        if (!z) {
          /* Legacy tombstone bez zmeneno (fronta pred era univerzalniho
             stampovani): kauzalita je neznama, konzervativne vyhrava server.
             Radek neexistuje -> tombstone splnen; existuje -> drop a radek
             se stahne zpet pri pullu (uzivatel muze smazat znovu). Nikdy
             nepodmineny zapis - prestemploval by novejsi serverovou verzi. */
          const probe = await supabaseClient.from(table).select("id,zmeneno").eq("id", item.id);
          if (probe.error) {
            errors.push(table + ": " + (probe.error.message || "probe failed"));
            remaining.push(markAttemptFailure(item, nowMs));
            continue;
          }
          /* absent i present jsou semanticky hotove (splnen / konzervativni drop) */
        } else {
          let resolved = false;
          let lastError = null;
          for (let round = 0; round < 3 && !resolved; round += 1) {
            const cond = await supabaseClient
              .from(table).update(tombstone).eq("id", item.id).lt("zmeneno", z).select("id");
            if (cond.error) { lastError = cond.error; break; }
            if (Array.isArray(cond.data) && cond.data.length > 0) { resolved = true; break; }
            /* 0 radku: neexistuje (splneno), server novejsi (drop) nebo NULL
               legacy / probe-race. Probe rozhodne - ale zapis je vzdy zase
               jen podmineny, takze zadny race nemuze prepsat novejsi stav. */
            const probe = await supabaseClient.from(table).select("id,zmeneno").eq("id", item.id);
            if (probe.error) { lastError = probe.error; break; }
            const rows = probe && Array.isArray(probe.data) ? probe.data : [];
            if (rows.length === 0) {
              /* Radek na serveru neexistuje - zkusime trvale zapsat tombstone
                 insertem (final review #3). Bez nej by pozde doruceny create/
                 backfill tehoz id (napr. restore stejne zalohy na druhem
                 zarizeni) radek vzkrisil, prestoze delete je kauzalne novejsi.
                 Schema defaulty doplni domenove sloupce; tombstone nese jen
                 id/smazano/zmeneno, zadna data se nemusi nicit. Konflikt
                 23505 = soubezny insert radku - dalsi runda probe znovu
                 arbitruje. Overeno proti migracim: vsechny sync tabulky maji
                 na domenovych sloupcich defaulty - jina chyba je neocekavana
                 (sit/RLS) a polozka se retryuje, tichy ack by znovu otevrel
                 resurrection cestu. */
              const tins = await supabaseClient
                .from(table).insert({
                  id: String(item.id), smazano: true, zmeneno: z,
                  ...(pinnedWorkspaceId ? { workspace_id: pinnedWorkspaceId } : {}),
                });
              if (!tins.error) { resolved = true; break; }
              if (String((tins.error && tins.error.code) || "") === "23505") continue;
              lastError = tins.error;
              break;
            }
            const serverMs = rows[0] && rows[0].zmeneno ? Date.parse(rows[0].zmeneno) : NaN;
            const ourMs = Date.parse(z);
            if (!Number.isFinite(serverMs) || !Number.isFinite(ourMs) || serverMs >= ourMs) {
              /* Server novejsi/shodny nebo NULL-neparsovatelny: LWW drop
                 (shoda = retry tehoz zapisu). NULL zmeneno je jen pre-migracni
                 relikt - pro nej konzervativne server vitezi take. */
              resolved = true;
              break;
            }
            /* Server prokazatelne starsi: dalsi runda zkusí podmineny update
               znovu - atomicky guard prepsany soubeznym zapisem nikdy nevyhraje. */
          }
          if (!resolved) {
            errors.push(table + ": " + ((lastError && lastError.message) || "tombstone arbitration unstable"));
            remaining.push(markAttemptFailure(item, nowMs));
            continue;
          }
        }
        flushedCount += 1;
      } catch (err) {
        errors.push(table + ": " + ((err && err.message) || "network error"));
        remaining.push(markAttemptFailure(item, nowMs));
      }
    }

    if (writes.length > 0) {
      /* LWW serverova arbitrace (core review critical #1): nepodmineny upsert
         prepisal novejsi serverovy stav starsi pozde dorucenou zpravou -
         typicky offline editace na dvou zarizenich, kde pozdejsi flush prohral
         bez ohledu na zmeneno. Protokol per-row pro op!=create:
         1. podmineny UPDATE ... WHERE id AND zmeneno < nase - atomicka
            arbitrace na serveru; trefi jen kdyz vyhravame (1 roundtrip,
            bezny happy path pro editace);
         2. 0 radku = neexistuje nebo server novejsi. INSERT primo - pokud
            radek neexistuje, vyhravame bez dalsich dotazu;
         3. insert konflikt (23505) = radek existuje: SELECT zmeneno a
            rozhodnuti - server novejsi/shodny DROP (korektni LWW, ack),
            starsi nebo NULL (legacy pre-migracni) unconditional update.
         op=create zustava davkovy: UUID kolize mezi zarizenimi je vyloucena,
         zadna cizí verze nemuze existovat - arbitrace neni potreba. Retry
         tehoz create po castecnem uspechu je upsert identickych dat.
         Zapis bez zmeneno (legacy fronta) arbitraci nejde - unconditional
         fallback se zachova. */
      /* H1 (final review high #2): creates NESMI pouzivat nepodmineny davkovy
         upsert podle resetovatelneho citace attempts - attempts se zvysuje az
         po zjistenem selhani, takze create commitnuty pred padem procesu ma
         porad attempts=0 a retryDeadLetter ho dokonce vrati na 0. Davkova
         cesta je proto zrusena UPLNE: vsechny zapisy (create i update) jedou
         per-row CAS arbitraci. Create ma insert-first fast path - opravdu
         novy radek je 1 roundtrip, konflikt 23505 padne do arbitrace, ktera
         novejsi serverovou verzi nikdy neprepise. */
      const updates = writes;

      /* Per-row CAS zapis. Protokol atomicky bez probe-race (review H2):
         podmineny update nese VZDY predikat zmeneno < nase - probe slouzi jen
         k rozhodovani, zapis po nem je zase podmineny, takze soubezna novejsi
         zmena nemuze byt nikdy prepsana. Insert-first fast path pro polozky
         s expectAbsent hintem (backfill absent radky - 1 roundtrip, M7). */
      const writeRowCas = async (item) => {
        const row = { ...toDbRow(col, item.record, { knownIds: augmentedKnown }) };
        if (pinnedWorkspaceId) row.workspace_id = pinnedWorkspaceId;
        const z = row && row.zmeneno;
        const idstr = String(item.id);

        const tryInsert = async () => {
          const ins = await supabaseClient.from(table).insert(row);
          if (!ins.error) return { ok: true };
          if (String((ins.error && ins.error.code) || "") !== "23505") return { error: ins.error };
          return null; /* konflikt - radek existuje, arbitrovat */
        };
        const tryCond = async () => {
          const cond = await supabaseClient
            .from(table).update(row).eq("id", item.id).lt("zmeneno", z).select("id");
          if (cond.error) return { error: cond.error };
          if (Array.isArray(cond.data) && cond.data.length > 0) return { ok: true };
          return null; /* miss */
        };
        const probeRow = async () => {
          const probe = await supabaseClient.from(table).select("id,zmeneno").eq("id", item.id);
          if (probe.error) return { error: probe.error };
          const rows = probe && Array.isArray(probe.data) ? probe.data : [];
          if (rows.length === 0) return { absent: true };
          const sz = rows[0] && rows[0].zmeneno;
          return { serverMs: sz ? Date.parse(sz) : NaN };
        };

        if (!z) {
          /* Legacy write bez zmeneno (fronta pred era stampovani): kauzalita
             neznama, konzervativne vyhrava server - absent insertujeme,
             existujici radek dropujeme a serverova verze se stahne pri pullu.
             Nikdy nepodmineny zapis (review M4). */
          const p = await probeRow();
          if (p.error) return { error: p.error };
          if (p.absent) {
            const ins = await supabaseClient.from(table).insert(row);
            return ins.error ? { error: ins.error } : { ok: true };
          }
          return { ok: true, dropped: true };
        }

        const ourMs = Date.parse(z);
        let insertTried = false;

        /* Insert-first fast path: backfill absent radky (expectAbsent hint z
           planBackfillEntries) a creates - happy path 1 roundtrip misto 2-3.
           Spatny hint nebo retry commitnuteho create je bezpecny: konflikt
           23505 padne do CAS arbitrace, nic se neprepisuje nepodminene. */
        if (item.expectAbsent === true || item.op === "create") {
          const first = await tryInsert();
          if (first) return first;
          insertTried = true;
        }

        for (let round = 0; round < 3; round += 1) {
          const c = await tryCond();
          if (c) return c;
          if (!insertTried) {
            const i = await tryInsert();
            if (i) return i;
            insertTried = true;
          }
          /* Radek existuje se zmeneno >= nase nebo NULL - probe rozhodne. */
          const p = await probeRow();
          if (p.error) return { error: p.error };
          if (p.absent) {
            /* Zavod: radek mezitim zmizel - insert zopakujeme v dalsi runde. */
            insertTried = false;
            continue;
          }
          if (!Number.isFinite(p.serverMs) || !Number.isFinite(ourMs) || p.serverMs >= ourMs) {
            /* Server novejsi/shodny: LWW drop - korektni vysledek, ack.
               NULL/neparsovatelny server zmeneno = pre-migracni relikt,
               konzervativne server vitezi (drop). */
            return { ok: true, dropped: true };
          }
          /* Server prokazatelne starsi: dalsi runda - podmineny update znovu,
             atomicky guard nicim neskodi ani pri soubeznem zapisu. */
        }
        return { error: { message: "write arbitration unstable" } };
      };

      for (let wi = 0; wi < updates.length; wi += 1) {
        const item = updates[wi];
        const rowIdentityError = await verifyActiveUser();
        if (rowIdentityError) {
          stopReason = rowIdentityError;
          abortIdentity(index, updates.slice(wi));
          break collectionLoop;
        }
        try {
          const res = await writeRowCas(item);
          if (res && res.ok) {
            flushedCount += 1;
          } else {
            errors.push(table + "/" + item.id + ": " + ((res && res.error && res.error.message) || "upsert failed"));
            remaining.push(markAttemptFailure(item, nowMs));
          }
        } catch (casThrown) {
          errors.push(table + "/" + item.id + ": " + ((casThrown && casThrown.message) || "upsert failed"));
          remaining.push(markAttemptFailure(item, nowMs));
        }
      }

    }
  }

  /* Ack-based reconciliace: do fronty se NEZAPISUJE `remaining` wholesale.
     Misto toho se z aktualniho obsahu fronty odstrani jen polozky, ktere
     se flushly A od snapshotu se nezmenily (stejne key + queuedAt). Mutace
     enqueueute behem in-flight flush tak preziji - predtim se ztracely
     (review 2026-11, issue #54). */
  const ackKeys = new Set();
  for (const item of queue) {
    if (!remaining.some((r) => r.key === item.key && opIdentity(r) === opIdentity(item))) {
      ackKeys.add(item.key + "@" + opIdentity(item));
    }
  }
  const reconcile = (currentOutbox) => {
    const current = Array.isArray(currentOutbox) ? currentOutbox : [];
    /* Autoritativni post-flush stav z remaining nese aktualizovane pokusy
       (poison tracking). Pro kazdy key rozhoduje casova osa:
       1. uzivatelska mutace behem flushe (aktualni polozka ma nove queuedAt)
          vyhrava - nesmi se zahodit;
       2. jinak vyhrava remaining verze - nese bumpnute attempts;
       3. acked keys (nequeued) se mazou.
       Polozky v remaining, jez ve fronte chybi uplne (clearAllData/restore
       behem flushe), se nevraceji - vymaz je uzivatelsky zamer. */
    const remainingByKey = new Map(remaining.map((x) => [x && x.key, x]));
    const kept = [];
    for (const x of current) {
      if (!x || !x.key) {
        kept.push(x);
        continue;
      }
      const rem = remainingByKey.get(x.key);
      if (rem) {
        /* Stejny key ve fronte: fresh user mutace se pozna podle ODLISNEHO
           opId oproti verzi, kterou flush zpracovaval. Porovnani pres
           milisekundove queuedAt mohlo dve mutace v jednom ticku ztotoznit
           a novejsi zahodit (core review medium #8). */
        if (opIdentity(x) !== opIdentity(rem)) {
          kept.push(x);
        } else {
          kept.push(rem);
        }
        remainingByKey.delete(x.key);
        continue;
      }
      if (ackKeys.has(x.key + "@" + opIdentity(x))) continue;
      kept.push(x);
    }
    return coalesceOutbox(kept);
  };
  if (typeof options.writeOutbox === "function") {
    options.writeOutbox(reconcile);
  } else if (options.persist !== false) {
    writeOutbox(reconcile(readOutbox(options.storage)), options.storage);
  }

  if (deadLetters.length > 0) {
    errors.push(
      deadLetters.length + " entr(y) permanently failing after " + DEAD_LETTER_ATTEMPT_CAP +
      " attempts - fix or delete them in the app to clear the queue"
    );
  }
  return {
    ok: remaining.length === 0 && errors.length === 0 && deadLetters.length === 0,
    reason: stopReason || (remaining.length === 0 && deadLetters.length === 0 ? "synced" : "partial_failure"),
    flushedCount,
    remaining,
    errors,
    deadLetterCount: deadLetters.length,
  };
}

/* Stazeni vsech synchronizovanych kolekci ze Supabase a prevod pres fromDbRow. */
export async function pullAllCollections(supabaseClient) {
  if (!supabaseClient || typeof supabaseClient.from !== "function") {
    return { ok: false, collections: {}, errors: ["Supabase is not configured."] };
  }

  const collections = {};
  const errors = [];

  for (const col of SYNC_ORDER) {
    const table = SYNC_TABLES[col];
    try {
      /* Strankovany select - PostgREST capuje odpoved na 1000 radku,
         nestrany select('*') by vetsi kolekce tise usekl (review 2026-11). */
      const PAGE = 1000;
      const allRows = [];
      let fetchError = null;
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabaseClient
          .from(table)
          .select("*")
          .range(from, from + PAGE - 1);
        if (error) {
          fetchError = error;
          break;
        }
        const batch = Array.isArray(data) ? data : [];
        allRows.push(...batch);
        if (batch.length < PAGE) break;
      }
      if (fetchError) {
        collections[col] = null;
        errors.push(table + ": " + (fetchError.message || "load failed"));
      } else {
        collections[col] = allRows.map((row) => fromDbRow(col, row));
      }
    } catch (err) {
      collections[col] = null;
      errors.push(table + ": " + ((err && err.message) || "network error"));
    }
  }

  return {
    ok: errors.length === 0,
    collections,
    errors,
  };
}

/* Nacte jen id serverovych radku pro vsechny sync kolekce. Lehci nez plny
   pull - pouziva se v restore zalohy, aby se vygenerovaly tombstony i za
   radky, ktere lokalne nikdy nebyly (vznikly na jinem zarizeni po poslednim
   syncu). Bez nich by restore techto radku nechal zit a po pushi by se
   objevily zpet vsechny (review store medium reziduum). */
export async function fetchServerIds(supabaseClient) {
  if (!supabaseClient || typeof supabaseClient.from !== "function") {
    return { ok: false, ids: {}, error: "Supabase is not configured." };
  }
  const ids = {};
  const errors = [];
  const PAGE = 1000;
  for (const col of SYNC_ORDER) {
    const table = SYNC_TABLES[col];
    const set = new Set();
    let fetchError = null;
    try {
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabaseClient.from(table).select("id").range(from, from + PAGE - 1);
        if (error) {
          fetchError = error;
          break;
        }
        const batch = Array.isArray(data) ? data : [];
        for (const row of batch) {
          if (row && row.id != null) set.add(String(row.id));
        }
        if (batch.length < PAGE) break;
      }
    } catch (err) {
      fetchError = err;
    }
    if (fetchError) errors.push(table + ": " + (fetchError.message || "load failed"));
    ids[col] = set;
  }
  return { ok: errors.length === 0, ids, errors };
}

/* Read-only fallback/merge pro li_leads kdyz je uzivatel prihlaseny. */
export async function pullReadOnlyLeads(supabaseClient) {
  if (!supabaseClient || typeof supabaseClient.from !== "function") {
    return { ok: false, leads: null, error: "Supabase is not configured." };
  }
  try {
    let res = await supabaseClient.from("li_leads").select("*, li_companies(name)");
    if (res && res.error) {
      res = await supabaseClient.from("li_leads").select("*");
    }
    if (!res || res.error) {
      return { ok: false, leads: null, error: (res && res.error && res.error.message) || "li_leads failed" };
    }
    const leads = (Array.isArray(res.data) ? res.data : [])
      .map((row) => mapLiLeadToLead(row))
      .filter(Boolean);
    return { ok: true, leads, error: null };
  } catch (err) {
    return { ok: false, leads: null, error: (err && err.message) || "network error" };
  }
}

/* Initial-backfill klasifikace - cista funkce extrahovana ze syncNow
   (store.js), aby byla testovatelna v node. Rozhoduje, ktere lokalni radky
   se maji zafrontovat jako upsert po pullu: jen ty, ktere server NEMA,
   nejsou tombstoned a uz necili v outboxu. Data vytvorena pred prvnim
   prihlasenim nebo offline by se bez tohoto kroku NIKDY nenahrala
   (produkcni incident 2026-11-28: server 0 radku, klient plny).

   Invarianty:
   - radek, ktery server ma (podle id z pullu), se neposila - LWW merge
     uz ho sjednotil na obou stranach
   - radek uz zafrontovany v outboxu se neduplikuje
   - tombstoned radek (smazano) se neposila - na serveru nikdy neexistoval
   - idempotentni: opakovany sync zatriduje jen to, co stale chybi

   Vstupy: mergedState = kolekce z dataRef (po merge), pulledCollections =
   kolekce stazene ze serveru, outboxEntries = aktualni fronta.
   Vystup: pole entrad pro enqueueOutbox ve stabilnim poradi kolekci. */
export function planBackfillEntries(mergedState, pulledCollections, outboxEntries) {
  const state = mergedState && typeof mergedState === "object" ? mergedState : {};
  const pulled = pulledCollections && typeof pulledCollections === "object" ? pulledCollections : {};
  const queuedKeys = new Set(
    (Array.isArray(outboxEntries) ? outboxEntries : [])
      .filter((x) => x && x.key)
      .map((x) => x.key)
  );
  const entries = [];
  for (const key of Object.keys(SYNC_TABLES)) {
    const pulledRows = pulled[key];
    if (!Array.isArray(pulledRows)) continue;
    const serverIds = new Set(
      pulledRows.filter((r) => r && r.id != null).map((r) => String(r.id))
    );
    const localRows = Array.isArray(state[key]) ? state[key] : [];
    for (const row of localRows) {
      if (!row || row.id == null || row.smazano === true) continue;
      const rowId = String(row.id);
      const rowKey = key + ":" + rowId;
      if (serverIds.has(rowId) || queuedKeys.has(rowKey)) continue;
      queuedKeys.add(rowKey);
      /* expectAbsent: radek je v pull-snapshotu serveru prokazatelne absent,
         takze flush zkusí insert rovnou (1 roundtrip misto 2-3, review M7).
         Hint je jen optimalizace - zastaraly/spatny hint skonci v insert
           konfliktu a bezpecne padne do CAS arbitrace. */
      entries.push({ collection: key, id: rowId, op: "update", record: row, expectAbsent: true });
    }
  }
  return entries;
}
