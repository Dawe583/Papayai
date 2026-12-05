/* D110 B6 - panel kontaktnich osob klienta. Multi-contact support:
   misto plaintext kontakt sloupce (legacy fallback) eviduje osoby s roli,
   mailem a telefonem jako samostatne zaznamy, ktere se synchronizuji do
   tabulky kontakty. Akce jdou pres callbacky do store - panel nic nezapisuje sam. */
import { useState } from "react";
import { Mail, Phone, Plus, Trash2 } from "lucide-react";
import { validateContact, contactFields, parseLegacyContact } from "../data/records";
import ContactDetailModal from "./ContactDetailModal";

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

export default function ContactsPanel({ client, contacts = [], onAdd, onDelete, onUpdate }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ jmeno: "", role: "", mail: "", tel: "" });
  const [errors, setErrors] = useState({});
  const [detailContactId, setDetailContactId] = useState(null);

  const list = (contacts || []).filter(
    (c) => c && !c.smazano && client && c.klient === client.id
  );

  /* Migrace legacy plaintext kontaktu: klient ho ma a zadne osoby ne -
     nabidnout jednorazovy import. Originalni kontakt sloupec zustava
     nedotcen (fallback pro starsi zaznamy). */
  const legacyRaw = text(client && (client.kontakt || client.contact)).trim();
  const legacyParsed = legacyRaw && list.length === 0 ? parseLegacyContact(legacyRaw) : null;
  const importLegacy = () => {
    if (!legacyParsed) return;
    const fields = contactFields({
      jmeno: legacyParsed.jmeno || legacyRaw,
      role: "",
      mail: legacyParsed.mail,
      tel: legacyParsed.tel,
      klient: client && client.id,
    });
    if (typeof onAdd === "function") onAdd(fields);
  };

  const set = (key) => (event) => {
    setValues((prev) => ({ ...prev, [key]: event.target.value }));
  };

  const submit = (event) => {
    event.preventDefault();
    const found = validateContact(values);
    setErrors(found);
    if (found.jmeno) return;
    const fields = contactFields({ ...values, klient: client && client.id });
    if (typeof onAdd === "function") onAdd(fields);
    setValues({ jmeno: "", role: "", mail: "", tel: "" });
    setErrors({});
    setOpen(false);
  };

  return (
    <section className="inspector-section" aria-labelledby="client-contacts-heading">
      <div className="inspector-section__head">
        <div className="inspector-section__title-wrap">
          <h3 id="client-contacts-heading" className="inspector-section__title">
            Contacts
          </h3>
          <span className="inspector-section__count">{list.length}</span>
        </div>
        <button
          type="button"
          className="record-action"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-controls="contacts-add-form"
        >
          <Plus size={14} aria-hidden="true" /> Add contact
        </button>
      </div>

      {list.length === 0 ? (
        <>
          <p className="inspector-empty">No contact people yet.</p>
          {legacyParsed ? (
            <button
              type="button"
              className="record-action"
              onClick={importLegacy}
              title={"Import: " + legacyRaw}
            >
              <Plus size={14} aria-hidden="true" /> Import legacy contact
            </button>
          ) : null}
        </>
      ) : (
        <ul className="contacts-list contacts-list--bare">
          {list.map((c) => (
            <li
              key={c.id}
              className="app-list-item"
              className="contact-row"
            >
              <span className="contact-main">
                <button
                  type="button"
                  aria-label={"Open contact detail: " + (text(c.jmeno) || "Unnamed")}
                  onClick={() => setDetailContactId(c.id)}
                  className="contact-name-btn"
                >
                  {text(c.jmeno) || "Unnamed"}
                </button>
                {text(c.role) ? <span className="app-kpi-hint">{text(c.role)}</span> : null}
                {text(c.mail) ? (
                  <a href={"mailto:" + text(c.mail)} className="app-kpi-hint contact-link">
                    <Mail size={12} aria-hidden="true" /> {text(c.mail)}
                  </a>
                ) : null}
                {text(c.tel) ? (
                  <a href={"tel:" + text(c.tel).replace(/\s+/g, "")} className="app-kpi-hint contact-link">
                    <Phone size={12} aria-hidden="true" /> {text(c.tel)}
                  </a>
                ) : null}
              </span>
              <button
                type="button"
                className="record-action"
                aria-label={"Delete contact " + text(c.jmeno)}
                onClick={() => {
                  if (typeof onDelete === "function") onDelete(c.id);
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {open ? (
        <form id="contacts-add-form" className="record-form contacts-add" onSubmit={submit}>
          <input
            type="text"
            name="jmeno"
            placeholder="Name"
            aria-label="Contact name"
            autoFocus
            autoComplete="off"
            value={values.jmeno}
            onChange={set("jmeno")}
            aria-invalid={Boolean(errors.jmeno)}
            className="field-full"
          />
          {errors.jmeno ? <span className="field-error">{errors.jmeno}</span> : null}
          <input
            type="text"
            name="role"
            placeholder="Role (e.g. CTO, accountant)"
            aria-label="Contact role"
            autoComplete="off"
            value={values.role}
            onChange={set("role")}
            className="field-full"
          />
          <input
            type="email"
            name="mail"
            placeholder="Email"
            aria-label="Contact email"
            autoComplete="off"
            value={values.mail}
            onChange={set("mail")}
            className="field-full"
          />
          <input
            type="tel"
            name="tel"
            placeholder="Phone"
            aria-label="Contact phone"
            autoComplete="off"
            value={values.tel}
            onChange={set("tel")}
            className="field-full"
          />
          <div className="contact-actions">
            <button type="submit" className="record-action">Save contact</button>
            <button type="button" className="record-action" onClick={() => { setOpen(false); setErrors({}); }}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {detailContactId ? (
        <ContactDetailModal
          contact={list.find((x) => x && x.id === detailContactId) || null}
          onSave={(id, fields) => {
            if (typeof onUpdate === "function") onUpdate(id, fields);
            setDetailContactId(null);
          }}
          onClose={() => setDetailContactId(null)}
        />
      ) : null}
    </section>
  );
}
