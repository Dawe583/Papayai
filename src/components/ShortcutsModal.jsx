/* D105 - Globalni Apple skleneny prehled klavesovych zkratek (klavesa ?).
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useEffect, useRef } from "react";
import { Command, Keyboard, Navigation, X } from "lucide-react";

const GLOBAL_SHORTCUTS = [
  { keys: ["Cmd", "K"], altKeys: ["Ctrl", "K"], label: "Open Spotlight Search" },
  { keys: ["P"], label: "Toggle Privacy Blur" },
  { keys: ["?"], label: "Open Keyboard Shortcuts" },
  { keys: ["Esc"], label: "Close Active Overlay" },
];

const NAV_SHORTCUTS = [
  { keys: ["G", "D"], label: "Dashboard" },
  { keys: ["G", "J"], label: "Jobs" },
  { keys: ["G", "T"], label: "Tasks" },
  { keys: ["G", "C"], label: "Clients" },
  { keys: ["G", "F"], label: "Cash / Finance" },
  { keys: ["G", "I"], label: "Insights" },
  { keys: ["G", "M"], label: "Markets" },
  { keys: ["G", "S"], label: "Settings" },
];

function renderKeys(keys) {
  return (
    <span className="shortcuts-keys">
      {keys.map((key, idx) => (
        <span key={key + idx} className="shortcuts-key-seq">
          {idx > 0 ? <span className="shortcuts-sep" aria-hidden="true">-&gt;</span> : null}
          <kbd className="shortcuts-kbd">{key}</kbd>
        </span>
      ))}
    </span>
  );
}

export default function ShortcutsModal({ open, onClose }) {
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (closeBtnRef.current && typeof closeBtnRef.current.focus === "function") {
      closeBtnRef.current.focus({ preventScroll: true });
    }

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <>
      <div className="shortcuts-scrim" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-modal-title"
        className="shortcuts-dialog"
      >
        <div className="shortcuts-header">
          <div className="shortcuts-title-wrap">
            <span className="shortcuts-badge" aria-hidden="true">
              <Keyboard size={17} />
            </span>
            <div>
              <h2 id="shortcuts-modal-title" className="shortcuts-title">
                Keyboard Shortcuts
              </h2>
              <p className="shortcuts-subtitle">
                Press ? anytime outside text inputs
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            className="inspector-close"
            aria-label="Close keyboard shortcuts"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="shortcuts-body">
          <section className="shortcuts-group" aria-labelledby="shortcuts-global-head">
            <h3 id="shortcuts-global-head" className="shortcuts-group__title">
              <Command size={13} aria-hidden="true" />
              <span>Global Actions</span>
            </h3>
            <div className="shortcuts-list">
              {GLOBAL_SHORTCUTS.map((item) => (
                <div className="shortcuts-row" key={item.label}>
                  <span className="shortcuts-row__label">{item.label}</span>
                  {renderKeys(item.keys)}
                </div>
              ))}
            </div>
          </section>

          <section className="shortcuts-group" aria-labelledby="shortcuts-nav-head">
            <h3 id="shortcuts-nav-head" className="shortcuts-group__title">
              <Navigation size={13} aria-hidden="true" />
              <span>Two-Stroke Navigation (900 ms)</span>
            </h3>
            <div className="shortcuts-grid">
              {NAV_SHORTCUTS.map((item) => (
                <div className="shortcuts-row" key={item.label}>
                  <span className="shortcuts-row__label">{item.label}</span>
                  {renderKeys(item.keys)}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
