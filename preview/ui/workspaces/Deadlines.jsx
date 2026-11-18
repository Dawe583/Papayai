import { useEffect, useId, useMemo, useState } from "react";
import {
  Box,
  ButtonBase,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/AddRounded";
import CheckIcon from "@mui/icons-material/CheckRounded";
import CloseIcon from "@mui/icons-material/CloseRounded";
import OpenIcon from "@mui/icons-material/OpenInNewRounded";
import AppIcon from "../AppIcon.jsx";
import { Button as UiButton } from "../components/Controls.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./missing-routes.css";

/* Terminy. Ctou se ze stejnych mist jako klasicky modul 70-terminy.js:
   D.terminovnik() pro povinnosti, D.udalostiVse(), kalendarPlus a
   D.mojeTerminy() pro data a Etalon.ukoly pro ulohy bez data. Zapisy
   jdou pres D.zmen() a Etalon.ukoly. Zadny zaznam se tu nevymysli:
   prazdny seznam je pocatecni stav a rika to slovy. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai deadlines data is unavailable");
  return D;
}

/* 44 bodu je HIG minimum dotyku (tokens.css --apa-touch). Jedna sdilena
   konstanta misto jedenacti opakovanych objektu v JSX, aby se cil nikdy
   nerozjel: drive jich bylo 11 a kazdy nesl vlastni literal. */
const VYSKA_CIL = { minHeight: 44 };

/* Spolecny fokusni kruh. Dve hodnoty z tokens.css (:44 a :45) drzi sirku
   i odsazeni, barva --apa-focus ma 5,42:1 ve Dni a 5,76:1 v Noci. Kruh
   dostava i ne-MUI prvek (radek povinnosti, tlacitko osoby), ktery by
   jinak zustal bez viditelne fokusni stopy. */
const FOKUS = {
  "&:focus-visible": {
    outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
    outlineOffset: "var(--apa-focus-offset, 2px)",
  },
};

/* JEDEN vizualni slovnik pro celou obrazovku. Drive se barvy a rozstup
   rozjely: cast brala --neu-*, cast --mat-*, cast uz --apa-*, takze tmavy
   rezim a zvyseny kontrast krouzily pres tri ruzne vrtule. Vsechno nize
   cte vyhradne --apa-* tokeny z preview/ui/tokens.css, zadna nova barva
   ani novy odstup nevznikl. Compatibility fallbacky zustavaji u tech
   paru, kde je historicky kod pouzival, aby se nic neprepnulo na none.

   MATERIAL: sklo je functionalni vrstva a do obsahu nepatri (HIG
   materials, "Don't use Liquid Glass in the content layer"). Karty,
   radky i cipy nesoustandardni plochy --apa-surface a --apa-surface-2,
   zadny inset stin, zadny relief.

   TYPOGRAFIE: 11/13/15/20/28 px, vahy 400/500/600 a radkovani
   1,15/1,4/1,6 z tokens.css:71-82. Zadna lehka vaha. Hlavni titulek
   28 px, titulek karty 20 px, telo 15 px, doplnujici udaje 13 px,
   mikronapisy 11 px.

   RESPONSIVITA: 402/768/1024/1440/1920. Do 480 px se radky sklopi pod
   text a filtry scrolluji vodorovne, od 768 roste padding a od 1024
   drzi metriky tri sloupce. --ui-content (1440 px) brani roztazeni
   obsahu na 1920. */
const STILY = {
  /* Koren. Zadne pozadi: podklad kresli AppShell, tady by se jen
     zdvojila plocha, kterou materialova brana meri. */
  width: "100%",
  minWidth: 0,
  maxWidth: "var(--ui-content, 1440px)",
  mx: "auto",
  px: "var(--apa-s2)",
  py: "var(--apa-s3)",
  gap: "var(--apa-s3)",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  lineHeight: "var(--apa-line-base)",

  "@media (min-width: 768px)": {
    px: "var(--apa-s3)",
    gap: "var(--apa-s4)",
  },
  "@media (min-width: 1440px)": {
    px: "var(--apa-s4)",
    gap: "var(--apa-s5)",
  },

  /* Hlavicka. Mikronapis je akcentovy, ale smer urcuje slovo, ne barva. */
  "& .s5-head": { minWidth: 0 },
  "& .s5-eyebrow": {
    margin: "0 0 var(--apa-s1)",
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.12em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
  },
  "& .s5-title": {
    margin: 0,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "-0.01em",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .s5-intro": {
    margin: "var(--apa-s1) 0 0",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "68ch",
  },

  /* Karty a metriky. --apa-separator je dekorativni (1,51:1), hranice
     ctena z textu nestavi; pri prefers-contrast se ztuhne v tokenu. */
  "& .s5-card": {
    minWidth: 0,
    padding: "var(--apa-s3)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface)",
    boxShadow: "none",
  },
  "& .s5-card-title": {
    margin: "0 0 var(--apa-s2)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& h3.s5-card-title": {
    margin: "var(--apa-s3) 0 var(--apa-s2)",
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.1em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
  },
  "& .s5-metrics": {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 160px), 1fr))",
    gap: "var(--apa-s2)",
  },
  "@media (min-width: 1024px)": {
    "& .s5-metrics": { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
  },
  /* Sdilena folie missing-routes.css:210-219 uz od 900px dolu rika 1fr,
     ale sx se vlozi za ni a bez tohoto radku by auto-fit vyhraval a
     tri metriky byly na 402px dve plus jedna osamela. Do 899,95px tedy
     vynutim jeden sloupec stejne jako sdilena folie. */
  "@media (max-width: 899.95px)": {
    "& .s5-metrics": { gridTemplateColumns: "1fr" },
  },
  "& .s5-metric": {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "var(--apa-s1)",
  },
  "& .s5-metric-label": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.08em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
  },
  "& .s5-metric-value": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontVariantNumeric: "tabular-nums",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },

  /* Seznamy. Kazdy radek je samostatna plocha v barve surface-2, ctena
     z materialoveho slovniku; text nese --apa-text, doplnek --apa-text-
     secondary. Zadna barva neni jedinym nositelem vyznamu. */
  "& .s5-list": {
    display: "flex",
    flexDirection: "column",
    gap: "var(--apa-s1)",
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  "& .s5-row": {
    minWidth: 0,
    minHeight: "var(--apa-touch)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--apa-s2)",
    padding: "var(--apa-s2)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text)",
  },
  "& .s5-row-main": {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "var(--apa-s1)",
  },
  "& .s5-row-main strong": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .s5-row-sub": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },
  /* Priorita dostava tvar a text, ne jen odstin: cislo z data zustava
     doslova, obal ho odlisi od data a popisku. */
  "& .s5-priority": {
    display: "inline-block",
    padding: "0 var(--apa-s1)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-capsule)",
    backgroundColor: "var(--apa-surface)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
  },
  /* Slib nese text "Promised, ..." a zelenou --apa-success (5,40:1
     s bilou). Barva je doplnek k slovu, nikdy misto nej. */
  "& .slibeno": {
    color: "var(--apa-success)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-medium)",
    lineHeight: "var(--apa-line-base)",
  },
  /* Cip blizkosti ma vzdy text; kapsle je tvar, ne vyznam. */
  "& .MuiChip-root": {
    flexShrink: 0,
    height: 28,
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-capsule)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
  },

  /* Filtry a akce. Skupina ma jmeno pres role group v JSX, tady jen
     rozstup a hranu, aby se dal odlisit od seznamu pod ni. */
  "& .s5-actions": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "var(--apa-s1)",
  },
  '& [data-p="rozsah"]': {
    gap: "var(--apa-s2)",
    paddingBottom: "var(--apa-s2)",
    borderBottom: "1px solid var(--apa-separator)",
  },

  /* Prvni zlom. Na 402 by sest filtru a tlacitka v radku zpusobilo
     pretek, tak se filtry posouvaji vodorovne a akce sklopi pod text. */
  "@media (max-width: 479.95px)": {
    '& [data-p="rozsah"]': {
      flexWrap: "nowrap",
      overflowX: "auto",
      WebkitOverflowScrolling: "touch",
      "& > *": { flexShrink: 0 },
    },
    "& .s5-row": {
      flexDirection: "column",
      alignItems: "stretch",
    },
    "& .s5-row .s5-actions": { justifyContent: "flex-start" },
  },

  /* Prazdne stavy. Ticha ikona v --apa-text-tertiary (5,07:1 ve Dni,
     8,16:1 v Noci); zadny data-ui=empty-state, aby se nezmencil pocet
     stavu, ktery prazdno.cjs cte z jineho miste. */
  "& .s5-empty": {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "var(--apa-s2)",
    padding: "var(--apa-s5) var(--apa-s3)",
    border: "1px dashed var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    textAlign: "center",
    color: "var(--apa-text-secondary)",
  },
  "& .s5-empty-title": {
    margin: 0,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .s5-empty-copy": {
    margin: 0,
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "52ch",
  },
};

