import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  IconButton,
  Stack,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
/* Původní OpenInNew ikona u tlačítka "Open" slibovala nové okno, ale jdi()
   přepíná vnitřní trasu. ArrowForward je pravdivější afordance (audit 196 G8).
   CalendarMonth zůstává, stejně jako data-akce, které čte projdi.js:3648. */
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import CalendarMonthIcon from "@mui/icons-material/CalendarMonth";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Nastaveni a pripojeni. D73 rika, ze MUI Material je jediny komponentovy
   system; Apple HIG zakazuje nabizet v aplikaci vlastni prepinac vzhledu
   ("Avoid offering an app-specific appearance setting"). D67 nechal skin a
   Liquid Glass jako zdokumentovany, otevreny rozpor. Vlastnik 18. 11. 2026
   (zaznam 246) rozhodl ovladac skla do Reactu vratit: bez nem se trida
   body.liquid nikde neprojevila a vsechny tri nosice .apa-glass zustaly
   pruhledne (namereno alpha 0,72 a blur(20px) saturate(1.8) v obou stavech).
   Zapisy jdou pres D.nastav(), tedy pres jedinou cestu zmen(); nasledne
   a.nastavRezimy() nasadi tridu na tele, stejne jako legacy 50-system.js:699-706.

   D79: cely soubor cte jeden vizualni slovnik --apa-* z tokens.css. Drive
   s4-tridy z misc.css kreslily z --neu-* i z --mat-*, jednotlive MUI uzly
   z --apa-*, takze se tmavy rezim a prefers-contrast ridily dvema vrtulemi. */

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

/* Částka se zobrazuje oddělením tisíců čárkou (data.js:2420), takže při
   kontrole nejdřív oddělovače vyndám a teprve pak zkouším číslo. Zápor
   zůstává povolený: záporný zůstatek je reálný stav účtu, ne chyba. */
function jeCastkove(klic) {
  return klic === "zustatek" || klic === "osobniOdber" || klic === "limitDPH";
}

/* 44 bodu je HIG minimum dotyku (tokens.css:45). Drive se cil opakoval jako
   literal na kazdem tlacitku; jedna sdilena konstanta drzi vsechny cile na
   stejne hodnote a pouziva minHeight, ne pevnou vysku, aby zvetsene pismo
   (Dynamic Type) mohlo radek rozsirit bez orezu. */
const VYSKA_CIL = { minHeight: "var(--apa-touch)" };

/* Jeden fokusni kruh pro kazdy interaktivni uzel. Dve hodnoty z tokens.css:
   sirka a odsazeni; barva --apa-focus ma 5,42:1 ve Dni a 5,76:1 v Noci.
   Kruh dostava i MUI tlacitko a skryte datumove pole, aby se rozdil mezi
   kliknutim a klavesovym fokusem nikdy neztratil. misc.css:161-165 drzel
   kruh na --akcent, ktery mel v Noci jiny odstin. */
const FOKUS = {
  "&:focus-visible": {
    outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
    outlineOffset: "var(--apa-focus-offset, 2px)",
  },
};

/* JEDEN vizualni slovnik pro obe nastaveni obrazovky. Vse nize cte vyhradne
   --apa-* tokeny z preview/ui/tokens.css; zadna nova barva, zadny novy
   odstup ani zadny stin nevznikl.

   MATERIAL: sklo je functionalni vrstva a do obsahu nepatri (HIG materials,
   "Don't use Liquid Glass in the content layer"). Karty nesou --apa-surface,
   radky --apa-surface-2 a hranu --apa-separator, zadny inset relief.

   TYPOGRAFIE: 11/13/15/20/28 px, vahy 400/500/600 a radkovani 1,15/1,4/1,6
   z tokens.css:96-108. Zadna lehka vaha. Mikronapis je akcentovy, ale smer
   urcuje slovo, ne barva.

   RESPONSIVITA: 402/768/1024/1440/1920. Do 480 px se radek se stitkem
   a hodnotou sklopi pod sebe a tlacitko se zarovna vlevo; od 768 roste
   vnitrni padding. Sirek 640 bodu z misc.css zustava: je to ctiVY sloupec
   formularu, ne dashboard, a na 1920 se jen vycentuje. */
