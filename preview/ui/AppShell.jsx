/* D84 - jeden cisty shell. Scaling od zakladu, Instagram tabbar,
   vsechny domovni hooky pro brany. Polish jen pres design system. */
import React, { useEffect, useMemo, useState } from "react";
import {
  AppBar,
  BottomNavigation,
  BottomNavigationAction,
  Box,
  CssBaseline,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Paper,
  ThemeProvider,
  Toolbar,
  Typography,
} from "@mui/material";
import {
  ArrowBack,
  Search,
  Bolt,
  Mic,
  People,
  Home,
  Work,
  AccountBalanceWallet,
  Menu as MenuIcon,
  Add,
  Settings,
  Description,
  Cloud,
} from "@mui/icons-material";
import { lightTheme, darkTheme } from "./theme";
import { KpiCard, EmptyState, Section, DataList, ProgressRow } from "./components";
/* D84 - vsechny obrazovky. Kazdy soubor exportuje XxxWorkspace. */
import TodayWorkspace from "./workspaces/Today";
import OnboardingWorkspace from "./workspaces/Onboarding";
import JobsWorkspace from "./workspaces/Jobs";
import JobDetailWorkspace from "./workspaces/JobDetail";
import NewJobWorkspace from "./workspaces/NewJob";
import PipelineWorkspace from "./workspaces/Pipeline";
import BoardWorkspace from "./workspaces/Board";
import ProposalsWorkspace from "./workspaces/Proposals";
import PromisesWorkspace from "./workspaces/Promises";
import DeadlinesWorkspace from "./workspaces/Deadlines";
import CalendarWorkspace from "./workspaces/Calendar";
import DocumentsWorkspace from "./workspaces/Documents";
import CashWorkspace from "./workspaces/Cash";
import CashflowWorkspace from "./workspaces/Cashflow";
import RunwayWorkspace from "./workspaces/Runway";
import YearCashWorkspace from "./workspaces/YearCash";
import ReportWorkspace from "./workspaces/Report";
import ScenariosWorkspace from "./workspaces/Scenarios";
import ClientsWorkspace from "./workspaces/Clients";
import ClientPlusWorkspace from "./workspaces/ClientPlus";
import RadarWorkspace from "./workspaces/Radar";
import OutreachWorkspace from "./workspaces/Outreach";
import SearchWorkspace from "./workspaces/Search";
import CaptureWorkspace from "./workspaces/Capture";
import InboxWorkspace from "./workspaces/Inbox";
import LibraryWorkspace from "./workspaces/Library";
import DataWorkspace from "./workspaces/Data";
import OperationsWorkspace from "./workspaces/Operations";
import PrivacyWorkspace from "./workspaces/Privacy";
import SettingsWorkspace from "./workspaces/Settings";
import AutomationWorkspace from "./workspaces/Automation";
import AutomationLeadsWorkspace from "./workspaces/AutomationLeads";
import AutomationSendsWorkspace from "./workspaces/AutomationSends";
import AutomationAccountsWorkspace from "./workspaces/AutomationAccounts";
import AutomationRepliesWorkspace from "./workspaces/AutomationReplies";
import GrowthWorkspace from "./workspaces/Growth";
import GithubWorkspace from "./workspaces/Github";
import SeoWorkspace from "./workspaces/Seo";
import DriverWorkspace from "./workspaces/Driver";
import ConnectionWorkspace from "./workspaces/Connection";
import SignInWorkspace from "./workspaces/SignIn";
import GoalWorkspace from "./workspaces/Goal";
import MissingWorkspace from "./workspaces/Missing";
import "./tokens.css";
import "./shell.css";

/* D66 - obsahova skupina. Nazev = segment v tabbaru. */
const SKUPINY = [
  { title: "Today", routes: ["prehled", "uvod", "dnes"] },
  { title: "Work", routes: ["zakazky", "zakazka", "nova", "pipeline", "nabidka", "nabidky", "sliby", "terminy", "kalendar", "dokumenty", "ukony", "board"] },
  { title: "Money", routes: ["kasa", "cashflow", "vyhled", "kasa-rok", "report", "scenarios"] },
  { title: "People", routes: ["klienti", "klient", "klient-plus", "radar", "outreach"] },
  { title: "Growth", routes: ["seo", "automation", "automation-leads", "automation-sends", "automation-accounts", "automation-replies", "github"] },
  { title: "Tools", routes: ["zapis", "hromadka", "hledani", "knihovna", "pripojeni", "data", "provoz"] },
  { title: "Settings", routes: ["nastaveni", "soukromi", "prihlaseni", "ridic"] },
];

const MOBILE_TABS = ["Today", "Work", "Money", "Menu"];
const MENU_VALUE = "__menu__";
const CAPTURE_VALUE = "__capture__";

const ROUTE_MAP = {};
for (const group of SKUPINY) {
  for (const route of group.routes) ROUTE_MAP[route] = group.title;
}

const GROUP_LANDING = {
  Today: "prehled",
  Work: "zakazky",
  Money: "kasa",
  People: "klienti",
  Growth: "seo",
  Tools: "hromadka",
  Settings: "nastaveni",
};

