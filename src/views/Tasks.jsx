/* D95 - obrazovka Tasks: terminy / ukoly (deadlines), sliby (promises) a
   pracovni poznamky (notes) na jednom miste bez stareho Capture.
   UI anglicky, komentare cesky bez diakritiky, zadna vymyslena data. */
import { useEffect, useMemo, useState } from "react";
import Button from "../components/ui/Button";
import TextField from "../components/ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "../components/ui/Dialog";
import {
  CalendarClock,
  CheckSquare,
  ChevronRight,
  CircleAlert,
  FileText,
  Pin,
  PinOff,
  Plus,
  Search,
  Square,
  StickyNote,
} from "lucide-react";
import { useStore } from "../data/store";
import {
  isNotePinned,
  localDate,
  noteToDeadlinePayload,
  sortAndFilterNotes,
  toggleNotePinPatch,
  recurringDeadlineSpawn,
  deadlinesToICS,
  postponeDeadlinePatch,
  bulkDeadlinePatch,
  deadlineFields,
} from "../data/records";
import { downloadText } from "../data/export";
import {
  TASK_FILTERS,
  countDeadlineFilters,
  filterDeadlines,
  quickDeadlinePayload,
} from "../data/kanban";
import { deadlineRiskReport } from "../data/deadlineRisk";
import { czechTaxDeadlines, taxCalendarSync } from "../data/taxCalendar.js";
import BigNumber from "../components/BigNumber";
import Card from "../components/Card";
import Segmented from "../components/Segmented";
import EmptyState from "../components/EmptyState";
import TaskForm from "../components/TaskForm";
import PromiseForm from "../components/PromiseForm";
import TasksCalendar from "../components/TasksCalendar";

const TABS = ["Deadlines", "Promises", "Notes"];
const TASK_VIEW_OPTIONS = ["List", "Calendar"];
const PROMISE_FILTERS = ["Open", "Fulfilled", "All"];

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

function jeZivy(rad) {
  return Boolean(rad) && !rad.smazano;
}

function text(hodnota) {
  return hodnota === null || hodnota === undefined ? "" : String(hodnota);
}

function den(hodnota) {
  return hodnota ? String(hodnota).slice(0, 10) : "";
}

function nazevTerminu(rad) {
  return text(rad && (rad.text || rad.nazev || rad.title || rad.ukol)).trim() || "Untitled deadline";
}

function datumTerminu(rad) {
  return den(rad && (rad.deadline || rad.termin));
}

function nazevPoznamky(rad) {
  return text(rad && (rad.text || rad.poznamka || rad.note || rad.content || rad.prepis)).trim();
}

function popisekPriority(priorita) {
  const p = Number(priorita);
  if (p === 1) return "High";
  if (p === 2) return "Week";
  if (p === 3) return "Later";
  return "";
}

function raditTerminy(a, b) {
  const ha = Boolean(a && a.hotovo);
  const hb = Boolean(b && b.hotovo);
  if (ha !== hb) return ha ? 1 : -1;
  const da = datumTerminu(a);
  const db = datumTerminu(b);
  if (da && db && da !== db) return da < db ? -1 : 1;
  if (da && !db) return -1;
  if (!da && db) return 1;
  const pa = Number(a && a.priorita) || 99;
  const pb = Number(b && b.priorita) || 99;
  return pa - pb;
}

function raditSliby(a, b) {
  const sa = Boolean(a && a.splneno);
  const sb = Boolean(b && b.splneno);
  if (sa !== sb) return sa ? 1 : -1;
  const ta = den(a && a.termin);
  const tb = den(b && b.termin);
  if (ta && tb && ta !== tb) return ta < tb ? -1 : 1;
  if (ta && !tb) return -1;
  if (!ta && tb) return 1;
  return 0;
}

