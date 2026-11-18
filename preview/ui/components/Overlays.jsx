import { useEffect, useId, useRef } from "react";
import {
  Alert,
  AlertTitle,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Drawer,
  IconButton,
  Menu,
  MenuItem,
  Tab,
  Tabs,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import "./overlays.css";

/* Overlays: dialog, sheet, menu, tabs a alert jako tenké obaly nad MUI.
   Chování je z docs/24-component-sourcing.md a 17-accessibility-kits.md,
   Apple HIG 2.7 (sheets, alerts, modality) a 2.8 (menus, tabs).
   Z cizích knihoven je převzat jen kontrakt chování, nikoli zdrojový kód.
   UI texty jsou anglicky, komentáře česky, bez zakázaných glyfů.
   MUI Modal/Drawer/Menu už umí focus trap, Escape a návrat fokusu.
   Tady to navíc doplňujeme o inert pozadí, vlastní typeahead a
   explicitní pojmenování povrchu, aby kontrakt nebyl jen důvěra v knihovnu.
   Role a aria-modal jsou na povrchu už v prvním obraze, ne až po effects,
   a urgentní varianta nejde zavřít gestem (HIG 2.7). */

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const MENU_ITEM = '[data-ui-part="menu-item"]:not([aria-disabled="true"])';
/* 600 ms je měřené okno pro typeahead. Kratší okno rozbíjí pomalé
   psaní, delší spojuje dvě různé hledání do jednoho řetězce. */
const TYPEAHEAD_MS = 600;

export const UI_OVERLAY_KEYS = Object.freeze({
  dialog: "ui-dialog",
  sheet: "ui-sheet",
  menu: "ui-menu",
  tabs: "ui-tabs",
  alert: "ui-alert",
});

/* Nejvrchnější prvek pod body. MUI portáluje do body, takže právě
   tento prvek musí zůstat interaktivní a ostatní dostanou inert. */
function topLevelAncestor(node) {
  let current = node;
  while (current && current.parentElement && current.parentElement !== document.body) {
    current = current.parentElement;
  }
  return current;
}

/* Jeden sdílený kontrakt pro modality: fokus uvnitř, návrat na
   spouštěč, inert pozadí a odstranění inertu při zavření. */
function useOverlayA11y(open, rootRef) {
  const triggerRef = useRef(null);
  const predOtevrenimRef = useRef(null);

  /* MUI přesouvá fokus v effectu svého potomka, tedy dřív než tento
     effect rodice. Čteme proto spouštěč už při renderu, kdy je fokus
     ještě na něm, jinak by se po zavření vrátil na první prvek povrchu. */
  if (typeof document !== "undefined" && document.activeElement
      && document.activeElement !== document.body
      && !(rootRef.current && rootRef.current.contains(document.activeElement))) {
    predOtevrenimRef.current = document.activeElement;
  }

  useEffect(() => {
    if (!open || typeof document === "undefined") return undefined;
    triggerRef.current = predOtevrenimRef.current || document.activeElement;

    const root = rootRef.current;
    const portal = root ? topLevelAncestor(root) : null;
    const siblings = portal
      ? Array.from(document.body.children).filter((node) => node !== portal)
      : [];
    const saved = siblings.map((node) => [node, node.inert]);
    siblings.forEach((node) => {
      node.inert = true;
    });

    /* Záchranná síť: MUI už focus drží, ale pokud jej něco vytlačí
       ven, vrátíme ho na první ovladatelný prvek povrchu. */
    const onFocusIn = (event) => {
      const current = rootRef.current;
      if (!current || current.contains(event.target)) return;
      /* Když se nad tento povrch otevře mladší overlay, nesmíme fokus
         táhnout zpět do starého, který už je inertní. Bez této brány
         by se dva otevřené modály přetahovaly o fokus. */
      const target = event.target;
      const ciziPovrch = target && typeof target.closest === "function"
        ? target.closest("[data-ui-overlay]") : null;
      if (ciziPovrch && portal && !portal.contains(ciziPovrch)) return;
      const first = current.querySelector(FOCUSABLE);
      if (first && typeof first.focus === "function") first.focus();
    };
    document.addEventListener("focusin", onFocusIn);

    return () => {
      document.removeEventListener("focusin", onFocusIn);
      saved.forEach(([node, value]) => {
        node.inert = value;
      });
      const trigger = triggerRef.current;
      if (trigger && typeof trigger.focus === "function" && trigger.isConnected) {
        const restore = () => {
          if (trigger.isConnected) trigger.focus();
        };
        if (typeof requestAnimationFrame === "function") requestAnimationFrame(restore);
        else restore();
      }
    };
  }, [open, rootRef]);
}

/* Viditelné zavírací tlačítko. HIG zakazuje textové "Close", proto
   ikonka s anglickým aria-label a 44 bodovým cílem. */
function CloseControl({ onClick, label = "Close" }) {
  return (
    <IconButton
      size="small"
      className="ui-overlay-close"
      onClick={onClick}
      aria-label={label}
      data-ui-part="close"
    >
      <CloseIcon fontSize="small" aria-hidden="true" />
    </IconButton>
  );
}

/* Nastavíme roli a jméno přímo na viditelný povrch. MUI pořadí
   spreadů se mezi verzemi mění, takže atributy nesmí záviset na něm. */
function useSurfaceA11y(open, rootRef, selector, attrs) {
  const key = JSON.stringify(attrs);
  useEffect(() => {
    if (!open) return;
    const surface = rootRef.current && rootRef.current.querySelector(selector);
    if (!surface) return;
    Object.keys(attrs).forEach((name) => {
      const value = attrs[name];
      if (value == null) surface.removeAttribute(name);
      else surface.setAttribute(name, String(value));
    });
  }, [open, rootRef, selector, key]);
}

export function UiDialog({
  open,
  onClose,
  title,
  description,
  children,
  actions,
  label,
  variant = "default",
  /* HIG 2.7: urgentní potvrzení nesmí zmizet klikem do pozadí ani Escape,
     uživatel musí učinit vědomou volbu. Běžný dialog ponechává dosavadní
     chování, takže žádný ze stávajících volajících se nezmění. */
  escapeDismissible = variant !== "alert",
  backdropDismissible = variant !== "alert",
  dataUi = UI_OVERLAY_KEYS.dialog,
  ...rest
}) {
  const reactId = useId();
  const rootRef = useRef(null);
  const isAlert = variant === "alert";
  const hasTitle = Boolean(title);
  const titleId = `${reactId}-title`;
  const descId = `${reactId}-desc`;
  const accessibleName = label || title || (isAlert ? "Alert" : "Dialog");

  useOverlayA11y(Boolean(open), rootRef);
  useSurfaceA11y(Boolean(open), rootRef, ".ui-dialog-paper", {
    role: isAlert ? "alertdialog" : "dialog",
    "aria-modal": "true",
    "aria-labelledby": hasTitle ? titleId : null,
    "aria-label": hasTitle ? null : accessibleName,
    "aria-describedby": description ? descId : null,
  });

  /* Klik na pozadí a Escape jsou výchozí, ale lze je vypnout.
     Zavírací tlačítko zůstává vždy, takže gesto není jediná cesta ven. */
  const handleClose = (event, reason) => {
    if (reason === "backdropClick" && !backdropDismissible) return;
    if (reason === "escapeKeyDown" && !escapeDismissible) return;
    if (typeof onClose === "function") onClose(event, reason);
  };

  return (
    <Dialog
      ref={rootRef}
      open={Boolean(open)}
      onClose={handleClose}
      data-ui={dataUi}
      data-ui-overlay="dialog"
      data-urgency={isAlert ? "alert" : "default"}
      aria-labelledby={hasTitle ? titleId : undefined}
      aria-describedby={description ? descId : undefined}
      aria-label={hasTitle ? undefined : accessibleName}
      /* Role patří na papír, ne na portálový obal. Kdyby zůstala tady,
         brána by našla dvě alertdialog role a četla by tu nepravou. */
      disableEscapeKeyDown={!escapeDismissible}
      /* Role a modalita patří na povrch už v prvním obraze. useSurfaceA11y
         je později znovu potvrdí, ale bez tohoto by snapshot před effects
         dialog viděl jako nemodální. */
      PaperProps={{
        className: "ui-dialog-paper",
        "data-ui-part": "surface",
        role: isAlert ? "alertdialog" : "dialog",
        "aria-modal": "true",
      }}
      {...rest}
    >
      <div className="ui-dialog-head">
        {hasTitle ? (
          <DialogTitle id={titleId} className="ui-dialog-title">
            {title}
          </DialogTitle>
        ) : (
          <span className="ui-dialog-title ui-dialog-title--fallback">{accessibleName}</span>
        )}
        <CloseControl
          label="Close dialog"
          onClick={(event) => handleClose(event, "closeButton")}
        />
      </div>
      <DialogContent className="ui-dialog-content" dividers>
        {description ? (
          <DialogContentText id={descId} className="ui-dialog-desc">
            {description}
          </DialogContentText>
        ) : null}
        {children}
      </DialogContent>
      <DialogActions className="ui-dialog-actions">
        {/* Urgentní potvrzení bez vlastních akcí dostane Cancel,
            aby výběr byl pochopitelný z textu tlačítek. */}
        {isAlert && !actions ? (
          <Button onClick={(event) => handleClose(event, "cancel")}>Cancel</Button>
        ) : null}
        {actions}
      </DialogActions>
    </Dialog>
  );
}

export function UiSheet({
  open,
  onClose,
  title,
  children,
  actions,
  label,
  anchor,
  position = "bottom",
  escapeDismissible = true,
  backdropDismissible = true,
  dataUi = UI_OVERLAY_KEYS.sheet,
  ...rest
}) {
  const reactId = useId();
  const rootRef = useRef(null);
  const hasTitle = Boolean(title);
  const titleId = `${reactId}-title`;
  const accessibleName = label || title || "Sheet";
  /* HIG mluví o start a end, MUI o left a right. RTL zrcadlení
     zůstává na shellu, který může předat anchor přímo. */
  const resolvedAnchor = anchor || { start: "left", end: "right" }[position] || position;

  useOverlayA11y(Boolean(open), rootRef);
  useSurfaceA11y(Boolean(open), rootRef, ".ui-sheet-paper", {
    role: "dialog",
    "aria-modal": "true",
    "aria-labelledby": hasTitle ? titleId : null,
    "aria-label": hasTitle ? null : accessibleName,
  });

  const handleClose = (event, reason) => {
    if (reason === "backdropClick" && !backdropDismissible) return;
    if (reason === "escapeKeyDown" && !escapeDismissible) return;
    if (typeof onClose === "function") onClose(event, reason);
  };

  return (
    <Drawer
      ref={rootRef}
      open={Boolean(open)}
      onClose={handleClose}
      anchor={resolvedAnchor}
      variant="temporary"
      data-ui={dataUi}
      data-ui-overlay="sheet"
      aria-labelledby={hasTitle ? titleId : undefined}
      aria-label={hasTitle ? undefined : accessibleName}
      /* Drawer sám roli ani modalitu nenasazuje; bez prvního obrazu by
         brána mohla změřit povrch dřív, než useSurfaceA11y doběhne. */
      PaperProps={{
        className: "ui-sheet-paper",
        "data-ui-part": "surface",
        role: "dialog",
        "aria-modal": "true",
      }}
      ModalProps={{ keepMounted: false }}
      {...rest}
    >
      <div className="ui-sheet">
        {/* Grabber je zároveň pojmenovaná kontrola. VoiceOver jej
            najde jako Dismiss sheet, klik myší jej také zavře. */}
        <button
          type="button"
          className="ui-sheet-grabber"
          onClick={(event) => handleClose(event, "grabber")}
          aria-label="Dismiss sheet"
          data-ui-part="grabber"
        >
          <span aria-hidden="true" />
        </button>
        <div className="ui-sheet-head">
          {hasTitle ? (
            <h2 id={titleId} className="ui-sheet-title">
              {title}
            </h2>
          ) : (
            <span className="ui-sheet-title">{accessibleName}</span>
          )}
          <CloseControl
            label="Close sheet"
            onClick={(event) => handleClose(event, "closeButton")}
          />
        </div>
        <div className="ui-sheet-content" data-ui-part="content">
          {children}
        </div>
        {actions ? (
          <div className="ui-sheet-actions" data-ui-part="actions">
            {actions}
          </div>
        ) : null}
      </div>
    </Drawer>
  );
}

export function UiMenu({
  open,
  anchorEl,
  onClose,
  items = [],
  label = "Actions",
  onSelect,
  selectedId,
  autoFocusItem = true,
  escapeDismissible = true,
  backdropDismissible = true,
  dataUi = UI_OVERLAY_KEYS.menu,
  ...rest
}) {
  const rootRef = useRef(null);
  const typeaheadRef = useRef({ text: "", at: 0 });

  /* Typeahead se nesmí přenést mezi otevřeními. Bez resetu by rychlé
     zavření a znovuotevření spojilo dvě různá hledání do jednoho řetězce. */
  useEffect(() => {
    if (!open) typeaheadRef.current = { text: "", at: 0 };
  }, [open]);

  useOverlayA11y(Boolean(open), rootRef);
  useSurfaceA11y(Boolean(open), rootRef, '[data-ui-part="list"]', {
    role: "menu",
    "aria-label": label,
  });

  const handleClose = (event, reason) => {
    if (reason === "backdropClick" && !backdropDismissible) return;
    if (reason === "escapeKeyDown" && !escapeDismissible) return;
    if (typeof onClose === "function") onClose(event, reason);
  };

  /* Šipky a typeahead. MUI MenuList už šipky umí, tady je přebíráme
     v zachycovací fázi, aby se focus neposunul dvakrát za jednu klávesu. */
  const handleKeyDown = (event) => {
    const root = rootRef.current;
    if (!root) return;
    const enabled = Array.from(root.querySelectorAll(MENU_ITEM));
    if (!enabled.length) return;
    const current = enabled.indexOf(document.activeElement);
    const key = event.key;

    if (key === "Home" || key === "End" || key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      if (key === "Home") {
        enabled[0].focus();
        return;
      }
      if (key === "End") {
        enabled[enabled.length - 1].focus();
        return;
      }
      const step = key === "ArrowDown" ? 1 : -1;
      const from = current === -1 ? 0 : current;
      const next = (from + step + enabled.length) % enabled.length;
      enabled[next].focus();
      return;
    }

    if (event.ctrlKey || event.metaKey || event.altKey || key.length !== 1) return;
    const now = Date.now();
    const state = typeaheadRef.current;
    state.text = now - state.at <= TYPEAHEAD_MS ? state.text + key : key;
    state.at = now;
    const query = state.text.toLocaleLowerCase();
    const start = current === -1 ? 0 : current + 1;
    for (let offset = 0; offset < enabled.length; offset += 1) {
      const candidate = enabled[(start + offset) % enabled.length];
      const text = (
        candidate.getAttribute("data-text-value") ||
        candidate.textContent ||
        ""
      ).toLocaleLowerCase();
      if (text.startsWith(query)) {
        event.preventDefault();
        event.stopPropagation();
        candidate.focus();
        break;
      }
    }
  };

  /* Divider jako okraj položky, ne jako další dítě MenuList.
     MUI by cizí prvek obalil rolí menuitem a rozbil navigaci. */
  const children = [];
  items.forEach((item) => {
    children.push(
      <MenuItem
        key={item.id}
        className={`ui-menu-item${item.dividerBefore ? " ui-menu-item--divided" : ""}${item.destructive ? " ui-menu-item--destructive" : ""}`}
        selected={Boolean(item.selected ?? (selectedId != null && selectedId === item.id))}
        disabled={Boolean(item.disabled)}
        data-ui-part="menu-item"
        data-ui-key={item.id}
        data-text-value={item.textValue || item.label}
        onClick={(event) => {
          if (typeof item.onSelect === "function") item.onSelect(event);
          if (typeof onSelect === "function") onSelect(item, event);
          handleClose(event, "itemSelect");
        }}
      >
        {item.label}
      </MenuItem>
    );
  });

  return (
    <Menu
      ref={rootRef}
      open={Boolean(open)}
      anchorEl={anchorEl}
      onClose={handleClose}
      data-ui={dataUi}
      data-ui-overlay="menu"
      aria-label={label}
      onKeyDownCapture={handleKeyDown}
      autoFocusItem={autoFocusItem}
      disableEscapeKeyDown={!escapeDismissible}
      MenuListProps={{ "aria-label": label, "data-ui-part": "list", dense: false }}
      PaperProps={{ className: "ui-menu-paper", "data-ui-part": "surface" }}
      {...rest}
    >
      {children}
    </Menu>
  );
}

/* Neaktivní panel je hidden i inert. Bez inertu by tabulátor
   skočil do obsahu, který není vidět. */
function UiTabPanel({ id, labelledBy, active, dataUiKey, children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.inert = !active;
  }, [active]);
  return (
    <div
      ref={ref}
      role="tabpanel"
      id={id}
      aria-labelledby={labelledBy}
      hidden={!active}
      tabIndex={0}
      className="ui-tabpanel"
      data-ui-part="panel"
      data-ui-key={dataUiKey}
    >
      {children}
    </div>
  );
}

