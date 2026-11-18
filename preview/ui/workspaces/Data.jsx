import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
  Typography,
} from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { EmptyState } from "../components/Data.jsx";
import { UiAlert } from "../components/Overlays.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

/* Data a zaloha. Supabase je jedina trvala kopie; zadne provozni data na
   disku, zadna vymyslena data. Export vraci data().export() a soubor si
   odnasi uzivatel sam. Import jde pres data().import() a vycisteni pres
   data().vycisti(), tedy pres zmen(). data-p, data-akce a data-pole sedi
   na legacy sloty, aby po precileni brany nasly stejne urceni.

   D79: jednotny vizualni slovnik. Puvodni s4-* trida a misc.css odkazo-
   valy na legacy --sN a --neu-* hodnoty, takze tato obrazovka vypadala
   jinak nez zbytek React vrstvy. Novy DESIGN cte vyhradne --apa-* tokeny
   z preview/ui/tokens.css: jedna hrana --apa-separator, podklad
   --apa-surface, zadny stin a zadne sklo v obsahu (HIG materials.md).
   Zadna nova barva, odstup, polomer ani velikost se nezavadi.

   Brany cti text z [data-p="prazdno"] a [data-p="zalohaVeta"], proto
   zustavaji anglicke retezce doslova. Uspech a selhani maji odlisnou
   severity, aria-modal dialog ma stabilni id, vsechny dotykove cile
   nesou 44 px. Zmena geometrie a barev, kterou brany meri, se ohlasuje
   integratorovi jako ZNOVU, ne resi se rucnim prepisem rohatky. */

const TOUCH = { minHeight: "var(--apa-touch)" };
const FOKUS = {
  "&:focus-visible": {
    outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
    outlineOffset: "var(--apa-focus-offset, 2px)",
  },
};

/* JEDEN vizualni slovnik pro celou obrazovku. Responsivita 402/768/1024/
   1440/1920 bezi pres tri breakpoints, text nema pevne vysky, takze roste
   s Dynamic Type. Card, progress, empty state i alert maji stejny rytmus. */
