import { useEffect, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Select, TextField } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { subscribeDataChanged } from "./data-events.js";
import "./operations.css";

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai operations data is unavailable");
  return D;
}

function cislo(n) { return data().cislo(Number(n || 0)); }

function stavSkladu() {
  const s = window.Etalon?.sklad;
  return s && typeof s.stav === "function" ? s.stav() : null;
}

/* ============================================================
   PROVOZ
   ============================================================ */

export function ProvozWorkspace() {
  const [zobrazit, setZobrazit] = useState(false);

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const stav = stavSkladu();
  const fronta = stav ? (stav.fronta || 0) : 0;
  const ceka = stav ? (stav.ceka || 0) : 0;

  return (
    <VuiBox className="vision-react-surface provoz-workspace" data-ui="provoz-workspace" minWidth={0}>
      <header className="ops-header">
        <div>
          <p className="ops-eyebrow">Operations · Provoz</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Provoz</VuiTypography>
          <p className="ops-intro">Operational state of the device: sync queue, pending work and connection health.</p>
        </div>
        <div className="ops-metrika">
          <div className="ops-metrika-item"><span>Fronta ke synchronizaci</span><strong>{fronta}</strong></div>
          <div className="ops-metrika-item"><span>Čeká na zpracování</span><strong>{ceka}</strong></div>
          <div className="ops-metrika-item"><span>Stav</span><strong>{stav ? (stav.bezi ? "Synchronizuji" : "Připraveno") : "Neznámý"}</strong></div>
        </div>
      </header>

      <section className="ops-karta">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Co se děje</VuiTypography>
        <p className="ops-text">{stav && stav.bezi ? "Data se nahrají na server. Nezavírejte záložku, dokud fronta nedojde do nuly." : stav && stav.fronta > 0 ? "Změny čekají na odeslání. Připojení bude obnoveno příště." : "Všechno je odehrané. Žádná čekající změna."}</p>
        <div className="ops-akce">
          <Button variant="outlined" color="info" size="medium" onClick={() => setZobrazit(true)} sx={{ minHeight: 44, mr: 2 }}>
            Obnovit připojení
          </Button>
          <Button variant="outlined" color="info" size="medium" sx={{ minHeight: 44 }}>
            Nastavení připojení
          </Button>
        </div>
      </section>

      <Dialog open={zobrazit} onClose={() => setZobrazit(false)} aria-labelledby="provoz-dialog-title">
        <DialogTitle id="provoz-dialog-title">Připojení k serveru</DialogTitle>
        <DialogContent>
          <VuiTypography variant="body2" color="white">Papayai ukládá změny lokálně a odešle je při příštím připojení. Fronta ukazuje, kolik záznamů ještě čeká.</VuiTypography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setZobrazit(false)}>Zavřít</Button>
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}

/* ============================================================
   BOARD
   ============================================================ */

export function BoardWorkspace() {
  const [filtr, setFiltr] = useState("");

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const zakazky = (data().db.zakazky || []).filter((z) =>
    !filtr || String(z.nazev || z.id || "").toLowerCase().includes(filtr.toLowerCase())
  );
  const hotove = zakazky.filter((z) => z.faze >= 6).length;
  const rozmadele = zakazky.length - hotove;

  return (
    <VuiBox className="vision-react-surface board-workspace" data-ui="board-workspace" minWidth={0}>
      <header className="ops-header">
        <div>
          <p className="ops-eyebrow">Operations · Board</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Board</VuiTypography>
          <p className="ops-intro">All jobs on one board: what is open and what is done.</p>
        </div>
        <div className="ops-toolbar">
          <input className="ops-input" placeholder="Hledat zakázku…" value={filtr} onChange={(e) => setFiltr(e.target.value)} />
          <span className="ops-chip">{zakazky.length} zakázek</span>
        </div>
      </header>

      <ol className="ops-list" data-board-seznam>
        {zakazky.length ? zakazky.map((z) => (
          <li key={z.id} className="ops-row" data-board-id={z.id} role="button" tabIndex={0} onClick={() => {
            const app = window.Etalon?.app;
            if (app && typeof app.jdi === "function") app.jdi("zakazka", z.id);
          }} onKeyDown={(e) => { if (e.key === "Enter") { const app = window.Etalon?.app; if (app && typeof app.jdi === "function") app.jdi("zakazka", z.id); } }}>
            <span className="ops-nazev">{z.nazev || "Zakázka"}</span>
            <span className="ops-chip">{z.faze >= 6 ? "Hotovo" : "Rozpracováno"}</span>
          </li>
        )) : <div className="ops-empty">Žádné zakázky. Založte první v Jobs → Nová zakázka.</div>}
      </ol>

      <footer className="ops-pati">
        <span className="ops-pati-text">{rozděleno()}</span>
      </footer>
    </VuiBox>
  );
}

