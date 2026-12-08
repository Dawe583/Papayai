/* Unslop treatment 2026-12-03 - animovane cislo (count-up). Spring pres
   motion/react, formatovani delegovane na predany formatter. Neanimuje,
   kdyz uzivatel preferuje reduced motion nebo kdyz hodnota neni cislo.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useEffect, useState } from "react";
import { useMotionValue, useReducedMotion, useSpring } from "motion/react";

export default function AnimatedNumber({
  value,
  format = (n) => String(Math.round(n)),
  className = "",
  style,
  springConfig = { stiffness: 90, damping: 22 },
}) {
  const numeric = typeof value === "number" && Number.isFinite(value);
  const reduced = useReducedMotion();
  const mv = useMotionValue(numeric ? value : 0);
  const spring = useSpring(mv, springConfig);
  const [display, setDisplay] = useState(() => (numeric ? format(value) : ""));

  useEffect(() => {
    if (!numeric) {
      setDisplay("");
      return undefined;
    }
    if (reduced) {
      setDisplay(format(value));
      return undefined;
    }
    mv.set(value);
    return undefined;
    // format je stabilni formatter z volajiciho; spring/mv instance jsou stabilni
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, numeric, reduced]);

  useEffect(() => {
    if (!numeric || reduced) return undefined;
    /* Spring startuje na aktualni hodnote (useMotionValue init), takze prvni
       render nebezi z nuly. Animace se spusti az pri zmene value. */
    const unsub = spring.on("change", (latest) => {
      setDisplay(format(latest));
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [numeric, reduced]);

  if (!numeric) return null;
  return (
    <span className={className} style={style}>
      {display}
    </span>
  );
}
