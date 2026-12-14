/* AI vytezovani uctenek - client vrstva. Fotka se zmensi v canvasu (rychlost,
   velikost uploadu) a jde na vytezeni. Dve cesty podle konfigurace:

   1. Browser-direct (primarni): uzivatel ma OpenRouter klic ulozeny lokalne
      v tomto prohlizeci (Settings > AI receipt scanning). scan-core logika je
      sdilena s edge fn primo ze supabase/functions - zadna duplice. Funguje
      i v guest rezimu bez prihlaseni, protoze klic patri uzivateli a nikdy
      neopusti jeho zarizeni jinak nez do OpenRouter API. OpenRouter ma CORS
      otevrene pro browser klienty (overeno 2026-12-09, preflight 204).
   2. Edge funkce (fallback): kdyz lokalni klic neni a user je prihlaseny,
      zkusi se edge fn receipt-scan s klicem ze server vaultu.

   Ciste casti (normalizace, mapovani) jsou testovatelne v node; canvas
   komprese je tenka browser-only vrstva. */

import {
  buildScanMessages,
  parseExtraction,
  ScanParseError,
  DEFAULT_BASE_URL,
  DEFAULT_MODEL,
} from "../../supabase/functions/receipt-scan/scan-core.mjs";
import { czechAccountToIban, normalizeIban, validateIban } from "./qr.js";
import { isPdfFile, extractPdfText } from "./pdfText.js";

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
    /* M4 invoice: cislo faktury jako reference platby - parovani v bankovnim
       importu pak sedne na variabilni symbol, ktery byva totozny s cislem. */
    cislo: extraction.invoiceNumber || null,
    data: {
      mena: String(extraction.currency || "CZK").trim().toUpperCase(),
      /* M4: VS z faktury patri i do data.vs - bankovni parovani (bankovni parovani)
         cte prave odtud, scanner blok je jen provenience. U uctenky null. */
      vs: extraction.variableSymbol || null,
      scanner: {
        confidence: extraction.confidence || "medium",
        currency: extraction.currency || null,
        vatAmount: Number.isFinite(Number(extraction.vatAmount)) ? Number(extraction.vatAmount) : null,
        /* Invoice-only metadata: splatnost a udaje pro zaplaceni. U uctenky
           null - scanner blok je tak uniformni pro oba typy. */
        dueDate: extraction.dueDate || null,
        variableSymbol: extraction.variableSymbol || null,
        bankAccount: extraction.bankAccount || null,
        supplierIco: extraction.supplierIco || null,
      },
    },
  };
  return prefill;
}

/* M4 QR-pay: z platby obohacene scanem dodavatelske faktury posklada parametry
   pro SPD QR kod - uzivatel zaplati fakturu bez opsani udaju. Vraci null,
   kdyz data nejsou kompletni (bez uctu nebo castky QR nedava smysl).
   amount je vzdy kladna castka - expense platby jsou zaporne, proto abs.
   Poznamka: cislo/castku voli modal zive z formulare, tahle funkce resi jen
   bankovni trojici (ucet/VS/splatnost) a fallback castky z platby. */
export function scannerSpdParams(payment) {
  const scan = payment && payment.data && payment.data.scanner;
  if (!scan || typeof scan !== "object") return null;
  const rawAcc = scan.bankAccount;
  if (!rawAcc) return null;
  const acc = validateIban(rawAcc) ? normalizeIban(rawAcc) : czechAccountToIban(rawAcc);
  if (!acc) return null;
  const rawAmount = Number(payment.castka != null ? payment.castka : payment.amount);
  const amount = Number.isFinite(rawAmount) ? Math.abs(rawAmount) : 0;
  return {
    acc,
    amount: amount > 0 ? amount : null,
    currency: scan.currency || "CZK",
    vs: scan.variableSymbol || String(payment.cislo || "").replace(/\D/g, "") || null,
    msg: payment.popis || (payment.data && payment.data.popis) || "invoice",
    dt: scan.dueDate || null,
  };
}

/* Invoke + normalizace odpovedi - oddeleno od komprese, aby se dalo testovat
   v node (kompresni cast je browser-only). payload = {image, mimeType}. */
