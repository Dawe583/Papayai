import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Breadcrumbs as MuiBreadcrumbs } from "@mui/material";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import MenuIcon from "@mui/icons-material/Menu";
import MenuOpenIcon from "@mui/icons-material/MenuOpen";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SearchIcon from "@mui/icons-material/Search";
import SettingsIcon from "@mui/icons-material/Settings";
import CloseIcon from "@mui/icons-material/Close";
import AppBar from "@mui/material/AppBar";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CssBaseline from "@mui/material/CssBaseline";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import Toolbar from "@mui/material/Toolbar";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiInput from "components/VuiInput";
import VuiTypography from "components/VuiTypography";
import SimmmpleLogo from "examples/Icons/SimmmpleLogo";
import SidenavCollapse from "examples/Sidenav/SidenavCollapse";
import SidenavRoot from "examples/Sidenav/SidenavRoot";
import {
  card as sidenavCard,
  cardContent as sidenavCardContent,
  cardIconBox,
} from "examples/Sidenav/styles/sidenavCard";
import {
  navbar,
  navbarContainer,
  navbarIconButton,
  navbarMobileMenu,
  navbarRow,
} from "examples/Navbars/DashboardNavbar/styles";
import {
  VisionUIControllerProvider,
  useVisionUIController,
  setMiniSidenav,
  setTransparentSidenav,
  setTransparentNavbar,
} from "context";
import AppIcon from "./AppIcon.jsx";
import DriverWorkspace from "./DriverWorkspace.jsx";
import JobsWorkspace from "./JobsWorkspace.jsx";
import JobDetailWorkspace from "./JobDetailWorkspace.jsx";
import TodayWorkspace from "./TodayWorkspace.jsx";
import NewJobWorkspace from "./NewJobWorkspace.jsx";
import ActionsWorkspace from "./ActionsWorkspace.jsx";
import DocumentsWorkspace from "./DocumentsWorkspace.jsx";
import CashWorkspace from "./CashWorkspace.jsx";
import RunwayWorkspace from "./RunwayWorkspace.jsx";
import CashflowWorkspace from "./CashflowWorkspace.jsx";
import PeopleWorkspace from "./PeopleWorkspace.jsx";
import PipelineWorkspace from "./PipelineWorkspace.jsx";
import ProposalsWorkspace from "./ProposalsWorkspace.jsx";
import PromisesWorkspace from "./PromisesWorkspace.jsx";
import DeadlinesWorkspace from "./DeadlinesWorkspace.jsx";
import CalendarWorkspace from "./CalendarWorkspace.jsx";
import {
  SeoWorkspace, RadarWorkspace, OutreachWorkspace,
  AutomationLeadsWorkspace, AutomationSendsWorkspace,
  AutomationAccountsWorkspace, AutomationRepliesWorkspace,
  AutomationWorkspace,
} from "./GrowthWorkspaces.jsx";
import {
  ProvozWorkspace, BoardWorkspace, ReportWorkspace, GithubWorkspace,
} from "./OperationsWorkspaces.jsx";
import {
  NastaveniWorkspace, DataWorkspace, PripojeniWorkspace,
  SoukromiWorkspace, PrihlaseniWorkspace, UvodWorkspace,
} from "./SettingsWorkspaces.jsx";
import CaptureWorkspace from "./CaptureWorkspace.jsx";

const MENU_GROUPS = [
  { title: "Today", routes: ["prehled", "ridic"] },
  { title: "Work", routes: ["zakazky", "pipeline", "nabidky", "sliby", "terminy", "kalendar", "dokumenty"] },
  { title: "Money", routes: ["kasa", "vyhled", "cashflow"] },
  { title: "People", routes: ["klienti"] },
  { title: "Capture", routes: ["zapis", "hromadka", "hledani", "knihovna"] },
  {
    title: "Growth",
    routes: [
      "seo", "radar", "outreach", "automation-leads", "automation-sends",
      "automation-accounts", "automation-replies", "automation",
    ],
  },
  { title: "Operations", routes: ["ukony", "provoz", "board", "report", "github"] },
  { title: "Settings", routes: ["nastaveni", "data", "pripojeni", "soukromi", "prihlaseni"] },
];

