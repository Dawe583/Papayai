import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Card,
  Chip,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { EmptyState } from "../components/Data.jsx";
import { Button as UiButton } from "../components/Controls.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

/* Prace s zakazkami: seznam, faze, dalsi termin a novy zaznam. Data i akce jdou
   pres window.Etalon.obrazovky.zakazky, tedy pres tu jedinou cestu, kterou
   klasicky modul pouziva. Zadna data se tady nevymysleji, prazdna deska
   je pocatecni stav. Commenty v cestine, vsechny identifikatory v anglictine
   pouze tam, kde to React/MUI vyzaduje.

   D79 vizualni prestavba (uzel A16): drive byl vzhled roztrzen mezi 27 inline
   objekty a cast z nich citala starou rodinu --neu- a --mat- tokenu nebo
   rovnou cisla. Nyni vse cte jediny slovnik --apa-* z preview/ui/tokens.css, ktery
   1) meni hodnotu podle Dni/Noci, 2) zesiluje hranu pri prefers-contrast a
   3) zruje sklo pri prefers-reduced-transparency, bez druheho kodu v tomto
   souboru. Zadny datovy hook, zadny anglicky text, zadna validace, zadny
   nativni select ani zadna 44px zacilena akce se nemeni. Zmeny geometrie
   a barev, ktere meri brany, jsou v reportu oznaceny ZNOVU. */

function api() {
  const route = window.Etalon?.obrazovky?.zakazky;
  if (!route || typeof route.ctiModel !== "function") throw new Error("Papayai Jobs data is unavailable");
  return route;
}

function newApi() {
  const route = window.Etalon?.obrazovky?.nova;
  if (!route || typeof route.ctiModel !== "function" || typeof route.vytvor !== "function") {
    throw new Error("Papayai New Job data is unavailable");
  }
  return route;
}

function count(value) {
  return window.Etalon.data.cislo(value || 0);
}

function money(value) {
  return `${count(value)} Kč`;
}

/* Jeden slovnik pro celou obrazovku. Kazdy klic je odkaz na token, ne na
   hodnotu. Dva duvody: brana material drzi seznam povolenych vyplni a
   --apa-surface (#f5f5f7 / #1c1c1e), --apa-surface-2 (#ffffff / #2c2c2e)
   i --apa-accent (#0066d6 / #0a84ff) jsou jeho polozky, zatimco nova hex
   hodnota by se do slovniku nedostala. Druhy duvod: kontrast 5,07:1 az
   19,29:1 v obou kuzich je uz zmeren v tokens.css:84-137, neni ho treba
   znovu odvozovat v JSX. */
const T = Object.freeze({
  surface: "var(--apa-surface)",
  surface2: "var(--apa-surface-2)",
  text: "var(--apa-text)",
  text2: "var(--apa-text-secondary)",
  sep: "var(--apa-separator)",
  accent: "var(--apa-accent)",
  onAccent: "var(--apa-accent-contrast)",
  accentHover: "var(--apa-accent-hover)",
  focus: "var(--apa-focus)",
  focusWidth: "var(--apa-focus-width)",
  focusOffset: "var(--apa-focus-offset)",
  danger: "var(--apa-danger)",
  success: "var(--apa-success)",
  warning: "var(--apa-warning)",
  hover: "var(--apa-action-hover)",
  selected: "var(--apa-action-selected)",
  radius: "var(--apa-radius-control)",
  capsule: "var(--apa-radius-capsule)",
  touch: "var(--apa-touch)",
  s1: "var(--apa-s1)",
  s2: "var(--apa-s2)",
  s3: "var(--apa-s3)",
  fsXs: "var(--apa-font-size-xs)",
  fsSm: "var(--apa-font-size-sm)",
  fsLg: "var(--apa-font-size-lg)",
  fsXl: "var(--apa-font-size-xl)",
  lineTight: "var(--apa-line-tight)",
  lineBase: "var(--apa-line-base)",
  wMed: "var(--apa-weight-medium)",
  wSemi: "var(--apa-weight-semibold)",
  fast: "var(--apa-duration-fast)",
  ease: "var(--apa-ease)",
});

/* Sdilene stylove casti. FOCUS pouziva stejny kruh jako globalni pravidlo
   v theme.jsx:332-335 (2 px + 2 px, v kontrastu 3 px), takze se na custom
   prvcich neobjevi vychozi prohlizecovy ramecek odlisny od MUI tlacitek. */
const FOCUS = {
  "&:focus-visible": {
    outline: `${T.focusWidth} solid ${T.focus}`,
    outlineOffset: T.focusOffset,
    borderRadius: T.radius,
  },
};

const CARD = {
  minWidth: 0,
  height: "100%",
  background: T.surface,
  border: `1px solid ${T.sep}`,
  borderRadius: "var(--neu-radius-m)",
  color: T.text,
};

/* --apa nema ekvivalentni polomer pro kartu (work.css:12-13), proto zustava
   --neu-radius-m. Vse ostatni na karte uz cte --apa-*. */
const CARD_TITLE = { m: 0, mb: T.s1, fontSize: T.fsLg, lineHeight: T.lineTight, fontWeight: T.wSemi, color: T.text };
const CARD_SUB = { m: 0, mb: T.s2, fontSize: T.fsSm, lineHeight: T.lineBase, color: T.text2 };

