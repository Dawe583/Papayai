/* D88 - market store: watchlist a cenové alerty, uloženo v localStorage. */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { checkAlerts, validateAlert } from "../data/alerts";
import { useStore } from "./store";
import { MARKET_STORAGE_KEY, readMarketState, updateMarketState } from "./marketStorage";
import { accountStorageKey } from "./storageScope";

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
  useEffect(() => {
    const key = accountStorageKey(MARKET_STORAGE_KEY, userId);
    const reload = (event) => {
      if (event.key == null || event.key === key) setState(readMarketState(userId));
    };
    window.addEventListener("storage", reload);
    return () => window.removeEventListener("storage", reload);
  }, [userId]);

  /* Pri nedostupnem ulozisti zustanou zmeny v pameti. Jinak zobrazime
     skutecny vysledek zapisu vcetne zmen z druheho panelu. */
  const apply = useCallback((tx) => {
    setState(updateMarketState(tx, userId) ?? tx);
  }, [userId]);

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
    apply(tx);
  }, [apply]);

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
    apply(tx);
    return alert;
  }, [apply]);

  /* Odebrání alertu podle id. */
  const removeAlert = useCallback((id) => {
    const tx = (prev) => ({ ...prev, alerts: prev.alerts.filter((item) => item.id !== id) });
    apply(tx);
  }, [apply]);

  /* Vyčištění všech už spuštěných alertů. Odstraňujeme jen záznamy
     s příznakem triggered přesně true, ostatní zůstávají nedotčeny. */
  const clearTriggered = useCallback(() => {
    const tx = (prev) => ({ ...prev, alerts: prev.alerts.filter((item) => item.triggered !== true) });
    apply(tx);
  }, [apply]);

  /* Synchronizace příznaku triggered podle aktuálních cen. Čistá logika
     checkAlerts vrací nové kopie, které sloučíme zpět do uložených alertů
     podle id. Nezměněný stav nezapisujeme, aby nedošlo ke zbytečnému renderu. */
  const syncAlerts = useCallback((prices) => {
    const tx = (prev) => {
      const { triggered } = checkAlerts(prev.alerts, prices);
      if (!triggered.length) return prev;
      const podleId = new Map();
      for (const alert of triggered) {
        if (alert && alert.id !== undefined && alert.id !== null) {
          podleId.set(alert.id, alert);
        }
      }
      const nextAlerts = prev.alerts.map((alert) => podleId.get(alert.id) || alert);
      const changed = nextAlerts.some((alert, i) => alert !== prev.alerts[i]);
      if (!changed) return prev;
      return { ...prev, alerts: nextAlerts };
    };
    apply(tx);
  }, [apply]);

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