const STILY = {
  width: "100%",
  minWidth: 0,
  boxSizing: "border-box",
  px: "var(--apa-s2)",
  py: "var(--apa-s3)",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  lineHeight: "var(--apa-line-base)",

  "@media (min-width: 768px)": { px: "var(--apa-s3)" },
  "@media (min-width: 1440px)": { px: "var(--apa-s4)" },

  /* Hlavicka. Mikronapis 11 px/600 v akcentu, titulek 28 px/600 s tesnym
     radkovanim, intro 15 px v sekundarni barve s measure 68 znaku. */
  "& .s4-head": { minWidth: 0 },
  "& .s4-eyebrow": {
    margin: "0 0 var(--apa-s1)",
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.12em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
  },
  "& .s4-title": {
    margin: 0,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xl)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "-0.01em",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .s4-intro": {
    margin: "var(--apa-s1) 0 0",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "68ch",
  },

  /* Prave tri karty (D74 pin, vzhled-test.js:679). Zadny dekorativni ctvrty
     panel. Plocha --apa-surface, hrana --apa-separator, radius z tokenu,
     zadny stin. Barva a polomer se oproti D74 lisi, proto flag ZNOVU. */
  "& .s4-card": {
    minWidth: 0,
    marginTop: "var(--apa-s2)",
    padding: "var(--apa-s3)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface)",
    color: "var(--apa-text)",
    boxShadow: "none",
  },
  "& .s4-section-title": {
    margin: "0 0 var(--apa-s2)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .s4-text": {
    margin: "0 0 var(--apa-s2)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "68ch",
  },

  /* Radky. Kazdy radek ma citelny stitek a hodnotu; barva neni jediny
     nositel vyznamu. Na 402 px se sklopi pod sebe, aby se hodnota neorezala. */
  "& .s4-row": {
    minWidth: 0,
    minHeight: "var(--apa-touch)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "var(--apa-s2)",
    padding: "var(--apa-s1) var(--apa-s2)",
    borderBottom: "1px solid var(--apa-separator)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
  },
  "& .s4-row:first-of-type": {
    borderTopLeftRadius: "var(--apa-radius-control)",
    borderTopRightRadius: "var(--apa-radius-control)",
  },
  "& .s4-row:last-child": {
    borderBottom: 0,
    borderBottomLeftRadius: "var(--apa-radius-control)",
    borderBottomRightRadius: "var(--apa-radius-control)",
  },
  /* projdi.js:3782 nameril na 390x844 cíl prepinace 103x44 v (73,550),
     ale 'prstem jen 45 na 43 bodu': cizi label 'Language' z TextFieldu
     pod radkem zacinal v (71,594) a prekryl spodni 1 bod 44bodoveho cile.
     16 bodu (var(--apa-s2), D20) posune label i jeho pole pod cisty cil;
     zadny novy uzel, tri karty, data-haky, jdi a zapis pres D.nastav
     nasledne nastavRezimy zustavaji netknute. */
  "& [data-p='liquid']": {
    marginBottom: "var(--apa-s2)",
  },
  "& .s4-row-label": {
    minWidth: 0,
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-medium)",
    overflowWrap: "anywhere",
  },
  /* D80: pretek-f5 nameril na 402 px ctyri klice B v Pripojeni: adresa
    Supabase (bez mezer) pretekla desku .s4-row o 24,4 bodu, protoze se
    text nikde nemohl prelomit. Mekky zalom drzi adresu uvnitr radku
    bez orezu a bez trojecky; data-p="pripojeniUrl" a text zustavaji. */
  "& .s4-url": {
    minWidth: 0,
    overflowWrap: "anywhere",
  },

  /* Pole. MUI interni tridy dostavaji --apa-* pres tento slovnik misto
     predvoleneho materialoveho tmavsiti; error zustava na --apa-danger. */
  "& .s4-pole": {
    position: "relative",
    marginBottom: "var(--apa-s2)",
  },
  "& .s4-pole .MuiFormLabel-root": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
  },
  "& .s4-pole .MuiFormLabel-root.Mui-focused": { color: "var(--apa-accent)" },
  "& .s4-pole .MuiInputBase-input": {
    boxSizing: "border-box",
    minHeight: "var(--apa-touch)",
    padding: "var(--apa-s1) var(--apa-s2)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
  },
  "& .s4-pole .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
  },
  "& .s4-pole .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--apa-text-tertiary)",
  },
  "& .s4-pole .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--apa-accent)",
    borderWidth: "var(--apa-focus-width)",
  },
  "& .s4-pole .MuiOutlinedInput-root.Mui-error .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--apa-danger)",
  },
  "& .s4-pole .MuiFormHelperText-root": {
    marginLeft: 0,
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
  },

  /* Akce a varovny pás. Skupina ma nazev pres roli v JSX, tady jen rytmus. */
  "& .s4-actions": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "var(--apa-s2)",
    marginTop: "var(--apa-s3)",
  },
  "& .MuiAlert-root": {
    marginTop: "var(--apa-s2)",
    borderRadius: "var(--apa-radius-control)",
    border: "1px solid var(--apa-warning)",
    backgroundColor: "var(--apa-surface)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
  },
  "& .MuiAlert-message": {
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
  },
  "& .MuiButton-root": {
    minHeight: "var(--apa-touch)",
    borderRadius: "var(--apa-radius-control)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
  },

  "@media (max-width: 479.95px)": {
    "& .s4-row": {
      flexDirection: "column",
      alignItems: "flex-start",
    },
    "& .s4-row > *": { maxWidth: "100%" },
    "& .s4-actions": { justifyContent: "flex-start" },
  },
};

