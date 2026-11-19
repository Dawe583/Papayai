/* D99 - Appearance & Theme Studio: 6 palet, Dark/Light/System a 3 stylove osy.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useEffect, useMemo, useState } from "react";
import { Check, Monitor, Moon, Palette, RotateCcw, Sun } from "lucide-react";
import Card from "./Card";
import {
  CORNER_OPTIONS,
  DEFAULT_APPEARANCE,
  DENSITY_OPTIONS,
  FONT_OPTIONS,
  MODE_OPTIONS,
  PALETTES,
  SURFACE_OPTIONS,
  THEME_EVENT,
  applyAppearanceToDom,
  getPaletteDefinition,
  readAppearance,
  resetAppearance,
  resolveMode,
  writeAppearance,
} from "../themeData";

const MODE_ICONS = {
  dark: Moon,
  light: Sun,
  system: Monitor,
};

function isSameAppearance(a, b) {
  return (
    a.mode === b.mode &&
    a.palette === b.palette &&
    a.surface === b.surface &&
    a.corners === b.corners &&
    a.density === b.density &&
    a.font === b.font
  );
}

export default function AppearanceStudio({
  appearance: controlledAppearance,
  onChange,
  onReset,
}) {
  const [internalAppearance, setInternalAppearance] = useState(readAppearance);

  useEffect(() => {
    if (controlledAppearance) return undefined;
    const sync = () => setInternalAppearance(readAppearance());
    window.addEventListener(THEME_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(THEME_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [controlledAppearance]);

  const appearance = controlledAppearance || internalAppearance;
  const resolvedMode = resolveMode(appearance.mode);
  const activePalette = getPaletteDefinition(appearance.palette);
  const activeSurface =
    SURFACE_OPTIONS.find((item) => item.id === appearance.surface) ||
    SURFACE_OPTIONS[0];
  const activeCorners =
    CORNER_OPTIONS.find((item) => item.id === appearance.corners) ||
    CORNER_OPTIONS[0];
  const activeDensity =
    DENSITY_OPTIONS.find((item) => item.id === appearance.density) ||
    DENSITY_OPTIONS[0];
  const activeFont =
    FONT_OPTIONS.find((item) => item.id === appearance.font) ||
    FONT_OPTIONS[0];

  const isDefault = useMemo(
    () => isSameAppearance(appearance, DEFAULT_APPEARANCE),
    [appearance]
  );

  function updateField(patch) {
    if (typeof onChange === "function") {
      onChange(patch);
      return;
    }
    const next = writeAppearance(patch);
    setInternalAppearance(next);
    applyAppearanceToDom(next);
  }

  function handleReset() {
    if (typeof onReset === "function") {
      onReset();
      return;
    }
    const next = resetAppearance();
    setInternalAppearance(next);
    applyAppearanceToDom(next);
  }

  const modeLabel = resolvedMode === "light" ? "Light" : "Dark";
  const summaryText = `${activePalette.name} - ${modeLabel} - ${activeSurface.label} - ${activeFont.label}`;

  return (
    <section className="app-section" style={{ marginTop: 0 }} aria-labelledby="appearance-studio-heading">
      <div className="app-section-head">
        <h2 id="appearance-studio-heading">
          <Palette size={20} aria-hidden="true" /> Appearance &amp; Theme Studio
        </h2>
        <span className="studio__summary-pill" aria-live="polite">
          {summaryText}
        </span>
      </div>

      <Card>
        <div className="studio">
          <div className="studio__block">
            <div className="studio__label-row">
              <span className="studio__label">Color mode</span>
              <span className="studio__hint">
                {appearance.mode === "system"
                  ? `Following OS (${modeLabel})`
                  : `${modeLabel} mode locked`}
              </span>
            </div>
            <div
              className="studio-seg studio-seg--mode"
              role="group"
              aria-label="Color mode"
            >
              {MODE_OPTIONS.map(({ id, label }) => {
                const Icon = MODE_ICONS[id];
                const active = appearance.mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    className="studio-seg__btn"
                    aria-pressed={active}
                    onClick={() => updateField({ mode: id })}
                  >
                    <Icon size={15} aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="studio__block">
            <div className="studio__label-row">
              <span className="studio__label">Curated palettes</span>
              <span className="studio__hint">6 tuned dark &amp; light themes</span>
            </div>
            <div
              className="studio-palettes"
              role="group"
              aria-label="Color palettes"
            >
              {PALETTES.map((pal) => {
                const active = appearance.palette === pal.id;
                const preview = pal[resolvedMode];
                const previewBg =
                  appearance.surface === "oled" && resolvedMode === "dark"
                    ? "#000000"
                    : preview.bg;
                return (
                  <button
                    key={pal.id}
                    type="button"
                    className="studio-palette-card"
                    aria-pressed={active}
                    onClick={() => updateField({ palette: pal.id })}
                  >
                    <div
                      className="studio-palette-card__preview"
                      style={{
                        background: previewBg,
                        borderColor: preview.borderStrong,
                      }}
                      aria-hidden="true"
                    >
                      <span className="studio-palette-card__dots">
                        <span
                          className="studio-palette-card__dot studio-palette-card__dot--primary"
                          style={{ background: preview.accent }}
                        />
                        <span
                          className="studio-palette-card__dot"
                          style={{ background: preview.accent2 }}
                        />
                        <span
                          className="studio-palette-card__dot"
                          style={{ background: preview.violet }}
                        />
                      </span>
                      <span
                        className="studio-palette-card__mini-pill"
                        style={{
                          background: preview.surface2,
                          color: preview.text,
                        }}
                      >
                        Aa
                      </span>
                    </div>

                    <div className="studio-palette-card__meta">
                      <span className="studio-palette-card__text">
                        <span className="studio-palette-card__name">{pal.name}</span>
                        <span className="studio-palette-card__sub">{pal.subtitle}</span>
                      </span>
                      {active ? (
                        <span className="studio-palette-card__check" aria-hidden="true">
                          <Check size={13} strokeWidth={2.8} />
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="studio-axes">
            <div className="studio__block">
              <div className="studio__label-row">
                <span className="studio__label">Surface material</span>
              </div>
              <div
                className="studio-seg"
                role="group"
                aria-label="Surface material"
              >
                {SURFACE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="studio-seg__btn"
                    aria-pressed={appearance.surface === opt.id}
                    onClick={() => updateField({ surface: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="studio__hint">{activeSurface.hint}</span>
            </div>

            <div className="studio__block">
              <div className="studio__label-row">
                <span className="studio__label">Corner geometry</span>
              </div>
              <div
                className="studio-seg"
                role="group"
                aria-label="Corner geometry"
              >
                {CORNER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="studio-seg__btn"
                    aria-pressed={appearance.corners === opt.id}
                    onClick={() => updateField({ corners: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="studio__hint">{activeCorners.hint}</span>
            </div>

            <div className="studio__block">
              <div className="studio__label-row">
                <span className="studio__label">Layout density</span>
              </div>
              <div
                className="studio-seg studio-seg--2"
                role="group"
                aria-label="Layout density"
              >
                {DENSITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="studio-seg__btn"
                    aria-pressed={appearance.density === opt.id}
                    onClick={() => updateField({ density: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="studio__hint">{activeDensity.hint}</span>
            </div>

            <div className="studio__block">
              <div className="studio__label-row">
                <span className="studio__label">Typography preset</span>
              </div>
              <div
                className="studio-seg"
                role="group"
                aria-label="Typography preset"
              >
                {FONT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="studio-seg__btn"
                    aria-pressed={appearance.font === opt.id}
                    onClick={() => updateField({ font: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="studio__hint">{activeFont.hint}</span>
            </div>
          </div>

          <div className="studio__footer">
            <div className="studio__preview-bar" aria-label="Active ring and accent preview">
              <span className="studio__ring-swatch" style={{ background: "var(--ring-1)" }} />
              <span className="studio__ring-swatch" style={{ background: "var(--ring-2)" }} />
              <span className="studio__ring-swatch" style={{ background: "var(--ring-3)" }} />
              <span className="studio__hint">
                Live tokens synced to UI, MUI &amp; iOS status bar
              </span>
            </div>

            <button
              type="button"
              className="studio__reset-btn"
              onClick={handleReset}
              disabled={isDefault}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset to Cupertino default</span>
            </button>
          </div>
        </div>
      </Card>
    </section>
  );
}
