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
import "./misc.css";

/* Data a zaloha. Supabase je jedina trvala kopie; zadne provozni data na
   disku, zadna vymyslena data. Export vraci data().export() a soubor si
   odnasi uzivatel sam. Import jde pres data().import() a vycisteni pres
   data().vycisti(), tedy pres zmen(). data-p a data-akce sedi na legacy
   sloty, aby po precileni brany nasly stejne urceni.

   W5 (audity 188, 196): prazdny stav pouziva sdilenou EmptyState, aby mel
   jednu smlouvu data-ui hooku a tlumeny symbol. Hlaseni rozlisuje uspech od
   chyby, protoze jedna severity "error" driv zobrazovala "Backup saved"
   jako selhani. Ikony pochazeji z lokalni sady AppIcon a kazdy dotykovy cil
   nese --apa-touch. File input se po cteni vynuluje, aby slo vybrat ten
   samy soubor znovu. data-p, anglicky text, trasy a aria-modal zustavaji. */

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
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "papayai-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    oznam("Backup saved");
    data().rekni?.("Backup saved");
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
      try {
        data().import(String(reader.result));
        oznam("Backup loaded");
        data().rekni?.("Backup loaded");
      } catch (err) {
        setVybrano("");
        oznam(`Error: ${err?.message || "invalid backup"}`, true);
      }
    };
    reader.onerror = () => {
      setVybrano("");
      oznam("Error: the file could not be read", true);
    };
    reader.readAsText(file);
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
    <Box className="s4-workspace s4-quiet" data-view="data" data-p="data">
      <header className="s4-head">
        <p className="s4-eyebrow">Settings · Data</p>
        <Typography className="s4-title" component="h1">Data and backup</Typography>
        <p className="s4-intro">
          Your records live only in Supabase. Offline there is just the app
          shell. Nothing here is invented.
        </p>
      </header>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">What is stored</Typography>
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
          <div className="s4-metrics" data-p="pocty">
            <div className="s4-metric">
              <span className="s4-metric-label">Clients</span>
              <span className="s4-metric-value">{cislo(klienti)}</span>
            </div>
            <div className="s4-metric">
              <span className="s4-metric-label">Jobs</span>
              <span className="s4-metric-value">{cislo(zakazky)}</span>
            </div>
            <div className="s4-metric">
              <span className="s4-metric-label">Promises</span>
              <span className="s4-metric-value">{cislo(sliby)}</span>
            </div>
          </div>
        )}
      </Box>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Backup</Typography>
        <p className="s4-text">
          One full transfer is the measure. Backups stay in window memory until
          you save a file; nothing is sent anywhere else.
        </p>
        <div className="s4-row" data-p="zalohaVelikost">
          <span className="s4-row-label">Backup size</span>
          <span>{cislo(Math.ceil(velikost / 1024))} kB</span>
        </div>
        <LinearProgress
          variant="determinate"
          value={Math.min(100, Math.round((velikost / 5242880) * 100))}
          data-p="zalohaPruh"
          aria-label="Backup size relative to the 5 MB import limit"
          sx={{ my: "var(--apa-s2)" }}
        />
        <UiAlert
          severity={prazdno ? "warning" : "info"}
          urgency="status"
          label="Backup status"
          data-p="zalohaStav"
        >
          <span data-p="zalohaVeta">
            {prazdno
              ? "Only a file you save holds a copy outside the database."
              : "The database holds the copy. Save a file to take it with you."}
          </span>
        </UiAlert>
        <div className="s4-actions">
          <Button
            variant="contained"
            startIcon={<AppIcon name="download" size={20} />}
            data-akce="export"
            onClick={ulozZalohu}
            sx={{ minHeight: "var(--apa-touch)" }}
          >
            Save backup
          </Button>
          <Button
            variant="outlined"
            startIcon={<AppIcon name="upload" size={20} />}
            data-akce="import"
            onClick={() => soubor.current?.click()}
            sx={{ minHeight: "var(--apa-touch)" }}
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
        {vybrano && <span data-p="vybranySoubor">{vybrano}</span>}
        {/* A4 (audit 188, 196): uspech ma success, selhani error; data-p zustava. */}
        {veta && (
          <UiAlert
            severity={vetaChyba ? "error" : "success"}
            urgency={vetaChyba ? "alert" : "status"}
            label={vetaChyba ? "Backup error" : "Backup confirmation"}
            data-p="zalohaHlaseni"
            sx={{ mt: "var(--apa-s2)" }}
          >
            {veta}
          </UiAlert>
        )}
      </Box>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Irreversible</Typography>
        <p className="s4-text">
          To remove single invoices instead of everything, pick them in All
          invoices on Cash.
        </p>
        <Button
          variant="outlined"
          color="error"
          data-akce="vycisti"
          onClick={() => setPotvrzeni(true)}
          sx={{ minHeight: "var(--apa-touch)" }}
        >
          Erase everything
        </Button>
      </Box>

      {/* A4 (audit 188, 195): brana cte atributy z prvku s role="dialog",
          ktery MUI dava na Paper, ne na koren Dialogu. Bez PaperProps by
          aria-modal chybela, proto ji sem prirazujeme stejne jako v
          Documents.jsx:267-273, vcetne stabilniho id z nadpisu. */}
      <Dialog
        open={potvrzeni}
        onClose={() => setPotvrzeni(false)}
        data-p="potvrzeni"
        aria-labelledby="data-potvrd-nadpis"
        PaperProps={{ "aria-modal": "true", "aria-labelledby": "data-potvrd-nadpis" }}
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
            sx={{ minHeight: "var(--apa-touch)" }}
          >
            Cancel
          </Button>
          <Button
            variant="outlined"
            color="error"
            data-akce="vycistiOpravdu"
            disabled={!rozumim}
            onClick={vycistVse}
            sx={{ minHeight: "var(--apa-touch)" }}
          >
            Erase everything
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
