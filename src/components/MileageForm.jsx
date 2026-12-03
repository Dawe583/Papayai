/* MileageForm - formular jedne jizdy pro knihu jizd (danova evidence
   cestovne nahrady). Uklada se jako expense payment s kalkulovanou castkou
   podle sazby za km; detaily jizdy ziji v data.mileage bucketu.
   UI anglicky, komentare cesky bez diakritiky. */
import { useMemo, useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { localDate } from "../data/records";
import { mileageClaim, paymentFromMileage, MILEAGE_RATES, DEFAULT_VEHICLE } from "../data/mileage";

function orez(value) {
  return String(value == null ? "" : value).trim();
}

export default function MileageForm({ onSave, onClose }) {
  const [values, setValues] = useState(() => ({
    date: localDate(),
    km: "",
    from: "",
    to: "",
    purpose: "",
    vehicleType: DEFAULT_VEHICLE,
  }));
  const [submitted, setSubmitted] = useState(false);
  const set = (key) => (event) => setValues((prev) => ({ ...prev, [key]: event.target.value }));

  /* Ziva kalkulace: freelancer vidi castku nahrady jeste pred ulozenim,
     jako u DPH rozkladu v payment formulari. */
  const claim = useMemo(() => mileageClaim(values.km, values.vehicleType), [values.km, values.vehicleType]);

  const errors = {};
  if (submitted) {
    if (!claim) errors.km = "Enter distance in km (positive number)";
    if (!orez(values.from)) errors.from = "Required";
    if (!orez(values.to)) errors.to = "Required";
    if (!orez(values.purpose)) errors.purpose = "Required for tax records";
    if (!orez(values.date)) errors.date = "Required";
  }

  const odeslat = (event) => {
    event.preventDefault();
    setSubmitted(true);
    if (!claim || !orez(values.from) || !orez(values.to) || !orez(values.purpose) || !orez(values.date)) {
      return;
    }
    const draft = paymentFromMileage(values);
    if (draft) onSave(draft);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="mileage-form-title"
      PaperProps={{ component: "form", onSubmit: odeslat, noValidate: true }}
    >
      <DialogTitle id="mileage-form-title">Log mileage</DialogTitle>
      <DialogContent>
        <div className="record-form">
          <TextField
            type="date"
            name="date"
            label="Date"
            required
            value={values.date}
            onChange={set("date")}
            error={Boolean(errors.date)}
            helperText={errors.date}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            name="from"
            label="From"
            required
            autoFocus
            autoComplete="off"
            value={values.from}
            onChange={set("from")}
            error={Boolean(errors.from)}
            helperText={errors.from}
          />
          <TextField
            name="to"
            label="To"
            required
            autoComplete="off"
            value={values.to}
            onChange={set("to")}
            error={Boolean(errors.to)}
            helperText={errors.to}
          />
          <TextField
            name="purpose"
            label="Purpose"
            required
            autoComplete="off"
            placeholder="e.g. client meeting"
            value={values.purpose}
            onChange={set("purpose")}
            error={Boolean(errors.purpose)}
            helperText={errors.purpose}
          />
          <TextField
            name="km"
            label="Distance (km)"
            required
            autoComplete="off"
            value={values.km}
            onChange={set("km")}
            error={Boolean(errors.km)}
            helperText={errors.km}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
          <TextField
            select
            name="vehicleType"
            label="Vehicle"
            value={values.vehicleType}
            onChange={set("vehicleType")}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="car_personal">Personal car ({MILEAGE_RATES.car_personal} CZK/km)</option>
            <option value="motorcycle">Motorcycle ({MILEAGE_RATES.motorcycle} CZK/km)</option>
          </TextField>
          {claim ? (
            <p className="app-kpi-hint" style={{ margin: 0 }}>
              Reimbursement: {claim.amountCzk} CZK ({claim.km} km x {claim.rate} CZK/km). Rate is
              indicative — verify the current decree rate for your tax records.
            </p>
          ) : null}
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="contained">
          Save trip
        </Button>
      </DialogActions>
    </Dialog>
  );
}
