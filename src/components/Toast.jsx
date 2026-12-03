/* D87 - kratka zprava uzivateli. Zobrazi se jen tehdy, kdyz existuje zprava. */
/* Unslop treatment: enter/exit pres motion spring - toast vyskoci zdola
   a odpluje zpatky misto tvrdeho popu. Reduced-motion respektuje motion interne
   malo, proto fallback na prosty render bez animace. */
import { motion } from "motion/react";

/* Podporovane odstiny odpovidaji modifikatorum definovanym v app.css. */
const TONE_CLASS = {
  success: "app-toast--success",
  error: "app-toast--error",
};

function prefersReducedMotion() {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function Toast({ message, tone }) {
  if (!message) return null;
  const toneClass = TONE_CLASS[tone] || "";
  const className = ["app-toast", toneClass].filter(Boolean).join(" ");
  /* Chyby oznami ctecka ihned (alert = assertive), bezne zpravy zustanou zdvoile polite. */
  const isError = tone === "error";
  const a11y = {
    role: isError ? "alert" : "status",
    "aria-live": isError ? "assertive" : "polite",
  };
  if (prefersReducedMotion()) {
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
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.97 }}
      transition={{ type: "spring", stiffness: 420, damping: 30 }}
    >
      {message}
    </motion.div>
  );
}