const DESIGN = {
  display: "flex",
  flexDirection: "column",
  width: "100%",
  minWidth: 0,
  maxWidth: "var(--ui-content, 1440px)",
  mx: "auto",
  px: "var(--apa-s2)",
  py: "var(--apa-s3)",
  gap: "var(--apa-s3)",
  fontFamily: "var(--apa-font-family)",
  color: "var(--apa-text)",
  lineHeight: "var(--apa-line-base)",

  "@media (min-width: 768px)": {
    px: "var(--apa-s3)",
    py: "var(--apa-s4)",
    gap: "var(--apa-s4)",
    "& .data-card-pad": { padding: "var(--apa-s4)" },
  },
  "@media (min-width: 1440px)": {
    px: "var(--apa-s4)",
    py: "var(--apa-s5)",
  },

  /* Hlavicka. Mikronapis nese smer, akcent ma 5,42:1 v Dni a 5,17:1
     v Noci, takze zustava citelny v obou kuzich. */
  "& .work-head": {
    alignItems: "flex-start",
    gap: "var(--apa-s2)",
    minWidth: 0,
  },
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
    fontSize: "var(--apa-font-size-hero)",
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

  /* Karty jsou obsahova vrstva: jedna hrana, podklad, zadny stin a sklo. */
  "& .data-card": {
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-card)",
    backgroundColor: "var(--apa-surface)",
    boxShadow: "none",
  },
  "& .data-card-pad": { padding: "var(--apa-s3)" },
  "& .data-card--danger": { borderLeft: "4px solid var(--apa-danger)" },
  "& .data-card-title": {
    margin: "0 0 var(--apa-s1)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .data-copy": {
    margin: "0 0 var(--apa-s2)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },

  /* Metriky: na telefonu pod sebe, od 600 px tri sloupce. Hodnota je
     tabularni, aby se cisla pri zmenu rozvrhu neroskakovala. */
  "& .data-metrics": {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "var(--apa-s2)",
    marginBottom: "var(--apa-s3)",
  },
  "& .data-metric": {
    minWidth: 0,
    padding: "var(--apa-s2)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface-2)",
  },
  "& .data-metric-label": {
    display: "block",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    lineHeight: "var(--apa-line-base)",
  },
  "& .data-metric-value": {
    display: "block",
    marginTop: "var(--apa-s1)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontWeight: "var(--apa-weight-semibold)",
    fontVariantNumeric: "tabular-nums",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },

  /* Radek udaju se stejnym rytmem jako jinde v appce. */
  "& .data-row": {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--apa-s2)",
    minHeight: "var(--apa-touch)",
    paddingBlock: "var(--apa-s1)",
    borderBottom: "1px solid var(--apa-separator)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
    overflowWrap: "anywhere",
  },
  "& .data-row-label": {
    color: "var(--apa-text-secondary)",
  },

  /* Akce: vsechny cile 44 px, kruh fokusu z --apa-* tokenu. Na telefonu
     jedna kolona, od 600 px vedle sebe. */
  "& .data-actions": {
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    gap: "var(--apa-s2)",
    marginTop: "var(--apa-s3)",
  },
  /* Jeden 600px breakpoint pro metriky i akce. Dve stejne media klice
     v jednom objektu by se ticho prepisovaly, takze by jedno pravidlo
     zmizelo (esbuild duplicate-object-key). */
  "@media (min-width: 600px)": {
    "& .data-metrics": { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
    "& .data-actions": { flexDirection: "row", alignItems: "center" },
  },
  "& .MuiButton-root": {
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-semibold)",
    minHeight: "var(--apa-touch)",
    textTransform: "none",
    ...FOKUS,
  },
  "& .data-selected-file": {
    display: "block",
    marginTop: "var(--apa-s2)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
    overflowWrap: "anywhere",
  },

  /* Prazdny stav ze sdileneho Data.jsx: tlumena ikona, nadpis a detail.
     Prepisujeme jen geometrii a --apa-* typografii, data-ui hooky zustaji. */
  "& .pap-data-empty": {
    alignItems: "center",
    maxWidth: "100%",
    gap: "var(--apa-s1)",
    padding: "var(--apa-s4) var(--apa-s2)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-card)",
    backgroundColor: "var(--apa-surface-2)",
    textAlign: "center",
  },
  "& .pap-data-empty__icon": {
    alignItems: "center",
    justifyContent: "center",
    minHeight: "var(--apa-s5)",
    marginBottom: 0,
  },
  "& .pap-data-empty__title": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .pap-data-empty__detail": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "46ch",
  },
};

/* Pruh meri velikost zalohy proti 5 MB limitu. Draha i vypln cestuji
   z --apa-* tokenu, zaobleni je kapsle, zadny cizi odstin. */
const PROGRESS_SX = {
  my: "var(--apa-s2)",
  borderRadius: "var(--apa-radius-capsule)",
  backgroundColor: "var(--apa-surface-2)",
  "& .MuiLinearProgress-bar": {
    borderRadius: "var(--apa-radius-capsule)",
    backgroundColor: "var(--apa-accent)",
  },
};

/* Hlaseni rozlisuje uspech od chyby nejen barvou: kazdy alert nese
   textovy popisek (label) a roli status/alert z UiAlert. Levany pruh
   je podpora, vyznam nese text. */
const ALERT_SX = {
  alignItems: "flex-start",
  border: "1px solid var(--apa-separator)",
  borderRadius: "var(--apa-radius-control)",
  backgroundColor: "var(--apa-surface-2)",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  fontSize: "var(--apa-font-size-sm)",
  lineHeight: "var(--apa-line-base)",
  "& .MuiAlert-message": { padding: 0 },
};
const ALERT_OK_SX = { ...ALERT_SX, borderLeft: "4px solid var(--apa-success)" };
const ALERT_CHYBA_SX = { ...ALERT_SX, borderLeft: "4px solid var(--apa-danger)" };

