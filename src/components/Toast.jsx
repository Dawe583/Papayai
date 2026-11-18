/* D87 - kratka zprava uzivateli. Zobrazi se jen tehdy, kdyz existuje zprava. */
import React from "react";

/* Podporovane odstiny odpovidaji modifikatorum definovanym v app.css. */
const TONE_CLASS = {
  success: "app-toast--success",
  error: "app-toast--error",
};

export default function Toast({ message, tone }) {
  if (!message) return null;

  const toneClass = TONE_CLASS[tone] || "";
  const className = ["app-toast", toneClass].filter(Boolean).join(" ");

  return (
    <div className={className} role="status" aria-live="polite">
      {message}
    </div>
  );
}
