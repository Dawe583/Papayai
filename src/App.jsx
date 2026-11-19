/* D95 - App shell: routovani bez Capture, Apple MenuSheet, Sidebar a prepinani vzhledu.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useCallback, useEffect, useMemo, useState } from "react";
import { ThemeProvider, CssBaseline } from "@mui/material";
import { theme, lightTheme } from "./theme";
import { StoreProvider, useStore } from "./data/store";
import { MarketProvider, useMarket } from "./data/marketStore";
import {
  Activity as ActivityIcon,
  ArrowLeftRight,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  CheckSquare,
  Flame,
  GitCompareArrows,
  LayoutDashboard,
  PieChart,
  Search,
  Settings,
  SlidersHorizontal,
  Star,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";

import { CommandPalette, TabBar, TopBar, Sidebar, Toast } from "./components";
import MenuSheet from "./components/MenuSheet";
import Dashboard from "./views/Dashboard";
import Jobs from "./views/Jobs";
import Tasks from "./views/Tasks";
import Cash from "./views/Cash";
import Clients from "./views/Clients";
import SearchView from "./views/Search";
import SettingsView from "./views/Settings";
import ActivityView from "./views/Activity";
import InsightsView from "./views/Insights";
import Markets from "./views/Markets";
import CoinDetail from "./views/CoinDetail";
import WatchlistView from "./views/WatchlistView";
import ConverterView from "./views/ConverterView";
import Portfolio from "./views/Portfolio";
import Screener from "./views/Screener";
import Compare from "./views/Compare";
import Trends from "./views/Trends";

/* Mapa tras: titulek, podtitulek, skupina, ikona a komponenta obrazovky. */
const ROUTES = {
  dashboard: {
    title: "Dashboard",
    subtitle: "Scores & overview",
    group: "Workspace",
    tone: "blue",
    icon: LayoutDashboard,
    view: Dashboard,
  },
  jobs: {
    title: "Jobs",
    subtitle: "Client pipeline",
    group: "Workspace",
    tone: "blue",
    badgeKey: "activeJobs",
    icon: BriefcaseBusiness,
    view: Jobs,
  },
  tasks: {
    title: "Tasks",
    subtitle: "Deadlines & promises",
    group: "Workspace",
    tone: "amber",
    badgeKey: "openTasks",
    icon: CheckSquare,
    view: Tasks,
  },
  clients: {
    title: "Clients",
    subtitle: "Contacts & CRM",
    group: "Workspace",
    tone: "violet",
    icon: Users,
    view: Clients,
  },
  activity: {
    title: "Activity",
    subtitle: "Recent timeline",
    group: "Workspace",
    tone: "sky",
    icon: ActivityIcon,
    view: ActivityView,
  },
  insights: {
    title: "Insights",
    subtitle: "Runway & trends",
    group: "Workspace",
    tone: "violet",
    icon: ChartNoAxesCombined,
    view: InsightsView,
  },
  cash: {
    title: "Cash",
    subtitle: "Flow & invoices",
    group: "Finance & Markets",
    tone: "blue",
    icon: Wallet,
    view: Cash,
  },
  portfolio: {
    title: "Portfolio",
    subtitle: "Holdings & P&L",
    group: "Finance & Markets",
    tone: "violet",
    icon: PieChart,
    view: Portfolio,
  },
  markets: {
    title: "Markets",
    subtitle: "Live crypto",
    group: "Finance & Markets",
    tone: "sky",
    icon: TrendingUp,
    view: Markets,
  },
  trends: {
    title: "Trends",
    subtitle: "Macro & RSI",
    group: "Finance & Markets",
    tone: "amber",
    icon: Flame,
    view: Trends,
  },
  screener: {
    title: "Screener",
    subtitle: "Custom filters",
    group: "Finance & Markets",
    tone: "blue",
    icon: SlidersHorizontal,
    view: Screener,
  },
  compare: {
    title: "Compare",
    subtitle: "Relative spread",
    group: "Finance & Markets",
    tone: "violet",
    icon: GitCompareArrows,
    view: Compare,
  },
  watchlist: {
    title: "Watchlist",
    subtitle: "Saved & alerts",
    group: "Finance & Markets",
    tone: "amber",
    badgeKey: "watchlist",
    icon: Star,
    view: WatchlistView,
  },
  converter: {
    title: "Converter",
    subtitle: "FX & crypto",
    group: "Finance & Markets",
    tone: "sky",
    icon: ArrowLeftRight,
    view: ConverterView,
  },
  search: {
    title: "Search",
    subtitle: "Find anything",
    group: "System",
    tone: "blue",
    icon: Search,
    view: SearchView,
  },
  settings: {
    title: "Settings",
    subtitle: "Theme & backup",
    group: "System",
    tone: "sky",
    icon: Settings,
    view: SettingsView,
  },
  /* Detail mince se ridi hashem #coin/<id>. */
  coin: {
    title: "Coin detail",
    subtitle: "Asset overview",
    group: "Finance & Markets",
    tone: "sky",
    icon: TrendingUp,
    view: CoinDetail,
  },
};

