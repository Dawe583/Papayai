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
export function createResource({ fetcher, intervalMs = 60000, setIntervalFn, clearIntervalFn, isHidden, addVisibilityListener, persistKey } = {}) {
  if (typeof fetcher !== "function") throw new TypeError("createResource needs a fetcher");
  const iv = setIntervalFn || ((fn, ms) => window.setInterval(fn, ms));
  const cv = clearIntervalFn || ((id) => window.clearInterval(id));
  const hidden = isHidden || (() => typeof document !== "undefined" && document.hidden);
  /* Registrace posluchace visibilitychange. V produkci document, v testech
     injektovany - vraci funkci pro odhlaseni. */
  const listenVisibility =
    addVisibilityListener ||
    ((fn) => {
      if (typeof document === "undefined" || typeof document.addEventListener !== "function") {
        return () => {};
      }
      document.addEventListener("visibilitychange", fn);
      return () => document.removeEventListener("visibilitychange", fn);
    });

  /* Immutable snapshot objekt - meni identitu jen pri zmene dat, coz je
     kontrakt useSyncExternalStore.getSnapshot. */
  let state = { data: null, error: null, loading: false, updatedAt: null };
  /* Offline cold start (local-first PWA): posledni uspesna data se persistuji
     do localStorage a nactou hned pri bootu - portfolio tak offline ukazuje
     posledni zname ceny misto prazdneho erroru. Stalost je videt pres
     updatedAt, ktere views zobrazuji. Parse/write je obalen try/catch -
     korumpovany zaznam ani plna kvota nesmi shodit boot. Node testy bez
     localStorage hydrataci preskoci. */
  const storeKey = persistKey ? "papayai-marketcache:" + persistKey : null;
  if (storeKey && typeof localStorage !== "undefined") {
    try {
      const raw = localStorage.getItem(storeKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.data != null) {
          state = { data: parsed.data, error: null, loading: false, updatedAt: parsed.updatedAt || null };
        }
      }
    } catch {
      /* korumpovany zaznam se ignoruje, zdroj startuje cisty */
    }
  }
  const listeners = new Set();
  let timer = null;
  let inflight = null;
  let unlistenVisibility = null;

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
        if (failures !== 0) {
          failures = 0;
          restartTimer();
        }
        const now = Date.now();
        patch({ data: value, error: null, loading: false, updatedAt: now });
        if (storeKey && typeof localStorage !== "undefined") {
          try {
            localStorage.setItem(storeKey, JSON.stringify({ data: value, updatedAt: now }));
          } catch {
            /* plna kvota nesmi prerusit tick - data zustavaji v pameti */
          }
        }
      } catch (err) {
        failures += 1;
        restartTimer();
        patch({ error: err instanceof Error ? err : new Error(String(err)), loading: false });
      }
    })().finally(() => {
      inflight = null;
    });
    return inflight;
  }

  /* Adaptive backoff (polish 2026-11-30): pri opakovanem selhani (typicky
     CoinGecko rate limit 429 na free tieru) se interval postupne prodluzuje
     az na 8x zakladu. Bez backoffu poller mlatil do zdi kazdou minutu a
     drzel limit aktivni. Po prvnim uspechu se interval vrati na zaklad. */
  let failures = 0;

  function effectiveInterval() {
    if (failures === 0) return intervalMs;
    return Math.min(intervalMs * (2 ** failures), intervalMs * 8);
  }

  function restartTimer() {
    if (timer !== null) {
      cv(timer);
      timer = null;
    }
    if (listeners.size > 0 && intervalMs > 0) timer = iv(tick, effectiveInterval());
  }

  function start() {
    tick();
    if (intervalMs > 0 && timer === null) timer = iv(tick, effectiveInterval());
    /* Review low: ve skrytem tabu se ticky preskakuji, takze po navratu
       byvala data zastarala az do dalsiho intervalu. Zviditelneni tabu
       proto spusti okamzity refresh - tick sam ve skrytem stavu nic
       nedela, takze handler staci zavolat vzdy. Listener zije jen do
       posledniho odhlaseni, aby nesbiral data bez odberatele. */
    if (unlistenVisibility === null) unlistenVisibility = listenVisibility(() => tick());
  }

  function stop() {
    if (timer !== null) {
      cv(timer);
      timer = null;
    }
    if (unlistenVisibility !== null) {
      unlistenVisibility();
      unlistenVisibility = null;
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
