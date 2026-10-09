import React from "react";
import Grid from "@mui/material/Grid";
import VuiBox from "../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../vendor/vision-ui/src/components/VuiTypography";

const summaries = ["Open jobs", "Cash", "Runway", "Next deadline"];

function EmptySummary({ title }) {
  return (
    <VuiBox variant="gradient" bgColor="dark" borderRadius="lg" boxShadow="md" p={2.5} minHeight={132}>
      <VuiTypography variant="caption" color="text" fontWeight="medium" display="block" mb={1.5}>
        {title}
      </VuiTypography>
      <VuiTypography variant="button" color="white" fontWeight="bold" display="block">
        No data loaded
      </VuiTypography>
      <VuiTypography variant="caption" color="text" display="block" mt={0.75}>
        Live account data only
      </VuiTypography>
    </VuiBox>
  );
}

function EmptyPanel({ title, children }) {
  return (
    <VuiBox variant="gradient" bgColor="dark" borderRadius="lg" boxShadow="md" p={3} minHeight={220}>
      <VuiTypography variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      <VuiTypography variant="caption" color="text" display="block">
        {children}
      </VuiTypography>
    </VuiBox>
  );
}

export default function PreviewDashboard({ active }) {
  return (
    <VuiBox component="section" aria-label={`${active} workspace`}>
      <VuiTypography variant="h4" color="white" fontWeight="bold" mb={0.5}>
        {active}
      </VuiTypography>
      <VuiTypography variant="body2" color="text" mb={3}>
        Your workspace at a glance
      </VuiTypography>
      <Grid container spacing={2.5}>
        {summaries.map(title => (
          <Grid item xs={12} sm={6} lg={3} key={title}>
            <EmptySummary title={title} />
          </Grid>
        ))}
        <Grid item xs={12} lg={7}>
          <EmptyPanel title="Papayai workspace">
            No sample business data is shown in this preview. Connect the existing account to load live data.
          </EmptyPanel>
        </Grid>
        <Grid item xs={12} lg={5}>
          <EmptyPanel title="Upcoming work">
            Deadlines and promises will appear here when account data is connected.
          </EmptyPanel>
        </Grid>
      </Grid>
    </VuiBox>
  );
}
