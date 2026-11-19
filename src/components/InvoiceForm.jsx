/* D95 - formular faktury v MUI Dialogu: vytvoreni, uprava, prepnuti uhrazeni
   a smazani s potvrzenim. UI anglicky, komentare cesky bez diakritiky. */
import { useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from "@mui/material";
import { localDate, validateInvoice, invoiceFields } from "../data/records";

const FIELDS = ["cislo", "popis", "klient", "zakazka", "castka", "stav", "vystaveno", "splatnost", "zaplaceno"];

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

function vychoziStav(invoice) {
  if (!invoice) return "unpaid";
  const s = text(invoice.stav || invoice.status).toLowerCase();
  return s === "paid" || s === "zaplaceno" ? "paid" : "unpaid";
}

function vychoziCastka(invoice) {
  if (!invoice) return "";
  const n = Number(invoice.castka != null ? invoice.castka : invoice.amount);
  return Number.isFinite(n) && n > 0 ? String(Math.abs(n)) : "";
}

export default function InvoiceForm({
  invoice,
  clients,
  jobs,
  hasLinkedPayment,
  onSave,
  onDelete,
  onClose,
}) {
  const [values, setValues] = useState(() => {
    const stav = vychoziStav(invoice);
    return {
      cislo: text(invoice && (invoice.cislo || invoice.number)),
      popis: text(
        invoice && ((invoice.data && invoice.data.popis) || invoice.popis || invoice.description || invoice.nazev)
      ),
      klient: text(invoice && invoice.klient),
      zakazka: text(invoice && invoice.zakazka),
      castka: vychoziCastka(invoice),
      stav,
      vystaveno: invoice ? text(invoice.vystaveno).slice(0, 10) : localDate(),
      splatnost: text(invoice && (invoice.splatnost || invoice.dueDate || invoice.due)).slice(0, 10),
      zaplaceno: text(invoice && invoice.zaplaceno).slice(0, 10) || (stav === "paid" ? localDate() : ""),
    };
  });
  const [recordPayment, setRecordPayment] = useState(() => !hasLinkedPayment);
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const errors = submitted ? validateInvoice(values) : {};

  const set = (key) => (event) => {
    const nextVal = event.target.value;
    setValues((prev) => {
      const next = { ...prev, [key]: nextVal };
      if (key === "stav" && nextVal === "paid" && !prev.zaplaceno) {
        next.zaplaceno = localDate();
      }
      return next;
    });
  };

  const puvodniKlient = text(invoice && invoice.klient);
  const nabidkaKlientu = (clients || [])
    .filter((c) => c && c.id != null && (!c.smazano || String(c.id) === puvodniKlient))
    .map((c) => ({
      id: String(c.id),
      label: (text(c.jmeno || c.name) || "Unnamed client") + (c.smazano ? " (deleted)" : ""),
    }));
  if (puvodniKlient && !nabidkaKlientu.some((k) => k.id === puvodniKlient)) {
    nabidkaKlientu.push({ id: puvodniKlient, label: puvodniKlient });
  }

  const puvodniZakazka = text(invoice && invoice.zakazka);
  const nabidkaZakazek = (jobs || [])
    .filter((j) => j && j.id != null && (!j.smazano || String(j.id) === puvodniZakazka))
    .map((j) => ({
      id: String(j.id),
      label: (text(j.nazev || j.title || j.name) || "Untitled job") + (j.smazano ? " (deleted)" : ""),
    }));
  if (puvodniZakazka && !nabidkaZakazek.some((z) => z.id === puvodniZakazka)) {
    nabidkaZakazek.push({ id: puvodniZakazka, label: puvodniZakazka });
  }

  const odeslat = (event) => {
    event.preventDefault();
    const found = validateInvoice(values);
    setSubmitted(true);
    const first = FIELDS.find((key) => found[key]);
    if (first) {
      const input = event.currentTarget.elements.namedItem(first);
      if (input && input.focus) input.focus();
      return;
    }
    const fields = invoiceFields(values, invoice && invoice.data);
    const vytvoritPlatbu = fields.stav === "paid" && !hasLinkedPayment && recordPayment;
    onSave(fields, vytvoritPlatbu);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="invoice-form-title"
      PaperProps={{ component: "form", onSubmit: odeslat, noValidate: true }}
    >
      <DialogTitle id="invoice-form-title">{invoice ? "Edit invoice" : "Add invoice"}</DialogTitle>
      <DialogContent>
        <div className="record-form">
          <TextField
            name="cislo"
            label="Invoice number"
            required={values.popis.trim() === ""}
            autoFocus={!invoice}
            autoComplete="off"
            value={values.cislo}
            onChange={set("cislo")}
            error={Boolean(errors.cislo)}
            helperText={errors.cislo || "For example 2026-001"}
          />
          <TextField
            name="popis"
            label="Description"
            autoComplete="off"
            value={values.popis}
            onChange={set("popis")}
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
            {nabidkaKlientu.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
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
            name="castka"
            label="Amount (CZK)"
            required
            autoComplete="off"
            value={values.castka}
            onChange={set("castka")}
            error={Boolean(errors.castka)}
            helperText={errors.castka}
            slotProps={{ htmlInput: { inputMode: "decimal" } }}
          />
          <TextField
            select
            name="stav"
            label="Status"
            value={values.stav}
            onChange={set("stav")}
            error={Boolean(errors.stav)}
            helperText={errors.stav}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="unpaid">Unpaid</option>
            <option value="paid">Paid</option>
          </TextField>
          <TextField
            type="date"
            name="vystaveno"
            label="Issue date"
            value={values.vystaveno}
            onChange={set("vystaveno")}
            error={Boolean(errors.vystaveno)}
            helperText={errors.vystaveno}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            type="date"
            name="splatnost"
            label="Due date"
            value={values.splatnost}
            onChange={set("splatnost")}
            error={Boolean(errors.splatnost)}
            helperText={errors.splatnost}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          {values.stav === "paid" ? (
            <>
              <TextField
                type="date"
                name="zaplaceno"
                label="Paid date"
                required
                value={values.zaplaceno}
                onChange={set("zaplaceno")}
                error={Boolean(errors.zaplaceno)}
                helperText={errors.zaplaceno}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              {!hasLinkedPayment ? (
                <label className="form-checkbox-row">
                  <input
                    type="checkbox"
                    checked={recordPayment}
                    onChange={(e) => setRecordPayment(e.target.checked)}
                  />
                  <span>Also record matching income payment</span>
                </label>
              ) : null}
            </>
          ) : null}
        </div>
      </DialogContent>
      <DialogActions className="record-form__actions">
        {confirming ? (
          <>
            <p className="record-form__confirm" role="alert">
              Delete this invoice? It will disappear from your lists.
            </p>
            <Button key="keep" autoFocus onClick={() => setConfirming(false)}>
              Keep invoice
            </Button>
            <Button key="confirm" color="error" variant="outlined" onClick={onDelete}>
              Delete invoice
            </Button>
          </>
        ) : (
          <>
            {invoice ? (
              <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                Delete
              </Button>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save invoice
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