const MIGRATED_ROUTES = new Set(["prehled", "ridic", "zakazky", "zakazka", "nova", "ukony", "dokumenty", "kasa", "vyhled", "cashflow", "klienti", "sliby", "pipeline", "nabidky", "terminy", "kalendar", "seo", "radar", "outreach", "automation-leads", "automation-sends", "automation-accounts", "automation-replies", "automation", "provoz", "board", "report", "github", "nastaveni", "data", "pripojeni", "soukromi", "prihlaseni", "uvod", "zapis", "hromadka", "hledani", "knihovna"]);
const TITLES = { prehled: "Today", ridic: "Weekly review", zakazky: "Jobs", zakazka: "Job detail", nova: "New job", ukony: "Actions", dokumenty: "Documents", kasa: "Cash", vyhled: "Runway", cashflow: "Cashflow", klienti: "Clients", sliby: "Promises", pipeline: "Pipeline", nabidky: "Proposals", terminy: "Deadlines", kalendar: "Calendar", seo: "SEO", radar: "Radar", outreach: "Outreach", "automation-leads": "Leads", "automation-sends": "Sends", "automation-accounts": "Accounts", "automation-replies": "Replies", automation: "Automation", provoz: "Provoz", board: "Board", report: "Report", github: "GitHub", nastaveni: "Settings", data: "Data and backup", pripojeni: "Connection", soukromi: "Privacy policy", prihlaseni: "Sign in", uvod: "First run", zapis: "Quick capture", hromadka: "Inbox", hledani: "Search", knihovna: "Library" };
const WORKSPACES = {
  prehled: TodayWorkspace,
  ridic: DriverWorkspace,
  zakazky: JobsWorkspace,
  zakazka: JobDetailWorkspace,
  nova: NewJobWorkspace,
  ukony: ActionsWorkspace,
  dokumenty: DocumentsWorkspace,
  kasa: CashWorkspace,
  vyhled: RunwayWorkspace,
  cashflow: CashflowWorkspace,
  klienti: PeopleWorkspace,
  nabidky: ProposalsWorkspace,
  pipeline: PipelineWorkspace,
  sliby: PromisesWorkspace,
  terminy: DeadlinesWorkspace,
  kalendar: CalendarWorkspace,
  seo: SeoWorkspace,
  radar: RadarWorkspace,
  outreach: OutreachWorkspace,
  "automation-leads": AutomationLeadsWorkspace,
  "automation-sends": AutomationSendsWorkspace,
  "automation-accounts": AutomationAccountsWorkspace,
  "automation-replies": AutomationRepliesWorkspace,
  automation: AutomationWorkspace,
  provoz: ProvozWorkspace,
  board: BoardWorkspace,
  report: ReportWorkspace,
  github: GithubWorkspace,
  nastaveni: NastaveniWorkspace,
  data: DataWorkspace,
  pripojeni: PripojeniWorkspace,
  soukromi: SoukromiWorkspace,
  prihlaseni: PrihlaseniWorkspace,
  uvod: UvodWorkspace,
  zapis: CaptureWorkspace,
  hromadka: CaptureWorkspace,
  hledani: CaptureWorkspace,
  knihovna: CaptureWorkspace,
};
const ICONS = {
  prehled: "home",
  ridic: "chart-column",
  zakazky: "chart-column",
  ukony: "chart-column",
  vyhled: "radar",
  kasa: "wallet",
  hromadka: "file-text",
  klienti: "users",
  pipeline: "chart-column",
  nabidky: "file-text",
  sliby: "file-text",
  dokumenty: "file-text",
  seo: "radar",
  github: "info",
  board: "home",
  report: "chart-column",
  "automation-leads": "users",
  "automation-sends": "radar",
  "automation-accounts": "users",
  cashflow: "chart-column",
  automation: "info",
  nastaveni: "info",
  data: "file-text",
  pripojeni: "info",
  soukromi: "file-text",
  prihlaseni: "file-text",
};

