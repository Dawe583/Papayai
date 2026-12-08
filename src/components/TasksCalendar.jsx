/* D105 - Interaktivni mesicni kalendar pro terminy, sliby a splatnosti faktur.
   Zadne zelene odstiny, pouze ASCII a semanticke tokeny. */
import { useMemo, useState } from "react";
import {
  Calendar as CalendarIcon,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileText,
  Plus,
  Square,
} from "lucide-react";
import {
  WEEKDAY_LABELS,
  buildMonthGrid,
  collectCalendarEvents,
  eventsForDay,
  formatMonthTitle,
  shiftMonth,
  yearMonthFromYmd,
} from "../data/calendar";
import { money, weekdayDateLabel } from "../data/format";
import { localDate } from "../data/records";

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

function safeAmount(row) {
  const n = Number(row && (row.castka != null ? row.castka : row.amount));
  return Number.isFinite(n) ? Math.abs(n) : 0;
}

export default function TasksCalendar({
  deadlines = [],
  promises = [],
  invoices = [],
  jobs = [],
  clients = [],
  today = localDate(),
  onToggleDeadline,
  onEditDeadline,
  onTogglePromise,
  onEditPromise,
  onAddDeadlineOnDay,
  onOpenCash,
}) {
  const [selectedDate, setSelectedDate] = useState(() => today);
  const [cursor, setCursor] = useState(() => yearMonthFromYmd(today));

  const eventsByDate = useMemo(
    () => collectCalendarEvents({ deadlines, promises, invoices }, today),
    [deadlines, promises, invoices, today]
  );

  const cells = useMemo(
    () => buildMonthGrid(cursor.year, cursor.month),
    [cursor.year, cursor.month]
  );

  const dayEvents = useMemo(
    () => eventsForDay(eventsByDate, selectedDate),
    [eventsByDate, selectedDate]
  );

  const totalForDay =
    dayEvents.deadlines.length +
    dayEvents.promises.length +
    dayEvents.invoices.length;

  const jobName = (id) => {
    if (!id) return "";
    const found = (jobs || []).find((j) => j && j.id === id);
    return (found && (found.nazev || found.title || found.name)) || "";
  };

  const clientName = (id) => {
    if (!id) return "";
    const found = (clients || []).find((c) => c && c.id === id);
    return (found && (found.jmeno || found.name)) || "";
  };

  function handleSelectDay(cell) {
    setSelectedDate(cell.date);
    if (!cell.inMonth) {
      setCursor(yearMonthFromYmd(cell.date));
    }
  }

  function handleToday() {
    setSelectedDate(today);
    setCursor(yearMonthFromYmd(today));
  }

  return (
    <div className="tasks-calendar-wrap">
      <div className="tasks-calendar" role="region" aria-label="Monthly schedule">
        <div className="tasks-calendar__head">
          <div className="tasks-calendar__title-group">
            <h3 className="tasks-calendar__month">
              <CalendarIcon size={17} aria-hidden="true" />
              <span>{formatMonthTitle(cursor.year, cursor.month)}</span>
            </h3>
            <div className="tasks-calendar__legend" aria-label="Calendar dot legend">
              <span className="tasks-calendar__legend-item">
                <span className="tasks-calendar__dot tasks-calendar__dot--deadline" aria-hidden="true" />
                <span>Deadline</span>
              </span>
              <span className="tasks-calendar__legend-item">
                <span className="tasks-calendar__dot tasks-calendar__dot--promise" aria-hidden="true" />
                <span>Promise</span>
              </span>
              <span className="tasks-calendar__legend-item">
                <span className="tasks-calendar__dot tasks-calendar__dot--invoice" aria-hidden="true" />
                <span>Invoice</span>
              </span>
            </div>
          </div>

          <div className="tasks-calendar__nav" role="group" aria-label="Month navigation">
            <button
              type="button"
              className="calendar-nav-btn"
              aria-label="Previous month"
              onClick={() => setCursor((prev) => shiftMonth(prev.year, prev.month, -1))}
            >
              <ChevronLeft size={16} aria-hidden="true" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              className="calendar-nav-btn calendar-nav-btn--today"
              onClick={handleToday}
            >
              Today
            </button>
            <button
              type="button"
              className="calendar-nav-btn"
              aria-label="Next month"
              onClick={() => setCursor((prev) => shiftMonth(prev.year, prev.month, 1))}
            >
              <span>Next</span>
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="tasks-calendar__weekdays" aria-hidden="true">
          {WEEKDAY_LABELS.map((day) => (
            <div key={day} className="tasks-calendar__dow">
              {day}
            </div>
          ))}
        </div>

        <div className="tasks-calendar__grid" role="grid" aria-label={formatMonthTitle(cursor.year, cursor.month)}>
          {cells.map((cell) => {
            const bucket = eventsByDate[cell.date];
            const hasDeadline = Boolean(bucket && bucket.dots.deadline);
            const hasPromise = Boolean(bucket && bucket.dots.promise);
            const hasInvoice = Boolean(bucket && bucket.dots.invoice);
            const isSelected = cell.date === selectedDate;
            const isToday = cell.date === today;

            const classes = [
              "tasks-calendar__cell",
              cell.inMonth ? "" : "is-outside",
              isToday ? "is-today" : "",
              isSelected ? "is-selected" : "",
            ]
              .filter(Boolean)
              .join(" ");

            return (
              <button
                key={cell.date}
                type="button"
                className={classes}
                aria-pressed={isSelected}
                aria-current={isToday ? "date" : undefined}
                aria-label={cell.date}
                onClick={() => handleSelectDay(cell)}
              >
                <span className="tasks-calendar__daynum">{cell.day}</span>
                <span className="tasks-calendar__dots" aria-hidden="true">
                  {hasDeadline ? (
                    <span className="tasks-calendar__dot tasks-calendar__dot--deadline" />
                  ) : null}
                  {hasPromise ? (
                    <span className="tasks-calendar__dot tasks-calendar__dot--promise" />
                  ) : null}
                  {hasInvoice ? (
                    <span className="tasks-calendar__dot tasks-calendar__dot--invoice" />
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <section className="tasks-calendar__agenda" aria-label={"Schedule for " + selectedDate}>
        <div className="tasks-calendar__agenda-head">
          <div className="tasks-calendar__agenda-titles">
            <h3 className="tasks-calendar__agenda-date">
              {weekdayDateLabel(selectedDate)}
              {selectedDate === today ? " (Today)" : ""}
            </h3>
            <span className="tasks-calendar__agenda-count">
              {totalForDay} {totalForDay === 1 ? "item" : "items"}
            </span>
          </div>

          <button
            type="button"
            className="app-cta-btn app-cta-btn--primary"
            onClick={() => onAddDeadlineOnDay && onAddDeadlineOnDay(selectedDate)}
          >
            <Plus size={16} aria-hidden="true" />
            <span>Add deadline on this day</span>
          </button>
        </div>

        {totalForDay === 0 ? (
          <div className="inspector-empty">
            No deadlines, promises, or unpaid invoices due on {selectedDate}.
          </div>
        ) : (
          <div className="app-list">
            {dayEvents.deadlines.map((d, idx) => {
              const title = text(d.text || d.nazev || d.title).trim() || "Untitled deadline";
              const done = Boolean(d.hotovo);
              const meta = jobName(d.zakazka) || clientName(d.klient) || "Deadline";
              return (
                <div className="app-list-item record-item" key={"dl-" + (d.id || idx)}>
                  <button
                    type="button"
                    className="record-check"
                    aria-pressed={done}
                    aria-label={(done ? "Mark deadline open: " : "Mark deadline done: ") + title}
                    onClick={() => onToggleDeadline && onToggleDeadline(d)}
                  >
                    {done ? (
                      <CheckSquare size={19} aria-hidden="true" />
                    ) : (
                      <Square size={19} aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    className="record-row record-row--embedded"
                    onClick={() => onEditDeadline && onEditDeadline(d)}
                  >
                    <span className="app-list-main record-row__grid record-row__grid--task">
                      <span className={"record-row__name" + (done ? " record-row__name--done" : "")}>
                        {title}
                      </span>
                      <span className="app-kpi-hint record-row__meta">{meta}</span>
                      <span className="app-list-value record-row__end">
                        <span className={"record-badge" + (done ? " record-badge--paid" : " record-badge--deadline")}>
                          {done ? "Done" : "Deadline"}
                        </span>
                      </span>
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
              );
            })}

            {dayEvents.promises.map((p, idx) => {
              const title = text(p.co || p.text || p.title || p.name).trim() || "Untitled promise";
              const fulfilled = Boolean(p.splneno);
              const komu = text(p.komu).trim() || text(clientName(p.klient)).trim();
              return (
                <div className="app-list-item record-item" key={"pr-" + (p.id || idx)}>
                  <button
                    type="button"
                    className="record-check"
                    aria-pressed={fulfilled}
                    aria-label={(fulfilled ? "Reopen promise: " : "Mark promise fulfilled: ") + title}
                    onClick={() => onTogglePromise && onTogglePromise(p)}
                  >
                    {fulfilled ? (
                      <CheckSquare size={19} aria-hidden="true" />
                    ) : (
                      <Square size={19} aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    className="record-row record-row--embedded"
                    onClick={() => onEditPromise && onEditPromise(p)}
                  >
                    <span className="app-list-main record-row__grid record-row__grid--task">
                      <span className={"record-row__name" + (fulfilled ? " record-row__name--done" : "")}>
                        {title}
                      </span>
                      <span className="app-kpi-hint record-row__meta">
                        {komu ? "To: " + komu : "Promise"}
                      </span>
                      <span className="app-list-value record-row__end">
                        <span className={"record-badge" + (fulfilled ? " record-badge--paid" : " record-badge--promise")}>
                          {fulfilled ? "Fulfilled" : "Promise"}
                        </span>
                      </span>
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
              );
            })}

            {dayEvents.invoices.map((inv, idx) => {
              const num = text(inv.cislo || inv.number).trim();
              const desc = text((inv.data && inv.data.popis) || inv.popis || inv.nazev).trim();
              const title = num && desc ? num + " - " + desc : num || desc || "Unpaid invoice";
              const cName = clientName(inv.klient) || "Invoice due";
              return (
                <button
                  key={"inv-" + (inv.id || idx)}
                  type="button"
                  className="app-list-item record-row"
                  onClick={() => onOpenCash && onOpenCash()}
                >
                  <FileText
                    size={17}
                    aria-hidden="true"
                    className="tc-danger"
                  />
                  <span className="app-list-main record-row__grid record-row__grid--invoice">
                    <span className="record-row__name">{title}</span>
                    <span className="app-kpi-hint record-row__client">{cName}</span>
                    <span className="app-list-value money-value record-row__price">
                      {money(safeAmount(inv))}
                    </span>
                    <span className="app-list-value record-row__due record-row__end">
                      <span className="record-badge record-badge--overdue">
                        {inv._overdue ? "Overdue" : "Due"}
                      </span>
                    </span>
                  </span>
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
