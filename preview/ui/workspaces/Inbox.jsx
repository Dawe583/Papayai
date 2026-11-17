import { useEffect, useMemo, useState } from "react";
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
  if (source === "psaní") return "Typed";
  return source || "Capture";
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

  useEffect(() => {
    if (activeId && !model.inbox.some((item) => item.id === activeId)) {
      setActiveId(model.inbox[0]?.id || null);
    }
  }, [model.inbox, activeId]);

  const active = model.inbox.find((item) => item.id === activeId) || null;
  const visible = model.inbox.slice(0, limit);
  const suggestions = [...new Set(model.inbox.map((item) => item.navrh).filter(Boolean))].length;

  useEffect(() => {
    setTargetJobId(active?.navrh || active?.vazba || "");
  }, [activeId, version]);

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
    if (!item.navrh) return;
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
        '& .s1-row': { flexWrap: 'nowrap' },
        // today.css:185 dal vsem focus ring currentColor, ktery na
        // akcentovem tlacitku nema mereny kontrast. --apa-focus ma
        // 5,42:1 v Dni a 5,76:1 v Noci (tokens.css:92,123). Obrys je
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
                    data().nastavFiltr("hromadka", value);
                    setVersion((current) => current + 1);
                  }}
                  data-p="filtr"
                  aria-label="Inbox filter"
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
                      <ListItem disableGutters className="s1-row" key={item.id}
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
                            aria-pressed={activeId === item.id} onClick={() => setActiveId(item.id)}>
                            <strong>{item.text || "Untitled note"}</strong>
                          </Button>
                          <Typography variant="caption" color="text.secondary">
                            {dateLabel(item.cas)} · {sourceLabel(item.zdroj)}
                          </Typography>
                          <Typography className="s1-measure" variant="body2">
                            {noteText(item)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {job ? `Suggested job · ${job.name}` : "No job suggested"}
                          </Typography>
                        </div>
                        <div className="s1-row-side">
                          <Button className="s1-hit" size="small" variant="secondary"
                            data-capture-file-note={item.id} data-akce="svihZarad" data-id={item.id}
                            disabled={!item.navrh} onClick={() => fileRow(item)}>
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
                    detail="Capture a thought or forward a note here to get started."
                    action={<Button className="s1-hit" variant="primary" data-go="zapis"
                      data-p="hromadkaPrazdnoTlacitko"
                      onClick={() => navigate("zapis")}>Capture</Button>}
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
                <span aria-hidden="true" data-p="otevrenyIni">
                  {active ? (data().jmenoCloveka(active.kdo) || "").slice(0, 1) : ""}
                </span>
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
                    getOptionLabel={(job) => `${job.name} · ${job.client}`}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    renderInput={(params) => (
                      <TextField {...params} label="Link to a job" data-capture-job-picker />
                    )}
                    noOptionsText="No jobs to link"
                    // Audit 182 G6: theme.jsx:175 drzi light palette, takze
                    // MUI odvozuje hover a selected z light hex i v Noci.
                    // Options sedi v Popperu mimo root (Autocomplete.js:652),
                    // proto je treba stylowat slot popperu, ne koren.
                    // Barvy beru z tokens.css:96-98 a 127-129, cil 44 bodu
                    // drzi --apa-touch.
                    slotProps={{
                      popper: {
                        sx: {
                          '& .MuiAutocomplete-option': {
                            minHeight: 'var(--apa-touch)',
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
                />
              )}
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="hromadkaZdroje">
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>By source</Typography>
              {model.inbox.length ? (
                <List className="s1-list" aria-label="Notes by source">
                  {["hlas", "psaní"].map((source) => {
                    const count = model.inbox.filter((note) => note.zdroj === source).length;
                    return count ? (
                      <ListItem disableGutters className="s1-row" key={source}
                        aria-label={`${sourceLabel(source)}: ${count} note${count === 1 ? "" : "s"}`}>
                        <span>{sourceLabel(source)}</span><strong>{count}</strong>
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
      >
        <Typography className="s1-measure" variant="body2">
          {deleteIds.length === 1
            ? "This permanently removes one note from your account. This cannot be undone."
            : `This permanently removes ${deleteIds.length} notes from your account. This cannot be undone.`}
        </Typography>
      </UiDialog>
    </Box>
  );
}

export default InboxWorkspace;
