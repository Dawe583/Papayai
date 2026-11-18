import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  AppBar, BottomNavigation, BottomNavigationAction, CssBaseline, Divider,
  Drawer, List, ListItemButton, ListItemIcon, ListItemText, Toolbar,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BoltIcon from "@mui/icons-material/Bolt";
import MicIcon from "@mui/icons-material/Mic";
import SearchIcon from "@mui/icons-material/Search";
/* D83 modrovy redesign: nove glyfy z lucide-react. Plus je stredovy Capture,
   ctyri pozice nesou Home, Briefcase, Wallet a Menu ikonu. */
import { Home, Briefcase, Wallet, Menu as MenuIcon, Plus } from "lucide-react";

/* Tema a sdilena soucastka prichazeji z paralelnich uzlu THEME a COMP
   (docs/33-react-agent-charters.md:66-95). Pojmenovane importy drzi
   kontrakt, aby integrator videl, kdo co musi exportovat. Ikony AppIcon
   pouzivaji jednotnou knihovnu ceskych cest z preview/ikony.js, takze
   shell nekresli cizi glyfy. D79 povoluje jen MUI Material a tokeny
   --apa-*, zadne nove runtime deps (docs/rebuild/decisions.md, D79). */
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
   Zmereno 17. 11. 2026: 8 + 34 + 1 uzlu, 402 i 1400 px, oba skiny >= 4,5:1.
   D79 zachovava vsechny tyto uzly, jen meni jejich vykresleni pres sx
   z --apa-* tokenu. */

/* D66 (docs/rebuild/decisions.md:56-78) je jediny zdraz cleneni. Poradi
   skupin je poradi z menu; zadna data ani schopnosti se tady neslucuji.
   D79 rusi vizualni cast D73, ale productove D66 (8 skupin) zustava. */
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

/* Ucet v React liste. Legacy spoustec zil jen ve skrytem docku
   (app.js:438-459, .q-ucet-spoust / .q-ucet-nabidka) a ux-states-test.js:738
   ho stale hleda pres '.view.on', ktery je v React sestaveni skryty
   (shell.css:24). Tento port ma vlastni data-ui kotvu, aby migrace selectoru
   mela na co navazat bez zmeny geometrie ci pravidel brany. */
const ACCOUNT_MENU_ID = "app-shell-account-menu";
const ACCOUNT_TRIGGER_ID = "app-shell-account-trigger";
const ACCOUNT_ITEMS = [
  { label: "Profile", route: "nastaveni" },
  { label: "People", route: "klienti" },
  { label: "Sync", route: "pripojeni" },
];

