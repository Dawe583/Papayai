import { useEffect, useState } from "react";
import { Box, Button, Card, Chip, TextField } from "@mui/material";
import AppIcon from "../AppIcon.jsx";
/* Audit 195 G6 a 220: sdileny UiDialog nese aria-modal na Paperu,
   aria-labelledby, aria-describedby, inert pozadi, navrat fokusu a viditelne
   zavreni. Holed MUI Dialog tohle neresi a kazdy soubor si to opravoval
   sam, takze se chovani rozjelo. data-p znacky a texty akci zustavaji. */
import { UiDialog } from "../components/Overlays.jsx";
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
  const [rozhodnuti, setRozhodnuti] = useState(null);
  const [duvodOdpovedi, setDuvodOdpovedi] = useState("");
  /* Audit 210 W3 (:90): prazdny callback subscribeDataChanged neprekresloval
     workspace po zmene dat, takze se nabidky a metriky neobnovily po D.zmen().
     prekresli inkrementuje stav, stejny pattern jako v ostatnich workspacich. */
  const [, prekresli] = useState(0);
  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);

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
      /* Audity 187/195/201: window.confirm zahazoval zvolenou odpoved, kazdy
         OK odeslal nabidku znovu a nativni prompt nejde ovladat klavesnici.
         MUI Dialog da tri skutecne akce, policko duvodu a fokus/Cancel/Escape;
         zapis stale probiha pres posunStav a D.zmen(). */
      setRozhodnuti(n);
      setDuvodOdpovedi(n.duvod || "");
      return;
    }
    if (n.stav === "přijatá") {
      data().rekni && data().rekni(`Accepted, ${data().cislo(Number(n.cena) || 0)} Kč. Tap it again to start the job.`);
      return;
    }
    data().rekni && data().rekni(`Rejected${n.duvod ? `, ${n.duvod}` : ", no reason"}`);
  };

  /* Volba z dialogu zapise odpoved jednou pres puvodni posunStav, takze zustava
     jedna cesta D.zmen() a zadny stav se neodvozuje z navratu window.confirm. */
  const rozhodni = (akce) => {
    const n = rozhodnuti;
    if (!n) return;
    if (akce === "accepted") {
      posunStav(n.id, "přijatá");
      data().rekni && data().rekni(`Accepted, ${data().cislo(Number(n.cena) || 0)} Kč. Tap it again to start the job.`);
    } else if (akce === "rejected") {
      posunStav(n.id, "odmítnutá", duvodOdpovedi);
      data().rekni && data().rekni(`Rejected${duvodOdpovedi.trim() ? `, ${duvodOdpovedi.trim()}` : ", no reason"}`);
    } else if (akce === "again") {
      posunStav(n.id, "odeslaná");
      data().rekni && data().rekni("Clock starts today");
    }
    setRozhodnuti(null);
    setDuvodOdpovedi("");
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
          <strong className="work-metric-value">{data().cislo(cekaCastka)} Kč</strong>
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
            /* Audity 187 G3 a 195 G5: role=button resila jen Enter, takze
               kontrakt nativniho tlacitka nebyl uplny. Space dostal vlastni
               vetev s preventDefault, aby stranka neposkakovala. Trida
               work-focus pouziva existujici prstenec z work.css:483 a cour
               napovi, ze radek je ovladac. Vsechny data-* a texty zustaji. */
            return (
              <li className="work-row work-focus" key={n.id} data-proposal-id={n.id} role="button" tabIndex={0}
                style={{ cursor: "pointer" }} onClick={() => tukni(n)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    tukni(n);
                  }
                }}>
                <span className="work-row-main"><strong>{komu}</strong></span>
                <Chip size="small" label={stateLabel(n, x.ticho)} />
                <strong>{data().cislo(Number(n.cena) || 0)}</strong>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card className="work-card work-card-pad"><div className="work-empty" data-p="prazdno">
          {/* AppIcon skryva svuj SVG sam (AppIcon.jsx:57), predavani
              aria-hidden bylo mrtve. Jmeno velikosti 'lg' pouziva sdilenou
              skalu VELIKOSTI (32 px) a barva prechazi z legacy --neu-ink-2
              na token --apa-text-secondary ze slovniku --apa-*. */}
          <AppIcon name="briefcase" size="lg" barva="var(--apa-text-secondary)" />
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

      {/* Audit 195 G6: misto holeho MUI Dialogu sdileny UiDialog. Pridava
          aria-modal na Paper, aria-labelledby, aria-describedby, inert pozadi,
          navrat fokusu a videtelne zavreni. data-p="nabidka-form", nativni
          selecty, texty akci i cesta pres D.zmen() zustavaji nedotceny. */}
      <UiDialog open={dialogOpen} onClose={() => setDialogOpen(false)}
        title="Log a proposal"
        description="Add a draft offer. Record sending later from the proposal list."
        actions={
          <>
            <Button onClick={() => setDialogOpen(false)} sx={{ minHeight: 44 }}>Cancel</Button>
            <Button variant="contained" disabled={!novyKlient || !novyCena} onClick={ulozNabidku} sx={{ minHeight: 44 }}>Create draft</Button>
          </>
        }
        fullWidth maxWidth="sm" data-p="nabidka-form">
        <div className="work-form" style={{ marginTop: "var(--apa-s1)" }}>
          {/* Audity 195/201: nativni select s option a aria-label v inputProps
              ma skutecne jmeno a roli; MenuItem v MUI Select vklada skryty
              aria-hidden input, ktery brana role povazuje za ovladac bez jmena.
              Audit 220: bez placeholderu ukazoval select prvniho klienta,
              zatimco novyKlient zustaval prazdny a Create draft byl disabled.
              Legacy modul ma stejny placeholder v 40-obchod.js:4159. */}
          <TextField select label="Client" fullWidth value={novyKlient}
            onChange={(e) => setNovyKlient(e.target.value)}
            SelectProps={{ native: true, inputProps: { "aria-label": "Client" } }}>
            <option value="">Choose a client</option>
            {(data().db.klienti || []).map((k) => <option key={k.id} value={k.jmeno}>{k.jmeno}</option>)}
          </TextField>
          <TextField label="Amount" type="number" inputMode="decimal" fullWidth value={novyCena} onChange={(e) => setNovyCena(e.target.value)} />
          {/* Audity 187 G4 a 195 G1: holed <Select label> vyrizuje jen outline,
              neprirazuje viditelny <label>. Sjednoceno s polem Client pres
              TextField select; SelectProps.native zustava, options a hodnoty
              se nemeni, pribyva jen viditelny popisek. */}
          <TextField select label="Template" fullWidth value={novySablon} onChange={(e) => setNovySablon(e.target.value)}
            SelectProps={{ native: true, inputProps: { "aria-label": "Template" } }}>
            <option value="web">Website including launch and handover</option>
            <option value="agent">Agent deployment including training</option>
            <option value="audit">Technical audit with written report</option>
          </TextField>
        </div>
      </UiDialog>

      {/* Trojvolba misto window.confirm: sdileny UiDialog drzi fokus, Escape,
          Cancel a videtelne zavreni. Zavreni nechava stav odeslana. Ctyri
          tlacitka volaji puvodni posunStav pres jednu cestu D.zmen(). */}
      <UiDialog open={Boolean(rozhodnuti)} onClose={() => setRozhodnuti(null)}
        title={`${rozhodnuti ? (data().jmenoKlienta(rozhodnuti.klient) || "Proposal") : "Proposal"} response`}
        description="Record the client answer. The reason is stored only for a rejection."
        actions={
          <>
            <Button onClick={() => setRozhodnuti(null)} sx={{ minHeight: 44 }}>Cancel</Button>
            <Button onClick={() => rozhodni("accepted")} sx={{ minHeight: 44 }}>Accepted</Button>
            <Button onClick={() => rozhodni("rejected")} sx={{ minHeight: 44 }}>Rejected</Button>
            <Button onClick={() => rozhodni("again")} sx={{ minHeight: 44 }}>Sent again</Button>
          </>
        }
        fullWidth maxWidth="sm"
        data-p="nabidka-rozhodnuti" data-proposal-decision={rozhodnuti ? "true" : undefined}>
        <div className="work-form" style={{ marginTop: "var(--apa-s1)" }}>
          <TextField label="Reason for rejection" fullWidth multiline minRows={2}
            value={duvodOdpovedi} onChange={(e) => setDuvodOdpovedi(e.target.value)}
            inputProps={{ "aria-label": "Reason for rejection", maxLength: 200 }} />
        </div>
      </UiDialog>
    </Box>
  );
}