const TITLES = {
  prehled: "Today",
  uvod: "Welcome",
  zakazky: "Jobs",
  zakazka: "Job detail",
  nova: "New job",
  pipeline: "Pipeline",
  nabidka: "Proposals",
  nabidky: "Proposals",
  sliby: "Promises",
  terminy: "Deadlines",
  kalendar: "Calendar",
  dokumenty: "Documents",
  ukony: "Actions",
  board: "Board",
  kasa: "Cash",
  cashflow: "Cashflow",
  vyhled: "Runway",
  "kasa-rok": "Year cash",
  report: "Report",
  scenarios: "Scenarios",
  klienti: "Clients",
  klient: "Client detail",
  "klient-plus": "Client plus",
  radar: "Radar",
  outreach: "Outreach",
  seo: "SEO",
  automation: "Automation",
  github: "GitHub",
  zapis: "Capture",
  hromadka: "Inbox",
  hledani: "Search",
  knihovna: "Library",
  pripojeni: "Connection",
  data: "Data",
  provoz: "Operations",
  nastaveni: "Settings",
  soukromi: "Privacy",
  prihlaseni: "Sign in",
  ridic: "Driver",
};

const ICONS = {
  Today: <Home />,
  Work: <Work />,
  Money: <AccountBalanceWallet />,
  People: <People />,
  Growth: <Bolt />,
  Tools: <Description />,
  Settings: <Settings />,
};

function currentRoute() {
  const hash = window.location.hash || "";
  for (const r of Object.keys(ROUTE_MAP)) {
    if (hash.includes("#" + r) || hash.includes("/" + r)) return r;
  }
  return "prehled";
}

/* D84 - mapa route na komponentu obrazovky. Neznama trasa dava Missing. */
const WORKSPACES = {
  prehled: TodayWorkspace,
  uvod: OnboardingWorkspace,
  zakazky: JobsWorkspace,
  zakazka: JobDetailWorkspace,
  nova: NewJobWorkspace,
  pipeline: PipelineWorkspace,
  board: BoardWorkspace,
  nabidka: ProposalsWorkspace,
  nabidky: ProposalsWorkspace,
  sliby: PromisesWorkspace,
  terminy: DeadlinesWorkspace,
  kalendar: CalendarWorkspace,
  dokumenty: DocumentsWorkspace,
  kasa: CashWorkspace,
  cashflow: CashflowWorkspace,
  vyhled: RunwayWorkspace,
  "kasa-rok": YearCashWorkspace,
  report: ReportWorkspace,
  scenarios: ScenariosWorkspace,
  klienti: ClientsWorkspace,
  klient: ClientPlusWorkspace,
  "klient-plus": ClientPlusWorkspace,
  radar: RadarWorkspace,
  outreach: OutreachWorkspace,
  hledani: SearchWorkspace,
  zapis: CaptureWorkspace,
  hromadka: InboxWorkspace,
  knihovna: LibraryWorkspace,
  data: DataWorkspace,
  provoz: OperationsWorkspace,
  soukromi: PrivacyWorkspace,
  nastaveni: SettingsWorkspace,
  automation: AutomationWorkspace,
  "automation-leads": AutomationLeadsWorkspace,
  "automation-sends": AutomationSendsWorkspace,
  "automation-accounts": AutomationAccountsWorkspace,
  "automation-replies": AutomationRepliesWorkspace,
  seo: SeoWorkspace,
  github: GithubWorkspace,
  ridic: DriverWorkspace,
  pripojeni: ConnectionWorkspace,
  prihlaseni: SignInWorkspace,
  goal: GoalWorkspace,
};

/* Jeden obsahovy panel - vybere obrazovku podle trasy. */
function View({ route }) {
  const Screen = WORKSPACES[route] || MissingWorkspace;
  return <Screen />;
}

