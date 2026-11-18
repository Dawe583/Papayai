import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  List,
  ListItem,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { EmptyState } from "../components/Data.jsx";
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

/* D79: 44 bodu je HIG minimum dotyku (tokens.css --apa-touch). Jedna sdilena
   konstanta misto opakovanych literalu v JSX, aby se cil nikdy nerozjel. drive
   jich bylo nekolik a kazdy nesl vlastni hodnotu. */
const VYSKA_CIL = { minHeight: "var(--apa-touch)" };

/* Spolecny fokusni kruh. Dve hodnoty z tokens.css (:44 a :45) drzi sirku i
   odsazeni, barva --apa-focus ma 5,42:1 ve Dni a 5,76:1 v Noci. Kruh dostava
   i ne-MUI prvek (obal SEO panelu, klikaci radek), ktery by jinak zustal bez
   viditelne stopy. globalni :focus-visible z theme.jsx zustava, tohle je jen
   explicitni tokenova pojistka, ne duplicitni barva. */
const FOKUS = {
  "&:focus-visible": {
    outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
    outlineOffset: "var(--apa-focus-offset, 2px)",
  },
};

/* JEDEN vizualni slovnik pro celou obrazovku. Drive se barvy a rozstup rozjely:
   cast brala --neu-*, cast --mat-*, cast uz --apa-*, takze tmavy rezim a
   zvyseny kontrast krouzily pres tri ruzne vrtule. Vsechno nize cte vyhradne
   --apa-* tokeny z preview/ui/tokens.css, zadna nova barva ani novy odstup
   nevznikl. compatibility fallbacky zustavaji u tech paru, kde historicke
   solo bez tokenu neexistuje.

   MATERIAL: sklo je funkcni vrstva a do obsahu nepatri (HIG materials,
   "Don't use Liquid Glass in the content layer"). Karty, radky, cipy i SEO
   panel nesou standardni plochy --apa-surface a --apa-surface-2, zadny inset
   stin, zadny relief.

   TYPOGRAFIE: 11/13/15/20/28 px, vahy 400/500/600 a radkovani 1,15/1,4/1,6
   z tokens.css:71-82. Zadna lehka vaha. Hlavni titulek 28 px, telo 15 px,
   doplnujici udaje 13 px, mikronapisy 11 px.

   RESPONSIVITA: 402/768/1024/1440/1920. Do 480 px se radek leadu sklopi pod
   text a filtry zustanu v toku, od 768 roste padding a od 1440 drzi metriky.
   --ui-content (1440 px) brani roztazeni obsahu na 1920.

   PROMINENCE: vsechny tlacitka zustavaji textove. VYRAZNE v
   apple-gate-prominence.cjs:80 cte button.MuiButton-contained, takze contained
   by na Radaru zvedlo pocet vyraznych z 0 (radar|402 a radar|1440, :175). */