export async function invokeScan(client, payload) {
  if (!client || !client.functions || typeof client.functions.invoke !== "function") {
    throw new ScanError("unauthorized", "Add your OpenRouter key in Settings > AI receipt scanning, or sign in.");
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

/* --- Lokalni klic pro browser-direct scan --------------------------------
   Ulozeny nezalezi na prihlaseni - patri zarizeni, jako klientsky API klic v guest
   rezimu. Klic je uzivateluv vlastni OpenRouter klic, ktery sam vlozi;
   bezpecnostni model je stejny jako kdyz ho vlozi do jineho client-side
   nastroje. Cte se jen v okamziku scanu, nikdy se nikam nepropaguje mimo
   OpenRouter API call. */
const LOCAL_KEY_STORAGE = "papayai-ai-scanner-key-v1";

function storageOrNull() {
  try {
    return typeof globalThis.localStorage !== "undefined" ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function readLocalAiKey() {
  const storage = storageOrNull();
  if (!storage) return "";
  try {
    return String(storage.getItem(LOCAL_KEY_STORAGE) || "").trim();
  } catch {
    return "";
  }
}

export function writeLocalAiKey(key) {
  const storage = storageOrNull();
  if (!storage) throw new ScanError("unavailable", "Local storage is not available in this browser.");
  const clean = String(key || "").trim();
  if (!clean) throw new ScanError("invalid-key", "Enter the API key first.");
  storage.setItem(LOCAL_KEY_STORAGE, clean);
}

export function clearLocalAiKey() {
  const storage = storageOrNull();
  if (!storage) return;
  try {
    storage.removeItem(LOCAL_KEY_STORAGE);
  } catch {
    /* ignore */
  }
}

/* Browser-direct scan: stejny OpenRouter call jako edge fn, jen bez vaultu
   a JWT. fetch je dependency-injectovany pro node testy. */
export async function scanDirect({ base64Image, mimeType, apiKey, baseUrl, model, fetchImpl, documentType, documentText }) {
  const key = String(apiKey || "").trim();
  if (!key) throw new ScanError("not-configured", "Add your OpenRouter key in Settings first.");
  const doFetch = fetchImpl || (typeof fetch === "function" ? fetch : null);
  if (!doFetch) throw new ScanError("unavailable", "Network fetch is not available here.");
  const urlBase = (baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const cleanImage = String(base64Image || "").replace(/[\r\n]/g, "");
  let res;
  try {
    res = await doFetch(urlBase + "/chat/completions", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: model || DEFAULT_MODEL,
        messages: buildScanMessages({ base64Image: cleanImage, mimeType, documentType, documentText }),
        max_tokens: 800,
        temperature: 0,
      }),
      signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(25000) : undefined,
    });
  } catch {
    throw new ScanError("network", "AI service is unreachable or timed out - check your connection.");
  }
  if (!res || !res.ok) {
    const status = res && res.status;
    if (status === 401) {
      throw new ScanError("invalid-key", "The API key was refused (401) - check it in Settings.");
    }
    throw new ScanError("ai-error", "The AI service refused the request (upstream " + status + ").");
  }
  let data;
  try {
    data = await res.json();
  } catch {
    throw new ScanError("ai-error", "The AI service returned a broken response.");
  }
  const choices = data && typeof data === "object" ? data.choices : null;
  const first = Array.isArray(choices) && choices.length > 0 ? choices[0] : null;
  const message = first && typeof first === "object" ? first.message : null;
  const rawContent = message && typeof message === "object" ? message.content : null;
  let content = "";
  if (typeof rawContent === "string") content = rawContent;
  else if (Array.isArray(rawContent)) {
    content = rawContent
      .map((p) => (typeof p === "string" ? p : p && typeof p === "object" && typeof p.text === "string" ? p.text : ""))
      .join("");
  }
  if (!content) throw new ScanError("ai-error", "The AI service returned no completion.");
  try {
    return parseExtraction(content);
  } catch (e) {
    if (e instanceof ScanParseError) {
      throw new ScanError("parse-error", "The receipt could not be read reliably - enter it manually or try a sharper photo.");
    }
    throw e;
  }
}

/* Hlavni vstup: komprese + scan + normalizace. Lokalni klic ma prednost
   (funguje vsude vcetne guest rezimu); jinak edge fn pres supabase klienta. */
/* Vraci {extraction, blob} - blob je komprimovana jpeg fotka pro pripadne
   prilozeni k platbe (bez nej by obrazek po scanu zanikl). */
export async function scanReceipt(client, file, { documentType } = {}) {
  const localKey = readLocalAiKey();
  /* M4 PDF: born-digital faktury maji textovou vrstvu - vytahneme ji primo,
     zadna rasterizace. Skenovane PDF bez vrstvy spadne na navod k fotce. */
  if (isPdfFile(file)) {
    let extracted;
    try {
      extracted = await extractPdfText(file);
    } catch (err) {
      if (err && err.message === "no-text") {
        throw new ScanError(
          "bad-image",
          "This PDF has no text layer (it is a scan) - photograph it or export a page as an image instead."
        );
      }
      throw new ScanError("bad-image", "The PDF could not be read - try exporting it as an image.");
    }
    const extraction = localKey
      ? await scanDirect({ documentText: extracted.text, apiKey: localKey, documentType })
      : await invokeScan(client, { documentText: extracted.text, documentType });
    /* PDF jako takove je samo danovy dukaz - prilozime ho beze zmeny. */
    return { extraction, blob: file };
  }
  const { base64, mimeType, blob } = await compressReceiptImage(file);
  /* M4: documentType 'receipt' (default) vs 'invoice' - invoice prompt bere
     splatnost/VS/ucet dodavatele navic. Edge fn i direct scan sdili stejny
     scan-core, takze prepnuti je jen passthrough parametru. */
  const extraction = localKey
    ? await scanDirect({ base64Image: base64, mimeType, apiKey: localKey, documentType })
    : await invokeScan(client, { image: base64, mimeType, documentType });
  return { extraction, blob };
}
