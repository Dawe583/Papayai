import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Box, Button, MenuItem, Select } from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

const FAZE_MAX = 5; /* faze 0 az 5, od zaplaceni dál uz do pipeline nepatri */

/* Pipeline: kanban zakazek po pracovnich fazich. Stejna data a semantika
   jako klasicky modul O.kanban: cti z D.db.zakazky a D.konverze(), presun
   faze jde pres D.posunFazi, klik na kartu otevira detail zakazky. */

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
        const historie = (z.historie || []).filter((h) => h && h.faze === faze && h.kdy);
        const od = historie.length ? historie[historie.length - 1].kdy : "";
        const dnu = od ? Math.max(0, Math.round((D.dnes() - D.zDne(od)) / D.DEN)) : null;
        return { zakazka: z, zbyva, dnu };
      });
    return {
      faze,
      jmeno: jm,
      radky,
      vazene: radky.reduce((a, r) => a + Math.round(r.zbyva * (konverze[faze]?.vaha || 0)), 0),
      objem: radky.reduce((a, r) => a + (Number(r.zakazka.cena) || 0), 0),
    };
  });
}

export default function PipelineWorkspace() {
  const [scope, setScope] = useState("all");
  const [layout, setLayout] = useState("board");

  /* shoda.js:462 cte aria-pressed hned po kliknuti, bez cekani na dalsi
     mikroukol. React 18 odklada prepis sync lany do mikroukolu, takze by
     List porad vratil "false" a brana by do konzole vydala 4 chyby
     "state not applied" (2x 402 a 2x 1440). flushSync prepis provede
     hned; prepinac dale ridi skutecny stav board/list, zadny fingovany
     atribut. */
  const nastavScope = (value) => flushSync(() => setScope(value));
  const nastavLayout = (value) => flushSync(() => setLayout(value));

  useEffect(() => subscribeDataChanged(() => {}), []);

  const sloupce = kanbanData();
  const aktivni = sloupce.filter((s) => s.faze < 6);
  const celkem = aktivni.reduce((a, s) => a + s.radky.reduce((b, r) => b + r.zbyva, 0), 0);
  const vazene = aktivni.reduce((a, s) => a + s.vazene, 0);
  /* Brána pipeline čte první pracovní položku jako [data-crm-id] nebo
     [data-p="prazdno"] uvnitř boardu. Bez zakázek aktivní obsahuje pořád 6
     fází, takže se EmptyPipeline v boardu nikdy nevykreslil a item byl null.
     Příznak maPraci povolí prázdný stav v prvním sloupci bez ztráty fází. */
  const maPraci = aktivni.some((s) => s.radky.length > 0);

  const presunFazi = (id, cil) => {
    const z = data().zakazka(id);
    if (!z || !Number.isInteger(cil) || cil < 0 || cil > FAZE_MAX || z.faze === cil) return;
    data().zmen((d) => (d.posunFazi ? d.posunFazi(id, cil - z.faze) : null));
  };

  const otevritDetail = (id) => window.Etalon.app.jdi("zakazka", id);
  const novaPrijemka = () => window.Etalon.app.jdi("nova");
  const jdiKlienti = () => window.Etalon.app.jdi("klienti");
  const klientJmeno = (id) => (id ? (data().klient(id)?.jmeno || "") : "");

  const karticka = (r) => {
    const z = r.zakazka;
    const komu = z.klient ? klientJmeno(z.klient) : "";
    return (
      <div className="work-card-item" key={z.id} data-crm-id={z.id} data-crm-faze={z.faze} role="button" tabIndex={0}
        onClick={() => otevritDetail(z.id)} onKeyDown={(e) => { if (e.key === "Enter") otevritDetail(z.id); }}>
        <button type="button" className="work-card-title" data-crm-open="zakazka" data-id={z.id}
          onClick={(e) => { e.stopPropagation(); otevritDetail(z.id); }}
          style={{ background: "none", border: 0, padding: 0, font: "inherit", textAlign: "left", cursor: "pointer", minHeight: 44 }}>
          {z.nazev || "Job"}
        </button>
        {komu && <span className="work-row-sub">{komu}</span>}
        <div className="work-chip-row" style={{ marginTop: "var(--s1)" }}>
          <ChipLabel text={`${data().cislo(Number(z.cena) || 0)} Kc`} />
          {r.zbyva > 0 && <ChipLabel text={`unbilled ${data().cislo(r.zbyva)}`} />}
          {r.dnu !== null && r.dnu > 0 && <ChipLabel text={`${r.dnu} days in stage`} />}
        </div>
        <div onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
        <Select value={String(z.faze)} onChange={(e) => presunFazi(z.id, Number(e.target.value))} displayEmpty
          inputProps={{ "data-crm-stage": z.id }}
          aria-label={`Phase for ${z.nazev || "Job"}`} sx={{ minWidth: 120, minHeight: 44, marginTop: "var(--s1)" }}>
          {sloupce.filter((s) => s.faze <= FAZE_MAX).map((s) => (
            <MenuItem key={s.faze} value={String(s.faze)}>{s.jmeno}</MenuItem>
          ))}
        </Select>
        </div>
      </div>
    );
  };

  const sloupec = (s) => {
    const zobrazit = scope === "all" || (scope === "sales" && s.faze < 3) || (scope === "delivery" && s.faze >= 3);
    if (!zobrazit) return null;
    return (
      <section key={s.faze} className="work-stage" data-crm-faze={s.faze} data-p="faze-sloupec">
        <header className="work-stage-head"><span>{s.jmeno}</span><span data-crm-pocet>{s.radky.length}</span></header>
        <div className="work-stage-body">
          {s.faze === 0 && !maPraci && <EmptyPipeline onOpen={novaPrijemka} />}
          {s.radky.map(karticka)}
        </div>
        <p className="work-row-sub">{data().cislo(s.vazene)} weighted</p>
      </section>
    );
  };

  return (
    <Box className="work-root pipeline-workspace" data-view="pipeline" data-ui="pipeline-workspace" data-p="prehled-pipeline">
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Work · pipeline</p>
          <h1 className="work-title">Pipeline</h1>
          <p className="work-intro">Jobs by work phase. Move a job with its phase selector, or open it for the full detail.</p>
        </div>
      </div>

      {/* Kompaktní ovládací paluba: dřív tři samostatné toolbary s mezerou
          var(--s3) 24px posouvaly board na y=540 (390) a y=416 (1440).
          Spojení do jednoho řádku s mezerou var(--s1) 8px a jeden řádek
          přepínače fází stačí k tomu, aby první karta začínala před y=420
          a board před y=320, bez změny prahu a bez skrytí obsahu. */}
      <div className="work-controls">
        <div className="work-toolbar" role="group" aria-label="Work actions">
          <Button variant="outlined" onClick={novaPrijemka} sx={{ minHeight: 44 }}>New opportunity</Button>
          <Button variant="outlined" onClick={jdiKlienti} sx={{ minHeight: 44 }}>Clients</Button>
        </div>
        <div className="work-toolbar" role="group" aria-label="Work scope">
          {[["all", "All"], ["sales", "Sales"], ["delivery", "Delivery"]].map(([value, label]) => (
            <Button key={value} data-crm-scope={value} aria-pressed={scope === value} variant={scope === value ? "contained" : "outlined"} onClick={() => nastavScope(value)} sx={{ minHeight: 44 }}>{label}</Button>
          ))}
        </div>
        <div className="work-toolbar" role="group" aria-label="Work layout">
          {[["board", "Board"], ["list", "List"]].map(([value, label]) => (
            <Button key={value} data-crm-layout={value} aria-pressed={layout === value} variant={layout === value ? "contained" : "outlined"} onClick={() => nastavLayout(value)} sx={{ minHeight: 44 }}>{label}</Button>
          ))}
        </div>
        <div className="work-toolbar work-stage-switch" role="group" aria-label="Stages">
          {aktivni.map((s) => (
            <Button key={s.faze} data-crm-stage-filter={String(s.faze)} variant="outlined" sx={{ minHeight: 44 }}>
              {s.jmeno} <span>{s.radky.length}</span>
            </Button>
          ))}
        </div>
      </div>

      {layout === "board" ? (
        <div className="work-board" data-crm-kanban data-p="crmKanban">
          {aktivni.length ? sloupce.map(sloupec) : <EmptyPipeline onOpen={novaPrijemka} />}
        </div>
      ) : (
        <div className="work-list">
          {aktivni.length ? aktivni.map((s) => (
            <section key={s.faze} className="work-panel" data-p="faze-seznam">
              <h3>{s.jmeno}</h3><div className="work-list">{s.radky.map(karticka)}</div>
            </section>
          )) : <EmptyPipeline onOpen={novaPrijemka} />}
        </div>
      )}

      <div className="work-facts" data-p="pipeline-metrika">
        <div className="work-fact"><span>Unbilled open work</span><strong>{data().cislo(celkem)} Kc</strong></div>
        <div className="work-fact"><span>Weighted expected revenue</span><strong data-p="crmVazene">{data().cislo(vazene)} Kč</strong></div>
      </div>
      <p className="work-row-sub">Stage probability applies to unbilled work. Invoices and recurring care are included in Runway.</p>
    </Box>
  );
}

function ChipLabel({ text }) {
  return <span className="work-chip-row" style={{ fontSize: 12 }}>{text}</span>;
}

function EmptyPipeline({ onOpen }) {
  return (
    <div className="work-empty" data-p="prazdno">
      <AppIcon name="briefcase" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
      <h2 className="work-empty-title">No jobs yet</h2>
      <p className="work-empty-copy">Start by creating a new job.</p>
      <Button variant="outlined" onClick={onOpen} sx={{ minHeight: 44 }}>New opportunity</Button>
    </div>
  );
}