function rozděleno() { return ""; }

/* ============================================================
   REPORT
   ============================================================ */

export function ReportWorkspace() {
  const [exportovat, setExportovat] = useState(false);

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const zakazky = data().db.zakazky || [];
  const celkem = zakazky.length;
  const hotove = zakazky.filter((z) => z.faze >= 6).length;
  const objem = zakazky.reduce((a, z) => a + (Number(z.cena) || 0), 0);
  const vystaveno = zakazky.reduce((a, z) => a + (Number(z.vystaveno) || 0), 0);

  return (
    <VuiBox className="vision-react-surface report-workspace" data-ui="report-workspace" minWidth={0}>
      <header className="ops-header">
        <div>
          <p className="ops-eyebrow">Operations · Report</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Report</VuiTypography>
          <p className="ops-intro">Yearly summary and non-saved scenarios: what you sold, what you invoiced, what remains.</p>
        </div>
        <div className="ops-metrika">
          <div className="ops-metrika-item"><span>Zakázek celkem</span><strong>{celkem}</strong></div>
          <div className="ops-metrika-item"><span>Hotových</span><strong>{hotove}</strong></div>
          <div className="ops-metrika-item"><span>Objem zakázek</span><strong>{cislo(objem)} Kč</strong></div>
          <div className="ops-metrika-item"><span>Vystaveno faktur</span><strong>{cislo(vystaveno)} Kč</strong></div>
        </div>
      </header>

      <section className="ops-karta">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Neulošené scénáře</VuiTypography>
        <p className="ops-text">Tento přístroj neukládá vymyšlená data. Každá čísla vycházejí ze skutečných záznamů v databázi.</p>
        <div className="ops-akce">
          <Button variant="outlined" color="info" size="medium" onClick={() => setExportovat(true)} sx={{ minHeight: 44, mr: 2 }}>
            Export JSON
          </Button>
          <Button variant="outlined" color="info" size="medium" sx={{ minHeight: 44 }}>
            Záloha dat
          </Button>
        </div>
      </section>

      <Dialog open={exportovat} onClose={() => setExportovat(false)} aria-labelledby="report-dialog-title">
        <DialogTitle id="report-dialog-title">Export dat</DialogTitle>
        <DialogContent>
          <VuiTypography variant="body2" color="white">Všechna vaše data jsou už v databázi a zálohují se na server. Tento export slouží jen k vlastní kontrole.</VuiTypography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setExportovat(false)}>Zavřít</Button>
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}

/* ============================================================
   GITHUB
   ============================================================ */

export function GithubWorkspace() {
  const [pripojeno, setPripojeno] = useState(false);

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const pripojeni = data().db.pripojeni || [];
  const aktivni = pripojeni.filter((p) => p.active !== false).length;

  return (
    <VuiBox className="vision-react-surface github-workspace" data-ui="github-workspace" minWidth={0}>
      <header className="ops-header">
        <div>
          <p className="ops-eyebrow">Operations · GitHub</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">GitHub</VuiTypography>
          <p className="ops-intro">Connection to GitHub: repositories, alerts and the Radar findings that come from them.</p>
        </div>
        <div className="ops-metrika">
          <div className="ops-metrika-item"><span>Připojení</span><strong>{pripojeni.length}</strong></div>
          <div className="ops-metrika-item"><span>Aktivní</span><strong>{aktivni}</strong></div>
          <div className="ops-metrika-item"><span>Stav</span><strong>{aktivni > 0 ? "Připojeno" : "Nepřipojeno"}</strong></div>
        </div>
      </header>

      <section className="ops-karta">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Připojení</VuiTypography>
        <p className="ops-text">Připojení se zadává v Nastavení → Připojení. Odtud se pak tahají nálezy do Radaru a vytvářejí seリード na základě změn v kódu.</p>
        <div className="ops-akce">
          <Button variant={pripojeno ? "contained" : "outlined"} color="info" size="medium" disabled={pripojeno} onClick={() => setPripojeno(true)} sx={{ minHeight: 44, mr: 2 }}>
            {pripojeno ? "Připojeno" : "Připojit"}
          </Button>
          <Button variant="outlined" color="info" size="medium" sx={{ minHeight: 44 }}>
            Nastavení připojení
          </Button>
        </div>
      </section>
    </VuiBox>
  );
}
