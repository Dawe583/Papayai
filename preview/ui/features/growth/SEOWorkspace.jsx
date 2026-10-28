import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";

const panelSx = { minWidth: 0, borderColor: "divider", borderRadius: 3, backgroundColor: "background.paper" };
const tabs = [
  ["performance", "Performance"],
  ["clients", "Client audits"],
  ["keywords", "Keywords"],
  ["content", "Content"],
  ["backlinks", "Backlinks"],
  ["ai", "AI visibility"],
];
const intents = ["informational", "transactional", "navigational", "commercial"];
const numberLabel = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? "Not recorded" : Number(value).toLocaleString();
const dateLabel = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Date not reported";
  const date = new Date(value + "T12:00:00Z");
  return Number.isNaN(date.getTime()) ? "Date not reported" : date.toLocaleDateString("en-US", { timeZone: "UTC" });
};
const sectionSx = { ...panelSx, p: { xs: 2, md: 2.75 } };

function Section({ title, description, children, label }) {
  return <Paper component="section" aria-label={label || title} variant="outlined" sx={sectionSx}>
    <Stack spacing={1.75}>
      <Box><Typography component="h2" variant="h6" fontWeight={750}>{title}</Typography>
        {description && <Typography variant="body2" color="text.secondary" mt={0.5}>{description}</Typography>}</Box>
      {children}
    </Stack>
  </Paper>;
}

function Field({ label, ...props }) {
  return <TextField fullWidth size="small" label={label} {...props} />;
}

function RecordList({ rows, empty, render }) {
  if (!rows.length) return <Typography variant="body2" color="text.secondary">{empty}</Typography>;
  return <Stack component="ul" spacing={1} sx={{ listStyle: "none", p: 0, m: 0 }}>{rows.map(row => <Box component="li" key={row.id}>{render(row)}</Box>)}</Stack>;
}

