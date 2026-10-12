import React from "react";
import { Grid } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

function Panel({ title, children }) {
  return (
    <VuiBox
      component="article"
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

function ValueRows({ rows, valueKey, label }) {
  if (!rows.length) {
    return <VuiTypography role="status" variant="body2" color="text">No {label.toLowerCase()} values available.</VuiTypography>;
  }

  return (
    <VuiBox component="ul" aria-label={label} sx={{ listStyle: "none", p: 0, m: 0 }}>
      {rows.map((row, index) => (
        <VuiBox component="li" key={`${row.label}-${index}`} display="flex" justifyContent="space-between" gap={2} py={1}>
          <VuiTypography variant="body2" color="text">{row.label}</VuiTypography>
          <VuiTypography variant="body2" color="white" fontWeight="medium" sx={{ textAlign: "right" }}>
            {row[valueKey]} CZK
          </VuiTypography>
        </VuiBox>
      ))}
    </VuiBox>
  );
}

export default function RunwayWorkspace({ overview }) {
  if (!overview) {
    return <VuiBox role="status" py={2}>Runway data is unavailable.</VuiBox>;
  }

  const income = Array.isArray(overview.income) ? overview.income : [];
  const forecast = Array.isArray(overview.forecast) ? overview.forecast : [];
  const hasBalance = Boolean(overview.cash?.hasBalance);

  return (
    <VuiBox component="section" aria-label="Runway details">
      <Grid container spacing={2.5}>
        <Grid item xs={12} md={4}>
          <Panel title="Runway">
            {overview.runway && (
              <>
                <VuiTypography variant="h4" color="white" fontWeight="bold" data-runway-value>
                  {overview.runway.value}
                </VuiTypography>
                <VuiTypography variant="caption" color="text" display="block" mt={0.5}>
                  {overview.runway.label}
                </VuiTypography>
              </>
            )}
          </Panel>
        </Grid>
        <Grid item xs={12} md={4}>
          <Panel title="Income">
            <ValueRows rows={income} valueKey="amountText" label="Income by month" />
          </Panel>
        </Grid>
        <Grid item xs={12} md={4}>
          <Panel title="Forecast">
            {!hasBalance
              ? <VuiTypography role="status" variant="body2" color="text">Add a balance to see the forecast.</VuiTypography>
              : <ValueRows rows={forecast} valueKey="balanceText" label="Forecast balance by month" />}
          </Panel>
        </Grid>
      </Grid>
    </VuiBox>
  );
}
