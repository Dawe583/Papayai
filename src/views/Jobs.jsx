/* D87 - obrazovka Jobs ve stylu WHOOP Strain. Vsechna data jen ze store.data.jobs,
   zadna vymyslena cisla. UI anglicky, komentare cesky, zakazane pomlcky se neobjevi. */
import React, { useMemo, useState } from "react";
import { BriefcaseBusiness } from "lucide-react";
import BigNumber from "../components/BigNumber";
import Segmented from "../components/Segmented";
import EmptyState from "../components/EmptyState";
import { useStore } from "../data/store";
import { money } from "../data/format";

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

/* Radek seznamu drzi 44 px, stejne jako ostatni obrazovky. */
function JobRow({ job, index }) {
  return (
    <div
      className="app-list-item"
      style={{ boxSizing: "border-box", height: 44, minHeight: 44, padding: "0 var(--s2)" }}
    >
      <div
        className="app-list-main"
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0,1.4fr) minmax(0,1fr) minmax(0,0.9fr) minmax(0,0.9fr)",
          gap: 12,
          alignItems: "center",
        }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 600 }}>
          {job.nazev || "Untitled job"}
        </span>
        <span className="app-kpi-hint" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {job.klient || "Unassigned"}
        </span>
        <span className="app-kpi-hint" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {statusFaze(job)}
        </span>
        <span className="app-list-value" style={{ textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {money(job.cena)}
        </span>
      </div>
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
      {/* HERO: tri big number karty v barvach WHOOP. */}
      <div className="app-grid">
        <BigNumber
          icon={BriefcaseBusiness}
          label="Active jobs"
          value={metriky.active}
          hint="Not paid yet"
          tone="lime"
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

      <section className="app-section">
        <div className="app-section-head">
          <h2>
            <BriefcaseBusiness size={20} aria-hidden="true" /> Jobs
          </h2>
          <Segmented
            label="Filter jobs"
            options={FILTERS}
            value={filter}
            onChange={setFilter}
          />
        </div>

        {jobs.length === 0 ? (
          <EmptyState title="No jobs yet." />
        ) : viditelne.length === 0 ? (
          <EmptyState title="No matching jobs." />
        ) : (
          <div className="app-list">
            {viditelne.map((job, index) => (
              <JobRow job={job} index={index} key={job.id || index} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
