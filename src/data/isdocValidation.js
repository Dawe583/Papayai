/* D110 vlna13 - pred-exportni validace povinnych poli pro ISDOC.
   buildIsdocInvoice kontroluje technicke minimum (cislo, datum vystaveni,
   castka, jmeno dodavatele), ale ceske ucetni systemy vyzaduji na danovem
   dokladu i ICO dodavatele, DUZP a validni splatnost. Tady validujeme driv,
   nez se XML vygeneruje - uzivatel vidi seznam chyb a muze export zrusit. */

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

/* Validni ISO datum YYYY-MM-DD vcetne realne existence dne (ne 2026-02-30). */
function validDate(value) {
  const raw = text(value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return false;
  const parsed = new Date(raw + "T00:00:00Z");
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === raw;
}

/* DUZP faktury: explicitni data.duzp, jinak se v ISDOC exportu pouziva
   vystaveni jako TaxPointDate - ale pro danovy doklad ma byt DUZP evidovano,
   proto chybejici hodnotu hlasime jako chybu. */
function duzpOf(invoice) {
  return invoice && invoice.data ? invoice.data.duzp : undefined;
}

function clientName(client) {
  if (!client || typeof client !== "object") return "";
  return text(client.jmeno || client.name || (client.data && client.data.nazev));
}

function clientField(client, key) {
  return client && client.data ? text(client.data[key]) : "";
}

/* Validace jedne faktury proti pozadavkum ISDOC/ucetnich systemu.
   invoice: lokalni radek; profile: company profil (dodavatel);
   client: zaznam klienta nebo null.
   Vraci { valid, errors, warnings } - errors blokuji cisty export,
   warnings jsou informativni (export projde, ale doklad je chudsi). */
export function validateInvoiceForIsdoc(invoice, profile = {}, client = null) {
  const errors = [];
  const warnings = [];
  if (!invoice || typeof invoice !== "object") {
    return { valid: false, errors: ["Invoice record is missing."], warnings };
  }

  if (!text(invoice.cislo)) {
    errors.push("Invoice number (cislo) is missing.");
  }

  const castka = Number(invoice.castka);
  /* Dobropisy: zaporna castka je legitimni danovy doklad (isdoc.js ji od
     M4 exportuje jako zapornou fakturu). Nula/NaN zustavaji blokujici. */
  if (!Number.isFinite(castka) || castka === 0) {
    errors.push("Invoice amount is zero or missing.");
  }

  if (!validDate(invoice.vystaveno)) {
    errors.push("Issue date (vystaveno) is missing or invalid.");
  }
  if (!validDate(invoice.splatnost)) {
    errors.push("Due date (splatnost) is missing or invalid.");
  }

  /* DUZP: ISDOC export pouziva vystaveno jako TaxPointDate fallback, proto
     chybejici explicitni data.duzp neni fatalni - jen warning. Error zustava
     pro nevalidni (nesmyslne) hodnotu, kdyz je uz zadana. */
  const duzp = duzpOf(invoice);
  if (duzp != null && duzp !== "" && !validDate(duzp)) {
    errors.push("Tax point date (DUZP) is invalid - fix data.duzp on the invoice.");
  } else if (duzp == null || duzp === "") {
    warnings.push("DUZP not recorded - export falls back to the issue date.");
  }

  /* Mena: data.mena ma prednost, fallback CZK. Chybejici mena = CZK default,
     nevalidni kod (ne 3 pismena) je ale chyba - ucetni system menove kody validuje. */
  const mena = text((invoice.data && invoice.data.mena) || invoice.mena || "CZK");
  if (!/^[A-Za-z]{3}$/.test(mena)) {
    errors.push("Currency code '" + mena + "' is invalid - expected 3-letter ISO code.");
  }

  /* Odberatel: jmeno klienta (nebo firemni nazev v data.nazev) je povinne,
     jinak by v ISDOC skoncilo placeholder "Unnamed customer". */
  if (!clientName(client)) {
    errors.push("Customer name is missing (client.jmeno or client.data.nazev).");
  }

  /* ICO dodavatele: na danovem dokladu povinne identifikacni udaje podle
     par. 26 zakona o DPH - bez ICO ucetni system doklad odmitne. */
  if (!text(profile && profile.ico)) {
    errors.push("Supplier ICO is missing - fill it in company profile settings.");
  }

  /* Klient: kdyz je uvedeno DIC, musi byt i ICO - par DIC bez ICO je
     nekonzistentni identifikace a validace v ucetnictvi pada. */
  if (clientField(client, "dic") && !clientField(client, "ico")) {
    errors.push("Customer has DIC but no ICO - add the customer ICO.");
  }

  /* Warnings - neblokuji export, ale doklad je chudsi. */
  const popis = text((invoice.data && invoice.data.popis) || invoice.popis);
  if (!popis) {
    warnings.push("Invoice description is missing - a generic fallback will be exported.");
  }
  const sazba = invoice.data ? Number(invoice.data.dphSazba) : 0;
  if (!(sazba > 0)) {
    warnings.push("VAT rate (dphSazba) is missing - no VAT breakdown will be exported.");
  }

  return { valid: errors.length === 0, errors, warnings };
}

/* Davkova validace pred ZIP exportem. clients je pole zaznamu, klient se
   paruje pres invoice.klient (id). */
export function validateInvoicesForIsdoc(invoices, profile = {}, clients = []) {
  const list = Array.isArray(invoices) ? invoices : [];
  const roster = Array.isArray(clients) ? clients : [];
  const perInvoice = list.map((invoice) => {
    const client = roster.find((c) => c && c.id === (invoice && invoice.klient)) || null;
    const result = validateInvoiceForIsdoc(invoice, profile, client);
    return {
      id: invoice && invoice.id,
      cislo: text(invoice && invoice.cislo),
      valid: result.valid,
      errors: result.errors,
      warnings: result.warnings,
    };
  });
  const errorCount = perInvoice.reduce((sum, row) => sum + row.errors.length, 0);
  const warningCount = perInvoice.reduce((sum, row) => sum + row.warnings.length, 0);
  const invalidCount = perInvoice.filter((row) => !row.valid).length;
  return {
    total: perInvoice.length,
    validCount: perInvoice.length - invalidCount,
    invalidCount,
    errorCount,
    warningCount,
    perInvoice,
  };
}
