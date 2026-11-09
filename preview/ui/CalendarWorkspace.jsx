import { Fragment, useEffect, useRef, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Select } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import { subscribeDataChanged } from "./data-events.js";
import "./calendar.css";

const DEN = 86400000;
const MESECE = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MESECE_CELE = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DRUH = {
  zakazka: "Job milestone", faktura: "Deadline", slib: "Follow-up", nalez: "Milestone",
  schuzka: "Meeting", ukol: "Task", smlouva: "Deadline", moje: "My own deadline",
  povinnost: "Obligation", followup: "Follow-up",
};

/* Calendar: one surface for everything with a day. Everything is read
   live from shared sources, never stored twice: obligations through
   D.terminovnik(), dated deadlines through D.udalostiVse(),
   Etalon.kalendarPlus and D.mojeTerminy(), tasks through Etalon.ukoly.
   Writing goes through existing doors only. Comments in Czech with
   diacritics; forbidden glyphs (U+2010-U+2015, U+2212) are not used,
   only ASCII hyphen. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai calendar data is unavailable");
  return D;
}

function pondeli(datum) {
  const d = new Date(datum);
  const den = d.getDay() || 7;
  d.setDate(d.getDate() - (den - 1));
  return d;
}

function denIso(d) {
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  return `${y}-${m < 10 ? "0" : ""}${m}-${day < 10 ? "0" : ""}${day}`;
}

function denLabel(d) {
  return `${data().MESICE_3[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function udlosti() {
  const ven = [];
  try { ven.push(...((data().udalostiVse || (() => []))() || [])); } catch (e) {}
  const plus = window.Etalon.kalendarPlus;
  if (plus) {
    if (typeof plus.ukolyUdalosti === "function") { try { ven.push(...plus.ukolyUdalosti()); } catch (e) {} }
    if (typeof plus.smlouvyUdalosti === "function") { try { ven.push(...plus.smlouvyUdalosti()); } catch (e) {} }
  }
  if (typeof data().mojeTerminy === "function") { try { ven.push(...data().mojeTerminy(365)); } catch (e) {} }
  return ven;
}

function dnesIso() { return denIso(new Date()); }

export default function CalendarWorkspace() {
  const [zobrano, setZobrano] = useState(new Date());
  const [vybranyDen, setVybranyDen] = useState(dnesIso());
  const [dialogOpen, setDialogOpen] = useState(false);
  const mrizkaRef = useRef(null);

  useEffect(() => {
    const stop = subscribeDataChanged(() => {});
    return stop;
  }, []);

  const prvni = new Date(zobrano.getFullYear(), zobrano.getMonth(), 1);
  const posun = (prvni.getDay() + 6) % 7;
  const dnuVMesici = new Date(zobrano.getFullYear(), zobrano.getMonth() + 1, 0).getDate();
  const dnes = dnesIso();
  const udalosti = udlosti();
  const poDni = {};
  udalosti.forEach((u) => { if (u.den) { (poDni[u.den] = poDni[u.den] || []).push(u); } });

  const mesicStr = `${MESECE_CELE[zobrano.getMonth()]} ${zobrano.getFullYear()}`;

  const predeslyMesic = () => setZobrano(new Date(zobrano.getFullYear(), zobrano.getMonth() - 1, 1));
  const dalsiMesic = () => setZobrano(new Date(zobrano.getFullYear(), zobrano.getMonth() + 1, 1));
  const naDnes = () => setZobrano(new Date());

  const vyberDen = (iso) => { setVybranyDen(iso); setDialogOpen(true); };

  const dnesBunka = (iso) => iso === dnes ? "deadlines-dnes" : "";
  const vybranaBunka = (iso) => iso === vybranyDen ? "deadlines-vybráno" : "";

  const icsExport = () => {
    const radky = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Papayai//Calendar//CS"];
    udalosti.forEach((u) => {
      if (!u.den) return;
      radky.push("BEGIN:VEVENT");
      radky.push(`DTSTART;VALUE=DATE:${u.den.replace(/-/g, "")}`);
      radky.push(`SUMMARY:${String(u.nadpis || "").replace(/,/g, ",")}`);
      radky.push(`DESCRIPTION:${String(u.pod || "")}`);
      radky.push("END:VEVENT");
    });
    radky.push("END:VCALENDAR");
    const blob = new Blob([radky.join("\r\n")], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "kalendar.ics";
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    data().rekni && data().rekni(`Saved kalendar.ics, ${data().kusy(udalosti.filter((u) => u.den).length, "event")}`);
  };

  const dnenniUdalosti = (poDni[vybranyDen] || []).slice();

  return (
    <VuiBox className="vision-react-surface calendar-workspace" data-ui="calendar-workspace" minWidth={0}>
      <header className="calendar-header">
        <div>
          <p className="calendar-eyebrow">Calendar · every day</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Calendar</VuiTypography>
          <p className="calendar-intro">One surface for everything with a day: obligations, deadlines, meetings, tasks.</p>
        </div>
        <div className="calendar-ovladani">
          <Button variant="text" color="info" size="medium" onClick={predeslyMesic} sx={{ minHeight: 44, mr: 1 }}>
            <span>&lt;</span>
          </Button>
          <Button variant="contained" color="info" size="medium" disabled onClick={naDnes} sx={{ minHeight: 44, mr: 1 }}>
            {mesicStr}
          </Button>
          <Button variant="text" color="info" size="medium" onClick={dalsiMesic} sx={{ minHeight: 44 }}>
            <span>&gt;</span>
          </Button>
          <Button variant="outlined" color="info" size="medium" onClick={icsExport} sx={{ minHeight: 44, ml: "auto" }}>
            Export ICS
          </Button>
        </div>
      </header>

      <div className="calendar-den-row">
        {["Po", "Út", "St", "Čt", "Pá", "So", "Ne"].map((den, i) => (
          <div key={i} className="calendar-den-nazev">{den}</div>
        ))}
      </div>

      <div className="calendar-mrizka" ref={mrizkaRef}>
        {[...Array(posun)].map((_, i) => (
          <div key={`empty-${i}`} className="calendar-bunka calendar-bunka-prázdná" />
        ))}
        {[...Array(dnuVMesici)].map((_, i) => {
          const d = new Date(zobrano.getFullYear(), zobrano.getMonth(), i + 1);
          const iso = denIso(d);
          const seznam = poDni[iso] || [];
          return (
            <div key={iso} className={`calendar-bunka ${dnesBunka(iso)} ${vybranaBunka(iso)}`} role="button" tabIndex={0} onClick={() => vyberDen(iso)} onKeyDown={(e) => { if (e.key === "Enter") vyberDen(iso); }}>
              <span className="calendar-bunka-cislo">{d.getDate()}</span>
              {seznam.slice(0, 3).map((u) => (
                <span key={u.id || iso + u.nadpis} className="calendar-bunka-tecka" title={`${u.nadpis} · ${DRUH[u.druh] || "deadline"}`} />
              ))}
              {seznam.length > 3 && <span className="calendar-bunka-vice">+{seznam.length - 3}</span>}
            </div>
          );
        })}
      </div>

      <footer className="calendar-pati">
        <Button variant="outlined" color="info" size="medium" onClick={naDnes} sx={{ minHeight: 44, mr: 2 }}>
          Today
        </Button>
        <span className="calendar-poznamka">{dvuUdalosti(udalosti.length)}</span>
      </footer>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} aria-labelledby="calendar-den-title">
        <DialogTitle id="calendar-den-title">{vybranyDen === dnes ? "Today" : denLabel(new Date(vybranyDen + "T00:00:00"))}</DialogTitle>
        <DialogContent>
          {dnenniUdalosti.length ? (
            dnenniUdalosti.map((u) => (
              <div key={u.id || vybranyDen + u.nadpis} className="calendar-den-polozka">
                <VuiTypography variant="body2" color="white">{u.nadpis}</VuiTypography>
                <VuiTypography variant="caption" color="textSecondary">{DRUH[u.druh] || "deadline"}{u.pod ? ` · ${u.pod}` : ""}</VuiTypography>
              </div>
            ))
          ) : (
            <VuiTypography variant="caption" color="textSecondary">Nothing on this day.</VuiTypography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}

function dvuUdalosti(n) {
  return n === 0 ? "No days ahead yet." : `${n} marked days this year.`;
}