function currentRoute() {
  return window.Etalon?.app?.aktualni || (location.hash || "").slice(1).split(":")[0];
}

function navigate(route) {
  const app = window.Etalon?.app;
  if (app && typeof app.jdi === "function") app.jdi(route);
}

const SYSTEM_MODULES = {
  dokumenty: { jm: "Documents", kam: "dokumenty" },
  data: { jm: "Data and backup", kam: "data" },
  pripojeni: { jm: "GitHub connection", kam: "pripojeni" },
  soukromi: { jm: "Privacy policy", kam: "soukromi" },
  prihlaseni: { jm: "Sign in", kam: "prihlaseni" },
  knihovna: { jm: "Library", kam: "knihovna" },
};

function moduleFor(route) {
  if (route === "prehled") return { jm: "Today", kam: route };
  if (route === "ridic") return { jm: "Weekly review", kam: route };
  if (route === "ukony") return { jm: "Actions", kam: route };
  if (SYSTEM_MODULES[route]) return SYSTEM_MODULES[route];
  const modules = window.Etalon?.data?.MODULY || [];
  return modules.find((item) => item.kam === route) || null;
}

function menuGroups(hasAccount) {
  return MENU_GROUPS.map((group) => ({
    title: group.title,
    items: group.routes
      .filter((route) => route !== "prihlaseni" || !hasAccount)
      .map(moduleFor)
      .filter(Boolean),
  })).filter((group) => group.items.length > 0);
}

function signedIn() {
  try {
    return !!window.Etalon?.ucet?.mam?.();
  } catch {
    return false;
  }
}

function PapayaiSidebar({ route, onNavigate }) {
  const [controller, dispatch] = useVisionUIController();
  const { miniSidenav, transparentSidenav, sidenavColor } = controller;
  const activeRoute = route === "zakazka" || route === "nova" ? "zakazky" : route;
  const hasAccount = signedIn();
  const groups = menuGroups(hasAccount);
  const accountLabel = hasAccount ? "Signed in" : "Not signed in";

  useEffect(() => {
    const resize = () => setMiniSidenav(dispatch, window.innerWidth < 1200);
    window.addEventListener("resize", resize);
    const onKey = (event) => {
      if (event.key === "Escape" && !miniSidenav && window.innerWidth < 1200) {
        setMiniSidenav(dispatch, true);
      }
    };
    window.addEventListener("keydown", onKey);
    resize();
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKey);
    };
  }, [dispatch, miniSidenav]);

  useEffect(() => {
    if (window.innerWidth < 1440) setTransparentSidenav(dispatch, false);
  }, [dispatch]);

  return (
    <SidenavRoot
      data-ui="vision-sidenav"
      variant="permanent"
      ownerState={{ transparentSidenav, miniSidenav }}
      aria-label="Primary navigation"
    >
      <VuiBox
        pt={3.5}
        pb={0.5}
        px={4}
        textAlign="center"
        sx={{ overflow: "unset !important" }}
      >
        <VuiBox
          display={{ xs: "block", xl: "none" }}
          position="absolute"
          top={0}
          right={0}
          p={1.625}
        >
          <IconButton
            size="small"
            aria-label="Close sidebar"
            onClick={() => setMiniSidenav(dispatch, true)}
          >
            <CloseIcon fontSize="small" aria-hidden="true" />
          </IconButton>
        </VuiBox>
        <VuiBox
          component="a"
          href="#prehled"
          display="flex"
          alignItems="center"
          justifyContent="center"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("prehled");
          }}
          sx={{ color: "inherit", textDecoration: "none" }}
        >
          <VuiBox display="flex" mr={1}><SimmmpleLogo size="24px" /></VuiBox>
          <VuiTypography variant="button" textGradient color="logo" fontSize={14} letterSpacing={2} fontWeight="medium">
            Papayai
          </VuiTypography>
        </VuiBox>
      </VuiBox>
      <Divider light />
      <List aria-label="Papayai modules">
        {groups.flatMap((group) => [
          <VuiBox
            key={`${group.title}-heading`}
            component="li"
            sx={{ listStyle: "none" }}
          >
            <VuiTypography
              color="white"
              display="block"
              variant="caption"
              fontWeight="bold"
              textTransform="uppercase"
              pl={3}
              mt={2}
              mb={1}
              ml={1}
            >
              {group.title}
            </VuiTypography>
          </VuiBox>,
          ...group.items.map((item) => {
            const iconName = ICONS[item.kam] || "info";
            return (
              <SidenavCollapse
                key={item.kam}
                component="a"
                className="papayai-nav-link"
                href={`#${item.kam}`}
                data-route={item.kam}
                aria-current={activeRoute === item.kam ? "page" : undefined}
                name={item.jm}
                icon={<AppIcon name={iconName} size={15} barva="currentColor" />}
                color="info"
                active={activeRoute === item.kam}
                noCollapse
                onClick={(event) => {
                  if (event.defaultPrevented || event.button !== 0 ||
                      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  onNavigate(item.kam);
                }}
              />
            );
          }),
        ])}
      </List>
      <VuiBox my={2} mx={2} mt="auto" sx={{ pt: 2 }}>
        <Card sx={(theme) => sidenavCard(theme, { miniSidenav })}>
          <CardContent sx={(theme) => sidenavCardContent(theme, { sidenavColor })}>
            <VuiBox
              bgColor="white"
              width="2rem"
              height="2rem"
              borderRadius="md"
              shadow="md"
              mb={2}
              sx={cardIconBox}
            >
              <AppIcon name="users" size={18} barva="var(--neu-focus)" aria-hidden="true" />
            </VuiBox>
            <VuiBox lineHeight={1}>
              <VuiTypography variant="h6" color="white">Account</VuiTypography>
              <VuiBox mb={1.825} mt={-1}>
                <VuiTypography variant="caption" color="white" fontWeight="regular">
                  {accountLabel}
                </VuiTypography>
              </VuiBox>
              <VuiButton
                size="small"
                variant="gradient"
                color="info"
                fullWidth
                onClick={() => onNavigate(hasAccount ? "nastaveni" : "prihlaseni")}
              >
                {hasAccount ? "Settings" : "Sign in"}
              </VuiButton>
            </VuiBox>
          </CardContent>
        </Card>
      </VuiBox>
    </SidenavRoot>
  );
}

