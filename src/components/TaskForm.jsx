/* D95 - formular terminu / ukolu v MUI Dialogu (tabulka ukoly, kolekce deadlines).
   Podporuje vazbu na zakazku i klienta podle migrace 0011.
   UI anglicky, komentare cesky bez diakritiky, zadna vymyslena data. */
import { useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { validateDeadline, deadlineFields } from "../data/records";

const FIELDS = ["text", "deadline", "priorita", "zakazka", "klient", "poznamka"];

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

export default function TaskForm({ task, initialDate = "", jobs, clients, onSave, onDelete, onClose }) {
  const [values, setValues] = useState(() => {
    const p = Number(task && task.priorita);
    return {
      text: text(task && (task.text || task.nazev || task.title)),
      deadline: text((task && (task.deadline || task.termin)) || initialDate).slice(0, 10),
      priorita: Number.isInteger(p) && p >= 1 && p <= 3 ? String(p) : "",
      zakazka: text(task && task.zakazka),
      klient: text(task && task.klient),
      poznamka: text(task && task.data && task.data.poznamka),
      repeat: text(task && task.data && task.data.repeat),
      hotovo: Boolean(task && task.hotovo),
    };
  });
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const errors = submitted ? validateDeadline(values) : {};
  const set = (key) => (event) => setValues((prev) => ({ ...prev, [key]: event.target.value }));

  const puvodniZakazka = text(task && task.zakazka);
  const nabidkaZakazek = (jobs || [])
    .filter((j) => j && j.id != null && (!j.smazano || String(j.id) === puvodniZakazka))
    .map((j) => ({
      id: String(j.id),
      label: (text(j.nazev || j.title || j.name) || "Untitled job") + (j.smazano ? " (deleted)" : ""),
    }));
  if (puvodniZakazka && !nabidkaZakazek.some((z) => z.id === puvodniZakazka)) {
    nabidkaZakazek.push({ id: puvodniZakazka, label: puvodniZakazka });
  }

  const puvodniKlient = text(task && task.klient);
  const nabidkaKlientu = (clients || [])
    .filter((c) => c && c.id != null && (!c.smazano || String(c.id) === puvodniKlient))
    .map((c) => ({
      id: String(c.id),
      label: (text(c.jmeno || c.name) || "Unnamed client") + (c.smazano ? " (deleted)" : ""),
    }));
  if (puvodniKlient && !nabidkaKlientu.some((k) => k.id === puvodniKlient)) {
    nabidkaKlientu.push({ id: puvodniKlient, label: puvodniKlient });
  }

  const odeslat = (event) => {
    event.preventDefault();
    const found = validateDeadline(values);
    setSubmitted(true);
    const first = FIELDS.find((key) => found[key]);
    if (first) {
      const input = event.currentTarget.elements.namedItem(first);
      if (input && input.focus) input.focus();
      return;
    }
    onSave(deadlineFields(values, task && task.data));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="task-form-title"
      PaperProps={{ component: "form", onSubmit: odeslat, noValidate: true }}
    >
      <DialogTitle id="task-form-title">{task ? "Edit deadline" : "Add deadline"}</DialogTitle>
      <DialogContent>
        <div className="record-form">
          <TextField
            name="text"
            label="Title"
            required
            autoFocus={!task}
            autoComplete="off"
            value={values.text}
            onChange={set("text")}
            error={Boolean(errors.text)}
            helperText={errors.text}
          />
          <TextField
            type="date"
            name="deadline"
            label="Due date"
            value={values.deadline}
            onChange={set("deadline")}
            error={Boolean(errors.deadline)}
            helperText={errors.deadline}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            select
            name="priorita"
            label="Priority"
            value={values.priorita}
            onChange={set("priorita")}
            error={Boolean(errors.priorita)}
            helperText={errors.priorita}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="">No priority</option>
            <option value="1">1 - Today / High</option>
            <option value="2">2 - This week</option>
            <option value="3">3 - Later</option>
          </TextField>
          <TextField
            select
            name="repeat"
            label="Repeat"
            value={values.repeat}
            onChange={set("repeat")}
            helperText={values.repeat ? "Completing this deadline schedules the next one automatically." : ""}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="">No repeat</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </TextField>
          <TextField
            select
            name="zakazka"
            label="Linked job"
            value={values.zakazka}
            onChange={set("zakazka")}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="">No job</option>
            {nabidkaZakazek.map((z) => (
              <option key={z.id} value={z.id}>
                {z.label}
              </option>
            ))}
          </TextField>
          <TextField
            select
            name="klient"
            label="Linked client"
            value={values.klient}
            onChange={set("klient")}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="">No client</option>
            {nabidkaKlientu.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </TextField>
          <TextField
            name="poznamka"
            label="Note"
            multiline
            minRows={2}
            autoComplete="off"
            value={values.poznamka}
            onChange={set("poznamka")}
          />
          <label className="form-checkbox-row">
            <input
              type="checkbox"
              checked={values.hotovo}
              onChange={(e) => setValues((prev) => ({ ...prev, hotovo: e.target.checked }))}
            />
            <span>Completed</span>
          </label>
        </div>
      </DialogContent>
      <DialogActions className="record-form__actions">
        {confirming ? (
          <>
            <p className="record-form__confirm" role="alert">
              Delete this deadline? It will disappear from your tasks and focus score.
            </p>
            <Button key="keep" variant="outlined" autoFocus onClick={() => setConfirming(false)}>
              Keep deadline
            </Button>
            <Button key="confirm" color="error" variant="contained" onClick={onDelete}>
              Delete deadline
            </Button>
          </>
        ) : (
          <>
            {task ? (
              <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                Delete
              </Button>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save deadline
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
