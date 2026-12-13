/* D110+ - vlastni Dialog: nahrada MUI Dialog/DialogTitle/DialogContent/
   DialogActions. Bottom-sheet chovani na mobilu (jako inspector/menu sheet),
   centrovany modal na desktopu. Escape zavira, scrim klik zavira, focus
   zustava v panelu (sdilena past z modalFocus), aria-modal + role dialog.
   API z MUI, ktere se pouziva: open, onClose, maxWidth (xs/sm/md/lg/xl),
   fullWidth, fullScreen (ignorujeme - sheet je na mobilu vzdy), PaperProps
   ignorujeme. */
import { createContext, useContext, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { lockScroll } from "../../data/scrollLock";
import { focusablesIn, useModalFocus } from "./modalFocus";

const DialogTitleContext = createContext(null);

export function Dialog({ open, onClose, maxWidth = "sm", fullWidth, PaperProps, children, ...rest }) {
  const panelRef = useRef(null);
  useModalFocus({ open, rootRef: panelRef, onEscape: onClose });
  const titleId = useId();
  useEffect(() => {
    if (!open) return undefined;
    const releaseScroll = lockScroll();
    /* Autofocus: prvni input s autofocus atributem, jinak prvni focusovatelny
       prvek, jinak sam panel. Bez toho zustal focus za modalem. */
    const t = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const auto = panel.querySelector("[autofocus], [data-autofocus]");
      const focusables = focusablesIn(panel);
      if (auto && typeof auto.focus === "function") auto.focus();
      else if (focusables.length) focusables[0].focus();
      else panel.focus();
    }, 40);
    return () => {
      releaseScroll();
      window.clearTimeout(t);
    };
  }, [open]);
  if (!open) return null;
  const cls = [
    "ui-dialog__panel",
    "ui-dialog__panel--" + maxWidth,
    fullWidth ? "ui-dialog__panel--full" : "",
  ].filter(Boolean).join(" ");
  /* MUI PaperProps: component="form" + onSubmit/noValidate patri na panel.
     Bez toho by submit tlacitko nemelo formular a dialogy neslo ulozit. */
  const { component: PaperTag = "div", ...paperRest } = PaperProps || {};
  const labelledBy = rest["aria-labelledby"] || (rest["aria-label"] ? undefined : titleId);
  /* Portal do body: main.app-content nese anim-rise (transform), ktery dela
     z main containing block pro position: fixed. Dialog uvnitr main by se pak
     pozicoval vuci vysokemu obsahu route (Insights Monthly Report koncil
     pod viewportem). Portal drzi fixed overlay vzdy vuci viewportu. */
  return createPortal(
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
        aria-labelledby={labelledBy}
        tabIndex={-1}
        ref={panelRef}
        {...paperRest}
        {...rest}
      >
        <span className="ui-dialog__grabber" aria-hidden="true" />
        <DialogTitleContext.Provider value={titleId}>{children}</DialogTitleContext.Provider>
      </PaperTag>
    </div>,
    document.body
  );
}

export function DialogTitle({ children, id, className = "", ...rest }) {
  const autoId = useContext(DialogTitleContext);
  const cls = ["ui-dialog__title", className].filter(Boolean).join(" ");
  return (
    <div className={cls} id={id || autoId || undefined} {...rest}>
      {children}
    </div>
  );
}

export function DialogContent({ children, className = "", ...rest }) {
  const cls = ["ui-dialog__content", className].filter(Boolean).join(" ");
  return (
    <div className={cls} {...rest}>
      {children}
    </div>
  );
}

export function DialogActions({ children, className = "", ...rest }) {
  const cls = ["ui-dialog__actions", className].filter(Boolean).join(" ");
  return (
    <div className={cls} {...rest}>
      {children}
    </div>
  );
}
