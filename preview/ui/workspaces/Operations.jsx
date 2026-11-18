import { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Chip,
  List,
  TextField,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { EmptyState } from "../components/Data.jsx";
import { UiAlert } from "../components/Overlays.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Operations: Provoz, Ukony, Board a Report. D66 je radi do jedne skupiny.
   Vsechna cisla vychazeji z D.db a ze sklad.stav(); zadna vymyslena data.
   Stav nese vzdy textovy popisek, ne jen barvu. data-view a data-p sedi na
   legacy id, data-akce a data-ukon na skutecne akce.
   D79 (kolo 1): kazdy vizualni krok cte --apa-* slovnik T nize. Zadna nova
   barva mimo token, zadna nova dependency. Geometrie kresby (A56/A36) zustava
   doslovne; stred drzi minWidth/height 44 a projdi.js:3070-3092 ho meri. Sirka
   stredu se ridi grafy.css:1904-1929, aby zadna cifra nepretekala pres okraj. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai operations data is unavailable");
  return D;
}

function cislo(n) {
  return data().cislo(Number(n || 0));
}

function skladStav() {
  const s = window.Etalon?.sklad;
  return s && typeof s.stav === "function" ? s.stav() : null;
}

function jdi(cil, id) {
  window.Etalon?.app?.jdi?.(cil, id);
}

/* Jeden slovnik pro celou obrazovku. Kazdy klic je odkaz na token, ne na
   hodnotu. Duvod: brana material drzi seznam povolenych vyplni a --apa-*
   hodnoty v obou kuzich jsou uz zmerene v tokens.css:115-156 (text 16,83:1
   / 19,29:1, tertiary 5,07:1 / 8,16:1). Nova hex by se do slovniku
   nedostala a rozila by kontrastni brany. Stejny vzor pouziva Jobs.jsx:70. */
const T = Object.freeze({
  surface: "var(--apa-surface)",
  surface2: "var(--apa-surface-2)",
  text: "var(--apa-text)",
  text2: "var(--apa-text-secondary)",
  text3: "var(--apa-text-tertiary)",
  sep: "var(--apa-separator)",
  accent: "var(--apa-accent)",
  onAccent: "var(--apa-accent-contrast)",
  success: "var(--apa-success)",
  /* F2: textova varianta uspesne barvy. --apa-n0 neni "on color": ve dne
     je bila, v noci cerna, takze na nemennem zelenem pozadi klesne pod 4,5:1. */
  successText: "var(--apa-success-text)",
  focus: "var(--apa-focus)",
  focusWidth: "var(--apa-focus-width)",
  focusOffset: "var(--apa-focus-offset)",
  hover: "var(--apa-action-hover)",
  radius: "var(--apa-radius-control)",
  radiusCard: "var(--apa-radius-card)",
  capsule: "var(--apa-radius-capsule)",
  touch: "var(--apa-touch)",
  s1: "var(--apa-s1)",
  s2: "var(--apa-s2)",
  s3: "var(--apa-s3)",
  s4: "var(--apa-s4)",
  fsXs: "var(--apa-font-size-xs)",
  fsSm: "var(--apa-font-size-sm)",
  fsMd: "var(--apa-font-size-md)",
  fsLg: "var(--apa-font-size-lg)",
  fsXl: "var(--apa-font-size-xl)",
  lineTight: "var(--apa-line-tight)",
  lineBase: "var(--apa-line-base)",
  wMed: "var(--apa-weight-medium)",
  wSemi: "var(--apa-weight-semibold)",
  fast: "var(--apa-duration-fast)",
  ease: "var(--apa-ease)",
});

/* Sdilene casti. FOCUS pouziva stejny kruh jako globalni pravidlo v
   theme.jsx (2 px + 2 px, v Increase Contrast 3 px), takze se na custom
   prvcich neobjevi jiny obrys nez na MUI tlacitkach. */
const FOCUS = {
  "&:focus-visible": {
    outline: `${T.focusWidth} solid ${T.focus}`,
    outlineOffset: T.focusOffset,
    borderRadius: T.radius,
  },
};
const FOCUS_CAPSULE = {
  "&:focus-visible": {
    outline: `${T.focusWidth} solid ${T.focus}`,
    outlineOffset: T.focusOffset,
    borderRadius: T.capsule,
  },
};