function PapayaiNavbar({ route, title, onNavigate }) {
  const searchKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onNavigate("hledani");
    }
  };
  const [controller, dispatch] = useVisionUIController();
  const { miniSidenav, fixedNavbar, transparentNavbar } = controller;
  const [navbarType, setNavbarType] = useState();
  const accountRoute = signedIn() ? "nastaveni" : "prihlaseni";

  useEffect(() => {
    setNavbarType(fixedNavbar ? "sticky" : "static");
    const updateTransparency = () => {
      setTransparentNavbar(dispatch, (fixedNavbar && window.scrollY === 0) || !fixedNavbar);
    };
    window.addEventListener("scroll", updateTransparency);
    updateTransparency();
    return () => window.removeEventListener("scroll", updateTransparency);
  }, [dispatch, fixedNavbar]);

  const followHome = (event) => {
    const link = event.target.closest?.("a");
    if (!link) return;
    event.preventDefault();
    event.stopPropagation();
    onNavigate("prehled");
  };

  return (
    <AppBar
      data-ui="vision-navbar"
      position={navbarType}
      color="inherit"
      sx={(theme) => navbar(theme, { transparentNavbar, absolute: false, light: true })}
    >
      <Toolbar sx={(theme) => navbarContainer(theme)}>
        <VuiBox
          color="inherit"
          mb={{ xs: 1, md: 0 }}
          sx={(theme) => navbarRow(theme, { isMini: false })}
          onClickCapture={followHome}
        >
          <VuiBox data-ui="vision-navbar-title" data-route={route} mr={{ xs: 0, xl: 8 }}>
            <MuiBreadcrumbs
              sx={{
                "& .MuiBreadcrumbs-separator": {
                  color: ({ palette: { white } }) => white.main,
                },
              }}
            >
              <VuiBox
                component="a"
                href="#prehled"
                data-route="prehled"
                aria-label="Home"
                sx={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  minWidth: 44,
                  minHeight: 44,
                  textDecoration: "none",
                }}
              >
                <VuiTypography component="span" variant="body2" color="white" opacity={0.8} sx={{ lineHeight: 0 }}>
                  <AppIcon name="home" size={15} barva="currentColor" />
                </VuiTypography>
              </VuiBox>
              <VuiTypography
                variant="button"
                fontWeight="regular"
                textTransform="capitalize"
                color="white"
                aria-current={route === "prehled" ? "page" : undefined}
                sx={{ lineHeight: 0 }}
              >
                {title.replace("-", " ")}
              </VuiTypography>
            </MuiBreadcrumbs>
            <VuiTypography data-ui="vision-navbar-heading" fontWeight="bold" textTransform="capitalize" variant="h6" color="white" noWrap>
              {title.replace("-", " ")}
            </VuiTypography>
          </VuiBox>
        </VuiBox>
        <VuiBox sx={(theme) => navbarRow(theme, { isMini: false })}>
          <VuiBox pr={1}>
            <VuiInput
              aria-label="Search Papayai"
              placeholder="Type here..."
              icon={{ component: <SearchIcon fontSize="small" />, direction: "left" }}
              readOnly
              onClick={() => onNavigate("hledani")}
              onKeyDown={searchKeyDown}
              sx={({ breakpoints }) => ({
                [breakpoints.down("sm")]: { maxWidth: "80px" },
                [breakpoints.only("sm")]: { maxWidth: "80px" },
                backgroundColor: "info.main !important",
                cursor: "pointer",
              })}
            />
          </VuiBox>
          <VuiBox color="white" display="flex" alignItems="center">
            <IconButton
              size="small"
              color="inherit"
              aria-label={signedIn() ? "Account settings" : "Sign in"}
              title={signedIn() ? "Account settings" : "Sign in"}
              sx={navbarIconButton}
              onClick={() => onNavigate(accountRoute)}
            >
              <AccountCircleIcon data-ui="vision-account-icon" fontSize="small" />
              <VuiTypography variant="button" fontWeight="medium" color="white">
                {signedIn() ? "Account" : "Sign in"}
              </VuiTypography>
            </IconButton>
            <IconButton
              size="small"
              color="inherit"
              aria-label={miniSidenav ? "Open navigation" : "Close navigation"}
              sx={navbarMobileMenu}
              onClick={() => setMiniSidenav(dispatch, !miniSidenav)}
            >
              {miniSidenav ? <MenuOpenIcon fontSize="small" /> : <MenuIcon fontSize="small" />}
            </IconButton>
            <IconButton
              size="small"
              color="inherit"
              aria-label="Settings"
              title="Settings"
              sx={navbarIconButton}
              onClick={() => onNavigate("nastaveni")}
            >
              <SettingsIcon fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              color="inherit"
              aria-label="Radar alerts"
              title="Radar alerts"
              sx={navbarIconButton}
              onClick={() => onNavigate("radar")}
            >
              <NotificationsIcon fontSize="small" />
            </IconButton>
          </VuiBox>
        </VuiBox>
      </Toolbar>
    </AppBar>
  );
}

