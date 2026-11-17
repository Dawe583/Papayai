import { useEffect, useState } from "react";
import { Box, Card, Grid, Typography } from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { Button } from "../components/Controls.jsx";
import { EmptyState } from "../components/Data.jsx";
import AppIcon from "../AppIcon.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Driver je TYDENNI prehled, ne druhy Home. D66 vyslovne rika, ze neni ziva
   fronta uloh. Proto tu jsou jen cisla, upozorneni a jeden tydenni text,
   ktery jde odnesat mailem nebo kopii. Zadne nove rozhrani, zadna data se
   tu nezapisuji. data-driver-* znacky sedi na legacy pristroje brany.
   Vlna 5 (D73 az D78) prochazi cely soubor: off-dictionary vyplne zmerene
   v 154-material-react.md:39 (17 na Driver overview) nahrazuji tokeny --apa-*,
   raw Chip/Alert/Elevation jdou na sdilene primitive a kazdy ovladaci prvek
   dostava pojmenovani. Zadny hook zadne brany ani anglicky text se nemeni. */

const METRIKY = [
  ["runway", "Runway days", "runway"],
  ["cash", "Cash this month", "cashMesic"],
  ["overdue", "Overdue", "overdue"],
  ["pipeline", "Weighted pipeline", "pipelineVazena"],
  ["tasks", "Tasks today", "ukolyDnes"],
  ["contracts", "Contracts ending", "smlouvyKonci"],
];

/* Uroven "pozor" je v 99-provoz.js:131 navaznej nez "varovani" (runway pod
   60 dnu, nabidka ticho 30+ dnu), proto dostane --apa-danger. Barva vsak
   nikdy neni jediny nositel vyznamu: vzdy je u ni slovo Alert ci Warning. */
function urovenBarva(uroven) {
  return uroven === "pozor" ? "var(--apa-danger)" : "var(--apa-warning)";
}

function readModel() {
  const api = window.Etalon?.ridic;
  if (!api) throw new Error("Papayai Driver data is unavailable");
  return { kpi: api.kpi(), alerts: api.alerty(), report: api.tydenniReport() };
}

function hodnota(model, klic, zdroj) {
  const v = model.kpi[zdroj];
  // Runway uz rika "unknown", ostatni KPI v prazdne appce tvrdily "0 Kc"
  // ci "0". cislo() je zamerne "0" (data.js:2414-2420), ale nula zde
  // znamena "zadny zaznam", ne zaznamanou nulu. Slovo drzi stejny vzor
  // jako Runway a Cash; report v 99-provoz.js zustava cizi zmenou.
  if (klic === "runway") return v == null ? "unknown" : `${v} days`;
  if (klic === "cash" || klic === "overdue" || klic === "pipeline") {
    return Number(v) > 0 ? `${window.Etalon.data.cislo(Number(v))} Kč` : "Not recorded";
  }
  return Number(v) > 0 ? String(v) : "None";
}

