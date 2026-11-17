import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Nastaveni a pripojeni. D73 rika, ze MUI Material je jediny komponentovy
   system; Apple HIG zakazuje nabizet v aplikaci vlastni prepinac vzhledu
   ("Avoid offering an app-specific appearance setting"). D67 nechal skin a
   Liquid Glass jako zdokumentovany, otevreny rozpor. Bez noveho rozhodnuti
   vlastnika se tyto prepinace do noveho rendereru nevraci. Zustavaji jen
   skutecna data: jazyk, penize a odtok, adresa pripojeni. Zapisy jdou pres
   D.nastav(), tedy pres jedinou cestu zmen(). */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai settings data is unavailable");
  return D;
}

function signedIn() {
  try {
    return !!window.Etalon?.ucet?.mam?.();
  } catch {
    return false;
  }
}

function cislo(n) {
  return data().cislo(Number(n || 0));
}

/* Čtení psaného dne je stejné jako v 50-system.js: měsíc napřed, oddělovače
   volitelné, sedm číslic bez nich se čte jako dvouciferný měsíc. Neplatný
   zápis se zamítne a uložený den zůstane, co brána měří na čtyřech tvarech. */
function ctiPsanyDen(s) {
  const t = String(s || "").trim();
  if (!t) return "";
  const m = t.match(/^(\d{1,2})\s*[.,\/]?\s*(\d{1,2})\s*[.,\/]?\s*(\d{4})\s*\.?$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2]));
  if (d.getFullYear() !== Number(m[3]) || d.getMonth() !== Number(m[1]) - 1 ||
      d.getDate() !== Number(m[2])) return null;
  return data().den(d);
}

function NastavovaciPole({ popisek, klic, hodnota, typ = "text", inputMode }) {
  const [text, setText] = useState(hodnota == null ? "" : String(hodnota));
  const [kalendarOtevren, setKalendarOtevren] = useState(false);
  const kalendarRef = useRef(null);
  const jeDen = klic === "zustatekKdy";

  useEffect(() => {
    setText(hodnota == null ? "" : String(hodnota));
  }, [hodnota]);

  const zapis = (e) => {
    const v = e.target.value;
    if (jeDen) {
      const den = ctiPsanyDen(v);
      if (den === null || (den && !(data().zDne(den) <= data().dnes()))) return;
      setText(den);
      data().nastav(klic, den);
      return;
    }
    setText(v);
    data().nastav(klic, v);
  };

  // Schované nativní pole bere ťuknutí jedině přes klíč; bez něj by se
  // systémový kalendář na telefonu neotevřel vůbec.
  const otevriKalendar = () => {
    const k = kalendarRef.current;
    if (!k) return;
    k.style.pointerEvents = "auto";
    k.focus();
    if (k.showPicker) { try { k.showPicker(); } catch (error) { /* prohlížeč odmítl */ } }
    setKalendarOtevren(true);
  };

  const zKalendaru = (e) => {
    const v = String(e.target.value || "");
    setText(v);
    data().nastav(klic, v);
  };

  return (
    <div className="s4-pole" style={{ position: "relative" }}>
      <TextField
        className="s4-field"
        id={`nastaveni-${klic}`}
        label={popisek}
        value={text}
        onChange={zapis}
        type={typ}
        fullWidth
        size="small"
        inputProps={{ "data-pole": klic, inputMode }}
      />
      {jeDen && (
        <>
          <button type="button" data-akce="kalendar" aria-label="Open calendar"
            onClick={otevriKalendar}
            style={{ position: "absolute", right: 0, top: 0, width: 44, height: 44,
              minWidth: 44, minHeight: 44, padding: 0, border: 0, background: "none",
              cursor: "pointer", zIndex: 2 }}>
            <CalendarMonthIcon aria-hidden="true" fontSize="small" />
          </button>
          <input ref={kalendarRef} type="date" data-pole="zustatekKdyKalendar"
            aria-label="Balance date calendar"
            value={jeDen && /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : ""}
            onChange={zKalendaru}
            style={{ position: "absolute", right: 0, top: 0, width: 44, height: 44,
              opacity: 0, pointerEvents: kalendarOtevren ? "auto" : "none" }} />
        </>
      )}
    </div>
  );
}

/* Nastaveni uctu a penez. data-view i data-p sedi na legacy id nastaveni,
   aby brany po precileni na React nasly tutéz obrazovku. */
