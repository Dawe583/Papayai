/* D87 - spodní tabbar oddělený z App.jsx. Jen vykreslení, žádná logika. */
import React from "react";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  Plus,
  Wallet,
  Users,
  Bell,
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

export default function TabBar({ route, onGo }) {
  return (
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
        onClick={() => onGo("settings")}
      >
        <Bell size={22} aria-hidden="true" />
        <span>More</span>
      </button>
    </nav>
  );
}
