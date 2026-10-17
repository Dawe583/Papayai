import React, { useEffect, useRef, useState } from "react";
import { Button, Grid } from "@mui/material";
import VuiBox from "../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../vendor/vision-ui/src/components/VuiTypography";
import JobsWorkspace from "../features/work/JobsWorkspace";
import ClientsWorkspace from "../features/clients/ClientsWorkspace";
import PromisesWorkspace from "../features/work/PromisesWorkspace";
import ProposalsWorkspace from "../features/work/ProposalsWorkspace";
import CashWorkspace from "../features/finance/CashWorkspace";
import CashflowWorkspace from "../features/finance/CashflowWorkspace";
import RunwayWorkspace from "../features/finance/RunwayWorkspace";
import CalendarWorkspace from "../features/planning/CalendarWorkspace";
import CaptureWorkspace from "../features/capture/CaptureWorkspace";
import PrivacyPolicyWorkspace from "../features/settings/PrivacyPolicyWorkspace";
import SearchWorkspace from "../features/search/SearchWorkspace";
import { visionColors } from "../theme.js";
import { resolveRoute, routeTarget } from "../route-registry.mjs";

function Panel({ title, children, minHeight = 220 }) {
  return (
    <VuiBox
      component="section"
      aria-label={title}
      variant="gradient"
      bgColor="dark"
      borderRadius="lg"
      boxShadow="md"
      p={3}
      minHeight={minHeight}
      sx={{ "& .MuiButton-textPrimary": { color: visionColors.brandOnDark } }}
      height="100%"
    >
      <VuiTypography component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </VuiBox>
  );
}

function MetricCard({ name, title, value, detail, onActivate }) {
  return (
    <Grid item xs={12} sm={6} lg={3}>
      <VuiBox
        component="article"
        variant="gradient"
        bgColor="dark"
        borderRadius="lg"
        boxShadow="md"
        p={1.5}
        minHeight={132}
      >
        <Button type="button" variant="text" onClick={onActivate} sx={{ width: "100%", minHeight: 104, display: "block", textAlign: "left", color: "inherit", p: 1 }}>
          <VuiTypography variant="caption" color="text" fontWeight="medium" display="block" mb={1.5}>
            {title}
          </VuiTypography>
          <VuiTypography variant="h4" color="white" fontWeight="bold" display="block" data-home-value={name}>
            {value}
          </VuiTypography>
          <VuiTypography variant="caption" color="text" display="block" mt={0.75}>
            {detail}
          </VuiTypography>
        </Button>
      </VuiBox>
    </Grid>
  );
}

function AmountRows({ rows, valueKey, valueTextKey, emptyText, negative = false, hideZero = false }) {
  if (!rows.length || (hideZero && rows.every(row => !row[valueKey]))) {
    return <VuiTypography variant="body2" color="text">{emptyText}</VuiTypography>;
  }
  const largest = Math.max(1, ...rows.map(row => Math.abs(row[valueKey] || 0)));
  return (
    <VuiBox component="ul" aria-label="Monthly values" sx={{ listStyle: "none", p: 0, m: 0 }}>
      {rows.map(row => {
        const amount = row[valueKey] || 0;
        const width = Math.min(100, Math.abs(amount) / largest * 100);
        return (
          <VuiBox component="li" key={row.label} sx={{ mb: 1.5 }}>
            <VuiBox display="flex" justifyContent="space-between" alignItems="center" mb={0.5}>
              <VuiTypography variant="caption" color="text">{row.shortLabel || row.label}</VuiTypography>
              <VuiTypography variant="caption" color="white" aria-label={`${row.label}: ${row[valueTextKey]} CZK`}>
                {row[valueTextKey]} CZK
              </VuiTypography>
            </VuiBox>
            <VuiBox aria-hidden="true" sx={{ height: 6, overflow: "hidden", borderRadius: 3, backgroundColor: "rgba(255,255,255,0.12)" }}>
              <VuiBox sx={{ height: "100%", width: `${width}%`, borderRadius: 3, background: theme => negative && amount < 0 ? theme.palette.error.main : theme.palette.gradients.info.main }} />
            </VuiBox>
          </VuiBox>
        );
      })}
    </VuiBox>
  );
}

