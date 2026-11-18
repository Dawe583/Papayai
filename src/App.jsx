/* D86 - shell, routing, 7 obrazovek. */
import React, { useEffect, useState } from "react";
import { ThemeProvider, CssBaseline } from "@mui/material";
import { theme } from "./theme";
import { StoreProvider, useStore } from "./data/store";
import { Plus, Search, Bell, LayoutDashboard, BriefcaseBusiness, Wallet, Users, Settings } from "lucide-react";

import Dashboard from "./views/Dashboard";
import Jobs from "./views/Jobs";
import Cash from "./views/Cash";
import Clients from "./views/Clients";
import Capture from "./views/Capture";
import SearchView from "./views/Search";
import SettingsView from "./views/Settings";

const ROUTES = {
  dashboard: { title: "Dashboard", icon: LayoutDashboard, view: Dashboard },
  jobs: { title: "Jobs", icon: BriefcaseBusiness, view: Jobs },
  cash: { title: "Cash", icon: Wallet, view: Cash },
  clients: { title: "Clients", icon: Users, view: Clients },
  capture: { title: "Capture", icon: Plus, view: Capture },
  search: { title: "Search", icon: Search, view: SearchView },
  settings: { title: "Settings", icon: Settings, view: SettingsView },
};

const TABS = ["dashboard", "jobs", "cash", "clients", "search", "settings"];

function currentRoute() {
  const hash = (window.location.hash || "").replace("#", "");
  return ROUTES[hash] ? hash : "dashboard";
}

function Shell() {
  const [route, setRoute] = useState(currentRoute());
  const { toast } = useStore();

  useEffect(() => {
    const onHash = () => setRoute(currentRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = (name) => {
    window.location.hash = "#" + name;
    setRoute(name);
  };

  const CurrentView = ROUTES[route].view;
  const title = ROUTES[route].title;

  return (
    <div className="app-shell">
      <div className="app-main">
        <nav className="app-sidebar" aria-label="Main navigation">
          <div className="app-brand">Papayai</div>
          {TABS.map((key) => {
            const Item = ROUTES[key];
            const Icon = Item.icon;
            return (
              <button
                key={key}
                type="button"
                className="app-nav-btn"
                aria-current={route === key ? "page" : undefined}
                onClick={() => go(key)}
              >
                <Icon size={20} aria-hidden="true" />
                {Item.title}
              </button>
            );
          })}
        </nav>

        <header className="app-topbar">
          <h1 className="app-title">{title}</h1>
          <div className="app-controls">
            <button type="button" className="app-icon-btn" aria-label="Search" onClick={() => go("search")}>
              <Search size={20} aria-hidden="true" />
            </button>
            <button type="button" className="app-icon-btn" aria-label="Capture" onClick={() => go("capture")}>
              <Plus size={20} aria-hidden="true" />
            </button>
          </div>
        </header>

        <main className="app-content" data-view={route}>
          <h2 className="app-view-title">{title}</h2>
          <CurrentView />
        </main>
      </div>

      <nav className="app-tabbar" aria-label="Tab navigation">
        {TABS.slice(0, 2).map((key) => {
          const Item = ROUTES[key];
          const Icon = Item.icon;
          return (
            <button key={key} type="button" className="app-tab" aria-current={route === key ? "page" : undefined} onClick={() => go(key)}>
              <Icon size={22} aria-hidden="true" />
              <span>{Item.title}</span>
            </button>
          );
        })}
        <button type="button" className="app-tab app-tab-capture" aria-label="Capture" onClick={() => go("capture")}>
          <span><Plus size={26} aria-hidden="true" /></span>
          <span>Capture</span>
        </button>
        {TABS.slice(2, 4).map((key) => {
          const Item = ROUTES[key];
          const Icon = Item.icon;
          return (
            <button key={key} type="button" className="app-tab" aria-current={route === key ? "page" : undefined} onClick={() => go(key)}>
              <Icon size={22} aria-hidden="true" />
              <span>{Item.title}</span>
            </button>
          );
        })}
        <button type="button" className="app-tab" aria-label="More" onClick={() => go("settings")}>
          <Bell size={22} aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>

      {toast ? (
        <div className="app-toast" role="status" aria-live="polite">{toast.message}</div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <StoreProvider>
        <Shell />
      </StoreProvider>
    </ThemeProvider>
  );
}
