/* D87 - App shell: routovani, prepinani vzhledu a 7 obrazovek.
   UI anglicky, komentare cesky. Zadne zakazane pomlcky ani CJK. */
import React, { useEffect, useState } from "react";
import { ThemeProvider, CssBaseline } from "@mui/material";
import { theme, lightTheme } from "./theme";
import { StoreProvider, useStore } from "./data/store";
import {
  LayoutDashboard,
  BriefcaseBusiness,
  Wallet,
  Users,
  Plus,
  Search,
  Settings,
  Activity as ActivityIcon,
  ChartNoAxesCombined,
} from "lucide-react";

import { TabBar, TopBar, Sidebar, Toast } from "./components";
import Dashboard from "./views/Dashboard";
import Jobs from "./views/Jobs";
import Cash from "./views/Cash";
import Clients from "./views/Clients";
import Capture from "./views/Capture";
import SearchView from "./views/Search";
import SettingsView from "./views/Settings";
import ActivityView from "./views/Activity";
import InsightsView from "./views/Insights";

/* Mapa tras: titulek, ikona a komponenta obrazovky. */
const ROUTES = {
  dashboard: { title: "Dashboard", icon: LayoutDashboard, view: Dashboard },
  jobs: { title: "Jobs", icon: BriefcaseBusiness, view: Jobs },
  cash: { title: "Cash", icon: Wallet, view: Cash },
  clients: { title: "Clients", icon: Users, view: Clients },
  capture: { title: "Capture", icon: Plus, view: Capture },
  search: { title: "Search", icon: Search, view: SearchView },
  settings: { title: "Settings", icon: Settings, view: SettingsView },
  activity: { title: "Activity", icon: ActivityIcon, view: ActivityView },
  insights: { title: "Insights", icon: ChartNoAxesCombined, view: InsightsView },
};

/* Bocni panel neobsahuje capture, to je akcni tlacitko. */
const SIDEBAR_TABS = ["dashboard", "jobs", "cash", "clients", "activity", "insights", "search", "settings"].map(
  (key) => ({ key, title: ROUTES[key].title, icon: ROUTES[key].icon })
);

/* Dalsi polozky v mobilni liste, ktere se vejdou az do menu. */
const MORE_TABS = ["clients", "search", "activity", "insights", "settings"].map((key) => ({
  key,
  title: ROUTES[key].title,
  icon: ROUTES[key].icon,
}));

const THEME_KEY = "papayai-theme";
const THEME_EVENT = "papayai-theme-change";

/* Nactena volba vzhledu, neznamy nebo chybejici pad na tmavy rezim. */
function readThemeChoice() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === "system" || value === "light" || value === "dark" ? value : "dark";
  } catch {
    return "dark";
  }
}

function prefersDark() {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

/* Systemovy rezim se resi podle predvolby OS, vychozi je tma. */
function resolveMode(choice) {
  if (choice === "light") return "light";
  if (choice === "dark") return "dark";
  return prefersDark() ? "dark" : "light";
}

function currentRoute() {
  const hash = (window.location.hash || "").replace(/^#/, "");
  return ROUTES[hash] ? hash : "dashboard";
}

function Shell() {
  const [route, setRoute] = useState(currentRoute);
  const { toast, user } = useStore();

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
  const toastMessage = toast ? toast.message : "";
  const toastTone = toast ? toast.tone : undefined;

  return (
    <div className="app-shell">
      <div className="app-main">
        <Sidebar route={route} onGo={go} tabs={SIDEBAR_TABS} />
        <TopBar
          title={title}
          onSearch={() => go("search")}
          onCapture={() => go("capture")}
          user={user}
        />
        <main className="app-content" data-view={route}>
          <CurrentView />
        </main>
      </div>
      <TabBar route={route} onGo={go} moreItems={MORE_TABS} />
      <Toast message={toastMessage} tone={toastTone} />
    </div>
  );
}

export default function App() {
  const [mode, setMode] = useState(() => resolveMode(readThemeChoice()));

  useEffect(() => {
    /* data-theme je jediny prepinac CSS, MUI tema se odviji od stejneho rezimu. */
    const apply = () => {
      const nextMode = resolveMode(readThemeChoice());
      setMode(nextMode);
      document.documentElement.setAttribute("data-theme", nextMode);
    };

    apply();
    window.addEventListener("storage", apply);
    window.addEventListener(THEME_EVENT, apply);

    const media = typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;
    if (media) {
      if (media.addEventListener) media.addEventListener("change", apply);
      else if (media.addListener) media.addListener(apply);
    }

    return () => {
      window.removeEventListener("storage", apply);
      window.removeEventListener(THEME_EVENT, apply);
      if (media) {
        if (media.removeEventListener) media.removeEventListener("change", apply);
        else if (media.removeListener) media.removeListener(apply);
      }
    };
  }, []);

  return (
    <ThemeProvider theme={mode === "light" ? lightTheme : theme}>
      <CssBaseline />
      <StoreProvider>
        <Shell />
      </StoreProvider>
    </ThemeProvider>
  );
}
