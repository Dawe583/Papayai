/* D112 - sdilena poller cache pro trzni data. Drive kazdy consumer hooku
   useMarkets/useGlobal zakladal vlastni interval, takze 8-9 primountovanych
   view nasobilo API traffic (review markets medium). Tady zdroj existuje
   jednou na druh dat, odberatele se jen prihlasuji: prvni odber spusti
   polling, posledni odhlaseni ho zastavi. Zamerne neni React - logika je
   testovatelna v Node s vlozenymi casovaci.
   Komentare cesky bez diakritiky. */

/* Jeden sdileny zdroj: fetcher, interval, stav a mnozina posluchacu.
   Parametry casovace a detekce pozadi jsou volitelne, aby slo o cisty
   dependency injection - produkce pouziva window/document, testy vlastni.
   Inflight slib zabrani prekryvajicim se tickum, kdyz je fetcher pomalejsi
   nez interval (stejna chyba, jaka byla u mrtveho usePolling). */
export function createResource({ fetcher, intervalMs = 60000, setIntervalFn, clearIntervalFn, isHidden } = {}) {
  if (typeof fetcher !== "function") throw new TypeError("createResource needs a fetcher");
  const iv = setIntervalFn || ((fn, ms) => window.setInterval(fn, ms));
  const cv = clearIntervalFn || ((id) => window.clearInterval(id));
  const hidden = isHidden || (() => typeof document !== "undefined" && document.hidden);

  /* Immutable snapshot objekt - meni identitu jen pri zmene dat, coz je
     kontrakt useSyncExternalStore.getSnapshot. */
  let state = { data: null, error: null, loading: false };
  const listeners = new Set();
  let timer = null;
  let inflight = null;

  function patch(part) {
    state = { ...state, ...part };
    for (const listener of listeners) listener();
  }

  /* Jeden tick: preskoci skryty dokument i bezici fetch. Vraci slib,
     aby testy i rucni refresh mohly pockat na dokonceni. */
  function tick() {
    if (hidden()) return Promise.resolve();
    if (inflight) return inflight;
    patch({ loading: true });
    inflight = (async () => {
      try {
        const value = await fetcher();
        patch({ data: value, error: null, loading: false });
      } catch (err) {
        patch({ error: err instanceof Error ? err : new Error(String(err)), loading: false });
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  }

  function start() {
    tick();
    if (intervalMs > 0 && timer === null) timer = iv(tick, intervalMs);
  }

  function stop() {
    if (timer !== null) {
      cv(timer);
      timer = null;
    }
  }

  /* Prihlaseni odberatele. Prvni posluchac spusti okamzity dotaz a interval,
     posledni odhlaseni casovac zastavi. Data zustavaji v cache - po opetovnem
     primountovani je ui ukaze hned a tick je vzapeti obnovi. */
  function subscribe(listener) {
    if (typeof listener !== "function") throw new TypeError("subscribe needs a listener");
    listeners.add(listener);
    if (listeners.size === 1) start();
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0) stop();
    };
  }

  function snapshot() {
    return state;
  }

  return { subscribe, snapshot, refresh: tick };
}

/* Cache grafu klicovana coin+days. Odpoved zustava po relaci, takze navrat
   na driv otevreny coin je okamzity a nikdy se nezobrazi graf jine mince,
   nez jaka je vybrana (puvodni useChart bug s prepisovanim stavu). */
export function createKeyedCache(factory) {
  const entries = new Map();
  return {
    get(key) {
      if (!entries.has(key)) entries.set(key, factory(key));
      return entries.get(key);
    },
    size() {
      return entries.size;
    },
  };
}
