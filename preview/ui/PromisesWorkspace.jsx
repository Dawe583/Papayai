import { useEffect, useRef, useState } from "react";
import { Button, MenuItem, Select, TextField } from "@mui/material";
import VuiBox from "components/VuiBox";
import VuiTypography from "components/VuiTypography";
import AppIcon from "./AppIcon.jsx";
import Sheet from "./Sheet.jsx";
import { subscribeDataChanged } from "./data-events.js";
import "./promises.css";
import "./components.css";

const DUE_TODAY = 0, DUE_TOMORROW = 1, DUE_IN_3_DAYS = 3, DUE_IN_WEEK = 7;
const DONE_LIMIT = 4;
const TOMORROW_LIMIT = 3;

/* Slib: id, text, komu (klient id nebo null), termin (YYYY-MM-DD nebo ''),
   splneno (bool), kdo (vlastnik). Cteni synchronne z D.db, zapis jedinou
   cestou D.zmen(); identicke pole a semantika jako klasicky modul
   (preview/moduly/40-obchod.js). Zadne vymyslene udaje: prazdny seznam je
   pocatecni stav a rika to slovy. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai promises data is unavailable");
  return D;
}

/* Stejne pravidlo jako stavSlibu() v klasickem modulu: horici slib ma
   termin do 24 hodin (dnes, zitre i probehlý), splneny je hotovy,
   bez termínu je "no deadline". Barva samy o sobe nic nenese, text
   v cipu nese celou informaci. */
function slibStav(s) {
  if (!s.termin) return { zbyva: 0, probehlo: false, hori: !s.splneno, text: "No deadline" };
  const r = Math.round((data().zDne(s.termin) - data().dnes()) / data().DEN);
  return {
    zbyva: r,
    probehlo: r < 0,
    hori: r <= 1 && !s.splneno,
    text: s.splneno ? "Done"
      : (r < 0 ? `${data().dnu(-r)} late` : data().zbyva(s.termin)),
  };
}

/* Nesplnene podle termínu vzestupne (probehle první), splnené propadnou
   dolu a mezi sebou od nejcerstvejsiho. */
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
  const [poloha, setPoloha] = useState("sliby"); // 'sliby' | 'nabidky' | 'dnes'
  const [filtr, setFiltr] = useState(() => data().filtr("sliby"));
  const [novyText, setNovyText] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogTitle, setDialogTitle] = useState("New promise");
  const [dialogLabel, setDialogLabel] = useState("What did you promise");
  const [dialogKomu, setDialogKomu] = useState(null);
