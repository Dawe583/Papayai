import { useEffect, useState } from "react";
import { Box, Chip } from "@mui/material";
import GitHubIcon from "@mui/icons-material/GitHub";
import { Button } from "../components/Controls.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* D79 kompletni vizualni prestavba, 18. listopadu 2026. GitHub je pripojeni
   v Operations. Skutecny stav cte window.Etalon.gh, zadny token se sem
   nezapisuje a zadny se neuklada na disk. data-view a data-p sedi na legacy
   id github, data-ui="github-workspace" je stabilni hook podle D73.

   Drive se vzhled ridil tri vrtulemi: lokalni sx, misc.css s legacy fallbacky
   (--neu-*, --mat-*, --akcent, viz misc.css:22,39,60-62,76,163) a MUI palette
   pres color="text.secondary". Tmavy rezim a vysoky kontrast se tak ridily
   dvema slovniky najednou. Nyni cte kazdy prvek vyhradne --apa-* tokeny z
   preview/ui/tokens.css. Zadna nova barva, zadny novy odstup, zadny inset
   relief a zadny Liquid Glass v obsahove vrstve (HIG materials).

   TRVANI HOOKY: data-go="pripojeni" na jedinem contained tlacitku, navigaci
   ridi delegovany handler v app.js:2017 (pouze jedna cesta, bez duplicitniho
   jdi pres onClick), rohatka prominence github=1, Chip role="status",
   empty state ma vlastni data-ui="github-empty" a ne data-ui="empty-state",
   aby prazdno.cjs:140 nevidel novy stav. Nadpis zustava h2, h1 drzi AppShell.
   Pouze Chip je ziva oblast, prazdny stav nema role=status, aby se pri
   odpojeni neoznamovaly najednou dve zive oblasti (WCAG 4.1.3).

   Komentare jsou ASCII cestina stejne jako puvodni soubor, zadne zakazane
   pomlcky (U+2010 az U+2015, U+2212). */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai GitHub data is unavailable");
  return D;
}

function cislo(n) {
  return data().cislo(Number(n || 0));
}

function pripojen() {
  try {
    return !!window.Etalon?.gh?.pripojen?.();
  } catch {
    return false;
  }
}

/* Tokenovy fokusni kruh. Sirka, odsazeni i barva jdou z tokens.css:45-47.
   Barva --apa-focus ma 5,42:1 ve Dni a 5,76:1 v Noci. misc.css:161-165
   radi kruh na [data-akce] pres --akcent se specificitou (0,3,0), proto
   ho v STILY prebira selector s (0,4,0). Bez toho by se kruh ridil dvema
   slovniky a vratil by se legacy odstin. */
const FOKUS = {
  outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
  outlineOffset: "var(--apa-focus-offset, 2px)",
};

/* JEDEN vizualni slovnik pro celou obrazovku. Vse nize cte --apa-* tokeny,
   zadna hodnota nevznikla lokalne. misc.css zustava importovan pro cizi
   workspaces, ale kazdou jeho vlastnost, kterou tato obrazovka pouziva,
   prekryva tento objekt (sx se vstrikuje za souborove CSS).

   MATERIAL: karta a cip nesou --apa-surface a --apa-surface-2, zadny glass,
   zadny inset stin. Hranice je dekorativni --apa-separator (1,51:1 ve Dni),
   pri prefers-contrast se ztuhne v tokenu (tokens.css:201-209).

   TYPOGRAFIE: 11/13/15/20/28 px, vahy 400/500/600 a radkovani 1,15/1,4/1,6
   z tokens.css:97-108. Zadna lehka vaha, zadny 12 px z misc.css:40,110,155.

   RESPONSIVITA: 402/768/1024/1440/1920. Do 480 px se metriky sklopi pod
   sebe a prazdny stav z radku do sloupce; od 768 roste padding, od 1024
   drzi metriky tri sloupce, od 1440 roste vertikalni rytmus. --ui-content
   (1440 px) brani roztazeni obsahu na 1920. */
