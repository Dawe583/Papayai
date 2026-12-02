/* Chybovy denik mimo store: error boundary ho zapisuje primo do localStorage,
   protoze pad muze pochazet z cehokoliv vcetne datove vrstvy. Ring buffer
   poslednich 10 zaznamu - diagnostika pro bug reporty, zadna telemetrie,
   data zustavaji lokalne v prohlizeci uzivatele. */
const KEY = "papayai-errorlog-v1";
const MAX = 10;

export function logBoundaryError(error, context = {}) {
  try {
    const list = readErrorLog();
    const entry = {
      at: new Date().toISOString(),
      message: error && error.message ? String(error.message).slice(0, 300) : "unknown",
      stack: error && error.stack ? String(error.stack).slice(0, 900) : null,
      view: typeof window !== "undefined" ? window.location.hash || "#" : null,
      boundary: context.boundary || "root",
    };
    list.unshift(entry);
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    } catch {
      /* quota/private mode - denik je best-effort, nikdy nesmi zhorsit pad */
    }
    /* Console zaznam zustava - v devtools je videt hned. */
    console.error("[papayai]", entry.boundary, "boundary:", entry.message);
  } catch {
    /* nikdy nehodit z error handlingu */
  }
}

export function readErrorLog() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/* Textova diagnostika ke zkopirovani do bug reportu. */
export function formatErrorReport() {
  const entries = readErrorLog();
  if (entries.length === 0) return "No errors recorded.";
  return entries
    .map((e) => "[" + e.at + "] " + e.boundary + " @ " + (e.view || "?") + ": " + e.message + (e.stack ? "\n" + e.stack.split("\n").slice(0, 4).join("\n") : ""))
    .join("\n\n");
}
