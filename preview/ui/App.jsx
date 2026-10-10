import React, { useEffect, useState, useSyncExternalStore } from "react";
import { CssBaseline, ThemeProvider } from "@mui/material";
import VuiBox from "./vendor/vision-ui/src/components/VuiBox";
import VisionSidenav from "./components/VisionSidenav";
import VisionNavbar from "./components/VisionNavbar";
import PreviewDashboard from "./components/PreviewDashboard";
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
  const [active, setActive] = useState("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const syncLayout = () => setMiniSidenav(dispatch, window.innerWidth < 1200);
    setTransparentSidenav(dispatch, false);
    syncLayout();
    window.addEventListener("resize", syncLayout);
    return () => window.removeEventListener("resize", syncLayout);
  }, [dispatch]);

  const navigate = label => {
    setActive(label);
    setMobileOpen(false);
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
        <VisionNavbar active={active} onMenu={openNavigation} />
        <PreviewDashboard active={active} snapshot={snapshot} onNavigate={navigate} onOwnerFilter={runtime.nastavFiltrZakazek} onJobLookup={runtime.ctiZakazku} onJobFieldSave={runtime.ulozPoleZakazky} onCreateClient={runtime.vytvorKlienta} />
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
