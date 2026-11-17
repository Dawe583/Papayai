import { useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import "./misc.css";

/* Uvod (first run) je ticha ramova obrazovka, ne dashboard. Jediná skutecna
   akce je prechod na Today pres window.Etalon.app.jdi(), tedy touz cesta jako
   v legacy a v shellu. Zadny demo obsah, zadna vymyslena data. */

export function UvodWorkspace() {
  const [hotovo, setHotovo] = useState(false);

  const zacni = () => {
    window.Etalon?.app?.jdi?.("prehled");
    setHotovo(true);
  };

  return (
    <Box className="s4-workspace s4-quiet" data-view="uvod" data-p="uvod">
      <header className="s4-head">
        <p className="s4-eyebrow">Papayai · First run</p>
        <Typography className="s4-title" component="h1">Welcome</Typography>
        <p className="s4-intro">
          Your jobs, runway, cash, clients, promises and deadlines in one
          dashboard.
        </p>
      </header>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">What Papayai is</Typography>
        <p className="s4-text">
          A personal work tool for one freelancer, not a product for sale, not a
          team, not accounting. Your data lives in Supabase under your own
          account.
        </p>
        <Typography className="s4-section-title" component="h2" sx={{ mt: 3 }}>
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

      <div className="s4-actions" style={{ justifyContent: "center" }}>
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
          {hotovo ? "Opening Today" : "Open dashboard"}
        </Button>
      </div>
    </Box>
  );
}
