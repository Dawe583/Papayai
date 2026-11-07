import { useEffect, useMemo, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, Stack, TextField } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VisionCard from "../../components/VisionCard";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import ReactApexChart from "react-apexcharts";
import ScenariosWorkspace from "./ScenariosWorkspace";
import { visionColors } from "../../theme.js";
function Panel({ title, children }) {
  return (
    <VisionCard component="section" aria-label={title} borderRadius="xl" shadow="xxl" p={{ xs: 2, sm: 3 }} minWidth={0}>
      <VuiTypography component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>{title}</VuiTypography>
      {children}
    </VisionCard>
  );
}

function RunwayFigures({ model }) {
  const rows = [
    { label: "Account balance", value: model.hasBalance && model.balanceInputText ? `${model.balanceInputText} CZK` : "Not recorded", iconPath: "M21 18V6c0-1.1-.9-2-2-2H5C3.9 4 3 4.9 3 6v12c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zm-2 0H5V8h14v10zm-2-5h-3v3h3v-3z" },
    { label: "Committed income", value: `${model.committedTotalText} CZK`, iconPath: "M19 2l-2 1.5L15 2l-2 1.5L11 2 9 3.5 7 2 5 3.5 3 2v20l2-1.5L7 22l2-1.5 2 1.5 2-1.5 2 1.5 2-1.5 2 1.5V2zm-3 14H8v-2h8v2zm0-4H8v-2h8v2zm0-4H8V6h8v2z" },
    { label: "Weighted pipeline", value: `${model.weightedTotalText} CZK`, iconPath: "M3 17l6-6 4 4 8-8v4h2V4h-7v2h3.59L13 12.59l-4-4L1 16l2 1z" },
    { label: "Monthly outflow", value: `${model.outflow.totalText} CZK`, iconPath: "M16 18l2 2 6-6-6-6-2 2 2.59 2.59H10a8 8 0 00-8 8v2h2v-2a6 6 0 016-6h8.59L16 18z" }
  ];

  return (
    <VuiBox component="section" aria-label="Runway figures" mb={3}>
      <Grid container spacing={3}>
        {rows.map(row => (
          <Grid item xs={12} md={6} xl={3} key={row.label}>
            <VisionCard component="article" aria-label={`${row.label}: ${row.value}`} data-runway-figure={row.label} borderRadius="xl" shadow="xxl" sx={{ padding: "17px", height: "100%" }}>
              <VuiBox>
                <Grid container alignItems="center">
                  <Grid item xs={8}>
                    <VuiBox lineHeight={1}>
                      <VuiTypography component="span" data-runway-figure-title variant="caption" color="white" opacity={0.7} textTransform="capitalize" fontWeight="medium">
                        {row.label}
                      </VuiTypography>
                      <VuiTypography component="span" data-runway-figure-value variant="subtitle1" fontWeight="bold" color="white" display="block">
                        {row.value}
                      </VuiTypography>
                    </VuiBox>
                  </Grid>
                  <Grid item xs={4}>
                    <VuiBox
                      bgColor="#0075FF"
                      color="white"
                      width="3rem"
                      height="3rem"
                      marginLeft="auto"
                      borderRadius="lg"
                      display="flex"
                      justifyContent="center"
                      alignItems="center"
                      shadow="md"
                    >
                      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">
                        <path fill="currentColor" d={row.iconPath} />
                      </svg>
                    </VuiBox>
                  </Grid>
                </Grid>
              </VuiBox>
            </VisionCard>
          </Grid>
        ))}
      </Grid>
    </VuiBox>
  );
}

const currency = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

