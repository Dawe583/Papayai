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
        Not displayed yet
      </VuiTypography>
      <VuiTypography variant="caption" color="text" display="block" mt={0.75}>
        Existing records stay in Papayai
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

export default function PreviewDashboard({ active, snapshot }) {
  const accountLabel = snapshot.ucet.prihlasen
    ? `Signed in as ${snapshot.ucet.uzivatel.mail || "Papayai account"}`
    : "No account is signed in.";
  const syncLabel = !snapshot.synchronizace.vazany
    ? "Sync is not connected."
    : snapshot.synchronizace.bezi
      ? "Data sync is in progress."
      : snapshot.synchronizace.fronta
        ? `${snapshot.synchronizace.fronta} changes are waiting to sync.`
        : "No changes are waiting to sync.";

  return (
    <VuiBox component="section" aria-label={`${active} workspace`}>
      <VuiTypography variant="h4" color="white" fontWeight="bold" mb={0.5}>
        {active}
      </VuiTypography>
      <VuiTypography variant="body2" color="text" mb={1}>
        Your workspace at a glance
      </VuiTypography>
      <VuiTypography variant="caption" color="text" display="block" mb={0.5}>
        {accountLabel}
      </VuiTypography>
      <VuiTypography variant="caption" color="text" display="block" mb={3}>
        {snapshot.pripraveno ? "Papayai data APIs are ready." : "Preparing Papayai data APIs."} {syncLabel}
      </VuiTypography>
      <Grid container spacing={2.5}>
        {summaries.map(title => (
          <Grid item xs={12} sm={6} lg={3} key={title}>
            <EmptySummary title={title} />
          </Grid>
        ))}
        <Grid item xs={12} lg={7}>
          <EmptyPanel title="Papayai workspace">
            Business records stay in the existing Papayai data layer. This page does not display them yet.
          </EmptyPanel>
        </Grid>
        <Grid item xs={12} lg={5}>
          <EmptyPanel title="Upcoming work">
            Deadlines and promises will appear here after their existing views are ported.
          </EmptyPanel>
        </Grid>
      </Grid>
    </VuiBox>
  );
}
