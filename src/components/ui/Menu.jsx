/* D110+ - vlastni Menu: nahrada MUI Menu/MenuItem/ListItemIcon/ListItemText.
   Popover ukotveny k anchorEl; pouziva se jen v Cash import/export menu.
   Escape + outside click zavira. Keyboard: sipky/Home/End mezi polozkami,
   Enter vybira (native button focus), focus jde na prvni polozku po otevreni. */
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
export function Menu({ anchorEl, open, onClose, children, label }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const items = () =>
      Array.from(ref.current ? ref.current.querySelectorAll('[role="menuitem"]:not([disabled])') : []);
    function onKey(e) {
      if (e.key === "Escape" && typeof onClose === "function") {
        onClose();
        return;
      }
      if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
        const list = items();
        if (!list.length) return;
        e.preventDefault();
        const index = list.indexOf(document.activeElement);
        let next;
        if (e.key === "Home") next = 0;
        else if (e.key === "End") next = list.length - 1;
        else if (index === -1) next = e.key === "ArrowDown" ? 0 : list.length - 1;
        else next = (index + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length;
        list[next].focus();
      }
    }
    function onDocClick(e) {
      if (ref.current && !ref.current.contains(e.target) && typeof onClose === "function") onClose();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDocClick);
    const t = window.setTimeout(() => {
      const list = items();
      if (list.length) list[0].focus();
    }, 0);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDocClick);
      window.clearTimeout(t);
    };
  }, [open, onClose]);
  if (!open) return null;
  /* Pozice pod kotvou; overflow hrany se resi css max-width a fixed pozicovani. */
  let style = {};
  if (anchorEl && typeof anchorEl.getBoundingClientRect === "function") {
    const r = anchorEl.getBoundingClientRect();
    const maxTop = typeof window !== "undefined" ? Math.max(8, window.innerHeight - 220) : r.bottom + 6;
    const maxLeft = typeof window !== "undefined" ? Math.max(8, window.innerWidth - 240) : r.left;
    style = {
      position: "fixed",
      top: Math.max(8, Math.min(r.bottom + 6, maxTop)),
      left: Math.max(8, Math.min(r.left, maxLeft)),
      zIndex: 1400,
    };
  }
  const menuNode = (
    <div className="ui-menu" role="menu" aria-label={label} style={style} ref={ref}>
      {children}
    </div>
  );
  if (typeof document !== "undefined" && document.body) {
    return createPortal(menuNode, document.body);
  }
  return menuNode;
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
