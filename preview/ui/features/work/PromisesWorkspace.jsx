import React, { useEffect, useState } from "react";
import {
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  FormLabel,
  Grid,
  InputLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select
} from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";

const TOUCH_TARGET = { minWidth: 44, minHeight: 44 };

function Surface({ children, label, title, titleId }) {
  return (
    <VuiBox
      component="section"
      role="region"
      aria-label={label}
      variant="gradient"
      bgColor="dark"
      borderRadius="lg"
      boxShadow="md"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
    >
      <VuiTypography id={titleId} component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </VuiBox>
  );
}

function MetricGrid({ items }) {
  if (!items.length) return null;

  return (
    <Grid container spacing={1.5}>
      {items.map(item => (
        <Grid item key={item.label} xs={6} sm={3}>
          <VuiBox
            variant="gradient"
            bgColor="dark"
            borderRadius="md"
            p={2}
            minHeight={88}
            sx={{ border: "1px solid rgba(255, 255, 255, 0.12)" }}
          >
            <VuiTypography variant="caption" color="text" display="block" mb={0.75}>
              {item.label}
            </VuiTypography>
            <VuiTypography variant="h5" color="white" fontWeight="bold">
              {item.valueText}
            </VuiTypography>
          </VuiBox>
        </Grid>
      ))}
    </Grid>
  );
}

function PromiseRow({ promise, onToggle, onAssign, onReschedule }) {
  const completed = Boolean(promise.completed);
  const toggleLabel = completed ? `Mark ${promise.text} incomplete` : `Mark ${promise.text} complete`;
  const tone = promise.dueTone === "attention" || promise.dueTone === "warning"
    ? "warning"
    : promise.dueTone === "error" || promise.dueTone === "overdue"
      ? "error"
      : promise.dueTone === "success"
        ? "success"
        : "text";

  return (
    <VuiBox
      component="li"
      data-promise-row={promise.id}
      sx={{
        listStyle: "none",
        borderBottom: "1px solid rgba(255, 255, 255, 0.12)",
        py: 1.5,
        minWidth: 0
      }}
    >
      <Grid container spacing={1.5} alignItems="center">
        <Grid item xs={12} md={5}>
          <VuiBox display="flex" alignItems="center" gap={1} minWidth={0}>
            <Checkbox
              checked={completed}
              onChange={() => onToggle(promise.id)}
              inputProps={{ "aria-label": toggleLabel, "aria-checked": String(completed) }}
              sx={{ ...TOUCH_TARGET, color: visionColors.text, "&.Mui-checked": { color: visionColors.success } }}
            />
            <VuiBox minWidth={0}>
              <VuiTypography
                variant="button"
                color={completed ? "text" : "white"}
                fontWeight="medium"
                display="block"
                sx={{ overflowWrap: "anywhere", textDecoration: completed ? "line-through" : "none" }}
              >
                {promise.text}
              </VuiTypography>
              <VuiBox display="flex" flexWrap="wrap" columnGap={1} rowGap={0.25}>
                {promise.clientName && (
                  <VuiTypography variant="caption" color="text">
                    {promise.clientName}
                  </VuiTypography>
                )}
                {promise.liveJobCount > 0 && (
                  <VuiTypography variant="caption" color="text">
                    {promise.liveJobCount} {promise.liveJobCount === 1 ? "live job" : "live jobs"}
                  </VuiTypography>
                )}
              </VuiBox>
            </VuiBox>
          </VuiBox>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <VuiTypography variant="caption" color="text" display="block">Due</VuiTypography>
          <VuiTypography variant="body2" color={tone} sx={{ overflowWrap: "anywhere" }}>
            {promise.dueLabel}
          </VuiTypography>
        </Grid>
        <Grid item xs={6} sm={4} md={2}>
          <VuiTypography variant="caption" color="text" display="block">Owner</VuiTypography>
          <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere" }}>
            {promise.ownerLabel}
          </VuiTypography>
        </Grid>
        <Grid item xs={12} sm={4} md={3}>
          <VuiBox display="flex" flexWrap="wrap" justifyContent={{ xs: "flex-start", md: "flex-end" }} gap={1}>
            <VuiButton
              type="button"
              variant={completed ? "outlined" : "contained"}
              color={completed ? "text" : "success"}
              aria-label={toggleLabel}
              onClick={() => onToggle(promise.id)}
              sx={TOUCH_TARGET}
            >
              {completed ? "Undo" : "Done"}
            </VuiButton>
            {!completed && (
              <VuiButton
                type="button"
                variant="outlined"
                color="info"
                aria-label={`Reschedule ${promise.text}`}
                onClick={() => onReschedule(promise)}
                sx={TOUCH_TARGET}
              >
                Reschedule
              </VuiButton>
            )}
            <VuiButton
              type="button"
              variant="outlined"
              color="info"
              aria-label={`Assign owner for ${promise.text}`}
              onClick={() => onAssign(promise)}
              sx={TOUCH_TARGET}
            >
              Assign
            </VuiButton>
          </VuiBox>
        </Grid>
      </Grid>
    </VuiBox>
  );
}

