import { Alert, Button, Chip } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

function Count({ label, value }) {
  return (
    <VuiBox component="div" sx={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 2, py: 1, borderBottom: "1px solid", borderColor: "divider" }}>
      <VuiTypography component="dt" variant="caption" color="text">{label}</VuiTypography>
      <VuiTypography component="dd" variant="h6" color="white" fontWeight="bold" sx={{ m: 0, fontVariantNumeric: "tabular-nums" }}>{value}</VuiTypography>
    </VuiBox>
  );
}

function Commitment({ item, onOpenJob, onNavigate }) {
  const open = () => {
    if (item.kind === "job" && item.targetId) onOpenJob?.(item.targetId);
    else onNavigate?.("Promises");
  };
  return (
    <VuiBox component="li" sx={{ listStyle: "none", borderTop: "1px solid", borderColor: "divider", py: 1.5 }}>
      <Button type="button" variant="text" onClick={open} sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", width: "100%", minHeight: 56, px: 0.5, textAlign: "left", color: "inherit" }}>
        <VuiBox minWidth={0}>
          <VuiTypography component="span" variant="body2" color="white" fontWeight="medium" display="block" sx={{ overflowWrap: "anywhere" }}>{item.title}</VuiTypography>
          <VuiTypography component="span" variant="caption" color="text" display="block" sx={{ overflowWrap: "anywhere" }}>{[item.kindLabel, item.detail, item.dueLabel].filter(Boolean).join(" · ")}</VuiTypography>
        </VuiBox>
        <Chip size="small" label={item.unassigned ? "Unassigned" : item.statusLabel} variant="outlined" sx={{ alignSelf: "center", maxWidth: 160 }} />
      </Button>
    </VuiBox>
  );
}

export default function BoardWorkspace({ model, onOpenJob, onNavigate }) {
  if (model?.state !== "ready") {
    return <Alert severity={model?.state === "error" ? "error" : "info"} role="status">{model?.message || "Board data is unavailable."}</Alert>;
  }

  return (
    <VuiBox component="section" aria-label="Board workspace" display="grid" gap={2} minWidth={0}>
      <VuiBox display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(14rem, 0.42fr)" }, alignItems: "start" }}>
        <VuiBox component="header" sx={{ borderLeft: "4px solid", borderColor: "info.main", pl: 2, py: 1 }}>
          <VuiTypography variant="overline" color="text">Personal work</VuiTypography>
          <VuiTypography component="h2" variant="h4" color="white" fontWeight="bold">{model.metrics.openCount} open commitments</VuiTypography>
          <VuiTypography variant="body2" color="text" mt={0.75}>{model.scope.description}</VuiTypography>
          <VuiTypography variant="caption" color="text" display="block" mt={0.75}>Current profile: {model.scope.label}</VuiTypography>
        </VuiBox>
        <VuiBox component="dl" aria-label="Commitment summary" sx={{ m: 0, px: { xs: 0, md: 2 }, borderLeft: { md: "1px solid" }, borderColor: "divider" }}>
          <Count label="Urgent" value={model.metrics.urgentCount} />
          <Count label="Unassigned" value={model.metrics.unassignedCount} />
          <Count label="Jobs" value={model.metrics.jobCount} />
          <Count label="Promises" value={model.metrics.promiseCount} />
        </VuiBox>
      </VuiBox>

      {model.rows.length === 0 ? (
        <Alert severity="info" role="status">{model.emptyText}</Alert>
      ) : (
        <VuiBox aria-label="Commitments by status" display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "minmax(0, 1fr)", md: `repeat(${Math.max(1, model.columns.length)}, minmax(0, 1fr))` } }}>
          {model.columns.map(column => (
            <VuiBox component="section" key={column.key} aria-label={`${column.label}, ${column.count} commitments`} sx={{ minWidth: 0, borderTop: "2px solid", borderColor: column.key === "hori" ? "error.main" : "divider", pt: 1.25 }}>
              <VuiBox display="flex" alignItems="baseline" justifyContent="space-between" gap={1} mb={1}>
                <VuiTypography component="h3" variant="button" color="white" fontWeight="bold">{column.label}</VuiTypography>
                <VuiTypography variant="caption" color="text" aria-label={`${column.count} commitments`}>{column.count}</VuiTypography>
              </VuiBox>
              {column.rows.length ? (
                <VuiBox component="ul" sx={{ m: 0, p: 0 }}>
                  {column.rows.map(item => <Commitment key={`${item.kind}-${item.id}`} item={item} onOpenJob={onOpenJob} onNavigate={onNavigate} />)}
                </VuiBox>
              ) : <VuiTypography variant="caption" color="text">No commitments in this status.</VuiTypography>}
            </VuiBox>
          ))}
        </VuiBox>
      )}
    </VuiBox>
  );
}
