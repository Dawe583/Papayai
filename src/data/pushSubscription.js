/* D108b - ciste helpery pro Web Push subscription zivotni cyklus.
   Zadna data se nevymysli, zadny vedlejsi ucinek mimo predane rozhrani.
   Komentare cesky bez diakritiky, vystupy anglicky, zadne zakazane pomlcky. */

function safeText(value) {
  return typeof value === "string" ? value : "";
}

function wholeInRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

/* Kombinovana detekce: Push API potrebuje service worker, PushManager
   i Notification. Vstupem je window-like objekt, aby slo testovat. */
export function pushSupported(scope) {
  if (!scope || typeof scope !== "object") return false;
  /* serviceWorker zije na navigator (v realnem browseru window.serviceWorker
     neexistuje); test doubles ho mohou predat primo na scope. */
  const sw = scope.serviceWorker || (scope.navigator && scope.navigator.serviceWorker);
  return Boolean(sw && scope.PushManager && scope.Notification);
}

/* Serializace browser PushSubscription do db radku. Akceptuje objekt
   s endpoint/keys i vysledek PushSubscription.toJSON(). Neplatna cast
   znamena null - radku bez kompletnich klicu se do databaze neposila. */
export function serializePushSubscription(subscription, schedule) {
  if (!subscription || typeof subscription !== "object") return null;
  const source =
    typeof subscription.toJSON === "function" && !subscription.keys
      ? subscription.toJSON()
      : subscription;
  const endpoint = safeText(source && source.endpoint).trim();
  const keys = source && source.keys && typeof source.keys === "object" ? source.keys : {};
  const p256dh = safeText(keys.p256dh).trim();
  const auth = safeText(keys.auth).trim();
  const pref = schedule && typeof schedule === "object" ? schedule : {};
  const enabled = pref.enabled === true;
  if (
    !endpoint ||
    !p256dh ||
    !auth ||
    !wholeInRange(pref.hour, 0, 23) ||
    !wholeInRange(pref.minute, 0, 59)
  ) return null;
  const timeZone = safeText(pref.timeZone).trim();
  if (!timeZone) return null;
  return {
    endpoint,
    p256dh,
    auth,
    hour: pref.hour,
    minute: pref.minute,
    timezone: timeZone,
    enabled,
  };
}

/* VAPID verejny klic je urlsafe base64 bez paddingu. Prohlizecove
   applicationServerKey vyzaduje Uint8Array. Neplatny vstup vraci null,
   aby se subscription nepokousela s poskozenym klicem. */
export function vapidPublicKeyToBytes(key) {
  if (typeof key !== "string" || !key) return null;
  try {
    const padded = key.replace(/-/g, "+").replace(/_/g, "/");
    const rest = padded.length % 4;
    if (rest === 1) return null;
    const normalized = padded + "=".repeat((4 - rest) % 4);
    const binary = atob(normalized);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index);
    }
    return bytes;
  } catch {
    return null;
  }
}
