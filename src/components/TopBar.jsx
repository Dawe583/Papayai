/* D87 - horni lista se sklem, titulek a dve akcni tlacitka. Jen skutecna data. */
import React from "react";
import { Search, Plus } from "lucide-react";

/* Volitelny uzivatel: zobrazit pouze pole, ktera opravdu prisla v propu. */
function UserChip({ user }) {
  if (!user) return null;

  const email = typeof user.email === "string" ? user.email : "";
  const name = typeof user.name === "string" ? user.name : "";
  const avatar = typeof user.avatar === "string" ? user.avatar : "";
  const label = name || email;

  return (
    <div style={{ display: "inline-flex", alignItems: "center", gap: "var(--s1)", minWidth: 0 }}>
      {avatar ? (
        <img
          src={avatar}
          alt={name || ""}
          style={{ width: 28, height: 28, borderRadius: "50%", objectFit: "cover" }}
        />
      ) : null}
      {label ? (
        <span style={{ fontSize: "0.8125rem", color: "var(--text-secondary)" }}>{label}</span>
      ) : null}
    </div>
  );
}

export default function TopBar({ title, onSearch, onCapture, user }) {
  return (
    <header className="app-topbar">
      <h1 className="app-title">{title}</h1>
      <UserChip user={user} />
      <div className="app-controls">
        <button type="button" className="app-icon-btn" aria-label="Search" onClick={onSearch}>
          <Search size={20} aria-hidden="true" />
        </button>
        <button type="button" className="app-icon-btn" aria-label="Capture" onClick={onCapture}>
          <Plus size={20} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
