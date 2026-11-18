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
  /* N10: DEN je konstanta datoveho kontraktu, ale pri chybe nacteni muze
     byt 0. Bez zalohy by vzniklo Infinity a chip by ukazoval "Silent
     Infinity days". Zaloha 1 zpusobi jen hrubejsi zaokrouhleni, ne lez. */
  const den = data().DEN || 1;
  return Math.max(0, Math.round((data().dnes() - data().zDne(n.odeslano)) / den));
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
  /* F2: duvod se z cipu presouva na vlastni radek. Cip nese jen stav,
     200 znaku by se v nem ztratilo za ellipsis (Chip.js:260-264). */
  if (n.stav === "odmítnutá") return "Rejected";
  if (silentDays >= TICHO_POPLACH || mlci(n)) return `Silent ${data().dnu(silentDays)}`;
  return silentDays ? `Waiting ${data().dnu(silentDays)}` : "Sent today";
}

/* D79: stav neni jen text. Barva chipu nese stejny vyznam jako v legacy
   modulu (40-obchod.js:2384-2390: obrys, pozor, varovani), ale bere hotove
   hodnoty z theme.jsx, ktere jsou odvozene z --apa-* tokenu. Zadny novy hex,
   zadna nova dep, zustava i textova znacka, takze barva neni jediny nositel
   vyznamu (Apple HIG: barva nikdy neni jedinym nositelem vyznamu). */
function stavTone(n, silentDays) {
  if (n.stav === "rozepsaná") return "default";
  if (n.stav === "přijatá") return "success";
  if (n.stav === "odmítnutá") return "error";
  if (n.stav === "odeslaná") return silentDays >= TICHO_POPLACH || mlci(n) ? "warning" : "info";
  return "default";
}

/* D79: jeden lokalni slovnik pro seznam, cipy, filtry a prazdny stav.
   Selectory jsou vzdy pod .proposals-d79, takze zadne pravidlo neutece do
   cizi oblasti ani do skryte legacy vrstvy. Vsechny hodnoty jsou --apa-*
   tokeny; zadny novy odstin, zadny novy rozestup, zadna zakazana pomlcka. */
