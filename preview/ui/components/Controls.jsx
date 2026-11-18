import * as React from "react";
import ButtonMui from "@mui/material/Button";
import TextFieldMui from "@mui/material/TextField";
import SwitchMui from "@mui/material/Switch";
import ToggleButtonMui from "@mui/material/ToggleButton";
import ToggleButtonGroupMui from "@mui/material/ToggleButtonGroup";
import IconButtonMui from "@mui/material/IconButton";
import FormControlLabel from "@mui/material/FormControlLabel";
import CircularProgress from "@mui/material/CircularProgress";

// Téma exportuje APA_TOKENS a výchozí theme; starší průzkumné názvy TOKENS,
// tokens a DEFAULT v něm neexistovaly a esbuild pro ně vydával varování.
import * as PapayaiTheme from "../theme.jsx";
import "./controls.css";

const ZDROJ_TOKENU = PapayaiTheme.APA_TOKENS ?? PapayaiTheme.default ?? {};

// Náhrady kryjí starší názvy tokenů, dokud je brány nepointerují na APA_TOKENS.
// Audit 201 G7 a 192 bod 3: původní zálohy končily v hrubých hex (#0a84ff,
// #b3261e) mimo slovník --apa-*, což ohrožovalo bránu material driftem výplní.
// Barvu nyní určuje token z tokens.css a legacy řetězec zůstává jen jako
// zdokumentovaná záloha, aby se při chybějícím tokenu nevykreslil cizí odstín.
// --apa-focus má v Noci #0a84ff (5,76:1, tokens.css:120) a --apa-danger
// nahrazuje chybové #b3261e (5,38:1 s bílou, tokens.css:90). Poslední hex
// zůstává nedotčen, takže se výchozí hodnota při selhání tokenu neztratí.
export const UI_TOKENS = Object.freeze({
  touch: ZDROJ_TOKENU.touch ?? ZDROJ_TOKENU.dotyk ?? 44,
  focus:
    ZDROJ_TOKENU.focus ??
    ZDROJ_TOKENU.fokus ??
    "var(--apa-focus, var(--ui-focus, var(--lg-focus, #0a84ff)))",
  error: ZDROJ_TOKENU.error ?? ZDROJ_TOKENU.chyba ?? "var(--apa-danger, #b3261e)",
});

// Stabilní hodnoty pro brány. Neměnit bez současné úpravy mapovacích skriptů.
export const DATA_UI = Object.freeze({
  button: "button",
  spinner: "spinner",
  textField: "text-field",
  textFieldLabel: "text-field-label",
  textFieldInput: "text-field-input",
  textFieldHelper: "text-field-helper",
  textFieldError: "text-field-error",
  switch: "switch",
  switchInput: "switch-input",
  switchLabel: "switch-label",
  switchHelper: "switch-helper",
  switchError: "switch-error",
  segmentedRoot: "segmented-root",
  segmentedControl: "segmented-control",
  segmentedOption: "segmented-option",
  segmentedEmpty: "segmented-empty",
  iconButton: "icon-button",
});

function Tocitko({ velikost = 16 }) {
  return (
    <CircularProgress
      size={velikost}
      thickness={5}
      className="ui-spinner"
      data-ui={DATA_UI.spinner}
      aria-hidden="true"
    />
  );
}

function spojId(...casti) {
  return casti.filter(Boolean).join(" ") || undefined;
}

// Tlačítko: načítání ponechá fokus (aria-busy), proto místo disabled používá aria-disabled.
// Atribut zapisujeme jako retezec "true", stejne jako v IconButton.
export function Button({
  children,
  variant = "primary",
  loading = false,
  disabled = false,
  destructive = false,
  fullWidth = false,
  startIcon,
  endIcon,
  dataUi = DATA_UI.button,
  className = "",
  onClick,
  ...rest
}) {
  const muiVariant =
    variant === "primary" || variant === "destructive"
      ? "contained"
      : variant === "secondary"
        ? "outlined"
        : "text";
  const logickyStav = loading ? "loading" : disabled ? "disabled" : "default";

  return (
    <ButtonMui
      variant={muiVariant}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading ? "true" : undefined}
      data-ui={dataUi}
      data-state={logickyStav}
      data-loading={loading ? "true" : undefined}
      data-destructive={destructive ? "true" : undefined}
      fullWidth={fullWidth}
      className={`ui-control ui-button ${destructive ? "ui-button--destructive" : ""} ${className}`}
      startIcon={loading ? <Tocitko /> : startIcon}
      endIcon={loading ? null : endIcon}
      onClick={loading || disabled ? undefined : onClick}
      {...rest}
    >
      {children}
    </ButtonMui>
  );
}

