/* Formular majetku v Dialogu: novy zaznam, uprava a smazani s potvrzenim.
   Stejny pattern jako JobForm - focus trap a Escape resi Dialog.
   UI anglicky, komentare cesky ASCII. */
import { useState } from "react";
import Button from "./ui/Button";
import TextField from "./ui/TextField";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import { validateAsset, assetFields, DEPRECIATION_GROUPS, isBelowThreshold } from "../data/assets";

const FIELDS = ["nazev", "cena", "porizeno", "let", "skupina", "poznamka", "vyrazeno"];

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

/* asset = null znamena novy majetek. onSave dostane normalizovana pole,
   onDelete se vola po potvrzeni smazani. */
export default function AssetForm({ asset, onClose, onSave, onDelete }) {
  const [values, setValues] = useState(() => ({
    nazev: text(asset && asset.nazev),
    cena: text(asset && asset.cena),
    porizeno: text(asset && asset.porizeno).slice(0, 10),
    let: text(asset && asset.let),
    skupina: text(asset && asset.data && asset.data.skupina),
    poznamka: text(asset && asset.data && asset.data.poznamka),
    vyrazeno: text(asset && asset.data && asset.data.vyrazeno).slice(0, 10),
  }));
  const [submitted, setSubmitted] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const errors = submitted ? validateAsset(values) : {};
  const set = (key) => (event) => {
    const next = event && event.target ? event.target.value : event;
    setValues((prev) => ({ ...prev, [key]: next }));
  };

  /* Doporucena delka odpisu podle skupiny - jen hint, uzivatel muze prepsat. */
  const applyGroup = (skupinaKey) => {
    const grp = DEPRECIATION_GROUPS[skupinaKey];
    if (!grp) return;
    setValues((prev) => ({ ...prev, skupina: String(skupinaKey), let: prev.let === "" ? String(grp.years) : prev.let }));
  };

  const submit = () => {
    setSubmitted(true);
    const errs = validateAsset(values);
    if (Object.keys(errs).length > 0) return;
    onSave(assetFields(values, asset || undefined));
  };

  const belowThreshold = values.cena !== "" && isBelowThreshold({ cena: Number(values.cena) });

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle id="asset-form-title">{asset ? "Edit asset" : "Add asset"}</DialogTitle>
      <DialogContent>
        <div className="form-stack">
          <TextField
            name="nazev"
            label="Asset name"
            autoComplete="off"
            value={values.nazev}
            onChange={set("nazev")}
            error={Boolean(errors.nazev)}
            helperText={errors.nazev}
            autoFocus
          />
          <div className="form-row-2">
            <TextField
              name="cena"
              label="Acquisition cost (CZK)"
              autoComplete="off"
              value={values.cena}
              onChange={set("cena")}
              error={Boolean(errors.cena)}
              helperText={
                errors.cena ||
                (belowThreshold
                  ? "Below CZK 80,000 - can be expensed immediately instead of depreciated"
                  : undefined)
              }
              slotProps={{ htmlInput: { inputMode: "decimal" } }}
            />
            <TextField
              type="date"
              name="porizeno"
              label="Acquisition date"
              value={values.porizeno}
              onChange={set("porizeno")}
              error={Boolean(errors.porizeno)}
              helperText={errors.porizeno}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </div>
          <TextField
            select
            name="skupina"
            label="Depreciation group (optional)"
            value={values.skupina}
            onChange={(e) => {
              const val = e.target.value;
              if (val === "") setValues((prev) => ({ ...prev, skupina: "" }));
              else applyGroup(Number(val));
            }}
            helperText="Picks the standard period - you can still override years below"
            slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
          >
            <option value="">Not set</option>
            {Object.entries(DEPRECIATION_GROUPS).map(([key, grp]) => (
              <option key={key} value={key}>
                {grp.label}
              </option>
            ))}
          </TextField>
          <TextField
            name="let"
            label="Depreciation period (years)"
            autoComplete="off"
            value={values.let}
            onChange={set("let")}
            error={Boolean(errors.let)}
            helperText={errors.let || "Straight-line: cost divided equally per year, acquisition year counts as year 1"}
            slotProps={{ htmlInput: { inputMode: "numeric" } }}
          />
          <TextField
            name="poznamka"
            label="Note (optional)"
            autoComplete="off"
            multiline
            minRows={2}
            value={values.poznamka}
            onChange={set("poznamka")}
            helperText="Serial number, invoice reference, warranty..."
          />
          {asset ? (
            <TextField
              type="date"
              name="vyrazeno"
              label="Disposal date (optional)"
              value={values.vyrazeno}
              onChange={set("vyrazeno")}
              helperText="Sold or written off - depreciation stops in the disposal year"
              slotProps={{ inputLabel: { shrink: true } }}
            />
          ) : null}
        </div>
      </DialogContent>
      <DialogActions className="record-form__actions">
        {confirming ? (
          <>
            <p className="record-form__confirm" role="alert">
              Delete this asset? Its depreciation history will disappear.
            </p>
            <Button key="keep" variant="outlined" autoFocus onClick={() => setConfirming(false)}>
              Keep asset
            </Button>
            <Button key="confirm" color="error" variant="contained" onClick={() => onDelete(asset)}>
              Delete asset
            </Button>
          </>
        ) : (
          <>
            {asset ? (
              <Button color="error" onClick={() => setConfirming(true)} sx={{ marginRight: "auto" }}>
                Delete
              </Button>
            ) : null}
            <Button onClick={onClose}>Cancel</Button>
            <Button variant="contained" onClick={submit}>
              {asset ? "Save changes" : "Add asset"}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
