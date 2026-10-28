import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Grid,
  Link,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";

const panelSx = {
  minWidth: 0,
  borderColor: "divider",
  borderRadius: 3,
  backgroundColor: "background.paper",
};

function dateLabel(value) {
  if (!value) return "Not reported";
  const date = new Date(value.slice(0, 10) + "T12:00:00");
  return Number.isNaN(date.getTime()) ? "Not reported" : date.toLocaleDateString();
}

function numberLabel(value) {
  return value === null || value === undefined || !Number.isFinite(Number(value))
    ? "Not recorded"
    : Number(value).toLocaleString();
}

function moneyLabel(value) {
  return value === null || value === undefined
    ? "Price not reported"
    : new Intl.NumberFormat("en-US", { style: "currency", currency: "CZK", maximumFractionDigits: 0 }).format(value);
}

function Section({ title, description, children, label }) {
  return (
    <Paper component="section" aria-label={label || title} variant="outlined" sx={{ ...panelSx, p: { xs: 2, md: 2.75 } }}>
      <Stack spacing={1.75}>
        <Box>
          <Typography component="h2" variant="h6" fontWeight={750}>{title}</Typography>
          {description && <Typography variant="body2" color="text.secondary" mt={0.5}>{description}</Typography>}
        </Box>
        {children}
      </Stack>
    </Paper>
  );
}

function Checklist({ rows, emptyText }) {
  if (!rows.length) return <Typography variant="body2" color="text.secondary">{emptyText}</Typography>;
  return (
    <Stack component="ul" spacing={0.5} sx={{ listStyle: "none", p: 0, m: 0 }}>
      {rows.map(row => (
        <Box component="li" key={row.id} sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1.5, py: 0.75, borderBottom: "1px solid", borderColor: "divider" }}>
          <Typography variant="body2" minWidth={0}>{row.label}</Typography>
          <Chip size="small" variant="outlined" color={row.done ? "success" : "default"} label={row.done ? "Complete" : "Not complete"} />
        </Box>
      ))}
    </Stack>
  );
}

function dimensionLabel(dimensions) {
  return dimensions.map(item => item.key + ": " + item.value).join(" | ") || "Dimension not reported";
}

