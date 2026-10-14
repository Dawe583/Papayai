import { useEffect, useLayoutEffect, useState } from "react";
import AppBar from "@mui/material/AppBar";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import CssBaseline from "@mui/material/CssBaseline";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import Toolbar from "@mui/material/Toolbar";
import AccountCircleIcon from "@mui/icons-material/AccountCircle";
import CloseIcon from "@mui/icons-material/Close";
import MenuIcon from "@mui/icons-material/Menu";
import NotificationsIcon from "@mui/icons-material/Notifications";
import SearchIcon from "@mui/icons-material/Search";
import SettingsIcon from "@mui/icons-material/Settings";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiInput from "components/VuiInput";
import VuiTypography from "components/VuiTypography";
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
} from "context";
import {
  BsCreditCardFill,
  BsFillPersonFill,
} from "react-icons/bs";
import {
  IoBuild,
  IoDocumentText,
  IoHome,
  IoRocketSharp,
  IoStatsChart,
} from "react-icons/io5";
import DriverWorkspace from "./DriverWorkspace.jsx";
import JobsWorkspace from "./JobsWorkspace.jsx";
import JobDetailWorkspace from "./JobDetailWorkspace.jsx";
import OverviewWorkspace from "./OverviewWorkspace.jsx";
import NewJobWorkspace from "./NewJobWorkspace.jsx";

const MENU_GROUPS = [
  { title: "Focus", routes: ["prehled", "ridic", "zakazky", "vyhled", "kasa", "hromadka"] },
  { title: "Work", routes: ["klienti", "pipeline", "nabidky", "sliby", "kalendar"] },
  {
    title: "Tools",
    routes: [
      "seo", "github", "board", "report", "automation-leads", "automation-sends",
      "automation-accounts", "automation-replies", "automation", "nastaveni",
    ],
  },
  { title: "Account pages", routes: ["data", "pripojeni", "soukromi", "prihlaseni"] },
];

const MIGRATED_ROUTES = new Set(["prehled", "ridic", "zakazky", "zakazka", "nova"]);
const TITLES = { prehled: "Overview", ridic: "Driver overview", zakazky: "Jobs", zakazka: "Job detail", nova: "New job" };
const ICONS = {
  prehled: IoHome,
  ridic: IoStatsChart,
  zakazky: IoDocumentText,
  vyhled: IoStatsChart,
  kasa: BsCreditCardFill,
  hromadka: IoDocumentText,
  klienti: BsFillPersonFill,
  pipeline: IoStatsChart,
  nabidky: IoDocumentText,
  sliby: IoDocumentText,
  kalendar: IoStatsChart,
  seo: IoRocketSharp,
  github: IoBuild,
  board: IoHome,
  report: IoDocumentText,
  "automation-leads": BsFillPersonFill,
  "automation-sends": IoRocketSharp,
  "automation-accounts": BsFillPersonFill,
  "automation-replies": IoDocumentText,
  automation: IoBuild,
  nastaveni: IoBuild,
  data: IoDocumentText,
  pripojeni: IoBuild,
  soukromi: IoDocumentText,
  prihlaseni: BsFillPersonFill,
};

function currentRoute() {
  return window.Etalon?.app?.aktualni || (location.hash || "").slice(1).split(":")[0];
}

function navigate(route) {
  const app = window.Etalon?.app;
  if (app && typeof app.jdi === "function") app.jdi(route);
}

const SYSTEM_MODULES = {
  data: { jm: "Data and backup", kam: "data" },
  pripojeni: { jm: "GitHub connection", kam: "pripojeni" },
  soukromi: { jm: "Privacy policy", kam: "soukromi" },
  prihlaseni: { jm: "Sign in", kam: "prihlaseni" },
};

function moduleFor(route) {
  if (route === "ridic") return { jm: "Driver overview", kam: route };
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
    resize();
    return () => window.removeEventListener("resize", resize);
  }, [dispatch]);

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
        <VuiTypography
          variant="button"
          textGradient
          color="logo"
          fontSize={14}
          letterSpacing={2}
          fontWeight="medium"
          sx={{ margin: "0 auto" }}
        >
          Papayai
        </VuiTypography>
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
            const IconGlyph = ICONS[item.kam] || IoBuild;
            return (
              <SidenavCollapse
                key={item.kam}
                component="a"
                className="papayai-nav-link"
                href={`#${item.kam}`}
                data-route={item.kam}
                aria-current={activeRoute === item.kam ? "page" : undefined}
                name={item.jm}
                icon={<IconGlyph size="15px" color="inherit" />}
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
              <BsFillPersonFill size="18px" color="#0075ff" aria-hidden="true" />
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

function PapayaiNavbar({ title, onNavigate }) {
  const searchKeyDown = (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onNavigate("hledani");
    }
  };
  const [controller, dispatch] = useVisionUIController();
  const { miniSidenav } = controller;
  const accountRoute = signedIn() ? "nastaveni" : "prihlaseni";

  return (
    <AppBar
      data-ui="vision-navbar"
      position="sticky"
      color="inherit"
      sx={(theme) => navbar(theme, { transparentNavbar: true, absolute: false, light: false })}
    >
      <Toolbar sx={(theme) => navbarContainer(theme)}>
        <VuiBox color="inherit" mb={{ xs: 1, md: 0 }} sx={(theme) => navbarRow(theme, { isMini: false })}>
          <VuiBox>
            <VuiTypography variant="caption" color="text">Papayai</VuiTypography>
            <VuiTypography variant="h6" color="white">{title}</VuiTypography>
          </VuiBox>
        </VuiBox>
        <VuiBox sx={(theme) => navbarRow(theme, { isMini: false })}>
          <VuiBox pr={1}>
            <VuiInput
              aria-label="Search Papayai"
              placeholder="Search"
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
              <AccountCircleIcon fontSize="small" />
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
              <MenuIcon fontSize="small" />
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

function DashboardLayout({ title, onNavigate, children }) {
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
      <PapayaiNavbar title={title} onNavigate={onNavigate} />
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
  const [, dispatch] = useVisionUIController();
  const active = MIGRATED_ROUTES.has(route) && !locked;

  useEffect(() => {
    const syncRoute = () => setRoute(currentRoute());
    window.addEventListener("hashchange", syncRoute);
    window.addEventListener("popstate", syncRoute);
    syncRoute();
    return () => {
      window.removeEventListener("hashchange", syncRoute);
      window.removeEventListener("popstate", syncRoute);
    };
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

  return (
    <>
      <CssBaseline />
      <div className="papayai-vision-app" data-ui="vision-app-shell">
        <PapayaiSidebar route={route} onNavigate={onNavigate} />
        <DashboardLayout title={TITLES[route]} onNavigate={onNavigate}>
          {route === "prehled" ? <OverviewWorkspace /> : route === "ridic" ? <DriverWorkspace /> : route === "zakazky" ? <JobsWorkspace /> : route === "zakazka" ? <JobDetailWorkspace /> : <NewJobWorkspace />}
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