const EYEBROW = {
  margin: 0,
  marginBottom: T.s1,
  color: T.text3,
  fontSize: T.fsXs,
  fontWeight: T.wSemi,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
};
const H1 = {
  margin: 0,
  fontSize: T.fsXl,
  lineHeight: T.lineTight,
  fontWeight: T.wSemi,
  color: T.text,
  overflowWrap: "anywhere",
};
const INTRO = {
  marginTop: T.s1,
  marginBottom: 0,
  maxWidth: "62ch",
  fontSize: T.fsSm,
  lineHeight: T.lineBase,
  color: T.text2,
  overflowWrap: "anywhere",
};
const SECTION_TITLE = {
  margin: 0,
  marginBottom: T.s2,
  fontSize: T.fsMd,
  fontWeight: T.wSemi,
  lineHeight: T.lineTight,
  color: T.text,
  overflowWrap: "anywhere",
};
const TEXT = {
  margin: 0,
  marginBottom: T.s2,
  fontSize: T.fsSm,
  lineHeight: T.lineBase,
  color: T.text2,
  overflowWrap: "anywhere",
};
/* D79 (kolo 3): jedna metricka deska jako v Jobs.jsx:155. Puvodni 2 px medzeru
   nahrazuje --apa-s1 (8 px), jediny rung pod --apa-s2; zadna off-ladder hodnota. */
const METRIC = {
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  padding: T.s2,
  backgroundColor: T.surface2,
  border: `1px solid ${T.sep}`,
  borderRadius: T.radius,
};
const METRIC_LABEL = { color: T.text3, fontSize: T.fsXs, overflowWrap: "anywhere" };
const METRIC_VALUE = {
  marginTop: T.s1,
  color: T.text,
  fontSize: T.fsLg,
  fontWeight: T.wSemi,
  lineHeight: T.lineTight,
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
};
const ACTIONS = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: T.s2, marginTop: T.s3, minWidth: 0 };
/* D79 (kolo 3): kruh fokusu i zakladny polomer musi sedet na stejnem rungu.
   Kdyz by borderRadius zil jen ve FOCUS, tlacitko by pri focusu zmenilo tvar
   z MUI 4 px na 8 px, tedy geometric kyv, ktery Jobs.jsx:172 popisuje u cipu. */
const BUTTON = { minHeight: T.touch, borderRadius: T.radius, ...FOCUS };
const CHIP_BASE = {
  fontSize: T.fsXs,
  fontWeight: T.wMed,
  borderRadius: T.capsule,
  borderColor: T.sep,
  color: T.text,
};
const ROW = {
  borderColor: T.sep,
  transition: `background-color ${T.fast} ${T.ease}`,
  "&:hover": { backgroundColor: T.hover },
};
/* D80: pretek meri tri unikatni MuiTypography-root na spodni hrane tela app
   (position fixed, overflow hidden, app.css:49): "Zakazka" 402 y872 obd
   50x13 ztraci 87 %, 1440 y897 ztraci 79 %, "Priority 1 · today" 402 y869
   obd 83x11 ztraci 55 % (pretek-f5 i 240-D80/pretek). minWidth 0 a funkcni
   ellipsis povoluje maClamp (pretek.js:335): tiche orezani se meni na
   vedomou zkratku. Inkoust ma 304/1038 bodu, takze se zadne pismo neztrati
   a zalamovani zustava. Hooky, aria a 44 bodu zustavaji netknute. */
const LIST_PRIMARY = {
  color: T.text,
  fontSize: T.fsSm,
  fontWeight: T.wMed,
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  overflowWrap: "anywhere",
};
const LIST_SECONDARY = {
  color: T.text2,
  fontSize: T.fsXs,
  minWidth: 0,
  overflow: "hidden",
  textOverflow: "ellipsis",
  overflowWrap: "anywhere",
};

/* Kolo 2: responsivita a kompozice. Metriky byly v D73 radek s zalomenim,
   D79 je ctyrmistna paluba: 2 sloupce na telefonu (402), 4 od 900 px
   (1024/1440/1920). Stejny rung pouziva Jobs.jsx:149-154, takze dve
   obrazovky vedle sebe drzi jednu mrvu. Root nese safe-area dolu, aby
   obsah nesel pod home indicator telefonni PWA. */
