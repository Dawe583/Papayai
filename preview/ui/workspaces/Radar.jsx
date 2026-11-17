import { useEffect, useState } from "react";
import {
  Box,
  Chip,
  List,
  ListItem,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Radar ukazuje nalese, ktere cekaji na rozhodnuti. Stav nese vzdy text, ne
   jen barvu cipu. data-radar-seznam a data-radar-id sedi na legacy znacky,
   data-view a data-p na id radar. Zadny nalez se tu nevymysli. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai radar data is unavailable");
  return D;
}

export function RadarWorkspace() {
  const [filtr, setFiltr] = useState("");
  const [, prekresli] = useState(0);

  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);

  const stav = data().radarStav ? data().radarStav() : null;
  const nalezy = ((stav && stav.nalezy) || []).filter((n) =>
    !filtr || String(n.nazev || n.text || n.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  const otevri = (n) => data().rekni?.(`Finding ${n.id} opened`);

  return (
    <Box className="s4-workspace" data-view="radar" data-p="radar">
      <header className="s4-head">
        <p className="s4-eyebrow">Growth · Radar</p>
        <Typography className="s4-title" component="h1">Radar</Typography>
        <p className="s4-intro">Findings that need a decision: open, accepted or rejected.</p>
      </header>

      <Box component="section" className="s4-card">
        <div className="s4-actions" sx={{ mt: 0, justifyContent: "space-between" }}>
          <TextField
            size="small"
            placeholder="Filter findings"
            value={filtr}
            onChange={(e) => setFiltr(e.target.value)}
            InputProps={{ startAdornment: <SearchIcon aria-hidden="true" sx={{ mr: 1 }} /> }}
            inputProps={{ "data-pole": "radarFiltr", "aria-label": "Filter findings" }}
          />
          <Chip size="small" className="s4-chip" label={`${nalezy.length} findings`} data-p="radarPocet" />
        </div>
      </Box>

      <Box component="section" className="s4-card">
        <List data-radar-seznam data-p="seznam">
          {nalezy.length ? nalezy.map((n) => (
            <ListItem
              key={n.id}
              divider
              button
              data-radar-id={n.id}
              data-akce="otevritNalez"
              onClick={() => otevri(n)}
              secondaryAction={
                <Chip size="small" className="s4-chip" label={n.stav || "open"} />
              }
            >
              <ListItemText primary={n.nazev || n.text || n.id || "Finding"} />
            </ListItem>
          )) : (
            <div className="s4-empty" data-radar-prazdno>
              <Typography variant="body2">
                No findings. Radar stays quiet when there is nothing to decide.
              </Typography>
            </div>
          )}
        </List>
      </Box>
    </Box>
  );
}
