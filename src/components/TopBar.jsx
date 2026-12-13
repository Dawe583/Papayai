/* D95 - Horni sklenena lista s nadpisem sekce, Spotlight hledanim a 1-tap prepnutim tematu.
   Bez odstraneneho tlacitka Capture. UI anglicky, komentare cesky bez diakritiky. */
import { Eye, EyeOff, Moon, Search, Sun } from "lucide-react";
import { writeAppearance } from "../themeData";
import NotificationCenter from "./NotificationCenter";

/* Volitelny uzivatel: zobrazit pouze pole, ktera skutecne prisla v propu. */
function UserChip({ user }) {
  if (!user) return null;

  const email = typeof user.email === "string" ? user.email : "";
  const name = typeof user.name === "string" ? user.name : "";
  const avatar = typeof user.avatar === "string" ? user.avatar : "";
  const label = name || email;

  return (
    <div className="app-user-chip">
      {avatar ? (
        <img
          src={avatar}
          alt={name || ""}
          className="app-user-chip__avatar"
        />
      ) : null}
      {label ? <span className="app-user-chip__label">{label}</span> : null}
    </div>
  );
}

export default function TopBar({
  title,
  icon: Icon,
  eyebrow,
  onSearch,
  mode = "dark",
  onToggleTheme,
  privacy = false,
  onTogglePrivacy,
  user,
  notifications = [],
  onNavigate,
}) {
  const isLight = mode === "light";

  function handleThemeToggle() {
    if (typeof onToggleTheme === "function") {
      onToggleTheme();
      return;
    }
    const next = isLight ? "dark" : "light";
    writeAppearance({ mode: next });
  }

  return (
    <header className="app-topbar">
      {Icon ? <span className="app-route-mark" aria-hidden="true"><Icon size={21} /></span> : null}
      <div className="app-topbar__heading">
        {eyebrow ? <span className="app-topbar__eyebrow">{eyebrow}</span> : null}
        <h1 className="app-title">{title}</h1>
      </div>

      <UserChip user={user} />

      <div className="app-controls">
        <button
          type="button"
          className="app-search-pill"
          aria-label="Search"
          onClick={onSearch}
        >
          <Search size={16} aria-hidden="true" />
          <span className="app-search-pill__text">Search...</span>
          <kbd className="app-search-pill__kbd" aria-hidden="true">
            &#8984;K
          </kbd>
        </button>

        <NotificationCenter items={notifications} onNavigate={onNavigate} />

        <button
          type="button"
          className={"app-icon-btn" + (privacy ? " is-active" : "")}
          aria-pressed={privacy}
          aria-label={privacy ? "Disable privacy mode (P)" : "Enable privacy mode (P)"}
          title={privacy ? "Privacy mode on (P)" : "Privacy mode off (P)"}
          onClick={onTogglePrivacy}
        >
          {privacy ? (
            <EyeOff size={18} aria-hidden="true" />
          ) : (
            <Eye size={18} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          className="app-icon-btn"
          aria-label={isLight ? "Switch to dark mode" : "Switch to light mode"}
          onClick={handleThemeToggle}
        >
          {isLight ? (
            <Moon size={18} aria-hidden="true" />
          ) : (
            <Sun size={18} aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
}