function PromiseList({ rows, onToggle, onAssign, onReschedule }) {
  return (
    <Surface label="Promises list" title="All promises" titleId="promises-list-title">
      {rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0, minWidth: 0 }}>
          {rows.map(promise => (
            <PromiseRow
              key={promise.id}
              promise={promise}
              onToggle={onToggle}
              onAssign={onAssign}
              onReschedule={onReschedule}
            />
          ))}
        </VuiBox>
      ) : (
        <VuiTypography variant="body2" color="text" role="status">
          No promises yet.
        </VuiTypography>
      )}
    </Surface>
  );
}

function TodayQueue({ queue, onNavigate }) {
  return (
    <Surface label="Due today follow-ups" title="Due today" titleId="today-followups-title">
      <MetricGrid items={queue.buckets} />
      {queue.rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0, mt: queue.buckets.length ? 2 : 0, minWidth: 0 }}>
          {queue.rows.map(row => (
            <VuiBox
              key={row.clientId}
              component="li"
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1.5,
                listStyle: "none",
                borderBottom: "1px solid rgba(255, 255, 255, 0.12)",
                py: 1.5,
                minWidth: 0
              }}
            >
              <VuiBox minWidth={0} flex="1 1 220px">
                <VuiTypography variant="button" color="white" fontWeight="medium" display="block" sx={{ overflowWrap: "anywhere" }}>
                  {row.clientName}
                </VuiTypography>
                <VuiBox display="flex" flexWrap="wrap" columnGap={1} rowGap={0.25}>
                  <VuiTypography variant="caption" color="warning">{row.statusLabel}</VuiTypography>
                  <VuiTypography variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>{row.reasonText}</VuiTypography>
                </VuiBox>
              </VuiBox>
              <VuiButton
                type="button"
                variant="outlined"
                color="info"
                aria-label={`Open client ${row.clientName}`}
                onClick={() => onNavigate("clients", row.clientId)}
                sx={TOUCH_TARGET}
              >
                Open client
              </VuiButton>
            </VuiBox>
          ))}
        </VuiBox>
      ) : (
        <VuiTypography variant="body2" color="text" role="status" display="block" mt={queue.buckets.length ? 2 : 0}>
          {queue.emptyText}
        </VuiTypography>
      )}
      <Divider sx={{ borderColor: "rgba(255, 255, 255, 0.12)", my: 2 }} />
      <VuiBox component="section" role="region" aria-label="Next steps" minWidth={0}>
        <VuiTypography component="h3" variant="button" color="white" fontWeight="bold" display="block" mb={1.5}>
          Next steps
        </VuiTypography>
        {queue.nextSteps.length ? (
          <VuiBox component="ul" role="list" sx={{ m: 0, p: 0, minWidth: 0 }}>
            {queue.nextSteps.map((step, index) => (
              <VuiBox
                key={`${step.clientId}-${index}`}
                component="li"
                display="flex"
                flexWrap="wrap"
                alignItems="center"
                justifyContent="space-between"
                gap={1}
                sx={{ listStyle: "none", borderBottom: "1px solid rgba(255, 255, 255, 0.12)", py: 1.25 }}
              >
                <VuiBox minWidth={0}>
                  <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere" }}>{step.stepText}</VuiTypography>
                  <VuiTypography variant="caption" color="text">{step.clientName}</VuiTypography>
                </VuiBox>
                <VuiTypography variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>{step.dueLabel}</VuiTypography>
              </VuiBox>
            ))}
          </VuiBox>
        ) : (
          <VuiTypography variant="body2" color="text" role="status">
            {queue.emptyNextStepsText}
          </VuiTypography>
        )}
      </VuiBox>
    </Surface>
  );
}