function DashboardLayout({ route, title, onNavigate, children }) {
  const [controller] = useVisionUIController();
  const { miniSidenav } = controller;

  return (
    <VuiBox
      data-ui="vision-dashboard-layout"
      sx={({ breakpoints, transitions, functions: { pxToRem } }) => ({
        p: 3,
        position: "relative",
        [breakpoints.between("lg", "xl")]: {
          marginLeft: miniSidenav ? 0 : pxToRem(274),
          transition: transitions.create(["margin-left", "margin-right"], {
            easing: transitions.easing.easeInOut,
            duration: transitions.duration.standard,
          }),
        },
        [breakpoints.up("xl")]: {
          marginLeft: miniSidenav ? pxToRem(120) : pxToRem(274),
          transition: transitions.create(["margin-left", "margin-right"], {
            easing: transitions.easing.easeInOut,
            duration: transitions.duration.standard,
          }),
        },
      })}
    >
      <PapayaiNavbar route={route} title={title} onNavigate={onNavigate} />
      <VuiBox py={3}>{children}</VuiBox>
      <VuiBox component="footer" display="flex" justifyContent="space-between" py={2}>
        <VuiTypography variant="caption" color="text">Papayai</VuiTypography>
        <VuiTypography variant="caption" color="text">Private work dashboard</VuiTypography>
      </VuiBox>
    </VuiBox>
  );
}

