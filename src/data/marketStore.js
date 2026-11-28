/* D88 - market store: watchlist a cenové alerty, uloženo v localStorage. */
import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { checkAlerts, validateAlert } from "../data/alerts";
import { useStore } from "./store";
import { readMarketState, writeMarketState } from "./marketStorage";

const MarketContext = createContext(null);

export function MarketProvider({ children }) {
  const { user } = useStore();
  const userId = user?.id ?? null;
  const key = userId === null ? "guest" : "user:" + userId;
  return (
    <MarketStateProvider key={key} userId={userId}>
      {children}
    </MarketStateProvider>
  );
}

function MarketStateProvider({ children, userId }) {
  const [state, setState] = useState(() => readMarketState(userId));

  /* Přidání nebo odebrání mince z watchlistu podle jejího id. */
  const toggleWatch = useCallback((id) => {
    if (id === undefined || id === null) return;
    setState((prev) => {
      const exists = prev.watchlist.includes(id);
      const next = {
        ...prev,
        watchlist: exists
          ? prev.watchlist.filter((item) => item !== id)
          : [...prev.watchlist, id],
      };
      writeMarketState(next, userId);
      return next;
    });
  }, [userId]);

  /* Nový alert. Směr above nebo below, cílová cena, čas vzniku
     a příznak triggered. Neplatná hodnota směru se považuje za above. */
  const addAlert = useCallback(({ coinId, symbol, direction, target } = {}) => {
    if (!coinId || !symbol) return null;
    /* validateAlert nikdy nebezel: NaN/invalid target se ulozil a alert pak
       strilel nahodne (nebo nikdy) bez sanci na opravu (review views medium).
       Store je posledni obranna linie, ne jen formular. */
    const numericTarget = Number(target);
    const kontrola = validateAlert({ coinId, target: numericTarget, direction });
    if (!kontrola.ok) return null;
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
      writeMarketState(next, userId);
      return next;
    });
    return alert;
  }, [userId]);

  /* Odebrání alertu podle id. */
  const removeAlert = useCallback((id) => {
    setState((prev) => {
      const next = { ...prev, alerts: prev.alerts.filter((item) => item.id !== id) };
      writeMarketState(next, userId);
      return next;
    });
  }, [userId]);

  /* Vyčištění všech už spuštěných alertů. Odstraňujeme jen záznamy
     s příznakem triggered přesně true, ostatní zůstávají nedotčeny. */
  const clearTriggered = useCallback(() => {
    setState((prev) => {
      const next = { ...prev, alerts: prev.alerts.filter((item) => item.triggered !== true) };
      writeMarketState(next, userId);
      return next;
    });
  }, [userId]);

  /* Synchronizace příznaku triggered podle aktuálních cen. Čistá logika
     checkAlerts vrací nové kopie, které sloučíme zpět do uložených alertů
     podle id. Nezměněný stav nezapisujeme, aby nedošlo ke zbytečnému renderu. */
  const syncAlerts = useCallback((prices) => {
    setState((prev) => {
      const { triggered, active } = checkAlerts(prev.alerts, prices);
      const podleId = new Map();
      for (const alert of [...triggered, ...active]) {
        if (alert && alert.id !== undefined && alert.id !== null) {
          podleId.set(alert.id, alert);
        }
      }
      const nextAlerts = prev.alerts.map((alert) => podleId.get(alert.id) || alert);
      const changed = nextAlerts.some((alert, i) => alert !== prev.alerts[i]);
      if (!changed) return prev;
      const next = { ...prev, alerts: nextAlerts };
      writeMarketState(next, userId);
      return next;
    });
  }, [userId]);

  const value = useMemo(
    () => ({
      watchlist: state.watchlist,
      alerts: state.alerts,
      toggleWatch,
      addAlert,
      removeAlert,
      clearTriggered,
      syncAlerts,
    }),
    [state.watchlist, state.alerts, toggleWatch, addAlert, removeAlert, clearTriggered, syncAlerts]
  );

  return <MarketContext.Provider value={value}>{children}</MarketContext.Provider>;
}

export function useMarket() {
  const ctx = useContext(MarketContext);
  if (!ctx) throw new Error("useMarket outside MarketProvider");
  return ctx;
}
