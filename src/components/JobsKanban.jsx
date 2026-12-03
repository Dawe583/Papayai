/* D102 - interaktivni Apple Kanban board pro 5 sloupcu pipeline (8 fazi).
   HTML5 Drag & Drop + 1-tap Next stage tlacitko pro mobil a klavesnici. Jen ASCII. */
import { useMemo, useState } from "react";
import { ArrowRight, CalendarClock, CheckSquare } from "lucide-react";
import { checklistStats } from "../data/finance";
import { money } from "../data/format";
import {
  groupJobsIntoKanban,
  wipLimitStatusByColumn,
  jobDeadlineState,
  nextColumnForPhase,
  normalizeJobPhase,
  phaseLabel,
} from "../data/kanban";

/* WIP limits per faze (cislo faze -> max pocet aktivnich zakazek). Zatim
   hardcoded; pozdeji muze byt configurable v Settings.
   Faze: 4 = In build, 5 = In delivery - tam se focus nejvic ztraci. */
export const KANBAN_WIP_LIMITS = { 0: 4, 1: 4, 2: 3, 3: 3, 4: 3, 5: 3 };

export default function JobsKanban({
  jobs,
  clients,
  phases,
  onInspect,
  onMovePhase,
}) {
  const [draggedJobId, setDraggedJobId] = useState(null);
  const [dropColId, setDropColId] = useState(null);

  const columns = useMemo(() => groupJobsIntoKanban(jobs), [jobs]);
  const wipColumns = useMemo(
    () => wipLimitStatusByColumn(jobs, KANBAN_WIP_LIMITS),
    [jobs]
  );

  const clientName = (clientId) => {
    if (clientId === null || clientId === undefined || clientId === "") {
      return "Unassigned";
    }
    const found = (clients || []).find((c) => c && c.id === clientId);
    return (found && (found.jmeno || found.name)) || String(clientId);
  };

  const handleDragStart = (event, job) => {
    if (!job || !job.id) return;
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(job.id));
    setDraggedJobId(job.id);
  };

  const handleDragEnd = () => {
    setDraggedJobId(null);
    setDropColId(null);
  };

  const handleDragOver = (event, colId) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dropColId !== colId) {
      setDropColId(colId);
    }
  };

  const handleDragLeave = (event, colId) => {
    if (dropColId === colId && !event.currentTarget.contains(event.relatedTarget)) {
      setDropColId(null);
    }
  };

  const handleDrop = (event, col) => {
    event.preventDefault();
    const droppedId = event.dataTransfer.getData("text/plain") || draggedJobId;
    setDraggedJobId(null);
    setDropColId(null);
    if (!droppedId || typeof onMovePhase !== "function") return;
    const job = (jobs || []).find((j) => j && String(j.id) === String(droppedId));
    if (!job) return;
    const currentPhase = normalizeJobPhase(job);
    if (col.phases.includes(currentPhase)) return;
    onMovePhase(job.id, col.targetPhase);
  };

  return (
    <div className="kanban-board" role="region" aria-label="Jobs pipeline board">
      {columns.map((col) => {
        const isDropTarget = dropColId === col.id;
        const wip = wipColumns.find((w) => w.id === col.id) || null;
        const wipClass =
          wip && wip.status === "over-limit"
            ? "kanban-col__count kanban-col__count--over-limit"
            : wip && wip.status === "at-limit"
              ? "kanban-col__count kanban-col__count--at-limit"
              : "kanban-col__count";
        const countLabel =
          wip && wip.limit !== null ? wip.count + "/" + wip.limit : String(col.count);
        return (
          <section
            key={col.id}
            className={
              "kanban-col kanban-col--" +
              col.tone +
              (isDropTarget ? " is-drop-target" : "")
            }
            aria-label={col.title + " column, " + col.count + " jobs"}
            onDragOver={(e) => handleDragOver(e, col.id)}
            onDragLeave={(e) => handleDragLeave(e, col.id)}
            onDrop={(e) => handleDrop(e, col)}
          >
            <header className="kanban-col__head">
              <div className="kanban-col__title-row">
                <h3 className="kanban-col__title">{col.title}</h3>
                <span
                  className={wipClass}
                  aria-label={
                    wip && wip.limit !== null
                      ? col.count + " of max " + wip.limit + " jobs"
                      : col.count + " jobs"
                  }
                  title={wip && wip.limit !== null ? "WIP limit " + wip.limit : undefined}
                >
                  {countLabel}
                </span>
              </div>
              <span className="kanban-col__sum">
                {col.pricedCount > 0 ? money(col.totalValue) : money(0)}
              </span>
            </header>

            <div className="kanban-col__list">
              {col.jobs.length === 0 ? (
                <div className="kanban-col__empty">
                  {isDropTarget ? "Drop job here" : "No jobs in " + col.title}
                </div>
              ) : (
                col.jobs.map((job, idx) => {
                  const title = job.nazev || "Untitled job";
                  const klient = clientName(job.klient);
                  const hasPrice =
                    job.cena !== null && job.cena !== undefined && job.cena !== "";
                  const priceLabel = hasPrice ? money(job.cena) : "No price";
                  const stageLabel = phaseLabel(job, phases);
                  const deadline = jobDeadlineState(job);
                  const chk = checklistStats(job.checklist);
                  const nextCol = nextColumnForPhase(job);
                  const isDragging =
                    draggedJobId !== null && String(draggedJobId) === String(job.id);

                  const deadlineChipClass =
                    deadline && deadline.status === "overdue"
                      ? "kanban-chip kanban-chip--overdue"
                      : deadline &&
                          (deadline.status === "today" || deadline.status === "soon")
                        ? "kanban-chip kanban-chip--warning"
                        : "kanban-chip";

                  return (
                    <article
                      key={job.id || idx}
                      className={"kanban-card" + (isDragging ? " is-dragging" : "")}
                      draggable={Boolean(job.id)}
                      onDragStart={(e) => handleDragStart(e, job)}
                      onDragEnd={handleDragEnd}
                    >
                      <button
                        type="button"
                        className="kanban-card__body"
                        onClick={() => {
                          if (typeof onInspect === "function") onInspect(job);
                        }}
                        aria-label={
                          "Inspect job: " + [title, klient, stageLabel, priceLabel].join(", ")
                        }
                      >
                        <div className="kanban-card__top">
                          <span className="kanban-card__phase">{stageLabel}</span>
                          {/* Unslop: "No price" neni hodnota - renderuje se jako
                              tiche metadata misto tučného textu. Skutečná cena
                              zustava plne viditelna. */}
                          <span className={"kanban-card__price" + (hasPrice ? "" : " kanban-card__price--empty")}>{priceLabel}</span>
                        </div>

                        <h4 className="kanban-card__title">{title}</h4>
                        <span className="kanban-card__client">{klient}</span>

                        {deadline ? (
                          <div className="kanban-card__chips">
                            <span className={deadlineChipClass}>
                              <CalendarClock size={12} aria-hidden="true" />
                              {deadline.label}
                            </span>
                          </div>
                        ) : null}

                        {chk.total > 0 ? (
                          <div
                            className="kanban-card__progress"
                            aria-label={"Checklist " + chk.done + " of " + chk.total}
                          >
                            <div className="kanban-card__progress-meta">
                              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                <CheckSquare size={12} aria-hidden="true" />
                                Checklist
                              </span>
                              <span>
                                {chk.done}/{chk.total}
                              </span>
                            </div>
                            <div className="kanban-card__progress-track">
                              <div
                                className="kanban-card__progress-fill"
                                style={{ width: String(chk.pct || 0) + "%" }}
                              />
                            </div>
                          </div>
                        ) : null}
                      </button>

                      {nextCol && job.id ? (
                        <div className="kanban-card__footer">
                          <button
                            type="button"
                            className="kanban-card__next"
                            onClick={() => {
                              if (typeof onMovePhase === "function") {
                                onMovePhase(job.id, nextCol.targetPhase);
                              }
                            }}
                            aria-label={"Move " + title + " to " + nextCol.title}
                          >
                            <span>Next stage</span>
                            <ArrowRight size={13} aria-hidden="true" />
                          </button>
                        </div>
                      ) : null}
                    </article>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
