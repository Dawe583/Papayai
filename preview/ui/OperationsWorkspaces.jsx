import { useEffect, useState } from "react";
import { Button, MenuItem, Select, TextField } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import AppIcon from "./AppIcon.jsx";
import Sheet from "./Sheet.jsx";
import "./operations.css";
import "./components.css";
import { subscribeDataChanged } from "./data-events.js";

/* AppIcon jmena pro tuto obrazovku. Vsechny jsou v preview/ikony.js
   (CESTY mapa) a AppIcon je vykresli. Žádné react-icons se nepouzivaji. */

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
   PROVOZ - metriky synchronizace (fronta, ceka, stav)
   Stav cipy vzdy ma textovy popisek vedle barvy (barva sama nenese
   vyznam). Cipy jsou app-chip, radky 44 body, hover na tlacitkach.
   ============================================================ */

export function ProvozWorkspace() {
  const [zobrazit, setZobrazit] = useState(false);

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const stav = stavSkladu();
  const fronta = stav ? (stav.fronta || 0) : 0;
  const ceka = stav ? (stav.ceka || 0) : 0;
  const synchronizovano = stav && stav.bezi;

  return (
    <VuiBox className="vision-react-surface provoz-workspace" data-ui="provoz-workspace" minWidth={0}>
      <header className="ops-header">
        <div>
          <p className="ops-eyebrow">Operations · Provoz</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Provoz</VuiTypography>
          <p className="ops-intro">Stav synchronizace zariadeni: fronta zmen, cekajici prace a pripojeni k serveru.</p>
        </div>
      </header>

      <section className="ops-karta app-card">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Metriky provozu</VuiTypography>

        <div className="app-metrika">
          <div className="app-metrika-item">
            <span>Fronta zmen</span>
            <strong>{cislo(fronta)}</strong>
          </div>
          <div className="app-metrika-item">
            <span>Cekajici prace</span>
            <strong>{cislo(ceka)}</strong>
          </div>
          <div className="app-metrika-item">
            <span>Stav</span>
            <span className={`app-chip ${synchronizovano ? "app-chip--success" : ""}`}>
              {synchronizovano ? "Synchronizováno" : "Neaktivní"}
            </span>
          </div>
        </div>

        <VuiTypography variant="body2" color="white" style={{ marginTop: 20 }}>
          {stav && stav.bezi ? "Data se nahravaji na server. Nezavirejte zalozku, dokud fronta nedojde do nuly." :
            stav && stav.fronta > 0 ? "Zmeny cekaji na odeslani. Pripojeni bude obnoveno priste." :
            "Vsechno je odehrane. Zadna cekajici zmena."}
        </VuiTypography>

        <div className="ops-akce">
          <button className="app-btn app-btn--outline" type="button" onClick={() => setZobrazit(true)} minHeight={44}>
            Obnovit pripojeni
          </button>
          <button className="app-btn app-btn--outline" type="button" minHeight={44}>
            Nastaveni pripojeni
          </button>
        </div>
      </section>

      {zobrazit && (
        <Sheet
          otevreny={zobrazit}
          nadpis="Pripojeni k serveru"
          naZavrit={() => setZobrazit(false)}
        >
          <VuiTypography variant="body2" color="white">Papayai uklada zmeny lokalne a odesle je pri pristim pripojeni. Fronta ukazuje, kolik zaznamu jeste ceka.</VuiTypography>
          <div className="app-sheet-akce">
            <Button onClick={() => setZobrazit(false)}>Zavrit</Button>
          </div>
        </Sheet>
      )}
    </VuiBox>
  );
}

/* ============================================================
   BOARD - seznam zakazek jako app-list s app-list-item (44px)
   Kliknuti na radek otevre detail zakazky (jdi("zakazka", id)).
   ============================================================ */

