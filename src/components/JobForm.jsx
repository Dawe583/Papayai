/* D95 - formular zakazky v MUI Dialogu: novy zaznam, uprava a smazani
   s potvrzenim. Dialog resi focus trap, Escape a aria.
   UI anglicky, komentare cesky. Zadna vymyslena data, jen predane props. */
import { useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from "@mui/material";
import { validateJob, jobFields } from "../data/records";

/* Poradi poli ve formulari, podle nej se hleda prvni chybne pole. */
const FIELDS = ["nazev", "klient", "faze", "cenatyp", "cena", "hourlyRate", "odhad", "termin"];

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

/* job = null znamena novou zakazku. clients jsou vsichni klienti vcetne
   smazanych, phases jsou popisky fazi v poradi jejich cisel. */
export default function JobForm({
  job,
  initialClientId,
  clients,
  phases,
  onSave,
  onDelete,
  onClose,
}) {
  const [values, setValues] = useState(() => {
    const faze = Number(job && job.faze);
    return {
      nazev: text(job && job.nazev),
      klient: text((job && job.klient) || initialClientId),
      faze: String(Number.isInteger(faze) && faze >= 0 && faze < phases.length ? faze : 0),
      cena: text(job && job.cena),
      hourlyRate: text(job && job.data && job.data.hourlyRate),
      cenatyp: text((job && (job.cenatyp || job.cenaTyp))) ,
      odhad: text(job && job.odhad),
      termin: text(job && job.termin).slice(0, 10),
    };
  });
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  /* Chyby se ukazuji az po prvnim pokusu o ulozeni, potom se hlidaji prubezne. */
  const errors = submitted ? validateJob(values) : {};
  const set = (key) => (event) => setValues((prev) => ({ ...prev, [key]: event.target.value }));

  /* Nabidka klientu: zivi klienti a k nim aktualne prirazena hodnota, i kdyz
     patri smazanemu klientovi nebo zadnemu. Ulozeni ji tak tise nezmeni. */
  const puvodni = text(job && job.klient);
  const moznosti = (clients || [])
    .filter((c) => c && c.id != null && (!c.smazano || String(c.id) === puvodni))
    .map((c) => ({
      id: String(c.id),
      label: (text(c.jmeno || c.name) || "Unnamed client") + (c.smazano ? " (deleted)" : ""),
    }));
  if (puvodni && !moznosti.some((m) => m.id === puvodni)) {
    moznosti.push({ id: puvodni, label: puvodni });
  }

  const odeslat = (event) => {
    event.preventDefault();
    const found = validateJob(values);
    setSubmitted(true);
    const first = FIELDS.find((key) => found[key]);
    if (first) {
      /* Fokus na prvni chybne pole, ctecka precte popisek i chybu. */
      const input = event.currentTarget.elements.namedItem(first);
      if (input && input.focus) input.focus();
      return;
    }
    /* Predani existingJob zachova dalsiKrok i checklist pri uprave zakladnich poli. */
    onSave(jobFields(values, job));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="job-form-title"
      PaperProps={{ component: "form", onSubmit: odeslat, noValidate: true }}
    >
      <DialogTitle id="job-form-title">{job ? "Edit job" : "Add job"}</DialogTitle>
      <DialogContent>
        <div className="record-form">
          <TextField
            name="nazev"
            label="Name"
            required
            autoFocus={!job}
            autoComplete="off"
            value={values.nazev}
            onChange={set("nazev")}
            error={Boolean(errors.nazev)}
            helperText={errors.nazev}
          />
          <TextField
            select
            name="klient"
            label="Client"
            value={values.klient}
            onChange={set("klient")}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="">No client</option>
            {moznosti.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </TextField>
          <TextField
            select
            name="faze"
            label="Phase"
            value={values.faze}
            onChange={set("faze")}
            error={Boolean(errors.faze)}
            helperText={errors.faze}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            {phases.map((label, index) => (
              <option key={label} value={index}>
                {label}
              </option>
            ))}
          </TextField>
          <TextField
            select
            name="cenatyp"
            label="Billing type"
            value={values.cenatyp}
            onChange={set("cenatyp")}
            error={Boolean(errors.cenatyp)}
            helperText={errors.cenatyp || "Hourly enables time invoicing"}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="">Not set</option>
            <option value="fixed">Fixed price</option>
            <option value="hourly">Hourly</option>
          </TextField>
          <TextField
            name="cena"
            label="Price (CZK)"
            autoComplete="off"
            value={values.cena}
            onChange={set("cena")}
            error={Boolean(errors.cena)}
            helperText={errors.cena}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
          <TextField
            name="hourlyRate"
            label="Hourly rate (CZK/h)"
            autoComplete="off"
            value={values.hourlyRate}
            onChange={set("hourlyRate")}
            error={Boolean(errors.hourlyRate)}
            helperText={errors.hourlyRate || "Optional - enables time invoicing"}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
          <TextField
            name="odhad"
            label={values.cenatyp === "hourly" ? "Estimate (hours)" : "Estimate (CZK)"}
            autoComplete="off"
            value={values.odhad}
            onChange={set("odhad")}
            error={Boolean(errors.odhad)}
            helperText={errors.odhad || "Optional - hours for hourly jobs, amount otherwise"}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
          <TextField
            type="date"
            name="termin"
            label="Deadline"
            value={values.termin}
            onChange={set("termin")}
            error={Boolean(errors.termin)}
            helperText={errors.termin}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </div>
      </DialogContent>
      <DialogActions className="record-form__actions">
        {confirming ? (
          <>
            <p className="record-form__confirm" role="alert">
              Delete this job? It will disappear from your lists.
            </p>
            {/* Klice vynuti nove tlacitko, jinak by React znovu pouzil Cancel
                a autoFocus by se neprovedl. Fokus jde na bezpecnou volbu. */}
            <Button key="keep" variant="outlined" autoFocus onClick={() => setConfirming(false)}>
              Keep job
            </Button>
            <Button key="confirm" color="error" variant="contained" onClick={onDelete}>
              Delete job
            </Button>
          </>
        ) : (
          <>
            {job ? (
              <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                Delete
              </Button>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save job
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
