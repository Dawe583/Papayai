/* D110+ - vlastni Dialog: nahrada MUI Dialog/DialogTitle/DialogContent/
   DialogActions. Bottom-sheet chovani na mobilu (jako inspector/menu sheet),
   centrovany modal na desktopu. Escape zavira, scrim klik zavira, focus
   zustava v panelu (jednoducha past), aria-modal + role dialog.
   API z MUI, ktere se pouziva: open, onClose, maxWidth (xs/sm/md/lg/xl),
   fullWidth, fullScreen (ignorujeme - sheet je na mobilu vzdy), PaperProps
   ignorujeme. */
import { useEffect, useRef } from "react";

export function Dialog({ open, onClose, maxWidth = "sm", fullWidth, PaperProps, children, ...rest }) {
  const panelRef = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    function onKey(e) {
      if (e.key === "Escape" && typeof onClose === "function") onClose();
      /* Jednoducha focus past: Tab na konci skoci zpatky na zacatek. */
      if (e.key === "Tab" && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKey);
    /* Zamknout scroll pozadi - mobilni sheet jinak skace. */
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    /* Autofocus: prvni input s autofocus atributem, jinak panel. */
    const t = window.setTimeout(() => {
      const auto = panelRef.current && panelRef.current.querySelector("[autofocus], [data-autofocus]");
      if (auto && typeof auto.focus === "function") auto.focus();
    }, 40);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
    };
  }, [open, onClose]);
  if (!open) return null;
  const cls = [
    "ui-dialog__panel",
    "ui-dialog__panel--" + maxWidth,
    fullWidth ? "ui-dialog__panel--full" : "",
  ].filter(Boolean).join(" ");
  /* MUI PaperProps: component="form" + onSubmit/noValidate patri na panel.
     Bez toho by submit tlacitko nemelo formular a dialogy neslo ulozit. */
  const { component: PaperTag = "div", ...paperRest } = PaperProps || {};
  return (
    <div className="ui-dialog" role="presentation">
      <div
        className="ui-dialog__scrim"
        onClick={() => {
          if (typeof onClose === "function") onClose();
        }}
      />
      <PaperTag
        className={cls}
        role="dialog"
        aria-modal="true"
        ref={panelRef}
        {...paperRest}
        {...rest}
      >
        {children}
      </PaperTag>
    </div>
  );
}

export function DialogTitle({ children, id, ...rest }) {
  return (
    <div className="ui-dialog__title" id={id} {...rest}>
      {children}
    </div>
  );
}

export function DialogContent({ children, ...rest }) {
  return (
    <div className="ui-dialog__content" {...rest}>
      {children}
    </div>
  );
}

export function DialogActions({ children, ...rest }) {
  return (
    <div className="ui-dialog__actions" {...rest}>
      {children}
    </div>
  );
}
