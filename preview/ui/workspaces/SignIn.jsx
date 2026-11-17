import { useEffect, useState } from "react";
import { Alert, Box, Button, TextField, Typography } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Prihlaseni pouziva skutecny Supabase Auth z preview/ucet.js. Zadna demo
   identita, zadne bypassovani: prihlas() a registruj() vraceji Promise a
   trva se na vysledek, nez se hlasi uspech. data-p a data-akce sedi na legacy
   sloty. Ticha uzka measure, zadny dashboard.

   Audit 188 gap 7, 196 G3 a 205 gap 4: drive jedna promenna zprava nesla
   uspech i selhani a vse se renderovalo jako error. Uspech je vsak status,
   ne chyba. Drzime { text, ok }, Alert ma roli status pri uspechu a alert pri
   selhani, vstupy se pri selhani vazi na hlaseni pres aria-describedby a
   tlacitka nesou aria-busy. Vsechny texty zustavaji anglicky a slot data-p
   se nemeni, aby se neprepsaly zapsane snimky bran. */

const HLASENI_ID = "prihlaseni-hlaseni";

function ucet() {
  const U = window.Etalon?.ucet;
  if (!U) throw new Error("Papayai account is unavailable");
  return U;
}

export function PrihlaseniWorkspace() {
  const [email, setEmail] = useState("");
  const [heslo, setHeslo] = useState("");
  const [bezi, setBezi] = useState(false);
  const [oznam, setOznam] = useState(null);
  const [prihlaseno, setPrihlaseno] = useState(false);

  useEffect(() => subscribeDataChanged(() => setPrihlaseno(!!ucet().mam?.())), []);

  // Selhani rizkuje oba vstupy: Supabase nevraci, ktery z nich odmitl, takze
  // je poctive oznacit oba a popsat je jednim hlasenim pod formularem.
  const selhani = Boolean(oznam && !oznam.ok);

  const proved = async (akce) => {
    if (!email || !heslo || bezi) return;
    setBezi(true);
    setOznam(null);
    try {
      await akce(email, heslo);
      ucet().kdo?.();
      // Stav doplnime primo, ne jen pres udalost z data.pri: kdyby ji
      // prihlaseni nevyvolalo, zustal by v odstavci "Not signed in".
      setPrihlaseno(!!ucet().mam?.());
      setOznam({ text: "Signed in", ok: true });
    } catch (err) {
      setOznam({ text: err?.message || "Sign in failed", ok: false });
    } finally {
      setBezi(false);
      setHeslo("");
    }
  };

  const prihlasSe = () => proved((e, h) => ucet().prihlas(e, h));
  const naEnter = (e) => {
    // Enter v poli je bezna cesta odeslani. Bez formu by se nestalo nic,
    // takze ji doplnime obsluhou, ktera nepridava zadny prvek do DOM.
    if (e.key === "Enter" && email && heslo && !bezi) {
      e.preventDefault();
      prihlasSe();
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
        {/* W21 (audit 195): variant "small" klesal pod 44 px. Token
            --apa-touch ma hodnotu 44 px a fallback drzi cil i bez tokenu;
            minHeight na koreni i na MuiInputBase-root drzi cil v obou modech. */}
        <TextField
          className="s4-field"
          id="prihlaseni-email"
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={naEnter}
          error={selhani}
          fullWidth
          size="small"
          inputProps={{
            "data-pole": "prihlaseni-email",
            "aria-invalid": selhani || undefined,
            "aria-describedby": selhani ? HLASENI_ID : undefined,
          }}
          autoComplete="email"
          sx={{ minHeight: "var(--apa-touch, 44px)", "& .MuiInputBase-root": { minHeight: "var(--apa-touch, 44px)" } }}
        />
        <TextField
          className="s4-field"
          id="prihlaseni-heslo"
          label="Password"
          type="password"
          value={heslo}
          onChange={(e) => setHeslo(e.target.value)}
          onKeyDown={naEnter}
          error={selhani}
          fullWidth
          size="small"
          inputProps={{
            "data-pole": "prihlaseni-heslo",
            "aria-invalid": selhani || undefined,
            "aria-describedby": selhani ? HLASENI_ID : undefined,
          }}
          autoComplete="current-password"
          sx={{ minHeight: "var(--apa-touch, 44px)", "& .MuiInputBase-root": { minHeight: "var(--apa-touch, 44px)" } }}
        />
        {/* A4 (audit 188, 196): Supabase je jedina trvala kopie, offline je jen
            shell. Microcopy to rika, zadne "data zustavaji v zarizeni". */}
        <p className="s4-text">
          {prihlaseno
            ? "You are signed in."
            : "Not signed in. Your records live in Supabase. Offline you see only the app shell."}
        </p>
        {oznam && (
          <Alert
            severity={oznam.ok ? "success" : "error"}
            role={oznam.ok ? "status" : "alert"}
            id={HLASENI_ID}
            data-p="prihlaseniHlaseni"
          >
            {oznam.text}
          </Alert>
        )}
        <div className="s4-actions">
          <Button
            variant="contained"
            data-akce="prihlaseni"
            disabled={bezi || !email || !heslo}
            aria-busy={bezi || undefined}
            endIcon={<ArrowForwardIcon />}
            onClick={prihlasSe}
            sx={{ minHeight: "var(--apa-touch, 44px)" }}
          >
            {bezi ? "Signing in" : "Sign in"}
          </Button>
          <Button
            variant="outlined"
            data-akce="registrace"
            disabled={bezi || !email || !heslo}
            aria-busy={bezi || undefined}
            onClick={() => proved((e, h) => ucet().registruj(e, h))}
            sx={{ minHeight: "var(--apa-touch, 44px)" }}
            title="Create a Papayai account in Supabase"
          >
            Create account
          </Button>
        </div>
      </Box>
    </Box>
  );
}
