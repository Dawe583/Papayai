/* D110 B5 - upominky overdue faktur. Loop: faktura -> aging -> akce
   (pripomenout klienta). Generuje mailto sablonu a payload aktivity do
   CRM timeline. Cista domena - zadny zapis ani IO. */

import { latePaymentInterest } from "./lateFees.js";

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function daysOverdue(invoice, today) {
  const due = text(invoice && invoice.splatnost).slice(0, 10);
  if (!due || !today) return 0;
  /* today muze prijit jako Date objekt (Cash handler predava new Date()
     kvuli casu zapisu aktivity) - slice na Date je TypeError, ktery drive
     zabil zapis reminder aktivity a eskalace zustala naveky na levelu 1
     (vlna 42 audit bug: upominky se nikdy nelogovaly do CRM). */
  const todayStr = today instanceof Date ? today.toISOString() : text(today);
  const dueMs = Date.parse(due + "T00:00:00Z");
  const todayMs = Date.parse(todayStr.slice(0, 10) + "T00:00:00Z");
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
  const remaining = invoice.remaining !== undefined && invoice.remaining !== null ? invoice.remaining : invoice.castka;
  const amount = fmtAmount(remaining, (invoice.data && invoice.data.mena) || invoice.mena);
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
   tabulka kontakty) maji prednost: osoba je strukturovany zaznam s polem
   mail. Pak plaintext kontakt (volny text, muze obsahovat vypsany e-mail)
   a nakonec strukturovana pole email/mail - ta nese napr. demo data, CSV
   importy a starsi zaznamy. Smazane osoby a osoby bez mailu se preskakuji;
   jineho klienta se necte. */
