/* D102 - interaktivni Apple Kanban board pro 5 sloupcu pipeline (8 fazi).
   HTML5 Drag & Drop na desktopu + Pointer Events drag pro touch/pen
   (long-press aktivace, floating clone, hit-test sloupcu) + 1-tap Next
   stage tlacitko pro klavesnici. Jen ASCII. */
import { useEffect, useMemo, useRef, useState } from "react";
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
  /* Touch/pen drag pres Pointer Events. longPress: aktivace po 350ms drzeni
     nebo 10px pohybu (drive je to scroll). floating clone se renderuje jako
     fixed overlay a hit-testuje sloupce pres elementFromPoint. */
  const [touchDrag, setTouchDrag] = useState(null); // { job, x, y, dx, dy, w, h }
  const pressRef = useRef(null);
  const boardRef = useRef(null);

  const columns = useMemo(() => groupJobsIntoKanban(jobs), [jobs]);
  const wipColumns = useMemo(
    () => wipLimitStatusByColumn(jobs, KANBAN_WIP_LIMITS),
    [jobs]
  );

  /* Behem aktivniho touch dragu zablokovat scroll - jinak ho browser prevezme
     z passive listeneru a drag se ztrati. Non-passive touchmove s preventDefault
     je jediny spolehlivy zpusob; vaze se jen na aktivni drag, takze bezne
     scrollovani boardu zustava. */
  useEffect(() => {
    if (!touchDrag) return undefined;
    const prevent = (e) => {
      e.preventDefault();
    };
    document.addEventListener("touchmove", prevent, { passive: false });
    return () => document.removeEventListener("touchmove", prevent);
  }, [touchDrag]);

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

  /* Spolecne drop rozhodnuti pro obe cesty (HTML5 i pointer). */
  const dropJobIntoColumn = (job, col) => {
    if (!job || !col || typeof onMovePhase !== "function") return;
    const currentPhase = normalizeJobPhase(job);
    if (col.phases.includes(currentPhase)) return;
    onMovePhase(job.id, col.targetPhase);
  };

  const cancelPress = () => {
    if (pressRef.current && pressRef.current.timer) {
      window.clearTimeout(pressRef.current.timer);
    }
    pressRef.current = null;
  };

  const handlePointerDown = (e, job) => {
    /* Jen touch/pen - mys ma HTML5 DnD. Bez jobu se neda tahat. */
    if (e.pointerType === "mouse" || !job || !job.id) return;
    const rect = e.currentTarget.getBoundingClientRect();
    pressRef.current = {
      job,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
      w: rect.width,
      h: rect.height,
      active: false,
      timer: window.setTimeout(() => {
        const p = pressRef.current;
        if (!p || p.job.id !== job.id) return;
        p.active = true;
        setTouchDrag({ job, x: p.startX, y: p.startY, dx: p.dx, dy: p.dy, w: p.w, h: p.h });
        setDraggedJobId(job.id);
      }, 350),
    };
  };

  const handlePointerMove = (e) => {
    const p = pressRef.current;
    if (!p || e.pointerId !== p.pointerId) return;
    const moved = Math.hypot(e.clientX - p.startX, e.clientY - p.startY);
    if (!p.active) {
      /* Vyrazny pohyb pred aktivaci = scroll, drag aktivuj jen po long-press.
         Timer se nerusi - i pohybujici se drzeni po 350ms zahaji drag. */
      if (moved > 200) cancelPress();
      return;
    }
    setTouchDrag((prev) => (prev ? { ...prev, x: e.clientX, y: e.clientY } : prev));
    /* Hit-test sloupce pod prstem. */
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const colEl = el && el.closest ? el.closest("[data-kanban-col]") : null;
    const colId = colEl ? colEl.getAttribute("data-kanban-col") : null;
    if (colId !== dropColId) setDropColId(colId);
    /* Auto-scroll boardu u hran - horizontální kanban na mobilu. */
    const board = boardRef.current;
    if (board) {
      const br = board.getBoundingClientRect();
      if (e.clientX > br.right - 48) board.scrollLeft += 10;
      else if (e.clientX < br.left + 48) board.scrollLeft -= 10;
    }
  };

  const handlePointerEnd = (e) => {
    const p = pressRef.current;
    if (!p || (e && e.pointerId !== p.pointerId)) {
      if (!e) cancelPress();
      return;
    }
    const wasActive = p.active;
    cancelPress();
    if (!wasActive) return;
    const el = e ? document.elementFromPoint(e.clientX, e.clientY) : null;
    const colEl = el && el.closest ? el.closest("[data-kanban-col]") : null;
    const colId = colEl ? colEl.getAttribute("data-kanban-col") : null;
    const col = colId ? columns.find((c) => c.id === colId) : null;
    if (col) dropJobIntoColumn(p.job, col);
    setTouchDrag(null);
    setDraggedJobId(null);
    setDropColId(null);
  };


  return (
    <div
      className="kanban-board"
      role="region"
      aria-label="Jobs pipeline board"
      ref={boardRef}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={() => handlePointerEnd(null)}
    >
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
            data-kanban-col={col.id}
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
                      onPointerDown={(e) => handlePointerDown(e, job)}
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
      {touchDrag ? (
        <div
          className="kanban-card kanban-card--touch-ghost"
          style={{
            position: "fixed",
            left: touchDrag.x - touchDrag.dx,
            top: touchDrag.y - touchDrag.dy,
            width: touchDrag.w,
            zIndex: 1500,
            pointerEvents: "none",
          }}
          aria-hidden="true"
        >
          <div className="kanban-card__top" style={{ padding: "10px 12px 0" }}>
            <span className="kanban-card__phase">{phaseLabel(normalizeJobPhase(touchDrag.job))}</span>
          </div>
          <h4 className="kanban-card__title" style={{ padding: "0 12px 10px" }}>
            {touchDrag.job.nazev || "Untitled job"}
          </h4>
        </div>
      ) : null}
    </div>
  );
}