const svgTags = new Set(["svg", "rect", "text"]);
const svgAttributes = new Set([
  "xmlns", "width", "height", "viewBox", "preserveAspectRatio", "class",
  "role", "aria-label", "aria-hidden", "x", "y", "rx", "text-anchor",
  "data-bublina", "data-index"
]);

function safeSvgNode(source) {
  if (source.nodeType === 3) return document.createTextNode(source.nodeValue || "");
  if (source.nodeType !== 1 || !svgTags.has(source.localName)) return null;
  const copy = document.createElementNS("http://www.w3.org/2000/svg", source.localName);
  for (const attribute of source.attributes) {
    if (!svgAttributes.has(attribute.name)) continue;
    const value = attribute.value;
    if (attribute.name === "class" && !/^[a-z0-9 _-]+$/i.test(value)) continue;
    if (["width", "height", "x", "y", "rx", "stroke-width", "data-index"].includes(attribute.name) && !/^-?[0-9]+(?:\.[0-9]+)?$/.test(value)) continue;
    if (attribute.name === "viewBox" && !/^[0-9 .-]+$/.test(value)) continue;
    if (["d", "points"].includes(attribute.name) && !/^[a-z0-9 ., -]+$/i.test(value)) continue;
    if (attribute.name === "text-anchor" && !["start", "middle", "end"].includes(value)) continue;
    if (attribute.name === "preserveAspectRatio" && value !== "xMinYMid meet") continue;
    if (attribute.name === "role" && value !== "img") continue;
    if (attribute.name === "aria-hidden" && value !== "true") continue;
    if (attribute.name === "xmlns" && value !== "http://www.w3.org/2000/svg") continue;
    copy.setAttribute(attribute.name, value);
  }
  for (const child of source.childNodes) {
    const clean = safeSvgNode(child);
    if (clean) copy.appendChild(clean);
  }
  return copy;
}

function safeContributionSvg(markup) {
  try {
    const parsed = new DOMParser().parseFromString(markup, "image/svg+xml");
    if (parsed.getElementsByTagName("parsererror").length || parsed.documentElement.localName !== "svg") return null;
    return safeSvgNode(parsed.documentElement);
  } catch {
    return null;
  }
}

function ContributionGrid({ contribution }) {
  const host = useRef(null);
  const style = theme => ({
    "& .mrizka-host": {
      overflowX: "auto",
      overflowY: "hidden",
      overscrollBehaviorX: "contain",
      scrollbarWidth: "none",
      "&::-webkit-scrollbar": { display: "none" }
    },
    "& .mrizka.pevna": { display: "block", width: "auto", height: "auto", maxWidth: "none", flex: "none" },
    "& .mrizka.pevna rect": { stroke: theme.palette.divider, strokeWidth: 1, fill: theme.palette.background.paper, fillOpacity: 1 },
    "& .mrizka.pevna .u1": { fill: theme.palette.primary.light },
    "& .mrizka.pevna .u2": { fill: theme.palette.primary.main },
    "& .mrizka.pevna .u3": { fill: theme.palette.primary.dark },
    "& .mrizka.pevna .u4": { fill: theme.palette.success.main },
    "& .mrizka.pevna text": { fill: theme.palette.text.secondary, fontFamily: "inherit", fontSize: theme.typography.caption.fontSize, letterSpacing: "0.02em" },
    "& .legenda": { display: "flex", alignItems: "center", justifyContent: "flex-start", gap: theme.spacing(2), flexWrap: "wrap" },
    "& .legenda .kus": { display: "flex", alignItems: "center", gap: theme.spacing(0.5) },
    "& .legenda i": { fontStyle: "normal", whiteSpace: "nowrap", fontSize: theme.typography.caption.fontSize, lineHeight: 1.45, color: theme.palette.text.secondary }
  });
  useEffect(() => {
    if (!host.current) return undefined;
    const svg = safeContributionSvg(contribution.svg);
    host.current.replaceChildren(...(svg ? [svg] : []));
    return () => host.current?.replaceChildren();
  }, [contribution.svg]);

  const labels = contribution.labels;
  return (
    <VuiBox className="s-prehled" sx={style}>
      <VuiBox className="mrizka-host" aria-label="Contribution calendar">
        <div ref={host} />
      </VuiBox>
      <VuiBox component="div" className="legenda" role="list" aria-label="Contribution levels" mt={1}>
        {labels.map((label, index) => (
          <VuiBox component="span" className="kus" role="listitem" key={`${index}-${label}`}>
            <svg className="mrizka pevna" width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
              <rect className={`u${index}`} x="0.5" y="0.5" width="10" height="10" rx="2" />
            </svg>
            <i>{label}</i>
          </VuiBox>
        ))}
      </VuiBox>
      <VuiTypography variant="caption" color="text" display="block" mt={1}>
        {contribution.totalLabel} across {contribution.days} recorded days. Longest streak: {contribution.streakText}.
      </VuiTypography>
    </VuiBox>
  );
}

