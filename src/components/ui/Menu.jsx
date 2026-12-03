/* D110+ - vlastni Menu: nahrada MUI Menu/MenuItem/ListItemIcon/ListItemText.
   Popover ukotveny k anchorEl; pouziva se jen v Cash import/export menu.
   Escape + outside click zavira. Keyboard: sipky mezi polozkami, Enter
   vybira (native button focus). */
import { useEffect, useRef } from "react";

export function Menu({ anchorEl, open, onClose, children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === "Escape" && typeof onClose === "function") onClose();
    }
    function onDocClick(e) {
      if (ref.current && !ref.current.contains(e.target) && typeof onClose === "function") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDocClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDocClick);
    };
  }, [open, onClose]);
  if (!open) return null;
  /* Pozice pod kotvou; overflow hrany se resi css max-width a fixed pozicovani. */
  let style = {};
  if (anchorEl && typeof anchorEl.getBoundingClientRect === "function") {
    const r = anchorEl.getBoundingClientRect();
    style = {
      position: "fixed",
      top: r.bottom + 6,
      left: Math.max(8, Math.min(r.left, window.innerWidth - 240)),
      zIndex: 1400,
    };
  }
  return (
    <div className="ui-menu" role="menu" style={style} ref={ref}>
      {children}
    </div>
  );
}

export function MenuItem({ onClick, children, disabled, ...rest }) {
  return (
    <button
      type="button"
      role="menuitem"
      className="ui-menu__item"
      disabled={disabled}
      onClick={(e) => {
        if (typeof onClick === "function") onClick(e);
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

export function ListItemIcon({ children }) {
  return (
    <span className="ui-menu__icon" aria-hidden="true">
      {children}
    </span>
  );
}

export function ListItemText({ children, primary, secondary }) {
  /* MUI ListItemText primary/secondary varianty; v nasem uziti vetsinou jen text. */
  if (primary == null && secondary == null) {
    return <span className="ui-menu__text">{children}</span>;
  }
  return (
    <span className="ui-menu__text">
      <span className="ui-menu__primary">{primary}</span>
      {secondary ? <span className="ui-menu__secondary">{secondary}</span> : null}
    </span>
  );
}

/* Checkbox + FormControlLabel: jedine pouziti je Growth auto-issue form.
   Nativni input ve styled wrapperu. */
export function Checkbox({ checked, onChange, name, disabled, ...rest }) {
  return (
    <input
      type="checkbox"
      className="ui-checkbox"
      name={name}
      checked={Boolean(checked)}
      disabled={disabled}
      onChange={onChange}
      {...rest}
    />
  );
}

export function FormControlLabel({ control, label }) {
  return (
    <label className="ui-control-label">
      {control}
      <span>{label}</span>
    </label>
  );
}
