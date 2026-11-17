import { useEffect, useState } from "react";
import { Box, Button, Chip, Typography } from "@mui/material";
import GitHubIcon from "@mui/icons-material/GitHub";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* GitHub je pripojeni v Operations. Skutecny stav cte window.Etalon.gh, ne
   locally predstirany prepinac. Zadny token se sem nenzapisuje, zadny se
   neuklada na disk. data-view a data-p sedi na legacy id github. */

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

  return (
    <Box className="s4-workspace" data-view="github" data-p="github">
      <header className="s4-head">
        <p className="s4-eyebrow">Operations · GitHub</p>
        <Typography className="s4-title" component="h1">GitHub</Typography>
        <p className="s4-intro">
          Repositories, notifications and the Radar findings that come from
          them.
        </p>
      </header>

      <Box component="section" className="s4-card">
        <div className="s4-metrics" data-p="githubMetriky">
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
              color={pripojeno || aktivni > 0 ? "success" : "default"}
              label={pripojeno || aktivni > 0 ? "Connected" : "Not connected"}
              data-p="githubStav"
            />
          </div>
        </div>
        <p className="s4-text">
          Connections are set in Settings, then findings flow into Radar and
          leads are created from code changes.
        </p>
        <div className="s4-actions">
          <Button
            variant="contained"
            startIcon={<GitHubIcon />}
            data-akce="pripojit"
            data-go="pripojeni"
            onClick={() => window.Etalon?.app?.jdi?.("pripojeni")}
            sx={{ minHeight: 44 }}
          >
            Connection settings
          </Button>
        </div>
      </Box>
    </Box>
  );
}
