import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  InputLabel,
  Select
} from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VisionCard from "../../components/VisionCard";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";

const TOUCH_TARGET = { minWidth: 44, minHeight: 44 };
const LIGHT_DIALOG_PAPER = {
  backgroundColor: "#fff",
  backgroundImage: "none",
  color: visionColors.dark,
  border: "1px solid #d0d5dd"
};
const LIGHT_DIALOG_INPUT = {
  width: "100%",
  minHeight: 44,
  backgroundColor: "#fff !important",
  color: `${visionColors.dark} !important`,
  border: "1px solid #98a2b3",
  "& input": { color: `${visionColors.dark} !important` }
};


function Surface({ children, title, titleId, label, role }) {
  return (
    <VisionCard
      component="section"
      role={role}
      aria-label={label}
      borderRadius="xl"
      shadow="xxl"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
    >
      <VuiTypography id={titleId} component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </VisionCard>
  );
}

function PortfolioSignals({ metrics }) {
  if (!metrics.length) return null;
  return (
    <VuiBox
      component="dl"
      aria-label="Proposal signals"
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" },
        gap: { xs: 1.5, sm: 2 },
        m: 0
      }}
    >
      {metrics.map((metric, index) => (
        <VuiBox key={`${metric.label}-${index}`} component="div" sx={{ minWidth: 0, borderTop: "1px solid rgba(255, 255, 255, 0.16)", pt: 1.5 }}>
          <VuiTypography component="dt" variant="caption" color="text" display="block" mb={0.75}>
            {metric.label}
          </VuiTypography>
          <VuiTypography component="dd" variant="h5" color="white" fontWeight="bold" sx={{ m: 0, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>
            {metric.valueText}
          </VuiTypography>
        </VuiBox>
      ))}
    </VuiBox>
  );
}

function ForecastConfidence({ sample }) {
  if (!sample || !Number.isSafeInteger(sample.answered) || sample.answered < 0 ||
      !Number.isSafeInteger(sample.required) || sample.required < 1) return null;

  const answered = sample.answered;
  const required = sample.required;
  const progress = Math.min(answered, required);
  const weight = sample.usesOwnWeight ? "own" : "borrowed";

  return (
    <Surface title="Forecast confidence" titleId="forecast-confidence-title" label="Forecast confidence" role="region">
      <VuiTypography variant="body2" color="text" display="block" mb={1.5}>
        {sample.description}
      </VuiTypography>
      <VuiBox
        component="div"
        role="meter"
        aria-label={`Runway sample, ${answered} of ${required} answered proposals, ${weight} weight`}
        aria-valuemin={0}
        aria-valuemax={required}
        aria-valuenow={progress}
        display="flex"
        gap={0.75}
      >
        {Array.from({ length: required }, (_, index) => (
          <VuiBox
            key={index}
            component="span"
            aria-hidden="true"
            sx={{
              flex: 1,
              minWidth: 0,
              height: 8,
              borderRadius: 4,
              backgroundColor: index < progress ? visionColors.primary : "rgba(255, 255, 255, 0.16)"
            }}
          />
        ))}
      </VuiBox>
    </Surface>
  );
}

function normalizeReason(value) {
  return String(value || "").split(/\r\n|\n|\r/, 1)[0].trim().slice(0, 24).toLowerCase();
}