function chartOptions(months, colors, annotations) {
  return {
    chart: { toolbar: { show: false }, animations: { enabled: false } },
    tooltip: {
      theme: "dark",
      y: { formatter: value => Number.isFinite(value) ? `${currency.format(value)} CZK` : "Unknown" }
    },
    dataLabels: { enabled: false },
    stroke: { curve: "smooth", width: 3 },
    xaxis: {
      type: "category",
      categories: months.map(month => month.shortLabel || month.label),
      labels: { style: { colors: visionColors.text, fontSize: "10px" } },
      axisBorder: { show: false },
      axisTicks: { show: false }
    },
    yaxis: {
      labels: {
        style: { colors: visionColors.text, fontSize: "10px" },
        formatter: value => currency.format(value)
      }
    },
    legend: { show: false },
    grid: { strokeDashArray: 5, borderColor: "#56577A" },
    annotations: {
      ...annotations,
      xaxis: annotations?.xaxis || [],
      yaxis: annotations?.yaxis || [],
      points: annotations?.points || [],
      texts: annotations?.texts || [],
      images: annotations?.images || [],
      shapes: annotations?.shapes || []
    },
    fill: {
      type: "gradient",
      gradient: {
        shade: "dark",
        type: "vertical",
        shadeIntensity: 0,
        inverseColors: false,
        opacityFrom: 0.55,
        opacityTo: 0,
        stops: [0, 90, 100]
      },
      colors
    },
    colors
  };
}

function IncomeChart({ months }) {
  const series = useMemo(() => [
    { name: "Committed", data: months.map(month => Number.isFinite(month.committed) ? month.committed : null) },
    { name: "Weighted", data: months.map(month => Number.isFinite(month.weighted) ? month.weighted : null) }
  ], [months]);
  const options = useMemo(() => chartOptions(months, [visionColors.brand, visionColors.warning]), [months]);

  return (
    <div role="img" aria-label="Committed and weighted income across 12 months">
      <ReactApexChart type="area" series={series} options={options} width="100%" height={240} />
    </div>
  );
}

function BalanceChart({ months }) {
  const hasKnownBalance = months.some(month => Number.isFinite(month.balance));

  const series = useMemo(() => [{
    name: "Projected balance",
    data: months.map(month => Number.isFinite(month.balance) ? month.balance : null)
  }], [months]);
  const options = useMemo(() => chartOptions(months, [visionColors.brand], {
    yaxis: [{ y: 0, borderColor: visionColors.error, strokeDashArray: 5 }]
  }), [months]);
  if (!hasKnownBalance) return <VuiTypography role="status" variant="body2" color="text">Projected balances are unknown until an account balance is recorded.</VuiTypography>;

  return (
    <div role="img" aria-label="Projected account balance, including negative balances">
      <ReactApexChart type="area" series={series} options={options} width="100%" height={240} />
    </div>
  );
}

function BalanceForm({ model, actions }) {
  const [value, setValue] = useState(model.balanceInputText || "");
  const [message, setMessage] = useState("");
  const [clearOpen, setClearOpen] = useState(false);

  useEffect(() => {
    setValue(model.balanceInputText || "");
    setMessage("");
  }, [model.balanceInputText]);

  const save = event => {
    event.preventDefault();
    const saved = actions?.saveBalance?.(value);
    setMessage(saved ? "Balance saved as of today." : "Enter a positive amount up to 1,000,000,000 CZK.");
  };
  const clear = () => {
    const cleared = actions?.clearBalance?.();
    if (!cleared) return;
    setValue("");
    setMessage("Balance cleared. Runway is unavailable until a new balance is recorded.");
    setClearOpen(false);
  };

  return (
    <>
      <VuiTypography variant="body2" color="text" mb={2}>
        {model.hasBalance
          ? `Current recorded balance: ${model.balanceInputText} CZK${model.balanceDate !== "Not recorded" ? ` · entered ${model.balanceDate}` : ""}.`
          : "Enter the current account balance to calculate projected balances and runway."}
      </VuiTypography>
      <VuiBox component="form" aria-label="Starting account balance" onSubmit={save}>
        <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "stretch", sm: "flex-start" }} spacing={1.5}>
          <TextField
            label="Current account balance (CZK)"
            value={value}
            onChange={event => setValue(event.target.value)}
            inputProps={{ inputMode: "decimal" }}
            helperText="Enter a positive koruna amount. Decimals are rounded to whole korunas; zero is treated as unrecorded."
            fullWidth
            sx={theme => ({
              // Vision vynucuje bílý podklad MuiInputBase; text na něm měl kontrast jen 1,48:1.
              "& .MuiOutlinedInput-root": { backgroundColor: `${visionColors.dark} !important` },
              "& .MuiInputLabel-root": { color: theme.palette.text.onDark },
              "& .MuiInputLabel-root.Mui-focused": { color: theme.palette.primary.onDark },
              "& .MuiInputBase-input": { color: theme.palette.text.onDark },
              "& .MuiOutlinedInput-notchedOutline": { borderColor: theme.palette.primary.onDark },
              "& .MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline": { borderColor: theme.palette.primary.onDark },
              "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline": { borderColor: theme.palette.primary.onDark },
              "& .MuiFormHelperText-root": { color: theme.palette.text.onDark }
            })}
          />
          <Stack direction="row" spacing={1}>
            <Button type="submit" variant="contained" disabled={!value.trim()}>Save balance</Button>
            {model.hasBalance && <Button type="button" color="error" onClick={() => setClearOpen(true)}>Clear balance</Button>}
          </Stack>
        </Stack>
      </VuiBox>
      {message && <VuiTypography role={message.startsWith("Balance saved") ? "status" : "alert"} variant="caption" color={message.startsWith("Balance saved") ? "success" : "error"} display="block" mt={1}>{message}</VuiTypography>}
      <Dialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        aria-labelledby="clear-balance-title"
        PaperProps={{
          sx: {
            backgroundColor: visionColors.dark,
            backgroundImage: "none",
            border: "1px solid rgba(255,255,255,0.12)",
            color: visionColors.white,
            "--vision-text-on-dark": visionColors.textOnDark,
            "--vision-text-strong": visionColors.white
          }
        }}
      >
        <DialogTitle id="clear-balance-title" sx={{ color: visionColors.white }}>Clear recorded balance?</DialogTitle>
        <DialogContent><VuiTypography variant="body2" color="text">Runway and projected balances will become unknown until you record a new balance.</VuiTypography></DialogContent>
        <DialogActions>
          <Button onClick={() => setClearOpen(false)} sx={{ color: visionColors.text, "&:hover": { color: visionColors.white } }}>Cancel</Button>
          <Button onClick={clear} sx={{ color: visionColors.error, "&:hover": { color: visionColors.error } }}>Clear balance</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}


