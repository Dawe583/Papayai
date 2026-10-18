import React, { useEffect, useState, useSyncExternalStore } from "react";
import { Alert, Button, CssBaseline, ThemeProvider } from "@mui/material";
import VuiBox from "./vendor/vision-ui/src/components/VuiBox";
import VisionSidenav from "./components/VisionSidenav";
import VisionNavbar from "./components/VisionNavbar";
import PreviewDashboard from "./components/PreviewDashboard";
import { resolveRoute, routeTarget } from "./route-registry.mjs";
import { visionTheme } from "./theme.js";
import {
  VisionUIControllerProvider,
  useVisionUIController,
  setMiniSidenav,
  setTransparentSidenav,
} from "./vendor/vision-ui/src/context";

function AppShell({ snapshot, runtime }) {
  const [controller, dispatch] = useVisionUIController();
  const { miniSidenav } = controller;
  const [active, setActive] = useState(() => {
    const routeId = window.location.hash.slice(1).split(":")[0];
    return routeId ? routeTarget(routeId) : "Overview";
  });
  const [selectedClientId, setSelectedClientId] = useState(() => {
    const [routeId, id] = window.location.hash.slice(1).split(":");
    const route = resolveRoute(routeId);
    return (route.id === "klient" || route.id === "klient-plus" || route.id === "klienti") && id ? id : null;
  });
  const [jobPrefill, setJobPrefill] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updatePending, setUpdatePending] = useState(false);
  const [reloadRequired, setReloadRequired] = useState(false);

  useEffect(() => {
    const syncLayout = () => setMiniSidenav(dispatch, window.innerWidth < 1200);
    setTransparentSidenav(dispatch, false);
    syncLayout();
    window.addEventListener("resize", syncLayout);
    return () => window.removeEventListener("resize", syncLayout);
  }, [dispatch]);

  useEffect(() => {
    const onHashChange = () => {
      const [routeId, id] = window.location.hash.slice(1).split(":");
      const route = resolveRoute(routeId || "prehled");
      setActive(routeId ? routeTarget(routeId) : "Overview");
      setSelectedClientId((route.id === "klient" || route.id === "klient-plus" || route.id === "klienti") && id ? id : null);
      setMobileOpen(false);
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  useEffect(() => {
    const onUpdateAvailable = () => {
      setUpdateAvailable(true);
      setUpdatePending(false);
      setReloadRequired(false);
    };
    const onUpdated = () => {
      setUpdateAvailable(false);
      setUpdatePending(false);
      setReloadRequired(false);
    };
    const onUpdateActivated = () => {
      setUpdateAvailable(false);
      setUpdatePending(false);
      setReloadRequired(true);
    };
    window.addEventListener("papayai:pwa-update-available", onUpdateAvailable);
    window.addEventListener("papayai:pwa-updated", onUpdated);
    window.addEventListener("papayai:pwa-update-activated", onUpdateActivated);
    if (window.PapayaiPWA?.isUpdateAvailable?.()) onUpdateAvailable();
    return () => {
      window.removeEventListener("papayai:pwa-update-available", onUpdateAvailable);
      window.removeEventListener("papayai:pwa-updated", onUpdated);
      window.removeEventListener("papayai:pwa-update-activated", onUpdateActivated);
    };
  }, []);

  const requestUpdate = () => {
    if (reloadRequired) {
      window.location.reload();
      return;
    }
    const requested = window.PapayaiPWA?.applyUpdate?.() === true;
    setUpdatePending(requested);
  };

  const navigate = (label, id) => {
    const route = resolveRoute(label);
    const destination = routeTarget(label);
    if (route.status === "unavailable") {
      setActive(destination);
      setSelectedClientId(null);
      setMobileOpen(false);
      return;
    }
    const clientRoute = route.id === "klient" || route.id === "klient-plus" || route.id === "klienti" || route.id === "clients";
    setActive(destination);
    setSelectedClientId(clientRoute && typeof id === "string" ? id : null);
    setMobileOpen(false);
  };
  const handleAcceptedAction = (id, action) => {
    const result = runtime.akcePrijateNabidky(id, action);
    if (action === "start-job" && result && typeof result === "object") {
      setJobPrefill(result);
      navigate("Jobs");
      return true;
    }
    return result;
  };
  const openNavigation = () => {
    if (window.innerWidth < 1440) setMobileOpen(true);
    else setMiniSidenav(dispatch, !miniSidenav);
  };

  return (
    <VuiBox data-ui="vision-ready" minHeight="100vh" sx={{ backgroundColor: "transparent" }}>
      <VisionSidenav
        active={active}
        onNavigate={navigate}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />
      <VuiBox
        component="main"
        minHeight="100vh"
        px={{ xs: 2, sm: 3, xl: 4 }}
        pb={4}
        sx={{ ml: { xs: 0, xl: miniSidenav ? "120px" : "274px" } }}
      >
        <VisionNavbar
          active={active}
          onMenu={openNavigation}
          searchQuery={snapshot.search?.query || ""}
          onSearchQueryChange={runtime.nastavDotazHledani}
          onSearchSubmit={() => navigate("hledani")}
        />
        {(updateAvailable || reloadRequired) && (
          <Alert
            severity="info"
            role="status"
            aria-live="polite"
            action={(
              <Button color="inherit" size="small" disabled={updatePending} onClick={requestUpdate}>
                {reloadRequired ? "Reload to update" : updatePending ? "Updating..." : "Update now"}
              </Button>
            )}
            sx={{ mb: 2, alignItems: "center" }}
          >
            {reloadRequired
              ? "An update was installed in another tab. Reload Papayai to use the new version."
              : "A new Papayai version is ready."}
          </Alert>
        )}
        <PreviewDashboard
          active={active}
          snapshot={snapshot}
          finance={runtime.finance}
          clientId={selectedClientId}
          clientDetail={selectedClientId ? runtime.ctiKlienta(selectedClientId) : null}
          onNavigate={navigate}
          onOwnerFilter={runtime.nastavFiltrZakazek}
          onJobLookup={runtime.ctiZakazku}
          onJobFieldSave={runtime.ulozPoleZakazky}
          onAssignJobOwner={runtime.assignJobOwner}
          onMoveJobToPhase={runtime.moveJobToPhase}
          onSchedulePipelineFollowup={runtime.schedulePipelineFollowup}
          onRecordPipelineOutcome={runtime.recordPipelineOutcome}
          onSetPipelineLeadSource={runtime.setPipelineLeadSource}
          onCreateJob={runtime.vytvorZakazku}
          onCreateClient={runtime.vytvorKlienta}
          onProposalFilter={runtime.nastavFiltrNabidek}
          onCreateProposal={runtime.vytvorNabidku}
          onSetProposalStatus={runtime.nastavStavNabidky}
          onRejectProposal={runtime.odmitniNabidku}
          onAcceptedAction={handleAcceptedAction}
          jobPrefill={jobPrefill}
          onJobPrefillConsumed={() => setJobPrefill(null)}
          onPromiseOwnerFilter={runtime.nastavFiltrSlibu}
          onTogglePromise={runtime.togglePromise}
          onAssignPromiseOwner={runtime.assignPromiseOwner}
          onCreatePromise={runtime.vytvorSlib}
          onCapture={runtime.vytvorZapis}
          onSearchQueryChange={runtime.nastavDotazHledani}
          onSearchScopeChange={runtime.nastavRozsahHledani}
        />
      </VuiBox>
    </VuiBox>
  );
}

export default function App({ runtime }) {
  const snapshot = useSyncExternalStore(runtime.odber, runtime.cti);
  const identity = snapshot.ucet.uzivatel.uid || "signed-out";

  useEffect(() => {
    runtime.spust().catch(error => console.error("Papayai startup failed", error));
  }, [runtime]);

  return (
    <ThemeProvider theme={visionTheme}>
      <CssBaseline />
      <VisionUIControllerProvider>
        <AppShell key={identity} snapshot={snapshot} runtime={runtime} />
      </VisionUIControllerProvider>
    </ThemeProvider>
  );
}
