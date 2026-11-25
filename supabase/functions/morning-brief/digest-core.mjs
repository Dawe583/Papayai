/* D108b - cista digest logika pro server-side morning brief.
   Bez IO, bez vymyslenych dat. Runtime-agnostic (Node i Deno). */

function wholeInRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

/* Lokalni datum a cas v casove zone subscriptionu. Neplatna zona vraci null. */
export function localCivilTime(instant, timeZone) {
  if (!(instant instanceof Date) || !Number.isFinite(instant.getTime())) return null;
  if (typeof timeZone !== "string" || !timeZone) return null;
  let parts;
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(instant);
  } catch {
    return null;
  }
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return {
    date: `${values.year}-${values.month}-${values.day}`,
    hour: Number(values.hour),
    minute: Number(values.minute),
  };
}

/* Subscription je due, kdyz lokalni cas dosahl planovaneho casu a pro toto
   lokalni datum jeste nedoslo k odeslani. Pozdejsi start funkcie dobehne
   dnesni brief, jakmile je cas za planem - serverova obdoba boot catch-up. */
export function isSubscriptionDue(subscription, instant) {
  if (!subscription || typeof subscription !== "object") return false;
  if (subscription.enabled !== true) return false;
  if (!wholeInRange(subscription.hour, 0, 23) || !wholeInRange(subscription.minute, 0, 59)) return false;
  const civil = localCivilTime(instant, subscription.timezone);
  if (!civil) return false;
  if (civil.hour < subscription.hour) return false;
  if (civil.hour === subscription.hour && civil.minute < subscription.minute) return false;
  if (subscription.last_sent_local_date === civil.date) return false;
  return true;
}

export function selectDueSubscriptions(subscriptions, instant) {
  const rows = Array.isArray(subscriptions) ? subscriptions : [];
  const due = [];
  for (const subscription of rows) {
    if (!isSubscriptionDue(subscription, instant)) continue;
    const civil = localCivilTime(instant, subscription.timezone);
    if (civil) due.push({ subscription, localDate: civil.date });
  }
  return due;
}

export function markSentUpdate(localDate, instant) {
  return {
    last_sent_local_date: localDate,
    last_sent_at: instant.toISOString(),
  };
}

function validDateString(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function daysBetween(fromDate, toDate) {
  if (!validDateString(fromDate) || !validDateString(toDate)) return null;
  const from = Date.parse(fromDate + "T00:00:00Z");
  const to = Date.parse(toDate + "T00:00:00Z");
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
  return Math.round((to - from) / 86400000);
}

function isPaid(invoice) {
  if (!invoice || typeof invoice !== "object") return false;
  const zaplaceno = invoice.zaplaceno;
  if (typeof zaplaceno === "string" && zaplaceno) return true;
  const stav = typeof invoice.stav === "string" ? invoice.stav.toLowerCase() : "";
  return stav === "zaplacena" || stav === "paid" || stav === "zaplaceno";
}

function amountOf(invoice) {
  const value = Number(invoice && invoice.castka);
  return Number.isFinite(value) ? Math.abs(value) : 0;
}

/* Obsah digestu: jen faktury s platnym datem splatnosti pred lokalnim
   datumem, ktere nejsou zaplacene. Radky se seridi od nejdele proslych,
   cap 5, aby zustalo oznameni citelne. */
export function buildDigestContent(invoices, localDate) {
  const rows = Array.isArray(invoices) ? invoices : [];
  const overdue = [];
  for (const invoice of rows) {
    if (!invoice || typeof invoice !== "object") continue;
    if (isPaid(invoice)) continue;
    if (!validDateString(invoice.splatnost)) continue;
    const days = daysBetween(invoice.splatnost, localDate);
    if (days === null || days <= 0) continue;
    overdue.push({
      cislo: typeof invoice.cislo === "string" && invoice.cislo ? invoice.cislo : "invoice",
      castka: amountOf(invoice),
      days,
    });
  }
  overdue.sort((a, b) => b.days - a.days);
  const count = overdue.length;
  if (count === 0) {
    return { count: 0, title: "Papayai morning brief", body: "No overdue invoices." };
  }
  const title = `Papayai: ${count} overdue invoice${count === 1 ? "" : "s"}`;
  const lines = overdue.slice(0, 5).map((item) => `- ${item.cislo}: ${item.days}d overdue`);
  return { count, title, body: lines.join("\n") };
}
