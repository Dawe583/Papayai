import { Box, Button, Typography } from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import "./misc.css";

/* Soukromi je ramova obrazovka s uzky measuring. Zadna data se tu nezapisuji,
   zadne vymyslene zaznamy. Text vychazi z kontractu v preview/data.js: na
   disku smeji zustat jen ctyri klic pod etalon-data-zarizeni, politics data
   jdou pres zmen() do Supabase. */

export function SoukromiWorkspace() {
  return (
    <Box className="s4-workspace s4-quiet" data-view="soukromi" data-p="soukromi">
      <header className="s4-head">
        <p className="s4-eyebrow">Settings · Privacy</p>
        <Typography className="s4-title" component="h1">Privacy policy</Typography>
        <p className="s4-intro">
          Papayai is a personal work tool for one freelancer. It is not a product
          for sale, not a team, not accounting.
        </p>
      </header>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">
          <InfoOutlinedIcon aria-hidden="true" sx={{ mr: 1, verticalAlign: "middle", fontSize: 18 }} />
          Your data
        </Typography>
        <p className="s4-text">
          Operational data lives only in Supabase under your own account. Real
          Supabase Auth is used, there is no demo identity and no bypass of
          authentication. Offline there is just the app shell.
        </p>
        <Typography className="s4-section-title" component="h2" sx={{ mt: 3 }}>
          <InfoOutlinedIcon aria-hidden="true" sx={{ mr: 1, verticalAlign: "middle", fontSize: 18 }} />
          What is kept on this device
        </Typography>
        <p className="s4-text">
          Only four settings may survive: skin, plochy, liquid and uvidel.
          Business data goes through Supabase and nowhere else. Migration
          backups stay in window memory and are never written to disk.
        </p>
      </Box>

      {/* Brana role (b97edf7) nasla na soukromi 0 ovladacu a spustila
          zero-control guard, tedy 4 nalezly za 4 kombinace sirka x skin.
          Skutecny ovladac patri do nadrazenych nastaveni, odkud se tato
          ramova obrazovka otevira. Zadny dekorativni prvek, zadna data. */}
      <Button variant="contained" data-akce="nastaveni-zpet" sx={{ mt: 2, minHeight: 44 }}
        onClick={() => window.Etalon?.app?.jdi?.("nastaveni")}>
        Back to settings
      </Button>
    </Box>
  );
}
