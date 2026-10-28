import React, { useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography
} from "@mui/material";

const TOUCH_TARGET = Object.freeze({ minWidth: 44, minHeight: 44, textTransform: "none" });
const ENTITY_LABEL = Object.freeze({ contract: "contract", asset: "asset", trip: "trip", task: "task" });

function isLightCanvas(theme) {
  return theme.palette.dark.body === theme.palette.background.default;
}

function primaryTextColor(theme) {
  return isLightCanvas(theme) ? theme.palette.dark.main : theme.palette.light.main;
}

function secondaryTextColor(theme) {
  return isLightCanvas(theme) ? theme.palette.text.secondary : theme.palette.text.main;
}

function destructiveTextColor(theme) {
  return isLightCanvas(theme) ? theme.palette.error.dark : theme.palette.error.focus;
}
const FORM_DEFAULTS = Object.freeze({
  contract: Object.freeze({ druh: "contract", dodavatel: "", nazev: "", cena: "", zacatek: "", konec: "", vypoved: "", poznamka: "" }),
  asset: Object.freeze({ nazev: "", cena: "", porizeno: "", let: "" }),
  trip: Object.freeze({ datum: "", odkud: "", kam: "", km: "", ucel: "", sazba: "" }),
  task: Object.freeze({ text: "", priorita: "2", deadline: "" })
});
const FORM_FIELDS = Object.freeze({
  contract: [
    { key: "druh", label: "Type", options: [["contract", "Contract"], ["insurance", "Insurance"], ["inspection", "Inspection"]] },
    { key: "dodavatel", label: "Supplier", required: true },
    { key: "nazev", label: "Name" },
    { key: "cena", label: "Price", type: "number", min: 1, step: 1, required: true },
    { key: "zacatek", label: "Start date", type: "date" },
    { key: "konec", label: "End date", type: "date" },
    { key: "vypoved", label: "Notice days", type: "number", min: 0, step: 1 },
    { key: "poznamka", label: "Note", multiline: true }
  ],
  asset: [
    { key: "nazev", label: "Name", required: true },
    { key: "cena", label: "Purchase price", type: "number", min: 1, step: 1, required: true },
    { key: "porizeno", label: "Purchase date", type: "date" },
    { key: "let", label: "Depreciation years", type: "number", min: 1, step: 1 }
  ],
  trip: [
    { key: "datum", label: "Date", type: "date" },
    { key: "odkud", label: "From", required: true },
    { key: "kam", label: "To", required: true },
    { key: "km", label: "Distance", type: "number", min: 1, step: 1, required: true },
    { key: "ucel", label: "Purpose", required: true },
    { key: "sazba", label: "Rate", type: "number", min: 0, step: "any" }
  ],
  task: [
    { key: "text", label: "Task title", required: true },
    { key: "priorita", label: "Priority", options: [["1", "Today"], ["2", "This week"], ["3", "Someday"]], required: true },
    { key: "deadline", label: "Due date", type: "date" }
  ]
});

function valuesFor(kind, row) {
  const edit = row?.edit || {};
  return Object.fromEntries(Object.entries(FORM_DEFAULTS[kind]).map(([key, fallback]) => {
    const value = edit[key];
    return [key, value === null || value === undefined ? fallback : String(value)];
  }));
}

function numeric(value) {
  return value === "" ? undefined : Number(value);
}

function RegisterSection({ name, createLabel, onCreate, sx, children }) {
  return (
    <Box component="section" role="region" aria-label={name} minWidth={0} sx={{ borderTop: 1, borderColor: "divider", pt: 2, ...sx }}>
      <Stack direction="row" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1}>
        <Typography component="h2" variant="h6" sx={theme => ({ color: primaryTextColor(theme) })} fontWeight={600}>{name}</Typography>
        {onCreate && <Button
          type="button"
          variant="outlined"
          color="primary"
          onClick={onCreate}
          sx={theme => {
            const color = primaryTextColor(theme);
            return {
              ...TOUCH_TARGET,
              color,
              "&:hover": { color, opacity: 1 }
            };
          }}
        >{createLabel}</Button>}
      </Stack>
      <Box minWidth={0} mt={1}>{children}</Box>
    </Box>
  );
}

function EmptyState({ children }) {
  return <Typography role="status" variant="body2" sx={theme => ({ color: secondaryTextColor(theme), py: 1, overflowWrap: "anywhere" })}>{children}</Typography>;
}