function ProposalActions({ proposal, onSetStatus, onReject, onAcceptedAction }) {
  const [statusPending, setStatusPending] = useState(false);
  const [statusError, setStatusError] = useState("");
  const actions = [];

  async function setStatus(status) {
    if (statusPending) return;
    if (typeof onSetStatus !== "function") {
      setStatusError("Proposal status could not be updated. Try again.");
      return;
    }
    setStatusPending(true);
    setStatusError("");
    try {
      if (await onSetStatus(proposal.id, status) === false) {
        setStatusError("Proposal status could not be updated. Try again.");
      }
    } catch {
      setStatusError("Proposal status could not be updated. Try again.");
    } finally {
      setStatusPending(false);
    }
  }

  if (proposal.status === "draft") {
    actions.push(
      <VuiButton
        key="send"
        type="button"
        variant="contained"
        color="info"
        aria-label={`Mark proposal ${proposal.status} as sent`}
        onClick={() => setStatus("sent")}
        disabled={statusPending}
        sx={TOUCH_TARGET}
      >
        Mark as sent
      </VuiButton>
    );
  } else if (proposal.status === "sent") {
    actions.push(
      <VuiButton
        key="accept"
        type="button"
        variant="contained"
        color="success"
        aria-label={`Accept proposal ${proposal.status}`}
        onClick={() => setStatus("accepted")}
        disabled={statusPending}
        sx={TOUCH_TARGET}
      >
        Accept
      </VuiButton>,
      <VuiButton
        key="resend"
        type="button"
        variant="outlined"
        color="info"
        aria-label={`Mark proposal ${proposal.status} again`}
        onClick={() => setStatus("sent")}
        disabled={statusPending}
        sx={TOUCH_TARGET}
      >
        Mark as sent again
      </VuiButton>,
      <VuiButton
        key="reject"
        type="button"
        variant="outlined"
        color="text"
        aria-label={`Reject proposal ${proposal.status}`}
        onClick={() => onReject(proposal)}
        disabled={statusPending}
        sx={TOUCH_TARGET}
      >
        Reject
      </VuiButton>
    );
  } else if (proposal.status === "accepted") {
    if (proposal.jobId) {
      actions.push(
        <VuiButton
          key="open-job"
          type="button"
          variant="contained"
          color="info"
          aria-label={`Open linked job from proposal ${proposal.status}`}
          onClick={() => onAcceptedAction(proposal.id, "open-job")}
          sx={TOUCH_TARGET}
        >
          Open job
        </VuiButton>
      );
    } else if (proposal.canStartJob) {
      actions.push(
        <VuiButton
          key="start-job"
          type="button"
          variant="contained"
          color="info"
          aria-label={`Start job from proposal ${proposal.status}`}
          onClick={() => onAcceptedAction(proposal.id, "start-job")}
          sx={TOUCH_TARGET}
        >
          Start job
        </VuiButton>
      );
    }
    actions.push(
      <VuiButton
        key="just-looking"
        type="button"
        variant="outlined"
        color="text"
        aria-label={`Keep proposal ${proposal.status} without a job`}
        onClick={() => onAcceptedAction(proposal.id, "just-looking")}
        sx={TOUCH_TARGET}
      >
        Just looking
      </VuiButton>
    );
  }
  if (!actions.length) return null;
  return (
    <VuiBox display="flex" flexWrap="wrap" gap={1} aria-busy={statusPending}>
      {actions}
      {statusPending && (
        <VuiTypography role="status" variant="caption" color="text" display="block">
          Updating proposal...
        </VuiTypography>
      )}
      {statusError && (
        <VuiTypography role="alert" variant="caption" color="error" display="block">
          {statusError}
        </VuiTypography>
      )}
    </VuiBox>
  );
}

