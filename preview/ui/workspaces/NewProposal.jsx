import { useEffect, useRef, useState } from "react";
import { Box, Card, Chip, Typography } from "@mui/material";
import NoteAddOutlined from "@mui/icons-material/NoteAddOutlined";
import PersonAddAltOutlined from "@mui/icons-material/PersonAddAltOutlined";
import { Button as UiButton, TextField as UiField } from "../components/Controls.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./missing-routes.css";

/* Nabidka. Samostatny formular nove nabidky ve stylu obrazovky nova
   (workspaces/Jobs.jsx:411): stejna pole, stejne zaznamy pres D.zmen()
   a stejne navigacni navesty pres Etalon.app.jdi(). Zadny klient ani
   castka se tu nevymysli: seznam klientu prichazi z D.db.klientu.

   Vlna 5, audit 205 G4/G5/G8: jedna spolecna veta pod formularem se
   rozpadla na chyby vazane k polim (aria-invalid, aria-describedby,
   role="alert") pres sdileny Controls.TextField. Tlacitko Create uz neni
   tiche disabled bez vysvetleni, ale overi vstupy, oznami chybu a drzi
   fokus pres aria-busy. Texty hlaseni zustavaji doslova, protoze je
   cti projdi; data cesta pres D.zmen() se nemeni. */

/* D79: kompletni vizualni prestavba jedne obrazovky. Drive se barvy a
   rozstupovaly tri cesty: cast z inline style, cast z legacy radu --neu-
   a --s- v missing-routes.css a cast z vychoziho MUI theme. Nyni cte vsechno
   jeden slovnik --apa-* z preview/ui/tokens.css (viz STILY nize). Zadna
   raw hex, zadny novy token, zadny Liquid Glass v obsahove vrstve.
   Zachovany zustavaji data hooky, nativni selecty, validace, anglicky
   text a 44bodove cily. Geometrie a barvy se vsak merenlive meni, proto
   integrator spusti ZNOVU, ne rucni edit rohatky. */
