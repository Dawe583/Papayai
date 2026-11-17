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
  };

  const zrusit = () => window.Etalon?.app?.jdi?.("nabidky");

  return (
    <Box component="main" className="s5-workspace s5-nabidka" data-view="nabidka" data-p="nabidka" data-ui="new-proposal-workspace">
      <header className="s5-head">
        {/* Audit 205 G7: --apa-* je zdroj pravdy, legacy --neu-*(2) zustava
            v CSS jako fallback. --apa-text-secondary ma 9,12:1 v Dni
            a 13,80:1 v Noci (tokens.css:86,117), obe nad 4,5:1. */}
        <p className="s5-eyebrow" style={{ color: "var(--apa-text-secondary)" }}>Work · new proposal</p>
        <Typography className="s5-title" component="h1" variant="h4" style={{ color: "var(--apa-text)" }}>New proposal</Typography>
        <p className="s5-intro" style={{ color: "var(--apa-text-secondary)" }}>Capture the client, the work and the price before it disappears.</p>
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
          <h2 id="np-title" className="s5-card-title" style={{ color: "var(--apa-text)" }}>Proposal details</h2>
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
              value={klientId}
              error={errors.klient}
              data-pole="klient"
              SelectProps={{ native: true, inputProps: { "aria-label": "Client" } }}
              inputProps={{ "data-new-proposal-field": "klient", autoComplete: "organization" }}
              onChange={(e) => prepnout("klient", e.target.value)}
            >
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
              inputMode="decimal"
              fullWidth
              value={cena}
              error={errors.cena}
              helperText="The price is recorded in CZK."
              data-pole="cena"
              inputProps={{ "data-new-proposal-field": "cena", autoComplete: "off" }}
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
            <p className="s5-empty-title" style={{ color: "var(--apa-text)" }}>Add a client first.</p>
            <p className="s5-empty-copy" style={{ color: "var(--apa-text-secondary)" }}>Every proposal belongs to a client in the register. No client is on file yet.</p>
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
