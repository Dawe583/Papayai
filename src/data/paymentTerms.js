/* Splatnosti per klient: cesi freelanceři maji s klienty domluvene ruzne
   lhuty (14/30/60 dni, typicky v ramcove smlouve). Faktura defaultne
   navrhuje +14 dni; klient muze mit vlastni hodnotu v data.paymentTermDays
   (nebo legacy data.splatnostDni). Cista domenova logika. */

export const DEFAULT_PAYMENT_TERM_DAYS = 14;

/* Vrati { days, source } pro klienta. Nevalidni/zaporna hodnota
   pada na default 14 dni se source 'default'. */
export function paymentTermsForClient(client) {
  const data = client && client.data && typeof client.data === "object" ? client.data : {};
  const raw = data.paymentTermDays != null ? data.paymentTermDays : data.splatnostDni;
  const n = Number(raw);
  if (raw != null && raw !== "" && Number.isFinite(n) && n >= 0 && Number.isInteger(n)) {
    return { days: n, source: "client" };
  }
  return { days: DEFAULT_PAYMENT_TERM_DAYS, source: "default" };
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toYmd(d) {
  return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
}

function parseYmd(s) {
  if (typeof s !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return Number.isNaN(d.getTime()) ? null : d;
}

/* Navrh splatnosti: datum vystaveni + klientovy payment term days.
   invoice.vystaveno je ISO datum; chybejici/nevalidne -> null (z navrhu
   nikdy nevymyslime datum). options.today slouzi jen jako fallback pro
   nove faktury bez vystaveno. Vystup ISO YYYY-MM-DD nebo null. */
export function suggestedDueDate(invoice, client, options = {}) {
  const inv = invoice && typeof invoice === "object" ? invoice : {};
  const issued = parseYmd(inv.vystaveno || inv.issueDate) || parseYmd(options.today);
  if (!issued) return null;
  const { days } = paymentTermsForClient(client);
  const due = new Date(issued.getTime() + days * 86400000);
  return toYmd(due);
}
