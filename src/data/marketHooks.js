/* D88 - trzni hooky nad crypto.js: polling s cistenim a respektem k document.hidden. */
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchChart, fetchCrypto, fetchGlobal, fetchMarkets } from "./crypto.js";

/* Spolecny polling: dotaz hned pri mountu a pak kazdy intervalMs.
   Skryty dokument tick preskoci. alive brani setState po unmountu,
   clearInterval zastavuje casovac. intervalMs=0 znamena jednorazovy dotaz
   pri zmene fetcheru (pouzito u grafu). refresh spousti dotaz rucne. */
function usePolledFetch(fetcher, intervalMs = 60000, enabled = true) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);
  const aliveRef = useRef(false);

  const run = useCallback(async () => {
    if (!aliveRef.current) return;
    setLoading(true);
    try {
      const value = await fetcher();
      if (!aliveRef.current) return;
      setData(value);
      setError(null);
    } catch (err) {
      if (aliveRef.current) setError(err instanceof Error ? err : new Error(String(err)));
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, [fetcher]);

  const refresh = useCallback(() => {
    run();
  }, [run]);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return undefined;
    }
    aliveRef.current = true;
    const tick = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      run();
    };
    tick();
    const id = intervalMs > 0 ? window.setInterval(tick, intervalMs) : null;
    return () => {
      aliveRef.current = false;
      if (id !== null) window.clearInterval(id);
    };
  }, [enabled, intervalMs, run]);

  return { data, loading, error, refresh };
}

/* Seznam trhu, volitelne zapnuty polling a rucni refresh. */
export function useMarkets(intervalMs = 60000, enabled = true) {
  const fetcher = useCallback(() => fetchMarkets(), []);
  const { data, loading, error, refresh } = usePolledFetch(fetcher, intervalMs, enabled);
  return { markets: data, loading, error, refresh };
}

/* Globalni statistiky trhu, pomalejsi interval. */
export function useGlobal(intervalMs = 120000) {
  const fetcher = useCallback(() => fetchGlobal(), []);
  const { data, loading, error } = usePolledFetch(fetcher, intervalMs);
  return { global: data, loading, error };
}

/* Historie grafu, znovu dotaz pri zmene coinId nebo days, bez intervalu. */
export function useChart(coinId, days = 7) {
  const fetcher = useCallback(() => {
    if (!coinId) return Promise.resolve(null);
    return fetchChart(coinId, days);
  }, [coinId, days]);
  const { data, loading, error } = usePolledFetch(fetcher, 0);
  return { chart: data, loading, error };
}

/* Kurzy pro Dashboard, stejna data jako fetchCrypto, s rucnim refresh. */
export function useRates(intervalMs = 60000) {
  const fetcher = useCallback(() => fetchCrypto(), []);
  const { data, loading, error, refresh } = usePolledFetch(fetcher, intervalMs);
  return { coins: data, loading, error, refresh };
}