function RegisterList({ rows, empty, renderRow }) {
  if (!rows.length) return <EmptyState>{empty}</EmptyState>;
  return <Box component="ul" role="list" minWidth={0} sx={{ m: 0, p: 0, listStyle: "none" }}>{rows.map(renderRow)}</Box>;
}

function RecordActions({ title, onEdit, onDelete, onComplete }) {
  return (
    <Stack direction="row" flexWrap="wrap" gap={0.5}>
      {onComplete && <Button type="button" variant="text" aria-label="Mark task complete" onClick={onComplete} sx={theme => ({ ...TOUCH_TARGET, color: primaryTextColor(theme) })}>Complete</Button>}
      {onEdit && <Button type="button" variant="text" aria-label={`Edit ${title}`} onClick={onEdit} sx={theme => ({ ...TOUCH_TARGET, color: primaryTextColor(theme) })}>Edit</Button>}
      {onDelete && <Button
        type="button"
        variant="text"
        color="error"
        aria-label={`Delete ${title}`}
        onClick={onDelete}
        sx={theme => {
          const color = destructiveTextColor(theme);
          return {
            ...TOUCH_TARGET,
            color,
            "&:hover": { color },
            "&:focus:not(:hover)": { color }
          };
        }}
      >Delete</Button>}
    </Stack>
  );
}

function RecordRow({ title, meta = [], value, actions }) {
  return (
    <Box component="li" role="listitem" minWidth={0} sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5, py: 1.25, borderBottom: 1, borderColor: "divider" }}>
      <Box minWidth={0} flex="1 1 14rem">
        <Typography variant="body2" fontWeight={600} sx={theme => ({ color: primaryTextColor(theme), overflowWrap: "anywhere" })}>{title}</Typography>
        <Stack spacing={0.25} mt={0.25}>
          {meta.filter(Boolean).map((line, index) => <Typography key={`${index}-${line}`} variant="caption" sx={theme => ({ color: secondaryTextColor(theme), overflowWrap: "anywhere" })}>{line}</Typography>)}
        </Stack>
      </Box>
      {value && <Typography variant="body2" sx={theme => ({ color: primaryTextColor(theme), overflowWrap: "anywhere" })}>{value}</Typography>}
      {actions}
    </Box>
  );
}


function payloadFor(kind, values) {
  if (kind === "contract") return {
    druh: values.druh, dodavatel: values.dodavatel, nazev: values.nazev,
    cena: Number(values.cena), zacatek: values.zacatek, konec: values.konec,
    vypoved: numeric(values.vypoved), poznamka: values.poznamka
  };
  if (kind === "asset") return {
    nazev: values.nazev, cena: Number(values.cena), porizeno: values.porizeno, let: numeric(values.let)
  };
  if (kind === "trip") return {
    datum: values.datum, odkud: values.odkud, kam: values.kam,
    km: Number(values.km), ucel: values.ucel, sazba: numeric(values.sazba)
  };
  return null;
}

