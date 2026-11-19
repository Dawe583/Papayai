/* D88 - radek cenoveho alertu. Vykresli jen predane props, zadna vymyslena data.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { formatPrice } from "../data/format";

/* Smer alertu se sipkou. Neplatna hodnota se chova jako above,
   stejne jako v market store. Text nesou synonyma, barva je jen doplnek. */
function Direction({ value }) {
  const below = value === "below";
  const Icon = below ? ArrowDown : ArrowUp;
  const text = below ? "below" : "above";
  return (
    <span className="alert-row__direction">
      <Icon className="alert-row__direction-icon" size={14} aria-hidden="true" /> {text}
    </span>
  );
}

/* Jeden alert v seznamu: symbol, smer, cilova cena, stav a tlacitko odebrani.
   onRemove dostane alert.id, aby sedel na removeAlert(id) z market store. */
export default function AlertRow({ alert, onRemove }) {
  const data = alert || {};
  const triggered = Boolean(data.triggered);
  const statusText = triggered ? "Triggered" : "Active";
  const statusMod = triggered
    ? "alert-row__status--triggered"
    : "alert-row__status--active";

  return (
    <div className="alert-row">
      <span className="alert-row__symbol">{data.symbol}</span>
      <Direction value={data.direction} />
      <span className="alert-row__target">{formatPrice(data.target)}</span>
      <span className={"alert-row__status " + statusMod}>{statusText}</span>
      {triggered && data.triggeredPrice != null ? (
        <span className="alert-row__price">{formatPrice(data.triggeredPrice)}</span>
      ) : null}
      <button
        type="button"
        className="alert-row__remove"
        onClick={() => (onRemove ? onRemove(data.id) : undefined)}
        aria-label={"Remove alert for " + (data.symbol || "coin")}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}