export function NastaveniWorkspace() {
  const [prihlaseno, setPrihlaseno] = useState(signedIn());
  const [jazyk, setJazyk] = useState("en");
  const [ulozeno, setUlozeno] = useState(false);

  useEffect(() => {
    const stop = subscribeDataChanged(() => {
      setPrihlaseno(signedIn());
      const nastaveni = data().db?.nastaveni || {};
      setJazyk(nastaveni.jazyk || "en");
    });
    const nastaveni = data().db?.nastaveni || {};
    setJazyk(nastaveni.jazyk || "en");
    return stop;
  }, []);

  const ulozJazyk = () => {
    data().nastav("jazyk", jazyk);
    setUlozeno(true);
    window.setTimeout(() => setUlozeno(false), 1500);
    data().rekni?.("Settings saved");
  };

  const n = data().db?.nastaveni || {};
  const email = (() => {
    try {
      const kdo = window.Etalon?.ucet?.kdo?.();
      if (typeof kdo === "string") return kdo;
      return kdo?.mail || kdo?.email || "";
    } catch {
      return "";
    }
  })();

  return (
    <Box className="s4-workspace s4-quiet" data-view="nastaveni" data-p="nastaveni">
      <header className="s4-head">
        <p className="s4-eyebrow">Settings · Account</p>
        <Typography className="s4-title" component="h1">Settings</Typography>
        <p className="s4-intro">
          Account, language and the numbers that drive runway. Nothing here is
          invented; every field reads and writes your own record.
        </p>
      </header>

      {!prihlaseno && (
        <Alert
          severity="warning"
          data-p="neprihlasen"
          action={
            <Button
              color="inherit"
              size="small"
              data-go="prihlaseni"
              onClick={() => window.Etalon?.app?.jdi?.("prihlaseni")}
            >
              Sign in
            </Button>
          }
        >
          Not signed in, so nothing is written to the database.
        </Alert>
      )}

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Account</Typography>
        <div className="s4-row" data-p="ucetMail">
          <span className="s4-row-label">Signed in as</span>
          <span>{prihlaseno ? email || "Your account" : "Not signed in"}</span>
        </div>
        <div className="s4-row">
          <span className="s4-row-label">Profile and sign out</span>
          <Button
            size="small"
            data-go="prihlaseni"
            endIcon={<OpenInNewIcon />}
            onClick={() => window.Etalon?.app?.jdi?.("prihlaseni")}
          >
            Open
          </Button>
        </div>
      </Box>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Money and burn</Typography>
        <p className="s4-text">
          These numbers feed Runway. They are saved as soon as a field changes.
        </p>
        <NastavovaciPole
          popisek="Balance, Kč"
          klic="zustatek"
          hodnota={n.zustatek ? cislo(n.zustatek) : ""}
          inputMode="decimal"
        />
        <NastavovaciPole
          popisek="As of"
          klic="zustatekKdy"
          hodnota={n.zustatekKdy || ""}
          inputMode="decimal"
        />
        <NastavovaciPole
          popisek="Personal draw, Kč"
          klic="osobniOdber"
          hodnota={n.osobniOdber ? cislo(n.osobniOdber) : ""}
          inputMode="decimal"
        />
        <NastavovaciPole
          popisek="VAT threshold, Kč"
          klic="limitDPH"
          hodnota={n.limitDPH ? cislo(n.limitDPH) : ""}
          inputMode="decimal"
        />
      </Box>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Language</Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2} alignItems={{ sm: "center" }}>
          {/* Brana role (b97edf7) nasla na nastaveni 1x bezRole ze skryteho
              input.MuiSelect-nativeInput, 4 nalezly za 4 kombinace sirka x
              skin. Nativni select ho nevykresli; jazyk ma viditelny label
              pres for/id a stejny aria-label v SelectProps.inputProps.
              ulozJazyk a data-pole zustavaji netknute. */}
          <TextField
            select
            id="nastaveni-jazyk"
            label="Language"
            value={jazyk}
            onChange={(e) => setJazyk(e.target.value)}
            size="small"
            sx={{ minWidth: 180 }}
            SelectProps={{ native: true, inputProps: { "aria-label": "Language" } }}
            inputProps={{ "data-pole": "jazyk" }}
          >
            <option value="en">English</option>
            <option value="cs">Czech</option>
          </TextField>
          <Button
            variant="contained"
            data-akce="ulozitNastaveni"
            onClick={ulozJazyk}
            sx={{ minHeight: 44 }}
          >
            Save
          </Button>
          {ulozeno && <span data-p="ulozeno">Saved</span>}
        </Stack>
      </Box>
    </Box>
  );
}

/* Pripojeni. Skutecne pripojeni je Supabase Auth, ne samostatny zalozkovy
   prepinac. Proto obrazovka ukazuje stav uctu a vede na prihlaseni misto
   toho, aby predstirala pripojeni. */
export function PripojeniWorkspace() {
  const [prihlaseno, setPrihlaseno] = useState(signedIn());

  useEffect(() => subscribeDataChanged(() => setPrihlaseno(signedIn())), []);

  const adresa = (() => {
    try {
      return window.Etalon?.ucet?.adresa?.() || "";
    } catch {
      return "";
    }
  })();
  const aktivni = (data().db?.pripojeni || []).filter((p) => p.active !== false).length;

  return (
    <Box className="s4-workspace s4-quiet" data-view="pripojeni" data-p="pripojeni">
      <header className="s4-head">
        <p className="s4-eyebrow">Settings · Connection</p>
        <Typography className="s4-title" component="h1">Connection</Typography>
        <p className="s4-intro">
          Papayai loads and saves through your own Supabase account.
        </p>
      </header>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Supabase connection</Typography>
        <div className="s4-row">
          <span className="s4-row-label">Project URL</span>
          <span data-p="pripojeniUrl">{adresa || "Not configured"}</span>
        </div>
        <div className="s4-row">
          <span className="s4-row-label">Status</span>
          <span data-p="pripojeniStav">
            {prihlaseno || aktivni > 0 ? "Connected" : "Not connected"}
          </span>
        </div>
        <p className="s4-text" style={{ marginTop: 16 }}>
          {prihlaseno
            ? "Your records load and save across devices."
            : "No connection yet. Your data stays on this device until you sign in."}
        </p>
        <div className="s4-actions">
          <Button
            variant="contained"
            data-akce="pripojit"
            data-go="prihlaseni"
            onClick={() => window.Etalon?.app?.jdi?.("prihlaseni")}
            sx={{ minHeight: 44 }}
          >
            {prihlaseno ? "Open account" : "Sign in to connect"}
          </Button>
        </div>
      </Box>
    </Box>
  );
}