export function BoardWorkspace() {
  const [filtr, setFiltr] = useState("");

  useEffect(() => { const stop = subscribeDataChanged(() => {}); return stop; }, []);

  const zakazky = (data().db.zakazky || []).filter((z) =>
    !filtr || String(z.nazev || z.id || "").toLowerCase().includes(filtr.toLowerCase())
  );
  const hotove = zakazky.filter((z) => z.faze >= 6).length;

  return (
    <VuiBox className="vision-react-surface board-workspace" data-ui="board-workspace" minWidth={0}>
      <header className="ops-header">
        <div>
          <p className="ops-eyebrow">Operations · Board</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Board</VuiTypography>
          <p className="ops-intro">Vsechny zakazky na jedne desce: co je rozdelane a co je hotove.</p>
        </div>
        <div className="ops-toolbar">
          <input className="ops-input app-input" placeholder="Hledat zakazku…" value={filtr} onChange={(e) => setFiltr(e.target.value)} />
          <span className="app-chip">{zakazky.length} zakazek</span>
        </div>
      </header>

      <section className="ops-karta app-card">
        <ol className="app-list" data-board-seznam>
          {zakazky.length ? zakazky.map((z) => (
            <li key={z.id} className="app-list-item" data-board-id={z.id} role="button" tabIndex={0}
              onClick={() => { const app = window.Etalon?.app; if (app && typeof app.jdi === "function") app.jdi("zakazka", z.id); }}
              onKeyDown={(e) => { if (e.key === "Enter") { const app = window.Etalon?.app; if (app && typeof app.jdi === "function") app.jdi("zakazka", z.id); } }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <AppIcon name="briefcase" size={18} barva="var(--neu-ink-2)" />
                <span className="ops-nazev" style={{ minWidth: 0, flex: 1 }}>{z.nazev || "Zakazka"}</span>
              </div>
              <span className={`app-chip ${z.faze >= 6 ? "app-chip--success" : ""}`}>
                {z.faze >= 6 ? "Hotovo" : "Rozpracovano"}
              </span>
            </li>
          )) : (
            <div className="app-empty-state">
              <AppIcon name="briefcase" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
              <span className="app-empty-title">Zadne zakazky</span>
              <p className="app-empty-body">Neni zalozena zadna zakazka. Vytvorte prvni v Jobs → Nova zakazka.</p>
              <div className="app-empty-actions">
                <button className="app-btn app-btn--primary" type="button">Nova zakazka</button>
              </div>
            </div>
          )}
        </ol>

        <footer className="ops-pati">
          <span className="ops-pati-text">{zakazky.length} zakazek celkem, {hotove} hotovych</span>
        </footer>
      </section>
    </VuiBox>
  );
}

/* ============================================================
   REPORT - metriky (zakazek celkem, hotovych, objem, vystaveno)
   V podobe app-metrika: popisek vedle cisla, barva nikdy sama nenese
   vyznam. Prázdny stav kdyz nejsou zadne zaznamy.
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
          <p className="ops-intro">Prehled zakazek: celkovy pocet, hotove, objem a vystavene faktury.</p>
        </div>
      </header>

      <section className="ops-karta app-card">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Metriky reportu</VuiTypography>

        <div className="app-metrika">
          <div className="app-metrika-item">
            <span>Zakazek celkem</span>
            <strong>{cislo(celkem)}</strong>
          </div>
          <div className="app-metrika-item">
            <span>Hotovych</span>
            <strong>{cislo(hotove)}</strong>
          </div>
          <div className="app-metrika-item">
            <span>Objem zakazek</span>
            <strong>{cislo(objem)} Kč</strong>
          </div>
          <div className="app-metrika-item">
            <span>Vystaveno faktur</span>
            <strong>{cislo(vystaveno)} Kč</strong>
          </div>
        </div>

        {celkem === 0 && (
          <div className="app-empty-state" style={{ marginTop: 24 }}>
            <AppIcon name="file-text" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <span className="app-empty-title">Zadna data k zobrazeni</span>
            <p className="app-empty-body">Tento pristroj neuklada vymyslena data. Kazda cisla vychazeji ze skutecnych zaznamu v databazi.</p>
          </div>
        )}
      </section>

      <section className="ops-karta app-card">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Neulozene scenare</VuiTypography>
        <VuiTypography variant="body2" color="white" style={{ marginTop: 8 }}>
          Vsechna vase data jsou jiz v databazi a zalohuji se na server. Tento export slouzi jen k vlastni kontrole.
        </VuiTypography>
        <div className="ops-akce">
          <button className="app-btn app-btn--outline" type="button" onClick={() => setExportovat(true)} minHeight={44}>
            Export JSON
          </button>
          <button className="app-btn app-btn--outline" type="button" minHeight={44}>
            Zaloha dat
          </button>
        </div>
      </section>

      {exportovat && (
        <Sheet
          otevreny={exportovat}
          nadpis="Export dat"
          naZavrit={() => setExportovat(false)}
        >
          <VuiTypography variant="body2" color="white">Vsechna vase data jsou jiz v databazi a zalohuji se na server. Tento export slouzi jen k vlastni kontrole.</VuiTypography>
          <div className="app-sheet-akce">
            <Button onClick={() => setExportovat(false)}>Zavrit</Button>
          </div>
        </Sheet>
      )}
    </VuiBox>
  );
}

/* ============================================================
   GITHUB - pripojeni jako metriky + tlacitko "Pripojit"
   Primarni akce (app-btn--primary). Cipy maji vzdy textovy popisek.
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
          <p className="ops-intro">Pripojeni k GitHubu: repositare, upozorneni a nalese Radar, ktere z nich plynou.</p>
        </div>
        <div className="app-metrika">
          <div className="app-metrika-item">
            <span>Pripojeni</span>
            <strong>{cislo(pripojeni.length)}</strong>
          </div>
          <div className="app-metrika-item">
            <span>Aktivni</span>
            <strong>{cislo(aktivni)}</strong>
          </div>
          <div className="app-metrika-item">
            <span>Stav</span>
            <span className={`app-chip ${aktivni > 0 ? "app-chip--success" : ""}`}>
              {aktivni > 0 ? "Pripojeno" : "Nepripojeno"}
            </span>
          </div>
        </div>
      </header>

      <section className="ops-karta app-card">
        <VuiTypography variant="h6" color="white" fontWeight="bold">Pripojeni</VuiTypography>
        <VuiTypography variant="body2" color="white" style={{ marginTop: 8 }}>
          Pripojeni se zadava v Nastaveni → Pripojeni. Odtud se pak tahaji nalese do Radaru a vytvari
          se leady na zaklade zmen v kodu.
        </VuiTypography>

        <div className="app-empty-state" style={{ marginTop: 20 }}>
          {pripojeni.length > 0 ? (
            <>
              <span className="app-empty-title">GitHub je pripojeno</span>
              <p className="app-empty-body">Aktivni pripojeni: {aktivni}. Nalese se načítají do Radaru.</p>
            </>
          ) : (
            <>
              <AppIcon name="mail" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
              <span className="app-empty-title">Zadne pripojeni</span>
              <p className="app-empty-body">Neni nastaveno zadne pripojeni k GitHubu.</p>
            </>
          )}
          <div className="app-empty-actions" style={{ marginTop: 16 }}>
            <button className="app-btn app-btn--primary" type="button"
              disabled={pripojeno} onClick={() => setPripojeno(true)} minHeight={44}>
              <AppIcon name="git-branch" size={16} /> {pripojeno ? "Pripojeno" : "Pripojit"}
            </button>
            <button className="app-btn app-btn--outline" type="button" minHeight={44}>
              Nastaveni pripojeni
            </button>
          </div>
        </div>
      </section>
    </VuiBox>
  );
}
