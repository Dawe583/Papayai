import { useEffect, useState } from "react";
import { Box, Chip, Typography } from "@mui/material";
import GitHubIcon from "@mui/icons-material/GitHub";
import { Button } from "../components/Controls.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* GitHub je pripojeni v Operations. Skutecny stav cte window.Etalon.gh, ne
   lokalne predstirany prepinac. Zadny token se sem nezapisuje, zadny se
   neuklada na disk. data-view a data-p sedi na legacy id github.
   Tri texty jsou Typography s text.secondary (audit 191 bod 7, HIG 2.1 a 2.2),
   tridy s4-* zustavaji. data-ui="github-workspace" je stabilni hook podle D73.

   Vlna 5 doplnuje ctyri veci. Sdilena Button z Controls.jsx pouziva variantu
   primary, tedy MUI contained, takze rohatka prominence D76 (github=1) zustava
   nedotcena; zaroven pridava data-ui, data-state a focus-visible z controls.css.
   Puvodni sx={{ minHeight: 44 }} je pryc: theme.jsx:323 uz drzi
   minHeight: var(--apa-touch) = 44px, takze magicke cislo nelezi v kodu (190 G6).
   Chip ma role="status", aby se zmena pripojeni oznamila zdvorile (HIG 2.9).
   Tichy prazdny stav neni oznacen data-ui="empty-state", protoze prazdno.cjs:140
   by ho zahrnul do smlouvy a :252 by ho oznamil jako nerozhodnuty bez akce;
   ceka na rozhodnuti vlastnika, custom hook github-empty je bezpecny.
   Nadpis je h2, protoze h1 uz drzi AppShell.jsx:261 (stejne jako Today.jsx:229). */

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

export function GithubWorkspace() {
  const [pripojeno, setPripojeno] = useState(pripojen);

  useEffect(() => subscribeDataChanged(() => setPripojeno(pripojen())), []);

  const pripojeni = data().db?.pripojeni || [];
  const aktivni = pripojeni.filter((p) => p.active !== false).length;
  const stav = pripojeno || aktivni > 0;

  return (
    <Box className="s4-workspace" data-view="github" data-p="github" data-ui="github-workspace">
      <header className="s4-head">
        <Typography className="s4-eyebrow" component="p" variant="caption" color="text.secondary">Operations · GitHub</Typography>
        <Typography className="s4-title" component="h2">GitHub</Typography>
        <Typography className="s4-intro" component="p" variant="body2" color="text.secondary">
          Repositories, notifications and the Radar findings that come from
          them.
        </Typography>
      </header>

      <Box component="section" className="s4-card" aria-label="GitHub connection status">
        <div className="s4-metrics" data-p="githubMetriky" role="group" aria-label="GitHub connection metrics">
          <div className="s4-metric">
            <span className="s4-metric-label">Connections</span>
            <span className="s4-metric-value">{cislo(pripojeni.length)}</span>
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Active</span>
            <span className="s4-metric-value">{cislo(aktivni)}</span>
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Status</span>
            <Chip
              size="small"
              className="s4-chip"
              color={stav ? "success" : "default"}
              label={stav ? "Connected" : "Not connected"}
              data-p="githubStav"
              role="status"
            />
          </div>
        </div>

        {!stav && (
          <Box
            component="p"
            className="s4-text"
            data-ui="github-empty"
            sx={{ display: "flex", alignItems: "center", gap: "var(--apa-s2)" }}
          >
            <GitHubIcon aria-hidden="true" sx={{ fontSize: 20, color: "text.disabled" }} />
            <Typography component="span" variant="body2" color="text.secondary">
              GitHub is not connected yet. Add or enable a connection in
              Settings to bring repository findings into Radar.
            </Typography>
          </Box>
        )}
        {stav && (
          <Typography className="s4-text" component="p" variant="body2" color="text.secondary">
            Connections live in Settings. Repository findings flow into Radar,
            where you can turn them into leads.
          </Typography>
        )}

        <div className="s4-actions">
          <Button
            variant="primary"
            startIcon={<GitHubIcon aria-hidden="true" />}
            data-akce="pripojit"
            data-go="pripojeni"
            onClick={() => window.Etalon?.app?.jdi?.("pripojeni")}
          >
            Connection settings
          </Button>
        </div>
      </Box>
    </Box>
  );
}
