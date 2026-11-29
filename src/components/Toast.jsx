/* D87 - kratka zprava uzivateli. Zobrazi se jen tehdy, kdyz existuje zprava. */

/* Podporovane odstiny odpovidaji modifikatorum definovanym v app.css. */
const TONE_CLASS = {
  success: "app-toast--success",
  error: "app-toast--error",
};

export default function Toast({ message, tone }) {
  if (!message) return null;

  const toneClass = TONE_CLASS[tone] || "";
  const className = ["app-toast", toneClass].filter(Boolean).join(" ");

  /* Chyby oznami ctecka ihned (alert = assertive), bezne zpravy zustanou zdvoile polite. */
  const isError = tone === "error";
  return (
    <div className={className} role={isError ? "alert" : "status"} aria-live={isError ? "assertive" : "polite"}>
      {message}
    </div>
  );
}