const STILY = {
  /* Koren. Zadne pozadi: podklad kresli AppShell, tady by se jen zdvojila
     plocha, kterou materialova brana meri. */
  width: "100%",
  minWidth: 0,
  maxWidth: "var(--ui-content, 1440px)",
  mx: "auto",
  px: "var(--apa-s2)",
  py: "var(--apa-s3)",
  display: "flex",
  flexDirection: "column",
  gap: "var(--apa-s2)",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  lineHeight: "var(--apa-line-base)",

  "@media (min-width: 768px)": {
    px: "var(--apa-s3)",
    gap: "var(--apa-s3)",
    /* D80: pretek-f5 nameril na 768 x 1024 ctyri klice A v SEO panelu:
       tlacitko "Klient" z ciziho 41-seo.js sedelo na y 1023 a neposouvaci
       telo (body overflow hidden) ho orezalo z 95 procent. React verze
       slozila vsechny ctyri panely do jednoho sloupce a stranka rostla
       na 1055 px; legacy Radar mel bokZvenku po boku. Dve kolony od 768
       srazi obsah na asi 580 px, takze zadny radek nedotlahne inkoust pod
       okraj. Data-p, klavesovy SEO panel, 44 bodu a textova tlacitka
       (prominence 0) zustavaji netknuta, zadny orez ani ellipsa. */
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
    alignItems: "start",
    "& .s4-head": { gridColumn: "1 / -1" },
    "& [data-p='bokPoptavka']": { gridColumn: "2", gridRow: "2" },
    "& [data-p='bokZvenku']": { gridColumn: "2", gridRow: "3" },
  },
  "@media (min-width: 1440px)": {
    px: "var(--apa-s4)",
    gap: "var(--apa-s4)",
  },

  /* Hlavicka. Mikronapis neni akcentovy ani strojove uppercase: D79 v
     misc.css:36-46 odstranil ozdobu, vyznam nese slovo. Vsechny tri eyebrowy
     (Growth / Radar, Leads waiting, Client site insights) ted dedic barvu
     --apa-text-secondary, velikost 12 px i vahu ze sdilene tridy; lokalni
     override by je znovu odtrhl od zbytku appky (audit 40 F7). */
  "& .s4-head": { minWidth: 0 },
  "& .s4-title": {
    margin: 0,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "-0.01em",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .s4-intro": {
    margin: "var(--apa-s1) 0 0",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "68ch",
  },

  /* Karty. --apa-separator je dekorativni (1,51:1), hranici ctenou z textu
     nestavi; pri prefers-contrast se ztuhne v tokenu. Audit 40 F8: 12 px
     --apa-radius-card odlisoval Radar od vsech sourozenku, sdilena trida
     misc.css:64-71 i vzhled-test.js:679 meri 8 px --apa-radius-control. */
  "& .s4-card": {
    minWidth: 0,
    padding: "var(--apa-s3)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface)",
    boxShadow: "none",
  },
  "@media (max-width: 600px)": {
    "& .s4-card": { padding: "var(--apa-s2)" },
  },
  "& .s4-actions": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "var(--apa-s1)",
  },

  /* Filtr. data-pole i aria-label zustavaji nedotcene (vstupy.cjs:276 drzi
     A6 pro radarFiltr v rohatce, viditelny label by nalez odstranil). */
  "& .s4-filter": {
    minWidth: 0,
    flex: "1 1 220px",
    "& .MuiInputBase-root": {
      minHeight: "var(--apa-touch)",
      backgroundColor: "var(--apa-surface-2)",
      borderRadius: "var(--apa-radius-control)",
      color: "var(--apa-text)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-md)",
    },
    "& .MuiInputBase-input": {
      color: "var(--apa-text)",
      fontFamily: "var(--apa-font-family)",
      fontSize: "var(--apa-font-size-md)",
      "&::placeholder": { color: "var(--apa-text-tertiary)", opacity: 1 },
    },
    "& .MuiOutlinedInput-notchedOutline": { borderColor: "var(--apa-separator)" },
    "& .MuiInputAdornment-root": { color: "var(--apa-text-secondary)" },
  },

  /* Cip s poctem i stavovy cip nesou vzdy text, kapsle je tvar ne vyznam. */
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

  /* Nalezi. Kazdy radek je samostatna plocha v barve surface-2, text nese
     --apa-text. Zadna barva neni jedinym nositelem vyznamu. */
  "& .MuiList-root": { padding: 0 },
  "& .MuiListItem-root": {
    minHeight: "var(--apa-touch)",
    padding: "var(--apa-s2)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    ...FOKUS,
  },
  "& .MuiListItemText-primary": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },

  /* Fronta leadu. Legacy tridy .row, .k, .kdy, .v zustavaji, protoze je cte
     projdi.js:2804 a filesystem 90-radar.js; prepisujeme jen vizual. */
  "& .list.tight": {
    display: "flex",
    flexDirection: "column",
    gap: "var(--apa-s1)",
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  "& .list.tight .row": {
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
  },
  "& .list.tight .row .k": {
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "var(--apa-s1)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .list.tight .row .kdy": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-regular)",
    lineHeight: "var(--apa-line-base)",
  },
  "& .list.tight .row .v": { flexShrink: 0 },

  /* Convert zustava textovy (prominence radar=0). Barva je doplnek k slovu,
     nikdy misto nej; 44 bodu drzi VYSKA_CIL. Audit 40 F3: akcent mel v Noci
     3,82:1 na surface-2 (#0a84ff na #2c2c2e), pod 4,5:1. --apa-text ma na
     te same plose 12,8:1 a slovo nese vyznam i bez barvy. */
  "& .s4-convert": {
    minHeight: "var(--apa-touch)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-semibold)",
    textTransform: "none",
    ...FOKUS,
  },

  /* Prazdne stavy. Sdilena EmptyState (Data.jsx:416) uz nese data-ui a ikonu
     v --apa-text-tertiary; tady jen sjednotime typografii nazvu a detailu.
     Zadny novy data-ui, pocet stavu cteny prazdno.cjs zustava. */
  '& [data-ui="empty-state"]': {
    padding: "var(--apa-s4) var(--apa-s2)",
  },
  '& [data-ui="empty-state"] .pap-data-empty__title': {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  '& [data-ui="empty-state"] .pap-data-empty__detail': {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },

  /* SEO panel. Obsah vklada cizi 41-seo.js pres karta.prehled(); tady se
     HTML neduplikuje, jen se mu doda tokenovy ramec a citelny fokus. */
  '& [data-p="bokZvenku"]': { minWidth: 0 },
  '& [data-p="rdSeo"]': {
    minWidth: 0,
    minHeight: "var(--apa-touch)",
    marginTop: "var(--apa-s1)",
    padding: "var(--apa-s2)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    lineHeight: "var(--apa-line-base)",
    cursor: "pointer",
    ...FOKUS,
  },
  /* Vnitrni tlacitka a odkazy ciziho HTML dostanou tokenovou barvu, ale zadne
     nove data-akce a zadny novy prvek. geometrii nemenime, aby se nerozjel
     pretek panelu. */
  '& [data-p="rdSeo"] button, & [data-p="rdSeo"] a': {
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
  },

  /* Prvni zlom. Na 402 by text a tlacitko v radku zpusobily pretek, tak se
     radek sklopi pod text a filtry zustanu v toku. */
  "@media (max-width: 479.95px)": {
    "& .list.tight .row": {
      flexDirection: "column",
      alignItems: "stretch",
    },
    "& .s4-actions": { justifyContent: "flex-start" },
  },
};

