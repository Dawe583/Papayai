/* D110+ - vlastni Dialog: nahrada MUI Dialog/DialogTitle/DialogContent/
   DialogActions. Bottom-sheet chovani na mobilu (jako inspector/menu sheet),
   centrovany modal na desktopu. Escape zavira, scrim klik zavira, focus
   zustava v panelu (jednoducha past), aria-modal + role dialog.
   API z MUI, ktere se pouziva: open, onClose, maxWidth (xs/sm/md/lg/xl),
   fullWidth, fullScreen (ignorujeme - sheet je na mobilu vzdy), PaperProps
   ignorujeme. */
import { createContext, useContext, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

const DialogTitleContext = createContext(null);

/* Posledni focus mimo dialog. Modulova uroven je nutna: nektere dialogy
   (PaymentForm) se mountuji az s open=true, takze pri otevreni uz neni
   odkud trigger zjistit. Jeden capture listener je levny a jen cte. */
let lastOutsideFocus = null;
if (typeof document !== "undefined") {
  document.addEventListener(
    "focusin",
    (e) => {
      const target = e.target;
      if (target && target.closest && !target.closest('[role="dialog"]')) lastOutsideFocus = target;
    },
    true
  );
}

function focusablesIn(root) {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"]), [contenteditable="true"]'
    )
  ).filter((el) => !el.disabled && el.getAttribute("aria-hidden") !== "true" && !el.hidden);
}

export function Dialog({ open, onClose, maxWidth = "sm", fullWidth, PaperProps, children, ...rest }) {
  const panelRef = useRef(null);
  const triggerRef = useRef(null);
  /* onClose se meni kazdy render; efekt ma bezet jen pri zmene open. */
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const titleId = useId();
  useEffect(() => {
    if (!open) return undefined;
    /* Trigger se zachyti jednou pri otevreni a focus se vrati az po zavreni. */
    triggerRef.current = lastOutsideFocus || document.activeElement;
    function onKey(e) {
      if (e.key === "Escape" && typeof onCloseRef.current === "function") onCloseRef.current();
      /* Focus past: Tab zustava v panelu i kdyz focus utekl mimo nej. */
      if (e.key === "Tab" && panelRef.current) {
        const focusables = focusablesIn(panelRef.current);
        if (focusables.length === 0) {
          e.preventDefault();
          panelRef.current.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;
        if (!panelRef.current.contains(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    document.addEventListener("keydown", onKey);
    /* Zamknout scroll pozadi - mobilni sheet jinak skace. */
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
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
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      window.clearTimeout(t);
      /* Az po dokonceni vsech DOM zmen, jinak navrat focusu prebije dalsi render. */
      const restore = triggerRef.current;
      triggerRef.current = null;
      window.setTimeout(() => {
        if (restore && typeof restore.focus === "function" && document.contains(restore)) {
          restore.focus();
        }
      }, 0);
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
