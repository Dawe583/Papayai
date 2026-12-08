/* D87 - kratka zprava uzivateli. Zobrazi se jen tehdy, kdyz existuje zprava. */
/* Unslop treatment: enter/exit pres motion spring - toast vyskoci zdola
   a odpluje zpatky misto tvrdeho popu. Reduced-motion respektuje motion interne
   malo, proto fallback na prosty render bez animace. */
import { motion, useReducedMotion } from "motion/react";

/* Podporovane odstiny odpovidaji modifikatorum definovanym v app.css. */
const TONE_CLASS = {
  success: "app-toast--success",
  error: "app-toast--error",
};

export default function Toast({ message, tone }) {
  const reduced = useReducedMotion();
  if (!message) return null;
  const toneClass = TONE_CLASS[tone] || "";
  const className = ["app-toast", toneClass].filter(Boolean).join(" ");
  /* Chyby oznami ctecka ihned (alert = assertive), bezne zpravy zustanou zdvoile polite. */
  const isError = tone === "error";
  const a11y = {
    role: isError ? "alert" : "status",
    "aria-live": isError ? "assertive" : "polite",
  };
  if (reduced) {
    return (
      <div className={className} {...a11y}>
        {message}
      </div>
    );
  }
  return (
    <motion.div
      className={className}
      {...a11y}
      initial={{ opacity: 0, x: "-50%", y: 24, scale: 0.96 }}
      animate={{ opacity: 1, x: "-50%", y: 0, scale: 1 }}
      exit={{ opacity: 0, x: "-50%", y: 12, scale: 0.97 }}
      transition={{ type: "spring", stiffness: 420, damping: 32, mass: 0.9 }}
    >
      {message}
    </motion.div>
  );
}
