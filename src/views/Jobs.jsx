/* D87 - obrazovka Jobs ve stylu WHOOP Strain. Vsechna data jen ze store.data.jobs,
   zadna vymyslena cisla. UI anglicky, komentare cesky, zakazane pomlcky se neobjevi. */
import { useMemo, useState } from "react";
import { Button } from "@mui/material";
import { BriefcaseBusiness, ChevronRight, Plus } from "lucide-react";
import BigNumber from "../components/BigNumber";
import Segmented from "../components/Segmented";
import EmptyState from "../components/EmptyState";
import JobForm from "../components/JobForm";
import FocusTimerBar from "../components/FocusTimerBar";
import { useStore } from "../data/store";
import { money } from "../data/format";
import { jobEffectiveHourlyRate, jobFocusMinutes } from "../data/records";

/* Poradi fazi je kopii glosare z preview/data.js. Popisky jsou cast UI,
   cisla fazi zustavaji skutecnymi daty z databaze. */
const FAZE_LABELS = [
  "Inquiry",
  "Call",
  "Proposal",
  "Deposit",
  "In build",
  "In delivery",
  "Paid",
  "Care",
];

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

/* D95 - radek je skutecne tlacitko, cely radek otevira upravu zakazky.
   klient je uz prelozene jmeno klienta, ne cizi klic. */
function JobRow({ job, klient, workedMinutes, hourlyRate, onEdit }) {
  const nazev = job.nazev || "Untitled job";
  const faze = statusFaze(job);
  const cena = money(job.cena);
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
      onClick={onEdit}
      aria-label={"Edit job: " + [nazev, klient, phaseAndTime, cena].join(", ")}
    >
      <span className="app-list-main record-row__grid record-row__grid--job">
        <span className="record-row__name">{nazev}</span>
        <span className="app-kpi-hint record-row__client">{klient}</span>
        <span className="app-kpi-hint record-row__phase">{phaseAndTime}</span>
        <span className="app-list-value record-row__price record-row__end">{cena}</span>
      </span>
      <ChevronRight size={16} aria-hidden="true" />
    </button>
  );
}

export default function Jobs() {
  const { data, addRecord, updateRecord, removeRecord, logFocusSession } = useStore();
  const [filter, setFilter] = useState("All");
  /* D95 - null = formular zavreny, { job: null } = nova zakazka, { job } = uprava. */
  const [form, setForm] = useState(null);

  const jobs = useMemo(
    () => (Array.isArray(data.jobs) ? data.jobs.filter(jeZivy) : []),
    [data.jobs]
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
    removeRecord("jobs", form.job.id);
    setForm(null);
  };

  const pridat = () => setForm({ job: null });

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
                onEdit={() => setForm({ job })}
                key={job.id || index}
              />
            ))}
          </div>
        )}
      </section>

      {form ? (
        <JobForm
          job={form.job}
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