const [novyKlient, setNovyKlient] = useState("");
const [novySablon, setNovySablon] = useState("web");
const [novyCena, setNovyCena] = useState("");
const [ukolText, setUkolText] = useState("");
const [ukolPr, setUkolPr] = useState(2);
  const lidiRef = useRef(null);
  const lidi = data().lide();

  useEffect(() => {
    const stop = subscribeDataChanged(() => {
      setPoloha(poloha);
      setFiltr(data().filtr("sliby"));
    });
    return stop;
  }, [poloha]);

  const otevrene = poradiSliby(data().db.sliby).filter((s) => !s.splneno);
  const vidim = filtr === "vsichni" ? data().db.sliby : data().db.sliby.filter((s) => data().moje(s));
  const vidimOtevrene = vidim.filter((s) => !s.splneno);
  const probehlo = vidim.filter((s) => s.splneno);
  const horici = vidimOtevrene.filter((s) => slibStav(s).hori).length;
  const proslo = vidimOtevrene.filter((s) => slibStav(s).probehlo).length;
  const maLidi = data().jsouCizi(data().db.sliby);

  const zitra = poloha === "sliby"
    ? otevrene.filter((s) => s.termin && slibStav(s).zbyva === 1).slice(0, TOMORROW_LIMIT)
    : [];
  const hotove = probehlo.slice(0, DONE_LIMIT);

  const hlavniCislo = poloha === "sliby"
    ? String(vidimOtevrene.length)
    : poloha === "nabidky"
      ? String(data().db.nabidky.filter((n) => n && n.stav === "odeslaná" && !n.odpoved).length)
      : String(data().dnesObvolat ? data().dnesObvolat().length : 0);

  const hlavniSlovo = poloha === "sliby"
    ? (vidimOtevrene.length === 1 ? "promise" : "promises")
    : poloha === "nabidky"
      ? "proposals awaiting reply"
      : (hlavniCislo === "1" ? "client" : "clients");

  const hlavniTitulek = poloha === "sliby" ? "On me"
    : poloha === "nabidky" ? "Awaiting reply" : "To call";

  const hlavaBarva = poloha === "sliby"
    ? (proslo ? "pozor" : (horici ? "varovani" : ""))
    : poloha === "nabidky"
      ? (horici ? "varovani" : "")
      : (proslo ? "pozor" : (hlavniCislo > 0 ? "varovani" : ""));

  const hlavniText = poloha === "sliby"
    ? (proslo ? `${proslo} overdue`
      : (horici ? `${horici} due within a day` : "nothing urgent"))
    : poloha === "nabidky"
      ? (horici ? `${horici} silent` : (hlavniCislo > 0 ? "clock running" : "nobody silent"))
      : (proslo ? `${proslo} overdue`
        : (hlavniCislo > 0 ? `${hlavniCislo} due today` : "nobody to call"));

  const vyberLhuru = (dnu) => {
    const kdy = data().den(data().posun(data().dnes(), dnu));
    setDialogOpen(false);
    const text = (novyText || "").trim();
    if (!text) { data().rekni && data().rekni("An empty promise is not one"); return; }
    data().zmen((d) => {
      const id = "s" + Math.random().toString(36).slice(2, 10);
      (d.sliby = d.sliby || []).push({ id, text, komu: dialogKomu || null, termin: kdy, splneno: false, kdo: data().ja() });
      return id;
    });
    data().rekni && data().rekni(`Promised, ${data().zbyva(kdy)}`);
    setNovyText("");
    setDialogKomu(null);
  };

  const splnit = (id) => {
    data().zmen((d) => {
      d.sliby.forEach((s) => { if (s && s.id === id) s.splneno = !s.splneno; });
      return id;
    });
  };

  const priradMajitele = (id, kdo) => {
    data().prirad("sliby", id, kdo);
    data().rekni && data().rekni(kdo ? `Promise is ${ownerName(kdo)}` : "Promise has no owner");
  };

  const otevriNovy = (komu, jmeno) => {
    setDialogKomu(komu);
    setDialogTitle(jmeno ? `Promise, ${jmeno}` : "New promise");
    setDialogLabel("What did you promise");
    setNovyText("");
    setDialogOpen(true);
  };

  const sloupecCip = (s) => {
    const st = slibStav(s);
    const barva = s.splneno ? "uspech"
      : (st.probehlo ? "pozor" : (st.hori ? "varovani" : ""));
    return { barva, text: st.text };
  };

  const radekSlibu = (s) => {
    const st = slibStav(s);
    const komu = s.komu ? clientName(s.komu) : "";
    const zivych = s.komu ? (data().db.zakazky || []).filter((z) => z && z.klient === s.komu && z.faze < 6).length : 0;
    const vazba = zivych ? ` · ${zivych} ${zivych === 1 ? "live job" : "live jobs"}` : "";
    const prace = komu ? `${komu}${vazba}` : "No linked job";
    const majitel = maLidi || !s.kdo ? `<b class="majitel" data-akce="prirad" data-id="${s.id}">${ownerName(s.kdo) || "nobody"}</b>` : "";
    const pod = prace + (majitel ? `, ${majitel.replace(/<[^>]*>/g, "")}` : "");
    const { barva, text } = sloupecCip(s);
    return (
      <li className="promises-row q-svih app-list-item app-list-item--card" key={s.id} data-promise-id={s.id} data-promise-splneno={s.splneno}>
        <span className="promises-actions q-svih-akce">
          <button type="button" className={`akce-button app-btn app-btn--success ${s.splneno ? "hotovo" : ""}`} data-akce="splnit" data-id={s.id} onClick={() => splnit(s.id)} aria-label={s.splneno ? "Back to pending" : "Mark it done"}>
            {s.splneno ? "Undo" : "Done"}
          </button>
          <button type="button" className="akce-button app-btn app-btn--ghost" data-akce="prirad" data-id={s.id} onClick={(e) => { e.stopPropagation(); priradMajitele(s.id, ""); }} title="Unassign">
            Assign
          </button>
        </span>
        <div className="promises-body q-polozka klik slib q-svih-obsah" data-akce="splnit" data-id={s.id} onClick={() => splnit(s.id)}>
          <button type="button" className="q-zatrzitko app-btn app-btn--outline" role="checkbox" aria-checked={s.splneno} aria-label={s.text || "Promise"} data-akce="splnit" data-id={s.id} onClick={(e) => { e.stopPropagation(); splnit(s.id); }}>
            <i className="znak" />
          </button>
          <span className="telo">
            <span className="co">{s.text || "Promise"}</span>
            {pod && <span className="komu">{pod}</span>}
          </span>
          <span className="akce"><span className={`q-chip app-chip ${barva}`}>{text}</span></span>
        </div>
      </li>
    );
  };

  const prazdnyStav = (titulek, text, akceLabel) => (
    <div className="promises-empty">
      <VuiTypography variant="h5" color="white" fontWeight="bold">{titulek}</VuiTypography>
      <VuiTypography variant="body2" color="textSecondary">{text}</VuiTypography>
      <Button variant="outlined" color="info" size="medium" onClick={() => otevriNovy(null, null)} sx={{ minHeight: 44, mt: 2 }}>
        {akceLabel || "New promise"}
      </Button>
    </div>
  );

  const seznam = () => {
    if (!vidim.length) {
      if (filtr === "ja" && data().db.sliby.length) {
        return prazdnyStav("You owe nobody", "Switch to Everyone to see what the others promised.", "New promise");
      }
      return prazdnyStav("You owe nobody", "An empty list is good news. Log a promise the moment you make it.", "New promise");
    }
    const kod = vidimOtevrene.map(radekSlibu);
    const hotoveKod = probehlo.slice(0, DONE_LIMIT).map(radekSlibu);
    let vysledek = [...kod, ...hotoveKod];
    if (probehlo.length > DONE_LIMIT) {
      vysledek.push(<li key="promises-more" className="promises-more">and {probehlo.length - DONE_LIMIT} more done</li>);
    }
    if (!vidimOtevrene.length) {
      vysledek = [<li key="promises-all-done" className="promises-empty-row"><VuiTypography variant="body2" color="textSecondary">All done. Nothing pending. The done ones lie below.</VuiTypography></li>, ...vysledek];
    }
    return vysledek;
  };

  const kontextZitra = () => (
    <VuiBox>
      <VuiTypography variant="caption" color="textSecondary" fontWeight="bold" textTransform="uppercase" pl={2} mt={2} mb={1}>Tomorrow · queue</VuiTypography>
      <div className="promises-list tight">
        {zitra.length ? zitra.map((s) => (
          <div key={s.id} className="promises-ctx-row">
            <VuiTypography variant="body2" color="white" sx={{ lineHeight: 1.4 }}>{s.text || "Promise"}</VuiTypography>
            <VuiTypography variant="caption" color="textSecondary">{clientName(s.komu) || ownerName(s.kdo) || ""}</VuiTypography>
          </div>
        )) : <VuiTypography variant="caption" color="textSecondary">Nothing due tomorrow</VuiTypography>}
      </div>
      <VuiTypography variant="caption" color="textSecondary" fontWeight="bold" textTransform="uppercase" pl={2} mt={2} mb={1}>Promises · states</VuiTypography>
      <div className="promises-list tight">
        <div className="promises-ctx-row"><VuiTypography variant="caption" color="textSecondary">Open</VuiTypography><span className="promises-ctx-tab">{vidimOtevrene.length}</span></div>
        <div className="promises-ctx-row"><VuiTypography variant="caption" color="textSecondary">Done</VuiTypography><span className="promises-ctx-tab">{probehlo.length}</span></div>
        <div className="promises-ctx-row"><VuiTypography variant="caption" color="textSecondary">Unassigned</VuiTypography><span className="promises-ctx-tab">{vidimOtevrene.filter((s) => !s.komu).length}</span></div>
      </div>
    </VuiBox>
  );

  const kontextHotove = () => (
    <VuiBox>
      <VuiTypography variant="caption" color="textSecondary" fontWeight="bold" textTransform="uppercase" pl={2} mt={2} mb={1}>Recently done</VuiTypography>
      <div className="promises-list tight">
        {hotove.length ? hotove.map((s) => (
          <div key={s.id} className="promises-ctx-row">
            <VuiTypography variant="body2" color="white" sx={{ lineHeight: 1.4 }}>{s.text || "Promise"}</VuiTypography>
            <VuiTypography variant="caption" color="textSecondary">{s.termin ? data().datumKratce(s.termin) : ""}</VuiTypography>
          </div>
        )) : <VuiTypography variant="caption" color="textSecondary">Nothing done yet</VuiTypography>}
      </div>
    </VuiBox>
  );

  const kontextLhuty = () => {
    const dnesPocet = vidimOtevrene.filter((s) => s.termin && slibStav(s).zbyva === 0).length;
    const tydenPocet = vidimOtevrene.filter((s) => s.termin && slibStav(s).zbyva > 0 && slibStav(s).zbyva <= 7).length;
    return (
      <VuiBox>
        <div className="promises-stats divided">
          <div className="promises-stat"><div className="promises-stat-number">{proslo}</div><span className="promises-stat-label">Overdue</span></div>
          <div className="promises-stat"><div className="promises-stat-number">{dnesPocet}</div><span className="promises-stat-label">Due today</span></div>
          <div className="promises-stat"><div className="promises-stat-number">{tydenPocet}</div><span className="promises-stat-label">This week</span></div>
        </div>
      </VuiBox>
    );
  };

  const filtrTlacitka = () => (
    <div className="promises-filtr">
      <button type="button" className={`promises-filtr-btn kdo ${filtr === "ja" ? "on" : ""}`} data-akce="kdo" data-kdo="ja" onClick={() => setFiltr(data().nastavFiltr("sliby", "ja"))} aria-pressed={filtr === "ja"}>Mine</button>
      <button type="button" className={`promises-filtr-btn kdo ${filtr === "vsichni" ? "on" : ""}`} data-akce="kdo" data-kdo="vsichni" onClick={() => setFiltr(data().nastavFiltr("sliby", "vsichni"))} aria-pressed={filtr === "vsichni"}>Everyone</button>
    </div>
  );

  const volicPolohy = () => (
    <div className="promises-volic">
      {["sliby", "nabidky", "dnes"].map((p) => {
        const popisky = { sliby: "Promises", nabidky: "Proposals", dnes: "Today calls" };
        return (
          <button key={p} type="button" className={`promises-volic-btn ${poloha === p ? "on" : ""}`} data-akce="poloha" data-id={p} onClick={() => setPoloha(p)} aria-pressed={poloha === p} min-height={44}>
            {popisky[p]}
          </button>
        );
      })}
    </div>
  );

  const dialogObsah = poloha === "nabidky" ? (
    <>
      {data().db.nabidky.filter((n) => n && n.stav === "odeslaná" && !n.odpoved).map((n) => (
        <div key={n.id} className="promises-nabidka-row">
          <VuiTypography variant="body2" color="white">{n.text || "Proposal"}</VuiTypography>
          <VuiTypography variant="caption" color="textSecondary">{clientName(n.klient) || ""} · {data().cislo(Number(n.cena) || 0)} Kč</VuiTypography>
        </div>
      ))}
      {!data().db.nabidky.some((n) => n && n.stav === "odeslaná" && !n.odpoved) && <VuiTypography variant="caption" color="textSecondary">No proposals awaiting reply.</VuiTypography>}
    </>
  ) : poloha === "dnes" ? (
    <>
      {(data().dnesObvolat ? data().dnesObvolat() : []).map((item) => (
        <div key={item.klient} className="promises-dnes-row">
          <VuiTypography variant="body2" color="white">{data().jmenoKlienta(item.klient) || ""}</VuiTypography>
        </div>
      ))}
      {!data().dnesObvolat || data().dnesObvolat().length === 0 && <VuiTypography variant="caption" color="textSecondary">Nobody to call today.</VuiTypography>}
    </>
  ) : (
    <>
      <VuiBox>
        <VuiTypography variant="caption" color="textSecondary" fontWeight="bold" textTransform="uppercase" pl={2} mt={1} mb={1}>Tomorrow · queue</VuiTypography>
        <div className="promises-list tight">
          {zitra.length ? zitra.map((s) => (
            <div key={s.id} className="promises-ctx-row">
              <VuiTypography variant="body2" color="white" sx={{ lineHeight: 1.4 }}>{s.text || "Promise"}</VuiTypography>
              <VuiTypography variant="caption" color="textSecondary">{clientName(s.komu) || ownerName(s.kdo) || ""}</VuiTypography>
            </div>
          )) : <VuiTypography variant="caption" color="textSecondary">Nothing due tomorrow</VuiTypography>}
        </div>
        <VuiTypography variant="caption" color="textSecondary" fontWeight="bold" textTransform="uppercase" pl={2} mt={2} mb={1}>Promises · states</VuiTypography>
        <div className="promises-list tight">
          <div className="promises-ctx-row"><VuiTypography variant="caption" color="textSecondary">Open</VuiTypography><span className="promises-ctx-tab">{vidimOtevrene.length}</span></div>
          <div className="promises-ctx-row"><VuiTypography variant="caption" color="textSecondary">Done</VuiTypography><span className="promises-ctx-tab">{probehlo.length}</span></div>
          <div className="promises-ctx-row"><VuiTypography variant="caption" color="textSecondary">Unassigned</VuiTypography><span className="promises-ctx-tab">{vidimOtevrene.filter((s) => !s.komu).length}</span></div>
        </div>
      </VuiBox>
      <VuiBox>
        <VuiTypography variant="caption" color="textSecondary" fontWeight="bold" textTransform="uppercase" pl={2} mt={2} mb={1}>Recently done</VuiTypography>
        <div className="promises-list tight">
          {hotove.length ? hotove.map((s) => (
            <div key={s.id} className="promises-ctx-row">
              <VuiTypography variant="body2" color="white" sx={{ lineHeight: 1.4 }}>{s.text || "Promise"}</VuiTypography>
              <VuiTypography variant="caption" color="textSecondary">{s.termin ? data().datumKratce(s.termin) : ""}</VuiTypography>
            </div>
          )) : <VuiTypography variant="caption" color="textSecondary">Nothing done yet</VuiTypography>}
        </div>
      </VuiBox>
    </>
  );

  const pridejSlib = () => otevriNovy(null, null);

  const ulozNabidku = () => {
    const cena = Math.round(Number(novyCena));
    if (!isFinite(cena) || cena <= 0) { data().rekni && data().rekni("Check the fields."); return; }
    const klient = (data().db.klienti || []).find((k) => k && k.jmeno === novyKlient);
    if (!klient) { data().rekni && data().rekni("Choose a client."); return; }
    data().zmen((d) => {
      const id = 'n' + Math.random().toString(36).slice(2, 10);
      (d.nabidky = d.nabidky || []).push({
        id, klient: klient.id, zakazka: null, cena,
        stav: 'rozepsaná', odeslano: '', odpoved: null, duvod: '',
        polozky: [{ text: '', castka: cena }],
        sablona: novySablon, followup: '', kdo: data().ja(),
      });
      return id;
    });
    setDialogOpen(false);
    data().rekni && data().rekni('Draft created. Open Proposals to review and record sending.');
  };

  const ulozUkol = () => {
    const t = String(ukolText || "").trim().slice(0, 200);
    if (!t) return;
    window.Etalon.ukoly.pridej(t, ukolPr, "", {});
    data().rekni && data().rekni("Task added");
    setDialogOpen(false);
  };

  return (
    <VuiBox className="vision-react-surface promises-workspace" data-ui="promises-workspace" data-promises-poloha={poloha} minWidth={0}>
      <header className="promises-header">
        <div>
          <p className="promises-eyebrow">Promises · commitments</p>
          <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Promises</VuiTypography>
          <p className="promises-intro">Commitments made to clients, their deadlines and whether they are kept.</p>
        </div>
        <div className="promises-horizon" data-promises-summary>
          <span>{hlavniTitulek}</span>
          <strong>{hlavniCislo}</strong>
          <span>{hlavniSlovo}</span>
        </div>
      </header>

      {volicPolohy()}

      <div className="promises-head">
        <div className="promises-stitek" data-promises-stitek>
          <span className={`promises-stitek-barva ${hlavaBarva}`} />
          <span className="promises-stitek-text">{hlavniText}</span>
        </div>
        {poloha === "sliby" && maLidi && filtrTlacitka()}
      </div>

      <ol className="promises-list" data-promises-seznam>
        {seznam()}
      </ol>

      <footer className="promises-footer">
        <Button variant="outlined" color="info" size="medium" startIcon={<AppIcon name="schedule" size={18} />} onClick={pridejSlib} sx={{ minHeight: 44, mr: 2 }}>
          New promise
        </Button>
        {poloha === "sliby" && (
          <Button variant="outlined" color="info" size="medium" startIcon={<AppIcon name="users" size={18} />} onClick={() => { lidiRef.current && lidiRef.current.showModal(); }} sx={{ minHeight: 44 }}>
            Assign owner
          </Button>
        )}
      </footer>

      {dialogOpen && (
        <Sheet
          otevreny={dialogOpen}
          nadpis={dialogTitle}
          naZavrit={() => setDialogOpen(false)}
        >
          <TextField autoFocus label={dialogLabel} value={novyText} onChange={(e) => setNovyText(e.target.value)} fullWidth margin="dense" />
        </Sheet>
      )}
      {dialogOpen && (
        <Sheet
          otevreny={dialogOpen}
          nadpis="Who promised it"
          naZavrit={() => setDialogOpen(false)}
        >
          {lidi.map((c) => (
            <div key={c.id} className="app-list-item app-list-item--card" style={{ cursor: "pointer" }} onClick={() => { setDialogKomu(c.id); setDialogOpen(false); }}>
              <span style={{ flex: 1 }}>{c.jm}</span>
              <span style={{ color: "var(--neu-ink-2)", fontSize: "11px" }}>{c.id === data().ja() ? "that is me" : c.id === (data().db.sliby.find((s) => s.id === dialogKomu)?.kdo || "") ? "holds it now" : ""}</span>
            </div>
          ))}
          <div className="app-list-item app-list-item--card" style={{ cursor: "pointer" }} onClick={() => { setDialogKomu(""); setDialogOpen(false); }}>
            <span style={{ flex: 1 }}>Nobody</span>
            <span style={{ color: "var(--neu-ink-2)", fontSize: "11px" }}>promise stays unassigned</span>
          </div>
        </Sheet>
      )}
      {dialogOpen && poloha === "nabidky" && (
        <Sheet
          otevreny={dialogOpen}
          nadpis="Log a proposal"
          naZavrit={() => setDialogOpen(false)}
        >
          <TextField autoFocus label="Client" select fullWidth margin="dense" value={novyKlient} onChange={(e) => setNovyKlient(e.target.value)}>
            {(data().db.klienti || []).map((k) => (
              <MenuItem key={k.id} value={k.jmeno}>{k.jmeno}</MenuItem>
            ))}
          </TextField>
          <TextField label="Amount" type="number" inputMode="decimal" fullWidth margin="dense" value={novyCena} onChange={(e) => setNovyCena(e.target.value)} />
          <Select label="Template" fullWidth margin="dense" value={novySablon} onChange={(e) => setNovySablon(e.target.value)}>
            <MenuItem value="web">Website including launch and handover</MenuItem>
            <MenuItem value="agent">Agent deployment including training</MenuItem>
            <MenuItem value="audit">Technical audit with written report</MenuItem>
          </Select>
          <div className="app-sheet-akce">
            <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button variant="contained" color="info" disabled={!novyKlient || !novyCena} onClick={ulozNabidku}>Create draft</Button>
          </div>
        </Sheet>
      )}
      {dialogOpen && poloha === "dnes" && (
        <Sheet
          otevreny={dialogOpen}
          nadpis="What needs doing"
          naZavrit={() => setDialogOpen(false)}
        >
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
        </Sheet>
      )}
    </VuiBox>
  );
}