// Pole: popisek nad vstupem, chyba pod ním. Chyba je vždy textová, nejen barva.
export function TextField({
  id,
  label,
  helperText,
  error,
  required = false,
  disabled = false,
  loading = false,
  value,
  defaultValue = "",
  onChange,
  inputProps,
  InputProps,
  dataUi = DATA_UI.textField,
  className = "",
  multiline = false,
  rows,
  ...rest
}) {
  const generovaneId = React.useId();
  const poleId = id ?? `ui-pole-${generovaneId}`;
  const popisId = `${poleId}-popis`;
  const chybaId = `${poleId}-chyba`;
  const neplatne = Boolean(error);
  const pocatecniHodnota = value ?? defaultValue;
  const [prazdne, setPrazdne] = React.useState(
    () => pocatecniHodnota === undefined || pocatecniHodnota === "" || pocatecniHodnota === null
  );

  React.useEffect(() => {
    if (value !== undefined) setPrazdne(value === "" || value === null);
  }, [value]);

  const logickyStav = neplatne
    ? "invalid"
    : loading
      ? "loading"
      : disabled
        ? "disabled"
        : prazdne
          ? "empty"
          : "default";

  const priZmene = (udalost) => {
    setPrazdne(udalost.target.value === "");
    if (onChange) onChange(udalost);
  };

  return (
    <div
      className={`ui-control ui-field ${className}`}
      data-ui={dataUi}
      data-state={logickyStav}
      data-invalid={neplatne ? "true" : undefined}
      data-empty={prazdne ? "true" : undefined}
      data-loading={loading ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
    >
      {label ? (
        <label
          htmlFor={poleId}
          className="ui-field-label"
          data-ui={DATA_UI.textFieldLabel}
        >
          {label}
          {required ? <span aria-hidden="true"> *</span> : null}
        </label>
      ) : null}
      <TextFieldMui
        id={poleId}
        value={value}
        defaultValue={value === undefined ? defaultValue : undefined}
        onChange={priZmene}
        error={neplatne}
        disabled={disabled}
        required={required}
        multiline={multiline}
        rows={rows}
        className="ui-field-input"
        inputProps={{
          ...inputProps,
          // Vlastni vazby volajiciho nesmi zmizet, az pole prida popisek ci
          // chybu (audit 205 gap 4). Spojime vsechna id bez zmeny DOM a haku.
          "aria-describedby": spojId(
            inputProps?.["aria-describedby"],
            helperText ? popisId : null,
            neplatne ? chybaId : null
          ),
          "aria-invalid": neplatne || undefined,
          "aria-busy": loading || undefined,
          "data-ui": DATA_UI.textFieldInput,
        }}
        InputProps={{
          ...InputProps,
          endAdornment: loading ? <Tocitko /> : InputProps?.endAdornment,
        }}
        {...rest}
      />
      {helperText ? (
        <p id={popisId} className="ui-field-helper" data-ui={DATA_UI.textFieldHelper}>
          {helperText}
        </p>
      ) : null}
      {neplatne ? (
        <p
          id={chybaId}
          role="alert"
          className="ui-field-error"
          data-ui={DATA_UI.textFieldError}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

// Přepínač: celý řádek je klikací přes FormControlLabel, výběr je znatelný i polohou jezdce.
export function Switch({
  id,
  label,
  description,
  error,
  checked = false,
  onChange,
  disabled = false,
  loading = false,
  required = false,
  name,
  inputProps,
  dataUi = DATA_UI.switch,
  className = "",
  ...rest
}) {
  const generovaneId = React.useId();
  const poleId = id ?? `ui-switch-${generovaneId}`;
  const popisId = `${poleId}-popis`;
  const chybaId = `${poleId}-chyba`;
  const neplatne = Boolean(error);
  const logickyStav = neplatne
    ? "invalid"
    : loading
      ? "loading"
      : disabled
        ? "disabled"
        : checked
          ? "selected"
          : "default";

  return (
    <div
      className={`ui-control ui-switch ${className}`}
      data-ui={dataUi}
      data-state={logickyStav}
      data-selected={checked ? "true" : undefined}
      data-invalid={neplatne ? "true" : undefined}
      data-loading={loading ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
    >
      <FormControlLabel
        className="ui-switch-row"
        control={
          <SwitchMui
            id={poleId}
            name={name}
            checked={checked}
            onChange={disabled || loading ? undefined : onChange}
            disabled={disabled}
            inputProps={{
              // explicitni inputProps brani prepisu pres ...rest a zachova
              // cizi vazby volajiciho vedle popisu a chyby (audit 205 gap 4).
              ...inputProps,
              "aria-describedby": spojId(
                inputProps?.["aria-describedby"],
                description ? popisId : null,
                neplatne ? chybaId : null
              ),
              "aria-invalid": neplatne || undefined,
              "aria-busy": loading || undefined,
              // Loading drzi fokus, proto aria-disabled misto native disabled.
              "aria-disabled": loading ? "true" : undefined,
              "data-ui": DATA_UI.switchInput,
            }}
            className="ui-switch-input"
            data-checked={checked ? "true" : "false"}
            {...rest}
          />
        }
        label={
          <span className="ui-switch-label" data-ui={DATA_UI.switchLabel}>
            {label}
            {required ? <span aria-hidden="true"> *</span> : null}
          </span>
        }
      />
      {description ? (
        <p id={popisId} className="ui-field-helper" data-ui={DATA_UI.switchHelper}>
          {description}
        </p>
      ) : null}
      {neplatne ? (
        <p id={chybaId} role="alert" className="ui-field-error" data-ui={DATA_UI.switchError}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

// Segmentovaný ovladač: MUI ToggleButtonGroup dává šipkovou navigaci a jednu tabulaci.
// Při loading označíme každou volbu aria-disabled, ale ponecháme ji v tabulaci:
// stejně jako Button drží fokus (HIG 2.8) a aktivaci už blokuje onChange skupiny.
export function SegmentedControl({
  options = [],
  value,
  onChange,
  disabled = false,
  loading = false,
  label,
  ariaLabel = "Options",
  className = "",
  ...rest
}) {
  const prazdne = options.length === 0;
  const logickyStav = prazdne
    ? "empty"
    : loading
      ? "loading"
      : disabled
        ? "disabled"
        : "default";

  return (
    <div
      className={`ui-control ui-segmented ${className}`}
      data-ui={DATA_UI.segmentedRoot}
      data-state={logickyStav}
      data-empty={prazdne ? "true" : undefined}
      data-loading={loading ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
    >
      {label ? <span className="ui-field-label">{label}</span> : null}
      {prazdne ? (
        <p className="ui-segmented-empty" data-ui={DATA_UI.segmentedEmpty}>
          No options available
        </p>
      ) : (
        <ToggleButtonGroupMui
          exclusive
          value={value}
          onChange={
            disabled || loading
              ? undefined
              : (udalost, nova) => {
                  if (nova != null && onChange) onChange(udalost, nova);
                }
          }
          aria-label={ariaLabel}
          aria-busy={loading || undefined}
          className="ui-segmented-group"
          data-ui={DATA_UI.segmentedControl}
          {...rest}
        >
          {options.map((moznost) => (
            <ToggleButtonMui
              key={moznost.value}
              value={moznost.value}
              disabled={disabled || moznost.disabled}
              aria-disabled={loading ? "true" : undefined}
              aria-label={moznost.ariaLabel ?? moznost.label}
              className="ui-segmented-option"
              data-ui={DATA_UI.segmentedOption}
              data-value={moznost.value}
              data-selected={value === moznost.value ? "true" : undefined}
            >
              {moznost.icon}
              {moznost.label}
            </ToggleButtonMui>
          ))}
        </ToggleButtonGroupMui>
      )}
    </div>
  );
}

// Ikona bez textu musí mít pojmenování. Loading drží fokus stejně jako Button.
export function IconButton({
  children,
  ariaLabel = "Action",
  "aria-label": ariaLabelAttr,
  onClick,
  disabled = false,
  loading = false,
  selected = false,
  toggle = false,
  dataUi = DATA_UI.iconButton,
  className = "",
  ...rest
}) {
  const nazev = ariaLabelAttr ?? ariaLabel;
  const logickyStav = loading
    ? "loading"
    : disabled
      ? "disabled"
      : selected
        ? "selected"
        : "default";

  return (
    <IconButtonMui
      aria-label={nazev}
      aria-pressed={toggle ? selected : undefined}
      aria-busy={loading || undefined}
      aria-disabled={loading ? "true" : undefined}
      disabled={disabled}
      data-ui={dataUi}
      data-state={logickyStav}
      data-selected={selected ? "true" : undefined}
      data-loading={loading ? "true" : undefined}
      className={`ui-control ui-icon-button ${selected ? "ui-icon-button--selected" : ""} ${className}`}
      onClick={loading || disabled ? undefined : onClick}
      {...rest}
    >
      {loading ? <Tocitko /> : children}
    </IconButtonMui>
  );
}