const STILY = {
  /* Koren. Zadne pozadi: podklad kresli AppShell. --ui-content je jediny
     ne-apa token, sdileny s Deadlines.jsx:79 a zapsany v tokens.css:246;
     brani roztazeni obsahu na 1920. Safe-area insety se na desktopu rovnaji
     nule, takze se odtud odviji jen telefonni PWA. */
  width: "100%",
  minWidth: 0,
  maxWidth: "var(--ui-content, 1440px)",
  mx: "auto",
  pl: "calc(var(--apa-s2) + var(--apa-safe-left))",
  pr: "calc(var(--apa-s2) + var(--apa-safe-right))",
  pt: "calc(var(--apa-s3) + var(--apa-safe-top))",
  pb: "calc(var(--apa-s3) + var(--apa-safe-bottom))",
  gap: "var(--apa-s3)",
  color: "var(--apa-text)",
  fontFamily: "var(--apa-font-family)",
  lineHeight: "var(--apa-line-base)",
  /* Fokusni kruh z tokenu, ne z currentColor: v Noci ma --apa-focus
     5,76:1, v Dni 5,42:1 (tokens.css:141,184). */
  "& :focus-visible": {
    outline: "var(--apa-focus-width) solid var(--apa-focus)",
    outlineOffset: "var(--apa-focus-offset)",
    borderRadius: "var(--apa-radius-control)",
  },
  "@media (min-width: 768px)": {
    pl: "calc(var(--apa-s3) + var(--apa-safe-left))",
    pr: "calc(var(--apa-s3) + var(--apa-safe-right))",
    gap: "var(--apa-s4)",
  },
  "@media (min-width: 1440px)": {
    pl: "calc(var(--apa-s4) + var(--apa-safe-left))",
    pr: "calc(var(--apa-s4) + var(--apa-safe-right))",
    gap: "var(--apa-s5)",
  },

  /* Hlavicka. 28 px na telefonu, 34 px od 900 px: oba kroky jsou v
     typografickem zebriku a vejdou se bez zlomeni na 402 az 1920. */
  "& .s5-head": { minWidth: 0, maxWidth: "68ch" },
  "& .s5-eyebrow": {
    margin: "0 0 var(--apa-s1)",
    /* Stejna role mikronapisu jako u sourozence se s5-* (Deadlines.jsx:101):
       akcent nese orientaci, ne barva textu. V obou kuzich ma 5,42:1. */
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.08em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
  },
  "& .s5-title": {
    margin: 0,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: { xs: "var(--apa-font-size-xl)", md: "var(--apa-font-size-hero)" },
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .s5-intro": {
    margin: "var(--apa-s1) 0 0",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "68ch",
    overflowWrap: "anywhere",
  },

  /* Jeden material pro vsechny tri karty: plna plocha, separatorovy
     ramecek, kontrolni radius, zadny stin a zadny glass v obsahu. */
  "& .s5-card": {
    minWidth: 0,
    padding: "var(--apa-s3)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface)",
    boxShadow: "none",
  },
  "& .s5-card-title": {
    margin: "0 0 var(--apa-s2)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  /* Cipy popisuji postup, nejsou to cil dotyku; kapsle je tvar, ne vyznam. */
  "& .MuiChip-root": {
    flexShrink: 0,
    height: 28,
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-capsule)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
  },

  /* Formular. Controls.TextField sestavi aria-describedby i chybu sam
     (Controls.jsx:200-206), tady se jen koduje vzhled. Zadny novy border:
     controls.css:132 varuje, ze zmena geometrie ramy pada na pretek. */
  "& .s5-form": {
    display: "grid",
    gap: "var(--apa-s2)",
    marginTop: "var(--apa-s2)",
    minWidth: 0,
  },
  "& .ui-field": { minWidth: 0 },
  "& .ui-field .MuiInputBase-root": {
    /* Zvednuta plocha, ne --apa-bg: v Noci by --apa-bg (#000) splynul
       s podkladem a pole by drzel jen 1px separator (tokens.css:175). */
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    borderRadius: "var(--apa-radius-control)",
  },
  "& .ui-field .MuiInputBase-input": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
  },
  /* Nativni select je schvalne ponechan: odstranuje skryty MUI input a
     cte stejnou hodnotu v AX i Playwrighti (audit b97edf7). */
  "& .ui-field .MuiNativeSelect-select": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
  },
  "& .ui-field .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--apa-separator)",
  },
  "& .ui-field:hover .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--apa-text-tertiary)",
  },
  "& .ui-field .MuiInputBase-root.Mui-focused .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--apa-focus)",
    borderWidth: "var(--apa-focus-width)",
  },
  /* Chyba nese text i barvu: --apa-danger ma 5,38:1 s bilou a neni
     jedinym nositelem vyznamu (role=alert z Controls.jsx:223). */
  "& .ui-field[data-invalid='true'] .MuiOutlinedInput-notchedOutline": {
    borderColor: "var(--apa-danger)",
  },
  "& .ui-field-error": {
    color: "var(--apa-danger)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
  },
  "& .ui-field-helper": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
  },

  /* Akce. Loading drzi fokus pres aria-busy, takze se na tlacitko
     nevztahuje opacity disabled z controls.css:119. */
  "& .s5-actions": {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: "var(--apa-s2)",
  },
  "& .ui-button": {
    minHeight: "var(--apa-touch)",
    borderRadius: "var(--apa-radius-control)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    textTransform: "none",
    boxShadow: "none",
  },
  "& .ui-button.MuiButton-contained": {
    backgroundColor: "var(--apa-accent)",
    color: "var(--apa-accent-contrast)",
    "&:hover": { backgroundColor: "var(--apa-accent-hover)" },
  },
  "& .ui-button.MuiButton-outlined": {
    backgroundColor: "var(--apa-bg)",
    borderColor: "var(--apa-separator)",
    color: "var(--apa-text)",
    "&:hover": {
      backgroundColor: "var(--apa-action-hover)",
      borderColor: "var(--apa-text-tertiary)",
    },
  },

  /* Prazdny stav: klidna plocha, nadpis a veta z tokenu, zadna vystrazna
     barva. Text zustava doslova, protoze ho cti brana prazdno. */
  "& .s5-empty": {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "var(--apa-s2)",
    padding: "var(--apa-s5) var(--apa-s3)",
    border: "1px dashed var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    textAlign: "center",
    color: "var(--apa-text-secondary)",
  },
  "& .s5-empty-title": {
    margin: 0,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .s5-empty-copy": {
    margin: 0,
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "52ch",
  },
};

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai proposal data is unavailable");
  return D;
}