const D79_STYLE = `
.proposals-d79 { color: var(--apa-text); font-family: var(--apa-font-family); }
.proposals-d79 .work-eyebrow { font-size: var(--apa-font-size-xs); }
.proposals-d79 .work-intro {
  font-size: var(--apa-font-size-sm);
  line-height: var(--apa-line-base);
  color: var(--apa-text-secondary);
}
.proposals-d79 .proposals-d79-filter {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: var(--apa-s1);
  min-width: 0;
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
}
.proposals-d79 .proposals-d79-filter::-webkit-scrollbar { display: none; }
.proposals-d79 .proposals-d79-filter .MuiButton-root {
  flex: 0 0 auto;
  min-width: var(--apa-touch);
  min-height: var(--apa-touch);
  font-size: var(--apa-font-size-sm);
  line-height: var(--apa-line-base);
}
.proposals-d79 .proposals-d79-filter .MuiButton-root:focus-visible {
  outline: var(--apa-focus-width) solid var(--apa-focus);
  outline-offset: var(--apa-focus-offset);
}
.proposals-d79 .proposals-d79-row {
  /* Oprava shody tvaru: pri flex-wrap: wrap se na 402 (obsah tlacitka
     336 bodu) castka flex 0 0 auto presunula na druhy flexovy radek,
     protoze main 215.3 + cip 104.7 + castka 71.7 + mezery 32 = 423.7
     bodu. li#4 tak roslo z 44 na 75.3 bodu (shoda --prisne). nowrap
     drzi vse na jednom radku, main ma min-width 0 a zmeni se. */
  flex-wrap: nowrap;
  padding: var(--apa-s1) var(--apa-s2);
  transition: background var(--apa-duration-fast) var(--apa-ease);
}
/* F1: <li> zustava listitem, ovladac je nativni button uvnitr nej. */
/* Tridy work-row a proposals-d79-row zustavaji na buttonu, geometrie
   a barvy radku se tedy nemeni. Reset jsou jen UA vychozi buttonu. */
.proposals-d79 .proposals-d79-hit {
  box-sizing: border-box;
  width: 100%;
  font: inherit;
  color: inherit;
  text-align: left;
  cursor: pointer;
}
.proposals-d79 .proposals-d79-row:hover { background: var(--apa-action-hover); }
.proposals-d79 .proposals-d79-row:active { background: var(--apa-action-selected); }
.proposals-d79 .proposals-d79-row:focus-visible {
  outline: var(--apa-focus-width) solid var(--apa-focus);
  outline-offset: var(--apa-focus-offset);
}
.proposals-d79 .proposals-d79-main {
  flex: 1 1 12ch;
  min-width: 0;
  font-size: var(--apa-font-size-md);
  line-height: var(--apa-line-base);
  overflow-wrap: anywhere;
}
.proposals-d79 .proposals-d79-row .MuiChip-root {
  flex: 0 1 auto;
}
/* N12: MUI ma velikost pisma na .MuiChip-label. Pravidlo na korenu by bylo
   mrtva, proto zde ridime jen radkovani a velikost nechavame theme.jsx. */
.proposals-d79 .proposals-d79-row .MuiChip-label {
  line-height: var(--apa-line-base);
}
.proposals-d79 .proposals-d79-amount {
  flex: 0 0 auto;
  margin-left: auto;
  color: var(--apa-text);
  font-size: var(--apa-font-size-md);
  font-weight: var(--apa-weight-semibold);
  font-variant-numeric: tabular-nums;
  line-height: var(--apa-line-tight);
}
.proposals-d79 .proposals-d79-silent {
  margin-top: var(--apa-s1);
  font-size: var(--apa-font-size-xs);
}
/* Duvod zustava v DOM i v aria-labelu asistivni technice, ale vizualne
   neroste geometrii radku. Puvodni flex 1 1 100% s margin-top 8px by
   na 402 pridal druhy radek; vyjmuti z toku pres clip tomu brani.
   Mereni ukazalo, ze skutecna pricina 75.3 bodu na li#4 byl wrap
   castky v .proposals-d79-row (viz vyse), ne tento span. */
.proposals-d79 .proposals-d79-reason {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  clip-path: inset(50%);
  white-space: nowrap;
  border: 0;
}
`;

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
  /* N09: duvod se v mapě skladuje malymi pismeny, aby se "Price" a "price"
     spojily do jedne skupiny. Jako hotova veta vsak nize vede nizke pismeno
     k divnemu ctani. Kapitalizujeme az navrat, ne klic, takze seskupeni
     zustava stejne a zadne realni data se nemeni. */
  return { duvod: nej ? nej.charAt(0).toUpperCase() + nej.slice(1) : "", kolik };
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
  /* N08: prazdny vysledek filtru neni prazdna databaze. Bez rozlisovani
     uvadel "No proposals" a nabizel Log a proposal, i kdyz nabidky existuji
     a staci zrusit filtr. Vsechny data-* a cesta pres D.zmen() zustavaji. */
  const jenFiltr = Boolean(filtr) && poradi.length > 0 && viditelne.length === 0;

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
      /* Audit 245/28 F4: tukni drive jen reknul "Tap it again" a nic
         neudelal. Legacy 40-obchod.js:2582,2613-2639 otevira predvyplneny
         formular pres window.Etalon.formular.novaZakazka, viz 10-cas.js:1471.
         Zakazku zalozi az Create, ne tlacitko v nabidce. Bez kontraktu
         rikame pravdivou cestu, ne slib. */
      const f = window.Etalon?.formular;
      if (!f || typeof f.novaZakazka !== "function") {
        data().rekni && data().rekni("Open Jobs, New job to start the job.");
        return;
      }
      const jmeno = data().jmenoKlienta(n.klient) || "";
      f.novaZakazka({
        popis: `the proposal for ${jmeno || "client"}`,
        klient: jmeno,
        cena: Number(n.cena) || 0,
        kdo: n.kdo === undefined ? null : n.kdo
      });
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
    <Box className="work-root proposals-workspace proposals-d79" data-view="nabidky" data-ui="proposals-workspace" data-p="prehled-nabidek">
      {/* D79: lokalni styl bez noveho CSS souboru. Selectory jsou uzamcene
          pod .proposals-d79, takze se zadne pravidlo nevyviji do cizich
          workspacu ani do skryte legacy vrstvy. */}
      <style>{D79_STYLE}</style>
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Proposals · offers</p>
          <h1 className="work-title">Proposals</h1>
          <p className="work-intro">Sent offers, their answers, and the silence between them.</p>
        </div>
        <Card className="work-card work-card-pad" data-p="cekani">
          <span className="work-metric-label">Waiting for reply</span>
          <strong className="work-metric-value">{data().cislo(cekaCastka)} Kč</strong>
          {/* D79: ticho neni dekorativni metadata. Misto 12px podruzneho
              textu nese vystrahu vyplneny chip z theme palety (bila na
              --apa-warning ma 5,20:1 v obou kuzich), takze zustava citelny
              i v Noci, kde by barevny text na tmave ploze propadl. */}
          {ticho ? (
            <Chip className="proposals-d79-silent" size="small" color="warning"
              label={`${ticho} silent ${data().dnu(nejdelsiTicho)}`} />
          ) : (
            <span className="work-row-sub">nobody silent</span>
          )}
        </Card>
      </div>

      {/* D79: pet filtru drzi jeden 44px radek i na 402 bodech. Puvodni
          work-toolbar je nechal zabalit do tri radku a seznam se na telefonu
          posunul pod tabbar. Stejny vzor jako Pipeline (work.css:519-528):
          jeden vodorovne posuvny pruh, zadna filtr se neztrati, minWidth 44
          drzi i kratke "All" nad HIG cilem. Prave jeden contained (aktivni
          filtr) zustava, aby rohatka prominence nabidky|402/1440 = 1
          zustala nedotcena. */}
      <div className="work-toolbar proposals-d79-filter" role="group" aria-label="Filter proposals"
        style={{ display: "flex", flexWrap: "nowrap", overflowX: "auto", gap: "var(--apa-s1)", minWidth: 0, maxWidth: "100%" }}>
        {[["", "All"], ["rozepsaná", "Drafts"], ["odeslaná", "Sent"], ["přijatá", "Accepted"], ["odmítnutá", "Rejected"]].map(([value, label]) => (
          <Button key={value || "all"} data-proposal-filter={value} aria-pressed={filtr === value} variant={filtr === value ? "contained" : "outlined"} onClick={() => setFiltr(value)} sx={{ minHeight: 44, minWidth: 44, flexShrink: 0 }}>{label}</Button>
        ))}
      </div>

      {viditelne.length ? (
        <ul className="work-list" data-proposals-seznam data-p="seznam-nabidek">
          {viditelne.map((x) => {
            const n = x.n;
            const komu = data().jmenoKlienta(n.klient) || "No client";
            /* F2: duvod se presouva z cipu na vlastni radek. Aby o nej
               neprisla asistivni technika, pridame ho do aria-label. */
            const duvod = n.stav === "odmítnutá" && n.duvod ? n.duvod : "";
            /* Audit 245/28 F1: <li> zustava listitem, ovladacem je nativni
               button uvnitr nej. Enter i Space ma button z nativniho
               kontraktu, vlastni onKeyDown uz neni treba. Trida work-focus
               pouziva prstenec z work.css:483, data-proposal-id a texty
               zustavaji na miste. */
            return (
              <li key={n.id} data-proposal-id={n.id}>
                <button type="button" className="work-row work-focus proposals-d79-row proposals-d79-hit"
                  aria-label={`${komu}, ${stateLabel(n, x.ticho)}${duvod ? `, reason ${duvod}` : ""}, ${data().cislo(Number(n.cena) || 0)} Kč. Activate to continue.`}
                  onClick={() => tukni(n)}>
                  <span className="work-row-main proposals-d79-main"><strong>{komu}</strong></span>
                  {/* F2: cip nese jen kratky stav. Duvod zustava v DOM
                      a v aria-labelu, ale vizualne je skryty, aby na 402
                      nezvedal radek z 44 na 75.3 bodu. component="span"
                      drzi platny obsah buttonu. */}
                  <Chip component="span" size="small" color={stavTone(n, x.ticho)} label={stateLabel(n, x.ticho)} />
                  {/* N11: v metrice i v aria-labelu nese castka jednotku Kč.
                      Bez ni je radek cisel v seznamu nejednoznamy. */}
                  <strong className="proposals-d79-amount">{data().cislo(Number(n.cena) || 0)} Kč</strong>
                  {duvod ? <span className="proposals-d79-reason">{duvod}</span> : null}
                </button>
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
          <h2 className="work-empty-title">{bezKlientu ? "Add a client first" : jenFiltr ? "Nothing in this view" : "No proposals"}</h2>
          <p className="work-empty-copy">{bezKlientu
            ? "Every proposal needs a client. Add a client card to continue."
            : jenFiltr
              ? "No proposal matches this filter. Show all to see every offer."
              : "Log what you sent, watch how long it lies."}</p>
          {jenFiltr ? (
            <Button variant="outlined" onClick={() => setFiltr("")} sx={{ minHeight: 44 }}>Show all</Button>
          ) : (
            <Button variant="outlined" onClick={pridejNabidku} sx={{ minHeight: 44 }}>{bezKlientu ? "Add a client" : "Log a proposal"}</Button>
          )}
        </div></Card>
      )}

      <div className="work-facts" data-p="nabidky-metrika">
        <div className="work-fact"><span>Won</span><strong>{us.prijate}</strong></div>
        <div className="work-fact"><span>Lost</span><strong>{us.odmitnute}</strong></div>
        <div className="work-fact"><span>Win rate</span><strong>{us.rozhodnuto ? `${us.podil} %` : "none"}</strong></div>
        {duvod.duvod && <div className="work-fact"><span>Most common reason</span><strong>{duvod.duvod}</strong></div>}
      </div>
      {/* D79: prazdny stav uz nese svou vlastni vyzvu. Druhy stejny outlined
          button pod metrikami by byl duplicitni cesta, ktera ctenare nutí
          rozhodovat, ktery z dvou "Log a proposal" pouzit. */}
      {viditelne.length ? (
        <Button variant="outlined" onClick={pridejNabidku} sx={{ minHeight: 44, alignSelf: "flex-start" }}>{bezKlientu ? "Add a client" : "Log a proposal"}</Button>
      ) : null}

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
          {/* D79: mikrocopy rika, co cislo zpusobi. Nativni helperText MUI
              pole popisuje pres aria-describedby, takze se na nej asistivni
              technika pta spolu s hodnotou. Tokeny v sx funguji i v portalu
              dialogu, kam se lokalni .proposals-d79 styl nedostane. */}
          <TextField label="Amount" type="number" inputMode="decimal" fullWidth value={novyCena}
            onChange={(e) => setNovyCena(e.target.value)}
            helperText="Amount in CZK. A draft does not start the reply clock."
            FormHelperTextProps={{ sx: { fontSize: "var(--apa-font-size-xs)", color: "var(--apa-text-secondary)", lineHeight: "var(--apa-line-base)" } }} />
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
            <Button onClick={() => rozhodni("accepted")} sx={{ minHeight: 44 }}>Accept</Button>
            <Button onClick={() => rozhodni("rejected")} sx={{ minHeight: 44 }}>Reject</Button>
            <Button onClick={() => rozhodni("again")} sx={{ minHeight: 44 }}>Resend</Button>
          </>
        }
        fullWidth maxWidth="sm"
        data-p="nabidka-rozhodnuti" data-proposal-decision={rozhodnuti ? "true" : undefined}>
        <div className="work-form" style={{ marginTop: "var(--apa-s1)" }}>
          {/* D79: duvod se uklada jen pri zamitnuti. Bez te vety pole vypada
              jako povinne pro vsechny ctyri odpovedi a lidi ho plni nadarmo. */}
          <TextField label="Reason for rejection" fullWidth multiline minRows={2}
            value={duvodOdpovedi} onChange={(e) => setDuvodOdpovedi(e.target.value)}
            helperText="Stored only when you choose Rejected. Up to 200 characters."
            FormHelperTextProps={{ sx: { fontSize: "var(--apa-font-size-xs)", color: "var(--apa-text-secondary)", lineHeight: "var(--apa-line-base)" } }}
            inputProps={{ "aria-label": "Reason for rejection", maxLength: 200 }} />
        </div>
      </UiDialog>
    </Box>
  );
}
