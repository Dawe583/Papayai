import React from "react";
import { Grid } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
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
      borderRadius="lg"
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
        <Grid container spacing={1.5} component="ul" role="list" sx={{ m: 0, p: 0, listStyle: "none" }}>
          {items.map(item => (
            <Grid item xs={6} sm={4} md={2.4} component="li" key={item.label}>
              <VuiBox
                minWidth={0}
                minHeight={80}
                p={2}
                borderRadius="md"
                sx={{ border: "1px solid rgba(255, 255, 255, 0.12)", backgroundColor: "rgba(255, 255, 255, 0.03)" }}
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

function DueRow({ item, onNavigate, onCompleteTask }) {
  const isTask = Boolean(item.taskId);
  const openLabel = `Open ${String(item.kindLabel || "deadline").toLowerCase()} ${item.title}`;
  return (
    <VuiBox component="li" display="flex" flexWrap="wrap" alignItems="center" gap={1.5} minWidth={0} py={1.5} sx={{ listStyle: "none", borderBottom: "1px solid rgba(255, 255, 255, 0.12)" }}>
      <VuiBox flex="1 1 12rem" minWidth={0}>
        <VuiTypography variant="caption" color="info" display="block">{item.kindLabel}</VuiTypography>
        <VuiTypography variant="button" color="white" fontWeight="medium" display="block" sx={{ overflowWrap: "anywhere" }}>
          {item.title}
        </VuiTypography>
        {item.detail && <VuiTypography variant="caption" color="text" display="block" sx={{ overflowWrap: "anywhere" }}>{item.detail}</VuiTypography>}
      </VuiBox>
      <VuiBox display="grid" gap={0.25} sx={{ flex: "0 1 auto", textAlign: { xs: "left", sm: "right" } }}>
        {item.dateLabel && <VuiTypography variant="caption" color="text">{item.dateLabel}</VuiTypography>}
        {item.dueLabel && <VuiTypography variant="caption" color="text">{item.dueLabel}</VuiTypography>}
      </VuiBox>
      <VuiButton type="button" variant="outlined" color="info" aria-label={openLabel} onClick={() => onNavigate?.(item.route, item.routeId || item.id)} sx={TOUCH_TARGET}>
        Open
      </VuiButton>
      {isTask && (
        <VuiButton type="button" variant="gradient" color="info" aria-label="Mark task complete" onClick={() => onCompleteTask?.(item.taskId)} sx={TOUCH_TARGET}>
          Done
        </VuiButton>
      )}
    </VuiBox>
  );
}

function DatedDeadlines({ model, onRangeChange, onNavigate, onAddTask, onCompleteTask }) {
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
          <VuiBox component="ul" role="list" sx={{ m: 0, p: 0, minWidth: 0 }}>
            {group.items.map(item => <DueRow key={item.id} item={item} onNavigate={onNavigate} onCompleteTask={onCompleteTask} />)}
          </VuiBox>
        </VuiBox>
      )) : <VuiTypography role="status" variant="body2" color="text">{model.emptyDueText || "Nothing here. Widen the range to see more."}</VuiTypography>}
      <VuiBox display="flex" flexWrap="wrap" gap={1}>
        <VuiButton type="button" variant="outlined" color="info" onClick={onAddTask} sx={TOUCH_TARGET}>Add a task</VuiButton>
        <VuiButton type="button" variant="outlined" color="info" onClick={() => onNavigate?.("kalendar")} sx={TOUCH_TARGET}>Calendar</VuiButton>
      </VuiBox>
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
      <Summary items={summary} />
      <Obligations items={obligations} onNavigate={onNavigate} onPromiseObligation={onPromiseObligation} />
      <DatedDeadlines model={model} onRangeChange={onRangeChange} onNavigate={onNavigate} onAddTask={onAddTask} onCompleteTask={onCompleteTask} />
    </VuiBox>
  );
}
