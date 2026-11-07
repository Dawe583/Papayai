import React, { useEffect, useRef, useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, TextField } from "@mui/material";
import { useTheme } from "@mui/material/styles";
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
import DeadlinesWorkspace from "../features/planning/DeadlinesWorkspace";
import CaptureWorkspace from "../features/capture/CaptureWorkspace";
import PrivacyPolicyWorkspace from "../features/settings/PrivacyPolicyWorkspace";
import SearchWorkspace from "../features/search/SearchWorkspace";
import InboxWorkspace from "../features/inbox/InboxWorkspace";
import GrowthWorkspace from "../features/growth/GrowthWorkspaces";
import BoardWorkspace from "../features/work/BoardWorkspace";
import PipelineWorkspace from "../features/work/PipelineWorkspace";
import ReportWorkspace from "../features/work/ReportWorkspace";
import OperationsWorkspace from "../features/operations/OperationsWorkspace";
import ActionsWorkspace from "../features/actions/ActionsWorkspace";
import GitHubWorkspace from "../features/integrations/GitHubWorkspace";
import SettingsWorkspace from "../features/settings/SettingsWorkspace";
import FirstRunWorkspace from "../features/auth/FirstRunWorkspace";
import { resolveRoute, routeTarget } from "../route-registry.mjs";
import { visionColors } from "../theme.js";
import MiniStatisticsCard from "./MiniStatisticsCard";
import VisionCard from "./VisionCard";
import { IoIosRocket } from "react-icons/io";
import { IoBuild, IoDocumentText, IoWallet } from "react-icons/io5";
import VisionIncomeChart from "./VisionIncomeChart";

const quickLinkActionSx = { minHeight: 44 };