const SABLONY = [
  ["web", "Website including launch and handover"],
  ["agent", "Agent deployment including training"],
  ["audit", "Technical audit with written report"],
];

function readClients() {
  return (data().db.klienti || []).filter((k) => k && k.jmeno);
}

function castka(text) {
  return Math.round(Number(String(text || "").replace(/\s/g, "").replace(",", ".")));
}

export function NewProposalWorkspace() {
  const [, setVerze] = useState(0);
  const [klientId, setKlientId] = useState("");
  const [sablona, setSablona] = useState("web");
  const [cena, setCena] = useState("");
  /* Klice chyb odpovidaji hodnotam data-new-proposal-field, aby focus
     prvni neplatne polozky nasel input bez dalsiho mapovani (Jobs.jsx:447). */
  const [errors, setErrors] = useState({ klient: "", cena: "" });
  const [saving, setSaving] = useState(false);
  const formRef = useRef(null);

  useEffect(() => subscribeDataChanged(() => setVerze((x) => x + 1)), []);

  const klienti = readClients();
  const klient = klienti.find((k) => k.id === klientId) || null;

  const prepnout = (pole, hodnota) => {
    // Oprava pole smaze jen jeho chybu, ostatni chyby zustavaji viditelne.
    setErrors((current) => (current[pole] ? { ...current, [pole]: "" } : current));
    if (pole === "klient") setKlientId(hodnota);
    else if (pole === "sablona") setSablona(hodnota);
    else setCena(hodnota);
  };

  const uloz = () => {
    if (saving) return; // Zamezi dvojimu kliku, stejne jako Jobs.jsx:440.
    const D = data();
    const hodnota = castka(cena);
    const next = {};
    if (!klient) next.klient = "Choose a client.";
    if (!isFinite(hodnota) || hodnota <= 0) next.cena = "Enter an amount greater than zero.";
    if (next.klient || next.cena) {
      setErrors(next);
      // Audit 205 G4: fokus prvni neplatne polozky, ne jen barevny text.
      const prvni = next.klient ? "klient" : "cena";
      formRef.current?.querySelector(`[data-new-proposal-field="${prvni}"]`)?.focus();
      return;
    }
    setSaving(true);
    setErrors({ klient: "", cena: "" });
    const id = `n${Math.random().toString(36).slice(2, 10)}`;
    /* Zapis a navigaci obalime: D.zmen muze vyhodit (data.js:1566-1570)
       a jdi take. Bez finally by tlacitko zustalo trvale v aria-busy
       (Controls.jsx:100-104) bez moznosti opakovat. */
    try {
      D.zmen((d) => {
        (d.nabidky = d.nabidky || []).push({
          id,
          klient: klient.id,
          zakazka: null,
          cena: hodnota,
          stav: "rozepsaná",
          odeslano: "",
          odpoved: null,
          duvod: "",
          polozky: [{ text: "", castka: hodnota }],
          sablona,
          followup: "",
          kdo: D.ja(),
        });
        return id;
      });
      D.rekni?.("Draft created. Open Proposals to review and record sending.");
      window.Etalon?.app?.jdi?.("nabidky");
    } catch {
      window.Etalon?.app?.rekni?.("Draft could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const zrusit = () => window.Etalon?.app?.jdi?.("nabidky");

  return (
    <Box component="main" className="s5-workspace s5-nabidka" data-view="nabidka" data-p="nabidka" data-ui="new-proposal-workspace" sx={STILY}>
      <header className="s5-head">
        <p className="s5-eyebrow">Work · new proposal</p>
        {/* AppShell.jsx:379 nese jediny h1 stranky (data-ui="app-title").
            Puvodni component="h1" titulku duplikoval nadpis prvni urovne;
            prechod na h2 ponechava gate-pinnuty text "New proposal" i
            tridu s5-title, velikost ridi STILY z tokenu. */}
        <Typography className="s5-title" component="h2" variant="h4">New proposal</Typography>
        <p className="s5-intro">Capture the client, the work and the price before it disappears.</p>
      </header>

      <Card className="s5-card" data-p="navod">
        <div className="s5-actions">
          {["Client", "Scope and price", "Create"].map((popisek, i) => (
            <Chip key={popisek} label={`${i + 1}. ${popisek}`} data-p="krok" />
          ))}
        </div>
      </Card>

      {klienti.length ? (
        <Card className="s5-card" data-p="formular-nabidky">
          <h2 id="np-title" className="s5-card-title">Proposal details</h2>
          <div ref={formRef} className="s5-form" data-p="chyba-formulare" role="group" aria-labelledby="np-title">
            {/* Brana role (b97edf7) nasla na nabidce 2x bezRole ze skryteho
                input.MuiSelect-nativeInput a 1x rozchod AX/Playwright na
                div.MuiSelect-select, celkem 12 nalezu za 4 kombinace.
                Nativni select odstranuje skryty input, jmeno dava viditelny
                label pres for/id a aria-label v SelectProps.inputProps je
                stejny, takze AX i Playwright ctou jednu hodnotu. Sdileny
                Controls.TextField pripojuje aria-invalid a aria-describedby
                primo na select (inputProps se spoji, klice se neprekryvaji).
                Hodnoty poli, pocet klientu ani sablon se nedotykame. */}
            <UiField
              id="np-klient"
              label="Client"
              fullWidth
              select
              required
              value={klientId}
              error={errors.klient}
              data-pole="klient"
              SelectProps={{ native: true, inputProps: { "aria-label": "Client" } }}
              inputProps={{ "data-new-proposal-field": "klient", "aria-required": "true", autoComplete: "organization" }}
              onChange={(e) => prepnout("klient", e.target.value)}
            >
              {/* Bez prazdne volby by hodnota "" nemela zadny option:
                  select by vypadal prazdne a validace by presto rikala
                  "Choose a client.". Stejny text pouziva Proposals.jsx:268. */}
              <option value="">Choose a client</option>
              {klienti.map((k) => <option key={k.id} value={k.id}>{k.jmeno}</option>)}
            </UiField>
            {/* Audit 205 G4/G5: type=number mel jen spolecnou chybu bez vazby.
                Controls.TextField da chybe id, role="alert" a aria-invalid
                na input; helperText je trvala napoveda o jednotce, zadne
                vymyslene cislo ani zaznam. */}
            <UiField
              id="np-cena"
              label="Amount"
              type="number"
              required
              inputMode="decimal"
              fullWidth
              value={cena}
              error={errors.cena}
              helperText="The price is recorded in CZK."
              data-pole="cena"
              inputProps={{ "data-new-proposal-field": "cena", "aria-required": "true", autoComplete: "off" }}
              onChange={(e) => prepnout("cena", e.target.value)}
            />
            <UiField
              id="np-sablona"
              label="Template"
              fullWidth
              select
              value={sablona}
              data-pole="sablona"
              SelectProps={{ native: true, inputProps: { "aria-label": "Template" } }}
              inputProps={{ "data-new-proposal-field": "sablona", autoComplete: "off" }}
              onChange={(e) => prepnout("sablona", e.target.value)}
            >
              {SABLONY.map(([hodnota, popisek]) => <option key={hodnota} value={hodnota}>{popisek}</option>)}
            </UiField>
          </div>
          <div className="s5-actions">
            {/* Audit 205 G8: Controls.Button drzi fokus pres aria-busy misto
                disabled. variant secondary/primary vystavi stejne outlined
                a contained jako puvodni MUI varianty; 44 bodu z ui-button. */}
            <UiButton className="s5-hit" variant="secondary" data-akce="zrusitNabidku"
              onClick={zrusit}>Cancel</UiButton>
            <UiButton className="s5-hit" variant="primary" data-akce="vytvorNabidku"
              loading={saving} startIcon={<NoteAddOutlined />} onClick={uloz}>Create draft</UiButton>
          </div>
        </Card>
      ) : (
        <Card className="s5-card">
          <div className="s5-empty" data-p="prazdno-klientu">
            <p className="s5-empty-title">Add a client first.</p>
            <p className="s5-empty-copy">Every proposal belongs to a client in the register. No client is on file yet.</p>
            <UiButton className="s5-hit" variant="primary" data-akce="pridejKlienta"
              startIcon={<PersonAddAltOutlined />}
              onClick={() => window.Etalon?.app?.jdi?.("klienti")}>Add a client</UiButton>
          </div>
        </Card>
      )}
    </Box>
  );
}

export default NewProposalWorkspace;
