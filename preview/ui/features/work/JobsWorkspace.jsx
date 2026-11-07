import React, { useEffect, useRef, useState } from "react";
import {
  Card,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Table,
  TableBody,
  TableContainer,
  TableRow
} from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import JobKindCatalog from "./JobKindCatalog.jsx";
import { visionColors } from "../../theme.js";

function Surface({ title, children, labelledBy }) {
  return (
    <Card component="section" aria-labelledby={labelledBy} sx={{ minWidth: 0, backgroundColor: visionColors.body, "--vision-text-on-dark": visionColors.textOnDark, "--vision-text-strong": visionColors.white }}>
      <VuiTypography id={labelledBy} component="h2" variant="lg" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </Card>
  );
}

function JobTable({ rows, archive = false, onOpen }) {
  if (!rows.length) return null;
  const label = archive ? "Paid jobs" : "Jobs on the bench";
  const rowBorder = "1px solid #2d3748";
  return (
    <TableContainer
      role="region"
      aria-label={label}
      tabIndex={0}
      sx={{ width: "100%", maxWidth: "100%", minWidth: 0, overflowX: "auto" }}
    >
      <Table aria-label={label} size="small" sx={{ minWidth: 720 }}>
        <VuiBox component="thead" sx={{ "& th": { textTransform: "uppercase" } }}>
          <TableRow>
            <VuiBox component="th" scope="col" pt={1.5} pb={1.25} pl={3} pr={3} color={visionColors.textOnDark} opacity={0.7} fontSize="0.75rem" fontWeight="bold" borderBottom={rowBorder}>Job</VuiBox>
            <VuiBox component="th" scope="col" pt={1.5} pb={1.25} pl={1} pr={1} color={visionColors.textOnDark} opacity={0.7} fontSize="0.75rem" fontWeight="bold" borderBottom={rowBorder}>Client</VuiBox>
            {!archive && <VuiBox component="th" scope="col" pt={1.5} pb={1.25} pl={1} pr={1} color={visionColors.textOnDark} opacity={0.7} fontSize="0.75rem" fontWeight="bold" borderBottom={rowBorder}>Phase</VuiBox>}
            {!archive && <VuiBox component="th" scope="col" pt={1.5} pb={1.25} pl={1} pr={1} color={visionColors.textOnDark} opacity={0.7} fontSize="0.75rem" fontWeight="bold" borderBottom={rowBorder}>Owner</VuiBox>}
            {!archive && <VuiBox component="th" scope="col" pt={1.5} pb={1.25} pl={1} pr={1} color={visionColors.textOnDark} opacity={0.7} fontSize="0.75rem" fontWeight="bold" borderBottom={rowBorder}>Deadline</VuiBox>}
            <VuiBox component="th" scope="col" pt={1.5} pb={1.25} pl={3} pr={3} textAlign="right" color={visionColors.textOnDark} opacity={0.7} fontSize="0.75rem" fontWeight="bold" borderBottom={rowBorder}>{archive ? "Paid" : "Amount"}</VuiBox>
            <VuiBox component="th" scope="col" pt={1.5} pb={1.25} pl={3} pr={3} textAlign="right" color={visionColors.textOnDark} opacity={0.7} fontSize="0.75rem" fontWeight="bold" borderBottom={rowBorder}>Action</VuiBox>
          </TableRow>
        </VuiBox>
        <TableBody>
          {rows.map(job => (
            <TableRow
              key={job.id}
              hover
              data-job-row={archive ? undefined : job.id}
              data-archive-row={archive ? job.id : undefined}
            >
              <VuiBox component="td" p={1} borderBottom={rowBorder}>
                <VuiTypography variant="button" color="white" fontWeight="medium" display="block">
                  {job.number} {job.title}
                </VuiTypography>
              </VuiBox>
              <VuiBox component="td" p={1} borderBottom={rowBorder}>
                <VuiTypography variant="caption" color="text">{job.client}</VuiTypography>
              </VuiBox>
              {!archive && <VuiBox component="td" p={1} borderBottom={rowBorder}><VuiTypography variant="caption" color="text">{job.phaseLabel}</VuiTypography></VuiBox>}
              {!archive && <VuiBox component="td" p={1} borderBottom={rowBorder}><VuiTypography variant="caption" color="text">{job.owner}</VuiTypography></VuiBox>}
              {!archive && <VuiBox component="td" p={1} borderBottom={rowBorder}><VuiTypography variant="caption" color="text">{job.deadline}</VuiTypography></VuiBox>}
              <VuiBox component="td" p={1} textAlign="right" borderBottom={rowBorder}>
                <VuiTypography variant="caption" color="text">{job.priceText}</VuiTypography>
              </VuiBox>
              <VuiBox component="td" p={1} textAlign="right" borderBottom={rowBorder}>
                <VuiButton
                  type="button"
                  variant="text"
                  color="info"
                  aria-label={`Open job ${job.number} ${job.title}`}
                  onClick={() => onOpen(job.id)}
                  sx={{ minHeight: 44 }}
                >Open</VuiButton>
              </VuiBox>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function DetailField({ label, value }) {
  return (
    <VuiBox sx={{ minWidth: 0, borderBottom: "1px solid #2d3748", py: 1.5 }}>
      <VuiTypography variant="caption" color="text" display="block" mb={0.5}>{label}</VuiTypography>
      <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere" }}>{value}</VuiTypography>
    </VuiBox>
  );
}
function DetailSelect({ id, label, value, options, onChange, displayEmpty = false }) {
  return (
    <VuiBox sx={{ minWidth: 0, borderBottom: "1px solid #2d3748", py: 1.5 }}>
      <FormControl fullWidth>
        <InputLabel id={`${id}-label`} shrink sx={{ color: "#a0aec0" }}>{label}</InputLabel>
        <Select
          id={id}
          labelId={`${id}-label`}
          label={label}
          value={value}
          displayEmpty={displayEmpty}
          onChange={onChange}
          sx={{
            color: "#fff",
            minHeight: 44,
            "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(160,174,192,0.45)" },
            "& .MuiSvgIcon-root": { color: "#fff" }
          }}
        >
          {options.map(option => (
            <MenuItem key={String(option.value)} value={option.value} disabled={option.disabled}>
              {option.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
    </VuiBox>
  );
}
function EditableJobField({ field, label, value, onSave, inputMode, maxLength, multiline = false, type = "text", placeholder, helperText }) {
  const [draft, setDraft] = useState(value);
  const focused = useRef(false);
  const valueAtFocus = useRef(value);
  const inputId = `job-field-${field}`;
  const descriptionId = `${inputId}-description`;

  useEffect(() => {
    if (!focused.current) {
      valueAtFocus.current = value;
      setDraft(value);
    }
  }, [value]);

  function commit() {
    focused.current = false;
    if (draft !== valueAtFocus.current && draft !== value) onSave(field, draft);
    valueAtFocus.current = value;
    setDraft(value);
  }

  return (
    <VuiBox sx={{ minWidth: 0, borderBottom: "1px solid #2d3748", py: 1.5 }}>
      <VuiTypography id={`${inputId}-label`} variant="caption" color="text" display="block" mb={0.5}>
        {label}
      </VuiTypography>
      <VuiInput
        id={inputId}
        type={type}
        value={draft}
        placeholder={placeholder}
        multiline={multiline}
        minRows={multiline ? 1 : undefined}
        maxRows={multiline ? 5 : undefined}
        onFocus={() => {
          focused.current = true;
          valueAtFocus.current = value;
        }}
        onChange={event => {
          const nextValue = event.target.value;
          setDraft(nextValue);
          if (type === "date" && onSave(field, nextValue)) valueAtFocus.current = nextValue;
        }}
        onBlur={commit}
        inputProps={{
          "aria-labelledby": `${inputId}-label`,
          ...(helperText ? { "aria-describedby": descriptionId } : {}),
          ...(inputMode ? { inputMode } : {}),
          ...(maxLength ? { maxLength } : {})
        }}
        sx={{ width: "100%", minHeight: 44, backgroundColor: "#fff !important", color: `${visionColors.dark} !important`, border: "1px solid #98a2b3", "& input": { color: `${visionColors.dark} !important` }, "& input::placeholder": { color: visionColors.dark, opacity: 0.65 } }}
      />
      {helperText && (
        <VuiTypography id={descriptionId} variant="caption" color="text" display="block" mt={0.5}>
          {helperText}
        </VuiTypography>
      )}
    </VuiBox>
  );
}


const JOB_KIND_OPTIONS = [
  { value: "Web", label: "Web", description: "A site or a landing page, from the first sketch to going live." },
  { value: "App", label: "App development", description: "A phone or desktop app, priced only once its scope is known." },
  { value: "Automatizace", label: "Automation", description: "Tools someone already uses, tied together so a routine job runs itself." },
  { value: "Agent", label: "Agent", description: "An assistant that answers and sorts on its own, inside limits agreed upfront." },
  { value: "LeadGen", label: "LeadGen", description: "Finding companies that fit the client and writing the first message to them." },
  { value: "Reklamy", label: "Ads", description: "Campaigns run month to month, with a report on what they brought in." },
  { value: "Audit", label: "Audit", description: "A read of what the client runs today, ending in a written recommendation." },
  { value: "Školení", label: "Training", description: "A day with the people who will use it, so it keeps running without me." }
];

function emptyNewJobFields(ownerId = "") {
  return { klient: "", nazev: "", typ: "Web", cena: "", odhad: "", termin: "", dalsiKrok: "", kdo: ownerId };
}

function NewJobDialog({ open, onClose, onCreateJob, onSelectJob, clients, ownerOptions, currentOwnerId, jobPrefill, initialKind = "Web" }) {
  const clientOptions = Array.isArray(clients)
    ? clients.filter(client => client && typeof client.id === "string" && client.id.trim())
    : [];
  const ownerChoices = Array.isArray(ownerOptions)
    ? ownerOptions.filter(owner => owner && typeof owner.id === "string")
    : [];
  if (!ownerChoices.some(owner => owner.id === "")) ownerChoices.unshift({ id: "", label: "Anyone" });
  const defaultOwnerId = typeof currentOwnerId === "string" ? currentOwnerId : "";
  if (defaultOwnerId && !ownerChoices.some(owner => owner.id === defaultOwnerId)) {
    ownerChoices.push({ id: defaultOwnerId, label: "Me" });
  }
  const [fields, setFields] = useState(emptyNewJobFields);
  const [error, setError] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!open) return;
    const requestedOwnerId = typeof jobPrefill?.ownerId === "string" ? jobPrefill.ownerId : defaultOwnerId;
    const ownerId = ownerChoices.some(owner => owner.id === requestedOwnerId) ? requestedOwnerId : defaultOwnerId;
    const amount = Number.isSafeInteger(jobPrefill?.amount) && jobPrefill.amount >= 0 ? String(jobPrefill.amount) : "";
    setFields({
      ...emptyNewJobFields(ownerId),
      typ: initialKind,
      klient: typeof jobPrefill?.clientId === "string" ? jobPrefill.clientId : "",
      cena: amount
    });
    setError("");
    setCreating(false);
  }, [open, initialKind, currentOwnerId, jobPrefill]);

  function updateField(field, value) {
    setFields(current => ({ ...current, [field]: value }));
    if (error) setError("");
  }

  function renderInput(field, label, options = {}) {
    const { type = "text", inputMode, maxLength, multiline = false } = options;
    const id = `new-job-${field}`;
    const labelId = `${id}-label`;
    return (
      <VuiBox sx={{ minWidth: 0 }}>
        <VuiTypography id={labelId} component="label" htmlFor={id} variant="caption" color="dark" display="block" mb={0.5}>
          {label}
        </VuiTypography>
        <VuiInput
          id={id}
          type={type}
          value={fields[field]}
          multiline={multiline}
          minRows={multiline ? 1 : undefined}
          maxRows={multiline ? 5 : undefined}
          onChange={event => updateField(field, event.target.value)}
          inputProps={{
            "aria-labelledby": labelId,
            ...(inputMode ? { inputMode } : {}),
            ...(maxLength ? { maxLength } : {})
          }}
          sx={{ width: "100%", minHeight: 44, backgroundColor: "#fff !important", color: `${visionColors.dark} !important`, border: "1px solid #98a2b3", "& input": { color: `${visionColors.dark} !important` }, "& input::placeholder": { color: visionColors.dark, opacity: 0.65 } }}
        />
      </VuiBox>
    );
  }

  async function createJob(event) {
    event.preventDefault();
    if (creating) return;
    const klient = fields.klient.trim();
    const nazev = fields.nazev.trim();
    if (clientOptions.length === 0) {
      setError("No clients are available to select.");
      return;
    }
    if (!klient || !nazev) {
      setError("Client and job name are required.");
      return;
    }
    if (!clientOptions.some(client => client.id === klient)) {
      setError("Select a client from the list.");
      return;
    }
    if (typeof onCreateJob !== "function") {
      setError("Job creation is not available.");
      return;
    }

    const amount = value => {
      const normalized = value.trim();
      if (!normalized) return 0;
      if (!/^\d+$/.test(normalized)) return null;
      const parsed = Number(normalized);
      return Number.isSafeInteger(parsed) ? parsed : null;
    };
    const cena = amount(fields.cena);
    if (cena === null) {
      setError("Price must be a nonnegative whole number within the supported range.");
      return;
    }
    const odhad = amount(fields.odhad);
    if (odhad === null) {
      setError("Estimate must be a nonnegative whole number within the supported range.");
      return;
    }
    const values = {
      klient,
      nazev,
      typ: fields.typ || "Web",
      cena,
      odhad,
      termin: fields.termin,
      dalsiKrok: fields.dalsiKrok.trim(),
      kdo: fields.kdo
    };
    if (typeof jobPrefill?.proposalId === "string" && jobPrefill.proposalId) {
      values.nabidkaId = jobPrefill.proposalId;
    }

    setCreating(true);
    try {
      const created = await onCreateJob(values);
      const createdId = typeof created === "string" ? created.trim() : "";
      if (!createdId) {
        setError("Job could not be created. Try again.");
        return;
      }
      onClose();
      onSelectJob?.(createdId);
    } catch {
      setError("Job could not be created. Try again.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="jobs-new-title"
      PaperProps={{
        sx: {
          backgroundColor: "#fff",
          backgroundImage: "none",
          color: visionColors.dark,
          border: "1px solid #d0d5dd"
        }
      }}
    >
      <DialogTitle id="jobs-new-title" sx={{ color: visionColors.dark }}>New job</DialogTitle>
      <form noValidate onSubmit={createJob}>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          {typeof jobPrefill?.sourceText === "string" && jobPrefill.sourceText && (
            <VuiBox role="note" mb={2}>
              <VuiTypography variant="caption" color="dark" display="block">Prefilled from:</VuiTypography>
              <VuiTypography variant="caption" color="dark" display="block">{jobPrefill.sourceText}</VuiTypography>
            </VuiBox>
          )}
          <Grid container spacing={2}>
            <Grid item xs={12}>
              {clientOptions.length ? (
                <FormControl fullWidth>
                  <InputLabel id="new-job-client-label" shrink sx={{ color: visionColors.dark }}>Client</InputLabel>
                  <Select
                    id="new-job-client"
                    labelId="new-job-client-label"
                    label="Client"
                    displayEmpty
                    value={fields.klient}
                    onChange={event => updateField("klient", event.target.value)}
                    sx={{
                      color: visionColors.dark,
                      minHeight: 44,
                      "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(16,24,40,0.28)" },
                      "& .MuiSvgIcon-root": { color: visionColors.dark }
                    }}
                  >
                    <MenuItem value="" disabled>Select a client</MenuItem>
                    {clientOptions.map(client => (
                      <MenuItem key={client.id} value={client.id}>{client.name || client.id}</MenuItem>
                    ))}
                  </Select>
                </FormControl>
              ) : (
                <VuiBox>
                  <VuiTypography id="new-job-client-label" variant="caption" color="dark" display="block" mb={0.5}>Client</VuiTypography>
                  <VuiTypography role="status" variant="caption" color="dark">No clients are available to select.</VuiTypography>
                </VuiBox>
              )}
            </Grid>
            <Grid item xs={12}>{renderInput("nazev", "Job name")}</Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel id="new-job-kind-label" sx={{ color: visionColors.dark }}>Kind</InputLabel>
                <Select
                  id="new-job-kind"
                  labelId="new-job-kind-label"
                  value={fields.typ}
                  label="Kind"
                  onChange={event => updateField("typ", event.target.value)}
                  sx={{
                    color: visionColors.dark,
                    minHeight: 44,
                    "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(16,24,40,0.28)" },
                    "& .MuiSvgIcon-root": { color: visionColors.dark }
                  }}
                >
                  {JOB_KIND_OPTIONS.map(({ value, label }) => (
                    <MenuItem key={value} value={value}>{label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel id="new-job-owner-label" shrink sx={{ color: visionColors.dark }}>Owner</InputLabel>
                <Select
                  id="new-job-owner"
                  labelId="new-job-owner-label"
                  value={fields.kdo}
                  label="Owner"
                  onChange={event => updateField("kdo", event.target.value)}
                  sx={{
                    color: visionColors.dark,
                    minHeight: 44,
                    "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(16,24,40,0.28)" },
                    "& .MuiSvgIcon-root": { color: visionColors.dark }
                  }}
                >
                  {ownerChoices.map(owner => (
                    <MenuItem key={owner.id || "anyone"} value={owner.id}>{owner.label || owner.id || "Anyone"}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>{renderInput("cena", "Price", { inputMode: "numeric" })}</Grid>
            <Grid item xs={12} sm={6}>{renderInput("odhad", "Estimate", { inputMode: "numeric" })}</Grid>
            <Grid item xs={12}>{renderInput("termin", "Deadline", { type: "date" })}</Grid>
            <Grid item xs={12}>{renderInput("dalsiKrok", "Next step", { multiline: true, maxLength: 140 })}</Grid>
          </Grid>
          {error && <VuiTypography role="alert" variant="caption" color="error" display="block" mt={2}>{error}</VuiTypography>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <VuiButton type="button" variant="outlined" color="dark" onClick={onClose} sx={{ minHeight: 44 }}>Cancel</VuiButton>
          <VuiButton type="submit" variant="contained" color="info" disabled={creating || clientOptions.length === 0} sx={{ minHeight: 44 }}>
            {creating ? "Creating..." : "Create job"}
          </VuiButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function JobDetail({ job, jobs, onBack, onSaveField, onAssignJobOwner, onMoveJobToPhase }) {
  const [saveStatus, setSaveStatus] = useState("");
  const ownerOptions = Array.isArray(jobs?.ownerOptions) ? jobs.ownerOptions : [];
  const phaseOptions = Array.isArray(jobs?.phaseOptions) ? jobs.phaseOptions : [];
  const ownerId = typeof job?.ownerId === "string" ? job.ownerId : "";
  const listedOwnerIds = new Set(ownerOptions.map(option => option.id));
  const ownerSelectOptions = ownerOptions.map(option => ({ value: option.id, label: option.label }));
  if (ownerId && !listedOwnerIds.has(ownerId)) {
    ownerSelectOptions.push({ value: ownerId, label: job.owner || ownerId, disabled: true });
  }
  const phaseSelectOptions = phaseOptions.map(option => ({ value: option.phase, label: option.label }));
  const canAssignOwner = typeof onAssignJobOwner === "function" && ownerOptions.length > 0;
  const canMovePhase = typeof onMoveJobToPhase === "function" && phaseOptions.length > 0;

  function saveField(field, value) {
    const saved = onSaveField(job.id, field, value);
    setSaveStatus(saved ? "Saved" : "Unable to save");
    return saved;
  }

  function assignOwner(event) {
    const saved = onAssignJobOwner(job.id, String(event.target.value));
    setSaveStatus(saved ? "Owner updated" : "Unable to update owner");
  }

  function moveToPhase(event) {
    const moved = onMoveJobToPhase(job.id, Number(event.target.value));
    setSaveStatus(moved ? "Phase updated" : "Unable to update phase");
  }

  return (
    <Grid container spacing={3}>
      <Grid item xs={12}>
        <Surface title={job ? `${job.number} ${job.title}` : "Job unavailable"} labelledBy="jobs-detail-title">
          {job ? (
            <>
              <VuiBox display="grid" gridTemplateColumns={{ xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }} gap={1} mb={2}>
                <EditableJobField field="nazev" label="Job name" value={job.title} onSave={saveField} />
                <DetailField label="Client" value={job.client} />
                {canMovePhase ? (
                  <DetailSelect id="job-phase" label="Phase" value={job.phase} options={phaseSelectOptions} onChange={moveToPhase} />
                ) : <DetailField label="Phase" value={job.phaseLabel} />}
                {canAssignOwner ? (
                  <DetailSelect id="job-owner" label="Owner" value={ownerId} options={ownerSelectOptions} onChange={assignOwner} displayEmpty />
                ) : <DetailField label="Owner" value={job.owner} />}
                <EditableJobField field="termin" label="Deadline" value={job.deadlineDate} onSave={saveField} type="date" helperText={job.deadline} />
                <EditableJobField field="cena" label="Price" value={job.priceInputText} onSave={saveField} inputMode="numeric" />
                <EditableJobField field="odhad" label="Estimated scope" value={job.estimateText} onSave={saveField} inputMode="numeric" placeholder="Not set" />
                <EditableJobField field="krok" label="Next step" value={job.nextStep} onSave={saveField} multiline maxLength={140} placeholder="No next step" />
              </VuiBox>
              {saveStatus && <VuiTypography variant="caption" color="text" role="status" aria-live="polite" display="block" mb={2}>{saveStatus}</VuiTypography>}
              <VuiTypography variant="caption" color="text" display="block" mb={2}>
                Checklist, repeat, invoice, and delete/Undo actions are not ported yet.
              </VuiTypography>
            </>
          ) : (
            <VuiTypography variant="body2" color="text" mb={2}>
              This job is no longer available in the current data.
            </VuiTypography>
          )}
          <VuiButton type="button" variant="outlined" color="white" onClick={onBack} sx={{ minHeight: 44 }}>
            Back to Jobs
          </VuiButton>
        </Surface>
      </Grid>
    </Grid>
  );
}
export default function JobsWorkspace({ jobs, clients, onOwnerFilter, selectedPhases, onSelectedPhases, selectedJobId, onSelectJob, getJob, onSaveField, onAssignJobOwner, onMoveJobToPhase, onCreateJob, jobPrefill, onJobPrefillConsumed, openNewJobOnLoad = false }) {
  const [newJobOpen, setNewJobOpen] = useState(false);
  const [newJobPrefill, setNewJobPrefill] = useState(null);
  const [serviceCatalogOpen, setServiceCatalogOpen] = useState(false);
  const [initialJobKind, setInitialJobKind] = useState("Web");
  const phaseKeys = jobs.phases.map(phase => phase.phase).join(",");

  useEffect(() => {
    const allowed = new Set(jobs.phases.map(phase => phase.phase));
    onSelectedPhases(current => {
      if (allowed.size < 2) return [];
      const next = current.filter(phase => allowed.has(phase));
      return next.length === current.length ? current : next;
    });
  }, [phaseKeys, onSelectedPhases]);

  useEffect(() => {
    if (openNewJobOnLoad) {
      setInitialJobKind("Web");
      setNewJobPrefill(null);
      setNewJobOpen(true);
      return;
    }
    setNewJobOpen(false);
  }, [openNewJobOnLoad]);

  useEffect(() => {
    if (!jobPrefill) return;
    setInitialJobKind("Web");
    setNewJobPrefill(jobPrefill);
    setNewJobOpen(true);
    onJobPrefillConsumed?.();
  }, [jobPrefill]);

  const visibleRows = selectedPhases.length
    ? jobs.rows.filter(job => selectedPhases.includes(job.phase))
    : jobs.rows;
  const phaseFiltered = selectedPhases.length > 0;

  function togglePhase(phase) {
    onSelectedPhases(current => current.includes(phase)
      ? current.filter(value => value !== phase)
      : [...current, phase]);
  }

  function openNewJob(kind = "Web") {
    setInitialJobKind(kind);
    setNewJobPrefill(null);
    setNewJobOpen(true);
  }

  function closeNewJob() {
    setNewJobOpen(false);
    setNewJobPrefill(null);
  }

  function chooseCatalogKind(kind) {
    setServiceCatalogOpen(false);
    openNewJob(kind);
  }

  if (selectedJobId) {
    return (
      <JobDetail
        job={getJob(selectedJobId)}
        jobs={jobs}
        onBack={() => onSelectJob(null)}
        onSaveField={onSaveField}
        onAssignJobOwner={onAssignJobOwner}
        onMoveJobToPhase={onMoveJobToPhase}
      />
    );
  }

  return (
    <Grid container spacing={3}>
      <Grid item xs={12}>
        <Surface title="Work in progress" labelledBy="jobs-active-title">
          <VuiBox display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={2} mb={2}>
            <VuiTypography variant="caption" color="text">
              Checklist, repeat, invoice, and delete/Undo actions are not ported yet.
            </VuiTypography>
            <VuiButton type="button" variant="contained" color="info" onClick={() => openNewJob()} sx={{ minHeight: 44 }}>
              New job
            </VuiButton>
            <VuiButton
              type="button"
              variant={serviceCatalogOpen ? "contained" : "outlined"}
              color={serviceCatalogOpen ? "info" : "white"}
              aria-expanded={serviceCatalogOpen}
              onClick={() => setServiceCatalogOpen(open => !open)}
              sx={{ minHeight: 44 }}
            >
              {serviceCatalogOpen ? "Close services" : "Browse services"}
            </VuiButton>
            {jobs.ownerFilterAvailable && (
              <VuiBox role="group" aria-label="Filter jobs by owner" display="flex" flexWrap="wrap" gap={1}>
                <VuiButton
                  type="button"
                  variant={jobs.ownerFilter === "ja" ? "contained" : "outlined"}
                  color={jobs.ownerFilter === "ja" ? "info" : "white"}
                  aria-pressed={jobs.ownerFilter === "ja"}
                  onClick={() => onOwnerFilter("ja")}
                  sx={{ minHeight: 44 }}
                >Mine</VuiButton>
                <VuiButton
                  type="button"
                  variant={jobs.ownerFilter === "vsichni" ? "contained" : "outlined"}
                  color={jobs.ownerFilter === "vsichni" ? "info" : "white"}
                  aria-pressed={jobs.ownerFilter === "vsichni"}
                  onClick={() => onOwnerFilter("vsichni")}
                  sx={{ minHeight: 44 }}
                >Everyone</VuiButton>
              </VuiBox>
            )}
          </VuiBox>
          {jobs.phases.length > 1 && (
            <VuiBox role="group" aria-label="Filter jobs by phase" display="flex" flexWrap="wrap" gap={1} mb={2}>
              {jobs.phases.map(phase => {
                const selected = selectedPhases.includes(phase.phase);
                return (
                  <VuiButton
                    key={phase.phase}
                    type="button"
                    variant={selected ? "contained" : "outlined"}
                    color={selected ? "info" : "white"}
                    aria-pressed={selected}
                    onClick={() => togglePhase(phase.phase)}
                    sx={{ minHeight: 44 }}
                  >{phase.label} {phase.count}</VuiButton>
                );
              })}
              {phaseFiltered && (
                <VuiButton type="button" variant="text" color="white" onClick={() => onSelectedPhases([])} sx={{ minHeight: 44 }}>
                  Clear phase filters
                </VuiButton>
              )}
            </VuiBox>
          )}
          {visibleRows.length
            ? <JobTable rows={visibleRows} onOpen={onSelectJob} />
            : <VuiBox role="status" aria-live="polite" py={2}>
                <VuiTypography variant="button" color="white" fontWeight="bold" display="block" mb={0.5}>
                  {phaseFiltered ? "Nothing in that phase" : "Nothing on the bench"}
                </VuiTypography>
                <VuiTypography variant="caption" color="text">
                  {phaseFiltered ? "Turn off a phase filter to see the full list." : "No active jobs are available."}
                </VuiTypography>
              </VuiBox>}
        </Surface>
      </Grid>
      {serviceCatalogOpen && (
        <Grid item xs={12}>
          <JobKindCatalog items={JOB_KIND_OPTIONS} onChooseKind={chooseCatalogKind} />
        </Grid>
      )}
      {jobs.archive.length > 0 && (
        <Grid item xs={12}>
          <Surface title="Paid jobs" labelledBy="jobs-archive-title">
            <JobTable rows={jobs.archive} archive onOpen={onSelectJob} />
          </Surface>
        </Grid>
      )}
      <NewJobDialog
        open={newJobOpen}
        onClose={closeNewJob}
        onCreateJob={onCreateJob}
        onSelectJob={onSelectJob}
        clients={clients}
        ownerOptions={jobs.ownerOptions}
        currentOwnerId={jobs.currentOwnerId}
        jobPrefill={newJobPrefill}
        initialKind={initialJobKind}
      />
    </Grid>
  );
}
