/* M1 - Expenses view: nakladove doklady na jednom miste. KPI (mesic/rok/
   uznatelna cast/top kategorie), filtry (rok, kategorie, zakazka, text),
   rozpad per kategorie a mesicne seskupeny seznam s editaci pres sdileny
   PaymentForm (druh expense predvyplnen). Naklady jsou platby - zadna
   nova kolekce. Komentare cesky bez diakritiky, UI anglicky. */
import { useMemo, useState } from "react";
import { ChevronRight, PieChart as PieChartIcon, Plus, Receipt } from "lucide-react";
import EmptyState from "../components/EmptyState";
import PaymentForm from "../components/PaymentForm";
import { pairPaymentWithInvoice } from "../data/paymentPairing";
import { useStore } from "../data/store";
import { localDate } from "../data/records";
import { money } from "../data/format";
import {
  expenseRows,
  expenseKpis,
  expenseCategoryBreakdown,
  filterExpenses,
  groupExpensesByMonth,
} from "../data/expenseLedger";
import { readCompanyProfile } from "../data/companyProfile";

/* Stejny pomocnik jako v Cash: aktivni zaznamy bez smazanych a null. */
function seznam(arr) {
  return (Array.isArray(arr) ? arr : []).filter((row) => row && !row.smazano);
}

const MAX_ROWS = 200;

function monthLabel(key) {
  if (key === "undated") return "Undated";
  const [y, m] = key.split("-");
  const months = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];
  const idx = Number(m) - 1;
  return (months[idx] || m) + " " + y;
}

