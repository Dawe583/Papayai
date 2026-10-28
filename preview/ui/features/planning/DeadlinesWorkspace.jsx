import React, { useEffect, useState } from "react";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

const TOUCH_TARGET = { minWidth: 44, minHeight: 44 };

function Surface({ label, title, children }) {
  return (
    <VuiBox
      component="section"
      role="region"
      aria-label={label}
      variant="gradient"
      bgColor="dark"
      borderRadius="xl"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
      display="grid"
      gap={2}
    >
      <VuiTypography component="h2" variant="button" color="white" fontWeight="bold">
        {title}
      </VuiTypography>
      {children}
    </VuiBox>
  );
}

function Summary({ items }) {
  return (
    <Surface label="Deadline summary" title="Overview">
      {items.length ? (
        <VuiBox component="dl" sx={{ display: "grid", gap: 1, m: 0 }}>
          {items.map(item => (
            <VuiBox
              key={item.label}
              component="div"
              display="flex"
              justifyContent="space-between"
              alignItems="baseline"
              gap={2}
              py={1}
              sx={{ borderBottom: "1px solid rgba(255, 255, 255, 0.12)" }}
            >
              <VuiTypography component="dt" variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>
                {item.label}
              </VuiTypography>
              <VuiTypography component="dd" variant="button" color="white" fontWeight="bold" sx={{ m: 0 }}>
                {item.valueText}
              </VuiTypography>
            </VuiBox>
          ))}
        </VuiBox>
      ) : <VuiTypography role="status" variant="body2" color="text">No deadline summary available.</VuiTypography>}
    </Surface>
  );
}

function ObligationRow({ item, onNavigate, onPromiseObligation }) {
  const actionLabel = item.promiseActionLabel || "Promise";
  return (
    <VuiBox component="li" display="grid" gap={1} minWidth={0} py={1.5} sx={{ listStyle: "none", borderBottom: "1px solid rgba(255, 255, 255, 0.12)" }}>
      <VuiBox display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1} minWidth={0}>
        <VuiTypography variant="button" color="white" fontWeight="medium" sx={{ overflowWrap: "anywhere" }}>
          {item.title}
        </VuiTypography>
        {item.statusLabel && <VuiTypography variant="caption" color="info">{item.statusLabel}</VuiTypography>}
      </VuiBox>
      {[item.dateLabel, item.appliesTo, item.supervisor].filter(Boolean).map((text, index) => (
        <VuiTypography key={`${item.id}-detail-${index}`} variant="body2" color="text" sx={{ overflowWrap: "anywhere" }}>
          {text}
        </VuiTypography>
      ))}
      {item.offer && (
        <VuiTypography variant="body2" color="white" fontWeight="medium" sx={{ overflowWrap: "anywhere" }}>
          {item.offer}
        </VuiTypography>
      )}
      <VuiBox display="flex" flexWrap="wrap" alignItems="center" gap={1}>
        {item.promise ? (
          <>
            <VuiTypography variant="caption" color="text">Promised, {item.promise.dueLabel}</VuiTypography>
            <VuiButton type="button" variant="outlined" color="info" aria-label="Open promises" onClick={() => onNavigate?.("sliby")} sx={TOUCH_TARGET}>
              Open promises
            </VuiButton>
          </>
        ) : (
          <VuiButton
            type="button"
            variant="gradient"
            color="info"
            aria-label={`${actionLabel} ${item.title}`}
            onClick={() => onPromiseObligation?.(item.id)}
            sx={TOUCH_TARGET}
          >
            {actionLabel}
          </VuiButton>
        )}
      </VuiBox>
    </VuiBox>
  );
}

function Obligations({ items, onNavigate, onPromiseObligation }) {
  return (
    <Surface label="Statutory obligations" title="Statutory obligations">
      {items.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0, minWidth: 0 }}>
          {items.map(item => (
            <ObligationRow key={item.id} item={item} onNavigate={onNavigate} onPromiseObligation={onPromiseObligation} />
          ))}
        </VuiBox>
      ) : <VuiTypography role="status" variant="body2" color="text">No statutory obligations.</VuiTypography>}
    </Surface>
  );
}

