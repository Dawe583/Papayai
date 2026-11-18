import { useEffect, useId, useState } from "react";
import { Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton, TextField } from "@mui/material";
import CloseIcon from "@mui/icons-material/CloseRounded";
import AppIcon from "../AppIcon.jsx";
import { EmptyState } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

const DONE_LIMIT = 4;

/* Sliby: id, text, komu (klient nebo null), termin, splneno, kdo. Cteni
   synchronne z D.db, zapis jedinou cestou D.zmen(). Zadne vymyslene udaje. */

/* JEDEN slovnik --apa-* tokenu pro celou obrazovku (D79). Drive se barvy a
   rozstupy rozjely: cast brala --neu-*, cast --mat-*, cast uz --apa-*, takze
   tmavy rezim a zvyseny kontrast krouzily pres tri ruzne vrtule. Vsechno nize
   cte vyhradne --apa-* z preview/ui/tokens.css, zadna nova barva ani odstup
   nevznikl. Material: sklo je funkcni vrstva a do obsahu nepatri (HIG
   materials), karty, radky, cipy i prazdne stavy nesou --apa-surface a
   --apa-surface-2 bez inset stinu. Bezpecne oblasti se scitaji jednou v koreni. */
const VYSKA_CIL = { minWidth: "var(--apa-touch)", minHeight: "var(--apa-touch)" };

/* Spolecny fokusni kruh. Sirka a odsazeni z tokens.css:46-47, barva
   --apa-focus ma 5,42:1 ve Dni a 5,76:1 v Noci. Kruh dostava i ne-MUI
   prvek (radek vyberu osoby), ktery by jinak zustal bez viditelne stopy. */
const FOKUS = {
  "&:focus-visible": {
    outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
    outlineOffset: "var(--apa-focus-offset, 2px)",
  },
};