const STILY = {
  /* Koren. Zadne pozadi: podklad kresli AppShell, tady by se zdvojila
     plocha, kterou meri materialova brana. Zadny novy main landmark:
     AppShell uz drzi <main data-ui="app-content"> (AppShell.jsx:439-442). */
  display: "flex",
  flexDirection: "column",
  width: "100%",
  minWidth: 0,
  maxWidth: "var(--ui-content, 1440px)",
  mx: "auto",
  px: "var(--apa-s2)",
  py: "var(--apa-s3)",
  gap: "var(--apa-s3)",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  lineHeight: "var(--apa-line-base)",

  "@media (min-width: 768px)": {
    px: "var(--apa-s3)",
    gap: "var(--apa-s4)",
    "& .s4-card": { padding: "var(--apa-s4)" },
    /* U1-4: sx ma specificitu (0,2,0), takze prebije mrtve pravidlo
       misc.css:199-201 (0,1,0), ktere jinak nadpis od tabletu nikdy
       nezvedne na 34 px. Bez teto vetve zustava titulek na 28 px. */
    "& .s4-title": { fontSize: "var(--apa-font-size-hero)" },
  },
  "@media (min-width: 1440px)": {
    px: "var(--apa-s4)",
    gap: "var(--apa-s5)",
  },

  /* Hlavicka. Mikronapis je akcentovy, ale smer urcuje slovo, ne barva.
     U1-2: apple-liquid-glass.md:162 a misc.css:36 zakazuji strojove
     uppercase ornamenty, proto zde neni textTransform ani siry
     letterSpacing. Vysledek je "Operations · GitHub" v normalnem rezu. */
  "& .s4-head": { minWidth: 0, margin: 0 },
  "& .s4-eyebrow": {
    margin: "0 0 var(--apa-s1)",
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .s4-title": {
    margin: 0,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "-0.01em",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .s4-intro": {
    margin: "var(--apa-s1) 0 0",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "68ch",
  },

  /* Karta a metriky. Horni margin z misc.css:64 je zde 0, vertikalni rytmus
     mezi sekcemi nese gap korenu, takze se rozstup nezdvojuje. */
  "& .s4-card": {
    minWidth: 0,
    margin: 0,
    padding: "var(--apa-s3)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface)",
    boxShadow: "none",
  },
  "& .s4-metrics": {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 160px), 1fr))",
    gap: "var(--apa-s2)",
    margin: "0 0 var(--apa-s3)",
  },
  "@media (min-width: 1024px)": {
    "& .s4-metrics": { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
  },
  "& .s4-metric": {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "var(--apa-s1)",
  },
  "& .s4-metric-label": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.08em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
  },
  "& .s4-metric-value": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontVariantNumeric: "tabular-nums",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },

  /* Cip statusu. Kapsle je tvar, vyznam nese slovo Connected / Not connected.
     Barva je doplnek, ne jediny nositel. Vyplnova --apa-success by na zvedle
     plose --apa-surface-2 v Noci klesla na 2,58:1; --apa-success-text ma na
     te same plose 5,85:1 ve Dni a 7,35:1 v Noci (tokens.css:137-139,195-202).
     minHeight misto height cti Dynamic Type: pri 200 % muze popisek rust. */
  "& .MuiChip-root": {
    flexShrink: 0,
    minHeight: 28,
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-capsule)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
  },
  "& .s4-chip--on": {
    borderColor: "var(--apa-success-text)",
    color: "var(--apa-success-text)",
  },

  /* Textove stavy. Puvodni Box component="p" s inline sx se meni na cisty
     p, takze se rozstup odviji z jedneho slovniku a ne z dvou. */
  "& .s4-text": {
    margin: 0,
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "68ch",
  },
  '& [data-ui="github-empty"]': {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: "var(--apa-s2)",
  },
  '& [data-ui="github-empty"] svg': {
    flexShrink: 0,
    fontSize: 20,
    color: "var(--apa-text-tertiary)",
  },

  /* Akce. Jedine contained tlacitko zustava, odstup se jen prevede na token. */
  "& .s4-actions": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "var(--apa-s2)",
    margin: "var(--apa-s3) 0 0",
  },
  "& .s4-actions [data-akce]:focus-visible": FOKUS,

  /* Prvni zlom. Na 402 by trojice metrik s cipem tisila prostor, tak se
     sklopi metriky i prazdny stav. Od 768 se karta nadechne na --apa-s4. */
  "@media (max-width: 479.95px)": {
    "& .s4-metrics": { gridTemplateColumns: "minmax(0, 1fr)" },
    '& [data-ui="github-empty"]': {
      flexDirection: "column",
      alignItems: "flex-start",
    },
  },
};

export function GithubWorkspace() {
  const [pripojeno, setPripojeno] = useState(pripojen);
  const [, setTick] = useState(0);

  /* U7-2: subscribeDataChanged obnovuje jen pripojeno z window.Etalon.gh.
     Kdyz se zmeni db.pripojeni bez zmeny pripojeneho, React by pri stejnem
     booleanu neprekreslil a cisla Connections/Active by zustala stara.
     Inkremet ticku vynuti prepocet db casti bez zmeny geometrie ci textu. */
  useEffect(
    () =>
      subscribeDataChanged(() => {
        setPripojeno(pripojen());
        setTick((t) => t + 1);
      }),
    [],
  );

  const pripojeni = data().db?.pripojeni || [];
  const aktivni = pripojeni.filter((p) => p.active !== false).length;
  const stav = pripojeno || aktivni > 0;

  return (
    <Box className="s4-workspace" data-view="github" data-p="github" data-ui="github-workspace" sx={STILY}>
      <header className="s4-head">
        <p className="s4-eyebrow">Operations · GitHub</p>
        <h2 className="s4-title">GitHub</h2>
        <p className="s4-intro">
          Repositories, notifications and the Radar findings that come from
          them.
        </p>
      </header>

      <Box component="section" className="s4-card" aria-label="GitHub connection status">
        <div className="s4-metrics" data-p="githubMetriky" role="group" aria-label="GitHub connection metrics">
          <div className="s4-metric">
            <span className="s4-metric-label">Connections</span>
            <strong className="s4-metric-value">{cislo(pripojeni.length)}</strong>
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Active</span>
            <strong className="s4-metric-value">{cislo(aktivni)}</strong>
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Status</span>
            <Chip
              size="small"
              className={stav ? "s4-chip s4-chip--on" : "s4-chip"}
              label={stav ? "Connected" : "Not connected"}
              data-p="githubStav"
              role="status"
            />
          </div>
        </div>

        {!stav && (
          <p className="s4-text" data-ui="github-empty">
            <GitHubIcon aria-hidden="true" />
            <span>
              GitHub is not connected yet. Add or enable a connection in
              Settings to bring repository findings into Radar.
            </span>
          </p>
        )}
        {stav && (
          <p className="s4-text">
            Connections live in Settings. Repository findings flow into Radar,
            where you can turn them into leads.
          </p>
        )}

        <div className="s4-actions">
          <Button
            variant="primary"
            startIcon={<GitHubIcon aria-hidden="true" />}
            data-akce="pripojit"
            data-go="pripojeni"
          >
            Connection settings
          </Button>
        </div>
      </Box>
    </Box>
  );
}

export default GithubWorkspace;