function DueRow({ item, onNavigate, onCompleteTask, lastItem }) {
  const isTask = Boolean(item.taskId);
  const openLabel = `Open ${String(item.kindLabel || "deadline").toLowerCase()} ${item.title}`;
  return (
    <VuiBox
      component="li"
      position="relative"
      minWidth={0}
      mb={lastItem ? 0 : "24px"}
      sx={theme => ({
        listStyle: "none",
        "&::after": {
          content: "''",
          position: "absolute",
          top: "10%",
          left: "14px",
          height: lastItem ? "90%" : "100%",
          borderRight: `${theme.borders.borderWidth[2]} solid ${theme.borders.borderColor.white}`
        }
      })}
    >
      <VuiBox
        aria-hidden="true"
        width="1.625rem"
        height="1.625rem"
        borderRadius="50%"
        position="absolute"
        top="3.25%"
        left="-8px"
        zIndex={2}
        display="flex"
        alignItems="center"
        justifyContent="center"
      >
        <VuiBox width="8px" height="8px" borderRadius="50%" bgColor="info" />
      </VuiBox>
      <VuiBox ml="30px" pt={0.5} lineHeight={1.5} maxWidth="30rem" minWidth={0}>
        <VuiTypography variant="caption" color="info" display="block">{item.kindLabel}</VuiTypography>
        <VuiTypography component="h4" variant="button" color="white" fontWeight="medium" sx={{ overflowWrap: "anywhere" }}>
          {item.title}
        </VuiTypography>
        {item.detail && <VuiTypography variant="caption" color="text" display="block" sx={{ overflowWrap: "anywhere" }}>{item.detail}</VuiTypography>}
        <VuiBox display="flex" flexWrap="wrap" alignItems="center" gap={1} mt={0.5}>
          {item.dateLabel && <VuiTypography variant="caption" color="text">{item.dateLabel}</VuiTypography>}
          {item.dueLabel && <VuiTypography variant="caption" color="text">{item.dueLabel}</VuiTypography>}
        </VuiBox>
        <VuiBox display="flex" flexWrap="wrap" alignItems="center" gap={1} mt={1}>
          {item.route !== "terminy" && (
            <VuiButton type="button" variant="outlined" color="info" aria-label={openLabel} onClick={() => onNavigate?.(item.route, item.routeId || item.id)} sx={TOUCH_TARGET}>
              Open
            </VuiButton>
          )}
          {isTask && (
            <VuiButton type="button" variant="gradient" color="info" aria-label="Mark task complete" onClick={() => onCompleteTask?.(item.taskId)} sx={TOUCH_TARGET}>
              Done
            </VuiButton>
          )}
        </VuiBox>
      </VuiBox>
    </VuiBox>
  );
}

