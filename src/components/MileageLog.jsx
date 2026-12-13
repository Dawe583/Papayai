import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { mileageEntries, mileageLogCsv, mileageLogSummary } from "../data/mileage";
import { downloadText } from "../data/export";
import Button from "./ui/Button";

const czk = new Intl.NumberFormat("en-US", { style: "currency", currency: "CZK" });
const trips = (count) => count + (count === 1 ? " trip" : " trips");

export default function MileageLog({ payments, today, notify }) {
  const [selectedYear, setSelectedYear] = useState("all");
  const entries = useMemo(() => mileageEntries(payments), [payments]);
  const years = useMemo(() => {
    const found = new Set();
    for (const { date } of entries) {
      if (/^\d{4}-/.test(date)) found.add(date.slice(0, 4));
    }
    return [...found].sort().reverse();
  }, [entries]);
  // Po smazani posledni jizdy roku nesmi zustat neviditelny filtr.
  const year = years.includes(selectedYear) ? selectedYear : "all";
  const visible = useMemo(() => year === "all" ? entries : entries.filter((e) => e.date.startsWith(year + "-")), [entries, year]);
  const summary = useMemo(() => mileageLogSummary(visible), [visible]);
  if (!summary.count) return null;

  function exportLog() {
    const period = year === "all" ? today : year;
    downloadText(mileageLogCsv(visible, summary), `papayai-mileage-log-${period}.csv`, "text/csv;charset=utf-8");
    notify(`Mileage log exported - ${trips(summary.count)}.`, "success");
  }

  return (
    <section className="app-card mileage-log" aria-label="Mileage log">
      <div className="mileage-log__head">
        <h2>Mileage log</h2>
        <select className="form-input" name="mileageYear" aria-label="Mileage year" value={year} onChange={(e) => setSelectedYear(e.target.value)}>
          <option value="all">All time</option>
          {years.map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
        <Button variant="outlined" size="small" startIcon={<Download size={16} aria-hidden="true" />} onClick={exportLog}>
          Export mileage CSV
        </Button>
      </div>
      <div className="mileage-log__row" aria-live="polite" aria-atomic="true">
        <span>{trips(summary.count)}</span>
        <span>{summary.totalKm} km</span>
        <span className="money-value">{czk.format(summary.totalAmountCzk)}</span>
      </div>
      {summary.mismatchCount > 0 && (
        <p className="form-hint form-error" role="alert">
          Mileage discrepancies: {summary.mismatchCount}. The CSV shows both amounts. Open the payment to review the reimbursement.
        </p>
      )}
      <details>
        <summary>Monthly breakdown</summary>
        {summary.byMonth.map((m) => (
          <div className="mileage-log__row" key={m.month}>
            <span>{m.month === "unknown" ? "Undated" : m.month} · {trips(m.count)}</span>
            <span>{m.km} km</span>
            <span className="money-value">{czk.format(m.amountCzk)}</span>
          </div>
        ))}
      </details>
    </section>
  );
}
