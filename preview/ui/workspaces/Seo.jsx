import { useEffect, useId, useState } from "react";
import {
  Box,
  Button,
  List,
  ListItem,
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
   inventarni URL. data-view i data-p sedi na legacy id seo. D79: cely povrch
   se ridi jednim slovnikem --apa-* z tokens.css,HTML zustava anglicky. */

/* Jeden tokenovy slovnik pro celou obrazovku. misc.css:22,39,55,60,109,151
   kresli cast textu a karet z --neu-*, ktery nereaguje na system light/dark.
   --apa-* ma v obou kuzich namereno 4,5:1 ci vice (tokens.css:125-137,
   :159-162), takze sekundarni text neni v noci neciteln. */
const T = {
  ink: "var(--apa-text, inherit)",
  ink2: "var(--apa-text-secondary, var(--neu-ink-2, inherit))",
  ink3: "var(--apa-text-tertiary, var(--neu-ink-2, inherit))",
  line: "var(--apa-separator, var(--mat-separator, rgba(127, 127, 127, 0.3)))",
  fill: "var(--apa-surface, var(--mat-regular, transparent))",
  font: "var(--apa-font-family, inherit)",
};

/* Typograficka stupnice 11/13/15/20/28/34 z tokens.css:97-102 a vahy
   400/500/600 z :106-108. Zadna pevna vyska radku: text musi ustat 200 %
   Dynamic Type bez orezu (HIG typography.md). */
const KOREN_SX = {
  minWidth: 0,
  width: "100%",
  maxWidth: "var(--ui-content, 1440px)",
  mx: "auto",
  /* app-shell-content uz ma 40 px bocni a 72 px spodni padding
     (appshell.css:335-338), proto se zde jen pridava safe area telefonu. */
  paddingBottom: "env(safe-area-inset-bottom, 0px)",
  fontFamily: T.font,
  color: T.ink,
};
const HLAVICKA_SX = { minWidth: 0, marginBottom: "var(--apa-s3, 24px)" };
const EYEBROW_SX = {
  margin: "0 0 var(--apa-s1, 8px)",
  color: T.ink3,
  fontFamily: T.font,
  fontSize: "var(--apa-font-size-xs, 11px)",
  fontWeight: "var(--apa-weight-semibold, 600)",
  letterSpacing: "0.08em",
  lineHeight: "var(--apa-line-tight, 1.15)",
  textTransform: "uppercase",
};
const NADPIS_SX = {
  margin: 0,
  color: T.ink,
  fontFamily: T.font,
  fontSize: { xs: "var(--apa-font-size-xl, 28px)", md: "var(--apa-font-size-hero, 34px)" },
  fontWeight: "var(--apa-weight-semibold, 600)",
  lineHeight: "var(--apa-line-tight, 1.15)",
  overflowWrap: "anywhere",
};
const INTRO_SX = {
  margin: "var(--apa-s1, 8px) 0 0",
  color: T.ink2,
  fontFamily: T.font,
  fontSize: "var(--apa-font-size-md, 15px)",
  lineHeight: "var(--apa-line-base, 1.4)",
  maxWidth: "68ch",
  overflowWrap: "anywhere",
};
const KARTA_SX = {
  minWidth: 0,
  padding: { xs: "var(--apa-s2, 16px)", md: "var(--apa-s3, 24px)" },
  background: T.fill,
  border: `1px solid ${T.line}`,
  borderRadius: "var(--apa-radius-control, 8px)",
  boxShadow: "none",
};
const SEKCE_SX = {
  margin: "0 0 var(--apa-s2, 16px)",
  color: T.ink,
  fontFamily: T.font,
  fontSize: "var(--apa-font-size-lg, 20px)",
  fontWeight: "var(--apa-weight-semibold, 600)",
  lineHeight: "var(--apa-line-tight, 1.15)",
};
/* Puvodni <div className="s4-actions" sx=...> byl obycejny DOM uzel, MUI sx
   na nem neprovedlo a justifyContent se nikdy neaplikoval (vada z auditu
   220). Box component="div" drzi tag i tridu, ale sx uz funguje. */
const AKCE_SX = {
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "var(--apa-s2, 16px)",
  marginTop: 0,
};
const FILTR_SX = {
  minWidth: { xs: "100%", sm: 240 },
  "& .MuiInputBase-root": { minHeight: "var(--apa-touch, 44px)", fontFamily: T.font },
  "& .MuiInputLabel-root": { fontFamily: T.font, color: T.ink2 },
  "& .MuiInputBase-input": { fontSize: "var(--apa-font-size-md, 15px)" },
  "& .MuiInputAdornment-root": { color: T.ink3 },
};
/* misc.css:163 da [data-akce]:focus-visible barvu --akcent (#6c4e00 ve Dni,
   #f1cc59 v Noci), tedy ne HIG fokus. Lokalni prepis drzi kruh na
   --apa-focus (5,42:1 ve Dni, 5,76:1 v Noci) i na techto tlacitcich. */
const FOKUS_SX = {
  "&:focus-visible": {
    outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
    outlineOffset: "var(--apa-focus-offset, 2px)",
  },
};
const TLACITKO_SX = {
  minHeight: "var(--apa-touch, 44px)",
  textTransform: "none",
  fontFamily: T.font,
  fontSize: "var(--apa-font-size-md, 15px)",
  ...FOKUS_SX,
};
const METRIKY_SX = {
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--apa-s2, 16px) var(--apa-s3, 24px)",
  marginBottom: "var(--apa-s3, 24px)",
};
const METRIKA_LABEL_SX = {
  color: T.ink2,
  fontFamily: T.font,
  fontSize: "var(--apa-font-size-xs, 11px)",
  fontWeight: "var(--apa-weight-semibold, 600)",
  letterSpacing: "0.08em",
  lineHeight: "var(--apa-line-tight, 1.15)",
  textTransform: "uppercase",
};
const METRIKA_HODNOTA_SX = {
  color: T.ink,
  fontFamily: T.font,
  fontSize: "var(--apa-font-size-lg, 20px)",
  fontWeight: "var(--apa-weight-semibold, 600)",
  fontVariantNumeric: "tabular-nums",
  lineHeight: "var(--apa-line-tight, 1.15)",
};
/* Radek seznamu nese min 44 bodu dotyku (tokens.css:45) a integruje se
   sklopenym obsahem na 402 px. Oddelovac dostava barvu z --apa-separator. */
