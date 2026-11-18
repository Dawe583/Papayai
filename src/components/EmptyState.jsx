/* D87 - prazdny stav. Vykresli jen predane props, nic nevymysli.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import React from "react";
import { Inbox } from "lucide-react";

/* Akce je volitelna. Ceka objekt { label, onClick }, zadna vymyslena data. */
export default function EmptyState({ title, detail, icon: Icon, action }) {
  /* Dekorativni ikona neni soucasti obsahu. Bez predane ikony je vychozi Inbox. */
  const Ikona = Icon || Inbox;

  return (
    <div className="app-empty" role="status">
      <Ikona size={32} aria-hidden="true" />
      {title ? <h3 className="app-empty-title">{title}</h3> : null}
      {detail ? <p className="app-empty-detail">{detail}</p> : null}
      {action ? (
        <button type="button" className="app-nav-btn" onClick={action.onClick}>
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
