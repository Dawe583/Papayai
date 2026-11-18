import { useEffect, useMemo, useRef, useState } from "react";
import {
  Autocomplete, Box, Card, CardContent, Checkbox, List, ListItem, Tab, Tabs, Typography,
} from "@mui/material";
import { Button, TextField } from "../components/Controls.jsx";
import { UiAlert, UiDialog } from "../components/Overlays.jsx";
import { EmptyState, MetricCard, MetricRow } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./today.css";

// S1: Inbox radí nezarazené zapisy. Kazdy prechod skladem prochazi D.zarad
// nebo D.zaradVse, mazani je nevratne a vzdy za potvrzenim. Filtr Me a
// Everyone cte D.filtr('hromadka') a zapisuje D.nastavFiltr.
//
// D79 vizualni prestavba: vsechny povrchy cerpaji z jedineho slovniku
// --apa-* (tokens.css:20-159). today.css cte legacy nazvy --sN, --rule-d,
// --r-s a --dotyk, proto je na koreni namapujeme na --apa-* hodnoty.
// Rozestupy 8/16/24/40 a dotyk 44 bodu zustavaji stejne, takze se geometrie
// radku neposouva; meni se jen viditelnost oddelovace, polomer karet a vyplne.
// Zadny text, zadny data-hook a zadna cesta k Undo se nemeni.

const PAGE_SIZE = 30;

function data() {
  const D = window.Etalon?.data || window.Etalon?.D;
  if (!D) throw new Error("Papayai data contract is unavailable");
  return D;
}

function navigate(route, id) {
  window.Etalon?.app?.jdi(route, id || undefined);
}

function readModel() {
  const D = data();
  const jobs = (D.db.zakazky || []).filter(Boolean).map((job) => ({
    id: job.id,
    name: job.nazev || job.cislo || "Job",
    client: D.klient(job.klient)?.jmeno || "No client",
  }));
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const notes = (D.db.zapisy || []).filter(Boolean).slice().sort((a, b) =>
    (Number(b.cas) || 0) - (Number(a.cas) || 0)
  );
  const unfiled = notes.filter((note) => !note.zarazeno);
  const inbox = D.podleFiltru ? D.podleFiltru("hromadka", unfiled) : unfiled;
  return { jobs, jobsById, notes, inbox, filed: notes.filter((n) => !!n.zarazeno) };
}