const RADA_SX = {
  minHeight: "var(--apa-touch, 44px)",
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: "var(--apa-s1, 8px) var(--apa-s2, 16px)",
  paddingBlock: "var(--apa-s1, 8px)",
  /* MUI ListItem ma vychozi 16 px bocni padding, takze by text radku
     nesedel s nadpisem sekce. Karta uz svuj padding ma. */
  paddingInline: 0,
  borderBottom: `1px solid ${T.line}`,
};
const RADA_OBSAH_SX = {
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: "2px",
  overflowWrap: "anywhere",
};
const HLAVNI_SX = {
  color: T.ink,
  fontFamily: T.font,
  fontSize: "var(--apa-font-size-md, 15px)",
  fontWeight: "var(--apa-weight-semibold, 600)",
  lineHeight: "var(--apa-line-base, 1.4)",
  overflowWrap: "anywhere",
};
const SUB_SX = {
  color: T.ink2,
  fontFamily: T.font,
  fontSize: "var(--apa-font-size-sm, 13px)",
  lineHeight: "var(--apa-line-base, 1.4)",
  overflowWrap: "anywhere",
};
const PRAZDNO_SX = {
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  gap: "var(--apa-s1, 8px)",
  padding: "var(--apa-s3, 24px) var(--apa-s2, 16px)",
  textAlign: "center",
  color: T.ink2,
};
const FORMULAR_SX = {
  display: "grid",
  gap: "var(--apa-s2, 16px)",
  marginTop: "var(--apa-s2, 16px)",
};
const POLE_SX = {
  "& .MuiInputBase-root": { minHeight: "var(--apa-touch, 44px)", fontFamily: T.font },
  "& .MuiInputLabel-root": { fontFamily: T.font, color: T.ink2 },
  "& .MuiInputBase-input": { fontSize: "var(--apa-font-size-md, 15px)" },
};

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai SEO data is unavailable");
  return D;
}

function cislo(n) {
  return data().cislo(Number(n || 0));
}

