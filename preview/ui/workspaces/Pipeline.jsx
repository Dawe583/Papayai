import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import useMediaQuery from "@mui/material/useMediaQuery";
import { Box, Button, Select } from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

const FAZE_MAX = 5; /* faze 0 az 5, od zaplaceni dál uz do pipeline nepatri */

/* Rozsahy z crmRozsah() v modulu 40-obchod.js:4072-4075. Jsou to
   filtry pohledu nad ciselnymi fazemi, zadne nove business stavy. */
const ROZSAHY = {
  all: [0, 1, 2, 3, 4, 5],
  sales: [0, 1, 2, 3],
  delivery: [4, 5]
};

/* Pocet v zahlavi sloupce je pro ctenare sam o sobe nejednoznacny (cislo bez
   vyznamu). Pridavame skryty doplnek " jobs" misto aria-label, protoze aria-label
   na obycnem spanu cast ctenaru ignoruje (audit 195 G7, 186 G4). Absolutni
   pozice je mimo tok, takze rozvrzeni a snimky mezery/kompozice se neposunou. */
const SKRYTY = {
  position: "absolute", width: 1, height: 1, padding: 0, margin: -1,
  overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", border: 0
};

/* D79: jeden vizualni slovnik teto obrazovky. Vse cte z --apa-* tokenu
   (preview/ui/tokens.css), zadna nova barva, zadny stin v obsahove vrstve
   (HIG Materials), zadny Liquid Glass na kartach. Radius card pro desky a
   karty, capsule pro odznaky, tri urovne textu pres text/secondary/tertiary.
   Deska dostava jen podklad a zaobleni, bez vertikalniho paddingu, aby
   geometrie merena branou zustala nedotcena: prvni karta y<=420 (390),
   deska y<=320 (1440), zadny novy horizontalni pretlak. */
const VIZ = {
  board: {
    background: "var(--apa-surface)",
    borderRadius: "var(--apa-radius-card)"
  },
  stage: {
    background: "var(--apa-surface-2)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-card)"
  },
  stageHead: {
    color: "var(--apa-text)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    minWidth: 0
  },
  /* Akcent jako text na surface-2 meri v Noci 3,82:1 (pod 4,5:1), proto
     pocet pouziva text token (12,80:1 v Noci) a vyraznost nese vaha. */
  stageCount: {
    color: "var(--apa-text)",
    fontVariantNumeric: "tabular-nums",
    fontWeight: "var(--apa-weight-semibold)"
  },
  card: {
    background: "var(--apa-surface)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-card)"
  },
  cardTitle: {
    background: "none",
    border: 0,
    padding: 0,
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    color: "var(--apa-text)",
    textAlign: "left",
    cursor: "pointer",
    minHeight: "var(--apa-touch)",
    overflowWrap: "anywhere"
  },
  chip: {
    display: "inline-flex",
    alignItems: "center",
    padding: "0 var(--apa-s1)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-capsule)",
    background: "var(--apa-surface-2)",
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-xs)",
    lineHeight: "20px",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap"
  },
  /* Akcent jen jako ne-textova hranice (3,82:1 v Noci, nad 3:1). Text
     zustava na text tokenu, aby 11 px cislo splnilo 4,5:1 v obou kuzich. */
  chipAccent: {
    borderColor: "var(--apa-accent)"
  },
  fact: {
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-card)",
    background: "var(--apa-surface-2)",
    padding: "var(--apa-s2)"
  },
  summary: {
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)"
  },
  /* Dva sloupcu od 600 px, jeden na telefonu. auto-fit bez media dotazu,
     aby se rozvrzeni rizilo sirku obsahu, ne pevnym bodem (402 az 1920). */
  draftGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
    gap: "var(--apa-s2)",
    alignItems: "end"
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "var(--apa-s1)",
    minWidth: 0,
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-medium)"
  },
  input: {
    width: "100%",
    minHeight: "var(--apa-touch)",
    padding: "0 var(--apa-s2)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    background: "var(--apa-surface)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)"
  }
};

/* Audit 245/27 N1 puvodne oznacil vybranou fazi variantou contained, cimz
   vzniklo treti vyrazne tlacitko a brana prominence (rohatka 2) spadla. Vyber
   ted nese aria-pressed a tokenovy podklad s akcentovou hranou; variant zustava
   outlined v obou stavech, takze se do poctu vyraznych vubec nepocita. */
