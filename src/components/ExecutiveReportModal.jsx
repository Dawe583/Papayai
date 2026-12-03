/* D107 - Apple tiskovy nahled mesicniho executive reportu s PDF tiskem a Markdown exportem.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII a zadna zelena. */
import { useEffect, useMemo, useState } from "react";
import Button from "./ui/Button";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { Check, Copy, Download, FileText, Printer } from "lucide-react";
import { TAX_RESERVE_MODES } from "../data/finance";
import { money, percent } from "../data/format";
import { downloadText } from "../data/export";
import { localDate } from "../data/records";
import { COMPANY_PROFILE_EVENT, readCompanyProfile } from "../data/companyProfile";
import { useStore } from "../data/store";
import { scopedStorage } from "../data/storageScope";
import { buildMonthlyExecutiveReport, formatExecutiveReportMarkdown } from "../data/report";

const TAX_MODE_KEY = "papayai-tax-mode-v1";

function readTaxMode(userId) {
  try {
    const saved = scopedStorage(localStorage, userId).getItem(TAX_MODE_KEY);
    return TAX_RESERVE_MODES.some((m) => m.id === saved) ? saved : "pct_20";
  } catch {
    return "pct_20";
  }
}

export default function ExecutiveReportModal(props) {
  const { user } = useStore();
  const userId = user?.id ?? null;
  return (
    <ExecutiveReportModalForUser
      key={userId === null ? "guest" : "user:" + userId}
      {...props}
      userId={userId}
    />
  );
}

