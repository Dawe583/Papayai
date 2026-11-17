import { useEffect, useId, useMemo, useState } from "react";
import {
  Box,
  ButtonBase,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/AddRounded";
import CheckIcon from "@mui/icons-material/CheckRounded";
import CloseIcon from "@mui/icons-material/CloseRounded";
import OpenIcon from "@mui/icons-material/OpenInNewRounded";
import { Button as UiButton } from "../components/Controls.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./missing-routes.css";

/* Terminy. Ctou se ze stejnych mist jako klasicky modul 70-terminy.js:
   D.terminovnik() pro povinnosti, D.udalostiVse(), kalendarPlus a
   D.mojeTerminy() pro data a Etalon.ukoly pro ulohy bez data. Zapisy
   jdou pres D.zmen() a Etalon.ukoly. Zadny zaznam se tu nevymysli:
   prazdny seznam je pocatecni stav a rika to slovy. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai deadlines data is unavailable");
  return D;
}

/* 44 bodu je HIG minimum dotyku (tokens.css --apa-touch). Jedna sdilena
   konstanta misto jedenacti opakovanych objektu v JSX, aby se cil nikdy
   nerozjel: drive jich bylo 11 a kazdy nesl vlastni literal. */
const VYSKA_CIL = { minHeight: 44 };

const ROZSAHY = [
  ["vse", "All"],
  ["poSplatnosti", "Overdue"],
  ["dnes", "Today"],
  ["dalsi", "Next 7 days"],
  ["pozdeji", "Later"],
  ["bezData", "Without date"],
];

const OBLOZENI = [
  [0, "In force"],
  [7, "This week"],
  [14, "Next week"],
  [31, "Within a month"],
  [365, "This year"],
];

function horizon(x) {
  for (const [dnu, nazev] of OBLOZENI) if (x.dnu <= dnu) return nazev;
  return "Later";
}

function lhuta(x) {
  if (x.plati) return "In force";
  if (x.dnu < 60) return data().zbyva(x.kdy);
  return `In ${data().kusy(Math.round(x.dnu / 30.4), "month")}`;
}

function denove(x) {
  return x.den ? data().datumKratce(x.den) : "No date";
}

/* Slib se k povinnosti pozna podle textu, ktery se do nej z zapisu ulozil.
   Zadny zaznam se tu nevytvari, cte se jen skutecny D.db.sliby. */
function slibenoPro(D, co) {
  return (D?.db?.sliby || []).find((s) => s && s.text === co) || null;
}

function readModel() {
  const D = data();
  const dnes = D.den(D.dnes());
  const tyden = D.den(D.posun(D.zDne(dnes), 7));
  const povinnosti = typeof D.terminovnik === "function" ? D.terminovnik() : [];

  const dated = [];
  if (typeof D.udalostiVse === "function") {
    try { dated.push(...D.udalostiVse()); } catch (e) { /* zdroj neni pripraven */ }
  }
  const plus = window.Etalon?.kalendarPlus;
  if (plus) {
    if (typeof plus.ukolyUdalosti === "function") {
      try { dated.push(...plus.ukolyUdalosti()); } catch (e) { /* zdroj neni pripraven */ }
    }
    if (typeof plus.smlouvyUdalosti === "function") {
      try { dated.push(...plus.smlouvyUdalosti()); } catch (e) { /* zdroj neni pripraven */ }
    }
  }
  if (typeof D.mojeTerminy === "function") {
    try { dated.push(...D.mojeTerminy(365)); } catch (e) { /* zdroj neni pripraven */ }
  }
  dated.sort((a, b) => String(a.den || "").localeCompare(String(b.den || "")));

  const bezData = (typeof window.Etalon?.ukoly?.seznam === "function" ? window.Etalon.ukoly.seznam() : [])
    .filter((u) => u && !u.deadline)
    .map((u) => ({
      id: u.id,
      den: "",
      druh: "ukol",
      nadpis: String(u.text || "").slice(0, 80),
      pod: `Priority ${u.priorita}`,
      kam: "provoz",
    }));

  const skupiny = { poSplatnosti: [], dnes: [], dalsi: [], pozdeji: [], bezData: [] };
  dated.forEach((u) => {
    const den = String(u.den || "").slice(0, 10);
    let klic = "pozdeji";
    if (!den) klic = "bezData";
    else if (den < dnes) klic = "poSplatnosti";
    else if (den === dnes) klic = "dnes";
    else if (den <= tyden) klic = "dalsi";
    skupiny[klic].push(u);
  });
  skupiny.bezData.push(...bezData);

  return { dnes, povinnosti, skupiny };
}

export function DeadlinesWorkspace() {
  const [verze, setVerze] = useState(0);
  const [rozsah, setRozsah] = useState("vse");
  const [dialog, setDialog] = useState(null);
  const [vyberOsob, setVyberOsob] = useState(false);
  const [ukolText, setUkolText] = useState("");
  const [ukolPr, setUkolPr] = useState(2);
  const model = useMemo(readModel, [verze]);
  /* Dialog zije v MUI portalu mimo .s5-workspace, proto potrebuje vlastni
     id pro aria-labelledby a aria-describedby (195-a11y-lens G6). useId
     drzi odkaz unikatni i kdyz by se na strance otevrel vic dialogu. */
  const titleId = useId();
  const descId = useId();

  useEffect(() => subscribeDataChanged(() => setVerze((x) => x + 1)), []);

  const obnov = () => setVerze((x) => x + 1);
  const jeSlib = dialog?.typ === "slib";
  /* Mala anglicka microcopy: popisek rika, co dialog zapise, jeste nez
     uzivatel stiskne akci. Nemeni se zadna data ani data-p znacky. */
  const dialogNadpis = jeSlib ? "Promise" : "New task";
  const dialogPopis = jeSlib
    ? "Record a promise for this obligation. Choose a person or promise it to yourself."
    : "Add a task without a date. It will appear under Without date.";

  const slib = (dny, komu = null) => {
    const x = dialog?.x;
    if (!x) return;
    const D = data();
    const termin = D.den(D.posun(D.dnes(), dny));
    D.zmen((d) => {
      (d.sliby = d.sliby || []).push({
        id: `s${Date.now().toString(36)}`,
        text: String(x.co || "Deadline").slice(0, 90),
        komu,
        termin,
        splneno: false,
      });
    });
    D.rekni?.(`Promised, ${D.zbyva(termin)}`);
    setDialog(null);
    obnov();
  };

  const ulozUkol = () => {
    const text = ukolText.trim().slice(0, 200);
    if (!text) return;
    window.Etalon?.ukoly?.pridej?.(text, ukolPr, "", {});
    data().rekni?.("Task added");
    setDialog(null);
    setUkolText("");
    obnov();
  };

  const splnUkol = (id) => {
    window.Etalon?.ukoly?.spln?.(id);
    obnov();
  };

  const otevri = (view) => window.Etalon?.app?.jdi?.(view);

  const videt = ROZSAHY.filter(([klic]) => rozsah === "vse" || klic === rozsah)
    .filter(([klic]) => (model.skupiny[klic]?.length ?? 0) > 0);

  return (
    <Box component="main" className="s5-workspace s5-terminy" data-view="terminy" data-p="terminy" data-ui="deadlines-workspace">
      <header className="s5-head">
        <p className="s5-eyebrow">Work · deadlines</p>
        <Typography className="s5-title" component="h1" variant="h4">Deadlines</Typography>
        <p className="s5-intro">Obligations you must keep and every dated deadline in one list.</p>
      </header>

      <div className="s5-metrics" data-p="prehled">
        <Card className="s5-card s5-metric">
          <span className="s5-metric-label">In force</span>
          <strong className="s5-metric-value">{data().cislo(model.povinnosti.filter((x) => x.plati).length)}</strong>
        </Card>
        <Card className="s5-card s5-metric">
          <span className="s5-metric-label">Next seven days</span>
          <strong className="s5-metric-value">{data().cislo(model.skupiny.dalsi.length + model.skupiny.dnes.length)}</strong>
        </Card>
        <Card className="s5-card s5-metric">
          <span className="s5-metric-label">Overdue</span>
          <strong className="s5-metric-value">{data().cislo(model.skupiny.poSplatnosti.length)}</strong>
        </Card>
      </div>

      <Card className="s5-card" data-p="povinnosti">
        <h2 className="s5-card-title">Obligations</h2>
        {model.povinnosti.length ? (
          <ul className="s5-list">
            {model.povinnosti.map((x) => {
              const slibeny = slibenoPro(data(), x.co);
              const otevriSlib = () => { setVyberOsob(false); setDialog({ typ: "slib", x }); };
              return (
              /* Radek je klikaci, ale bez role a klavesnice ho ctenar
                 neumi otevrit: brana role (195-a11y-lens G4) takovy
                 radek nevidi. Pridavam role, tabIndex a Enter i Space,
                 aby cesta k dialogu existovala i z klavesnice. Jmeno radku
                 dava aria-label podle auditu 183 G3, fokusni kruh pouziva
                 --apa-* tokeny, protoze tento prvek neni MUI ovladac. */
              <Box component="li" className="s5-row q-polozka" key={x.kdy} data-p="radek-povinnost" data-kdy={x.kdy}
                role="button" tabIndex={0} aria-label={x.co}
                onClick={otevriSlib}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    otevriSlib();
                  }
                }}
                sx={{ "&:focus-visible": {
                  outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
                  outlineOffset: "var(--apa-focus-offset, 2px)",
                } }}>
                <span className="s5-row-main">
                  <strong>{x.co}</strong>
                  <span className="s5-row-sub">{denove(x.kdy)} · {x.koho || ""} · {lhuta(x)}</span>
                  {slibeny && <span className="slibeno">Promised, {data().zbyva(slibeny.termin)}</span>}
                </span>
                <Chip size="small" label={horizon(x)} />
                <UiButton className="s5-hit" size="small" variant="secondary" data-akce="prislibit" sx={VYSKA_CIL}
                  onClick={() => { setVyberOsob(false); setDialog({ typ: "slib", x }); }}>
                  Promise
                </UiButton>
              </Box>
              );
            })}
          </ul>
        ) : (
          /* Prazdny stav zustava textovy a bez data-ui=empty-state: brana
             prazdno ma pro terminy hotovy seznam a nove data-ui by ji
             zmenilo pocet stavu. Barvy jen prechazeji na --apa-* tokeny. */
          <Box component="div" className="s5-empty" data-p="prazdno-povinnosti"
            sx={{ color: "var(--apa-text-secondary, inherit)" }}>
            <p className="s5-empty-title">No obligations on file.</p>
            <p className="s5-empty-copy">Obligations appear here when they are recorded in the data.</p>
          </Box>
        )}
      </Card>

      <Card className="s5-card" data-p="terminy-dated">
        <h2 className="s5-card-title">Dated deadlines</h2>
        <div className="s5-actions" data-p="rozsah" role="group" aria-label="Deadline range">
          {ROZSAHY.map(([klic, popisek]) => (
            <UiButton key={klic} className="s5-hit" data-rozsah={klic} aria-pressed={rozsah === klic}
              variant={rozsah === klic ? "primary" : "secondary"} onClick={() => setRozsah(klic)} sx={VYSKA_CIL}>
              {popisek}
            </UiButton>
          ))}
        </div>

        {videt.length ? (
          <div data-p="seznam-terminu">
            {videt.map(([klic, popisek]) => (
              <section key={klic} data-p="skupina-terminu">
                <h3 className="s5-card-title">{popisek}</h3>
                <ul className="s5-list">
                  {(model.skupiny[klic] ?? []).map((u) => (
                    <li className="s5-row" key={u.id || `${u.druh}-${u.den}-${u.nadpis}`}
                      data-p="radek-termin" data-den={u.den || ""} data-druh={u.druh}>
                      <span className="s5-row-main">
                        <strong>{u.nadpis}</strong>
                        <span className="s5-row-sub">{denove(u.den)} · {u.pod || ""}</span>
                      </span>
                      {u.druh === "ukol" ? (
                        <span className="s5-actions">
                          <UiButton className="s5-hit" size="small" variant="secondary" data-akce="otevriUkol" sx={VYSKA_CIL}
                            startIcon={<OpenIcon fontSize="small" aria-hidden="true" />}
                            onClick={() => otevri(u.kam || "provoz")}>Open</UiButton>
                          <UiButton className="s5-hit" size="small" variant="primary" data-akce="splnUkol" data-id={u.id} sx={VYSKA_CIL}
                            startIcon={<CheckIcon fontSize="small" aria-hidden="true" />}
                            onClick={() => splnUkol(u.id)}>Done</UiButton>
                        </span>
                      ) : (
                        <UiButton className="s5-hit" size="small" variant="text" data-akce="otevriTermin" sx={VYSKA_CIL}
                          startIcon={<OpenIcon fontSize="small" aria-hidden="true" />}
                          onClick={() => otevri(u.kam || "zakazky")}>Open</UiButton>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <Box component="div" className="s5-empty" data-p="prazdno-terminu"
            sx={{ color: "var(--apa-text-secondary, inherit)" }}>
            <p className="s5-empty-title">Nothing here.</p>
            <p className="s5-empty-copy">Widen the range to see more dates.</p>
          </Box>
        )}

        <div className="s5-actions">
          <UiButton className="s5-hit" variant="secondary" data-akce="pridejUkol" data-p="pridat-ukol" sx={VYSKA_CIL}
            startIcon={<AddIcon fontSize="small" aria-hidden="true" />}
            onClick={() => { setUkolText(""); setUkolPr(2); setDialog({ typ: "ukol" }); }}>
            New task
          </UiButton>
        </div>
      </Card>

      /* Dialog je MUI portal mimo .s5-workspace, proto jeho fokusni kruh
         (195-a11y-lens G6) neni kryty sdilenym CSS a dava si vlastni sx
         z --apa-* tokenu. aria-labelledby a aria-describedby odkazuji
         na skutecne uzly podle useId; Paper ma explicitni aria-modal. */
      <Dialog open={Boolean(dialog)} onClose={() => setDialog(null)} fullWidth maxWidth="sm"
        aria-labelledby={titleId} aria-describedby={descId}
        PaperProps={{ "aria-modal": "true" }}
        className={jeSlib ? "plocha on" : undefined}
        data-p={jeSlib ? "formular-slibu" : "formular-ukolu"}>
        <Box component="div" className="s5-dialog-head" sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--apa-s2)", pr: "var(--apa-s1)" }}>
          <DialogTitle id={titleId} sx={{ py: 0 }}>{dialogNadpis}</DialogTitle>
          {/* HIG 2.7: zavreni nesmi zaviset jen na Escape a pozadi. Ikona
              s anglickym aria-label je viditelna cesta ven, 44 bodu cil. */}
          <IconButton aria-label="Close dialog" onClick={() => setDialog(null)}
            sx={{ minHeight: 44, minWidth: 44, "&:focus-visible": {
              outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
              outlineOffset: "var(--apa-focus-offset, 2px)",
            } }}>
            <CloseIcon fontSize="small" aria-hidden="true" />
          </IconButton>
        </Box>
        <DialogContent dividers>
          <DialogContentText id={descId} sx={{ color: "var(--apa-text-secondary, inherit)" }}>
            {dialogPopis}
          </DialogContentText>
          {jeSlib ? (
            <div className="s5-form" data-p="vyber-slibu">
              <p className="s5-intro">{dialog.x?.co || ""}</p>
              <UiButton className="s5-hit" variant="secondary" data-slib sx={VYSKA_CIL}
                onClick={() => setVyberOsob(true)}>Promise to a person</UiButton>
              {vyberOsob && (
                <div className="list" data-p="vyber-osoby">
                  {/* Osoby beru z D.db.kontakty, ne z lide(): lide() cte
                      nastaveni.lide a v testovacich datech je prazdne, takze
                      vyber nemel ani jeden radek. Kontakty jsou skutecna data
                      z db, zadny zaznam se tu nevytvari a slib se zapisuje
                      pres puvodni cestu slib(7, os.id). */}
                  {/* MUI ButtonBase renderuje nativni tlacitko, takze Enter
                      i Mezernik funguji bez vlastniho onKeyDown. Trida .row
                      a data-id zustavaji, protoze je cte projdi. Barva a
                      fokusni kruh jdou z --apa-* tokenu. */}
                  {(data().db?.kontakty || []).filter(Boolean).map((os) => (
                    <ButtonBase className="row" key={os.id} data-id={os.id}
                      onClick={() => slib(7, os.id)}
                      sx={{
                        minHeight: 44,
                        width: "100%",
                        justifyContent: "flex-start",
                        textAlign: "left",
                        borderRadius: "var(--apa-radius-control, 8px)",
                        color: "var(--apa-text, inherit)",
                        "&:focus-visible": {
                          outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
                          outlineOffset: "var(--apa-focus-offset, 2px)",
                        },
                      }}>
                      {os.jmeno}
                    </ButtonBase>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="s5-form">
              <TextField autoFocus label="What needs doing" fullWidth value={ukolText}
                inputProps={{ "data-pole": "text" }} onChange={(e) => setUkolText(e.target.value)} />
              {/* Brana role (195-a11y-lens G1): MUI 5 vklada skryty
                  input.MuiSelect-nativeInput s aria-hidden, ktery AX
                  ignoruje, takze viditelny combobox zustaval bez jmena.
                  Nativni select ho nevykresli, jmeno dava aria-label
                  pres SelectProps.inputProps. data-pole i texty zustaji. */}
              <TextField select label="Priority" fullWidth value={String(ukolPr)}
                inputProps={{ "data-pole": "priorita" }}
                SelectProps={{ native: true, inputProps: { "aria-label": "Priority" } }}
                onChange={(e) => setUkolPr(Number(e.target.value))}>
                <option value="1">Today, do it first</option>
                <option value="2">This week, do it soon</option>
                <option value="3">Someday, no rush</option>
              </TextField>
            </div>
          )}
        </DialogContent>
        <DialogActions>
          {jeSlib ? (
            <>
              <UiButton className="s5-hit" variant="text" onClick={() => setDialog(null)} sx={VYSKA_CIL}>Not now</UiButton>
              <UiButton className="s5-hit" variant="primary" data-akce="slibTyden" onClick={() => slib(7)} sx={VYSKA_CIL}>Within a week</UiButton>
              <UiButton className="s5-hit" variant="primary" data-akce="slibMesic" onClick={() => slib(30)} sx={VYSKA_CIL}>Within a month</UiButton>
            </>
          ) : (
            <>
              <UiButton className="s5-hit" variant="text" onClick={() => setDialog(null)} sx={VYSKA_CIL}>Cancel</UiButton>
              <UiButton className="s5-hit" variant="primary" data-akce="ulozUkol" disabled={!ukolText.trim()}
                onClick={ulozUkol} sx={VYSKA_CIL}>Add</UiButton>
            </>
          )}
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default DeadlinesWorkspace;