const STILY = {
  display: "flex",
  flexDirection: "column",
  width: "100%",
  minWidth: 0,
  maxWidth: "var(--ui-content, 1440px)",
  mx: "auto",
  boxSizing: "border-box",
  /* --ui-content (1440 px) brani roztazeni na 1920, safe-area se scita
     jednou tady, ne ctyrkrat v kazdem workspacu (tokens.css:67-76). */
  paddingLeft: "calc(var(--apa-s2) + var(--apa-safe-left))",
  paddingRight: "calc(var(--apa-s2) + var(--apa-safe-right))",
  paddingTop: "calc(var(--apa-s3) + var(--apa-safe-top))",
  paddingBottom: "calc(var(--apa-s3) + var(--apa-safe-bottom))",
  gap: "var(--apa-s3)",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  lineHeight: "var(--apa-line-base)",
  "@media (min-width: 768px)": {
    paddingLeft: "calc(var(--apa-s3) + var(--apa-safe-left))",
    paddingRight: "calc(var(--apa-s3) + var(--apa-safe-right))",
    paddingTop: "var(--apa-s4)",
    paddingBottom: "var(--apa-s4)",
    gap: "var(--apa-s4)",
  },
  "@media (min-width: 1440px)": {
    paddingLeft: "calc(var(--apa-s4) + var(--apa-safe-left))",
    paddingRight: "calc(var(--apa-s4) + var(--apa-safe-right))",
    gap: "var(--apa-s5)",
  },

  /* Hlavicka. Mikronapis je akcentovy, ale smer urcuje slovo, ne barva. */
  "& .work-head": { display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: "var(--apa-s2)", minWidth: 0 },
  "& .work-head-copy": { minWidth: 0, maxWidth: "64ch" },
  "& .work-eyebrow": {
    margin: "0 0 var(--apa-s1)",
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.12em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
  },
  "& .work-title": {
    margin: 0,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "-0.01em",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .work-intro": {
    margin: "var(--apa-s1) 0 0",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "64ch",
  },

  /* Karty a metriky. --apa-separator je dekorativni hranice (1,51:1),
     pri prefers-contrast se ztuhne v tokenu. BoxShadow none drzi material
     mimo obsahovou vrstvu. */
  "& .work-card": {
    minWidth: 0,
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface)",
    boxShadow: "none",
  },
  "& .work-card-pad": { padding: "var(--apa-s3)" },
  "& [data-promises-summary]": { flex: "0 1 260px", maxWidth: "100%" },
  "& .work-metric-label": {
    display: "block",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.08em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
  },
  "& .work-metric-value": {
    display: "block",
    marginTop: "var(--apa-s1)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontVariantNumeric: "tabular-nums",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },

  /* Ovladaci paluby. Jmeno skupiny nese role group v JSX, tady jen
     rozstup a vodorovny posun na telefonu, aby se zadne tlacitko
     neskrylo a zadne nepadlo pod 44 bodu. */
  "& .work-toolbar": { display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--apa-s1)", minWidth: 0 },
  "& .work-toolbar .MuiButton-root": {
    minHeight: "var(--apa-touch)",
    borderRadius: "var(--apa-radius-control)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-medium)",
    textTransform: "none",
    ...FOKUS,
  },
  /* Prvni zlom. Na 402 by tri polohy, znameni a filtry v jednom radku
     zpusobily pretek, tak se paluby posouvaji vodorovne a radek slibu
     sklopi pod text. Zadne tlacitko ani cip se neztrati. */
  "@media (max-width: 479.95px)": {
    "& .promises-poloha, & .promises-stitek": {
      flexWrap: "nowrap",
      overflowX: "auto",
      WebkitOverflowScrolling: "touch",
      "& > *": { flexShrink: 0 },
    },
    "& .work-row.slib": { flexWrap: "wrap", rowGap: "var(--apa-s1)" },
  },

  /* Seznam. Kazdy radek je samostatna plocha --apa-surface-2; text nese
     --apa-text, doplnek --apa-text-secondary. Zadna barva neni jedinym
     nositelem vyznamu. Hover je jen jemny posun plochy, zadny relief. */
  "& .work-list": { display: "flex", flexDirection: "column", gap: "var(--apa-s1)", margin: 0, padding: 0, listStyle: "none", minWidth: 0 },
  "& .work-row": {
    display: "flex",
    alignItems: "center",
    gap: "var(--apa-s2)",
    minWidth: 0,
    minHeight: "var(--apa-touch)",
    padding: "var(--apa-s2)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text)",
    transition: "background-color var(--apa-duration-fast) var(--apa-ease)",
    ...FOKUS,
  },
  "& .work-row:hover": { backgroundColor: "var(--apa-surface)" },
  "& .work-row-main": { flex: "1 1 auto", minWidth: 0, overflowWrap: "anywhere" },
  "& .work-row-main strong, & .co": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .work-row-sub": {
    display: "block",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },
  /* Text "And N more done" a prazdna fronta Today zustavaji textove,
     aby projdi.js:2010 nasel [data-p="seznam"] .prazdno. */
  '& [data-p="dalsi"]': { color: "var(--apa-text-secondary)", fontFamily: "var(--apa-font-family)", fontSize: "var(--apa-font-size-sm)" },
  '& [data-p="seznam"] .prazdno': { color: "var(--apa-text-secondary)", fontFamily: "var(--apa-font-family)", fontSize: "var(--apa-font-size-sm)" },

  /* Cipy. Kapsle je tvar, ne vyznam; text cipu zustava doslovny, protoze
     projdi.js:2726 cte "3 overdue" z [data-p="znameni"]. Stavove barvy
     error/warning (danger #d70015, warning #b25000) bere MUI z theme.jsx,
     ktery mirroruje --apa-* hodnoty; neutralni cip dostava tokeny. */
  "& .MuiChip-root": {
    flexShrink: 0,
    height: 28,
    borderRadius: "var(--apa-radius-capsule)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.02em",
  },
  "& .MuiChip-colorDefault": {
    border: "1px solid var(--apa-separator)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text-secondary)",
  },

  /* Pocty. Dve kolone na telefonu, tri od 600. work.css:313-315 ma ctyri,
     ale tato obrazovka ma jen tri udaje, takze ctvrty sloupec zustaval prazdny. */
  "@media (min-width: 600px)": {
    "& .work-facts": { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
  },
  "& .work-facts": { margin: 0, paddingTop: "var(--apa-s2)", borderTop: "1px solid var(--apa-separator)" },
  "& .work-fact span": {
    display: "block",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.08em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
  },
  /* D80: pretek nasel 12 radku tridy A na slibech (pretek-f5: tri unikatni
     "0" pod .work-fact strong x dva stavy x dve kuzi, vse na 1440). Em-box
     hodnot stoji na y 891 az 916 a body.app (position:fixed, overflow:hidden)
     ho oreza na 900, takze 68 % pismu zustava pod ryskou. Pouzivame zpusob
     zkraceni z Calendar.jsx:198-203, stejne jako Cash.jsx:40 a Runway.jsx:126:
     minWidth 0, overflow hidden, ellipsis a nowrap. Hodnota ma 12 bodu a do
     336 se vejde, takze se zadne pismo nezmizi; pri dlouhem cisle se ukaze
     ellipsis. data-p="slibu-statistiky" a vsechny dalsi hooky zustavaji. */
  "& .work-fact strong": {
    display: "block",
    marginTop: "var(--apa-s1)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontVariantNumeric: "tabular-nums",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
};

/* Sdilena EmptyState (data.css) uz nese --apa-* tokeny; tady jen prispusobim
   ramec a typografii, aby sedela na D79 kartu. data-p="prazdno" se pres
   ...rest predava a zustava na miste. */
const STILY_EMPTY = {
  padding: "var(--apa-s5) var(--apa-s3)",
  border: "1px dashed var(--apa-separator)",
  borderRadius: "var(--apa-radius-control)",
  backgroundColor: "var(--apa-surface)",
  "& .pap-data-empty__title": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .pap-data-empty__detail": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },
};

/* Dialog je MUI portal mimo koren, proto si nese vlastni tokenovy slovnik.
   Paper dava standardni material obsahove vrstvy, zadne sklo, zadny relief. */
const STILY_PAPER = {
  backgroundColor: "var(--apa-surface)",
  color: "var(--apa-text)",
  borderRadius: "var(--apa-radius-control)",
  fontFamily: "var(--apa-font-family)",
};
const STILY_TITULEK = {
  py: "var(--apa-s3)",
  pl: "var(--apa-s3)",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  fontSize: "var(--apa-font-size-xl)",
  fontWeight: "var(--apa-weight-semibold)",
  lineHeight: "var(--apa-line-tight)",
};
const STILY_OBSAH = {
  px: "var(--apa-s3)",
  py: "var(--apa-s2)",
  color: "var(--apa-text-secondary)",
  fontFamily: "var(--apa-font-family)",
  fontSize: "var(--apa-font-size-md)",
  lineHeight: "var(--apa-line-base)",
};
const STILY_AKCE = {
  gap: "var(--apa-s2)",
  padding: "var(--apa-s3)",
  borderTop: "1px solid var(--apa-separator)",
  flexWrap: "wrap",
};
const STILY_POLE = {
  "& .MuiInputLabel-root": { color: "var(--apa-text-secondary)", fontFamily: "var(--apa-font-family)" },
  "& .MuiInputBase-input": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    minHeight: "var(--apa-touch)",
  },
};
const STILY_ZAVRIT = { minWidth: "var(--apa-touch)", minHeight: "var(--apa-touch)", ...FOKUS };
const STILY_HLAVA_DIALOGU = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--apa-s2)", pr: "var(--apa-s1)" };

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai promises data is unavailable");
  return D;
}

