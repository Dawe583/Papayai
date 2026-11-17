import { useEffect, useState } from "react";
import { Alert, Box, Button, TextField, Typography } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Prihlaseni pouziva skutecny Supabase Auth z preview/ucet.js. Zadna demo
   identita, zadne bypassovani: prihlas() a registruj() vraceji Promise a
   tryba na vyledek, nez se hlasi uspech. data-p a data-akce sedi na legacy
   sloty. Ticha uzka measure, zadny dashboard. */

function ucet() {
  const U = window.Etalon?.ucet;
  if (!U) throw new Error("Papayai account is unavailable");
  return U;
}

export function PrihlaseniWorkspace() {
  const [email, setEmail] = useState("");
  const [heslo, setHeslo] = useState("");
  const [bezi, setBezi] = useState(false);
  const [zprava, setZprava] = useState("");
  const [prihlaseno, setPrihlaseno] = useState(false);

  useEffect(() => subscribeDataChanged(() => setPrihlaseno(!!ucet().mam?.())), []);

  const proved = async (akce) => {
    if (!email || !heslo || bezi) return;
    setBezi(true);
    setZprava("");
    try {
      await akce(email, heslo);
      setZprava("Signed in");
      ucet().kdo?.();
    } catch (err) {
      setZprava(err?.message || "Sign in failed");
    } finally {
      setBezi(false);
      setHeslo("");
    }
  };

  return (
    <Box className="s4-workspace s4-quiet" data-view="prihlaseni" data-p="prihlaseni">
      <header className="s4-head">
        <p className="s4-eyebrow">Settings · Sign in</p>
        <Typography className="s4-title" component="h1">Sign in</Typography>
        <p className="s4-intro">Real Supabase Auth. No demo identity, no bypass.</p>
      </header>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Sign in to your account</Typography>
        {/* W21 (audit 195): variant "small" klesal pod 44 px; minHeight 44
            na koreni i na MuiInputBase-root drzi cil dotyku v obou modech. */}
        <TextField
          className="s4-field"
          id="prihlaseni-email"
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          fullWidth
          size="small"
          inputProps={{ "data-pole": "prihlaseni-email" }}
          autoComplete="email"
          sx={{ minHeight: 44, "& .MuiInputBase-root": { minHeight: 44 } }}
        />
        <TextField
          className="s4-field"
          id="prihlaseni-heslo"
          label="Password"
          type="password"
          value={heslo}
          onChange={(e) => setHeslo(e.target.value)}
          fullWidth
          size="small"
          inputProps={{ "data-pole": "prihlaseni-heslo" }}
          autoComplete="current-password"
          sx={{ minHeight: 44, "& .MuiInputBase-root": { minHeight: 44 } }}
        />
        {/* A4 (audit 188, 196): chyba prihlaseni ma error, ne info, aby HIG
            feedback odlisil selhani; data-p i text zustavaji. Microcopy netvrdi,
            ze data zustavaji v zarizeni: Supabase je jedina trvala kopie. */}
        <p className="s4-text">
          {prihlaseno
            ? "You are signed in."
            : "Not signed in. Your records live in Supabase. Offline you see only the app shell."}
        </p>
        {zprava && <Alert severity="error" data-p="prihlaseniHlaseni">{zprava}</Alert>}
        <div className="s4-actions">
          <Button
            variant="contained"
            data-akce="prihlaseni"
            disabled={bezi || !email || !heslo}
            endIcon={<ArrowForwardIcon />}
            onClick={() => proved((e, h) => ucet().prihlas(e, h))}
            sx={{ minHeight: 44 }}
          >
            {bezi ? "Signing in" : "Sign in"}
          </Button>
          <Button
            variant="outlined"
            data-akce="registrace"
            disabled={bezi || !email || !heslo}
            onClick={() => proved((e, h) => ucet().registruj(e, h))}
            sx={{ minHeight: 44 }}
          >
            Create account
          </Button>
        </div>
      </Box>
    </Box>
  );
}
