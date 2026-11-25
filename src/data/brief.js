/* D108 - cisty generator ranniho briefingu z existujiciho attention feedu.
   Zadna data se nevymysli, zadny vedlejsi ucinek mimo predane storage.
   Vsechny znaky jsou ASCII, komentare cesky bez diakritiky. */

export const BRIEF_KEY = "papayai-morning-brief-v1";

const DEFAULT_PREFERENCE = Object.freeze({
  enabled: false,
  hour: 8,
  minute: 0,
});

function safeText(value) {
  return typeof value === "string" ? value : "";
}

function wholeInRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

/* Omezime pocet polozek, aby oznameni zustalo citelne i na mobilu. */
function safeLimit(value) {
  return wholeInRange(value, 1, 10) ? value : 3;
}

/* severity je textova, ne barva. Neznama hodnota se zobrazi jako low. */
function safeSeverity(value) {
  return value === "high" || value === "medium" ? value : "low";
}

export function buildMorningBrief(feed = [], options = {}) {
  const items = Array.isArray(feed) ? feed : [];
  const clean = items
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      id: safeText(item.id),
      title: safeText(item.title) || "Untitled",
      detail: safeText(item.detail),
      severity: safeSeverity(item.severity),
      route: safeText(item.route),
    }));
  const limit = safeLimit(options && options.limit);
  const high = clean.filter((item) => item.severity === "high").length;
  const title =
    high > 0
      ? `Papayai: ${high} urgent ${high === 1 ? "item" : "items"}`
      : "Papayai morning brief";
  const lines = clean
    .slice(0, limit)
    .map((item) =>
      item.detail
        ? `- ${item.title} (${item.detail})`
        : `- ${item.title}`,
    );
  const body = clean.length
    ? `${clean.length} open items.\n${lines.join("\n")}`
    : "No open items for today.";
  return {
    count: clean.length,
    high,
    title,
    body,
    items: clean.slice(0, limit),
  };
}

/* Casove razitko dalsiho spusteni v lokalnim case. Uz ivanej cas se presune
   na dalsi den, aby nedoslo k dvojimu oznameni ve stejnou minutu. */
export function nextBriefAt(now = new Date(), hour = 8, minute = 0) {
  const h = wholeInRange(hour, 0, 23) ? hour : 8;
  const m = wholeInRange(minute, 0, 59) ? minute : 0;
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    h,
    m,
    0,
    0,
  );
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
  return target.getTime();
}

export function readBriefPreference(storage) {
  try {
    const raw = storage && typeof storage.getItem === "function"
      ? storage.getItem(BRIEF_KEY)
      : null;
    if (!raw) return { ...DEFAULT_PREFERENCE };
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object") return { ...DEFAULT_PREFERENCE };
    const enabled = value.enabled === true;
    const hour = wholeInRange(value.hour, 0, 23) ? value.hour : 8;
    const minute = wholeInRange(value.minute, 0, 59) ? value.minute : 0;
    /* Neplatny casovy udaj neni duvod zapnout oznameni. */
    if (
      !wholeInRange(value.hour, 0, 23) ||
      !wholeInRange(value.minute, 0, 59)
    )
      return { ...DEFAULT_PREFERENCE };
    return { enabled, hour, minute };
  } catch {
    return { ...DEFAULT_PREFERENCE };
  }
}

export function writeBriefPreference(storage, preference) {
  if (!storage || typeof storage.setItem !== "function") return;
  const value = preference && typeof preference === "object" ? preference : {};
  const validTime =
    wholeInRange(value.hour, 0, 23) &&
    wholeInRange(value.minute, 0, 59);
  const normalized = {
    enabled: validTime && value.enabled === true,
    hour: validTime ? value.hour : 8,
    minute: validTime ? value.minute : 0,
  };
  try {
    storage.setItem(BRIEF_KEY, JSON.stringify(normalized));
  } catch {
    /* Storage muze byt v soukromem rezimu nedostupny. */
  }
}

export const BRIEF_DELIVERY_KEY = "papayai-morning-brief-delivery-v1";

