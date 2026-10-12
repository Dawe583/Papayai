import React from "react";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

const ACTIONS = [
  { id: "capture", label: "Capture note", onAction: "onCapture" },
  { id: "inbox", label: "File Inbox", onAction: "onFileInbox" },
  { id: "job", label: "Create job", onAction: "onNewJob" },
  { id: "invoice", label: "Open invoice candidate", onAction: "onInvoiceCandidate", valueKey: "jobId" },
  { id: "report", label: "Open weekly report", onAction: "onWeeklyReport", valueKey: "period" }
];

export default function ActionsWorkspace({
  actionState,
  onCapture,
  onFileInbox,
  onNewJob,
  onInvoiceCandidate,
  onWeeklyReport
}) {
  const callbacks = { onCapture, onFileInbox, onNewJob, onInvoiceCandidate, onWeeklyReport };
  const states = actionState && typeof actionState === "object" ? actionState : {};

  return (
    <VuiBox component="section" aria-label="Actions workspace" display="grid" gap={2} minWidth={0}>
      <VuiTypography component="h2" variant="h5" color="white" fontWeight="bold">
        Actions
      </VuiTypography>
      <VuiBox
        component="ul"
        display="grid"
        gridTemplateColumns={{ xs: "minmax(0, 1fr)", md: "repeat(2, minmax(0, 1fr))" }}
        gap={2}
        sx={{ listStyle: "none", m: 0, p: 0 }}
      >
        {ACTIONS.map(action => {
          const state = states[action.id] && typeof states[action.id] === "object" ? states[action.id] : {};
          const callback = callbacks[action.onAction];
          const value = action.valueKey ? state[action.valueKey] : undefined;
          const hasValue = !action.valueKey || (typeof value === "string" && value.length > 0);
          const available = state.available === true && typeof callback === "function" && hasValue;
          const detail = available ? state.detail : state.unavailableReason || "Unavailable.";

          return (
            <VuiBox
              component="li"
              key={action.id}
              display="grid"
              alignContent="start"
              gap={1.5}
              variant="gradient"
              bgColor="dark"
              borderRadius="lg"
              boxShadow="md"
              p={{ xs: 2, sm: 3 }}
              minWidth={0}
            >
              <VuiTypography component="h3" variant="h6" color="white" fontWeight="bold" sx={{ overflowWrap: "anywhere" }}>
                {action.label}
              </VuiTypography>
              <VuiTypography variant="body2" color="text" sx={{ overflowWrap: "anywhere" }}>
                {detail || "Available."}
              </VuiTypography>
              <VuiButton
                type="button"
                variant="outlined"
                color="info"
                disabled={!available}
                onClick={() => {
                  if (!available) return;
                  if (action.valueKey) callback(value);
                  else callback();
                }}
                sx={{ minHeight: 44, width: "100%", justifyContent: "flex-start", textAlign: "left", textTransform: "none" }}
              >
                {action.label}
              </VuiButton>
            </VuiBox>
          );
        })}
      </VuiBox>
    </VuiBox>
  );
}