/* Dialog sedi v portale mimo koren, proto nese vlastni slovnik. Paper ma
   role="dialog", aria-modal="true" a aria-labelledby se stabilnim id primo
   v PaperProps, protoze to cti vzhled-test.js. Zadne sklo obsahu. */
const DIALOG_PAPER = {
  fontFamily: "var(--apa-font-family)",
  color: "var(--apa-text)",
  backgroundColor: "var(--apa-surface)",
  border: "1px solid var(--apa-separator)",
  borderRadius: "var(--apa-radius-sheet)",
  boxShadow: "var(--apa-shadow-3)",
  "& .MuiDialogTitle-root": {
    padding: "var(--apa-s3) var(--apa-s3) var(--apa-s1)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .MuiDialogContent-root": {
    padding: "var(--apa-s2) var(--apa-s3)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },
  "& .MuiDialogActions-root": {
    flexWrap: "wrap",
    gap: "var(--apa-s1)",
    padding: "var(--apa-s2) var(--apa-s3) var(--apa-s3)",
  },
  "& .MuiButton-root": {
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-semibold)",
    minHeight: "var(--apa-touch)",
    textTransform: "none",
    ...FOKUS,
  },
  "& .MuiFormControlLabel-label": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
  },
};

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai data is unavailable");
  return D;
}

function cislo(n) {
  return data().cislo(Number(n || 0));
}

