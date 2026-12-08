/* D95 - formular klienta v MUI Dialogu: novy zaznam, uprava a smazani
   s potvrzenim. Dialog resi focus trap, Escape a aria.
   UI anglicky, komentare cesky. Zadna vymyslena data, jen predane props. */
import { useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { validateClient, clientFields } from "../data/records";
import { validateIco, validateDic } from "../data/czBusinessIds";

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

/* client = null znamena noveho klienta. Web neni sloupec tabulky klienti,
   proto se cte i zapisuje pres data.web. */
export default function ClientForm({ client, onSave, onDelete, onClose }) {
  const [values, setValues] = useState(() => ({
    jmeno: text(client && client.jmeno),
    kontakt: text(client && client.kontakt),
    mesto: text(client && client.mesto),
    web: text(client && ((client.data && client.data.web) || client.web || client.website)),
    ico: text(client && client.data && (client.data.ico || client.data.ICO)),
    dic: text(client && client.data && (client.data.dic || client.data.DIC)),
    paymentTermDays: text(client && client.data && client.data.paymentTermDays),
    poznamka: text(client && client.poznamka),
  }));
  const [submitted, setSubmitted] = useState(false);
  /* Varovna (neblokujici) validace ICO/DIC po opusteni pole: nektery klient
     nemusi podnikat nebo mit ICO vubec, takze ulozeni nebranime. */
  const [idWarnings, setIdWarnings] = useState({ ico: "", dic: "" });
  const validateId = (key) => () => {
    const value = values[key].trim();
    if (value === "") {
      setIdWarnings((prev) => (prev[key] === "" ? prev : { ...prev, [key]: "" }));
      return;
    }
    const ok = key === "ico" ? validateIco(value).valid : validateDic(value).valid;
    const message = key === "ico" ? "ICO checksum invalid" : "DIC format invalid";
    setIdWarnings((prev) => ({ ...prev, [key]: ok ? "" : message }));
  };
  const [confirming, setConfirming] = useState(false);

  /* Chyby se ukazuji az po prvnim pokusu o ulozeni, potom se hlidaji prubezne. */
  const errors = submitted ? validateClient(values) : {};
  const set = (key) => (event) => setValues((prev) => ({ ...prev, [key]: event.target.value }));

  const odeslat = (event) => {
    event.preventDefault();
    const found = validateClient(values);
    setSubmitted(true);
    if (found.jmeno) {
      /* Fokus na chybne pole, ctecka precte popisek i chybu. */
      const input = event.currentTarget.elements.namedItem("jmeno");
      if (input && input.focus) input.focus();
      return;
    }
    onSave(clientFields(values, client && client.data));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="client-form-title"
      PaperProps={{ component: "form", onSubmit: odeslat, noValidate: true }}
    >
      <DialogTitle id="client-form-title">{client ? "Edit client" : "Add client"}</DialogTitle>
      <DialogContent>
        <div className="record-form">
          <div className="form-row-2">
            <TextField
              name="jmeno"
              label="Name"
              required
              autoFocus={!client}
              autoComplete="off"
              value={values.jmeno}
              onChange={set("jmeno")}
              error={Boolean(errors.jmeno)}
              helperText={errors.jmeno}
            />
            <TextField
              name="kontakt"
              label="Contact"
              autoComplete="off"
              value={values.kontakt}
              onChange={set("kontakt")}
              helperText="Email or phone"
            />
          </div>
          <TextField
            name="mesto"
            label="City"
            autoComplete="off"
            value={values.mesto}
            onChange={set("mesto")}
          />
          <TextField
            name="web"
            label="Website"
            autoComplete="off"
            value={values.web}
            onChange={set("web")}
            slotProps={{ htmlInput: { inputMode: "url", autoCapitalize: "none" } }}
          />
          <TextField
            name="paymentTermDays"
            label="Payment terms (days)"
            autoComplete="off"
            value={values.paymentTermDays}
            onChange={set("paymentTermDays")}
            helperText="Invoice due date suggestion, default 14 days"
            slotProps={{ htmlInput: { inputMode: "numeric" } }}
          />
          <div className="form-row-2">
            <TextField
              name="ico"
              label="Company ID (IČO)"
              autoComplete="off"
              value={values.ico}
              onChange={set("ico")}
              onBlur={validateId("ico")}
              helperText={idWarnings.ico || "Required on Czech invoices for company clients"}
              slotProps={{
                htmlInput: { inputMode: "numeric" },
                formHelperText: idWarnings.ico ? { sx: { color: "warning.main" } } : undefined,
              }}
            />
            <TextField
              name="dic"
              label="VAT ID (DIČ)"
              autoComplete="off"
              value={values.dic}
              onChange={set("dic")}
              onBlur={validateId("dic")}
              helperText={idWarnings.dic || ""}
              slotProps={{
                htmlInput: { autoCapitalize: "characters" },
                formHelperText: idWarnings.dic ? { sx: { color: "warning.main" } } : undefined,
              }}
            />
          </div>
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
              Delete this client? It will disappear from your lists.
            </p>
            {/* Klice vynuti nove tlacitko, jinak by React znovu pouzil Cancel
                a autoFocus by se neprovedl. Fokus jde na bezpecnou volbu. */}
            <Button key="keep" variant="outlined" autoFocus onClick={() => setConfirming(false)}>
              Keep client
            </Button>
            <Button key="confirm" color="error" variant="contained" onClick={onDelete}>
              Delete client
            </Button>
          </>
        ) : (
          <>
            {client ? (
              <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                Delete
              </Button>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save client
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