/* Jeden tvar prazdneho stavu pro oba seznamy: ticha ikona (AppIcon je
   aria-hidden intrinsic, AppIcon.jsx), jedna veta beze fikce. Trida s4-empty
   zustava, aby prazdno.cjs cetl porad stejny pocet stavu; role=status je
   doplnujici oznameni ctecce. */
function PrazdnyStav({ icon, text, ...rest }) {
  return (
    <Box className="s4-empty" {...rest} sx={PRAZDNO_SX}>
      <AppIcon name={icon} size={32} barva="var(--apa-text-tertiary, inherit)" />
      <Typography variant="body2" sx={{ margin: 0, color: T.ink2, fontFamily: T.font, fontSize: "var(--apa-font-size-md, 15px)", lineHeight: "var(--apa-line-base, 1.4)" }}>
        {text}
      </Typography>
    </Box>
  );
}

export function SeoWorkspace() {
  const [filtr, setFiltr] = useState("");
  const [dialog, setDialog] = useState(false);
  const [novySlovo, setNovySlovo] = useState("");
  const [novyPozice, setNovyPozice] = useState("");
  const [novyCil, setNovyCil] = useState("");
  const [novyZamer, setNovyZamer] = useState("");
  const [, prekresli] = useState(0);
  const prehledId = useId();
  const slovaId = useId();
  const strankyId = useId();

  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);

  const slova = (data().db?.slova || []).filter((s) =>
    !filtr || String(s.slovo || "").toLowerCase().includes(filtr.toLowerCase())
  );
  const stranky = (data().db?.stranky || []).filter((s) =>
    !filtr || String(s.url || "").toLowerCase().includes(filtr.toLowerCase())
  );
  /* seoKarta.prehled() v legacy vrstve vraci HTML retezec (41-seo.js:558),
     ne objekt. Puvodni Object.entries by z retezce udelal metriku z kazdeho
     pismene. Skutecny objekt propustime, retezec ignorujeme: soucasny stav
     (data().seoKarta neni v kontraktu) zustava prazdny, hook prehled
     zustava v kodu beze zmeny. */
  const prehledRaw = data().seoKarta?.prehled?.();
  const prehled = prehledRaw && typeof prehledRaw === "object" && !Array.isArray(prehledRaw)
    ? prehledRaw : {};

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
    <Box className="s4-workspace" data-view="seo" data-p="seo" sx={KOREN_SX}>
      <header className="s4-head" sx={HLAVICKA_SX}>
        <Typography component="p" className="s4-eyebrow" sx={EYEBROW_SX}>Growth · SEO</Typography>
        <Typography className="s4-title" component="h1" sx={NADPIS_SX}>SEO</Typography>
        <Typography component="p" className="s4-intro" sx={INTRO_SX}>
          Keywords, pages and the follow-up queue for search visibility.
        </Typography>
      </header>

      <Box component="section" className="s4-card" sx={KARTA_SX}>
        {/* Trvaly popisek filtru: audit 190 G2 a vstupy.cjs A6 (jen aria-label),
            apple-liquid-glass.md:107 pozaduje videtelny popisek hledani.
            data-pole i aria-label zustavaji, zmena se znovu zmeri. */}
        <Box component="div" className="s4-actions" sx={AKCE_SX}>
          <TextField
            size="small"
            label="Filter keywords"
            placeholder="Filter keywords"
            value={filtr}
            onChange={(e) => setFiltr(e.target.value)}
            InputProps={{ startAdornment: <SearchIcon aria-hidden="true" sx={{ mr: "var(--apa-s1, 8px)", color: T.ink3 }} /> }}
            inputProps={{ "data-pole": "seoFiltr", "aria-label": "Filter keywords" }}
            sx={FILTR_SX}
          />
          {/* 44 bodu z tokenu, ne literal (audit 190 G6); MuiButton v theme.jsx
              uz minHeight drzi, zde je odkaz na stezku D20 explicitni. */}
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            data-akce="pridejSlovo"
            onClick={() => setDialog(true)}
            sx={TLACITKO_SX}
          >
            Add keyword
          </Button>
        </Box>
      </Box>

      {Object.keys(prehled).length > 0 && (
        <Box component="section" className="s4-card" sx={KARTA_SX} aria-labelledby={prehledId}>
          <Typography className="s4-section-title" component="h2" id={prehledId} sx={SEKCE_SX}>Overview</Typography>
          <Box className="s4-metrics" data-p="prehled" sx={METRIKY_SX}>
            {Object.entries(prehled).map(([k, v]) => (
              <Box key={k} className="s4-metric">
                <Typography component="span" className="s4-metric-label" sx={METRIKA_LABEL_SX}>{k}</Typography>
                <Typography component="span" className="s4-metric-value" sx={METRIKA_HODNOTA_SX}>
                  {typeof v === "number" ? cislo(v) : String(v)}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}

      <Box component="section" className="s4-card" sx={KARTA_SX} aria-labelledby={slovaId}>
        <Typography className="s4-section-title" component="h2" id={slovaId} sx={SEKCE_SX}>Keywords</Typography>
        <List data-p="seznam" aria-label="Keywords" role="list" sx={{ margin: 0, padding: 0 }}>
          {slova.length ? slova.map((s) => (
            <ListItem key={s.id} divider data-seo-id={s.id} sx={RADA_SX}>
              <Box component="span" sx={RADA_OBSAH_SX}>
                <Box component="span" sx={HLAVNI_SX}>{s.slovo}</Box>
                <Box component="span" sx={SUB_SX}>
                  {`Position ${cislo(s.pozice)} · Target ${s.cil || "none"} · Intent ${s.zamer || "none"}`}
                </Box>
              </Box>
            </ListItem>
          )) : (
            /* Jeden tichy symbol a jedna veta (audit 190 G7). AppIcon je sdilena
               ikona z ikony.js, aria-hidden je uz v komponente, data se nemeni. */
            <PrazdnyStav icon="search" text="No keywords yet. Add one to start tracking." role="status" />
          )}
        </List>
      </Box>

      <Box component="section" className="s4-card" sx={KARTA_SX} aria-labelledby={strankyId}>
        <Typography className="s4-section-title" component="h2" id={strankyId} sx={SEKCE_SX}>Pages</Typography>
        <List data-p="stranky" aria-label="Pages" role="list" sx={{ margin: 0, padding: 0 }}>
          {stranky.length ? stranky.map((s) => (
            <ListItem key={s.id || s.url} divider data-stranka-id={s.id || s.url} sx={RADA_SX}>
              <Box component="span" sx={RADA_OBSAH_SX}>
                <Box component="span" sx={HLAVNI_SX}>{s.url}</Box>
                {s.poznamka && <Box component="span" sx={SUB_SX}>{s.poznamka}</Box>}
              </Box>
            </ListItem>
          )) : (
            /* Stejny tvar prazdneho stavu jako u klicovych slov, aby se oba
               stavy merily jednou smlouvou a zadny nebyl jen text (190 G7). */
            <PrazdnyStav icon="file-text" text="No pages tracked yet." role="status" />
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
            <Button data-akce="zrusit" onClick={() => setDialog(false)} sx={TLACITKO_SX}>
              Cancel
            </Button>
            <Button
              variant="contained"
              data-akce="ulozitSlovo"
              disabled={!novySlovo.trim()}
              onClick={pridejSlovo}
              sx={TLACITKO_SX}
            >
              Add
            </Button>
          </>
        }
      >
        <Box className="s4-form" sx={FORMULAR_SX}>
          <TextField autoFocus label="Keyword" fullWidth value={novySlovo} onChange={(e) => setNovySlovo(e.target.value)} sx={POLE_SX} />
          {/* inputMode na ciselnem poli: mobilni klavesnice, audit 190 B2 z
              legacy obrazovky 50-seo. Zadna zmena data ani prahu brany. */}
          <TextField label="Position" type="number" fullWidth value={novyPozice} onChange={(e) => setNovyPozice(e.target.value)} inputProps={{ inputMode: "numeric" }} sx={POLE_SX} />
          <TextField label="Target" fullWidth value={novyCil} onChange={(e) => setNovyCil(e.target.value)} sx={POLE_SX} />
          <TextField label="Intent" fullWidth value={novyZamer} onChange={(e) => setNovyZamer(e.target.value)} sx={POLE_SX} />
        </Box>
      </UiDialog>
    </Box>
  );
}
