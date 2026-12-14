/* Vlna 17 - ctvrtletni danovy export bundle: jeden vstup pro uctni/DPH priznani
   na konci kvartalu. Posklada samostatne soubory (ISDOC XML za kazdou fakturu
   kvartalu, podklad pro kontrolni hlaseni CSV, income/expense CSV a summary)
   jako { name, content, mime } zaznamy. Cista domena - zadne IO; postupne
   stazeni (browser burst limit) resi UI, protoze zip by bez zavislosti nebyl
   trivialni a sdileny isdoc batch zip uz existuje jinde.

   Logika kvartalu: ISDOC faktury se filtruji podle data vystaveni (ucetni
   evidence dokladu), KH CSV podle zaplaceni (zdanovaci plneni - tohle ridi
   khExportRows uvnitr), platby v income-expenses.csv podle data platby. */

import { khExportRows, khExportCsv } from "./khExport.js";
import { localDate } from "./records.js";
import { buildIsdocInvoice } from "./isdoc.js";
import { vatQuarterBounds } from "./vatSummary.js";
import { amountInCzk } from "./invoiceCurrency.js";
import { toCSV } from "./export.js";
import { accountantPaymentRows, ACCOUNTANT_PAYMENT_COLUMNS } from "./accountantExport.js";

function currentQuarter(today) {
  const d = typeof today === "string" && today.length >= 7 ? today : localDate();
  return {
    year: Number(d.slice(0, 4)),
    quarter: Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1,
  };
}

/* Platby z data plateb v kvartalu - accountantPaymentRows je rocniho typu,
   proto filtrujeme predem a year predavame jen jako gate. */
function quarterPayments(payments, from, to) {
  const list = Array.isArray(payments) ? payments : [];
  return list.filter((p) => {
    if (!p || p.smazano) return false;
    const date = String(p.zaplaceno || p.datum || p.date || "").slice(0, 10);
    return date && date >= from && date <= to;
  });
}

function csvCell(value) {
  return value === null || value === undefined ? "" : String(value);
}

/* Summary CSV: meta radek za radek, at jde soubor pripadne otevrit v Excelu
   bez formulare. Hlavicky anglicky (export je struktura, ne podani). */
function summaryCsv(summary) {
  const lines = [
    "quarter;invoice_count;total_revenue_czk",
    [csvCell(summary.quarterLabel), summary.invoiceCount, Number(summary.totalRevenue).toFixed(2)].join(";"),
  ];
  return lines.join("\r\n");
}

/* Sestavi obsah vsech souboru danoveho bundle za kvartal.
   options: { year, quarter, today } - chybi-li, odvodi se z dnesniho data.
   Vraci { files: [{ name, content, mime }], summary: { invoiceCount,
   totalRevenue, quarterLabel } }. Soubory s konvenci Q<N>-<RRRR>-<typ>. */
export function taxBundleContents(invoices, payments, clients, profile = {}, options = {}) {
  const base = currentQuarter(options.today);
  const year = Number.isFinite(Number(options.year)) ? Number(options.year) : base.year;
  const quarter = Number.isFinite(Number(options.quarter)) ? Number(options.quarter) : base.quarter;
  const { from, to } = vatQuarterBounds(year, quarter);
  const prefix = "Q" + quarter + "-" + year + "-";
  const quarterLabel = "Q" + quarter + " " + year;

  const files = [];
  const invList = Array.isArray(invoices) ? invoices : [];
  const payList = Array.isArray(payments) ? payments : [];
  const clientList = Array.isArray(clients) ? clients : [];
  const prof = profile && typeof profile === "object" ? profile : {};

  /* ISDOC XML za faktury vystavene v kvartalu. Kupujici z klienta podle id,
     stejne jako single/batch export v Cash. Chybejici XML se preskoci -
     nevalidni faktury si uzivatel vyresi v pred-exportni validaci Cash. */
  const quarterInvoices = invList.filter((inv) => {
    if (!inv || inv.smazano) return false;
    const issued = String(inv.vystaveno || "").slice(0, 10);
    return issued && issued >= from && issued <= to;
  });

  const usedNames = new Set();
  let totalRevenue = 0;
  for (const inv of quarterInvoices) {
    const client = clientList.find((c) => c && String(c.id) === String(inv.klient));
    const buyer = client
      ? {
          name: client.jmeno || client.name || "",
          ico: client.data && client.data.ico,
          dic: client.data && client.data.dic,
          address: client.mesto || "",
        }
      : null;
    const result = buildIsdocInvoice(inv, prof, buyer);
    if (!result || !result.ok) continue;
    const baseName = "isdoc-" + String(inv.cislo || "faktura").replace(/[^0-9A-Za-z]+/g, "-").replace(/^-+|-+$/g, "");
    let name = prefix + baseName + ".xml";
    let suffix = 2;
    while (usedNames.has(name)) {
      name = prefix + baseName + "-" + suffix + ".xml";
      suffix += 1;
    }
    usedNames.add(name);
    files.push({ name, content: result.xml, mime: "text/xml" });
    const castka = amountInCzk(inv);
    if (Number.isFinite(castka)) totalRevenue += castka;
  }

  /* Kontrolni hlaseni podklad CSV - jen kdyz jsou B2 radky (zadne prazdne
     hlavicky pro ucetni). KH filtr na zaplaceni v kvartalu ridi khExportRows. */
  const kh = khExportRows(invList, clientList, { quarter, year });
  if (kh.rows.length > 0) {
    files.push({
      name: prefix + "kh-export.csv",
      content: khExportCsv(kh),
      mime: "text/csv",
    });
  }

  /* Income/expense CSV z plateb v kvartalu, sloupce jako rocni export pro
     ucetni - jednotna struktura napric exporty. */
  const inQuarter = quarterPayments(payList, from, to);
  if (inQuarter.length > 0) {
    const rows = accountantPaymentRows(inQuarter, String(year), {});
    const csv = toCSV(rows, ACCOUNTANT_PAYMENT_COLUMNS);
    if (csv) {
      files.push({
        name: prefix + "income-expenses.csv",
        content: csv,
        mime: "text/csv",
      });
    }
  }

  const summary = {
    invoiceCount: quarterInvoices.length,
    totalRevenue: Math.round((totalRevenue + Number.EPSILON) * 100) / 100,
    quarterLabel,
  };

  /* Summary CSV je vzdycky posledni - i prazdny kvartal ma podklad s nulami. */
  files.push({
    name: prefix + "summary.csv",
    content: summaryCsv(summary),
    mime: "text/csv",
  });

  return { files, summary };
}