function ExecutiveReportModalForUser({
  data,
  initialMonth,
  initialTaxMode,
  onClose,
  onNotify,
  userId,
}) {
  const [month, setMonth] = useState(
    () => initialMonth || localDate().slice(0, 7)
  );
  const [taxMode, setTaxMode] = useState(() => initialTaxMode || readTaxMode(userId));
  const [companyProfile, setCompanyProfile] = useState(() => readCompanyProfile(undefined, userId));
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const sync = () => setCompanyProfile(readCompanyProfile(undefined, userId));
    window.addEventListener(COMPANY_PROFILE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(COMPANY_PROFILE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const report = useMemo(
    () =>
      buildMonthlyExecutiveReport({
        data,
        month,
        companyProfile,
        taxMode,
      }),
    [data, month, companyProfile, taxMode]
  );

  const markdown = useMemo(() => formatExecutiveReportMarkdown(report), [report]);

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      if (typeof onNotify === "function") {
        onNotify("Markdown report copied", "success");
      }
    } catch {
      if (typeof onNotify === "function") {
        onNotify("Copy failed", "error");
      }
    }
  };

  const handleDownloadMarkdown = () => {
    downloadText(
      markdown,
      "papayai-report-" + report.month + ".md",
      "text/markdown;charset=utf-8"
    );
    if (typeof onNotify === "function") {
      onNotify("Markdown report downloaded", "success");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const entityName =
    companyProfile.companyName || companyProfile.ownerName || "Personal Workspace";
  const entityMeta = [
    companyProfile.ico ? "ICO: " + companyProfile.ico : "",
    companyProfile.dic ? "DIC: " + companyProfile.dic : "",
    companyProfile.vatPayer ? "VAT Payer" : "",
  ]
    .filter(Boolean)
    .join(" | ");

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="md"
      aria-labelledby="executive-report-title"
    >
      <DialogTitle
        id="executive-report-title"
        className="no-print"
        sx={{ display: "flex", alignItems: "center", gap: 1 }}
      >
        <FileText size={20} aria-hidden="true" />
        Monthly Executive Report
      </DialogTitle>

      <DialogContent>
        <div className="form-stack" style={{ paddingTop: "var(--s1)" }}>
          <div className="report-controls no-print">
            <div className="form-field">
              <label className="form-label" htmlFor="exec-report-month">
                Report month
              </label>
              <input
                id="exec-report-month"
                type="month"
                className="form-input"
                value={month}
                onChange={(e) => {
                  if (e.target.value) setMonth(e.target.value);
                }}
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="exec-report-tax">
                Tax reserve mode
              </label>
              <select
                id="exec-report-tax"
                className="form-input"
                value={taxMode}
                onChange={(e) => setTaxMode(e.target.value)}
              >
                {TAX_RESERVE_MODES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} - {m.hint}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="invoice-print-sheet report-print-sheet form-stack">
            <div className="invoice-sheet-header">
              <div>
                <div className="app-label">Executive Summary</div>
                <strong style={{ fontSize: "1.125rem" }}>{report.monthLabel}</strong>
                <div className="app-kpi-hint">
                  Period {report.month} | Generated {report.generatedDate}
                </div>
              </div>
              <div>
                <div className="app-label">Business Entity</div>
                <strong>{entityName}</strong>
                {entityMeta ? <div className="app-kpi-hint">{entityMeta}</div> : null}
                {companyProfile.address ? (
                  <div className="app-kpi-hint">{companyProfile.address}</div>
                ) : null}
              </div>
            </div>

            <div className="form-stack">
              <div className="app-label">Financial Summary</div>
              <div className="form-stats" aria-label="Financial summary">
                <div className="form-stat">
                  <span className="form-stat__label">Income</span>
                  <span className="form-stat__value" style={{ color: "var(--accent-2)" }}>
                    {money(report.income)}
                  </span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Expenses</span>
                  <span className="form-stat__value">{money(report.expenses)}</span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Net profit</span>
                  <span
                    className="form-stat__value"
                    style={{
                      color: report.netProfit < 0 ? "var(--danger)" : "var(--accent-2)",
                    }}
                  >
                    {money(report.netProfit)}
                  </span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Margin</span>
                  <span className="form-stat__value">
                    {report.marginPct !== null ? percent(report.marginPct, 1) : "Not recorded"}
                  </span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Tax reserve (YTD)</span>
                  <span
                    className="form-stat__value"
                    style={{ color: report.taxReserve > 0 ? "var(--warning)" : "var(--text)" }}
                  >
                    {money(report.taxReserve)}
                  </span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Spendable cash</span>
                  <span
                    className="form-stat__value"
                    style={{
                      color: report.spendableCash < 0 ? "var(--danger)" : "var(--accent)",
                    }}
                  >
                    {money(report.spendableCash)}
                  </span>
                </div>
              </div>
            </div>

            <div className="form-stack">
              <div className="app-label">Pipeline &amp; Operations</div>
              <div className="form-stats" aria-label="Pipeline and operations">
                <div className="form-stat">
                  <span className="form-stat__label">Active pipeline</span>
                  <span className="form-stat__value">{money(report.activePipelineValue)}</span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Jobs (new / done)</span>
                  <span className="form-stat__value">
                    {report.newJobsCount} / {report.completedJobsCount}
                  </span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Open invoices</span>
                  <span className="form-stat__value">{money(report.openInvoicesTotal)}</span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Overdue invoices</span>
                  <span
                    className="form-stat__value"
                    style={{
                      color:
                        report.overdueInvoicesCount > 0 ? "var(--danger)" : "var(--text)",
                    }}
                  >
                    {report.overdueInvoicesCount}
                  </span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Focus hours</span>
                  <span className="form-stat__value">{report.focusHours}h</span>
                </div>
                <div className="form-stat">
                  <span className="form-stat__label">Effective rate</span>
                  <span className="form-stat__value">
                    {report.effectiveHourlyRate !== null
                      ? money(report.effectiveHourlyRate) + "/h"
                      : "Not recorded"}
                  </span>
                </div>
              </div>
            </div>

            <div className="form-stack">
              <div className="app-label">Top Clients ({report.topClients.length})</div>
              {report.topClients.length > 0 ? (
                <div className="app-list">
                  {report.topClients.map((client, index) => (
                    <div
                      className="app-list-item report-client-row"
                      key={client.clientId || index}
                    >
                      <span className="app-list-main">
                        <span className="app-label">
                          {index + 1}. {client.name}
                        </span>
                        <span className="app-kpi-hint">
                          Paid: {money(client.paid)} | Invoiced: {money(client.invoiced)}
                        </span>
                      </span>
                      <span className="app-list-value">{money(client.amount)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="app-card app-card--flat">
                  <span className="app-kpi-hint">
                    No client payments or invoices recorded for {report.monthLabel}.
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </DialogContent>

      <DialogActions className="record-form__actions no-print">
        <Button
          variant="outlined"
          startIcon={<Printer size={16} aria-hidden="true" />}
          onClick={handlePrint}
        >
          Print / Save PDF
        </Button>
        <Button
          variant="outlined"
          startIcon={
            copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />
          }
          onClick={handleCopyMarkdown}
        >
          {copied ? "Copied" : "Copy Markdown"}
        </Button>
        <Button
          variant="outlined"
          startIcon={<Download size={16} aria-hidden="true" />}
          onClick={handleDownloadMarkdown}
        >
          Download .md
        </Button>
        <Button variant="contained" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}