const ROOT = {
  color: T.text,
  minWidth: 0,
  paddingBottom: "calc(var(--apa-s3) + var(--apa-safe-bottom))",
};
const H1_R = { ...H1, fontSize: { xs: T.fsXl, md: "var(--apa-font-size-hero)" } };
const METRIC_GRID = {
  display: "grid",
  gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
  gap: T.s2,
  marginBottom: T.s3,
  minWidth: 0,
};

/* Provoz je stav synchronizace, ne dashboard. */
export function ProvozWorkspace() {
  const [stav, setStav] = useState(skladStav);
  const [zprava, setZprava] = useState("");
  // W21 (audit 196 G3/G4): zprava muze byt uspech i selhani, takze si nesu
  // puvod, nejen text. Holy <p role="status"> odstranoval rozdil mezi
  // "Connection refreshed" a chybou. UiAlert urci severity podle vysledku.
  const [jeChyba, setJeChyba] = useState(false);

  useEffect(() => subscribeDataChanged(() => setStav(skladStav())), []);

  const obnovit = async () => {
    /* F1: odesliVse vraci Promise a v ranych vetvach se nikdy neodmita.
       Puvodni kod oznamil uspech hned po zavolani, i kdyz poslano bylo 0
       a sklad vratil ceskou vetu. Cekam na vysledek a anglicky popisuji
       skutecnost; interni ceska veta ze skladu se do UI nedostane. */
    try {
      const vysledek = await window.Etalon?.sklad?.odesliVse?.();
      setStav(skladStav());
      if (!vysledek || typeof vysledek !== "object" || vysledek.veta) {
        setZprava("Connection could not be refreshed. Your changes are still queued.");
        setJeChyba(true);
      } else if (vysledek.poslano > 0) {
        setZprava(`Connection refreshed. Sent ${cislo(vysledek.poslano)} records.`);
        setJeChyba(false);
      } else {
        setZprava("Connection checked. Nothing was waiting.");
        setJeChyba(false);
      }
    } catch {
      setZprava("Connection could not be refreshed. Your changes are still queued.");
      setJeChyba(true);
    }
  };

  const fronta = stav?.fronta || 0;
  const bezi = !!stav?.bezi;
  /* F15: surove ISO razitko neni uzivatelsky text. datumKratce (data.js:2452)
     ostriha casovou cast na "Aug 15" a u neplatneho udaje vrati "Never". */
  const kdyText = stav?.kdy ? data().datumKratce?.(stav.kdy) || "Never" : "Never";

  return (
    <Box className="s4-workspace" data-view="provoz" data-p="provoz" sx={ROOT}>
      <header className="s4-head">
        <p className="s4-eyebrow" style={EYEBROW}>Operations · Provoz</p>
        <Typography className="s4-title" component="h1" sx={H1_R}>Provoz</Typography>
        <p className="s4-intro" style={INTRO}>
          Sync state of this device: queued changes and the link to the server.
        </p>
      </header>

      {/* Kotouc odtoku nese taz kontrakt jako legacy kresba: svg.kresba
          s merenou cestou a stredovy cil dotyku s cifrou cekajici fronty.
          D79: fill je token (v noci by cerna kresba na cernem pozadi zmizela),
          geometrie cesty a 44 px stred jsou netknute (projdi.js:3070-3092). */}
      <div className="s4-slunce" style={{ position: "relative", width: 240, height: 240, margin: "0 auto" }}>
        <svg className="kresba" data-kresba="slunce" viewBox="0 0 120 120" width="240" height="240"
          style={{ width: 240, height: 240 }} aria-hidden="true" focusable="false">
          <path className="dil" d="M60 4 A56 56 0 1 1 59.9 4 Z M60 24 A36 36 0 1 0 60.1 24 Z"
            style={{ fill: T.accent }} />
        </svg>
        {/* W21 (audit 196 G8): prvek nesl pouze aria-label, ale zadny data hook,
            takze ho misc.css:161 neobslouzil tokenizovanym rinkem. data-p ho
            priradi k existujicimu pravidlu.
            F5: sirku, padding i velikost cifry prenecham grafy.css:1904-1929,
            kde je zmerena oprava orezavani cifer. Inline 44 a 16 px ji zrusily;
            minWidth/height 44 a merty projdi.js:3070-3092 zustavaji.
            F6: prvek nema akci, proto je to status, ne mrtve tlacitko. */}
        <div className="q-slunce-stred" role="status" aria-label={`Queued changes: ${cislo(fronta)}`}
          data-p="frontaStred"
          style={{ display: "inline-flex", minWidth: 44, height: 44, boxSizing: "border-box", color: T.text, backgroundColor: T.surface2, border: `1px solid ${T.sep}` }}>
          <b>{cislo(fronta)}</b>
        </div>
      </div>

      <Box component="section" className="s4-card" aria-label="Sync metrics" sx={{ background: T.surface, borderColor: T.sep, borderRadius: T.radiusCard }}>
        <Typography className="s4-section-title" component="h2" sx={SECTION_TITLE}>Sync metrics</Typography>
        <Box component="div" className="s4-metrics" sx={METRIC_GRID}>
          <div className="s4-metric" style={METRIC}>
            <span className="s4-metric-label" style={METRIC_LABEL}>Queued changes</span>
            <span className="s4-metric-value" style={METRIC_VALUE} data-p="fronta">{cislo(fronta)}</span>
          </div>
          <div className="s4-metric" style={METRIC}>
            <span className="s4-metric-label" style={METRIC_LABEL}>Status</span>
            <Chip
              size="small"
              className="s4-chip"
              color={bezi ? "success" : "default"}
              label={bezi ? "Synchronizing" : "Idle"}
              data-p="stav"
              /* F2: bily na zelene mel v noci 3,89:1. Misto primitivu "on color"
                 pouzivam textovou variantu --apa-success-text na neutralni plose:
                 5,85:1 ve dne a 7,35:1 v noci (tokens.css:153, :202). */
              sx={{ ...CHIP_BASE, bgcolor: T.surface2, color: bezi ? T.successText : T.text2, borderColor: bezi ? T.success : T.sep }}
            />
          </div>
          <div className="s4-metric" style={METRIC}>
            <span className="s4-metric-label" style={METRIC_LABEL}>Last sync</span>
            <span className="s4-metric-value" style={METRIC_VALUE} data-p="kdy">{kdyText}</span>
          </div>
          {/* F9/F16: ctvrty sloupec mrizky dostane skutecny stav pripojeni;
              uvod slibuje "link to the server" a drive se nikde neukazal. */}
          <div className="s4-metric" style={METRIC}>
            <span className="s4-metric-label" style={METRIC_LABEL}>Connection</span>
            <span className="s4-metric-value" style={METRIC_VALUE} data-p="vazany">
              {stav?.vazany ? "Connected" : "Not connected"}
            </span>
          </div>
        </Box>
        <p className="s4-text" style={TEXT}>
          {bezi
            ? "Data is uploading. Keep the tab open until the queue reaches zero."
            : !stav?.vazany
              ? "This device is not connected. Sign in to send queued changes."
              : fronta > 0
                ? "Changes are waiting to be sent. The link will resume later."
                : "All changes are sent. Nothing is waiting."}
        </p>
        <div className="s4-actions" style={ACTIONS}>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            data-akce="obnovit"
            onClick={obnovit}
            sx={BUTTON}
          >
            Refresh connection
          </Button>
          <Button
            variant="outlined"
            data-go="pripojeni"
            onClick={() => jdi("pripojeni")}
            sx={BUTTON}
          >
            Connection settings
          </Button>
        </div>
        {/* W21: sdilena UiAlert (urgency status = aria-live polite, role status)
            nese uspech i chybu jednim kontraktem; barva nikdy sama o sobe. */}
        {zprava && (
          <UiAlert urgency="status" severity={jeChyba ? "error" : "success"} sx={{ mt: T.s2 }}
            /* F17: zprava bez onClose visela na obrazovce az do dalsiho obnoveni. */
            onClose={() => { setZprava(""); setJeChyba(false); }}>
            {zprava}
          </UiAlert>
        )}
      </Box>
    </Box>
  );
}

