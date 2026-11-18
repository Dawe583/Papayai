/* D84 uzel B - novy zaznam. Formular cte klienty z db, zapisuje pres D.novaZakazka. */
import React, { useState } from "react";
import { Box, Button, TextField, Typography } from "@mui/material";
import { Section } from "../components";

function dbData() {
  return (window.Etalon?.data?.db) || {};
}

const PUVODNI = { klient: "", nazev: "", typ: "", cena: "", termin: "", dalsiKrok: "" };

/* Spolecny tvar vsech policek. Hook data-ui sedi na koreni, na labelu
   i na skutecnem inputu, aby brany nasly vsechny tri casti TextFieldu. */
function Pole({ id, label, value, onChange, inputProps, ...rest }) {
  return (
    <TextField
      id={id}
      label={label}
      value={value}
      data-ui="text-field"
      InputLabelProps={{ "data-ui": "text-field-label" }}
      inputProps={{ "data-ui": "text-field-input", ...inputProps }}
      onChange={(event) => onChange(id, event.target.value)}
      sx={{
        "& .MuiOutlinedInput-root": {
          minHeight: "var(--apa-touch)",
          borderRadius: "var(--apa-radius-control)",
          bgcolor: "var(--apa-surface-2)",
          "& fieldset": { borderColor: "var(--apa-separator)" },
        },
      }}
      {...rest}
    />
  );
}

export default function NewJobWorkspace() {
  const db = dbData();
  const klienti = Array.isArray(db.klienti) ? db.klienti : [];
  const [draft, setDraft] = useState(PUVODNI);
  const [stav, setStav] = useState("");

  const zmena = (pole, hodnota) => {
    setDraft((pred) => ({ ...pred, [pole]: hodnota }));
    setStav("");
  };

  const ulozit = (event) => {
    event.preventDefault();
    const D = window.Etalon?.data;
    const klient = klienti.find((k) => k && (k.jmeno === draft.klient || k.id === draft.klient));
    if (!D || typeof D.novaZakazka !== "function" || !draft.nazev.trim() || !klient) {
      setStav("Choose a client and give the job a name.");
      return;
    }
    try {
      D.novaZakazka({
        klient: klient.id,
        nazev: draft.nazev.trim(),
        typ: draft.typ.trim(),
        cena: Number(draft.cena) || 0,
        termin: draft.termin,
        dalsiKrok: draft.dalsiKrok.trim(),
      });
      setStav("Job created.");
      setDraft(PUVODNI);
    } catch (chyba) {
      setStav("The job could not be created.");
    }
  };

  return (
    <main data-view="nova" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        New job
      </Typography>
      <Box className="d84-view-body">
        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Job details">
            <Box
              component="form"
              onSubmit={ulozit}
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", md: "repeat(2, minmax(0, 1fr))" },
                gap: "var(--apa-s2)",
              }}
            >
              <Pole id="klient" label="Client" value={draft.klient} onChange={zmena} inputProps={{ list: "new-job-clients" }} autoComplete="off" required />
              <Pole id="typ" label="Kind of work" value={draft.typ} onChange={zmena} autoComplete="off" />
              <Pole id="nazev" label="Job name" value={draft.nazev} onChange={zmena} autoComplete="off" required />
              <Pole id="cena" label="Price" value={draft.cena} onChange={zmena} inputMode="numeric" />
              <Pole id="termin" label="Deadline" value={draft.termin} onChange={zmena} type="date" />
              <Pole id="dalsiKrok" label="Next step" value={draft.dalsiKrok} onChange={zmena} multiline minRows={2} />
              <datalist id="new-job-clients">
                {klienti.map((k) => (
                  <option key={k.id} value={k.jmeno || ""} />
                ))}
              </datalist>
              <Box sx={{ display: "flex", alignItems: "center", gap: "var(--apa-s2)", gridColumn: "1 / -1" }}>
                <Button
                  type="submit"
                  variant="contained"
                  sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)" }}
                >
                  Create job
                </Button>
                <Typography variant="body2" color="text.secondary" role="status">
                  {stav || "A job starts in the inquiry phase."}
                </Typography>
              </Box>
            </Box>
          </Section>
        </Box>
      </Box>
    </main>
  );
}
