import { useEffect, useId, useRef, useState } from "react";
import { Alert, Box, Button, TextField, Typography } from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Prihlaseni pouziva skutecny Supabase Auth z preview/ucet.js. Zadna demo
   identita, zadne bypassovani: prihlas() a registruj() vraceji Promise a
   ceka se na vysledek, nez se hlasi uspech. data-p a data-akce sedi na
   legacy sloty, aby se neprepsaly zapsane snimky bran. Ticha uzka measure,
   zadny dashboard.

   D79: jeden slovnik STILY nize cte vyhradne --apa-* z preview/ui/tokens.css.
   Drive tahle obrazovka brala barvy, radius i rozstupy nepimo z misc.css pres
   --neu-* a --mat-*, takze se Den/Noc a zvyseny kontrast ridily jinymi
   vrtulemi nez zbytek React vrstvy. Koren si zachovava tridy s4-workspace
   s4-quiet (max-width 640) a data-view/data-p, protoze je cte stul.js:722 a
   dalsi brany; vse ostatni je lokalni sx override, zadna globalni CSS.

   Audit 188 gap 7, 196 G3 a 205 gap 4: drive jedna promenna zprava nesla
   uspech i selhani a vse se renderovalo jako error. Uspech je vsak status,
   ne chyba. Drzime { text, ok }, Alert ma roli status pri uspechu a alert
   pri selhani, vstupy se pri selhani vazi na hlaseni pres aria-describedby
   a tlacitka nesou aria-busy. Vsechny texty zustavaji anglicky. */

const HLASENI_ID = "prihlaseni-hlaseni";

/* JEDEN slovnik --apa-* tokenu pro celou obrazovku. Drive se barvy a
   typografie rozjely: cast brala --neu-*, cast --mat-*, cast uz --apa-*, takze
   tmavy rezim a zvyseny kontrast krouzily pres tri ruzne vrtule. Vsechno nize
   cte --apa-* z tokens.css; jedina vyjimka je literalni 12 px eyebrow podle
   misc.css:43, protoze tokens.css:97-102 pro 12 px nema token. Zadna nova
   barva ani odstup nevznikl.
   Material: sklo je funkcni vrstva navigace a do obsahu nepatri (HIG
   materials), karta i pole nesou --apa-surface a boxShadow none. Safe-area
   se scita jednou v koreni (tokens.css:67-76), ne ctyrkrat v kazdem bloku.
   Dynamic Type: text ma tokenove pismo a line-height, zadnou pevnou vysku;
   min-height 44 px maji jen ovladace (--apa-touch), ne odstavce. */