const SECTION_KEYS = [
  {
    group: "Workspace",
    keys: ["dashboard", "jobs", "tasks", "clients", "activity", "insights"],
  },
  {
    group: "Finance & Markets",
    keys: [
      "cash",
      "portfolio",
      "markets",
      "trends",
      "screener",
      "compare",
      "watchlist",
      "converter",
    ],
  },
  {
    group: "System",
    keys: ["search", "settings"],
  },
];

/* Struktura navigacnich sekci sdilena pro mobilni MenuSheet i desktop Sidebar. */
const NAV_SECTIONS = SECTION_KEYS.map(({ group, keys }) => ({
  group,
  items: keys.map((key) => ({
    key,
    title: ROUTES[key].title,
    subtitle: ROUTES[key].subtitle,
    tone: ROUTES[key].tone,
    badgeKey: ROUTES[key].badgeKey,
    icon: ROUTES[key].icon,
  })),
}));

/* Plochy seznam obrazovek pro globalni CommandPalette. */
const COMMAND_SCREENS = NAV_SECTIONS.flatMap((sec) =>
  sec.items.map((item) => ({ ...item, group: sec.group }))
);

const THEME_KEY = "papayai-theme";
const THEME_EVENT = "papayai-theme-change";

/* Nactena volba vzhledu, neznamy nebo chybejici stav padne na tmavy rezim. */
function readThemeChoice() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === "system" || value === "light" || value === "dark" ? value : "dark";
  } catch {
    return "dark";
  }
}

function writeThemeChoice(choice) {
  try {
    localStorage.setItem(THEME_KEY, choice);
  } catch {
    /* Uloziste neni dostupne. */
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT));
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
  if (Object.prototype.hasOwnProperty.call(ROUTES, hash)) return hash;
  if (hash.startsWith("coin/")) return "coin";
  return "dashboard";
}

function activeRows(list) {
  return Array.isArray(list) ? list.filter((row) => row && !row.smazano) : [];
}

