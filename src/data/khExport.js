/* D-w12: podklad pro kontrolni hlaseni DPH - strukturovane radky sekci A.4/A.5
   (vydane doklady) pro ucetni. NENI hotove XML kontrolniho hlaseni; jde o
   export, ktery ucetni dozpracuje nebo uzivatel pouzije jako podklad.

   Sekce dle Financni spravy: A.4 = uskutecnena zdanitelna plneni s hodnotou
   nad 10 000 Kc vc. dane, pokud ma odberatel DIC; A.5 = ostatni (do 10 000 Kc
   nebo bez DIC odberatele). B.2/B.3 patri prijatym plnenim, ne vydanym.

   Logika pro freelance evidenci: zdanovaci plneni je prijem platby, proto
   rozhoduje datum zaplaceno. Jen faktury se sazbou DPH > 0 v danem kvartalu.
   Ciste funkce, zadny IO. */

import { amountInCzk } from "./invoiceCurrency.js";
import { localDate } from "./records.js";
import { vatQuarterBounds } from "./vatSummary.js";

function roundMoney(amount) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

/* A.4 je jen pro tuzemskeho odberatele s ceskym DIC (CZ prefix nepovinny,
   kmen 8-10 cislic). Cizi DIC patri do A.5 bez ohledu na castku. */
function isDomesticDic(value) {
  const normalized = text(value).replace(/\s+/g, "").toUpperCase();
  return /^(CZ)?\d{8,10}$/.test(normalized);
}

/* Sazba DPH faktury: data.dphSazba ma prednost, pak top-level sazba.
   Vraci null, kdyz sazba neni cislo - takova faktura se preskoci. */
function invoiceVatRate(invoice) {
  const data = invoice && invoice.data && typeof invoice.data === "object" ? invoice.data : {};
  const raw = data.dphSazba ?? invoice.sazba;
  if (raw === null || raw === undefined || raw === "") return null;
  const rate = Number(raw);
  return Number.isFinite(rate) && rate >= 0 ? rate : null;
}

/* Klient podle id nebo jmena; invoice.klient muze byt id nebo nazev. */
function findClient(clients, invoice) {
  const list = Array.isArray(clients) ? clients : [];
  const key = invoice && invoice.klient;
  if (key === null || key === undefined || key === "") return null;
  const needle = String(key);
  return list.find((c) => c && (String(c.id) === needle || c.jmeno === key || c.name === key)) || null;
}

function currentQuarter(today) {
  const d = typeof today === "string" && today.length >= 7 ? today : localDate();
  return {
    year: Number(d.slice(0, 4)),
    quarter: Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1,
  };
}

/* Radky B2 pro vydane faktury zaplacene v danem kvartalu.
   options: { quarter, year, today } - chybi-li kvartal/rok, odvodi se z today.
   Zaklad a dan se pocitaji z castky VCETNE DPH v CZK (FX pres amountInCzk
   se zamcenym kurzem); chybejici kurz = faktura se preskoci + warning. */
