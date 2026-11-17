import { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Chip,
  List,
  TextField,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { EmptyState } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Operations: Provoz, Ukony, Board a Report. D66 je radi do jedne skupiny.
   Vsechna cisla vychazeji z D.db a ze sklad.stav(); zadna vymyslena data.
   Stav nese vzdy textovy popisek, ne jen barvu. data-view a data-p sedi na
   legacy id, data-akce a data-ukon na skutecne akce. */

function data() {
  const D = window.Etalon?.data;
  if (!D) throw new Error("Papayai operations data is unavailable");
  return D;
}

function cislo(n) {
  return data().cislo(Number(n || 0));
}

function skladStav() {
  const s = window.Etalon?.sklad;
  return s && typeof s.stav === "function" ? s.stav() : null;
}

function jdi(cil, id) {
  window.Etalon?.app?.jdi?.(cil, id);
}

/* Provoz je stav synchronizace, ne dashboard. */
export function ProvozWorkspace() {
  const [stav, setStav] = useState(skladStav);
  const [zprava, setZprava] = useState("");

  useEffect(() => subscribeDataChanged(() => setStav(skladStav())), []);

  const obnovit = () => {
    try {
      window.Etalon?.sklad?.odesliVse?.();
      setZprava("Connection refreshed");
      setStav(skladStav());
    } catch (err) {
      setZprava(err?.message || "Connection could not be refreshed");
    }
  };

  const fronta = stav?.fronta || 0;
  const bezi = !!stav?.bezi;

  return (
    <Box className="s4-workspace" data-view="provoz" data-p="provoz">
      <header className="s4-head">
        <p className="s4-eyebrow">Operations · Provoz</p>
        <Typography className="s4-title" component="h1">Provoz</Typography>
        <p className="s4-intro">
          Sync state of this device: queued changes and the link to the server.
        </p>
      </header>

      {/* Kotouč odtoku nese týž kontrakt jako legacy kresba: svg.kresba
          s měřenou cestou a středový cíl dotyku s cifrou čekající fronty. */}
      <div className="s4-slunce" style={{ position: "relative", width: 240, height: 240, margin: "0 auto" }}>
        <svg className="kresba" data-kresba="slunce" viewBox="0 0 120 120" width="240" height="240"
          style={{ width: 240, height: 240 }} aria-hidden="true" focusable="false">
          <path className="dil" d="M60 4 A56 56 0 1 1 59.9 4 Z M60 24 A36 36 0 1 0 60.1 24 Z" />
        </svg>
        <button type="button" className="q-slunce-stred" aria-label={`Queued changes: ${cislo(fronta)}`}
          style={{ width: 44, minWidth: 44, height: 44, padding: 0, boxSizing: "border-box" }}>
          <b style={{ fontSize: 16, lineHeight: 1 }}>{cislo(fronta)}</b>
        </button>
      </div>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Sync metrics</Typography>
        <div className="s4-metrics">
          <div className="s4-metric">
            <span className="s4-metric-label">Queued changes</span>
            <span className="s4-metric-value" data-p="fronta">{cislo(fronta)}</span>
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Status</span>
            <Chip
              size="small"
              className="s4-chip"
              color={bezi ? "success" : "default"}
              label={bezi ? "Synchronizing" : "Idle"}
              data-p="stav"
            />
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Last sync</span>
            <span className="s4-metric-value" data-p="kdy">{stav?.kdy || "Never"}</span>
          </div>
        </div>
        <p className="s4-text">
          {bezi
            ? "Data is uploading. Keep the tab open until the queue reaches zero."
            : fronta > 0
              ? "Changes are waiting to be sent. The link will resume later."
              : "All changes are sent. Nothing is waiting."}
        </p>
        <div className="s4-actions">
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            data-akce="obnovit"
            onClick={obnovit}
            sx={{ minHeight: 44 }}
          >
            Refresh connection
          </Button>
          <Button
            variant="outlined"
            data-go="pripojeni"
            onClick={() => jdi("pripojeni")}
            sx={{ minHeight: 44 }}
          >
            Connection settings
          </Button>
        </div>
        {zprava && <p className="s4-text" role="status">{zprava}</p>}
      </Box>
    </Box>
  );
}

/* Rychle ukony. Klice data-ukon sedi na tabulku v modulu 78-ukony.js. */
const UKONY = [
  ["zapis", "Capture", "zapis"],
  ["zaradit", "File the inbox", "pipeline"],
  ["faktura", "Issue an invoice", "kasa"],
  ["report", "Open the report", "report"],
  ["zakazka", "New job", "nova"],
];

export function UkonyWorkspace() {
  const [prio, setPrio] = useState([]);
  const [ukoly, setUkoly] = useState([]);

  useEffect(() => {
    const obnov = () => {
      const api = window.Etalon?.ukoly;
      setUkoly(api && typeof api.seznam === "function" ? api.seznam() || [] : []);
    };
    obnov();
    return subscribeDataChanged(obnov);
  }, []);

  const filtrovane = useMemo(
    () => (prio.length ? ukoly.filter((u) => prio.includes(String(u.priorita || 2))) : ukoly),
    [ukoly, prio]
  );

  const prepnout = (p) => {
    const k = String(p);
    setPrio((stall) => (stall.includes(k) ? stall.filter((x) => x !== k) : [...stall, k]));
  };

  const oznac = (u) => {
    const api = window.Etalon?.ukoly;
    api?.spln?.(u.id);
  };

  return (
    <Box className="s4-workspace" data-view="ukony" data-p="ukony">
      <header className="s4-head">
        <p className="s4-eyebrow">Operations · Actions</p>
        <Typography className="s4-title" component="h1">Actions</Typography>
        <p className="s4-intro">Recurring moves and the tasks waiting on you.</p>
      </header>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Quick actions</Typography>
        <div className="s4-actions" data-p="ukonyRada">
          {UKONY.map(([klic, popisek, cil]) => (
            <Button
              key={klic}
              variant="outlined"
              data-akce="ukon"
              data-ukon={klic}
              endIcon={<ArrowForwardIcon />}
              onClick={() => jdi(cil)}
              sx={{ minHeight: 44 }}
            >
              {popisek}
            </Button>
          ))}
        </div>
      </Box>

      <Box component="section" className="s4-card">
        <Typography className="s4-section-title" component="h2">Tasks</Typography>
        <div className="s4-actions" data-p="ukolyFiltry">
          {/* W20 (audit 186/196): 3 cipy priority filtru nesly vybrany stav jen
              barvou (primary vs default). aria-pressed ho dava i cteckam. */}
          {[1, 2, 3].map((p) => (
            <Chip
              key={p}
              label={`Priority ${p}`}
              className="s4-chip"
              data-akce="prio"
              data-prio={p}
              color={prio.includes(String(p)) ? "primary" : "default"}
              aria-pressed={prio.includes(String(p))}
              onClick={() => prepnout(p)}
            />
          ))}
          {/* W20: size small meri mene nez 44 px, minHeight 44 = --apa-touch
              drobi bezpecny dotykovy cil i pro tento ovladaci prvek. */}
          <Button size="small" data-akce="prioVse" onClick={() => setPrio([])}
            sx={{ minHeight: 44 }}>
            Clear all
          </Button>
        </div>
        {/* W20: i tlacitko Done v radku dostava minHeight 44 (--apa-touch). */}
        <List data-p="ukoly">
          {filtrovane.length ? filtrovane.map((u) => (
            <ListItem
              key={u.id}
              divider
              secondaryAction={
                <Button size="small" data-akce="splnit" onClick={() => oznac(u)}
                  sx={{ minHeight: 44 }}>
                  Done
                </Button>
              }
            >
              <ListItemText
                primary={u.text || "Task"}
                secondary={`Priority ${u.priorita || 2}${u.deadline ? ` · ${data().zbyva?.(u.deadline) || u.deadline}` : ""}`}
              />
            </ListItem>
          )) : (
            <div className="s4-empty" data-p="ukolyPrazdno">
              <Typography variant="body2">No tasks. A clear list is a state, not a bug.</Typography>
            </div>
          )}
        </List>
      </Box>
    </Box>
  );
}

/* Board je seznam zakazek; klik vede do detailu pres jdi("zakazka", id). */
export function BoardWorkspace() {
  const [filtr, setFiltr] = useState("");
  const [verze, setVerze] = useState(0);
  useEffect(() => subscribeDataChanged(() => setVerze((v) => v + 1)), []);
  void verze;

  const zakazky = (data().db?.zakazky || []).filter((z) =>
    !filtr || String(z.nazev || z.id || "").toLowerCase().includes(filtr.toLowerCase())
  );
  const hotove = zakazky.filter((z) => z.faze >= 6).length;

  return (
    <Box className="s4-workspace" data-view="board" data-p="board">
      <header className="s4-head">
        <p className="s4-eyebrow">Operations · Board</p>
        <Typography className="s4-title" component="h1">Board</Typography>
        <p className="s4-intro">Every job on one board: what is open and what is done.</p>
      </header>
      <Box component="section" className="s4-card">
        <TextField
          size="small"
          label="Find a job"
          value={filtr}
          onChange={(e) => setFiltr(e.target.value)}
          fullWidth
          sx={{ mb: 2 }}
          inputProps={{ "data-pole": "boardFiltr" }}
        />
        <List data-p="boardSeznam">
          {zakazky.length ? zakazky.map((z) => (
            <ListItem
              key={z.id}
              divider
              data-board-id={z.id}
              button
              onClick={() => jdi("zakazka", z.id)}
              secondaryAction={
                <Chip
                  size="small"
                  className="s4-chip"
                  color={z.faze >= 6 ? "success" : "default"}
                  label={z.faze >= 6 ? "Done" : "In progress"}
                />
              }
            >
              <ListItemText primary={z.nazev || "Job"} />
            </ListItem>
          )) : (
            <div className="s4-empty">
              <Typography variant="body2">No jobs yet. Create the first one in Jobs.</Typography>
              <Button variant="contained" data-akce="novaZakazka" onClick={() => jdi("nova")}>
                New job
              </Button>
            </div>
          )}
        </List>
        <p className="s4-text" data-p="boardPata">
          {zakazky.length} jobs in total, {hotove} done.
        </p>
      </Box>
    </Box>
  );
}

/* Report je souhrn skutecnych zaznamu, ne dalsi predpoved. */
export function ReportWorkspace() {
  const [verze, setVerze] = useState(0);
  useEffect(() => subscribeDataChanged(() => setVerze((v) => v + 1)), []);
  void verze;

  const zakazky = data().db?.zakazky || [];
  const celkem = zakazky.length;
  const hotove = zakazky.filter((z) => z.faze >= 6).length;
  const objem = zakazky.reduce((a, z) => a + (Number(z.cena) || 0), 0);
  const vystaveno = zakazky.reduce((a, z) => a + (Number(z.vystaveno) || 0), 0);

  return (
    <Box className="s4-workspace" data-view="report" data-p="report">
      <header className="s4-head">
        <p className="s4-eyebrow">Operations · Report</p>
        <Typography className="s4-title" component="h1">Report</Typography>
        <p className="s4-intro">Job totals, finished work, volume and invoiced amounts.</p>
      </header>
      <Box component="section" className="s4-card">
        <div className="s4-metrics" data-p="reportMetriky">
          <div className="s4-metric">
            <span className="s4-metric-label">Jobs total</span>
            <span className="s4-metric-value">{cislo(celkem)}</span>
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Finished</span>
            <span className="s4-metric-value">{cislo(hotove)}</span>
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Job volume</span>
            <span className="s4-metric-value">{cislo(objem)} Kč</span>
          </div>
          <div className="s4-metric">
            <span className="s4-metric-label">Invoiced</span>
            <span className="s4-metric-value">{cislo(vystaveno)} Kč</span>
          </div>
        </div>
        {/* W20 (audit 186/196): rucni div empty state nemel data-ui hook.
            Sdilena EmptyState dava stabilni empty-state znacku pro brany. */}
        {celkem === 0 && (
          <EmptyState
            data-p="reportPrazdno"
            title="No records yet"
            detail="This device does not store invented data. Every number comes from your real records."
            compact
          />
        )}
      </Box>
    </Box>
  );
}