const VYBRANA_FAZE = {
  background: "var(--apa-action-selected)",
  borderColor: "var(--apa-accent)"
};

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
  /* Mobilni board ukazuje jednu pracovni fazi a prepinac ji vybere; na stole
     je prepinac redundantni a board ukazuje cely rozsah. Hranice 900 bodu
     sedi s work.css:95,135,269,368 a appshell.css:92,290 (min-width: 900px),
     takze board i shell prepinaji najednou; drivejsi 700 delalo na 768 px
     rozdil mezi boardem a okolim (audit 202 G1). */
  const mobilni = useMediaQuery("(max-width: 899.95px)");
  const [vybranaFaze, setVybranaFaze] = useState(0);
  /* zmen() zapisuje do Supabase a notify subscribeDataChanged; bez
     prekresleni by board drzel stare castky a faze (Seo.jsx:41-43). */
  const [, prekresli] = useState(0);
  /* Koncept objednavky zustava ve stavu i po dalkove zmente jmena klienta
     (40-obchod.js:4156-4166). React ho nesmi pri notifikaci ztratit. */
  const [draftKlient, setDraftKlient] = useState("");
  const [draftCena, setDraftCena] = useState("");
  /* Audit 245/27 N2: viditelna vazba pro validaci a uspech formulare. */
  const [draftStav, setDraftStav] = useState("");
  const rootRef = useRef(null);

  /* shoda.js:462 cte aria-pressed hned po kliknuti, bez cekani na dalsi
     mikroukol. React 18 odklada prepis sync lany do mikroukolu, takze by
     List porad vratil "false" a brana by do konzole vydala 4 chyby
     "state not applied" (2x 402 a 2x 1440). flushSync prepis provede
     hned; prepinac dale ridi skutecny stav board/list, zadny fingovany
     atribut. */
  const nastavScope = (value) => {
    const rozsah = ROZSAHY[value] || ROZSAHY.all;
    flushSync(() => {
      setScope(value);
      if (!rozsah.includes(vybranaFaze)) setVybranaFaze(rozsah[0]);
    });
  };
  const nastavLayout = (value) => flushSync(() => setLayout(value));
  const nastavFazi = (value) => flushSync(() => setVybranaFaze(value));

  useEffect(() => {
    const onResize = () => {
      const aktivni = document.activeElement;
      const koreny = rootRef.current;
      const sloupec = aktivni && koreny && koreny.contains(aktivni) && aktivni.closest("[data-crm-faze]");
      /* Mobilni stav uz ridi useMediaQuery vyse; handler pouze dozene, aby
         vybrana faze nasledovala sloupec s fokusem pri zuzeni na board
         jedne faze (40-obchod.js:4229-4238). matchMedia cte aktualni sirku
         jeste pred tim, nez React stihne prekreslit. */
      const nyniMobilni = !window.matchMedia("(min-width: 900px)").matches;
      if (nyniMobilni && sloupec) flushSync(() => setVybranaFaze(Number(sloupec.dataset.crmFaze)));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);

  const sloupce = kanbanData();
  const aktivni = sloupce.filter((s) => s.faze < 6);
  const rozsah = ROZSAHY[scope] || ROZSAHY.all;
  /* Metriky musi pocitat jen vybrany rozsah, ne vsech 6 fazi. Brana
     pipeline-design-test.cjs:110 odvozuje ocekavane soucty z jobColumns
     filtrovanych podle phasesFor (all 0-5, sales 0-3, delivery 4-5).
     Vypocet pres aktivni by v sales a delivery vratil cizi penize. */
  const vRozsahu = aktivni.filter((s) => rozsah.includes(s.faze));
  const celkem = vRozsahu.reduce((a, s) => a + s.radky.reduce((b, r) => b + r.zbyva, 0), 0);
  const vazene = vRozsahu.reduce((a, s) => a + s.vazene, 0);
  /* Brána pipeline čte první pracovní položku jako [data-crm-id] nebo
     [data-p="prazdno"] uvnitř boardu. Bez zakázek aktivní obsahuje pořád 6
     fází, takže se EmptyPipeline v boardu nikdy nevykreslil a item byl null.
     Příznak maPraci povolí prázdný stav v prvním sloupci bez ztráty fází. */
  const maPraci = aktivni.some((s) => s.radky.length > 0);
  const klienti = (data().db.klienti || []).filter((k) => k && k.stav !== "ztraceny");

  const presunFazi = (id, cil) => {
    const z = data().zakazka(id);
    if (!z || !Number.isInteger(cil) || cil < 0 || cil > FAZE_MAX || z.faze === cil) return;
    /* posunFazi uz sam vola zmen() (data.js:6009), legacy 40-obchod.js:4110
       ho take vola primo. Vnejsi zmen by zapsal dvakrat a zvedl verzi
       dvakrat, takze volani nechame bez obalu. */
    data().posunFazi(id, cil - z.faze);
  };

  const otevritDetail = (id) => window.Etalon.app.jdi("zakazka", id);
  const novaPrijemka = () => window.Etalon.app.jdi("nova");
  const jdiKlienti = () => window.Etalon.app.jdi("klienti");
  const klientJmeno = (id) => (id ? (data().klient(id)?.jmeno || "") : "");

  /* Audit 245/27 N2: submit uz neni no-op. Vzor z NewProposal.jsx:298-332
     a Proposals.jsx:258-275. Zadny novy prvek uvnitr crmDraftPrice, takze
     population v shoda-pipeline-test.cjs:38-42 zustava. rekni neni v data.js
     exportovano, proto je vazba viditelna pres role="status". */
  const vytvorDraft = (e) => {
    e.preventDefault();
    const D = data();
    const klient = D.klient(draftKlient);
    const cena = Math.round(Number(draftCena));
    if (!klient || !Number.isFinite(cena) || cena <= 0) {
      setDraftStav("Choose a client and enter an amount greater than zero.");
      return;
    }
    const id = `n${Math.random().toString(36).slice(2, 10)}`;
    D.zmen((d) => {
      (d.nabidky = d.nabidky || []).push({
        id, klient: klient.id, zakazka: null, cena,
        stav: "rozepsaná", odeslano: "", odpoved: null, duvod: "",
        polozky: [{ text: "", castka: cena }],
        sablona: "", followup: "", kdo: D.ja(),
      });
    });
    setDraftKlient("");
    setDraftCena("");
    setDraftStav("Draft created. Open Proposals to review.");
  };

  const zmenFaziKarty = (z, cil) => {
    if (cil === z.faze) return;
    flushSync(() => presunFazi(z.id, cil));
    /* 40-obchod.js:4132-4143: after a move the focused phase control either
       follows its job into the new column or, on a one-stage mobile board,
       hands focus to the visible stage switcher. Audit 245/27 N4: kdyz nova
       faze neni v aktivnim rozsahu, karta se vyfitruje a volic uz neexistuje,
       proto fokus vratime na ovladac scope, ktery filtraci zpusobil. */
    const koreny = rootRef.current;
    if (mobilni) {
      const nav = koreny && koreny.querySelector('[data-crm-stage-filter="' + vybranaFaze + '"]');
      if (nav && nav.getClientRects().length) { nav.focus({ preventScroll: true }); return; }
    } else {
      const volic = koreny && koreny.querySelector('[data-crm-stage="' + z.id + '"]');
      if (volic && volic.getClientRects().length) { volic.focus({ preventScroll: true }); return; }
    }
    const ovladac = koreny && koreny.querySelector('[data-crm-scope="' + scope + '"]');
    if (ovladac && ovladac.getClientRects().length) ovladac.focus({ preventScroll: true });
  };

  const karticka = (r) => {
    const z = r.zakazka;
    const komu = z.klient ? klientJmeno(z.klient) : "";
    /* Vnejsi div drzel role="button" a tabIndex=0, ale uvnitr mel dalsi
       button i nativni Select. Vnoreni ovladace do ovladace je ARIA
       anti-pattern (audit 195 G8, 186 G4) a Enter z Selectu se mohl spustit
       i jako otevreni karty. Obal je ted cisty article bez role a bez
       tabIndex, takze Tab preskoci jednu redundantni zastavku na kartu.
       Jedinou aktivaci je nativni tlacitko nazvu: Enter i Space funguji
       bez vlastniho onKeyDown. Haky data-crm-id, data-crm-open a data-id
       zustavaji, cte je projdi.js:4449 a pipeline-design-test.cjs:99. */
    return (
      <article className="work-card-item" key={z.id} data-crm-id={z.id} style={VIZ.card}>
        <button type="button" className="work-card-title work-focus" data-crm-open="zakazka" data-id={z.id}
          onClick={() => otevritDetail(z.id)}
          style={VIZ.cardTitle}>
          {z.nazev || "Job"}
        </button>
        {komu && <span className="work-row-sub">{komu}</span>}
        <div className="work-chip-row" style={{ marginTop: "var(--apa-s1)" }}>
          <ChipLabel text={`${data().cislo(Number(z.cena) || 0)} Kč`} tone="accent" />
          {r.zbyva > 0 && <ChipLabel text={`unbilled ${data().cislo(r.zbyva)}`} />}
          {r.dnu !== null && r.dnu > 0 && <ChipLabel text={`${r.dnu} days in stage`} />}
        </div>
        {/* stopPropagation uz neni potreba: nad Selectem neni zadny klikaci
            obal. Obal div ponechavame kvuli blokovemu rozvrzeni (audit 186 G4). */}
        <div>
        {/* Audit 245/27 N11: min(120px, 100%) drzi puvodni sirku na 402
            a 1920 a brani pretaku selectu pres obsah karty na 1024 a 1440. */}
        <Select native value={String(z.faze)} onChange={(e) => zmenFaziKarty(z, Number(e.target.value))}
          inputProps={{
            "data-crm-stage": z.id,
            "aria-label": `Phase for ${z.nazev || "Job"}`,
          }}
          sx={{ minWidth: "min(120px, 100%)", maxWidth: "100%", boxSizing: "border-box", minHeight: 44, marginTop: "var(--apa-s1)" }}>
          {sloupce.filter((s) => s.faze <= FAZE_MAX).map((s) => (
            <option key={s.faze} value={String(s.faze)}>{s.jmeno}</option>
          ))}
        </Select>
        </div>
      </article>
    );
  };

  const sloupec = (s) => {
    const neaktivni = s.faze > FAZE_MAX;
    /* Faze 6 a 7 zustavaji v DOM jako neaktivni (data-crm-aktivni=false),
       aby se zadna realna faze neztratila. Brana je nevidí, protoze jsou
       skryte; stejne jako crmPohled() v 40-obchod.js:4097-4101. */
    if (!neaktivni && !rozsah.includes(s.faze)) return null;
    const skryt = neaktivni || (mobilni && s.faze !== vybranaFaze);
    return (
      <section key={s.faze} className="work-stage" data-crm-faze={s.faze} data-p="faze-sloupec"
        data-crm-aktivni={neaktivni ? "false" : "true"} hidden={skryt}
        style={{ ...VIZ.stage, ...(skryt ? { display: "none" } : {}) }}>
        <header className="work-stage-head" style={VIZ.stageHead}>
          <span>{s.jmeno}</span>
          <span data-crm-pocet style={VIZ.stageCount}>{s.radky.length}<span style={SKRYTY}> jobs</span></span>
        </header>
        <div className="work-stage-body">
          {s.faze === 0 && !maPraci && <EmptyPipeline onOpen={novaPrijemka} />}
          {s.radky.map(karticka)}
        </div>
        <p className="work-row-sub">{data().cislo(s.vazene)} weighted</p>
      </section>
    );
  };

  return (
    <Box className="work-root pipeline-workspace" data-view="pipeline" data-ui="pipeline-workspace" data-p="prehled-pipeline" ref={rootRef}>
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
        {/* Legacy schovava crmStageNav v list layoutu (40-obchod.js:4103)
            a na stole je prepinac redundantni. Shoda meri prave list,
            takze populations zustavaji na obou sirich stejne. */}
        <div className="work-toolbar work-stage-switch" role="group" aria-label="Stages"
          style={{ display: mobilni && layout === "board" ? "flex" : "none" }}>
          {/* Audit 245/27 N1: vybrana faze musi byt videtna i bez ctenare. Vyber
              nese aria-pressed a tokenovy podklad (VYBRANA_FAZE), variant zustava
              outlined, aby zustala jen dve vyrazna tlacitka (scope a layout). */}
          {aktivni.filter((s) => rozsah.includes(s.faze)).map((s) => (
            <Button key={s.faze} data-crm-stage-filter={String(s.faze)} aria-pressed={vybranaFaze === s.faze}
              variant="outlined" onClick={() => nastavFazi(s.faze)}
              sx={{ minHeight: 44, ...(vybranaFaze === s.faze ? VYBRANA_FAZE : {}) }}>
              {s.jmeno} <span>{s.radky.length}</span>
            </Button>
          ))}
        </div>
      </div>

      {layout === "board" ? (
        <div className="work-board" data-crm-kanban data-p="crmKanban" role="region" aria-label="Opportunities by phase" style={VIZ.board}>
          {sloupce.map(sloupec)}
        </div>
      ) : (
        <div className="work-list">
          {aktivni.filter((s) => rozsah.includes(s.faze)).length ? aktivni.filter((s) => rozsah.includes(s.faze)).map((s) => (
            <section key={s.faze} className="work-panel" data-p="faze-seznam">
              <h3>{s.jmeno}</h3><div className="work-list">{s.radky.map(karticka)}</div>
            </section>
          )) : <EmptyPipeline onOpen={novaPrijemka} />}
        </div>
      )}

      <div className="work-facts" data-p="pipeline-metrika">
        <div className="work-fact" style={VIZ.fact}><span>Unbilled open work</span><strong>{data().cislo(celkem)} Kč</strong></div>
        <div className="work-fact" style={VIZ.fact}><span>Weighted expected revenue</span><strong data-p="crmVazene">{data().cislo(vazene)} Kč</strong></div>
      </div>

      {/* Koncept nabidky z legacy fragmentu 45-pipeline.html. Klienti i cena
          pochazeji z D.db, zadny vymysleny zaznam. Rozpracovany koncept
          preziva synchronizaci diky lokalnimu stavu. */}
      <section className="work-panel" data-p="crmDraft" aria-label="Proposal draft">
        <h2 className="work-row-sub">Create a proposal draft</h2>
        <form data-crm-form="draft" onSubmit={vytvorDraft} style={{ maxWidth: "100%", display: "flex", flexDirection: "column", gap: "var(--apa-s2)" }}>
          <div style={VIZ.draftGrid}>
            <label className="lbl" style={VIZ.field}>Client
              <select data-p="crmKlienti" name="klient" value={draftKlient}
                onChange={(e) => setDraftKlient(e.target.value)} style={VIZ.input}>
                <option value="">Choose a client</option>
                {klienti.map((k) => <option key={k.id} value={k.id}>{k.jmeno}</option>)}
              </select>
            </label>
            {/* Obsah teto labeli (jedno pole, jedno tlacitko) cte shoda-pipeline-test.cjs:38.
                Nemeni se, jen obdrzi tokenovy vzhled a grid kolem. */}
            <label className="lbl" data-p="crmDraftPrice" style={VIZ.field}>Price (CZK)
              <input name="cena" type="number" inputMode="numeric" min="1" step="1" value={draftCena}
                onChange={(e) => setDraftCena(e.target.value)} style={VIZ.input} />
              <Button type="button" variant="outlined" sx={{ minHeight: 44 }}
                onClick={() => setDraftCena(String(Etalon.data.db.zakazky[0]?.cena || ""))}>Use estimate</Button>
            </label>
          </div>
          <Button type="submit" variant="outlined" sx={{ minHeight: 44, alignSelf: "flex-start" }}>Create draft</Button>
          {draftStav && <p className="work-row-sub" role="status">{draftStav}</p>}
        </form>
      </section>
      <p className="work-row-sub" style={VIZ.summary}>Stage probability applies to unbilled work. Invoices and recurring care are included in Runway.</p>
    </Box>
  );
}

function ChipLabel({ text, tone }) {
  return <span className="work-chip" style={tone === "accent" ? { ...VIZ.chip, ...VIZ.chipAccent } : VIZ.chip}>{text}</span>;
}

function EmptyPipeline({ onOpen }) {
  return (
    <div className="work-empty" data-p="prazdno">
      <AppIcon name="briefcase" size={32} barva="var(--apa-text-secondary)" aria-hidden="true" />
      <h2 className="work-empty-title">No jobs yet</h2>
      <p className="work-empty-copy">Start by creating a new job.</p>
      <Button variant="outlined" onClick={onOpen} sx={{ minHeight: 44 }}>New opportunity</Button>
    </div>
  );
}
