import { Box, Button, Typography } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import "./misc.css";

/* Uvod (first run) je ticha ramova obrazovka, ne dashboard. Jediná skutecna
   akce je prechod na Today pres window.Etalon.app.jdi(), tedy touz cesta jako
   v legacy a v shellu. Zadny demo obsah, zadna vymyslena data.

   D79 kompletni vizualni prestavba, 18. listopadu 2026. Puvodni s4-* tridy
   zustavaji v misc.css jako geometricky zaklad, ale barvy, typografie, material
   a fokus se odviji vyhradne z --apa-* slovniku (tokens.css). Nove rozdeleni na
   tri zony (intro, steps, CTA) drzi ctenou osnovu jedne obrazovky; texty steps
   jsou prebrany a doplneny z puvodnich odstavcu "What Papayai is" a "What you
   find here", takze se do obrazovky nevnasí zadna fikce.

   A11y: koren zustava Box (div), ne main. AppShell.jsx:459 ma jediny
   <main id="app-shell-content"> a take jediny h1 (AppShell.jsx:399), takze
   dalsi main by vytvoril duplicitni landmark a dalsi h1 duplicitni nadpis.
   Titulek "Welcome" je proto h2, sekce nize ma vlastni nadpis a nazev
   pres aria-labelledby. */

/* K1 az K3 jsou orientacni body. Cisla v kruzich jsou vsak v UI silna zpracova
   sekvence, takze poradi radku drzime ve forme, v jake je ctecka cte. Kazdy
   radek je prebrany z puvodniho textu obrazovky "What you find here"
   (Today, Work, Money, People, Capture, Growth, Operations). */
const KROKY = [
  {
    nazev: "One freelancer, one tool",
    text: "A personal work tool, not a product for sale, not a team, not accounting. Your records live in Supabase under your own account; offline you see only the app shell.",
  },
  {
    nazev: "Your work in one place",
    text: "Today is your live queue of deadlines and promises. Work holds jobs, proposals and deadlines. Money separates Cash, Runway and Cashflow. People is your client register.",
  },
  {
    nazev: "Capture, grow, operate",
    text: "Capture holds quick notes and the inbox. Growth runs SEO, Radar and Outreach. Operations runs the board, reports and GitHub connection.",
  },
];

