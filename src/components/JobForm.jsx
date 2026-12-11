/* D95 - formular zakazky v MUI Dialogu: novy zaznam, uprava a smazani
   s potvrzenim. Dialog resi focus trap, Escape a aria.
   UI anglicky, komentare cesky. Zadna vymyslena data, jen predane props. */
import { useMemo, useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { validateJob, jobFields, jobTemplatePayload } from "../data/records";
import { useStore } from "../data/store";
import ClientForm from "./ClientForm";

/* Poradi poli ve formulari, podle nej se hleda prvni chybne pole. */
const FIELDS = ["nazev", "klient", "faze", "cenatyp", "cena", "hourlyRate", "zaokrouhleni", "odhad", "termin", "zaloha"];

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

/* job = null znamena novou zakazku. clients jsou vsichni klienti vcetne
   smazanych, phases jsou popisky fazi v poradi jejich cisel. */
/* Vestavene sablony zakazek: typicke freelance sluzby se stejnym checklistem.
   Vychozi sada - uzivatel si pozdeji muze pridat vlastni (zatim read-only). */
const JOB_TEMPLATES = [
  {
    id: "web-redesign",
    nazev: "Web redesign",
    cenatyp: "fixed",
    checklist: [
      { text: "Kickoff call - cile a rozsah", done: false },
      { text: "Audit stavajiciho webu", done: false },
      { text: "Wireframes a moodboard", done: false },
      { text: "Design system a UI kit", done: false },
      { text: "Implementace", done: false },
      { text: "Testovani a launch", done: false },
    ],
  },
  {
    id: "logo-brand",
    nazev: "Logo a brand",
    cenatyp: "fixed",
    checklist: [
      { text: "Brief a reference", done: false },
      { text: "3 navrhy konceptu", done: false },
      { text: "Finalni logo a varianty", done: false },
      { text: "Brand manual", done: false },
    ],
  },
  {
    id: "retainer-monthly",
    nazev: "Mesicni retainer",
    cenatyp: "hourly",
    checklist: [
      { text: "Smlouva a rozsah", done: false },
      { text: "Nastavit recurring fakturaci", done: false },
    ],
  },
  {
    id: "consulting-session",
    nazev: "Konzultace",
    cenatyp: "hourly",
    checklist: [
      { text: "Priprava materialu", done: false },
      { text: "Session", done: false },
      { text: "Zapis a follow-up", done: false },
    ],
  },
];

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
      zaokrouhleni: text(job && job.data && job.data.zaokrouhleni),
      cenatyp: text((job && (job.cenatyp || job.cenaTyp))) ,
      odhad: text(job && job.odhad),
      termin: text(job && job.termin).slice(0, 10),
      zaloha: text(job && job.zaloha),
    };
  });
  const [submitted, setSubmitted] = useState(false);
  /* Checklist ze sablony: pri ulozeni se preda spolu s values, jobFields
     ho normalizuje. Editace sablony zatim neni - checklist se zobrazi v inspectoru. */
  const [templateChecklist, setTemplateChecklist] = useState([]);
  const [confirming, setConfirming] = useState(false);
  /* Inline tvorba klienta: volba "__new__" otevre nested ClientForm. Sentinel
     nekoliduje s real ids, ty vznikaji v createRecord jako generovane klice. */
  const [newClientOpen, setNewClientOpen] = useState(false);
  const { addRecord } = useStore();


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
    /* Sablony: checklist se preda jen pri vytvareni nove zakazky. Pri editaci
       se zachova existujici checklist (undefined ve values). */
    const payload = templateChecklist.length && !job
      ? { ...values, checklist: templateChecklist }
      : values;
    onSave(jobFields(payload, job));
  };

  return (
    <>
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="job-form-title"
      PaperProps={{ component: "form", onSubmit: odeslat, noValidate: true }}
    >
      <DialogTitle id="job-form-title">{job ? "Edit job" : "Add job"}</DialogTitle>
      <DialogContent>
        <div className="record-form">
                    {!job ? (
            <TextField
              select
              name="template"
              label="Template"
              value=""
              onChange={(event) => {
                const tpl = JOB_TEMPLATES.find((t) => t.id === event.target.value);
                if (!tpl) return;
                /* Sablona aplikuje checklist/cenatyp a nazev - uzivatel jen
                   doplni klienta a cenu. Nazev se sklada z klienta az pri save,
                   tady se predvyplni nazev sablony pro editaci. */
                setValues((prev) => ({
                  ...prev,
                  nazev: prev.nazev || tpl.nazev,
                  cenatyp: tpl.cenatyp || prev.cenatyp,
                }));
                setTemplateChecklist(tpl.checklist || []);
              }}
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
              helperText="Optional - fills checklist and pricing type for common job types."
            >
              <option value="">No template</option>
              {JOB_TEMPLATES.map((t) => (
                <option key={t.id} value={t.id}>{t.nazev}</option>
              ))}
            </TextField>
          ) : null}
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
          <div className="form-row-2">
            <TextField
              select
              name="klient"
              label="Client"
              value={values.klient}
              onChange={(event) => {
                if (event.target.value === "__new__") {
                  setNewClientOpen(true);
                  return;
                }
                set("klient")(event);
              }}
              slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
            >
              <option value="">No client</option>
              {moznosti.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
              <option value="__new__">+ New client...</option>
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
          </div>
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
          <div className="form-row-2">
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
          <TextField
            name="zaloha"
            label="Deposit (CZK)"
            autoComplete="off"
            value={values.zaloha}
            onChange={set("zaloha")}
            error={Boolean(errors.zaloha)}
            helperText={errors.zaloha || "Optional - enables deposit invoices (ZAL series)"}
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
            select
            name="zaokrouhleni"
            label="Billing rounding"
            value={values.zaokrouhleni}
            onChange={set("zaokrouhleni")}
            error={Boolean(errors.zaokrouhleni)}
            helperText={errors.zaokrouhleni || "Round each session up when invoicing time"}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="">Exact minutes</option>
            <option value="5">Round up to 5 min</option>
            <option value="10">Round up to 10 min</option>
            <option value="15">Round up to 15 min</option>
            <option value="30">Round up to 30 min</option>
            <option value="60">Round up to full hours</option>
          </TextField>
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
      {newClientOpen ? (
        <ClientForm
          client={null}
          onSave={(fields) => {
            /* Novy klient se ulozi pres store a rovnou se vybere v selectu,
               uzivatel nemusi flow zakazky opustit. */
            const created = addRecord("clients", fields);
            if (created && created.id != null) {
              setValues((prev) => ({ ...prev, klient: String(created.id) }));
            }
            setNewClientOpen(false);
          }}
          onDelete={() => setNewClientOpen(false)}
          onClose={() => setNewClientOpen(false)}
        />
      ) : null}
    </>
  );
}
