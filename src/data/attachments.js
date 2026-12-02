/* D106 doplneni - klasifikace priloh pro preview modal. Rozhoduje, jak
   AttachmentTray zobrazi prilohu: img, iframe (PDF), <pre> (text) nebo
   jen download link (ostatni). Jen ASCII, cista funkce bez zavislosti. */

/* Textove MIME typy a pripony, ktere zobrazujeme inline v <pre> elementu.
   Freelancer si casto uklada poznamky k vydajum jako .txt/.md. */
const TEXT_EXTENSIONS = ["txt", "md"];

function cleanMime(mime) {
  return String(mime || "").trim().toLowerCase().split(";")[0].trim();
}

function extensionOf(name) {
  const base = String(name || "").trim().toLowerCase();
  const dot = base.lastIndexOf(".");
  if (dot < 0 || dot === base.length - 1) return "";
  return base.slice(dot + 1);
}

/* Vrati jednu z: "image" | "pdf" | "text" | "other".
   MIME typ ma prednost pred priponou nazvu souboru; item.type podporujeme
   jako fallback pro zaznamy z pripadnych externich zdroju. */
export function attachmentPreviewKind(item) {
  if (!item || typeof item !== "object") return "other";
  const mime = cleanMime(item.mime || item.type);
  const ext = extensionOf(item.name);

  if (mime.startsWith("image/")) return "image";
  if (!mime && ["png", "jpg", "jpeg", "webp", "gif"].includes(ext)) return "image";

  if (mime === "application/pdf") return "pdf";
  if (!mime && ext === "pdf") return "pdf";

  if (mime === "text/plain" || mime === "text/markdown") return "text";
  if (TEXT_EXTENSIONS.includes(ext) && (mime === "" || mime === "application/octet-stream")) {
    return "text";
  }
  return "other";
}

/* True pro vsechny druhy, ktere umi modal zobrazit inline (ne jen download). */
export function isPreviewableAttachment(item) {
  return attachmentPreviewKind(item) !== "other";
}

/* Inline miniatury v seznamu priloh: true jen kdyz jde o obrazek A zaroven
   je binarni obsah uz v pameti (blob/data). Lazy zaznamy bez blobu vraci
   false, aby se kvuli kazde radce nespoustel fetch z DB. */
export function canInlinePreview(item) {
  if (!item || typeof item !== "object") return false;
  if (attachmentPreviewKind(item) !== "image") return false;
  return Boolean(item.blob || item.data);
}
