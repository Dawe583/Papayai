import { useEffect, useMemo, useRef, useState } from "react";
import { Autocomplete, Button, MenuItem, TextField } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import AppIcon from "./AppIcon.jsx";
import Sheet from "./Sheet.jsx";
import { subscribeDataChanged } from "./data-events.js";
import "./capture.css";
import "./components.css";

const PAGE_SIZE = 30;
const ROUTES = [
  ["zapis", "Capture"],
  ["hromadka", "Inbox"],
  ["hledani", "Search"],
  ["knihovna", "Library"],
];
const TITLES = {
  zapis: ["Quick capture", "Catch the thought before it turns into another open loop."],
  hromadka: ["Inbox", "Turn loose notes into work, keep them unlinked, or remove noise."],
  hledani: ["Search", "Find a fact across the records you already keep here."],
  knihovna: ["Library", "The notes you have filed, connected to the work they belong to."],
};

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai Capture data is unavailable");
  return D;
}

function navigate(route, id) {
  window.Etalon?.app?.jdi(route, id);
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
  return {
    jobs,
    jobsById,
    notes,
    inbox: notes.filter((note) => !note.zarazeno),
    filed: notes.filter((note) => !!note.zarazeno),
  };
}

function dateLabel(timestamp) {
  const date = new Date(Number(timestamp));
  if (!Number.isFinite(date.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function sourceLabel(source) {
  if (source === "hlas") return "Voice";
  if (source === "psaní") return "Typed";
  return source || "Capture";
}

function noteText(note) {
  return String(note.prepis || note.text || "").trim();
}

function WorkspaceTabs({ route }) {
  return (
    <nav className="capture-tabs" aria-label="Capture workspace">
      {ROUTES.map(([destination, label]) => (
        <button
          key={destination}
          type="button"
          aria-current={route === destination ? "page" : undefined}
          data-capture-tab={destination}
          onClick={() => navigate(destination)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}

function CaptureForm({ model, onSaved, onDraftChange }) {
  const [draft, setDraft] = useState("");
  const [voicePreview, setVoicePreview] = useState("");
  const [voiceState, setVoiceState] = useState("");
  const [error, setError] = useState("");
  const microphone = useRef(null);

  useEffect(() => () => {
    microphone.current?.stop();
    microphone.current = null;
  }, []);

  const save = (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text) {
      setError("Write or dictate a note before saving it.");
      return;
    }
    const id = data().novyZapis(text, "psaní");
    if (!id) {
      setError("The note was not saved. Keep the text here and try again.");
      return;
    }
    setDraft("");
    setVoicePreview("");
    setError("");
    setVoiceState("");
    onSaved(id);
  };

  const toggleVoice = () => {
    if (microphone.current) {
      const active = microphone.current;
      active.stop((transcript) => {
        microphone.current = null;
        setVoicePreview("");
        if (!transcript) {
          setVoiceState("No speech was captured. The text field is still ready.");
          return;
        }
        onDraftChange();
        setDraft((current) => [current.trim(), transcript.trim()].filter(Boolean).join(" "));
        setVoiceState("Transcript added to the editable note.");
      });
      setVoiceState("Finishing the transcript.");
      return;
    }
    const voice = window.Etalon?.zapis;
    if (!voice?.jde?.() || typeof voice.prepis !== "function") {
      setVoiceState("Voice input is not available here. Type the note instead.");
      return;
    }
    const controller = voice.prepis((text) => setVoicePreview(text));
    if (!controller.start()) {
      setVoiceState("Microphone access did not start. Type the note instead.");
      return;
    }
    microphone.current = controller;
    setVoiceState("Listening. Select Stop dictation when you are done.");
  };

  const recent = model.notes.slice(0, 4);
  return (
    <div className="capture-compose-layout">
      <section className="capture-compose-panel" aria-labelledby="capture-compose-title">
        <div className="capture-panel-kicker"><span>01</span><span>Put it somewhere safe</span></div>
        <form onSubmit={save}>
          <TextField
            id="capture-note"
            label="A note, a promise, a question"
            placeholder="Write in your own words. This stays editable until you file it."
            value={draft}
            onChange={(event) => { setDraft(event.target.value); setError(""); onDraftChange(); }}
            multiline
            minRows={7}
            fullWidth
            inputProps={{ "data-capture-draft": true, "aria-describedby": "capture-hint" }}
          />
          <p id="capture-hint" className="capture-field-hint">New notes go to Inbox. Nothing is assigned without your action.</p>
          {voicePreview && <p className="capture-voice-preview" aria-live="polite">{voicePreview}</p>}
          <div className="capture-compose-actions">
            <Button
              type="button"
              variant="outlined"
              color="inherit"
              data-capture-voice
              aria-pressed={!!microphone.current}
              onClick={toggleVoice}
            >
              {microphone.current ? "Stop dictation" : "Dictate"}
            </Button>
            <Button type="submit" variant="contained" data-capture-save disabled={!draft.trim()}>
              Save to Inbox
            </Button>
          </div>
          {voiceState && <p className="capture-status" role="status">{voiceState}</p>}
          {error && <p className="capture-error" role="alert">{error}</p>}
        </form>
      </section>

      <aside className="capture-recent-panel" aria-labelledby="capture-recent-title">
        <div className="capture-panel-kicker"><span>02</span><span>Still in motion</span></div>
        <div className="capture-panel-heading">
          <div>
            <VuiTypography component="h3" variant="h5" color="white" fontWeight="bold" id="capture-recent-title">
              Recent notes
            </VuiTypography>
            <p>Saved work stays here until it is filed.</p>
          </div>
          <span className="capture-count">{model.inbox.length}</span>
        </div>
        {recent.length ? (
          <ol className="capture-recent-list">
            {recent.map((note) => (
              <li key={note.id} data-capture-recent={note.id}>
                <time>{dateLabel(note.cas)}</time>
                <strong>{note.text || "Untitled note"}</strong>
                <span>{sourceLabel(note.zdroj)}{note.zarazeno ? " · Filed" : " · Inbox"}</span>
              </li>
            ))}
          </ol>
        ) : (
          <div className="capture-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
            <AppIcon name="inbox" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
            <VuiTypography variant="button" color="text" fontWeight="medium">No notes yet. The next thought starts here.</VuiTypography>
          </div>
        )}
        <button className="capture-text-link" type="button" onClick={() => navigate("hromadka")}>
          Review the Inbox <span aria-hidden="true">→</span>
        </button>
      </aside>
    </div>
  );
}

function TriagePanel({ note, jobs, jobsById, targetJobId, onTargetChange, onFile, onKeep, onDelete }) {
  if (!note) {
    return (
      <aside className="capture-triage capture-triage-empty" aria-label="Inbox review">
        <span className="capture-index">Review</span>
        <h3>Select a note</h3>
        <p>Choose one item to inspect its full text, confirm a suggested job, or keep it unlinked.</p>
      </aside>
    );
  }
  const suggested = note.navrh ? jobsById.get(note.navrh) : null;
  const target = targetJobId ? jobsById.get(targetJobId) : null;
  const needsTarget = !!suggested && !target;
  return (
    <aside className="capture-triage" aria-label="Inbox review" data-capture-triage={note.id}>
      <span className="capture-index">Review</span>
      <h3>{note.text || "Untitled note"}</h3>
      <div className="capture-note-meta"><span>{sourceLabel(note.zdroj)}</span><time>{dateLabel(note.cas)}</time></div>
      <p className="capture-note-full">{noteText(note)}</p>
      {suggested && (
        <p className="capture-suggestion">
          Suggested from the note: <strong>{suggested.name}</strong>. Confirm or choose a different job.
        </p>
      )}
      <Autocomplete
        options={jobs}
        value={target || null}
        onChange={(_, job) => onTargetChange(job?.id || "")}
        getOptionLabel={(job) => `${job.name} · ${job.client}`}
        isOptionEqualToValue={(option, value) => option.id === value.id}
        renderInput={(params) => <TextField {...params} label="Link to a job" />}
        noOptionsText="No jobs to link"
        data-capture-job-picker
      />
      <div className="capture-triage-actions">
        <Button type="button" variant="contained" data-capture-file-note={note.id} disabled={needsTarget} onClick={onFile}>
          {target ? `File to ${target.name}` : "File without a job"}
        </Button>
        <Button type="button" variant="text" data-capture-keep-note={note.id} onClick={onKeep}>
          Leave in Inbox
        </Button>
        <Button type="button" variant="text" color="error" data-capture-delete-note={note.id} onClick={onDelete}>
          Delete note
        </Button>
      </div>
      {needsTarget && <p className="capture-error" role="status">Choose an active job before filing this suggested note.</p>}
    </aside>
  );
}

function InboxWorkspace({ model, version }) {
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [activeId, setActiveId] = useState(() => model.inbox[0]?.id || null);
  const [targetJobId, setTargetJobId] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [deleteIds, setDeleteIds] = useState([]);
  const [status, setStatus] = useState("");
  const note = model.inbox.find((item) => item.id === activeId) || null;
  const visible = model.inbox.slice(0, limit);

  useEffect(() => {
    if (activeId && !model.inbox.some((item) => item.id === activeId)) {
      setActiveId(model.inbox[0]?.id || null);
    }
  }, [model.inbox, activeId]);

  useEffect(() => {
    const active = model.inbox.find((item) => item.id === activeId);
    setTargetJobId(active?.navrh || active?.vazba || "");
  }, [activeId, version]);
  useEffect(() => {
    setSelectedIds((current) => new Set([...current].filter((id) => model.inbox.some((item) => item.id === id))));
  }, [model.inbox]);

  const toggleSelected = (id) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const selectVisible = () => setSelectedIds(new Set(visible.map((item) => item.id)));
  const clearSelection = () => setSelectedIds(new Set());

  const fileOne = () => {
    if (!note) return;
    data().zarad(note.id, targetJobId || null);
    const filed = data().db.zapisy.find((item) => item.id === note.id)?.zarazeno;
    if (!filed) {
      setStatus("The note could not be filed. It is still in Inbox.");
      return;
    }
    setStatus("Note filed.");
    setActiveId(null);
  };
  const fileSelected = () => {
    const ids = [...selectedIds];
    if (!ids.length) return;
    const count = data().zaradVse(ids);
    setStatus(`${count} selected notes filed using their current suggestions.`);
    clearSelection();
    if (ids.includes(activeId)) setActiveId(null);
  };

  const deleteSelected = () => {
    if (!deleteIds.length) return;
    const count = data().smazZapisy(deleteIds);
    setDeleteIds([]);
    setStatus(count ? `${count} note${count === 1 ? "" : "s"} deleted.` : "No notes were deleted.");
    if (deleteIds.includes(activeId)) {
      setActiveId(model.inbox.find((item) => !deleteIds.includes(item.id))?.id || null);
    }
    setSelectedIds((current) => new Set([...current].filter((id) => !deleteIds.includes(id))));
  };
  const keepActive = () => {
    if (!note) return;
    setStatus("Note remains in Inbox.");
    setActiveId(model.inbox.find((item) => item.id !== note.id)?.id || null);
  };
  const fileActive = () => {
    fileOne();
  };

  return (
    <section className="capture-inbox-layout" data-capture-inbox>
      <div className="capture-inbox-list-panel">
        <div className="capture-inbox-summary">
          <div>
            <p className="capture-eyebrow">Unfiled, not forgotten</p>
            <h3>{model.inbox.length} {model.inbox.length === 1 ? "note" : "notes"} to review</h3>
          </div>
          <Button variant="outlined" color="inherit" data-capture-select-visible onClick={selectVisible} disabled={!visible.length}>
            Select visible
          </Button>
        </div>
        {status && <p className="capture-status" role="status">{status}</p>}
        {selectedIds.size > 0 && (
          <div className="capture-bulk-actions" aria-label="Selected note actions">
            <span>{selectedIds.size} selected</span>
            <Button type="button" variant="contained" data-capture-file-selected onClick={fileSelected}>
              File selected with suggestions
            </Button>
            <Button type="button" variant="text" data-capture-delete-selected onClick={() => setDeleteIds([...selectedIds])}>
              Delete selected
            </Button>
            <Button type="button" variant="text" data-capture-clear-selection onClick={clearSelection}>
              Clear selection
            </Button>
          </div>
        )}
        {visible.length ? (
          <ol className="capture-inbox-list">
            {visible.map((item) => {
              const suggested = item.navrh ? model.jobsById.get(item.navrh) : null;
              return (
                <li key={item.id} className={activeId === item.id ? "is-active" : ""} data-capture-note={item.id}>
                  <label className="capture-select-note">
                    <input type="checkbox" checked={selectedIds.has(item.id)} onChange={() => toggleSelected(item.id)} aria-label={`Select ${item.text || "untitled note"}`} />
                  </label>
                  <button className="capture-inbox-note" type="button" data-capture-review={item.id} aria-pressed={activeId === item.id} onClick={() => setActiveId(item.id)}>
                    <span className="capture-note-meta"><time>{dateLabel(item.cas)}</time><span>{sourceLabel(item.zdroj)}</span></span>
                    <strong>{item.text || "Untitled note"}</strong>
                    <span className="capture-note-suggestion">{suggested ? `Suggested job · ${suggested.name}` : "No job suggested"}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="capture-empty-state" data-capture-inbox-empty>
            <span className="capture-index">Clear desk</span>
            <h3>Nothing waiting</h3>
            <p>New notes land here. You decide what becomes part of a job.</p>
            <Button variant="contained" onClick={() => navigate("zapis")}>Capture a thought</Button>
          </div>
        )}
        {model.inbox.length > visible.length && (
          <Button type="button" variant="text" data-capture-load-more onClick={() => setLimit((current) => current + PAGE_SIZE)}>
            Load more notes
          </Button>
        )}
      </div>
      <TriagePanel
        note={note}
        jobs={model.jobs}
        jobsById={model.jobsById}
        targetJobId={targetJobId}
        onTargetChange={setTargetJobId}
        onFile={fileActive}
        onKeep={keepActive}
        onDelete={() => note && setDeleteIds([note.id])}
      />
      {deleteIds.length > 0 && (
        <Sheet
          otevreny={deleteIds.length > 0}
          nadpis="Delete capture"
          naZavrit={() => setDeleteIds([])}
        >
          <p>This permanently removes the selected capture from your account. This cannot be undone.</p>
          <div className="app-sheet-akce">
            <Button type="button" onClick={() => setDeleteIds([])}>Keep notes</Button>
            <Button type="button" color="error" data-capture-confirm-delete onClick={deleteSelected}>Delete permanently</Button>
          </div>
        </Sheet>
      )}
    </section>
  );
}

function SearchWorkspace({ version }) {
  const [query, setQuery] = useState("");
  const [committedQuery, setCommittedQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [composing, setComposing] = useState(false);
  const composition = useRef(false);
  const input = useRef(null);
  const results = useMemo(() => data().hledej(committedQuery), [committedQuery, version]);
  const visible = results.slice(0, limit);
  const groups = visible.reduce((out, item) => {
    const group = out.get(item.skupina) || [];
    group.push(item);
    out.set(item.skupina, group);
    return out;
  }, new Map());

  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { setLimit(PAGE_SIZE); }, [committedQuery]);

  const handleKeyDown = (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    if (composition.current) return;
    event.preventDefault();
    setQuery("");
    setCommittedQuery("");
    setLimit(PAGE_SIZE);
    input.current?.focus();
  };

  return (
    <section className="capture-search" data-capture-search>
      <div className="capture-search-field">
        <span className="capture-search-mark" aria-hidden="true">/</span>
        <TextField
          inputRef={input}
          fullWidth
          label="Search"
          placeholder="Try a client, invoice number, promise, or phrase"
          value={query}
          onChange={(event) => {
            const value = event.target.value;
            setQuery(value);
            if (!composition.current) setCommittedQuery(value);
          }}
          onCompositionStart={() => { composition.current = true; setComposing(true); }}
          onCompositionEnd={(event) => {
            composition.current = false;
            setComposing(false);
            setQuery(event.target.value);
            setCommittedQuery(event.target.value);
          }}
          onKeyDown={handleKeyDown}
          inputProps={{ "data-capture-search-input": true, "aria-describedby": "capture-search-status" }}
        />
        {query && <Button type="button" variant="text" data-capture-clear-search onClick={() => {
          setQuery("");
          setCommittedQuery("");
          input.current?.focus();
        }}>Clear</Button>}
      </div>
      <p id="capture-search-status" className="capture-search-status" role="status" aria-live="polite">
        {composing ? "Composing search terms." : !committedQuery.trim()
          ? "Search starts as you type. Press Escape to clear and keep focus here."
          : results.length
            ? `${results.length} results${visible.length < results.length ? `, showing ${visible.length}` : ""}.`
            : `No matches for “${committedQuery.trim()}”. Try a shorter phrase.`}
      </p>
      {groups.size > 0 ? (
        <div className="capture-search-results" data-capture-search-results>
          {[...groups.entries()].map(([group, items]) => (
            <section key={group} className="capture-search-group" aria-label={group}>
              <h3>{group}<span>{items.length}</span></h3>
              <ul>
                {items.map((item, index) => (
                  <li key={`${item.kam}-${item.id}-${index}`}>
                    <button type="button" data-capture-search-result={item.id} onClick={() => navigate(item.kam, item.id)}>
                      <strong>{item.nadpis || "Untitled record"}</strong>
                      <span>{item.pod || group}</span>
                      {item.strana && <em>{item.strana}</em>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : committedQuery.trim() && results.length === 0 ? (
        <div className="capture-search-empty" data-capture-no-results>
          <span className="capture-index">No record found</span>
          <p>Nothing in the current data matches this phrase. Shorten it or try a job number.</p>
          {/* Prázdný stav nese akci, ne výmluvu. Apple, writing: "Provide
              clear next steps on any blank screens." Bez tlačítka by to
              bylo volné pole, které se samo neuklidí. */}
          <Button type="button" variant="text" color="inherit" data-capture-no-results-clear
            onClick={() => { setQuery(""); setCommittedQuery(""); setLimit(PAGE_SIZE); input.current?.focus(); }}>
            Clear the search
          </Button>
        </div>
      ) : (
        <div className="capture-search-empty" data-capture-search-prompt>
          <span className="capture-index">Across the work</span>
          <p>One search covers the business records already in this account.</p>
        </div>
      )}
      {results.length > visible.length && (
        <Button type="button" variant="outlined" color="inherit" data-capture-search-more onClick={() => setLimit((current) => current + PAGE_SIZE)}>
          Show more results
        </Button>
      )}
    </section>
  );
}

function LibraryWorkspace({ model }) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const notes = model.filed.slice(0, limit);
  return (
    <section className="capture-library" data-capture-library>
      <div className="capture-library-header">
        <div>
          <p className="capture-eyebrow">Filed and connected</p>
          <h3>{model.filed.length} {model.filed.length === 1 ? "note" : "notes"}</h3>
        </div>
        <button className="capture-text-link" type="button" onClick={() => navigate("hledani")}>
          Search all records <span aria-hidden="true">→</span>
        </button>
      </div>
      {notes.length ? (
        <ol className="capture-library-list">
          {notes.map((note) => {
            const job = note.vazba ? model.jobsById.get(note.vazba) : null;
            return (
              <li key={note.id} data-capture-filed-note={note.id}>
                <span className="capture-library-date">{dateLabel(note.cas)}</span>
                <div className="capture-library-copy">
                  <strong>{note.text || "Untitled note"}</strong>
                  <p>{noteText(note)}</p>
                  <span>{sourceLabel(note.zdroj)}{job ? ` · ${job.name}` : note.vazba ? " · Linked job unavailable" : " · No job linked"}</span>
                </div>
                {job && <Button type="button" variant="text" data-capture-open-job={job.id} onClick={() => navigate("zakazka", job.id)}>Open job</Button>}
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="capture-empty-state" data-capture-library-empty>
          <span className="capture-index">Nothing filed</span>
          <h3>Your notes stay yours</h3>
          <p>When a note belongs to a job, file it from Inbox. Unfiled notes are never silently moved.</p>
          <Button variant="contained" onClick={() => navigate("hromadka")}>Review Inbox</Button>
        </div>
      )}
      {model.filed.length > notes.length && (
        <Button type="button" variant="text" data-capture-library-more onClick={() => setLimit((current) => current + PAGE_SIZE)}>
          Load more notes
        </Button>
      )}
    </section>
  );
}

export default function CaptureWorkspace({ route = "zapis" }) {
  const [version, setVersion] = useState(0);
  const [savedId, setSavedId] = useState("");
  const model = useMemo(readModel, [version]);
  const [title, description] = TITLES[route] || TITLES.zapis;

  useEffect(() => subscribeDataChanged(() => setVersion((current) => current + 1)), []);
  useEffect(() => {
    setSavedId("");
  }, [route]);

  return (
    <main className="capture-workspace" data-ui="capture-workspace" data-capture-route={route}>
      <header className="capture-header">
        <div>
          <p className="capture-eyebrow">Capture / keep / retrieve</p>
          <VuiTypography component="h2" variant="h3" color="white" fontWeight="bold">{title}</VuiTypography>
          <p className="capture-description">{description}</p>
        </div>
        <div className="capture-header-counts" aria-label="Capture counts">
          <span><strong>{model.inbox.length}</strong> inbox</span>
          <span><strong>{model.filed.length}</strong> filed</span>
        </div>
      </header>
      <WorkspaceTabs route={route} />
      {route === "zapis" && <CaptureForm model={model} onSaved={(id) => setSavedId(id)} onDraftChange={() => setSavedId("")} />}
      {route === "hromadka" && <InboxWorkspace key={route} model={model} version={version} />}
      {route === "hledani" && <SearchWorkspace key={route} version={version} />}
      {route === "knihovna" && <LibraryWorkspace model={model} />}
      {savedId && route === "zapis" && (
        <p className="capture-status" role="status" data-capture-saved={savedId}>
          Note saved to Inbox. <button type="button" onClick={() => navigate("hromadka")}>Review it</button>
        </p>
      )}
    </main>
  );
}