function CreatePromiseDialog({ open, onClose, model, onCreatePromise, initialClientId = "" }) {
  const [draft, setDraft] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [clientId, setClientId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setDraft("");
    setDueDate("");
    setClientId(initialClientId);
    setSaving(false);
    setError("");
  }, [open, initialClientId]);

  const firstLine = draft.split(/\r\n|\n|\r/, 1)[0] || "";
  const promiseText = firstLine.trim().slice(0, 90);
  const canCreate = Boolean(promiseText && dueDate && !saving);

  async function submit(event) {
    event.preventDefault();
    if (!promiseText || !dueDate || saving) return;
    setSaving(true);
    setError("");
    try {
      const createdId = await onCreatePromise({ text: promiseText, dueDate, clientId: clientId || null });
      if (createdId === null || createdId === false || createdId === undefined || createdId === "") {
        setError("Unable to create promise. Try again.");
        return;
      }
      onClose();
    } catch {
      setError("Unable to create promise. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="create-promise-title">
      <form onSubmit={submit}>
        <DialogTitle id="create-promise-title">Create promise</DialogTitle>
        <DialogContent dividers>
          <VuiBox display="flex" flexDirection="column" gap={2}>
            <VuiBox>
              <VuiTypography id="promise-text-label" variant="caption" color="text" display="block" mb={0.75}>
                Promise text
              </VuiTypography>
              <VuiInput
                value={draft}
                multiline
                minRows={2}
                maxRows={4}
                onChange={event => setDraft(event.target.value.split(/\r\n|\n|\r/, 1)[0].slice(0, 90))}
                inputProps={{ "aria-label": "Promise text", "aria-describedby": "promise-text-help", maxLength: 90 }}
                sx={{ width: "100%", minHeight: 88 }}
              />
              <VuiTypography id="promise-text-help" variant="caption" color="text" display="block" mt={0.5}>
                The first line is saved, up to 90 characters.
              </VuiTypography>
            </VuiBox>
            <FormControl component="fieldset" sx={{ border: 0, m: 0, p: 0, minWidth: 0 }}>
              <FormLabel component="legend" id="promise-due-label" sx={{ color: visionColors.text, mb: 0.5 }}>
                Due date
              </FormLabel>
              <RadioGroup
                aria-labelledby="promise-due-label"
                name="promise-due-date"
                value={dueDate}
                onChange={event => setDueDate(event.target.value)}
                sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, minmax(0, 1fr))" }, gap: 0.5 }}
              >
                {model.dateOptions.map(option => (
                  <FormControlLabel
                    key={option.value}
                    value={option.value}
                    control={<Radio sx={{ ...TOUCH_TARGET, color: visionColors.text, "&.Mui-checked": { color: visionColors.primary } }} />}
                    label={option.label}
                    sx={{ m: 0, minHeight: 44, color: visionColors.white, "& .MuiFormControlLabel-label": { overflowWrap: "anywhere" } }}
                  />
                ))}
              </RadioGroup>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel id="promise-client-label" shrink sx={{ color: visionColors.text }}>
                Client (optional)
              </InputLabel>
              <Select
                id="promise-client"
                labelId="promise-client-label"
                label="Client (optional)"
                value={clientId}
                onChange={event => setClientId(event.target.value)}
                sx={{ color: visionColors.white, minHeight: 44, "& .MuiOutlinedInput-notchedOutline": { borderColor: "rgba(255, 255, 255, 0.28)" }, "& .MuiSvgIcon-root": { color: visionColors.text } }}
              >
                <MenuItem value="">None</MenuItem>
                {model.clients.map(client => (
                  <MenuItem key={client.id} value={client.id}>{client.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
            {error && <VuiTypography variant="caption" color="error" role="alert">{error}</VuiTypography>}
          </VuiBox>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <VuiButton type="button" variant="text" color="text" onClick={onClose} sx={TOUCH_TARGET}>
            Cancel
          </VuiButton>
          <VuiButton type="submit" variant="gradient" color="info" disabled={!canCreate} sx={TOUCH_TARGET}>
            Create promise
          </VuiButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function AssignPromiseOwnerDialog({ promise, owners, onClose, onAssignPromiseOwner }) {
  const [ownerId, setOwnerId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!promise) return;
    setOwnerId(promise.ownerId || "");
    setSaving(false);
    setError("");
  }, [promise?.id]);

  if (!promise) return null;

  const ownerOptions = [...owners];
  if (promise.ownerId && !ownerOptions.some(owner => owner.id === promise.ownerId)) {
    ownerOptions.push({ id: promise.ownerId, label: promise.ownerLabel });
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await onAssignPromiseOwner(promise.id, ownerId);
      if (result === false) {
        setError("Unable to save assignment. Try again.");
        return;
      }
      onClose();
    } catch {
      setError("Unable to save assignment. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="assign-promise-owner-title">
      <form onSubmit={submit}>
        <DialogTitle id="assign-promise-owner-title">Assign promise owner</DialogTitle>
        <DialogContent dividers>
          <FormControl component="fieldset" sx={{ border: 0, m: 0, p: 0, width: "100%" }}>
            <FormLabel component="legend" id="promise-owner-label" sx={{ color: visionColors.text, mb: 0.5 }}>
              Owner for {promise.text}
            </FormLabel>
            <RadioGroup
              aria-labelledby="promise-owner-label"
              name="promise-owner"
              value={ownerId}
              onChange={event => setOwnerId(event.target.value)}
            >
              <FormControlLabel
                value=""
                control={<Radio sx={{ ...TOUCH_TARGET, color: visionColors.text, "&.Mui-checked": { color: visionColors.primary } }} />}
                label="Nobody"
                sx={{ m: 0, minHeight: 44, color: visionColors.white }}
              />
              {ownerOptions.map(owner => (
                <FormControlLabel
                  key={owner.id}
                  value={owner.id}
                  control={<Radio sx={{ ...TOUCH_TARGET, color: visionColors.text, "&.Mui-checked": { color: visionColors.primary } }} />}
                  label={owner.label}
                  sx={{ m: 0, minHeight: 44, color: visionColors.white, "& .MuiFormControlLabel-label": { overflowWrap: "anywhere" } }}
                />
              ))}
            </RadioGroup>
          </FormControl>
          {error && <VuiTypography variant="caption" color="error" role="alert" display="block" mt={1}>{error}</VuiTypography>}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <VuiButton type="button" variant="text" color="text" onClick={onClose} sx={TOUCH_TARGET}>
            Cancel
          </VuiButton>
          <VuiButton type="submit" variant="gradient" color="info" disabled={saving} sx={TOUCH_TARGET}>
            Save assignment
          </VuiButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function ReschedulePromiseDialog({ promise, onClose, onReschedulePromise }) {
  const [dueDate, setDueDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!promise) return;
    setDueDate(promise.dueDate || "");
    setSaving(false);
    setError("");
  }, [promise?.id, promise?.dueDate]);

  if (!promise) return null;

  async function submit(event) {
    event.preventDefault();
    if (!dueDate || saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await onReschedulePromise(promise.id, dueDate);
      if (result === false || result === null || result === undefined) {
        setError("Unable to reschedule promise. Try again.");
        return;
      }
      onClose();
    } catch {
      setError("Unable to reschedule promise. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onClose={() => { if (!saving) onClose(); }} fullWidth maxWidth="xs" aria-labelledby="reschedule-promise-title">
      <form onSubmit={submit}>
        <DialogTitle id="reschedule-promise-title">Reschedule promise</DialogTitle>
        <DialogContent dividers>
          <VuiBox display="flex" flexDirection="column" gap={1.5}>
            <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere" }}>
              {promise.text}
            </VuiTypography>
            <VuiInput
              type="date"
              value={dueDate}
              onChange={event => setDueDate(event.target.value)}
              inputProps={{ "aria-label": "Due date" }}
              sx={{ width: "100%" }}
            />
            {error && <VuiTypography variant="caption" color="error" role="alert">{error}</VuiTypography>}
          </VuiBox>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <VuiButton type="button" variant="text" color="text" onClick={onClose} disabled={saving} sx={TOUCH_TARGET}>
            Cancel
          </VuiButton>
          <VuiButton type="submit" variant="gradient" color="info" disabled={!dueDate || saving} sx={TOUCH_TARGET}>
            Save date
          </VuiButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function PromisesWorkspace({
  model,
  onOwnerFilterChange,
  onCreatePromise,
  onTogglePromise,
  onAssignPromiseOwner,
  onReschedulePromise,
  onNavigate,
  createPromiseClientId = null,
  onPromisePrefillConsumed
}) {
  const [view, setView] = useState("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [assignment, setAssignment] = useState(null);
  const [rescheduling, setRescheduling] = useState(null);
  const ownerFilter = model.ownerFilter;

  useEffect(() => {
    if (createPromiseClientId) setCreateOpen(true);
  }, [createPromiseClientId]);

  function closeCreateDialog() {
    setCreateOpen(false);
    if (createPromiseClientId) onPromisePrefillConsumed?.();
  }

  return (
    <VuiBox
      component="section"
      role="region"
      aria-label="Promises workspace"
      display="flex"
      flexDirection="column"
      gap={2}
      minWidth={0}
    >
      <VuiBox display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1.5}>
        <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">
          Promises
        </VuiTypography>
        <VuiButton type="button" variant="gradient" color="info" onClick={() => setCreateOpen(true)} sx={TOUCH_TARGET}>
          New promise
        </VuiButton>
      </VuiBox>
      <VuiBox display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1.5}>
        <VuiBox role="group" aria-label="Promise views" display="flex" flexWrap="wrap" gap={1}>
          <VuiButton
            type="button"
            variant={view === "all" ? "contained" : "outlined"}
            color="info"
            aria-pressed={view === "all"}
            onClick={() => setView("all")}
            sx={TOUCH_TARGET}
          >
            All promises
          </VuiButton>
          <VuiButton
            type="button"
            variant={view === "today" ? "contained" : "outlined"}
            color="info"
            aria-pressed={view === "today"}
            onClick={() => setView("today")}
            sx={TOUCH_TARGET}
          >
            Due today
          </VuiButton>
        </VuiBox>
        {view === "all" && (
          <VuiBox role="group" aria-label="Promise owner filter" display="flex" flexWrap="wrap" gap={1}>
            <VuiButton
              type="button"
              variant={ownerFilter === "mine" ? "contained" : "outlined"}
              color="info"
              aria-pressed={ownerFilter === "mine"}
              onClick={() => onOwnerFilterChange("mine")}
              sx={TOUCH_TARGET}
            >
              Mine
            </VuiButton>
            {model.canFilterEveryone && (
              <VuiButton
                type="button"
                variant={ownerFilter === "everyone" ? "contained" : "outlined"}
                color="info"
                aria-pressed={ownerFilter === "everyone"}
                onClick={() => onOwnerFilterChange("everyone")}
                sx={TOUCH_TARGET}
              >
                Everyone
              </VuiButton>
            )}
          </VuiBox>
        )}
      </VuiBox>
      {view === "all" ? (
        <>
          <PromiseList
            rows={model.rows}
            onToggle={onTogglePromise}
            onAssign={setAssignment}
            onReschedule={setRescheduling}
          />
          <Surface label="Promise metrics" title="Commitment summary" titleId="promise-metrics-title">
            <MetricGrid items={model.metrics} />
          </Surface>
        </>
      ) : (
        <TodayQueue queue={model.todayQueue} onNavigate={onNavigate} />
      )}
      <CreatePromiseDialog
        open={createOpen}
        onClose={closeCreateDialog}
        model={model}
        onCreatePromise={onCreatePromise}
        initialClientId={createPromiseClientId || ""}
      />
      <AssignPromiseOwnerDialog
        promise={assignment}
        owners={model.owners}
        onClose={() => setAssignment(null)}
        onAssignPromiseOwner={onAssignPromiseOwner}
      />
      <ReschedulePromiseDialog
        promise={rescheduling}
        onClose={() => setRescheduling(null)}
        onReschedulePromise={onReschedulePromise}
      />
    </VuiBox>
  );
}