function ProposalRow({ proposal, onSetStatus, onReject, onAcceptedAction }) {
  const statusColor = proposal.status === "accepted"
    ? "success"
    : proposal.status === "declined"
      ? "text"
      : "info";
  const silenceColor = proposal.silenceTone === "critical"
    ? "error"
    : proposal.silenceTone === "warning"
      ? "warning"
      : "text";
  return (
    <VuiBox
      component="li"
      data-proposal-row={proposal.id}
      sx={{ listStyle: "none", borderBottom: "1px solid rgba(255, 255, 255, 0.12)", py: 1.5, minWidth: 0 }}
    >
      <Grid container spacing={1.5} alignItems="center">
        <Grid item xs={12} sm={6} md={3}>
          <VuiTypography variant="button" color="white" fontWeight="medium" display="block" sx={{ overflowWrap: "anywhere" }}>
            {proposal.clientName}
          </VuiTypography>
          {proposal.reason && (
            <VuiTypography variant="caption" color="text" display="block" sx={{ overflowWrap: "anywhere" }}>
              Reason: {proposal.reason}
            </VuiTypography>
          )}
        </Grid>
        <Grid item xs={6} sm={3} md={2}>
          <VuiTypography variant="caption" color="text" display="block">Amount</VuiTypography>
          <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere" }}>
            {proposal.amountText}
          </VuiTypography>
        </Grid>
        <Grid item xs={6} sm={3} md={2}>
          <VuiTypography variant="caption" color="text" display="block">Status</VuiTypography>
          <VuiTypography variant="body2" color={statusColor} sx={{ overflowWrap: "anywhere" }}>
            {proposal.statusLabel}
          </VuiTypography>
        </Grid>
        <Grid item xs={6} sm={3} md={2}>
          <VuiTypography variant="caption" color="text" display="block">Sent</VuiTypography>
          <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere" }}>
            {proposal.sentLabel}
          </VuiTypography>
          {proposal.silenceLabel && (
            <VuiTypography variant="caption" color={silenceColor} display="block">
              {proposal.silenceLabel}
            </VuiTypography>
          )}
        </Grid>
        <Grid item xs={12} md={3}>
          <ProposalActions
            proposal={proposal}
            onSetStatus={onSetStatus}
            onReject={onReject}
            onAcceptedAction={onAcceptedAction}
          />
        </Grid>
      </Grid>
    </VuiBox>
  );
}