export function UvodWorkspace() {
  // A4 (audit 196 :73): puvodni state "Opening Today" se nikdy nevykreslil,
  // protoze jdi("prehled") hned odpoji tuto obrazovku. Drzel jen mrtvy text,
  // ktery tvrdil pokrok bez skutecneho vysledku.
  const zacni = () => {
    window.Etalon?.app?.jdi?.("prehled");
  };

  return (
    <Box
      className="s4-workspace s4-quiet"
      data-view="uvod"
      data-p="uvod"
      sx={{
        // D79: jedna mapa z --apa-* slovniku. Geometrie zustava v misc.css,
        // takze se nemeni rozestupy zmerene v mezery.js:308 (24 bodu).
        color: "var(--apa-text)",
        backgroundColor: "var(--apa-bg)",
        "& .s4-eyebrow": {
          color: "var(--apa-text-tertiary)",
          fontWeight: "var(--apa-weight-semibold)",
          textTransform: "none",
          letterSpacing: 0,
        },
        "& .s4-title": {
          color: "var(--apa-text)",
          /* Bez vlastniho fontSize plati zaklad misc.css:52 (28 px) a media
             misc.css:199-201 (34 px od 768 px). Drive vynuceny hero 34 px
             delal z uvodu jedinou s4-workspace s velkym titulkem na 402 px. */
          fontWeight: "var(--apa-weight-semibold)",
          lineHeight: "var(--apa-line-tight)",
        },
        "& .s4-intro": {
          color: "var(--apa-text-secondary)",
          fontSize: "var(--apa-font-size-md)",
          lineHeight: "var(--apa-line-loose)",
        },
        "& .s4-card": {
          borderColor: "var(--apa-separator)",
          borderRadius: "var(--apa-radius-card)",
          backgroundColor: "var(--apa-surface)",
        },
      }}
    >
      <header className="s4-head">
        {/* G4 (audit 196 :68-69): uppercase uz misc.css:36-38 odstranil,
            misc.css:43 je jen font-size 12 px. textTransform none je proto
            obrana proti navratu ornamentu, ktery apple-liquid-glass.md:162
            zakazuje, ne oprava pritomne vady. Barva a vaha plynou z --apa-*. */}
        <Typography className="s4-eyebrow" component="p" variant="caption" fontWeight={600}>
          Papayai · First run
        </Typography>
        <Typography className="s4-title" component="h2">Welcome</Typography>
        <p className="s4-intro">
          Your jobs, runway, cash, clients, promises and deadlines in one dashboard.
        </p>
      </header>

      {/* A11y: pojmenovana sekce. Bez aria-labelledby neni <section> pro
          ctecku orientacni bod, i kdyz ma viditelne nadpisy h2. */}
      <Box
        component="section"
        className="s4-card"
        aria-labelledby="uvod-steps-title"
      >
        <Typography
          className="s4-section-title"
          component="h2"
          id="uvod-steps-title"
          sx={{ color: "var(--apa-text)", fontSize: "var(--apa-font-size-lg)", fontWeight: "var(--apa-weight-semibold)" }}
        >
          A quick orientation
        </Typography>
        {/* D79 steps: seznam s vyznammymi cisly. Cisla jsou aria-hidden,
            takze ctecka cte jen nadpis a popis kazdeho bodu, ne "jedna".
            role=list drzi semantiku i ve WebKitu, kde list-style:none jinak
            polozky z AX stromu odstrani (audit 245/47 O6). */}
        <Box
          component="ol"
          role="list"
          sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: "var(--apa-s3)" }}
        >
          {KROKY.map((krok, i) => (
            <Box
              component="li"
              key={krok.nazev}
              sx={{ display: "flex", alignItems: "flex-start", gap: "var(--apa-s2)", minWidth: 0 }}
            >
              <Box
                component="span"
                aria-hidden="true"
                sx={{
                  flex: "0 0 auto",
                  display: "grid",
                  placeItems: "center",
                  /* Pevnych 24 px (audit 245/47 O7) pri 200 % textu neudrzi
                     cislo v kruhu. minWidth drzi stejny prumer za normalu,
                     auto sirka s --apa-s1 paddingem necha odznak rust. */
                  minWidth: "var(--apa-s3)",
                  width: "auto",
                  height: "var(--apa-s3)",
                  paddingInline: "var(--apa-s1)",
                  borderRadius: "var(--apa-radius-capsule)",
                  backgroundColor: "var(--apa-accent)",
                  color: "var(--apa-accent-contrast)",
                  fontSize: "var(--apa-font-size-sm)",
                  fontWeight: "var(--apa-weight-semibold)",
                  lineHeight: 1,
                }}
              >
                {i + 1}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  component="h3"
                  sx={{ m: 0, color: "var(--apa-text)", fontSize: "var(--apa-font-size-md)", fontWeight: "var(--apa-weight-semibold)", lineHeight: "var(--apa-line-base)" }}
                >
                  {krok.nazev}
                </Typography>
                <Typography
                  component="p"
                  sx={{ m: 0, mt: "var(--apa-s1)", color: "var(--apa-text-secondary)", fontSize: "var(--apa-font-size-sm)", lineHeight: "var(--apa-line-base)", overflowWrap: "anywhere" }}
                >
                  {krok.text}
                </Typography>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>

      {/* D73: sx misto inline style; Box renderuje porad div, justify-content
          zustava center, takze rozvrh zustava stejny. */}
      <Box className="s4-actions" sx={{ justifyContent: "center" }}>
        {/* W21 (audit 195): puvodni minHeight 56 byl mimo stezku --apa-s*;
            --apa-s5 = 48 px drzi velke CTA nad cilem dotyku 44 px. Jeden
            contained tlacitko = prominence 1 (apple-gate-prominence.cjs:137). */}
        <Button
          variant="contained"
          size="large"
          data-akce="zacit"
          onClick={zacni}
          endIcon={<ArrowForwardIcon />}
          sx={{
            minHeight: "var(--apa-s5)",
            /* Tri & zvednou specificitu nad vlastnim focusVisible MUI Buttonu,
               ne nad --akcent (ten se v misc.css vubec nevyskytuje). Spolecne
               pravidlo misc.css:178-182 uziva --apa-focus-width a --apa-focus;
               zde jen prepis MUI, obrys je mimo tok, geometrie se nemeni. */
            "&&&:focus-visible": {
              outline: "var(--apa-focus-width) solid var(--apa-focus)",
              outlineOffset: "var(--apa-focus-offset)",
            },
          }}
        >
          Open dashboard
        </Button>
      </Box>
    </Box>
  );
}
