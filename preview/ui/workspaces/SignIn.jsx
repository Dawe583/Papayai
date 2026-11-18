/* D84 uzel H - prihlaseni. Formular pouziva realny ucet z window.Etalon.ucet. */
/* Zadny vymysleny zaznam se neukaze, obe pole zustavaji prazdna. */
import React, { useState } from "react";
import { Box, Button, TextField, Typography } from "@mui/material";
import { Section } from "../components";

const PUVODNI = { mail: "", heslo: "" };

/* Spolecny tvar policek. Tri data-ui hooky sedi na koreni, na labelu
   i na skutecnem vstupu, aby brana vstupy.cjs nasla vsechny tri casti. */
function Pole({ id, label, type, value, onChange, autoComplete }) {
  return (
    <TextField
      id={id}
      label={label}
      type={type}
      value={value}
      fullWidth
      autoComplete={autoComplete}
      data-ui="text-field"
      InputLabelProps={{ "data-ui": "text-field-label" }}
      inputProps={{ "data-ui": "text-field-input" }}
      onChange={(event) => onChange(id, event.target.value)}
      sx={{
        "& .MuiOutlinedInput-root": {
          minHeight: "var(--apa-touch)",
          borderRadius: "var(--apa-radius-control)",
          bgcolor: "var(--apa-surface-2)",
          "& fieldset": { borderColor: "var(--apa-separator)" },
        },
      }}
    />
  );
}

export default function SignInWorkspace() {
  const ucet = window.Etalon?.ucet || {};
  const [draft, setDraft] = useState(PUVODNI);
  const [stav, setStav] = useState("");

  const zmena = (pole, hodnota) => {
    setDraft((pred) => ({ ...pred, [pole]: hodnota }));
    setStav("");
  };

  /* Vzkaz ze serveru je realny, nikdy ne vymysleny. Kdyz ucet neni
     pripojeny, ukazeme klidnou anglickou vetu misto chyby. */
  function vzkaz(chyba, fallback) {
    if (chyba && typeof chyba.message === "string" && chyba.message.trim()) {
      return chyba.message;
    }
    return fallback;
  }

  /* Jeden handler pro obe akce. Metoda se vezme az z aktualniho
     window.Etalon, aby se nenaslepo nevolalo nic, co neni pripojeno. */
  function odeslat(jmenoMetody, uspech) {
    return function (event) {
      event.preventDefault();
      const mail = draft.mail.trim();
      const heslo = draft.heslo;
      if (!mail || !heslo) {
        setStav("Enter your email and password.");
        return;
      }
      const metoda = ucet[jmenoMetody];
      if (typeof metoda !== "function") {
        setStav("Account service is not available.");
        return;
      }
      Promise.resolve()
        .then(function () {
          return metoda(mail, heslo);
        })
        .then(function () {
          setStav(uspech);
        })
        .catch(function (chyba) {
          setStav(vzkaz(chyba, "Please try again."));
        });
    };
  }

  return (
    <main data-view="prihlaseni" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Sign in
      </Typography>
      <Box className="d84-view-body">
        <Box
          component="form"
          onSubmit={odeslat("prihlas", "Signed in.")}
          data-ui="sign-in-form"
          sx={{
            gridColumn: "1 / -1",
            width: "100%",
            /* Tichy ramecek, sirka omezena na 420px. */
            maxWidth: 420,
            display: "grid",
            gap: "var(--apa-s3)",
          }}
        >
          <Section title="Your account">
            <Box sx={{ display: "grid", gap: "var(--apa-s2)" }}>
              <Pole
                id="sign-in-email"
                label="Email"
                type="email"
                value={draft.mail}
                onChange={zmena}
                autoComplete="email"
              />
              <Pole
                id="sign-in-password"
                label="Password"
                type="password"
                value={draft.heslo}
                onChange={zmena}
                autoComplete="current-password"
              />
            </Box>
          </Section>
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--apa-s2)" }}>
            <Button
              type="submit"
              variant="contained"
              sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)" }}
            >
              Sign in
            </Button>
            <Button
              type="button"
              variant="text"
              onClick={odeslat("registruj", "Account created.")}
              sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)" }}
            >
              Create account
            </Button>
          </Box>
          <Typography variant="body2" color="text.secondary" role="status" aria-live="polite">
            {stav || "Use your account to sync data with the server."}
          </Typography>
        </Box>
      </Box>
    </main>
  );
}
