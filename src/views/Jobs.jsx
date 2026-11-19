/* D87/D98 - obrazovka Jobs s Apple JobInspectorem a zivym checklistem.
   Vsechna data jen ze store.data, zadna vymyslena cisla. UI anglicky, jen ASCII. */
import { useEffect, useMemo, useState } from "react";
import { Button } from "@mui/material";
import { BriefcaseBusiness, ChevronRight, Plus } from "lucide-react";
import BigNumber from "../components/BigNumber";
import Segmented from "../components/Segmented";
import EmptyState from "../components/EmptyState";
import JobForm from "../components/JobForm";
import JobInspector from "../components/JobInspector";
import FocusTimerBar from "../components/FocusTimerBar";
import JobsKanban from "../components/JobsKanban";
import { useStore } from "../data/store";
import { checklistStats } from "../data/finance";
import { money } from "../data/format";
import { jobEffectiveHourlyRate, jobFocusMinutes } from "../data/records";
import {
  JOBS_VIEW_OPTIONS,
  JOB_PHASES,
  readJobsView,
  writeJobsView,
} from "../data/kanban";

/* Poradi fazi je kopii glosare z preview/data.js. Popisky jsou cast UI,
   cisla fazi zustavaji skutecnymi daty z databaze. */
const FAZE_LABELS = JOB_PHASES;

const FAZE_HANDOVER = 5; // predani dila, v UI "In delivery"
const FAZE_PAID = 6; // doplaceno, v UI "Paid"

const FILTERS = ["All", "Active", "Paid"];

/* Faze muze chybet nebo byt retezcem, proto provedeme bezpecny prevod. */
function cisloFaze(job) {
  const f = Number(job && job.faze);
  return Number.isFinite(f) ? f : 0;
}

/* Smazane zakazky se v seznamu ani v metrikach nepocitaji. */
function jeZivy(job) {
  return Boolean(job) && !job.smazano;
}

/* Aktivni = zahajena, ale jeste ne doplacena zakazka. */
function jeAktivni(job) {
  const f = cisloFaze(job);
  return f >= 0 && f < FAZE_PAID;
}

/* Popisek faze pro radek seznamu. */
function statusFaze(job) {
  return FAZE_LABELS[cisloFaze(job)] || "Inquiry";
}

function formatWorked(minutes) {
  if (!minutes || minutes <= 0) return "";
  const hours = Math.round((minutes / 60) * 10) / 10;
  return hours + "h";
}

/* D95/D98/D100 - cely radek otevre JobInspector, ukazuje checklist i odpracovany cas. */
function JobRow({ job, klient, workedMinutes, hourlyRate, onInspect }) {
  const nazev = job.nazev || "Untitled job";
  const faze = statusFaze(job);
  const cena = money(job.cena);
  const chk = checklistStats(job.checklist);
  const workedLabel = formatWorked(workedMinutes);
  const phaseAndTime = [
    faze,
    workedLabel,
    hourlyRate ? money(hourlyRate) + "/h" : "",
  ]
    .filter(Boolean)
    .join(" | ");
  return (
    <button
      type="button"
      className="app-list-item record-row"
      onClick={onInspect}
      aria-label={"Inspect job: " + [nazev, klient, phaseAndTime, cena].join(", ")}
    >
      <span className="app-list-main record-row__grid record-row__grid--job">
        <span className="record-row__name record-row__title-group">
          <span className="record-row__title-text">{nazev}</span>
          {chk.total > 0 ? (
            <span
              className="inspector-chk-badge"
              aria-label={"Checklist " + chk.done + " of " + chk.total}
            >
              {chk.done}/{chk.total}
            </span>
          ) : null}
        </span>
        <span className="app-kpi-hint record-row__client">{klient}</span>
        <span className="app-kpi-hint record-row__phase">{phaseAndTime}</span>
        <span className="app-list-value record-row__price record-row__end">{cena}</span>
      </span>
      <ChevronRight size={16} aria-hidden="true" />
    </button>
  );
}

