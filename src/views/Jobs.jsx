/* D86 - obrazovka Jobs. Vsechna data jen ze store.data.jobs, zadna vymyslena cisla. */
import React, { useMemo, useState } from "react";
import { BriefcaseBusiness, Inbox } from "lucide-react";
import { useStore } from "../data/store";

/* Poradi fazi je kopii glosare z preview/data.js:137. Anglicke popisky jsou
   jen cast UI, cisla fazi zustavaji skutecnymi daty z databaze. */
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

function jeZivy(job) {
  return Boolean(job) && !job.smazano;
}

/* Aktivni = zahajena, ale jeste ne doplacena zakazka. */
function jeAktivni(job) {
  const f = cisloFaze(job);
  return f >= 0 && f < FAZE_PAID;
}

/* Castka se pouze formatuje, nikdy se nevymysli. Rucni znamenko drzi
   ASCII pomlcku, aby se do vystupu nedostal zakazany znak U+2212. */
function formatCena(cena) {
  const n = Number(cena);
  const abs = Math.abs(Number.isFinite(n) ? n : 0);
  const text = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(abs);
  return (n < 0 ? "-" : "") + "CZK " + text;
}

function statusFaze(job) {
  return FAZE_LABELS[cisloFaze(job)] || "Inquiry";
}

function Kpi({ label, value, hint }) {
  return (
    <div className="app-card">
      <span className="app-kpi-label">{label}</span>
      <span className="app-kpi-value">{value}</span>
      {hint ? <span className="app-kpi-hint">{hint}</span> : null}
    </div>
  );
}

function EmptyState({ title }) {
  return (
    <div className="app-empty">
      <Inbox size={32} aria-hidden="true" />
      <h3 className="app-empty-title">{title}</h3>
    </div>
  );
}

export default function Jobs() {
  const { data } = useStore();
  const [filter, setFilter] = useState("All");

  const jobs = useMemo(
    () => (Array.isArray(data.jobs) ? data.jobs.filter(jeZivy) : []),
    [data.jobs]
  );

  const kpi = useMemo(
    () => ({
      total: jobs.length,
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
      <div className="app-grid">
        <Kpi label="Total" value={kpi.total} hint="All jobs" />
        <Kpi label="Active" value={kpi.active} hint="Not paid yet" />
        <Kpi label="In delivery" value={kpi.inDelivery} hint="Handed over" />
        <Kpi label="Paid" value={kpi.paid} hint="Fully paid" />
      </div>

      <section className="app-section">
        <div className="app-section-head">
          <h2>
            <BriefcaseBusiness size={20} aria-hidden="true" /> Jobs
          </h2>
          <div role="group" aria-label="Filter jobs" style={{ display: "flex", gap: "var(--s1)" }}>
            {FILTERS.map((name) => (
              <button
                key={name}
                type="button"
                className="app-nav-btn"
                aria-pressed={filter === name}
                onClick={() => setFilter(name)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>

        {jobs.length === 0 ? (
          <EmptyState title="No jobs yet." />
        ) : viditelne.length === 0 ? (
          <EmptyState title="No matching jobs." />
        ) : (
          <div className="app-list">
            {viditelne.map((job, index) => (
              <div className="app-list-item" key={job.id || index}>
                <div className="app-list-main">
                  <div>{job.nazev || "Untitled job"}</div>
                  <span className="app-kpi-hint">{job.klient || "Unassigned"}</span>
                </div>
                <span className="app-kpi-hint">{statusFaze(job)}</span>
                <span className="app-list-value">{formatCena(job.cena)}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
