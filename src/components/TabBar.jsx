/* D87 - spodní tabbar oddělený z App.jsx. Jen vykreslení, žádná logika. */
import React, { useEffect, useState } from "react";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  Plus,
  Wallet,
  Users,
  Bell,
  X,
} from "lucide-react";

/* Levá dvojice před středovým tlačítkem. */
const LEFT_TABS = [
  { key: "dashboard", title: "Dashboard", icon: LayoutDashboard },
  { key: "jobs", title: "Jobs", icon: BriefcaseBusiness },
];

/* Pravá dvojice za středovým tlačítkem. */
const RIGHT_TABS = [
  { key: "cash", title: "Cash", icon: Wallet },
  { key: "clients", title: "Clients", icon: Users },
];

function renderTab({ key, title, icon: Icon }, route, onGo) {
  return (
    <button
      key={key}
      type="button"
      className="app-tab"
      aria-current={route === key ? "page" : undefined}
      onClick={() => onGo(key)}
    >
      <Icon size={22} aria-hidden="true" />
      <span>{title}</span>
    </button>
  );
}

/* Inline styly pro bottom sheet, zadne nove barvy. */
const backdropStyle = {
  position: "fixed",
  inset: 0,
  zIndex: 1290,
  background: "rgba(0, 0, 0, 0.4)",
};

const sheetStyle = {
  position: "fixed",
  bottom: "var(--tabbar-h)",
  left: 0,
  right: 0,
  zIndex: 1300,
  background: "var(--surface-2)",
  borderTop: "1px solid var(--border)",
  padding: "var(--s2)",
};

export default function TabBar({ route, onGo, moreItems = [] }) {
  const [moreOpen, setMoreOpen] = useState(false);

  /* Escape zavře sheet, jen kdyz je otevreny. */
  useEffect(() => {
    if (!moreOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moreOpen]);

  function goFromSheet(key) {
    onGo(key);
    setMoreOpen(false);
  }

  return (
    <>
      <nav className="app-tabbar" aria-label="Tab navigation">
        {LEFT_TABS.map((tab) => renderTab(tab, route, onGo))}
        <button
          type="button"
          className="app-tab app-tab-capture"
          aria-label="Capture"
          onClick={() => onGo("capture")}
        >
          <span><Plus size={26} aria-hidden="true" /></span>
          <span>Capture</span>
        </button>
        {RIGHT_TABS.map((tab) => renderTab(tab, route, onGo))}
        <button
          type="button"
          className="app-tab"
          aria-label="More"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen(true)}
        >
          <Bell size={22} aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {moreOpen && (
        <>
          <div
            style={backdropStyle}
            onClick={() => setMoreOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-label="More"
            className="app-more-sheet"
            style={sheetStyle}
          >
            <div className="app-section-head">
              <h2>More</h2>
              <button
                type="button"
                className="app-icon-btn"
                aria-label="Close"
                onClick={() => setMoreOpen(false)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <div className="app-list">
              {moreItems.map(({ key, title, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  className="app-nav-btn"
                  onClick={() => goFromSheet(key)}
                >
                  {Icon ? <Icon size={20} aria-hidden="true" /> : null}
                  <span>{title}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}