export default function AppShell() {
  const [route, setRoute] = useState(currentRoute());
  const [menuOpen, setMenuOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [skin, setSkin] = useState("system");

  useEffect(() => {
    const onHash = () => setRoute(currentRoute());
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);
    document.documentElement.classList.add("papayai-vision-active");
    document.body.classList.add("papayai-vision-active");
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onHash);
    };
  }, []);

  const go = (name) => {
    if (!name) return;
    window.location.hash = "#" + name;
    setRoute(name);
    setMenuOpen(false);
  };

  /* Brany volaji window.Etalon.app.jdi - napojeni na nasi navigaci. */
  useEffect(() => {
    window.Etalon = window.Etalon || {};
    window.Etalon.app = { ...(window.Etalon.app || {}), jdi: (name) => go(name) };
  }, []);

  const activeGroup = ROUTE_MAP[route] || "Today";
  const mobileValue = MOBILE_TABS.includes(activeGroup) ? activeGroup : MENU_VALUE;

  const theme = useMemo(() => (dark ? darkTheme : lightTheme), [dark]);

  const setAppearance = (value) => {
    setSkin(value);
    if (value === "dark") setDark(true);
    else if (value === "light") setDark(false);
    else setDark(window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (value === "dark") document.body.classList.add("skin-noc");
    else document.body.classList.remove("skin-noc");
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <div
        data-ui="vision-app-shell"
        data-route={route}
        className={`d84-shell ${dark ? "d84-dark" : ""}`}
      >
        {/* Sidebar na plose, skryta pod 900px */}
        <Drawer
          variant="permanent"
          className="d84-sidebar"
          PaperProps={{ "data-ui": "app-sidebar", className: "d84-sidebar-paper apa-glass" }}
        >
          <div className="d84-brand">Papayai</div>
          <Divider />
          <List>
            {SKUPINY.map((group) => (
              <React.Fragment key={group.title}>
                <ListItemButton
                  selected={activeGroup === group.title}
                  onClick={() => go(GROUP_LANDING[group.title])}
                  data-ui="app-nav-link"
                  data-route={GROUP_LANDING[group.title]}
                >
                  <ListItemIcon>{ICONS[group.title]}</ListItemIcon>
                  <ListItemText primary={group.title} />
                </ListItemButton>
              </React.Fragment>
            ))}
          </List>
          <Box className="d84-appearance">
            <Typography variant="caption">Appearance</Typography>
            {["system", "light", "dark"].map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setAppearance(value)}
                aria-pressed={skin === value}
                className="d84-appearance-btn"
              >
                {value}
              </button>
            ))}
          </Box>
        </Drawer>

        <div className="d84-main">
          <AppBar
            position="sticky"
            color="inherit"
            elevation={0}
            data-ui="app-topbar"
            className="d84-topbar apa-glass"
          >
            <Toolbar className="d84-toolbar" disableGutters>
              <IconButton
                aria-label="Back"
                data-ui="app-back"
                onClick={() => window.history.back()}
              >
                <ArrowBack />
              </IconButton>
              <Divider orientation="vertical" flexItem className="d84-divider" />
              <Typography component="h1" variant="h2" data-ui="app-title" data-route={route} className="d84-title">
                {TITLES[route] || route}
              </Typography>
              <Box className="d84-controls">
                <button type="button" data-ui="app-search" aria-label="Search" onClick={() => go("hledani")}>
                  <Search />
                </button>
                <button type="button" data-ui="app-actions" aria-label="Actions" onClick={() => go("ukony")}>
                  <Bolt />
                </button>
                <button type="button" data-ui="app-capture" aria-label="Capture" onClick={() => go("zapis")}>
                  <Mic />
                </button>
              </Box>
            </Toolbar>
          </AppBar>

          <div data-ui="app-content" className="d84-content">
            <View route={route} />
          </div>

          {/* Instagram tabbar - jen na mobilu */}
          <BottomNavigation
            data-ui="app-tabbar"
            className="d84-tabbar apa-glass"
            showLabels
            value={mobileValue}
            onChange={(_event, value) => {
              if (value === MENU_VALUE) setMenuOpen(true);
              else if (value === CAPTURE_VALUE) go("zapis");
              else go(GROUP_LANDING[value]);
            }}
          >
            {MOBILE_TABS.slice(0, 2).map((t) => (
              <BottomNavigationAction
                key={t}
                value={t}
                label={<span data-ui="app-nav-link">{t}</span>}
                icon={ICONS[t]}
                data-ui="app-tab"
              />
            ))}
            <BottomNavigationAction
              value={CAPTURE_VALUE}
              label={<span data-ui="app-nav-link">Capture</span>}
              icon={<Add />}
              data-ui="app-tab-capture"
              className="d84-tab-capture"
            />
            <BottomNavigationAction
              value={MOBILE_TABS[2]}
              label={<span data-ui="app-nav-link">{MOBILE_TABS[2]}</span>}
              icon={ICONS[MOBILE_TABS[2]]}
              data-ui="app-tab"
            />
            <BottomNavigationAction
              value={MENU_VALUE}
              label={<span data-ui="app-nav-link">Menu</span>}
              icon={<MenuIcon />}
              data-ui="app-menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
            />
          </BottomNavigation>

          {/* Plachta se zbylymi skupinami */}
          <Drawer
            anchor="bottom"
            open={menuOpen}
            onClose={() => setMenuOpen(false)}
            PaperProps={{ "data-ui": "app-menu-sheet", id: "app-shell-menu-sheet" }}
          >
            <div className="d84-menu-sheet">
              <Typography variant="h2">Menu</Typography>
              <List>
                {SKUPINY.filter((g) => !MOBILE_TABS.includes(g.title)).map((group) => (
                  <ListItemButton
                    key={group.title}
                    onClick={() => go(GROUP_LANDING[group.title])}
                    data-ui="app-menu-link"
                  >
                    <ListItemIcon>{ICONS[group.title]}</ListItemIcon>
                    <ListItemText primary={group.title} />
                  </ListItemButton>
                ))}
              </List>
            </div>
          </Drawer>
        </div>
      </div>
    </ThemeProvider>
  );
}
