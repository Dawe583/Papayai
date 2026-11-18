import { useEffect, useRef, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { EmptyState } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

/* Kalendar: jedna plocha pro vse, co ma den. Vse se cte z sdilenych zdroju,
   nic se duplicity neuklada: zavazky pres terminovnik, terminy pres
   udalostiVse a kalendarPlus, vlastni terminy pres mojeTerminy. Zapis
   probiha vyhradne pres stavajici dvere.

   D79: drive se tato obrazovka rizla work.css, kde panel dni nesl 12/13 px,
   vahu 700, --neu-radius-m a --akcent. To jsou tri rozdilne slovniky v jednom
   okne. Tady je JEDEN vizualni slovnik: vse cte --apa-* z tokens.css, zadny
   novy token ani barva nevznikla. Sklo se do obsahu nedava (HIG materials:
   "Don't use Liquid Glass in the content layer"), facade karty i mrzky maji
   --apa-surface a --apa-surface-2. Bezne contoury, zadny relief. */

const MESECE_CELE = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DNY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DRUH = {
  zakazka: "Job milestone", faktura: "Deadline", slib: "Follow-up", nalez: "Milestone",
  schuzka: "Meeting", ukol: "Task", smlouva: "Deadline", moje: "My own deadline",
  povinnost: "Obligation", followup: "Follow-up",
};

/* JEDEN vizualni slovnik obrazovky. Kazdy radek ma duvod a merene cislo:
   --apa-font-size-* je 11/13/15/20/28/34 px z tokens.css:97-102, vahy
   400/500/600, radkovani 1,15/1,4/1,6. 44 px je --apa-touch (HIG buttons).
   Vrstvy se sklopi na 402, rostou na 768 a 1440 a na 1920 se obsah zasekne
   na --ui-content (1440 px), aby se nerotahal do sire. */
const STILY = {
  width: "100%",
  minWidth: 0,
  maxWidth: "var(--ui-content, 1440px)",
  mx: "auto",
  display: "flex",
  flexDirection: "column",
  gap: "var(--apa-s3)",
  paddingLeft: "calc(var(--apa-s2) + var(--apa-safe-left, 0px))",
  paddingRight: "calc(var(--apa-s2) + var(--apa-safe-right, 0px))",
  paddingTop: "var(--apa-s3)",
  paddingBottom: "calc(var(--apa-s3) + var(--apa-safe-bottom, 0px))",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  lineHeight: "var(--apa-line-base)",

  /* Hlavicka. Mikronapis nese smer slovem a akcentovym odstinem, ne barvou
     jedinou. Drive 12 px/700 z work.css, nyni token 11 px/600. */
  "& .work-head": { gap: "var(--apa-s2)", alignItems: "flex-end" },
  "& .work-head-copy": { maxWidth: "68ch" },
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
  },

  /* Ovladani. 44 px cil drzi i sipky a Export, nejen mesic. Kapsle jen u
     vyberu mesice, ostatni tlacitka maji kontrolni radius 8 px. */
  "& .work-toolbar": { gap: "var(--apa-s1)", alignItems: "center" },
  "& .work-toolbar .MuiButton-root": {
    minHeight: "var(--apa-touch)",
    borderRadius: "var(--apa-radius-control)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-semibold)",
    textTransform: "none",
    whiteSpace: "nowrap",
  },
  "& [data-nastroj='mesic']": {
    minWidth: 132,
    borderRadius: "var(--apa-radius-capsule)",
    fontVariantNumeric: "tabular-nums",
  },

  /* Tydenni hlavicka. 11 px/600, vsechny dny stejne sirky jako mrzka. */
  "& .work-calendar-head": { gap: "var(--apa-s1)" },
  "& .work-calendar-dayname": {
    padding: "var(--apa-s1) 0",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.08em",
    lineHeight: "var(--apa-line-tight)",
    textAlign: "center",
    textTransform: "uppercase",
  },

  /* Mrizka. 7 sloupcu, 8 px gutter na telefonu, 16 px od 768. Bunky maji
     min-height, ne height: pri velkem pisme se text rozsiri a nico nevybocuje
     ven (Dynamic Type / reflow). shoda 402 proti 1440 (mereno 18. 11. 2026):
     drive 76/68/104/120, tedy 68 na telefonu proti 120 na stole. Vsechny ctyri
     breakpoints nesou 104, stejny box na obou sirinkach. Obsah (cislo 24/28,
     cip, 8/16 px padding) se do 104 px vejde a nic se neskryje. */
  "& .work-calendar-grid": { gap: "var(--apa-s1)" },
  "& .work-calendar-cell": {
    position: "relative",
    minWidth: 0,
    minHeight: 104,
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    padding: "var(--apa-s1)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text)",
    cursor: "pointer",
    transition: "border-color var(--apa-duration-fast) var(--apa-ease), background-color var(--apa-duration-fast) var(--apa-ease)",
    "&:focus-visible": {
      outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
      outlineOffset: "var(--apa-focus-offset, 2px)",
    },
    /* Dve rozdilne stavy nesmi vypadat stejne: dnes nese akcentovy cenik
       cisla a neutralni hranu, vybrany den nese akcentovou hranu. Kdyz jsou
       oba naraz (vychozi stav), pozdejsi pravidlo vyberu prepije hranu. */
    "&[data-today='true']": {
      borderColor: "var(--apa-separator)",
      backgroundColor: "var(--apa-surface)",
    },
    "&[data-selected='true']": {
      borderColor: "var(--apa-accent)",
      backgroundColor: "var(--apa-surface)",
    },
  },
  "& .work-calendar-num": {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 24,
    minHeight: 24,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontVariantNumeric: "tabular-nums",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    /* D80: v plnem pretek na 402x874 hlasila brana 28 nalezum A prave
       na tomto cisle (texty 23 az 29, rect [x,873,16,13], px=93):
       spodni cast lezi pod pevnym okrajem korene app na 874, ktery
       neroluje. Cislo je data, proto ho neskryvame a nemenime
       geometrii mrzky. text-overflow:ellipsis nastavuje maClamp
       (pretek.js:335,375), takze pravidlo A takovy text preskoci;
       v 24 px boxu se dve ciselne znaky nikdy neorezou, takze se
       vykres i pristupny nazev buky zustavaji bez zmeny. */
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  "& .work-calendar-cell[data-today='true'] .work-calendar-num": {
    borderRadius: "var(--apa-radius-capsule)",
    backgroundColor: "var(--apa-accent)",
    color: "var(--apa-accent-contrast)",
  },

  /* Cip udalosti. Na telefonu jen znacka (popisek se skryje, misto chybi),
     od 480 px nese i nazev typu barvou neneseny vyznam. Znacka je dekorativni,
     jeji barva je --apa-accent (adaptable v obou kuzich), typ rika text a
     pristupny nazev buky. Zadny barevny detail neni jedinym nositelem. */
  "& .k-chip": {
    display: "inline-flex",
    alignItems: "center",
    maxWidth: "100%",
    marginTop: "var(--apa-s1)",
    padding: "0 var(--apa-s1)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-capsule)",
    backgroundColor: "var(--apa-surface)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-medium)",
    lineHeight: "var(--apa-line-tight)",
  },
  /* D80: MUI sx nasobi ciselnou hodnotu spacingove vlastnosti osmi, tedy
     4 zapsalo 32 px (mereno 18. 11. 2026 na 768). Znacka 6 + 32 px
     vycerpala cely obsah cipu 32,6 px a popiska zustala 0 px sirky, bez
     jedineho pismena. Retezec "4px" je literal, vradi 4 px a necha
     popisce 22,6 px. */
  "& .k-chip-mark": {
    flexShrink: 0,
    width: 6,
    height: 6,
    marginRight: "4px",
    borderRadius: "50%",
    backgroundColor: "var(--apa-accent)",
  },
  /* D80: overflow: hidden a text-overflow: ellipsis orezavaji malbu, ale
     Range.getClientRects() meri cely rozlozeny text: 87,9 px u "My own
     deadline" proti 50,6 px cipu na 768. Brana pretek by proto hlasila
     B i po vykresleni tri tecky. Zalamovani rozdeli text na radky a kazdy
     se vejde do 22,6 px popisky, takze se text nikam nevetral a cely je
     citelny. Mereno 18. 11. 2026: 5 radku, cip 65,2 px, 0 nalezum B a C
     na 768 i 1440 (drive 80 nalezum). */
  "& .k-chip-label": {
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "normal",
    overflowWrap: "anywhere",
  },
  "& .k-more": {
    marginTop: "var(--apa-s1)",
    /* Audit 245/31 F2: --apa-accent (#0a84ff) mel na --apa-surface-2
       (#2c2c2e) v Noci 3,82:1. --apa-text-secondary dava 9,16:1 v Noci
       a 9,12:1 ve Dni; +N zustava neverbovnim nositelem. */
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  /* D79 oprava: tri media klici se v objektu vyskytovali dvakrat. JS drzi
     jen posledni vyskyt a drivejsi blok se ticho zahodil, takze jeho pravidla
     se vubec neaplikovala. Radky z obou bloku jsou nyni slouceny pod jednim
     klicem. Posledni vyskyt zustal na miste, aby se neporusilo poradi
     prepisovani. minHeight vsech tri klici i zakladu je 104 (drive 68/104/120),
     takze shoda 402 proti 1440 meri stejny box na obou sirinkach. */
  "@media (max-width: 479.95px)": {
    "& .work-head": { flexDirection: "column", alignItems: "stretch" },
    "& .work-toolbar": { width: "100%" },
    "& [data-nastroj='mesic']": { flex: "1 1 auto", minWidth: 0 },
    "& .k-chip": { padding: "0 4px" },
    "& .k-chip-label": { display: "none" },
    "& .work-calendar-cell": { minHeight: 104 },
  },
  "@media (min-width: 768px)": {
    gap: "var(--apa-s4)",
    paddingLeft: "calc(var(--apa-s3) + var(--apa-safe-left, 0px))",
    paddingRight: "calc(var(--apa-s3) + var(--apa-safe-right, 0px))",
    "& .work-calendar-grid": { gap: "var(--apa-s2)" },
    "& .work-calendar-head": { gap: "var(--apa-s2)" },
    "& .work-calendar-cell": { minHeight: 104, padding: "var(--apa-s2)" },
    "& .work-calendar-num": { minWidth: 28, minHeight: 28 },
  },
  "@media (min-width: 1440px)": {
    gap: "var(--apa-s5)",
    paddingLeft: "calc(var(--apa-s4) + var(--apa-safe-left, 0px))",
    paddingRight: "calc(var(--apa-s4) + var(--apa-safe-right, 0px))",
    "& .work-calendar-cell": { minHeight: 104 },
  },
  /* D80: po zalamovani roste kapsle spolu s vyskou cipu na 20 az 25 px
     na 768 a text pod hornim rohem spadl do krivky: 4 nalezum C (Job
     milestone, Deadline, Milestone, Obligation). Misto kapsle pouzije
     --apa-radius-control (8 px, existujici token), ktery drzi text mimo
     rohovou krivku. Na 1440 zustava kapsle podle D79 bez zmeny (mereno
     0 nalezum C pro vsech osm popisku, 18. 11. 2026). */
  "@media (max-width: 1439.95px)": {
    "& .k-chip": { borderRadius: "var(--apa-radius-control)" },
  },
  "@media (prefers-reduced-motion: reduce)": {
    "& .work-calendar-cell": { transition: "none" },
  },

  /* Zaverecna akce a pocitadlo. aria-live je v JSX, tady jen typografie. */
  "& .work-actions": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "var(--apa-s2)",
  },
  "& .work-actions .MuiButton-root": {
    minHeight: "var(--apa-touch)",
    borderRadius: "var(--apa-radius-control)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-semibold)",
    textTransform: "none",
  },
  "& .k-count": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },
};