export default function Expenses() {
  const { data, addRecord, updateRecord, removeRecord, notify, user } = useStore();
  const userId = user && user.id ? user.id : null;

  const payments = useMemo(() => seznam(data && data.payments), [data]);
  const jobs = useMemo(() => seznam(data && data.jobs), [data]);
  const invoices = useMemo(() => seznam(data && data.invoices), [data]);

  const rows = useMemo(() => expenseRows(payments), [payments]);
  const dnes = localDate();
  const kpis = useMemo(() => expenseKpis(rows, dnes), [rows, dnes]);

  const jobNames = useMemo(() => {
    const map = new Map();
    for (const j of jobs) {
      if (j && j.id) map.set(String(j.id), j.nazev || j.name || "Job");
    }
    return map;
  }, [jobs]);

  /* Filtry: rok/kategorie/zakazka/text. Vychozi rok = aktualni, protoze
     evidence se typicky prohlizi po letech; prepnuti na All time je jeden
     krok ve vyberu. */
  const thisYear = Number(dnes.slice(0, 4));
  const [yearFilter, setYearFilter] = useState(String(thisYear));
  const [categoryFilter, setCategoryFilter] = useState("");
  const [jobFilter, setJobFilter] = useState("");
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [paymentForm, setPaymentForm] = useState(null);

  const years = useMemo(() => {
    const set = new Set();
    for (const row of rows) {
      if (row.date) set.add(Number(row.date.slice(0, 4)));
    }
    return [...set].filter((y) => Number.isInteger(y) && y > 0).sort((a, b) => b - a);
  }, [rows]);

  const categories = useMemo(() => {
    const set = new Set();
    for (const row of rows) set.add(row.category);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const jobsWithExpenses = useMemo(() => {
    const ids = new Set(rows.map((r) => r.jobId).filter(Boolean));
    return jobs.filter((j) => j && ids.has(String(j.id)));
  }, [rows, jobs]);

  const filtered = useMemo(
    () =>
      filterExpenses(rows, {
        year: yearFilter === "all" ? null : Number(yearFilter),
        category: categoryFilter || null,
        jobId: jobFilter || null,
        query,
      }),
    [rows, yearFilter, categoryFilter, jobFilter, query]
  );

  const breakdown = useMemo(() => expenseCategoryBreakdown(filtered), [filtered]);
  const breakdownMax = breakdown.length > 0 ? breakdown[0].total : 0;

  const groups = useMemo(() => groupExpensesByMonth(filtered), [filtered]);
  const visibleGroups = useMemo(() => {
    if (showAll) return groups;
    let count = 0;
    const out = [];
    for (const g of groups) {
      if (count >= MAX_ROWS) break;
      const rest = MAX_ROWS - count;
      out.push({ ...g, rows: g.rows.slice(0, rest) });
      count += g.rows.length;
    }
    return out;
  }, [groups, showAll]);
  const hiddenCount = filtered.length - visibleGroups.reduce((sum, g) => sum + g.rows.length, 0);

  const filteringActive = Boolean(categoryFilter || jobFilter || query) || yearFilter !== String(thisYear);

  /* Prefill bez id: PaymentForm pozna novy zaznam (delete/attachment tray
     se drzi podle payment.id), druh expense predvyplnen - pointa view. */
  const openNew = () => setPaymentForm({ payment: { druh: "expense" }, isNew: true });
  const openEdit = (row) => setPaymentForm({ payment: row.payment, isNew: false });

  const ulozitPlatbu = (fields) => {
    const editing = paymentForm && paymentForm.payment && paymentForm.payment.id;
    if (editing) updateRecord("payments", paymentForm.payment.id, fields);
    else addRecord("payments", fields);
    setPaymentForm(null);
    notify(editing ? "Expense updated." : "Expense added.", "success");
    /* Parovani na fakturu musi bezet i odtud - drive zilo jen v Cash view,
       takze platba zadana pres Expenses fakturu nikdy neoznacila (2026-12). */
    pairPaymentWithInvoice({
      fields,
      paymentId: editing || null,
      invoices,
      payments,
      jobs,
      updateRecord,
      notify,
    });
  };

  const smazatPlatbu = () => {
    if (paymentForm && paymentForm.payment && paymentForm.payment.id) {
      removeRecord("payments", paymentForm.payment.id);
      notify("Expense deleted.", "success");
    }
    setPaymentForm(null);
  };

  if (rows.length === 0) {
    return (
      <section className="app-section">
        <EmptyState
          title="No expenses yet"
          detail="Record your first cost - receipts, software, travel. Expenses feed your tax evidence and job margins."
          icon={Receipt}
          action={{ label: "Add expense", onClick: openNew }}
        />
        {paymentForm ? (
          <PaymentForm
            payment={paymentForm.payment}
            jobs={jobs}
            invoices={invoices}
            payments={payments}
            onSave={ulozitPlatbu}
            onDelete={smazatPlatbu}
            onClose={() => setPaymentForm(null)}
            vatPayer={Boolean((readCompanyProfile(undefined, userId) || {}).vatPayer)}
          />
        ) : null}
      </section>
    );
  }

  return (
    <>
      <section className="app-section" aria-labelledby="expenses-kpi-heading">
        <div className="app-section-head record-head">
          <h2 id="expenses-kpi-heading">
            <Receipt size={20} aria-hidden="true" /> Expenses
          </h2>
          <div className="record-head__tools">
            <button type="button" className="app-cta-btn app-cta-btn--primary" onClick={openNew}>
              <Plus size={16} aria-hidden="true" /> Add expense
            </button>
          </div>
        </div>
        <div className="form-stats" aria-label="Expense totals">
          <div className="form-stat">
            <span className="form-stat__label">This month</span>
            <span className="form-stat__value">{money(kpis.monthTotal)}</span>
          </div>
          <div className="form-stat">
            <span className="form-stat__label">This year</span>
            <span className="form-stat__value">{money(kpis.yearTotal)}</span>
          </div>
          <div className="form-stat">
            <span className="form-stat__label">Tax deductible</span>
            <span className="form-stat__value">{money(kpis.deductibleYear)}</span>
          </div>
          <div className="form-stat">
            <span className="form-stat__label">Top category</span>
            <span className="form-stat__value">
              {kpis.topCategory ? kpis.topCategory.name : "—"}
            </span>
            {kpis.topCategory ? (
              <span className="app-kpi-hint">{money(kpis.topCategory.total)} this year</span>
            ) : null}
          </div>
        </div>
      </section>

      <section className="app-section" aria-labelledby="expenses-filter-heading">
        <h2 id="expenses-filter-heading" className="sr-only">
          Filters
        </h2>
        <div className="record-head__tools" role="search">
          <input
            type="search"
            className="app-nav-btn app-search-field"
            placeholder="Search expenses"
            aria-label="Search expenses"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="app-nav-btn"
            aria-label="Filter by year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
          >
            <option value="all">All time</option>
            {years.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>
          <select
            className="app-nav-btn"
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {jobsWithExpenses.length > 0 ? (
            <select
              className="app-nav-btn"
              aria-label="Filter by job"
              value={jobFilter}
              onChange={(e) => setJobFilter(e.target.value)}
            >
              <option value="">All jobs</option>
              {jobsWithExpenses.map((j) => (
                <option key={j.id} value={String(j.id)}>
                  {j.nazev || j.name || "Job"}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      </section>

      {breakdown.length > 1 ? (
        <section className="app-section" aria-labelledby="expenses-breakdown-heading">
          <div className="app-section-head">
            <h2 id="expenses-breakdown-heading">
              <PieChartIcon size={20} aria-hidden="true" /> By category
            </h2>
          </div>
          <div className="expense-breakdown">
            {breakdown.slice(0, 8).map((item) => (
              <button
                type="button"
                key={item.category}
                className="expense-breakdown__row"
                onClick={() =>
                  setCategoryFilter(categoryFilter === item.category ? "" : item.category)
                }
                aria-pressed={categoryFilter === item.category}
                aria-label={
                  "Filter category " + item.category + ", " + money(item.total) + ", " + item.sharePct + "%"
                }
              >
                <span className="expense-breakdown__label">{item.category}</span>
                <span className="expense-breakdown__bar-track" aria-hidden="true">
                  <span
                    className="expense-breakdown__bar"
                    style={{ width: breakdownMax > 0 ? Math.max(2, (item.total / breakdownMax) * 100) + "%" : "2%" }}
                  />
                </span>
                <span className="expense-breakdown__value">{money(item.total)}</span>
                <span className="expense-breakdown__share">{item.sharePct}%</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="app-section" aria-labelledby="expenses-list-heading">
        <div className="app-section-head">
          <h2 id="expenses-list-heading">Records</h2>
          <span className="app-kpi-hint" role="status">
            {filtered.length} {filtered.length === 1 ? "expense" : "expenses"}
            {filteringActive ? " after filters" : ""}
          </span>
        </div>
        {filtered.length === 0 ? (
          <EmptyState
            title="No matching expenses"
            detail="Try widening the year, category or search filter."
          />
        ) : (
          visibleGroups.map((group) => (
            <div className="expense-month-group" key={group.month}>
              <div className="expense-month-group__head">
                <h3>{monthLabel(group.month)}</h3>
                <span className="app-kpi-hint">{money(group.total)}</span>
              </div>
              <div className="app-list">
                {group.rows.map((row) => {
                  const jobName = row.jobId ? jobNames.get(row.jobId) : null;
                  const deductibleShare =
                    row.amountCzk > 0 ? Math.round((row.deductibleCzk / row.amountCzk) * 100) : 100;
                  return (
                    <button
                      type="button"
                      className="app-list-item record-row"
                      key={row.id}
                      onClick={() => openEdit(row)}
                      aria-label={
                        "Edit expense: " +
                        [row.description, row.date || "undated", money(row.amountCzk)].join(", ")
                      }
                    >
                      <span className="app-list-main record-row__grid record-row__grid--payment">
                        <span className="app-kpi-hint record-row__date">{row.date || "—"}</span>
                        <span className="record-row__name">{row.description}</span>
                        <span className="app-kpi-hint record-row__meta">
                          {row.category}
                          {jobName ? " · " + jobName : ""}
                          {deductibleShare < 100 ? " · " + deductibleShare + "% deductible" : ""}
                        </span>
                        <span className="app-list-value record-row__price record-row__end record-amount--out">
                          {money(row.amountCzk)}
                        </span>
                      </span>
                      <ChevronRight size={16} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
        {hiddenCount > 0 ? (
          <button type="button" className="app-list__show-all" onClick={() => setShowAll(true)}>
            Show all {filtered.length} expenses ({hiddenCount} hidden)
          </button>
        ) : null}
      </section>

      {paymentForm ? (
        <PaymentForm
          payment={paymentForm.payment}
          jobs={jobs}
          invoices={invoices}
          payments={payments}
          onSave={ulozitPlatbu}
          onDelete={smazatPlatbu}
          onClose={() => setPaymentForm(null)}
          vatPayer={Boolean((readCompanyProfile(undefined, userId) || {}).vatPayer)}
        />
      ) : null}
    </>
  );
}