function CreateTaskDialog({ open, onClose, onAddTask }) {
  const [text, setText] = useState("");
  const [deadline, setDeadline] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setText("");
    setDeadline("");
    setSaving(false);
    setError("");
  }, [open]);

  const normalizedText = text.trim().slice(0, 200);

  async function submit(event) {
    event.preventDefault();
    if (!normalizedText || saving || typeof onAddTask !== "function") return;
    setSaving(true);
    setError("");
    try {
      const result = await onAddTask({ text: normalizedText, deadline, priority: 2 });
      if (result === false || result === null || result === undefined || result === "") {
        setError("Unable to create task. Try again.");
        return;
      }
      onClose();
    } catch {
      setError("Unable to create task. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onClose={() => { if (!saving) onClose(); }} fullWidth maxWidth="sm" aria-labelledby="create-task-title">
      <form onSubmit={submit}>
        <DialogTitle id="create-task-title">Add a task</DialogTitle>
        <DialogContent dividers>
          <VuiBox display="grid" gap={1.5}>
            <VuiInput
              value={text}
              onChange={event => setText(event.target.value.slice(0, 200))}
              inputProps={{ "aria-label": "Task title", maxLength: 200 }}
              sx={{ width: "100%" }}
            />
            <VuiTypography variant="caption" color="text">A task can be added without a date.</VuiTypography>
            <VuiInput
              type="date"
              value={deadline}
              onChange={event => setDeadline(event.target.value)}
              inputProps={{ "aria-label": "Due date (optional)" }}
              sx={{ width: "100%" }}
            />
            {error && <VuiTypography variant="caption" color="error" role="alert">{error}</VuiTypography>}
          </VuiBox>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <VuiButton type="button" variant="text" color="text" onClick={onClose} disabled={saving} sx={TOUCH_TARGET}>
            Cancel
          </VuiButton>
          <VuiButton type="submit" variant="gradient" color="info" disabled={!normalizedText || saving} sx={TOUCH_TARGET}>
            Save task
          </VuiButton>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function DatedDeadlines({ model, onRangeChange, onNavigate, onAddTask, onCompleteTask }) {
  const [createOpen, setCreateOpen] = useState(false);
  const ranges = Array.isArray(model.ranges) ? model.ranges : [];
  const groups = Array.isArray(model.dueGroups)
    ? model.dueGroups.filter(group => group && Array.isArray(group.items) && group.items.length)
    : [];
  return (
    <Surface label="Dated deadlines" title="Dated deadlines">
      {ranges.length > 0 && (
        <VuiBox role="group" aria-label="Deadline range" display="flex" flexWrap="wrap" gap={1}>
          {ranges.map(range => (
            <VuiButton
              key={range.value}
              type="button"
              variant={model.range === range.value ? "contained" : "outlined"}
              color="info"
              aria-pressed={model.range === range.value}
              onClick={() => onRangeChange?.(range.value)}
              sx={TOUCH_TARGET}
            >
              {range.label}
            </VuiButton>
          ))}
        </VuiBox>
      )}
      {groups.length ? groups.map(group => (
        <VuiBox component="section" key={group.label} minWidth={0}>
          <VuiTypography component="h3" variant="button" color="white" fontWeight="bold" mb={1}>
            {group.label}
          </VuiTypography>
          <VuiBox component="ul" role="list" aria-label={`${group.label} deadlines`} sx={{ m: 0, p: 0, pl: 1, minWidth: 0 }}>
            {group.items.map((item, index) => (
              <DueRow key={item.id} item={item} onNavigate={onNavigate} onCompleteTask={onCompleteTask} lastItem={index === group.items.length - 1} />
            ))}
          </VuiBox>
        </VuiBox>
      )) : <VuiTypography role="status" variant="body2" color="text">{model.emptyDueText || "Nothing here. Widen the range to see more."}</VuiTypography>}
      <VuiBox display="flex" flexWrap="wrap" gap={1}>
        <VuiButton type="button" variant="outlined" color="info" onClick={() => setCreateOpen(true)} disabled={!onAddTask} sx={TOUCH_TARGET}>Add a task</VuiButton>
        <VuiButton type="button" variant="outlined" color="info" onClick={() => onNavigate?.("kalendar")} sx={TOUCH_TARGET}>Calendar</VuiButton>
      </VuiBox>
      <CreateTaskDialog open={createOpen} onClose={() => setCreateOpen(false)} onAddTask={onAddTask} />
    </Surface>
  );
}

export default function DeadlinesWorkspace({ model, onRangeChange, onNavigate, onAddTask, onCompleteTask, onPromiseObligation }) {
  if (!model) {
    return (
      <VuiBox component="section" role="region" aria-label="Deadlines workspace" minWidth={0}>
        <VuiTypography role="status" variant="body2" color="text">Deadline data is unavailable.</VuiTypography>
      </VuiBox>
    );
  }

  const summary = Array.isArray(model.summary) ? model.summary : [];
  const obligations = Array.isArray(model.obligations) ? model.obligations : [];
  return (
    <VuiBox component="section" role="region" aria-label="Deadlines workspace" display="grid" gap={2} minWidth={0}>
      <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Deadlines</VuiTypography>
      <VuiBox
        display="grid"
        gap={3}
        minWidth={0}
        sx={{ gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 2fr) minmax(0, 1fr)" } }}
      >
        <DatedDeadlines model={model} onRangeChange={onRangeChange} onNavigate={onNavigate} onAddTask={onAddTask} onCompleteTask={onCompleteTask} />
        <VuiBox display="grid" gap={2} alignContent="start" minWidth={0}>
          <Obligations items={obligations} onNavigate={onNavigate} onPromiseObligation={onPromiseObligation} />
          <Summary items={summary} />
        </VuiBox>
      </VuiBox>
    </VuiBox>
  );
}