/* Dialog je MUI portal mimo .s5-workspace, proto si nese vlastni
   tokenovy slovnik. Paper dava standardni material obsahove vrstvy,
   zadne sklo a zadny relief. */
const STILY_PAPER = {
  backgroundColor: "var(--apa-surface)",
  color: "var(--apa-text)",
  borderRadius: "var(--apa-radius-control)",
  fontFamily: "var(--apa-font-family)",
};
const STILY_TITULEK = {
  py: "var(--apa-s3)",
  px: "var(--apa-s3)",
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
  "& .MuiInputLabel-root": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
  },
  "& .MuiInputBase-input": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    minHeight: "var(--apa-touch)",
  },
  "& .MuiSelect-select": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
  },
};
const STILY_OSOBA = {
  minHeight: "var(--apa-touch)",
  width: "100%",
  justifyContent: "flex-start",
  textAlign: "left",
  padding: "var(--apa-s2)",
  marginBottom: "var(--apa-s1)",
  border: "1px solid var(--apa-separator)",
  borderRadius: "var(--apa-radius-control)",
  backgroundColor: "var(--apa-surface-2)",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  fontSize: "var(--apa-font-size-md)",
  ...FOKUS,
};

const ROZSAHY = [
  ["vse", "All"],
  ["poSplatnosti", "Overdue"],
  ["dnes", "Today"],
  ["dalsi", "Next 7 days"],
  ["pozdeji", "Later"],
  ["bezData", "Without date"],
];

