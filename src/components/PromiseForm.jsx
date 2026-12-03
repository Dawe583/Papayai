/* D95 - formular slibu v MUI Dialogu (tabulka sliby, kolekce promises).
   splneno nese kalendarni datum splneni RRRR-MM-DD nebo null.
   UI anglicky, komentare cesky bez diakritiky, zadna vymyslena data. */
import { useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { localDate, validatePromise, promiseFields } from "../data/records";

const FIELDS = ["text", "komu", "termin", "splneno", "poznamka"];

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

export default function PromiseForm({ promise, onSave, onDelete, onClose }) {
  const [values, setValues] = useState(() => ({
    text: text(promise && (promise.text || promise.title || promise.name)),
    komu: text(promise && promise.komu),
    termin: text(promise && promise.termin).slice(0, 10),
    splneno: text(promise && promise.splneno).slice(0, 10),
    poznamka: text(promise && promise.data && promise.data.poznamka),
  }));
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const errors = submitted ? validatePromise(values) : {};
  const set = (key) => (event) => setValues((prev) => ({ ...prev, [key]: event.target.value }));

  const prepnoutSplneno = (event) => {
    const checked = event.target.checked;
    setValues((prev) => ({
      ...prev,
      splneno: checked ? prev.splneno || localDate() : "",
    }));
  };

  const odeslat = (event) => {
    event.preventDefault();
    const found = validatePromise(values);
    setSubmitted(true);
    const first = FIELDS.find((key) => found[key]);
    if (first) {
      const input = event.currentTarget.elements.namedItem(first);
      if (input && input.focus) input.focus();
      return;
    }
    onSave(promiseFields(values, promise && promise.data));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="promise-form-title"
      PaperProps={{ component: "form", onSubmit: odeslat, noValidate: true }}
    >
      <DialogTitle id="promise-form-title">{promise ? "Edit promise" : "Add promise"}</DialogTitle>
      <DialogContent>
        <div className="record-form">
          <TextField
            name="text"
            label="What was promised"
            required
            autoFocus={!promise}
            autoComplete="off"
            value={values.text}
            onChange={set("text")}
            error={Boolean(errors.text)}
            helperText={errors.text}
          />
          <TextField
            name="komu"
            label="To whom"
            autoComplete="off"
            value={values.komu}
            onChange={set("komu")}
            helperText="Client or teammate name"
          />
          <TextField
            type="date"
            name="termin"
            label="Target date"
            value={values.termin}
            onChange={set("termin")}
            error={Boolean(errors.termin)}
            helperText={errors.termin}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <label className="form-checkbox-row">
            <input
              type="checkbox"
              checked={values.splneno !== ""}
              onChange={prepnoutSplneno}
            />
            <span>Fulfilled</span>
          </label>
          {values.splneno !== "" ? (
            <TextField
              type="date"
              name="splneno"
              label="Fulfilled date"
              value={values.splneno}
              onChange={set("splneno")}
              error={Boolean(errors.splneno)}
              helperText={errors.splneno}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          ) : null}
          <TextField
            name="poznamka"
            label="Note"
            multiline
            minRows={2}
            autoComplete="off"
            value={values.poznamka}
            onChange={set("poznamka")}
          />
        </div>
      </DialogContent>
      <DialogActions className="record-form__actions">
        {confirming ? (
          <>
            <p className="record-form__confirm" role="alert">
              Delete this promise? It will disappear from your lists.
            </p>
            <Button key="keep" variant="outlined" autoFocus onClick={() => setConfirming(false)}>
              Keep promise
            </Button>
            <Button key="confirm" color="error" variant="contained" onClick={onDelete}>
              Delete promise
            </Button>
          </>
        ) : (
          <>
            {promise ? (
              <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                Delete
              </Button>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save promise
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