function VisionApplication() {
  const [route, setRoute] = useState(currentRoute);
  const [locked, setLocked] = useState(() => !!document.querySelector(".zamek.on"));
  const [invoiceDraftRequest, setInvoiceDraftRequest] = useState(null);
  const invoiceDraftRequestSequence = useRef(0);
  const [, dispatch] = useVisionUIController();
  const active = MIGRATED_ROUTES.has(route) && !locked;

  useEffect(() => {
    const syncRoute = () => setRoute(currentRoute());
    const openInvoiceDraft = (event) => {
      const jobId = event.detail?.jobId || null;
      setInvoiceDraftRequest({
        id: ++invoiceDraftRequestSequence.current,
        jobId,
      });
      navigate("kasa");
      setRoute("kasa");
    };
    window.addEventListener("hashchange", syncRoute);
    window.addEventListener("popstate", syncRoute);
    window.addEventListener("papayai:open-invoice-draft", openInvoiceDraft);
    syncRoute();
    return () => {
      window.removeEventListener("hashchange", syncRoute);
      window.removeEventListener("popstate", syncRoute);
      window.removeEventListener("papayai:open-invoice-draft", openInvoiceDraft);
    };
  }, []);
  useEffect(() => {
    const handleKeyDown = (event) => {
      // Cmd/Ctrl + K → Search (Papayai hledání)
      if ((event.metaKey || event.ctrlKey) && event.key === "k") {
        event.preventDefault();
        navigate("hledani");
      }
      // Escape → Zavřít všechny otevřené dialogy (plátky)
      if (event.key === "Escape") {
        const dialogs = document.querySelectorAll(".app-sheet-overlay");
        dialogs.forEach((d) => d.remove());
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);
  useEffect(() => {
    const lock = document.querySelector(".zamek");
    if (!lock) return undefined;
    const observer = new MutationObserver(() => setLocked(lock.classList.contains("on")));
    observer.observe(lock, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    document.documentElement.classList.toggle("papayai-vision-active", active);
    document.body.classList.toggle("papayai-vision-active", active);
    return () => {
      document.documentElement.classList.remove("papayai-vision-active");
      document.body.classList.remove("papayai-vision-active");
    };
  }, [active]);
  useEffect(() => {
    if (!active) return;
    document.documentElement.scrollTop = 0;
    document.scrollingElement.scrollTop = 0;
  }, [active, route]);

  if (!active) return null;
  const onNavigate = (destination) => {
    navigate(destination);
    setRoute(currentRoute());
    if (window.innerWidth < 1200) setMiniSidenav(dispatch, true);
  };

  const Workspace = WORKSPACES[route] || ActionsWorkspace;
  const workspaceProps = route === "ridic"
    ? { embedded: true }
    : route === "kasa"
      ? { invoiceDraftRequest, onInvoiceDraftClose: () => setInvoiceDraftRequest(null) }
      : ["zapis", "hromadka", "hledani", "knihovna"].includes(route)
        ? { route }
        : {};
  return (
    <>
      <CssBaseline />
      <div className="papayai-vision-app" data-ui="vision-app-shell" data-route={route}>
        <PapayaiSidebar route={route} onNavigate={onNavigate} />
        <DashboardLayout route={route} title={TITLES[route]} onNavigate={onNavigate}>
          <Workspace {...workspaceProps} />
        </DashboardLayout>
      </div>
    </>
  );
}

export default function VisionApp() {
  return (
    <VisionUIControllerProvider>
      <VisionApplication />
    </VisionUIControllerProvider>
  );
}
