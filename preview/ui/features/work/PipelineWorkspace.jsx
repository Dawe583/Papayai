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
  TableHead,
  TableRow
} from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

import { visionColors } from "../../theme.js";

const isLightTheme = theme => theme.palette.dark.body !== visionColors.body;
const primaryText = theme => isLightTheme(theme) ? theme.palette.text.primary : visionColors.white;
const secondaryText = theme => isLightTheme(theme) ? theme.palette.text.secondary : visionColors.text;
const actionColor = theme => isLightTheme(theme) ? theme.palette.primary.main : visionColors.brandOnDark;
const SCOPE_OPTIONS = Object.freeze([
  Object.freeze({ value: "all", label: "All open work" }),
  Object.freeze({ value: "sales", label: "Sales" }),
  Object.freeze({ value: "delivery", label: "Delivery" })
]);
const LEAD_SOURCES = Object.freeze([
  Object.freeze({ key: "referral", label: "Referral" }),
  Object.freeze({ key: "web", label: "Web" }),
  Object.freeze({ key: "portal", label: "Portal" })
]);
const FORMAT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function amount(value) {
  return `${FORMAT.format(value || 0)} CZK`;
}

function PipelineMetrics({ metrics }) {
  const measures = [
    { label: "Open jobs", value: String(metrics?.openCount || 0) },
    { label: "Unbilled", value: amount(metrics?.remainingAmount) },
    { label: "Weighted forecast", value: amount(metrics?.weightedAmount) }
  ];
  return (
    <VuiBox
      component="section"
      aria-label="Pipeline overview"
      display="grid"
      gridTemplateColumns={{ xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" }}
      gap={{ xs: 1, sm: 2 }}
      mb={2}
      pb={2}
      sx={{ borderBottom: "1px solid", borderColor: "divider" }}
    >
      {measures.map(measure => (
        <VuiBox component="dl" key={measure.label} m={0}>
          <VuiTypography component="dt" variant="caption" display="block" sx={theme => ({ color: secondaryText(theme) })}>
            {measure.label}
          </VuiTypography>
          <VuiTypography component="dd" variant="button" sx={theme => ({ color: primaryText(theme), fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" })}>
            {measure.value}
          </VuiTypography>
        </VuiBox>
      ))}
    </VuiBox>
  );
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
      <VuiTypography component="span" variant="caption" fontWeight="bold" sx={theme => ({ color: secondaryText(theme), textTransform: "uppercase", letterSpacing: "0.05em" })}>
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

function TableCard({ title, action, metrics, children }) {
  return (
    <Card component="section" sx={theme => ({
      minWidth: 0,
      ...(isLightTheme(theme) ? {
        backgroundColor: theme.palette.background.paper,
        backgroundImage: "none",
        border: `1px solid ${theme.palette.divider}`,
        boxShadow: "none"
      } : {})
    })}>
      <VuiBox p={{ xs: 2, sm: 3 }}>
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb="22px" gap={2} flexWrap="wrap">
          <VuiTypography component="h2" variant="lg" sx={theme => ({ color: primaryText(theme) })}>{title}</VuiTypography>
          {action}
        </VuiBox>
        {metrics}
        <VuiBox
          sx={{
            overflowX: "auto",
            "& th": { borderBottom: "1px solid", borderColor: "divider" },
            "& .MuiTableRow-root:not(:last-child) td": { borderBottom: "1px solid", borderColor: "divider" }
          }}
        >
          {children}
        </VuiBox>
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
          sx={theme => ({
            minHeight: 44,
            color: primaryText(theme),
            "& .MuiOutlinedInput-notchedOutline": { borderColor: theme.palette.divider },
            "&:hover .MuiOutlinedInput-notchedOutline": { borderColor: actionColor(theme) }
          })}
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
                sx={{ minHeight: 44, px: 0, color: "text.primary", textAlign: "left" }}
              >
                <VuiBox minWidth={0} textAlign="left">
                  <VuiTypography component="span" variant="button" sx={theme => ({ color: primaryText(theme) })} display="block">{row.title}</VuiTypography>
                  {row.number && <VuiTypography component="span" variant="caption" sx={theme => ({ color: secondaryText(theme) })} display="block">{row.number}</VuiTypography>}
                  {row.nextStep && <VuiTypography component="span" variant="caption" sx={theme => ({ color: secondaryText(theme) })} display="block">{row.nextStep}</VuiTypography>}
                </VuiBox>
              </Button>
            </DataCell>
            <DataCell><VuiTypography variant="button" sx={theme => ({ color: primaryText(theme) })}>{row.clientName}</VuiTypography></DataCell>
            <DataCell><StageSelect row={{ ...row, stages }} onMove={onMoveJob} /></DataCell>
            <DataCell align="right"><VuiTypography variant="button" sx={theme => ({ color: primaryText(theme), fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" })}>{amount(row.remainingAmount)}</VuiTypography></DataCell>
            <DataCell align="right"><VuiTypography variant="button" sx={theme => ({ color: primaryText(theme), fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" })}>{amount(row.weightedAmount)}</VuiTypography></DataCell>
          </TableRow>
        )) : (
          <TableRow><DataCell colSpan={5}><VuiTypography variant="body2" sx={theme => ({ color: primaryText(theme) })}>No open jobs in this view.</VuiTypography></DataCell></TableRow>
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
            <DataCell scope="row"><VuiTypography variant="button" sx={theme => ({ color: primaryText(theme) })}>{column.label}</VuiTypography></DataCell>
            <DataCell align="right"><VuiTypography variant="button" sx={theme => ({ color: primaryText(theme), fontVariantNumeric: "tabular-nums" })}>{Math.round(column.probability * 100)}%</VuiTypography></DataCell>
            <DataCell align="right"><VuiTypography variant="button" sx={theme => ({ color: primaryText(theme), fontVariantNumeric: "tabular-nums" })}>{column.count}</VuiTypography></DataCell>
            <DataCell align="right"><VuiTypography variant="button" sx={theme => ({ color: primaryText(theme), fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" })}>{amount(column.amount)}</VuiTypography></DataCell>
            <DataCell align="right"><VuiTypography variant="button" sx={theme => ({ color: primaryText(theme), fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" })}>{amount(column.weightedAmount)}</VuiTypography></DataCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}


function OutcomeActions({ row, onRecordOutcome }) {
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");

  function record(won) {
    const text = won ? "" : reason.trim().slice(0, 200);
    if (!won && !text) {
      setMessage("Write a reason before recording a rejection.");
      return;
    }
    const result = typeof onRecordOutcome === "function" ? onRecordOutcome(row.id, won, text) : false;
    setMessage(result === true ? "Outcome recorded." : "The proposal outcome could not be recorded.");
  }

  return (
    <VuiBox display="grid" gap={1} minWidth={220}>
      <VuiBox
        component="input"
        type="text"
        maxLength={200}
        aria-label={`Reason for rejecting ${row.title}`}
        placeholder="Reason for rejection"
        value={reason}
        onChange={event => { setReason(event.target.value); setMessage(""); }}
        sx={theme => ({
          minHeight: 44,
          px: 1,
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1,
          color: primaryText(theme),
          backgroundColor: isLightTheme(theme) ? theme.palette.grey[100] : "rgba(255,255,255,0.08)",
          WebkitTextFillColor: primaryText(theme),
          font: "inherit"
        })}
      />
      <VuiBox display="flex" flexWrap="wrap" gap={1}>
        <Button
          type="button"
          variant="outlined"
          aria-label={`Record rejection for ${row.title}`}
          onClick={() => record(false)}
          sx={theme => ({ minHeight: 44, color: actionColor(theme), borderColor: actionColor(theme) })}
        >
          Mark lost
        </Button>
        <Button
          type="button"
          variant="outlined"
          aria-label={`Record win for ${row.title}`}
          onClick={() => record(true)}
          sx={theme => ({ minHeight: 44, color: actionColor(theme), borderColor: actionColor(theme) })}
        >
          Mark won
        </Button>
      </VuiBox>
      {message && <Alert severity={message === "Outcome recorded." ? "success" : "error"} role={message === "Outcome recorded." ? "status" : "alert"}>{message}</Alert>}
    </VuiBox>
  );
}

function FollowupRow({ row, onScheduleFollowup, onRecordOutcome }) {
  const [date, setDate] = useState(row.dueDate);
  const [message, setMessage] = useState("");

  function submit(event) {
    event.preventDefault();
    const result = typeof onScheduleFollowup === "function" ? onScheduleFollowup(row.id, date) : false;
    setMessage(result === true ? "Follow-up saved." : "Follow-up could not be saved.");
  }

  return (
    <TableRow data-proposal-followup={row.id}>
      <DataCell>
        <VuiTypography variant="button" sx={theme => ({ color: primaryText(theme) })} display="block">{row.title}</VuiTypography>
        {row.amountText && <VuiTypography variant="caption" sx={theme => ({ color: secondaryText(theme) })}>{row.amountText}</VuiTypography>}
      </DataCell>
      <DataCell><VuiTypography variant="body2" sx={theme => ({ color: primaryText(theme) })}>{row.clientName}</VuiTypography></DataCell>
      <DataCell><VuiTypography variant="caption" sx={theme => ({ color: secondaryText(theme) })}>{row.status}</VuiTypography></DataCell>
      <DataCell>
        <VuiBox component="form" display="grid" gap={1} minWidth={190} onSubmit={submit}>
          <VuiTypography component="label" htmlFor={`pipeline-followup-date-${row.id}`} variant="caption" sx={theme => ({ color: secondaryText(theme) })}>
            Next contact date
          </VuiTypography>
          <VuiBox
            component="input"
            id={`pipeline-followup-date-${row.id}`}
            type="date"
            aria-label={`Next contact date for ${row.title}`}
            value={date}
            onChange={event => { setDate(event.target.value); setMessage(""); }}
            sx={theme => ({
              minHeight: 44,
              px: 1,
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 1,
              color: primaryText(theme),
              backgroundColor: isLightTheme(theme) ? theme.palette.grey[100] : "rgba(255,255,255,0.08)",
              colorScheme: isLightTheme(theme) ? "light" : "dark",
              WebkitTextFillColor: primaryText(theme),
              font: "inherit"
            })}
          />
          <Button
            type="submit"
            variant="outlined"
            aria-label={`Save follow-up for ${row.title}`}
            sx={theme => ({
              minHeight: 44,
              color: actionColor(theme),
              borderColor: actionColor(theme),
              "&:hover": { borderColor: actionColor(theme), backgroundColor: "action.hover" }
            })}
          >
            Save follow-up
          </Button>
          {message && <Alert severity={message === "Follow-up saved." ? "success" : "error"} role="status">{message}</Alert>}
        </VuiBox>
      </DataCell>
      <DataCell><OutcomeActions row={row} onRecordOutcome={onRecordOutcome} /></DataCell>
    </TableRow>
  );
}

function OutcomeSummary({ summary }) {
  const wonCount = summary?.wonCount || 0;
  const lostCount = summary?.lostCount || 0;
  const reasons = Array.isArray(summary?.topReasons) ? summary.topReasons : [];
  const measures = [
    { label: "Won", count: wonCount, value: amount(summary?.wonAmount) },
    { label: "Lost", count: lostCount, value: amount(summary?.lostAmount) }
  ];

  return (
    <VuiBox component="section" aria-label="Proposal outcomes summary" mb={2} pb={2} sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
      <VuiTypography component="h3" variant="button" mb={1} sx={theme => ({ color: primaryText(theme) })}>
        Proposal outcomes
      </VuiTypography>
      {wonCount || lostCount ? (
        <VuiBox display="grid" gridTemplateColumns={{ xs: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" }} gap={2}>
          {measures.map(measure => (
            <VuiBox key={measure.label}>
              <VuiTypography component="span" variant="caption" display="block" sx={theme => ({ color: secondaryText(theme) })}>
                {measure.label}
              </VuiTypography>
              <VuiTypography variant="button" sx={theme => ({ color: primaryText(theme), fontVariantNumeric: "tabular-nums" })}>
                {measure.count} {measure.count === 1 ? "proposal" : "proposals"} · {measure.value}
              </VuiTypography>
            </VuiBox>
          ))}
          <VuiBox>
            <VuiTypography component="span" variant="caption" display="block" sx={theme => ({ color: secondaryText(theme) })}>
              Common loss reasons
            </VuiTypography>
            {reasons.length ? reasons.map(item => (
              <VuiTypography key={item.reason} variant="caption" display="block" sx={theme => ({ color: primaryText(theme) })}>
                {item.reason} · {item.count}
              </VuiTypography>
            )) : (
              <VuiTypography variant="caption" sx={theme => ({ color: secondaryText(theme) })}>No rejection reasons recorded.</VuiTypography>
            )}
          </VuiBox>
        </VuiBox>
      ) : (
        <VuiTypography variant="body2" sx={theme => ({ color: secondaryText(theme) })}>No outcomes recorded yet.</VuiTypography>
      )}
    </VuiBox>
  );
}

function CommissionSummary({ rows, total }) {
  return (
    <VuiBox component="section" aria-label="Commission to pay" mb={2} pb={2} sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
      <VuiTypography component="h3" variant="button" mb={1} sx={theme => ({ color: primaryText(theme) })}>
        Commission to pay
      </VuiTypography>
      {rows.length ? (
        <>
          <VuiBox component="ul" display="grid" gap={0.5} p={0} m={0} sx={{ listStyle: "none" }}>
            {rows.map(row => (
              <VuiBox key={row.referrer} component="li" display="flex" justifyContent="space-between" alignItems="center" gap={2}>
                <VuiTypography variant="body2" sx={theme => ({ color: primaryText(theme) })}>{row.referrer}</VuiTypography>
                <VuiTypography variant="button" sx={theme => ({ color: primaryText(theme), fontVariantNumeric: "tabular-nums" })}>{amount(row.amount)}</VuiTypography>
              </VuiBox>
            ))}
          </VuiBox>
          <VuiTypography variant="caption" display="block" mt={1} sx={theme => ({ color: secondaryText(theme), fontVariantNumeric: "tabular-nums" })}>
            Total due · {amount(total)}
          </VuiTypography>
        </>
      ) : (
        <VuiTypography variant="body2" sx={theme => ({ color: secondaryText(theme) })}>No commission pending.</VuiTypography>
      )}
    </VuiBox>
  );
}
function LeadSourceSummary({ counts, jobs, options, onSetLeadSource }) {
  const [editing, setEditing] = useState(false);
  const [jobId, setJobId] = useState("");
  const [source, setSource] = useState("");
  const [referrer, setReferrer] = useState("");
  const [commissionText, setCommissionText] = useState("");
  const [message, setMessage] = useState("");
  const selectedJob = jobs.find(job => job.id === jobId);
  const commissionPercent = Number(commissionText);
  const canSave = Boolean(selectedJob && (source === "" || options.some(option => option.value === source)) &&
    Number.isFinite(commissionPercent) && commissionPercent >= 0 && typeof onSetLeadSource === "function");

  function selectJob(id) {
    const job = jobs.find(item => item.id === id);
    setJobId(id);
    setSource(job?.source || "");
    setReferrer(job?.referrer || "");
    setCommissionText(job ? String(job.commissionPercent) : "");
    setMessage("");
  }

  function submit(event) {
    event.preventDefault();
    if (!canSave) return;
    try {
      setMessage(onSetLeadSource(jobId, source, referrer, commissionPercent)
        ? "Lead attribution saved."
        : "Lead attribution could not be saved.");
    } catch {
      setMessage("Lead attribution could not be saved.");
    }
  }

  return (
    <VuiBox component="section" aria-label="Lead sources" mb={2} pb={2} sx={{ borderBottom: "1px solid", borderColor: "divider" }}>
      <VuiBox display="flex" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} mb={1}>
        <VuiTypography component="h3" variant="button" sx={theme => ({ color: primaryText(theme) })}>
          Lead sources
        </VuiTypography>
        <Button
          type="button"
          variant="outlined"
          aria-label={editing ? "Close lead attribution editor" : "Edit lead attribution"}
          disabled={!jobs.length || !options.length}
          onClick={() => { setEditing(value => !value); setMessage(""); }}
          sx={theme => ({ minHeight: 44, color: actionColor(theme), borderColor: actionColor(theme) })}
        >
          {editing ? "Close editor" : "Edit attribution"}
        </Button>
      </VuiBox>
      <VuiBox component="ul" display="grid" gridTemplateColumns={{ xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" }} gap={1} p={0} m={0} sx={{ listStyle: "none" }}>
        {LEAD_SOURCES.map(item => (
          <VuiBox key={item.key} component="li">
            <VuiTypography variant="body2" sx={theme => ({ color: secondaryText(theme), fontVariantNumeric: "tabular-nums" })}>
              {item.label} · {counts?.[item.key] || 0}
            </VuiTypography>
          </VuiBox>
        ))}
      </VuiBox>
      {editing && (
        <VuiBox component="form" role="form" aria-label="Edit lead attribution" display="grid" gap={2} mt={2} onSubmit={submit}>
          {!jobs.length ? (
            <Alert severity="info" role="status">No jobs are available for lead attribution.</Alert>
          ) : (
            <VuiBox display="grid" gridTemplateColumns={{ xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }} gap={2}>
              <FormControl fullWidth size="small">
                <VuiTypography component="label" htmlFor="pipeline-source-job" variant="caption" sx={theme => ({ color: secondaryText(theme) })}>Job</VuiTypography>
                <Select
                  id="pipeline-source-job"
                  value={jobId}
                  inputProps={{ "aria-label": "Job" }}
                  onChange={event => selectJob(event.target.value)}
                  sx={theme => ({ minHeight: 44, color: primaryText(theme), "& .MuiOutlinedInput-notchedOutline": { borderColor: theme.palette.divider } })}
                >
                  <MenuItem value="" disabled>Select a job</MenuItem>
                  {jobs.map(job => (
                    <MenuItem key={job.id} value={job.id}>
                      {job.title} · {job.clientName}{job.phase === null ? "" : ` · Phase ${job.phase}`}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <FormControl fullWidth size="small">
                <VuiTypography component="label" htmlFor="pipeline-source-kind" variant="caption" sx={theme => ({ color: secondaryText(theme) })}>Lead source</VuiTypography>
                <Select
                  id="pipeline-source-kind"
                  value={source}
                  inputProps={{ "aria-label": "Lead source" }}
                  onChange={event => { setSource(event.target.value); setMessage(""); }}
                  sx={theme => ({ minHeight: 44, color: primaryText(theme), "& .MuiOutlinedInput-notchedOutline": { borderColor: theme.palette.divider } })}
                >
                  <MenuItem value="">Unattributed</MenuItem>
                  {selectedJob?.source && !options.some(option => option.value === selectedJob.source) &&
                    <MenuItem value={selectedJob.source} disabled>Unsupported · {selectedJob.source}</MenuItem>}
                  {options.map(option => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
                </Select>
              </FormControl>
              <VuiBox display="grid" gap={0.5}>
                <VuiTypography component="label" htmlFor="pipeline-source-referrer" variant="caption" sx={theme => ({ color: secondaryText(theme) })}>Referrer</VuiTypography>
                <VuiBox
                  component="input"
                  id="pipeline-source-referrer"
                  type="text"
                  maxLength={80}
                  aria-label="Referrer"
                  value={referrer}
                  onChange={event => { setReferrer(event.target.value); setMessage(""); }}
                  sx={theme => ({ minHeight: 44, px: 1, border: "1px solid", borderColor: "divider", borderRadius: 1, color: primaryText(theme), backgroundColor: isLightTheme(theme) ? theme.palette.grey[100] : "rgba(255,255,255,0.08)", font: "inherit" })}
                />
              </VuiBox>
              <VuiBox display="grid" gap={0.5}>
                <VuiTypography component="label" htmlFor="pipeline-source-commission" variant="caption" sx={theme => ({ color: secondaryText(theme) })}>Commission percent</VuiTypography>
                <VuiBox
                  component="input"
                  id="pipeline-source-commission"
                  type="number"
                  min="0"
                  step="1"
                  inputMode="numeric"
                  aria-label="Commission percent"
                  value={commissionText}
                  onChange={event => { setCommissionText(event.target.value); setMessage(""); }}
                  sx={theme => ({ minHeight: 44, px: 1, border: "1px solid", borderColor: "divider", borderRadius: 1, color: primaryText(theme), backgroundColor: isLightTheme(theme) ? theme.palette.grey[100] : "rgba(255,255,255,0.08)", font: "inherit" })}
                />
              </VuiBox>
            </VuiBox>
          )}
          <VuiBox display="flex" alignItems="center" gap={1} flexWrap="wrap">
            <Button type="submit" variant="contained" disabled={!canSave} sx={{ minHeight: 44 }}>
              Save lead attribution
            </Button>
            {message && <Alert severity={message === "Lead attribution saved." ? "success" : "error"} role={message === "Lead attribution saved." ? "status" : "alert"}>{message}</Alert>}
          </VuiBox>
        </VuiBox>
      )}
    </VuiBox>
  );
}

function TemplateProposalForm({ clients, templates, onCreateProposal, onNavigate }) {
  const [clientId, setClientId] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [amountText, setAmountText] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const amountValue = Number(amountText);
  const canSubmit = Boolean(clients.length && templates.length && clientId && templateId &&
    Number.isSafeInteger(amountValue) && amountValue > 0 && !saving);

  async function submit(event) {
    event.preventDefault();
    if (!canSubmit || typeof onCreateProposal !== "function") return;
    setSaving(true);
    setMessage("");
    try {
      const created = await onCreateProposal({ clientId, amount: amountValue, templateId });
      setMessage(typeof created === "string" && created ? "Proposal draft created." : "The proposal draft could not be created.");
    } catch {
      setMessage("The proposal draft could not be created.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <VuiBox component="form" role="form" aria-label="Create proposal from template" display="grid" gap={2} mb={3} onSubmit={submit}>
      {!clients.length ? (
        <Alert severity="info" role="status">Add a client before creating a proposal.</Alert>
      ) : (
        <VuiBox display="grid" gridTemplateColumns={{ xs: "1fr", md: "repeat(3, minmax(0, 1fr))" }} gap={2}>
          <FormControl fullWidth size="small">
            <VuiTypography component="label" htmlFor="pipeline-template-client" variant="caption" sx={theme => ({ color: secondaryText(theme) })}>Client</VuiTypography>
            <Select
              id="pipeline-template-client"
              value={clientId}
              inputProps={{ "aria-label": "Proposal client" }}
              onChange={event => { setClientId(event.target.value); setMessage(""); }}
              sx={theme => ({ minHeight: 44, color: primaryText(theme), "& .MuiOutlinedInput-notchedOutline": { borderColor: theme.palette.divider } })}
            >
              <MenuItem value="" disabled>Select a client</MenuItem>
              {clients.map(client => <MenuItem key={client.id} value={client.id}>{client.name}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl fullWidth size="small">
            <VuiTypography component="label" htmlFor="pipeline-template-kind" variant="caption" sx={theme => ({ color: secondaryText(theme) })}>Template</VuiTypography>
            <Select
              id="pipeline-template-kind"
              value={templateId}
              inputProps={{ "aria-label": "Proposal template" }}
              onChange={event => { setTemplateId(event.target.value); setMessage(""); }}
              sx={theme => ({ minHeight: 44, color: primaryText(theme), "& .MuiOutlinedInput-notchedOutline": { borderColor: theme.palette.divider } })}
            >
              <MenuItem value="" disabled>Select a template</MenuItem>
              {templates.map(template => <MenuItem key={template.id} value={template.id}>{template.name}</MenuItem>)}
            </Select>
          </FormControl>
          <VuiBox display="grid" gap={0.5}>
            <VuiTypography component="label" htmlFor="pipeline-template-amount" variant="caption" sx={theme => ({ color: secondaryText(theme) })}>Amount (CZK)</VuiTypography>
            <VuiBox
              component="input"
              id="pipeline-template-amount"
              type="number"
              min="1"
              step="1"
              inputMode="numeric"
              aria-label="Proposal amount"
              value={amountText}
              onChange={event => { setAmountText(event.target.value); setMessage(""); }}
              sx={theme => ({
                minHeight: 44,
                px: 1,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 1,
                color: primaryText(theme),
                backgroundColor: isLightTheme(theme) ? theme.palette.grey[100] : "rgba(255,255,255,0.08)",
                WebkitTextFillColor: primaryText(theme),
                font: "inherit"
              })}
            />
          </VuiBox>
          <VuiBox gridColumn={{ md: "1 / -1" }} display="flex" alignItems="center" gap={1} flexWrap="wrap">
            <Button
              type="submit"
              variant="contained"
              disabled={!canSubmit}
              sx={theme => ({ minHeight: 44, backgroundColor: actionColor(theme), "&:hover": { backgroundColor: actionColor(theme) } })}
            >
              {saving ? "Creating..." : "Create draft from template"}
            </Button>
            {message === "Proposal draft created." && (
              <Button type="button" variant="text" onClick={() => onNavigate?.("Proposals")} sx={theme => ({ minHeight: 44, color: actionColor(theme) })}>
                Open proposals
              </Button>
            )}
            {message && <Alert severity={message === "Proposal draft created." ? "success" : "error"} role={message === "Proposal draft created." ? "status" : "alert"}>{message}</Alert>}
          </VuiBox>
        </VuiBox>
      )}
    </VuiBox>
  );
}

function FollowupTable({ rows, summary, clients, templates, commissions, commissionTotal, sourceCounts, sourceJobs, sourceOptions, onSetLeadSource, onScheduleFollowup, onRecordOutcome, onCreateProposal, onNavigate }) {
  const [templateFormOpen, setTemplateFormOpen] = useState(false);
  return (
    <TableCard
      title="Proposal follow-ups"
      action={(
        <Button
          type="button"
          variant="outlined"
          aria-label="Create from template"
          onClick={() => setTemplateFormOpen(value => !value)}
          sx={theme => ({ minHeight: 44, color: actionColor(theme), borderColor: actionColor(theme) })}
        >
          {templateFormOpen ? "Close template form" : "Create from template"}
        </Button>
      )}
    >
      <LeadSourceSummary counts={sourceCounts} jobs={Array.isArray(sourceJobs) ? sourceJobs : []} options={Array.isArray(sourceOptions) ? sourceOptions : []} onSetLeadSource={onSetLeadSource} />
      <OutcomeSummary summary={summary} />
      <CommissionSummary rows={Array.isArray(commissions) ? commissions : []} total={commissionTotal || 0} />
      {templateFormOpen && <TemplateProposalForm clients={clients} templates={templates} onCreateProposal={onCreateProposal} onNavigate={onNavigate} />}
      {rows.length ? (
        <TableContainer component={VuiBox} role="region" aria-label="Proposal follow-ups" tabIndex={0} sx={{ overflowX: "auto" }}>
          <Table aria-label="Proposal follow-ups" size="small" sx={{ minWidth: { xs: 1080, md: 0 } }}>
            <TableHead>
              <TableRow>
                <HeaderCell>Proposal</HeaderCell>
                <HeaderCell>Client</HeaderCell>
                <HeaderCell>Status</HeaderCell>
                <HeaderCell>Next contact</HeaderCell>
                <HeaderCell>Outcome</HeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map(row => <FollowupRow key={row.id} row={row} onScheduleFollowup={onScheduleFollowup} onRecordOutcome={onRecordOutcome} />)}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Alert severity="info" role="status">No sent proposals need a follow-up.</Alert>
      )}
    </TableCard>
  );
}

export default function PipelineWorkspace({ model, onMoveJob, onOpenJob, onNavigate, onScheduleFollowup, onRecordOutcome, onSetLeadSource, onCreateProposal }) {
  const [scope, setScope] = useState("all");
  if (model?.state !== "ready") {
    return <Alert severity={model?.state === "error" ? "error" : "info"} role="status">{model?.message || "Pipeline data is unavailable."}</Alert>;
  }

  const columns = model.columns.filter(column =>
    scope === "sales" ? column.phase <= 3 : scope === "delivery" ? column.phase >= 4 : true
  );
  const phases = new Set(columns.map(column => column.phase));
  const rows = model.rows.filter(row => phases.has(row.phase));
  const followups = Array.isArray(model.followups) ? model.followups : [];
  const scopeControl = (
    <VuiBox display="flex" alignItems="center" justifyContent="flex-end" flexWrap="wrap" gap={1}>
      <Button
        type="button"
        variant="outlined"
        aria-label="Open proposals"
        onClick={() => onNavigate?.("Proposals")}
        sx={theme => ({
          minHeight: 44,
          color: actionColor(theme),
          borderColor: actionColor(theme),
          "&:hover": { borderColor: actionColor(theme), backgroundColor: "action.hover" }
        })}
      >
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
        <TableCard title="Open pipeline jobs" action={scopeControl} metrics={<PipelineMetrics metrics={model.metrics} />}>
          <TableContainer component={VuiBox} role="region" aria-label="Open pipeline jobs table" tabIndex={0} sx={{ overflowX: "auto" }}>
            <JobsTable rows={rows} stages={model.columns} onMoveJob={onMoveJob} onOpenJob={onOpenJob} />
          </TableContainer>
          <VuiBox component="section" aria-label="Pipeline by stage" mt={3} pt={2} sx={{ borderTop: "1px solid", borderColor: "divider" }}>
            <VuiTypography component="h3" variant="lg" mb={2} sx={theme => ({ color: primaryText(theme) })}>
              Pipeline by stage
            </VuiTypography>
            {rows.length === 0 && <Alert severity="info" role="status" sx={{ mb: 1 }}>No open jobs in this view.</Alert>}
            <TableContainer component={VuiBox} role="region" aria-label="Pipeline stage summary" tabIndex={0} sx={{ overflowX: "auto" }}>
              <StagesTable columns={columns} />
            </TableContainer>
          </VuiBox>
        </TableCard>
      </VuiBox>
      <FollowupTable
        rows={followups}
        summary={model.outcomes}
        clients={Array.isArray(model.clients) ? model.clients : []}
        templates={Array.isArray(model.proposalTemplates) ? model.proposalTemplates : []}
        commissions={Array.isArray(model.commissions) ? model.commissions : []}
        commissionTotal={model.commissionTotal || 0}
        sourceJobs={Array.isArray(model.sourceJobs) ? model.sourceJobs : []}
        sourceOptions={Array.isArray(model.sourceOptions) ? model.sourceOptions : []}
        onSetLeadSource={onSetLeadSource}
        sourceCounts={model.sourceCounts}
        onScheduleFollowup={onScheduleFollowup}
        onRecordOutcome={onRecordOutcome}
        onCreateProposal={onCreateProposal}
        onNavigate={onNavigate}
      />
    </VuiBox>
  );
}