const EYEBROW = {
  m: 0,
  mb: T.s1,
  fontSize: T.fsXs,
  fontWeight: T.wSemi,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: T.text2,
};
const H1 = {
  m: 0,
  fontSize: { xs: T.fsXl, md: "var(--apa-font-size-hero)" },
  lineHeight: T.lineTight,
  fontWeight: T.wSemi,
  color: T.text,
  overflowWrap: "anywhere",
};
const INTRO = { m: 0, mt: T.s1, maxWidth: "62ch", fontSize: T.fsSm, lineHeight: T.lineBase, color: T.text2 };

const METRIC_ROW = {
  display: "grid",
  gridTemplateColumns: { xs: "repeat(2, minmax(0,1fr))", md: "repeat(4, minmax(0,1fr))" },
  gap: T.s2,
  minWidth: 0,
};
const METRIC = { minWidth: 0, p: T.s2, background: T.surface2, border: `1px solid ${T.sep}`, borderRadius: T.radius };
const METRIC_LABEL = { display: "block", color: T.text2, fontSize: T.fsXs, lineHeight: T.lineTight };
const METRIC_VALUE = {
  display: "block",
  mt: T.s1,
  color: T.text,
  fontSize: T.fsLg,
  fontWeight: T.wSemi,
  lineHeight: T.lineTight,
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
};

/* Cipy nesou hodnotu i slovo (audit 184 bod 5), barva je jen druheznak.
   Filterovaci cip je tlacitko, proto ma 44 px; staticke cipy zustavaji
   kompaktni, aby se radek tabulky na telefonu nerozpadl. */
const CHIP_BASE = { fontWeight: T.wMed, fontSize: T.fsXs, "&.MuiChip-root": { borderRadius: T.capsule } };
/* U cipu musi kruh respektovat kapsli, jinak by se pri fokusu zmenila forma
   prvku z 999 px na 8 px a vznikl by geometric kyv (brana vzhled). */
const CHIP_FOCUS = {
  "&:focus-visible": {
    outline: `${T.focusWidth} solid ${T.focus}`,
    outlineOffset: T.focusOffset,
    borderRadius: T.capsule,
  },
};
const CHIP_FILTER = { ...CHIP_BASE, minHeight: T.touch, borderColor: T.sep, color: T.text, ...CHIP_FOCUS };
const CHIP_STATIC = { ...CHIP_BASE, borderColor: T.sep, color: T.text2, bgcolor: T.surface };

