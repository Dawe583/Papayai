import { useEffect, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, Stack, TextField } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import ScenariosWorkspace from "./ScenariosWorkspace";
import { visionColors } from "../../theme.js";
const isLightTheme = theme => theme.palette.dark.body !== visionColors.body;
function Panel({ title, children }) {
  return (
    <VuiBox component="section" aria-label={title} variant="gradient" bgColor="dark" borderRadius="lg" boxShadow="md" p={{ xs: 2, sm: 3 }} minWidth={0}>
      <VuiTypography component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>{title}</VuiTypography>
      {children}
    </VuiBox>
  );
}

function RunwayFigures({ model }) {
  const rows = [
    { label: "Account balance", value: model.hasBalance && model.balanceInputText ? `${model.balanceInputText} CZK` : "Not recorded" },
    { label: "Committed income", value: `${model.committedTotalText} CZK` },
    { label: "Weighted pipeline", value: `${model.weightedTotalText} CZK` },
    { label: "Monthly outflow", value: `${model.outflow.totalText} CZK` }
  ];

  return (
    <VuiBox
      component="section"
      aria-label="Runway figures"
      sx={{ py: 1, borderTop: `1px solid ${visionColors.brand}`, borderBottom: "1px solid rgba(255,255,255,0.12)" }}
    >
      <VuiTypography component="h2" variant="button" fontWeight="bold" display="block" mb={1.5} sx={{ color: theme => isLightTheme(theme) ? visionColors.dark : visionColors.white }}>
        Financial position
      </VuiTypography>
      <VuiBox
        component="dl"
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
          gap: { xs: 1.5, md: 2 },
          m: 0
        }}
      >
        {rows.map(row => (
          <VuiBox key={row.label} component="div" sx={{ minWidth: 0, pl: 1.5, borderLeft: "1px solid rgba(255,255,255,0.14)" }}>
            <VuiTypography component="dt" variant="caption" display="block" sx={{ color: theme => isLightTheme(theme) ? visionColors.dark : visionColors.text }}>
              {row.label}
            </VuiTypography>
            <VuiTypography component="dd" variant="h6" fontWeight="bold" sx={{ color: theme => isLightTheme(theme) ? visionColors.dark : visionColors.white, m: 0, overflowWrap: "anywhere" }}>
              {row.value}
            </VuiTypography>
          </VuiBox>
        ))}
      </VuiBox>
    </VuiBox>
  );
}

function IncomeChart({ months }) {
  const width = 1000;
  const height = 250;
  const left = 48;
  const right = 20;
  const top = 18;
  const baseline = 192;
  const maxValue = Math.max(1, ...months.flatMap(month => [month.committed, month.weighted]));
  const usableWidth = width - left - right;
  const groupWidth = months.length ? usableWidth / months.length : usableWidth;
  const barWidth = Math.max(4, Math.min(22, (groupWidth - 12) / 2));
  const plotHeight = baseline - top;

  return (
    <svg role="img" aria-label="Committed and weighted income across 12 months" viewBox={`0 0 ${width} ${height}`} style={{ display: "block", width: "100%", height: "auto" }}>
      <line x1={left} y1={baseline} x2={width - right} y2={baseline} stroke={visionColors.text} strokeOpacity="0.25" />
      <line x1={left} y1={top} x2={left} y2={baseline} stroke={visionColors.text} strokeOpacity="0.15" />
      {months.map((month, index) => {
        const center = left + groupWidth * (index + 0.5);
        const committedHeight = month.committed / maxValue * plotHeight;
        const weightedHeight = month.weighted / maxValue * plotHeight;
        return (
          <g key={month.label} aria-hidden="true">
            <rect x={center - barWidth - 2} y={baseline - committedHeight} width={barWidth} height={committedHeight} rx="3" fill={visionColors.brand} />
            <rect x={center + 2} y={baseline - weightedHeight} width={barWidth} height={weightedHeight} rx="3" fill={visionColors.warning} />
            <text x={center} y={baseline + 24} textAnchor="middle" fill={visionColors.text} opacity="0.75" fontSize="13">{month.shortLabel}</text>
          </g>
        );
      })}
    </svg>
  );
}

function BalanceChart({ months }) {
  const values = months.map(month => month.balance);
  const known = values.filter(Number.isFinite);
  if (!known.length) return <VuiTypography role="status" variant="body2" color="text">Projected balances are unknown until an account balance is recorded.</VuiTypography>;

  const width = 1000;
  const height = 210;
  const left = 48;
  const right = 20;
  const top = 16;
  const bottom = 166;
  const min = Math.min(0, ...known);
  const max = Math.max(0, ...known);
  const span = max - min || 1;
  const x = index => left + index * (width - left - right) / Math.max(1, months.length - 1);
  const y = value => top + (max - value) / span * (bottom - top);
  const points = months.map((month, index) => Number.isFinite(month.balance) ? `${x(index)},${y(month.balance)}` : null).filter(Boolean);
  const zeroY = y(0);

  return (
    <svg role="img" aria-label="Projected account balance, including negative balances" viewBox={`0 0 ${width} ${height}`} style={{ display: "block", width: "100%", height: "auto" }}>
      <line x1={left} y1={zeroY} x2={width - right} y2={zeroY} stroke={visionColors.error} strokeDasharray="5 5" strokeOpacity="0.8" />
      {points.length > 1 && <polyline points={points.join(" ")} fill="none" stroke={visionColors.brand} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />}
      {months.map((month, index) => Number.isFinite(month.balance) && (
        <g key={month.label} aria-hidden="true">
          <circle cx={x(index)} cy={y(month.balance)} r="5" fill={month.balance < 0 ? visionColors.error : visionColors.brand} />
          <text x={x(index)} y={bottom + 24} textAnchor="middle" fill={visionColors.text} opacity="0.75" fontSize="13">{month.shortLabel}</text>
        </g>
      ))}
    </svg>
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
            "--vision-text-on-dark": visionColors.textOnDark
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
          <VuiBox component="section" aria-label="Runway outlook" variant="gradient" bgColor="dark" borderRadius="lg" boxShadow="md" p={{ xs: 2, sm: 3 }}>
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
          </VuiBox>
        </Grid>
        <Grid item xs={12}>
          <RunwayFigures model={model} />
        </Grid>
        <Grid item xs={12}>
          <Panel title="Starting balance">
            <BalanceForm model={model} actions={actions} />
          </Panel>
        </Grid>

        <Grid item xs={12} lg={7} sx={{ minWidth: 0 }}>
          <Panel title="Monthly cash path">
            <VuiBox sx={{ width: "100%", minWidth: 0, overflow: "hidden", mb: 2 }}><BalanceChart months={months} /></VuiBox>
          </Panel>
        </Grid>
        <Grid item xs={12} lg={5} sx={{ minWidth: 0 }}>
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
        <Grid item xs={12} lg={12} sx={{ minWidth: 0 }}>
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
        <Grid item xs={12} lg={12} sx={{ minWidth: 0 }}>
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
