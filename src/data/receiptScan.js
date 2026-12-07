/* AI vytezovani uctenek - client vrstva. Fotka se zmensi v canvasu (rychlost,
   velikost uploadu), posle na edge fn receipt-scan a vysledek se premapuje na
   prefill PaymentFormu. Ciste casti (normalizace, mapovani) jsou testovatelne
   v node; canvas komprese je tenka browser-only vrstva.

   Klic k vision API zije vyhradne ve vaultu na serveru (stejny princip jako
   FIO token) - browser ho nikdy nevidi, edge fn ho cte az po overeni JWT. */

export class ScanError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "ScanError";
    this.code = code;
  }
}

/* Max rozmer delsi strany - vision modelum staci, upload je rychly i na mobilu. */
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.85;
const ACCEPTED_MIMES = ["image/jpeg", "image/png", "image/webp", "image/heic"];

function isAcceptedImage(file) {
  const mime = (file && file.type) || "";
  if (ACCEPTED_MIMES.includes(mime)) return true;
  /* HEIC z iOS fotky obcas prijde bez mime - pozname jen podle pripony. */
  const name = ((file && file.name) || "").toLowerCase();
  return /\.(jpe?g|png|webp|heic)$/.test(name);
}

/* Canvas komprese - browser only. Vraci {base64, mimeType}. HEIC prohlizec
   nedekoduje nativne; v modernim Safari ano. Kdyz decode selze, propaguje se
   ScanError bad-image - uzivatel muze fotku prefotit/exportovat jako jpeg. */
export async function compressReceiptImage(file) {
  if (!file || !isAcceptedImage(file)) {
    throw new ScanError("bad-image", "Choose a receipt photo (JPEG, PNG or WebP).");
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ScanError("bad-image", "The photo could not be read - try exporting it as JPEG first.");
  }
  try {
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0, width, height);
    /* JPEG bez alphy - uctenky jsou dokumenty, png by zbytecne nafouklo payload. */
    const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
    const base64 = String(dataUrl).split(",")[1] || "";
    if (!base64) throw new Error("empty encode");
    /* Blob z tehoz base64 bez dalsiho enkodovani - scan flow ho pouziva pro
       automaticke prilozeni fotky k platbe (danovy dukaz). */
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const blob = new Blob([bytes], { type: "image/jpeg" });
    return { base64, mimeType: "image/jpeg", width, height, blob };
  } finally {
    if (typeof bitmap.close === "function") bitmap.close();
  }
}

/* Normalizace chyb edge fn na stabilni kody - UI nemusi parsovat hlasky. */
export function normalizeScanError(status, body) {
  const remote = body && typeof body === "object" ? body : {};
  const code = typeof remote.error === "string" ? remote.error : "";
  const message = typeof remote.message === "string" ? remote.message : "";
  if (code === "not-configured") {
    return new ScanError("not-configured", "AI scanning is not configured yet - add your OpenRouter key in Settings.");
  }
  if (code === "unauthorized" || status === 401) {
    return new ScanError("unauthorized", "Sign in to scan receipts.");
  }
  if (code === "bad-image") {
    return new ScanError("bad-image", message || "The photo could not be processed - try a sharper, well-lit shot.");
  }
  if (code === "parse-error") {
    return new ScanError("parse-error", "The receipt could not be read reliably - enter it manually or try a sharper photo.");
  }
  if (code === "ai-error" || (status && status >= 500)) {
    return new ScanError("ai-error", "The AI service is unavailable right now - try again in a moment.");
  }
  /* Edge funkce chybi v deployi (404) nebo gateway hlasi not-found: syrova
     hlaska "Requested function was not found" uzivatele matla - mapujeme na
     srozumitelny stav. Trvale uzitecne i pro self-host/dev prostredi, nejen
     pro pre-deploy okno. */
  if ((status && status === 404) || /function was not found|not found/i.test(message)) {
    return new ScanError("unavailable", "Receipt scanning is not available on this deployment yet - enter the expense manually.");
  }
  return new ScanError("unknown", message || "Receipt scan failed.");
}

/* Mapovani extraction -> prefill objekt pro PaymentForm. Uctenka je vzdy
   naklad (druh expense); merchant jako popis; sazba jen kdyz je zname DPH.
   data.scanner nese provenienci - pozdeji poznat ktere platby prisly ze scanu
   a s jakou confidence (low confidence si zaslouzi pozornejsi kontrolu). */
export function extractionToPaymentPrefill(extraction) {
  if (!extraction || typeof extraction !== "object") return null;
  const amount = Number(extraction.amount);
  const vatRate = Number(extraction.vatRate);
  const prefill = {
    popis: extraction.merchant || "",
    druh: "expense",
    castka: Number.isFinite(amount) && amount > 0 ? amount : null,
    sazba: Number.isFinite(vatRate) && vatRate > 0 ? vatRate : null,
    zaplaceno: extraction.date || null,
    data: {
      scanner: {
        confidence: extraction.confidence || "medium",
        currency: extraction.currency || null,
        vatAmount: Number.isFinite(Number(extraction.vatAmount)) ? Number(extraction.vatAmount) : null,
      },
    },
  };
  return prefill;
}

/* Invoke + normalizace odpovedi - oddeleno od komprese, aby se dalo testovat
   v node (kompresni cast je browser-only). payload = {image, mimeType}. */
export async function invokeScan(client, payload) {
  if (!client || !client.functions || typeof client.functions.invoke !== "function") {
    throw new ScanError("unauthorized", "Sign in to scan receipts.");
  }
  let result;
  try {
    result = await client.functions.invoke("receipt-scan", {
      body: payload,
    });
  } catch {
    throw new ScanError("network", "Network error - check your connection and try again.");
  }
  /* supabase-js: FunctionsHttpError pro non-2xx (status v context), data pro 2xx.
     Edge fn vraci {ok:false} i se 200 pro not-configured - oboji sjednotime. */
  if (result.error) {
    const status = result.error.context && result.error.context.status;
    let body = null;
    try {
      body = result.error.context && typeof result.error.context.json === "function"
        ? await result.error.context.json()
        : null;
    } catch {
      body = null;
    }
    throw normalizeScanError(status, body);
  }
  const data = result.data;
  if (!data || data.ok !== true || !data.extraction) {
    throw normalizeScanError(200, data);
  }
  return data.extraction;
}

/* Hlavni vstup: komprese + invoke + normalizace. client je supabase-js instance
   (functions.invoke prida Authorization/apikey ze session sam). */
/* Vraci {extraction, blob} - blob je komprimovana jpeg fotka pro pripadne
   prilozeni k platbe (bez nej by obrazek po scanu zanikl). */
export async function scanReceipt(client, file) {
  const { base64, mimeType, blob } = await compressReceiptImage(file);
  const extraction = await invokeScan(client, { image: base64, mimeType });
  return { extraction, blob };
}