export default function RunwayWorkspace({ model, scenarioModel, actions }) {
  const [scenarioOpen, setScenarioOpen] = useState(false);
  if (!model) return <VuiBox role="status" py={2}>Runway data is unavailable.</VuiBox>;

  const months = Array.isArray(model.months) ? model.months : [];
  const outflows = Array.isArray(model.outflow?.items) ? model.outflow.items : [];

  return (
    <VuiBox component="section" aria-label="Runway projection">
      <Grid container spacing={2}>
        <Grid item xs={12}>
          <VisionCard component="section" aria-label="Runway outlook" borderRadius="xl" shadow="xxl" p={{ xs: 2, sm: 3 }}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} gap={2}>
              <VuiBox>
                <VuiTypography variant="caption" color="text" display="block" mb={0.5}>Projected account runway</VuiTypography>
                <VuiTypography component="h2" variant="h3" color="white" fontWeight="bold" data-runway-value>{model.value}</VuiTypography>
                <VuiTypography variant="body2" color="text" display="block" mt={0.5}>{model.label}</VuiTypography>
                {model.zeroDate && <VuiTypography variant="caption" color="text" display="block" mt={1}>Projected zero crossing: {model.zeroDate}</VuiTypography>}
              </VuiBox>
              <Button variant="contained" onClick={() => setScenarioOpen(true)} aria-label="Explore scenarios">Explore scenarios</Button>
            </Stack>
            {model.firstDeficit && (
              <VuiTypography role="status" variant="body2" color="warning" mt={2}>
                First projected deficit: {model.firstDeficit.month}, {model.firstDeficit.amountText} CZK below zero.
              </VuiTypography>
            )}
            {!model.hasBalance && <VuiTypography role="status" variant="body2" color="warning" mt={2}>The account balance is not recorded. Income and outflow are known; account balances and runway are not.</VuiTypography>}
          </VisionCard>
        </Grid>
        <Grid item xs={12}>
          <RunwayFigures model={model} />
        </Grid>
        <Grid item xs={12}>
          <Panel title="Starting balance">
            <BalanceForm model={model} actions={actions} />
          </Panel>
        </Grid>

        <Grid item xs={12} lg={6} xl={7} sx={{ minWidth: 0 }}>
          <Panel title="Monthly cash path">
            <VuiBox sx={{ width: "100%", minWidth: 0, overflow: "hidden", mb: 2 }}><BalanceChart months={months} /></VuiBox>
          </Panel>
        </Grid>
        <Grid item xs={12} lg={6} xl={5} sx={{ minWidth: 0 }}>
          <Panel title="Income confidence">
            <Stack direction="row" spacing={2} mb={1} flexWrap="wrap" useFlexGap>
              <VuiTypography variant="caption" color="text"><span style={{ color: visionColors.brand }}>●</span> Committed: {model.committedTotalText} CZK</VuiTypography>
              <VuiTypography variant="caption" color="text"><span style={{ color: visionColors.warning }}>●</span> Weighted: {model.weightedTotalText} CZK</VuiTypography>
              <VuiTypography variant="caption" color="text">Monthly outflow: {model.outflow.totalText} CZK</VuiTypography>
            </Stack>
            <VuiTypography variant="caption" color="text" display="block" mb={1}>Committed and weighted income are shown separately; weighted pipeline is not guaranteed cash.</VuiTypography>
            <VuiBox sx={{ width: "100%", minWidth: 0, overflow: "hidden" }}>
              <IncomeChart months={months} />
            </VuiBox>
          </Panel>
        </Grid>
        <Grid item xs={12} md={6} lg={8} sx={{ minWidth: 0 }}>
          <Panel title="Twelve-month runway">
            <VuiBox sx={{ overflowX: "auto", maxWidth: "100%" }}>
              <VuiBox component="table" aria-label="Twelve-month runway" sx={{ width: "100%", minWidth: 620, borderCollapse: "collapse" }}>
                <thead><tr>{["Month", "Committed", "Weighted", "Outflow", "Balance"].map(label => <th key={label} scope="col" style={{ textAlign: label === "Month" ? "left" : "right", padding: "8px 6px" }}><VuiTypography variant="caption" color="text">{label}</VuiTypography></th>)}</tr></thead>
                <tbody>
                  {months.map(month => (
                    <tr key={month.label} data-runway-month={month.label}>
                      <th scope="row" style={{ textAlign: "left", padding: "10px 6px", borderTop: "1px solid rgba(255,255,255,0.08)" }}><VuiTypography variant="body2" color="text">{month.label}</VuiTypography></th>
                      <td style={{ padding: "10px 6px", textAlign: "right", borderTop: "1px solid rgba(255,255,255,0.08)" }}><VuiTypography variant="body2" color="white">{month.committedText}</VuiTypography></td>
                      <td style={{ padding: "10px 6px", textAlign: "right", borderTop: "1px solid rgba(255,255,255,0.08)" }}><VuiTypography variant="body2" color="text">{month.weightedText}</VuiTypography></td>
                      <td style={{ padding: "10px 6px", textAlign: "right", borderTop: "1px solid rgba(255,255,255,0.08)" }}><VuiTypography variant="body2" color="text">{month.outflowText}</VuiTypography></td>
                      <td style={{ padding: "10px 6px", textAlign: "right", borderTop: "1px solid rgba(255,255,255,0.08)" }}><VuiTypography variant="body2" color={month.balance !== null && month.balance < 0 ? "error" : "white"} fontWeight="medium">{model.hasBalance ? month.balanceText : "Unknown"}</VuiTypography></td>
                    </tr>
                  ))}
                </tbody>
              </VuiBox>
            </VuiBox>
          </Panel>
        </Grid>
        <Grid item xs={12} md={6} lg={4} sx={{ minWidth: 0 }}>
          <Panel title="Monthly outflow">
            <VuiTypography variant="h5" color="white" fontWeight="bold" mb={1}>{model.outflow.totalText} CZK</VuiTypography>
            <VuiTypography variant="caption" color="text" display="block" mb={1}>The model subtracts these recurring and reserved outflows each month.</VuiTypography>
            {outflows.map(item => (
              <VuiBox key={item.label} display="flex" justifyContent="space-between" gap={2} py={1} sx={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
                <VuiTypography variant="body2" color="text">{item.label}</VuiTypography>
                <VuiTypography variant="body2" color="white" fontWeight="medium">{item.amountText} CZK</VuiTypography>
              </VuiBox>
            ))}
          </Panel>
        </Grid>
      </Grid>
      <ScenariosWorkspace open={scenarioOpen} onClose={() => setScenarioOpen(false)} model={scenarioModel} actions={actions} />
    </VuiBox>
  );
}
