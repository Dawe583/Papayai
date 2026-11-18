/* D87 - segmentovany ovladac. Vybere prave jednu z nabizenych moznosti. */
import React from "react";

/* Polozkou muze byt retezec nebo objekt { value, label }. */
function normalize(option) {
  if (option && typeof option === "object") {
    return { value: option.value, label: option.label ?? option.value };
  }
  return { value: option, label: option };
}

export default function Segmented({ options, value, onChange, label }) {
  const items = (options || []).map(normalize);

  return (
    <div
      role="group"
      aria-label={label}
      style={{ display: "inline-flex", gap: "var(--s1)" }}
    >
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={String(item.value)}
            type="button"
            className="app-nav-btn"
            aria-pressed={active}
            onClick={() => onChange(item.value)}
            style={{
              width: "auto",
              justifyContent: "center",
              textAlign: "center",
              ...(active
                ? {
                    background: "var(--accent)",
                    color: "var(--accent-contrast)",
                  }
                : {}),
            }}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
