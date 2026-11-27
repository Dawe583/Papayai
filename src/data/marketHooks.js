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

  /* Cancellation je per-effect-run token, ne sdileny boolean ref. Drivejsi
     aliveRef znovuzivil in-flight fetch predchoziho efektu, kdyz se fetcher
     zmenil (napr. prepnuti coinId): cleanup stareho efektu ho vypnul, novy
     efekt ho hned zapnul a zastarala odpoved prepsala cerstvou (issue #58). */
  const tokenRef = useRef({ alive: false });

  const run = useCallback(async () => {
    const token = tokenRef.current;
    if (!token.alive) return;
    setLoading(true);
    try {
      const value = await fetcher();
      if (tokenRef.current !== token || !token.alive) return;
      setData(value);
      setError(null);
    } catch (err) {
      if (tokenRef.current === token && token.alive) {
        setError(err instanceof Error ? err : new Error(String(err)));
      }
    } finally {
      if (tokenRef.current === token && token.alive) setLoading(false);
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
    const token = { alive: true };
    tokenRef.current = token;
    /* Fetcher se zmenil -> stara data reprezentuji jiny dotaz (jiny coin,
       jine obdobi) a nesmi zustat zobrazena do dokonceni noveho fetchu
       (issue #58 useChart). */
    setData(null);
    const tick = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      run();
    };
    tick();
    const id = intervalMs > 0 ? window.setInterval(tick, intervalMs) : null;
    return () => {
      token.alive = false;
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