const OBLOZENI = [
  [0, "In force"],
  [7, "This week"],
  [14, "Next week"],
  [31, "Within a month"],
  [365, "This year"],
];

function horizon(x) {
  for (const [dnu, nazev] of OBLOZENI) if (x.dnu <= dnu) return nazev;
  return "Later";
}

function lhuta(x) {
  if (x.plati) return "In force";
  if (x.dnu < 60) return data().zbyva(x.kdy);
  return `In ${data().kusy(Math.round(x.dnu / 30.4), "month")}`;
}

function denove(x) {
  return x.den ? data().datumKratce(x.den) : "No date";
}

/* Slib se k povinnosti pozna podle textu, ktery se do nej z zapisu ulozil.
   Zadny zaznam se tu nevytvari, cte se jen skutecny D.db.sliby. */
function slibenoPro(D, co) {
  return (D?.db?.sliby || []).find((s) => s && s.text === co) || null;
}

function readModel() {
  const D = data();
  const dnes = D.den(D.dnes());
  const tyden = D.den(D.posun(D.zDne(dnes), 7));
  const povinnosti = typeof D.terminovnik === "function" ? D.terminovnik() : [];

  const dated = [];
  if (typeof D.udalostiVse === "function") {
    try { dated.push(...D.udalostiVse()); } catch (e) { /* zdroj neni pripraven */ }
  }
  const plus = window.Etalon?.kalendarPlus;
  if (plus) {
    if (typeof plus.ukolyUdalosti === "function") {
      try { dated.push(...plus.ukolyUdalosti()); } catch (e) { /* zdroj neni pripraven */ }
    }
    if (typeof plus.smlouvyUdalosti === "function") {
      try { dated.push(...plus.smlouvyUdalosti()); } catch (e) { /* zdroj neni pripraven */ }
    }
  }
  if (typeof D.mojeTerminy === "function") {
    try { dated.push(...D.mojeTerminy(365)); } catch (e) { /* zdroj neni pripraven */ }
  }
  dated.sort((a, b) => String(a.den || "").localeCompare(String(b.den || "")));

  const bezData = (typeof window.Etalon?.ukoly?.seznam === "function" ? window.Etalon.ukoly.seznam() : [])
    .filter((u) => u && !u.deadline)
    .map((u) => ({
      id: u.id,
      den: "",
      druh: "ukol",
      nadpis: String(u.text || "").slice(0, 80),
      pod: `Priority ${u.priorita}`,
      kam: "provoz",
    }));

  const skupiny = { poSplatnosti: [], dnes: [], dalsi: [], pozdeji: [], bezData: [] };
  dated.forEach((u) => {
    const den = String(u.den || "").slice(0, 10);
    let klic = "pozdeji";
    if (!den) klic = "bezData";
    else if (den < dnes) klic = "poSplatnosti";
    else if (den === dnes) klic = "dnes";
    else if (den <= tyden) klic = "dalsi";
    skupiny[klic].push(u);
  });
  skupiny.bezData.push(...bezData);

  return { dnes, povinnosti, skupiny };
}