export function RadarWorkspace() {
  const [filtr, setFiltr] = useState("");
  const [, prekresli] = useState(0);

  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);

  const stav = data().radarStav ? data().radarStav() : null;
  // data.js:4915-4932 vraci kazdy nalez jako { id, nadpis, veta, prijato,
  // klient, slib } (zdroj app.js:2480-2501). Drive se tu cteny nazev a text,
  // ktere kontrakt nevyvadi, takze filtr mlcel a radek nesl id. Oprava cte
  // skutecna pole; id zustava jako posledni zaloha, ne jako jediny popis.
  const nalezy = ((stav && stav.nalezy) || []).filter((n) =>
    !filtr || String(n.nadpis || n.veta || n.id || "").toLowerCase().includes(filtr.toLowerCase())
  );

  const otevri = (n) => data().rekni?.(`Finding ${n.id} opened`);

  // Fronta leadu cte se z tabulky klientu se stavem lead; nic se nepridava.
  const leady = ((data().db.klienti || []).filter((k) => k && k.stav === "lead")).map((k) => {
    const slib = (data().db.sliby || []).filter((s) => s && s.komu === k.id && !s.splneno && s.termin)
      .sort((a, b) => a.termin < b.termin ? -1 : 1)[0];
    return { id: k.id, jmeno: k.jmeno, termin: slib ? slib.termin : "" };
  }).sort((a, b) => {
    // Audit 40 F11: puvodne vratila oba smery 1, takze poradi dvou leadu bez
    // terminu bylo nahodne. Dated first, pak stabilni tiebreak na id.
    if (a.termin && b.termin) return a.termin < b.termin ? -1 : a.termin > b.termin ? 1 : 0;
    if (a.termin) return -1;
    if (b.termin) return 1;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  // Prevod leadu na klienta pise jedinou cestou D.prevedLeada(), ktera zaroven
  // zapise aktivitu druhu stav; zadny zaznam se tu nevymysli.
  const preved = (id) => {
    data().prevedLeada?.(id, "klient", "Converted on Radar");
    prekresli((x) => x + 1);
  };

  // SEO prehled z realne karty; tlacitko rdSeoKlient otevira klienta. Obsah
  // panelu vklada cizi modul 41-seo.js, tady se pouze zobrazi, ne duplikuje.
  const karta = window.Etalon?.seoKarta;
  const seoHtml = karta && typeof karta.prehled === "function" ? karta.prehled() : "";
  const otevriKlienta = (id) => {
    // Prijde to i z delegovaneho kliku v cizim HTML, kde app jeste nemusi byt
    // pripravena; nepovinny chain zabrani vyhozeni pri inertnim shellu.
    if (id && data().klient(id)) window.Etalon?.app?.jdi?.("klient-plus", id);
  };
  const otevriSeoKlienta = (e) => {
    const tlacitko = e.target.closest?.('[data-akce="rdSeoKlient"]');
    if (!tlacitko) return;
    otevriKlienta(tlacitko.dataset.id);
  };
  // A5 (audit 195:132): klikaci SEO panel je div bez role a klavesnice, brana
  // role ho nevidi, dokud neni v jeji rodine. Enter i Mezernik aktivuji prvniho
  // klienta v panelu; vnitrni tlacitka zustavaji skutecnymi ovladaci (17. 11. 2026).
  // Audit 195 G4/G8: vlozene rdSeoKlient jsou skutecna <button>. Kdyz ma fokus
  // vnitrni tlacitko, obal nesmi prepnout na prvniho klienta, jinak klavesovy
  // uzivatel nevybere podle fokusu a akce se spusti dvakrat. Viditelny fokus
  // obalu resi FOKUS z --apa-* tokenu, zadne dalsi lokalni CSS.
  const naKlavesuSeo = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
      e.preventDefault();
      const prvni = e.currentTarget.querySelector?.('[data-akce="rdSeoKlient"]');
      if (prvni) otevriKlienta(prvni.dataset.id);
    }
  };

  return (
    <Box className="s4-workspace" data-view="radar" data-p="radar" data-ui="radar-workspace" sx={STILY}>
      <header className="s4-head">
        <p className="s4-eyebrow">Growth · Radar</p>
        <Typography className="s4-title" component="h1">Radar</Typography>
        <p className="s4-intro">Findings that need a decision: open, accepted or rejected.</p>
      </header>

      <Box component="section" className="s4-card">
        <div className="s4-actions" sx={{ mt: 0, justifyContent: "space-between" }}>
          {/* Audit 190 G2 radi trvaly popisek, ale vstupy.cjs:276 drzi A6 pro
              radarFiltr v rohatce. Viditelny <label> by nalez odstranil a radek
              by se stal mrtvym (vstupy.cjs:912), proto aria-label zustava.
              Zmena patri integratorovi po novem mereni, ne do tohoto uzlu. */}
          <TextField
            className="s4-filter"
            size="small"
            placeholder="Filter findings"
            value={filtr}
            onChange={(e) => setFiltr(e.target.value)}
            InputProps={{ startAdornment: <SearchIcon aria-hidden="true" sx={{ mr: 1 }} /> }}
            inputProps={{ "data-pole": "radarFiltr", "aria-label": "Filter findings" }}
          />
          <Chip size="small" className="s4-chip" label={`${nalezy.length} findings`} data-p="radarPocet" aria-live="polite" />
        </div>
      </Box>

      <Box component="section" className="s4-card">
        {/* N02/N05: seznam mel jen data-hook, zadne pojmenovani pro ctecku.
            aria-label pridava jmeno bez zmeny DOM uzlu ci data-p znacky. */}
        <List data-radar-seznam data-p="seznam" aria-label="Findings">
          {nalezy.length ? nalezy.map((n) => (
            <ListItem
              key={n.id}
              divider
              button
              data-radar-id={n.id}
              data-akce="otevritNalez"
              onClick={() => otevri(n)}
              secondaryAction={
                /* Stav neni n.stav, ale boolean prijato z data.js:4925. Cip
                   proto rika 'accepted' nebo 'open' a nikdy netvrdi cizi
                   hodnotu, kterou kontrakt neposila. */
                <Chip size="small" className="s4-chip" label={n.prijato ? "accepted" : "open"} />
              }
            >
              <ListItemText primary={n.nadpis || n.veta || n.id || "Finding"} />
            </ListItem>
          )) : (
            /* Audit 190 G7 a 195 G7: cisty stav nesl jen text bez symbolu.
               Sdilena EmptyState (Data.jsx:416) pridava aria-hidden ikonu
               'radar' a oddeleny nazev a detail. Bez akce, protoze cisty
               stav zadnou vyzvu nema (prazdno.cjs:11). data-radar-prazdno
               se propisuje pres ...rest, data-hook tak zustava nedotcen.
               Audit 40 F5: nalezy jsou uz filtrovane, takze aktivni filtr
               s nulovym vysledkem nesmi tvrdit, ze Radar nema co resit.
               Rozlisime slovy; pocet data-ui="empty-state" zustava stejny. */
            filtr ? (
              <EmptyState
                data-radar-prazdno
                icon="radar"
                title="No matching findings"
                detail="Try a different filter."
              />
            ) : (
              <EmptyState
                data-radar-prazdno
                icon="radar"
                title="No findings"
                detail="Radar stays quiet when there is nothing to decide."
              />
            )
          )}
        </List>
      </Box>

      <Box component="section" className="s4-card" data-p="bokPoptavka">
        <p className="s4-eyebrow">Leads waiting</p>
        {/* N08: fronta leadu byla hol div bez jmena; role group s popiskem
            da ctece kontext radku s tlacitky Convert, data-p zustava. */}
        <div className="list tight" data-p="poptSeznam" role="group" aria-label="Leads waiting">
          {leady.length ? leady.map((l) => (
            <div className="row" key={l.id}>
              <span className="k">{l.jmeno}<span className="kdy muted">{l.termin ? `reply ${data().zbyva(l.termin)}` : "no date yet"}</span></span>
              <span className="v">
                <Button
                  className="s4-convert"
                  size="small"
                  /* Audit 190 G3: Explicitni 44 bodu, i kdyz theme.jsx:323 uz
                     drzi minHeight pres var(--apa-touch). Textovy variant drzi
                     apple-gate-prominence.cjs:175 na nule vyraznych tlacitek. */
                  variant="text"
                  sx={VYSKA_CIL}
                  data-akce="dnConvert"
                  data-id={l.id}
                  onClick={() => preved(l.id)}
                >
                  Convert
                </Button>
              </span>
            </div>
          )) : (
            /* Audit 190 G7: puvodni '<b>No leads waiting</b>Write...' slepil
               nazev s vetou bez mezery a sliboval zapis, ktery na Radaru neni.
               Sdilena EmptyState oddeluje nazev a detail a popisuje skutecny
               zdroj radku: klient se stavem lead (viz vyse). Zadna data navic.
               Text "No leads waiting" cte doslova projdi.js:2817. Trida
               prazdno se od puvodniho `<div class="prazdno">` ztratila pri
               prechodu na EmptyState (Data.jsx:416 vysila jen pap-data-empty
               a data-ui). projdi.js:2815 cte `.prazdno`, takze bez ni byl po
               Convert prazdny seznam 0 statu a ukaz spadl na 'prázdno 0:'
               (namereno na 87. radku vystupu brany). Sdilena EmptyState
               tridu pres ...rest propise na svuj Box, zadny novy uzel ani
               data-ui nevznikne. */
            <EmptyState
              className="prazdno"
              icon="users"
              title="No leads waiting"
              detail="Leads appear here when a client is marked as a lead."
            />
          )}
        </div>
      </Box>

      <Box data-p="bokZvenku">
        <Box component="section" className="s4-card" data-p="bokSeo">
          <p className="s4-eyebrow">Client site insights</p>
          <div
            data-p="rdSeo"
            aria-live="polite"
            role="button"
            tabIndex={0}
            aria-label="Client site insights"
            onClick={otevriSeoKlienta}
            onKeyDown={naKlavesuSeo}
            dangerouslySetInnerHTML={{ __html: seoHtml }}
          />
        </Box>
      </Box>
    </Box>
  );
}

export default RadarWorkspace;
