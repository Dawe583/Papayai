import { useEffect, useRef, useState } from "react";
import {
  Card,
  Divider,
  Grid,
  IconButton,
  Menu,
  MenuItem,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import RemoveIcon from "@mui/icons-material/Remove";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiInput from "components/VuiInput";
import VuiProgress from "components/VuiProgress";
import VuiTypography from "components/VuiTypography";
import colors from "assets/theme/base/colors";
import { subscribeDataChanged } from "./data-events.js";

const ownerToggleStyle = {
  color: "#ffffff",
  borderColor: colors.grey[700],
  "&:hover": { backgroundColor: "rgba(255,255,255,0.08)" },
  "&.Mui-selected": { color: "#ffffff", backgroundColor: "#0066cc" },
  "&.Mui-selected:hover": { backgroundColor: "#0066cc" },
};

function api() {
  const route = window.Etalon?.obrazovky?.nova;
  if (!route || typeof route.ctiModel !== "function" || typeof route.vytvor !== "function") {
    throw new Error("Papayai New Job data is unavailable");
  }
  return route;
}

function money(value) {
  return `${window.Etalon.data.cislo(value || 0)} Kč`;
}

function Field({ id, label, required, error, errorId, errorField, helper, helperId, children }) {
  return (
    <VuiBox minWidth={0}>
      <VuiTypography component="label" htmlFor={id} variant="button" color="text" display="block" mb={0.75}>
        {label}{required ? <span aria-hidden="true"> *</span> : ""}
      </VuiTypography>
      {children}
      {error && (
        <VuiTypography id={errorId} data-new-job-error={errorField} role="alert" variant="caption" color="error" display="block" mt={0.75}>
          {error}
        </VuiTypography>
      )}
      {helper && (
        <VuiTypography id={helperId} data-new-job-client-hint variant="caption" color="text" display="block" mt={0.75} aria-live="polite">
          {helper}
        </VuiTypography>
      )}
    </VuiBox>
  );
}

function SectionCard({ title, children, ...props }) {
  return (
    <Card {...props} sx={{ minWidth: 0, ...props.sx }}>
      <VuiTypography variant="lg" color="white" fontWeight="bold" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </Card>
  );
}

function ValueRow({ label, value, last = false }) {
  return (
    <VuiBox
      display="flex"
      justifyContent="space-between"
      alignItems="baseline"
      gap={2}
      py={1}
      borderBottom={last ? "none" : `1px solid ${colors.grey[700]}`}
      minWidth={0}
    >
      <VuiTypography variant="button" color="text" sx={{ overflowWrap: "anywhere" }}>
        {label}
      </VuiTypography>
      <VuiTypography variant="button" color="white" textAlign="right" sx={{ flex: "none" }}>
        {value}
      </VuiTypography>
    </VuiBox>
  );
}

function ProgressCard({ step }) {
  const steps = ["What it is", "For how much", "Create"];
  return (
    <Card data-new-job-steps>
      <VuiBox display="flex" justifyContent="space-between" gap={1.5} mb={1.5}>
        {steps.map((label, index) => {
          const number = index + 1;
          const active = step === number;
          const complete = step > number;
          return (
            <VuiBox key={label} display="flex" alignItems="center" gap={1} minWidth={0} data-new-job-step={number}>
              <VuiBox
                component="span"
                display="grid"
                flex="none"
                width={28}
                height={28}
                borderRadius="50%"
                alignItems="center"
                justifyContent="center"
                color="white"
                sx={{ backgroundColor: active || complete ? "#0066cc" : colors.grey[700] }}
              >
                {number}
              </VuiBox>
              <VuiTypography variant="caption" color={active || complete ? "white" : "text"} sx={{ overflowWrap: "anywhere" }}>
                {label}
              </VuiTypography>
            </VuiBox>
          );
        })}
      </VuiBox>
      <VuiProgress value={Math.round((step / steps.length) * 100)} color="info" label={false} sx={{ background: colors.grey[700] }} />
    </Card>
  );
}

function WorkSummary({ work }) {
  return (
    <SectionCard title="Defaults for this job" data-new-job-work-summary>
      <VuiBox display="flex" flexWrap="wrap" gap={1}>
        {[`Owner ${work.owner}`, work.status, `Priority ${work.priority}`].map((label) => (
          <VuiBox
            key={label}
            component="span"
            px={1.25}
            py={0.5}
            borderRadius="12px"
            border={`1px solid ${colors.grey[700]}`}
          >
            <VuiTypography variant="caption" color="white">{label}</VuiTypography>
          </VuiBox>
        ))}
      </VuiBox>
    </SectionCard>
  );
}

function NewJobContext({ model }) {
  return (
    <VuiBox display="flex" flexDirection="column" gap={3}>
      <SectionCard title="Price list" data-new-job-context="prices">
        {model.priceList.length ? model.priceList.map((item, index) => (
          <ValueRow key={item.key} label={item.label} value={money(item.amount)} last={index === model.priceList.length - 1} />
        )) : (
          <VuiTypography role="status" variant="button" color="text">Set your prices in Settings</VuiTypography>
        )}
      </SectionCard>
      <SectionCard title="Recent jobs" data-new-job-context="recent">
        {model.recentJobs.length ? model.recentJobs.map((job, index) => (
          <ValueRow key={job.id} label={`${job.number} ${job.name}`} value={money(job.amount)} last={index === model.recentJobs.length - 1} />
        )) : (
          <VuiTypography role="status" variant="button" color="text">No prices yet</VuiTypography>
        )}
      </SectionCard>
      <SectionCard title="On the bench" data-new-job-context="bench">
        <ValueRow label="Live jobs" value={window.Etalon.data.cislo(model.bench.count)} />
        <ValueRow label="Agreed" value={money(model.bench.agreed)} />
        <ValueRow label="Next deadline" value={model.bench.nextDeadline} last />
      </SectionCard>
    </VuiBox>
  );
}

export default function NewJobWorkspace() {
  const [model, setModel] = useState(() => api().ctiModel());
  const [draft, setDraft] = useState(() => model.values);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [typeAnchor, setTypeAnchor] = useState(null);
  const formRef = useRef(null);
  const form = api().ctiFormular(draft);
  const selectedType = model.types.find((type) => type.key === draft.type) || model.types[0];

  useEffect(() => subscribeDataChanged(() => setModel(api().ctiModel())), []);

  function change(field, value) {
    const next = { ...draft, [field]: value };
    api().synchronizuj(next);
    setDraft(next);
    setErrors((current) => {
      if (!current[field]) return current;
      const updated = { ...current };
      delete updated[field];
      return updated;
    });
  }

  function createJob() {
    if (saving) return;
    setSaving(true);
    const result = api().vytvor(draft);
    if (result?.error) {
      setErrors((current) => ({ ...current, [result.error]: result.message }));
      setSaving(false);
      formRef.current?.querySelector(`[data-new-job-field="${result.error}"]`)?.focus();
    } else if (!result?.id) {
      setSaving(false);
    }
  }

  const clientErrorId = errors.client ? "new-job-client-error" : undefined;
  const nameErrorId = errors.name ? "new-job-name-error" : undefined;
  const clientHelperId = "new-job-client-hint";
  const typeButton = (event) => setTypeAnchor(event.currentTarget);

  return (
    <VuiBox ref={formRef} className="vision-react-surface new-job-workspace" data-ui="vision-new-job" minWidth={0}>
      <VuiBox mb={2}>
        <VuiTypography component="h1" className="workspace-page-title" variant="h4" color="white" fontWeight="bold" mb={0.75}>
          New job
        </VuiTypography>
        <VuiTypography variant="button" color="text">
          Capture the client, the work, and its first next step.
        </VuiTypography>
      </VuiBox>

      <VuiBox display="flex" flexDirection="column" gap={3}>
        <ProgressCard step={form.step} />
        {model.copiedFrom && (
          <Card data-new-job-prefill role="status">
            <VuiTypography variant="button" color="white" fontWeight="bold" display="block" mb={0.5}>
              Copied from {model.copiedFrom}
            </VuiTypography>
            <VuiTypography variant="caption" color="text">
              No deadline came over, everything else did. Change what differs before you create it.
            </VuiTypography>
          </Card>
        )}

        <Grid container spacing={3} alignItems="stretch">
          <Grid item xs={12} xl={8} sx={{ minWidth: 0 }}>
            <VuiBox display="flex" flexDirection="column" gap={3}>
              <SectionCard title="Job details" data-new-job-form>
                <Grid container spacing={2}>
                  <Grid item xs={12} md={6}>
                    <Field
                      id="new-job-client"
                      label="Client"
                      required
                      error={errors.client}
                      errorId={clientErrorId}
                      errorField="client"
                      helper={form.clientHint}
                      helperId={clientHelperId}
                    >
                      <VuiInput
                        id="new-job-client"
                        fullWidth
                        placeholder="Name"
                        value={draft.client}
                        error={Boolean(errors.client)}
                        inputProps={{
                          "data-new-job-field": "client",
                          "aria-label": "Client",
                          "aria-invalid": Boolean(errors.client),
                          "aria-describedby": errors.client ? clientErrorId : clientHelperId,
                          list: "new-job-clients",
                          autoComplete: "off",
                        }}
                        onChange={(event) => change("client", event.target.value)}
                      />
                      <datalist id="new-job-clients">
                        {model.clients.map((client) => <option key={client.id} value={client.name} />)}
                      </datalist>
                    </Field>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Field id="new-job-type" label="Kind of work">
                      <VuiButton
                        id="new-job-type"
                        data-new-job-type
                        fullWidth
                        variant="outlined"
                        color="white"
                        aria-haspopup="menu"
                        aria-expanded={Boolean(typeAnchor)}
                        onClick={typeButton}
                        sx={{ justifyContent: "space-between", minHeight: 44, textTransform: "none" }}
                      >
                        <VuiBox display="flex" flexDirection="column" alignItems="flex-start" minWidth={0}>
                          <VuiTypography variant="button" color="white">{selectedType?.label || draft.type}</VuiTypography>
                          <VuiTypography variant="caption" color="text" sx={{ whiteSpace: "normal", textAlign: "left" }}>
                            {selectedType?.description || ""}
                          </VuiTypography>
                        </VuiBox>
                        <ExpandMoreIcon fontSize="small" aria-hidden="true" />
                      </VuiButton>
                      <Menu anchorEl={typeAnchor} open={Boolean(typeAnchor)} onClose={() => setTypeAnchor(null)}>
                        {model.types.map((type) => (
                          <MenuItem
                            key={type.key}
                            data-new-job-kind={type.key}
                            selected={type.key === draft.type}
                            onClick={() => {
                              setTypeAnchor(null);
                              change("type", type.key);
                            }}
                            sx={{ color: "#ffffff", whiteSpace: "normal", maxWidth: 420 }}
                          >
                            <VuiBox minWidth={0}>
                              <VuiTypography variant="button" color="white" display="block">{type.label}</VuiTypography>
                              <VuiTypography variant="caption" color="text" display="block">{type.description}</VuiTypography>
                            </VuiBox>
                          </MenuItem>
                        ))}
                      </Menu>
                    </Field>
                  </Grid>
                  <Grid item xs={12}>
                    <Field id="new-job-name" label="What it is" required error={errors.name} errorId={nameErrorId} errorField="name">
                      <VuiInput
                        id="new-job-name"
                        fullWidth
                        placeholder="Short name"
                        value={draft.name}
                        error={Boolean(errors.name)}
                        inputProps={{
                          "data-new-job-field": "name",
                          "aria-label": "What it is",
                          "aria-invalid": Boolean(errors.name),
                          "aria-describedby": nameErrorId,
                          autoComplete: "off",
                        }}
                        onChange={(event) => change("name", event.target.value)}
                      />
                    </Field>
                  </Grid>
                  <Grid item xs={12}>
                    <Field id="new-job-next-step" label="Next step">
                      <VuiInput
                        id="new-job-next-step"
                        fullWidth
                        multiline
                        minRows={2}
                        maxRows={5}
                        value={draft.nextStep}
                        inputProps={{
                          "data-new-job-field": "nextStep",
                          "aria-label": "First step on this job",
                        }}
                        placeholder="Reach out and arrange a call."
                        onChange={(event) => change("nextStep", event.target.value)}
                      />
                    </Field>
                  </Grid>
                  <Grid item xs={12} md={6}>
                    <Field id="new-job-price" label="Price, Kč">
                      <VuiInput
                        id="new-job-price"
                        fullWidth
                        inputMode="numeric"
                        value={draft.price}
                        inputProps={{ "data-new-job-field": "price", "aria-label": "Price, Kč" }}
                        placeholder="0"
                        onChange={(event) => change("price", event.target.value)}
                      />
                    </Field>
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <Field id="new-job-estimate" label="Estimate">
                      <VuiBox display="flex" alignItems="center" gap={0.5}>
                        <IconButton
                          data-new-job-estimate-minus
                          aria-label="Five less"
                          onClick={() => change("estimate", String(api().posunOdhad(draft.estimate, -1)))}
                          sx={{ color: "white", minWidth: 44, minHeight: 44 }}
                        >
                          <RemoveIcon fontSize="small" aria-hidden="true" />
                        </IconButton>
                        <VuiInput
                          id="new-job-estimate"
                          fullWidth
                          inputMode="numeric"
                          value={draft.estimate}
                          inputProps={{
                            "data-new-job-field": "estimate",
                            "aria-label": "Estimate",
                            role: "spinbutton",
                            "aria-valuemin": model.estimate.min,
                            "aria-valuemax": model.estimate.max,
                            "aria-valuenow": Math.max(model.estimate.min, Math.min(model.estimate.max, form.estimateValue)),
                          }}
                          onChange={(event) => change("estimate", event.target.value)}
                        />
                        <IconButton
                          data-new-job-estimate-plus
                          aria-label="Five more"
                          onClick={() => change("estimate", String(api().posunOdhad(draft.estimate, 1)))}
                          sx={{ color: "white", minWidth: 44, minHeight: 44 }}
                        >
                          <AddIcon fontSize="small" aria-hidden="true" />
                        </IconButton>
                      </VuiBox>
                    </Field>
                  </Grid>
                  <Grid item xs={12} sm={6} md={3}>
                    <Field id="new-job-deadline" label="Deadline">
                      <VuiInput
                        id="new-job-deadline"
                        fullWidth
                        type="date"
                        value={draft.deadline}
                        inputProps={{ "data-new-job-field": "deadline", "aria-label": "Deadline" }}
                        onChange={(event) => change("deadline", event.target.value)}
                      />
                    </Field>
                  </Grid>
                </Grid>

                <Divider sx={{ my: 2, borderColor: colors.grey[700] }} />
                <Field id="new-job-owner" label="Who does this job">
                  <ToggleButtonGroup
                    id="new-job-owner"
                    exclusive
                    value={draft.ownerId}
                    aria-label="Job owner"
                    onChange={(_, value) => { if (value !== null) change("ownerId", value); }}
                    sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, "& .MuiToggleButtonGroup-grouped": { margin: 0, borderRadius: "12px" } }}
                  >
                    {model.owners.map((owner) => (
                      <ToggleButton
                        key={owner.id}
                        value={owner.id}
                        data-new-job-owner={owner.id}
                        aria-label={owner.name}
                        sx={ownerToggleStyle}
                      >
                        {owner.name}
                      </ToggleButton>
                    ))}
                    <ToggleButton value="" data-new-job-owner="" aria-label="Anyone" sx={ownerToggleStyle}>
                      Anyone
                    </ToggleButton>
                  </ToggleButtonGroup>
                </Field>

                <VuiBox display="flex" justifyContent="space-between" alignItems="center" gap={2} flexWrap="wrap" mt={3}>
                  <VuiTypography variant="caption" color="text">Saved with Create</VuiTypography>
                  <VuiButton data-new-job-create variant="gradient" color="info" disabled={saving} onClick={createJob}>
                    {saving ? "Creating" : "Create job"}
                  </VuiButton>
                </VuiBox>
              </SectionCard>
              <WorkSummary work={form.work} />
            </VuiBox>
          </Grid>
          <Grid item xs={12} xl={4} sx={{ minWidth: 0 }}>
            <NewJobContext model={model} />
          </Grid>
        </Grid>
      </VuiBox>
    </VuiBox>
  );
}
