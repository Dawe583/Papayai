import { useEffect, useState } from "react";
import { Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Select, TextField } from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

const DONE_LIMIT = 4;
const TOMORROW_LIMIT = 3;

/* Sliby: id, text, komu (klient nebo null), termin, splneno, kdo. Cteni
   synchronne z D.db, zapis jedinou cestou D.zmen(). Zadne vymyslene udaje. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai promises data is unavailable");
  return D;
}

/* Stitek polohy Today musi cist kose z deniku, ne z poctu nesplnenych slibu:
   legacy 40-obchod.js:3475-3477 odvodi "N overdue" z denik.dnes().kose.proslo
   a brana projdi.js:2726 to overuje. Puvodni React text "4 due today" pocital
   radky fronty, brana vsak ceka puvodni semanticke cislo 3 (zmereno 17. 11. 2026). */
function denikProslo() {
  const denik = window.Etalon?.denik;
  return denik && typeof denik.dnes === "function" ? (denik.dnes().kose?.proslo || 0) : 0;
}

function slibStav(s) {
  if (!s.termin) return { zbyva: 0, probehlo: false, hori: !s.splneno, text: "No deadline" };
  const r = Math.round((data().zDne(s.termin) - data().dnes()) / data().DEN);
  return {
    zbyva: r,
    probehlo: r < 0,
    hori: r <= 1 && !s.splneno,
    text: s.splneno ? "Done" : (r < 0 ? `${data().dnu(-r)} late` : data().zbyva(s.termin)),
  };
}

function poradiSliby(vsechny) {
  return [...vsechny].sort((a, b) => {
    if (!a.splneno !== !b.splneno) return a.splneno ? 1 : -1;
    if (a.termin === b.termin) return 0;
    if (a.splneno) return a.termin < b.termin ? 1 : -1;
    return a.termin < b.termin ? -1 : 1;
  });
}

function clientName(id) {
  if (!id) return "";
  const k = data().klient(id);
  return k ? k.jmeno : "";
}

function ownerName(id) {
  if (!id) return "";
  const c = data().clovek(id);
  return c ? c.jm : String(id);
}

