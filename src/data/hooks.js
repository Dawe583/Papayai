/* D87 - sdilene React hooks: polling, stabilni callback, debounce, localStorage. */
import { useCallback, useEffect, useRef, useState } from "react";

/* Periodicky vola fn hned pri mountu a pak kazdy intervalMs.
   Posledni navratova hodnota je k dispozici navratem; pri enabled=false
   se nic nespousti. Cisteni zastavuje interval a brani setState po unmountu. */
export function usePolling(fn, intervalMs = 60000, enabled = true) {
  const [last, setLast] = useState(null);
  const saved = useRef(fn);
  saved.current = fn;

  useEffect(() => {
    if (!enabled) return undefined;
    let alive = true;
    const tick = async () => {
      try {
        const value = await saved.current();
        if (alive) setLast(value);
      } catch {
        /* chyba dotazu - dalsi tick to zkusi znovu */
      }
    };
    tick();
    const id = window.setInterval(tick, intervalMs);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [enabled, intervalMs]);

  return last;
}

/* Vraci funkci se stabilni identitou, ktera vzdy zavola aktualni fn.
   Vyhneme se tak zbytecnym pre-renderum tam, kde se callback predava dal. */
export function useStableCallback(fn) {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback((...args) => ref.current(...args), []);
}

/* Zpozuje promenou o delay ms - hodne se hodi pro hledaci pole. */
export function useDebounced(value, delay = 200) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

function readStored(key, initial) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? initial : JSON.parse(raw);
  } catch {
    return initial;
  }
}

/* useState ulozeny v localStorage: cteni pri inicializaci, zapis pri zmene.
   Try/catch kryje private mode, kde je localStorage nedostupny. */
export function useLocalState(key, initial) {
  const [value, setValue] = useState(() => readStored(key, initial));
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* private mode - jen v pameti */
    }
  }, [key, value]);
  return [value, setValue];
}
