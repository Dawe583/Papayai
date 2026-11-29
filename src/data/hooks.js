/* D87 - sdilene React hooks. Debounce je jediny zivy hook, puvodni polling,
   stabilni callback a local state nikdo nepouzival a byly odstraneny. */
import { useEffect, useState } from "react";

/* Zpozuje promenou o delay ms - hodne se hodi pro hledaci pole. */
export function useDebounced(value, delay = 200) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