export default function Jobs({ intent, onConsumeIntent, onNavigate }) {
  const { data, addRecord, updateRecord, removeRecord, logFocusSession, notify } = useStore();
  const [filter, setFilter] = useState("All");
  const [viewMode, setViewMode] = useState(() => readJobsView());
  /* D95 - null = formular zavreny, { job: null } = nova zakazka, { job } = uprava. */
  const [form, setForm] = useState(null);
  const [inspectedJobId, setInspectedJobId] = useState(null);

  const changeViewMode = (nextView) => {
    setViewMode(writeJobsView(nextView));
  };

  useEffect(() => {
    if (!intent) return;
    if (intent.type === "openJob" && intent.jobId) {
      setInspectedJobId(intent.jobId);
      if (typeof onConsumeIntent === "function") onConsumeIntent();
    } else if (intent.type === "newJob") {
      setForm({ job: null, initialClientId: intent.clientId || "" });
      if (typeof onConsumeIntent === "function") onConsumeIntent();
    }
  }, [intent, onConsumeIntent]);

  const jobs = useMemo(
    () => (Array.isArray(data.jobs) ? data.jobs.filter(jeZivy) : []),
    [data.jobs]
  );

  const inspectedJob = useMemo(
    () => (inspectedJobId ? jobs.find((j) => j.id === inspectedJobId) || null : null),
    [jobs, inspectedJobId]
  );

  /* V databazi je zakazky.klient cizi klic na klienti.id. Jmeno se hleda
     i mezi smazanymi klienty, aby radek neukazoval hole id. */
  const clients = Array.isArray(data.clients) ? data.clients : [];
  const jmenoKlienta = (klic) => {
    if (klic === null || klic === undefined || klic === "") return "Unassigned";
    const klient = clients.find((c) => c && c.id === klic);
    return (klient && (klient.jmeno || klient.name)) || String(klic);
  };

  const ulozit = (fields) => {
    if (form.job) updateRecord("jobs", form.job.id, fields);
    else addRecord("jobs", fields);
    setForm(null);
  };

  const smazat = () => {
    if (form && form.job) {
      if (inspectedJobId === form.job.id) setInspectedJobId(null);
      removeRecord("jobs", form.job.id);
    }
    setForm(null);
  };

  const pridat = () => setForm({ job: null });

  const deadlines = Array.isArray(data.deadlines) ? data.deadlines : [];
  const invoices = Array.isArray(data.invoices) ? data.invoices : [];
  const payments = Array.isArray(data.payments) ? data.payments : [];

  const metriky = useMemo(
    () => ({
      active: jobs.filter(jeAktivni).length,
      inDelivery: jobs.filter((job) => cisloFaze(job) === FAZE_HANDOVER).length,
      paid: jobs.filter((job) => cisloFaze(job) === FAZE_PAID).length,
    }),
    [jobs]
  );

  const viditelne = useMemo(() => {
    if (filter === "Active") return jobs.filter(jeAktivni);
    if (filter === "Paid") return jobs.filter((job) => cisloFaze(job) === FAZE_PAID);
    return jobs;
  }, [jobs, filter]);

  return (
    <div>
      {/* HERO: tri big number karty v palete Apple Titanium & Cobalt. */}
      <div className="app-grid">
        <BigNumber
          icon={BriefcaseBusiness}
          label="Active jobs"
          value={metriky.active}
          hint="Not paid yet"
          tone="blue"
        />
        <BigNumber
          icon={BriefcaseBusiness}
          label="In delivery"
          value={metriky.inDelivery}
          hint="Handed over"
          tone="cyan"
        />
        <BigNumber
          icon={BriefcaseBusiness}
          label="Paid"
          value={metriky.paid}
          hint="Fully paid"
          tone="violet"
        />
      </div>

      <FocusTimerBar jobs={jobs} onLogSession={logFocusSession} />

      <section className="app-section">
        <div className="app-section-head record-head">
          <h2>
            <BriefcaseBusiness size={20} aria-hidden="true" /> Jobs
          </h2>
          <div className="record-head__tools">
            <Segmented
              label="Jobs view"
              options={JOBS_VIEW_OPTIONS}
              value={viewMode}
              onChange={changeViewMode}
            />
            <Segmented
              label="Filter jobs"
              options={FILTERS}
              value={filter}
              onChange={setFilter}
            />
            <Button
              variant="contained"
              startIcon={<Plus size={18} aria-hidden="true" />}
              onClick={pridat}
            >
              Add job
            </Button>
          </div>
        </div>

        {jobs.length === 0 ? (
          <EmptyState title="No jobs yet." action={{ label: "Add job", onClick: pridat }} />
        ) : viewMode === "Kanban" ? (
          <JobsKanban
            jobs={viditelne}
            clients={clients}
            phases={FAZE_LABELS}
            onInspect={(job) => setInspectedJobId(job.id)}
            onMovePhase={(id, targetPhase) => updateRecord("jobs", id, { faze: targetPhase })}
          />
        ) : viditelne.length === 0 ? (
          <EmptyState title="No matching jobs." />
        ) : (
          <div className="app-list">
            {viditelne.map((job, index) => (
              <JobRow
                job={job}
                klient={jmenoKlienta(job.klient)}
                workedMinutes={jobFocusMinutes(job)}
                hourlyRate={jobEffectiveHourlyRate(job, data.payments, data.invoices)}
                onInspect={() => setInspectedJobId(job.id)}
                key={job.id || index}
              />
            ))}
          </div>
        )}
      </section>

      {inspectedJob ? (
        <JobInspector
          job={inspectedJob}
          clients={clients}
          deadlines={deadlines}
          invoices={invoices}
          payments={payments}
          phases={FAZE_LABELS}
          onClose={() => setInspectedJobId(null)}
          onEdit={(job) => setForm({ job })}
          onDelete={(id) => {
            removeRecord("jobs", id);
            setInspectedJobId(null);
          }}
          onUpdateJob={(id, patch) => updateRecord("jobs", id, patch)}
          onOpenClient={(clientId) => {
            setInspectedJobId(null);
            if (typeof onNavigate === "function") {
              onNavigate("clients", { type: "openClient", clientId });
            }
          }}
          onAddDeadline={(fields) => addRecord("deadlines", fields)}
          onToggleDeadline={(d) => {
            if (d && d.id) updateRecord("deadlines", d.id, { hotovo: !d.hotovo });
          }}
          onNotify={notify}
        />
      ) : null}

      {form ? (
        <JobForm
          job={form.job}
          initialClientId={form.initialClientId}
          clients={clients}
          phases={FAZE_LABELS}
          onSave={ulozit}
          onDelete={smazat}
          onClose={() => setForm(null)}
        />
      ) : null}
    </div>
  );
}
