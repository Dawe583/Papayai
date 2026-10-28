import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Alert, Button, CssBaseline, ThemeProvider } from "@mui/material";
import VuiBox from "./vendor/vision-ui/src/components/VuiBox";
import VisionSidenav from "./components/VisionSidenav";
import VisionNavbar from "./components/VisionNavbar";
import PreviewDashboard from "./components/PreviewDashboard";
import AuthWorkspace from "./features/auth/AuthWorkspace";
import FirstRunWorkspace from "./features/auth/FirstRunWorkspace";
import { resolveRoute, routeTarget } from "./route-registry.mjs";
import { visionTheme } from "./theme.js";
import {
  VisionUIControllerProvider,
  useVisionUIController,
  setMiniSidenav,
  setTransparentSidenav,
} from "./vendor/vision-ui/src/context";

function AppShell({ snapshot, runtime, colorMode }) {
  const [controller, dispatch] = useVisionUIController();
  const { miniSidenav } = controller;
  const [active, setActive] = useState(() => {
    const routeId = window.location.hash.slice(1).split(":")[0];
    if (routeId) return routeTarget(routeId);
    /* Legacy app.js pouští Úvod na přístroji, který ho ještě neviděl
       (`preview/app.js:3350`, prvniPohled), a teprve po "Start the
       device" se příznak uvidel zavře. Bez toho by první otevření
       Vision pláště začínalo prázdným Přehledem, tedy obrazovkou,
       která nemá co ukázat. */
    /* Brána má přednost před prvním spuštěním: kdo nemá relaci, nemá
       dovnitř ani poprvé (`prvniPohled` v preview/app.js:3350 vrací
       nejdřív prihlaseni). Úvod proto vidí jen přihlášený přístroj,
       který ho ještě neviděl, a plášť mu místo Přehledu ukáže, co po
       něm appka chce. */
    const firstRun = snapshot.uvod?.started === false && snapshot.ucet?.prihlasen === true;
    return firstRun ? "First run" : "Overview";
  });
  const [selectedClientId, setSelectedClientId] = useState(() => {
    const [routeId, id] = window.location.hash.slice(1).split(":");
    const route = resolveRoute(routeId);
    return (route.id === "klient" || route.id === "klient-plus" || route.id === "klienti") && id ? id : null;
  });
  const [jobPrefill, setJobPrefill] = useState(null);
  const [promiseCreateClientId, setPromiseCreateClientId] = useState(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updatePending, setUpdatePending] = useState(false);
  const [reloadRequired, setReloadRequired] = useState(false);
  const [isOnline, setIsOnline] = useState(() => window.navigator.onLine !== false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installPending, setInstallPending] = useState(false);
  const installPromptRef = useRef(null);

  useEffect(() => {
    const syncLayout = () => setMiniSidenav(dispatch, window.innerWidth < 1200);
    setTransparentSidenav(dispatch, false);
    syncLayout();
    window.addEventListener("resize", syncLayout);
    return () => window.removeEventListener("resize", syncLayout);
  }, [dispatch]);
  useEffect(() => {
    const syncConnection = () => setIsOnline(window.navigator.onLine !== false);
    window.addEventListener("online", syncConnection);
    window.addEventListener("offline", syncConnection);
    return () => {
      window.removeEventListener("online", syncConnection);
      window.removeEventListener("offline", syncConnection);
    };
  }, []);
  useEffect(() => {
    const captureInstallPrompt = event => {
      event.preventDefault();
      installPromptRef.current = event;
      setInstallPrompt(event);
    };
    const clearInstallPrompt = () => {
      installPromptRef.current = null;
      setInstallPrompt(null);
      setInstallPending(false);
    };
    window.addEventListener("beforeinstallprompt", captureInstallPrompt);
    window.addEventListener("appinstalled", clearInstallPrompt);
    return () => {
      window.removeEventListener("beforeinstallprompt", captureInstallPrompt);
      window.removeEventListener("appinstalled", clearInstallPrompt);
    };
  }, []);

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
  const requestInstall = async () => {
    const prompt = installPromptRef.current;
    if (!prompt || installPending) return;
    installPromptRef.current = null;
    setInstallPending(true);
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch (error) {
      console.error("the browser install prompt did not complete:", error);
    } finally {
      setInstallPrompt(null);
      setInstallPending(false);
    }
  };

  const navigate = (label, id) => {
    const route = resolveRoute(label);
    const destination = routeTarget(label);
    if (route.id !== "sliby") setPromiseCreateClientId(null);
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
  const handleNewJobForClient = id => {
    const client = runtime.ctiKlienta(id);
    if (!client) return false;
    setJobPrefill({ clientId: client.id });
    navigate("Jobs");
    return true;
  };
  const handlePromiseForClient = id => {
    const client = runtime.ctiKlienta(id);
    if (!client) return false;
    setPromiseCreateClientId(client.id);
    navigate("Promises");
    return true;
  };
  const handleWorkAction = id => {
    const result = runtime.openWorkAction(id);
    if (result?.status === "opened") navigate(result.route);
    return result;
  };
  const workActions = {
    onOpenAction: handleWorkAction,
    onFileInbox: runtime.confirmWorkInbox,
    onUndoInbox: runtime.undoWorkInbox,
    onNavigate: navigate,
    onPeriodChange: runtime.nastavReportPeriod
  };
  const githubActions = {
    onConnect: token => runtime.github.connect(token),
    onImport: () => runtime.github.import(),
    onDisconnect: confirmed => runtime.github.disconnect(confirmed)
  };
  /* Nastavení a Data. Zápisy jdou přes runtime.settings, který používá
     stejné datové cesty jako legacy obrazovka (D.nastav, D.nastavGh,
     D.export, D.import, D.vycisti), takže se nic neobchází ani
     needituje mimo frontu změn. */
  const settingsActions = {
    onSettingCommit: (key, value) => runtime.settings.ulozNastaveni(key, value),
    onSettingChange: (key, value) => runtime.settings.nastavPrepinac(key, value),
    onRuleChange: (key, enabled) => runtime.settings.nastavPravidlo(key, enabled),
    onRenamePerson: (id, name) => runtime.settings.premenujCloveka(id, name),
    onSignOut: () => runtime.auth.signOut(),
    onDockSlotSelect: index => runtime.settings.vyberSlot(index),
    onNavigate: label => {
      const route = resolveRoute(label);
      if (route.id) navigate(route.id);
    },
    onSyncNow: () => runtime.sync.sendAll(),
    onAutomationTest: () => runtime.settings.otestujAutomatizaci(),
    onExportBackup: () => runtime.settings.ulozZalohu(),
    onRestoreBackup: async file => {
      if (!file) return false;
      return runtime.settings.obnovZalohu(await file.text());
    },
    onImportInvoices: file => runtime.settings.nactiFaktury(file),
    onRestoreSessionBackup: () => runtime.settings.obnovZalohuSession(),
    onEraseEverything: () => runtime.settings.vymazVse(),
    onSortCollections: (key, direction) => runtime.settings.seradKolekce(key, direction),
    onCollectionPage: page => runtime.settings.strankaKolekci(page)
  };
  /* První spuštění zapisuje dvě čísla a jméno a zavírá příznak uvidel;
     po úspěchu vede na Přehled, ne na Úvod znovu. */
  const firstRunActions = {
    onStart: values => {
      const ok = runtime.settings.zacniUvod(values);
      if (ok) navigate("Overview");
      return ok;
    },
    onSignIn: () => navigate("Sign in")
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
          titleColor={colorMode === "light" ? "dark" : "white"}
        />
        {!isOnline && (
          <Alert severity="warning" role="status" aria-live="polite" sx={{ mb: 2, alignItems: "center" }}>
            Offline. Reconnect to restore live account sync.
          </Alert>
        )}
        {installPrompt && (
          <Alert
            severity="info"
            role="status"
            aria-live="polite"
            action={(
              <Button color="inherit" size="small" disabled={installPending} onClick={requestInstall}>
                {installPending ? "Opening..." : "Install Papayai"}
              </Button>
            )}
            sx={{ mb: 2, alignItems: "center" }}
          >
            {installPending ? "Choose whether to install Papayai." : "Add Papayai to this device for a dedicated app window."}
          </Alert>
        )}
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
        {resolveRoute(active).id === "prihlaseni" ? (
          /* Přihlášení je jediná trasa, která se kreslí mimo společný
             panel, takže neměla data-route-id ani data-route-status.
             Bez nich ji žádná kontrola pokrytí nevidí a vypadá jako
             chybějící obrazovka. Obal je týž jako u ostatních tras. */
          <VuiBox
            component="section"
            aria-label="Sign in route"
            data-route-id="prihlaseni"
            data-route-status={resolveRoute("prihlaseni").status}
            data-route-target="prihlaseni"
          >
            <AuthWorkspace
              snapshot={snapshot}
              auth={runtime.auth}
              sync={runtime.sync}
              onAuthenticated={() => navigate("Overview")}
            />
          </VuiBox>
        ) : (
        <PreviewDashboard
          active={active}
          snapshot={snapshot}
          titleColor={colorMode === "light" ? "dark" : "white"}
          growth={runtime.growth}
          finance={runtime.finance}
          documentActions={runtime.documents}
          operationsActions={runtime.operations}
          workActions={workActions}
          githubActions={githubActions}
          settings={snapshot.nastaveni}
          settingsActions={settingsActions}
          firstRun={snapshot.uvod}
          firstRunActions={firstRunActions}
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
          onLogClientActivity={runtime.zapisAktivituKlienta}
          onCreateClientContact={runtime.vytvorKontaktKlienta}
          onUpdateClientContact={runtime.ulozKontaktKlienta}
          onRemoveClientContact={runtime.smazKontaktKlienta}
          onUpdateClient={runtime.ulozKlienta}
          onUpdateClientAgreement={runtime.ulozDohoduKlienta}
          onNewJobForClient={handleNewJobForClient}
          onPromiseForClient={handlePromiseForClient}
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
          promiseCreateClientId={promiseCreateClientId}
          onPromisePrefillConsumed={() => setPromiseCreateClientId(null)}
          onReschedulePromise={runtime.nastavTerminSlibu}
          onDeadlineRangeChange={runtime.nastavRozsahTerminu}
          onPromiseObligation={runtime.vytvorSlibZPovinnosti}
          onCompleteTask={runtime.dokonciUkol}
          onCreateTask={runtime.vytvorUkol}
          onCapture={runtime.vytvorZapis}
          onMicrophoneEnabledChange={runtime.nastavMikrofon}
          onSearchQueryChange={runtime.nastavDotazHledani}
          onSearchScopeChange={runtime.nastavRozsahHledani}
          inboxActions={{
            onFilterChange: runtime.nastavFiltrInbox,
            onToggleManualNote: runtime.toggleInboxManualNote,
            onDraftChange: runtime.nastavInboxDraft,
            onManualOwnerChange: runtime.nastavInboxOwner,
            onSubmitManualNote: runtime.vytvorInboxZapis,
            onOpenNote: runtime.openInboxNote,
            onFileDestination: runtime.fileInboxNoteToJob,
            onFileSuggestion: runtime.fileInboxSuggestion,
            onClearNote: runtime.clearInboxNote,
            onAssignOwner: runtime.assignInboxOwner,
            onConfirmAll: runtime.confirmInboxNotes,
            onUndo: runtime.undoInbox
          }}
        />
        )}
      </VuiBox>
    </VuiBox>
  );
}

export default function App({ runtime }) {
  const snapshot = useSyncExternalStore(runtime.odber, runtime.cti);
  const identity = snapshot.ucet.uzivatel.uid || "signed-out";
  const [systemMode, setSystemMode] = useState(() =>
    window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  /* Skin z Nastavení má poslední slovo, dokud stojí na "auto". Volba
     Day/Night je zápis do nastaveni.skin, tedy do dat, ne do tohoto
     souboru: po reloadu a na druhém zařízení platí stejně. Kdyby tady
     zůstalo jen prefers-color-scheme, přepínač v Nastavení by zapisoval
     hodnotu, kterou nikdo nečte, což je lež o ovládání. */
  const skin = snapshot.nastaveni?.settings?.appearance?.skin;
  const colorMode = skin === "skin-den" ? "light" : skin === "skin-noc" ? "dark" : systemMode;
  const appTheme = useMemo(() => visionTheme(colorMode), [colorMode]);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = event => setSystemMode(event.matches ? "dark" : "light");
    preference.addEventListener("change", onChange);
    return () => preference.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    runtime.spust().catch(error => console.error("Papayai startup failed", error));
  }, [runtime]);

  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <VisionUIControllerProvider>
        <AppShell key={identity} snapshot={snapshot} runtime={runtime} colorMode={colorMode} />
      </VisionUIControllerProvider>
    </ThemeProvider>
  );
}
