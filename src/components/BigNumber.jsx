/* D87 - velke KPI cislo. Zobrazi jen skutecna data, nic nevymysli. */
/* Unslop treatment: numericke hodnoty se pri zmene animuji spring count-upem
   (motion/react). Reduced-motion a neciselne hodnoty zustavaji staticke. */
import { useCallback, useRef } from "react";
import AnimatedNumber from "./AnimatedNumber";

const intFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const decimalFmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/* Odstin karty podle metriky. */
const TONE_CLASS = {
  lime: "stat-card--lime",
  blue: "stat-card--lime",
  cyan: "stat-card--cyan",
  violet: "stat-card--violet",
  amber: "stat-card--amber",
};

/* Chybejici hodnota neni nula, ale informace "neni zaznamenano". */
function formatValue(value) {
  if (value === null || value === undefined) return "Not recorded";
  if (typeof value === "number" && !Number.isFinite(value)) return "Not recorded";
  if (typeof value === "number") {
    return new Intl.NumberFormat("en-US", { maximumFractionDigits: 20 }).format(value);
  }
  return String(value);
}

export default function BigNumber({
  value,
  label,
  hint,
  tone,
  icon: Icon,
  valueClassName = "",
}) {
  const display = formatValue(value);
  const toneClass = TONE_CLASS[tone] || "";
  const cardClass = ["stat-card", toneClass].filter(Boolean).join(" ");
  const valClass = ["stat-card__value app-big-number", valueClassName]
    .filter(Boolean)
    .join(" ");
  /* Dlouhe castky s nedelitelnou mezerou ('CZK 118,000') se v uzke KPI karte
     lamou uprostred cisla. Font proto plynule zmensujeme s delkou textu -
     do 7 znaku plna velikost, pak ubytek umerny previsu. */
  const shrink = display.length > 7 ? Math.max(0.55, 7 / display.length) : 1;
  const valStyle = shrink < 1 ? { fontSize: shrink + "em" } : undefined;
  const isInt = typeof value === "number" && Number.isInteger(value);
  const isIntRef = useRef(isInt);
  isIntRef.current = isInt;
  /* Celociselne pocty formatujeme bez desetin, aby count-up neproblikaval 2.99. */
  const formatAnimated = useCallback(
    (n) => (isIntRef.current ? intFmt.format(Math.round(n) || 0) : decimalFmt.format(n)),
    []
  );
  return (
    <div className={cardClass}>
      <div className="stat-card__label app-label">
        {Icon ? (
          <>
            <Icon size={14} aria-hidden="true" />{" "}
          </>
        ) : null}
        {label}
      </div>
      <div className={valClass} style={valStyle}>
        {typeof value === "number" && Number.isFinite(value) ? (
          <AnimatedNumber value={value} format={formatAnimated} />
        ) : (
          display
        )}
      </div>
      {hint ? <div className="stat-card__hint">{hint}</div> : null}
    </div>
  );
}