function Overview({ overview, onNavigate }) {
  const cards = [
    { name: "paid-cash", title: "Paid cash", value: `${overview.paidCashText} CZK`, detail: `Received in ${overview.paidMonth}`, route: "kasa" },
    { name: "jobs", title: "Open jobs", value: overview.jobsText, detail: "Active jobs", route: "zakazky" },
    { name: "runway", title: "Runway", value: overview.runway.value, detail: overview.runway.label, route: "vyhled" },
    { name: "radar", title: "Radar findings", value: overview.radarText === null ? "Unavailable" : overview.radarText, detail: overview.radarText === null ? "Radar data is unavailable in this Home build." : "Unresolved findings", route: "radar" },
    { name: "inbox", title: "Inbox", value: overview.inboxText, detail: "Unsorted items", route: "hromadka" },
    { name: "pending", title: "Pending items", value: overview.pendingText, detail: "Promises and proposals", route: "sliby" },
    { name: "calls", title: "Clients to call", value: overview.callsTodayText, detail: overview.callsLabel, route: "sliby" },
  ];
  const navigate = route => onNavigate?.(routeTarget(route));
  const connectionActionLabel = resolveRoute("pripojeni").status === "unavailable"
    ? "GitHub connections (Unavailable)"
    : "Open GitHub connections";

  return (
    <Grid container spacing={2.5}>
      {cards.map(card => <MetricCard key={card.name} {...card} onActivate={() => navigate(card.route)} />)}
      <Grid item xs={12} lg={6}>
        <Panel title="Paid income by month">
          <VuiTypography variant="caption" color="text" display="block" mb={1}>
            Six-month total: {overview.incomeTotalText} CZK
          </VuiTypography>
          <AmountRows rows={overview.income} valueKey="amount" valueTextKey="amountText" emptyText="No paid invoices in these months." hideZero />
          <Button type="button" variant="text" onClick={() => navigate("kasa")} sx={{ minHeight: 44, mt: 1 }}>
            Open cash
          </Button>
        </Panel>
      </Grid>
      <Grid item xs={12} lg={6}>
        <Panel title="Balance forecast">
          {overview.forecast?.length
            ? <>
                <VuiTypography variant="caption" color="text" display="block" mb={1}>
                  Projected balance after six months: {overview.forecast[overview.forecast.length - 1].balanceText} CZK
                </VuiTypography>
                <AmountRows rows={overview.forecast} valueKey="balance" valueTextKey="balanceText" emptyText="No forecast values are available." negative />
                <Button type="button" variant="text" onClick={() => navigate("vyhled")} sx={{ minHeight: 44, mt: 1 }}>
                  Open runway
                </Button>
              </>
            : overview.forecast
              ? <VuiTypography variant="body2" color="text">No forecast values are available.</VuiTypography>
              : <>
                  <VuiTypography variant="body2" color="text">Add your balance to see the forecast.</VuiTypography>
                  <Button type="button" variant="text" onClick={() => onNavigate?.("Settings")} sx={{ minHeight: 44, mt: 1 }}>
                    Set balance
                  </Button>
                </>}
        </Panel>
      </Grid>
      <Grid item xs={12}>
        <Panel title="Next seven days" minHeight={180}>
          <VuiBox role="group" aria-label="Next seven days" sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(4, minmax(0, 1fr))", sm: "repeat(7, minmax(0, 1fr))" }, gap: 1 }}>
            {overview.agenda.days.map(day => (
              <Button
                key={day.date}
                type="button"
                variant="outlined"
                aria-label={day.label}
                aria-current={day.today ? "date" : undefined}
                onClick={() => onNavigate?.("Calendar")}
                sx={{ minWidth: 0, minHeight: 64, px: 0.5, display: "flex", flexDirection: "column", lineHeight: 1.25 }}
              >
                <span>{day.weekday}</span>
                <strong>{day.dayOfMonth}</strong>
                <span>{day.count ? `${day.count} events` : "No events"}</span>
              </Button>
            ))}
          </VuiBox>
        </Panel>
      </Grid>
      <Grid item xs={12}>
        <Panel title="Contribution calendar" minHeight={180}>
          {overview.contributions
            ? <ContributionGrid contribution={overview.contributions} />
            : <>
                <VuiTypography variant="body2" color="text">No GitHub contribution snapshot is available in this build.</VuiTypography>
                <Button type="button" variant="text" onClick={() => navigate("pripojeni")} sx={{ minHeight: 44, mt: 1 }}>
                  {connectionActionLabel}
                </Button>
              </>}
        </Panel>
      </Grid>
      <Grid item xs={12} lg={5}>
        <Panel title="Upcoming work">
          {overview.agenda.empty
            ? <VuiTypography variant="body2" color="text">No upcoming work.</VuiTypography>
            : <VuiBox component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
                {overview.agenda.events.map((event, index) => (
                  <VuiBox component="li" key={`${event.date}-${event.title}-${index}`}>
                    <Button
                      type="button"
                      variant="text"
                      onClick={() => navigate(event.route)}
                      sx={{ width: "100%", minHeight: 48, justifyContent: "flex-start", textAlign: "left", mb: 0.5 }}
                    >
                      <VuiBox>
                        <VuiTypography variant="caption" color="text" display="block">{event.date}</VuiTypography>
                        <VuiTypography variant="body2" color="white">{event.title}</VuiTypography>
                      </VuiBox>
                    </Button>
                  </VuiBox>
                ))}
              </VuiBox>}
        </Panel>
      </Grid>
      <Grid item xs={12} lg={5}>
        <Panel title="Team summary">
          <VuiTypography variant="body2" color="text">
            {overview.team ? overview.team.label : "Team summary unavailable."}
          </VuiTypography>
        </Panel>
      </Grid>
      <Grid item xs={12}>
        <Panel title="Quick links">
          <VuiBox display="flex" flexWrap="wrap" gap={1}>
            <Button type="button" variant="outlined" onClick={() => navigate("zakazky")} sx={{ minHeight: 44 }}>Jobs</Button>
            <Button type="button" variant="outlined" onClick={() => navigate("klienti")} sx={{ minHeight: 44 }}>Clients</Button>
            <Button type="button" variant="outlined" onClick={() => navigate("nabidky")} sx={{ minHeight: 44 }}>Proposals</Button>
          </VuiBox>
        </Panel>
      </Grid>
    </Grid>
  );
}

