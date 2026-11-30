/* D88 - trzni hooky nad crypto.js. Od D112 data sdili jeden poller na druh
   dat (marketCache.js): osm primountovanych view uz nenasobi API traffic,
   posledni unmount polling zastavi. */
import { useCallback, useSyncExternalStore } from "react";
import { createKeyedCache, createResource } from "./marketCache.js";
import { fetchChart, fetchCrypto, fetchGlobal, fetchMarkets } from "./crypto.js";

/* Zdroje existuji na urovni modulu - jedna instance pro celou stranku. */
const marketsResource = createResource({ fetcher: () => fetchMarkets(), intervalMs: 60000 });
const globalResource = createResource({ fetcher: () => fetchGlobal(), intervalMs: 120000 });
/* Zakladni kurzy BTC/ETH/SOL pro Dashboard. Drive Dashboard volal fetchCrypto
   primo s vlastnim intervalem - paralelne k tomuto polleru, takze se
   simple/price posilal dvojnasob (produkcni QA 2026-11-30). */
const ratesResource = createResource({ fetcher: () => fetchCrypto(), intervalMs: 60000 });

const chartCache = createKeyedCache((key) => {
  const [coinId, days] = key.split(":");
  return createResource({
    fetcher: () => fetchChart(coinId, Number(days)),
    intervalMs: 0,
  });
});

/* Pripojeni komponenty ke sdilenemu zdroji. enabled=false odhlasi odebirani -
   tim se muze polling zastavit, kdyz ho nikdo nepotrebuje. */
function useResource(resource, enabled = true) {
  const subscribe = useCallback(
    (listener) => {
      if (!enabled) return () => {};
      return resource.subscribe(listener);
    },
    [resource, enabled]
  );
  const getSnapshot = useCallback(() => resource.snapshot(), [resource]);
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return state;
}

/* Seznam trhu, sdileny polling a rucni refresh. */
export function useMarkets(intervalMs = 60000, enabled = true) {
  const state = useResource(marketsResource, enabled);
  return {
    markets: state.data,
    loading: enabled ? state.loading : false,
    error: state.error,
    updatedAt: state.updatedAt,
    refresh: () => marketsResource.refresh(),
  };
}

/* Zakladni kurzy BTC/ETH/SOL sdilene pres jeden poller. */
export function useCryptoRates(enabled = true) {
  const state = useResource(ratesResource, enabled);
  return { rates: state.data, loading: enabled ? state.loading : false, error: state.error, refresh: () => ratesResource.refresh() };
}

/* Globalni statistiky trhu, pomalejsi sdileny interval. */
export function useGlobal(intervalMs = 120000) {
  const state = useResource(globalResource, true);
  return { global: state.data, loading: state.loading, error: state.error };
}

/* Historie grafu klicovana coin+days. Data zustavaji po relaci v cache,
   takze navrat na driv otevreny coin je okamzity. */
export function useChart(coinId, days = 7) {
  const key = coinId ? `${coinId}:${days}` : null;
  const resource = key ? chartCache.get(key) : null;
  const state = useResource(resource || noopResource, !!coinId);
  if (!coinId) return { chart: null, loading: false, error: null };
  return { chart: state.data, loading: state.loading, error: state.error };
}

/* Prazdny zdroj pro neexistujici coinId - nikdy nespusti dotaz. */
const noopResource = createResource({ fetcher: () => Promise.resolve(null), intervalMs: 0 });