export default function DriverWorkspace({ embedded = false }) {
  const [model, setModel] = useState(readModel);
  const [kopie, setKopie] = useState("");

  useEffect(() => subscribeDataChanged(() => setModel(readModel())), []);

  const copyReport = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard is unavailable");
      await navigator.clipboard.writeText(model.report);
      // Cela veta rika co se stalo i ctecce obrazovky; hl "Copied" bez kontextu.
      setKopie("Report copied to clipboard.");
    } catch {
      setKopie("Copy is not available in this browser.");
    }
  };

  const emailHref = `mailto:?subject=Papayai%20weekly%20report&body=${encodeURIComponent(model.report)}`;

  return (
    <Box className="s4-workspace" data-view="ridic" data-p="ridic">
      {!embedded && (
        <header className="s4-head">
          {/* s4-eyebrow v misc.css:37-44 dela uppercase (zakazano v
              apple-liquid-glass.md:162) a duplikoval h1. Vlastni tokenova
              barva drzi kontrast i v Noci misto fixed light theme. */}
          <Typography className="s4-eyebrow" component="p" variant="caption" fontWeight={600}
            sx={{ textTransform: "none" }}>
            Your week at a glance
          </Typography>
          <Typography className="s4-title" component="h1">Weekly review</Typography>
          <p className="s4-intro">
            One quiet pass over the week. Numbers, alerts and a report you can
            send, not a second live dashboard.
          </p>
        </header>
      )}

      <Grid container spacing={2} sx={{ mb: 2 }}>
        {METRIKY.map(([klic, popisek, zdroj]) => {
          const text = hodnota(model, klic, zdroj);
          return (
            <Grid item xs={12} sm={6} md={4} xl={3} key={klic}>
              {/* group s vlastnim jmenem pojmenuje kazdou metriku ctecce.
                  data-driver-* zustava na puvodnich uzlech pro projdi. Bily
                  papir z fixed light theme nahrazuje surface token, ktery
                  v Noci prekpne; border-box drzi puvodni rozmery karet. */}
              <Card data-driver-kpi={klic} role="group" aria-label={`${popisek}: ${text}`}
                sx={{ height: "100%", p: 2, backgroundColor: "var(--apa-surface)",
                  border: "1px solid var(--apa-separator)" }}>
                <Typography variant="caption" sx={{ color: "var(--apa-text-secondary)" }}>
                  {popisek}
                </Typography>
                <Typography data-driver-value={klic} variant="h6" fontWeight={600}
                  sx={{ color: "var(--apa-text)" }}>
                  {text}
                </Typography>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      <Grid container spacing={2}>
        <Grid item xs={12} md={7}>
          <Card data-driver-alerts role="region" aria-label="Alert center"
            sx={{ height: "100%", p: 2, backgroundColor: "var(--apa-surface)",
              border: "1px solid var(--apa-separator)" }}>
            <Typography component="h2" variant="h6" fontWeight={600} sx={{ mb: 1, color: "var(--apa-text)" }}>
              Alert center
            </Typography>
            {model.alerts.length ? (
              <Box component="ul" role="list" sx={{ listStyle: "none", m: 0, p: 0 }}>
                {model.alerts.map((alert, i) => (
                  <Box
                    component="li"
                    key={`${alert.kam || "alert"}-${alert.id || i}`}
                    data-driver-alert={i}
                    sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, py: 1.5 }}
                  >
                    <Typography variant="body2" sx={{ color: "var(--apa-text)" }}>{alert.text}</Typography>
                    {/* MUI Chip mel vypln rgb(210,210,215) mimo slovnik
                        (154-material-react.md:39). Textovy popisek s tokenem
                        nesi stejny vyznam a je cist v obou kuzich. */}
                    <Typography component="span" variant="caption"
                      data-driver-alert-level={alert.uroven}
                      sx={{ color: urovenBarva(alert.uroven), fontWeight: 600, whiteSpace: "nowrap" }}>
                      {alert.uroven === "pozor" ? "Alert" : "Warning"}
                    </Typography>
                  </Box>
                ))}
              </Box>
            ) : (
              /* Sdileny EmptyState (Data.jsx:377) pridava tichy outline symbol
                 a zachovava celou puvodni vetu v jedne vetve. Bez akce, nebot
                 cisty stav podle prazdno.cjs:11 zadnou vyzvu k zapisu nema. */
              <EmptyState
                data-driver-empty-state
                icon="check-circle"
                title="No alerts. Nothing burns. A clear desk is a state, not a bug."
              />
            )}
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card data-driver-report role="region" aria-label="Weekly report"
            sx={{ height: "100%", p: 2, backgroundColor: "var(--apa-surface)",
              border: "1px solid var(--apa-separator)" }}>
            <Typography component="h2" variant="h6" fontWeight={600} sx={{ mb: 1, color: "var(--apa-text)" }}>
              Weekly report
            </Typography>
            {/* Audit 183 :6: color="text.secondary" z fixed light theme muze
                v Noci klesnout pod 4,5:1. Token --apa-text-secondary ma
                9,12:1 ve Dni a 13,80:1 v Noci (tokens.css:86,117). */}
            <Typography
              component="pre"
              className="s4-week-report"
              variant="body2"
              sx={{ color: "var(--apa-text-secondary)" }}
            >
              {model.report}
            </Typography>
            <div className="s4-actions">
              {/* Sdileny Button (Controls.jsx:73) prida data-state a focus ring,
                  ale variant secondary/text drzi puvodni vyraznost z D76.
                  Mail bere lokalni AppIcon, copy zustava MUI, protoze v
                  ikony.js nema domaci jmeno (audit 196 G8). */}
              <Button
                component="a"
                href={emailHref}
                data-driver-email
                variant="secondary"
                startIcon={<AppIcon name="mail" size="sm" />}
                sx={{ minHeight: "var(--apa-touch)" }}
              >
                Send by mail
              </Button>
              <Button
                data-driver-copy
                variant="text"
                startIcon={<ContentCopyIcon fontSize="small" sx={{ fontSize: 20 }} />}
                onClick={copyReport}
                sx={{ minHeight: "var(--apa-touch)" }}
              >
                Copy text
              </Button>
            </div>
            <Typography role="status" aria-live="polite" variant="caption"
              sx={{ color: "var(--apa-text-secondary)" }}>
              {kopie}
            </Typography>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