/* Rychle ukony. Klice data-ukon sedi na tabulku v modulu 78-ukony.js.
   F3: React port nema zarazovaci API, takze popisek neslibuje akci, kterou
   neprovede. Odstavec vede do Inboxu, kde uzivatel zaradi sam. */
const UKONY = [
  ["zapis", "Capture", "zapis"],
  ["zaradit", "Open the inbox", "hromadka"],
  ["faktura", "Issue an invoice", "kasa"],
  ["report", "Open the report", "report"],
  ["zakazka", "New job", "nova"],
];

export function UkonyWorkspace() {
  const [prio, setPrio] = useState([]);
  const [ukoly, setUkoly] = useState([]);

  useEffect(() => {
    const obnov = () => {
      const api = window.Etalon?.ukoly;
      setUkoly(api && typeof api.seznam === "function" ? api.seznam() || [] : []);
    };
    obnov();
    return subscribeDataChanged(obnov);
  }, []);

  const filtrovane = useMemo(
    () => (prio.length ? ukoly.filter((u) => prio.includes(String(u.priorita || 2))) : ukoly),
    [ukoly, prio]
  );

  const prepnout = (p) => {
    const k = String(p);
    setPrio((stall) => (stall.includes(k) ? stall.filter((x) => x !== k) : [...stall, k]));
  };

  const oznac = (u) => {
    const api = window.Etalon?.ukoly;
    api?.spln?.(u.id);
  };

  return (
    <Box className="s4-workspace" data-view="ukony" data-p="ukony" sx={ROOT}>
      <header className="s4-head">
        <p className="s4-eyebrow" style={EYEBROW}>Operations · Actions</p>
        <Typography className="s4-title" component="h1" sx={H1_R}>Actions</Typography>
        <p className="s4-intro" style={INTRO}>Recurring moves and the tasks waiting on you.</p>
      </header>

      <Box component="section" className="s4-card" aria-label="Quick actions" sx={{ background: T.surface, borderColor: T.sep, borderRadius: T.radiusCard }}>
        <Typography className="s4-section-title" component="h2" sx={SECTION_TITLE}>Quick actions</Typography>
        <div className="s4-actions" style={ACTIONS} data-p="ukonyRada">
          {UKONY.map(([klic, popisek, cil]) => (
            <Button
              key={klic}
              variant="outlined"
              data-akce="ukon"
              data-ukon={klic}
              endIcon={<ArrowForwardIcon />}
              onClick={() => jdi(cil)}
              sx={BUTTON}
            >
              {popisek}
            </Button>
          ))}
        </div>
      </Box>

      <Box component="section" className="s4-card" aria-label="Tasks" sx={{ background: T.surface, borderColor: T.sep, borderRadius: T.radiusCard }}>
        <Typography className="s4-section-title" component="h2" sx={SECTION_TITLE}>Tasks</Typography>
        {/* W21 (audit 196 G4): tri cipy bez spolecneho nazvu znely ve ctecce
            jako tri izolovane "Priority N". role=group je pojmenuje, bez zmeny
            viditelneho textu bez pocitu ovladacu (group neni control). */}
        <div className="s4-actions" style={ACTIONS} data-p="ukolyFiltry" role="group" aria-label="Filter by priority">
          {/* W20 (audit 186/196): 3 cipy priority filtru nesly vybrany stav jen
              barvou (primary vs default). aria-pressed ho dava i cteckam.
              D79: cip je kapsle z --apa-radius-capsule a 44 px cil dotyku;
              vybrany stav nese navic tokenovy akcent, nejen barvu MUI. */}
          {[1, 2, 3].map((p) => {
            const vybrano = prio.includes(String(p));
            return (
              <Chip
                key={p}
                label={`Priority ${p}`}
                className="s4-chip"
                data-akce="prio"
                data-prio={p}
                color={vybrano ? "primary" : "default"}
                aria-pressed={vybrano}
                onClick={() => prepnout(p)}
                sx={{
                  ...CHIP_BASE,
                  ...FOCUS_CAPSULE,
                  minHeight: T.touch,
                  bgcolor: vybrano ? T.accent : T.surface2,
                  color: vybrano ? T.onAccent : T.text2,
                  borderColor: vybrano ? T.accent : T.sep,
                }}
              />
            );
          })}
          {/* W20: size small meri mene nez 44 px, minHeight 44 = --apa-touch
              drobi bezpecny dotykovy cil i pro tento ovladaci prvek. */}
          <Button size="small" data-akce="prioVse" onClick={() => setPrio([])}
            sx={BUTTON}>
            Clear all
          </Button>
        </div>
        {/* W20: i tlacitko Done v radku dostava minHeight 44 (--apa-touch).
            W21: "Done" se opakuje u kazdeho ukolu, takze AX jmeno nese i nazev
            ukolu; viditelne slovo "Done" zustava na zacatku (WCAG 2.5.3). */}
        <List data-p="ukoly" aria-label="Tasks">
          {filtrovane.length ? filtrovane.map((u) => (
            <ListItem
              key={u.id}
              divider
              /* F7: px by prepisal MUI paddingRight 48 pod secondaryAction.
                 Pl a py ponechaji misto pro Done cip a stav. */
              sx={{ ...ROW, pl: T.s2, pr: "48px", py: T.s1 }}
              secondaryAction={
                <Button size="small" data-akce="splnit" onClick={() => oznac(u)}
                  aria-label={`Done: ${u.text || "Task"}`}
                  sx={BUTTON}>
                  Done
                </Button>
              }
            >
              <ListItemText
                primary={u.text || "Task"}
                secondary={`Priority ${u.priorita || 2}${u.deadline ? ` · ${data().zbyva?.(u.deadline) || u.deadline}` : ""}`}
                primaryTypographyProps={{ sx: LIST_PRIMARY }}
                secondaryTypographyProps={{ sx: LIST_SECONDARY }}
              />
            </ListItem>
          )) : (
            /* W21 (audit 196 G1/G8): lokalni div.s4-empty bez symbolu nahrazen
               sdilenou EmptyState. W13 uz da komponente icon prop, takze ticho
               dostava jeden --apa-text-tertiary symbol (inbox) a jednu vetu.
               data-p="ukolyPrazdno" zustava, text i trasa zustavaji anglicke. */
            <EmptyState
              component="li"
              data-p="ukolyPrazdno"
              icon="inbox"
              title="No tasks yet"
              detail="A clear list is a state, not a bug."
              compact
            />
          )}
        </List>
      </Box>
    </Box>
  );
}

