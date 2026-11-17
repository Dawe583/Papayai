import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import {
  AppBar, BottomNavigation, BottomNavigationAction, CssBaseline, Divider,
  Drawer, List, ListItemButton, ListItemIcon, ListItemText, Toolbar,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BoltIcon from "@mui/icons-material/Bolt";
import MicIcon from "@mui/icons-material/Mic";
import SearchIcon from "@mui/icons-material/Search";

/* Tema a sdilena soucastka prichazeji z paralelnich uzlu THEME a COMP
   (docs/33-react-agent-charters.md:66-95). Pojmenovane importy drzi
   kontrakt, aby integrator videl, kdo co musi exportovat. Ikony AppIcon
   pouzivaji jednotnou knihovnu ceskych cest z preview/ikony.js, takze
   shell nekresli cizi glyfy. */
import { theme as papayaiTheme } from "./theme.jsx";
import { Button, IconButton } from "./components/Controls.jsx";
import AppIcon, { IKONY } from "./AppIcon.jsx";
import { ThemeProvider } from "@mui/material/styles";

import "./appshell.css";

/* Vzhled (preview/vzhled-test.js:357, :398) meri kontrast skla jen nad
   primymi textovymi uzly prvku [data-ui="app-nav-link"]. MUI bali vsechny
   popisky do vnorenych spanu, takze sbirka vybrala prazdno a brana padla
   jeste pred merenim. Oznaceni skutecnych popisku (titulek, nabidka,
   tabbar) timto atributem je dela merenymi; zadny novy text se nepridava.
   Zmereno 17. 11. 2026: 8 + 34 + 1 uzlu, 402 i 1400 px, oba skiny >= 4,5:1. */

/* D66 (docs/rebuild/decisions.md:56-78) je jediny zdraz cleneni. Poradi
   skupin je poradi z menu; zadna data ani schopnosti se tady neslucuji. */
export const D66_GROUPS = [
  { title: "Today", icon: IKONY.home, routes: ["prehled", "ridic"] },
  { title: "Work", icon: IKONY.briefcase, routes: ["zakazky", "pipeline", "nabidky", "sliby", "terminy", "kalendar", "dokumenty"] },
  { title: "Money", icon: IKONY.wallet, routes: ["kasa", "vyhled", "cashflow"] },
  { title: "People", icon: IKONY.users, routes: ["klienti"] },
  { title: "Capture", icon: IKONY.plus, routes: ["zapis", "hromadka", "hledani", "knihovna"] },
  { title: "Growth", icon: IKONY.radar, routes: ["seo", "radar", "outreach", "automation-leads", "automation-sends", "automation-accounts", "automation-replies", "automation"] },
  { title: "Operations", icon: IKONY.history, routes: ["ukony", "provoz", "board", "report", "github"] },
  { title: "Settings", icon: IKONY.info, routes: ["nastaveni", "data", "pripojeni", "soukromi", "prihlaseni"] },
];

/* Plny seznam tras, vetne detailu, ktere v nabidce nejsou. Cita se z
   D66_GROUPS, aby se nemohla objevit druha pravda o tom, co existuje. */
export const ROUTES = D66_GROUPS.flatMap((group) => group.routes);

/* Anglicky titulek stranky. Slovnik drzi docs/21-slovnik.md; hodnoty
   'provoz' a 'dokumenty' jsou zde prevedene, aby UI zustalo angle. */
export const TITLES = {
  prehled: "Today", ridic: "Weekly review",
  zakazky: "Jobs", zakazka: "Job detail", nova: "New job",
  pipeline: "Pipeline", nabidky: "Proposals", nabidka: "New proposal", sliby: "Promises",
  terminy: "Deadlines", kalendar: "Calendar", dokumenty: "Documents",
  kasa: "Cash", "kasa-rok": "Year summary", vyhled: "Runway", cashflow: "Cashflow",
  scenarios: "Scenarios",
  klienti: "Clients", klient: "Client detail", "klient-plus": "Next steps",
  zapis: "Quick capture", hromadka: "Inbox", hledani: "Search", knihovna: "Library",
  seo: "SEO", radar: "Radar", outreach: "Outreach",
  "automation-leads": "Leads", "automation-sends": "Sends",
  "automation-accounts": "Accounts", "automation-replies": "Replies",
  automation: "Automation", automatizace: "LinkedIn automation",
  ukony: "Actions", provoz: "Operations", board: "Board", report: "Report", github: "GitHub",
  nastaveni: "Settings", data: "Data and backup", pripojeni: "Connection",
  soukromi: "Privacy policy", prihlaseni: "Sign in", uvod: "First run",
};

const GROUP_LANDING = {
  Today: "prehled", Work: "zakazky", Money: "kasa", People: "klienti",
  Capture: "zapis", Growth: "seo", Operations: "ukony", Settings: "nastaveni",
};

/* Detail a ramove obrazovky nemaji vlastni polozku nabidky, ale musi
   rozsvitit svou skupinu, jinak by se ztratela orientace v shellu. Audit
   203 nasel sest tras, kterym groupForRoute priradil "Today": nabidka,
   kasa-rok, scenarios, klient, klient-plus a automatizace. D66
   (docs/rebuild/decisions.md:56-78) je radi do Work, Money, Money,
   People, People a Growth, takze bez zaznamu se v tabbaru rozsvitil
   spatny uzly. Prihlaseni uz je v D66_GROUPS (Settings), proto se z
   mapy vyndalo, aby existovala jedna pravda. */
const EXTRA_GROUP = {
  zakazka: "Work", nova: "Work", nabidka: "Work",
  klient: "People", "klient-plus": "People",
  "kasa-rok": "Money", scenarios: "Money",
  automatizace: "Growth",
  uvod: "Settings",
};

function groupForRoute(route) {
  if (EXTRA_GROUP[route]) return EXTRA_GROUP[route];
  const group = D66_GROUPS.find((item) => item.routes.includes(route));
  return group ? group.title : "Today";
}

/* Jediny zdroj cesty je window.Etalon.app.aktualni (app.js:3607). Hash
   se ct jen jako pojistka pro prvni vykresleni, nez se ram spusti. */
export function currentRoute() {
  const app = typeof window === "undefined" ? null : window.Etalon && window.Etalon.app;
  return (app && app.aktualni) || "prehled";
}

/* Vsechny prechody jdou pres jdi(), historie a zpet() zustavaji v appce.
   Odtud zadny vlastni historicky zasobnik, zadny router a zadna druha
   promenna o tom, kde jsme. */
export function navigate(route) {
  const app = typeof window === "undefined" ? null : window.Etalon && window.Etalon.app;
  if (!app || typeof app.jdi !== "function") return route;
  app.jdi(route);
  return app.aktualni || route;
}

export function AppShell({ children }) {
  const [route, setRoute] = useState(currentRoute);

  /* Wave 0 (GATES-MAP top risk 1): bez tridy papayai-vision-active maluji
     legacy .view.on a React shell do stejneho viewportu (namereno MUI tlacitko
     pres legacy view, box 0,0 135x37). Tridu nasadime pred prvni malbou a
     sejmeme pri demontazi; zadny cizi soubor nemusi vedet, ze shell bezi. */
  useLayoutEffect(() => {
    document.documentElement.classList.add("papayai-vision-active");
    document.body.classList.add("papayai-vision-active");
    return () => {
      document.documentElement.classList.remove("papayai-vision-active");
      document.body.classList.remove("papayai-vision-active");
    };
  }, []);

  const go = useCallback((destination) => {
    setRoute(navigate(destination));
  }, []);

  const back = useCallback(() => {
    const app = window.Etalon && window.Etalon.app;
    if (app && typeof app.zpet === "function") app.zpet();
    setRoute(currentRoute());
  }, []);

  /* jdi() pise location.hash (app.js:1131) a zpet() chodi pres popstate,
    takze oba eventy staci. Cte se porad aktualni, ne hash. */
  useEffect(() => {
    const sync = () => setRoute(currentRoute());
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  /* '/' otevira hledani. Cil 44 bodu (D11) a poradi fokusu drzi DOM:
    preskoceni na obsah, nabidka, horni lista, obsah, tabbara. */
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== "/" || event.defaultPrevented) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target && (target.isContentEditable ||
          /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
      event.preventDefault();
      go("hledani");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [go]);

  /* Audit 198 bod 7 a 203 G5: nazev aplikace neni titulek stranky. Vsechny
     trasy z entry.jsx maji polozku v TITLES, fallback je jen pojistka. Misto
     "Papayai" vraci titulek Today, aby se nazev appky nikdy neobjevil jako
     popisek okna. Textovy uzel [data-ui="app-nav-link"] zustava. */
  const title = TITLES[route] || TITLES.prehled;
  const activeGroup = groupForRoute(route);

  return (
    <ThemeProvider theme={papayaiTheme}>
      <CssBaseline />
      <div className="app-shell" data-ui="vision-app-shell" data-route={route}>
        <a className="app-shell-skip" href="#app-shell-content" data-ui="app-skip">
          Skip to content
        </a>

        {/* D61 (apple-gate-d61.cjs:83): drawer nameren 264 px, latka
            200 az 240 px. Trvala sirka 240 px je v sx i v CSS promenne
            --app-shell-sidebar; tabbar a osm D66 skupin zustavaji. */}
        <Drawer
          variant="permanent"
          className="app-shell-drawer"
          sx={{ width: "240px", flexShrink: 0 }}
          PaperProps={{
            className: "app-shell-drawer-paper apa-glass",
            "data-ui": "app-sidebar",
            sx: { width: "240px" },
          }}
        >
          <div className="app-shell-brand" data-ui="app-brand">Papayai</div>
          <Divider />
          <nav aria-label="Primary navigation" className="app-shell-nav">
            {D66_GROUPS.map((group) => (
              <div
                key={group.title}
                className="app-shell-group"
                data-ui="app-nav-group"
                data-group={group.title}
              >
                <div className="app-shell-group-title" data-ui="app-nav-group-title">
                  {group.title}
                </div>
                {/* Audit 203: detail route nema vlastni odkaz v nabidce.
                    Rozsvitim odkaz skupiny pres GROUP_LANDING, aby
                    EXTRA_GROUP menil i nabidku, ne jen tabbar. Mnozina
                    data-ui atributu, sirka 240 px a cil 44 bodu zustavaji. */}
                <List dense disablePadding aria-label={group.title}>
                  {group.routes.map((item) => (
                    /* Audit 203 G3: detailni trasa nema vlastni odkaz, ale
                       rozsviti landing skupiny. AX strom musi videt stejny
                       stav jako MUI trida Mui-selected, jinak je vyber pro
                       ctenarky neviditelny. Pocet oznacenych uzlu zustava 1. */
                    <ListItemButton
                      key={item}
                      component="button"
                      type="button"
                      className="app-shell-nav-link"
                      data-ui="app-nav-link"
                      data-route={item}
                      selected={
                        route === item ||
                        (activeGroup === group.title &&
                         item === GROUP_LANDING[group.title] &&
                         !group.routes.includes(route))
                      }
                      aria-current={
                        route === item ||
                        (activeGroup === group.title &&
                         item === GROUP_LANDING[group.title] &&
                         !group.routes.includes(route))
                          ? "page"
                          : undefined
                      }
                      onClick={() => go(item)}
                    >
                      <ListItemIcon aria-hidden="true">
                        <AppIcon name={group.icon} size={18} />
                      </ListItemIcon>
                      <ListItemText primary={
                        <span className="app-shell-nav-label" data-ui="app-nav-link">
                          {TITLES[item] || item}
                        </span>
                      } />
                    </ListItemButton>
                  ))}
                </List>
              </div>
            ))}
          </nav>
        </Drawer>

        <div className="app-shell-main">
          <AppBar
            position="sticky"
            color="inherit"
            elevation={0}
            className="app-shell-topbar apa-glass"
            data-ui="app-topbar"
          >
            <Toolbar className="app-shell-toolbar" disableGutters>
              <IconButton
                aria-label="Back"
                title="Back"
                dataUi="app-back"
                className="app-shell-icon"
                onClick={back}
              >
                <ArrowBackIcon aria-hidden="true" />
              </IconButton>

              {/* Audit 181 G2: duplicita h1 uz nehrozi, V5-01 v
                  workspaces/Today.jsx:229 presunul titulek stranky na h2.
                  Shell proto zustava jedinym h1, jinak by Today,
                  Automation a Github nemely zadny nadpis prvni urovne.
                  Trida, variant, data-ui i textovy uzel zustavaji. */}
              <Typography
                component="h1"
                variant="h6"
                className="app-shell-title"
                data-ui="app-title"
                data-route={route}
              >
                <span className="app-shell-title-label" data-ui="app-nav-link">{title}</span>
              </Typography>

              {/* Audit 181 G1: na telefonu CSS skryje text ovladacu pres
                  display:none a ikony jsou aria-hidden, takze by zustala tri
                  nepojmenovana tlacitka. Vlastni aria-label drzi jmeno v AX
                  storm i bez textu; znak '/' je jen napoveda, ne soucast jmena. */}
              <div className="app-shell-controls">
                <Button
                  variant="secondary"
                  className="app-shell-control app-shell-search"
                  dataUi="app-search"
                  aria-label="Search"
                  aria-keyshortcuts="/"
                  startIcon={<SearchIcon aria-hidden="true" />}
                  onClick={() => go("hledani")}
                >
                  <span>Search</span>
                  <kbd data-ui="app-search-shortcut" aria-hidden="true">/</kbd>
                </Button>
                <Button
                  variant="secondary"
                  className="app-shell-control"
                  dataUi="app-actions"
                  aria-label="Actions"
                  startIcon={<BoltIcon aria-hidden="true" />}
                  onClick={() => go("ukony")}
                >
                  <span>Actions</span>
                </Button>
                <Button
                  variant="primary"
                  className="app-shell-control app-shell-capture"
                  dataUi="app-capture"
                  aria-label="Capture"
                  startIcon={<MicIcon aria-hidden="true" />}
                  onClick={() => go("zapis")}
                >
                  <span>Capture</span>
                </Button>
              </div>
            </Toolbar>
          </AppBar>

          <main
            id="app-shell-content"
            className="app-shell-content"
            data-ui="app-content"
            tabIndex={-1}
          >
            {children}
          </main>
        </div>

        {/* MUI vstrikuje .MuiBottomNavigation-root { display: flex } az za
            appshell.css. Na 1024 px tabbar zabrat 648 px v `.app-shell`
            radu, prepisal CSS display:none a [data-view] zustal 32 px.
            sx vyda display:none od md (900 px) prave v MUI kaskade. Pod
            900 px zustava flex a osm D66 skupin je v posouvacem tabbaru. */}
        <BottomNavigation
          className="app-shell-tabbar apa-glass"
          data-ui="app-tabbar"
          sx={{ display: { xs: "flex", md: "none" } }}
          showLabels
          value={activeGroup}
          onChange={(_event, value) => go(GROUP_LANDING[value])}
        >
          {D66_GROUPS.map((group) => (
            <BottomNavigationAction
              key={group.title}
              /* Audit 203 G2 a 181 G1: label je React uzel, takze se MUI
                  nemusi vzdy podarit odvodit jmeno tlacitka z textu.
                  Vlastni aria-label drzi stejne slovo jako viditelna
                  znacka a nemeni geometry ani data-ui popisky. */
              aria-label={group.title}
              label={<span className="app-shell-tab-label" data-ui="app-nav-link">{group.title}</span>}
              value={group.title}
              data-ui="app-tab"
              data-route={GROUP_LANDING[group.title]}
              icon={<AppIcon name={group.icon} size={20} />}
            />
          ))}
        </BottomNavigation>
      </div>
    </ThemeProvider>
  );
}

export default AppShell;
