import { useEffect, useState } from "react";
import { Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Select, TextField } from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

const TICHO_POPLACH = 14;

/* Nabidky: odeslane offery a jejich vysledky. Stejna data a semantika jako
   klasicky modul O.nabidky: razeni dava tiche prv, pak koncepty, odeslane
   a uzavrene. Vytvoreni jde pres crmNabidkaZeSablony pres D.zmen(). */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai proposals data is unavailable");
  return D;
}

function mlciDnu(n) {
  if (n.stav !== "odeslaná" || !n.odeslano) return 0;
  return Math.max(0, Math.round((data().dnes() - data().zDne(n.odeslano)) / data().DEN));
}

function mlci(n) { return mlciDnu(n) >= TICHO_POPLACH; }

function poradiNabidek() {
  return (data().db.nabidky || []).map((n) => {
    const ticho = mlciDnu(n);
    let vaha = 3;
    if (mlci(n)) vaha = 0;
    else if (n.stav === "rozepsaná") vaha = 1;
    else if (n.stav === "odeslaná") vaha = 2;
    return { n, ticho, vaha };
  }).sort((a, b) => {
    if (a.vaha !== b.vaha) return a.vaha - b.vaha;
    if (a.vaha === 0) return b.ticho - a.ticho;
    return b.n.cena - a.n.cena;
  });
}

function stateLabel(n, silentDays) {
  if (n.stav === "rozepsaná") return "Draft";
  if (n.stav === "přijatá") return "Accepted";
  if (n.stav === "odmítnutá") return n.duvod ? `Rejected, ${n.duvod}` : "Rejected";
  if (silentDays >= TICHO_POPLACH || mlci(n)) return `Silent ${data().dnu(silentDays)}`;
  return silentDays ? `Waiting ${data().dnu(silentDays)}` : "Sent today";
}

function uspesnost() {
  let prijate = 0, odmitnute = 0;
  (data().db.nabidky || []).forEach((n) => {
    if (n.stav === "přijatá") prijate++;
    if (n.stav === "odmítnutá") odmitnute++;
  });
  const rozhodnuto = prijate + odmitnute;
  return { prijate, odmitnute, rozhodnuto, podil: rozhodnuto ? Math.round((prijate / rozhodnuto) * 100) : 0 };
}

function nejcastejsiDuvod() {
  const mapa = {};
  let nej = "", kolik = 0;
  (data().db.nabidky || []).forEach((n) => {
    if (n.stav !== "odmítnutá") return;
    const d = String(n.duvod || "").toLowerCase().slice(0, 24);
    if (!d) return;
    mapa[d] = (mapa[d] || 0) + 1;
    if (mapa[d] > kolik) { kolik = mapa[d]; nej = d; }
  });
  return { duvod: nej, kolik };
}

function posunStav(id, stav, duvodText) {
  data().zmen((d) => {
    const n = (d.nabidky || []).find((x) => x && x.id === id);
    if (!n) return null;
    if (stav === "odeslaná") { n.stav = "odeslaná"; n.odeslano = data().den(data().dnes()); n.odpoved = null; n.duvod = ""; }
    else if (stav === "přijatá") { n.stav = "přijatá"; n.odpoved = data().den(data().dnes()); }
    else if (stav === "odmítnutá") { n.stav = "odmítnutá"; n.odpoved = data().den(data().dnes()); n.duvod = String(duvodText || "").trim().slice(0, 200); }
    return id;
  });
}

