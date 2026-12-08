/* D110+ - vlastni Button: drop-in nahrada MUI Button v design systemu Calm
   Studio. Podporuje pouzite varianty: contained/outlined/text, size small,
   startIcon/endIcon, disabled, type, onClick, fullWidth (ignorovatelne),
   color (jen implicitni primary - zadny jiny se nepouziva).
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
/* Default variant "text" (parita s MUI): vsech 32 Cancel/Close/Keep/Delete
   tlacitek v dialozich nepredava variant a drive se vykreslovaly jako
   kriklave contained primarky vedle Save (poruseni Apple HIG hierarchie). */
export default function Button({
  variant = "text",
  color,
  size,
  startIcon,
  endIcon,
  disabled,
  fullWidth,
  href,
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
    fullWidth ? "ui-btn--full" : "",
    className,
  ].filter(Boolean).join(" ");
  const { sx, ...domRest } = rest;
  /* sx je MUI-only inline style objekt. marginRight auto pouziva delete
     pro odsunuti na zacatek radku - zachovame pres style. */
  const style = sx && typeof sx === "object" ? sx : undefined;
  const content = (
    <>
      {startIcon ? <span className="ui-btn__icon" aria-hidden="true">{startIcon}</span> : null}
      {children}
      {endIcon ? <span className="ui-btn__icon" aria-hidden="true">{endIcon}</span> : null}
    </>
  );
  if (href && !disabled) {
    return (
      <a href={href} className={cls} onClick={onClick} style={style} {...domRest}>
        {content}
      </a>
    );
  }
  return (
    <button type={type} className={cls} disabled={disabled} onClick={onClick} style={style} {...domRest}>
      {content}
    </button>
  );
}
