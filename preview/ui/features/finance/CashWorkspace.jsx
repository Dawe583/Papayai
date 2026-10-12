import React from "react";
import { Grid } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

function CashPanel({ title, children }) {
  return (
    <VuiBox
      component="section"
      aria-label={title}
      variant="gradient"
      bgColor="dark"
      borderRadius="lg"
      boxShadow="md"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
      height="100%"
    >
      <VuiTypography component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </VuiBox>
  );
}

function CashList({ rows, valueKey, valueSuffix, emptyText }) {
  if (!rows.length) return <VuiTypography variant="body2" color="text">{emptyText}</VuiTypography>;
  return (
    <VuiBox component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
      {rows.map(row => (
        <VuiBox component="li" key={row.label} display="flex" justifyContent="space-between" gap={2} py={1}>
          <VuiTypography variant="body2" color="text">{row.label}</VuiTypography>
          <VuiTypography variant="body2" color="white" fontWeight="medium" sx={{ textAlign: "right" }}>
            {row[valueKey]} {valueSuffix}
          </VuiTypography>
        </VuiBox>
      ))}
    </VuiBox>
  );
}

export default function CashWorkspace({ cash }) {
  if (!cash) {
    return <VuiBox role="status" py={2}>Cash data is unavailable.</VuiBox>;
  }

  const metrics = Array.isArray(cash.metrics) ? cash.metrics : [];
  const income = Array.isArray(cash.income) ? cash.income : [];
  const forecast = Array.isArray(cash.forecast) ? cash.forecast : [];
  const runway = cash.runway || { value: "Unknown", label: "Runway unavailable" };

  return (
    <VuiBox component="section" aria-label="Cash data" data-cash-period={cash.periodLabel || ""}>
      <Grid container spacing={2.5}>
        <Grid item xs={12}>
          <CashPanel title="Current month">
            <VuiTypography variant="caption" color="text" display="block" mb={2}>
              Period: {cash.periodLabel}
            </VuiTypography>
            <Grid container spacing={1.5}>
              {metrics.map(metric => (
                <Grid item xs={12} sm={6} md={4} lg={3} key={metric.key}>
                  <VuiBox
                    component="article"
                    data-cash-value={metric.key}
                    borderRadius="lg"
                    sx={{ height: "100%", minHeight: 104, backgroundColor: "rgba(255,255,255,0.06)", p: 2 }}
                  >
                    <VuiTypography variant="caption" color="text" display="block" mb={1}>
                      {metric.label}
                    </VuiTypography>
                    <VuiTypography variant="h5" color="white" fontWeight="bold">
                      {metric.valueText} CZK
                    </VuiTypography>
                  </VuiBox>
                </Grid>
              ))}
            </Grid>
          </CashPanel>
        </Grid>
        <Grid item xs={12} md={6}>
          <CashPanel title="Paid income by month">
            <CashList rows={income} valueKey="amountText" valueSuffix="CZK" emptyText="No paid invoices in these months." />
          </CashPanel>
        </Grid>
        <Grid item xs={12} md={6}>
          <CashPanel title="Runway and forecast">
            <VuiTypography variant="h5" color="white" fontWeight="bold" mb={0.5}>
              {runway.value}
            </VuiTypography>
            <VuiTypography variant="caption" color="text" display="block" mb={2}>
              {runway.label}
            </VuiTypography>
            {cash.hasBalance
              ? <CashList rows={forecast} valueKey="balanceText" valueSuffix="CZK" emptyText="Forecast values are unavailable." />
              : <VuiTypography variant="body2" color="text">Add a balance to see the forecast.</VuiTypography>}
          </CashPanel>
        </Grid>
      </Grid>
    </VuiBox>
  );
}
