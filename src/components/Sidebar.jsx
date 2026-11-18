/* D87 - boční panel oddělený z App.jsx. Jen vykreslení, žádná logika. */
import React from "react";

/* Jedno tlačítko navigace. Aktivní položka dostane aria-current="page". */
function renderTab({ key, title, icon: Icon }, route, onGo) {
  return (
    <button
      key={key}
      type="button"
      className="app-nav-btn"
      aria-current={route === key ? "page" : undefined}
      onClick={() => onGo(key)}
    >
      <Icon size={20} aria-hidden="true" />
      {title}
    </button>
  );
}

export default function Sidebar({ route, onGo, tabs }) {
  return (
    <nav className="app-sidebar" aria-label="Main navigation">
      <div className="app-brand">Papayai</div>
      {tabs.map((tab) => renderTab(tab, route, onGo))}
    </nav>
  );
}