/* Polozky nabidky jsou pouze tlacitka s 44 body a tokeny zadnou novou barvou. */
const ACCOUNT_ITEM_STYLE = {
  display: "block",
  width: "100%",
  minHeight: "var(--apa-touch)",
  padding: "0 var(--apa-s3)",
  border: 0,
  background: "transparent",
  color: "inherit",
  textAlign: "left",
  cursor: "pointer",
  font: "inherit",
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

/* D83 (spec 284, radky 14-19): Instagram lista ma pet pozic. Tri primarni
   D66 skupiny (Today, Work, Money) sedi po stranach, doprostred prichazi
   vyvysene Capture tlacitko a petou pozici je Menu. People se presouva do
   plachty, kde zustavaji i Growth, Operations, Settings a Capture. D66 zustava
   kompletni, zadna skupina se neztratila. Ctyri taby po 44 px a stred 56 px
   davaji 232 px, tedy pohodlne pod 375 px bez vodorovneho posunu. */
const MOBILE_TABS = ["Today", "Work", "Money"];
const MENU_VALUE = "__menu__";
const CAPTURE_VALUE = "__capture__";
const MOBILE_GROUPS = D66_GROUPS.filter((group) => MOBILE_TABS.indexOf(group.title) !== -1);
const OVERFLOW_GROUPS = D66_GROUPS.filter((group) => MOBILE_TABS.indexOf(group.title) === -1);

/* D83: mapa ctyr vedlejsich tabu na nove lucide glyfy. D66 icon (AppIcon)
   zustava v nabidce a v plachte, tady ho nahrazuje jednotna sada tahu. */
const TAB_ICONS = { Today: Home, Work: Briefcase, Money: Wallet };

/* D83: maly modry indikator aktivni polozky. Je dekorativni, proto nese
   aria-hidden a do AX stromu ani do textuomeru neprispiva. */
const AKTIVNI_TECKA = {
  display: "block",
  width: 6,
  height: 6,
  margin: "2px auto 0",
  borderRadius: "50%",
  background: "#1a73d6",
};

/* Jeden ring fokusu pro vsechny nove ovladace. Hodnoty jsou odkazy na
   --apa-* tokeny, zadna nova barva a zadny hex v tomto objektu (theme.jsx:22).
   Barvy tabbaru z D83 jsou mimo ring a zustavaji v palete specifikace. */
const RUZNY_FOKUS = {
  "&:focus-visible": {
    outline: "var(--apa-focus-width) solid var(--apa-focus)",
    outlineOffset: "var(--apa-focus-offset)",
  },
};

/* Vlastnik 246: trida liquid na tele (app.js:2355) musi ridit i React sklo.
   Drive ji cetl jen skryty legacy dock, takze vsechny tri nosice .apa-glass
   zustaly pruhledne i po vypnuti: namereno rgba(255, 255, 255, 0.72) a
   blur(20px) saturate(1.8) v obou stavech. Specificita (0,3,1) prepise
   .app-shell-*.apa-glass (0,2,0) z appshell.css i globalni .apa-glass (0,1,0)
   z theme.jsx. Kdyz je sklo zapnute, pravidlo neplati a material zustava
   podle D79. Tri nosice, 44 bodu, D66 skupiny a data-ui se nemeni. */
const SKLO_BEZ_LIQUID = `
  body:not(.liquid) [data-ui="app-sidebar"].apa-glass,
  body:not(.liquid) [data-ui="app-topbar"].apa-glass,
  body:not(.liquid) [data-ui="app-tabbar"].apa-glass {
    background: var(--apa-surface);
    border-color: var(--apa-separator);
    box-shadow: none;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
`;

export function AppShell({ children }) {
  const [route, setRoute] = useState(currentRoute);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);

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

  const closeMenu = useCallback(() => setMenuOpen(false), []);

  /* Escape i klik mimo zavrou nabidku uctu a vrate fokus na spoustec,
     stejne jako legacy dock (app.js:439-446). Posluchac se pripojuje az
     po otevreni, aby prvni klik na spoustec nabidku hned nezavrel. */
  const zavriUcet = useCallback((vratFokus) => {
    setAccountOpen(false);
    if (vratFokus) document.getElementById(ACCOUNT_TRIGGER_ID)?.focus();
  }, []);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault();
        zavriUcet(true);
      }
    };
    const onPointerDown = (event) => {
      const box = accountRef.current;
      if (box && !box.contains(event.target)) zavriUcet(true);
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [accountOpen, zavriUcet]);

  const goFromMenu = useCallback((destination) => {
    setMenuOpen(false);
    go(destination);
  }, [go]);

  /* jdi() pise location.hash (app.js:1131) a zpet() chodi pres popstate,
     takze oba eventy staci. Cte se porad aktualni, ne hash. */
  useEffect(() => {
    const sync = () => {
      setMenuOpen(false);
      setAccountOpen(false);
      setRoute(currentRoute());
    };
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
      /* Otevrena plachta by po prechodu na hledani zustala viset nad
         obsahem. Zavreme ji driv nez jdi zmeni trasu; zadny novy event. */
      setMenuOpen(false);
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
  /* Capture ma vlastni stredove tlacitko, proto dostane svou hodnotu a
     nerozsviti Menu, kdyz je otevreny zapis (D83). */
  const mobileValue =
    activeGroup === "Capture"
      ? CAPTURE_VALUE
      : MOBILE_TABS.indexOf(activeGroup) !== -1
        ? activeGroup
        : MENU_VALUE;

  /* D83: jedna karta tabbaru. Barvu, sirku i tecku zapisujeme inline, aby
     prebily stary selektor appshell.css (0,2,0), ktery tento uzel drzi a
     my ho v tomto uzlu nevlastnime. data-ui a aria-label zustavaji. */
  const tabbarKarta = (group) => {
    const isActive = mobileValue === group.title;
    const Icon = TAB_ICONS[group.title];
    return (
      <BottomNavigationAction
        key={group.title}
        aria-label={group.title}
        label={
          <span className="app-shell-tab-label" data-ui="app-nav-link">
            {group.title}
            {isActive ? <span aria-hidden="true" style={AKTIVNI_TECKA} /> : null}
          </span>
        }
        value={group.title}
        data-ui="app-tab"
        data-route={GROUP_LANDING[group.title]}
        icon={Icon ? <Icon size={22} strokeWidth={2} aria-hidden="true" /> : <AppIcon name={group.icon} size={20} dynamic />}
        style={{
          color: isActive ? "#1a73d6" : "#5a6675",
          minWidth: 44,
          flex: "1 1 0",
        }}
      />
    );
  };

  return (
    <ThemeProvider theme={papayaiTheme}>
      <style>{SKLO_BEZ_LIQUID}</style>
      <CssBaseline />
      <div className="app-shell" data-ui="vision-app-shell" data-route={route}>
        <a className="app-shell-skip" href="#app-shell-content" data-ui="app-skip">
          Skip to content
        </a>

        {/* D61 (apple-gate-d61.cjs:83): drawer nameren 264 px, latka
            200 az 240 px. Trvala sirka 240 px je v sx i v CSS promenne
            --app-shell-sidebar; tabbar a osm D66 skupin zustavaji.
            D79: brand dostava nemenny znak bez textu, aby textovy uzel
            app-brand zustal presne "Papayai" a zadna brana necetla cizi
            slovo. Novy je jen vypocitany odraz materialu, ne nova kuz. */}
        <Drawer
          variant="permanent"
          className="app-shell-drawer"
          sx={{ width: "240px", flexShrink: 0 }}
          PaperProps={{
            className: "app-shell-drawer-paper apa-glass",
            "data-ui": "app-sidebar",
            sx: {
              width: "240px",
              color: "var(--apa-text)",
              background: "var(--apa-glass-bg)",
              pt: "env(safe-area-inset-top, 0px)",
            },
          }}
        >
          <div className="app-shell-brand" data-ui="app-brand">
            <span
              aria-hidden="true"
              style={{
                display: "inline-grid",
                placeItems: "center",
                width: 28,
                height: 28,
                flexShrink: 0,
                borderRadius: "var(--apa-radius-control)",
                background: "var(--apa-accent)",
              }}
            >
              <span style={{
                width: 10,
                height: 10,
                borderRadius: 3,
                background: "var(--apa-accent-contrast)",
              }} />
            </span>
            <span style={{ marginLeft: "var(--apa-s2)" }}>Papayai</span>
          </div>
          <Divider />
          <nav aria-label="Primary navigation" className="app-shell-nav">
            {D66_GROUPS.map((group) => (
              <div
                key={group.title}
                className="app-shell-group"
                data-ui="app-nav-group"
                data-group={group.title}
              >
                <div
                  className="app-shell-group-title"
                  data-ui="app-nav-group-title"
                  style={{ boxShadow: "inset 3px 0 0 var(--apa-separator)" }}
                >
                  {group.title}
                </div>
                {/* Audit 203: detail route nema vlastni odkaz v nabidce.
                    Rozsvitim odkaz skupiny pres GROUP_LANDING, aby
                    EXTRA_GROUP menil i nabidku, ne jen tabbar. Mnozina
                    data-ui atributu, sirka 240 px a cil 44 bodu zustavaji. */}
                <List aria-label={group.title}>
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
                      sx={{
                        minHeight: "var(--apa-touch)",
                        minWidth: "var(--apa-touch)",
                        borderRadius: "var(--apa-radius-control)",
                        ...RUZNY_FOKUS,
                      }}
                    >
                      <ListItemIcon aria-hidden="true">
                        <AppIcon name={group.icon} size={18} dynamic />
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
            sx={{
              color: "var(--apa-text)",
              background: "var(--apa-glass-bg)",
              pt: "env(safe-area-inset-top, 0px)",
            }}
          >
            <Toolbar className="app-shell-toolbar" disableGutters>
              <IconButton
                aria-label="Back"
                title="Back"
                dataUi="app-back"
                className="app-shell-icon"
                onClick={back}
                sx={{ borderRadius: "var(--apa-radius-capsule)", ...RUZNY_FOKUS }}
              >
                <ArrowBackIcon aria-hidden="true" />
              </IconButton>

              {/* Oddelovac nese jen tvar, zadny text a zadny novy vyznam.
                  HIG familiarity: stejna pozice zpetu napric trasami. */}
              <Divider
                orientation="vertical"
                flexItem
                aria-hidden="true"
                sx={{
                  height: 24,
                  mx: "var(--apa-s1)",
                  borderColor: "var(--apa-separator)",
                }}
              />

              {/* Audit 181 G2: duplicita h1 uz nehrozi, V5-01 v
                  workspaces/Today.jsx:229 presunul titulek stranky na h2.
                  Shell proto zustava jedinym h1, jinak by Today,
                  Automation a Github nemely zadny nadpis prvni urovne.
                  Trida, variant, data-ui i textovy uzel zustavaji.
                  clamp drzi vypocet 17 px na 402 a 20 px na 1440, ale
                  pri zvetstenem zakladnem pisme roste (Dynamic Type). */}
              <Typography
                component="h1"
                variant="h6"
                className="app-shell-title"
                data-ui="app-title"
                data-route={route}
                sx={{
                  fontSize: "clamp(1.0625rem, 4vw, 1.25rem)",
                  fontWeight: "var(--apa-weight-semibold)",
                  lineHeight: "var(--apa-line-tight)",
                }}
              >
                <span className="app-shell-title-label" data-ui="app-nav-link">{title}</span>
              </Typography>

              {/* Audit 181 G1: na telefonu CSS skryje text ovladacu pres
                  display:none a ikony jsou aria-hidden, takze by zustala tri
                  nepojmenovana tlacitka. Vlastni aria-label drzi jmeno v AX
                  storm i bez textu; znak '/' je jen napoveda, ne soucast jmena.
                  D79: vsechny tri maji kapslovy tvar z jednoho tokenu; jedinou
                  vyraznost drzi Capture (apple-gate-prominence.cjs:80). */}
              <div className="app-shell-controls">
                <Button
                  variant="secondary"
                  className="app-shell-control app-shell-search"
                  dataUi="app-search"
                  aria-label="Search"
                  aria-keyshortcuts="/"
                  startIcon={<SearchIcon aria-hidden="true" />}
                  onClick={() => go("hledani")}
                  sx={{ borderRadius: "var(--apa-radius-capsule)", ...RUZNY_FOKUS }}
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
                  sx={{ borderRadius: "var(--apa-radius-capsule)", ...RUZNY_FOKUS }}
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
                  sx={{ borderRadius: "var(--apa-radius-capsule)", ...RUZNY_FOKUS }}
                >
                  <span>Capture</span>
                </Button>

                {/* Ucet: port z legacy docku (app.js:438-459). Anglicky UI,
                    kapsle z --apa-* tokenu, cil 44 bodu a zadny novy glyf.
                    data-ui je kotva pro pripadnou migraci selectoru
                    ux-states-test.js:738, ktery dnes cte skryty '.view.on'. */}
                <div
                  className="app-shell-account"
                  data-ui="app-account"
                  ref={accountRef}
                  style={{ position: "relative", display: "flex" }}
                >
                  <Button
                    id={ACCOUNT_TRIGGER_ID}
                    variant="secondary"
                    className="app-shell-control app-shell-account-trigger"
                    dataUi="app-account-trigger"
                    aria-label="Account"
                    aria-haspopup="menu"
                    aria-expanded={accountOpen ? "true" : "false"}
                    aria-controls={ACCOUNT_MENU_ID}
                    startIcon={<AppIcon name={IKONY.users} size={18} dynamic />}
                    onClick={() => setAccountOpen((open) => !open)}
                    sx={{ minWidth: "var(--apa-touch)", borderRadius: "var(--apa-radius-capsule)", ...RUZNY_FOKUS }}
                  >
                    <span>Account</span>
                  </Button>
                  <div
                    id={ACCOUNT_MENU_ID}
                    data-ui="app-account-menu"
                    role="menu"
                    aria-label="Account menu"
                    hidden={!accountOpen}
                    style={{
                      position: "absolute",
                      top: "calc(100% + var(--apa-s1))",
                      right: 0,
                      zIndex: 1400,
                      minWidth: 216,
                      padding: "var(--apa-s1) 0",
                      borderRadius: "var(--apa-radius-control)",
                      border: "1px solid var(--apa-separator)",
                      background: "var(--apa-surface)",
                      color: "var(--apa-text)",
                      boxShadow: "var(--apa-shadow-2)",
                    }}
                  >
                    {ACCOUNT_ITEMS.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        role="menuitem"
                        className="app-shell-account-item"
                        style={ACCOUNT_ITEM_STYLE}
                        onClick={() => { setAccountOpen(false); go(item.route); }}
                      >
                        {item.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      role="menuitem"
                      className="app-shell-account-item"
                      data-ui="app-account-signin"
                      style={ACCOUNT_ITEM_STYLE}
                      onClick={() => { setAccountOpen(false); go("prihlaseni"); }}
                    >
                      Sign in
                    </button>
                  </div>
                </div>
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

        {/* D83 (spec 284): Instagram lista. MUI BottomNavigation drzi
            existujici data-ui="app-tabbar", onChange a fixaci z CSS; nove
            barvy, vyvyseny Capture a indikator jdou inline, protoze
            appshell.css cte stare --apa-* tokeny a tento uzel nevlastnime.
            Pet pozic, zadny vodorovny posun, safe-area inset v rozvrzeni. */}
        <BottomNavigation
          className="app-shell-tabbar apa-glass"
          data-ui="app-tabbar"
          style={{
            background: "rgba(255,255,255,0.82)",
            WebkitBackdropFilter: "blur(20px) saturate(180%)",
            backdropFilter: "blur(20px) saturate(180%)",
            borderTop: "1px solid #dce3ec",
            overflow: "visible",
            alignItems: "center",
            justifyContent: "space-around",
            paddingBottom: "env(safe-area-inset-bottom, 0px)",
          }}
          sx={{
            display: { xs: "flex", md: "none" },
            color: "#5a6675",
            "& .MuiBottomNavigationAction-label": {
              fontSize: "clamp(0.6875rem, 3vw, 0.8125rem)",
              lineHeight: "var(--apa-line-tight)",
            },
            ...RUZNY_FOKUS,
          }}
          showLabels
          value={mobileValue}
          onChange={(_event, value) => {
            if (value === MENU_VALUE) setMenuOpen(true);
            else if (value !== CAPTURE_VALUE) go(GROUP_LANDING[value]);
          }}
        >
          {MOBILE_GROUPS.slice(0, 2).map(tabbarKarta)}
          {/* D83: stredovy Capture. MUI Button ma hover i focus ring z theme,
              sx prepisuje containrovou barvu na modrou kapsli 56 px. */}
          <Button
            type="button"
            variant="primary"
            className="app-shell-tab-capture"
            dataUi="app-tab"
            data-route="zapis"
            aria-label="Capture"
            onClick={() => go("zapis")}
            sx={{
              flex: "0 0 auto",
              minWidth: 56,
              width: 56,
              minHeight: 56,
              height: 56,
              p: 0,
              mt: "-24px",
              borderRadius: "50%",
              background: "#1a73d6",
              color: "#ffffff",
              boxShadow: "0 8px 24px rgba(30,127,224,0.42)",
              "&:hover": { background: "#1a73d6" },
              ...RUZNY_FOKUS,
            }}
          >
            <Plus size={26} strokeWidth={2.4} aria-hidden="true" />
          </Button>
          {MOBILE_GROUPS.slice(2).map(tabbarKarta)}
          <BottomNavigationAction
            aria-label="Menu"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            aria-controls="app-shell-menu-sheet"
            label={
              <span className="app-shell-tab-label" data-ui="app-nav-link">
                Menu
                {mobileValue === MENU_VALUE ? <span aria-hidden="true" style={AKTIVNI_TECKA} /> : null}
              </span>
            }
            value={MENU_VALUE}
            data-ui="app-menu"
            icon={<MenuIcon size={22} strokeWidth={2} aria-hidden="true" />}
            style={{
              color: mobileValue === MENU_VALUE ? "#1a73d6" : "#5a6675",
              minWidth: 44,
              flex: "1 1 0",
            }}
          />
        </BottomNavigation>

        {/* Plachta je standardni material, ne sklo: HIG materials zakazuje
            Liquid Glass v obsahove vrstve a dve skla nad sebou by vytvorily
            mlecnou hroudu. MUI Drawer temporary drzi fokus, Escape a
            navrat fokusu na tlacitko Menu bez vlastniho zasobniku. */}
        <Drawer
          anchor="bottom"
          variant="temporary"
          open={menuOpen}
          onClose={closeMenu}
          /* keepMounted: aria-controls tlacitka Menu musi ukazovat na
             existujici uzel i zavrene. MUI skryje neotevreny modal pres
             aria-hidden a visibility, takze zavrena plachta neni v AX
             strome a vzhled ji nemeri (preview/vzhled-test.js:359). */
          keepMounted
          className="app-shell-menu-drawer"
          PaperProps={{
            id: "app-shell-menu-sheet",
            className: "app-shell-menu-sheet",
            "data-ui": "app-menu-sheet",
            role: "dialog",
            "aria-modal": "true",
            "aria-labelledby": "app-shell-menu-title",
            sx: {
              color: "var(--apa-text)",
              background: "var(--apa-surface)",
              borderTop: "1px solid var(--apa-separator)",
              borderTopLeftRadius: "var(--apa-radius-control)",
              borderTopRightRadius: "var(--apa-radius-control)",
              pb: "calc(var(--apa-s2) + env(safe-area-inset-bottom, 0px))",
              maxHeight: "80vh",
              overflowY: "auto",
            },
          }}
        >
          <span
            aria-hidden="true"
            style={{
              display: "block",
              width: 36,
              height: 4,
              margin: "var(--apa-s1) auto var(--apa-s2)",
              borderRadius: "var(--apa-radius-capsule)",
              background: "var(--apa-separator)",
            }}
          />
          <Typography
            component="h2"
            id="app-shell-menu-title"
            sx={{
              px: "var(--apa-s3)",
              pb: "var(--apa-s2)",
              fontSize: "var(--apa-font-size-lg)",
              fontWeight: "var(--apa-weight-semibold)",
              lineHeight: "var(--apa-line-tight)",
            }}
          >
            Menu
          </Typography>
          <Divider />
          <nav aria-label="All sections" className="app-shell-menu-nav">
            {OVERFLOW_GROUPS.map((group) => (
              <div
                key={group.title}
                className="app-shell-menu-group"
                data-ui="app-menu-group"
                data-group={group.title}
              >
                <div className="app-shell-menu-group-title">{group.title}</div>
                <List aria-label={group.title}>
                  {group.routes.map((item) => (
                    <ListItemButton
                      key={item}
                      component="button"
                      type="button"
                      className="app-shell-menu-link"
                      data-ui="app-menu-link"
                      selected={route === item || (activeGroup === group.title && item === GROUP_LANDING[group.title])}
                      onClick={() => goFromMenu(item)}
                      sx={{
                        minHeight: "var(--apa-touch)",
                        minWidth: "var(--apa-touch)",
                        mx: "var(--apa-s2)",
                        borderRadius: "var(--apa-radius-control)",
                        ...RUZNY_FOKUS,
                      }}
                    >
                      <ListItemIcon aria-hidden="true">
                        <AppIcon name={group.icon} size={20} dynamic />
                      </ListItemIcon>
                      <ListItemText primary={TITLES[item] || item} />
                    </ListItemButton>
                  ))}
                </List>
              </div>
            ))}
          </nav>
        </Drawer>
      </div>
    </ThemeProvider>
  );
}

export default AppShell;
