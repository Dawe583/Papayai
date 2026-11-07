import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Slider, Stack } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";

function Lever({ label, value, min, max, step, valueText, onChange, disabled = false }) {
  return (
    <VuiBox>
      <Stack direction="row" justifyContent="space-between" alignItems="baseline" gap={2} mb={0.5}>
        <VuiTypography variant="body2" color="white" fontWeight="medium">{label}</VuiTypography>
        <VuiTypography variant="caption" color="text">{valueText}</VuiTypography>
      </Stack>
      <Slider
        aria-label={label}
        value={value}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        valueLabelDisplay="auto"
        getAriaValueText={() => valueText}
        onChange={(_, nextValue) => onChange(nextValue)}
      />
    </VuiBox>
  );
}

function weeksText(value) {
  if (value === null || value === undefined) return "Over a year";
  return `${value} ${value === 1 ? "week" : "weeks"}`;
}

export default function ScenariosWorkspace({ open, onClose, model, actions }) {
  if (!model) return null;
  const values = model.values;
  const clients = Array.isArray(model.clients) ? model.clients : [];
  const selectedClientIndex = clients.findIndex(client => client.id === values.client) + 1;
  const clientMax = Math.max(1, clients.length);
  const hasChanges = Boolean(values.job || values.client || values.retainer || values.timeOff);
  const result = model.result;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="runway-scenarios-title"
      PaperProps={{
        sx: {
          backgroundColor: visionColors.dark,
          backgroundImage: "none",
          border: "1px solid rgba(255,255,255,0.12)",
          color: visionColors.white,
          "--vision-text-on-dark": visionColors.textOnDark,
          "--vision-text-strong": visionColors.white
        }
      }}
    >
      <DialogTitle id="runway-scenarios-title" sx={{ color: visionColors.white }}>Runway scenarios</DialogTitle>
      <DialogContent>
        <VuiTypography variant="body2" color="text" mb={2}>
          Test changes against the current twelve-month model. These controls do not save data.
        </VuiTypography>
        <Stack spacing={2.5}>
          <Lever
            label="Job amount"
            value={values.job}
            min={0}
            max={300000}
            step={5000}
            valueText={`${Number(values.job).toLocaleString("en-US")} CZK`}
            onChange={value => actions?.setLever?.("job", value)}
          />
          <Lever
            label="Client loss"
            value={selectedClientIndex}
            min={0}
            max={clientMax}
            step={1}
            valueText={selectedClientIndex ? clients[selectedClientIndex - 1]?.name || "Client unavailable" : "No client selected"}
            disabled={!clients.length}
            onChange={value => actions?.setLever?.("client", value > 0 ? clients[value - 1]?.id || "" : "")}
          />
          <Lever
            label="Monthly retainer"
            value={values.retainer}
            min={0}
            max={30000}
            step={1000}
            valueText={`${Number(values.retainer).toLocaleString("en-US")} CZK / month`}
            onChange={value => actions?.setLever?.("retainer", value)}
          />
          <Lever
            label="Time off"
            value={values.timeOff}
            min={0}
            max={8}
            step={1}
            valueText={`${values.timeOff} ${values.timeOff === 1 ? "week" : "weeks"}`}
            onChange={value => actions?.setLever?.("timeOff", value)}
          />
        </Stack>

        <Divider sx={{ my: 2.5 }} />
        {!hasChanges ? (
          <VuiTypography role="status" variant="body2" color="text">No changes yet</VuiTypography>
        ) : !result ? (
          <VuiTypography role="status" variant="body2" color="text">Scenario calculation is unavailable.</VuiTypography>
        ) : (
          <VuiBox component="section" aria-label="Scenario result">
            {result.reason ? (
              <VuiTypography role="status" variant="body2" color="warning" mb={1}>{result.reason}</VuiTypography>
            ) : (
              <GridResults before={weeksText(result.beforeWeeks)} after={weeksText(result.afterWeeks)} change={result.runwayChangeWeeks} />
            )}
            <VuiTypography variant="body2" color="white" fontWeight="medium" mt={1}>
              Twelve-month income impact: {result.incomeImpactText} CZK
            </VuiTypography>
            {result.warnings.map((warning, index) => (
              <VuiTypography key={`${warning.druh}-${index}`} role="status" variant="caption" color="warning" display="block" mt={1}>{warning.text}</VuiTypography>
            ))}
          </VuiBox>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={() => actions?.resetScenario?.()} aria-label="Reset scenario" sx={{ color: visionColors.text, "&:hover": { color: visionColors.white } }}>Reset scenario</Button>
        <Button onClick={onClose} sx={{ color: visionColors.text, "&:hover": { color: visionColors.white } }}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

function GridResults({ before, after, change }) {
  return (
    <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
      <VuiBox flex={1}>
        <VuiTypography variant="caption" color="text" display="block">Current runway</VuiTypography>
        <VuiTypography variant="h6" color="white" fontWeight="bold">{before}</VuiTypography>
      </VuiBox>
      <VuiBox flex={1}>
        <VuiTypography variant="caption" color="text" display="block">Scenario runway</VuiTypography>
        <VuiTypography variant="h6" color="white" fontWeight="bold">{after}</VuiTypography>
      </VuiBox>
      <VuiBox flex={1}>
        <VuiTypography variant="caption" color="text" display="block">Change</VuiTypography>
        <VuiTypography variant="h6" color="white" fontWeight="bold">{change === null ? "Not available" : `${change > 0 ? "+" : ""}${change} weeks`}</VuiTypography>
      </VuiBox>
    </Stack>
  );
}
