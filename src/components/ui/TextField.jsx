/* D110+ - vlastni TextField: drop-in nahrada MUI TextField pro formularove
   dialogy. Pokryva pouzitou sadu: label, helperText, error, required,
   autoFocus, autoComplete, disabled, value/onChange (controlled), name,
   type, select (nativni, deti jako <option>/<MenuItem> s value), multiline
   rows, size="small", slotProps.htmlInput (atributy inputu).
   MUI-select noveho typu se nepouziva - vsude je select native. */
import { Children, isValidElement, useId } from "react";

function flattenOptions(children) {
  /* MenuItem z naseho ui balicku renderuje value prop jako data-value;
     pro nativni select je potrebujeme prevest na <option>. */
  return Children.map(children, (child) => {
    if (!isValidElement(child)) return child;
    const value = child.props.value;
    return (
      <option key={value == null ? String(child.props.children) : String(value)} value={value}>
        {child.props.children}
      </option>
    );
  });
}

export default function TextField(props) {
  const {
    name,
    label,
    required,
    autoFocus,
    autoComplete,
    value,
    onChange,
    error,
    helperText,
    disabled,
    type = "text",
    select,
    multiline,
    rows,
    size,
    slotProps,
    inputProps, // starsi MUI api - pro jistotu
    className = "",
    minRows, // MUI multiline api - do DOM nesmi leaknout (React warning)
    maxRows,
    ...rest
  } = props;
  const htmlInput = (slotProps && slotProps.htmlInput) || inputProps || {};
  const autoId = useId();
  const id = "ui-field-" + (name || autoId.replace(/[^a-zA-Z0-9]/g, ""));
  const describedBy = helperText ? id + "-hint" : undefined;
  const cls = [
    "ui-field",
    error ? "is-error" : "",
    disabled ? "is-disabled" : "",
    size === "small" ? "ui-field--small" : "",
    className,
  ].filter(Boolean).join(" ");
  const controlProps = {
    id,
    name,
    value: value == null ? "" : value,
    onChange,
    required,
    disabled,
    autoFocus,
    autoComplete,
    "aria-invalid": error || undefined,
    "aria-describedby": describedBy,
    ...htmlInput,
  };
  let control;
  if (select) {
    control = (
      <select {...controlProps} className="ui-field__control ui-field__control--select">
        {flattenOptions(props.children)}
      </select>
    );
  } else if (multiline) {
    control = (
      <textarea {...controlProps} rows={rows || 3} className="ui-field__control ui-field__control--area" />
    );
  } else {
    control = (
      <input {...controlProps} type={type} className="ui-field__control" />
    );
  }
  return (
    <div className={cls} {...rest}>
      {label ? (
        <label className="ui-field__label" htmlFor={id}>
          {label}
          {required ? <span className="ui-field__req" aria-hidden="true"> *</span> : null}
        </label>
      ) : null}
      {control}
      {helperText ? (
        <div className="ui-field__hint" id={describedBy}>
          {helperText}
        </div>
      ) : null}
    </div>
  );
}
