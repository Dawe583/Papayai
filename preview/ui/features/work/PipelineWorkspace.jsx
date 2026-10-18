import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  FormControl,
  MenuItem,
  Select,
  Table,
  TableBody,
  TableContainer,
  TableRow
} from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

const SCOPE_OPTIONS = Object.freeze([
  Object.freeze({ value: "all", label: "All open work" }),
  Object.freeze({ value: "sales", label: "Sales" }),
  Object.freeze({ value: "delivery", label: "Delivery" })
]);
const FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function amount(value) {
  return `${FORMAT.format(value || 0)} CZK`;
}

function HeaderCell({ children, align = "left" }) {
  return (
    <VuiBox
      component="th"
      scope="col"
      textAlign={align}
      py={1.5}
      px={1.25}
      sx={{ whiteSpace: "nowrap" }}
    >
      <VuiTypography component="span" variant="caption" color="white" fontWeight="bold" sx={{ opacity: 0.8, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        {children}
      </VuiTypography>
    </VuiBox>
  );
}

function DataCell({ children, align = "left", colSpan, scope }) {
  return (
    <VuiBox component={scope ? "th" : "td"} align={align} colSpan={colSpan} scope={scope} px={1.25} py={1.25}>
      {children}
    </VuiBox>
  );
}

function TableCard({ title, action, children }) {
  return (
    <Card>
      <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb="22px" gap={2}>
        <VuiTypography variant="lg" color="white">{title}</VuiTypography>
        {action}
      </VuiBox>
      <VuiBox
        sx={{
          overflowX: "auto",
          "& th": { borderBottom: "1px solid", borderColor: "divider" },
          "& .MuiTableRow-root:not(:last-child) td": { borderBottom: "1px solid", borderColor: "divider" }
        }}
      >
        {children}
      </VuiBox>
    </Card>
  );
}

function StageSelect({ row, onMove }) {
  const [error, setError] = useState(false);
  return (
    <VuiBox minWidth={150}>
      <FormControl size="small" fullWidth>
        <Select
          value={String(row.phase)}
          inputProps={{ "aria-label": `Move ${row.title} to stage` }}
          onChange={event => setError(!onMove?.(row.id, Number(event.target.value)))}
          sx={{ minHeight: 44, color: "text.primary" }}
        >
          {row.stages.map(stage => <MenuItem key={stage.phase} value={String(stage.phase)}>{stage.label}</MenuItem>)}
        </Select>
      </FormControl>
      {error && <Alert severity="error" role="alert">The stage could not be changed. Check the job and try again.</Alert>}
    </VuiBox>
  );
}

function JobsTable({ rows, stages, onMoveJob, onOpenJob }) {
  return (
    <Table aria-label="Open pipeline jobs" size="small" sx={{ minWidth: { xs: 720, md: 0 } }}>
      <VuiBox component="thead" display="table-header-group">
        <TableRow>
          <HeaderCell>Job</HeaderCell>
          <HeaderCell>Client</HeaderCell>
          <HeaderCell>Stage</HeaderCell>
          <HeaderCell align="right">Unbilled</HeaderCell>
          <HeaderCell align="right">Weighted</HeaderCell>
        </TableRow>
      </VuiBox>
      <TableBody>
        {rows.length ? rows.map(row => (
          <TableRow key={row.id} data-pipeline-job={row.id}>
            <DataCell>
              <Button
                type="button"
                variant="text"
                onClick={() => onOpenJob?.(row.id)}
                aria-label={`Open ${row.title}`}
                sx={{ minHeight: 44, px: 0, color: "white", textAlign: "left" }}
              >
                <VuiBox minWidth={0} textAlign="left">
                  <VuiTypography component="span" variant="button" color="white" display="block">{row.title}</VuiTypography>
                  {row.number && <VuiTypography component="span" variant="caption" color="white" display="block" sx={{ opacity: 0.78 }}>{row.number}</VuiTypography>}
                  {row.nextStep && <VuiTypography component="span" variant="caption" color="white" display="block" sx={{ opacity: 0.78 }}>{row.nextStep}</VuiTypography>}
                </VuiBox>
              </Button>
            </DataCell>
            <DataCell><VuiTypography variant="button" color="white">{row.clientName}</VuiTypography></DataCell>
            <DataCell><StageSelect row={{ ...row, stages }} onMove={onMoveJob} /></DataCell>
            <DataCell align="right"><VuiTypography variant="button" color="white" sx={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{amount(row.remainingAmount)}</VuiTypography></DataCell>
            <DataCell align="right"><VuiTypography variant="button" color="white" sx={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{amount(row.weightedAmount)}</VuiTypography></DataCell>
          </TableRow>
        )) : (
          <TableRow><DataCell colSpan={5}><VuiTypography variant="body2" color="white">No open jobs in this view.</VuiTypography></DataCell></TableRow>
        )}
      </TableBody>
    </Table>
  );
}

function StagesTable({ columns }) {
  return (
    <Table aria-label="Pipeline by stage" size="small" sx={{ minWidth: { xs: 640, md: 0 } }}>
      <VuiBox component="thead" display="table-header-group">
        <TableRow>
          <HeaderCell>Stage</HeaderCell>
          <HeaderCell align="right">Weight</HeaderCell>
          <HeaderCell align="right">Open jobs</HeaderCell>
          <HeaderCell align="right">Unbilled</HeaderCell>
          <HeaderCell align="right">Weighted</HeaderCell>
        </TableRow>
      </VuiBox>
      <TableBody>
        {columns.map(column => (
          <TableRow key={column.phase}>
            <DataCell scope="row"><VuiTypography variant="button" color="white">{column.label}</VuiTypography></DataCell>
            <DataCell align="right"><VuiTypography variant="button" color="white" sx={{ fontVariantNumeric: "tabular-nums" }}>{Math.round(column.probability * 100)}%</VuiTypography></DataCell>
            <DataCell align="right"><VuiTypography variant="button" color="white" sx={{ fontVariantNumeric: "tabular-nums" }}>{column.count}</VuiTypography></DataCell>
            <DataCell align="right"><VuiTypography variant="button" color="white" sx={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{amount(column.amount)}</VuiTypography></DataCell>
            <DataCell align="right"><VuiTypography variant="button" color="white" sx={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{amount(column.weightedAmount)}</VuiTypography></DataCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}


export default function PipelineWorkspace({ model, onMoveJob, onOpenJob, onNavigate }) {
  const [scope, setScope] = useState("all");
  if (model?.state !== "ready") {
    return <Alert severity={model?.state === "error" ? "error" : "info"} role="status">{model?.message || "Pipeline data is unavailable."}</Alert>;
  }

  const columns = model.columns.filter(column =>
    scope === "sales" ? column.phase <= 3 : scope === "delivery" ? column.phase >= 4 : true
  );
  const phases = new Set(columns.map(column => column.phase));
  const rows = model.rows.filter(row => phases.has(row.phase));
  const scopeControl = (
    <VuiBox display="flex" alignItems="center" justifyContent="flex-end" flexWrap="wrap" gap={1}>
      <Button type="button" variant="outlined" aria-label="Open proposals" onClick={() => onNavigate?.("Proposals")} sx={{ minHeight: 44 }}>
        Proposals
      </Button>
      <FormControl size="small" sx={{ minWidth: 160 }}>
        <Select
          value={scope}
          inputProps={{ "aria-label": "Pipeline scope" }}
          onChange={event => setScope(event.target.value)}
          sx={{ minHeight: 44, color: "text.primary" }}
        >
          {SCOPE_OPTIONS.map(option => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
        </Select>
      </FormControl>
    </VuiBox>
  );

  return (
    <VuiBox component="section" aria-label="Pipeline workspace" data-pipeline-layout="vision-tables" py={3}>
      <VuiBox mb={3}>
        <TableCard title="Open pipeline jobs" action={scopeControl}>
          <TableContainer component={VuiBox} role="region" aria-label="Open pipeline jobs table" tabIndex={0} sx={{ overflowX: "auto" }}>
            <JobsTable rows={rows} stages={model.columns} onMoveJob={onMoveJob} onOpenJob={onOpenJob} />
          </TableContainer>
        </TableCard>
      </VuiBox>
      <TableCard title="Pipeline by stage">
        {rows.length === 0 && <Alert severity="info" role="status" sx={{ mb: 1 }}>No open jobs in this view.</Alert>}
        <TableContainer component={VuiBox} role="region" aria-label="Pipeline stage summary" tabIndex={0} sx={{ overflowX: "auto" }}>
          <StagesTable columns={columns} />
        </TableContainer>
      </TableCard>
    </VuiBox>
  );
}