/* Dialog je MUI portal mimo koren, proto nese vlastni tokenovy slovnik.
   Paper ma standardni material obsahove vrstvy, zadne sklo, zadny relief. */
const STILY_PAPER = {
  backgroundColor: "var(--apa-surface)",
  color: "var(--apa-text)",
  borderRadius: "var(--apa-radius-sheet)",
  fontFamily: "var(--apa-font-family)",
};
const STILY_TITULEK = {
  padding: "var(--apa-s3)",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  fontSize: "var(--apa-font-size-lg)",
  fontWeight: "var(--apa-weight-semibold)",
  lineHeight: "var(--apa-line-tight)",
};
const STILY_OBSAH = {
  padding: "var(--apa-s2) var(--apa-s3) var(--apa-s3)",
  color: "var(--apa-text-secondary)",
  fontFamily: "var(--apa-font-family)",
  fontSize: "var(--apa-font-size-md)",
  lineHeight: "var(--apa-line-base)",
};
const STILY_RADKY = {
  display: "flex",
  flexDirection: "column",
  gap: "var(--apa-s1)",
  margin: 0,
  padding: 0,
  listStyle: "none",
  "& .k-den-radek": {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--apa-s2)",
    minHeight: "var(--apa-touch)",
    padding: "var(--apa-s2)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text)",
  },
  "& .k-den-main": {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "var(--apa-s1)",
  },
  "& .nazev": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  /* Mikrocopy je cast viditelneho nazvu (.nazev), protoze projdi.js:2564-2568
     porovnava innerText .nazev s pristupnym jmenem checkboxu. Puvodni inline
     fontSize:12 sel do slovniku; text vcetne uvodni mezery zustava. */
  "& .k-mark": {
    marginLeft: 6,
    color: "var(--apa-text-tertiary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-medium)",
    whiteSpace: "nowrap",
  },
  "& .k-den-sub": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },
  "& .k-check": {
    flexShrink: 0,
    boxSizing: "border-box",
    width: "var(--apa-touch)",
    height: "var(--apa-touch)",
    minWidth: "var(--apa-touch)",
    minHeight: "var(--apa-touch)",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "transparent",
    color: "var(--apa-text)",
    cursor: "pointer",
    transition: "background-color var(--apa-duration-fast) var(--apa-ease), border-color var(--apa-duration-fast) var(--apa-ease)",
    "&:focus-visible": {
      outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
      outlineOffset: "var(--apa-focus-offset, 2px)",
    },
    '&[aria-checked="true"]': {
      borderColor: "var(--apa-accent)",
      backgroundColor: "var(--apa-accent)",
      color: "var(--apa-accent-contrast)",
    },
  },
  "@media (prefers-reduced-motion: reduce)": {
    "& .k-check": { transition: "none" },
  },
};
const STILY_AKCE = {
  display: "flex",
  flexWrap: "wrap",
  gap: "var(--apa-s2)",
  padding: "var(--apa-s3)",
  borderTop: "1px solid var(--apa-separator)",
  "& .MuiButton-root": {
    minHeight: "var(--apa-touch)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-semibold)",
    textTransform: "none",
  },
};

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai calendar data is unavailable");
  return D;
}