function Panel({ title, children, minHeight = 220 }) {
  return (
    <VisionCard
      component="section"
      aria-label={title}
      borderRadius="xl"
      shadow="xxl"
      p={3}
      minHeight={minHeight}
      height="100%"
      sx={{ "& .MuiButton-textPrimary": { color: visionColors.brandOnDark } }}
    >
      <VuiTypography component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </VisionCard>
  );
}
function OverviewSection({ title, children }) {
  return (
    <VuiBox
      component="section"
      aria-label={title}
      sx={{ minWidth: 0, height: "100%", py: 2, borderTop: "1px solid rgba(255,255,255,0.14)" }}
    >
      <VuiTypography component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={1.5}>
        {title}
      </VuiTypography>
      {children}
    </VuiBox>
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


function WorkQueue({ overview, onNavigate }) {
  const signals = [
    { name: "pending", title: "Pending", value: overview.pendingText, detail: "Promises and proposals", route: "sliby" },
    { name: "calls", title: "Client calls", value: overview.callsTodayText, detail: overview.callsLabel, route: "sliby" },
    {
      name: "radar",
      title: "Radar",
      value: overview.radarText === null ? "Unavailable" : overview.radarText,
      detail: overview.radarText === null ? "Radar data is unavailable in this Home build." : "Unresolved findings",
      route: "radar"
    }
  ];

  return (
    <VuiBox
      component="section"
      aria-label="Work queue"
      sx={{
        height: "100%",
        p: { xs: 2, sm: 2.5 },
        borderTop: `1px solid ${visionColors.brand}`,
        borderBottom: "1px solid rgba(255,255,255,0.12)"
      }}
    >
      <VuiTypography component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={1}>
        Work queue
      </VuiTypography>
      <VuiBox component="ul" sx={{ listStyle: "none", p: 0, m: 0 }}>
        {signals.map((signal, index) => (
          <VuiBox
            component="li"
            key={signal.name}
            sx={{ borderTop: index ? "1px solid rgba(255,255,255,0.08)" : 0 }}
          >
            <Button
              type="button"
              variant="text"
              onClick={() => onNavigate?.(routeTarget(signal.route))}
              sx={{
                width: "100%",
                minWidth: 0,
                minHeight: 58,
                justifyContent: "space-between",
                gap: 1,
                px: 0.5,
                textAlign: "left"
              }}
            >
              <VuiBox sx={{ minWidth: 0 }}>
                <VuiTypography variant="body2" color="white" display="block">{signal.title}</VuiTypography>
                <VuiTypography variant="caption" color="text" display="block" noWrap>{signal.detail}</VuiTypography>
              </VuiBox>
              <VuiTypography variant="h6" color="white" fontWeight="bold" data-home-value={signal.name}>
                {signal.value}
              </VuiTypography>
            </Button>
          </VuiBox>
        ))}
      </VuiBox>
    </VuiBox>
  );
}

function Overview({ overview, board, onNavigate }) {
  const theme = useTheme();
  const quickLinkActionStyle = { color: theme.palette.text.focus, borderColor: theme.palette.text.focus };
  const overviewTextActionStyle = {
    color: theme.palette.mode === "light" ? theme.palette.primary.main : visionColors.brandOnDark
  };
  const todayStyle = { color: theme.palette.white.main, backgroundColor: theme.palette.info.dark };
  const navigate = route => onNavigate?.(routeTarget(route));
  const connectionActionLabel = resolveRoute("pripojeni").status === "unavailable"
    ? "GitHub connections (Unavailable)"
    : "Open GitHub connections";

  return (
    <VuiBox component="section" aria-label="Overview command center" data-overview-layout="vision-dashboard">
      <Grid container spacing={2.5}>
        <Grid item xs={12}>
          <Grid container spacing={3} aria-label="Overview statistics">
            <Grid item xs={12} md={6} xl={3}>
              <MiniStatisticsCard
                stat="cash"
                title={{ text: `Cash received · ${overview.paidMonth}`, fontWeight: "regular" }}
                count={overview.paidCashText}
                percentage={{ color: "text", text: "CZK" }}
                icon={{ component: <IoWallet size="22px" color="white" /> }}
              />
            </Grid>
            <Grid item xs={12} md={6} xl={3}>
              <MiniStatisticsCard
                stat="runway"
                title={{ text: "Projected runway" }}
                count={overview.runway.value}
                percentage={{ color: "text", text: overview.runway.label }}
                icon={{ component: <IoIosRocket size="22px" color="white" /> }}
              />
            </Grid>
            <Grid item xs={12} md={6} xl={3}>
              <MiniStatisticsCard
                stat="jobs"
                title={{ text: "Open jobs" }}
                count={overview.jobsText}
                icon={{ component: <IoBuild size="22px" color="white" /> }}
              />
            </Grid>
            <Grid item xs={12} md={6} xl={3}>
              <MiniStatisticsCard
                stat="inbox"
                title={{ text: "Inbox" }}
                count={overview.inboxText}
                icon={{ component: <IoDocumentText size="22px" color="white" /> }}
              />
            </Grid>
          </Grid>
        </Grid>
        <Grid item xs={12} lg={7}>
          <OverviewSection title="Paid income by month">
            <VuiTypography variant="caption" color="text" display="block" mb={1}>
              Six-month total: {overview.incomeTotalText} CZK
            </VuiTypography>
            <VisionIncomeChart rows={overview.income} />
            <AmountRows rows={overview.income} valueKey="amount" valueTextKey="amountText" emptyText="No paid invoices in these months." hideZero />
            <Button type="button" variant="text" onClick={() => navigate("kasa")} sx={{ minHeight: 44, mt: 1 }} style={overviewTextActionStyle}>
              Open cash
            </Button>
          </OverviewSection>
        </Grid>
        <Grid item xs={12} lg={5}>
          <WorkQueue overview={overview} onNavigate={onNavigate} />
        </Grid>

        <Grid item xs={12}>
          <OverviewSection title="Next seven days">
            <VuiBox role="group" aria-label="Next seven days" sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(4, minmax(0, 1fr))", sm: "repeat(7, minmax(0, 1fr))" }, gap: 1 }}>
              {overview.agenda.days.map(day => (
                <Button
                  key={day.date}
                  type="button"
                  variant={day.today ? "contained" : "outlined"}
                  aria-label={day.label}
                  aria-current={day.today ? "date" : undefined}
                  onClick={() => onNavigate?.("Calendar")}
                  sx={{ minWidth: 0, minHeight: 64, px: 0.5, display: "flex", flexDirection: "column", lineHeight: 1.25 }}
                  style={day.today ? todayStyle : quickLinkActionStyle}
                >
                  <span>{day.weekday}</span>
                  <strong>{day.dayOfMonth}</strong>
                  <span>{day.count ? `${day.count} events` : "No events"}</span>
                </Button>
              ))}
            </VuiBox>
          </OverviewSection>
        </Grid>

        <Grid item xs={12}>
          <OverviewSection title="Contribution calendar">
            {overview.contributions
              ? <ContributionGrid contribution={overview.contributions} />
              : <>
                  <VuiTypography variant="body2" color="text">No personal GitHub snapshot is available yet.</VuiTypography>
                  <Button type="button" variant="text" onClick={() => navigate("pripojeni")} sx={{ minHeight: 44, mt: 1 }} style={overviewTextActionStyle}>
                    {connectionActionLabel}
                  </Button>
                </>}
          </OverviewSection>
        </Grid>
        <Grid item xs={12} lg={5}>
          <OverviewSection title="Upcoming work">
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
          </OverviewSection>
        </Grid>
        <Grid item xs={12} lg={5}>
          <OverviewSection title="My open commitments">
            {board?.state === "ready"
              ? <>
                  <VuiTypography variant="body2" color="text">{board.scope.description}</VuiTypography>
                  <VuiTypography variant="h5" color="white" fontWeight="bold" mt={1}>{board.metrics.openCount} open commitments</VuiTypography>
                  <VuiTypography variant="caption" color="text" display="block">{board.metrics.urgentCount} urgent · {board.metrics.unassignedCount} unassigned</VuiTypography>
                </>
              : <VuiTypography role="status" variant="body2" color="text">{board?.message || "Your personal work summary is unavailable."}</VuiTypography>}
            <Button type="button" variant="text" onClick={() => navigate("board")} sx={{ minHeight: 44, mt: 1 }} style={overviewTextActionStyle}>Open Board</Button>
          </OverviewSection>
        </Grid>
        <Grid item xs={12}>
          <OverviewSection title="Quick links">
            <VuiBox display="flex" flexWrap="wrap" gap={1}>
              <Button type="button" variant="outlined" onClick={() => navigate("zakazky")} sx={quickLinkActionSx} style={quickLinkActionStyle}>Jobs</Button>
              <Button type="button" variant="outlined" onClick={() => navigate("klienti")} sx={quickLinkActionSx} style={quickLinkActionStyle}>Clients</Button>
              <Button type="button" variant="outlined" onClick={() => navigate("nabidky")} sx={quickLinkActionSx} style={quickLinkActionStyle}>Proposals</Button>
              <Button type="button" variant="outlined" onClick={() => navigate("vyhled")} sx={quickLinkActionSx} style={quickLinkActionStyle}>Runway</Button>
            </VuiBox>
          </OverviewSection>
        </Grid>
      </Grid>
    </VuiBox>
  );
}

function MessagePanel({ title, children }) {
  return (
    <Panel title={title} minHeight={144}>
      <VuiTypography variant="body2" color="text">{children}</VuiTypography>
    </Panel>
  );
}

export default function PreviewDashboard({ active, snapshot, clientId, clientDetail, onNavigate, onOwnerFilter, onJobLookup, onJobFieldSave, onAssignJobOwner, onMoveJobToPhase, onSchedulePipelineFollowup, onRecordPipelineOutcome, onSetPipelineLeadSource, onCreateJob, jobPrefill, onJobPrefillConsumed, onCreateClient, onUpdateClient, onUpdateClientAgreement, onLogClientActivity, onCreateClientContact, onUpdateClientContact, onRemoveClientContact, onNewJobForClient, onPromiseForClient, onProposalFilter, onCreateProposal, onSetProposalStatus, onRejectProposal, onAcceptedAction, onPromiseOwnerFilter, onTogglePromise, onAssignPromiseOwner, onCreatePromise, promiseCreateClientId, onPromisePrefillConsumed, onReschedulePromise, onDeadlineRangeChange, onPromiseObligation, onCompleteTask, onCreateTask, onCapture, onMicrophoneEnabledChange, onSearchQueryChange, onSearchScopeChange, inboxActions, growth, finance, documentActions, operationsActions, workActions, githubActions, settings, settingsActions, firstRun, firstRunActions, titleColor }) {
  const [selectedJobPhases, setSelectedJobPhases] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  /* Jméno člověka v Nastavení otevírá dialog, stejně jako legacy
     plachta q-podobizna-volba: přejmenovat člena pracovního prostoru je
     zápis do nastaveni.lide, ne do přihlášené identity. */
  const [personEdit, setPersonEdit] = useState(null);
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
  const newJobPage = currentRoute.id === "nova";
  const jobsPage = currentRoute.id === "zakazky" || newJobPage;
  const clientPage = currentRoute.id === "klienti";
  const proposalsPage = currentRoute.id === "nabidky";
  const promisesPage = currentRoute.id === "sliby";
  const deadlinesPage = currentRoute.id === "terminy";
  const cashPage = currentRoute.id === "kasa";
  const cashflowPage = currentRoute.id === "cashflow";
  const runwayPage = currentRoute.id === "vyhled";
  const documentsPage = currentRoute.id === "dokumenty";
  const driverPage = currentRoute.id === "ridic";
  const operationsPage = currentRoute.id === "provoz";
  const calendarPage = currentRoute.id === "kalendar";
  const capturePage = currentRoute.id === "zapis";
  const inboxPage = currentRoute.id === "hromadka";
  const searchPage = currentRoute.id === "hledani";
  const privacyPage = currentRoute.id === "soukromi";
  const outreachPage = currentRoute.id === "outreach";
  const leadsPage = currentRoute.id === "automation-leads";
  const repliesPage = currentRoute.id === "automation-replies";
  const radarPage = currentRoute.id === "radar";
  const sendsPage = currentRoute.id === "automation-sends";
  const accountsPage = currentRoute.id === "automation-accounts";
  const automationPage = currentRoute.id === "automation";
  const boardPage = currentRoute.id === "board";
  const reportPage = currentRoute.id === "report";
  const actionsPage = currentRoute.id === "ukony";
  const githubPage = currentRoute.id === "github";
  const pipelinePage = currentRoute.id === "pipeline";
  const connectionsPage = currentRoute.id === "pripojeni";
  const seoPage = currentRoute.id === "seo";
  const firstRunPage = currentRoute.id === "uvod";
  const settingsPage = currentRoute.id === "nastaveni";
  const dataPage = currentRoute.id === "data";

  const growthPage = seoPage || outreachPage || leadsPage || repliesPage || radarPage || sendsPage || accountsPage || automationPage;

  useEffect(() => {
    if (!jobsPage || newJobPage) setSelectedJobId(null);
  }, [jobsPage, newJobPage]);

  const navigateSearchResult = (route, id) => {
    const destination = resolveRoute(route);
    if (destination.status === "unavailable") return;
    if (destination.id === "zakazka") {
      if (typeof id !== "string" || !id) return;
      setSelectedJobId(id);
    }
    onNavigate?.(routeTarget(route), id);
  };
  const handleAcceptedProposalAction = (id, action) => {
    const result = onAcceptedAction?.(id, action);
    if (action === "open-job" && typeof result?.jobId === "string") {
      navigateSearchResult("zakazka", result.jobId);
    }
    return result;
  };

  return (
    <VuiBox
      component="section"
      aria-label={home ? "Home overview" : firstRunPage ? "First run route" : settingsPage ? "Settings route" : dataPage ? "Data and backup route" : boardPage ? "Board route" : reportPage ? "Reports route" : actionsPage ? "Actions route" : githubPage ? "GitHub route" : connectionsPage ? "Connections route" : proposalsPage ? "Proposals route" : promisesPage ? "Promises route" : deadlinesPage ? "Deadlines route" : operationsPage ? "Operations route" : driverPage ? "Driver overview route" : documentsPage ? "Documents route" : capturePage ? "Capture route" : inboxPage ? "Inbox route" : searchPage ? "Search route" : privacyPage ? "Privacy policy workspace" : pipelinePage ? "Pipeline route" : `${activeLabel} workspace`}
      data-route-id={requestedRoute.id || activeLabel}
      data-route-status={requestedRoute.status}
      data-route-target={currentRoute.id || "unknown"}
    >
      <VuiTypography component={seoPage || documentsPage || driverPage || operationsPage || settingsPage || dataPage || firstRunPage ? "h1" : undefined} variant="h4" color={titleColor} fontWeight="bold" mb={0.5}>
        {operationsPage ? "Operations" : activeLabel}
      </VuiTypography>
      <VuiTypography variant="body2" color="text" mb={1}>
        {home
          ? snapshot.overview?.todayLabel || "Your workspace at a glance"
        : newJobPage ? "Create a new job for an existing client"
        : jobsPage ? "Work in progress and paid jobs"
        : boardPage ? "Personal commitments, grouped by status and urgency"
        : reportPage ? "A dated report with profile activity and account-wide cash sources"
        : actionsPage ? "A real work queue; data changes require explicit confirmation"
        : githubPage ? "Personal GitHub activity and repository snapshot"
        : connectionsPage ? "Local GitHub credential and import controls"
        : clientPage ? "Client records and relationships"
        : proposalsPage ? "Proposal states, decisions, and forecast confidence"
        : promisesPage ? "Promises and client follow-ups"
        : deadlinesPage ? "Statutory obligations and dated work"
        : cashPage ? "Invoices, outstanding receivables, and completed work ready to bill."
        : cashflowPage ? "Recurring commitments, overdue follow-up, and VAT"
        : runwayPage ? "Runway tracks a recorded account balance alongside committed and weighted income and monthly outflow."
        : operationsPage ? "Contracts, assets, mileage, tasks, and monthly outflow"
        : driverPage ? "Live runway, cash, task, and contract signals from existing Papayai records"
        : documentsPage ? "A searchable archive, supplier orders, and accounting exports"
        : calendarPage ? "Your upcoming dates and events"
        : capturePage ? "Capture notes for your Inbox"
        : inboxPage ? "Capture, sort, and file notes without losing context."
        : searchPage ? "Search your Papayai records"
        : seoPage ? "A scoped SEO workbench for Search Console evidence, owner-entered keywords, content, backlinks, and AI visibility."
        : outreachPage ? "A human writing bench. Drafts never send themselves."
        : leadsPage ? "A read-only table of sourced leads, with contact exclusions visible."
        : pipelinePage ? "Sales and delivery stages, weighted open value, and live job transitions"
        : repliesPage ? "A review queue for reply status; message text stays in LinkedIn."
        : radarPage ? "Review findings, manual SEO checks, and imported Search Console evidence."
        : sendsPage ? "Inspect confirmed action evidence separately from pending and uncertain work."
        : accountsPage ? "Compare account flags with authorization, helper freshness, and discovery state."
        : automationPage ? "Review configured policy and runtime evidence without changing worker state."
        : firstRunPage ? "The first open: how the app is navigated, the two numbers runway is counted from, and the name beside your records."
        : settingsPage ? "Money, prices, appearance, device, people, dock, rules, and the account behind this device."
        : dataPage ? "What the app has loaded, the backup file, and the guarded erase."
        : "This Papayai destination is unavailable in this build."}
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
            ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
            : snapshot.overview
              ? <Overview overview={snapshot.overview} board={snapshot.board} onNavigate={onNavigate} />
              : <MessagePanel title="Home data unavailable">The current Papayai Home data APIs are not available.</MessagePanel>
        : jobsPage
          ? !snapshot.pripraveno
            ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
            : !snapshot.ucet.prihlasen
              ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
              : snapshot.jobs
                ? <JobsWorkspace jobs={snapshot.jobs} clients={snapshot.clients?.rows || []} onCreateJob={onCreateJob} onOwnerFilter={onOwnerFilter} selectedPhases={selectedJobPhases} onSelectedPhases={setSelectedJobPhases} selectedJobId={jobPrefill ? null : selectedJobId} onSelectJob={setSelectedJobId} getJob={onJobLookup} onSaveField={onJobFieldSave} onAssignJobOwner={onAssignJobOwner} onMoveJobToPhase={onMoveJobToPhase} jobPrefill={jobPrefill} onJobPrefillConsumed={consumeJobPrefill} openNewJobOnLoad={newJobPage} />
                : <MessagePanel title="Jobs data unavailable">The existing job data APIs are not available.</MessagePanel>
          : pipelinePage
            ? !snapshot.pripraveno
              ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
              : !snapshot.ucet.prihlasen
                ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                : snapshot.pipeline
                  ? <PipelineWorkspace
                      model={snapshot.pipeline}
                      onMoveJob={onMoveJobToPhase}
                      onOpenJob={id => navigateSearchResult("zakazka", id)}
                      onNavigate={onNavigate}
                      onScheduleFollowup={onSchedulePipelineFollowup}
                      onRecordOutcome={onRecordPipelineOutcome}
                      onSetLeadSource={onSetPipelineLeadSource}
                      onCreateProposal={onCreateProposal}
                    />
                  : <MessagePanel title="Pipeline data unavailable">The existing sales phase, invoice, and conversion APIs are not available.</MessagePanel>
          : clientPage
            ? !snapshot.pripraveno
              ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
              : !snapshot.ucet.prihlasen
                ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                : snapshot.clients
                  ? <ClientsWorkspace
                      clients={snapshot.clients}
                      selectedClientId={clientId}
                      clientDetail={clientDetail}
                      onOpenClient={id => onNavigate?.("Clients", id)}
                      onBack={() => onNavigate?.("Clients")}
                      onCreateClient={onCreateClient}
                      onUpdateClient={onUpdateClient}
                      onUpdateAgreement={onUpdateClientAgreement}
                      onLogActivity={onLogClientActivity}
                      onCreateContact={onCreateClientContact}
                      onUpdateContact={onUpdateClientContact}
                      onRemoveContact={onRemoveClientContact}
                      onNewJobForClient={onNewJobForClient}
                      onPromiseForClient={onPromiseForClient}
                      onOpenJob={id => navigateSearchResult("zakazka", id)}
                    />
                  : <MessagePanel title="Clients data unavailable">The existing client data APIs are not available.</MessagePanel>
            : proposalsPage
              ? !snapshot.pripraveno
                ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                : !snapshot.ucet.prihlasen
                  ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                  : snapshot.proposals
                    ? <ProposalsWorkspace
                        model={snapshot.proposals}
                        onFilterChange={onProposalFilter}
                        onCreateProposal={onCreateProposal}
                        onSetProposalStatus={onSetProposalStatus}
                        onRejectProposal={onRejectProposal}
                        onAcceptedAction={handleAcceptedProposalAction}
                        onNavigate={onNavigate}
                      />
                    : <MessagePanel title="Proposals data unavailable">The existing proposal and forecast APIs are not available.</MessagePanel>
            : promisesPage
              ? !snapshot.pripraveno
                ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                : !snapshot.ucet.prihlasen
                  ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                  : snapshot.promises
                    ? <PromisesWorkspace
                        model={snapshot.promises}
                        onOwnerFilterChange={onPromiseOwnerFilter}
                        onCreatePromise={onCreatePromise}
                        createPromiseClientId={promiseCreateClientId}
                        onPromisePrefillConsumed={onPromisePrefillConsumed}
                        onTogglePromise={onTogglePromise}
                        onAssignPromiseOwner={onAssignPromiseOwner}
                        onReschedulePromise={onReschedulePromise}
                        onNavigate={onNavigate}
                      />
                    : <MessagePanel title="Promises data unavailable">The existing Promise and client follow-up APIs are not available.</MessagePanel>
            : deadlinesPage
              ? !snapshot.pripraveno
                ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                : !snapshot.ucet.prihlasen
                  ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                  : snapshot.deadlines
                    ? <DeadlinesWorkspace
                        model={snapshot.deadlines}
                        onRangeChange={onDeadlineRangeChange}
                        onNavigate={navigateSearchResult}
                        onAddTask={onCreateTask}
                        onCompleteTask={onCompleteTask}
                        onPromiseObligation={onPromiseObligation}
                      />
                    : <MessagePanel title="Deadlines data unavailable">The existing deadline and statutory obligation APIs are not available.</MessagePanel>
            : cashPage
              ? !snapshot.pripraveno
                ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                : !snapshot.ucet.prihlasen
                  ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                  : snapshot.finance?.cash
                    ? <CashWorkspace model={snapshot.finance.cash} finance={finance} onNavigate={navigateSearchResult} onMarkPaid={finance?.zaplatiFakturu} />
                    : <MessagePanel title="Cash data unavailable">The existing invoice, paid-income, and tax figures are not available.</MessagePanel>
              : cashflowPage
                ? !snapshot.pripraveno
                  ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                  : !snapshot.ucet.prihlasen
                    ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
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
                      ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                      : snapshot.finance?.runway
                        ? <RunwayWorkspace
                            model={snapshot.finance.runway}
                            scenarioModel={snapshot.finance.scenario}
                            actions={{ setLever: finance?.nastavScenarioPole, resetScenario: finance?.resetScenario, saveBalance: finance?.nastavZustatek, clearBalance: finance?.smazZustatek }}
                          />
                        : <MessagePanel title="Runway data unavailable">The existing balance, cash-flow, and scenario APIs are not available.</MessagePanel>
                : operationsPage
                  ? !snapshot.pripraveno
                    ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                    : !snapshot.ucet.prihlasen
                      ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                      : snapshot.operations
                        ? <OperationsWorkspace model={snapshot.operations} actions={operationsActions} />
                        : <MessagePanel title="Operations data unavailable">The existing Operations contracts, assets, mileage, tasks, and outflow APIs are not available.</MessagePanel>
                : driverPage
                  ? !snapshot.pripraveno
                    ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                    : !snapshot.ucet.prihlasen
                      ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                      : snapshot.driver
                        ? <OperationsWorkspace model={snapshot.driver} />
                        : <MessagePanel title="Driver data unavailable">The existing driver summary, task, and operations data owners are not available.</MessagePanel>
                : documentsPage
                  ? !snapshot.pripraveno
                    ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                    : !snapshot.ucet.prihlasen
                      ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                      : snapshot.documents
                        ? <OperationsWorkspace
                            model={snapshot.documents}
                            onNavigate={navigateSearchResult}
                            onSearchArchive={documentActions?.nastavDotazArchivu}
                            onCreateOrder={documentActions?.vytvorObjednavku}
                            onExportAccounting={documentActions?.exportAccounting}
                          />
                        : <MessagePanel title="Documents data unavailable">The existing order, archive, and accounting data owners are not available.</MessagePanel>
                : capturePage
                  ? !snapshot.pripraveno
                    ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                    : !snapshot.ucet.prihlasen
                      ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                      : snapshot.capture
                        ? <CaptureWorkspace recentNotes={snapshot.capture.recentNotes} microphoneEnabled={snapshot.capture.microphoneEnabled} onMicrophoneEnabledChange={onMicrophoneEnabledChange} onCapture={onCapture} onOpenInbox={() => onNavigate?.("Inbox")} />
                        : <MessagePanel title="Capture data unavailable">The existing note data APIs are not available.</MessagePanel>
                  : inboxPage
                    ? !snapshot.pripraveno
                      ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                      : !snapshot.ucet.prihlasen
                        ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                        : snapshot.inbox
                          ? <InboxWorkspace model={snapshot.inbox} onCapture={() => onNavigate?.("Capture")} {...inboxActions} />
                          : <MessagePanel title="Inbox data unavailable">The existing Inbox data APIs are not available.</MessagePanel>
                  : searchPage
                    ? !snapshot.pripraveno
                      ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                      : !snapshot.ucet.prihlasen
                        ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                        : snapshot.search
                          ? <SearchWorkspace model={snapshot.search} onQueryChange={onSearchQueryChange} onScopeChange={onSearchScopeChange} onNavigate={navigateSearchResult} />
                          : <MessagePanel title="Search data unavailable">The existing Papayai Search API is not available.</MessagePanel>
                  : calendarPage
                    ? !snapshot.pripraveno
                      ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                      : !snapshot.ucet.prihlasen
                        ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                        : snapshot.calendar
                          ? <CalendarWorkspace agenda={snapshot.calendar} onNavigate={navigateSearchResult} />
                          : <MessagePanel title="Calendar data unavailable">The existing calendar data APIs are not available.</MessagePanel>
                    : boardPage
                      ? !snapshot.pripraveno
                        ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                        : !snapshot.ucet.prihlasen
                        ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                          : <BoardWorkspace model={snapshot.board} onOpenJob={id => navigateSearchResult("zakazka", id)} onNavigate={onNavigate} />
                    : reportPage
                      ? !snapshot.pripraveno
                        ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                        : !snapshot.ucet.prihlasen
                          ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                          : <ReportWorkspace model={snapshot.report} onPeriodChange={workActions?.onPeriodChange} />
                    : actionsPage
                      ? !snapshot.pripraveno
                        ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                        : !snapshot.ucet.prihlasen
                          ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                          : <ActionsWorkspace model={snapshot.actions} onOpenAction={workActions?.onOpenAction} onFileInbox={workActions?.onFileInbox} onUndoInbox={workActions?.onUndoInbox} onNavigate={onNavigate} />
                    : githubPage || connectionsPage
                      ? !snapshot.pripraveno
                        ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                        : !snapshot.ucet.prihlasen
                          ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                          : <GitHubWorkspace routeId={currentRoute.id} model={snapshot.github} onNavigate={onNavigate} onConnect={githubActions?.onConnect} onImport={githubActions?.onImport} onDisconnect={githubActions?.onDisconnect} />
                    : growthPage
                      ? <GrowthWorkspace routeId={currentRoute.id} growth={growth} ready={snapshot.pripraveno} signedIn={snapshot.ucet.prihlasen} identity={snapshot.ucet.uzivatel?.uid || ""} />
                      : privacyPage
                        ? <PrivacyPolicyWorkspace />
                      : firstRunPage
                        ? <FirstRunWorkspace
                            model={firstRun || {}}
                            signedIn={snapshot.ucet.prihlasen}
                            onStart={firstRunActions?.onStart}
                            onSignIn={firstRunActions?.onSignIn}
                            onNavigate={onNavigate}
                          />
                      : settingsPage || dataPage
                        ? !snapshot.pripraveno
                          ? <MessagePanel title="Preparing your workspace">Papayai is connecting to the existing data layer.</MessagePanel>
                          : !snapshot.ucet.prihlasen
                            ? <MessagePanel title="Your Papayai account">Use Account &gt; Sign in to open your private Papayai data.</MessagePanel>
                            : <SettingsWorkspace
                                section={dataPage ? "data" : "settings"}
                                model={settings || {}}
                                onSettingCommit={settingsActions?.onSettingCommit}
                                onSettingChange={settingsActions?.onSettingChange}
                                onRuleChange={settingsActions?.onRuleChange}
                                onEditPerson={id => setPersonEdit({
                                  id,
                                  draft: (settings?.settings?.people || []).find(person => person.id === id)?.name || ""
                                })}
                                onSignOut={settingsActions?.onSignOut}
                                onDockSlotSelect={settingsActions?.onDockSlotSelect}
                                onNavigate={settingsActions?.onNavigate}
                                onSyncNow={settingsActions?.onSyncNow}
                                onAutomationTest={settingsActions?.onAutomationTest}
                                onExportBackup={settingsActions?.onExportBackup}
                                onRestoreBackup={settingsActions?.onRestoreBackup}
                                onImportInvoices={settingsActions?.onImportInvoices}
                                onRestoreSessionBackup={settingsActions?.onRestoreSessionBackup}
                                onEraseEverything={settingsActions?.onEraseEverything}
                                onSortCollections={settingsActions?.onSortCollections}
                                onCollectionPage={settingsActions?.onCollectionPage}
                              />
                        : <MessagePanel title="Unavailable in this build">This screen is unavailable in the Vision UI build.</MessagePanel>}
      <Dialog
        open={Boolean(personEdit)}
        onClose={() => setPersonEdit(null)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="person-edit-title"
      >
        <DialogTitle id="person-edit-title">Who is this</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            margin="dense"
            label="Name"
            inputProps={{ maxLength: 20, "aria-label": "Name" }}
            value={personEdit?.draft || ""}
            onChange={event => setPersonEdit(ted => (ted ? { ...ted, draft: event.target.value } : ted))}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button type="button" onClick={() => setPersonEdit(null)} sx={{ minHeight: 44 }}>Cancel</Button>
          <Button
            type="button"
            variant="contained"
            disabled={!personEdit?.draft?.trim()}
            onClick={() => {
              if (personEdit) settingsActions?.onRenamePerson?.(personEdit.id, personEdit.draft.trim());
              setPersonEdit(null);
            }}
            sx={{ minHeight: 44 }}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}