export function khExportRows(invoices, clients, options = {}) {
  const list = Array.isArray(invoices) ? invoices : [];
  const base = currentQuarter(options.today);
  const year = Number.isFinite(Number(options.year)) ? Number(options.year) : base.year;
  const quarter = Number.isFinite(Number(options.quarter)) ? Number(options.quarter) : base.quarter;
  const { from, to } = vatQuarterBounds(year, quarter);

  const rows = [];
  const warnings = [];
  let totalZaklad = 0;
  let totalDan = 0;

  for (const inv of list) {
    if (!inv || typeof inv !== "object" || inv.smazano) continue;
    const data = inv.data && typeof inv.data === "object" ? inv.data : {};

    const sazba = invoiceVatRate(inv);
    /* Jen doklady s DPH; osvobozena plneni do KH nevstupuji. */
    if (sazba === null || sazba <= 0) continue;

    const paidDate = typeof inv.zaplaceno === "string" ? inv.zaplaceno.slice(0, 10) : "";
    if (!paidDate || paidDate < from || paidDate > to) continue;

    const castkaCzk = amountInCzk(inv);
    const cislo = text(inv.cislo) || "(bez cisla)";
    if (castkaCzk === null || !Number.isFinite(castkaCzk) || castkaCzk <= 0) {
      warnings.push({ cisloFaktury: cislo, reason: "missing-fx-rate" });
      continue;
    }

    const zaklad = roundMoney(castkaCzk / (1 + sazba / 100));
    const dan = roundMoney(castkaCzk - zaklad);

    const client = findClient(clients, inv);
    const clientData = client && client.data && typeof client.data === "object" ? client.data : {};
    const dic = text(clientData.dic ?? clientData.DIC ?? (client && client.dic));
    /* A.4 jen pro doklad nad 10 000 Kc vc. dane s DIC odberatele; jinak A.5
       (bez DIC, agregovane). Chybejici DIC u dokladu nad limit znamena, ze
       odberatel bude v A.5 jako konecny spotrebitel - warning je signal
       k doplneni, ne chyba exportu. */
    const sekce = dic && isDomesticDic(dic) && castkaCzk > 10000 ? "A4" : "A5";
    if (!dic && castkaCzk > 10000) {
      warnings.push({ cisloFaktury: cislo, reason: "missing-client-dic" });
    }

    rows.push({
      sekce,
      dicOdberatele: sekce === "A4" ? dic : "",
      cisloFaktury: cislo,
      datumZdanitelnehoPlneni: paidDate,
      zakladDane: zaklad,
      sazbaDph: sazba,
      danVystup: dan,
      mena: text(data.mena ?? inv.mena) || "CZK",
      castkaCzk: roundMoney(castkaCzk),
    });

    totalZaklad = roundMoney(totalZaklad + zaklad);
    totalDan = roundMoney(totalDan + dan);
  }

  rows.sort((a, b) => (a.datumZdanitelnehoPlneni < b.datumZdanitelnehoPlneni ? -1 : a.datumZdanitelnehoPlneni > b.datumZdanitelnehoPlneni ? 1 : String(a.cisloFaktury).localeCompare(String(b.cisloFaktury))));

  return {
    rows,
    totals: { zaklad: totalZaklad, dan: totalDan },
    warnings,
    quarterLabel: "Q" + quarter + " " + year,
    year,
    quarter,
  };
}

/* Jedna bunka CSV se strednikovym oddelovacem (cz Excel format).
   Strednik, uvozovka nebo novy radek vyzaduji uvozovkovani. */
function csvCell(value) {
  if (value === null || value === undefined) return "";
  let str = String(value);
  /* Formula injection: text zacinajici = nebo @ se neutralizuje apostrofem,
     plus/minus jen u neciselneho obsahu. */
  const numeric = /^-?\d+([.,]\d+)?$/.test(str);
  const dangerous = !numeric && /^[=+\-@\t\r]/.test(str);
  if (dangerous) str = "'" + str;
  if (/[";\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/* Cislo v cz formatu: desetinna carka, 2 desetinna mista. */
function czNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "";
  return num.toFixed(2).replace(".", ",");
}

const CSV_HEADER = "sekce;dic_odberatele;cislo_faktury;duzp;zaklad;sazba;dan";

/* CSV string se stredniky pro cz Excel. Hlavicky cesky bez diakritiky.
   Castky v cz formatu s desetinnou carkou, DUZP jako ISO datum. */
export function khExportCsv(result) {
  const rows = result && Array.isArray(result.rows) ? result.rows : [];
  const lines = [CSV_HEADER];
  for (const row of rows) {
    if (!row) continue;
    lines.push([
      csvCell(row.sekce),
      csvCell(row.dicOdberatele),
      csvCell(row.cisloFaktury),
      csvCell(row.datumZdanitelnehoPlneni),
      csvCell(czNumber(row.zakladDane)),
      csvCell(row.sazbaDph),
      csvCell(czNumber(row.danVystup)),
    ].join(";"));
  }
  /* CRLF konce radku - Excel na Windows je jinak slepi dohromady. */
  return lines.join("\r\n");
}
