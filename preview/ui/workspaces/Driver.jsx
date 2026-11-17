import { useEffect, useState } from "react";
import { Alert, Box, Button, Card, Chip, Grid, Typography } from "@mui/material";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { subscribeDataChanged } from "../data-events.js";
import "./misc.css";

/* Driver je TYDENNI prehled, ne druhy Home. D66 vyslovne rika, ze neni ziva
   fronta uloh. Proto tu jsou jen cisla, upozorneni a jeden tydenni text,
   ktery jde odnesat mailem nebo kopii. Zadne nove rozhrani, zadna data se
   tu nezapisuji. data-driver-* znacky sedi na legacy pristroje brany. */

const METRIKY = [
  ["runway", "Runway days", "runway"],
  ["cash", "Cash this month", "cashMesic"],
  ["overdue", "Overdue", "overdue"],
  ["pipeline", "Weighted pipeline", "pipelineVazena"],
  ["tasks", "Tasks today", "ukolyDnes"],
  ["contracts", "Contracts ending", "smlouvyKonci"],
];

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
      setKopie("Copied");
    } catch {
      setKopie("Copy is not available in this browser.");
    }
  };

  const emailHref = `mailto:?subject=Papayai%20weekly%20report&body=${encodeURIComponent(model.report)}`;

  return (
    <Box className="s4-workspace" data-view="ridic" data-p="ridic">
      {!embedded && (
        <header className="s4-head">
          <p className="s4-eyebrow">Weekly review</p>
          <Typography className="s4-title" component="h1">Weekly review</Typography>
          <p className="s4-intro">
            One quiet pass over the week. Numbers, alerts and a report you can
            send, not a second live dashboard.
          </p>
        </header>
      )}

      <Grid container spacing={2} sx={{ mb: 2 }}>
        {METRIKY.map(([klic, popisek, zdroj]) => (
          <Grid item xs={12} sm={6} md={4} xl={3} key={klic}>
            <Card data-driver-kpi={klic} sx={{ height: "100%", p: 2 }}>
              <Typography variant="caption" color="text.secondary">{popisek}</Typography>
              <Typography data-driver-value={klic} variant="h6" fontWeight={600}>
                {hodnota(model, klic, zdroj)}
              </Typography>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={2}>
        <Grid item xs={12} md={7}>
          <Card data-driver-alerts sx={{ height: "100%", p: 2 }}>
            <Typography variant="h6" fontWeight={600} sx={{ mb: 1 }}>Alert center</Typography>
            {model.alerts.length ? model.alerts.map((alert, i) => (
              <Box
                key={`${alert.kam || "alert"}-${alert.id || i}`}
                data-driver-alert={i}
                sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, py: 1.5 }}
              >
                <Typography variant="body2">{alert.text}</Typography>
                <Chip
                  size="small"
                  className="s4-chip"
                  color={alert.uroven === "pozor" ? "error" : "warning"}
                  label={alert.uroven === "pozor" ? "Alert" : "Warning"}
                />
              </Box>
            )) : (
              <Alert severity="success" data-driver-empty-state>
                No alerts. Nothing burns. A clear desk is a state, not a bug.
              </Alert>
            )}
          </Card>
        </Grid>

        <Grid item xs={12} md={5}>
          <Card data-driver-report sx={{ height: "100%", p: 2 }}>
            <Typography variant="h6" fontWeight={600} sx={{ mb: 1 }}>Weekly report</Typography>
            <Typography
              component="pre"
              className="s4-week-report"
              variant="body2"
              color="text.secondary"
            >
              {model.report}
            </Typography>
            <div className="s4-actions">
              <Button
                component="a"
                href={emailHref}
                data-driver-email
                variant="outlined"
                startIcon={<MailOutlineIcon />}
                sx={{ minHeight: 44 }}
              >
                Send by mail
              </Button>
              <Button
                data-driver-copy
                variant="text"
                startIcon={<ContentCopyIcon />}
                onClick={copyReport}
                sx={{ minHeight: 44 }}
              >
                Copy text
              </Button>
            </div>
            <Typography role="status" aria-live="polite" variant="caption" color="text.secondary">
              {kopie}
            </Typography>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