function SearchConsole({ seo, onImport }) {
  const [batchId, setBatchId] = useState("");
  const [propertyKey, setPropertyKey] = useState("");
  const [reportKey, setReportKey] = useState("");
  const [file, setFile] = useState(null);
  const [metadata, setMetadata] = useState({ property: "", from: "", to: "", type: "" });
  const batches = seo?.gsc?.batches || [];
  const [rangeDays, setRangeDays] = useState(30);
  const batch = batches.find(item => item.id === batchId) || null;
  const property = batch?.properties?.find(item => item.key === propertyKey) || null;
  const report = property?.reports?.find(item => item.key === reportKey) || null;
  const safeDateRows = useMemo(() => {
    if (!report?.scopeComplete) return [];
    const counts = new Map();
    for (const row of report.dateRows || []) {
      const date = row.date;
      if (row.dateOnly !== true || !/^\d{4}-\d{2}-\d{2}$/.test(date || "")) continue;
      const parsed = new Date(date + "T12:00:00Z");
      if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) continue;
      counts.set(date, (counts.get(date) || 0) + 1);
    }
    return (report.dateRows || [])
      .filter(row => row.dateOnly === true && counts.get(row.date) === 1)
      .map(row => [row.date, row])
      .sort(([left], [right]) => left.localeCompare(right));
  }, [report]);
  const latest = safeDateRows.at(-1)?.[0];
  const dateRange = latest ? new Date(latest + "T12:00:00Z") : null;
  const trendStart = dateRange ? new Date(dateRange.getTime() - (rangeDays - 1) * 86400000).toISOString().slice(0, 10) : "";
  const trend = safeDateRows.filter(([date]) => date >= trendStart && date <= latest);
  const queue = report?.scopeComplete
    ? [...(report.queryRows || [])].filter(row => row.clicks === 0 && Number(row.impressions) > 0).slice(0, 5)
    : [];
  const canUseDates = safeDateRows.length > 0;

  async function submitImport(event) {
    event.preventDefault();
    if (!file) return;
    const form = event.currentTarget;
    const exactMetadata = Object.fromEntries(Object.entries(metadata).map(([key, value]) => [key, value.trim() || null]));
    const imported = await onImport(file, exactMetadata);
    if (imported) {
      setFile(null);
      form.reset();
    }
  }

  function dimensions(row) {
    return (row.dimensions || []).map(item => `${item.key}: ${item.value}`).join(" | ") || "Dimensions not reported";
  }

  return <Stack spacing={2}>
    <Section title="Search Console evidence" description="Each import, property, period, and search type stays separate. Query rows can omit anonymized searches and are not verified site-wide totals.">
      {!batches.length && <Typography role="status" variant="body2" color="text.secondary">No saved Search Console imports.</Typography>}
      {batches.length > 0 && <Grid container spacing={1.5}>
        <Grid item xs={12} md={4}><Field select label="Import batch" value={batchId} onChange={event => { setBatchId(event.target.value); setPropertyKey(""); setReportKey(""); }}>
          <MenuItem value="">Choose a batch</MenuItem>{batches.map(item => <MenuItem key={item.id} value={item.id}>{item.id} / {item.kind || "kind not recorded"} / imported {dateLabel(item.importedAt)}</MenuItem>)}
        </Field></Grid>
        <Grid item xs={12} md={4}><Field select label="Search Console property" value={propertyKey} disabled={!batch} onChange={event => { setPropertyKey(event.target.value); setReportKey(""); }}>
          <MenuItem value="">Choose one property</MenuItem>{(batch?.properties || []).map(item => <MenuItem key={item.key} value={item.key}>{item.label}</MenuItem>)}
        </Field></Grid>
        <Grid item xs={12} md={4}><Field select label="Report period and type" value={reportKey} disabled={!property} onChange={event => setReportKey(event.target.value)}>
          <MenuItem value="">Choose one report</MenuItem>{(property?.reports || []).map(item => <MenuItem key={item.key} value={item.key}>{item.from ?? "from not recorded"} to {item.to ?? "to not recorded"} / {item.type ?? "type not recorded"}</MenuItem>)}
        </Field></Grid>
      </Grid>}
      {batch && !property && <Typography role="status" variant="body2" color="text.secondary">Choose one property. Reports from separate properties are never combined.</Typography>}
      {property && !report && <Typography role="status" variant="body2" color="text.secondary">Choose an exact period and search type. Reports remain uncombined.</Typography>}
      {report && <Stack spacing={1.5}>
        <Typography variant="caption" color="text.secondary">Recorded scope: property {property.property ?? "not recorded"}; period {report.from ?? "from not recorded"} to {report.to ?? "to not recorded"}; type {report.type ?? "not recorded"}.</Typography>
        {!report.scopeComplete
          ? <Alert severity="warning">This report has incomplete scope. Exact unknown values remain visible above; metrics are withheld.</Alert>
          : <>
            {!canUseDates && <Alert severity="info">No unique Date-only rows are available. Query row values are displayed below without site-wide claims.</Alert>}
            {canUseDates && <Box>
              <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
                <Typography variant="subtitle2" fontWeight={700}>Daily trend, last {rangeDays} days through {latest}</Typography>
                {[30, 90, 550].map(days => <Button key={days} size="small" variant={rangeDays === days ? "contained" : "outlined"} aria-pressed={rangeDays === days} onClick={() => setRangeDays(days)}>{days} days</Button>)}
              </Stack>
              <Typography variant="caption" color="text.secondary">Only unique Date-only rows are used. Missing dates and duplicate dates are excluded, not treated as zeroes.</Typography>
              <Stack component="ol" aria-label="Search Console daily trend" spacing={0.5} sx={{ pl: 2.5, mb: 0 }}>
                {trend.map(([date, row]) => <Box component="li" key={date}><Typography variant="body2">{date}: {numberLabel(row.clicks)} clicks, {numberLabel(row.impressions)} impressions, position {numberLabel(row.position)}</Typography></Box>)}
              </Stack>
            </Box>}
            <Divider />
            <Typography variant="subtitle2" fontWeight={700}>Imported query rows ({report.queryRows?.length || 0})</Typography>
            {!report.queryRows?.length ? <Typography variant="body2" color="text.secondary">No query rows in this report.</Typography> : <Box sx={{ overflowX: "auto" }}>
              <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", "& th, & td": { textAlign: "left", p: 1, borderBottom: "1px solid", borderColor: "divider" } }}>
                <thead><tr><th>Query dimensions</th>{!canUseDates && <><th>Clicks</th><th>Impressions</th><th>Position</th></>}</tr></thead>
                <tbody>{report.queryRows.map((row, index) => <tr key={index}><td>{dimensions(row)}</td>{!canUseDates && <><td>{numberLabel(row.clicks)}</td><td>{numberLabel(row.impressions)}</td><td>{numberLabel(row.position)}</td></>}</tr>)}</tbody>
              </Box>
            </Box>}
            {canUseDates && <Typography variant="caption" color="text.secondary">Query row metrics are not used because safe Date-only measurements are available.</Typography>}
            {queue.length > 0 && <Box><Typography variant="subtitle2" fontWeight={700}>Content queue</Typography>
              <Typography variant="caption" color="text.secondary">Up to five query rows with zero clicks and positive impressions in this report only.</Typography>
              <RecordList rows={queue.map((row, index) => ({ ...row, id: String(index) }))} empty="No matching query rows." render={row => <Typography variant="body2">{dimensions(row)}: {numberLabel(row.impressions)} impressions, 0 clicks</Typography>} />
            </Box>}
          </>}
      </Stack>}
      {seo?.gsc?.legacy && (seo.gsc.legacy.queryRows?.length > 0 || seo.gsc.legacy.dateRows?.length > 0) && <>
        <Alert severity="info">
          Legacy rows have no import scope ({seo.gsc.legacy.queryRows.length} query rows, {seo.gsc.legacy.dateRows.length} date rows). No property, period, type, totals, or trends are inferred.
        </Alert>
        <Stack spacing={0.5} aria-label="Unscoped legacy Search Console rows">
          {seo.gsc.legacy.queryRows.map((row, index) => <Typography key={`query-${index}`} variant="caption">Unscoped legacy query row {index + 1}: {dimensions(row)}</Typography>)}
          {seo.gsc.legacy.dateRows.map((row, index) => <Typography key={`date-${index}`} variant="caption">Unscoped legacy date row {index + 1}: {row.date || "date not recorded"} / {row.dateOnly === true ? "Date-only dimension" : "date scope not verified"}</Typography>)}
        </Stack>
      </>}
    </Section>
    <Section title="Import a CSV export" description="The original file is passed to Papayai. Optional metadata is used only when you enter an exact verified value; filenames and client websites do not supply scope.">
      <Box component="form" onSubmit={submitImport}>
        <Stack spacing={1.5}>
          <Field type="file" label="Search Console CSV" inputProps={{ accept: ".csv,text/csv" }} onChange={event => setFile(event.target.files?.[0] || null)} InputLabelProps={{ shrink: true }} />
          <Grid container spacing={1.5}>{[["property", "Exact property"], ["from", "Period from"], ["to", "Period to"], ["type", "Search type"]].map(([key, label]) => <Grid item xs={12} sm={6} md={3} key={key}>
            <Field label={label} value={metadata[key]} onChange={event => setMetadata(current => ({ ...current, [key]: event.target.value }))} />
          </Grid>)}</Grid>
          <Button type="submit" variant="contained" disabled={!file}>Import CSV</Button>
        </Stack>
      </Box>
    </Section>
  </Stack>;
}

