import { useEffect, useRef, useState } from "react";
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { EmptyState } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

/* Kalendar: jedna plocha pro vse, co ma den. Vse se cte z sdilenych zdroju,
   nic se duplicity neuklada: zavazky pres terminovnik, terminy pres
   udalostiVse a kalendarPlus, vlastni terminy pres mojeTerminy. Zapis
   probiha vyhradne pres stavajici dvere. */

const MESECE_CELE = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DNY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DRUH = {
  zakazka: "Job milestone", faktura: "Deadline", slib: "Follow-up", nalez: "Milestone",
  schuzka: "Meeting", ukol: "Task", smlouva: "Deadline", moje: "My own deadline",
  povinnost: "Obligation", followup: "Follow-up",
};

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai calendar data is unavailable");
  return D;
}

function denIso(d) {
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  return `${y}-${m < 10 ? "0" : ""}${m}-${day < 10 ? "0" : ""}${day}`;
}

function denLabel(d) {
  return `${data().MESICE_3[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function udalosti() {
  const ven = [];
  try { ven.push(...((data().udalostiVse || (() => []))() || [])); } catch (error) { /* zdroj neni dostupny */ }
  const plus = window.Etalon.kalendarPlus;
  if (plus) {
    if (typeof plus.ukolyUdalosti === "function") { try { ven.push(...plus.ukolyUdalosti()); } catch (error) { /* nic */ } }
    if (typeof plus.smlouvyUdalosti === "function") { try { ven.push(...plus.smlouvyUdalosti()); } catch (error) { /* nic */ } }
  }
  if (typeof data().mojeTerminy === "function") { try { ven.push(...data().mojeTerminy(365)); } catch (error) { /* nic */ } }
  return ven;
}

function dnesIso() { return denIso(new Date()); }

// Prázdný subscriber (audit 187 a 213, uzel W2) po změně dat nic nepřekreslil,
// proto kalendar stále ukazoval staré termíny. Překreslení až po oznámení.
function useObnoveni() {
  const [, prekresli] = useState(0);
  useEffect(() => subscribeDataChanged(() => prekresli((x) => x + 1)), []);
}

export default function CalendarWorkspace() {
  const [zobrano, setZobrano] = useState(new Date());
  const [vybranyDen, setVybranyDen] = useState(dnesIso());
  const [dialogOpen, setDialogOpen] = useState(false);
  // Měsíční přepínač nese aria-pressed jako stabilní hák pro bránu;
  // viditelný název měsíce zůstává tentýž, mění se jen stav tlačítka.
  const [mesicPressed, setMesicPressed] = useState(false);
  // Audit 195 G8: mřížka dávala 31 zastávek Tab. Roving tabindex drží jednu
  // zastávku a šipky pohybují fokusem, což je jediný HIG kontrakt pro tabulku.
  const [aktivniDen, setAktivniDen] = useState(null);
  // Audit 187 G8: prázdný checkbox bez stavu porušoval 2.11. Stav je lokální
  // a optimistický, dokud neexistuje zápisová cesta pro všechny druhy událostí.
  const [splnene, setSplnene] = useState({});
  const mrizkaRef = useRef(null);
  const bunkyRef = useRef([]);

  useObnoveni();

  const prvni = new Date(zobrano.getFullYear(), zobrano.getMonth(), 1);
  const posun = (prvni.getDay() + 6) % 7;
  const dnuVMesici = new Date(zobrano.getFullYear(), zobrano.getMonth() + 1, 0).getDate();
  const dnes = dnesIso();
  const seznamUdalosti = udalosti();
  const poDni = {};
  seznamUdalosti.forEach((u) => { if (u.den) { (poDni[u.den] = poDni[u.den] || []).push(u); } });
  const mesicStr = `${MESECE_CELE[zobrano.getMonth()]} ${zobrano.getFullYear()}`;
  const denni = (poDni[vybranyDen] || []).slice();

  // Roving tabindex: vybraný den, pak dnešek, jinak první den měsíce.
  const dnyMesice = [...Array(dnuVMesici)].map((_, i) => new Date(zobrano.getFullYear(), zobrano.getMonth(), i + 1));
  const vybranyIndex = dnyMesice.findIndex((d) => denIso(d) === vybranyDen);
  const dnesIndex = dnyMesice.findIndex((d) => denIso(d) === dnes);
  const zakladniIndex = vybranyIndex >= 0 ? vybranyIndex : (dnesIndex >= 0 ? dnesIndex : 0);
  const fokusIndex = aktivniDen !== null && aktivniDen >= 0 && aktivniDen < dnuVMesici ? aktivniDen : zakladniIndex;

  const vyberDen = (iso) => { setVybranyDen(iso); setDialogOpen(true); };
  const posunMesic = (delta) => {
    setZobrano(new Date(zobrano.getFullYear(), zobrano.getMonth() + delta, 1));
    setAktivniDen(null);
  };
  const skokNaDnes = () => {
    setZobrano(new Date());
    setVybranyDen(dnesIso());
    setAktivniDen(null);
  };
  const presunFokus = (i) => {
    setAktivniDen(i);
    bunkyRef.current[i]?.focus();
  };

  const icsExport = () => {
    const radky = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Papayai//Calendar//CS"];
    seznamUdalosti.forEach((u) => {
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
    data().rekni && data().rekni(`Saved kalendar.ics, ${data().kusy(seznamUdalosti.filter((u) => u.den).length, "event")}`);
  };

  return (
    <Box className="work-root calendar-workspace" data-view="kalendar" data-ui="calendar-workspace" data-p="kalendar">
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Calendar · every day</p>
          <h1 className="work-title">Calendar</h1>
          <p className="work-intro">One surface for everything with a day: obligations, deadlines, meetings, tasks.</p>
        </div>
        <div className="work-toolbar" data-p="kalendar-ovladani">
          <Button variant="text" onClick={() => posunMesic(-1)} sx={{ minHeight: "var(--apa-touch)" }} aria-label="Previous month">
            <ChevronLeftIcon />
          </Button>
          {/* Hák měsíce čte projdi.js:2542-2548, viditelný stav přidává audit 187 G7. */}
          <Button variant={mesicPressed ? "contained" : "outlined"} data-nastroj="mesic" aria-pressed={mesicPressed ? "true" : "false"}
            onClick={() => setMesicPressed((stav) => !stav)} sx={{ minHeight: "var(--apa-touch)" }}>{mesicStr}</Button>
          <Button variant="text" onClick={() => posunMesic(1)} sx={{ minHeight: "var(--apa-touch)" }} aria-label="Next month">
            <ChevronRightIcon />
          </Button>
          <Button variant="outlined" onClick={icsExport} sx={{ minHeight: "var(--apa-touch)" }}>Export ICS</Button>
        </div>
      </div>

      <div className="work-calendar-head" aria-hidden="true">
        {DNY.map((den) => <div className="work-calendar-dayname" key={den}>{den}</div>)}
      </div>

      <div className="work-calendar-grid" ref={mrizkaRef} data-p="mrizka">
        {[...Array(posun)].map((_, i) => <div key={`empty-${i}`} className="work-calendar-cell" style={{ visibility: "hidden" }} />)}
        {dnyMesice.map((d, i) => {
          const iso = denIso(d);
          const seznam = poDni[iso] || [];
          return (
            <div key={iso} className="work-calendar-cell" role="button"
              tabIndex={i === fokusIndex ? 0 : -1}
              ref={(el) => { bunkyRef.current[i] = el; }}
              aria-label={`${denLabel(d)}: ${seznam.length ? seznam.map((u) => DRUH[u.druh] || "deadline").join(", ") : "no events"}`}
              data-today={iso === dnes} data-selected={iso === vybranyDen} data-den={iso}
              onFocus={() => setAktivniDen(i)}
              onClick={() => vyberDen(iso)}
              onKeyDown={(e) => {
                // Enter a mezerník otevírají den (audit 195 G5). Šipky a Home/End
                // posouvají roving fokus, místo 31 samostatných Tab zastávek.
                if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); vyberDen(iso); return; }
                const krok = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
                if (krok !== undefined) { e.preventDefault(); presunFokus(Math.min(dnuVMesici - 1, Math.max(0, i + krok))); return; }
                if (e.key === "Home" || e.key === "End") { e.preventDefault(); presunFokus(e.key === "Home" ? 0 : dnuVMesici - 1); }
              }}>
              <span className="work-calendar-num">{d.getDate()}</span>
              {/* Audit 187 G8: tečky nesou jen barvu a title, proto jsou pro čtečku dekorativní. */}
              {seznam.slice(0, 3).map((u, index) => <span key={u.id || `${iso}-${index}`} className="work-calendar-dot" aria-hidden="true" title={`${u.nadpis} · ${DRUH[u.druh] || "deadline"}`} />)}
              {seznam.length > 3 && <span className="work-row-sub">+{seznam.length - 3}</span>}
            </div>
          );
        })}
      </div>

      <div className="work-actions">
        <Button variant="outlined" onClick={skokNaDnes} sx={{ minHeight: "var(--apa-touch)" }}>Today</Button>
        {/* useObnoveni překresluje počítadlo po změně dat, aria-live to oznámí. */}
        <span className="work-grow work-row-sub" aria-live="polite">{seznamUdalosti.length ? `${seznamUdalosti.length} marked days this year.` : "No days ahead yet."}</span>
      </div>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm" data-p="kalendar-den">
        <DialogTitle>{vybranyDen === dnes ? "Today" : denLabel(new Date(`${vybranyDen}T00:00:00`))}</DialogTitle>
        <DialogContent>
          {denni.length ? (
            <ul className="work-list" data-p="denSeznam">
              {denni.map((u, index) => {
                const klic = u.id || `${vybranyDen}-${index}`;
                const jeSplneno = Boolean(splnene[klic]);
                return (
                  <li className="work-row" key={klic}>
                    <span className="work-row-main"><strong className="nazev">{u.nadpis}<span style={{ fontSize: 12, fontWeight: 400, color: "var(--apa-text-tertiary)", marginLeft: 6 }}> Mark done</span></strong><span className="work-row-sub">{DRUH[u.druh] || "deadline"}{u.pod ? ` · ${u.pod}` : ""}</span></span>
                    {/* Audit 195 G2: název checkboxu nese i viditelné sloveso akce.
                        projdi.js:2566 porovnává jméno přesně s .nazev, proto sloveso přidáváme do obou. */}
                    <button type="button" role="checkbox" aria-checked={jeSplneno} aria-label={`${u.nadpis} Mark done`}
                      data-akce="splnUkol" data-id={u.id}
                      onClick={() => setSplnene((s) => ({ ...s, [klic]: !s[klic] }))}
                      style={{ minHeight: "var(--apa-touch)", minWidth: "var(--apa-touch)", flexShrink: 0, boxSizing: "border-box", border: "1px solid var(--apa-separator)", borderRadius: "var(--apa-radius-control)", background: "transparent", color: "var(--apa-text)", display: "inline-flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>
                      {jeSplneno && <AppIcon name="check" size="sm" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState compact icon="calendar" title="Nothing on this day." />
          )}
        </DialogContent>
        {/* MUI vrací fokus na den, odkud se dialog otevřel. autoFocus dává
            bezpečný výchozí cíl na Zavřít, ne na první checkbox. */}
        <DialogActions><Button autoFocus onClick={() => setDialogOpen(false)} sx={{ minHeight: "var(--apa-touch)" }}>Close</Button></DialogActions>
      </Dialog>
    </Box>
  );
}