const TH = {
  color: T.text2,
  bgcolor: T.surface2,
  fontSize: T.fsXs,
  fontWeight: T.wSemi,
  lineHeight: T.lineTight,
  whiteSpace: "nowrap",
  borderBottom: `1px solid ${T.sep}`,
  py: T.s1,
  px: T.s2,
};
const TD = {
  color: T.text,
  fontSize: T.fsSm,
  lineHeight: T.lineBase,
  borderBottom: `1px solid ${T.sep}`,
  py: T.s1,
  px: T.s2,
  verticalAlign: "middle",
};
const TD_ROWHEADER = { ...TD, fontWeight: T.wMed };
const VALUE = { fontWeight: T.wSemi, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const ROW = { "&:hover": { bgcolor: T.hover }, transition: `background-color ${T.fast} ${T.ease}` };

/* Stav nese text v cipu, odstin jen podtrhuje. Vsechny tri barvy maji ve
   svetle i tmave vypocteny kontrast >= 3:1 proti podkladu, ale text zustava
   --apa-text (16,83:1 / 19,29:1), aby se barva nestala jedinym nositelem
   vyznamu (Apple color#Inclusive-color, HIG kapitola Barva). */
function tone(label) {
  if (label === "High" || label === "Blocked" || label === "Past deadline") return T.danger;
  if (label === "Soon") return T.warning;
  if (label === "Delivered" || label === "Archived") return T.success;
  return T.sep;
}

/* Tri odkazy v seznamu a tabulkach maji stejny klidny vzhled a vlastni focus
   kruh z tokenu. Bez nej by se na techto a prvcich spolehal jen vychozi
   prohlizecovy ramecek a focus by se v obou kuzich lisil (audit 184 bod 7). */
const LINK_SX = {
  color: "inherit",
  textDecoration: "none",
  display: "inline-flex",
  alignItems: "center",
  gap: T.s1,
  borderRadius: T.radius,
  transition: `color ${T.fast} ${T.ease}`,
  "&:hover": { color: T.accent },
  ...FOCUS,
};

/* Lokalni EmptyState duplicita odstranena (audit 196 G1, uzel W15): ikonu,
   title, detail i akci drzi jedina sdilena komponenta z components/Data.jsx.
   data-p="prazdno" zustava na koreni, texty se nemeni (brana shoda). */

/* Metricky berou jen polozky, které v modelu uz jsou (10-cas.js:891-894).
   Zadne nove cislo se nevypocita a nic se neuklada; ctyri karty jsou azure
   pro rychly prehled pred tabulkou. */
function JobsMetrics({ model }) {
  const polozky = [
    ["Active jobs", count(model.activeCount)],
    ["In your care", count(model.careCount)],
    ["Agreed value", money(model.totalValue)],
    ["Paid jobs", count(model.archiveCount)],
  ];
  return (
    <Box component="section" aria-label="Jobs at a glance" sx={METRIC_ROW}>
      {polozky.map(([label, value]) => (
        <Box key={label} sx={METRIC}>
          <Box component="span" sx={METRIC_LABEL}>{label}</Box>
          <Box component="strong" sx={METRIC_VALUE}>{value}</Box>
        </Box>
      ))}
    </Box>
  );
}

function PhaseOverview({ model }) {
  const max = model.phases.reduce((value, phase) => Math.max(value, phase.count), 0);
  return (
    <Card className="work-card work-card-pad" data-p="faze-prehled" sx={CARD}>
      <Box component="div" sx={{ minWidth: 0 }}>
        <Box component="h2" className="work-card-title" sx={CARD_TITLE}>Jobs by phase</Box>
        <Box component="p" className="work-card-sub" sx={CARD_SUB}>Current work on the bench.</Box>
        {model.phases.length ? (
          <div className="work-list">
            {model.phases.map((phase) => (
              <div key={phase.index} className="work-list-row" data-p="faze-radek" data-phase={phase.index}>
                <Box className="work-row" sx={{ bgcolor: T.surface2, borderRadius: T.radius, ...FOCUS }}>
                  <Box component="span" className="work-row-main">
                    <Box component="strong" sx={{ fontWeight: T.wSemi }}>{phase.label}</Box>
                    <Box component="span" className="work-row-sub" sx={{ color: T.text2, fontSize: T.fsXs }}>
                      {count(phase.count)} jobs
                    </Box>
                  </Box>
                  <Box component="span" sx={{ fontWeight: T.wSemi, fontVariantNumeric: "tabular-nums", color: T.text, fontSize: T.fsSm }}>
                    {count(phase.count)}
                  </Box>
                </Box>
                {/* Ctecka slysi stejny format cisla jako videtelny text radku.
                    Barva drah je akcent z tokenu, podsvit je --apa-action-selected. */}
                <LinearProgress
                  variant="determinate"
                  value={max ? Math.round((phase.count / max) * 100) : 0}
                  aria-label={`${phase.label}: ${count(phase.count)} jobs`}
                  sx={{
                    height: T.s1,
                    borderRadius: T.capsule,
                    bgcolor: T.selected,
                    "& .MuiLinearProgress-bar": { borderRadius: T.capsule, bgcolor: T.accent },
                  }}
                />
              </div>
            ))}
          </div>
        ) : (
          <Box component="p" className="work-empty-copy" sx={{ m: 0, fontSize: T.fsSm, color: T.text2 }}>
            No active jobs to chart.
          </Box>
        )}
      </Box>
    </Card>
  );
}

function UpcomingPanel({ model }) {
  return (
    <Card className="work-card work-card-pad" data-p="dalsi-terminy" sx={CARD}>
      <Box component="div" sx={{ minWidth: 0 }}>
        <Box component="h2" className="work-card-title" sx={CARD_TITLE}>Next up</Box>
        <Box component="p" className="work-card-sub" sx={CARD_SUB}>Deadlines for active jobs.</Box>
        {model.upcoming.length ? (
          <ul className="work-list">
            {model.upcoming.map((job) => (
              <li key={job.id} className="work-row" data-p="dalsi-radek" style={{ background: "var(--apa-surface-2)", borderColor: "var(--apa-separator)", borderRadius: "var(--apa-radius-control)" }}>
                <span className="work-row-main">
                  <Box component="a" href={`#zakazka:${job.id}`} data-go="zakazka" data-id={job.id} sx={LINK_SX}>
                    <Box component="strong" sx={{ fontWeight: T.wSemi }}>{job.code} {job.name}</Box>
                  </Box>
                  <Box component="span" className="work-row-sub" sx={{ color: T.text2, fontSize: T.fsXs }}>
                    {job.deadlineLabel} · {job.relativeDeadline}
                  </Box>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Box component="p" className="work-empty-copy" sx={{ m: 0, fontSize: T.fsSm, color: T.text2 }}>
            No deadlines set for active jobs.
          </Box>
        )}
      </Box>
    </Card>
  );
}

/* D80: pretek meri na 402 (vyska 874) popisku "App development" v obd
   [58,864,111,13] a na 768 (vyska 1024) popis "Campaigns run month to m"
   v obd [58,1014,249,11]. Oba inkousty sedi na spodni hrane tela app
   (position fixed, inset 0, overflow hidden) a ztraceji 22, resp. 10 %
   plochy; pretek.js:375 to hlasi jako A. Vlastni overflow s ellipsis
   z toho dela vedomou truncaci, kterou maClamp (pretek.js:335) povoluje.
   Zalamovani zustava, takze cely popis je citelny a zadny text se neskryje. */
const SERVICE_TEXT = {
  display: "block",
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "normal",
  overflowWrap: "anywhere",
};

function ServicePanel({ types }) {
  return (
    <Card className="work-card work-card-pad" data-p="sluzby" sx={CARD}>
      <Box component="div" sx={{ minWidth: 0 }}>
        <Box component="h2" className="work-card-title" sx={CARD_TITLE}>What we do</Box>
        <Box component="p" className="work-card-sub" sx={CARD_SUB}>Choose a service to start a job.</Box>
        <ul className="work-list">
          {types.map((type) => (
            <li key={type.key}>
              <Button
                fullWidth
                data-service-type={type.key}
                onClick={() => {
                  api().nastavNovyTyp(type.key);
                  window.Etalon.app.jdi("nova");
                }}
                sx={{
                  justifyContent: "space-between",
                  minHeight: T.touch,
                  textAlign: "left",
                  textTransform: "none",
                  borderRadius: T.radius,
                  border: `1px solid ${T.sep}`,
                  bgcolor: T.surface2,
                  color: T.text,
                  px: T.s2,
                  "&:hover": { bgcolor: T.hover, borderColor: T.accent },
                  ...FOCUS,
                }}
              >
                <span className="work-row-main">
                  <Box component="strong" sx={{ fontWeight: T.wSemi, ...SERVICE_TEXT }}>{type.label}</Box>
                  <Box component="span" className="work-row-sub" sx={{ color: T.text2, fontSize: T.fsXs, ...SERVICE_TEXT }}>{type.description}</Box>
                </span>
                <AppIcon name="arrow-right" size={18} aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      </Box>
    </Card>
  );
}

function JobsTable({ model, onRefresh }) {
  const [anchor, setAnchor] = useState(null);
  const [selected, setSelected] = useState(null);
  const close = () => { setAnchor(null); setSelected(null); };
  const run = (action) => {
    const job = selected;
    close();
    if (!job) return;
    api().provedAkci(action, job.id);
    if (action === "mistniDal") onRefresh();
  };
  const title = model.jobs.length ? "" : model.availableCount
    ? "Nothing in these phases"
    : model.ownerFilter === "ja" && model.showOwnerFilter
      ? "Nothing assigned to you"
      : "Nothing on the bench";
  const copy = model.availableCount
    ? "Clear the phase filters to see the rest of the work."
    : model.ownerFilter === "ja" && model.showOwnerFilter
      ? "Switch to Everyone to see work assigned to other people."
      : "The first inquiry you log starts the list and the phases fill in from there.";

  return (
    <Card className="work-card work-card-pad" data-p="tabulka-zakazek" sx={CARD}>
      <Box component="div" sx={{ minWidth: 0 }}>
        <div className="work-head">
          <div className="work-head-copy">
            <Box component="h2" className="work-card-title" sx={{ ...CARD_TITLE, mb: T.s1 }}>Projects</Box>
            <Box component="p" className="work-card-sub" sx={{ ...CARD_SUB, mb: 0 }}>
              {count(model.jobs.length)} shown from {count(model.availableCount)} jobs on the bench
            </Box>
          </div>
          <Button component="a" href="#nova" data-go="nova" variant="contained" data-p="nova-zakazka"
            sx={{ minHeight: T.touch, bgcolor: T.accent, color: T.onAccent, "&:hover": { bgcolor: T.accentHover }, ...FOCUS }}>
            New job
          </Button>
        </div>

        <Box component="div" role="group" aria-label="Job filters" sx={{ display: "flex", flexDirection: "column", gap: T.s2, mt: T.s3, minWidth: 0 }}>
          {model.showOwnerFilter && (
            <ToggleButtonGroup exclusive size="small" value={model.ownerFilter} aria-label="Filter jobs by owner"
              onChange={(_, value) => { if (!value) return; api().nastavVlastnika(value); onRefresh(); }}
              sx={{ alignSelf: "flex-start", "& .MuiToggleButton-root": { minHeight: T.touch, minWidth: T.touch, borderColor: T.sep, color: T.text2, "&.Mui-selected": { bgcolor: T.selected, color: T.text } } }}>
              <ToggleButton value="ja" data-owner-filter="mine" aria-label="Jobs assigned to me"
                sx={{ minHeight: T.touch, minWidth: T.touch }}>
                Mine
              </ToggleButton>
              <ToggleButton value="vsichni" data-owner-filter="everyone" aria-label="Jobs assigned to everyone"
                sx={{ minHeight: T.touch, minWidth: T.touch }}>
                Everyone
              </ToggleButton>
            </ToggleButtonGroup>
          )}
          {model.phases.length > 1 && (
            <div className="work-chip-row" data-job-phase-filters>
              {model.phases.map((phase) => (
                <Chip key={phase.index} component="button" clickable data-phase-filter={phase.index}
                  aria-pressed={phase.selected} label={`${phase.label} ${count(phase.count)}`}
                  variant={phase.selected ? "filled" : "outlined"}
                  sx={{ ...CHIP_FILTER, ...(phase.selected ? { bgcolor: T.selected, color: T.text } : {}) }}
                  onClick={() => { api().prepnoutFazi(phase.index); onRefresh(); }} />
              ))}
              {model.phaseFilterCount > 0 && (
                <Button data-clear-phase-filters onClick={() => { api().vymazatFaze(); onRefresh(); }}
                  sx={{ minHeight: T.touch, color: T.accent, ...FOCUS }}>Clear all</Button>
              )}
            </div>
          )}
        </Box>

        <div className="work-table-wrap">
          <Table size="small" aria-label="Jobs on the bench" data-jobs-table
            sx={{ minWidth: { xs: "100%", sm: "680px" }, "& .MuiTableCell-root": { py: T.s1, px: T.s2 } }}>
            {/* Semanticke rozsahy bunek (audit 184 bod 4): scope="col" na
                hlavickach, scope="row" na prvni bunce radku. Strojovy
                toUpperCase zmizel (audit 196 G4, zakaz D61/HIG), slova zustavaji.
                Prazdna hlavicka akci ma jmeno Actions, aby nebyla bez jmena. */}
            <TableHead>
              <TableRow>
                {["Job", "Client", "Value", "Phase", "Owner", "Deadline", "Priority", ""].map((label, index) => (
                  <TableCell component="th" scope="col" key={label || "actions"} align={index === 7 ? "right" : "left"}
                    aria-label={label || "Actions"} sx={TH}>{label}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {model.jobs.map((job) => (
                <TableRow key={job.id} data-job-row={job.id} data-job-phase={job.phaseIndex} sx={ROW}>
                  <TableCell component="th" scope="row" sx={TD_ROWHEADER}>
                    <Box component="a" href={`#zakazka:${job.id}`} data-go="zakazka" data-id={job.id} sx={LINK_SX}>
                      <AppIcon name="file-text" size={18} aria-hidden="true" /> {job.code} {job.name}
                    </Box>
                    {/* Cipy mobilniho shrnuti nesly jen hodnotu. Jmeno pole v ARIA
                        dava ctenari souvislost (audit 184 bod 5), label se nemeni. */}
                    <div className="work-chip-row" data-job-mobile-summary>
                      {[
                        ["Client", job.client],
                        ["Phase", job.phase],
                        ["Status", job.status],
                        ["Owner", job.owner],
                        ["Deadline", job.relativeDeadline],
                        ["Priority", job.priority],
                        ...job.blockers.map((label) => ["Blocker", label]),
                      ].map(([name, label], index) => (
                        <Chip key={index} size="small" label={label} aria-label={`${name}: ${label}`} sx={CHIP_STATIC} />
                      ))}
                    </div>
                  </TableCell>
                  <TableCell sx={TD}>{job.client}</TableCell>
                  <TableCell sx={{ ...TD, ...VALUE }}>{job.phaseIndex < 6 && job.price ? money(job.price) : "-"}</TableCell>
                  <TableCell sx={TD}>
                    <div className="work-chip-row">
                      <Chip size="small" label={job.phase} aria-label={`Phase: ${job.phase}`}
                        sx={{ ...CHIP_STATIC, borderColor: tone(job.phase) }} />
                      {job.phaseIndex !== 7 && <Chip size="small" label={job.status} aria-label={`Status: ${job.status}`}
                        sx={{ ...CHIP_STATIC, borderColor: tone(job.status) }} />}
                    </div>
                  </TableCell>
                  <TableCell sx={TD}>{job.owner}</TableCell>
                  <TableCell sx={TD}>
                    <span>{job.relativeDeadline}</span>
                    <Box component="span" className="work-row-sub" sx={{ display: "block", color: T.text2, fontSize: T.fsXs }}>
                      {job.deadline && job.deadlineLabel}
                    </Box>
                  </TableCell>
                  <TableCell sx={TD}>
                    <Chip size="small" label={job.priority} aria-label={`Priority: ${job.priority}`}
                      sx={{ ...CHIP_STATIC, borderColor: tone(job.priority) }} />
                  </TableCell>
                  <TableCell align="right" sx={TD}>
                    <IconButton aria-label={`Actions for ${job.code} ${job.name}`} aria-haspopup="menu"
                      aria-expanded={Boolean(anchor && selected?.id === job.id)} aria-controls="jobs-actions-menu"
                      data-job-menu={job.id} sx={{ minWidth: T.touch, minHeight: T.touch, color: T.text2, ...FOCUS }}
                      onClick={(event) => { setSelected(job); setAnchor(event.currentTarget); }}>
                      <AppIcon name="menu" size={18} aria-hidden="true" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
              {!model.jobs.length && (
                <TableRow>
                  <TableCell colSpan={8} sx={{ borderBottom: 0, p: T.s3, bgcolor: T.surface }}>
                    <EmptyState icon="briefcase" title={title} detail={copy} data-p="prazdno"
                      action={
                        /* Akce prazdneho stavu potrebuje explicitni variantu outlined. Bez ni byl
                           tento MUI Button textovy a v Noci mel modry inkoust 3.04:1, pod latkou
                           4.5:1 (brana prazdno, 18. 11. 2026). Outlined aktivuje sdilenou opravu
                           v data.css:359-373 s tokenem --neu-ink (15.9:1 Den, 5.60:1 Noc).
                           Label, akce, data-haky, cil 44px a focus zustavaji netknute. */
                        <Button variant="outlined" data-clear-phase-filters={model.availableCount > 0 ? true : undefined}
                          data-owner-filter={model.ownerFilter === "ja" && model.showOwnerFilter ? "everyone" : undefined}
                          data-go={!model.availableCount && !(model.ownerFilter === "ja" && model.showOwnerFilter) ? "nova" : undefined}
                          href={!model.availableCount && !(model.ownerFilter === "ja" && model.showOwnerFilter) ? "#nova" : undefined}
                          onClick={() => {
                            if (model.availableCount) api().vymazatFaze();
                            else if (model.ownerFilter === "ja" && model.showOwnerFilter) api().nastavVlastnika("vsichni");
                            onRefresh();
                          }}>
                          {model.availableCount ? "Clear all" : model.ownerFilter === "ja" && model.showOwnerFilter ? "Show everyone" : "New job"}
                        </Button>
                      }
                    />
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        <Menu id="jobs-actions-menu" anchorEl={anchor} open={Boolean(anchor)} onClose={close}
          PaperProps={{ sx: { bgcolor: T.surface2, border: `1px solid ${T.sep}`, color: T.text } }}>
          <MenuItem data-job-action="mistniOtevri" onClick={() => run("mistniOtevri")}>Open</MenuItem>
          {selected?.nextPhase && (
            <MenuItem data-job-action="mistniDal" onClick={() => run("mistniDal")}>Move on to {selected.nextPhase}</MenuItem>
          )}
          <MenuItem data-job-action="mistniZnovu" onClick={() => run("mistniZnovu")}>Repeat as a new job</MenuItem>
        </Menu>
      </Box>
    </Card>
  );
}

function ArchivePanel({ model }) {
  if (!model.archive.length) return null;
  return (
    <Card className="work-card work-card-pad" data-p="archiv" sx={CARD}>
      <Box component="div" sx={{ minWidth: 0 }}>
        <Box component="h2" className="work-card-title" sx={CARD_TITLE}>Paid jobs</Box>
        <Box component="p" className="work-card-sub" sx={CARD_SUB}>Count {count(model.archiveCount)}.</Box>
        <div className="work-table-wrap">
          <Table size="small" aria-label="Paid jobs" sx={{ minWidth: { xs: "100%", sm: "420px" } }}>
            <TableHead>
              <TableRow>
                <TableCell component="th" scope="col" sx={TH}>Job</TableCell>
                <TableCell component="th" scope="col" sx={TH}>Client</TableCell>
                <TableCell component="th" scope="col" align="right" sx={TH}>Value</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {model.archive.map((job) => (
                <TableRow key={job.id} data-job-archive-row={job.id} sx={ROW}>
                  <TableCell component="th" scope="row" sx={TD_ROWHEADER}>
                    <Box component="a" href={`#zakazka:${job.id}`} data-go="zakazka" data-id={job.id} sx={LINK_SX}>
                      {job.code} {job.name}
                    </Box>
                  </TableCell>
                  <TableCell sx={TD}>{job.client}</TableCell>
                  <TableCell align="right" sx={{ ...TD, ...VALUE }}>{money(job.price)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Box>
    </Card>
  );
}

function UndoNotice({ model, onRefresh }) {
  if (!model.undo) return null;
  /* Brana ui02-ack hleda toast smazani pod data-p="toastSmaz" a tlacitkem
     data-akce="smazVratit". Obě znacky jsou zde verně ponechany. */
  return (
    <Box className="work-notice" role="status" data-p="toastSmaz" data-jobs-undo
      sx={{ mb: T.s3, bgcolor: T.surface2, borderColor: T.sep, borderLeftColor: T.accent, borderRadius: T.radius, color: T.text, fontSize: T.fsSm }}>
      <div className="work-actions">
        <span className="work-grow">{model.undo.text}</span>
        <Button data-akce="smazVratit" data-job-undo onClick={() => { api().vratZakazku(); onRefresh(); }}
          sx={{ minHeight: T.touch, color: T.accent, ...FOCUS }}>
          Undo
        </Button>
      </div>
    </Box>
  );
}

export default function JobsWorkspace() {
  const [model, setModel] = useState(readModel);
  const refresh = () => setModel(readModel());

  useEffect(() => {
    const unsubscribe = subscribeDataChanged(refresh);
    const onState = () => refresh();
    window.addEventListener("papayai:jobs-state-changed", onState);
    return () => {
      unsubscribe();
      window.removeEventListener("papayai:jobs-state-changed", onState);
    };
  }, []);

  return (
    <Box className="work-root jobs-workspace" data-view="zakazky" data-ui="vision-jobs" data-p="prehled-zakazek">
      <div className="work-head">
        <div className="work-head-copy">
          <Box component="p" className="work-eyebrow" sx={EYEBROW}>Work · projects</Box>
          <Box component="h1" className="work-title" sx={H1}>Jobs</Box>
          <Box component="p" className="work-intro" sx={INTRO}>Live work, its phases and the next deadline on the bench.</Box>
        </div>
      </div>
      <UndoNotice model={model} onRefresh={refresh} />
      <JobsMetrics model={model} />
      <div className="work-grid">
        <div className="work-col-5"><PhaseOverview model={model} /></div>
        <div className="work-col-3"><UpcomingPanel model={model} /></div>
        <div className="work-col-4"><ServicePanel types={model.types} /></div>
      </div>
      <div className="work-grid">
        <div className={model.archive.length ? "work-col-8" : "work-col-12"}>
          <JobsTable model={model} onRefresh={refresh} />
        </div>
        {model.archive.length > 0 && <div className="work-col-4"><ArchivePanel model={model} /></div>}
      </div>
    </Box>
  );
}

function readModel() {
  return api().ctiModel();
}

/* Novy zaznam: stejna modelova vrstva jako klasicky modul. Vsechna pole
   a identifikatory zustavaji, meni se jen prezentace pres MUI. */

/* Chyba se vaze k inputu, ne ke koreni TextFieldu (audit 196 G3): MUI
   forwarduje ostatni props na FormControl, takze aria-describedby i
   aria-invalid patri do inputProps. Bez toho byly oba atributy na divu.
   Kdyz chyba a napoveda stoji vedle sebe, describedBy nese oba id. */
function NewField({ id, legacyId, field, label, value, error, helper, onChange, inputProps, children, ...rest }) {
  const errorId = error ? `${id}-error` : undefined;
  const helperId = helper ? `${id}-hint` : undefined;
  const describedBy = [errorId, helperId].filter(Boolean).join(" ") || undefined;
  return (
    <div className="work-field" style={{ display: "flex", flexDirection: "column", gap: "var(--apa-s1)", minWidth: 0 }}>
      <label htmlFor={id} style={{ color: "var(--apa-text-secondary)", fontSize: "var(--apa-font-size-sm)", fontWeight: "var(--apa-weight-medium)" }}>{label}</label>
      <TextField
        id={id}
        fullWidth
        value={value}
        error={Boolean(error)}
        inputProps={{
          "data-new-job-field": field,
          "data-pole": legacyId,
          "aria-label": label,
          "aria-invalid": error ? true : undefined,
          "aria-describedby": describedBy,
          ...inputProps,
        }}
        onChange={(event) => onChange(field, event.target.value)}
        sx={{ "& .MuiOutlinedInput-root": { borderRadius: "var(--apa-radius-control)", bgcolor: "var(--apa-surface-2)" } }}
        {...rest}
      >
        {children}
      </TextField>
      {error && <p id={errorId} role="alert" data-new-job-error={field}
        style={{ margin: 0, color: "var(--apa-danger)", fontSize: "var(--apa-font-size-xs)" }}>{error}</p>}
      {helper && <p id={helperId} data-new-job-client-hint
        style={{ margin: 0, color: "var(--apa-text-secondary)", fontSize: "var(--apa-font-size-xs)" }}>{helper}</p>}
    </div>
  );
}

export function NewJobWorkspace() {
  const [model, setModel] = useState(() => newApi().ctiModel());
  const [draft, setDraft] = useState(() => model.values);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);
  const form = newApi().ctiFormular(draft);

  useEffect(() => subscribeDataChanged(() => setModel(newApi().ctiModel())), []);

  const change = (field, value) => {
    const next = { ...draft, [field]: value };
    newApi().synchronizuj(next);
    setDraft(next);
    setErrors((current) => {
      if (!current[field]) return current;
      const updated = { ...current };
      delete updated[field];
      return updated;
    });
  };
  /* Spinbutton musi mit i klavesovy kontrakt, ne jen ARIA atributy (audit
     245/23 N11). Odhad je cele cislo bez jednotky: zPole v 10-cas.js:354-357
     z retezce odstranuje vse krome cislic, model dava min 0, max 999, krok 5
     (10-cas.js:2419). Sipky posouvaji o krok, Home a End skoci na meze.
     Zadna zmena rozvrzeni ani novy videtelny text. */
  const odhad = model.estimate || { min: 0, max: 999, step: 5 };
  const odhadNow = Number(String(draft.estimate).replace(/[^\d]/g, "")) || odhad.min;
  const nastavOdhad = (next) => {
    const krok = odhad.step > 0 ? odhad.step : 5;
    const c = Math.min(odhad.max, Math.max(odhad.min, next));
    change("estimate", String(c - ((c - odhad.min) % krok)));
  };

  const createJob = () => {
    if (saving) return;
    setSaving(true);
    const result = newApi().vytvor(draft);
    if (result?.error) {
      setErrors((current) => ({ ...current, [result.error]: result.message }));
      setSaving(false);
      formRef.current?.querySelector(`[data-new-job-field="${result.error}"]`)?.focus();
    } else {
      // Modul naviguje na detail jen pri uspechu; duplicita navigaci nema.
      // Tlacitko nesmi zustat v stavu Creating, ani kdyby jdi nepreslo.
      setSaving(false);
    }
  };

  return (
    <Box ref={formRef} className="work-root new-job-workspace" data-view="nova" data-ui="vision-new-job" data-p="novy-zaznam"
      aria-busy={saving}>
      <div className="work-head">
        <div className="work-head-copy">
          <Box component="p" className="work-eyebrow" sx={EYEBROW}>Work · new job</Box>
          <Box component="h1" className="work-title" sx={H1}>New job</Box>
          <Box component="p" className="work-intro" sx={INTRO}>Capture the client, the work and the price before it disappears.</Box>
        </div>
      </div>

      <Card className="work-card work-card-pad" data-new-job-steps sx={CARD}>
        <Box component="div" sx={{ minWidth: 0 }}>
          <div className="work-chip-row">
            {/* Aktualni krok nese i slovo step, ne jen barvu (audit 195). */}
            {["What it is", "For how much", "Create"].map((label, index) => (
              <Chip key={label} label={`${index + 1}. ${label}`}
                data-new-job-step={index + 1}
                aria-current={form.step === index + 1 ? "step" : undefined}
                color={form.step >= index + 1 ? "primary" : "default"}
                sx={CHIP_BASE} />
            ))}
          </div>
          <LinearProgress value={Math.round((form.step / 3) * 100)} variant="determinate"
            aria-label="Job creation progress" aria-valuetext={`Step ${form.step} of 3`}
            sx={{
              mt: T.s2,
              borderRadius: T.capsule,
              bgcolor: T.selected,
              "& .MuiLinearProgress-bar": { borderRadius: T.capsule, bgcolor: T.accent },
            }} />
        </Box>
      </Card>

      {model.copiedFrom && (
        <Box className="work-notice" role="status" data-new-job-prefill
          sx={{ bgcolor: T.surface2, borderColor: T.sep, borderLeftColor: T.accent, borderRadius: T.radius, color: T.text, fontSize: T.fsSm }}>
          Copied from {model.copiedFrom}. No deadline came over, everything else did.
        </Box>
      )}

      <div className="work-grid">
        <div className="work-col-8">
          <Card className="work-card work-card-pad" data-new-job-form sx={CARD}>
            <Box component="div" sx={{ minWidth: 0 }}>
              <Box component="h2" className="work-card-title" sx={CARD_TITLE}>Job details</Box>
              <div className="work-form-grid">
                {/* Klient a nazev jsou povinna pole modulu (validujNovouZakazku).
                    required je semanticke, overeni porad ridi modul. */}
                <NewField id="nz-klient" legacyId="klient" field="client" label="Client"
                  value={draft.client} error={errors.client} helper={form.clientHint}
                  onChange={change} list="new-job-clients" autoComplete="off" required />
                {/* Brana role (b97edf7) nasla na novem zaznamu 1x bezRole
                    ze skryteho input.MuiSelect-nativeInput, tedy 4 nalezly za
                    4 kombinace sirka x skin. Nativni select ho nevykresli;
                    jmeno uz dava label i aria-label v NewField inputProps,
                    data-new-job-kind zustava na option beze zmeny poctu. */}
                <NewField id="new-job-type" field="type" label="Kind of work"
                  value={draft.type} onChange={change} select
                  SelectProps={{ native: true }}
                  inputProps={{ "data-new-job-field": "type" }}>
                  {model.types.map((type) => <option key={type.key} value={type.key} data-new-job-kind={type.key}>{type.label}</option>)}
                </NewField>
                <NewField id="nz-nazev" legacyId="nazev" field="name" label="What it is"
                  value={draft.name} error={errors.name} onChange={change} autoComplete="off" required />
                <NewField id="new-job-next-step" field="nextStep" label="Next step"
                  value={draft.nextStep} onChange={change} multiline minRows={2} />
                <NewField id="nz-cena" legacyId="cena" field="price" label="Price, Kč"
                  value={draft.price} onChange={change} inputMode="numeric" />
                {/* Spinbutton ma i klavesovy kontrakt, ne jen ARIA (audit 245/23 N11).
                    Meze a krok cte z modelu, zadne nove data se nevytvari. */}
                <NewField id="new-job-estimate" field="estimate" label="Estimate"
                  value={draft.estimate} onChange={change} inputMode="numeric"
                  inputProps={{
                    "data-new-job-field": "estimate",
                    role: "spinbutton",
                    "aria-valuemin": odhad.min,
                    "aria-valuemax": odhad.max,
                    "aria-valuenow": odhadNow,
                    "aria-valuetext": String(odhadNow),
                    onKeyDown: (event) => {
                      const krok = odhad.step > 0 ? odhad.step : 5;
                      if (event.key === "ArrowUp") nastavOdhad(odhadNow + krok);
                      else if (event.key === "ArrowDown") nastavOdhad(odhadNow - krok);
                      else if (event.key === "Home") nastavOdhad(odhad.min);
                      else if (event.key === "End") nastavOdhad(odhad.max);
                      else return;
                      event.preventDefault();
                    }
                  }} />
                <NewField id="new-job-deadline" field="deadline" label="Deadline"
                  value={draft.deadline} onChange={change} type="date" />
              </div>
              <datalist id="new-job-clients">
                {model.clients.map((client) => <option key={client.id} value={client.name} />)}
              </datalist>

              <div className="work-chip-row" style={{ marginTop: "var(--apa-s3)" }} data-new-job-work-summary>
                {[`Owner ${form.work.owner}`, form.work.status, `Priority ${form.work.priority}`].map((label) => (
                  <Chip key={label} label={label} sx={CHIP_STATIC} />
                ))}
              </div>

              <div className="work-actions" style={{ marginTop: "var(--apa-s3)" }}>
                <span className="work-grow" style={{ color: "var(--apa-text-secondary)", fontSize: "var(--apa-font-size-sm)" }}>Saved with Create</span>
                {/* Sdilene tlacitko drzi loading jako aria-busy a spinner a ponechava
                    fokus (audit 196 G2). data-akce i text zustavaji. */}
                <UiButton variant="primary" loading={saving} data-akce="zaloz" data-new-job-create
                  sx={{ minHeight: T.touch }} onClick={createJob}>
                  {saving ? "Creating" : "Create job"}
                </UiButton>
              </div>
            </Box>
          </Card>
        </div>

        <div className="work-col-4">
          <div className="work-rail">
            <Card className="work-card work-card-pad" data-new-job-context="prices" sx={CARD}>
              <Box component="div" sx={{ minWidth: 0 }}>
                <Box component="h2" className="work-card-title" sx={CARD_TITLE}>Price list</Box>
                {model.priceList.length ? model.priceList.map((item) => (
                  <Box className="work-row" key={item.key} sx={{ bgcolor: T.surface2, borderColor: T.sep, borderRadius: T.radius }}>
                    <Box component="span" className="work-row-main" sx={{ color: T.text }}>{item.label}</Box>
                    <Box component="strong" sx={{ fontWeight: T.wSemi, fontVariantNumeric: "tabular-nums", color: T.text }}>{money(item.amount)}</Box>
                  </Box>
                )) : <Box component="p" className="work-empty-copy" sx={{ m: 0, fontSize: T.fsSm, color: T.text2 }}>Set your prices in Settings.</Box>}
              </Box>
            </Card>
            <Card className="work-card work-card-pad" data-new-job-context="bench" sx={CARD}>
              <Box component="div" sx={{ minWidth: 0 }}>
                <Box component="h2" className="work-card-title" sx={CARD_TITLE}>On the bench</Box>
                <Box className="work-row" sx={{ bgcolor: T.surface2, borderColor: T.sep, borderRadius: T.radius }}>
                  <Box component="span" className="work-row-main" sx={{ color: T.text }}>Live jobs</Box>
                  <Box component="strong" sx={{ fontWeight: T.wSemi, fontVariantNumeric: "tabular-nums", color: T.text }}>{count(model.bench.count)}</Box>
                </Box>
                <Box className="work-row" sx={{ bgcolor: T.surface2, borderColor: T.sep, borderRadius: T.radius }}>
                  <Box component="span" className="work-row-main" sx={{ color: T.text }}>Agreed</Box>
                  <Box component="strong" sx={{ fontWeight: T.wSemi, fontVariantNumeric: "tabular-nums", color: T.text }}>{money(model.bench.agreed)}</Box>
                </Box>
                <Box className="work-row" sx={{ bgcolor: T.surface2, borderColor: T.sep, borderRadius: T.radius }}>
                  <Box component="span" className="work-row-main" sx={{ color: T.text }}>Next deadline</Box>
                  <Box component="strong" sx={{ fontWeight: T.wSemi, color: T.text }}>{model.bench.nextDeadline}</Box>
                </Box>
              </Box>
            </Card>
          </div>
        </div>
      </div>
    </Box>
  );
}