/* Stitek polohy Today musi cist kose z deniku, ne z poctu nesplnenych slibu:
   legacy 40-obchod.js:3475-3477 odvodi "N overdue" z denik.dnes().kose.proslo
   a brana projdi.js:2726 to overuje. Puvodni React text "4 due today" pocital
   radky fronty, brana vsak ceka puvodni semanticke cislo 3 (zmereno 17. 11. 2026). */
function denikProslo() {
  const denik = window.Etalon?.denik;
  return denik && typeof denik.dnes === "function" ? (denik.dnes().kose?.proslo || 0) : 0;
}

function slibStav(s) {
  /* Audit 245/30 V2: bez terminu neni co horit. hori znamena splatnost do
     jednoho dne (r <= 1), takze otevreny slib bez data nesmi zvysovat
     horici (392) ani dostavat warning chip (468). Text a barva pak rikaji
     totez a neprotireci si. */
  if (!s.termin) return { zbyva: 0, probehlo: false, hori: false, text: "No deadline" };
  const r = Math.round((data().zDne(s.termin) - data().dnes()) / data().DEN);
  return {
    zbyva: r,
    probehlo: r < 0,
    hori: r <= 1 && !s.splneno,
    text: s.splneno ? "Done" : (r < 0 ? `${data().dnu(-r)} late` : data().zbyva(s.termin)),
  };
}