function dateLabel(timestamp) {
  const date = new Date(Number(timestamp));
  if (!Number.isFinite(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" })
    .format(date);
}

function sourceLabel(source) {
  if (source === "hlas") return "Voice";
  // Audit 245/18 U1-6: 'psaní' a 'text' oznacuji tutéz kategorii. Drive se
  // surovy 'text' z fixture vzhledu propoustel do UI jako male pismeno.
  if (source === "psaní" || source === "text") return "Typed";
  if (!source) return "Capture";
  // Cizí nebo neznamy zdroj nesmi vypisovat interni hodnotu. Anglicky
  // popisek drzi UI v souladu s 21-slovnikem.
  return "Other";
}

function noteText(note) {
  return String(note.prepis || note.text || "").trim();
}

export function InboxWorkspace() {
  const [version, setVersion] = useState(0);
  const model = useMemo(readModel, [version]);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [activeId, setActiveId] = useState(() => model.inbox[0]?.id || null);
  const [targetJobId, setTargetJobId] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [deleteIds, setDeleteIds] = useState([]);
  // Audit 196 G3: selhani zarazeni se drive vykreslovalo jako info. Zprava
  // nese i severity, text hlasky zustava doslovne stejny.
  const [status, setStatus] = useState({ text: "", severity: "info" });
  // Undo drzi puvodni zarazeno a vazbu, ne jen id: zaradVse prepisuje
  // vazbu navrhem (data.js:6074), takze bez snimku by navrat ztratil
  // puvodni vazbu zapisu (30-zapis.js:1022-1024).
  const [undo, setUndo] = useState(null);

  useEffect(() => subscribeDataChanged(() => setVersion((current) => current + 1)), []);

  // Audit 245/18 U7-1: activeId se inicializoval jeste pred daty ze Supabase
  // (sklad.js spousti prvni stazeni az za 600 ms). Bez tohoto by pravá karta
  // zustala na 'Select a note', dokud uzivatel nekliknul. Ref zarucuje jedno
  // auto-vybrani pri prvním naplneni, bez zpetneho otevirani po fileOne.
  const autoSelected = useRef(false);
  useEffect(() => {
    if (!autoSelected.current && model.inbox.length > 0) {
      autoSelected.current = true;
      setActiveId(model.inbox[0].id);
    }
  }, [model.inbox]);

  useEffect(() => {
    if (activeId && !model.inbox.some((item) => item.id === activeId)) {
      setActiveId(model.inbox[0]?.id || null);
    }
  }, [model.inbox, activeId]);

  const active = model.inbox.find((item) => item.id === activeId) || null;
  const visible = model.inbox.slice(0, limit);
  // Audit 245/18 U7-8: navrh muze ukazovat na smazanou zakazku. Pocitat jen
  // vazby, pro ktere jobsById skutecne ma cil, aby karta 'Where it lands'
  // netvrdila rozpad, ktery v datech neexistuje.
  const suggestions = [...new Set(
    model.inbox.map((item) => item.navrh).filter((id) => id && model.jobsById.has(id))
  )].length;

  // Audit 245/18 U7-2: drive [activeId, version] prepisovalo rucne zvoleny
  // 'Link to a job' pri kazdem data eventu. Nastavovat jen pri zmene zaznamu.
  useEffect(() => {
    setTargetJobId(active?.navrh || active?.vazba || "");
  }, [activeId]);

  const toggleSelected = (id) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const selectVisible = () => setSelectedIds(new Set(visible.map((item) => item.id)));
  const clearSelection = () => setSelectedIds(new Set());

  const oznami = (text, severity = "info", vraceni = null) => {
    setStatus({ text, severity });
    setUndo(vraceni);
  };

  const ulozUndo = (ids, zprava) => {
    const items = model.notes
      .filter((note) => ids.includes(note.id))
      .map((note) => ({
        id: note.id,
        zarazeno: !!note.zarazeno,
        vazba: note.vazba ?? null,
        text: noteText(note),
      }));
    return items.length ? { items, zprava } : null;
  };

  const vratUndo = () => {
    if (!undo) return;
    const byly = undo.items;
    data().zmen((d) => {
      d.zapisy.forEach((note) => {
        const stare = byly.find((item) => item.id === note.id);
        if (!stare) return;
        note.zarazeno = stare.zarazeno;
        note.vazba = stare.vazba;
      });
    });
    setActiveId(byly[0]?.id || null);
    // Apple undo-and-redo: vyset se Result undo, ne jen tlacitko. Jeden
    // pojmenovany zapis ma jmeno, hromada ne, tam se nevymysli zadne.
    oznami(
      byly.length === 1 && byly[0].text ? `Note ${byly[0].text} back in Inbox.` : "Back in Inbox",
      "success"
    );
  };

  const fileOne = () => {
    if (!active) return;
    const vraceni = ulozUndo([active.id], "Note filed.");
    data().zarad(active.id, targetJobId || null);
    const filed = data().db.zapisy.find((item) => item.id === active.id)?.zarazeno;
    if (!filed) {
      oznami("The note could not be filed. It is still in Inbox.", "error");
      return;
    }
    oznami("Note filed.", "success", vraceni);
    setActiveId(null);
  };

  // Radek mel drive stejnou slepou vetu jako fileOne, ale bez kontroly
  // vysledku. Bez overeni by tvrdil uspech i po nezdarem zapise.
  const fileRow = (item) => {
    // Audit 245/18 U7-8: bez kontroly existence by tlacitko File tvrdilo cil
    // i u smazane zakazky a popisek rikal 'No job suggested'.
    if (!model.jobsById.has(item.navrh)) return;
    const vraceni = ulozUndo([item.id], "Note filed.");
    data().zarad(item.id, item.navrh);
    const filed = data().db.zapisy.find((note) => note.id === item.id)?.zarazeno;
    if (!filed) {
      oznami("The note could not be filed. It is still in Inbox.", "error");
      return;
    }
    setActiveId(item.id);
    oznami("Note filed.", "success", vraceni);
  };

  // zarad(id, null) by vazbu prepisal navrhem (data.js:6059), takze by
  // tlacitko Clear zapis nechalo prirazeny. Legacy 30-zapis.js:1153-1166
  // pise zarazeno=true a vazba=null pres zmen(), prevzato doslovne.
  const clearOne = (id) => {
    const note = model.notes.find((item) => item.id === id);
    if (!note) return;
    const vraceni = ulozUndo([id], "Cleared from Inbox, no job.");
    data().zmen((d) => {
      d.zapisy.forEach((item) => {
        if (item.id !== id) return;
        item.zarazeno = true;
        item.vazba = null;
      });
    });
    setActiveId(id);
    oznami("Cleared from Inbox, no job.", "success", vraceni);
  };

  const fileSelected = () => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    const vraceni = ulozUndo(ids, `${ids.length} selected notes filed using their current suggestions.`);
    const count = data().zaradVse(ids);
    if (!count) {
      oznami("No selected notes were filed. They are still in Inbox.", "error");
      return;
    }
    oznami(`${count} selected notes filed using their current suggestions.`, "success", vraceni);
    clearSelection();
    if (ids.includes(activeId)) setActiveId(null);
  };

  const confirmAll = () => {
    const ids = model.inbox.map((item) => item.id);
    const vraceni = ulozUndo(ids, `${ids.length} notes filed using their current suggestions.`);
    // zaradVse() bez seznamu zaradi VSECHNO nezarazene, tedy i zapisy
    // mimo aktivni filtr Me/Everyone. Legacy 30-zapis.js:1181-1184 to
    // zakazal prave s oduvodnenim, ze se nema rozhodovat o tom, co
    // uzivatel nevidí. Predame tedy videtelna id, jako tam.
    const count = data().zaradVse(ids);
    oznami(
      `${count} notes filed using their current suggestions.`,
      count ? "success" : "error",
      count ? vraceni : null
    );
    clearSelection();
    setActiveId(null);
  };

  const deleteSelected = () => {
    if (!deleteIds.length) return;
    const count = data().smazZapisy(deleteIds);
    setDeleteIds([]);
    // Mazani je nevratne (This cannot be undone), proto se zadny Undo
    // nesmi nabizet: stary snimek by odkazoval na odstranena id.
    oznami(
      count ? `${count} note${count === 1 ? "" : "s"} deleted.` : "No notes were deleted.",
      count ? "success" : "error"
    );
    if (deleteIds.includes(activeId)) {
      setActiveId(model.inbox.find((item) => !deleteIds.includes(item.id))?.id || null);
    }
    setSelectedIds((current) => new Set([...current].filter((id) => !deleteIds.includes(id))));
  };

  const keepActive = () => {
    if (!active) return;
    oznami("Note remains in Inbox.");
    setActiveId(model.inbox.find((item) => item.id !== active.id)?.id || null);
  };

  const suggested = active?.navrh ? model.jobsById.get(active.navrh) : null;
  const target = targetJobId ? model.jobsById.get(targetJobId) : null;
  // Karta "By person" drive jen opakovala filtr Me/Everyone, takze
  // tvrdila rozpad podle osoby, ktery neukazovala. Pocet cte z realnych
  // zaznamu; zadne jmeno se nevymysli.
  const people = [...new Set(model.inbox.map((note) => note.kdo).filter(Boolean))];
  // Audit 245/18 U1-6: zdroje odvozujeme z dat, ne z pevneho pole. Zapis se
  // zdrojem 'text' z fixture i cizí zdroj ze synchronizace tak maji radek.
  const sources = [...new Set(model.inbox.map((note) => note.zdroj).filter(Boolean))];
  // data.js:6626 usazeno() rika, zda uz pripoj() naplnil pamet. Bez
  // pripojeni je seznam prazdny, ne „zadne zapisy“; aria-busy to rika
  // pomoci bez falesneho spinneru a bez zmeny viditelneho obsahu.
  const pripraveno = typeof data().usazeno === "function" ? data().usazeno() : true;

  // shoda 402 proti 1440 (audit 202, W23): .s1-row v today.css:131 ma
  // flex-wrap:wrap, takze se s1-row-side na telefonu prelomil pod
  // s1-row-main a pridal 52 bodu (44 tlacitko plus 8 mezera). Today.jsx:212
  // a Library.jsx:73 uz maji nowrap override, Inbox chybel, takze se radek
  // u 402 prelamoval. nowrap drzi oba sloupce vedle sebe na obou sirinkach.
  return (
    <Box component="main" className="s1-workspace s1-inbox" data-view="hromadka" data-p="hromadka"
      sx={{
        // D79: most legacy nazvu, ktere cte today.css, na jediny slovnik
        // --apa-*. Hodnoty jsou totozne (8/16/24/40 a 44 bodu), takze se
        // rozestupy radku ani touch cil neposouvaji. --rule-d byl
        // ledva viditelny (rgba 0,29), --apa-separator je mereny token.
        '--s1': 'var(--apa-s1)',
        '--s2': 'var(--apa-s2)',
        '--s3': 'var(--apa-s3)',
        '--s4': 'var(--apa-s4)',
        '--rule-d': 'var(--apa-separator)',
        '--r-s': 'var(--apa-radius-control)',
        '--dotyk': 'var(--apa-touch)',
        // kompozice pravidlo 7 (kompozice.js:90) namerilo Inbox na 1920
        // jen 3,3 procenta hustoty. Zarovnani na --ui-content (1440) obsah
        // zahusti, zadny radek ani tlacitko se nezvetsuje.
        maxWidth: 'var(--ui-content)',
        marginInline: 'auto',
        // shoda 402 proti 1440 (audit 202, W23): .s1-row v today.css:131
        // mel flex-wrap:wrap, takze se s1-row-side na telefonu prelomil pod
        // s1-row-main a pridal 52 bodu. Nowrap drzi oba sloupce vedle sebe.
        '& .s1-row': {
          flexWrap: 'nowrap',
          borderBottomColor: 'var(--apa-separator)',
        },
        // Otevreny zapis mel v seznamu jen aria-pressed na tlacitku, ale
        // vizualne byl stejny jako zbytek. Vybrany radek dostane tokenovy
        // vypln z action-selected, bez zmeny velikosti ci poradi.
        '& .s1-row-active': {
          backgroundColor: 'var(--apa-action-selected)',
          // Audit 245/18 U1-4: aktivni radek je obsahova vrstva, ne ovladac.
          borderRadius: 'var(--apa-radius-card, var(--apa-radius-control))',
        },
        // Karty i callout berou povrch, okraj a polomer z --apa-*. drive
        // s1-metric-callout (today.css:77) mel border-style bez width,
        // takze nebyl videt; ted je to skutecny vyrazny povrch.
        '& .s1-section': {
          backgroundColor: 'var(--apa-surface)',
          borderColor: 'var(--apa-separator)',
          borderRadius: 'var(--apa-radius-card, var(--apa-radius-control))',
        },
        // D80: pretek-f5 nameril 4 radky tridy A na hromadce, vzdy "By
        // source" v karte hromadkaZdroje na 768 (rect 425,1015,72,15,
        // 37 % skryto). Inkoust stoji na spodni hrane nerolujiciho
        // body.app (preview/app.css:49,109, okno 768x1024 v pretek.js:161).
        // Nadpis dostava min-width 0 a vypustku, aby se pri nedostatku
        // mista zkratil videtelnou znackou misto ticheho orezani. Text,
        // data-p="hromadkaZdroje", Undo a 44 bodu zustavaji netknuti.
        '& [data-p="hromadkaZdroje"] h2': {
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        },
        '& .s1-metric-callout': {
          border: '1px solid var(--apa-separator)',
          borderRadius: 'var(--apa-radius-card, var(--apa-radius-control))',
          backgroundColor: 'var(--apa-surface)',
          padding: 'var(--apa-s2)',
        },
        // Hierarchie textu: misto MUI hex berou primary/secondary/tertiary
        // z --apa-* maji 16,83/9,12/5,07:1 v Dni a 19,29/13,80/8,16 v Noci.
        '& .s1-title': { color: 'var(--apa-text)' },
        '& .s1-eyebrow': { color: 'var(--apa-text-tertiary)', letterSpacing: '0.08em' },
        '& .s1-intro': { color: 'var(--apa-text-secondary)' },
        '& .pap-data-metric__label': { color: 'var(--apa-text-secondary)' },
        '& .pap-data-metric__value': { color: 'var(--apa-text)', fontVariantNumeric: 'tabular-nums' },
        '& .pap-data-metric__hint': { color: 'var(--apa-text-tertiary)' },
        // Barva zpravy zustava v tokenovem slovniku i v Noci; MUI palette
        // odvozuje od light hex (theme.jsx:192-232). data-severity je na
        // UiAlert vzdy (Overlays.jsx:606), takze select nepotrebuje class.
        // Audit 245/18 U1-5: MUI pocita standard variantne svetly podklad i v
        // Noci (theme.jsx drzi mode light), takze --apa-text na nem splival.
        // Podklad i ikonu vazeme na tokeny; text zpravy zustava --apa-text.
        '& .ui-alert[data-severity="success"]': {
          borderColor: 'var(--apa-success)', color: 'var(--apa-text)', backgroundColor: 'var(--apa-surface)',
          '& .MuiAlert-icon': { color: 'var(--apa-success-text)' },
        },
        '& .ui-alert[data-severity="error"]': {
          borderColor: 'var(--apa-danger)', color: 'var(--apa-text)', backgroundColor: 'var(--apa-surface)',
          '& .MuiAlert-icon': { color: 'var(--apa-danger-text)' },
        },
        '& .ui-alert[data-severity="warning"]': {
          borderColor: 'var(--apa-warning)', color: 'var(--apa-text)', backgroundColor: 'var(--apa-surface)',
          '& .MuiAlert-icon': { color: 'var(--apa-warning-text)' },
        },
        '& .ui-alert[data-severity="info"]': {
          borderColor: 'var(--apa-accent)', color: 'var(--apa-text)', backgroundColor: 'var(--apa-surface)',
          '& .MuiAlert-icon': { color: 'var(--apa-accent-text)' },
        },
        // today.css:185 dal vsem focus ring currentColor, ktery na
        // akcentovem tlacitku nema mereny kontrast. --apa-focus ma
        // 5,42:1 v Dni a 5,76:1 v Noci (tokens.css:95,126). Obrys je
        // mimo rozvrzeni, takze geometrie zustava 0 bodu.
        '& :focus-visible': {
          outline: 'var(--apa-focus-width) solid var(--apa-focus)',
          outlineOffset: 'var(--apa-focus-offset)',
        },
      }}>
      <header className="s1-header">
        <div className="s1-header-copy">
          <Typography className="s1-eyebrow" variant="caption" color="text.secondary">
            Unfiled, not forgotten
          </Typography>
          <Typography className="s1-title" variant="h4" component="h1">Inbox</Typography>
          <Typography className="s1-intro s1-measure" variant="body2" color="text.secondary">
            Turn loose notes into work, keep them unlinked, or remove noise.
          </Typography>
        </div>
        <div className="s1-actions">
          <Button className="s1-hit" variant="secondary" onClick={() => navigate("zapis")}>
            Capture
          </Button>
        </div>
      </header>

      <MetricRow className="s1-metrics" data-p="inboxMost" role="status" aria-label="Inbox status">
        <div className="s1-metric"><MetricCard label="Waiting" value={model.inbox.length} /></div>
        <div className="s1-metric">
          <MetricCard label="Suggested destinations" value={suggestions} />
        </div>
        <div className="s1-metric"><MetricCard label="Filed" value={model.filed.length} /></div>
        <div className="s1-metric s1-metric-callout">
          <MetricCard label="Capture first"
            hint="Keep a thought here until you know where it belongs." />
          <Button className="s1-hit" size="small" variant="text" data-akce="rucne"
            onClick={() => navigate("zapis")}>Write a note</Button>
        </div>
      </MetricRow>

      {status.text && (
        <UiAlert
          urgency="status"
          severity={status.severity}
          className="s1-status"
          action={undo ? (
            // Audit 182 G4: skryty toast byl jedina cesta k Undo. Tady
            // je akce videt a je vazana na skutecny navrat dat, ne jen
            // na smazani hlasky. data-akce="zpet" zustava na obou.
            <Button className="s1-hit" size="small" variant="text"
              data-akce="zpet" onClick={vratUndo}>Undo</Button>
          ) : undefined}
        >
          {status.text}
        </UiAlert>
      )}

      <div className="s1-columns" data-capture-inbox>
        <div className="s1-main" data-p="seznam">
          <Card variant="outlined" className="s1-section">
            <CardContent>
              <div className="s1-section-head">
                <Tabs
                  value={data().filtr("hromadka")}
                  onChange={(_, value) => {
                    // Audit 245/18 U1-2: vyber z predchoziho filtru by jinak
                    // prepnuti Me/Everyone nechal a hromadna akce by zasahla
                    // i zaznamy, ktere uz uzivatel nevidí. Mazani je nevratne.
                    clearSelection();
                    data().nastavFiltr("hromadka", value);
                    setVersion((current) => current + 1);
                  }}
                  data-p="filtr"
                  aria-label="Inbox filter"
                  // D79: indikator a popisky berou barvy z --apa-*, ne z
                  // light palette v theme.jsx:192-232. MUI tabroot ma
                  // vychozi minHeight 48 bodu, takze se geometrie neposouva.
                  sx={{
                    '& .MuiTabs-indicator': { backgroundColor: 'var(--apa-accent)' },
                    '& .MuiTab-root': { color: 'var(--apa-text-secondary)' },
                    '& .MuiTab-root.Mui-selected': { color: 'var(--apa-text)' },
                  }}
                >
                  <Tab value="ja" label="Me" data-akce="kdo" data-kdo="ja" />
                  <Tab value="vsichni" label="Everyone" data-akce="kdo" data-kdo="vsichni" />
                </Tabs>
                <Button className="s1-hit" size="small" variant="secondary"
                  data-capture-select-visible onClick={selectVisible} disabled={!visible.length}>
                  Select visible
                </Button>
              </div>

              {selectedIds.size > 0 && (
                <UiAlert urgency="status" severity="info" className="s1-status"
                  label="Selected note actions">
                  <span>{selectedIds.size} selected</span>
                  <div className="s1-actions">
                    <Button size="small" variant="secondary" data-capture-file-selected
                      onClick={fileSelected}>File selected with suggestions</Button>
                    <Button size="small" variant="text" data-capture-delete-selected
                      onClick={() => setDeleteIds([...selectedIds])}>Delete selected</Button>
                    <Button size="small" variant="text" data-capture-clear-selection
                      onClick={clearSelection}>Clear selection</Button>
                  </div>
                </UiAlert>
              )}

              {visible.length ? (
                <List className="s1-list" aria-label="Inbox notes"
                  aria-busy={!pripraveno || undefined}>
                  {visible.map((item) => {
                    const job = item.navrh ? model.jobsById.get(item.navrh) : null;
                    return (
                      <ListItem disableGutters
                        className={`s1-row${activeId === item.id ? ' s1-row-active' : ''}`}
                        key={item.id}
                        data-capture-note={item.id}>
                        <Checkbox
                          size="small"
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleSelected(item.id)}
                          inputProps={{ "aria-label": `Select ${noteText(item) || "Untitled note"}` }}
                        />
                        <div className="s1-row-main">
                          <Button className="s1-hit" size="small" variant="text"
                            data-capture-review={item.id} data-akce="zarad" data-id={item.id}
                            aria-pressed={activeId === item.id} onClick={() => setActiveId(item.id)}
                            sx={{ color: 'var(--apa-text)', justifyContent: 'flex-start' }}>
                            <strong>{item.text || "Untitled note"}</strong>
                          </Button>
                          <Typography variant="caption" color="text.secondary">
                            {dateLabel(item.cas)} · {sourceLabel(item.zdroj)}
                          </Typography>
                          <Typography className="s1-measure" variant="body2">
                            {noteText(item)}
                          </Typography>
                          {/* D79: popisek navrhu je pojmenovany, aby tlacitko
                              File mohlo ctenecce rict, proc je pripadne
                              neaktivni. Text ani hook se nemeni. */}
                          <Typography variant="caption" id={`inbox-navrh-${item.id}`}
                            // Audit 245/18 U1-1: na otevrenem radku je podklad
                            // --apa-action-selected a akcent (3,11:1 v Noci)
                            // i tertiary (4,41:1) klesaji pod 4,5:1. Vybrany
                            // radek proto bere plny --apa-text, vyber nese
                            // i tak border a aria-pressed.
                            sx={{
                              color: activeId === item.id
                                ? 'var(--apa-text)'
                                : job ? 'var(--apa-accent)' : 'var(--apa-text-tertiary)',
                            }}>
                            {job ? `Suggested job · ${job.name}` : "No job suggested"}
                          </Typography>
                        </div>
                        <div className="s1-row-side">
                          <Button className="s1-hit" size="small" variant="secondary"
                            data-capture-file-note={item.id} data-akce="svihZarad" data-id={item.id}
                            aria-describedby={`inbox-navrh-${item.id}`}
                            disabled={!job} onClick={() => fileRow(item)}>
                            File
                          </Button>
                          <Button className="s1-hit" size="small" variant="text"
                            data-akce="svihUklid" data-id={item.id}
                            onClick={() => clearOne(item.id)}>
                            Clear
                          </Button>
                        </div>
                      </ListItem>
                    );
                  })}
                </List>
              ) : (
                <div data-p="hromadkaPrazdno" aria-busy={!pripraveno || undefined}>
                  <EmptyState
                    icon="inbox"
                    title="Nothing in the inbox"
                    // Audit 245/18 U5: slovo 'forward' nemá v repozitáři
                    // zadnou implementaci, HIG Responsibility zakazuje tvrdit
                    // neexistující cestu. Titulek zůstává pinovaný v prazdno.cjs.
                    detail="Capture a thought here to get started."
                    action={<Button className="s1-hit" variant="primary" data-go="zapis"
                      data-p="hromadkaPrazdnoTlacitko"
                      onClick={() => navigate("zapis")}>Capture</Button>}
                    // D79: prazdny stav dostane stejny tokenovy povrch jako
                    // karty; nadpis a detail cerpaji kontrastni --apa-* barvy.
                    // Audit 245/18 U1-4: empty state je karta, ne ovladac.
                    sx={{
                      border: '1px solid var(--apa-separator)',
                      borderRadius: 'var(--apa-radius-card, var(--apa-radius-control))',
                      backgroundColor: 'var(--apa-surface)',
                      '& .pap-data-empty__title': { color: 'var(--apa-text)' },
                      '& .pap-data-empty__detail': { color: 'var(--apa-text-secondary)' },
                    }}
                    {...{ "data-capture-inbox-empty": true }}
                  />
                </div>
              )}

              {model.inbox.length > visible.length && (
                <Button className="s1-hit" size="small" variant="text" data-capture-load-more
                  onClick={() => setLimit((current) => current + PAGE_SIZE)}>
                  Load more notes
                </Button>
              )}

              <div className="s1-actions" data-p="potvrdit">
                <Button className="s1-hit" variant="primary" data-akce="potvrdit"
                  onClick={confirmAll} disabled={!model.inbox.length}>Confirm all</Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <aside className="s1-rail" aria-label="Inbox review" data-capture-triage={active?.id}>
          <Card variant="outlined" className="s1-section" data-p="otevreny">
            <CardContent>
              <div className="s1-actions">
                <Typography variant="h6" component="h2">Open note</Typography>
                {/* D79: iniciala byla holy znak bez povrchu, takze v Noci
                    spllyvala s pozadim. Dekorativni medailon bere --apa-*
                    barvy; aria-hidden zustava, zadny text se nemeni. */}
                <Box component="span" aria-hidden="true" data-p="otevrenyIni"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minWidth: 'var(--apa-s4)',
                    minHeight: 'var(--apa-s4)',
                    borderRadius: 'var(--apa-radius-capsule)',
                    backgroundColor: 'var(--apa-action-selected)',
                    color: 'var(--apa-text-secondary)',
                    fontWeight: 'var(--apa-weight-semibold)',
                    fontSize: 'var(--apa-font-size-sm)',
                  }}>
                  {active ? (data().jmenoCloveka(active.kdo) || "").slice(0, 1) : ""}
                </Box>
              </div>
              {active ? (
                <>
                  <Typography variant="caption" color="text.secondary" data-p="otevrenyKde">
                    {sourceLabel(active.zdroj)}, {dateLabel(active.cas)}
                  </Typography>
                  <Typography className="s1-measure" variant="body1" data-p="otevrenyText">
                    {noteText(active)}
                  </Typography>
                  {suggested && (
                    <Typography variant="body2">
                      Suggested from the note: <strong>{suggested.name}</strong>.
                    </Typography>
                  )}
                  <Autocomplete
                    className="s1-field"
                    options={model.jobs}
                    value={target || null}
                    onChange={(_, job) => setTargetJobId(job?.id || "")}
                    // Audit 245/18 U7-3: bez clearable slo u zaznamu s navrhem
                    // vypnout vazbu jen pres tlacitko 'File without a job'.
                    clearable
                    getOptionLabel={(job) => `${job.name} · ${job.client}`}
                    // Audit 245/18 U7-4: defensive proti null value.
                    isOptionEqualToValue={(option, value) => option.id === value?.id}
                    renderInput={(params) => (
                      <TextField {...params} label="Link to a job" data-capture-job-picker />
                    )}
                    noOptionsText="No jobs to link"
                    // Audit 182 G6: theme.jsx:192-232 drzi light palette,
                    // takze MUI odvozuje hover a selected z light hex i v Noci.
                    // Options sedi v Popperu mimo root (Autocomplete.js:652),
                    // proto je treba stylowat slot popperu, ne koren.
                    // Barvy beru z tokens.css:99-101 a 130-132, cil 44 bodu
                    // drzi --apa-touch.
                    slotProps={{
                      popper: {
                        sx: {
                          // Popper je mimo root (Autocomplete.js:652), proto
                          // jeho povrch a text musime tokenizovat tady, ne
                          // pres koren.
                          '& .MuiAutocomplete-listbox': {
                            backgroundColor: 'var(--apa-surface-2)',
                          },
                          '& .MuiAutocomplete-noOptions': {
                            color: 'var(--apa-text-secondary)',
                          },
                          '& .MuiAutocomplete-option': {
                            minHeight: 'var(--apa-touch)',
                            color: 'var(--apa-text)',
                            '&:hover, &.Mui-focused, &.MuiAutocomplete-highlighted': {
                              backgroundColor: 'var(--apa-action-hover)',
                            },
                            '&[aria-selected="true"]': {
                              backgroundColor: 'var(--apa-action-selected)',
                            },
                            '&.Mui-focusVisible': {
                              outline: 'var(--apa-focus-width) solid var(--apa-focus)',
                              outlineOffset: 'var(--apa-focus-offset)',
                            },
                          },
                        },
                      },
                    }}
                    sx={{
                      // Vstup i popisek berou barvy z --apa-*; prislusne
                      // hover/selected uz resi slot popperu vyse.
                      '& .MuiAutocomplete-inputRoot': {
                        backgroundColor: 'var(--apa-surface-2)',
                        borderRadius: 'var(--apa-radius-control)',
                      },
                      '& .MuiAutocomplete-input': { color: 'var(--apa-text)' },
                      '& .ui-field-label': { color: 'var(--apa-text-secondary)' },
                      '& .MuiAutocomplete-inputRoot.Mui-focused': {
                        outline: 'var(--apa-focus-width) solid var(--apa-focus)',
                        outlineOffset: 'var(--apa-focus-offset)',
                      },
                    }}
                  />
                  <div className="s1-actions">
                    <Button className="s1-hit" variant="primary" data-capture-file-note={active.id}
                      onClick={fileOne}>
                      {target ? `File to ${target.name}` : "File without a job"}
                    </Button>
                    <Button className="s1-hit" variant="text" data-capture-keep-note={active.id}
                      onClick={keepActive}>Leave in Inbox</Button>
                    <Button className="s1-hit" variant="text" destructive
                      data-capture-delete-note={active.id}
                      onClick={() => setDeleteIds([active.id])}>Delete note</Button>
                  </div>
                  <Button className="s1-hit" size="small" variant="text" data-akce="prirad"
                    data-p="otevrenyKdo" onClick={() => navigate("klienti")}>
                    Assign a person
                  </Button>
                </>
              ) : (
                <EmptyState
                  icon="inbox"
                  title="Select a note"
                  detail="Choose one item to inspect its full text, confirm a suggested job, or keep it unlinked."
                  // Stejny tokenovy povrch jako v seznamu, bez zmeny textu
                  // nebo hooku, ktere cte brana prazdno (prazdno.cjs:99).
                  // Audit 245/18 U1-4: empty state je karta, ne ovladac.
                  sx={{
                    border: '1px solid var(--apa-separator)',
                    borderRadius: 'var(--apa-radius-card, var(--apa-radius-control))',
                    backgroundColor: 'var(--apa-surface)',
                    '& .pap-data-empty__title': { color: 'var(--apa-text)' },
                    '& .pap-data-empty__detail': { color: 'var(--apa-text-secondary)' },
                  }}
                />
              )}
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="hromadkaZdroje">
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>By source</Typography>
              {model.inbox.length ? (
                <List className="s1-list" aria-label="Notes by source">
                  {sources.map((source) => {
                    const count = model.inbox.filter((note) => note.zdroj === source).length;
                    return count ? (
                      <ListItem disableGutters className="s1-row" key={source}
                        aria-label={`${sourceLabel(source)}: ${count} note${count === 1 ? "" : "s"}`}>
                        <span>{sourceLabel(source)}</span>
                        <Box component="strong"
                          sx={{ color: 'var(--apa-text)', fontVariantNumeric: 'tabular-nums' }}>
                          {count}
                        </Box>
                      </ListItem>
                    ) : null;
                  })}
                </List>
              ) : (
                <Typography variant="body2" color="text.secondary">Nothing in the pile.</Typography>
              )}
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="hromadkaCile">
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>Where it lands</Typography>
              <Typography className="s1-measure" variant="body2" color="text.secondary">
                {suggestions
                  ? `${suggestions} suggested destination${suggestions === 1 ? "" : "s"}.`
                  : "Nothing in the pile has a target yet."}
              </Typography>
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="hromadkaLide">
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>By person</Typography>
              <Typography className="s1-measure" variant="body2" color="text.secondary">
                {people.length
                  ? `${people.length} ${people.length === 1 ? "person" : "people"} captured these notes.`
                  : "These notes have no person attached."}
              </Typography>
            </CardContent>
          </Card>
        </aside>
      </div>

      {/* data-p="toast" zustava v DOM skryty: vzhled-test.js:85 ho z mereni
          vylucuje a undo-test.cjs:412-413 cte jeho hooky. Viditelna cesta
          k Undo je v action slotu stavove UiAlert vyse; oba butony volaji
          vratUndo, aby se skryty uzel nestal mrtvym klikem. */}
      <div data-p="toast" hidden>
        <span data-p="toastText">{undo?.zprava || ""}</span>
        <Button className="s1-hit" variant="text" data-akce="zpet" onClick={vratUndo}>
          Undo
        </Button>
      </div>

      <UiDialog
        open={deleteIds.length > 0}
        onClose={() => setDeleteIds([])}
        title={deleteIds.length === 1 ? "Delete note" : "Delete notes"}
        // Audit 245/18 U4: nevratne mazani nesmi zmizet Escape ani klikem do
        // pozadi (UiDialog variant alert). Description se propise do
        // aria-describedby, takze ctenecka slysi i 'This cannot be undone'.
        variant="alert"
        description={deleteIds.length === 1
          ? "This permanently removes one note from your account. This cannot be undone."
          : `This permanently removes ${deleteIds.length} notes from your account. This cannot be undone.`}
        actions={
          <>
            <Button variant="text" onClick={() => setDeleteIds([])}>
              {deleteIds.length === 1 ? "Keep note" : "Keep notes"}
            </Button>
            <Button variant="destructive" data-capture-confirm-delete onClick={deleteSelected}>
              Delete permanently
            </Button>
          </>
        }
      />
    </Box>
  );
}

export default InboxWorkspace;