function ClientAudits({ clients, growth, publicAudit, feedVersion, onPublicChange }) {
  const [results, setResults] = useState({});
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => {
    let current = true;
    Promise.all(clients.map(async client => {
      try { return [client.id, await growth.resolveSeoClient(client.website)]; }
      catch { return [client.id, { status: "audit-unavailable" }]; }
    })).then(rows => { if (current) setResults(Object.fromEntries(rows)); });
    return () => { current = false; };
  }, [clients, growth, feedVersion]);
  async function refresh() {
    setRefreshing(true); setError("");
    try { onPublicChange(await growth.refreshSeoPublic()); }
    catch { setError("The public audit feed could not be refreshed."); }
    finally { setRefreshing(false); }
  }
  return <Section title="Client audit feed" description="Matches are resolved through Papayai's sanitized client audit API. Scores appear only for a current valid audit with recorded pages.">
    <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between" gap={1}>
      <Typography variant="body2" color="text.secondary">Feed: {publicAudit?.status || "not reported"}{publicAudit?.snapshot?.snapshot_date ? ` / snapshot ${publicAudit.snapshot.snapshot_date}` : ""}</Typography>
      <Button variant="outlined" onClick={refresh} disabled={refreshing}>{refreshing ? "Refreshing..." : "Refresh audit feed"}</Button>
    </Stack>
    {error && <Alert severity="error">{error}</Alert>}
    {!clients.length ? <Typography variant="body2" color="text.secondary">No client websites are recorded in Papayai.</Typography> : <Stack spacing={1}>
      {clients.map(client => {
        const result = results[client.id];
        const validScore = result?.status === "client-match"
          && result.audit?.state === "ok"
          && result.audit.pages !== null
          && result.audit.pages !== undefined
          && Number(result.audit.pages) > 0
          && result.audit.score !== null
          && result.audit.score !== undefined
          && Number.isFinite(Number(result.audit.score));
        const stale = result?.status === "client-match" && result.audit?.state === "stale";
        const archived = result?.status === "client-match" && result.audit?.state === "archived";
        return <Paper key={client.id} variant="outlined" sx={{ p: 1.5, borderColor: "divider", backgroundColor: "background.default" }}>
          <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
            <Box minWidth={0}><Typography fontWeight={700}>{client.name}</Typography><Typography variant="caption" color="text.secondary">{client.website}</Typography></Box>
            <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
              <Chip size="small" variant="outlined" label={result?.status || "Resolving"} />
              {validScore && <Chip size="small" color="primary" label={`Score ${result.audit.score}`} />}
              {stale && <Chip size="small" color="warning" label="Stale audit" />}
              {archived && <Chip size="small" variant="outlined" label="Archived audit" />}
            </Stack>
          </Stack>
          {result?.status === "client-match" && <Box mt={0.75}>
            <Typography variant="caption" color="text.secondary" display="block">
              Audit state: {result.audit?.state || "not recorded"}; pages: {numberLabel(result.audit?.pages)}{result.snapshotDate ? `; snapshot ${dateLabel(result.snapshotDate)}` : ""}
            </Typography>
            <Box component="details" sx={{ mt: 0.75 }}>
              <Box component="summary" sx={{ cursor: "pointer", typography: "body2", fontWeight: 700 }}>Audit evidence</Box>
              {result.audit?.assessment && <Typography variant="body2" mt={1}>{result.audit.assessment}</Typography>}
              {result.audit?.categories?.length > 0 && <Stack spacing={0.5} mt={1} aria-label={`Audit categories for ${client.name}`}>
                {result.audit.categories.map(category => <Typography key={category.id} variant="body2">
                  {category.id}{validScore ? `: ${numberLabel(category.score)}` : ": category score withheld"}
                </Typography>)}
              </Stack>}
              {result.audit?.findings?.length > 0 && <Stack spacing={0.75} mt={1} aria-label={`Audit findings for ${client.name}`}>
                {result.audit.findings.map((finding, index) => <Typography key={`${finding.code}-${index}`} variant="body2">
                  {finding.severity || "Severity not reported"}{finding.code ? ` / ${finding.code}` : ""}: {finding.text || "Finding text not reported"}
                  {finding.recommendation ? ` Recommendation: ${finding.recommendation}` : ""}
                  {finding.path ? ` Path: ${finding.path}` : ""}
                </Typography>)}
              </Stack>}
              {result.audit?.drift?.length > 0 && <Stack spacing={0.75} mt={1} aria-label={`Audit drift for ${client.name}`}>
                {result.audit.drift.map((item, index) => <Typography key={`${item.rule}-${index}`} variant="body2">
                  {item.severity || "Severity not reported"}{item.rule ? ` / ${item.rule}` : ""}: {item.text || "Drift text not reported"}
                  {item.path ? ` Path: ${item.path}` : ""}
                </Typography>)}
              </Stack>}
            </Box>
          </Box>}
        </Paper>;
      })}
    </Stack>}
  </Section>;
}