function NastavovaciPole({ popisek, klic, hodnota, typ = "text", inputMode }) {
  const [text, setText] = useState(hodnota == null ? "" : String(hodnota));
  const [chyba, setChyba] = useState("");
  const [kalendarOtevren, setKalendarOtevren] = useState(false);
  const kalendarRef = useRef(null);
  const jeDen = klic === "zustatekKdy";
  const jeCastka = jeCastkove(klic);

  useEffect(() => {
    setText(hodnota == null ? "" : String(hodnota));
    setChyba("");
  }, [hodnota]);

  const zapis = (e) => {
    const v = e.target.value;
    if (jeDen) {
      const den = ctiPsanyDen(v);
      if (den === null) {
        /* Neplatný zápis dřív jen tise zmizel (audit 205 G4). Nechám ho
           viditelně v poli, ale do db ho nepustím, aby se nezkazilo datum,
           na kterém stojí Runway. Prázdno je platné vymazání. */
        setText(v);
        if (v.trim() === "") {
          setChyba("");
          data().nastav(klic, "");
        } else {
          setChyba("Use a date like 11 16 2026.");
        }
        return;
      }
      if (den && !(data().zDne(den) <= data().dnes())) {
        setText(v);
        setChyba("The date cannot be in the future.");
        return;
      }
      setText(den);
      setChyba("");
      data().nastav(klic, den);
      return;
    }
    if (jeCastka) {
      const cisty = v.replace(/[\s,\u00a0]/g, "");
      if (cisty === "") {
        setText(v);
        setChyba("");
        data().nastav(klic, "");
        return;
      }
      if (!/^-?\d+(\.\d+)?$/.test(cisty)) {
        setText(v);
        setChyba("Enter an amount such as 10,000.");
        return;
      }
    }
    setText(v);
    setChyba("");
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
    // Vyber z nativniho kalendare musi projit stejnou ochranou jako rucni
    // zapis (viz zapis vyse): budouci den by Runway odecetl dopredu. zDne
    // cte ISO YYYY-MM-DD, presne tvar, ktery input type=date vraci.
    // Stav se take vraci do klidu, aby se neviditelne pole nezastavilo
    // v tabulacnim poradi (audit 245 U1-6).
    setKalendarOtevren(false);
    if (v && !(data().zDne(v) <= data().dnes())) {
      setText(v);
      setChyba("The date cannot be in the future.");
      return;
    }
    setText(v);
    setChyba("");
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
        error={!!chyba}
        helperText={chyba || undefined}
        /* D79: barva napovedy i chyby z --apa-* tokenu. puvodni sx resilo
           jen chybu, normalni napoveda zustavala na materialovem sedem. */
        FormHelperTextProps={{ sx: {
          color: chyba ? "var(--apa-danger)" : "var(--apa-text-secondary)",
          fontFamily: "var(--apa-font-family)",
          fontSize: "var(--apa-font-size-sm)",
        } }}
        inputProps={{ "data-pole": klic, inputMode, "aria-invalid": chyba ? "true" : undefined }}
      />
      {jeDen && (
        <>
          {/* D73: MUI IconButton nahrazuje holý button. Rozměr 44 bodů drží
              --apa-touch, okruh fokusu bere --apa-* tokeny. data-akce
              a pořadí uzlů zůstává, projdi.js:4107-4115 je čte. */}
          <IconButton
            data-akce="kalendar"
            aria-label="Open calendar"
            aria-haspopup="dialog"
            onClick={otevriKalendar}
            sx={{
              position: "absolute", right: 0, top: 0, zIndex: 2,
              ...VYSKA_CIL,
              minWidth: "var(--apa-touch)",
              ...FOKUS,
            }}
          >
            <CalendarMonthIcon aria-hidden="true" fontSize="small" />
          </IconButton>
          {/* Klidový tabIndex -1 brání fokusu na neviditelném poli
              (audit 205 G6). Po ťuknutí na klíč se pole zviditelní pro
              fokus i pro pointer, přesně jak čte projdi.js:4106,4112. */}
          <input ref={kalendarRef} type="date" data-pole="zustatekKdyKalendar"
            aria-label="Balance date calendar"
            tabIndex={kalendarOtevren ? 0 : -1}
            value={jeDen && /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : ""}
            onChange={zKalendaru}
            onBlur={() => setKalendarOtevren(false)}
            style={{ position: "absolute", right: 0, top: 0,
              width: "var(--apa-touch)", height: "var(--apa-touch)",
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
  // Vychozi hodnota je true (data.js:255), takze neznamy zaznam znamena zapnute.
  const [liquid, setLiquid] = useState(() => data().db?.nastaveni?.liquid !== false);

  useEffect(() => {
    const stop = subscribeDataChanged(() => {
      setPrihlaseno(signedIn());
      const nastaveni = data().db?.nastaveni || {};
      setJazyk(nastaveni.jazyk || "en");
      setLiquid(nastaveni.liquid !== false);
    });
    const nastaveni = data().db?.nastaveni || {};
    setJazyk(nastaveni.jazyk || "en");
    setLiquid(nastaveni.liquid !== false);
    return stop;
  }, []);

  /* D.nastav() volá zmen(), která db aktualizuje synchronně (data.js:6396).
     Prodleva 1500 ms za "Saved" byl tedy vymyšlený async stav (audit 196
     G2), ne měření. Potvrzení zůstane viditelné až do další změny jazyka. */
  const ulozJazyk = () => {
    data().nastav("jazyk", jazyk);
    setUlozeno(true);
    data().rekni?.("Settings saved");
  };

  /* D.nastav() sam zmeni jen db (data.js:6396). Tridu na tele nasazuje
     a.nastavRezimy() (app.js:2355, 3580), stejne jako to dela legacy
     prepinac v 50-system.js:699-706. Bez toho by byla volba mrtva. */
  const prepniLiquid = () => {
    const dalsi = !liquid;
    data().nastav("liquid", dalsi);
    window.Etalon?.app?.nastavRezimy?.();
    setLiquid(dalsi);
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
    <Box className="s4-workspace s4-quiet" data-view="nastaveni" data-p="nastaveni" sx={STILY}>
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
              sx={{ ...VYSKA_CIL, ...FOKUS }}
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
          <span className="s4-row-label">Account access</span>
          <Button
            size="small"
            data-go="prihlaseni"
            aria-label="Open sign in to manage your account"
            endIcon={<ArrowForwardIcon />}
            onClick={() => window.Etalon?.app?.jdi?.("prihlaseni")}
            sx={{ ...VYSKA_CIL, ...FOKUS }}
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
        {/* Ovladac bydli v existujici karte, aby vzhled-test.js:681 porad
            pocital tri karty. Cil 44 bodu drzi VYSKA_CIL a minWidth
            z tokens.css:45, barvy a polomer ctene --apa-* z D79. */}
        <div className="s4-row" data-p="liquid">
          <span className="s4-row-label">Appearance</span>
          <Button
            role="switch"
            aria-checked={liquid}
            aria-label="Liquid Glass"
            data-klic="liquid"
            data-ui="app-liquid-switch"
            onClick={prepniLiquid}
            sx={{ ...VYSKA_CIL, minWidth: "var(--apa-touch)", ...FOKUS }}
          >
            Liquid Glass
          </Button>
        </div>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}
          alignItems={{ xs: "stretch", sm: "center" }}>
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
            onChange={(e) => { setJazyk(e.target.value); setUlozeno(false); }}
            size="small"
            sx={{ minWidth: 180, maxWidth: "100%" }}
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
            sx={{ ...VYSKA_CIL, ...FOKUS }}
          >
            Save
          </Button>
          {/* role=status oznámí dokončený zápis i čtečce. Zelená z --apa-success
              je jen podpora, text "Saved" nese význam sám (audit 196 G4). */}
          {ulozeno && (
            <Typography component="span" role="status" data-p="ulozeno"
              sx={{ color: "var(--apa-success)", fontFamily: "var(--apa-font-family)",
                fontSize: "var(--apa-font-size-md)", fontWeight: "var(--apa-weight-medium)" }}>
              Saved
            </Typography>
          )}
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
    <Box className="s4-workspace s4-quiet" data-view="pripojeni" data-p="pripojeni" sx={STILY}>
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
          <span className="s4-url" data-p="pripojeniUrl">{adresa || "Not configured"}</span>
        </div>
        <div className="s4-row">
          <span className="s4-row-label">Status</span>
          {/* role=status drží text "Not connected", který čte vzhled-test.js:785.
              Jen přidává oznámení změny stavu, nic nemění na známém textu. */}
          <span role="status" data-p="pripojeniStav"
            style={{ color: prihlaseno || aktivni > 0 ? "var(--apa-success)" : "var(--apa-text)" }}>
            {prihlaseno || aktivni > 0 ? "Connected" : "Not connected"}
          </span>
        </div>
        {/* Supabase je jediná trvalá kopie, offline je jen shell (data.js:610).
            Původní věta o "datech v zařízení" byla nepravdivá (audit 196 G4). */}
        <p className="s4-text" style={{ marginTop: "var(--apa-s2)" }}>
          {prihlaseno
            ? "Your records load and save across devices."
            : "Nothing is saved until you sign in. Offline you only see the app shell."}
        </p>
        <div className="s4-actions">
          <Button
            variant="contained"
            data-akce="pripojit"
            data-go="prihlaseni"
            aria-label={prihlaseno ? "Open account" : "Sign in to connect your Supabase account"}
            onClick={() => window.Etalon?.app?.jdi?.("prihlaseni")}
            sx={{ ...VYSKA_CIL, ...FOKUS }}
          >
            {prihlaseno ? "Open account" : "Sign in to connect"}
          </Button>
        </div>
      </Box>
    </Box>
  );
}