export default function OperationsRegister({ model, actions }) {
  const [entry, setEntry] = useState(null);
  const [values, setValues] = useState({});
  const [formError, setFormError] = useState("");
  const data = model?.operations ?? model;
  if (!data || typeof data !== "object") return null;

  const contracts = Array.isArray(data.contracts) ? data.contracts : [];
  const ending = Array.isArray(data.contractsEnding) ? data.contractsEnding : [];
  const assets = data.assets || {};
  const assetRows = Array.isArray(assets.rows) ? assets.rows : [];
  const mileage = data.mileage || {};
  const trips = Array.isArray(mileage.rows) ? mileage.rows : [];
  const tasks = Array.isArray(data.tasks) ? data.tasks : [];
  const outflow = data.outflow || {};
  const outflowRows = Array.isArray(outflow.items) ? outflow.items : [];

  function openForm(kind, row = null) {
    setEntry({ kind, row });
    setValues(valuesFor(kind, row));
    setFormError("");
  }

  function closeForm() {
    setEntry(null);
    setFormError("");
  }

  function saveForm(event) {
    event.preventDefault();
    if (!entry) return;
    const positiveField = { contract: "cena", asset: "cena", trip: "km" }[entry.kind];
    const positiveValue = Number(values[positiveField]);
    if (positiveField && (!Number.isFinite(positiveValue) || positiveValue <= 0)) {
      setFormError("Enter a value greater than zero.");
      return;
    }

    const editing = Boolean(entry.row);
    let result;
    if (entry.kind === "contract") {
      const method = editing ? "upravSmlouvu" : "pridejSmlouvu";
      result = actions?.[method]?.(...(editing ? [entry.row.id, payloadFor(entry.kind, values)] : [payloadFor(entry.kind, values)]));
    } else if (entry.kind === "asset") {
      const method = editing ? "upravMajetek" : "pridejMajetek";
      result = actions?.[method]?.(...(editing ? [entry.row.id, payloadFor(entry.kind, values)] : [payloadFor(entry.kind, values)]));
    } else if (entry.kind === "trip") {
      const method = editing ? "upravCestu" : "pridejCestu";
      result = actions?.[method]?.(...(editing ? [entry.row.id, payloadFor(entry.kind, values)] : [payloadFor(entry.kind, values)]));
    } else if (editing) {
      result = actions?.upravUkol?.(entry.row.id, values.text, Number(values.priorita), values.deadline);
    } else {
      result = actions?.pridejUkol?.(values.text, Number(values.priorita), values.deadline);
    }

    if (result === null || result === undefined || result === false || result === "") {
      setFormError("This record could not be saved.");
      return;
    }
    closeForm();
  }

  function deleteRecord(kind, row) {
    const method = { contract: "smazSmlouvu", asset: "smazMajetek", trip: "smazCestu", task: "smazUkol" }[kind];
    if (typeof actions?.[method] !== "function" || !window.confirm(`Delete ${row.title}?`)) return;
    actions[method](row.id);
  }

  const title = entry ? `${entry.row ? "Edit" : "New"} ${ENTITY_LABEL[entry.kind]}` : "";
  const submitLabel = entry?.kind === "task" ? "Save task"
    : entry?.kind === "trip" ? (entry.row ? "Update trip" : "Log trip")
    : entry ? `${entry.row ? "Update" : "Create"} ${ENTITY_LABEL[entry.kind]}` : "";

  return (
    <Box minWidth={0} sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "repeat(2, minmax(0, 1fr))" }, gap: { xs: 2.5, lg: 3.5 } }}>
      <RegisterSection name="Tasks" createLabel="New task" onCreate={() => openForm("task")} sx={{ gridColumn: { xs: "1", lg: "1 / -1" } }}>
        <RegisterList rows={tasks} empty="No operations tasks." renderRow={row => (
          <RecordRow key={row.id} title={row.title} meta={[
            row.priorityLabel, row.dueLabel,
            row.jobLabel && `Job: ${row.jobLabel}`,
            row.clientLabel && `Client: ${row.clientLabel}`,
            row.ownerLabel && `Owner: ${row.ownerLabel}`
          ]} actions={<RecordActions title={row.title} onComplete={() => actions?.splnUkol?.(row.id)} onEdit={() => openForm("task", row)} onDelete={() => deleteRecord("task", row)} />} />
        )} />
      </RegisterSection>

      <RegisterSection name="Contracts" createLabel="New contract" onCreate={() => openForm("contract")}>
        {contracts.length > 0 && data.monthlyContractsText && <Typography variant="caption" sx={theme => ({ color: secondaryTextColor(theme) })} display="block" mb={0.5}>Monthly total: {data.monthlyContractsText}</Typography>}
        <RegisterList rows={contracts} empty="No contracts recorded." renderRow={row => (
          <RecordRow key={row.id} title={row.name || row.supplier} value={row.amountText} meta={[
            row.supplier && row.name ? `Supplier: ${row.supplier}` : "",
            row.kindLabel,
            [row.startDateLabel && `Start: ${row.startDateLabel}`, row.endDateLabel && `End: ${row.endDateLabel}`].filter(Boolean).join(" · "),
            row.noticeDays !== null && row.noticeDays !== undefined ? `Notice days: ${row.noticeDays}` : "",
            row.note && `Note: ${row.note}`
          ]} actions={<RecordActions title={row.title} onEdit={() => openForm("contract", row)} onDelete={() => deleteRecord("contract", row)} />} />
        )} />
      </RegisterSection>

      <RegisterSection name="Ending soon">
        <RegisterList rows={ending} empty="No contracts are ending soon." renderRow={row => (
          <RecordRow key={row.id} title={row.name || row.supplier || row.title} meta={[
            row.supplier && row.name ? `Supplier: ${row.supplier}` : "",
            row.kindLabel,
            row.endDateLabel && `End date: ${row.endDateLabel}`,
            row.dueLabel
          ]} />
        )} />
      </RegisterSection>

      <RegisterSection name="Assets" createLabel="New asset" onCreate={() => openForm("asset")}>
        {assetRows.length > 0 && <Stack spacing={0.25} mb={0.5}>
          {assets.purchasePriceText && <Typography variant="caption" sx={theme => ({ color: secondaryTextColor(theme) })}>Purchase price: {assets.purchasePriceText}</Typography>}
          {assets.remainingText && <Typography variant="caption" sx={theme => ({ color: secondaryTextColor(theme) })}>Left to depreciate: {assets.remainingText}</Typography>}
        </Stack>}
        <RegisterList rows={assetRows} empty="No assets recorded." renderRow={row => (
          <RecordRow key={row.id} title={row.name} value={row.annualText} meta={[
            row.detail,
            row.purchaseDateLabel && `Purchase date: ${row.purchaseDateLabel}`,
            row.depreciationYears !== null && row.depreciationYears !== undefined ? `Depreciation years: ${row.depreciationYears}` : ""
          ]} actions={<RecordActions title={row.title} onEdit={() => openForm("asset", row)} onDelete={() => deleteRecord("asset", row)} />} />
        )} />
      </RegisterSection>

      <RegisterSection name="Mileage" createLabel="Log trip" onCreate={() => openForm("trip")}>
        {trips.length > 0 && mileage.costThisMonthText && <Typography variant="caption" sx={theme => ({ color: secondaryTextColor(theme) })} display="block" mb={0.5}>This month: {mileage.costThisMonthText}</Typography>}
        <RegisterList rows={trips} empty="No trips recorded." renderRow={row => (
          <RecordRow key={row.id} title={`${row.from} / ${row.to}`} value={row.distanceText} meta={[
            row.dateLabel && `Date: ${row.dateLabel}`,
            row.purpose && `Purpose: ${row.purpose}`,
            row.rate !== null && row.rate !== undefined ? `Rate: ${row.rate} Kč/km` : ""
          ]} actions={<RecordActions title={row.title} onEdit={() => openForm("trip", row)} onDelete={() => deleteRecord("trip", row)} />} />
        )} />
      </RegisterSection>

      <RegisterSection name="Monthly outflow" sx={{ gridColumn: { xs: "1", lg: "1 / -1" } }}>
        {outflow.totalText && <Typography variant="h6" sx={theme => ({ color: primaryTextColor(theme) })} fontWeight={600} mb={0.5}>{outflow.totalText}</Typography>}
        <RegisterList rows={outflowRows} empty="Nothing flows out yet." renderRow={row => (
          <RecordRow key={row.id || row.label} title={row.label} value={row.valueText} meta={[row.detail]} />
        )} />
      </RegisterSection>

      <Dialog open={Boolean(entry)} onClose={closeForm} fullWidth maxWidth="sm" aria-labelledby="operations-entry-title">
        <Box component="form" onSubmit={saveForm}>
          <DialogTitle id="operations-entry-title" sx={theme => ({ color: primaryTextColor(theme) })}>{title}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} minWidth={0} sx={{ pt: 1 }}>
              {(FORM_FIELDS[entry?.kind] || []).map(field => (
                <TextField
                  key={field.key}
                  fullWidth
                  label={field.label}
                  type={field.options ? undefined : field.type || "text"}
                  select={Boolean(field.options)}
                  required={Boolean(field.required)}
                  value={values[field.key] ?? ""}
                  onChange={event => setValues(current => ({ ...current, [field.key]: event.target.value }))}
                  inputProps={field.type === "number" ? { min: field.min, step: field.step } : undefined}
                  InputLabelProps={field.type === "date" ? { shrink: true } : undefined}
                  sx={theme => {
                    const primary = primaryTextColor(theme);
                    const secondary = secondaryTextColor(theme);
                    return {
                      "& .MuiInputLabel-root": { color: secondary },
                      "& .MuiInputLabel-root.Mui-focused": { color: primary },
                      "& .MuiInputBase-input": { color: primary },
                      "& .MuiSelect-icon": { color: secondary }
                    };
                  }}
                  multiline={Boolean(field.multiline)}
                  minRows={field.multiline ? 2 : undefined}
                >
                  {field.options?.map(([option, label]) => <MenuItem key={option} value={option} sx={theme => ({ color: primaryTextColor(theme) })}>{label}</MenuItem>)}
                </TextField>
              ))}
              {formError && <Typography role="alert" variant="body2" sx={theme => ({ color: destructiveTextColor(theme) })}>{formError}</Typography>}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button type="button" onClick={closeForm} sx={theme => ({ ...TOUCH_TARGET, color: primaryTextColor(theme) })}>Cancel</Button>
            <Button type="submit" variant="contained" color="primary" sx={TOUCH_TARGET}>{submitLabel}</Button>
          </DialogActions>
        </Box>
      </Dialog>
    </Box>
  );
}