function CreateProposalDialog({ open, onClose, clients, onCreateProposal }) {
  const [clientId, setClientId] = useState("");
  const [amountText, setAmountText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const amount = /^\d+$/.test(amountText) ? Number(amountText) : NaN;

  useEffect(() => {
    if (!open) return;
    setClientId("");
    setAmountText("");
    setSaving(false);
    setError("");
  }, [open]);
  const canCreate = Boolean(clientId && Number.isSafeInteger(amount) && amount > 0 && !saving);

  function close() {
    if (saving) return;
    onClose();
  }

  async function submit(event) {
    event.preventDefault();
    if (!canCreate || typeof onCreateProposal !== "function") return;
    setSaving(true);
    setError("");
    try {
      const created = await onCreateProposal({ clientId, amount });
      if (created === false || created === null) {
        setError("Unable to create proposal. Try again.");
        return;
      }
      onClose();
    } catch {
      setError("Unable to create proposal. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="sm"
      aria-labelledby="create-proposal-title"
      PaperProps={{
        sx: LIGHT_DIALOG_PAPER
      }}
    >
      <form aria-label="Create proposal form" noValidate onSubmit={submit}>
        <DialogTitle id="create-proposal-title" sx={{ color: visionColors.dark }}>Create proposal</DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2, borderColor: "#d0d5dd" }}>
          <Grid container spacing={2}>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel id="proposal-client-label" shrink sx={{ color: visionColors.dark }}>Client</InputLabel>
                <Select
                  native
                  id="proposal-client"
                  labelId="proposal-client-label"
                  label="Client"
                  displayEmpty
                  inputProps={{ "aria-labelledby": "proposal-client-label" }}
                  value={clientId}
                  onChange={event => setClientId(event.target.value)}
                  sx={{
                    color: visionColors.dark,
                    backgroundColor: "#fff",
                    minHeight: 44,
                    "& .MuiOutlinedInput-notchedOutline": { borderColor: "#98a2b3" },
                    "& .MuiSvgIcon-root": { color: visionColors.dark },
                    "& option": { color: visionColors.dark, backgroundColor: "#fff" }
                  }}
                >
                  <option value="" disabled>Select a client</option>
                  {clients.map(client => (
                    <option key={client.id} value={client.id}>{client.label}</option>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <VuiBox>
                <VuiTypography id="proposal-amount-label" component="label" htmlFor="proposal-amount" variant="caption" color="dark" display="block" mb={0.5}>
                  Amount
                </VuiTypography>
                <VuiInput
                  id="proposal-amount"
                  type="number"
                  value={amountText}
                  onChange={event => setAmountText(event.target.value)}
                  inputProps={{ min: 1, step: 1, inputMode: "numeric", "aria-labelledby": "proposal-amount-label" }}
                  sx={LIGHT_DIALOG_INPUT}
                />
              </VuiBox>
            </Grid>
          </Grid>
          {error && <VuiTypography role="alert" variant="caption" color="error" display="block" mt={2}>{error}</VuiTypography>}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <VuiButton type="button" variant="text" color="dark" onClick={close} sx={TOUCH_TARGET}>Cancel</VuiButton>
          <VuiButton type="submit" variant="contained" color="info" disabled={!canCreate} sx={TOUCH_TARGET}>
            {saving ? "Creating..." : "Create proposal"}
          </VuiButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function DeclineProposalDialog({ proposal, onClose, onRejectProposal }) {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!proposal) return;
    setReason("");
    setSaving(false);
    setError("");
  }, [proposal?.id]);

  if (!proposal) return null;

  async function submit(event) {
    event.preventDefault();
    if (saving || typeof onRejectProposal !== "function") return;
    setSaving(true);
    setError("");
    try {
      const result = await onRejectProposal(proposal.id, normalizeReason(reason));
      if (result === false) {
        setError("Unable to save reason. Try again.");
        return;
      }
      onClose();
    } catch {
      setError("Unable to save reason. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onClose={() => { if (!saving) onClose(); }}
      fullWidth
      maxWidth="xs"
      aria-labelledby="decline-proposal-title"
      PaperProps={{
        sx: LIGHT_DIALOG_PAPER
      }}
    >
      <form aria-label="Decline proposal form" noValidate onSubmit={submit}>
        <DialogTitle id="decline-proposal-title" sx={{ color: visionColors.dark }}>Decline proposal</DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2, borderColor: "#d0d5dd" }}>
          <VuiBox>
            <VuiTypography id="proposal-reason-label" component="label" htmlFor="proposal-reason" variant="caption" color="dark" display="block" mb={0.5}>
              Reason
            </VuiTypography>
            <VuiInput
              id="proposal-reason"
              value={reason}
              onChange={event => setReason(event.target.value.split(/\r\n|\n|\r/, 1)[0].slice(0, 24))}
              inputProps={{ maxLength: 24, "aria-labelledby": "proposal-reason-label" }}
              sx={LIGHT_DIALOG_INPUT}
            />
          </VuiBox>
          {error && <VuiTypography role="alert" variant="caption" color="error" display="block" mt={2}>{error}</VuiTypography>}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <VuiButton type="button" variant="text" color="dark" onClick={onClose} disabled={saving} sx={TOUCH_TARGET}>Cancel</VuiButton>
          <VuiButton type="submit" variant="contained" color="info" disabled={saving} sx={TOUCH_TARGET}>
            {saving ? "Saving..." : "Save reason"}
          </VuiButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function ProposalsWorkspace({
  model,
  onFilterChange,
  onCreateProposal,
  onSetProposalStatus,
  onRejectProposal,
  onAcceptedAction,
  onNavigate
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [rejectingProposal, setRejectingProposal] = useState(null);
  const filters = Array.isArray(model?.filters) ? model.filters : [];
  const metrics = Array.isArray(model?.metrics) ? model.metrics : [];
  const clients = Array.isArray(model?.clients)
    ? model.clients.filter(client => client && typeof client.id === "string" && client.id.trim())
    : [];
  const rows = Array.isArray(model?.rows) ? model.rows.filter(Boolean) : [];
  const hasClients = clients.length > 0;

  function openCreate() {
    if (!hasClients) return;
    setCreateOpen(true);
  }

  return (
    <VuiBox component="section" role="region" aria-label="Proposals workspace" minWidth={0}>
      <Grid container spacing={2.5}>
        <Grid item xs={12}>
          <VuiBox display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1.5}>
            <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Proposal desk</VuiTypography>
            <VuiBox display="flex" flexWrap="wrap" gap={1}>
              <VuiButton type="button" variant="outlined" color="info" onClick={() => onNavigate?.("Pipeline")} sx={TOUCH_TARGET}>
                Pipeline
              </VuiButton>
              {hasClients && (
                <VuiButton type="button" variant="contained" color="info" onClick={openCreate} sx={TOUCH_TARGET}>
                  New proposal
                </VuiButton>
              )}
            </VuiBox>
          </VuiBox>
        </Grid>
        <Grid item xs={12}>
          <Surface title="Proposal register" titleId="proposal-register-title" label="Proposal register">
            <VuiTypography variant="body2" color="text" sx={{ mb: 2 }}>
              Accepted / sent: {model?.responseBalanceText || "none"}
            </VuiTypography>
            <VuiBox role="group" aria-label="Filter proposals" display="flex" flexWrap="wrap" gap={1} mb={2}>
              {filters.map(filter => (
                <VuiButton
                  key={filter.id}
                  type="button"
                  variant={filter.id === model?.activeFilter ? "contained" : "outlined"}
                  color={filter.id === model?.activeFilter ? "info" : "text"}
                  aria-pressed={filter.id === model?.activeFilter}
                  onClick={() => onFilterChange?.(filter.id)}
                  sx={TOUCH_TARGET}
                >
                  {filter.label}
                </VuiButton>
              ))}
            </VuiBox>
            {rows.length ? (
              <VuiBox component="ul" role="list" aria-label="Proposals" sx={{ m: 0, p: 0, minWidth: 0 }}>
                {rows.map(proposal => (
                  <ProposalRow
                    key={proposal.id}
                    proposal={proposal}
                    onSetStatus={onSetProposalStatus}
                    onReject={setRejectingProposal}
                    onAcceptedAction={onAcceptedAction}
                  />
                ))}
              </VuiBox>
            ) : !hasClients ? (
              <VuiBox>
                <VuiTypography variant="body2" color="text" role="status" display="block" mb={1.5}>
                  {model?.noClientsText || "Add a client before you log a proposal."}
                </VuiTypography>
                <VuiButton type="button" variant="outlined" color="info" onClick={() => onNavigate?.("Clients")} sx={TOUCH_TARGET}>
                  Go to Clients
                </VuiButton>
              </VuiBox>
            ) : (
              <VuiBox>
                <VuiTypography variant="body2" color="text" role="status" display="block" mb={1.5}>
                  {model?.emptyText || "No proposals yet."}
                </VuiTypography>
                <VuiButton type="button" variant="outlined" color="info" onClick={openCreate} sx={TOUCH_TARGET}>
                  New proposal
                </VuiButton>
              </VuiBox>
            )}
          </Surface>
        </Grid>
        <Grid item xs={12}>
          <Surface title="Portfolio signals" titleId="proposal-metrics-title" label="Proposal metrics">
            <PortfolioSignals metrics={metrics} />
          </Surface>
        </Grid>
        {model?.forecastSample && (
          <Grid item xs={12}>
            <ForecastConfidence sample={model.forecastSample} />
          </Grid>
        )}
        <Grid item xs={12}>
          <VuiTypography component="p" variant="caption" color="text" role="note" sx={{ m: 0 }}>
            This records the sent date only. It does not send email.
          </VuiTypography>
        </Grid>
      </Grid>
      <CreateProposalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        clients={clients}
        onCreateProposal={onCreateProposal}
      />
      <DeclineProposalDialog
        proposal={rejectingProposal}
        onClose={() => setRejectingProposal(null)}
        onRejectProposal={onRejectProposal}
      />
    </VuiBox>
  );
}
