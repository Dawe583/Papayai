/* D87 - kostra mista, kde jeste nejsou data. Jen div, zadna vymyslena hodnota.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import React from "react";

/* animations.css ma @keyframes shimmer, proto kostra pouzije anim-shimmer. */
export default function Skeleton({ width, height = 16, circle, className }) {
  const classes = ["app-skeleton", "anim-shimmer", className].filter(Boolean).join(" ");
  const style = { width, height };
  if (circle) style.borderRadius = "50%";

  return <div className={classes} style={style} aria-hidden="true" />;
}
