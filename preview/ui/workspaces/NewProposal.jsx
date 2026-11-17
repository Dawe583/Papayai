import { useEffect, useState } from "react";
import { Box, Button, Card, Chip, TextField, Typography } from "@mui/material";
import { subscribeDataChanged } from "../data-events.js";
import "./missing-routes.css";

/* Nabidka. Samostatny formular nove nabidky ve stylu obrazovky nova
   (workspaces/Jobs.jsx:411): stejna pole, stejne zaznamy pres D.zmen()
   a stejne navigacni navesty pres Etalon.app.jdi(). Zadny klient ani
   castka se tu nevymysli: seznam klientu prichazi z D.db.klientu. */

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
  const [chyba, setChyba] = useState("");

  useEffect(() => subscribeDataChanged(() => setVerze((x) => x + 1)), []);

  const klienti = readClients();
  const klient = klienti.find((k) => k.id === klientId) || null;

  const prepnout = (pole, hodnota) => {
    setChyba("");
    if (pole === "klient") setKlientId(hodnota);
    else if (pole === "sablona") setSablona(hodnota);
    else setCena(hodnota);
  };

  const uloz = () => {
    const D = data();
    const hodnota = castka(cena);
    if (!klient) { setChyba("Choose a client."); return; }
    if (!isFinite(hodnota) || hodnota <= 0) { setChyba("Enter an amount greater than zero."); return; }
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
        <p className="s5-eyebrow">Work · new proposal</p>
        <Typography className="s5-title" component="h1" variant="h4">New proposal</Typography>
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
          <h2 className="s5-card-title">Proposal details</h2>
          <div className="s5-form">
            {/* Brana role (b97edf7) nasla na nabidce 2x bezRole ze skryteho
                input.MuiSelect-nativeInput a 1x rozchod AX/Playwright na
                div.MuiSelect-select, celkem 12 nalezu za 4 kombinace.
                Nativni select odstranuje skryty input, jmeno dava viditelny
                label pres for/id a aria-label v SelectProps.inputProps je
                stejny, takze AX i Playwright ctou jednu hodnotu. Hodnoty
                poli a pocet klientu ani sablon se nedotykame. */}
            <TextField select label="Client" fullWidth value={klientId} data-pole="klient"
              SelectProps={{ native: true, inputProps: { "aria-label": "Client" } }}
              inputProps={{ "data-new-proposal-field": "klient" }}
              onChange={(e) => prepnout("klient", e.target.value)}>
              {klienti.map((k) => <option key={k.id} value={k.id}>{k.jmeno}</option>)}
            </TextField>
            <TextField label="Amount" type="number" inputMode="decimal" fullWidth value={cena}
              data-pole="cena" inputProps={{ "data-new-proposal-field": "cena" }}
              onChange={(e) => prepnout("cena", e.target.value)} />
            <TextField select label="Template" fullWidth value={sablona} data-pole="sablona"
              SelectProps={{ native: true, inputProps: { "aria-label": "Template" } }}
              inputProps={{ "data-new-proposal-field": "sablona" }}
              onChange={(e) => prepnout("sablona", e.target.value)}>
              {SABLONY.map(([hodnota, popisek]) => <option key={hodnota} value={hodnota}>{popisek}</option>)}
            </TextField>
            {chyba && <p role="alert" data-p="chyba-formulare" className="s5-empty-copy">{chyba}</p>}
          </div>
          <div className="s5-actions">
            <Button className="s5-hit" variant="outlined" data-akce="zrusitNabidku"
              onClick={zrusit} sx={{ minHeight: 44 }}>Cancel</Button>
            <Button className="s5-hit" variant="contained" data-akce="vytvorNabidku"
              disabled={!klient || !cena} onClick={uloz} sx={{ minHeight: 44 }}>Create draft</Button>
          </div>
        </Card>
      ) : (
        <Card className="s5-card">
          <div className="s5-empty" data-p="prazdno-klientu">
            <p className="s5-empty-title">Add a client first.</p>
            <p className="s5-empty-copy">Every proposal belongs to a client in the register. No client is on file yet.</p>
            <Button className="s5-hit" variant="contained" data-akce="pridejKlienta"
              onClick={() => window.Etalon?.app?.jdi?.("klienti")} sx={{ minHeight: 44 }}>Add a client</Button>
          </div>
        </Card>
      )}
    </Box>
  );
}

export default NewProposalWorkspace;
