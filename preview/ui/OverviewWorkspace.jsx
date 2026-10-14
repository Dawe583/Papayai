import { useEffect, useState } from "react";
import Grid from "@mui/material/Grid";
import VuiBox from "components/VuiBox";
import {
  MetricCard,
  PublicSeoCard,
  RunwayCard,
  WelcomeCard,
} from "./OverviewCards.jsx";
import { RevenueChart, WorkloadCard } from "./OverviewCharts.jsx";
import { AgendaCard, ProjectsCard } from "./OverviewTables.jsx";
import { subscribeDataChanged } from "./data-events.js";

function readModel() {
  const api = window.Etalon?.obrazovky?.prehled;
  if (!api || typeof api.ctiModel !== "function") throw new Error("Papayai Overview data is unavailable");
  return api.ctiModel();
}

export default function OverviewWorkspace() {
  const [model, setModel] = useState(readModel);
  const [publicState, setPublicState] = useState(() => window.Etalon.seoPublicFeed.get());

  useEffect(() => {
    const unsubscribeData = subscribeDataChanged(() => setModel(readModel()));
    const feed = window.Etalon?.seoPublicFeed;
    const unsubscribeFeed = feed ? feed.subscribe(setPublicState) : null;
    return () => {
      unsubscribeData();
      if (unsubscribeFeed) unsubscribeFeed();
    };
  }, []);

  return (
    <VuiBox className="vision-react-surface overview-workspace" data-ui="vision-overview" minWidth={0}>
      <VuiBox mb={3}>
        <Grid container spacing={3}>
          {model.metrics.map((metric) => <MetricCard key={metric.key} metric={metric} />)}
        </Grid>
      </VuiBox>
      <VuiBox mb={3}>
        <Grid container spacing="18px">
          <Grid item xs={12} lg={12} xl={5}>
            <WelcomeCard date={model.date} />
          </Grid>
          <Grid item xs={12} lg={6} xl={3}>
            <RunwayCard runway={model.runway} />
          </Grid>
          <Grid item xs={12} lg={6} xl={4}>
            <PublicSeoCard state={publicState} />
          </Grid>
        </Grid>
      </VuiBox>
      <VuiBox mb={3}>
        <Grid container spacing={3}>
          <Grid item xs={12} lg={6} xl={7}>
            <RevenueChart model={model} />
          </Grid>
          <Grid item xs={12} lg={6} xl={5}>
            <WorkloadCard model={model} />
          </Grid>
        </Grid>
      </VuiBox>
      <Grid container spacing={3} direction="row" justifyContent="center" alignItems="stretch">
        <Grid item xs={12} md={6} lg={8} sx={{ minWidth: 0 }}>
          <ProjectsCard model={model} />
        </Grid>
        <Grid item xs={12} md={6} lg={4} sx={{ minWidth: 0 }}>
          <AgendaCard model={model} />
        </Grid>
      </Grid>
    </VuiBox>
  );
}