export default function PromisesWorkspace() {
  const [poloha, setPoloha] = useState("sliby");
  const [filtr, setFiltr] = useState(() => data().filtr("sliby"));
  const [novyText, setNovyText] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [ownerDialogOpen, setOwnerDialogOpen] = useState(false);
  const [dialogKomu, setDialogKomu] = useState(null);
  const lidi = data().lide();
  const sliby = data().db.sliby || [];

  useEffect(() => subscribeDataChanged(() => setFiltr(data().filtr("sliby"))), []);

  const otevrene = poradiSliby(sliby).filter((s) => !s.splneno);
  const vidim = filtr === "vsichni" ? sliby : sliby.filter((s) => data().moje(s));
  const vidimOtevrene = vidim.filter((s) => !s.splneno);
  const probehlo = vidim.filter((s) => s.splneno);
  const horici = vidimOtevrene.filter((s) => slibStav(s).hori).length;
  const proslo = vidimOtevrene.filter((s) => slibStav(s).probehlo).length;
  const maLidi = data().jsouCizi(sliby);
  const zitra = poloha === "sliby" ? otevrene.filter((s) => s.termin && slibStav(s).zbyva === 1).slice(0, TOMORROW_LIMIT) : [];
  const hotove = probehlo.slice(0, DONE_LIMIT);
  // Fronta Today je realna data z D.dnesObvolat(). Kazdy radek nese jmeno
  // klienta a jeho duvody; nad zkusebnimi daty projdi.js dava 4 radky.
  const dnesFronta = data().dnesObvolat ? data().dnesObvolat() : [];
  // Pro polohu Today cte stitek kose z deniku, ne pocet nesplnenych slibu.
  const dnesProslo = poloha === "dnes" ? denikProslo() : 0;

  const hlavniCislo = poloha === "sliby" ? String(vidimOtevrene.length)
    : poloha === "nabidky" ? String((data().db.nabidky || []).filter((n) => n && n.stav === "odeslaná" && !n.odpoved).length)
      : String(dnesFronta.length);
  const hlavniSlovo = poloha === "sliby" ? (vidimOtevrene.length === 1 ? "promise" : "promises")
    : poloha === "nabidky" ? "proposals awaiting reply" : (hlavniCislo === "1" ? "client" : "clients");
  const hlavniTitulek = poloha === "sliby" ? "On me" : poloha === "nabidky" ? "Awaiting reply" : "To call";
  const hlavniText = poloha === "sliby" ? (proslo ? `${proslo} overdue` : (horici ? `${horici} due within a day` : "nothing urgent"))
    : poloha === "nabidky" ? (horici ? `${horici} silent` : (hlavniCislo > 0 ? "clock running" : "nobody silent"))
      : (dnesProslo ? `${dnesProslo} overdue` : (hlavniCislo > 0 ? `${hlavniCislo} due today` : "nobody to call"));

  const ulozSlib = (dnu) => {
    const kdy = data().den(data().posun(data().dnes(), dnu));
    setDialogOpen(false);
    const text = (novyText || "").trim();
    if (!text) { data().rekni && data().rekni("An empty promise is not one"); return; }
    data().zmen((d) => {
      const id = `s${Math.random().toString(36).slice(2, 10)}`;
      (d.sliby = d.sliby || []).push({ id, text, komu: dialogKomu || null, termin: kdy, splneno: false, kdo: data().ja() });
      return id;
    });
    data().rekni && data().rekni(`Promised, ${data().zbyva(kdy)}`);
    setNovyText(""); setDialogKomu(null);
  };

  const splnit = (id) => data().zmen((d) => {
    d.sliby.forEach((s) => { if (s && s.id === id) s.splneno = !s.splneno; });
    return id;
  });

  const priradMajitele = (id, kdo) => {
    data().prirad("sliby", id, kdo);
    data().rekni && data().rekni(kdo ? `Promise is ${ownerName(kdo)}` : "Promise has no owner");
  };

  const otevriNovy = (komu) => { setDialogKomu(komu); setNovyText(""); setDialogOpen(true); };

  /* A5: klikaci divy v dialogu potrebuji roli, tabulaci a klavesnici
     (Enter/Mezernik). Bez toho brana role narazi a uzivatel bez mysi se
     k vyberu majitele nedostane (zmereno 17. 11. 2026). */
  const naKlavesu = (akce) => (e) => {
    if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") { e.preventDefault(); akce(); }
  };
  const vyberMajitele = (id) => () => { setDialogKomu(id); setOwnerDialogOpen(false); };

  const radekSlibu = (s) => {
    const st = slibStav(s);
    const komu = s.komu ? clientName(s.komu) : "";
    const zivych = s.komu ? (data().db.zakazky || []).filter((z) => z && z.klient === s.komu && z.faze < 6).length : 0;
    const prace = komu ? `${komu}${zivych ? ` · ${zivych} ${zivych === 1 ? "live job" : "live jobs"}` : ""}` : "No linked job";
    const slovo = s.splneno ? "Undo" : "Done";
    return (
      <li className="work-row q-polozka slib" key={s.id} data-promise-id={s.id} data-promise-splneno={s.splneno} data-id={s.id} data-p="slib-radek">
        {/* G3: jmeno checkboxu musi nest i viditelne sloveso (Done/Undo), nejen
            text slibu, jinak ctenar nevi, jakou akce se tlacitko chysta udelat. */}
        <Button className="q-zatrzitko" role="checkbox" aria-checked={s.splneno} aria-label={`${slovo}: ${s.text || "Promise"}`} variant="outlined" data-akce="splnit" data-id={s.id} onClick={() => splnit(s.id)} sx={{ minWidth: 44, minHeight: 44 }}>
          {slovo}
        </Button>
        <span className="work-row-main"><strong className="co">{s.text || "Promise"}</strong><span className="work-row-sub">{prace}{s.kdo ? `, ${ownerName(s.kdo)}` : ""}</span></span>
        <Chip size="small" label={st.text} color={st.probehlo ? "warning" : st.hori ? "error" : "default"} />
        {/* F7: akce predava prazdne kdo, tedy rusi prirazeni. Popisek musi
            rikat Unassign, aby sedel na skutecnost (zmereno 17. 11. 2026).
            data-akce/data-id se nemeni, brana je cte. */}
        <Button variant="text" data-akce="prirad" data-id={s.id} onClick={(e) => { e.stopPropagation(); priradMajitele(s.id, ""); }} title="Unassign" sx={{ minHeight: 44 }}>Unassign</Button>
      </li>
    );
  };

  return (
    <Box className="work-root promises-workspace" data-view="sliby" data-ui="promises-workspace" data-promises-poloha={poloha} data-p="prehled-slibu">
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Promises · commitments</p>
          <h1 className="work-title">Promises</h1>
          <p className="work-intro">Commitments made to clients, their deadlines and whether they are kept.</p>
        </div>
        <Card className="work-card work-card-pad" data-promises-summary data-p="shrnovaci">
          <span className="work-metric-label" data-p="hlavaPopis">{hlavniTitulek}</span>
          <strong className="work-metric-value" data-p="hlavaCislo">{hlavniCislo}</strong>
          <span className="work-row-sub">{hlavniSlovo}</span>
        </Card>
      </div>

      <div className="work-toolbar" role="group" aria-label="Workspace position">
        {[["sliby", "Promises"], ["nabidky", "Proposals"], ["dnes", "Today calls"]].map(([value, label]) => (
          <Button key={value} data-akce="poloha" data-id={value} aria-pressed={poloha === value} variant={poloha === value ? "contained" : "outlined"} onClick={() => setPoloha(value)} sx={{ minHeight: 44 }}>{label}</Button>
        ))}
      </div>

      <div className="work-toolbar" data-promises-stitek data-p="stav-slibu">
        <Chip data-p="znameni" label={hlavniText} color={proslo ? "warning" : horici ? "error" : "default"} />
        {poloha === "sliby" && maLidi && [["ja", "Mine"], ["vsichni", "Everyone"]].map(([value, label]) => (
          <Button key={value} data-akce="kdo" data-kdo={value} aria-pressed={filtr === value} variant={filtr === value ? "contained" : "outlined"}
            onClick={() => setFiltr(data().nastavFiltr("sliby", value))} sx={{ minHeight: 44 }}>{label}</Button>
        ))}
      </div>

      {poloha === "dnes" ? (
        <ul className="work-list" data-promises-seznam data-p="seznam">
          {dnesFronta.map((r) => (
            <li className="work-row q-polozka" key={r.klient} data-id={r.klient} data-p="dnes-radek">
              <span className="work-row-main"><strong className="co">{r.jmeno || data().jmenoKlienta(r.klient) || r.klient}</strong>
                <span className="work-row-sub">{(r.duvody || []).map((d) => d.proc || d.duvod).join(", ") || "call"}</span></span>
            </li>
          ))}
          {/* .prazdno je kontrakt projdi.js pro [data-p="seznam"]; bez nej
              prazdnou frontu Today nenajde (zmereno 17. 11. 2026). */}
          {!dnesFronta.length && <li className="work-row prazdno"><span className="work-row-main">Nothing to call today.</span></li>}
        </ul>
      ) : vidim.length ? (
        <ul className="work-list" data-promises-seznam data-p="seznam">
          {vidimOtevrene.map(radekSlibu)}
          {hotove.map(radekSlibu)}
          {probehlo.length > DONE_LIMIT && <li className="work-row" data-p="dalsi">and {probehlo.length - DONE_LIMIT} more done</li>}
          {!vidimOtevrene.length && <li className="work-row"><span className="work-row-main">All done. Nothing pending.</span></li>}
        </ul>
      ) : (
        <Card className="work-card work-card-pad"><div className="work-empty" data-p="prazdno">
          <h2 className="work-empty-title">You owe nobody</h2>
          <p className="work-empty-copy">{filtr === "ja" && sliby.length ? "Switch to Everyone to see what the others promised." : "An empty list is good news. Log a promise the moment you make it."}</p>
          <Button variant="outlined" onClick={() => otevriNovy(null)} sx={{ minHeight: 44 }}>New promise</Button>
        </div></Card>
      )}

      <div className="work-facts" data-p="slibu-statistiky">
        <div className="work-fact"><span>Overdue</span><strong>{proslo}</strong></div>
        <div className="work-fact"><span>Due today</span><strong>{vidimOtevrene.filter((s) => s.termin && slibStav(s).zbyva === 0).length}</strong></div>
        <div className="work-fact"><span>This week</span><strong>{vidimOtevrene.filter((s) => s.termin && slibStav(s).zbyva > 0 && slibStav(s).zbyva <= 7).length}</strong></div>
      </div>

      <div className="work-toolbar">
        {/* schedule neni v AppIcon. IKONY ani v ikony.js, AppIcon by vykreslil
            neviditelny placeholder. calendar je v knihovne a sedi k terminu
            noveho slibu (overeno 17. 11. 2026). */}
        <Button variant="outlined" startIcon={<AppIcon name="calendar" size={18} />} onClick={() => otevriNovy(null)} sx={{ minHeight: 44 }}>New promise</Button>
        {poloha === "sliby" && <Button variant="outlined" startIcon={<AppIcon name="users" size={18} />} onClick={() => setOwnerDialogOpen(true)} sx={{ minHeight: 44 }}>Assign owner</Button>}
      </div>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm" data-p="novy-slib">
        <DialogTitle>New promise</DialogTitle>
        <DialogContent>
          <div className="work-form" style={{ marginTop: "var(--s1)" }}>
            <TextField autoFocus fullWidth label="What did you promise" value={novyText} onChange={(e) => setNovyText(e.target.value)} />
            <div className="work-chip-row" role="group" aria-label="By when">
              {[["Today", 0], ["Tomorrow", 1], ["In three days", 3], ["In a week", 7]].map(([label, days]) => (
                <Button key={label} variant="outlined" data-lhuta={days} onClick={() => ulozSlib(days)} sx={{ minHeight: 44 }}>{label}</Button>
              ))}
            </div>
          </div>
        </DialogContent>
        <DialogActions><Button onClick={() => setDialogOpen(false)}>Cancel</Button></DialogActions>
      </Dialog>

      <Dialog open={ownerDialogOpen} onClose={() => setOwnerDialogOpen(false)} fullWidth maxWidth="sm" data-p="majitel-slibu">
        <DialogTitle>Who promised it</DialogTitle>
        <DialogContent>
          <div className="work-list">
            {lidi.map((c) => {
              const vyber = vyberMajitele(c.id);
              return (
                <div className="work-row" key={c.id} role="button" tabIndex={0} onClick={vyber} onKeyDown={naKlavesu(vyber)} style={{ cursor: "pointer" }}>
                  <span className="work-row-main">{c.jm}</span><span className="work-row-sub">{c.id === data().ja() ? "that is me" : ""}</span>
                </div>
              );
            })}
            <div className="work-row" role="button" tabIndex={0} onClick={vyberMajitele("")} onKeyDown={naKlavesu(vyberMajitele(""))} style={{ cursor: "pointer" }}>
              <span className="work-row-main">Nobody</span><span className="work-row-sub">promise stays unassigned</span>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