/* Board je seznam zakazek; klik vede do detailu pres jdi("zakazka", id). */
export function BoardWorkspace() {
  const [filtr, setFiltr] = useState("");
  const [verze, setVerze] = useState(0);
  useEffect(() => subscribeDataChanged(() => setVerze((v) => v + 1)), []);
  void verze;

  /* F8: pata a prazdny stav musi rozlisovat filtrovany vypis od celkoveho
     poctu, jinak "in total" lze i pri aktivnim hledani. */
  const vsechnyZakazky = data().db?.zakazky || [];
  const zakazky = vsechnyZakazky.filter((z) =>
    !filtr || String(z.nazev || z.id || "").toLowerCase().includes(filtr.toLowerCase())
  );
  const hotove = zakazky.filter((z) => z.faze >= 6).length;

  return (
    <Box className="s4-workspace" data-view="board" data-p="board" sx={ROOT}>
      <header className="s4-head">
        <p className="s4-eyebrow" style={EYEBROW}>Operations · Board</p>
        <Typography className="s4-title" component="h1" sx={H1_R}>Board</Typography>
        <p className="s4-intro" style={INTRO}>Every job on one board: what is open and what is done.</p>
      </header>
      <Box component="section" className="s4-card" aria-label="Job board" sx={{ background: T.surface, borderColor: T.sep, borderRadius: T.radiusCard }}>
        <TextField
          size="small"
          label="Find a job"
          value={filtr}
          onChange={(e) => setFiltr(e.target.value)}
          fullWidth
          /* W21 (audit 196 G6): mb 2 je 16 px, tedy --apa-s2. Pevny token
             rika proc se odsazuje; vykreslena hodnota zustava 16 px. */
          sx={{
            mb: T.s2,
            "& .MuiOutlinedInput-root": { borderRadius: T.radius },
            "& .MuiOutlinedInput-notchedOutline": { borderColor: T.sep },
          }}
          inputProps={{ "data-pole": "boardFiltr" }}
        />
        <List data-p="boardSeznam" aria-label="Jobs board">
          {zakazky.length ? zakazky.map((z) => (
            <ListItem
              key={z.id}
              divider
              data-board-id={z.id}
              button
              onClick={() => jdi("zakazka", z.id)}
              /* F7: px by prepisal MUI paddingRight 48 pod secondaryAction.
                 Pl a py ponechaji misto pro Done cip a stav. */
              sx={{ ...ROW, pl: T.s2, pr: "48px", py: T.s1 }}
              secondaryAction={
                <Chip
                  size="small"
                  className="s4-chip"
                  color={z.faze >= 6 ? "success" : "default"}
                  label={z.faze >= 6 ? "Done" : "In progress"}
                  sx={{
                    ...CHIP_BASE,
                    /* F2: stejny duvod jako u cipu Synchronizing vyse. */
                    bgcolor: T.surface2,
                    color: z.faze >= 6 ? T.successText : T.text2,
                    borderColor: z.faze >= 6 ? T.success : T.sep,
                  }}
                />
              }
            >
              <ListItemText primary={z.nazev || "Job"} primaryTypographyProps={{ sx: LIST_PRIMARY }} />
            </ListItem>
          )) : (
            /* W21 (audit 196 G1/G8): misto lokalniho div.s4-empty jedna sdilena
               EmptyState s tlumenym symbolom briefcase, jednou vetou a akci.
               data-akce="novaZakazka" a cil "nova" zustavaji; akce dostava
               minHeight 44, protoze defaultni MUI contained meri jen cca 36 px. */
            <EmptyState
              component="li"
              icon="briefcase"
              title={filtr ? "No jobs match that search." : "No jobs yet"}
              detail={filtr ? "Clear the search to see all jobs." : "Create the first one in Jobs."}
              compact
              action={
                <Button variant="contained" data-akce="novaZakazka"
                  onClick={() => jdi("nova")} sx={BUTTON}>
                  New job
                </Button>
              }
            />
          )}
        </List>
        <p className="s4-text" style={TEXT} data-p="boardPata">
          {filtr
            ? `${zakazky.length} of ${vsechnyZakazky.length} jobs shown, ${hotove} done.`
            : `${vsechnyZakazky.length} jobs in total, ${hotove} done.`}
        </p>
      </Box>
    </Box>
  );
}

