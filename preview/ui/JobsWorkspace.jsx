import { useEffect, useState } from "react";
import useMediaQuery from "@mui/material/useMediaQuery";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Card,
  Chip,
  Grid,
  IconButton,
  Menu,
  MenuItem,
  Table,
  TableBody,
  TableContainer,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import MiniStatisticsCard from "examples/Cards/StatisticsCards/MiniStatisticsCard";
import BarChart from "examples/Charts/BarCharts/BarChart";
import TimelineItem from "examples/Timeline/TimelineItem";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiTypography from "components/VuiTypography";
import AppIcon from "./AppIcon.jsx";
import colors from "assets/theme/base/colors";
import linearGradient from "assets/theme/functions/linearGradient";
import { barChartOptionsDashboard } from "../../third_party/vision-ui-dashboard-react/src/layouts/dashboard/data/barChartOptions.js";
import { subscribeDataChanged } from "./data-events.js";

function api() {
  const route = window.Etalon?.obrazovky?.zakazky;
  if (!route || typeof route.ctiModel !== "function") throw new Error("Papayai Jobs data is unavailable");
  return route;
}

function readModel() {
  return api().ctiModel();
}

function count(value) {
  return window.Etalon.data.cislo(value || 0);
}

function money(value) {
  return `${count(value)} Kč`;
}

function Statistic({ title, value, icon }) {
  return (
    <Grid item xs={12} md={6} xl={3}>
      <MiniStatisticsCard
        title={{ text: title, fontWeight: "regular" }}
        count={value}
        percentage={{ color: "text", text: "" }}
        icon={{ color: "info", component: icon }}
      />
    </Grid>
  );
}

