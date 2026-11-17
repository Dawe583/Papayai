import { Box, Button, Typography } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import "./misc.css";

/* Uvod (first run) je ticha ramova obrazovka, ne dashboard. Jediná skutecna
   akce je prechod na Today pres window.Etalon.app.jdi(), tedy touz cesta jako
   v legacy a v shellu. Zadny demo obsah, zadna vymyslena data. */

export function UvodWorkspace() {
  // A4 (audit 196 :73): puvodni state "Opening Today" se nikdy nevykreslil,
  // protoze jdi("prehled") hned odpoji tuto obrazovku. Drzel jen mrtvy text,
  // ktery tvrdil pokrok bez skutecneho vysledku.
  const zacni = () => {
    window.Etalon?.app?.jdi?.("prehled");
  };

  return (
    <Box className="s4-workspace s4-quiet" data-view="uvod" data-p="uvod">
      <header className="s4-head">
        {/* G4 (audit 196 :68-69): s4-eyebrow v misc.css:43 dela uppercase,
            ktery apple-liquid-glass.md:162 zakazuje. Driver.jsx:77-83 uz
            stejny override pouziva; textTransform none drzi ctenou formu
            a puvodni 12 px (variant caption). */}
        <Typography className="s4-eyebrow" component="p" variant="caption" fontWeight={600}
          sx={{ textTransform: "none" }}>
          Papayai · First run
        </Typography>
        <Typography className="s4-title" component="h1">Welcome</Typography>
        <p className="s4-intro">
          Your jobs, runway, cash, clients, promises and deadlines in one
          dashboard.
        </p>
      </header>

      {/* A11y: pojmenovana sekce. Bez aria-labelledby neni <section> pro
          ctecku orientacni bod, i kdyz ma viditelne nadpisy h2. */}
      <Box component="section" className="s4-card" aria-labelledby="uvod-what-is uvod-find-here">
        <Typography className="s4-section-title" component="h2" id="uvod-what-is">
          What Papayai is
        </Typography>
        <p className="s4-text">
          A personal work tool for one freelancer, not a product for sale, not a
          team, not accounting. Your data lives in Supabase under your own
          account.
        </p>
        {/* D20: 3 * 8 px = 24 px = --apa-s3, stejna hodnota pres token. */}
        <Typography className="s4-section-title" component="h2" id="uvod-find-here"
          sx={{ mt: "var(--apa-s3)" }}>
          What you find here
        </Typography>
        <p className="s4-text">
          Today is your live queue of deadlines and promises. Work holds jobs,
          proposals and deadlines. Money separates Cash, Runway and Cashflow.
          People is your client register. Capture holds quick notes and the
          inbox. Growth runs SEO, Radar and Outreach. Operations runs the board,
          reports and GitHub connection.
        </p>
      </Box>

      {/* D73: sx misto inline style; Box renderuje porad div, justify-content
          zustava center, takze rozvrh zustava stejny. */}
      <Box className="s4-actions" sx={{ justifyContent: "center" }}>
        {/* W21 (audit 195): puvodni minHeight 56 byl mimo stezku --apa-s*;
            --apa-s5 = 48 px drzi velke CTA nad cilem dotyku 44 px. */}
        <Button
          variant="contained"
          size="large"
          data-akce="zacit"
          onClick={zacni}
          endIcon={<ArrowForwardIcon />}
          sx={{ minHeight: "var(--apa-s5)" }}
        >
          Open dashboard
        </Button>
      </Box>
    </Box>
  );
}
