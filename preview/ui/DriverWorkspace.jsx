import { useEffect, useState } from "react";
import Card from "@mui/material/Card";
import Grid from "@mui/material/Grid";
import Icon from "@mui/material/Icon";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiTypography from "components/VuiTypography";
import { IoWallet, IoStatsChart, IoDocumentText, IoBuild, IoGlobe, IoRocketSharp } from "react-icons/io5";
import { subscribeDataChanged } from "./data-events.js";

const metrics = [
  ["runway", "Runway days", "Runway days", IoRocketSharp],
  ["cash", "Cash this month", "cashMesic", IoWallet],
  ["overdue", "Overdue", "overdue", IoStatsChart],
  ["pipeline", "Weighted pipeline", "pipelineVazena", IoGlobe],
  ["tasks", "Tasks today", "ukolyDnes", IoBuild],
  ["contracts", "Contracts ending", "smlouvyKonci", IoDocumentText],
];

function readModel() {
  const api = window.Etalon?.ridic;
  if (!api) throw new Error("Papayai Driver data is unavailable");
  return { kpi: api.kpi(), alerts: api.alerty(), report: api.tydenniReport() };
}

function valueFor(model, key, source) {
  const value = model.kpi[source];
  if (key === "runway") return value == null ? "unknown" : `${value} days`;
  if (key === "cash" || key === "overdue" || key === "pipeline") {
    return `${window.Etalon.data.cislo(value || 0)} Kč`;
  }
  return String(value || 0);
}

export default function DriverWorkspace({ embedded = false }) {
  const [model, setModel] = useState(readModel);
  const [copyStatus, setCopyStatus] = useState("");

  useEffect(() => subscribeDataChanged(() => setModel(readModel())), []);

  async function copyReport() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(model.report);
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Copy is not available in this browser.");
    }
  }

  const emailHref = `mailto:?subject=Papayai%20weekly%20report&body=${encodeURIComponent(model.report)}`;

  return (
    <VuiBox
      className="vision-react-surface"
      data-ui="driver-overview"
      minWidth={0}
      minHeight={embedded ? undefined : "calc(100vh - 120px)"}
      px={embedded ? 0 : 3}
      py={embedded ? 0 : 3}
      sx={embedded ? undefined : { backgroundColor: "#030c1d", borderRadius: "20px" }}
    >
      {!embedded && (
        <VuiTypography component="h1" className="workspace-page-title" variant="h4" color="white" fontWeight="bold" mb={3}>
          Weekly review
        </VuiTypography>
      )}

      <VuiBox mb={3}>
        <Grid container spacing={3}>
          {metrics.map(([key, label, source, Glyph]) => (
            <Grid item xs={12} md={6} xl={3} key={key}>
              <Card data-driver-kpi={key} sx={{ height: "100%", p: 2.125 }}>
                <VuiBox display="flex" alignItems="center" justifyContent="space-between" gap={2}>
                  <VuiBox minWidth={0}>
                    <VuiTypography variant="caption" color="text" fontWeight="regular">
                      {label}
                    </VuiTypography>
                    <VuiTypography data-driver-value={key} variant="h5" color="white" fontWeight="bold" mt={0.5}>
                      {valueFor(model, key, source)}
                    </VuiTypography>
                  </VuiBox>
                  <VuiBox
                    aria-hidden="true"
                    display="flex"
                    alignItems="center"
                    justifyContent="center"
                    flex="0 0 auto"
                    width="3rem"
                    height="3rem"
                    borderRadius="lg"
                    bgColor="info"
                    color="white"
                  >
                    <Icon component={Glyph} fontSize="small" color="inherit" />
                  </VuiBox>
                </VuiBox>
              </Card>
            </Grid>
          ))}
        </Grid>
      </VuiBox>

      <Grid container spacing={3}>
        <Grid item xs={12} lg={7}>
          <Card data-driver-alerts sx={{ height: "100%" }}>
            <VuiTypography variant="lg" color="white" fontWeight="bold" mb={2}>
              Alert center
            </VuiTypography>
            {model.alerts.length ? model.alerts.map((alert, index) => (
              <VuiBox
                key={`${alert.kam || "alert"}-${alert.id || index}`}
                data-driver-alert={index}
                display="flex"
                alignItems="center"
                justifyContent="space-between"
                gap={2}
                py={1.5}
                borderBottom={index === model.alerts.length - 1 ? 0 : "1px solid rgba(226, 232, 240, 0.12)"}
              >
                <VuiTypography variant="button" color="white">{alert.text}</VuiTypography>
                <VuiTypography variant="caption" color={alert.uroven === "pozor" ? "error" : "warning"}>
                  {alert.uroven === "pozor" ? "Alert" : "Warning"}
                </VuiTypography>
              </VuiBox>
            )) : (
              <VuiBox data-driver-empty-state p={2} borderRadius="md" bgColor="secondary">
                <VuiTypography variant="button" color="white" fontWeight="bold">No alerts</VuiTypography>
                <VuiTypography variant="caption" color="text" display="block" mt={0.5}>
                  Nothing burns. A clear desk is a state, not a bug.
                </VuiTypography>
              </VuiBox>
            )}
          </Card>
        </Grid>

        <Grid item xs={12} lg={5}>
          <Card data-driver-report sx={{ height: "100%" }}>
            <VuiTypography variant="lg" color="white" fontWeight="bold" mb={2}>
              Weekly report
            </VuiTypography>
            <VuiTypography
              component="pre"
              variant="button"
              color="text"
              sx={{ m: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontFamily: "inherit" }}
            >
              {model.report}
            </VuiTypography>
            <VuiBox display="flex" flexWrap="wrap" alignItems="center" gap={1.5} mt={3}>
              <VuiButton component="a" data-driver-email href={emailHref} variant="outlined" color="white">
                Send by mail
              </VuiButton>
              <VuiButton data-driver-copy onClick={copyReport} variant="text" color="white">
                Copy text
              </VuiButton>
              <VuiTypography role="status" aria-live="polite" variant="caption" color="text">
                {copyStatus}
              </VuiTypography>
            </VuiBox>
          </Card>
        </Grid>
      </Grid>
    </VuiBox>
  );
}