function JobsTableCard({ model, onRefresh }) {
  const [anchor, setAnchor] = useState(null);
  const [selectedJob, setSelectedJob] = useState(null);
  const compact = useMediaQuery("(max-width:599.95px)");
  const closeMenu = () => {
    setAnchor(null);
    setSelectedJob(null);
  };
  const runAction = (action) => {
    const job = selectedJob;
    closeMenu();
    if (!job) return;
    api().provedAkci(action, job.id);
    if (action === "mistniDal") onRefresh();
  };
  const emptyTitle = model.jobs.length
    ? ""
    : model.availableCount
      ? "Nothing in these phases"
      : model.ownerFilter === "ja" && model.showOwnerFilter
        ? "Nothing assigned to you"
        : "Nothing on the bench";
  const emptyCopy = model.availableCount
    ? "Clear the phase filters to see the rest of the work."
    : model.ownerFilter === "ja" && model.showOwnerFilter
      ? "Switch to Everyone to see work assigned to other people."
      : "The first inquiry you log starts the list and the phases fill in from there.";
  const columns = compact
    ? [["Job", { width: "auto" }], ["", { width: 52 }]]
    : [
      ["Job", { width: 210 }],
      ["Client", {}],
      ["Value", {}],
      ["Phase", {}],
      ["Owner", {}],
      ["Deadline", {}],
      ["Priority", {}],
      ["", { width: 52 }],
    ];

  return (
    <Card data-jobs-table sx={{ height: "100% !important", minWidth: 0, width: "100%" }}>
      <VuiBox display="flex" justifyContent="space-between" alignItems="center" gap={2} mb="24px">
        <VuiBox mb="auto" minWidth={0}>
          <VuiTypography color="white" variant="lg" mb="6px" gutterBottom>
            Projects
          </VuiTypography>
          <VuiBox display="flex" alignItems="center" lineHeight={0} mt="6px">
            <VuiTypography variant="button" fontWeight="regular" color="text">
              {count(model.jobs.length)} shown from {count(model.availableCount)} jobs on the bench
            </VuiTypography>
          </VuiBox>
        </VuiBox>
        <VuiButton component="a" href="#nova" data-go="nova" variant="gradient" color="info" sx={{ flex: "none", minHeight: 44 }}>
          New job
        </VuiButton>
      </VuiBox>

      <VuiBox display="flex" flexDirection="column" gap={1.5} mb={2}>
        {model.showOwnerFilter && (
          <ToggleButtonGroup
            exclusive
            size="small"
            value={model.ownerFilter}
            aria-label="Filter jobs by owner"
            onChange={(_, value) => {
              if (!value) return;
              api().nastavVlastnika(value);
              onRefresh();
            }}
          >
            <ToggleButton
              value="ja"
              data-owner-filter="mine"
              aria-label="Jobs assigned to me"
              sx={{
                minHeight: 44,
                minWidth: 44,
                color: "var(--neu-ink)",
                borderColor: "var(--mat-separator)",
                "&:hover": { backgroundColor: "var(--mat-fill-1)" },
                "&.Mui-selected": { color: "var(--neu-akcent-tuz)", backgroundColor: "var(--akcent)" },
                "&.Mui-selected:hover": { backgroundColor: "var(--akcent)" },
              }}
            >
              Mine
            </ToggleButton>
            <ToggleButton
              value="vsichni"
              data-owner-filter="everyone"
              aria-label="Jobs assigned to everyone"
              sx={{
                minHeight: 44,
                minWidth: 44,
                color: "var(--neu-ink)",
                borderColor: "var(--mat-separator)",
                "&:hover": { backgroundColor: "var(--mat-fill-1)" },
                "&.Mui-selected": { color: "var(--neu-akcent-tuz)", backgroundColor: "var(--akcent)" },
                "&.Mui-selected:hover": { backgroundColor: "var(--akcent)" },
              }}
            >
              Everyone
            </ToggleButton>
          </ToggleButtonGroup>
        )}
        {model.phases.length > 1 && (
          <VuiBox display="flex" flexWrap="wrap" alignItems="center" gap={1} data-job-phase-filters>
            {model.phases.map((phase) => (
              <Chip
                key={phase.index}
                component="button"
                type="button"
                clickable
                data-phase-filter={phase.index}
                aria-pressed={phase.selected}
                label={`${phase.label} ${count(phase.count)}`}
                variant={phase.selected ? "filled" : "outlined"}
                sx={{
                  minHeight: 44,
                  color: "var(--neu-ink)",
                  borderColor: phase.selected ? "var(--akcent)" : "var(--mat-separator)",
                  backgroundColor: phase.selected ? "var(--akcent)" : "transparent",
                  "& .MuiChip-label": { color: "inherit" },
                }}
                onClick={() => {
                  api().prepnoutFazi(phase.index);
                  onRefresh();
                }}
              />
            ))}
            {model.phaseFilterCount > 0 && (
              <VuiButton
                data-clear-phase-filters
                variant="text"
                color="white"
                sx={{ minHeight: 44 }}
                onClick={() => {
                  api().vymazatFaze();
                  onRefresh();
                }}
              >
                Clear all
              </VuiButton>
            )}
          </VuiBox>
        )}
      </VuiBox>

      <TableContainer sx={{ width: "100%", maxWidth: "100%", overflowX: "auto" }}>
        <Table aria-label="Jobs on the bench" size="small" sx={{ width: "100%", minWidth: compact ? 0 : 720, tableLayout: compact ? "fixed" : "auto" }}>
          <VuiBox component="thead">
            <TableRow>
              {columns.map(([label, sx], index) => (
                <VuiBox
                  key={label || "actions"}
                  component="th"
                  pt={1.5}
                  pb={1.25}
                  pl={index === 0 ? 3 : 1}
                  pr={index === columns.length - 1 ? 1 : 3}
                  textAlign={index === 0 ? "left" : "center"}
                  fontSize="xxs"
                  fontWeight="bold"
                  color="text"
                  opacity={0.7}
                  borderBottom={`1px solid var(--mat-separator)`}
                  sx={{ ...sx, whiteSpace: "nowrap" }}
                >
                  {label.toUpperCase()}
                </VuiBox>
              ))}
            </TableRow>
          </VuiBox>
          <TableBody>
            {model.jobs.map((job) => (
              <TableRow key={job.id} data-job-row={job.id} data-job-phase={job.phaseIndex}>
                <VuiBox
                  component="th"
                  scope="row"
                  p={1}
                  borderBottom={`1px solid var(--mat-separator)`}
                  sx={{ minWidth: 0, overflowWrap: "anywhere" }}
                >
                  <VuiBox minWidth={0}>
                    <VuiBox
                      component="a"
                      href={`#zakazka:${job.id}`}
                      data-go="zakazka"
                      data-id={job.id}
                      display="flex"
                      alignItems="center"
                      gap={1}
                      sx={{ color: "white", textDecoration: "none" }}
                    >
                      <AppIcon name="file-text" size={18} barva="var(--neu-focus)" aria-hidden="true" />
                      <VuiTypography color="white" variant="button" fontWeight="medium" minWidth={0} sx={{ overflowWrap: "anywhere" }}>
                        {job.code} {job.name}
                      </VuiTypography>
                    </VuiBox>
                    {compact && (
                      <VuiBox display="flex" flexWrap="wrap" gap={0.75} mt={1} data-job-mobile-summary>
                        {[job.client, job.phase, ...(job.phaseIndex === 7 ? [] : [job.status]), job.owner, job.relativeDeadline, job.priority, ...job.blockers].map((label, index) => (
                          <Chip
                            key={`${job.id}-${index}`}
                            size="small"
                            label={label}
                            sx={{ color: "var(--neu-ink)", backgroundColor: "var(--mat-fill-1)" }}
                          />
                        ))}
                      </VuiBox>
                    )}
                  </VuiBox>
                </VuiBox>
                {!compact && (
                  <VuiBox component="td" p={1} borderBottom={`1px solid var(--mat-separator)`}>
                    <VuiTypography variant="button" color="text">{job.client}</VuiTypography>
                  </VuiBox>
                )}
                {!compact && (
                  <VuiBox component="td" p={1} borderBottom={`1px solid var(--mat-separator)`} whiteSpace="nowrap">
                    <VuiTypography variant="button" color="text">
                      {job.phaseIndex < 6 && job.price ? money(job.price) : "-"}
                    </VuiTypography>
                  </VuiBox>
                )}
                {!compact && (
                  <VuiBox component="td" p={1} borderBottom={`1px solid var(--mat-separator)`}>
                    <VuiBox display="flex" flexDirection="column" alignItems="flex-start" gap={0.5}>
                      <Chip size="small" label={job.phase} sx={{ color: "var(--neu-ink)", backgroundColor: "var(--mat-fill-1)" }} />
                      {job.phaseIndex !== 7 && (
                        <Chip
                          size="small"
                          label={job.status}
                          sx={{
                            color: job.status === "Blocked" || job.status === "Active" ? "var(--neu-akcent-tuz)" : "var(--neu-ink)",
                            backgroundColor: job.status === "Blocked" ? "var(--lg-error)" : job.status === "Active" ? "var(--lg-warning)" : "var(--mat-fill-1)",
                          }}
                        />
                      )}
                    </VuiBox>
                  </VuiBox>
                )}
                {!compact && (
                  <VuiBox component="td" p={1} borderBottom={`1px solid var(--mat-separator)`}>
                    <VuiTypography variant="button" color="text">{job.owner}</VuiTypography>
                  </VuiBox>
                )}
                {!compact && (
                  <VuiBox component="td" p={1} borderBottom={`1px solid var(--mat-separator)`} minWidth={110}>
                    <VuiTypography variant="button" color="text" display="block">{job.relativeDeadline}</VuiTypography>
                    {job.deadline && <VuiTypography variant="caption" color="text">{job.deadlineLabel}</VuiTypography>}
                  </VuiBox>
                )}
                {!compact && (
                  <VuiBox component="td" p={1} borderBottom={`1px solid var(--mat-separator)`}>
                    <Chip
                      size="small"
                      label={job.priority}
                      sx={{
                        color: job.priority === "High" || job.priority === "Soon" ? "var(--neu-akcent-tuz)" : "var(--neu-ink)",
                        backgroundColor: job.priority === "High" ? "var(--lg-error)" : job.priority === "Soon" ? "var(--lg-warning)" : "var(--mat-fill-1)",
                      }}
                    />
                  </VuiBox>
                )}
                <VuiBox component="td" width={52} p={0.5} textAlign="right" borderBottom={`1px solid var(--mat-separator)`}>
                  <IconButton
                    aria-label={`Actions for ${job.code} ${job.name}`}
                    data-job-menu={job.id}
                    size="small"
                    sx={{ width: 44, height: 44, color: "white" }}
                    onClick={(event) => {
                      setSelectedJob(job);
                      setAnchor(event.currentTarget);
                    }}
                  >
                    <AppIcon name="menu" size={18} barva="currentColor" aria-hidden="true" />
                  </IconButton>
                </VuiBox>
              </TableRow>
            ))}
            {!model.jobs.length && (
              <TableRow>
                <VuiBox
                  component="td"
                  colSpan={compact ? 2 : 8}
                  data-jobs-empty
                  p={1}
                  py={4}
                  textAlign="center"
                  sx={{ borderBottom: 0 }}
                >
                  <VuiBox
                    component="div"
                    display="flex"
                    flexDirection="column"
                    alignItems="center"
                    gap={1.5}
                    py={2}
                  >
                    <AppIcon name="briefcase" size={48} barva="var(--neu-ink-2)" aria-hidden="true" />
                    <VuiTypography color="white" variant="h6" fontWeight="medium" display="block" mb={1}>
                      {emptyTitle}
                    </VuiTypography>
                    <VuiTypography color="text" variant="caption" display="block">
                      {emptyCopy}
                    </VuiTypography>
                    {model.availableCount > 0 ? (
                    <VuiButton
                      data-clear-phase-filters
                      variant="text"
                      color="white"
                      onClick={() => {
                        api().vymazatFaze();
                        onRefresh();
                      }}
                      sx={{ mt: 1 }}
                    >
                      Clear all
                    </VuiButton>
                  ) : model.ownerFilter === "ja" && model.showOwnerFilter ? (
                    <VuiButton
                      data-owner-filter="everyone"
                      variant="text"
                      color="white"
                      onClick={() => {
                        api().nastavVlastnika("vsichni");
                        onRefresh();
                      }}
                      sx={{ mt: 1 }}
                    >
                      Show everyone
                    </VuiButton>
                  ) : (
                    <VuiButton component="a" href="#nova" data-go="nova" variant="text" color="white" sx={{ mt: 1 }}>
                      New job
                    </VuiButton>
                  )}
                </VuiBox>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={closeMenu}>
        <MenuItem data-job-action="mistniOtevri" onClick={() => runAction("mistniOtevri")}>Open</MenuItem>
        {selectedJob?.nextPhase && (
          <MenuItem data-job-action="mistniDal" onClick={() => runAction("mistniDal")}>
            Move on to {selectedJob.nextPhase}
          </MenuItem>
        )}
        <MenuItem data-job-action="mistniZnovu" onClick={() => runAction("mistniZnovu")}>
          Repeat as a new job
        </MenuItem>
      </Menu>
    </Card>
  );
}

function PhaseCard({ model }) {
  const phaseChart = model.phases.length
    ? [{ name: "Jobs", data: model.phases.map((phase) => phase.count) }]
    : [];
  const options = {
    ...barChartOptionsDashboard,
    xaxis: {
      ...barChartOptionsDashboard.xaxis,
      show: true,
      categories: model.phases.map((phase) => phase.label),
      labels: { show: true, style: { colors: "#a0aec0", fontSize: "11px" } },
    },
    yaxis: {
      ...barChartOptionsDashboard.yaxis,
      labels: { ...barChartOptionsDashboard.yaxis.labels, style: { ...barChartOptionsDashboard.yaxis.labels.style, fontSize: "11px" } },
    },
  };
  const { cardContent } = colors.gradients;

  return (
    <Card data-jobs-phases sx={{ minWidth: 0 }}>
      <VuiTypography variant="lg" color="white" fontWeight="bold" mb="5px">
        Jobs by phase
      </VuiTypography>
      <VuiTypography variant="button" color="text" fontWeight="regular" display="block" mb={2}>
        Current work on the bench
      </VuiTypography>
      {phaseChart.length ? (
        <VuiBox height={260} sx={{ background: linearGradient(cardContent.main, cardContent.state, cardContent.deg), borderRadius: "20px", overflow: "hidden" }}>
          <BarChart barChartData={phaseChart} barChartOptions={options} />
        </VuiBox>
      ) : (
        <VuiBox minHeight={220} display="flex" alignItems="center" justifyContent="center">
          <VuiTypography variant="caption" color="text">No active jobs to chart.</VuiTypography>
        </VuiBox>
      )}
    </Card>
  );
}

function UpcomingCard({ model }) {
  return (
    <Card data-jobs-upcoming sx={{ minWidth: 0 }}>
      <VuiBox mb="16px">
        <VuiTypography variant="lg" fontWeight="bold" mb="5px" color="white">
          Next up
        </VuiTypography>
        <VuiBox mb={2}>
          <VuiTypography variant="button" color="text" fontWeight="regular">
            Deadlines for active jobs
          </VuiTypography>
        </VuiBox>
      </VuiBox>
      {model.upcoming.length ? model.upcoming.map((job, index) => (
        <VuiBox
          key={job.id}
          component="a"
          href={`#zakazka:${job.id}`}
          data-go="zakazka"
          data-id={job.id}
          aria-label={`${job.code} ${job.name}, ${job.deadlineLabel}, ${job.relativeDeadline}`}
          sx={{ display: "block", color: "inherit", textDecoration: "none" }}
        >
          <TimelineItem
            icon={<AppIcon name="calendar" size={16} barva="var(--neu-focus)" />}
            title={`${job.code} ${job.name}`}
            dateTime={`${job.deadlineLabel}, ${job.relativeDeadline}`}
            lastItem={index === model.upcoming.length - 1}
          />
        </VuiBox>
      )) : (
        <VuiTypography variant="caption" color="text">
          No deadlines set for active jobs.
        </VuiTypography>
      )}
    </Card>
  );
}

function ServiceTypesCard({ types }) {
  return (
    <Card data-jobs-services sx={{ minWidth: 0 }}>
      <VuiTypography variant="lg" fontWeight="bold" mb="5px" color="white">
        What we do
      </VuiTypography>
      <VuiTypography variant="button" color="text" fontWeight="regular" display="block" mb={1.5}>
        Choose a service to start a job
      </VuiTypography>
      <VuiBox>
        {types.map((type) => (
          <VuiBox
            key={type.key}
            component="a"
            href="#nova"
            data-service-type={type.key}
            onClick={(event) => {
              event.preventDefault();
              api().nastavNovyTyp(type.key);
              window.Etalon.app.jdi("nova");
            }}
            display="flex"
            justifyContent="space-between"
            alignItems="center"
            gap={2}
            py={1.5}
            sx={{ color: "inherit", textDecoration: "none", borderBottom: `1px solid var(--mat-separator)`, "&:last-child": { borderBottom: 0 } }}
          >
            <VuiBox minWidth={0}>
              <VuiTypography variant="button" fontWeight="medium" color="white" display="block">
                {type.label}
              </VuiTypography>
              <VuiTypography variant="caption" color="text" display="block">
                {type.description}
              </VuiTypography>
            </VuiBox>
            <AppIcon name="arrow-right" size={18} barva="var(--neu-focus)" aria-hidden="true" />
          </VuiBox>
        ))}
      </VuiBox>
    </Card>
  );
}

function ArchiveCard({ model }) {
  const compact = useMediaQuery("(max-width:599.95px)");
  if (!model.archive.length) return null;
  return (
    <Accordion
      data-jobs-archive
      disableGutters
      sx={{
        background: linearGradient(colors.gradients.cardDark.main, colors.gradients.cardDark.state, colors.gradients.cardDark.deg),
        backgroundColor: colors.grey[900],
        borderRadius: "20px !important",
        color: "white",
        "&:before": { display: "none" },
      }}
    >
      <AccordionSummary expandIcon={<AppIcon name="inbox" size={16} barva="var(--neu-focus)" aria-hidden="true" />} aria-label="Show paid jobs">
        <VuiBox display="flex" alignItems="center" gap={1}>
          <VuiTypography variant="lg" color="white" fontWeight="bold">Paid jobs</VuiTypography>
          <Chip size="small" label={count(model.archiveCount)} sx={{ color: "var(--neu-ink)", backgroundColor: "var(--mat-fill-1)" }} />
        </VuiBox>
      </AccordionSummary>
      <AccordionDetails>
        <TableContainer sx={{ width: "100%", maxWidth: "100%", overflowX: "auto" }}>
          <Table aria-label="Paid jobs" size="small" sx={{ minWidth: compact ? 0 : 480 }}>
            <VuiBox component="thead">
              <TableRow>
                <VuiBox component="th" pt={1.5} pb={1.25} pl={3} pr={3} textAlign="left" fontSize="xxs" fontWeight="bold" color="text" opacity={0.7} borderBottom={`1px solid var(--mat-separator)`}>
                  JOB
                </VuiBox>
                {!compact && (
                  <VuiBox component="th" pt={1.5} pb={1.25} pl={1} pr={3} textAlign="left" fontSize="xxs" fontWeight="bold" color="text" opacity={0.7} borderBottom={`1px solid var(--mat-separator)`}>
                    CLIENT
                  </VuiBox>
                )}
                <VuiBox component="th" pt={1.5} pb={1.25} pl={1} pr={3} textAlign="right" fontSize="xxs" fontWeight="bold" color="text" opacity={0.7} borderBottom={`1px solid var(--mat-separator)`}>
                  VALUE
                </VuiBox>
              </TableRow>
            </VuiBox>
            <TableBody>
              {model.archive.map((job) => (
                <TableRow key={job.id} data-job-archive-row={job.id}>
                  <VuiBox component="td" p={1} borderBottom={`1px solid var(--mat-separator)`} sx={{ overflowWrap: "anywhere" }}>
                    <VuiBox component="a" href={`#zakazka:${job.id}`} data-go="zakazka" data-id={job.id} sx={{ display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start", minHeight: 44, color: "white", textDecoration: "none" }}>
                      {job.code} {job.name}
                      <VuiTypography display={compact ? "block" : "none"} variant="caption" color="text">{job.client}</VuiTypography>
                    </VuiBox>
                  </VuiBox>
                  {!compact && (
                    <VuiBox component="td" p={1} borderBottom={`1px solid var(--mat-separator)`}>
                      <VuiTypography variant="button" color="text">{job.client}</VuiTypography>
                    </VuiBox>
                  )}
                  <VuiBox component="td" p={1} textAlign="right" borderBottom={`1px solid var(--mat-separator)`} whiteSpace="nowrap">
                    <VuiTypography variant="button" color="text">{money(job.price)}</VuiTypography>
                  </VuiBox>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </AccordionDetails>
    </Accordion>
  );
}

function UndoCard({ model, onRefresh }) {
  if (!model.undo) return null;
  return (
    <Card data-jobs-undo role="status" sx={{ mb: 3, background: linearGradient(colors.gradients.cardContent.main, colors.gradients.cardContent.state, colors.gradients.cardContent.deg) }}>
      <VuiBox display="flex" justifyContent="space-between" alignItems="center" gap={2}>
        <VuiTypography variant="button" color="white">{model.undo.text}</VuiTypography>
        <VuiButton
          data-job-undo
          variant="text"
          color="white"
          onClick={() => {
            api().vratZakazku();
            onRefresh();
          }}
        >
          Undo
        </VuiButton>
      </VuiBox>
    </Card>
  );
}

export default function JobsWorkspace() {
  const [model, setModel] = useState(readModel);
  const refresh = () => setModel(readModel());

  useEffect(() => {
    const unsubscribe = subscribeDataChanged(refresh);
    const refreshUi = () => refresh();
    window.addEventListener("papayai:jobs-state-changed", refreshUi);
    return () => {
      unsubscribe();
      window.removeEventListener("papayai:jobs-state-changed", refreshUi);
    };
  }, []);

  return (
    <VuiBox
      className="vision-react-surface jobs-workspace"
      data-ui="vision-jobs"
      minWidth={0}
      display="flex"
      flexDirection="column"
    >
      <UndoCard model={model} onRefresh={refresh} />
      <VuiBox mb={3} sx={{ "@media (max-width: 599.95px)": { order: 2 } }}>
        <Grid container spacing={3} alignItems="stretch">
          <Grid item xs={12} md={6} xl={5} sx={{ minWidth: 0 }}>
            <PhaseCard model={model} />
          </Grid>
          <Grid item xs={12} md={6} xl={3} sx={{ minWidth: 0 }}>
            <UpcomingCard model={model} />
          </Grid>
          <Grid item xs={12} md={6} xl={4} sx={{ minWidth: 0 }}>
            <ServiceTypesCard types={model.types} />
          </Grid>
        </Grid>
      </VuiBox>
      <Grid container spacing={3} direction="row" justifyContent="center" alignItems="stretch" sx={{ minWidth: 0, "@media (max-width: 599.95px)": { order: 1 } }}>
        <Grid item xs={12} md={model.archive.length ? 6 : 12} xl={model.archive.length ? 8 : 12} sx={{ minWidth: 0 }}>
          <JobsTableCard model={model} onRefresh={refresh} />
        </Grid>
        {model.archive.length > 0 && (
          <Grid item xs={12} md={6} xl={4} sx={{ minWidth: 0 }}>
            <ArchiveCard model={model} />
          </Grid>
        )}
      </Grid>
    </VuiBox>
  );
}