function SearchConsoleEvidence({ model }) {
  const [batchId, setBatchId] = useState("");
  const [propertyKey, setPropertyKey] = useState("");
  const [reportKey, setReportKey] = useState("");
  const batches = model?.batches || [];
  const batch = batches.find(item => item.id === batchId) || null;
  const property = batch?.properties.find(item => item.key === propertyKey) || null;
  const report = property?.reports.find(item => item.key === reportKey) || null;

  return (
    <Section
      title="Search Console evidence"
      label="Search Console evidence"
      description="Imported reports stay separated by batch, exact property, period, and report type. Query rows are not whole-site totals."
    >
      {!batches.length && (
        <Alert severity="info">No saved Search Console imports. Import management remains in SEO.</Alert>
      )}
      {batches.length > 0 && (
        <Grid container spacing={1.5} sx={{ minWidth: 0, width: "100%", marginLeft: 0, marginTop: 0 }}>
          <Grid item xs={12} md={4} sx={{ minWidth: 0 }}>
            <TextField select fullWidth size="small" label="Import batch" value={batchId} onChange={event => {
              setBatchId(event.target.value);
              setPropertyKey("");
              setReportKey("");
            }}>
              <MenuItem value="">Choose a batch</MenuItem>
              {batches.map(item => <MenuItem key={item.id} value={item.id}>{item.id} - {item.kind || "report type not reported"} - {dateLabel(item.importedAt)}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} md={4} sx={{ minWidth: 0 }}>
            <TextField select fullWidth size="small" label="Search Console property" value={propertyKey} disabled={!batch} onChange={event => {
              setPropertyKey(event.target.value);
              setReportKey("");
            }}>
              <MenuItem value="">Choose an exact property</MenuItem>
              {(batch?.properties || []).map(item => <MenuItem key={item.key} value={item.key}>{item.label}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} md={4} sx={{ minWidth: 0 }}>
            <TextField select fullWidth size="small" label="Report period and type" value={reportKey} disabled={!property} onChange={event => setReportKey(event.target.value)}>
              <MenuItem value="">Choose a report</MenuItem>
              {(property?.reports || []).map(item => <MenuItem key={item.key} value={item.key}>
                {(item.from || "Period not reported") + " to " + (item.to || "Period not reported") + " / " + (item.type || "type not reported")}
              </MenuItem>)}
            </TextField>
          </Grid>
        </Grid>
      )}
      {batch && !property && <Typography role="status" variant="body2" color="text.secondary">Choose one property to continue. Reports from different properties are never combined.</Typography>}
      {property && !report && <Typography role="status" variant="body2" color="text.secondary">Choose one exact report period and type. No report is selected by default.</Typography>}
      {report && !report.scopeComplete && (
        <Alert severity="warning">This imported report has incomplete scope. Its values are not displayed as totals or trends.</Alert>
      )}
      {report?.scopeComplete && (
        <Stack spacing={2}>
          <Typography variant="caption" color="text.secondary">
            {property.property} - {report.from} to {report.to} - {report.type}. Imported query rows may omit anonymized searches.
          </Typography>
          <Box>
            <Typography variant="subtitle2" fontWeight={700} mb={1}>Imported query rows ({report.queryRows.length})</Typography>
            {!report.queryRows.length
              ? <Typography variant="body2" color="text.secondary">This report has no query rows.</Typography>
              : (
                <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
                  <Table size="small" aria-label="Imported Search Console query rows">
                    <TableHead><TableRow><TableCell>Query dimensions</TableCell><TableCell align="right">Clicks</TableCell><TableCell align="right">Impressions</TableCell><TableCell align="right">Position</TableCell></TableRow></TableHead>
                    <TableBody>{report.queryRows.map((row, index) => (
                      <TableRow key={index}><TableCell>{dimensionLabel(row.dimensions)}</TableCell><TableCell align="right">{numberLabel(row.clicks)}</TableCell><TableCell align="right">{numberLabel(row.impressions)}</TableCell><TableCell align="right">{numberLabel(row.position)}</TableCell></TableRow>
                    ))}</TableBody>
                  </Table>
                </TableContainer>
              )}
          </Box>
          <Divider />
          <Box>
            <Typography variant="subtitle2" fontWeight={700} mb={1}>Imported date rows ({report.dateRows.length})</Typography>
            {!report.dateRows.length
              ? <Typography variant="body2" color="text.secondary">This report has no date rows.</Typography>
              : (
                <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
                  <Table size="small" aria-label="Imported Search Console date rows">
                    <TableHead><TableRow><TableCell>Date</TableCell><TableCell align="right">Clicks</TableCell><TableCell align="right">Impressions</TableCell><TableCell align="right">Position</TableCell></TableRow></TableHead>
                    <TableBody>{report.dateRows.map((row, index) => (
                      <TableRow key={index}><TableCell>{dateLabel(row.date)}</TableCell><TableCell align="right">{numberLabel(row.clicks)}</TableCell><TableCell align="right">{numberLabel(row.impressions)}</TableCell><TableCell align="right">{numberLabel(row.position)}</TableCell></TableRow>
                    ))}</TableBody>
                  </Table>
                </TableContainer>
              )}
          </Box>
        </Stack>
      )}
      {(model?.legacy?.queryRows?.length > 0 || model?.legacy?.dateRows?.length > 0) && (
        <Alert severity="info">
          {model.legacy.queryRows.length + model.legacy.dateRows.length} legacy rows have no import scope. They remain visible only as unscoped dimensions; metrics and trends are withheld.
        </Alert>
      )}
    </Section>
  );
}

export default function RadarWorkspace({ data, onAcceptFinding, onDismissFinding }) {
  const [feedback, setFeedback] = useState({});
  const findings = data?.findings?.rows || [];
  const seo = data?.seo || {};
  const source = data?.source || {};

  async function runDecision(finding, action, kind) {
    setFeedback(current => ({ ...current, [finding.id]: { busy: true, message: "Saving in Papayai..." } }));
    try {
      const result = await action?.(finding.id);
      if (!result) throw new Error("No local save was confirmed.");
      setFeedback(current => ({ ...current, [finding.id]: { busy: false, message: "Saved locally. Server sync is tracked separately." } }));
      return kind;
    } catch {
      setFeedback(current => ({ ...current, [finding.id]: { busy: false, message: "Save was not confirmed. The finding remains unchanged." } }));
      return null;
    }
  }

  return (
    <Stack spacing={2.5} data-growth-workspace="radar">
      <Paper component="section" aria-label="Radar signal desk" variant="outlined" sx={{ ...panelSx, p: { xs: 2.25, md: 3.5 } }}>
        <Grid container spacing={2.5} alignItems="flex-end" sx={{ minWidth: 0, width: "100%", marginLeft: 0, marginTop: 0 }}>
          <Grid item xs={12} md={7} sx={{ minWidth: 0 }}>
            <Typography variant="overline" color="primary.light">Signal desk</Typography>
            <Typography component="h1" variant="h4" fontWeight={800}>Radar</Typography>
            <Typography variant="body1" color="text.secondary" mt={1} maxWidth={680}>
              Incoming opportunities and saved search evidence, kept separate from delivery and account operations.
            </Typography>
          </Grid>
          <Grid item xs={12} md={5} sx={{ minWidth: 0 }}>
            <Box sx={{ borderLeft: { md: "2px solid" }, borderColor: { md: "primary.main" }, pl: { md: 2 }, pt: { xs: 1, md: 0 } }}>
              <Typography variant="caption" color="text.secondary" display="block">Latest finding observed</Typography>
              <Typography variant="h6" fontWeight={700}>{dateLabel(data?.findings?.latestObservedAt)}</Typography>
              <Typography variant="caption" color="text.secondary">Finding date only. It is not a Hunter heartbeat or successful run.</Typography>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      {source.syncConnected === false && (
        <Alert severity="warning">Papayai sync is not connected. These saved records may be stale; an empty list cannot confirm that Hunter has no findings.</Alert>
      )}
      {!source.lastSyncAt && (
        <Alert severity="info">Last Papayai data sync is not reported. Finding freshness is unknown.</Alert>
      )}

      <Section
        title="Incoming findings"
        label="Radar findings"
        description="Hunter findings are sanitized, expire by their source deadline, and disappear after 90 days. Accepting creates a Papayai client and follow-up promise; it does not contact anyone."
      >
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "flex-start", sm: "center" }}>
          <Chip label={`${findings.length} current findings`} color={findings.length ? "primary" : "default"} />
          <Typography variant="caption" color="text.secondary">
            {source.lastSyncAt ? `Papayai data sync: ${new Date(source.lastSyncAt).toLocaleString()}` : "Papayai data sync: Not reported"}
          </Typography>
          {Number.isFinite(source.pendingChanges) && <Typography variant="caption" color="text.secondary">{source.pendingChanges} local changes pending sync</Typography>}
          {source.syncRunning && <Chip size="small" variant="outlined" label="Papayai sync in progress" />}
        </Stack>
        {!findings.length && (
          <Alert severity="info">
            {data?.findings?.latestObservedAt
              ? `No current findings are available. Latest finding observed: ${dateLabel(data.findings.latestObservedAt)}. This date does not report worker health.`
              : "No current findings or observation date are available. Source freshness is unknown."}
          </Alert>
        )}
        {findings.map(finding => {
          const status = feedback[finding.id];
          return (
            <Paper key={finding.id} component="article" variant="outlined" data-radar-row={finding.id} sx={{ ...panelSx, p: { xs: 1.75, md: 2.25 } }}>
              <Stack spacing={1.25}>
                <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", sm: "center" }} gap={1}>
                  <Box minWidth={0}>
                    <Typography component="h3" variant="subtitle1" fontWeight={750}>{finding.title || "Finding title not reported"}</Typography>
                    <Typography variant="caption" color="text.secondary">Observed {dateLabel(finding.observedAt)}{finding.source ? ` - ${finding.source}` : ""}</Typography>
                  </Box>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                    <Chip size="small" variant="outlined" label={moneyLabel(finding.amount)} />
                    {finding.accepted && <Chip size="small" color="success" label="Accepted in Papayai" />}
                  </Stack>
                </Stack>
                {finding.summary && <Typography variant="body2" color="text.secondary">{finding.summary}</Typography>}
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ xs: "flex-start", sm: "center" }}>
                  <Typography variant="caption" color="text.secondary">Source deadline: {dateLabel(finding.expiresAt)}</Typography>
                  {finding.sourceUrl && <Link href={finding.sourceUrl} target="_blank" rel="noopener noreferrer" underline="hover">Open source</Link>}
                </Stack>
                {finding.accepted
                  ? <Typography variant="caption" color="text.secondary">{finding.clientId && finding.promiseId ? "Client and follow-up promise are linked." : "Acceptance is saved; linked record details are not reported."}</Typography>
                  : (
                    <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                      <Button type="button" variant="contained" disabled={status?.busy || !onAcceptFinding} onClick={() => runDecision(finding, onAcceptFinding, "accept")} sx={{ minHeight: 44 }} aria-label={`Accept ${finding.title}`}>
                        Accept and create follow-up
                      </Button>
                      <Button type="button" variant="outlined" disabled={status?.busy || !onDismissFinding} onClick={() => runDecision(finding, onDismissFinding, "dismiss")} sx={{ minHeight: 44 }} aria-label={`Dismiss ${finding.title}`}>
                        Dismiss
                      </Button>
                    </Stack>
                  )}
                {status && <Typography role="status" aria-live="polite" variant="caption" color={status.busy ? "text.secondary" : status.message.startsWith("Saved") ? "success.main" : "error.main"}>{status.message}</Typography>}
              </Stack>
            </Paper>
          );
        })}
      </Section>

      <Grid container spacing={2.5} alignItems="stretch" sx={{ minWidth: 0, width: "100%", marginLeft: 0, marginTop: 0 }}>
        <Grid item xs={12} lg={7} sx={{ minWidth: 0 }}>
          <Section title="Keyword tracker" label="Manual keyword tracker" description="Manually saved position notes. No rank provider or crawl is implied.">
            {!seo.words?.length
              ? <Typography variant="body2" color="text.secondary">No manually saved keyword rows.</Typography>
              : (
                <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
                  <Table size="small" aria-label="Manual keyword positions">
                    <TableHead><TableRow><TableCell>Keyword</TableCell><TableCell align="right">Saved position</TableCell><TableCell align="right">Target</TableCell><TableCell>Intent</TableCell><TableCell>Recorded</TableCell></TableRow></TableHead>
                    <TableBody>{seo.words.map(row => <TableRow key={row.id}>
                      <TableCell>{row.term}</TableCell><TableCell align="right">{numberLabel(row.position)}</TableCell><TableCell align="right">{numberLabel(row.target)}</TableCell><TableCell>{row.intent || "Not reported"}</TableCell><TableCell>{dateLabel(row.recordedAt)}</TableCell>
                    </TableRow>)}</TableBody>
                  </Table>
                </TableContainer>
              )}
          </Section>
        </Grid>
        <Grid item xs={12} lg={5} sx={{ minWidth: 0 }}>
          <Section title="Site audit" label="Manual site audit" description="A saved checklist, not a live crawl or performance measurement.">
            <Checklist rows={seo.audit || []} emptyText="No manual audit checklist is available." />
          </Section>
        </Grid>
        <Grid item xs={12} lg={6} sx={{ minWidth: 0 }}>
          <Section title="Page inventory" label="Manual page inventory" description="Saved page notes and their manual on-page checklist.">
            {!seo.pages?.length
              ? <Typography variant="body2" color="text.secondary">No manually saved pages.</Typography>
              : <Stack spacing={1}>{seo.pages.map(row => (
                <Box key={row.id} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "minmax(0, 1fr) auto" }, gap: 0.75, py: 1, borderBottom: "1px solid", borderColor: "divider" }}>
                  {row.url ? <Link href={row.url} target="_blank" rel="noopener noreferrer" underline="hover" sx={{ overflowWrap: "anywhere" }}>{row.url}</Link> : <Typography variant="body2">Page URL not reported</Typography>}
                  <Typography variant="caption" color="text.secondary">{row.note || "No saved note"} - {dateLabel(row.recordedAt)}</Typography>
                </Box>
              ))}</Stack>}
            <Divider />
            <Typography variant="subtitle2" fontWeight={700}>On-page checklist</Typography>
            <Checklist rows={seo.onpage || []} emptyText="No on-page checklist is available." />
          </Section>
        </Grid>
        <Grid item xs={12} lg={6} sx={{ minWidth: 0 }}>
          <Section title="Backlink ledger" label="Manual backlink ledger" description="Manually tracked links; status is not verified by a crawler.">
            {!seo.links?.length
              ? <Typography variant="body2" color="text.secondary">No manually saved backlinks.</Typography>
              : <Stack spacing={1}>{seo.links.map(row => (
                <Box key={row.id} sx={{ py: 1, borderBottom: "1px solid", borderColor: "divider" }}>
                  <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={0.5}>
                    {row.url ? <Link href={row.url} target="_blank" rel="noopener noreferrer" underline="hover" sx={{ overflowWrap: "anywhere" }}>{row.url}</Link> : <Typography variant="body2">URL not reported</Typography>}
                    <Chip size="small" variant="outlined" label={row.status || "Status not reported"} />
                  </Stack>
                  <Typography variant="caption" color="text.secondary">{row.anchor || "Anchor not reported"} - {row.type || "Type not reported"} - {dateLabel(row.recordedAt)}</Typography>
                </Box>
              ))}</Stack>}
          </Section>
        </Grid>
        <Grid item xs={12} sx={{ minWidth: 0 }}>
          <SearchConsoleEvidence model={seo.gsc} />
        </Grid>
        <Grid item xs={12} sx={{ minWidth: 0 }}>
          <Section title="AI citation notes" label="Manual AI citation notes" description="Saved prompt and citation observations. No AI provider check runs from this screen.">
            {!seo.ai?.length
              ? <Typography variant="body2" color="text.secondary">No manually saved AI citation notes.</Typography>
              : <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
                <Table size="small" aria-label="Manual AI citation notes">
                  <TableHead><TableRow><TableCell>Prompt</TableCell><TableCell>Our citation</TableCell><TableCell>Competitor</TableCell><TableCell>Competitor cited</TableCell><TableCell>Recorded</TableCell></TableRow></TableHead>
                  <TableBody>{seo.ai.map(row => <TableRow key={row.id}>
                    <TableCell>{row.prompt || "Prompt not reported"}</TableCell><TableCell>{row.cited === null ? "Not reported" : row.cited ? "Cited" : "Not cited"}</TableCell><TableCell>{row.competitor || "Not reported"}</TableCell><TableCell>{row.competitorCited === null ? "Not reported" : row.competitorCited ? "Cited" : "Not cited"}</TableCell><TableCell>{dateLabel(row.recordedAt)}</TableCell>
                  </TableRow>)}</TableBody>
                </Table>
              </TableContainer>}
          </Section>
        </Grid>
      </Grid>
    </Stack>
  );
}
