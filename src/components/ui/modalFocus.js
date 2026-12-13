/* Sdilena focus past pro modalni overlaye (Dialog, MenuSheet, CommandPalette).
   Drzi Tab/Shift+Tab v aktivnim modalu, Escape obsluhuje jen vrchni modal
   a po zavreni vraci focus na puvodni trigger. Zasobnik je nutny kvuli
   vnorenym dialogum (napr. SyncHealthDialog nad MenuSheet). */
import { useEffect, useRef } from "react";

/* Posledni focus mimo jakikoli dialog jako fallback pro dialogy mountovane
   rovnou s open=true, kde uz pri efektu nemusi byt trigger aktivni. */
let lastOutsideFocus = null;
if (typeof document !== "undefined") {
  document.addEventListener(
    "focusin",
    (event) => {
      const target = event.target;
      if (target && target.closest && !target.closest('[role="dialog"]')) {
        lastOutsideFocus = target;
      }
    },
    true
  );
}

/* Focusovatelne prvky v poradi DOM. Explicitni tabindex="-1" nepatri do
   sekvencni navigace ani u nativne focusovatelnych prvku - Spotlight vysledky
   tak zustanou jen na mys/aria-activedescendant, ne v Tab poradi. */
export function focusablesIn(root) {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll(
      'button, [href], input, select, textarea, [tabindex], [contenteditable="true"]'
    )
  ).filter((el) => {
    const tabindex = el.getAttribute("tabindex");
    if (tabindex !== null && Number(tabindex) < 0) return false;
    if (el.disabled || el.closest('[hidden], [inert], [aria-hidden="true"]')) return false;
    if (el.tagName === "INPUT" && el.type === "hidden") return false;
    /* Napr. skryty input type=file mezi tlacitkem a dropzonou priloh. */
    return el.checkVisibility ? el.checkVisibility({ visibilityProperty: true }) : el.getClientRects().length > 0;
  });
}

const modalStack = [];

function captureTrigger() {
  const active = document.activeElement;
  if (active && active !== document.body && active !== document.documentElement) {
    return active;
  }
  return lastOutsideFocus;
}

function trapTab(event, root) {
  event.preventDefault();
  const items = focusablesIn(root);
  if (items.length === 0) {
    if (typeof root.focus === "function") root.focus();
    return;
  }

  const active = document.activeElement;
  const reverse = Boolean(event.shiftKey);
  const index = items.indexOf(active);
  const next = index < 0
    ? (reverse ? items.length - 1 : 0)
    : (index + (reverse ? -1 : 1) + items.length) % items.length;
  items[next].focus();
}

function dialogContaining(el) {
  return el && typeof el.closest === "function" ? el.closest('[role="dialog"]') : null;
}

/* Vrati focus triggeru jen kdyz je to bezpecne: nesmi se pretahnout focus
   z jineho otevreneho dialogu a pri zustavajicim modalu nesmi trigger lezt
   mimo nej. */
function restoreTrigger(trigger) {
  window.setTimeout(() => {
    if (!trigger || typeof trigger.focus !== "function" || !document.contains(trigger)) return;

    const active = document.activeElement;
    const activeDialog = dialogContaining(active);
    if (activeDialog && document.contains(activeDialog)) return;

    const openDialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
    if (openDialogs.length > 0) {
      const triggerDialog = dialogContaining(trigger);
      if (!triggerDialog || !openDialogs.includes(triggerDialog)) return;
    }

    trigger.focus();
  }, 0);
}

/* Hook je zamerne jen o focusu; scroll lock a pocatecni autofocus zustavaji
   v jednotlivych overlayich, protoze se lisi. */
export function useModalFocus({ open, rootRef, onEscape }) {
  const triggerRef = useRef(null);
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  useEffect(() => {
    if (!open) return undefined;

    triggerRef.current = captureTrigger();
    const scope = { rootRef, onEscapeRef };
    modalStack.push(scope);

    function onKeyDown(event) {
      /* Vnoreny modal je vrchni; nizsi overlay nesmi tahat focus ani zavirat. */
      const root = rootRef.current;
      const activeDialog = dialogContaining(document.activeElement);
      if (
        root &&
        activeDialog &&
        document.contains(activeDialog) &&
        activeDialog !== root &&
        !root.contains(activeDialog)
      ) {
        return;
      }

      if (modalStack[modalStack.length - 1] !== scope) return;

      if (event.key === "Escape") {
        event.preventDefault();
        if (typeof onEscapeRef.current === "function") onEscapeRef.current();
        return;
      }

      if (event.key === "Tab" && root) {
        trapTab(event, root);
      }
    }

    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      const index = modalStack.indexOf(scope);
      if (index >= 0) modalStack.splice(index, 1);
      const trigger = triggerRef.current;
      triggerRef.current = null;
      restoreTrigger(trigger);
    };
  }, [open, rootRef]);
}