/* Report je souhrn skutecnych zaznamu, ne dalsi predpoved. */
export function ReportWorkspace() {
  const [verze, setVerze] = useState(0);
  useEffect(() => subscribeDataChanged(() => setVerze((v) => v + 1)), []);
  void verze;

  const zakazky = data().db?.zakazky || [];
  const celkem = zakazky.length;
  const hotove = zakazky.filter((z) => z.faze >= 6).length;
  const objem = zakazky.reduce((a, z) => a + (Number(z.cena) || 0), 0);
  const vystaveno = zakazky.reduce((a, z) => a + (Number(z.vystaveno) || 0), 0);

  return (
    <Box className="s4-workspace" data-view="report" data-p="report" sx={ROOT}>
      <header className="s4-head">
        <p className="s4-eyebrow" style={EYEBROW}>Operations · Report</p>
        <Typography className="s4-title" component="h1" sx={H1_R}>Report</Typography>
        <p className="s4-intro" style={INTRO}>Job totals, finished work, volume and invoiced amounts.</p>
      </header>
      <Box component="section" className="s4-card" aria-label="Report metrics" sx={{ background: T.surface, borderColor: T.sep, borderRadius: T.radiusCard }}>
        <Box component="div" className="s4-metrics" sx={METRIC_GRID} data-p="reportMetriky">
          <div className="s4-metric" style={METRIC}>
            <span className="s4-metric-label" style={METRIC_LABEL}>Jobs total</span>
            <span className="s4-metric-value" style={METRIC_VALUE}>{cislo(celkem)}</span>
          </div>
          <div className="s4-metric" style={METRIC}>
            <span className="s4-metric-label" style={METRIC_LABEL}>Finished</span>
            <span className="s4-metric-value" style={METRIC_VALUE}>{cislo(hotove)}</span>
          </div>
          <div className="s4-metric" style={METRIC}>
            <span className="s4-metric-label" style={METRIC_LABEL}>Job volume</span>
            <span className="s4-metric-value" style={METRIC_VALUE}>{cislo(objem)} Kč</span>
          </div>
          <div className="s4-metric" style={METRIC}>
            <span className="s4-metric-label" style={METRIC_LABEL}>Invoiced</span>
            <span className="s4-metric-value" style={METRIC_VALUE}>{cislo(vystaveno)} Kč</span>
          </div>
        </Box>
        {/* W20 (audit 186/196): rucni div empty state nemel data-ui hook.
            Sdilena EmptyState dava stabilni empty-state znacku pro brany.
            W21 (audit 196 G4): puvodni "This device does not store invented
            data" tvrdilo, ze zarizeni uklada realni data. Jedina trvala kopie
            je Supabase, offline je jen shell; veta proto mluvi o uctu. */}
        {celkem === 0 && (
          <EmptyState
            data-p="reportPrazdno"
            title="No records yet"
            detail="Nothing here is invented. Every number comes from your records in your account."
            compact
          />
        )}
      </Box>
    </Box>
  );
}