function poradiSliby(vsechny) {
  return [...vsechny].sort((a, b) => {
    if (!a.splneno !== !b.splneno) return a.splneno ? 1 : -1;
    if (a.termin === b.termin) return 0;
    if (a.splneno) return a.termin < b.termin ? 1 : -1;
    return a.termin < b.termin ? -1 : 1;
  });
}

function clientName(id) {
  if (!id) return "";
  const k = data().klient(id);
  return k ? k.jmeno : "";
}

function ownerName(id) {
  if (!id) return "";
  const c = data().clovek(id);
  return c ? c.jm : String(id);
}

export default function PromisesWorkspace() {
  const [poloha, setPoloha] = useState("sliby");
  const [filtr, setFiltr] = useState(() => data().filtr("sliby"));
  const [novyText, setNovyText] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [ownerDialogOpen, setOwnerDialogOpen] = useState(false);
  const [dialogKomu, setDialogKomu] = useState(null);
  /* Dialog zije v MUI portalu mimo .promises-workspace, proto potrebuje
     vlastni id pro aria-labelledby a aria-describedby (195-a11y-lens G6).
     useId drzi odkaz unikatni i kdyz by se otevrel vic dialogu. */
  const novyTitleId = useId();
  const novyDescId = useId();
  const ownerTitleId = useId();
  const ownerDescId = useId();
  const lidi = data().lide();
  const sliby = data().db.sliby || [];
  // Audit 245/30 V1: seznam polohy Proposals cte nabidky, ne sliby.
  const cekajiciNabidky = (data().db.nabidky || []).filter((n) => n && n.stav === "odeslaná" && !n.odpoved);

  useEffect(() => subscribeDataChanged(() => setFiltr(data().filtr("sliby"))), []);

  const otevrene = poradiSliby(sliby).filter((s) => !s.splneno);
  const vidim = filtr === "vsichni" ? sliby : sliby.filter((s) => data().moje(s));
  const vidimOtevrene = vidim.filter((s) => !s.splneno);
  const probehlo = vidim.filter((s) => s.splneno);
  const horici = vidimOtevrene.filter((s) => slibStav(s).hori).length;
  const proslo = vidimOtevrene.filter((s) => slibStav(s).probehlo).length;
  const maLidi = data().jsouCizi(sliby);
  const hotove = probehlo.slice(0, DONE_LIMIT);
  // Fronta Today je realna data z D.dnesObvolat(). Kazdy radek nese jmeno
  // klienta a jeho duvody; nad zkusebnimi daty projdi.js dava 4 radky.
  const dnesFronta = data().dnesObvolat ? data().dnesObvolat() : [];
  // Pro polohu Today cte stitek kose z deniku, ne pocet nesplnenych slibu.
  const dnesProslo = poloha === "dnes" ? denikProslo() : 0;

  const hlavniCislo = poloha === "sliby" ? String(vidimOtevrene.length)
    : poloha === "nabidky" ? String((data().db.nabidky || []).filter((n) => n && n.stav === "odeslaná" && !n.odpoved).length)
      : String(dnesFronta.length);
  const hlavniSlovo = poloha === "sliby" ? (vidimOtevrene.length === 1 ? "promise" : "promises")
    : poloha === "nabidky" ? "proposals awaiting reply" : (hlavniCislo === "1" ? "client" : "clients");
  const hlavniTitulek = poloha === "sliby" ? "On me" : poloha === "nabidky" ? "Awaiting reply" : "To call";
  const hlavniText = poloha === "sliby" ? (proslo ? `${proslo} overdue` : (horici ? `${horici} due within a day` : "nothing urgent"))
    : poloha === "nabidky" ? (horici ? `${horici} silent` : (hlavniCislo > 0 ? "clock running" : "nobody silent"))
      : (dnesProslo ? `${dnesProslo} overdue` : (hlavniCislo > 0 ? `${hlavniCislo} due today` : "nobody to call"));

  const ulozSlib = (dnu) => {
    const text = (novyText || "").trim();
    /* Nejprv overeni, az pak zavreni dialogu. Drive se dialog zavrel jeste
       pred prazdnym textem, takze uzivatel ztratil fokus v polozce a musel
       znovu otevirat (zmereno 17. 11. 2026 nad kodem). */
    if (!text) { data().rekni && data().rekni("An empty promise is not one"); return; }
    const kdy = data().den(data().posun(data().dnes(), dnu));
    setDialogOpen(false);
    data().zmen((d) => {
      const id = `s${Math.random().toString(36).slice(2, 10)}`;
      (d.sliby = d.sliby || []).push({ id, text, komu: dialogKomu || null, termin: kdy, splneno: false, kdo: data().ja() });
      return id;
    });
    data().rekni && data().rekni(`Promised, ${data().zbyva(kdy)}`);
    setNovyText(""); setDialogKomu(null);
  };

  const splnit = (id) => data().zmen((d) => {
    d.sliby.forEach((s) => { if (s && s.id === id) s.splneno = !s.splneno; });
    return id;
  });

  const priradMajitele = (id, kdo) => {
    data().prirad("sliby", id, kdo);
    data().rekni && data().rekni(kdo ? `Promise is ${ownerName(kdo)}` : "Promise has no owner");
  };

  const otevriNovy = (komu) => { setDialogKomu(komu); setNovyText(""); setDialogOpen(true); };

  /* A5: klikaci divy v dialogu potrebuji roli, tabulaci a klavesnici
     (Enter/Mezernik). Bez toho brana role narazi a uzivatel bez mysi se
     k vyberu majitele nedostane (zmereno 17. 11. 2026). */
  const naKlavesu = (akce) => (e) => {
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); akce(); }
  };
  const vyberMajitele = (id) => () => { setDialogKomu(id); setOwnerDialogOpen(false); };

  const radekSlibu = (s) => {
    const st = slibStav(s);
    const komu = s.komu ? clientName(s.komu) : "";
    const zivych = s.komu ? (data().db.zakazky || []).filter((z) => z && z.klient === s.komu && z.faze < 6).length : 0;
    const prace = komu ? `${komu}${zivych ? ` · ${zivych} ${zivych === 1 ? "live job" : "live jobs"}` : ""}` : "No linked job";
    const slovo = s.splneno ? "Undo" : "Done";
    return (
      <li className="work-row q-polozka slib" key={s.id} data-promise-id={s.id} data-promise-splneno={s.splneno} data-id={s.id} data-p="slib-radek">
        {/* projdi.js:2759 cte aria-label a porovnava ho doslova s textem .co.
            Prefix "Done: " zpusobil rozdil, brana by slib odmitla. Sloveso
            (Done/Undo) proto zustava v title, aby bylo videt i bez ctecky,
            zatimco dostupne jmeno zustava gate-pinned nazvem slibu. */}
        <Button className="q-zatrzitko" role="checkbox" aria-checked={s.splneno} aria-label={s.text || "Promise"} title={`${slovo}: ${s.text || "Promise"}`} variant="outlined" data-akce="splnit" data-id={s.id} onClick={() => splnit(s.id)} sx={VYSKA_CIL}>
          {slovo}
        </Button>
        <span className="work-row-main"><strong className="co">{s.text || "Promise"}</strong><span className="work-row-sub">{prace}{s.kdo ? `, ${ownerName(s.kdo)}` : ""}</span></span>
        {/* 187 G5: jedna barva = jeden vyznam. Po terminu je tezsi nez do 24
            hodin, proto error patri probehlemu a warning horicimu. Text cipu
            se nemeni, projdi.js:2726 cte "3 overdue" doslova. */}
        <Chip size="small" label={st.text} color={st.probehlo ? "error" : st.hori ? "warning" : "default"} />
        {/* F7: akce predava prazdne kdo, tedy rusi prirazeni. Popisek musi
            rikat Unassign, aby sedel na skutecnost (zmereno 17. 11. 2026).
            data-akce/data-id se nemeni, brana je cte. */}
        <Button variant="text" data-akce="prirad" data-id={s.id} onClick={(e) => { e.stopPropagation(); priradMajitele(s.id, ""); }} title="Unassign" sx={VYSKA_CIL}>Unassign</Button>
      </li>
    );
  };

  return (
    <Box className="work-root promises-workspace" data-view="sliby" data-ui="promises-workspace" data-promises-poloha={poloha} data-p="prehled-slibu" sx={STILY}>
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Promises · commitments</p>
          <h1 className="work-title">Promises</h1>
          <p className="work-intro">Every promise you made, who it is for and whether you kept it.</p>
        </div>
        <Card className="work-card work-card-pad" data-promises-summary data-p="shrnovaci">
          <span className="work-metric-label" data-p="hlavaPopis">{hlavniTitulek}</span>
          <strong className="work-metric-value" data-p="hlavaCislo">{hlavniCislo}</strong>
          <span className="work-row-sub">{hlavniSlovo}</span>
        </Card>
      </div>

      <div className="work-toolbar promises-poloha" role="group" aria-label="Workspace position">
        {[["sliby", "Promises"], ["nabidky", "Proposals"], ["dnes", "Today calls"]].map(([value, label]) => (
          <Button key={value} data-akce="poloha" data-id={value} aria-pressed={poloha === value} variant={poloha === value ? "contained" : "outlined"} onClick={() => setPoloha(value)} sx={{ minHeight: "var(--apa-touch)" }}>{label}</Button>
        ))}
      </div>

      <div className="work-toolbar promises-stitek" data-promises-stitek data-p="stav-slibu">
        <Chip data-p="znameni" label={hlavniText} color={proslo ? "error" : horici ? "warning" : "default"} />
        {poloha === "sliby" && maLidi && [["ja", "Mine"], ["vsichni", "Everyone"]].map(([value, label]) => (
          <Button key={value} data-akce="kdo" data-kdo={value} aria-pressed={filtr === value} variant={filtr === value ? "contained" : "outlined"}
            onClick={() => setFiltr(data().nastavFiltr("sliby", value))} sx={{ minHeight: "var(--apa-touch)" }}>{label}</Button>
        ))}
      </div>

      {/* Audit 245/30 V1: vetev dnes a sliby zustavaji netknute (projdi.js
          cte "4", "To call" a "3 overdue"). Nova vetev nabidky kresli
          cekajici nabidky, ne seznam slibu. */}
      {poloha === "dnes" ? (
        <ul className="work-list" data-promises-seznam data-p="seznam">
          {dnesFronta.map((r) => (
            <li className="work-row q-polozka" key={r.klient} data-id={r.klient} data-p="dnes-radek">
              <span className="work-row-main"><strong className="co">{r.jmeno || data().jmenoKlienta(r.klient) || r.klient}</strong>
                <span className="work-row-sub">{(r.duvody || []).map((d) => d.proc || d.duvod).join(", ") || "call"}</span></span>
            </li>
          ))}
          {/* .prazdno je kontrakt projdi.js pro [data-p="seznam"]; bez nej
              prazdnou frontu Today nenajde (zmereno 17. 11. 2026). */}
          {!dnesFronta.length && <li className="work-row prazdno"><span className="work-row-main">Nothing to call today.</span></li>}
        </ul>
      ) : poloha === "nabidky" ? (
        <ul className="work-list" data-promises-seznam data-p="seznam">
          {cekajiciNabidky.map((n) => (
            <li className="work-row" key={n.id} data-proposal-id={n.id} data-id={n.id} data-p="nabidka-radek">
              <span className="work-row-main"><strong className="co">{n.text || "Proposal"}</strong>
                <span className="work-row-sub">{clientName(n.klient)}{n.cena ? ` · ${data().cislo(Number(n.cena) || 0)} Kč` : ""}</span></span>
            </li>
          ))}
          {!cekajiciNabidky.length && <li className="work-row prazdno"><span className="work-row-main">No proposals awaiting reply.</span></li>}
        </ul>
      ) : vidim.length ? (
        <ul className="work-list" data-promises-seznam data-p="seznam">
          {vidimOtevrene.map(radekSlibu)}
          {hotove.map(radekSlibu)}
          {probehlo.length > DONE_LIMIT && <li className="work-row" data-p="dalsi">And {probehlo.length - DONE_LIMIT} more done</li>}
          {!vidimOtevrene.length && <li className="work-row"><span className="work-row-main">All promises kept. Nothing pending.</span></li>}
        </ul>
      ) : (
        <Card className="work-card work-card-pad">
          {/* 195 G7/196 G1: sdilena EmptyState pridava data-ui, takze prazdno.cjs
              vidi i tento stav a akce ziska odolnou barvu z data.css:368.
              data-p predavame pres ...rest, hook zustava na miste; ikona check
              je tichy symbol pro "vse splneno". */}
          <EmptyState data-p="prazdno" icon="check" title="You owe nobody"
            detail={filtr === "ja" && sliby.length ? "Switch to Everyone to see what the others promised." : "An empty list is good news. Record a promise the moment you make it."}
            action={<Button variant="outlined" onClick={() => otevriNovy(null)} sx={VYSKA_CIL}>New promise</Button>}
            sx={STILY_EMPTY}
          />
        </Card>
      )}

      <div className="work-facts" data-p="slibu-statistiky" role="group" aria-label="Promise statistics">
        <div className="work-fact"><span>Overdue</span><strong>{proslo}</strong></div>
        <div className="work-fact"><span>Due today</span><strong>{vidimOtevrene.filter((s) => s.termin && slibStav(s).zbyva === 0).length}</strong></div>
        <div className="work-fact"><span>This week</span><strong>{vidimOtevrene.filter((s) => s.termin && slibStav(s).zbyva > 0 && slibStav(s).zbyva <= 7).length}</strong></div>
      </div>

      <div className="work-toolbar">
        {/* schedule neni v AppIcon. IKONY ani v ikony.js, AppIcon by vykreslil
            neviditelny placeholder. calendar je v knihovne a sedi k terminu
            noveho slibu (overeno 17. 11. 2026). */}
        <Button variant="outlined" startIcon={<AppIcon name="calendar" size={18} />} onClick={() => otevriNovy(null)} sx={{ minHeight: "var(--apa-touch)" }}>New promise</Button>
        {poloha === "sliby" && <Button variant="outlined" startIcon={<AppIcon name="users" size={18} />} onClick={() => setOwnerDialogOpen(true)} sx={{ minHeight: "var(--apa-touch)" }}>Assign owner</Button>}
      </div>

      {/* MUI Dialog.js nestavi aria-modal; bez nej cteka nevi, ze je okoli
          nepristupne. PaperProps ho dava na Papir, kde ho ceka role brana.
          useId ridi aria-labelledby/describedby, ikonove zavreni je zrejma
          cesta ven podle HIG 2.7 (drive jen Escape a pozadi). */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm"
        aria-labelledby={novyTitleId} aria-describedby={novyDescId}
        PaperProps={{ "aria-modal": "true", sx: STILY_PAPER }} data-p="novy-slib">
        <Box component="div" sx={STILY_HLAVA_DIALOGU}>
          <DialogTitle id={novyTitleId} sx={STILY_TITULEK}>New promise</DialogTitle>
          <IconButton aria-label="Close dialog" onClick={() => setDialogOpen(false)} sx={STILY_ZAVRIT}>
            <CloseIcon fontSize="small" aria-hidden="true" />
          </IconButton>
        </Box>
        <DialogContent dividers sx={STILY_OBSAH}>
          <DialogContentText id={novyDescId} sx={{ color: "inherit", fontFamily: "var(--apa-font-family)" }}>
            Write what you promised, then choose when it is due.
          </DialogContentText>
          <div className="work-form" style={{ marginTop: "var(--apa-s2)" }}>
            <TextField autoFocus fullWidth label="What did you promise" value={novyText} onChange={(e) => setNovyText(e.target.value)} sx={STILY_POLE} />
            <div className="work-chip-row" role="group" aria-label="By when">
              {[["Today", 0], ["Tomorrow", 1], ["In three days", 3], ["In a week", 7]].map(([label, days]) => (
                <Button key={label} variant="outlined" data-lhuta={days} onClick={() => ulozSlib(days)} sx={VYSKA_CIL}>{label}</Button>
              ))}
            </div>
          </div>
        </DialogContent>
        <DialogActions sx={STILY_AKCE}><Button onClick={() => setDialogOpen(false)} sx={VYSKA_CIL}>Cancel</Button></DialogActions>
      </Dialog>

      {/* 195 G6: dialog mel jen Escape a pozadi. Cancel pridava zrejmy zpusob
          zavreni (HIG 2.7) a aria-modal izoluje cteku od pozadi. */}
      <Dialog open={ownerDialogOpen} onClose={() => setOwnerDialogOpen(false)} fullWidth maxWidth="sm"
        aria-labelledby={ownerTitleId} aria-describedby={ownerDescId}
        PaperProps={{ "aria-modal": "true", sx: STILY_PAPER }} data-p="majitel-slibu">
        <Box component="div" sx={STILY_HLAVA_DIALOGU}>
          <DialogTitle id={ownerTitleId} sx={STILY_TITULEK}>Who promised it</DialogTitle>
          <IconButton aria-label="Close dialog" onClick={() => setOwnerDialogOpen(false)} sx={STILY_ZAVRIT}>
            <CloseIcon fontSize="small" aria-hidden="true" />
          </IconButton>
        </Box>
        <DialogContent dividers sx={STILY_OBSAH}>
          <DialogContentText id={ownerDescId} sx={{ color: "inherit", fontFamily: "var(--apa-font-family)" }}>
            Choose the person the promise belongs to.
          </DialogContentText>
          <div className="work-list" style={{ marginTop: "var(--apa-s2)" }}>
            {lidi.map((c) => {
              const vyber = vyberMajitele(c.id);
              // work-focus pouziva sdileny focus kruh z work.css:483; bez nej
              // mel klikaci radek jen vychozi UA outline.
              return (
                <div className="work-row work-focus" key={c.id} role="button" tabIndex={0} aria-label={`Choose ${c.jm}`} onClick={vyber} onKeyDown={naKlavesu(vyber)} style={{ cursor: "pointer" }}>
                  <span className="work-row-main">{c.jm}</span><span className="work-row-sub">{c.id === data().ja() ? "That is you" : ""}</span>
                </div>
              );
            })}
            <div className="work-row work-focus" role="button" tabIndex={0} aria-label="Nobody, leave unassigned" onClick={vyberMajitele("")} onKeyDown={naKlavesu(vyberMajitele(""))} style={{ cursor: "pointer" }}>
              <span className="work-row-main">Nobody</span><span className="work-row-sub">Promise stays unassigned</span>
            </div>
          </div>
        </DialogContent>
        <DialogActions sx={STILY_AKCE}><Button onClick={() => setOwnerDialogOpen(false)} sx={VYSKA_CIL}>Cancel</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