const STILY = {
  /* Koren. .s4-quiet drzi max-width 640 a margin-inline auto, ktery zadny
     override nemeni (stul.js:722 cte sirku prave teto obrazovky). Box-sizing
     drzi padding uvnitr 640, takze se vnejsi sirka nezmieni. */
  display: "flex",
  flexDirection: "column",
  width: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  paddingLeft: "calc(var(--apa-s2) + var(--apa-safe-left))",
  paddingRight: "calc(var(--apa-s2) + var(--apa-safe-right))",
  paddingTop: "calc(var(--apa-s3) + var(--apa-safe-top))",
  paddingBottom: "calc(var(--apa-s3) + var(--apa-safe-bottom))",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  lineHeight: "var(--apa-line-base)",
  "@media (min-width: 768px)": {
    paddingLeft: "calc(var(--apa-s3) + var(--apa-safe-left))",
    paddingRight: "calc(var(--apa-s3) + var(--apa-safe-right))",
    paddingTop: "calc(var(--apa-s4) + var(--apa-safe-top))",
    paddingBottom: "calc(var(--apa-s4) + var(--apa-safe-bottom))",
  },
  "@media (min-width: 1440px)": {
    paddingLeft: "calc(var(--apa-s4) + var(--apa-safe-left))",
    paddingRight: "calc(var(--apa-s4) + var(--apa-safe-right))",
  },

  "& .s4-head": { marginBottom: "var(--apa-s3)" },

  /* HIG typography zakazuje uppercase i lehke vahy. D79 odstranil z misc.css
     uppercase ornament a ponechal 12 px bez trackingu (misc.css:36-46);
     puvodni inline override mel 11 px a 0.12em, cimz se od sdilene vrstvy
     rozjel. Sjednujeme na 12 px bez rozestupu. Barva nesi vyznam sama. */
  "& .s4-eyebrow": {
    margin: "0 0 var(--apa-s1)",
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "12px",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "none",
  },
  "& .s4-title": {
    margin: 0,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    /* clamp 28/34 px = --apa-font-size-xl/--apa-font-size-hero; puvodni
       clamp(24, 3vw, 34) mel 24 px na telefonu, coz je pod stupnici. */
    fontSize: "clamp(var(--apa-font-size-xl), 3vw, var(--apa-font-size-hero))",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .s4-intro": {
    margin: "var(--apa-s1) 0 0",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "64ch",
  },

  /* Obsahova karta neni sklo. Puvodni --mat-regular / --neu-radius-m 18 px
     nahrazujeme --apa-surface / --apa-radius-card 12 px: karta je obsahova
     vrstva, ne ovladac, proto ji prislusi radius karty (tokens.css:52-55).
     Geometrie se meni, integrator spusti ZNOVU a dva zelene behy. */
  "& .s4-card": {
    minWidth: 0,
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-card)",
    backgroundColor: "var(--apa-surface)",
    boxShadow: "none",
    padding: "var(--apa-s3)",
    marginTop: "var(--apa-s2)",
  },
  "& .s4-section-title": {
    margin: "0 0 var(--apa-s2)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .s4-text": {
    margin: "0 0 var(--apa-s2)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "64ch",
    overflowWrap: "anywhere",
  },

  /* Pole: 44 px cil z --apa-touch, radius-control 8 px. Fokusni kruh 2 px
     s 2 px odsazenim a barvou --apa-focus (5,42:1 ve Dni, 5,76:1 v Noci).
     Plave selektory, ne vnorene &, aby se sousedni radky nemohly slast. */
  "& .s4-field": { marginBottom: "var(--apa-s2)" },
  "& .s4-field .MuiInputBase-root": {
    minHeight: "var(--apa-touch)",
    borderRadius: "var(--apa-radius-control)",
  },
  "& .s4-field .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--apa-separator)",
  },
  /* Vlastni plavy selektor ma vyssi specificitu nez MUI .Mui-error, takze
     musime chybu vratit explicitne. Jinak by validace zustala jen v aria a
     v hlaseni pod formularem a pole by vypadalo neutralne. Barva neni jediny
     nositel vyznamu: aria-invalid a Alert zustavaji. */
  "& .s4-field .MuiInputBase-root.Mui-error .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--apa-danger)",
  },
  /* Focus musi vyhrat nad chybou, proto je tento radek az za chybovym. */
  "& .s4-field .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--apa-focus)",
    borderWidth: "var(--apa-focus-width)",
  },
  "& .s4-field .MuiInputBase-input": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
  },
  "& .s4-field .MuiInputLabel-root": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
  },
  "& .s4-field .MuiInputLabel-root.Mui-error": {
    color: "var(--apa-danger)",
  },

  /* Hlaseni: MUI Alert uz ma ikonu plus roli status/alert, takze barva neni
     jediny nositel vyznamu. Alert je obsah, ne ovladac, proto dostava take
     radius karty (tokens.css:52-55). */
  "& .MuiAlert-root": {
    marginBottom: "var(--apa-s2)",
    borderRadius: "var(--apa-radius-card)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
  },
  '& [data-p="prihlaseniHlaseni"]:focus-visible': {
    outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
    outlineOffset: "var(--apa-focus-offset, 2px)",
  },

  /* Akce: na telefonu (402) pod sebe a na sirku, od 600 px vedle sebe.
     Kazdy cil ma min-height 44 px z --apa-touch, zadny neni jen barvou. */
  "& .s4-actions": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    flexDirection: { xs: "column", sm: "row" },
    gap: "var(--apa-s2)",
    marginTop: "var(--apa-s3)",
  },
  "& .s4-actions .MuiButton-root": {
    minHeight: "var(--apa-touch)",
    fontFamily: "var(--apa-font-family)",
    fontWeight: "var(--apa-weight-semibold)",
    width: { xs: "100%", sm: "auto" },
  },
};

function ucet() {
  const U = window.Etalon?.ucet;
  if (!U) throw new Error("Papayai account is unavailable");
  return U;
}

