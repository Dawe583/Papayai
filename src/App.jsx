/* D95 - App shell: routovani bez Capture, Apple MenuSheet, Sidebar a prepinani vzhledu.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { logBoundaryError } from "./data/errorLog";
import {
  APPEARANCE_KEY,
  THEME_EVENT,
  applyAppearanceToDom,
  readAppearance,
  resolveMode,
  writeAppearance,
} from "./themeData";
import { StoreProvider, useStore } from "./data/store";
import { MarketProvider, useMarket } from "./data/marketStore";
import { buildAttentionFeed } from "./data/scenarios";
import { jobsReadyToAutoPaid } from "./data/finance";
import { readCompanyProfile } from "./data/companyProfile";
import { readCashForecastState } from "./data/cashForecastStorage";
import { readBudgets, BUDGETS_EVENT } from "./data/budgets";
import { readLastBackupAt, backupStaleness, BACKUP_EVENT } from "./data/backupMeta";
import {
  Activity as ActivityIcon,
  ArrowLeftRight,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  CheckSquare,
  Flame,
  Landmark,
  FolderArchive,
  HandCoins,
  HardDrive,
  GitCompareArrows,
  LayoutDashboard,
  PieChart,
  Rocket,
  Search,
  Settings,
  SlidersHorizontal,
  Star,
  TrendingUp,
  Users,
  Wallet,
  ReceiptText,
} from "lucide-react";

import CommandPalette from "./components/CommandPalette";
import ShortcutsModal from "./components/ShortcutsModal";
import TabBar from "./components/TabBar";
import TopBar from "./components/TopBar";
import Sidebar from "./components/Sidebar";
import Toast from "./components/Toast";
import { AnimatePresence, MotionConfig } from "motion/react";
import { MorningBriefScheduler } from "./components/MorningBriefCard";
import MenuSheet from "./components/MenuSheet";
/* Route-level code splitting (2026-11-30): kazdy view je vlastni lazy chunk.
   Dashboard je landing route a zustava v entry chunku - bez nej by prvni
   vykresleni cekalo na dva serializovane requesty. Ostatni trasy se nactou
   az pri navigaci; sdilene moduly (store, records, MUI, komponenty) si
   esbuild vycleni do shared chunku a browser je stahne jednou. */
import Dashboard from "./views/Dashboard";

/* Deploy-race resilience (VerifyPwa P2, 2026-11-30): po nasazeni nove verze
   server stare chunky nema (Vercel rewrite vraci HTML 200 -> import() spadne
   SyntaxErrorem) a activate smazal starou cache. React.lazy cachuje rejection,
   takze jediny spolehlivy lek je reload - entry a nove chunky se pak stahnou
   v aktualni verzi. Reload se provede automaticky jedenkrat za session
   (sessionStorage pojistka proti smycce); kdyz nepomuze, zachyti root boundary. */
function lazyWithReload(factory) {
  return lazy(() =>
    factory().catch((err) => {
      const key = "papayai-chunk-reload";
      try {
        if (typeof sessionStorage !== "undefined" && !sessionStorage.getItem(key)) {
          sessionStorage.setItem(key, "1");
          window.location.reload();
          return new Promise(() => {});
        }
      } catch {
        /* storage nedostupne - nech propadnout do boundary */
      }
      throw err;
    })
  );
}
const Growth = lazyWithReload(() => import("./views/Growth"));
const Jobs = lazyWithReload(() => import("./views/Jobs"));
const Tasks = lazyWithReload(() => import("./views/Tasks"));
const Cash = lazyWithReload(() => import("./views/Cash"));
const Expenses = lazyWithReload(() => import("./views/Expenses"));
const Collections = lazyWithReload(() => import("./views/Collections"));
const AssetsView = lazyWithReload(() => import("./views/Assets"));
const Documents = lazyWithReload(() => import("./views/Documents"));
const Clients = lazyWithReload(() => import("./views/Clients"));
const SearchView = lazyWithReload(() => import("./views/Search"));
const SettingsView = lazyWithReload(() => import("./views/Settings"));
const ActivityView = lazyWithReload(() => import("./views/Activity"));
const InsightsView = lazyWithReload(() => import("./views/Insights"));
const TaxHubView = lazyWithReload(() => import("./views/TaxHub"));
const Markets = lazyWithReload(() => import("./views/Markets"));
const CoinDetail = lazyWithReload(() => import("./views/CoinDetail"));
const WatchlistView = lazyWithReload(() => import("./views/WatchlistView"));
const ConverterView = lazyWithReload(() => import("./views/ConverterView"));
const Portfolio = lazyWithReload(() => import("./views/Portfolio"));
const Screener = lazyWithReload(() => import("./views/Screener"));
const Compare = lazyWithReload(() => import("./views/Compare"));
const Trends = lazyWithReload(() => import("./views/Trends"));
const Portal = lazyWithReload(() => import("./views/Portal"));
const InvoiceShare = lazyWithReload(() => import("./views/InvoiceShare"));

