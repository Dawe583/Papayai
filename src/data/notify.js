/* D89 - pomocnik pro Notification API. Kdyz API neni dostupne nebo ho
   prohlizec odmitne, vse se tise ignoruje. Zadne vymyslene udaje, zadne
   vedlejsi ucinky mimo predane parametry. Vsechny znaky jsou ASCII,
   zakazane pomlcky U+2010 az U+2015 a U+2212 se do souboru nedostanou.
   Komentare cesky, vystupy anglicky. */

/* Detekce bez vyhozeni chyby mimo prohlizec: bez window vracime false. */
export function notificationsSupported() {
  if (typeof window === "undefined") return false;
  return Boolean("Notification" in window);
}

/* Pozadani o opravneni. Vysledek je vzdy granted, denied nebo unsupported.
   Chybejici API i jakakoliv chyba requestPermission vede k unsupported. */
export async function requestNotificationPermission() {
  if (!notificationsSupported()) return "unsupported";
  try {
    return await window.Notification.requestPermission();
  } catch {
    return "unsupported";
  }
}

/* Zobrazeni oznameni jen pri udelenem opravneni. Chyba konstruktoru
   nebo zmena opravneni se tise ignoruje, ven neutece zadna vyjimka. */
export function showNotification(title, body) {
  if (!notificationsSupported()) return;
  if (window.Notification.permission !== "granted") return;
  try {
    new window.Notification(title, { body });
  } catch {
    // Tise ignorovat chybu, napriklad blokovane oznameni ci neplatne udaje.
  }
}
