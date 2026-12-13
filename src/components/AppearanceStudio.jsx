/* D99 - Appearance & Theme Studio: 6 palet, Dark/Light/System a 3 stylove osy.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useEffect, useMemo, useState } from "react";
import { Check, LayoutGrid, Monitor, Moon, Palette, RotateCcw, Sun } from "lucide-react";
import Card from "./Card";
import { SCREEN_ICONS } from "./screenIcons";
import SurfacePicker from "./SurfacePicker";
import RadioChoiceGroup from "./ui/RadioChoiceGroup";
import {
  DOCK_EVENT,
  DOCK_KEY,
  DOCK_SCREENS,
  getDockScreenMeta,
  isDefaultDock,
  readDock,
  resetDock,
  setDockSlot,
  writeDock,
} from "../data/dock";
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
  const [dockKeys, setDockKeys] = useState(readDock);
  const [activeDockSlot, setActiveDockSlot] = useState(0);

  useEffect(() => {
    const syncDock = () => setDockKeys(readDock());
    const onDockStorage = (event) => {
      if (!event || event.key === DOCK_KEY) syncDock();
    };
    window.addEventListener(DOCK_EVENT, syncDock);
    window.addEventListener("storage", onDockStorage);
    return () => {
      window.removeEventListener(DOCK_EVENT, syncDock);
      window.removeEventListener("storage", onDockStorage);
    };
  }, []);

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

  function handleSelectDockScreen(screenKey) {
    const next = writeDock(setDockSlot(dockKeys, activeDockSlot, screenKey));
    setDockKeys(next);
    setActiveDockSlot((prev) => (prev + 1) % 4);
  }

  function handleResetDock() {
    const next = resetDock();
    setDockKeys(next);
    setActiveDockSlot(0);
  }

  const dockIsDefault = useMemo(() => isDefaultDock(dockKeys), [dockKeys]);

  const modeLabel = resolvedMode === "light" ? "Light" : "Dark";
  const summaryText = `${activePalette.name} - ${modeLabel} - ${activeSurface.label} - ${activeFont.label}`;

  return (
    <section className="app-section mt-0" aria-labelledby="appearance-studio-heading">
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
            <RadioChoiceGroup
              className="studio-seg studio-seg--mode"
              label="Color mode"
              options={MODE_OPTIONS}
              value={appearance.mode}
              onChange={(mode) => updateField({ mode })}
              itemClassName="studio-seg__btn"
              renderItem={({ id, label }) => {
                const Icon = MODE_ICONS[id];
                return (
                  <>
                    <Icon size={15} aria-hidden="true" />
                    <span>{label}</span>
                  </>
                );
              }}
            />
          </div>

          <div className="studio__block">
            <div className="studio__label-row">
              <span className="studio__label">Curated palettes</span>
              <span className="studio__hint">6 tuned dark &amp; light themes</span>
            </div>
            <RadioChoiceGroup
              className="studio-palettes"
              label="Color palettes"
              options={PALETTES}
              value={appearance.palette}
              onChange={(palette) => updateField({ palette })}
              itemClassName="studio-palette-card"
              renderItem={(pal, active) => {
                const preview = pal[resolvedMode];
                const previewBg =
                  appearance.surface === "oled" && resolvedMode === "dark"
                    ? "#000000"
                    : preview.bg;
                return (
                  <>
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
                  </>
                );
              }}
            />
          </div>

          <SurfacePicker value={appearance.surface} onSelect={(surface) => updateField({ surface })} />

          <div className="studio-axes">
            <div className="studio__block">
              <div className="studio__label-row">
                <span className="studio__label">Corner geometry</span>
              </div>
              <RadioChoiceGroup
                className="studio-seg"
                label="Corner geometry"
                options={CORNER_OPTIONS}
                value={appearance.corners}
                onChange={(corners) => updateField({ corners })}
                itemClassName="studio-seg__btn"
                renderItem={(opt) => opt.label}
              />
              <span className="studio__hint">{activeCorners.hint}</span>
            </div>

            <div className="studio__block">
              <div className="studio__label-row">
                <span className="studio__label">Layout density</span>
              </div>
              <RadioChoiceGroup
                className="studio-seg studio-seg--2"
                label="Layout density"
                options={DENSITY_OPTIONS}
                value={appearance.density}
                onChange={(density) => updateField({ density })}
                itemClassName="studio-seg__btn"
                renderItem={(opt) => opt.label}
              />
              <span className="studio__hint">{activeDensity.hint}</span>
            </div>

            <div className="studio__block">
              <div className="studio__label-row">
                <span className="studio__label">Typography preset</span>
              </div>
              <RadioChoiceGroup
                className="studio-seg"
                label="Typography preset"
                options={FONT_OPTIONS}
                value={appearance.font}
                onChange={(font) => updateField({ font })}
                itemClassName="studio-seg__btn"
                renderItem={(opt) => opt.label}
              />
              <span className="studio__hint">{activeFont.hint}</span>
            </div>
          </div>

          <div className="studio__block">
            <div className="studio__label-row">
              <span className="studio__label">Mobile bottom dock</span>
              <span className="studio__hint">
                Select a slot, then pick any 4 screens around Menu
              </span>
            </div>

            <div className="dock-preview" role="group" aria-label="Dock slots around Menu">
              {dockKeys.map((key, idx) => {
                const meta = getDockScreenMeta(key);
                const Icon = SCREEN_ICONS[key];
                const active = activeDockSlot === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    className={"dock-slot" + (active ? " is-editing" : "")}
                    aria-label={"Slot " + (idx + 1) + ": " + meta.fullLabel}
                    aria-pressed={active}
                    onClick={() => setActiveDockSlot(idx)}
                  >
                    <Icon size={17} aria-hidden="true" />
                    <span className="dock-slot__label">{meta.label}</span>
                  </button>
                );
              })}
              <div className="dock-slot dock-slot--center" aria-hidden="true">
                <LayoutGrid size={17} />
                <span className="dock-slot__label">Menu</span>
              </div>
            </div>

            <div className="dock-picker-grid" role="group" aria-label="Available dock screens">
              {DOCK_SCREENS.map((screen) => {
                const slotIdx = dockKeys.indexOf(screen.key);
                const pinned = slotIdx !== -1;
                const Icon = SCREEN_ICONS[screen.key];
                return (
                  <button
                    key={screen.key}
                    type="button"
                    className="dock-screen-btn"
                    aria-pressed={pinned}
                    onClick={() => handleSelectDockScreen(screen.key)}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>{screen.fullLabel}</span>
                    {pinned ? (
                      <span className="dock-screen-btn__slot">{slotIdx + 1}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            {!dockIsDefault ? (
              <div>
                <button
                  type="button"
                  className="studio__reset-btn"
                  onClick={handleResetDock}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>Reset dock to default</span>
                </button>
              </div>
            ) : null}
          </div>

          <div className="studio__footer">
            <div className="studio__preview-bar" aria-label="Active ring and accent preview">
              <span className="studio__ring-swatch" style={{ background: "var(--ring-1)" }} />
              <span className="studio__ring-swatch" style={{ background: "var(--ring-2)" }} />
              <span className="studio__ring-swatch" style={{ background: "var(--ring-3)" }} />
              <span className="studio__hint">
                Changes are saved on this device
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
