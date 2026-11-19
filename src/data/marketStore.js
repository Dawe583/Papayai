/* D88 - market store: watchlist a cenové alerty, uloženo v localStorage. */
import React, { createContext, useContext, useState } from "react";

const MarketContext = createContext(null);

/* Počáteční stav je prázdný. Žádná předvyplněná data. */
const EMPTY = {
  watchlist: [],
  alerts: [],
};

const STORAGE_KEY = "papayai-market-v1";

/* Čtení stavu z localStorage. Try/catch kryje private mode, kde je
   localStorage nedostupný - pak zůstává stav jen v paměti. */
function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const data = JSON.parse(raw);
    return {
      watchlist: Array.isArray(data.watchlist) ? data.watchlist : [],
      alerts: Array.isArray(data.alerts) ? data.alerts : [],
    };
  } catch {
    return EMPTY;
  }
}

/* Zápis stavu do localStorage. Chyba v private mode se ignoruje. */
function writeState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* private mode - jen v paměti */
  }
}

export function MarketProvider({ children }) {
  const [state, setState] = useState(readState);

  /* Přidání nebo odebrání mince z watchlistu podle jejího id. */
  const toggleWatch = (id) => {
    if (id === undefined || id === null) return;
    setState((prev) => {
      const exists = prev.watchlist.includes(id);
      const next = {
        ...prev,
        watchlist: exists
          ? prev.watchlist.filter((item) => item !== id)
          : [...prev.watchlist, id],
      };
      writeState(next);
      return next;
    });
  };

  /* Nový alert. Směr above nebo below, cílová cena, čas vzniku
     a příznak triggered. Neplatná hodnota směru se považuje za above. */
  const addAlert = ({ coinId, symbol, direction, target } = {}) => {
    if (!coinId || !symbol) return null;
    const alert = {
      id: "alert-" + Date.now() + "-" + Math.random().toString(36).slice(2, 8),
      coinId,
      symbol,
      direction: direction === "below" ? "below" : "above",
      target: Number(target),
      created: new Date().toISOString(),
      triggered: false,
    };
    setState((prev) => {
      const next = { ...prev, alerts: [alert, ...prev.alerts] };
      writeState(next);
      return next;
    });
    return alert;
  };

  /* Odebrání alertu podle id. */
  const removeAlert = (id) => {
    setState((prev) => {
      const next = { ...prev, alerts: prev.alerts.filter((item) => item.id !== id) };
      writeState(next);
      return next;
    });
  };

  /* Vyčištění všech už spuštěných alertů. */
  const clearTriggered = () => {
    setState((prev) => {
      const next = { ...prev, alerts: prev.alerts.filter((item) => !item.triggered) };
      writeState(next);
      return next;
    });
  };

  const value = {
    watchlist: state.watchlist,
    alerts: state.alerts,
    toggleWatch,
    addAlert,
    removeAlert,
    clearTriggered,
  };

  return <MarketContext.Provider value={value}>{children}</MarketContext.Provider>;
}

export function useMarket() {
  const ctx = useContext(MarketContext);
  if (!ctx) throw new Error("useMarket outside MarketProvider");
  return ctx;
}
