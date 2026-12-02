/* D88 - market store: watchlist a cenové alerty, uloženo v localStorage. */
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { checkAlerts, validateAlert } from "../data/alerts";
import { useStore } from "./store";
import { readMarketState, updateMarketState } from "./marketStorage";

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
    const tx = (prev) => {
      const exists = prev.watchlist.includes(id);
      return {
        ...prev,
        watchlist: exists
          ? prev.watchlist.filter((item) => item !== id)
          : [...prev.watchlist, id],
      };
    };
    setState((prev) => tx(prev));
    updateMarketState(tx, userId);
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
    const tx = (prev) => ({ ...prev, alerts: [alert, ...prev.alerts] });
    setState((prev) => tx(prev));
    updateMarketState(tx, userId);
    return alert;
  }, [userId]);

  /* Odebrání alertu podle id. */
  const removeAlert = useCallback((id) => {
    const tx = (prev) => ({ ...prev, alerts: prev.alerts.filter((item) => item.id !== id) });
    setState((prev) => tx(prev));
    updateMarketState(tx, userId);
  }, [userId]);

  /* Vyčištění všech už spuštěných alertů. Odstraňujeme jen záznamy
     s příznakem triggered přesně true, ostatní zůstávají nedotčeny. */
  const clearTriggered = useCallback(() => {
    const tx = (prev) => ({ ...prev, alerts: prev.alerts.filter((item) => item.triggered !== true) });
    setState((prev) => tx(prev));
    updateMarketState(tx, userId);
  }, [userId]);

  /* Synchronizace příznaku triggered podle aktuálních cen. Čistá logika
     checkAlerts vrací nové kopie, které sloučíme zpět do uložených alertů
     podle id. Nezměněný stav nezapisujeme, aby nedošlo ke zbytečnému renderu. */
  const syncAlerts = useCallback((prices) => {
    /* Transakce sdili setState i storage write - bez ni by plny snapshot
       pameti prepal cross-tab zmeny (vlna 37 audit). */
    const tx = (prev) => {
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
      return next;
    };
    setState((prev) => tx(prev));
    updateMarketState(tx, userId);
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
