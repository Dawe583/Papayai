import { useEffect, useState } from "react";
import {
  Box,
  Button,
  List,
  ListItem,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import AppIcon from "../AppIcon.jsx";
import { UiDialog } from "../components/Overlays.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* SEO drzi skutecna data z D.db.slova a D.db.stranky. Nové slovo se zapisuje
   pres D.zmen(), tedy jedinou cestu do Supabase. Zadna vymyslena pozice ani
   inventarni URL. data-view i data-p sedi na legacy id seo. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai SEO data is unavailable");
  return D;
}

function cislo(n) {
  return data().cislo(Number(n || 0));
}

export function SeoWorkspace() {
  const [filtr, setFiltr] = useState("");
  const [dialog, setDialog] = useState(false);
  const [novySlovo, setNovySlovo] = useState("");
  const [novyPozice, setNovyPozice] = useState("");
  const [novyCil, setNovyCil] = useState("");
  const [novyZamer, setNovyZamer] = useState("");
  const [, prekresli] = useState(0);

  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);

  const slova = (data().db?.slova || []).filter((s) =>
    !filtr || String(s.slovo || "").toLowerCase().includes(filtr.toLowerCase())
  );
  const stranky = (data().db?.stranky || []).filter((s) =>
    !filtr || String(s.url || "").toLowerCase().includes(filtr.toLowerCase())
  );
  const prehled = data().seoKarta?.prehled?.() || {};

  const pridejSlovo = () => {
    if (!novySlovo.trim()) return;
    data().zmen((d) => {
      const id = `seo${Math.random().toString(36).slice(2, 10)}`;
      (d.slova = d.slova || []).push({
        id,
        slovo: novySlovo,
        pozice: Number(novyPozice) || 0,
        cil: novyCil,
        zamer: novyZamer,
      });
      return id;
    });
    setDialog(false);
    setNovySlovo("");
    setNovyPozice("");
    setNovyCil("");
    setNovyZamer("");
    data().rekni?.("Keyword added");
  };

  return (
    <Box className="s4-workspace" data-view="seo" data-p="seo">
      <header className="s4-head">
        <p className="s4-eyebrow">Growth · SEO</p>
        <Typography className="s4-title" component="h1">SEO</Typography>
        <p className="s4-intro">
          Keywords, pages and the follow-up queue for search visibility.
        </p>
      </header>

      <Box component="section" className="s4-card">
        <div className="s4-actions" sx={{ mt: 0, justifyContent: "space-between" }}>
          {/* Trvaly popisek filtru: audit 190 G2 a vstupy.cjs A6 (jen aria-label),
              apple-liquid-glass.md:107 pozaduje videtelny popisek hledani.
              data-pole i aria-label zustavaji, zmena se znovu zmeri. */}
          <TextField
            size="small"
            label="Filter keywords"
            placeholder="Filter keywords"
            value={filtr}
            onChange={(e) => setFiltr(e.target.value)}
            InputProps={{ startAdornment: <SearchIcon aria-hidden="true" sx={{ mr: 1 }} /> }}
            inputProps={{ "data-pole": "seoFiltr", "aria-label": "Filter keywords" }}
          />
          {/* 44 bodu z tokenu, ne literal (audit 190 G6); MuiButton v theme.jsx
              uz minHeight drzi, zde je odkaz na stezku D20 explicitni. */}
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            data-akce="pridejSlovo"
            onClick={() => setDialog(true)}
            sx={{ minHeight: "var(--apa-touch)" }}
          >
            Add keyword
          </Button>
        </div>
      </Box>

      {Object.keys(prehled).length > 0 && (
        <Box component="section" className="s4-card">
          <Typography className="s4-section-title" component="h2">Overview</Typography>
          <div className="s4-metrics" data-p="prehled">
            {Object.entries(prehled).map(([k, v]) => (
              <div key={k} className="s4-metric">
                <span className="s4-metric-label">{k}</span>
                <span className="s4-metric-value">
                  {typeof v === "number" ? cislo(v) : String(v)}
                </span>
              </div>
            ))}
          </div>
        </Box>
      )}

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Keywords</Typography>
        <List data-p="seznam" aria-label="Keywords">
          {slova.length ? slova.map((s) => (
            <ListItem key={s.id} divider data-seo-id={s.id}>
              <ListItemText
                primary={s.slovo}
                secondary={`Position ${cislo(s.pozice)} · Target ${s.cil || "none"} · Intent ${s.zamer || "none"}`}
              />
            </ListItem>
          )) : (
            /* Jeden tichy symbol a jedna veta (audit 190 G7). AppIcon je sdilena
               ikona z ikony.js, aria-hidden je uz v komponente, data se nemeni. */
            <div className="s4-empty">
              <AppIcon name="search" size={32} barva="var(--apa-text-tertiary)" />
              <Typography variant="body2">No keywords yet. Add one to start tracking.</Typography>
            </div>
          )}
        </List>
      </Box>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Pages</Typography>
        <List data-p="stranky" aria-label="Pages">
          {stranky.length ? stranky.map((s) => (
            <ListItem key={s.id || s.url} divider data-stranka-id={s.id || s.url}>
              <ListItemText primary={s.url} secondary={s.poznamka || ""} />
            </ListItem>
          )) : (
            /* Stejny tvar prazdneho stavu jako u klicovych slov, aby se oba
               stavy merily jednou smlouvou a zadny nebyl jen text (190 G7). */
            <div className="s4-empty">
              <AppIcon name="file-text" size={32} barva="var(--apa-text-tertiary)" />
              <Typography variant="body2">No pages tracked yet.</Typography>
            </div>
          )}
        </List>
      </Box>

      {/* Sdileny UiDialog (audit 195 G6): aria-modal na povrchu, focus trap,
          navrat fokusu a vzdy viditelne zavreni. data-p="dialog" i oba
          contained tlacitka zustavaji (prominence D76: seo=2). Popis dava
          dialogu accessible description, misto aby byl jen titulek. */}
      <UiDialog
        open={dialog}
        onClose={() => setDialog(false)}
        title="Add keyword"
        description="Track a keyword position, target and intent over time."
        data-p="dialog"
        fullWidth
        maxWidth="sm"
        actions={
          <>
            <Button data-akce="zrusit" onClick={() => setDialog(false)} sx={{ minHeight: "var(--apa-touch)" }}>
              Cancel
            </Button>
            <Button
              variant="contained"
              data-akce="ulozitSlovo"
              disabled={!novySlovo.trim()}
              onClick={pridejSlovo}
              sx={{ minHeight: "var(--apa-touch)" }}
            >
              Add
            </Button>
          </>
        }
      >
        <TextField autoFocus label="Keyword" fullWidth margin="dense" value={novySlovo} onChange={(e) => setNovySlovo(e.target.value)} />
        {/* inputMode na ciselnem poli: mobilni klavesnice, audit 190 B2 z
            legacy obrazovky 50-seo. Zadna zmena data ani prahu brany. */}
        <TextField label="Position" type="number" fullWidth margin="dense" value={novyPozice} onChange={(e) => setNovyPozice(e.target.value)} inputProps={{ inputMode: "numeric" }} />
        <TextField label="Target" fullWidth margin="dense" value={novyCil} onChange={(e) => setNovyCil(e.target.value)} />
        <TextField label="Intent" fullWidth margin="dense" value={novyZamer} onChange={(e) => setNovyZamer(e.target.value)} />
      </UiDialog>
    </Box>
  );
}
