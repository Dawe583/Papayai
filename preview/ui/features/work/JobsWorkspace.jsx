import React, { useEffect } from "react";
import {
  Grid,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow
} from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";

function Surface({ title, children, labelledBy }) {
  return (
    <VuiBox
      component="section"
      aria-labelledby={labelledBy}
      variant="gradient"
      bgColor="dark"
      borderRadius="lg"
      boxShadow="md"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
    >
      <VuiTypography id={labelledBy} component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </VuiBox>
  );
}

function JobTable({ rows, archive = false, onOpen }) {
  if (!rows.length) return null;
  const label = archive ? "Paid jobs" : "Jobs on the bench";
  return (
    <TableContainer
      role="region"
      aria-label={label}
      tabIndex={0}
      sx={{ width: "100%", maxWidth: "100%", minWidth: 0, overflowX: "auto" }}
    >
      <Table
        aria-label={label}
        size="small"
        sx={{
          minWidth: 720,
          "& .MuiTableCell-root": { borderColor: "rgba(255, 255, 255, 0.12)" },
          "& .MuiTableHead-root .MuiTableCell-root": {
            color: visionColors.text,
            fontSize: "0.75rem",
            fontWeight: 700,
            letterSpacing: "0.04em",
            textTransform: "uppercase"
          },
          "& .MuiTableBody-root .MuiTableCell-root": { color: visionColors.white }
        }}
      >
        <TableHead>
          <TableRow>
            <TableCell scope="col">Job</TableCell>
            <TableCell scope="col">Client</TableCell>
            {!archive && <TableCell scope="col">Phase</TableCell>}
            {!archive && <TableCell scope="col">Owner</TableCell>}
            {!archive && <TableCell scope="col">Deadline</TableCell>}
            <TableCell scope="col" align="right">{archive ? "Paid" : "Amount"}</TableCell>
            <TableCell scope="col" align="right">Action</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map(job => (
            <TableRow
              key={job.id}
              hover
              data-job-row={archive ? undefined : job.id}
              data-archive-row={archive ? job.id : undefined}
            >
              <TableCell>
                <VuiTypography variant="button" color="white" fontWeight="medium" display="block">
                  {job.number} {job.title}
                </VuiTypography>
              </TableCell>
              <TableCell>
                <VuiTypography variant="caption" color="text">{job.client}</VuiTypography>
              </TableCell>
              {!archive && <TableCell><VuiTypography variant="caption" color="text">{job.phaseLabel}</VuiTypography></TableCell>}
              {!archive && <TableCell><VuiTypography variant="caption" color="text">{job.owner}</VuiTypography></TableCell>}
              {!archive && <TableCell><VuiTypography variant="caption" color="text">{job.deadline}</VuiTypography></TableCell>}
              <TableCell align="right">
                <VuiTypography variant="caption" color="white">{job.priceText}</VuiTypography>
              </TableCell>
              <TableCell align="right">
                <VuiButton
                  type="button"
                  variant="text"
                  color="info"
                  aria-label={`Open job ${job.number} ${job.title}`}
                  onClick={() => onOpen(job.id)}
                  sx={{ minHeight: 44 }}
                >Open</VuiButton>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function DetailField({ label, value }) {
  return (
    <VuiBox sx={{ minWidth: 0, borderBottom: "1px solid rgba(255, 255, 255, 0.12)", py: 1.5 }}>
      <VuiTypography variant="caption" color="text" display="block" mb={0.5}>{label}</VuiTypography>
      <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere" }}>{value}</VuiTypography>
    </VuiBox>
  );
}

function JobDetail({ job, onBack }) {
  return (
    <Grid container spacing={3}>
      <Grid item xs={12}>
        <Surface title={job ? `${job.number} ${job.title}` : "Job unavailable"} labelledBy="jobs-detail-title">
          {job ? (
            <>
              <VuiBox display="grid" gridTemplateColumns={{ xs: "1fr", md: "repeat(2, minmax(0, 1fr))" }} gap={1} mb={2}>
                <DetailField label="Client" value={job.client} />
                <DetailField label="Phase" value={job.phaseLabel} />
                <DetailField label="Owner" value={job.owner} />
                <DetailField label="Deadline" value={job.deadline} />
                {job.priceText && <DetailField label="Price" value={job.priceText} />}
                <DetailField label="Estimated scope" value={job.estimateText || "Not set"} />
                <DetailField label="Next step" value={job.nextStep} />
              </VuiBox>
              <VuiTypography variant="caption" color="text" display="block" mb={2}>
                Editing, creation, and other job actions remain in the existing app during migration.
              </VuiTypography>
            </>
          ) : (
            <VuiTypography variant="body2" color="text" mb={2}>
              This job is no longer available in the current data.
            </VuiTypography>
          )}
          <VuiButton type="button" variant="outlined" color="white" onClick={onBack} sx={{ minHeight: 44 }}>
            Back to Jobs
          </VuiButton>
        </Surface>
      </Grid>
    </Grid>
  );
}

export default function JobsWorkspace({ jobs, onOwnerFilter, selectedPhases, onSelectedPhases, selectedJobId, onSelectJob, getJob }) {
  const phaseKeys = jobs.phases.map(phase => phase.phase).join(",");

  useEffect(() => {
    const allowed = new Set(jobs.phases.map(phase => phase.phase));
    onSelectedPhases(current => {
      if (allowed.size < 2) return [];
      const next = current.filter(phase => allowed.has(phase));
      return next.length === current.length ? current : next;
    });
  }, [phaseKeys, onSelectedPhases]);

  const visibleRows = selectedPhases.length
    ? jobs.rows.filter(job => selectedPhases.includes(job.phase))
    : jobs.rows;
  const phaseFiltered = selectedPhases.length > 0;

  function togglePhase(phase) {
    onSelectedPhases(current => current.includes(phase)
      ? current.filter(value => value !== phase)
      : [...current, phase]);
  }

  if (selectedJobId) {
    return <JobDetail job={getJob(selectedJobId)} onBack={() => onSelectJob(null)} />;
  }

  return (
    <Grid container spacing={3}>
      <Grid item xs={12}>
        <Surface title="Work in progress" labelledBy="jobs-active-title">
          <VuiBox display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={2} mb={2}>
            <VuiTypography variant="caption" color="text">
              Editing, creation, and other job actions remain in the existing app during migration.
            </VuiTypography>
            {jobs.ownerFilterAvailable && (
              <VuiBox role="group" aria-label="Filter jobs by owner" display="flex" flexWrap="wrap" gap={1}>
                <VuiButton
                  type="button"
                  variant={jobs.ownerFilter === "ja" ? "contained" : "outlined"}
                  color={jobs.ownerFilter === "ja" ? "info" : "white"}
                  aria-pressed={jobs.ownerFilter === "ja"}
                  onClick={() => onOwnerFilter("ja")}
                  sx={{ minHeight: 44 }}
                >Mine</VuiButton>
                <VuiButton
                  type="button"
                  variant={jobs.ownerFilter === "vsichni" ? "contained" : "outlined"}
                  color={jobs.ownerFilter === "vsichni" ? "info" : "white"}
                  aria-pressed={jobs.ownerFilter === "vsichni"}
                  onClick={() => onOwnerFilter("vsichni")}
                  sx={{ minHeight: 44 }}
                >Everyone</VuiButton>
              </VuiBox>
            )}
          </VuiBox>
          {jobs.phases.length > 1 && (
            <VuiBox role="group" aria-label="Filter jobs by phase" display="flex" flexWrap="wrap" gap={1} mb={2}>
              {jobs.phases.map(phase => {
                const selected = selectedPhases.includes(phase.phase);
                return (
                  <VuiButton
                    key={phase.phase}
                    type="button"
                    variant={selected ? "contained" : "outlined"}
                    color={selected ? "info" : "white"}
                    aria-pressed={selected}
                    onClick={() => togglePhase(phase.phase)}
                    sx={{ minHeight: 44 }}
                  >{phase.label} {phase.count}</VuiButton>
                );
              })}
              {phaseFiltered && (
                <VuiButton type="button" variant="text" color="white" onClick={() => onSelectedPhases([])} sx={{ minHeight: 44 }}>
                  Clear phase filters
                </VuiButton>
              )}
            </VuiBox>
          )}
          {visibleRows.length
            ? <JobTable rows={visibleRows} onOpen={onSelectJob} />
            : <VuiBox role="status" aria-live="polite" py={2}>
                <VuiTypography variant="button" color="white" fontWeight="bold" display="block" mb={0.5}>
                  {phaseFiltered ? "Nothing in that phase" : "Nothing on the bench"}
                </VuiTypography>
                <VuiTypography variant="caption" color="text">
                  {phaseFiltered ? "Turn off a phase filter to see the full list." : "No active jobs are available."}
                </VuiTypography>
              </VuiBox>}
        </Surface>
      </Grid>
      {jobs.archive.length > 0 && (
        <Grid item xs={12}>
          <Surface title="Paid jobs" labelledBy="jobs-archive-title">
            <JobTable rows={jobs.archive} archive onOpen={onSelectJob} />
          </Surface>
        </Grid>
      )}
    </Grid>
  );
}