/* Fallback behem nacitani route chunku - neutralni, bez layout shiftu. */
/* Per-route error boundary (polish 2026-11-30): selhani lazy chunku driv
   probublalo do root boundary a zabilo cely shell vcetne Sidebar. Takhle
   zustane navigace ziva a uzivatel muze zkusit jinou trasu nebo retry.
   lazyWithReload rejection cachuje - retry proto reloadne stranku, coz je
   jediny zpusob jak znovu vyhodnotit chunk. */
class RouteBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    logBoundaryError(error, { boundary: "route" });
  }
  render() {
    if (this.state.failed) {
      return (
        <div className="route-error" role="alert">
          <p>This section failed to load{typeof navigator !== "undefined" && !navigator.onLine ? " - you appear to be offline" : ""}.</p>
          <button type="button" className="app-btn app-btn--primary" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function RouteFallback() {
  return (
    <div className="route-fallback" aria-busy="true" aria-label="Loading">
      <div className="route-fallback__bar" />
      <div className="route-fallback__card" />
      <div className="route-fallback__row" />
      <div className="route-fallback__row" />
    </div>
  );
}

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
  growth: {
    title: "Growth",
    subtitle: "Leads, proposals & retainers",
    group: "Workspace",
    tone: "violet",
    badgeKey: "growthOpen",
    icon: Rocket,
    view: Growth,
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
  documents: {
    title: "Documents",
    subtitle: "Vault & attachments",
    group: "Workspace",
    tone: "blue",
    icon: FolderArchive,
    view: Documents,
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
  tax: {
    title: "Tax hub",
    subtitle: "Reserve, VAT & deadlines",
    group: "Workspace",
    tone: "amber",
    icon: Landmark,
    view: TaxHubView,
  },
  cash: {
    title: "Cash",
    subtitle: "Flow & invoices",
    group: "Finance & Markets",
    tone: "blue",
    icon: Wallet,
    view: Cash,
  },
  expenses: {
    title: "Expenses",
    subtitle: "Costs & margins",
    group: "Finance & Markets",
    tone: "amber",
    icon: ReceiptText,
    view: Expenses,
  },
  collections: {
    title: "Collections",
    subtitle: "Receivables workbench",
    group: "Finance & Markets",
    tone: "amber",
    icon: HandCoins,
    view: Collections,
  },
  assets: {
    title: "Assets",
    subtitle: "Depreciation register",
    group: "Finance & Markets",
    tone: "amber",
    icon: HardDrive,
    view: AssetsView,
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
    keys: ["dashboard", "growth", "jobs", "tasks", "clients", "activity", "documents", "insights", "tax"],
  },
  {
    group: "Finance & Markets",
    keys: [
      "cash",
      "expenses",
      "collections",
      "assets",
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
function currentRoute() {
  const hash = (window.location.hash || "").replace(/^#/, "");
  if (Object.prototype.hasOwnProperty.call(ROUTES, hash)) return hash;
  if (hash.startsWith("coin/")) return "coin";
  if (hash.startsWith("portal/")) return "portal";
  if (hash.startsWith("invoice/")) return "invoice";
  return "dashboard";
}

function activeRows(list) {
  return Array.isArray(list) ? list.filter((row) => row && !row.smazano) : [];
}

const PRIVACY_KEY = "papayai-privacy-v1";

function readPrivacy() {
  try {
    return localStorage.getItem(PRIVACY_KEY) === "on";
  } catch {
    return false;
  }
}

function writePrivacy(nextOn) {
  try {
    localStorage.setItem(PRIVACY_KEY, nextOn ? "on" : "off");
  } catch {
    /* private mode - jen pamet */
  }
}

function applyPrivacyToDom(nextOn) {
  if (typeof document === "undefined" || !document.documentElement) return;
  if (nextOn) document.documentElement.setAttribute("data-privacy", "true");
  else document.documentElement.removeAttribute("data-privacy");
}

function isEditableTarget(target) {
  if (!target || typeof target !== "object") return false;
  const tag = typeof target.tagName === "string" ? target.tagName.toUpperCase() : "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  if (typeof target.closest === "function") {
    return Boolean(
      target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]')
    );
  }
  return false;
}

const G_NAV_MAP = {
  d: "dashboard",
  j: "jobs",
  t: "tasks",
  c: "clients",
  f: "cash",
  e: "expenses",
  l: "collections",
  o: "documents",
  i: "insights",
  m: "markets",
  s: "settings",
};

const G_NAV_WINDOW_MS = 900;

function Shell({ mode, appearance, onSetThemeChoice, onSetPalette }) {
  const [route, setRoute] = useState(currentRoute);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [gArmed, setGArmed] = useState(false);
  const gTimerRef = useRef(null);
  const gArmedRef = useRef(false);
  const [navIntent, setNavIntent] = useState(null);
  const [privacy, setPrivacy] = useState(readPrivacy);
  const { data, toast, user, syncing, pendingCount, syncError, online, lastSyncedAt, scopeLoaded, updateRecord, notify } = useStore();
  const market = useMarket();

  /* R5 vlna 9 #2: auto-advance zakazky do Paid pri plnem uhrazeni.
     Reaktivni reconciliation projde po kazde zmene dat, idempotentni.
     Konzervativni pravidla v jobsReadyToAutoPaid (jen predane dilo faze 5,
     fixed-price plne pokryta, autoPaidAt flag zamezi boji s rucnim revertem).
     inFlight set se cisti znovunactenim - zasekly zapis neblokuje navzdy. */
  const autoPaidInFlight = useRef(new Set());
  useEffect(() => {
    if (!scopeLoaded) return;
    const jobs = data && data.jobs;
    const invoices = data && data.invoices;
    const ready = jobsReadyToAutoPaid(jobs, invoices);
    const readyIds = new Set(ready.map((j) => j && j.id));
    for (const id of Array.from(autoPaidInFlight.current)) {
      if (!readyIds.has(id)) autoPaidInFlight.current.delete(id);
    }
    for (const job of ready) {
      if (autoPaidInFlight.current.has(job.id)) continue;
      autoPaidInFlight.current.add(job.id);
      const stamp = new Date().toISOString();
      updateRecord("jobs", job.id, {
        faze: 6,
        data: { ...(job.data || {}), autoPaidAt: stamp, autoPaidFrom: 5 },
      });
      if (typeof notify === "function") {
        const label = job.nazev || job.name || job.popis || "";
        notify("Job moved to Paid - all invoices settled" + (label ? ": " + label : ""), "success");
      }
    }
  }, [data, scopeLoaded, updateRecord, notify]);

  const togglePrivacy = useCallback(() => {
    setPrivacy((prev) => {
      const next = !prev;
      writePrivacy(next);
      applyPrivacyToDom(next);
      return next;
    });
  }, []);

  useEffect(() => {
    applyPrivacyToDom(privacy);
  }, [privacy]);

  useEffect(() => {
    const onStorage = (event) => {
      if (!event || event.key === PRIVACY_KEY) {
        const next = readPrivacy();
        setPrivacy(next);
        applyPrivacyToDom(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const clearIntent = useCallback(() => setNavIntent(null), []);

  const go = useCallback((name, intent = null) => {
    window.location.hash = "#" + name;
    setRoute(name);
    setMenuOpen(false);
    setCmdkOpen(false);
    setShortcutsOpen(false);
    setNavIntent(intent || null);
    /* Kazda trasa zacina nahore. Drive se scroll z minuleho view prenasel
       (napr. #markets dole -> Tax hub uprostred). */
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const onHash = () => {
      /* Skip link meni hash na #main-content. To neni trasa: nativni skok
         na landmark nechavame bez zmeny view i bez scroll resetu. */
      const hash = (window.location.hash || "").replace(/^#/, "");
      if (hash === "main-content") return;
      setRoute(currentRoute());
      setMenuOpen(false);
      /* Hash zmena zvenku shellu (odkazy #coin/<id>, back/forward) take
         zacina nahore; vlastni restoration zadna neexistuje. */
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  /* Chunk preload: po mountu shellu ve volnem case predstavuj lazy chunky,
     aby prvni navigace na kazdy view byla instantni (modul cache browseru
     je sdilena, takze React.lazy pak rezolvuje synchronne). prime importy
     bez lazyWithReload - selhani preloadu je tiche, nikdy netriggeruje
     reload smycku. saveData/2g preload vypina. */
  useEffect(() => {
    const conn = typeof navigator !== "undefined" ? navigator.connection : null;
    if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ""))) return undefined;
    const loaders = [
      () => import("./views/Jobs"),
      () => import("./views/Cash"),
      () => import("./views/Tasks"),
      () => import("./views/Growth"),
      () => import("./views/Clients"),
      () => import("./views/Insights"),
      () => import("./views/TaxHub"),
      () => import("./views/Activity"),
      () => import("./views/Settings"),
      () => import("./views/Search"),
      () => import("./views/Markets"),
      () => import("./views/Portfolio"),
      () => import("./views/CoinDetail"),
      () => import("./views/WatchlistView"),
      () => import("./views/ConverterView"),
      () => import("./views/Screener"),
      () => import("./views/Compare"),
      () => import("./views/Trends"),
    ];
    let cancelled = false;
    let idx = 0;
    let idleId = null;
    let timeoutId = null;
    const schedule = () => {
      if (cancelled) return;
      if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
        idleId = window.requestIdleCallback(step, { timeout: 2000 });
      } else {
        timeoutId = window.setTimeout(step, 250);
      }
    };
    const step = () => {
      if (cancelled || idx >= loaders.length) return;
      const load = loaders[idx];
      idx += 1;
      load().catch(() => {}).finally(() => {
        if (!cancelled) schedule();
      });
    };
    schedule();
    return () => {
      cancelled = true;
      if (idleId !== null && typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idleId);
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, []);

  /* Klavesove zkratky: Cmd+K Spotlight, P Privacy, ? Shortcuts, G -> <pismeno> navigace (900 ms). */
  useEffect(() => {
    const disarmG = () => {
      if (gTimerRef.current) {
        window.clearTimeout(gTimerRef.current);
        gTimerRef.current = null;
      }
      gArmedRef.current = false;
      setGArmed(false);
    };

    const armG = () => {
      disarmG();
      gArmedRef.current = true;
      setGArmed(true);
      gTimerRef.current = window.setTimeout(disarmG, G_NAV_WINDOW_MS);
    };

    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && String(event.key).toLowerCase() === "k") {
        event.preventDefault();
        disarmG();
        setMenuOpen(false);
        setShortcutsOpen(false);
        setCmdkOpen((prev) => !prev);
        return;
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;

      if (event.key === "?") {
        event.preventDefault();
        disarmG();
        setMenuOpen(false);
        setCmdkOpen(false);
        setShortcutsOpen((prev) => !prev);
        return;
      }

      if (cmdkOpen || shortcutsOpen || menuOpen) return;

      const lower = String(event.key).toLowerCase();
      if (gArmedRef.current) {
        const targetRoute = G_NAV_MAP[lower];
        disarmG();
        if (targetRoute) {
          event.preventDefault();
          go(targetRoute);
          return;
        }
        if (lower === "g" && !event.shiftKey) {
          armG();
          return;
        }
        /* Nezmapovana klavesa po g-prefixu nema byt spolknuta (review infra):
           propadne dal do normalniho zpracovani, treba p pro privacy. */
      }

      if (lower === "g" && !event.shiftKey) {
        armG();
        return;
      }

      if (lower === "p" && !event.shiftKey) {
        event.preventDefault();
        togglePrivacy();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      disarmG();
    };
  }, [cmdkOpen, shortcutsOpen, menuOpen, go, togglePrivacy]);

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
    const openLeads = activeRows(data && data.leads).filter(
      (l) => l.stav !== "won" && l.stav !== "lost"
    ).length;
    const openProposals = activeRows(data && data.proposals).filter((p) => {
      const st = (p.stav || (p.data && p.data.stav) || "draft").toLowerCase();
      return st === "draft" || st === "sent";
    }).length;
    const watchlist =
      market && Array.isArray(market.watchlist) ? market.watchlist.length : 0;

    return {
      activeJobs,
      openTasks: openDeadlines + openPromises,
      growthOpen: openLeads + openProposals,
      watchlist,
    };
  }, [data, market]);

  /* readBudgets/readCashForecastState ctou localStorage mimo React - event
     bump invaliduje memo pri zmene rozpoctu v Settings bez reloadu. */
  const [budgetsVer, setBudgetsVer] = useState(0);
  useEffect(() => {
    const bump = () => setBudgetsVer((v) => v + 1);
    window.addEventListener(BUDGETS_EVENT, bump);
    window.addEventListener(BACKUP_EVENT, bump);
    window.addEventListener("storage", bump);
    return () => {
      window.removeEventListener(BUDGETS_EVENT, bump);
      window.removeEventListener(BACKUP_EVENT, bump);
      window.removeEventListener("storage", bump);
    };
  }, []);

  const notifications = useMemo(
    () =>
      buildAttentionFeed({
        deadlines: data && data.deadlines,
        promises: data && data.promises,
        invoices: data && data.invoices,
        payments: data && data.payments,
        jobs: data && data.jobs,
        subscriptions: data && data.subscriptions,
        contracts: data && data.contracts,
        cashForecast: readCashForecastState(user && user.id),
        budgets: readBudgets(user && user.id),
        backupVerdikt: backupStaleness(
          readLastBackupAt(),
          ["jobs", "invoices", "payments", "deadlines", "clients", "leads", "promises", "proposals", "contracts", "subscriptions", "notes", "contacts"]
            .reduce((sum, key) => sum + (data && Array.isArray(data[key]) ? data[key].length : 0), 0)
        ),
        vatPayer: Boolean((readCompanyProfile(undefined, user && user.id) || {}).vatPayer),
        marketAlerts: market && market.alerts,
      }),
    // budgetsVer schvalne v deps - localStorage cteni mimo React
    [data, market, user, budgetsVer]
  );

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
  const closeShortcuts = useCallback(() => setShortcutsOpen(false), []);

  /* D110 C1: client portal je verejna read-only stranka pro klienta -
     bez app shellu, navigace i prihlaseni. Token nese opravneni. */
  if (route === "portal") {
    const portalToken = (window.location.hash || "").replace(/^#portal\/?/, "");
    return (
      <Suspense fallback={<RouteFallback />}>
        <Portal token={portalToken} />
      </Suspense>
    );
  }

  /* D111: sdilena faktura je verejna stranka pro klienta - stejny model
     jako portal, bez app shellu. Token nese opravneni. */
  if (route === "invoice") {
    const invoiceToken = (window.location.hash || "").replace(/^#invoice\/?/, "");
    return (
      <Suspense fallback={<RouteFallback />}>
        <InvoiceShare token={invoiceToken} />
      </Suspense>
    );
  }

  return (
    <div className="app-shell">
      {/* Skip link: prvni Tab fokusuje odkaz, Enter skoci na hlavni obsah
          a obejde bocni navigaci. */}
      <a className="skip-link" href="#main-content">Skip to content</a>
      <MorningBriefScheduler />
      <Sidebar
        route={route}
        onGo={go}
        onSearch={openCmdk}
        sections={NAV_SECTIONS}
        counts={counts}
        sync={{ syncing, pendingCount, syncError, online, lastSyncedAt }}
      />
      <div className="app-main">
        <TopBar
          title={currentMeta.title}
          eyebrow={currentMeta.group}
          onSearch={openCmdk}
          mode={mode}
          onToggleTheme={handleQuickThemeToggle}
          privacy={privacy}
          onTogglePrivacy={togglePrivacy}
          user={user}
          notifications={notifications}
          onNavigate={go}
        />
        {/* key={route}: resetuje RouteBoundary po selhani chunku - uzivatel se
            muze vratit a chunk se zkusi znovu. Zadna vstupni animace na main:
            transform/opacity na celem view subtree vytvori ve WebKitu obri
            compositing layer, ktery pri rychlem unmount prezije jako stale
            pixely pres nasledujici view (Safari/iOS reprodukce 2026-12-10). */}
        <main
          className="app-content"
          data-view={route}
          key={route}
          id="main-content"
          tabIndex={-1}
        >
          <Suspense fallback={<RouteFallback />}>
            {/* key={route}: po selhani chunku se boundary resetuje zmenou
                trasy - uzivatel se muze vratit a chunk se zkusi znovu. */}
            <RouteBoundary key={route}>
              <CurrentView
                intent={navIntent}
                onConsumeIntent={clearIntent}
                onNavigate={go}
                onOpenSpotlight={openCmdk}
                privacy={privacy}
                onTogglePrivacy={togglePrivacy}
              />
            </RouteBoundary>
          </Suspense>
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
        themeChoice={appearance.mode}
        palette={appearance.palette}
        onThemeChange={onSetThemeChoice}
        onPaletteChange={onSetPalette}
        sync={{ syncing, pendingCount, syncError, online, lastSyncedAt }}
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
      <ShortcutsModal open={shortcutsOpen} onClose={closeShortcuts} />
      {gArmed ? (
        <div className="g-nav-indicator" aria-hidden="true">
          <kbd>G</kbd>
          <span>-&gt; D / J / T / C / F / I / M / S</span>
        </div>
      ) : null}
      {/* AnimatePresence necha toast odejit exit animaci misto tvrdeho zmizeni. */}
      <AnimatePresence mode="wait">
        {toastMessage ? (
          <Toast key={toastMessage} message={toastMessage} tone={toastTone} />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  const [appearance, setAppearance] = useState(readAppearance);
  const [mode, setMode] = useState(() => resolveMode(readAppearance().mode));

  useEffect(() => {
    const apply = () => {
      const nextAppearance = readAppearance();
      const { resolvedMode } = applyAppearanceToDom(nextAppearance);
      setAppearance(nextAppearance);
      setMode(resolvedMode);
    };
    /* Storage event se vyskytuje pri KAZDEM zapisu do localStorage z jineho
       tabu. Bez filtru klice by jakakoliv neprislusna polozka rebuildla cely
       MUI theme (review low). key === null znamena vycistene uloziste,
       i tehdy se vzhled znovu nacte. */
    const onStorage = (event) => {
      if (!event || event.key === null || event.key === APPEARANCE_KEY) apply();
    };

    apply();
    window.addEventListener("storage", onStorage);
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
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(THEME_EVENT, apply);
      if (media) {
        if (media.removeEventListener) media.removeEventListener("change", apply);
        else if (media.removeListener) media.removeListener(apply);
      }
    };
  }, []);

  const handleSetThemeChoice = useCallback((choice) => {
    writeAppearance({ mode: choice });
  }, []);

  const handleSetPalette = useCallback((palette) => {
    writeAppearance({ palette });
  }, []);

  /* Idle prefetch route chunku (2026-11-30): po vykresleni shellu se v
     requestIdleCallback zacne tahat zbytek tras na pozadi. Prepinani tras
     pak je okamzite - lazy chunk uz je v cache i vykonan. Save-Data
     a pripojeni 2g prefetch vypinaji; SW precache uz vsechno ma, takze
     jde ciste o predcasne vyhodnoceni modulu pro browser-only uzivatele. */
  useEffect(() => {
    const conn = typeof navigator !== "undefined" ? navigator.connection : null;
    if (conn && (conn.saveData || /2g/.test(conn.effectiveType || ""))) return undefined;
    const prefetchers = [
      () => import("./views/Cash"),
      () => import("./views/Jobs"),
      () => import("./views/Tasks"),
      () => import("./views/Growth"),
      () => import("./views/Clients"),
      () => import("./views/Portfolio"),
      () => import("./views/Markets"),
      () => import("./views/Settings"),
      () => import("./views/Activity"),
      () => import("./views/Insights"),
      () => import("./views/Search"),
      () => import("./views/CoinDetail"),
      () => import("./views/WatchlistView"),
      () => import("./views/ConverterView"),
      () => import("./views/Screener"),
      () => import("./views/Compare"),
      () => import("./views/Trends"),
      () => import("./views/Portal"),
      () => import("./views/InvoiceShare"),
    ];
    let cancelled = false;
    const ids = [];
    const step = (index) => {
      if (cancelled || index >= prefetchers.length) return;
      const schedule = typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback
        : (fn) => window.setTimeout(fn, 400);
      const cancel = typeof window.cancelIdleCallback === "function"
        ? window.cancelIdleCallback
        : window.clearTimeout;
      const id = schedule(() => {
        if (cancelled) return;
        prefetchers[index]().catch(() => {}).finally(() => step(index + 1));
      }, { timeout: 2000 });
      ids.push([cancel, id]);
    };
    step(0);
    return () => {
      cancelled = true;
      for (const [cancel, id] of ids) cancel(id);
    };
  }, []);



  return (
    <MotionConfig reducedMotion="user">
      <Suspense fallback={null}>
        <StoreProvider>
          <MarketProvider>
            <Shell
              mode={mode}
              appearance={appearance}
              onSetThemeChoice={handleSetThemeChoice}
              onSetPalette={handleSetPalette}
            />
          </MarketProvider>
        </StoreProvider>
      </Suspense>
    </MotionConfig>
  );
}
