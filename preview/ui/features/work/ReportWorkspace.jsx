import { useState } from "react";
import { Alert, Button } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { serializujReport } from "../../work-runtime.mjs";

const EXPORTS = Object.freeze([
  Object.freeze({ format: "csv", label: "Download CSV", mime: "text/csv;charset=utf-8", extension: "csv" }),
  Object.freeze({ format: "json", label: "Download JSON", mime: "application/json;charset=utf-8", extension: "json" }),
  Object.freeze({ format: "markdown", label: "Download Markdown", mime: "text/markdown;charset=utf-8", extension: "md" })
]);

function DataTable({ label, columns, rows, emptyText }) {
  return (
    <VuiBox component="section" aria-label={label} sx={theme => ({ minWidth: 0, overflowX: "auto", "& table": { width: "100%", borderCollapse: "collapse", textAlign: "left" }, "& th, & td": { padding: "10px 8px", borderBottom: `1px solid ${theme.palette.divider}`, verticalAlign: "top", overflowWrap: "anywhere" }, "& th": { whiteSpace: "nowrap" } })}>
      <VuiTypography component="h3" variant="h6" color="white" fontWeight="bold" mb={1}>{label}</VuiTypography>
      {rows.length ? (
        <table>
          <thead><tr>{columns.map(column => <th key={column.key} scope="col">{column.label}</th>)}</tr></thead>
          <tbody>{rows.map(row => (
            <tr key={row.id}>
              {columns.map(column => <td key={column.key}>{row[column.key]}</td>)}
            </tr>
          ))}</tbody>
        </table>
      ) : <VuiTypography variant="body2" color="text">{emptyText}</VuiTypography>}
    </VuiBox>
  );
}

function MetricLine({ label, value, scope }) {
  return (
    <VuiBox component="div" sx={{ py: 1.5, borderBottom: "1px solid", borderColor: "divider" }}>
      <VuiTypography component="dt" variant="caption" color="text">{label}</VuiTypography>
      <VuiTypography component="dd" variant="h5" color="white" fontWeight="bold" sx={{ m: 0, fontVariantNumeric: "tabular-nums" }}>{value}</VuiTypography>
      <VuiTypography component="dd" variant="caption" color="text" sx={{ m: 0 }}>{scope}</VuiTypography>
    </VuiBox>
  );
}

