import { useState } from "react";
import { Alert, Button, Chip, Divider } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";

const isLightTheme = theme => theme.palette.dark.body !== visionColors.body;
const primaryText = theme => isLightTheme(theme) ? theme.palette.text.primary : visionColors.white;
const secondaryText = theme => isLightTheme(theme) ? theme.palette.text.secondary : visionColors.text;

function Outcome({ result }) {
  if (!result) return null;
  const severity = result.status === "success" || result.status === "undone" ? "success" : result.status === "error" ? "error" : "info";
  return <Alert severity={severity} role="status">{result.detail || (result.status === "undone" ? "The last Inbox filing was reversed." : result.status)}</Alert>;
}

export default function ActionsWorkspace({ model, onOpenAction, onFileInbox, onUndoInbox, onNavigate }) {
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState(null);
  if (model?.state !== "ready") {
    return <Alert severity={model?.state === "error" ? "error" : "info"} role="status">{model?.message || "Action data is unavailable."}</Alert>;
  }

  const inbox = model.inbox;
  const confirmFile = () => {
    const outcome = onFileInbox?.(inbox.ids);
    setResult(outcome || { status: "unavailable", detail: "Inbox filing is unavailable." });
    setConfirming(false);
  };
  const undoFile = () => {
    const outcome = onUndoInbox?.();
    setResult(outcome || { status: "unavailable", detail: "Inbox undo is unavailable." });
  };

  return (
    <VuiBox component="section" aria-label="Actions workspace" display="grid" gap={2.5} minWidth={0}>
      <VuiBox component="header" sx={{ borderBottom: "1px solid", borderColor: "divider", pb: 2 }}>
        <VuiTypography variant="overline" sx={{ color: secondaryText }}>Work queue</VuiTypography>
        <VuiTypography component="h2" variant="h4" sx={{ color: primaryText }} fontWeight="bold">Do the next real thing</VuiTypography>
        <VuiTypography variant="body2" sx={{ color: secondaryText }}>Opening a destination never claims that work was completed. Inbox filing requires a separate confirmation.</VuiTypography>
      </VuiBox>

      <VuiBox component="section" aria-label="Inbox filing queue" display="grid" gap={1.5} sx={{ borderLeft: "3px solid", borderColor: "warning.main", pl: 2 }}>
        <VuiBox display="flex" flexWrap="wrap" alignItems="baseline" justifyContent="space-between" gap={1}>
          <VuiTypography component="h3" variant="h5" sx={{ color: primaryText }} fontWeight="bold">Inbox · {inbox.visibleCount} visible notes</VuiTypography>
          <VuiTypography variant="caption" sx={{ color: secondaryText }}>{inbox.withoutSuggestionCount} without a suggested job</VuiTypography>
        </VuiBox>
        {inbox.items.length ? (
          <VuiBox component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
            {inbox.items.map(item => (
              <VuiBox component="li" key={item.id} sx={{ py: 1.25, borderTop: "1px solid", borderColor: "divider" }}>
                <VuiTypography variant="body2" sx={{ color: primaryText, overflowWrap: "anywhere" }}>{item.title}</VuiTypography>
                <VuiTypography variant="caption" display="block" sx={{ color: secondaryText, overflowWrap: "anywhere" }}>{item.detail || "No source detail recorded."}</VuiTypography>
                <VuiTypography variant="caption" display="block" sx={{ color: secondaryText }}>{item.canFileSuggestion ? `Suggested job: ${item.suggestionLabel}` : "No job suggestion; filing keeps the note unassigned."}</VuiTypography>
              </VuiBox>
            ))}
          </VuiBox>
        ) : <VuiTypography variant="body2" sx={{ color: secondaryText }}>{inbox.emptyText}</VuiTypography>}

        {confirming ? (
          <Alert severity="warning" role="alert" action={(
            <VuiBox display="flex" flexWrap="wrap" gap={1}>
              <Button type="button" color="inherit" onClick={() => setConfirming(false)}>Cancel</Button>
              <Button type="button" color="inherit" onClick={confirmFile}>Confirm filing of {inbox.visibleCount}</Button>
            </VuiBox>
          )}>
            File the {inbox.visibleCount} notes currently shown? {inbox.withoutSuggestionCount} have no suggested job. No notes will be deleted. The last filing can be undone.
          </Alert>
        ) : (
          <VuiBox display="flex" flexWrap="wrap" gap={1}>
            <Button type="button" variant="contained" disabled={!inbox.visibleCount || typeof onFileInbox !== "function"} onClick={() => setConfirming(true)} sx={{ minHeight: 44 }}>
              Review filing
            </Button>
            <Button type="button" variant="outlined" onClick={() => onNavigate?.("Inbox")} sx={{ minHeight: 44 }}>Open Inbox</Button>
            {inbox.canUndo && <Button type="button" variant="text" onClick={undoFile} sx={{ minHeight: 44 }}>Undo last filing</Button>}
          </VuiBox>
        )}
        <Outcome result={result} />
      </VuiBox>

      <VuiBox component="section" aria-label="Available next actions" display="grid" gap={0.5}>
        <VuiTypography component="h3" variant="h5" sx={{ color: primaryText }} fontWeight="bold">Next actions</VuiTypography>
        {model.actions.map(action => (
          <VuiBox key={action.id} display="grid" alignItems="center" gap={2} sx={{ gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) auto" }, py: 1.5, borderTop: "1px solid", borderColor: "divider" }}>
            <VuiBox minWidth={0}>
              <VuiTypography variant="body1" sx={{ color: primaryText }} fontWeight="medium">{action.label}</VuiTypography>
              <VuiTypography variant="caption" display="block" sx={{ color: secondaryText }}>{action.detail}</VuiTypography>
            </VuiBox>
            <Button type="button" variant="outlined" disabled={!action.available || typeof onOpenAction !== "function"} onClick={() => onOpenAction?.(action.id)} sx={{ minHeight: 44, minWidth: 140 }}>
              {action.available ? "Open destination" : "Unavailable"}
            </Button>
          </VuiBox>
        ))}
      </VuiBox>

      <Divider />
      <VuiBox component="section" aria-label="Recent action outcomes" display="grid" gap={1}>
        <VuiBox display="flex" flexWrap="wrap" alignItems="baseline" justifyContent="space-between" gap={1}>
          <VuiTypography component="h3" variant="h5" sx={{ color: primaryText }} fontWeight="bold">Recent outcomes</VuiTypography>
          <Chip size="small" label="This session only" variant="outlined" />
        </VuiBox>
        {model.history.length ? model.history.map(entry => (
          <VuiBox key={entry.id} display="grid" gap={0.25} sx={{ py: 1, borderTop: "1px solid", borderColor: "divider" }}>
            <VuiTypography variant="caption" sx={{ color: primaryText }} fontWeight="bold">{entry.actionId} · {entry.outcome}</VuiTypography>
            <VuiTypography variant="body2" sx={{ color: secondaryText }}>{entry.detail}</VuiTypography>
          </VuiBox>
        )) : <VuiTypography variant="body2" sx={{ color: secondaryText }}>No action has changed Papayai data in this session.</VuiTypography>}
      </VuiBox>
    </VuiBox>
  );
}
