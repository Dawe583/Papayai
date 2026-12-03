/* D100 - formular pravidelnych nakladu (predplatne) v MUI Dialogu.
   UI anglicky, komentare cesky bez diakritiky, zadne zakazane pomlcky. */
import { useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { localDate, subscriptionFields, validateSubscription } from "../data/records";

const FIELDS = ["nazev", "castka", "mena", "cyklus", "dalsi", "kategorie", "poznamka"];

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

export default function SubscriptionForm({ subscription, prefill, onSave, onDelete, onClose }) {
  const [values, setValues] = useState(() => {
    /* W17: prefill z detekce recurring vydaju - jen pro novou subscription,
       editace zije ciste ze zaznamu. */
    const pre = !subscription && prefill ? prefill : {};
    const rawAmount = Number((subscription && subscription.castka) || pre.castka);
    return {
      nazev: text((subscription && (subscription.nazev || subscription.name)) || pre.nazev),
      castka: Number.isFinite(rawAmount) && rawAmount > 0 ? String(rawAmount) : "",
      mena: text(
        (subscription && subscription.data && subscription.data.mena) ||
          (subscription && subscription.mena) ||
          pre.mena ||
          "CZK"
      ).toUpperCase(),
      cyklus:
        text(
          (subscription && subscription.data && subscription.data.cyklus) ||
            (subscription && subscription.cyklus) ||
            pre.cyklus
        ) === "yearly"
          ? "yearly"
          : "monthly",
      dalsi: subscription ? text(subscription.dalsi).slice(0, 10) : text(pre.dalsi).slice(0, 10) || localDate(),
      kategorie: text(
        (subscription && subscription.data && subscription.data.kategorie) ||
          (subscription && subscription.kategorie)
      ),
      poznamka: text(subscription && subscription.poznamka),
    };
  });
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const errors = submitted ? validateSubscription(values) : {};
  const set = (key) => (event) => setValues((prev) => ({ ...prev, [key]: event.target.value }));

  const odeslat = (event) => {
    event.preventDefault();
    const found = validateSubscription(values);
    setSubmitted(true);
    const first = FIELDS.find((key) => found[key]);
    if (first) {
      const input = event.currentTarget.elements.namedItem(first);
      if (input && input.focus) input.focus();
      return;
    }
    onSave(subscriptionFields(values, subscription && subscription.data));
  };

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby="subscription-form-title"
      PaperProps={{ component: "form", onSubmit: odeslat, noValidate: true }}
    >
      <DialogTitle id="subscription-form-title">
        {subscription ? "Edit subscription" : "Add subscription"}
      </DialogTitle>
      <DialogContent>
        <div className="record-form">
          <TextField
            name="nazev"
            label="Service / tool"
            required
            autoFocus={!subscription}
            autoComplete="off"
            value={values.nazev}
            onChange={set("nazev")}
            error={Boolean(errors.nazev)}
            helperText={errors.nazev}
          />
          <TextField
            name="castka"
            label="Amount"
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
            name="mena"
            label="Currency"
            value={values.mena}
            onChange={set("mena")}
            error={Boolean(errors.mena)}
            helperText={errors.mena}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="CZK">CZK</option>
            <option value="EUR">EUR</option>
            <option value="USD">USD</option>
          </TextField>
          <TextField
            select
            name="cyklus"
            label="Billing cycle"
            value={values.cyklus}
            onChange={set("cyklus")}
            error={Boolean(errors.cyklus)}
            helperText={errors.cyklus}
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </TextField>
          <TextField
            type="date"
            name="dalsi"
            label="Next payment date"
            value={values.dalsi}
            onChange={set("dalsi")}
            error={Boolean(errors.dalsi)}
            helperText={errors.dalsi}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            name="kategorie"
            label="Category"
            placeholder="Infra, AI, Design..."
            autoComplete="off"
            value={values.kategorie}
            onChange={set("kategorie")}
          />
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
              Delete this subscription? It will be removed from recurring burn.
            </p>
            <Button key="keep" variant="outlined" autoFocus onClick={() => setConfirming(false)}>
              Keep subscription
            </Button>
            <Button key="confirm" color="error" variant="contained" onClick={onDelete}>
              Delete subscription
            </Button>
          </>
        ) : (
          <>
            {subscription ? (
              <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                Delete
              </Button>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="contained">
              Save subscription
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