export default function ProposalsWorkspace() {
  const [filtr, setFiltr] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [novyKlient, setNovyKlient] = useState("");
  const [novySablon, setNovySablon] = useState("web");
  const [novyCena, setNovyCena] = useState("");

  useEffect(() => subscribeDataChanged(() => {}), []);

  const poradi = poradiNabidek();
  const cekaCastka = poradi.filter((x) => x.n.stav === "odeslaná").reduce((a, x) => a + (Number(x.n.cena) || 0), 0);
  const ticho = poradi.filter((x) => mlci(x.n)).length;
  const nejdelsiTicho = poradi.reduce((a, x) => Math.max(a, x.ticho), 0);
  const us = uspesnost();
  const duvod = nejcastejsiDuvod();
  const bezKlientu = !(data().db.klienti || []).length;
  const viditelne = poradi.filter((x) => !filtr || x.n.stav === filtr);

  const tukni = (n) => {
    if (n.stav === "rozepsaná") {
      posunStav(n.id, "odeslaná");
      data().rekni && data().rekni("Sent. Silence counted from today.");
      return;
    }
    if (n.stav === "odeslaná") {
      const jmeno = data().jmenoKlienta(n.klient) || "proposal";
      const volba = window.confirm(`${jmeno}:\n1 Accepted\n2 Rejected\n3 Sent again\n(Cancel keeps it sent)`);
      if (!volba) return;
      posunStav(n.id, "odeslaná");
      data().rekni && data().rekni("Clock starts today");
      return;
    }
    if (n.stav === "přijatá") {
      data().rekni && data().rekni(`Accepted, ${data().cislo(Number(n.cena) || 0)} Kc. Tap it again to start the job.`);
      return;
    }
    data().rekni && data().rekni(`Rejected${n.duvod ? `, ${n.duvod}` : ", no reason"}`);
  };

  const pridejNabidku = () => {
    if (bezKlientu) { window.Etalon.app.jdi("klienti"); return; }
    setNovyKlient(""); setNovySablon("web"); setNovyCena(""); setDialogOpen(true);
  };

  const ulozNabidku = () => {
    const cena = Math.round(Number(novyCena));
    if (!isFinite(cena) || cena <= 0) { data().rekni && data().rekni("Check the fields."); return; }
    const klient = (data().db.klienti || []).find((k) => k && k.jmeno === novyKlient);
    if (!klient) { data().rekni && data().rekni("Choose a client."); return; }
    data().zmen((d) => {
      const id = `n${Math.random().toString(36).slice(2, 10)}`;
      (d.nabidky = d.nabidky || []).push({
        id, klient: klient.id, zakazka: null, cena,
        stav: "rozepsaná", odeslano: "", odpoved: null, duvod: "",
        polozky: [{ text: "", castka: cena }],
        sablona: novySablon, followup: "", kdo: data().ja(),
      });
      return id;
    });
    setDialogOpen(false);
    data().rekni && data().rekni("Draft created. Open Proposals to review and record sending.");
  };

  return (
    <Box className="work-root proposals-workspace" data-view="nabidky" data-ui="proposals-workspace" data-p="prehled-nabidek">
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Proposals · offers</p>
          <h1 className="work-title">Proposals</h1>
          <p className="work-intro">Sent offers, their answers, and the silence between them.</p>
        </div>
        <Card className="work-card work-card-pad" data-p="cekani">
          <span className="work-metric-label">Waiting for reply</span>
          <strong className="work-metric-value">{data().cislo(cekaCastka)} Kc</strong>
          <span className="work-row-sub">{ticho ? `${ticho} silent ${data().dnu(nejdelsiTicho)}` : "nobody silent"}</span>
        </Card>
      </div>

      <div className="work-toolbar" role="group" aria-label="Filter proposals">
        {[["", "All"], ["rozepsaná", "Drafts"], ["odeslaná", "Sent"], ["přijatá", "Accepted"], ["odmítnutá", "Rejected"]].map(([value, label]) => (
          <Button key={value || "all"} data-proposal-filter={value} aria-pressed={filtr === value} variant={filtr === value ? "contained" : "outlined"} onClick={() => setFiltr(value)} sx={{ minHeight: 44 }}>{label}</Button>
        ))}
      </div>

      {viditelne.length ? (
        <ul className="work-list" data-proposals-seznam data-p="seznam-nabidek">
          {viditelne.map((x) => {
            const n = x.n;
            const komu = data().jmenoKlienta(n.klient) || "No client";
            return (
              <li className="work-row" key={n.id} data-proposal-id={n.id} role="button" tabIndex={0} onClick={() => tukni(n)} onKeyDown={(e) => { if (e.key === "Enter") tukni(n); }}>
                <span className="work-row-main"><strong>{komu}</strong></span>
                <Chip size="small" label={stateLabel(n, x.ticho)} />
                <strong>{data().cislo(Number(n.cena) || 0)}</strong>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card className="work-card work-card-pad"><div className="work-empty" data-p="prazdno">
          <AppIcon name="briefcase" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
          <h2 className="work-empty-title">{bezKlientu ? "Add a client first" : "No proposals"}</h2>
          <p className="work-empty-copy">{bezKlientu ? "Every proposal needs a client. Add a client card to continue." : "Log what you sent, watch how long it lies."}</p>
          <Button variant="outlined" onClick={pridejNabidku} sx={{ minHeight: 44 }}>{bezKlientu ? "Add a client" : "Log a proposal"}</Button>
        </div></Card>
      )}

      <div className="work-facts" data-p="nabidky-metrika">
        <div className="work-fact"><span>Won</span><strong>{us.prijate}</strong></div>
        <div className="work-fact"><span>Lost</span><strong>{us.odmitnute}</strong></div>
        <div className="work-fact"><span>Win rate</span><strong>{us.rozhodnuto ? `${us.podil} %` : "none"}</strong></div>
        {duvod.duvod && <div className="work-fact"><span>Most common reason</span><strong>{duvod.duvod}</strong></div>}
      </div>
      <Button variant="outlined" onClick={pridejNabidku} sx={{ minHeight: 44, alignSelf: "flex-start" }}>{bezKlientu ? "Add a client" : "Log a proposal"}</Button>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm" data-p="nabidka-form">
        <DialogTitle>Log a proposal</DialogTitle>
        <DialogContent>
          <div className="work-form" style={{ marginTop: "var(--s1)" }}>
            <TextField select label="Client" fullWidth value={novyKlient} onChange={(e) => setNovyKlient(e.target.value)}>
              {(data().db.klienti || []).map((k) => <MenuItem key={k.id} value={k.jmeno}>{k.jmeno}</MenuItem>)}
            </TextField>
            <TextField label="Amount" type="number" inputMode="decimal" fullWidth value={novyCena} onChange={(e) => setNovyCena(e.target.value)} />
            <Select label="Template" fullWidth value={novySablon} onChange={(e) => setNovySablon(e.target.value)}>
              <MenuItem value="web">Website including launch and handover</MenuItem>
              <MenuItem value="agent">Agent deployment including training</MenuItem>
              <MenuItem value="audit">Technical audit with written report</MenuItem>
            </Select>
          </div>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={!novyKlient || !novyCena} onClick={ulozNabidku}>Create draft</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
