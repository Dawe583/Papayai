/* D110+ - vlastni Button: drop-in nahrada MUI Button v design systemu Calm
   Studio. Podporuje pouzite varianty: contained/outlined/text, size small,
   startIcon/endIcon, disabled, type, onClick, fullWidth (ignorovatelne),
   color (jen implicitni primary - zadny jiny se nepouziva).
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
export default function Button({
  variant = "contained",
  color,
  size,
  startIcon,
  endIcon,
  disabled,
  type = "button",
  onClick,
  children,
  className = "",
  ...rest
}) {
  const cls = [
    "ui-btn",
    "ui-btn--" + variant,
    color === "error" ? "ui-btn--danger" : "",
    size === "small" ? "ui-btn--small" : "",
    className,
  ].filter(Boolean).join(" ");
  const { sx, ...domRest } = rest;
  /* sx je MUI-only inline style objekt. marginRight auto pouziva delete
     pro odsunuti na zacatek radku - zachovame pres style. */
  const style = sx && typeof sx === "object" ? sx : undefined;
  return (
    <button type={type} className={cls} disabled={disabled} onClick={onClick} style={style} {...domRest}>
      {startIcon ? <span className="ui-btn__icon" aria-hidden="true">{startIcon}</span> : null}
      {children}
      {endIcon ? <span className="ui-btn__icon" aria-hidden="true">{endIcon}</span> : null}
    </button>
  );
}
