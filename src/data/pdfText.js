/* M4 - extrakce textove vrstvy z PDF dokumentu (born-digital faktury).
   pdfjs se importuje lazy - hlavni bundle zustava stihly, cena se plati
   az pri prvnim scanu PDF. UI anglicky, komentare cesky bez diakritiky. */

const MAX_PAGES = 3;
const MAX_CHARS = 20000;

let workerReady = false;

/* Worker se konfiguruje jednou - vite ?url ho zkopiruje jako asset a pdfjs
   si ho nacte sam, hlavni vlakno zustava volne. */
async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  if (!workerReady) {
    /* Worker je staticky asset v rootu distu - build.mjs ho kopiruje z
       node_modules. esbuild nema vite ?url importy; bundle-only pristup
       dal workerSrc undefined a scan spadl jeste pred ctenim PDF. */
    pdfjs.GlobalWorkerOptions.workerSrc = "pdf.worker.min.mjs";
    workerReady = true;
  }
  return pdfjs;
}

/* Je soubor PDF? MIME nebo pripona - nektere browsery hlasi pdf jako
   application/octet-stream, pripona je spolehlivejsi signal. */
export function isPdfFile(file) {
  if (!file) return false;
  const mime = String(file.type || "").toLowerCase();
  if (mime === "application/pdf") return true;
  const name = String(file.name || "").toLowerCase();
  return name.endsWith(".pdf");
}

/* Vytahne text z prvnich stranek PDF. Faktury byvaji 1-2 stranky, limit 3
   kryje i dopisy s dodatkem; znaku capujeme pro token budget promptu.
   Vraci { text, pages } nebo haze Error("no-text") pro skenovane PDF
   bez textove vrstvy - ty se musi fotit jako obrazky. */
export async function extractPdfText(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const pdfjs = await loadPdfjs();
  /* pdfjs v6: destroy zije na loadingTask, ne na document - drivejsi
     doc.destroy() hodil TypeError a worker zustal viset. */
  const loadingTask = pdfjs.getDocument({ data: bytes });
  /* Await promise musi byt uvnitr try - corrupted/encrypted PDF zamitne
     a bez toho by finally nikdy nespustilo destroy (worker leak). */
  try {
    const doc = await loadingTask.promise;
    const pages = Math.min(doc.numPages, MAX_PAGES);
    const parts = [];
    for (let i = 1; i <= pages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      /* Items spojujeme mezerou - newline z pozic by zkopiroval layout,
         pro LLM je souvisly text s mezerami citelnejsi. */
      const pageText = (content.items || [])
        .map((item) => (item && typeof item.str === "string" ? item.str : ""))
        .filter(Boolean)
        .join(" ");
      parts.push(pageText);
    }
    const text = parts.join("\n\n").replace(/\s+\n/g, "\n").trim().slice(0, MAX_CHARS);
    if (!text) {
      throw new Error("no-text");
    }
    return { text, pages };
  } finally {
    if (typeof loadingTask.destroy === "function") await loadingTask.destroy();
  }
}