/* Atomicky claim doruceni napric taby. Bez Web Locks je localStorage
   check-write jen best-effort; mezi ctenim a zapisem v jinem tabu muze
   vzniknout zavod a obe okna by dorucila. Perzistentni zaznam prezije
   reload. Pri chybe storage se nedorucuje - fail closed, protoze duplicitni
   oznameni ve vsech tabech je pravdepodobnejsi skoda nez jedno vynechane. */
export async function claimBriefDelivery(storage, locks, deliveryKey) {
  if (
    !storage ||
    typeof storage.getItem !== "function" ||
    typeof storage.setItem !== "function" ||
    !deliveryKey ||
    typeof deliveryKey.timeZone !== "string" ||
    typeof deliveryKey.date !== "string"
  ) return false;
  const tryClaim = () => {
    /* Klicem je nazev casove zony. Bezprototypova mapa: "__proto__" zapis
       do bezneho objektu meni prototyp a vlastni zaznam se nikdy nevytvori. */
    const claims = Object.create(null);
    try {
      const raw = storage.getItem(BRIEF_DELIVERY_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === "object") {
        for (const zone of Object.keys(parsed)) {
          if (typeof parsed[zone] === "string") claims[zone] = parsed[zone];
        }
      }
    } catch {
      /* Poskozeny zaznam ignorujeme a prepsiseme. */
    }
    if (claims[deliveryKey.timeZone] === deliveryKey.date) return false;
    claims[deliveryKey.timeZone] = deliveryKey.date;
    try {
      storage.setItem(BRIEF_DELIVERY_KEY, JSON.stringify(claims));
    } catch {
      return false;
    }
    return true;
  };
  if (locks && typeof locks.request === "function") {
    try {
      return await locks.request("papayai:brief-delivery", tryClaim);
    } catch {
      return false;
    }
  }
  return tryClaim();
}

export function updateBriefTime(preference, field, raw) {
  if (
    !preference ||
    (field !== "hour" && field !== "minute") ||
    typeof raw !== "string" ||
    !/^\d+$/.test(raw)
  ) return preference;
  const value = Number(raw);
  const max = field === "hour" ? 23 : 59;
  if (!wholeInRange(value, 0, max)) return preference;
  return { ...preference, [field]: value };
}

/* Delivery identity is scoped to the civil date in its explicit timezone. */
export function getBriefDeliveryDate(
  preference,
  now,
  timeZone,
  deliveredLocalDate = null,
  scheduledTarget = null
) {
  if (
    !preference ||
    preference.enabled !== true ||
    !wholeInRange(preference.hour, 0, 23) ||
    !wholeInRange(preference.minute, 0, 59) ||
    !(now instanceof Date) ||
    !Number.isFinite(now.getTime()) ||
    typeof timeZone !== "string" ||
    !timeZone ||
    (scheduledTarget !== null &&
      (!(scheduledTarget instanceof Date) ||
        !Number.isFinite(scheduledTarget.getTime()) ||
        now.getTime() < scheduledTarget.getTime()))
  ) return null;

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
    }).formatToParts(now);
  } catch {
    return null;
  }
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const localDate = `${values.year}-${values.month}-${values.day}`;
  const hour = Number(values.hour);
  const minute = Number(values.minute);
  if (
    deliveredLocalDate &&
    deliveredLocalDate.timeZone === timeZone &&
    deliveredLocalDate.date === localDate
  ) return null;
  if (
    !scheduledTarget &&
    (hour < preference.hour ||
      (hour === preference.hour && minute < preference.minute))
  ) return null;
  return { timeZone, date: localDate };
}

/* A zone change invalidates the old target and asks the caller to re-arm. */
export function evaluateBriefTimer(
  preference,
  now,
  scheduledTimeZone,
  currentTimeZone,
  deliveredLocalDate = null,
  scheduledTarget = null
) {
  const timeZoneChanged = currentTimeZone !== scheduledTimeZone;
  return {
    timeZone: currentTimeZone,
    timeZoneChanged,
    shouldReschedule: timeZoneChanged,
    deliveryKey: getBriefDeliveryDate(
      preference,
      now,
      currentTimeZone,
      deliveredLocalDate,
      timeZoneChanged ? null : scheduledTarget
    ),
  };
}