function SEOForm({ fields, onSubmit, submitLabel }) {
  return <Box component="form" onSubmit={event => {
    event.preventDefault();
    const form = event.currentTarget;
    const result = onSubmit(new FormData(form));
    if (result && typeof result.then === "function") {
      result.then(saved => { if (saved !== null && saved !== false) form.reset(); });
    } else if (result !== false) {
      form.reset();
    }
  }}>
    <Grid container spacing={1.25} alignItems="center">{fields.map(field => <Grid item xs={12} sm={6} md={field.md || 3} key={field.name}>
      <Field label={field.label} name={field.name} type={field.type || "text"} required={field.required !== false} select={Boolean(field.options)} defaultValue={field.options ? "" : undefined} inputProps={field.inputProps}>
        {field.options?.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
      </Field>
    </Grid>)}<Grid item xs={12} sm="auto"><Button type="submit" variant="contained">{submitLabel}</Button></Grid></Grid>
  </Box>;
}

export default function SEOWorkspace({ model, growth, onRefresh, tab, onTabChange }) {
  const seo = model?.seo || {};
  const [feedback, setFeedback] = useState("");
  const [feedbackSeverity, setFeedbackSeverity] = useState("success");
  const [busy, setBusy] = useState(false);
  const [publicAudit, setPublicAudit] = useState(model?.publicAudit || {});
  const [publicAuditVersion, setPublicAuditVersion] = useState(0);
  useEffect(() => setPublicAudit(model?.publicAudit || {}), [model?.publicAudit]);
  useEffect(() => {
    const unsubscribe = growth.subscribeSeoPublic?.(state => {
      setPublicAudit(state);
      setPublicAuditVersion(version => version + 1);
    });
    return typeof unsubscribe === "function" ? unsubscribe : undefined;
  }, [growth]);
  function updatePublicAudit(state) {
    setPublicAudit(state);
    setPublicAuditVersion(version => version + 1);
  }

  async function mutate(method, ...args) {
    setBusy(true); setFeedback("");
    try {
      const result = await growth.writeSeo(method, ...args);
      if (result === null || result === false) throw new Error("Papayai did not confirm this change.");
      setFeedbackSeverity("success");
      setFeedback("Saved to the canonical SEO register.");
      await onRefresh?.();
      return result;
    } catch (error) {
      setFeedbackSeverity("error");
      setFeedback(error?.message || "The change could not be saved.");
      return null;
    } finally { setBusy(false); }
  }

  async function importFile(file, metadata) {
    setBusy(true); setFeedback("");
    try {
      await growth.importSeoGsc(file, metadata);
      setFeedbackSeverity("success");
      setFeedback("Search Console export imported.");
      await onRefresh?.();
      return true;
    } catch (error) {
      setFeedbackSeverity("error");
      setFeedback(error?.message || "The Search Console export could not be imported.");
      return false;
    } finally { setBusy(false); }
  }

  async function deleteRecord(method, id) {
    await mutate(method, id);
  }

  const keywordRows = [...(seo.words || [])].sort((left, right) => (left.term || "").localeCompare(right.term || ""));
  const pageRows = seo.pages || [];
  const linkRows = seo.links || [];
  const aiRows = seo.ai || [];
  const auditRows = seo.audit || [];
  const onpageRows = seo.onpage || [];
  function saveKeyword(form) {
    const term = String(form.get("term") || "").trim().toLowerCase().slice(0, 80);
    const hasTarget = Number(form.get("target")) >= 1;
    const priorTarget = keywordRows.find(row => row.term === term)?.target;
    if (!hasTarget && !(Number(priorTarget) >= 1)) {
      setFeedbackSeverity("error");
      setFeedback("Target position is required for a new keyword.");
      return false;
    }
    return mutate("pridejSlovo", form.get("term"), form.get("position"), form.get("target"), form.get("intent"));
  }

  return <Stack spacing={2} data-growth-workspace="seo">
    {feedback && <Alert role="status" severity={feedbackSeverity} onClose={() => setFeedback("")}>{feedback}</Alert>}
    <Paper variant="outlined" sx={{ ...panelSx, p: { xs: 1, md: 1.5 } }}>
      <Tabs value={tab} onChange={(_event, value) => onTabChange?.(value)} variant="scrollable" scrollButtons="auto" aria-label="SEO workspace">
        {tabs.map(([value, label]) => <Tab key={value} value={value} label={label} id={`seo-tab-${value}`} aria-controls={tab === value ? `seo-panel-${value}` : undefined} />)}
      </Tabs>
    </Paper>
    <Box role="tabpanel" id={`seo-panel-${tab}`} tabIndex={0} aria-labelledby={`seo-tab-${tab}`}>
      {tab === "performance" && <SearchConsole seo={seo} onImport={importFile} />}
      {tab === "clients" && <ClientAudits clients={model?.clients || []} growth={growth} publicAudit={publicAudit} feedVersion={publicAuditVersion} onPublicChange={updatePublicAudit} />}
      {tab === "keywords" && <Stack spacing={2}>
        <Section title="Keyword register" description="Owner-entered observations only. No rank scraping or external lookup is performed.">
          <SEOForm submitLabel="Save keyword" fields={[
            { name: "term", label: "Keyword", required: true, md: 4 },
            { name: "position", label: "Observed position", type: "number", required: true, inputProps: { min: 1, step: 1 } },
            { name: "target", label: "Target position", type: "number", required: false, inputProps: { min: 1, step: 1 } },
            { name: "intent", label: "Intent", required: false, options: [["", "No intent recorded"], ...intents.map(value => [value, value])] },
          ]} onSubmit={saveKeyword} />
        </Section>
        <Section title="Tracked keywords">
          <RecordList rows={keywordRows} empty="No owner-entered keywords yet." render={row => <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between" gap={1}>
            <Box><Typography fontWeight={700}>{row.term}</Typography><Typography variant="caption" color="text.secondary">Position {numberLabel(row.position)} / target {numberLabel(row.target)} / intent {row.intent || "not recorded"}</Typography></Box>
            <Stack direction="row" gap={1}><Field select label={`Intent for ${row.term}`} value={row.intent || ""} onChange={event => mutate("nastavZamer", row.id, event.target.value)}>
              <MenuItem value="">No intent</MenuItem>{intents.map(value => <MenuItem key={value} value={value}>{value}</MenuItem>)}
            </Field><Button color="error" disabled={busy} onClick={() => deleteRecord("smazSlovo", row.id)}>Delete</Button></Stack>
          </Stack>} />
        </Section>
      </Stack>}
      {tab === "content" && <Stack spacing={2}>
        <Section title="Content queue" description="Maintain pages and use the canonical on-page checklist. Checklist values are projected from their existing owner.">
          <SEOForm submitLabel="Add page" fields={[{ name: "url", label: "Page URL", required: true, md: 5 }, { name: "note", label: "Owner note", required: false, md: 5 }]} onSubmit={form => mutate("pridejStranku", form.get("url"), form.get("note"))} />
          <RecordList rows={pageRows} empty="No owner-entered pages." render={row => <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
            <Box minWidth={0}><Typography sx={{ overflowWrap: "anywhere" }}>{row.url}</Typography>{row.note && <Typography variant="caption" color="text.secondary">{row.note}</Typography>}</Box>
            <Button color="error" disabled={busy} onClick={() => deleteRecord("smazStranku", row.id)}>Delete page</Button>
          </Stack>} />
        </Section>
        <Section title="Canonical on-page checks" description="Checklist names and completion state come from the canonical SEO owner.">
          <RecordList rows={onpageRows} empty="No on-page checks are available." render={row => <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
            <Typography>{row.label}</Typography><Button variant="outlined" disabled={busy} aria-pressed={row.done} onClick={() => mutate("preklopOnpage", row.id)}>{row.done ? "Complete" : "Mark complete"}</Button>
          </Stack>} />
        </Section>
        <Section title="Manual audit checklist"><RecordList rows={auditRows} empty="No audit checks are available." render={row => <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
          <Typography>{row.label}</Typography><Button variant="outlined" disabled={busy} aria-pressed={row.done} onClick={() => mutate("preklopAudit", row.id)}>{row.done ? "Complete" : "Mark complete"}</Button>
        </Stack>} /></Section>
      </Stack>}
      {tab === "backlinks" && <Stack spacing={2}>
        <Section title="Backlink register" description="Manual evidence only. Links are not crawled or verified by this workspace.">
          <SEOForm submitLabel="Add backlink" fields={[
            { name: "url", label: "Source URL", required: true, md: 4 }, { name: "anchor", label: "Anchor text", required: false, md: 3 },
            { name: "type", label: "Link type", md: 2, options: [["", "Choose a type"], ["editorial", "Editorial"], ["guest", "Guest"], ["directory", "Directory"], ["other", "Other"]] },
            { name: "status", label: "Observed status", md: 2, options: [["", "Choose a status"], ["live", "Live"], ["pending", "Pending"], ["lost", "Lost"]] },
          ]} onSubmit={form => mutate("pridejLink", form.get("url"), form.get("anchor"), form.get("type"), form.get("status"))} />
          <RecordList rows={linkRows} empty="No owner-entered backlink evidence." render={row => <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
            <Box minWidth={0}><Typography sx={{ overflowWrap: "anywhere" }}>{row.url}</Typography><Typography variant="caption" color="text.secondary">{row.anchor || "Anchor not recorded"} / {row.type || "type not recorded"} / {row.status || "status not recorded"}</Typography></Box>
            <Button color="error" disabled={busy} onClick={() => deleteRecord("smazLink", row.id)}>Delete link</Button>
          </Stack>} />
        </Section>
      </Stack>}
      {tab === "ai" && <Stack spacing={2}>
        <Section title="AI visibility observations" description="Record manually observed prompts and citations. No AI service is called.">
          <SEOForm submitLabel="Save observation" fields={[
            { name: "prompt", label: "Observed prompt", required: true, md: 4 },
            { name: "cited", label: "Papayai cited?", options: [["", "Choose yes or no"], ["yes", "Yes"], ["no", "No"]], md: 2 },
            { name: "competitor", label: "Competitor", required: false, md: 3 },
            { name: "competitorCited", label: "Competitor cited?", options: [["", "Choose yes or no"], ["yes", "Yes"], ["no", "No"]], md: 2 },
          ]} onSubmit={form => mutate("pridejAi", form.get("prompt"), form.get("cited") === "yes", form.get("competitor"), form.get("competitorCited") === "yes")} />
          <RecordList rows={aiRows} empty="No owner-entered AI observations." render={row => <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" gap={1}>
            <Box><Typography>{row.prompt}</Typography><Typography variant="caption" color="text.secondary">Papayai citation: {row.cited === null ? "not recorded" : row.cited ? "yes" : "no"}; competitor: {row.competitor || "not recorded"}; competitor cited: {row.competitorCited === null ? "not recorded" : row.competitorCited ? "yes" : "no"}</Typography></Box>
            <Button color="error" disabled={busy} onClick={() => deleteRecord("smazAi", row.id)}>Delete observation</Button>
          </Stack>} />
        </Section>
      </Stack>}
    </Box>
  </Stack>;
}