export function DataWorkspace() {
  const [potvrzeni, setPotvrzeni] = useState(false);
  const [rozumim, setRozumim] = useState(false);
  const [veta, setVeta] = useState("");
  const [vetaChyba, setVetaChyba] = useState(false);
  const [vybrano, setVybrano] = useState("");
  const [importCeka, setImportCeka] = useState(null);
  const soubor = useRef(null);
  const [, prekresli] = useState(0);

  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);

  const db = data().db || {};
  const klienti = (db.klienti || []).length;
  const zakazky = (db.zakazky || []).length;
  const sliby = (db.sliby || []).length;
  const prazdno = klienti === 0 && zakazky === 0 && sliby === 0;
  const velikost = new Blob([data().export() || ""]).size;

  /* Uspech a selhani nesmi sdilet jednu severity: drive se "Backup saved"
     renderovalo jako cervena chyba. data-p zustava, brana cte pouze text. */
  const oznam = (text, chyba = false) => {
    setVeta(text);
    setVetaChyba(chyba);
  };

  const ulozZalohu = () => {
    const text = data().export();
    if (!text || text.length < 2) {
      oznam("Backup is empty, nothing was saved", true);
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "papayai-backup.json";
    /* WebKit potrebuje kotvu v dokumentu a URL zrusit az po kliku
       (iOS WKWebView). JS nevi, zda soubor dosel na disk, proto
       hlasime zahajeni stazeni, ne dokonceni. */
    try {
      document.body.appendChild(a);
      a.click();
      requestAnimationFrame(() => URL.revokeObjectURL(url));
      oznam("Backup download started");
      window.Etalon?.app?.rekni?.("Backup download started");
    } catch (err) {
      URL.revokeObjectURL(url);
      oznam(`Error: ${err?.message || "the file could not be opened"}`, true);
    } finally {
      a.remove();
    }
  };

  const nactiZalohu = (e) => {
    const vstup = e.target;
    const file = vstup.files?.[0];
    /* Bez vynulovani by opetovny vyber stejneho souboru nevyvolal onChange. */
    vstup.value = "";
    if (!file) return;
    if (file.size > 5242880) {
      setVybrano("");
      oznam("The file is larger than 5 MB", true);
      return;
    }
    setVybrano(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      /* Import nahradi cely db (data.js:6476) a odhlasi zmeny (data.js:6479),
         proto ceka na explicitni potvrzeni stejne jako vycisti(). */
      setImportCeka({ jmeno: file.name, text: String(reader.result) });
    };
    reader.onerror = () => {
      setVybrano("");
      oznam("Error: the file could not be read", true);
    };
    reader.readAsText(file);
  };

  const potvrdImport = () => {
    if (!importCeka) return;
    try {
      data().import(importCeka.text);
      oznam("Backup loaded");
      window.Etalon?.app?.rekni?.("Backup loaded");
    } catch (err) {
      setVybrano("");
      oznam(`Error: ${err?.message || "invalid backup"}`, true);
    } finally {
      setImportCeka(null);
    }
  };

  const vycistVse = () => {
    if (!rozumim) return;
    data().vycisti();
    setPotvrzeni(false);
    setRozumim(false);
    oznam("Data erased");
    data().rekni?.("Data erased");
  };

  return (
    <Box className="work-root data-workspace" data-view="data" data-p="data" sx={DESIGN}>
      <header className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Settings · Data</p>
          <Typography className="work-title" component="h1">Data and backup</Typography>
          <p className="work-intro">
            Your records live only in Supabase. Offline there is just the app
            shell. Nothing here is invented.
          </p>
        </div>
      </header>

      <Box component="section" className="data-card data-card-pad">
        <Typography className="data-card-title" component="h2">What is stored</Typography>
        {prazdno ? (
          /* Sdilena EmptyState drzi data-ui="empty-state" i nazev titulku;
             data-p="prazdno" cte brana vzhled a text zustava anglicky. */
          <EmptyState
            data-p="prazdno"
            icon="database"
            title="No records yet"
            detail="Clients, jobs and promises appear here once you save them."
          />
        ) : (
          <div className="data-metrics" data-p="pocty">
            <div className="data-metric">
              <span className="data-metric-label">Clients</span>
              <span className="data-metric-value">{cislo(klienti)}</span>
            </div>
            <div className="data-metric">
              <span className="data-metric-label">Jobs</span>
              <span className="data-metric-value">{cislo(zakazky)}</span>
            </div>
            <div className="data-metric">
              <span className="data-metric-label">Promises</span>
              <span className="data-metric-value">{cislo(sliby)}</span>
            </div>
          </div>
        )}
      </Box>

      <Box component="section" className="data-card data-card-pad">
        <Typography className="data-card-title" component="h2">Backup</Typography>
        <p className="data-copy">
          One full transfer is the measure. Backups stay in window memory until
          you save a file; nothing is sent anywhere else.
        </p>
        <div className="data-row" data-p="zalohaVelikost">
          <span className="data-row-label">Backup size</span>
          <span>{cislo(Math.ceil(velikost / 1024))} kB</span>
        </div>
        <LinearProgress
          variant="determinate"
          value={Math.min(100, Math.round((velikost / 5242880) * 100))}
          data-p="zalohaPruh"
          aria-label="Backup size relative to the 5 MB import limit"
          sx={PROGRESS_SX}
        />
        <UiAlert
          severity={prazdno ? "warning" : "info"}
          urgency="status"
          label="Backup status"
          data-p="zalohaStav"
          sx={ALERT_SX}
        >
          <span data-p="zalohaVeta">
            {prazdno
              ? "Only a file you save holds a copy outside the database."
              : "The database holds the copy. Save a file to take it with you."}
          </span>
        </UiAlert>
        <div className="data-actions">
          <Button
            variant="contained"
            startIcon={<AppIcon name="file-text" size={20} />}
            data-akce="export"
            onClick={ulozZalohu}
            sx={TOUCH}
          >
            Save backup
          </Button>
          <Button
            variant="outlined"
            startIcon={<AppIcon name="upload" size={20} />}
            data-akce="import"
            onClick={() => soubor.current?.click()}
            sx={TOUCH}
          >
            Load backup
          </Button>
          <input
            ref={soubor}
            type="file"
            accept="application/json,.json"
            data-pole="zalohaNahled"
            aria-label="Backup file to load"
            hidden
            onChange={nactiZalohu}
          />
        </div>
        {vybrano && <span className="data-selected-file" data-p="vybranySoubor">{vybrano}</span>}
        {/* A4 (audit 188, 196): uspech ma success, selhani error; data-p zustava. */}
        {veta && (
          <UiAlert
            severity={vetaChyba ? "error" : "success"}
            urgency={vetaChyba ? "alert" : "status"}
            label={vetaChyba ? "Backup error" : "Backup confirmation"}
            data-p="zalohaHlaseni"
            sx={vetaChyba ? ALERT_CHYBA_SX : ALERT_OK_SX}
          >
            {veta}
          </UiAlert>
        )}
      </Box>

      <Box component="section" className="data-card data-card-pad data-card--danger">
        <Typography className="data-card-title" component="h2">Irreversible</Typography>
        <p className="data-copy">
          To remove single invoices instead of everything, pick them in All
          invoices on Cash.
        </p>
        <Button
          variant="outlined"
          color="error"
          data-akce="vycisti"
          onClick={() => setPotvrzeni(true)}
          sx={TOUCH}
        >
          Erase everything
        </Button>
      </Box>

      {/* A4 (audit 188, 195): brana cte atributy z prvku s role="dialog",
          ktery MUI dava na Paper, ne na koren Dialogu. Bez PaperProps by
          aria-modal chybela, proto ji sem prirazujeme stejne jako v
          Documents.jsx, vcetne stabilniho id z nadpisu. */}
      <Dialog
        open={potvrzeni}
        onClose={() => setPotvrzeni(false)}
        data-p="potvrzeni"
        aria-labelledby="data-potvrd-nadpis"
        fullWidth
        maxWidth="sm"
        PaperProps={{
          "aria-modal": "true",
          "aria-labelledby": "data-potvrd-nadpis",
          sx: DIALOG_PAPER,
        }}
      >
        <DialogTitle id="data-potvrd-nadpis">Erase everything</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Deletes the jobs, payments, clients and settings from the database,
            for everyone. Only loading a backup file brings them back.
          </Typography>
          <FormControlLabel
            control={
              <Checkbox
                checked={rozumim}
                data-akce="rozumim"
                onChange={(e) => setRozumim(e.target.checked)}
              />
            }
            label="I understand this cannot be undone"
          />
        </DialogContent>
        <DialogActions>
          <Button
            data-akce="zrus"
            onClick={() => setPotvrzeni(false)}
            sx={TOUCH}
          >
            Cancel
          </Button>
          <Button
            variant="outlined"
            color="error"
            data-akce="vycistiOpravdu"
            disabled={!rozumim}
            onClick={vycistVse}
            sx={TOUCH}
          >
            Erase everything
          </Button>
        </DialogActions>
      </Dialog>

      {/* Import ma vlastni dialog a vlastni id: data-potvrd-nadpis cte
          vzhledova brana pro mazani, nesmi se prepsat. */}
      <Dialog
        open={Boolean(importCeka)}
        onClose={() => setImportCeka(null)}
        data-p="potvrzeniImportu"
        aria-labelledby="data-import-nadpis"
        fullWidth
        maxWidth="sm"
        PaperProps={{
          "aria-modal": "true",
          "aria-labelledby": "data-import-nadpis",
          sx: DIALOG_PAPER,
        }}
      >
        <DialogTitle id="data-import-nadpis">Replace all data?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Loading {importCeka?.jmeno} replaces the current records, including
            {cislo(klienti)} clients, {cislo(zakazky)} jobs and {cislo(sliby)} promises.
            Cancel keeps them as they are.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            data-akce="importZrus"
            onClick={() => setImportCeka(null)}
            sx={TOUCH}
          >
            Cancel
          </Button>
          <Button
            variant="outlined"
            color="error"
            data-destructive="true"
            data-akce="importPotvrdit"
            onClick={potvrdImport}
            sx={TOUCH}
          >
            Load backup
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
