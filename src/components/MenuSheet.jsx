/* D99 - Mobilni Apple MenuSheet (Control Center / App Library styl).
   Ziva cisla ze store, okamzity filtr, Bento kategorie a rychly prepinac palety i rezimu.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Monitor, Moon, Search, Sun, X } from "lucide-react";
import { PALETTES, resolveMode, writeAppearance } from "../themeData";
import { lockScroll } from "../data/scrollLock";
import SyncStatus from "./SyncStatus";

const THEME_OPTIONS = [
  { key: "dark", label: "Dark", icon: Moon },
  { key: "light", label: "Light", icon: Sun },
  { key: "system", label: "System", icon: Monitor },
];

export default function MenuSheet({
  open,
  onClose,
  route,
  activeTitle,
  onGo,
  sections = [],
  counts = {},
  themeChoice = "dark",
  palette = "cupertino",
  onThemeChange,
  onPaletteChange,
  sync = null,
}) {
  const [query, setQuery] = useState("");
  const inputRef = useRef(null);
  const closeBtnRef = useRef(null);

  /* Pri zavreni vycistime hledany vyraz, aby pristi otevreni ukazalo cely prehled. */
  useEffect(() => {
    if (!open) {
      setQuery("");
      return undefined;
    }

    const releaseScroll = lockScroll();

    /* Na mysi/klavesnici ostime vyhledavani, na dotyku tlacitko zavreni bez klavesnice. */
    const finePointer =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(pointer: fine)").matches &&
      window.innerWidth >= 768;
    const target = finePointer ? inputRef.current : closeBtnRef.current;
    if (target && typeof target.focus === "function") {
      target.focus({ preventScroll: true });
    }

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      releaseScroll();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  const trimmed = query.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!trimmed) return sections;
    const out = [];
    for (const sec of sections) {
      const items = (sec.items || []).filter((item) => {
        const hay = (
          item.title +
          " " +
          (item.subtitle || "") +
          " " +
          sec.group +
          " " +
          item.key
        ).toLowerCase();
        return hay.includes(trimmed);
      });
      if (items.length > 0) {
        out.push({ ...sec, items });
      }
    }
    return out;
  }, [sections, trimmed]);

  const firstMatch = useMemo(() => {
    for (const sec of filteredSections) {
      if (sec.items && sec.items.length > 0) return sec.items[0];
    }
    return null;
  }, [filteredSections]);

  if (!open) return null;

  const activeJobs = Number.isFinite(counts.activeJobs) ? counts.activeJobs : 0;
  const openTasks = Number.isFinite(counts.openTasks) ? counts.openTasks : 0;
  const watchlistCount = Number.isFinite(counts.watchlist) ? counts.watchlist : 0;

  function navigate(targetKey) {
    onGo(targetKey);
    onClose();
  }

  function onSearchKeyDown(event) {
    if (event.key === "Enter" && trimmed && firstMatch) {
      event.preventDefault();
      navigate(firstMatch.key);
    }
  }

  function badgeValueFor(item) {
    if (!item.badgeKey) return null;
    const val = counts[item.badgeKey];
    return Number.isFinite(val) ? val : 0;
  }

  function applyTheme(choice) {
    if (typeof onThemeChange === "function") {
      onThemeChange(choice);
      return;
    }
    writeAppearance({ mode: choice });
  }

  function applyPalette(paletteId) {
    if (typeof onPaletteChange === "function") {
      onPaletteChange(paletteId);
      return;
    }
    writeAppearance({ palette: paletteId });
  }

  const resolvedMode = resolveMode(themeChoice);

  return (
    <>
      <div className="menu-scrim" onClick={onClose} aria-hidden="true" />
      <div
        id="papayai-menu-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
        className="menu-sheet"
      >
        <div className="menu-sheet__grabber-wrap" aria-hidden="true">
          <span className="menu-sheet__grabber" />
        </div>

        <div className="menu-sheet__header">
          <div className="menu-sheet__title-group">
            <h2 className="menu-sheet__title">Navigate</h2>
            {activeTitle ? (
              <span className="menu-sheet__active-pill">{activeTitle}</span>
            ) : null}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="menu-sheet__close"
            aria-label="Close menu"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="menu-sheet__search-wrap">
          <div className="menu-sheet__search">
            <Search size={16} className="menu-sheet__search-icon" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              className="menu-sheet__search-input"
              placeholder="Find screen or tool..."
              aria-label="Filter menu"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={onSearchKeyDown}
            />
            {query ? (
              <button
                type="button"
                className="menu-sheet__search-clear"
                aria-label="Clear filter"
                onClick={() => setQuery("")}
              >
                <X size={13} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>

        <div className="menu-sheet__body">
          {!trimmed ? (
            <div className="menu-summary" aria-label="Workspace summary">
              <button
                type="button"
                className="menu-summary__pill"
                onClick={() => navigate("jobs")}
              >
                <span className="menu-summary__value">{activeJobs}</span>
                <span className="menu-summary__label">Active jobs</span>
              </button>
              <button
                type="button"
                className="menu-summary__pill"
                onClick={() => navigate("tasks")}
              >
                <span className="menu-summary__value">{openTasks}</span>
                <span className="menu-summary__label">Open tasks</span>
              </button>
              <button
                type="button"
                className="menu-summary__pill"
                onClick={() => navigate("watchlist")}
              >
                <span className="menu-summary__value">{watchlistCount}</span>
                <span className="menu-summary__label">Watchlist</span>
              </button>
            </div>
          ) : null}

          {filteredSections.length > 0 ? (
            filteredSections.map((sec) => (
              <section key={sec.group} className="menu-section" aria-label={sec.group}>
                <h3 className="menu-section__title">{sec.group}</h3>
                <div className="menu-grid">
                  {sec.items.map((item) => {
                    const Icon = item.icon;
                    const badge = badgeValueFor(item);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        className="menu-tile"
                        aria-current={route === item.key ? "page" : undefined}
                        onClick={() => navigate(item.key)}
                      >
                        <div className="menu-tile__top">
                          <span
                            className="menu-tile__squircle"
                            data-tone={item.tone || "blue"}
                            aria-hidden="true"
                          >
                            {Icon ? <Icon size={18} /> : null}
                          </span>
                          {badge !== null ? (
                            <span
                              className={
                                "menu-tile__badge" + (badge > 0 ? " is-nonzero" : "")
                              }
                            >
                              {badge}
                            </span>
                          ) : null}
                        </div>
                        <div className="menu-tile__text">
                          <span className="menu-tile__title">{item.title}</span>
                          {item.subtitle ? (
                            <span className="menu-tile__subtitle">{item.subtitle}</span>
                          ) : null}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          ) : (
            <div className="menu-empty">
              <span>No screens match &quot;{query.trim()}&quot;.</span>
              <button
                type="button"
                className="menu-empty__reset"
                onClick={() => setQuery("")}
              >
                Reset filter
              </button>
            </div>
          )}
        </div>

        <div className="menu-sheet__footer menu-sheet__footer--stacked">
          {sync ? (
            <div className="menu-sheet__footer-row menu-sheet__footer-row--sync">
              <SyncStatus sync={sync} />
            </div>
          ) : null}
          <div className="menu-sheet__footer-row">
            <span className="menu-sheet__footer-label">Palette</span>
            <div className="menu-palette-row" role="group" aria-label="Theme palette">
              {PALETTES.map((pal) => {
                const active = palette === pal.id;
                const swatch = pal[resolvedMode];
                return (
                  <button
                    key={pal.id}
                    type="button"
                    className="menu-palette-dot"
                    title={pal.name}
                    aria-label={`Select ${pal.name} palette`}
                    aria-pressed={active}
                    onClick={() => applyPalette(pal.id)}
                  >
                    <span
                      className="menu-palette-dot__fill"
                      style={{
                        "--swatch-accent": swatch.accent,
                        "--swatch-bg": swatch.bg,
                      }}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="menu-sheet__footer-row">
            <span className="menu-sheet__footer-label">Appearance</span>
            <div className="menu-theme-seg" role="group" aria-label="Appearance">
              {THEME_OPTIONS.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  className="menu-theme-seg__btn"
                  aria-pressed={themeChoice === key}
                  onClick={() => applyTheme(key)}
                >
                  <Icon size={13} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
