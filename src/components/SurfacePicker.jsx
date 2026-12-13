import { Check, Diamond, Layers, MoonStar, PanelsTopLeft, Waves } from "lucide-react";
import { SURFACE_OPTIONS } from "../themeData";

export const SURFACE_ICONS = {
  skeuo: Layers, glass: Waves, matte: PanelsTopLeft, oled: MoonStar, prism: Diamond,
};

/* Vzorky kreslime tokeny aktivni palety, nikoli screenshotem jedineho motivu. */
export default function SurfacePicker({ value, onSelect }) {
  return (
    <div className="studio__block">
      <div className="studio__label-row">
        <span className="studio__label">Surface material</span>
        <span className="studio__hint">Search for a material to switch from any screen</span>
      </div>
      <div className="material-picker" role="group" aria-label="Surface material">
        {SURFACE_OPTIONS.map(({ id, label, hint }) => {
          const Icon = SURFACE_ICONS[id];
          const selected = value === id;
          return (
            <button type="button" key={id} className="material-option" data-material={id}
              onClick={() => onSelect(id)} aria-pressed={selected} aria-label={label}
              aria-describedby={`material-hint-${id}`}>
              <span className="material-sample" aria-hidden="true"><Icon size={21} /></span>
              <span className="material-copy">
                <strong>{label}</strong>
                <span className="studio__hint" id={`material-hint-${id}`}>{hint}</span>
              </span>
              {selected ? <Check className="material-check" size={16} strokeWidth={2.6} aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