export function UiTabs({
  tabs = [],
  value,
  onChange,
  label = "Sections",
  automaticActivation = false,
  dataUi = UI_OVERLAY_KEYS.tabs,
  ...rest
}) {
  const reactId = useId();
  const selected = value == null && tabs.length ? tabs[0].id : value;

  return (
    <div className="ui-tabs" data-ui={dataUi} data-ui-overlay="tabs">
      <Tabs
        value={selected == null ? false : selected}
        onChange={(event, next) => {
          if (typeof onChange === "function") onChange(event, next);
        }}
        aria-label={label}
        role="tablist"
        data-ui-part="tablist"
        selectionFollowsFocus={automaticActivation}
        variant="scrollable"
        scrollButtons="auto"
        className="ui-tablist"
        {...rest}
      >
        {tabs.map((tab) => (
          <Tab
            key={tab.id}
            value={tab.id}
            label={tab.label}
            disabled={Boolean(tab.disabled)}
            id={`${reactId}-tab-${tab.id}`}
            aria-controls={`${reactId}-panel-${tab.id}`}
            className="ui-tab"
            data-ui-part="tab"
            data-ui-key={tab.id}
          />
        ))}
      </Tabs>
      {tabs.map((tab) => (
        <UiTabPanel
          key={tab.id}
          id={`${reactId}-panel-${tab.id}`}
          labelledBy={`${reactId}-tab-${tab.id}`}
          active={selected === tab.id}
          dataUiKey={tab.id}
        >
          {tab.content}
        </UiTabPanel>
      ))}
    </div>
  );
}