function Shell({ mode, themeChoice, onSetThemeChoice }) {
  const [route, setRoute] = useState(currentRoute);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [navIntent, setNavIntent] = useState(null);
  const { data, toast, user } = useStore();
  const market = useMarket();

  const clearIntent = useCallback(() => setNavIntent(null), []);

  const go = useCallback((name, intent = null) => {
    window.location.hash = "#" + name;
    setRoute(name);
    setMenuOpen(false);
    setCmdkOpen(false);
    setNavIntent(intent || null);
  }, []);

  useEffect(() => {
    const onHash = () => {
      setRoute(currentRoute());
      setMenuOpen(false);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  /* Klavesova zkratka Cmd+K / Ctrl+K otevira globalni Spotlight CommandPalette. */
  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && String(event.key).toLowerCase() === "k") {
        event.preventDefault();
        setMenuOpen(false);
        setCmdkOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  /* Zive pocty ze skutecnych poli store.data a marketStore, zadna falesna cisla. */
  const counts = useMemo(() => {
    const jobs = activeRows(data && data.jobs);
    const activeJobs = jobs.filter((job) => {
      const faze = Number(job.faze);
      return !Number.isFinite(faze) || faze < 6;
    }).length;

    const openDeadlines = activeRows(data && data.deadlines).filter(
      (d) => !d.hotovo
    ).length;
    const openPromises = activeRows(data && data.promises).filter(
      (p) => !p.splneno
    ).length;
    const watchlist =
      market && Array.isArray(market.watchlist) ? market.watchlist.length : 0;

    return {
      activeJobs,
      openTasks: openDeadlines + openPromises,
      watchlist,
    };
  }, [data, market]);

  const currentMeta = ROUTES[route] || ROUTES.dashboard;
  const CurrentView = currentMeta.view;
  const toastMessage = toast ? toast.message : "";
  const toastTone = toast ? toast.tone : undefined;

  const handleQuickThemeToggle = useCallback(() => {
    onSetThemeChoice(mode === "light" ? "dark" : "light");
  }, [mode, onSetThemeChoice]);

  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const toggleMenu = useCallback(() => setMenuOpen((prev) => !prev), []);
  const openCmdk = useCallback(() => {
    setMenuOpen(false);
    setCmdkOpen(true);
  }, []);
  const closeCmdk = useCallback(() => setCmdkOpen(false), []);

  return (
    <div className="app-shell">
      <Sidebar
        route={route}
        onGo={go}
        onSearch={openCmdk}
        sections={NAV_SECTIONS}
        counts={counts}
      />
      <div className="app-main">
        <TopBar
          title={currentMeta.title}
          eyebrow={currentMeta.group}
          onSearch={openCmdk}
          mode={mode}
          onToggleTheme={handleQuickThemeToggle}
          user={user}
        />
        <main className="app-content" data-view={route}>
          <CurrentView
            intent={navIntent}
            onConsumeIntent={clearIntent}
            onNavigate={go}
          />
        </main>
      </div>
      <TabBar
        route={route}
        onGo={go}
        menuOpen={menuOpen}
        onToggleMenu={toggleMenu}
        onCloseMenu={closeMenu}
      />
      <MenuSheet
        open={menuOpen}
        onClose={closeMenu}
        route={route}
        activeTitle={currentMeta.title}
        onGo={go}
        sections={NAV_SECTIONS}
        counts={counts}
        themeChoice={themeChoice}
        onThemeChange={onSetThemeChoice}
      />
      <CommandPalette
        open={cmdkOpen}
        onClose={closeCmdk}
        screens={COMMAND_SCREENS}
        data={data}
        mode={mode}
        onNavigate={go}
        onToggleTheme={handleQuickThemeToggle}
      />
      <Toast message={toastMessage} tone={toastTone} />
    </div>
  );
}

export default function App() {
  const [themeChoice, setThemeChoice] = useState(readThemeChoice);
  const [mode, setMode] = useState(() => resolveMode(readThemeChoice()));

  useEffect(() => {
    const apply = () => {
      const nextChoice = readThemeChoice();
      const nextMode = resolveMode(nextChoice);
      setThemeChoice(nextChoice);
      setMode(nextMode);
      document.documentElement.setAttribute("data-theme", nextMode);
    };

    apply();
    window.addEventListener("storage", apply);
    window.addEventListener(THEME_EVENT, apply);

    const media =
      typeof window.matchMedia === "function"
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

  const handleSetThemeChoice = useCallback((choice) => {
    writeThemeChoice(choice);
  }, []);

  return (
    <ThemeProvider theme={mode === "light" ? lightTheme : theme}>
      <CssBaseline />
      <StoreProvider>
        <MarketProvider>
          <Shell
            mode={mode}
            themeChoice={themeChoice}
            onSetThemeChoice={handleSetThemeChoice}
          />
        </MarketProvider>
      </StoreProvider>
    </ThemeProvider>
  );
}