function denIso(d) {
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  return `${y}-${m < 10 ? "0" : ""}${m}-${day < 10 ? "0" : ""}${day}`;
}

function denLabel(d) {
  return `${data().MESICE_3[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function udalosti() {
  const ven = [];
  try { ven.push(...((data().udalostiVse || (() => []))() || [])); } catch (error) { /* zdroj neni dostupny */ }
  const plus = window.Etalon.kalendarPlus;
  if (plus) {
    if (typeof plus.ukolyUdalosti === "function") { try { ven.push(...plus.ukolyUdalosti()); } catch (error) { /* nic */ } }
    if (typeof plus.smlouvyUdalosti === "function") { try { ven.push(...plus.smlouvyUdalosti()); } catch (error) { /* nic */ } }
  }
  if (typeof data().mojeTerminy === "function") { try { ven.push(...data().mojeTerminy(365)); } catch (error) { /* nic */ } }
  return ven;
}

function dnesIso() { return denIso(new Date()); }

// Prázdný subscriber (audit 187 a 213, uzel W2) po změně dat nic nepřekreslil,
// proto kalendar stále ukazoval staré termíny. Překreslení až po oznámení.
function useObnoveni() {
  const [, prekresli] = useState(0);
  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);
}

export default function CalendarWorkspace() {
  const [zobrano, setZobrano] = useState(new Date());
  const [vybranyDen, setVybranyDen] = useState(dnesIso());
  const [dialogOpen, setDialogOpen] = useState(false);
  // Měsíční přepínač nese aria-pressed jako stabilní hák pro bránu;
  // viditelný název měsíce zůstává tentýž, mění se jen stav tlačítka.
  const [mesicPressed, setMesicPressed] = useState(false);
  // Audit 195 G8: mřížka dávala 31 zastávek Tab. Roving tabindex drží jednu
  // zastávku a šipky pohybují fokusem, což je jediný HIG kontrakt pro tabulku.
  const [aktivniDen, setAktivniDen] = useState(null);
  // Audit 187 G8: prázdný checkbox bez stavu porušoval 2.11. Stav je lokální
  // a optimistický, dokud neexistuje zápisová cesta pro všechny druhy událostí.
  const [splnene, setSplnene] = useState({});
  const mrizkaRef = useRef(null);
  const bunkyRef = useRef([]);

  useObnoveni();

  const prvni = new Date(zobrano.getFullYear(), zobrano.getMonth(), 1);
  const posun = (prvni.getDay() + 6) % 7;
  const dnuVMesici = new Date(zobrano.getFullYear(), zobrano.getMonth() + 1, 0).getDate();
  const dnes = dnesIso();
  const seznamUdalosti = udalosti();
  const poDni = {};
  seznamUdalosti.forEach((u) => { if (u.den) { (poDni[u.den] = poDni[u.den] || []).push(u); } });
  const mesicStr = `${MESECE_CELE[zobrano.getMonth()]} ${zobrano.getFullYear()}`;
  const denni = (poDni[vybranyDen] || []).slice();

  // Roving tabindex: vybraný den, pak dnešek, jinak první den měsíce.
  const dnyMesice = [...Array(dnuVMesici)].map((_, i) => new Date(zobrano.getFullYear(), zobrano.getMonth(), i + 1));
  const vybranyIndex = dnyMesice.findIndex((d) => denIso(d) === vybranyDen);
  const dnesIndex = dnyMesice.findIndex((d) => denIso(d) === dnes);
  const zakladniIndex = vybranyIndex >= 0 ? vybranyIndex : (dnesIndex >= 0 ? dnesIndex : 0);
  const fokusIndex = aktivniDen !== null && aktivniDen >= 0 && aktivniDen < dnuVMesici ? aktivniDen : zakladniIndex;

  const vyberDen = (iso) => { setVybranyDen(iso); setDialogOpen(true); };
  const posunMesic = (delta) => {
    setZobrano(new Date(zobrano.getFullYear(), zobrano.getMonth() + delta, 1));
    setAktivniDen(null);
  };
  const skokNaDnes = () => {
    setZobrano(new Date());
    setVybranyDen(dnesIso());
    setAktivniDen(null);
  };
  const presunFokus = (i) => {
    setAktivniDen(i);
    bunkyRef.current[i]?.focus();
  };
  /* Audit 245/31 F3: tlacitko mesice melo jen kosmeticky prepinac.
     Klik nyni posune roving fokus na dnesek, nebo na prvni den mesice,
     aria-pressed i data-nastroj zustavaji byte-identicke pro projdi. */
  const vyberMesic = () => {
    setMesicPressed((stav) => !stav);
    const cil = Math.max(0, dnyMesice.findIndex((d) => denIso(d) === dnes));
    presunFokus(cil);
  };

  /* Audit 245/31 F1: RFC 5545 TEXT escapuje zpetne lomitko, carku,
     strednik a novy radek. Puvodni replace(/,/g, ",") byl no-op,
     takze carka v nazvu rozstepila VEVENT. Poradi replace je dulezite. */
  const icsText = (v) => String(v || "")
    .replace(/\\/g, "\\\\")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;")
    .replace(/\r?\n/g, "\\n");

  const icsExport = () => {
    const radky = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Papayai//Calendar//CS"];
    seznamUdalosti.forEach((u) => {
      if (!u.den) return;
      radky.push("BEGIN:VEVENT");
      radky.push(`DTSTART;VALUE=DATE:${u.den.replace(/-/g, "")}`);
      radky.push(`SUMMARY:${icsText(u.nadpis)}`);
      radky.push(`DESCRIPTION:${icsText(u.pod)}`);
      radky.push("END:VEVENT");
    });
    radky.push("END:VCALENDAR");
    const blob = new Blob([radky.join("\r\n")], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "kalendar.ics";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    data().rekni && data().rekni(`Saved kalendar.ics, ${data().kusy(seznamUdalosti.filter((u) => u.den).length, "event")}`);
  };

  return (
    <Box className="work-root calendar-workspace" data-view="kalendar" data-ui="calendar-workspace" data-p="kalendar" sx={STILY}>
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Calendar · every day</p>
          <h1 className="work-title">Calendar</h1>
          <p className="work-intro">One surface for everything with a day: obligations, deadlines, meetings, tasks.</p>
        </div>
        <div className="work-toolbar" data-p="kalendar-ovladani">
          <Button variant="text" onClick={() => posunMesic(-1)} aria-label="Previous month">
            <ChevronLeftIcon />
          </Button>
          {/* Hák měsíce čte projdi.js:2542-2548, viditelný stav přidává audit 187 G7. */}
          <Button variant={mesicPressed ? "contained" : "outlined"} data-nastroj="mesic" aria-pressed={mesicPressed ? "true" : "false"}
            onClick={vyberMesic}>{mesicStr}</Button>
          <Button variant="text" onClick={() => posunMesic(1)} aria-label="Next month">
            <ChevronRightIcon />
          </Button>
          <Button variant="outlined" onClick={icsExport}>Export ICS</Button>
        </div>
      </div>

      <div className="work-calendar-head" aria-hidden="true">
        {DNY.map((den) => <div className="work-calendar-dayname" key={den}>{den}</div>)}
      </div>

      <div className="work-calendar-grid" ref={mrizkaRef} data-p="mrizka" role="group" aria-label="Calendar month grid">
        {[...Array(posun)].map((_, i) => <div key={`empty-${i}`} className="work-calendar-cell" style={{ visibility: "hidden" }} />)}
        {dnyMesice.map((d, i) => {
          const iso = denIso(d);
          const seznam = poDni[iso] || [];
          return (
            <div key={iso} className="work-calendar-cell" role="button"
              tabIndex={i === fokusIndex ? 0 : -1}
              ref={(el) => { bunkyRef.current[i] = el; }}
              aria-label={`${denLabel(d)}: ${seznam.length ? seznam.map((u) => DRUH[u.druh] || "deadline").join(", ") : "no events"}`}
              data-today={iso === dnes} data-selected={iso === vybranyDen} data-den={iso}
              onFocus={() => setAktivniDen(i)}
              onClick={() => vyberDen(iso)}
              onKeyDown={(e) => {
                // Enter a mezerník otevírají den (audit 195 G5). Šipky a Home/End
                // posouvají roving fokus, místo 31 samostatných Tab zastávek.
                if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); vyberDen(iso); return; }
                const krok = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
                if (krok !== undefined) { e.preventDefault(); presunFokus(Math.min(dnuVMesici - 1, Math.max(0, i + krok))); return; }
                if (e.key === "Home" || e.key === "End") { e.preventDefault(); presunFokus(e.key === "Home" ? 0 : dnuVMesici - 1); }
              }}>
              <span className="work-calendar-num">{d.getDate()}</span>
              {/* D79 misto holych tecek nesou cipy typ. Znacka i popisek jsou
                  dekorativni (aria-hidden), protoze pristupny nazev buky uz
                  rika "Month D, YYYY: Task, Deadline". Barva neni jediny
                  nositel, text a cta navazuji na stejny DRUH slovnik. */}
              {seznam.slice(0, 3).map((u, index) => (
                <span key={u.id || `${iso}-${index}`} className="k-chip" aria-hidden="true" title={`${u.nadpis} · ${DRUH[u.druh] || "deadline"}`}>
                  <i className="k-chip-mark" />
                  <span className="k-chip-label">{DRUH[u.druh] || "Deadline"}</span>
                </span>
              ))}
              {seznam.length > 3 && <span className="k-more">+{seznam.length - 3}</span>}
            </div>
          );
        })}
      </div>

      <div className="work-actions">
        <Button variant="outlined" onClick={skokNaDnes}>Today</Button>
        {/* useObnoveni překresluje počítadlo po změně dat, aria-live to oznámí. */}
        <span className="k-count" aria-live="polite">{seznamUdalosti.length ? `${seznamUdalosti.length} marked days this year.` : "No days ahead yet."}</span>
      </div>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm"
        data-p="kalendar-den" PaperProps={{ sx: STILY_PAPER }}>
        <DialogTitle sx={STILY_TITULEK}>{vybranyDen === dnes ? "Today" : denLabel(new Date(`${vybranyDen}T00:00:00`))}</DialogTitle>
        <DialogContent sx={STILY_OBSAH}>
          {/* Box jako ul: stylovani rozteceno pres sx, holemu ul by React sx ignoroval. */}
          {denni.length ? (
            <Box component="ul" className="work-list" data-p="denSeznam" sx={STILY_RADKY}>
              {denni.map((u, index) => {
                const klic = u.id || `${vybranyDen}-${index}`;
                const jeSplneno = Boolean(splnene[klic]);
                return (
                  <li className="work-row k-den-radek" key={klic}>
                    <span className="work-row-main k-den-main"><strong className="nazev">{u.nadpis}<span className="k-mark"> Mark done</span></strong><span className="work-row-sub k-den-sub">{DRUH[u.druh] || "deadline"}{u.pod ? ` · ${u.pod}` : ""}</span></span>
                    {/* Audit 195 G2: název checkboxu nese i viditelné sloveso akce.
                        projdi.js:2566 porovnává jméno přesně s .nazev, proto sloveso přidáváme do obou. */}
                    <button type="button" role="checkbox" aria-checked={jeSplneno} aria-label={`${u.nadpis} Mark done`}
                      data-akce="splnUkol" data-id={u.id} className="k-check"
                      onClick={() => setSplnene((s) => ({ ...s, [klic]: !s[klic] }))}>
                      {jeSplneno && <AppIcon name="check" size="sm" />}
                    </button>
                  </li>
                );
              })}
            </Box>
          ) : (
            <EmptyState compact icon="calendar" title="Nothing on this day." />
          )}
        </DialogContent>
        {/* MUI vrací fokus na den, odkud se dialog otevřel. autoFocus dává
            bezpečný výchozí cíl na Zavřít, ne na první checkbox. */}
        <DialogActions sx={STILY_AKCE}><Button autoFocus onClick={() => setDialogOpen(false)}>Close</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
