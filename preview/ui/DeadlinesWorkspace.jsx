import { Fragment, useEffect, useState } from "react";
import { Button, MenuItem, Select, TextField } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import AppIcon from "./AppIcon.jsx";
import Sheet from "./Sheet.jsx";
import { subscribeDataChanged } from "./data-events.js";
import "./deadlines.css";
import "./components.css";

const PREDELY = [
  { doDnu: 0, nadpis: "In force" },
  { doDnu: 7, nadpis: "This week" },
  { doDnu: 14, nadpis: "Next week" },
  { doDnu: 31, nadpis: "Within a month" },
  { doDnu: 365, nadpis: "This year" },
];
const PREDEL_DAL = "Later";
const DL_DRUK = {
  faktura: "payment due on an invoice",
  ukol: "day a task is due",
  smlouva: "day a contract runs out",
  moje: "my own tax or insurance date",
};

/* Deadlines: obligations ("termínovník") plus every dated deadline in
   one list. Same data sources as the classic module
   (preview/moduly/70-terminy.js): D.terminovnik() for obligations,
   D.udalostiVse(), Etalon.kalendarPlus and D.mojeTerminy() for dated
   deadlines, Etalon.ukoly for dateless tasks. Writing goes through
   D.zmen() and window.Etalon.ukoly. No invented data: obligations are
   seven rows written in code; deadlines honestly show "Nothing here"
   when there are none. Comments in Czech with diacritics; forbidden
   glyphs (U+2010-U+2015, U+2212) are not used, only ASCII hyphen. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai deadlines data is unavailable");
  return D;
}

function datumRok(s) {
  const d = data().zDne(s);
  return data().MESICE_3[d.getMonth()] + " " + d.getDate() + ", " + d.getFullYear();
}

function lhutaText(x) {
  if (x.plati) return "in force";
  if (x.dnu < 60) return data().zbyva(x.kdy);
  return `in ${data().kusy(Math.round(x.dnu / 30.4), "month")}`;
}

function stitekBlizkosti(x) {
  const text = lhutaText(x).charAt(0).toUpperCase() + lhutaText(x).slice(1);
  if (x.plati) return { trida: "pozor", text: "In force" };
  if (x.dnu <= 7) return { trida: "varovani", text };
  if (x.dnu <= 31) return { trida: "akcent", text };
  return { trida: "", text };
}

function slibText(x) {
  const t = (x.stav === "daleko" ? `Look at ${x.co}` : `Offer: ${String(x.prodam || "").replace(/\.$/, "")}`).slice(0, 90).trim();
  return t;
}

function slibKPovinnosti(x) {
  const t = slibText(x);
  return (data().db.sliby || []).filter((s) => !s.splneno && s.text === t)[0] || null;
}

function souhrn(vse) {
  return {
    plati: vse.filter((x) => x.plati).length,
    bezSlibu: vse.filter((x) => x.plati && !slibKPovinnosti(x)).length,
    tydenPocet: vse.filter((x) => x.dnu > 0 && x.dnu <= 7).length,
    dalsi: vse.filter((x) => !x.plati)[0] || null,
    slibeno: vse.filter((x) => !!slibKPovinnosti(x)).length,
    daleko: vse.filter((x) => x.stav === "daleko").length,
  };
}

function predel(x) {
  for (const p of PREDELY) if (x.dnu <= p.doDnu) return p.nadpis;
  return PREDEL_DAL;
}

function dlSkupinaDne(den, dnes) {
  if (den < dnes) return "poSplatnosti";
  if (den === dnes) return "dnes";
  const tyden = data().den(data().posun(data().zDne(dnes), 7));
  if (den <= tyden) return "dalsi";
  return "pozdeji";
}

function dlDated() {
  const ven = [];
  try { ven.push(...((data().udalostiVse || (() => []))().filter((u) => u && u.druh === "faktura"))); } catch (e) {}
  const plus = window.Etalon.kalendarPlus;
  if (plus) {
    if (typeof plus.ukolyUdalosti === "function") { try { ven.push(...plus.ukolyUdalosti()); } catch (e) {} }
    if (typeof plus.smlouvyUdalosti === "function") { try { ven.push(...plus.smlouvyUdalosti()); } catch (e) {} }
  }
  if (typeof data().mojeTerminy === "function") { try { ven.push(...data().mojeTerminy(365)); } catch (e) {} }
  return ven.sort((a, b) => (a.den < b.den ? -1 : (a.den > b.den ? 1 : 0)));
}

function dlBezData() {
  return ((window.Etalon.ukoly && window.Etalon.ukoly.seznam) ? window.Etalon.ukoly.seznam() : [])
    .filter((u) => u && !u.deadline)
    .map((u) => ({ den: "", druh: "ukol", nadpis: String(u.text || "").slice(0, 80), pod: `Priority ${u.priorita}`, kam: "provoz", id: u.id }));
}

export default function DeadlinesWorkspace() {
  const [rozsah, setRozsah] = useState("vse");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogTyp, setDialogTyp] = useState("");
  const [dialogX, setDialogX] = useState(null);
  const [ukolText, setUkolText] = useState("");
  const [ukolPr, setUkolPr] = useState(2);

  useEffect(() => {
    const stop = subscribeDataChanged(() => {});
    return stop;
  }, []);

  const vse = data().terminovnik ? data().terminovnik() : [];
  const s = souhrn(vse);
  const dnes = data().den(data().dnes());
  const kos = {};
  dlDated().forEach((u) => { const g = dlSkupinaDne(u.den, dnes); (kos[g] = kos[g] || []).push(u); });
  if (rozsah === "vse") dlBezData().forEach((u) => { (kos.bezData = kos.bezData || []).push(u); });
  const DL_SKUPINY = [["poSplatnosti", "Overdue"], ["dnes", "Today"], ["dalsi", "Next 7 days"], ["pozdeji", "Later"], ["bezData", "Without date"]];
  const skupinyA = DL_SKUPINY.filter((par) => rozsah === "vse" || par[0] === rozsah).filter((par) => (kos[par[0]] || []).length > 0);

  const radekPovinnosti = (x) => {
    const st = stitekBlizkosti(x);
    const slib = slibKPovinnosti(x);
    const pod = datumRok(x.kdy) + ", " + (x.koho || "");
    return (
      <div className="deadlines-radek" key={x.kdy} data-kdy={x.kdy} role="button" tabIndex={0} onClick={() => { setDialogTyp("slib"); setDialogX(x); setDialogOpen(true); }} onKeyDown={(e) => { if (e.key === "Enter") { setDialogTyp("slib"); setDialogX(x); setDialogOpen(true); } }}>
        <span className="deadlines-telo">
          <span className="deadlines-nazev">{x.co}</span>
          <span className="deadlines-druhy">{pod}</span>
          <span className="deadlines-prodam">{x.prodam}</span>
          {slib && <span className="deadlines-slibeno">Promised, {data().zbyva(slib.termin)}</span>}
        </span>
        <span className="deadlines-akce">
          <span className={`deadlines-chip ${st.trida || ""}`}>{st.text}</span>
          {slib && <span className="deadlines-zvednuto" aria-hidden="true"><span className="deadlines-hacek" /></span>}
        </span>
      </div>
    );
  };

  const slibPovinnost = (termin) => {
    if (!dialogX) return;
    const t = slibText(dialogX);
    data().zmen((d) => {
      const id = "s" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
      (d.sliby = d.sliby || []).push({ id, text: t, komu: null, termin, splneno: false });
      return id;
    });
    data().rekni && data().rekni(`Promised, ${data().zbyva(termin)}`);
    setDialogOpen(false);
  };

  const pridejUkol = () => {
    setDialogTyp("ukol");
    setUkolText("");
    setUkolPr(2);
    setDialogOpen(true);
  };

  const ulozUkol = () => {
    const t = String(ukolText || "").trim().slice(0, 200);
    if (!t) return;
    window.Etalon.ukoly.pridej(t, ukolPr, "", {});
    data().rekni && data().rekni("Task added");
    setDialogOpen(false);
  };

  const splnUkol = (id) => {
    window.Etalon.ukoly.spln(id);
  };

  const rozsahTlacitko = (hodnota, popisek) => (
    <button type="button" className={`deadlines-rozsah-btn ${rozsah === hodnota ? "on" : ""}`} data-rozsah={hodnota} onClick={() => setRozsah(hodnota)} aria-pressed={rozsah === hodnota} min-height={44}>{popisek}</button>
  );

  const radekDated = (u) => {
    const znacka = DL_DRUK[u.druh] || "deadline";
    const bok = u.den
      ? (<span className="deadlines-tm-bok"><span className="deadlines-neu-chip">{data().datumKratce(u.den)}</span><span className="deadlines-neu-chip">{data().zbyva(u.den)}</span></span>)
      : (<span className="deadlines-tm-bok"><span className="deadlines-neu-chip">no date</span></span>);
    const telo = (<span className="deadlines-tm-telo"><span className="deadlines-tm-nazev">{u.nadpis}</span><span className="deadlines-tm-pod">{u.pod || ""}</span></span>);
    if (u.druh === "ukol") {
      return (
        <div className="deadlines-tm-radek" key={u.id}>
          <span className="deadlines-tm-znacka"><span className={`deadlines-tm-tecka t-${u.druh}`} role="img" aria-label={znacka} /></span>
          {telo}{bok}
          <button className="deadlines-tm-ukon app-btn app-btn--outline" type="button" data-go="provoz" data-id={u.id} onClick={() => {
            const app = window.Etalon?.app;
            if (app && typeof app.jdi === "function") app.jdi("provoz", u.id);
          }}>Open</button>
          <button className="deadlines-tm-ukon app-btn app-btn--success" type="button" data-akce="splnUkol" data-id={u.id} onClick={(e) => { e.stopPropagation(); splnUkol(u.id); }}>Done</button>
        </div>
      );
    }
    const kam = u.druh === "smlouva" ? "provoz" : (u.kam || "zakazky");
    return (
      <button type="button" className="deadlines-tm-radek app-btn app-btn--ghost" key={u.id} data-go={kam} data-id={u.id} onClick={() => {
        const app = window.Etalon?.app;
        if (app && typeof app.jdi === "function") app.jdi(kam, u.id);
      }}>
        <span className="deadlines-tm-znacka"><span className={`deadlines-tm-tecka t-${u.druh}`} role="img" aria-label={znacka} /></span>
        {telo}{bok}
      </button>
    );
  };

  return (
    <VuiBox className="vision-react-surface deadlines-workspace" data-ui="deadlines-workspace" minWidth={0}>
      <header className="deadlines-header">
        <div>
          <p className="deadlines-eyebrow">Deadlines · obligations</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Deadlines</VuiTypography>
          <p className="deadlines-intro">Obligations you must keep, every dated deadline in one list, and tasks you create yourself.</p>
        </div>
        <div className="deadlines-horizon">
          <span>In force</span><strong>{s.plati}</strong>
          <span>{s.bezSlibu ? `${s.bezSlibu} without a promise` : "nothing without a promise"}</span>
        </div>
      </header>

      <div className="deadlines-statky">
        <div className="deadlines-statka"><span>This week</span><strong>{s.tydenPocet}</strong></div>
        <div className="deadlines-statka"><span>Promised</span><strong>{s.slibeno}</strong></div>
        <div className="deadlines-statka"><span>Later</span><strong>{s.daleko}</strong></div>
      </div>

      <div className="deadlines-seznam">
        {vse.map((x) => {
          const nadpis = predel(x);
          const prvniSkupina = vse.findIndex((y) => predel(y) === nadpis);
          return (
            <Fragment key={x.kdy}>
              {prvniSkupina === vse.indexOf(x) && <div className="deadlines-skupina">{nadpis}</div>}
              {radekPovinnosti(x)}
            </Fragment>
          );
        })}
      </div>

      <section className="deadlines-dated">
        <div className="deadlines-dated-hlava">
          <VuiTypography variant="caption" color="textSecondary" fontWeight="bold" textTransform="uppercase">Dated deadlines</VuiTypography>
          <div className="deadlines-rozsah">
            {rozsahTlacitko("vse", "All")}
            {rozsahTlacitko("poSplatnosti", "Overdue")}
            {rozsahTlacitko("dnes", "Today")}
            {rozsahTlacitko("dalsi", "Next 7 days")}
            {rozsahTlacitko("pozdeji", "Later")}
            {rozsahTlacitko("bezData", "Without date")}
          </div>
        </div>
        <div className="deadlines-dated-seznam">
          {skupinyA.map((par) => {
            const radky = par[0] === "bezData" ? dlBezData() : (kos[par[0]] || []);
            return (
              <Fragment key={par[0]}>
                <div className="deadlines-dated-skupina">{par[1]}</div>
                {radky.map(radekDated)}
              </Fragment>
            );
          })}
          {!skupinyA.length && (
            <div className="deadlines-dated-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, py: 2 }}>
              <AppIcon name="calendar" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
              <VuiTypography variant="button" color="text" fontWeight="medium">Nothing here</VuiTypography>
              <VuiTypography variant="caption" color="textSecondary">Widen the range to see more.</VuiTypography>
            </div>
          )}
        </div>
        <Button variant="outlined" color="info" size="medium" startIcon={<>+</>} onClick={pridejUkol} sx={{ minHeight: 44, mt: 2, ml: "auto", display: "block" }}>
          New task
        </Button>
      </section>

      {dialogOpen && (
        <Sheet
          otevreny={dialogOpen}
          nadpis={dialogTyp === "slib" ? "Promise" : "Task"}
          naZavrit={() => setDialogOpen(false)}
        >
          {dialogTyp === "slib" ? (
            <>
              <VuiTypography variant="body2" color="white">{dialogX ? dialogX.co : ""}</VuiTypography>
              <VuiTypography variant="caption" color="textSecondary">When do you want to be reminded?</VuiTypography>
              <div className="app-sheet-akce">
                <Button onClick={() => setDialogOpen(false)}>Not now</Button>
                <Button variant="contained" color="info" onClick={() => slibPovinnost(data().posun(data().dnes(), 7))}>Within a week</Button>
                <Button variant="contained" color="info" onClick={() => slibPovinnost(data().posun(data().dnes(), 30))}>Within a month</Button>
              </div>
            </>
          ) : (
            <>
              <TextField autoFocus label="What needs doing" fullWidth margin="dense" value={ukolText} onChange={(e) => setUkolText(e.target.value)} />
              <Select label="Priority" fullWidth margin="dense" value={String(ukolPr)} onChange={(e) => setUkolPr(Number(e.target.value))}>
                <MenuItem value="1">Today · do it first</MenuItem>
                <MenuItem value="2">This week · do it soon</MenuItem>
                <MenuItem value="3">Someday · no rush</MenuItem>
              </Select>
              <div className="app-sheet-akce">
                <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
                <Button variant="contained" color="info" disabled={!ukolText.trim()} onClick={ulozUkol}>Add</Button>
              </div>
            </>
          )}
        </Sheet>
      )}
    </VuiBox>
  );
}