export function PrihlaseniWorkspace() {
  const [email, setEmail] = useState("");
  const [heslo, setHeslo] = useState("");
  const [bezi, setBezi] = useState(false);
  /* ktera akce bezi: "prihlaseni" nebo "registrace". Bez neho hlasi oba
     stavy "Signing in", i kdyz se prave zaklada ucet. */
  const [beziCo, setBeziCo] = useState(null);
  const [oznam, setOznam] = useState(null);
  const [prihlaseno, setPrihlaseno] = useState(false);
  /* Stabilni id pro pojmenovani sekce. Bez aria-labelledby neni <section>
     pro ctecku orientacni bod, i kdyz ma viditelny nadpis h2. */
  const nadpisId = useId();
  /* Alert zamername po nezdaru, aby se uzivatel nemusel ptat, co se stalo. */
  const hlaseniRef = useRef(null);

  useEffect(() => {
    // subscribeDataChanged jen prida listener a nevyvola ho ihned, takze
    // stav nacteme rovnou; jinak by jiz prihlaseny clovek videl "Not signed in".
    setPrihlaseno(!!ucet().mam?.());
    return subscribeDataChanged(() => setPrihlaseno(!!ucet().mam?.()));
  }, []);

  useEffect(() => {
    if (oznam && !oznam.ok) hlaseniRef.current?.focus();
  }, [oznam]);

  // Selhani rizkuje oba vstupy: Supabase nevraci, ktery z nich odmitl, takze
  // je poctive oznacit oba a popsat je jednim hlasenim pod formularem.
  const selhani = Boolean(oznam && !oznam.ok);

  const proved = async (co, akce) => {
    if (!email || !heslo || bezi) return;
    setBezi(true);
    setBeziCo(co);
    setOznam(null);
    try {
      await akce(email, heslo);
      // Stav doplnime primo, ne jen pres udalost z data.pri: kdyby ji
      // prihlaseni nevyvolalo, zustal by v odstavci "Not signed in".
      setPrihlaseno(!!ucet().mam?.());
      setOznam({ text: "Signed in. Your records are stored in Supabase.", ok: true });
    } catch (err) {
      setOznam({
        text: err?.message || "Sign in failed. Check your email and password, then try again.",
        ok: false,
      });
    } finally {
      setBezi(false);
      setBeziCo(null);
      setHeslo("");
    }
  };

  const prihlasSe = () => proved("prihlaseni", (e, h) => ucet().prihlas(e, h));
  const zalozUcet = () => proved("registrace", (e, h) => ucet().registruj(e, h));
  const naEnter = (e) => {
    // Enter v poli je bezna cesta odeslani. Bez formu by se nestalo nic,
    // takze ji doplnime obsluhou, ktera nepridava zadny prvek do DOM.
    if (e.key === "Enter" && email && heslo && !bezi) {
      e.preventDefault();
      prihlasSe();
    }
  };

  return (
    <Box className="s4-workspace s4-quiet" data-view="prihlaseni" data-p="prihlaseni" sx={STILY}>
      <header className="s4-head">
        <Typography className="s4-eyebrow" component="p" variant="caption">
          Settings · Sign in
        </Typography>
        <Typography className="s4-title" component="h1">Sign in</Typography>
        <p className="s4-intro">
          Sign in to reach your records in Supabase. There is no demo account and
          no bypass.
        </p>
      </header>

      {/* A11y: pojmenovana sekce. Bez aria-labelledby neni <section> pro
          ctecku orientacni bod, i kdyz ma viditelny nadpis h2. */}
      <Box component="section" className="s4-card" aria-labelledby={nadpisId}>
        <Typography className="s4-section-title" component="h2" id={nadpisId}>
          Account access
        </Typography>
        <TextField
          className="s4-field"
          id="prihlaseni-email"
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={naEnter}
          disabled={bezi}
          error={selhani}
          fullWidth
          size="small"
          inputProps={{
            "data-pole": "prihlaseni-email",
            "aria-invalid": selhani || undefined,
            "aria-describedby": selhani ? HLASENI_ID : undefined,
          }}
          autoComplete="email"
        />
        <TextField
          className="s4-field"
          id="prihlaseni-heslo"
          label="Password"
          type="password"
          value={heslo}
          onChange={(e) => setHeslo(e.target.value)}
          onKeyDown={naEnter}
          disabled={bezi}
          error={selhani}
          fullWidth
          size="small"
          inputProps={{
            "data-pole": "prihlaseni-heslo",
            "aria-invalid": selhani || undefined,
            "aria-describedby": selhani ? HLASENI_ID : undefined,
          }}
          autoComplete="current-password"
        />
        {/* Supabase je jedina trvala kopie, offline je jen shell. Microcopy
            to rika, zadne "data zustavaji v zarizeni". */}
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
            ref={hlaseniRef}
            tabIndex={-1}
          >
            {oznam.text}
          </Alert>
        )}
        <div className="s4-actions">
          <Button
            type="button"
            variant="contained"
            data-akce="prihlaseni"
            disabled={bezi || !email || !heslo}
            aria-busy={bezi || undefined}
            endIcon={<ArrowForwardIcon />}
            onClick={prihlasSe}
          >
            {bezi && beziCo === "prihlaseni" ? "Signing in" : "Sign in"}
          </Button>
          <Button
            type="button"
            variant="outlined"
            data-akce="registrace"
            disabled={bezi || !email || !heslo}
            aria-busy={bezi || undefined}
            onClick={zalozUcet}
            title="Create a Papayai account in Supabase"
          >
            {bezi && beziCo === "registrace" ? "Creating account" : "Create account"}
          </Button>
        </div>
      </Box>
    </Box>
  );
}