function MessagePanel({ title, children }) {
  return (
    <Panel title={title} minHeight={144}>
      <VuiTypography variant="body2" color="text">{children}</VuiTypography>
    </Panel>
  );
}

export default function PreviewDashboard({ active, snapshot, clientId, clientDetail, onNavigate, onOwnerFilter, onJobLookup, onJobFieldSave, onAssignJobOwner, onMoveJobToPhase, onCreateJob, jobPrefill, onJobPrefillConsumed, onCreateClient, onProposalFilter, onCreateProposal, onSetProposalStatus, onRejectProposal, onAcceptedAction, onPromiseOwnerFilter, onTogglePromise, onAssignPromiseOwner, onCreatePromise, onCapture, onSearchQueryChange, onSearchScopeChange, finance }) {
  const [selectedJobPhases, setSelectedJobPhases] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const consumeJobPrefill = () => {
    setSelectedJobId(null);
    onJobPrefillConsumed?.();
  };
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
  const requestedRoute = resolveRoute(active);
  const currentRoute = requestedRoute.target ? resolveRoute(requestedRoute.target) : requestedRoute;
  const activeLabel = currentRoute.label;
  const home = currentRoute.id === "prehled";
  const jobsPage = currentRoute.id === "zakazky";
  const clientPage = currentRoute.id === "klienti";
  const proposalsPage = currentRoute.id === "nabidky";
  const promisesPage = currentRoute.id === "sliby";
  const cashPage = currentRoute.id === "kasa";
  const cashflowPage = currentRoute.id === "cashflow";
  const runwayPage = currentRoute.id === "vyhled";
  const calendarPage = currentRoute.id === "kalendar";
  const capturePage = currentRoute.id === "zapis";
  const searchPage = currentRoute.id === "hledani";
  const privacyPage = currentRoute.id === "soukromi";

  useEffect(() => {
    if (!jobsPage) setSelectedJobId(null);
  }, [jobsPage]);

  const navigateSearchResult = (route, id) => {
    const destination = resolveRoute(route);
    if (destination.status === "unavailable") return;
    if (destination.id === "zakazka") {
      if (typeof id !== "string" || !id) return;
      setSelectedJobId(id);
    }
    onNavigate?.(routeTarget(route), id);
  };

  return (
    <VuiBox
      component="section"
      aria-label={home ? "Home overview" : proposalsPage ? "Proposals route" : promisesPage ? "Promises route" : capturePage ? "Capture route" : searchPage ? "Search route" : privacyPage ? "Privacy policy workspace" : `${activeLabel} workspace`}
      data-route-id={requestedRoute.id || activeLabel}
      data-route-status={requestedRoute.status}
      data-route-target={currentRoute.id || "unknown"}
    >
      <VuiTypography variant="h4" color="white" fontWeight="bold" mb={0.5}>
        {activeLabel}
      </VuiTypography>
      <VuiTypography variant="body2" color="text" mb={1}>
        {home
          ? snapshot.overview?.todayLabel || "Your workspace at a glance"
          : jobsPage ? "Work in progress and paid jobs" : clientPage ? "Client records and relationships" : proposalsPage ? "Proposal states, decisions, and forecast confidence" : promisesPage ? "Promises and client follow-ups" : cashPage ? "Payments, invoices, and forecast" : runwayPage ? "Cash projection from your current balance" : calendarPage ? "Your upcoming dates and events" : capturePage ? "Capture notes for your Inbox" : searchPage ? "Search your Papayai records" : privacyPage ? "How Papayai handles your data" : "This Papayai destination is unavailable in this build."}
      </VuiTypography>
      <VuiTypography variant="caption" color="text" display="block" mb={0.5}>
        {accountLabel}
      </VuiTypography>
      <VuiTypography variant="caption" color="text" display="block" mb={3}>
        {snapshot.pripraveno ? "Papayai data APIs are ready." : "Preparing Papayai data APIs."} {syncLabel}
      </VuiTypography>
      {home && snapshot.pripraveno && snapshot.ucet.prihlasen && (
        <VuiBox display="flex" justifyContent="flex-end" mb={2}>
          <Button type="button" variant="contained" onClick={() => onNavigate?.("Capture")} sx={{ minHeight: 44 }}>
            Capture
          </Button>
        </VuiBox>
      )}
      {home
        ? !snapshot.pripraveno
          ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
          : !snapshot.ucet.prihlasen
            ? <MessagePanel title="Your Papayai account">Sign-in and password recovery are not available in the Vision UI build.</MessagePanel>
            : snapshot.overview
              ? <Overview overview={snapshot.overview} onNavigate={onNavigate} />
              : <MessagePanel title="Home data unavailable">The current Papayai Home data APIs are not available.</MessagePanel>
        : jobsPage
          ? !snapshot.pripraveno
            ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
            : !snapshot.ucet.prihlasen
              ? <MessagePanel title="Your Papayai account">Sign-in and password recovery are not available in the Vision UI build.</MessagePanel>
              : snapshot.jobs
                ? <JobsWorkspace jobs={snapshot.jobs} clients={snapshot.clients?.rows || []} onCreateJob={onCreateJob} onOwnerFilter={onOwnerFilter} selectedPhases={selectedJobPhases} onSelectedPhases={setSelectedJobPhases} selectedJobId={jobPrefill ? null : selectedJobId} onSelectJob={setSelectedJobId} getJob={onJobLookup} onSaveField={onJobFieldSave} onAssignJobOwner={onAssignJobOwner} onMoveJobToPhase={onMoveJobToPhase} jobPrefill={jobPrefill} onJobPrefillConsumed={consumeJobPrefill} />
                : <MessagePanel title="Jobs data unavailable">The existing job data APIs are not available.</MessagePanel>
          : clientPage
            ? !snapshot.pripraveno
              ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
              : !snapshot.ucet.prihlasen
                ? <MessagePanel title="Your Papayai account">Sign-in and password recovery are not available in the Vision UI build.</MessagePanel>
                : snapshot.clients
                  ? <ClientsWorkspace
                      clients={snapshot.clients}
                      selectedClientId={clientId}
                      clientDetail={clientDetail}
                      onOpenClient={id => onNavigate?.("Clients", id)}
                      onBack={() => onNavigate?.("Clients")}
                      onCreateClient={onCreateClient}
                    />
                  : <MessagePanel title="Clients data unavailable">The existing client data APIs are not available.</MessagePanel>
            : proposalsPage
              ? !snapshot.pripraveno
                ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                : !snapshot.ucet.prihlasen
                  ? <MessagePanel title="Your Papayai account">Sign-in and password recovery are not available in the Vision UI build.</MessagePanel>
                  : snapshot.proposals
                    ? <ProposalsWorkspace
                        model={snapshot.proposals}
                        onFilterChange={onProposalFilter}
                        onCreateProposal={onCreateProposal}
                        onSetProposalStatus={onSetProposalStatus}
                        onRejectProposal={onRejectProposal}
                        onAcceptedAction={onAcceptedAction}
                        onNavigate={onNavigate}
                      />
                    : <MessagePanel title="Proposals data unavailable">The existing proposal and forecast APIs are not available.</MessagePanel>
            : promisesPage
              ? !snapshot.pripraveno
                ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                : !snapshot.ucet.prihlasen
                  ? <MessagePanel title="Your Papayai account">Sign-in and password recovery are not available in the Vision UI build.</MessagePanel>
                  : snapshot.promises
                    ? <PromisesWorkspace
                        model={snapshot.promises}
                        onOwnerFilterChange={onPromiseOwnerFilter}
                        onCreatePromise={onCreatePromise}
                        onTogglePromise={onTogglePromise}
                        onAssignPromiseOwner={onAssignPromiseOwner}
                        onNavigate={onNavigate}
                      />
                    : <MessagePanel title="Promises data unavailable">The existing Promise and client follow-up APIs are not available.</MessagePanel>
            : cashPage
              ? !snapshot.pripraveno
                ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                : !snapshot.ucet.prihlasen
                  ? <MessagePanel title="Your Papayai account">Sign-in and password recovery are not available in the Vision UI build.</MessagePanel>
                  : snapshot.finance?.cash
                    ? <CashWorkspace model={snapshot.finance.cash} onNavigate={navigateSearchResult} onMarkPaid={finance?.zaplatiFakturu} />
                    : <MessagePanel title="Cash data unavailable">The existing invoice, paid-income, and tax figures are not available.</MessagePanel>
              : runwayPage
                ? !snapshot.pripraveno
                  ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                  : !snapshot.ucet.prihlasen
                    ? <MessagePanel title="Your Papayai account">Sign-in and password recovery are not available in the Vision UI build.</MessagePanel>
                    : snapshot.finance?.cashflow
                      ? <CashflowWorkspace
                          model={snapshot.finance.cashflow}
                          actions={{
                            addSubscription: finance?.pridejPredplatne,
                            removeSubscription: finance?.smazPredplatne,
                            advanceSubscription: finance?.posunPredplatne,
                            recordReminder: finance?.zapisUpominku,
                            toggleVat: finance?.prepnoutDph
                          }}
                        />
                      : <MessagePanel title="Cashflow data unavailable">The shared recurring, subscription, reminder, and VAT owners are not available.</MessagePanel>
                : runwayPage
                  ? !snapshot.pripraveno
                    ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                    : !snapshot.ucet.prihlasen
                      ? <MessagePanel title="Your Papayai account">Sign-in and password recovery are not available in the Vision UI build.</MessagePanel>
                      : snapshot.finance?.runway
                        ? <RunwayWorkspace
                            model={snapshot.finance.runway}
                            scenarioModel={snapshot.finance.scenario}
                            actions={{ setLever: finance?.nastavScenarioPole, resetScenario: finance?.resetScenario, saveBalance: finance?.nastavZustatek, clearBalance: finance?.smazZustatek }}
                          />
                        : <MessagePanel title="Runway data unavailable">The existing balance, cash-flow, and scenario APIs are not available.</MessagePanel>
                : capturePage
                  ? !snapshot.pripraveno
                    ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                    : !snapshot.ucet.prihlasen
                      ? <MessagePanel title="Your Papayai account">Sign-in and password recovery are not available in the Vision UI build.</MessagePanel>
                      : snapshot.capture
                        ? <CaptureWorkspace recentNotes={snapshot.capture.recentNotes} onCapture={onCapture} />
                        : <MessagePanel title="Capture data unavailable">The existing note data APIs are not available.</MessagePanel>
                  : searchPage
                    ? !snapshot.pripraveno
                      ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                      : !snapshot.ucet.prihlasen
                        ? <MessagePanel title="Your Papayai account">Sign-in and password recovery are not available in the Vision UI build.</MessagePanel>
                        : snapshot.search
                          ? <SearchWorkspace model={snapshot.search} onQueryChange={onSearchQueryChange} onScopeChange={onSearchScopeChange} onNavigate={navigateSearchResult} />
                          : <MessagePanel title="Search data unavailable">The existing Papayai Search API is not available.</MessagePanel>
                  : calendarPage
                    ? !snapshot.pripraveno
                      ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                      : !snapshot.ucet.prihlasen
                        ? <MessagePanel title="Your Papayai account">Sign-in and password recovery are not available in the Vision UI build.</MessagePanel>
                        : snapshot.overview?.agenda
                          ? <CalendarWorkspace agenda={snapshot.overview.agenda} onNavigate={route => onNavigate?.(routeTarget(route))} />
                          : <MessagePanel title="Calendar data unavailable">The existing calendar data APIs are not available.</MessagePanel>
                    : privacyPage
                      ? <PrivacyPolicyWorkspace />
                      : <MessagePanel title="Unavailable in this build">This screen is unavailable in the Vision UI build.</MessagePanel>}
    </VuiBox>
  );
}
