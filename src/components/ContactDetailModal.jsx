/* Detail a editace kontaktni osoby: rozklik z ContactsPanelu. Zobrazi vsechna
   pole vcetne poznamky (data.poznamka) a umozni editaci - kontakty se meni
   v case (nove cislo, jina role) a bez editace by slo jen mazani a znovuvlozeni.
   UI anglicky, komentare cesky bez diakritiky, pouze ASCII. */
import { useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { Mail, Phone } from "lucide-react";
import { validateContact, contactFields } from "../data/records";

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

export default function ContactDetailModal({ contact, onSave, onClose }) {
  const [values, setValues] = useState(() => ({
    jmeno: text(contact && contact.jmeno),
    role: text(contact && contact.role),
    mail: text(contact && contact.mail),
    tel: text(contact && contact.tel),
    poznamka: text(contact && contact.data && contact.data.poznamka),
  }));
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const set = (key) => (event) => {
    setValues((prev) => ({ ...prev, [key]: event.target.value }));
  };

  const submit = (event) => {
    event.preventDefault();
    setSubmitted(true);
    const found = validateContact(values);
    setErrors(found);
    if (found.jmeno) return;
    /* Klient zustava z puvodniho kontaktu - edit ho nikdy nemeni. */
    const fields = contactFields({ ...values, klient: contact && contact.klient }, contact && contact.data);
    if (typeof onSave === "function") onSave(contact && contact.id, fields);
  };

  const mail = text(values.mail).trim();
  const tel = text(values.tel).trim();

  return (
    <Dialog open onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="contact-detail-title">
      <DialogTitle id="contact-detail-title">
        {contact ? "Contact detail" : "Contact"}
      </DialogTitle>
      <DialogContent>
        <form id="contact-detail-form" onSubmit={submit}>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 8 }}>
            <TextField
              label="Name"
              value={values.jmeno}
              onChange={set("jmeno")}
              size="small"
              autoFocus
              error={submitted && Boolean(errors.jmeno)}
              helperText={submitted && errors.jmeno ? errors.jmeno : ""}
              slotProps={{ htmlInput: { "aria-label": "Contact name" } }}
            />
            <TextField
              label="Role"
              value={values.role}
              onChange={set("role")}
              size="small"
              placeholder="e.g. CTO, accountant"
              slotProps={{ htmlInput: { "aria-label": "Contact role" } }}
            />
            <TextField
              label="Email"
              type="email"
              value={values.mail}
              onChange={set("mail")}
              size="small"
              slotProps={{ htmlInput: { "aria-label": "Contact email" } }}
            />
            <TextField
              label="Phone"
              value={values.tel}
              onChange={set("tel")}
              size="small"
              slotProps={{ htmlInput: { "aria-label": "Contact phone" } }}
            />
            <TextField
              label="Notes"
              value={values.poznamka}
              onChange={set("poznamka")}
              size="small"
              multiline
              minRows={2}
              placeholder="e.g. decision maker, prefers morning calls"
              slotProps={{ htmlInput: { "aria-label": "Contact notes" } }}
            />
          </div>
        </form>
        {(mail || tel) && (
          <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
            {mail ? (
              <Button size="small" variant="outlined" href={"mailto:" + mail} startIcon={<Mail size={14} />}>
                Email
              </Button>
            ) : null}
            {tel ? (
              <Button size="small" variant="outlined" href={"tel:" + tel.replace(/\s+/g, "")} startIcon={<Phone size={14} />}>
                Call
              </Button>
            ) : null}
          </div>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" form="contact-detail-form" variant="contained">
          Save contact
        </Button>
      </DialogActions>
    </Dialog>
  );
}