export function DeadlinesWorkspace() {
  const [verze, setVerze] = useState(0);
  const [rozsah, setRozsah] = useState("vse");
  const [dialog, setDialog] = useState(null);
  const [vyberOsob, setVyberOsob] = useState(false);
  const [ukolText, setUkolText] = useState("");
  const [ukolPr, setUkolPr] = useState(2);
  const model = useMemo(readModel, [verze]);
  /* Dialog zije v MUI portalu mimo .s5-workspace, proto potrebuje vlastni
     id pro aria-labelledby a aria-describedby (195-a11y-lens G6). useId
     drzi odkaz unikatni i kdyz by se na strance otevrel vic dialogu. */
  const titleId = useId();
  const descId = useId();

  useEffect(() => subscribeDataChanged(() => setVerze((x) => x + 1)), []);

  const obnov = () => setVerze((x) => x + 1);
  const jeSlib = dialog?.typ === "slib";
  /* Mala anglicka microcopy: popisek rika, co dialog zapise, jeste nez
     uzivatel stiskne akci. Nemeni se zadna data ani data-p znacky. */
  const dialogNadpis = jeSlib ? "Promise" : "New task";
  const dialogPopis = jeSlib
    ? "Record a promise for this obligation. Choose a person or promise it to yourself."
    : "Add a task without a date. It will appear under Without date.";

  const slib = (dny, komu = null) => {
    const x = dialog?.x;
    if (!x) return;
    const D = data();
    const termin = D.den(D.posun(D.dnes(), dny));
    D.zmen((d) => {
      (d.sliby = d.sliby || []).push({
        id: `s${Date.now().toString(36)}`,
        text: String(x.co || "Deadline").slice(0, 90),
        komu,
        termin,
        splneno: false,
      });
    });
    D.rekni?.(`Promised, ${D.zbyva(termin)}`);
    setDialog(null);
    obnov();
  };

  const ulozUkol = () => {
    const text = ukolText.trim().slice(0, 200);
    if (!text) return;
    window.Etalon?.ukoly?.pridej?.(text, ukolPr, "", {});
    data().rekni?.("Task added");
    setDialog(null);
    setUkolText("");
    obnov();
  };

  const splnUkol = (id) => {
    window.Etalon?.ukoly?.spln?.(id);
    obnov();
  };

  const otevri = (view) => window.Etalon?.app?.jdi?.(view);

  const videt = ROZSAHY.filter(([klic]) => rozsah === "vse" || klic === rozsah)
    .filter(([klic]) => (model.skupiny[klic]?.length ?? 0) > 0);
  /* Kontakty do vyberu osoby ctene primo z D.db. Kdyz jich neni, nesmi
     tlacitko Promise to a person otevrit prazdny seznam bez vysvetleni. */
  const kontakty = (data().db?.kontakty || []).filter(Boolean);

  return (
    <Box component="main" className="s5-workspace s5-terminy" data-view="terminy" data-p="terminy" data-ui="deadlines-workspace" sx={STILY}>
      <header className="s5-head">
        <p className="s5-eyebrow">Work · deadlines</p>
        <Typography className="s5-title" component="h1" variant="h4">Deadlines</Typography>
        <p className="s5-intro">Obligations you must keep and every dated deadline in one list.</p>
      </header>

      <div className="s5-metrics" data-p="prehled">
        <Card className="s5-card s5-metric">
          <span className="s5-metric-label">In force</span>
          <strong className="s5-metric-value">{data().cislo(model.povinnosti.filter((x) => x.plati).length)}</strong>
        </Card>
        <Card className="s5-card s5-metric">
          <span className="s5-metric-label">Next seven days</span>
          <strong className="s5-metric-value">{data().cislo(model.skupiny.dalsi.length + model.skupiny.dnes.length)}</strong>
        </Card>
        <Card className="s5-card s5-metric">
          <span className="s5-metric-label">Overdue</span>
          <strong className="s5-metric-value">{data().cislo(model.skupiny.poSplatnosti.length)}</strong>
        </Card>
      </div>

      <Card className="s5-card" data-p="povinnosti">
        <h2 className="s5-card-title">Obligations</h2>
        {model.povinnosti.length ? (
          <ul className="s5-list">
            {model.povinnosti.map((x) => {
              const slibeny = slibenoPro(data(), x.co);
              const otevriSlib = () => { setVyberOsob(false); setDialog({ typ: "slib", x }); };
              return (
              /* Radek zustava klikaci pro mys i pro projdi (klik na
                 .q-polozka), ale uz neni [role=button]: vnitrni tlacitko
                 Promise je jedina klavesnicova i ctenarska cesta k dialogu.
                 Vnorit tlacitko do tlacitka bylo neplatne a zdvojilo
                 handler. Bez role neni treba tabIndex ani Enter/Space a
                 aria-label by ctenari skryl datum, osobu i slib, takze
                 ho radek nema a text se cte prirozene. FOKUS pouziva
                 --apa-* tokeny, i kdyz dnes radek fokus nedostava. */
              <Box component="li" className="s5-row q-polozka" key={x.kdy} data-p="radek-povinnost" data-kdy={x.kdy}
                onClick={otevriSlib}
                sx={FOKUS}>
                <span className="s5-row-main">
                  <strong>{x.co}</strong>
                  <span className="s5-row-sub">{denove(x.kdy)} · {x.koho || ""} · {lhuta(x)}</span>
                  {slibeny && <span className="slibeno">Promised, {data().zbyva(slibeny.termin)}</span>}
                </span>
                <Chip size="small" label={horizon(x)} />
                <UiButton className="s5-hit" size="small" variant="secondary" data-akce="prislibit" sx={VYSKA_CIL}
                  /* Sest stejnych tlacitek "Promise" v seznamu nema pro
                     ctenarku zadny rozlisovaci jmeno. data-akce zustava,
                     arie se jen pridava kontext zaznamu. */
                  aria-label={`Promise: ${x.co}`}
                  onClick={() => { setVyberOsob(false); setDialog({ typ: "slib", x }); }}>
                  Promise
                </UiButton>
              </Box>
              );
            })}
          </ul>
        ) : (
          /* Prazdny stav zustava textovy a bez data-ui=empty-state: brana
             prazdno ma pro terminy hotovy seznam a nove data-ui by ji
             zmenilo pocet stavu. Barvy jen prechazeji na --apa-* tokeny. */
          <Box component="div" className="s5-empty" data-p="prazdno-povinnosti" role="status">
            <AppIcon name="info" size={32} barva="var(--apa-text-tertiary)" />
            <p className="s5-empty-title">No obligations on file.</p>
            <p className="s5-empty-copy">Obligations appear here when they are recorded in the data.</p>
          </Box>
        )}
      </Card>

      <Card className="s5-card" data-p="terminy-dated">
        <h2 className="s5-card-title">Dated deadlines</h2>
        <div className="s5-actions" data-p="rozsah" role="group" aria-label="Deadline range">
          {ROZSAHY.map(([klic, popisek]) => (
            <UiButton key={klic} className="s5-hit" data-rozsah={klic} aria-pressed={rozsah === klic}
              variant={rozsah === klic ? "primary" : "secondary"} onClick={() => setRozsah(klic)} sx={VYSKA_CIL}>
              {popisek}
            </UiButton>
          ))}
        </div>

        {videt.length ? (
          <div data-p="seznam-terminu">
            {videt.map(([klic, popisek]) => (
              <section key={klic} data-p="skupina-terminu">
                <h3 className="s5-card-title">{popisek}</h3>
                <ul className="s5-list">
                  {(model.skupiny[klic] ?? []).map((u) => (
                    <li className="s5-row" key={u.id || `${u.druh}-${u.den}-${u.nadpis}`}
                      data-p="radek-termin" data-den={u.den || ""} data-druh={u.druh}>
                      <span className="s5-row-main">
                        <strong>{u.nadpis}</strong>
                        <span className="s5-row-sub">{denove(u.den)} · <span className="s5-priority">{u.pod || ""}</span></span>
                      </span>
                      {u.druh === "ukol" ? (
                        <span className="s5-actions">
                          <UiButton className="s5-hit" size="small" variant="secondary" data-akce="otevriUkol" sx={VYSKA_CIL}
                            startIcon={<OpenIcon fontSize="small" aria-hidden="true" />}
                            onClick={() => otevri(u.kam || "provoz")}>Open</UiButton>
                          <UiButton className="s5-hit" size="small" variant="primary" data-akce="splnUkol" data-id={u.id} sx={VYSKA_CIL}
                            startIcon={<CheckIcon fontSize="small" aria-hidden="true" />}
                            onClick={() => splnUkol(u.id)}>Done</UiButton>
                        </span>
                      ) : (
                        <UiButton className="s5-hit" size="small" variant="text" data-akce="otevriTermin" sx={VYSKA_CIL}
                          startIcon={<OpenIcon fontSize="small" aria-hidden="true" />}
                          onClick={() => otevri(u.kam || "zakazky")}>Open</UiButton>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <Box component="div" className="s5-empty" data-p="prazdno-terminu" role="status">
            <AppIcon name="calendar" size={32} barva="var(--apa-text-tertiary)" />
            <p className="s5-empty-title">Nothing here.</p>
            <p className="s5-empty-copy">
              {rozsah === "vse"
                ? "Deadlines appear here when they are recorded."
                : rozsah === "bezData"
                ? "Undated tasks appear here when they are added."
                : "No deadlines in this range."}
            </p>
          </Box>
        )}

        <div className="s5-actions">
          <UiButton className="s5-hit" variant="secondary" data-akce="pridejUkol" data-p="pridat-ukol" sx={VYSKA_CIL}
            startIcon={<AddIcon fontSize="small" aria-hidden="true" />}
            onClick={() => { setUkolText(""); setUkolPr(2); setDialog({ typ: "ukol" }); }}>
            New task
          </UiButton>
        </div>
      </Card>

      /* Dialog je MUI portal mimo .s5-workspace, proto jeho fokusni kruh
         (195-a11y-lens G6) neni kryty sdilenym CSS a dava si vlastni sx
         z --apa-* tokenu. aria-labelledby a aria-describedby odkazuji
         na skutecne uzly podle useId; Paper ma explicitni aria-modal. */
      <Dialog open={Boolean(dialog)} onClose={() => setDialog(null)} fullWidth maxWidth="sm"
        aria-labelledby={titleId} aria-describedby={descId}
        PaperProps={{ "aria-modal": "true", sx: STILY_PAPER }}
        data-p={jeSlib ? "formular-slibu" : "formular-ukolu"}>
        <Box component="div" className="s5-dialog-head" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--apa-s2)", pr: "var(--apa-s1)" }}>
          <DialogTitle id={titleId} sx={STILY_TITULEK}>{dialogNadpis}</DialogTitle>
          {/* HIG 2.7: zavreni nesmi zaviset jen na Escape a pozadi. Ikona
              s anglickym aria-label je viditelna cesta ven, 44 bodu cil. */}
          <IconButton aria-label="Close dialog" onClick={() => setDialog(null)}
            sx={{ minHeight: 44, minWidth: 44, ...FOKUS }}>
            <CloseIcon fontSize="small" aria-hidden="true" />
          </IconButton>
        </Box>
        <DialogContent dividers sx={STILY_OBSAH}>
          <DialogContentText id={descId}>
            {dialogPopis}
          </DialogContentText>
          {jeSlib ? (
            <div className="s5-form" data-p="vyber-slibu" sx={{ display: "grid", gap: "var(--apa-s2)", marginTop: "var(--apa-s2)" }}>
              <p className="s5-intro" sx={{ margin: 0, color: "var(--apa-text)", fontFamily: "var(--apa-font-family)", fontSize: "var(--apa-font-size-md)", fontWeight: "var(--apa-weight-semibold)" }}>{dialog.x?.co || ""}</p>
              <UiButton className="s5-hit" variant="secondary" data-slib sx={VYSKA_CIL}
                onClick={() => setVyberOsob(true)}>Promise to a person</UiButton>
              {vyberOsob && (
                <div className="list" data-p="vyber-osoby" sx={{ display: "flex", flexDirection: "column", gap: "var(--apa-s1)", marginTop: "var(--apa-s2)" }}>
                  {/* Osoby beru z D.db.kontakty, ne z lide(): lide() cte
                      nastaveni.lide a v testovacich datech je prazdne, takze
                      vyber nemel ani jeden radek. Kontakty jsou skutecna data
                      z db, zadny zaznam se tu nevytvari a slib se zapisuje
                      pres puvodni cestu slib(7, os.id). */}
                  {/* MUI ButtonBase renderuje nativni tlacitko, takze Enter
                      i Mezernik funguji bez vlastniho onKeyDown. Trida .row
                      a data-id zustavaji, protoze je cte projdi. Barva a
                      fokusni kruh jdou z --apa-* tokenu. */}
                  {/* Bez kontaktu ukazu text misto prazdneho seznamu, aby
                      tlacitko nepuvobilo nefunkcne (audit F4). status ho
                      zaroven oznami ctenari bez zmeny fokusu (audit F9). */}
                  {kontakty.length ? (
                    kontakty.map((os) => (
                      <ButtonBase className="row" key={os.id} data-id={os.id}
                        onClick={() => slib(7, os.id)} sx={STILY_OSOBA}>
                        {os.jmeno}
                      </ButtonBase>
                    ))
                  ) : (
                    <p className="s5-empty-copy" role="status">No contacts on file.</p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="s5-form" sx={{ display: "grid", gap: "var(--apa-s2)", marginTop: "var(--apa-s2)" }}>
              <TextField autoFocus label="What needs doing" fullWidth value={ukolText}
                inputProps={{ "data-pole": "text", maxLength: 200 }} onChange={(e) => setUkolText(e.target.value)}
                sx={STILY_POLE} />
              {/* Brana role (195-a11y-lens G1): MUI 5 vklada skryty
                  input.MuiSelect-nativeInput s aria-hidden, ktery AX
                  ignoruje, takze viditelny combobox zustaval bez jmena.
                  Nativni select ho nevykresli, jmeno dava aria-label
                  pres SelectProps.inputProps. data-pole i texty zustaji. */}
              <TextField select label="Priority" fullWidth value={String(ukolPr)}
                inputProps={{ "data-pole": "priorita" }}
                SelectProps={{ native: true, inputProps: { "aria-label": "Priority" } }}
                onChange={(e) => setUkolPr(Number(e.target.value))}
                sx={STILY_POLE}>
                <option value="1">Today, do it first</option>
                <option value="2">This week, do it soon</option>
                <option value="3">Someday, no rush</option>
              </TextField>
            </div>
          )}
        </DialogContent>
        <DialogActions sx={STILY_AKCE}>
          {jeSlib ? (
            <>
              <UiButton className="s5-hit" variant="text" onClick={() => setDialog(null)} sx={VYSKA_CIL}>Not now</UiButton>
              <UiButton className="s5-hit" variant="primary" data-akce="slibTyden" onClick={() => slib(7)} sx={VYSKA_CIL}>Within a week</UiButton>
              <UiButton className="s5-hit" variant="primary" data-akce="slibMesic" onClick={() => slib(30)} sx={VYSKA_CIL}>Within a month</UiButton>
            </>
          ) : (
            <>
              <UiButton className="s5-hit" variant="text" onClick={() => setDialog(null)} sx={VYSKA_CIL}>Cancel</UiButton>
              <UiButton className="s5-hit" variant="primary" data-akce="ulozUkol" disabled={!ukolText.trim()}
                onClick={ulozUkol} sx={VYSKA_CIL}>Add</UiButton>
            </>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default DeadlinesWorkspace;