function NoteDialog({ note, onSave, onDelete, onClose }) {
  const [value, setValue] = useState(() => nazevPoznamky(note));
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const prazdny = value.trim() === "";

  const odeslat = (event) => {
    event.preventDefault();
    setSubmitted(true);
    if (prazdny) return;
    onSave(value.trim());
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="note-edit-title"
      PaperProps={{ component: "form", onSubmit: odeslat, noValidate: true }}
    >
      <DialogTitle id="note-edit-title">Edit note</DialogTitle>
      <DialogContent>
        <div className="record-form">
          <TextField
            name="noteText"
            label="Note"
            required
            multiline
            minRows={4}
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            error={submitted && prazdny}
            helperText={submitted && prazdny ? "Enter note text." : undefined}
          />
        </div>
      </DialogContent>
      <DialogActions className="record-form__actions">
        {confirming ? (
          <>
            <p className="record-form__confirm" role="alert">
              Delete this note? It will disappear from your workspace.
            </p>
            <Button key="keep" autoFocus onClick={() => setConfirming(false)}>
              Keep note
            </Button>
            <Button key="confirm" color="error" variant="outlined" onClick={onDelete}>
              Delete note
            </Button>
          </>
        ) : (
          <>
            <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
              Delete
            </Button>
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save note
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}

export default function Tasks({ intent, onConsumeIntent, onNavigate }) {
  const { data, addNote, addRecord, updateRecord, removeRecord, notify } = useStore();
  const [tab, setTab] = useState("Deadlines");
  const [viewMode, setViewMode] = useState("List");
  const [deadlineFilter, setDeadlineFilter] = useState("open");
  const [promiseFilter, setPromiseFilter] = useState("Open");
  const [taskForm, setTaskForm] = useState(null);
  const [promiseForm, setPromiseForm] = useState(null);
  const [editingNote, setEditingNote] = useState(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteQuery, setNoteQuery] = useState("");
  const [noteError, setNoteError] = useState("");
  const [quickTitle, setQuickTitle] = useState("");
  const [quickDate, setQuickDate] = useState("");
  const [quickError, setQuickError] = useState("");
  const [poppedId, setPoppedId] = useState(null);
  const [selection, setSelection] = useState([]);


  useEffect(() => {
    if (!intent) return;
    if (intent.type === "newTask") {
      setTab("Deadlines");
      setTaskForm({ task: null });
      if (typeof onConsumeIntent === "function") onConsumeIntent();
    } else if (intent.type === "openTask") {
      setTab("Deadlines");
      if (intent.taskId) {
        const found = seznam(data && data.deadlines).find(
          (d) => d && !d.smazano && d.id === intent.taskId
        );
        if (found) setTaskForm({ task: found });
      }
      if (typeof onConsumeIntent === "function") onConsumeIntent();
    } else if (intent.type === "openPromise") {
      setTab("Promises");
      if (intent.promiseId) {
        const found = seznam(data && data.promises).find(
          (p) => p && !p.smazano && p.id === intent.promiseId
        );
        if (found) setPromiseForm({ promise: found });
      }
      if (typeof onConsumeIntent === "function") onConsumeIntent();
    }
  }, [intent, onConsumeIntent, data]);

  const dnes = localDate();

  const deadlines = useMemo(() => seznam(data && data.deadlines).filter(jeZivy), [data]);

  /* Vlna 23 - cesky danovy kalendar: povinne terminy OSSZ/VZP/FU se rucne
     zadavaji opakovane kazdy rok. Sync detekuje missing a doplni najednou;
     polozky nesou taxKey pro idempotenci (opakovane kliknuti nic neprida). */
  const taxSync = useMemo(
    () => taxCalendarSync(deadlines, new Date().getFullYear() + 1),
    [deadlines]
  );
  const pridatDanoveTerminy = () => {
    if (taxSync.missing.length === 0) return;
    const confirmed = window.confirm(
      "Add " + taxSync.missing.length + " Czech tax deadlines for " + (new Date().getFullYear() + 1) +
      " (OSSZ/VZP monthly advances, income tax advances, tax return)?"
    );
    if (!confirmed) return;
    for (const item of taxSync.missing) {
      /* deadlineFields normalizuje shape (hotovo, zakazka, klient klíče) a
         existingData druhy parametr merge do data - taxKey prežije. */
      const fields = deadlineFields(
        { text: item.label, deadline: item.datum },
        { taxKey: item.key, authority: item.authority, source: "tax-calendar" }
      );
      addRecord("deadlines", fields);
    }
    notify(taxSync.missing.length + " tax deadlines added", "success");
  };
  const promises = useMemo(() => seznam(data && data.promises).filter(jeZivy), [data]);
  const notes = useMemo(() => seznam(data && data.notes).filter(jeZivy), [data]);
  const invoices = useMemo(() => seznam(data && data.invoices).filter(jeZivy), [data]);
  const jobs = useMemo(() => seznam(data && data.jobs), [data]);
  const clients = useMemo(() => seznam(data && data.clients), [data]);

  const jmenoZakazky = (id) => {
    if (!id) return "";
    const job = jobs.find((j) => j && j.id === id);
    return (job && (job.nazev || job.title || job.name)) || String(id);
  };

  const jmenoKlienta = (id) => {
    if (!id) return "";
    const client = clients.find((c) => c && c.id === id);
    return (client && (client.jmeno || client.name)) || String(id);
  };

  const clientNameById = (id) => {
    if (!id) return "";
    const client = clients.find((c) => c && c.id === id);
    return text(client && (client.jmeno || client.name)).trim();
  };

  const metriky = useMemo(() => {
    const openDeadlines = deadlines.filter((u) => !u.hotovo);
    const overdue = openDeadlines.filter((u) => {
      const d = datumTerminu(u);
      return Boolean(d) && d < dnes;
    }).length;
    const activePromises = promises.filter((s) => !s.splneno).length;
    return {
      open: openDeadlines.length,
      overdue,
      promises: activePromises,
    };
  }, [deadlines, promises, dnes]);

  const deadlineCounts = useMemo(
    () => countDeadlineFilters(deadlines, dnes),
    [deadlines, dnes]
  );
  /* Vlna 21 - deadline risk scoring: join deadlines na zakazky s
     estimatedHours a sessions; badge se ukazuje jen pro tight a vyssi. */
  const riskReport = useMemo(
    () => deadlineRiskReport(deadlines, jobs, {}),
    [deadlines, jobs]
  );

  const riskByDeadline = useMemo(() => {
    const map = {};
    for (const item of riskReport.items) {
      if (item.deadlineId) map[String(item.deadlineId)] = item;
    }
    return map;
  }, [riskReport]);


  const viditelneTerminy = useMemo(
    () => filterDeadlines(deadlines, deadlineFilter, dnes),
    [deadlines, deadlineFilter, dnes]
  );

  const viditelneSliby = useMemo(() => {
    const serazene = [...promises].sort(raditSliby);
    if (promiseFilter === "Open") return serazene.filter((s) => !s.splneno);
    if (promiseFilter === "Fulfilled") return serazene.filter((s) => Boolean(s.splneno));
    return serazene;
  }, [promises, promiseFilter]);

  const viditelnePoznamky = useMemo(
    () => sortAndFilterNotes(notes, noteQuery),
    [notes, noteQuery]
  );

  const prepnoutPripnuti = (note) => {
    if (!note || !note.id) return;
    updateRecord("notes", note.id, toggleNotePinPatch(note));
  };

  const prevestNaTermin = (note) => {
    const payload = noteToDeadlinePayload(note);
    if (!payload) return;
    addRecord("deadlines", payload);
    notify("Converted note to task", "success");
  };

  const prepnoutHotovo = (ukol) => {
    if (!ukol || !ukol.id) return;
    const nextDone = !ukol.hotovo;
    if (nextDone) {
      setPoppedId(ukol.id);
      setTimeout(() => {
        setPoppedId((curr) => (curr === ukol.id ? null : curr));
      }, 280);
    }
    updateRecord("deadlines", ukol.id, { hotovo: nextDone });
    /* Opakovany deadline: pri dokonceni se zrodi dalsi instance - mesicni
       uzavierka nebo tydenni report se nikdy nezapomene naplanovat. */
    if (nextDone) {
      const spawn = recurringDeadlineSpawn(ukol);
      if (spawn) {
        addRecord("deadlines", spawn);
        notify("Recurring deadline scheduled for " + spawn.deadline + ".", "success");
      }
    }
  };

  /* Rychly odklad terminu: +1 den nebo +1 tyden jednim klikem bez formulare.
     Patch pocita data vrstva - overdue se posouva od dneska. */
  const posunoutTermin = (ukol, days) => {
    if (!ukol || !ukol.id) return;
    const patch = postponeDeadlinePatch(ukol, days);
    if (!patch) return;
    updateRecord("deadlines", ukol.id, patch);
    notify("Deadline moved to " + patch.deadline, "success");
  };
  /* Hromadne akce nad vybranymi terminy: oznaceni hotovo, posun o tyden,
     zruseni vyberu. Po akci se vyber vycisti a uzivatel dostane toast. */
  const prepnoutVyber = (ukol) => {
    if (!ukol || !ukol.id) return;
    setSelection((curr) =>
      curr.includes(ukol.id) ? curr.filter((id) => id !== ukol.id) : [...curr, ukol.id]
    );
  };

  const hromadneHotovo = async () => {
    const vybrane = deadlines.filter((u) => u && u.id && selection.includes(u.id));
    if (vybrane.length === 0) return;
    await Promise.all(
      vybrane.map((u) => updateRecord("deadlines", u.id, bulkDeadlinePatch(u, { hotovo: true })))
    );
    /* Vlna 36 audit fix: bulk cesta musi spawnout dalsi instanci opakovaneho
       terminu stejne jako jednotlive prepnuti (prepnoutHotovo). Bez toho
       hromadne dokonceni tiche zabije vsechny budouci instance - presne
       scenar, kteremu ma recurrence zabranit. Spawn jen pro polozky, ktere
       jeste hotove nebyly (re-oznaceni uz hotoveho nespawni znovu). */
    let spawned = 0;
    for (const u of vybrane) {
      if (!u || u.hotovo) continue;
      const spawn = recurringDeadlineSpawn(u);
      if (spawn) {
        addRecord("deadlines", spawn);
        spawned += 1;
      }
    }
    setSelection([]);
    notify(
      vybrane.length + " deadline(s) marked done." +
        (spawned > 0 ? " " + spawned + " recurring instance(s) scheduled." : ""),
      "success"
    );
  };

  const hromadnyTyden = async () => {
    const vybrane = deadlines.filter((u) => u && u.id && selection.includes(u.id));
    if (vybrane.length === 0) return;
    await Promise.all(
      vybrane.map((u) => {
        const patch = postponeDeadlinePatch(u, 7);
        return patch ? updateRecord("deadlines", u.id, patch) : null;
      })
    );
    setSelection([]);
    notify(vybrane.length + " deadline(s) postponed by 1 week.", "success");
  };

  const zrusitVyber = () => setSelection([]);


  const rychlePridatTermin = (event) => {
    event.preventDefault();
    /* Audit fix: Enter v textovem inputu muze obejit commit native date inputu
       (WebKit commituje az na blur), state tak muze byt stale. Cteme primo
       z DOM jako fallback, jinak vznikl deadline bez data ("No date"). */
    const formEl = event.currentTarget;
    const domDate = formEl && formEl.querySelector ? formEl.querySelector(".quick-add-bar__date") : null;
    const domTitle = formEl && formEl.querySelector ? formEl.querySelector(".quick-add-bar__input") : null;
    const effDate = (domDate && domDate.value) || quickDate;
    const effTitle = (domTitle && domTitle.value) || quickTitle;
    const payload = quickDeadlinePayload(effTitle, effDate);
    if (!payload) {
      setQuickError(
        effTitle.trim() === ""
          ? "Type a deadline title first."
          : "Choose a valid due date."
      );
      return;
    }
    addRecord("deadlines", payload);
    setQuickTitle("");
    setQuickDate("");
    setQuickError("");
    if (deadlineFilter === "completed" || deadlineFilter === "overdue") {
      setDeadlineFilter("open");
    } else if (deadlineFilter === "today" && payload.deadline !== dnes) {
      setDeadlineFilter("open");
    } else if (deadlineFilter === "upcoming" && (!payload.deadline || payload.deadline <= dnes)) {
      setDeadlineFilter("open");
    }
  };

  const ulozitTermin = (fields) => {
    if (taskForm.task) updateRecord("deadlines", taskForm.task.id, fields);
    else addRecord("deadlines", fields);
    setTaskForm(null);
  };

  const smazatTermin = () => {
    removeRecord("deadlines", taskForm.task.id);
    setTaskForm(null);
  };

  const prepnoutSlib = (slib) => {
    if (!slib || !slib.id) return;
    updateRecord("promises", slib.id, { splneno: slib.splneno ? null : localDate() });
  };

  const ulozitSlib = (fields) => {
    if (promiseForm.promise) updateRecord("promises", promiseForm.promise.id, fields);
    else addRecord("promises", fields);
    setPromiseForm(null);
  };

  const smazatSlib = () => {
    removeRecord("promises", promiseForm.promise.id);
    setPromiseForm(null);
  };

  const pridatPoznamku = (event) => {
    event.preventDefault();
    const cista = noteDraft.trim();
    if (!cista) {
      setNoteError("Write a note before saving.");
      return;
    }
    setNoteError("");
    addNote(cista);
    setNoteDraft("");
  };

  const ulozitPoznamku = (nextText) => {
    if (editingNote && editingNote.id) {
      updateRecord("notes", editingNote.id, { text: nextText });
    }
    setEditingNote(null);
  };

  const smazatPoznamku = () => {
    if (editingNote && editingNote.id) {
      removeRecord("notes", editingNote.id);
    }
    setEditingNote(null);
  };

  return (
    <div>
      {/* Tri KPI karty prehledu praci, terminu a slibu bez zelene barvy. */}
      <div
        className="app-grid"
        style={{ gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}
      >
        <BigNumber
          icon={CalendarClock}
          label="Open deadlines"
          value={metriky.open}
          hint="Remaining tasks"
        />
        <BigNumber
          icon={CircleAlert}
          label="Overdue"
          value={metriky.overdue}
          hint="Past due date"
          tone="cyan"
        />
        <BigNumber
          icon={FileText}
          label="Active promises"
          value={metriky.promises}
          hint="Commitments open"
          tone="violet"
        />
      </div>

      <section className="app-section" aria-label="Workspace sections">
        <div className="tasks-view-bar">
          <Segmented
            label="Tasks sections"
            options={TABS}
            value={tab}
            onChange={(nextTab) => {
              setTab(nextTab);
              setViewMode("List");
            }}
          />
          <Segmented
            label="Tasks display mode"
            options={TASK_VIEW_OPTIONS}
            value={viewMode}
            onChange={setViewMode}
          />
        </div>
      </section>

      {viewMode === "Calendar" ? (
        <section className="app-section" aria-label="Monthly calendar">
          <TasksCalendar
            deadlines={deadlines}
            promises={promises}
            invoices={invoices}
            jobs={jobs}
            clients={clients}
            today={dnes}
            onToggleDeadline={prepnoutHotovo}
            onEditDeadline={(d) => setTaskForm({ task: d })}
            onTogglePromise={prepnoutSlib}
            onEditPromise={(p) => setPromiseForm({ promise: p })}
            onAddDeadlineOnDay={(day) => setTaskForm({ task: null, initialDate: day })}
            onOpenCash={() => onNavigate && onNavigate("cash")}
          />
        </section>
      ) : null}

      {viewMode === "List" && tab === "Deadlines" ? (
        <section className="app-section" aria-labelledby="deadlines-heading">
          <div className="app-section-head record-head">
            <h2 id="deadlines-heading">
              <CalendarClock size={20} aria-hidden="true" /> Deadlines
            </h2>
            <div className="record-head__tools">
              <Button
                variant="contained"
                startIcon={<Plus size={18} aria-hidden="true" />}
                onClick={() => setTaskForm({ task: null })}
              >
                Add deadline
              </Button>
            <button
              type="button"
              className="record-action"
              onClick={pridatDanoveTerminy}
              disabled={taxSync.upToDate}
              title={taxSync.upToDate ? "All tax deadlines already added" : taxSync.missing.length + " Czech tax deadlines missing (OSSZ/VZP advances, tax return)"}
              aria-label="Add Czech tax deadlines"
            >
              {taxSync.upToDate ? "Tax deadlines added" : "Add tax deadlines (" + taxSync.missing.length + ")"}
            </button>
            <button
              type="button"
              className="record-action"
              onClick={() => {
                const ics = deadlinesToICS(deadlines, { invoices });
                downloadText(ics, "papayai-deadlines.ics", "text/calendar;charset=utf-8");
                notify("Calendar file exported - import it into Google or Apple Calendar.", "success");
              }}
              aria-label="Export deadlines and invoice due dates to calendar (ICS)"
            >
              Export to calendar
            </button>
            </div>
          </div>

          <form className="quick-add-bar" onSubmit={rychlePridatTermin} noValidate>
            <div className="quick-add-bar__input-wrap">
              <Plus size={18} aria-hidden="true" />
              <input
                type="text"
                className="quick-add-bar__input"
                placeholder="Add a deadline and press Enter..."
                aria-label="Add a deadline and press Enter"
                value={quickTitle}
                onChange={(e) => {
                  setQuickTitle(e.target.value);
                  if (quickError) setQuickError("");
                }}
              />
            </div>
            <div className="quick-add-bar__controls">
              <input
                type="date"
                className="quick-add-bar__date"
                aria-label="Optional due date"
                value={quickDate}
                onChange={(e) => {
                  setQuickDate(e.target.value);
                  if (quickError) setQuickError("");
                }}
              />
              <button type="submit" className="quick-add-bar__submit">
                Add
              </button>
            </div>
            {quickError ? (
              <p className="quick-add-bar__error" role="alert">
                {quickError}
              </p>
            ) : null}
          </form>

          <div className="filter-pills" role="group" aria-label="Filter deadlines">
            {TASK_FILTERS.map((item) => {
              const active = deadlineFilter === item.id;
              const count = deadlineCounts[item.id] || 0;
              const warnClass =
                item.id === "overdue" && count > 0 ? " filter-pill--warning" : "";
              return (
                <button
                  key={item.id}
                  type="button"
                  className={"filter-pill" + warnClass}
                  aria-pressed={active}
                  onClick={() => setDeadlineFilter(item.id)}
                >
                  <span>{item.label}</span>
                  <span className="filter-pill__count">{count}</span>
                </button>
              );
            })}
          </div>

          {selection.length > 0 ? (
            <div className="bulk-bar" role="group" aria-label="Bulk actions for selected deadlines">
              <span className="bulk-bar__count">{selection.length} selected</span>
              <button type="button" className="record-action" onClick={hromadneHotovo}>
                Mark done
              </button>
              <button type="button" className="record-action" onClick={hromadnyTyden}>
                +1 week
              </button>
              <button type="button" className="record-action" onClick={zrusitVyber}>
                Clear
              </button>
            </div>
          ) : null}

          {deadlines.length === 0 ? (
            <EmptyState
              title="No deadlines yet."
              detail="Type above and press Enter, or use Add deadline for full details."
              action={{ label: "Add deadline", onClick: () => setTaskForm({ task: null }) }}
            />
          ) : viditelneTerminy.length === 0 ? (
            <EmptyState title="No matching deadlines." />
          ) : (
            <div className="app-list">
              {viditelneTerminy.map((u, i) => {
                const nazev = nazevTerminu(u);
                const hotovo = Boolean(u.hotovo);
                const due = datumTerminu(u);
                const poTerminu = !hotovo && Boolean(due) && due < dnes;
                const vazba =
                  jmenoZakazky(u.zakazka) ||
                  jmenoKlienta(u.klient) ||
                  popisekPriority(u.priorita) ||
                  "Unassigned";
                const risk = !hotovo ? riskByDeadline[String(u.id)] : null;
                const showRisk =
                  risk && (risk.risk === "critical" || risk.risk === "at-risk" || risk.risk === "tight");
                const isPopped = poppedId && u.id === poppedId;
                return (
                  <div className="app-list-item record-item record-item--task" key={u.id || i}>
                    <input
                      type="checkbox"
                      className="bulk-select"
                      checked={selection.includes(u.id)}
                      aria-label={"Select deadline: " + nazevTerminu(u)}
                      onChange={() => prepnoutVyber(u)}
                    />
                    <button
                      type="button"
                      className={"record-check" + (isPopped ? " is-checked" : "")}
                      aria-pressed={hotovo}
                      aria-label={(hotovo ? "Mark deadline open: " : "Mark deadline done: ") + nazev}
                      onClick={() => prepnoutHotovo(u)}
                    >
                      {hotovo ? (
                        <CheckSquare size={20} aria-hidden="true" />
                      ) : (
                        <Square size={20} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      className="record-row record-row--embedded"
                      onClick={() => setTaskForm({ task: u })}
                      aria-label={"Edit deadline: " + [nazev, vazba, due || "No due date"].join(", ")}
                    >
                      <span className="app-list-main record-row__grid record-row__grid--task">
                        <span
                          className={
                            "record-row__name" + (hotovo ? " record-row__name--done" : "")
                          }
                        >
                          {nazev}
                        </span>
                        <span className="app-kpi-hint record-row__meta">{vazba}</span>
                        {showRisk ? (
                          <span className="record-row__meta">
                            <span
                              className={"record-badge record-badge--risk-" + risk.risk}
                              title={
                                "Remaining " +
                                risk.remainingHours +
                                "h, needs " +
                                (risk.requiredPerDay === null ? "overtime - past due" : risk.requiredPerDay + "h/day") +
                                " over " +
                                risk.workdaysUntil +
                                " workdays"
                              }
                            >
                              {risk.risk}
                            </span>
                          </span>
                        ) : null}
                        <span className="app-list-value record-row__due record-row__end">
                          {hotovo ? (
                            <span className="record-badge record-badge--paid">Done</span>
                          ) : poTerminu ? (
                            <span className="record-badge record-badge--overdue">
                              Overdue {due}
                            </span>
                          ) : due ? (
                            due
                          ) : (
                            "No date"
                          )}
                        </span>
                      </span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                    {!hotovo && due ? (
                      <>
                        <button
                          type="button"
                          className="record-action"
                          aria-label={"Postpone deadline by 1 day: " + nazev}
                          onClick={() => posunoutTermin(u, 1)}
                        >
                          +1d
                        </button>
                        <button
                          type="button"
                          className="record-action"
                          aria-label={"Postpone deadline by 1 week: " + nazev}
                          onClick={() => posunoutTermin(u, 7)}
                        >
                          +1w
                        </button>
                      </>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {viewMode === "List" && tab === "Promises" ? (
        <section className="app-section" aria-labelledby="promises-heading">
          <div className="app-section-head record-head">
            <h2 id="promises-heading">
              <FileText size={20} aria-hidden="true" /> Promises
            </h2>
            <div className="record-head__tools">
              <Segmented
                label="Filter promises"
                options={PROMISE_FILTERS}
                value={promiseFilter}
                onChange={setPromiseFilter}
              />
              <Button
                variant="contained"
                startIcon={<Plus size={18} aria-hidden="true" />}
                onClick={() => setPromiseForm({ promise: null })}
              >
                Add promise
              </Button>
            </div>
          </div>

          {promises.length === 0 ? (
            <EmptyState
              title="No promises recorded."
              detail="Keep track of commitments made to clients and teammates."
              action={{ label: "Add promise", onClick: () => setPromiseForm({ promise: null }) }}
            />
          ) : viditelneSliby.length === 0 ? (
            <EmptyState title="No matching promises." />
          ) : (
            <div className="app-list">
              {viditelneSliby.map((s, i) => {
                const obsah = text(s.co || s.text || s.title || s.name).trim() || "Untitled promise";
                const splneno = den(s.splneno);
                const jeSplneno = Boolean(splneno);
                const termin = den(s.termin);
                const poTerminu = !jeSplneno && Boolean(termin) && termin < dnes;
                const komu = text(s.komu).trim() || clientNameById(s.klient);
                return (
                  <div className="app-list-item record-item" key={s.id || i}>
                    <button
                      type="button"
                      className="record-check"
                      aria-pressed={jeSplneno}
                      aria-label={
                        (jeSplneno ? "Reopen promise: " : "Mark promise fulfilled: ") + obsah
                      }
                      onClick={() => prepnoutSlib(s)}
                    >
                      {jeSplneno ? (
                        <CheckSquare size={20} aria-hidden="true" />
                      ) : (
                        <Square size={20} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      className="record-row record-row--embedded"
                      onClick={() => setPromiseForm({ promise: s })}
                      aria-label={"Edit promise: " + obsah}
                    >
                      <span className="app-list-main record-row__grid record-row__grid--task">
                        <span
                          className={
                            "record-row__name" + (jeSplneno ? " record-row__name--done" : "")
                          }
                        >
                          {obsah}
                        </span>
                        <span className="app-kpi-hint record-row__meta">
                          {komu ? "To: " + komu : "General"}
                        </span>
                        <span className="app-list-value record-row__due record-row__end">
                          {jeSplneno ? (
                            <span className="record-badge record-badge--paid">
                              Fulfilled {splneno}
                            </span>
                          ) : poTerminu ? (
                            <span className="record-badge record-badge--overdue">
                              Overdue {termin}
                            </span>
                          ) : termin ? (
                            termin
                          ) : (
                            "No date"
                          )}
                        </span>
                      </span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {viewMode === "List" && tab === "Notes" ? (
        <section className="app-section" aria-labelledby="notes-heading">
          <div className="app-section-head record-head">
            <h2 id="notes-heading">
              <StickyNote size={20} aria-hidden="true" /> Notes
            </h2>
            <div className="record-head__tools">
              <label
                className="app-nav-btn app-search-field"
              >
                <Search size={18} aria-hidden="true" />
                <input
                  type="text"
                  value={noteQuery}
                  onChange={(e) => setNoteQuery(e.target.value)}
                  aria-label="Filter notes"
                  placeholder="Filter notes"
                  style={{
                    flex: "1 1 auto",
                    minWidth: 0,
                    border: 0,
                    background: "transparent",
                    color: "inherit",
                    font: "inherit",
                    outline: "none",
                  }}
                />
              </label>
            </div>
          </div>

          <Card>
            <form className="form-stack" onSubmit={pridatPoznamku} noValidate>
              <div className="form-field">
                <label className="form-label" htmlFor="quick-note-input">
                  Quick note
                </label>
                <textarea
                  id="quick-note-input"
                  className="form-textarea"
                  placeholder="Write a meeting note, idea, or follow-up..."
                  value={noteDraft}
                  onChange={(e) => {
                    setNoteDraft(e.target.value);
                    if (noteError) setNoteError("");
                  }}
                />
              </div>
              {noteError ? (
                <p className="form-error" role="alert">
                  {noteError}
                </p>
              ) : null}
              <div className="form-actions-bar">
                <Button type="submit" variant="contained">
                  Save note
                </Button>
              </div>
            </form>
          </Card>

          <div className="app-section">
            {notes.length === 0 ? (
              <EmptyState
                title="No notes yet."
                detail="Saved workspace notes will appear here. Use the form above to write the first one."
                icon={StickyNote}
              />
            ) : viditelnePoznamky.length === 0 ? (
              <EmptyState
                title="No matching notes."
                detail="Try a different search."
                icon={Search}
              />
            ) : (
              <div className="app-list">
                {viditelnePoznamky.map((n, i) => {
                  const obsah = nazevPoznamky(n) || "Untitled note";
                  const datumText = den(n.cas || n.zmeneno) || "Saved";
                  const pinned = isNotePinned(n);
                  return (
                    <div className="app-list-item record-item" key={n.id || i}>
                      <button
                        type="button"
                        className={"record-check note-pin-btn" + (pinned ? " is-pinned" : "")}
                        aria-pressed={pinned}
                        aria-label={(pinned ? "Unpin note: " : "Pin note: ") + obsah}
                        title={pinned ? "Unpin note" : "Pin note"}
                        onClick={() => prepnoutPripnuti(n)}
                      >
                        {pinned ? (
                          <PinOff size={18} aria-hidden="true" />
                        ) : (
                          <Pin size={18} aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        className="record-row record-row--embedded"
                        onClick={() => setEditingNote(n)}
                        aria-label={"Edit note: " + obsah}
                      >
                        <span className="app-list-main record-row__grid record-row__grid--client">
                          <span className="record-row__name record-row__title-group">
                            <span className="record-row__title-text">{obsah}</span>
                            {pinned ? (
                              <span className="note-pin-badge">
                                <Pin size={11} aria-hidden="true" />
                                <span>Pinned</span>
                              </span>
                            ) : null}
                          </span>
                          <span className="app-kpi-hint record-row__contact" />
                          <span className="app-list-value record-row__city record-row__end">
                            {datumText}
                          </span>
                        </span>
                        <ChevronRight size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="record-action"
                        aria-label={"Convert note to task: " + obsah}
                        onClick={() => prevestNaTermin(n)}
                      >
                        -&gt; Task
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {taskForm ? (
        <TaskForm
          task={taskForm.task}
          initialDate={taskForm.initialDate || ""}
          jobs={jobs}
          clients={clients}
          onSave={ulozitTermin}
          onDelete={smazatTermin}
          onClose={() => setTaskForm(null)}
        />
      ) : null}

      {promiseForm ? (
        <PromiseForm
          promise={promiseForm.promise}
          onSave={ulozitSlib}
          onDelete={smazatSlib}
          onClose={() => setPromiseForm(null)}
        />
      ) : null}

      {editingNote ? (
        <NoteDialog
          note={editingNote}
          onSave={ulozitPoznamku}
          onDelete={smazatPoznamku}
          onClose={() => setEditingNote(null)}
        />
      ) : null}
    </div>
  );
}
