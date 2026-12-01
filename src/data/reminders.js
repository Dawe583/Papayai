/* D110 B5 - upominky overdue faktur. Loop: faktura -> aging -> akce
   (pripomenout klienta). Generuje mailto sablonu a payload aktivity do
   CRM timeline. Cista domena - zadny zapis ani IO. */

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function daysOverdue(invoice, today) {
  const due = text(invoice && invoice.splatnost).slice(0, 10);
  if (!due || !today) return 0;
  const dueMs = Date.parse(due + "T00:00:00Z");
  const todayMs = Date.parse(today.slice(0, 10) + "T00:00:00Z");
  if (!Number.isFinite(dueMs) || !Number.isFinite(todayMs)) return 0;
  return Math.max(0, Math.round((todayMs - dueMs) / 86400000));
}

/* Formatovani castky pro e-mail: tisice oddelene normalni mezerou (ne
   nedelitelnou z locale - v plaintext mailu se spatne kopiruje), koruna
   cesky. 12500 -> "12 500 Kč". */
function fmtCzk(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return "";
  const grouped = String(Math.round(num)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return grouped + " Kč";
}

/* Je faktura po splatnosti a nezaplacena - kandidat na upominku. */
export function isReminderCandidate(invoice, today) {
  if (!invoice || invoice.smazano) return false;
  const stav = text(invoice.stav).toLowerCase();
  if (stav === "paid" || invoice.zaplaceno) return false;
  return daysOverdue(invoice, today) > 0;
}

/* Obsah upominkoveho e-mailu. Zpusobuje se jen plain text - mailto nepodporuje HTML. */
export function buildReminderEmail(invoice, { clientName, issuerName, today, shareLink } = {}) {
  if (!invoice) return null;
  const cislo = text(invoice.cislo) || "(no number)";
  const client = text(clientName) || "there";
  const issuer = text(issuerName) || "";
  const overdue = daysOverdue(invoice, today);
  const amount = fmtCzk(invoice.castka);
  const due = text(invoice.splatnost).slice(0, 10);
  const subject = "Reminder: invoice " + cislo + (overdue > 0 ? " overdue" : "");
  const lines = [
    "Hello " + client + ",",
    "",
    "this is a friendly reminder that invoice " + cislo +
      (amount ? " for " + amount : "") +
      (due ? " was due on " + due : "") +
      (overdue > 0 ? " (" + overdue + " days overdue)" : "") +
      " and is still unpaid.",
    "",
    "If you have already sent the payment, please disregard this message.",
    "Could you let me know when I can expect it?",
    ...(text(shareLink) ? ["", "View or download the invoice online: " + text(shareLink)] : []),
    "",
    "Thank you,",
    issuer || "your partner",
  ];
  return { subject, body: lines.join("\n") };
}

/* mailto: href pro e-mail klienta. Prazdny mail = null (UI tlacitko disable). */
export function reminderMailto(invoice, { clientEmail, clientName, issuerName, today, shareLink } = {}) {
  const email = text(clientEmail);
  if (!email) return null;
  const mail = buildReminderEmail(invoice, { clientName, issuerName, today, shareLink });
  if (!mail) return null;
  return (
    "mailto:" + encodeURIComponent(email) +
    "?subject=" + encodeURIComponent(mail.subject) +
    "&body=" + encodeURIComponent(mail.body)
  );
}

/* Payload aktivity typu Email pro CRM timeline po odeslani upominky.
   Klient navazany na zakazku/klienta faktury, poznamka shrnuje kontext. */
export function buildReminderActivity(invoice, { clientId, today } = {}) {
  if (!invoice || !invoice.id) return null;
  const cislo = text(invoice.cislo) || "(no number)";
  const overdue = daysOverdue(invoice, today);
  return {
    typ: "Email",
    klient: clientId || invoice.klient || null,
    zakazka: invoice.zakazka || null,
    text: "Payment reminder sent for invoice " + cislo + (overdue > 0 ? " (" + overdue + " days overdue)" : "") + ".",
    datum: today || null,
    data: { reminderForInvoice: invoice.id },
  };
}

/* E-mail klienta z plaintext kontaktu - bere prvni e-mailovou adresu. */
export function extractEmail(kontakt) {
  const raw = text(kontakt);
  if (!raw) return null;
  const m = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.exec(raw);
  return m ? m[0] : null;
}

/* E-mail klienta pro fakturacni akce. Kontaktni osoby (kolekce contacts,
   tabulka kontakty) maji prednost pred legacy plaintext kontaktem: osoba je
   strukturovany zaznam s polem mail, zatimco kontakt je volny text. Smazane
   osoby a osoby bez mailu se preskakuji; jineho klienta se necte. */
export function resolveClientEmail(client, contacts) {
  if (!client || !client.id) return null;
  const list = Array.isArray(contacts) ? contacts : [];
  for (const osoba of list) {
    if (!osoba || osoba.smazano) continue;
    if (osoba.klient !== client.id) continue;
    const mail = extractEmail(osoba.mail);
    if (mail) return mail;
  }
  return extractEmail(client.kontakt);
}

/* D110 A3b: odeslani faktury klientovi e-mailem (ne upominka - prvni doruceni).
   Plain text mailto sablona s cislem, castkou, splatnosti a variabilnim
   symbolem; PDF si uzivatel prilozi sam (mailto prilohy nepodporuje). */
function fmtAmount(n, currency) {
  const num = Number(n);
  if (!Number.isFinite(num)) return "";
  const cc = text(currency).toUpperCase() || "CZK";
  const grouped = Math.abs(num).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return grouped + " " + cc;
}

export function buildSendInvoiceEmail(invoice, { clientName, issuerName, iban, shareLink } = {}) {
  if (!invoice) return null;
  const cislo = text(invoice.cislo) || "(no number)";
  const client = text(clientName) || "there";
  const issuer = text(issuerName) || "";
  const currency = invoice.data && invoice.data.mena;
  const amount = fmtAmount(invoice.castka, currency);
  const due = text(invoice.splatnost).slice(0, 10);
  const vs = String(invoice.cislo || "").replace(/\D/g, "").slice(0, 10);
  const subject = "Invoice " + cislo;
  const lines = [
    "Hello " + client + ",",
    "",
    "please find invoice " + cislo + (amount ? " for " + amount : "") + " attached as a PDF.",
    "",
  ];
  if (due) lines.push("Due date: " + due);
  if (vs) lines.push("Variable symbol: " + vs);
  if (text(iban)) lines.push("IBAN: " + text(iban));
  if (due || vs || text(iban)) lines.push("");
  if (text(shareLink)) lines.push("View or download the invoice online: " + text(shareLink), "");
  lines.push(
    "The invoice also contains a QR payment code for Czech banking apps.",
    "",
    "Thank you,",
    issuer || "your partner"
  );
  return { subject, body: lines.join("\n") };
}

export function sendInvoiceMailto(invoice, { clientEmail, clientName, issuerName, iban, shareLink } = {}) {
  const email = text(clientEmail);
  if (!email) return null;
  const mail = buildSendInvoiceEmail(invoice, { clientName, issuerName, iban, shareLink });
  if (!mail) return null;
  return (
    "mailto:" + encodeURIComponent(email) +
    "?subject=" + encodeURIComponent(mail.subject) +
    "&body=" + encodeURIComponent(mail.body)
  );
}

/* Aktivita typu Email pro CRM timeline po odeslani faktury. */
export function buildSendInvoiceActivity(invoice, { clientId, today } = {}) {
  if (!invoice || !invoice.id) return null;
  const cislo = text(invoice.cislo) || "(no number)";
  return {
    typ: "Email",
    klient: clientId || invoice.klient || null,
    zakazka: invoice.zakazka || null,
    text: "Invoice " + cislo + " sent to client.",
    datum: today || null,
    data: { invoiceSent: invoice.id },
  };
}

/* Digest upominka: jeden e-mail per klient se vsemi overdue fakturami.
   Lepsi nez 3x mailto okno - klient dostane prehled, freelancer posila jednou.
   Skupiny serazene podle celkove castky desc; faktury v digestu od nejstarsich. */
export function groupOverdueByClient(invoices = [], today) {
  const groups = new Map();
  for (const inv of invoices || []) {
    if (!isReminderCandidate(inv, today)) continue;
    const klient = text(inv.klient) || "";
    if (!groups.has(klient)) groups.set(klient, { klient, invoices: [], totalCzk: 0 });
    const g = groups.get(klient);
    g.invoices.push(inv);
    g.totalCzk += Math.abs(Number(inv.castka) || 0);
  }
  for (const g of groups.values()) {
    g.invoices.sort((a, b) => text(a.splatnost).localeCompare(text(b.splatnost)));
    g.totalCzk = Math.round(g.totalCzk * 100) / 100;
  }
  return [...groups.values()].sort((a, b) => b.totalCzk - a.totalCzk);
}

/* Obsah digest e-mailu: plaintext, seznam faktur s cislem, splatnosti a castkou. */
export function buildDigestEmail(group, today) {
  if (!group || !group.invoices || !group.invoices.length) return null;
  const count = group.invoices.length;
  const subject = "Reminder: " + count + " unpaid invoice" + (count > 1 ? "s" : "") + " overdue";
  const lines = [
    "Hello " + (text(group.clientName) || "there") + ",",
    "",
    "this is a friendly reminder that the following " + count +
      " invoice" + (count > 1 ? "s are" : " is") + " still unpaid:",
    "",
  ];
  for (const inv of group.invoices) {
    const cislo = text(inv.cislo) || "(no number)";
    const amount = fmtCzk(inv.castka);
    const due = text(inv.splatnost).slice(0, 10);
    const overdue = daysOverdue(inv, today);
    lines.push(
      "- " + cislo +
        (amount ? " - " + amount : "") +
        (due ? ", due " + due : "") +
        (overdue > 0 ? " (" + overdue + " days overdue)" : "")
    );
  }
  lines.push("");
  if (group.totalCzk) lines.push("Total outstanding: " + fmtCzk(group.totalCzk) + ".");
  lines.push("");
  lines.push("If you have already sent the payment, please disregard this message.");
  lines.push("");
  lines.push("Thank you,");
  lines.push(text(group.issuerName) || "your partner");
  return { subject, body: lines.join("\n") };
}


/* Win-back e-mail pro dormant klienty (90+ dni bez income platby). Osobni,
   netlakovy ton - cilem je ozivit vztah, ne prodat. Vraci null kdyz klient
   nema email nebo chybi dormant data. Mesice se pocitaji floor(dny/30),
   min. 1 - blizi se tomu, jak lidi vnimaji "kolik mesicu jsme se neozvali". */
export function buildWinbackEmail(client, dormant, options = {}) {
  if (!client || !dormant) return null;
  const email = extractEmail(client.kontakt) || text(client.email) || null;
  if (!email) return null;
  const days = Number(dormant.daysSinceLastPayment);
  if (!Number.isFinite(days) || days <= 0) return null;
  const name = text(client.jmeno || client.name) || "there";
  const sender = text(options.senderName) || "";
  const months = Math.max(1, Math.floor(days / 30));
  const monthLabel = months === 1 ? "1 month" : months + " months";
  const subject = "Long time no hear - anything I can help with?";
  const lines = [
    "Hello " + name + ",",
    "",
    "it's been a while - our last work together wrapped up about " + monthLabel + " ago, and I realized I haven't heard from you since.",
    "",
    "I hope everything is going well on your end. If there's anything new on your roadmap - a project, an update, or just a question - I currently have availability and would be glad to help again.",
    "",
    "No pressure at all; just wanted to say hi and keep the door open.",
    "",
    "Best regards,",
    sender || "your partner",
  ];
  const body = lines.join("\n");
  const mailto =
    "mailto:" + encodeURIComponent(email) +
    "?subject=" + encodeURIComponent(subject) +
    "&body=" + encodeURIComponent(body);
  return { subject, body, mailto };
}