function download(report, fileFormat) {
  const definition = EXPORTS.find(item => item.format === fileFormat);
  if (!definition) return false;
  const content = serializujReport(report, definition.format);
  const blob = new Blob([content], { type: definition.mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `papayai-report-${report.period.from}-${report.period.to}.${definition.extension}`;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}

export default function ReportWorkspace({ model, onPeriodChange }) {
  const [exportMessage, setExportMessage] = useState("");
  if (model?.state !== "ready") {
    return <Alert severity={model?.state === "error" ? "error" : "info"} role="status">{model?.message || "Report data is unavailable."}</Alert>;
  }

  const handleDownload = format => {
    try {
      download(model, format);
      setExportMessage(`${format.toUpperCase()} report downloaded.`);
    } catch {
      setExportMessage("The report could not be exported.");
    }
  };
  const invoiceRows = model.invoices.map(row => ({
    id: row.id,
    number: row.number,
    name: row.name,
    amountText: row.amountText,
    issuedLabel: row.issuedLabel,
    currentStatus: row.currentStatus
  }));
  const costRows = model.expenses.map(row => ({
    id: row.id,
    name: row.name,
    kind: row.kind,
    amountText: row.amountText,
    dateLabel: row.dateLabel
  }));
  const eventRows = model.phaseChanges.map(row => ({
    id: row.id,
    name: row.name,
    phase: row.phase,
    dateLabel: row.dateLabel,
    origin: row.initial ? "Job created" : "Phase change"
  }));
  const promiseRows = model.promises.map(row => ({
    id: row.id,
    name: row.name,
    dateLabel: row.dateLabel,
    estimate: row.estimated ? "Estimated" : "Recorded"
  }));

  return (
    <VuiBox component="article" aria-label="Report workspace" display="grid" gap={2.5} minWidth={0}>
      <VuiBox component="header" display="flex" flexWrap="wrap" justifyContent="space-between" alignItems="flex-end" gap={2} sx={{ pb: 2, borderBottom: "1px solid", borderColor: "divider" }}>
        <VuiBox>
          <VuiTypography variant="overline" color="text">Papayai report</VuiTypography>
          <VuiTypography component="h2" variant="h4" color="white" fontWeight="bold">{model.period.label}</VuiTypography>
          <VuiTypography variant="body2" color="text">{model.period.from} to {model.period.to}</VuiTypography>
        </VuiBox>
        <VuiBox display="flex" flexWrap="wrap" gap={1} alignItems="center">
          <label htmlFor="report-period">Period</label>
          <select id="report-period" aria-label="Report period" value={model.period.key} onChange={event => onPeriodChange?.(event.target.value)} style={{ minHeight: 44, padding: "0 12px", borderRadius: 8 }}>
            {model.periodOptions.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
          </select>
        </VuiBox>
      </VuiBox>

      <Alert severity="info" role="note">
        <strong>Activity:</strong> {model.scope.activity} <strong>Cash:</strong> {model.scope.cash} <strong>Costs:</strong> {model.scope.costs}
      </Alert>
      <Alert severity={model.sourceStatus.includes("waiting") || model.sourceStatus.includes("not connected") ? "warning" : "info"} role="status">
        Source status: {model.sourceStatus}
      </Alert>

      <VuiBox component="dl" aria-label="Report summary" display="grid" gap={2} sx={{ m: 0, gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" } }}>
        <MetricLine label="Invoices issued" value={`${model.metrics.issuedAmountText} · ${model.metrics.invoiceCount}`} scope="Issued in the selected period; current profile and ownerless records." />
        <MetricLine label="Cash received" value={`${model.metrics.cashReceivedAmountText} · ${model.metrics.cashReceivedCount}`} scope="Account-wide; grouped by payment date, not invoice date." />
        <MetricLine label="Costs recorded" value={model.metrics.accountCostsAmountText} scope="Account-wide; costs have no owner field." />
      </VuiBox>

      <VuiBox component="section" aria-label="Invoice and cost records" display="grid" gap={3} sx={{ gridTemplateColumns: { xs: "minmax(0, 1fr)", xl: "minmax(0, 1.2fr) minmax(0, 0.8fr)" } }}>
        <DataTable label="Invoices issued in this period" columns={[{ key: "number", label: "Invoice" }, { key: "name", label: "Job" }, { key: "amountText", label: "Amount" }, { key: "issuedLabel", label: "Issued" }, { key: "currentStatus", label: "Payment status" }]} rows={invoiceRows} emptyText="No invoices were issued in this period." />
        <DataTable label="Costs recorded in this period" columns={[{ key: "name", label: "Cost" }, { key: "kind", label: "Category" }, { key: "amountText", label: "Amount" }, { key: "dateLabel", label: "Date" }]} rows={costRows} emptyText="No costs were recorded in this period." />
      </VuiBox>

      <VuiBox component="section" aria-label="Work record details" display="grid" gap={3} sx={{ gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" } }}>
        <DataTable label={`Job activity · ${model.metrics.phaseChangeCount}`} columns={[{ key: "name", label: "Job" }, { key: "phase", label: "Phase" }, { key: "dateLabel", label: "Date" }, { key: "origin", label: "Event" }]} rows={eventRows} emptyText="No job activity was recorded in this period." />
        <DataTable label={`Promise activity · ${model.metrics.promiseCount}`} columns={[{ key: "name", label: "Promise" }, { key: "dateLabel", label: "Date" }, { key: "estimate", label: "Record" }]} rows={promiseRows} emptyText="No promises were recorded in this period." />
      </VuiBox>

      <VuiBox component="footer" display="flex" flexWrap="wrap" alignItems="center" gap={1.25} sx={{ pt: 2, borderTop: "1px solid", borderColor: "divider" }}>
        <VuiTypography variant="caption" color="text" sx={{ mr: 1 }}>Export this same scoped report:</VuiTypography>
        {EXPORTS.map(item => <Button key={item.format} type="button" variant="outlined" onClick={() => handleDownload(item.format)} sx={{ minHeight: 44 }}>{item.label}</Button>)}
        <Button type="button" variant="text" onClick={() => window.print()} sx={{ minHeight: 44 }}>Print report</Button>
        {exportMessage && <VuiTypography role="status" aria-live="polite" variant="caption" color="text">{exportMessage}</VuiTypography>}
      </VuiBox>
    </VuiBox>
  );
}
