import { useState } from "react";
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
import VuiTypography from "components/VuiTypography";
import colors from "assets/theme/base/colors";

const ownerToggleStyle = {
  color: "#ffffff",
  borderColor: colors.grey[700],
  "&:hover": { backgroundColor: "rgba(255,255,255,0.08)" },
  "&.Mui-selected": { color: "#ffffff", backgroundColor: "#0066cc" },
  "&.Mui-selected:hover": { backgroundColor: "#0066cc" },
};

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

export function SectionCard({ title, children, ...props }) {
  return (
    <Card {...props} sx={{ minWidth: 0, ...props.sx }}>
      <VuiTypography variant="lg" color="white" fontWeight="bold" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </Card>
  );
}

export function WorkSummary({ work }) {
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

function TypeField({ types, value, onChange }) {
  const [anchor, setAnchor] = useState(null);
  const selected = types.find((type) => type.key === value) || types[0];

  return (
    <Field id="new-job-type" label="Kind of work">
      <VuiButton
        id="new-job-type"
        data-new-job-type
        fullWidth
        variant="outlined"
        color="white"
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{ justifyContent: "space-between", minHeight: 44, textTransform: "none" }}
      >
        <VuiBox display="flex" flexDirection="column" alignItems="flex-start" minWidth={0}>
          <VuiTypography variant="button" color="white">{selected?.label || value}</VuiTypography>
          <VuiTypography variant="caption" color="text" sx={{ whiteSpace: "normal", textAlign: "left" }}>
            {selected?.description || ""}
          </VuiTypography>
        </VuiBox>
        <ExpandMoreIcon fontSize="small" aria-hidden="true" />
      </VuiButton>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        {types.map((type) => (
          <MenuItem
            key={type.key}
            data-new-job-kind={type.key}
            selected={type.key === value}
            onClick={() => {
              setAnchor(null);
              onChange(type.key);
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
  );
}

function EstimateField({ limits, value, normalizedValue, onChange, onStep }) {
  const current = Math.max(limits.min, Math.min(limits.max, normalizedValue));
  return (
    <Field id="new-job-estimate" label="Estimate">
      <VuiBox display="flex" alignItems="center" gap={0.5}>
        <IconButton
          data-new-job-estimate-minus
          aria-label="Five less"
          onClick={() => onChange(onStep(value, -1))}
          sx={{ color: "white", minWidth: 44, minHeight: 44 }}
        >
          <RemoveIcon fontSize="small" aria-hidden="true" />
        </IconButton>
        <VuiInput
          id="new-job-estimate"
          fullWidth
          inputMode="numeric"
          value={value}
          inputProps={{
            "data-new-job-field": "estimate",
            "aria-label": "Estimate",
            role: "spinbutton",
            "aria-valuemin": limits.min,
            "aria-valuemax": limits.max,
            "aria-valuenow": current,
          }}
          onChange={(event) => onChange(event.target.value)}
        />
        <IconButton
          data-new-job-estimate-plus
          aria-label="Five more"
          onClick={() => onChange(onStep(value, 1))}
          sx={{ color: "white", minWidth: 44, minHeight: 44 }}
        >
          <AddIcon fontSize="small" aria-hidden="true" />
        </IconButton>
      </VuiBox>
    </Field>
  );
}

function OwnerField({ owners, value, onChange }) {
  return (
    <Field id="new-job-owner" label="Who does this job">
      <ToggleButtonGroup
        id="new-job-owner"
        exclusive
        value={value}
        aria-label="Job owner"
        onChange={(_, next) => { if (next !== null) onChange(next); }}
        sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, "& .MuiToggleButtonGroup-grouped": { margin: 0, borderRadius: "12px" } }}
      >
        {owners.map((owner) => (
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
  );
}

export default function NewJobForm({ model, draft, errors, form, saving, onChange, onCreate, onStepEstimate }) {
  const clientErrorId = errors.client ? "new-job-client-error" : undefined;
  const nameErrorId = errors.name ? "new-job-name-error" : undefined;
  const clientHelperId = "new-job-client-hint";

  return (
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
              onChange={(event) => onChange("client", event.target.value)}
            />
            <datalist id="new-job-clients">
              {model.clients.map((client) => <option key={client.id} value={client.name} />)}
            </datalist>
          </Field>
        </Grid>
        <Grid item xs={12} md={6}>
          <TypeField types={model.types} value={draft.type} onChange={(value) => onChange("type", value)} />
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
              onChange={(event) => onChange("name", event.target.value)}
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
              inputProps={{ "data-new-job-field": "nextStep", "aria-label": "First step on this job" }}
              placeholder="Reach out and arrange a call."
              onChange={(event) => onChange("nextStep", event.target.value)}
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
              onChange={(event) => onChange("price", event.target.value)}
            />
          </Field>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <EstimateField
            limits={model.estimate}
            value={draft.estimate}
            normalizedValue={form.estimateValue}
            onChange={(value) => onChange("estimate", value)}
            onStep={onStepEstimate}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Field id="new-job-deadline" label="Deadline">
            <VuiInput
              id="new-job-deadline"
              fullWidth
              type="date"
              value={draft.deadline}
              inputProps={{ "data-new-job-field": "deadline", "aria-label": "Deadline" }}
              onChange={(event) => onChange("deadline", event.target.value)}
            />
          </Field>
        </Grid>
      </Grid>

      <Divider sx={{ my: 2, borderColor: colors.grey[700] }} />
      <OwnerField owners={model.owners} value={draft.ownerId} onChange={(value) => onChange("ownerId", value)} />
      <VuiBox display="flex" justifyContent="space-between" alignItems="center" gap={2} flexWrap="wrap" mt={3}>
        <VuiTypography variant="caption" color="text">Saved with Create</VuiTypography>
        <VuiButton data-new-job-create variant="gradient" color="info" disabled={saving} onClick={onCreate}>
          {saving ? "Creating" : "Create job"}
        </VuiButton>
      </VuiBox>
    </SectionCard>
  );
}