export function resolveClientEmail(client, contacts) {
  if (!client || !client.id) return null;
  const list = Array.isArray(contacts) ? contacts : [];
  for (const osoba of list) {
    if (!osoba || osoba.smazano) continue;
    if (osoba.klient !== client.id) continue;
    const mail = extractEmail(osoba.mail);
    if (mail) return mail;
  }
  return (
    extractEmail(client.kontakt) ||
    extractEmail(client.email || client.mail) ||
    extractEmail(client.data && (client.data.email || client.data.mail)) ||
    null
  );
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
    if (!groups.has(klient)) groups.set(klient, { klient, invoices: [], totalCzk: 0, byCurrency: {} });
    const g = groups.get(klient);
    g.invoices.push(inv);
    g.totalCzk += Math.abs(Number(inv.castka) || 0);
    const currency = String((inv.data && inv.data.mena) || inv.mena || "CZK").toUpperCase();
    g.byCurrency[currency] = (g.byCurrency[currency] || 0) + Math.abs(Number(inv.castka) || 0);
  }
  for (const g of groups.values()) {
    g.invoices.sort((a, b) => text(a.splatnost).localeCompare(text(b.splatnost)));
    g.totalCzk = Math.round(g.totalCzk * 100) / 100;
    for (const cur of Object.keys(g.byCurrency)) g.byCurrency[cur] = Math.round(g.byCurrency[cur] * 100) / 100;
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
    const remaining = inv.remaining !== undefined && inv.remaining !== null ? inv.remaining : inv.castka;
    const amount = fmtAmount(remaining, (inv.data && inv.data.mena) || inv.currency || inv.mena);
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
  const totalsByCurrency = {};
  for (const inv of group.invoices) {
    const remaining = inv.remaining !== undefined && inv.remaining !== null ? inv.remaining : inv.castka;
    const currency = String((inv.data && inv.data.mena) || inv.currency || inv.mena || "CZK").toUpperCase();
    totalsByCurrency[currency] = (totalsByCurrency[currency] || 0) + Math.abs(Number(remaining) || 0);
  }
  const totals = Object.entries(totalsByCurrency)
    .map(([cur, total]) => fmtAmount(Math.round(total * 100) / 100, cur))
    .join(" + ");
  if (totals) lines.push("Total outstanding: " + totals + ".");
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

/* Eskalacni serie upominek - cesky freelance standard: 1. upominka slusna
   hned po splatnosti, 2. pevnejsi po 14+ dnech overdue, final notice pred
   pravnim vymahanim po 30+ dnech (nebo uz po 2 odeslanych upominkach -
   dalsi slusna upominka nema smysl, klient ignoruje). Level se odvozuje
   z historie reminder aktivit v CRM timeline (data.reminderForInvoice),
   takze staci standardni zapis pres buildReminderActivity - zadna nova
   schema data. */
export function reminderEscalationLevel(invoice, activities, options = {}) {
  const today = options.today;
  const overdue = daysOverdue(invoice, today);
  const id = invoice && invoice.id;
  const list = Array.isArray(activities) ? activities : [];
  let sent = 0;
  for (const act of list) {
    if (!act) continue;
    const data = act.data;
    if (data && data.reminderForInvoice && data.reminderForInvoice === id) sent += 1;
  }
  let level = 1;
  if (sent >= 2 || overdue >= 30) level = 3;
  else if (sent >= 1) level = 2;
  const action = level === 3 ? "final" : level === 2 ? "firm" : "gentle";
  return { level, daysOverdue: overdue, remindersSent: sent, recommendedAction: action };
}

/* Upominkovy e-mail podle eskalacniho levelu. Level 1 znovu pouziva gentle
   template (stejny subject/body jako buildReminderEmail), level 2 je druha
   upominka s explicitnim deadlinem 7 dni (cz zvyklost "do 7 dnu" pred
   dalsim krokem), level 3 final notice pred dalsim krokem - formalni ton,
   ale anglicky protoze UI appky je anglicke. Vystup vcetne mailto href
   bez prijemce - UI doplní e-mail klienta (mailto: -> mailto:adresa). */
export function buildEscalatedReminderEmail(invoice, { clientName, issuerName, today, level, shareLink } = {}) {
  if (!invoice) return null;
  const lvl = Number(level) || 1;
  if (lvl <= 1) {
    const gentle = buildReminderEmail(invoice, { clientName, issuerName, today, shareLink });
    if (!gentle) return null;
    return { ...gentle, mailto: mailtoHref("", gentle) };
  }
  const cislo = text(invoice.cislo) || "(no number)";
  const client = text(clientName) || "there";
  const issuer = text(issuerName) || "";
  const overdue = daysOverdue(invoice, today);
  const remaining = invoice.remaining !== undefined && invoice.remaining !== null ? invoice.remaining : invoice.castka;
  const amount = fmtAmount(remaining, (invoice.data && invoice.data.mena) || invoice.mena);
  const due = text(invoice.splatnost).slice(0, 10);
  const linkLines = text(shareLink) ? ["", "View or download the invoice online: " + text(shareLink)] : [];
  /* Urok z prodleni (cz OZ: repo CNB + 8 pb pro B2B) - orientacni castka
     motivuje klienta k platbe. Zahrnuje se jen kdyz je interest > 0. */
  const principal = Number(invoice.castka) || 0;
  const hasPartialBalance = Math.abs(Number(remaining) - principal) > 0.009;
  const interestInfo = hasPartialBalance ? null : latePaymentInterest(invoice, { today });
  const interestLines = interestInfo && interestInfo.interestCzk > 0
    ? ["", "Please note that late payment interest is accruing on the outstanding amount" +
       " - approximately " + fmtCzk(interestInfo.interestCzk) + " so far" +
       " (" + interestInfo.annualRatePct + "% p.a., " + interestInfo.daysLate + " days late)."]
    : [];
  let subject;
  let lines;
  if (lvl === 2) {
    subject = "Second reminder: invoice " + cislo + " overdue";
    lines = [
      "Hello " + client + ",",
      "",
      "despite my previous reminder, invoice " + cislo +
        (amount ? " for " + amount : "") +
        (due ? " (due on " + due + ")" : "") +
        (overdue > 0 ? " is still unpaid, now " + overdue + " days overdue" : " is still unpaid") +
        ".",
      "",
      "Please arrange the payment within 7 days of this message.",
      "If there is an issue on your end - a missing invoice copy, a bank detail, anything - let me know and I will sort it out right away.",
      ...interestLines,
      ...linkLines,
      "",
      "Thank you,",
      issuer || "your partner",
    ];
  } else {
    subject = "Final reminder: invoice " + cislo + " - payment required";
    lines = [
      "Hello " + client + ",",
      "",
      "this is a final reminder before further action regarding invoice " + cislo +
        (amount ? " for " + amount : "") +
        (due ? ", due on " + due + "," : ",") +
        (overdue > 0 ? " which is now " + overdue + " days overdue" : " which remains unpaid") +
        ".",
      "",
      "Unless the payment is received within 7 days of this message, I will have no choice but to pursue further action to recover the amount due, which may include late payment interest and additional costs.",
      "",
      "I would much rather settle this amicably - if payment is already on its way, please let me know.",
      ...interestLines,
      ...linkLines,
      "",
      "Regards,",
      issuer || "your partner",
    ];
  }
  const mail = { subject, body: lines.join("\n") };
  return { ...mail, mailto: mailtoHref("", mail) };
}

/* mailto href bez prijemce (UI doplní e-mail) nebo s prijemcem. */
function mailtoHref(email, mail) {
  return (
    "mailto:" + (email ? encodeURIComponent(email) : "") +
    "?subject=" + encodeURIComponent(mail.subject) +
    "&body=" + encodeURIComponent(mail.body)
  );
}

/* Eskalovane mailto s prijemcem - analogie reminderMailto pro serie. */
export function escalatedReminderMailto(invoice, { clientEmail, clientName, issuerName, today, level, shareLink } = {}) {
  const email = text(clientEmail);
  if (!email) return null;
  const mail = buildEscalatedReminderEmail(invoice, { clientName, issuerName, today, level, shareLink });
  if (!mail) return null;
  return mailtoHref(email, mail);
}

/* Automatizace eskalace: detekce faktur ktere prekrocily threshold
   (14/30 dni overdue) a potrebuji novy reminder. Na rozdil od manualniho
   reminderEscalationLevel tu level rika pocet dni overdue - klienti plati
   pozde systematicky a freelancer prokrastinuje, takze automation nenabizi
   gentle prvni nudge, ale rovnou uroven podle skutecneho prodleni:
   14+ dni -> 2 firm, 30+ dni -> 3 final. Faktura potrebuje NOVY reminder,
   kdyz zadny nema, nebo posledni je starsi nez cooldown (default 7 dni) -
   jinak by se freelancerovi mailto okna otvirala znovu pri kazdem nacteni
   Cash view. Serazeno daysOverdue desc - nejvic hori prvni. */
export function pendingEscalations(invoices, activities, options = {}) {
  const today = options.today;
  if (!today) return [];
  const cooldownDays = Number.isFinite(options.reminderCooldownDays) ? options.reminderCooldownDays : 7;
  const acts = Array.isArray(activities) ? activities : [];
  const list = Array.isArray(invoices) ? invoices : [];
  const clients = Array.isArray(options.clients) ? options.clients : [];
  const todayMs = Date.parse(String(today).slice(0, 10) + "T00:00:00Z");
  if (!Number.isFinite(todayMs)) return [];
  const out = [];
  for (const inv of list) {
    if (!isReminderCandidate(inv, today)) continue;
    const overdue = daysOverdue(inv, today);
    if (overdue < 14) continue;
    /* Datum posledniho reminderu pro fakturu - aktivita muze mit datum
       jako ISO datetime, bereme jen datumovou cast. */
    let lastMs = null;
    for (const act of acts) {
      if (!act) continue;
      const data = act.data;
      if (!data || data.reminderForInvoice !== inv.id) continue;
      const raw = text(act.datum) || text(act.date) || text(act.createdAt);
      if (!raw) continue;
      const ms = Date.parse(raw.slice(0, 10) + "T00:00:00Z");
      if (Number.isFinite(ms) && (lastMs === null || ms > lastMs)) lastMs = ms;
    }
    if (lastMs !== null && (todayMs - lastMs) / 86400000 < cooldownDays) continue;
    const level = overdue >= 30 ? 3 : 2;
    const clientId = inv.klient || null;
    const client = clientId ? clients.find((c) => c && c.id === clientId) : null;
    out.push({
      invoice: inv,
      level,
      daysOverdue: overdue,
      recommendedAction: level === 3 ? "final" : "firm",
      clientId,
      clientName: client ? text(client.jmeno || client.name) : "",
    });
  }
  out.sort((a, b) => b.daysOverdue - a.daysOverdue);
  return out;
}
