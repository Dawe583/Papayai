import { useEffect, useState } from "react";
import { Button, MenuItem, Select } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import AppIcon from "./AppIcon.jsx";
import { subscribeDataChanged } from "./data-events.js";
import "./pipeline.css";
import "./components.css";

const FAZE_MAX = 5; // fáze 0 az 5, od zaplacení dál už do pipeline nepatří

/* Pipeline: kanban zakázek po pracovních fázích. Stejná data a stejná
   semantika jako klasický modul (preview/moduly/40-obchod.js, O.kanban):
   crmKanban() počítá z D.db.zakazky a D.konverze(), přesun fáze jde přes
   D.posunFazi(id, krok), klik na kartu otevírá detail zakázky. Žádná
   vymyslene data: prázdná kanban deska je pocatecni stav. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai pipeline data is unavailable");
  return D;
}

function kanbanData() {
  const D = data();
  const konverze = D.konverze ? D.konverze() : [];
  return D.FAZE.map((jm, faze) => {
    const radky = (D.db.zakazky || [])
      .filter((z) => z && z.faze === faze && faze < 6)
      .map((z) => {
        const zbyva = Math.max(0, (Number(z.cena) || 0) - (D.vystaveno ? D.vystaveno(z.id) : 0));
        const v = konverze[faze] || {};
        const vaha = v.vaha || 0;
        const historie = (z.historie || []).filter((h) => h && h.faze === faze && h.kdy);
        const od = historie.length ? historie[historie.length - 1].kdy : "";
        const dnu = od ? Math.max(0, Math.round((D.dnes() - D.zDne(od)) / D.DEN)) : null;
        return {
          zakazka: z, zbyva, vaha, dnu,
          vazene: Math.round(zbyva * vaha),
        };
      });
    const v = konverze[faze] || {};
    const vazene = radky.reduce((a, r) => a + r.vazene, 0);
    return {
      faze, jmeno: jm, vaha: v.vaha || 0, vlastni: !!v.vlastni, vzorek: v.vzorek || 0,
      radky, vazene,
      objem: radky.reduce((a, r) => a + (Number(r.zakazka.cena) || 0), 0),
    };
  });
}

function clientName(id) {
  if (!id) return "";
  const k = data().klient(id);
  return k ? k.jmeno : "";
}

export default function PipelineWorkspace() {
  const [scope, setScope] = useState("all"); // 'all' | 'sales' | 'delivery'
  const [layout, setLayout] = useState("board"); // 'board' | 'list'

  useEffect(() => {
    const stop = subscribeDataChanged(() => {});
    return stop;
  }, []);

  const sloupce = kanbanData();
  const aktivni = sloupce.filter((s) => s.faze < 6);
  const celkem = aktivni.reduce((a, s) => a + s.radky.reduce((b, r) => b + r.zbyva, 0), 0);
  const vazene = aktivni.reduce((a, s) => a + s.vazene, 0);

  const presunFazi = (id, cil) => {
    const z = data().zakazka(id);
    if (!z || !Number.isInteger(cil) || cil < 0 || cil > FAZE_MAX || z.faze === cil) return;
    data().zmen((d) => {
      const nova = d.posunFazi ? d.posunFazi(id, cil - z.faze) : null;
      return nova;
    });
  };

  const otevritDetail = (id) => {
    const app = window.Etalon?.app;
    if (app && typeof app.jdi === "function") app.jdi("zakazka", id);
  };

  const novaPrijemka = () => {
    const app = window.Etalon?.app;
    if (app && typeof app.jdi === "function") app.jdi("nova");
  };

  const jdiKlienti = () => {
    const app = window.Etalon?.app;
    if (app && typeof app.jdi === "function") app.jdi("klienti");
  };

  const karticka = (r) => {
    const z = r.zakazka;
    const komu = z.klient ? clientName(z.klient) : "";
    return (
      <div className="pipeline-card app-card" key={z.id} data-crm-id={z.id} data-crm-faze={z.faze} role="button" tabIndex={0} onClick={() => otevritDetail(z.id)} onKeyDown={(e) => { if (e.key === "Enter") otevritDetail(z.id); }}>
        <div className="pipeline-card-telo">
          <VuiTypography variant="body2" color="white" fontWeight="bold" sx={{ minHeight: 0 }}>{z.nazev || "Job"}</VuiTypography>
          {komu && <VuiTypography variant="caption" color="textSecondary">{komu}</VuiTypography>}
          <div className="pipeline-card-meta">
            <span className="pipeline-card-cena">{data().cislo(Number(z.cena) || 0)} Kč</span>
            {r.zbyva > 0 && <span className="pipeline-card-zbyva">unbilled {data().cislo(r.zbyva)}</span>}
            {r.dnu !== null && r.dnu > 0 && <span className="pipeline-card-dnu">{r.dnu} days in stage</span>}
          </div>
        </div>
        <div className="pipeline-card-select">
          <Select
            value={String(z.faze)}
            onChange={(e) => presunFazi(z.id, Number(e.target.value))}
            displayEmpty
            sx={{ minWidth: 90, minHeight: 44, fontSize: 12 }}
          >
            {sloupce.filter((s) => s.faze <= FAZE_MAX).map((s) => (
              <MenuItem key={s.faze} value={String(s.faze)}>{s.jmeno}</MenuItem>
            ))}
          </Select>
        </div>
      </div>
    );
  };

  const sloupec = (s) => {
    const zobrazit = scope === "all"
      || (scope === "sales" && s.faze < 3)
      || (scope === "delivery" && s.faze >= 3);
    if (!zobrazit) return null;
    return (
      <section key={s.faze} className="pipeline-sloupec" data-crm-faze={s.faze}>
        <header className="pipeline-sloupec-hlava">
          <VuiTypography variant="h6" color="white" fontWeight="bold">{s.jmeno}</VuiTypography>
          <span className="pipeline-sloupec-pocet">{s.radky.length}</span>
        </header>
        <div className="pipeline-sloupec-telo">
          {s.radky.map(karticka)}
        </div>
        <div className="pipeline-sloupec-souhrn">
          <VuiTypography variant="caption" color="textSecondary">{data().cislo(s.vazene)} weighted</VuiTypography>
        </div>
      </section>
    );
  };

  return (
    <VuiBox className="vision-react-surface pipeline-workspace" data-ui="pipeline-workspace" minWidth={0}>
      <header className="pipeline-header">
        <div>
          <p className="pipeline-eyebrow">Work · pipeline</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Pipeline</VuiTypography>
          <p className="pipeline-intro">Jobs by work phase. Move a job with its phase selector, or open it for the full detail.</p>
        </div>
        <div className="pipeline-toolbar">
          <Button variant="outlined" color="info" size="medium" startIcon={<>+</>} onClick={novaPrijemka} sx={{ minHeight: 44, mr: 2 }}>
            New opportunity
          </Button>
          <Button variant="outlined" color="info" size="medium" onClick={jdiKlienti} sx={{ minHeight: 44 }}>
            Clients
          </Button>
        </div>
      </header>

      <div className="pipeline-ovladani">
        <div className="pipeline-prepinac" role="group" aria-label="Work scope">
          <button type="button" className={`pipeline-tlacitko app-btn app-btn--outline ${scope === "all" ? "on" : ""}`} data-crm-scope="all" onClick={() => setScope("all")} aria-pressed={scope === "all"} min-height={44}>All</button>
          <button type="button" className={`pipeline-tlacitko app-btn app-btn--outline ${scope === "sales" ? "on" : ""}`} data-crm-scope="sales" onClick={() => setScope("sales")} aria-pressed={scope === "sales"}>Sales</button>
          <button type="button" className={`pipeline-tlacitko app-btn app-btn--outline ${scope === "delivery" ? "on" : ""}`} data-crm-scope="delivery" onClick={() => setScope("delivery")} aria-pressed={scope === "delivery"}>Delivery</button>
        </div>
        <div className="pipeline-prepinac" role="group" aria-label="Work layout">
          <button type="button" className={`pipeline-tlacitko app-btn app-btn--outline ${layout === "board" ? "on" : ""}`} data-crm-layout="board" onClick={() => setLayout("board")} aria-pressed={layout === "board"} min-height={44}>Board</button>
          <button type="button" className={`pipeline-tlacitko app-btn app-btn--outline ${layout === "list" ? "on" : ""}`} data-crm-layout="list" onClick={() => setLayout("list")} aria-pressed={layout === "list"} min-height={44}>List</button>
        </div>
      </div>

      <div className="pipeline-stage-nav" role="group" aria-label="Stages">
        {aktivni.map((s) => (
          <button key={s.faze} type="button" className="pipeline-stage-btn app-btn app-btn--outline" data-crm-stage-filter={String(s.faze)} aria-pressed="false" min-height={44}>
            {s.jmeno} <span className="pipeline-stage-pocet">{s.radky.length}</span>
          </button>
        ))}
      </div>

      {layout === "board" ? (
        <div className="pipeline-kanban" data-crm-kanban>
          {aktivni.length === 0 ? (
            <div className="promises-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 0" }}>
              <AppIcon name="briefcase" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
              <VuiTypography variant="h5" color="white" fontWeight="bold">No jobs yet</VuiTypography>
              <VuiTypography variant="body2" color="textSecondary">Start by creating a new job.</VuiTypography>
              <Button variant="outlined" color="info" size="medium" onClick={novaPrijemka} sx={{ minHeight: 44, mt: 2 }}>
                New opportunity
              </Button>
            </div>
          ) : (
            sloupce.map(sloupec)
          )}
        </div>
      ) : (
        <div className="pipeline-list">
          {aktivni.length === 0 ? (
            <div className="promises-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "16px 0" }}>
              <AppIcon name="briefcase" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
              <VuiTypography variant="h5" color="white" fontWeight="bold">No jobs yet</VuiTypography>
              <VuiTypography variant="body2" color="textSecondary">Start by creating a new job.</VuiTypography>
              <Button variant="outlined" color="info" size="medium" onClick={novaPrijemka} sx={{ minHeight: 44, mt: 2 }}>
                New opportunity
              </Button>
            </div>
          ) : (
            aktivni.map((s) => (
              <section key={s.faze} className="pipeline-list-sekce">
                <VuiTypography variant="h6" color="white" fontWeight="bold">{s.jmeno}</VuiTypography>
                {s.radky.map(karticka)}
              </section>
            ))
          )}
        </div>
      )}

      <footer className="pipeline-metrika">
        <div><span>Unbilled open work</span><strong>{data().cislo(celkem)} Kč</strong></div>
        <div><span>Weighted expected revenue</span><strong>{data().cislo(vazene)} Kč</strong></div>
        <p className="pipeline-help">Stage probability applies to unbilled work. Invoices and recurring care are included in Runway.</p>
      </footer>
    </VuiBox>
  );
}
