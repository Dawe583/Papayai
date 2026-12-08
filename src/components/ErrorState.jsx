/* Chybovy stav. Zobrazi jen predane props, bez vlastni logiky.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */

/* Akce je volitelna. onRetry nebo action { label, onClick } ridi tlacitka. */
export default function ErrorState({
  title,
  message,
  onRetry,
  retryLabel = "Try again",
  action,
  compact = false,
}) {
  const className = compact ? "app-empty app-error app-empty--compact" : "app-empty app-error";

  return (
    <div className={className} role="alert">
      {title ? <h3 className="app-empty-title">{title}</h3> : null}
      {message ? <p className="app-empty-detail">{message}</p> : null}
      {onRetry ? (
        <button type="button" className="app-nav-btn" onClick={onRetry}>
          {retryLabel}
        </button>
      ) : null}
      {action ? (
        <button type="button" className="app-nav-btn" onClick={action.onClick}>
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