export function UiAlert({
  children,
  title,
  urgency = "alert",
  severity = "info",
  action,
  onClose,
  label,
  dataUi = UI_OVERLAY_KEYS.alert,
  ...rest
}) {
  const reactId = useId();
  const titleId = `${reactId}-title`;
  const isStatus = urgency === "status";
  const role = isStatus ? "status" : "alert";
  const accessibleName = label || title || (isStatus ? "Status" : "Alert");

  /* Žádné automatické zavírání. Zásadní zpráva musí zůstat,
     dokud ji uživatel nepotvrdí nebo neodstraní akcí. */
  const closeControl = onClose ? (
    <IconButton
      size="small"
      className="ui-overlay-close ui-alert-close"
      aria-label="Dismiss"
      data-ui-part="close"
      onClick={(event) => onClose(event, "closeButton")}
    >
      <CloseIcon fontSize="small" aria-hidden="true" />
    </IconButton>
  ) : null;

  return (
    <Alert
      role={role}
      aria-live={isStatus ? "polite" : "assertive"}
      aria-atomic="true"
      aria-label={title ? undefined : accessibleName}
      aria-labelledby={title ? titleId : undefined}
      severity={severity}
      className="ui-alert"
      data-ui={dataUi}
      data-ui-overlay="alert"
      /* Stabilní háčky pro tokenovou vrstvu: --apa-danger, --apa-warning
         a --apa-success se přes ně dají napojit beze změny výchozích tříd
         MUI, které brána vzhled měří. */
      data-urgency={isStatus ? "status" : "alert"}
      data-severity={severity}
      action={action || closeControl ? <>{action}{closeControl}</> : undefined}
      {...rest}
    >
      {title ? (
        <AlertTitle id={titleId} className="ui-alert-title">
          {title}
        </AlertTitle>
      ) : null}
      {children}
    </Alert>
  );
}

export default { UiDialog, UiSheet, UiMenu, UiTabs, UiAlert, UI_OVERLAY_KEYS };
