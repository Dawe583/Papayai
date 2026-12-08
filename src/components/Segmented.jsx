/* D87 - segmentovany ovladac. Vybere prave jednu z nabizenych moznosti.
   Vizual je jeden souvisly pasik s posuvnym aktivnim segmentem (iOS pattern),
   ne volna tlacitka vedle sebe. */
import { useId } from "react";
import { motion, useReducedMotion } from "motion/react";

/* Polozkou muze byt retezec nebo objekt { value, label }. */
function normalize(option) {
  if (option && typeof option === "object") {
    return { value: option.value, label: option.label ?? option.value };
  }
  return { value: option, label: option };
}

export default function Segmented({ options, value, onChange, label }) {
  const items = (options || []).map(normalize);
  const thumbId = "seg-" + useId();
  const reduced = useReducedMotion();

  return (
    <div
      role="group"
      aria-label={label}
      className="segmented"
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={String(item.value)}
            type="button"
            className={"segmented__item" + (active ? " segmented__item--active" : "")}
            aria-pressed={active}
            onClick={() => onChange(item.value)}
          >
            {active ? (
              <motion.span
                className="segmented__thumb"
                layoutId={thumbId}
                transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 460, damping: 36, mass: 1 }}
                aria-hidden="true"
              />
            ) : null}
            <span className="segmented__label">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
