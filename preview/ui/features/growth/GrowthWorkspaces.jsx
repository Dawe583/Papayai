import { useEffect, useMemo, useState } from "react";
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
  Select,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import RadarWorkspace from "./RadarWorkspace";
import AutomationWorkspaces from "./AutomationWorkspaces";
import SEOWorkspace from "./SEOWorkspace";


const panelSx = {
  minWidth: 0,
  borderColor: "divider",
  borderRadius: 3,
  backgroundColor: "background.paper",
};

const CHANNEL_LABELS = Object.freeze({
  formular: "Contact form",
  linkedin: "LinkedIn",
  telefon: "Phone",
  email: "Email",
});

const STAGE_LABELS = Object.freeze({
  NEW: "New",
  INVITED: "Invited",
  ACCEPTED: "Accepted",
  MSG1: "Message 1",
  MSG2: "Message 2",
  MSG3: "Message 3",
  REPLIED: "Replied",
  CLOSED: "Closed",
});

function safeHttpUrl(value) {
  if (typeof value !== "string" || !value) return "";
  try {
    const url = new URL(value, window.location.href);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

function linkedinUrl(value) {
  const url = safeHttpUrl(value);
  return /^https:\/\/(www\.)?linkedin\.com\/in\//i.test(url) ? url : "";
}

function dateLabel(value) {
  if (typeof value !== "string" || !value) return "Date not reported";
  const date = new Date(value.slice(0, 10) + "T12:00:00");
  return Number.isNaN(date.getTime()) ? "Date not reported" : date.toLocaleDateString();
}

function SourceStatus({ routeId, status, source, error, onRetry, ready }) {
  const seoRoute = routeId === "seo";
  const defaultSource = routeId === "outreach" ? "Papayai records" : "Papayai workspace";
  const chipLabel = status === "loading"
    ? "Verifying source"
    : status === "error"
      ? "Unavailable"
      : status === "signed-out"
        ? "Sign-in required"
        : seoRoute
          ? "Editable owner records"
          : source?.connected
            ? "Connected, read only"
            : "Local records";

  const pendingSync = Number.isFinite(source?.pendingChanges) && source.pendingChanges >= 0
    ? source.pendingChanges === 0
      ? "no changes waiting to sync"
      : `${source.pendingChanges} ${source.pendingChanges === 1 ? "change" : "changes"} waiting to sync`
    : "pending change count unknown";
  const syncStatus = source?.syncAvailable === false
    ? "Sync state unavailable"
    : source?.syncRunning === true
      ? `Sync in progress; ${pendingSync}`
      : source?.syncConnected === true
        ? `Sync connected; ${pendingSync}`
        : source?.syncConnected === false
          ? "Sync not connected"
          : "Sync state unknown";

  return (
    <Paper component="section" aria-label="Data source" variant="outlined" sx={{ ...panelSx, p: { xs: 2, md: 2.5 }, mb: 2.5 }}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }}>
        <Box minWidth={0}>
          <Typography variant="overline" color="text.secondary">Source</Typography>
          <Typography variant="body1" fontWeight={700}>{source?.label || defaultSource}</Typography>
          <Typography variant="caption" color="text.secondary">
            {seoRoute
              ? `SEO records are owner-editable in Papayai. ${syncStatus}${source?.lastSyncAt ? ` Last sync: ${source.lastSyncAt}.` : ""}${source?.syncError ? ` Sync error: ${source.syncError}` : ""}`
              : routeId === "outreach"
                ? "Local Radar and client records. Drafts stay in this view only; copying never sends them."
                : routeId === "radar"
                  ? "Findings use the synchronized Papayai store. Latest observation date is not a worker heartbeat."
                  : routeId.startsWith("automation")
                    ? "Workspace membership is verified before safe, read-only automation records are loaded."
                    : "Workspace membership is checked before lead or reply records are read."}
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
          <Chip size="small" label={chipLabel} color={status === "error" ? "error" : source?.connected ? "success" : "default"} />
          {!seoRoute && source?.readOnly && <Chip size="small" variant="outlined" label="Read only" />}
        </Stack>
      </Stack>
      {status === "loading" && (
        <Typography role="status" aria-live="polite" variant="body2" color="text.secondary" mt={1.5}>
          {ready ? "Checking access and loading records..." : "Preparing Papayai data..."}
        </Typography>
      )}
      {status === "signed-out" && (
        <Alert severity="info" sx={{ mt: 1.5 }}>Sign in to Papayai before opening this workspace.</Alert>
      )}
      {status === "error" && (
        <Alert
          severity="error"
          role="alert"
          action={<Button color="inherit" size="small" onClick={onRetry}>Retry read</Button>}
          sx={{ mt: 1.5, alignItems: "center" }}
        >
          {error?.message || "The source could not be read. The queue state is unknown."}
        </Alert>
      )}
    </Paper>
  );
}

function EmptyState({ title, children }) {
  return (
    <Paper component="section" variant="outlined" sx={{ ...panelSx, p: { xs: 2.5, md: 4 }, textAlign: "center" }}>
      <Typography component="h2" variant="h6" fontWeight={700} mb={0.75}>{title}</Typography>
      <Typography variant="body2" color="text.secondary">{children}</Typography>
    </Paper>
  );
}

function useGrowthRead(routeId, growth, ready, signedIn, identity) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ status: "loading", data: null, error: null });

  useEffect(() => {
    let current = true;
    if (!ready) {
      setResult({ status: "loading", data: null, error: null });
      return () => { current = false; };
    }
    if (!signedIn) {
      setResult({ status: "signed-out", data: null, error: null });
      return () => { current = false; };
    }
    setResult({ status: "loading", data: null, error: null });
    Promise.resolve()
      .then(() => growth.read(routeId, attempt > 0))
      .then(data => {
        if (current) setResult({ status: "ready", data, error: null });
      })
      .catch(error => {
        if (current) setResult({ status: "error", data: null, error });
      });
    return () => { current = false; };
  }, [attempt, growth, identity, ready, routeId, signedIn]);

  return { ...result, retry: () => setAttempt(value => value + 1) };
}

function OutreachWorkspace({ model, growth }) {
  const candidates = Array.isArray(model?.candidates) ? model.candidates : [];
  const [selectedId, setSelectedId] = useState("");
  const [channel, setChannel] = useState("");
  const [variant, setVariant] = useState("");
  const [editedText, setEditedText] = useState(null);
  const [copyStatus, setCopyStatus] = useState("");
  const selected = candidates.find(candidate => candidate.id === selectedId) || null;
  const channels = selected?.channels || [];
  const channelId = channels.some(item => item.id === channel) ? channel : selected?.initialChannel || "";
  const variants = selected?.variantsByChannel?.[channelId] || [];
  const variantId = variants.some(item => item.id === variant) ? variant : selected?.initialVariant || "";
  const generated = useMemo(
    () => selected && growth.prepareOutreach(selected.id, channelId, variantId),
    [channelId, growth, selected, variantId],
  );
  const draftText = editedText === null ? generated?.text || "" : editedText;
  const sourceUrl = safeHttpUrl(selected?.sourceUrl);

  useEffect(() => {
    if (!candidates.length) {
      setSelectedId("");
      setEditedText(null);
      setCopyStatus("");
      return;
    }
    if (!candidates.some(candidate => candidate.id === selectedId)) {
      const hadSelection = Boolean(selectedId);
      const first = candidates[0];
      setSelectedId(first.id);
      setChannel(first.initialChannel || "");
      setVariant(first.initialVariant || "");
      if (hadSelection) {
        setEditedText(null);
        setCopyStatus("");
      }
    }
  }, [candidates, selectedId]);


  const chooseCandidate = candidate => {
    setSelectedId(candidate.id);
    setChannel(candidate.initialChannel || "");
    setVariant(candidate.initialVariant || "");
    setEditedText(null);
    setCopyStatus("");
  };

  const copyText = async (value, label) => {
    if (!value) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(value);
      setCopyStatus(label + " copied. You send it.");
    } catch {
      setCopyStatus("Copy is unavailable here. Select the draft and copy it manually. Nothing was sent.");
    }
  };

  if (!candidates.length) {
    return <EmptyState title="No outreach candidate yet">Add a client in Clients or wait for a new Radar finding. Papayai will not invent a contact or a reason to write.</EmptyState>;
  }

  return (
    <Grid container spacing={2.5} data-growth-workspace="outreach">
      <Grid item xs={12} lg={8}>
        <Paper component="section" aria-label="Outreach draft editor" variant="outlined" sx={{ ...panelSx, p: { xs: 2, md: 3 } }}>
          <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} spacing={1} mb={2}>
            <Box>
              <Typography variant="overline" color="text.secondary">Human writing bench</Typography>
              <Typography component="h2" variant="h5" fontWeight={700}>First-contact draft</Typography>
            </Box>
            <Chip label="Draft only · not sent" variant="outlined" color="warning" sx={{ color: "text.primary", borderColor: "warning.main" }} />
          </Stack>
          <Typography variant="body2" color="text.secondary" mb={2}>
            Choose a permitted channel and edit the words. Copying never sends; you decide what happens next.
          </Typography>
          <Typography component="h3" variant="subtitle2" fontWeight={700} mb={1}>Channel</Typography>
          <ToggleButtonGroup
            exclusive
            value={channelId}
            onChange={(_, value) => {
              if (!value) return;
              setChannel(value);
              setVariant(selected?.variantsByChannel?.[value]?.[0]?.id || "");
              setEditedText(null);
              setCopyStatus("");
            }}
            aria-label="Permitted outreach channel"
            sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 2.5, "& .MuiToggleButtonGroup-grouped": { border: "1px solid", borderColor: "divider", borderRadius: "999px !important", px: 1.75 } }}
          >
            {channels.map(item => (
              <ToggleButton key={item.id} value={item.id} aria-label={CHANNEL_LABELS[item.id] || item.id} sx={{ minHeight: 42, textTransform: "none" }}>
                {CHANNEL_LABELS[item.id] || item.id}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <Typography component="h3" variant="subtitle2" fontWeight={700} mb={1}>Approach</Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap mb={2.5}>
            {variants.map(item => (
              <Button
                key={item.id}
                type="button"
                variant={variantId === item.id ? "contained" : "outlined"}
                aria-pressed={variantId === item.id}
                onClick={() => {
                  setVariant(item.id);
                  setEditedText(null);
                  setCopyStatus("");
                }}
                sx={{ minHeight: 42, textTransform: "none", color: variantId === item.id ? "common.white" : "text.primary", backgroundColor: variantId === item.id ? "info.charts.300" : undefined, "&:hover": variantId === item.id ? { backgroundColor: "info.charts.400" } : undefined }}
              >
                {item.label}
              </Button>
            ))}
          </Stack>
          {generated?.subject && (
            <Stack direction={{ xs: "column", sm: "row" }} alignItems={{ xs: "stretch", sm: "center" }} justifyContent="space-between" spacing={1} mb={2}>
              <Typography variant="body2" color="text.secondary"><strong>Subject:</strong> {generated.subject}</Typography>
              <Button type="button" size="small" onClick={() => copyText(generated.subject, "Subject")} sx={{ alignSelf: { xs: "flex-start", sm: "center" } }}>Copy subject</Button>
            </Stack>
          )}
          <TextField
            label="Outreach draft"
            value={draftText}
            onChange={event => { setEditedText(event.target.value); setCopyStatus(""); }}
            multiline
            minRows={9}
            fullWidth
            inputProps={{ "aria-describedby": "outreach-draft-note" }}
            sx={{ "& .MuiInputBase-root": { alignItems: "flex-start", lineHeight: 1.65 } }}
          />
          <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "center" }} spacing={1.5} mt={2}>
            <Typography id="outreach-draft-note" variant="caption" color="text.secondary">Local draft. No send action exists in this workspace.</Typography>
            <Button type="button" variant="contained" onClick={() => copyText(draftText, "Draft")} disabled={!draftText.trim()} sx={{ minHeight: 44, color: "common.white", backgroundColor: "info.charts.300", "&:hover": { backgroundColor: "info.charts.400" } }}>
              Copy draft
            </Button>
          </Stack>
          <Typography role="status" aria-live="polite" variant="body2" mt={1} minHeight={24} color="text.secondary">{copyStatus}</Typography>
        </Paper>
      </Grid>
      <Grid item xs={12} lg={4}>
        <Stack spacing={2.5}>
          <Paper component="section" aria-label="Choose a contact" variant="outlined" sx={{ ...panelSx, p: { xs: 2, md: 2.5 } }}>
            <Typography variant="overline" color="text.secondary">Recipients</Typography>
            <Typography component="h2" variant="h6" fontWeight={700} mb={1.5}>Choose a contact</Typography>
            <Stack spacing={0.75}>
              {candidates.map(candidate => (
                <Button
                  key={candidate.id}
                  type="button"
                  onClick={() => chooseCandidate(candidate)}
                  aria-pressed={selectedId === candidate.id}
                  variant={selectedId === candidate.id ? "contained" : "text"}
                  sx={{ minHeight: 58, justifyContent: "flex-start", textAlign: "left", textTransform: "none", px: 1.5, borderRadius: 2, color: selectedId === candidate.id ? "common.white" : "primary.main", backgroundColor: selectedId === candidate.id ? "info.charts.300" : undefined, "&:hover": selectedId === candidate.id ? { backgroundColor: "info.charts.400" } : undefined }}
                >
                  <Box minWidth={0}>
                    <Typography variant="body2" fontWeight={700} noWrap>{candidate.name}</Typography>
                    <Typography variant="caption" color={selectedId === candidate.id ? "inherit" : "text.secondary"}>{candidate.sourceDetail}</Typography>
                  </Box>
                </Button>
              ))}
            </Stack>
          </Paper>
          {selected && (
            <Paper component="aside" aria-label="Contact context" variant="outlined" sx={{ ...panelSx, p: { xs: 2, md: 2.5 } }}>
              <Typography variant="overline" color="text.secondary">Contact context</Typography>
              <Typography component="h2" variant="h6" fontWeight={700}>{selected.name}</Typography>
              <Stack direction="row" spacing={1} flexWrap="wrap" mt={1} mb={2}>
                <Chip size="small" label={selected.temperature} color={selected.temperature === "Warm contact" ? "success" : "warning"} />
                <Chip size="small" variant="outlined" label={selected.source} />
              </Stack>
              <Divider sx={{ mb: 1.5 }} />
              <Typography variant="caption" color="text.secondary">Reason to write</Typography>
              <Typography variant="body2" mt={0.5}>{selected.problem || "No problem was supplied by this source."}</Typography>
              {selected.service && (
                <>
                  <Typography variant="caption" color="text.secondary" display="block" mt={2}>Relevant service</Typography>
                  <Typography variant="body2" mt={0.5}>{selected.service}</Typography>
                </>
              )}
              {sourceUrl && <Link href={sourceUrl} target="_blank" rel="noopener noreferrer" underline="hover" display="inline-block" mt={2}>Open source record</Link>}
              <Typography variant="caption" color="text.secondary" display="block" mt={2}>
                {selected.temperature === "Cold contact"
                  ? "Email is unavailable for cold contacts. Use only the channels listed above."
                  : "This contact is marked warm by existing Papayai relationship data."}
              </Typography>
            </Paper>
          )}
        </Stack>
      </Grid>
    </Grid>
  );
}

function LeadsWorkspace({ model }) {
  const rows = Array.isArray(model?.rows) ? model.rows : [];
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("all");
  const [excludedOnly, setExcludedOnly] = useState(false);
  const stages = [...new Set(rows.map(row => row.stage).filter(Boolean))];
  const visible = rows.filter(row => {
    const company = row.company || {};
    if (excludedOnly && company.excluded !== true) return false;
    if (stage !== "all" && row.stage !== stage) return false;
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return true;
    return [row.full_name, row.title, company.name, company.job_title, company.segment]
      .some(value => String(value || "").toLocaleLowerCase().includes(needle));
  });

  if (!rows.length) {
    return <EmptyState title="No leads in this source">The verified source returned no lead rows. This is not a connection error.</EmptyState>;
  }

  return (
    <Stack spacing={2} data-growth-workspace="leads">
      <Paper component="section" aria-label="Lead filters" variant="outlined" sx={{ ...panelSx, p: { xs: 2, md: 2.5 } }}>
        <Grid container spacing={1.5} alignItems="center">
          <Grid item xs={12} md={6}>
            <TextField label="Search people and company signals" value={query} onChange={event => setQuery(event.target.value)} fullWidth size="small" />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Select value={stage} onChange={event => setStage(event.target.value)} fullWidth size="small" aria-label="Filter by lead stage">
              <MenuItem value="all">All stages</MenuItem>
              {stages.map(value => <MenuItem key={value} value={value}>{STAGE_LABELS[value] || value}</MenuItem>)}
            </Select>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Button type="button" fullWidth variant={excludedOnly ? "contained" : "outlined"} aria-pressed={excludedOnly} onClick={() => setExcludedOnly(value => !value)} sx={{ minHeight: 40, textTransform: "none", color: excludedOnly ? "common.white" : "text.primary", backgroundColor: excludedOnly ? "info.charts.300" : undefined, "&:hover": excludedOnly ? { backgroundColor: "info.charts.400" } : undefined }}>
              {excludedOnly ? "Showing excluded" : "Show excluded only"}
            </Button>
          </Grid>
        </Grid>
        <Typography role="status" aria-live="polite" variant="caption" color="text.secondary" display="block" mt={1.25}>
          Showing {visible.length} of {rows.length} source leads. Excluded records are labeled and never queued.
        </Typography>
      </Paper>
      {!visible.length
        ? <EmptyState title="No leads match these filters">Clear the search or change the stage and exclusion filters.</EmptyState>
        : (
          <TableContainer component={Paper} variant="outlined" sx={{ ...panelSx, overflowX: "auto" }}>
            <Table aria-label="Read-only leads" size="medium" sx={{ minWidth: 760 }}>
              <TableHead>
                <TableRow>
                  <TableCell>Contact</TableCell>
                  <TableCell>Company signal</TableCell>
                  <TableCell>Stage</TableCell>
                  <TableCell>Contact rule</TableCell>
                  <TableCell>Added</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visible.map(row => {
                  const company = row.company || {};
                  const profile = linkedinUrl(row.linkedin_url);
                  const exclusion = company.excluded === true
                    ? "Excluded"
                    : company.excluded === false
                      ? "Not excluded"
                      : "Not reported by source";
                  return (
                    <TableRow key={row.id} hover>
                      <TableCell>
                        <Typography variant="body2" fontWeight={700}>{row.full_name || "Lead " + row.id}</Typography>
                        <Typography variant="caption" color="text.secondary" display="block">{row.title || "Role not reported"}</Typography>
                        {profile && <Link href={profile} target="_blank" rel="noopener noreferrer" variant="caption">Open LinkedIn profile</Link>}
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{company.name || "Company not reported"}</Typography>
                        <Typography variant="caption" color="text.secondary" display="block">{company.job_title || company.segment || "No source signal"}</Typography>
                      </TableCell>
                      <TableCell><Chip size="small" label={STAGE_LABELS[row.stage] || row.stage || "Unknown"} variant="outlined" /></TableCell>
                      <TableCell>
                        <Stack spacing={0.5} alignItems="flex-start">
                          <Chip size="small" label={exclusion} color={company.excluded === true ? "warning" : "default"} />
                          {company.excluded === true && company.excluded_why && <Typography variant="caption" color="text.secondary">{company.excluded_why}</Typography>}
                        </Stack>
                      </TableCell>
                      <TableCell><Typography variant="body2">{dateLabel(row.created_at)}</Typography></TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
    </Stack>
  );
}

function RepliesWorkspace({ model }) {
  const rows = Array.isArray(model?.rows) ? model.rows : [];
  const counts = model?.counts || {};
  const [selectedId, setSelectedId] = useState("");
  const selected = rows.find(row => row.id === selectedId) || rows[0] || null;
  const profile = linkedinUrl(selected?.linkedin_url);

  useEffect(() => {
    if (selected && selected.id !== selectedId) setSelectedId(selected.id);
    if (!selected && selectedId) setSelectedId("");
  }, [selected, selectedId]);

  return (
    <Stack spacing={2.5} data-growth-workspace="replies">
      <Grid container spacing={1.5} sx={{ width: "100%" }}>
        {[
          ["Needs review", counts.needsReview ?? rows.length],
          ["Replied", counts.replied ?? 0],
          ["Draft openers", counts.drafts ?? 0],
          ["Closed", counts.closed ?? 0],
        ].map(([label, value]) => (
          <Grid item xs={6} md={3} key={label}>
            <Paper component="article" variant="outlined" sx={{ ...panelSx, p: 2, minHeight: 108 }}>
              <Typography variant="caption" color="text.secondary">{label}</Typography>
              <Typography variant="h4" fontWeight={700} mt={0.5}>{value}</Typography>
            </Paper>
          </Grid>
        ))}
      </Grid>
      {!rows.length
        ? <EmptyState title="No reply needs review">The connected source returned no review rows. Reply text is not inferred from status.</EmptyState>
        : (
          <Grid container spacing={2.5} sx={{ width: "100%" }}>
            <Grid item xs={12} md={5}>
              <Paper component="section" aria-label="Replies needing review" variant="outlined" sx={{ ...panelSx, p: { xs: 2, md: 2.5 } }}>
                <Typography variant="overline" color="text.secondary">Review queue</Typography>
                <Typography component="h2" variant="h6" fontWeight={700} mb={1.5}>People who replied</Typography>
                <Stack spacing={0.75}>
                  {rows.map(row => (
                    <Button
                      key={row.id}
                      type="button"
                      onClick={() => setSelectedId(row.id)}
                      variant={selected?.id === row.id ? "contained" : "text"}
                      aria-pressed={selected?.id === row.id}
                      sx={{ justifyContent: "flex-start", textAlign: "left", textTransform: "none", minHeight: 62, borderRadius: 2, color: selected?.id === row.id ? "common.white" : "text.primary", backgroundColor: selected?.id === row.id ? "info.charts.300" : undefined, "&:hover": selected?.id === row.id ? { backgroundColor: "info.charts.400" } : undefined }}
                    >
                      <Box minWidth={0}>
                        <Typography variant="body2" fontWeight={700} noWrap>{row.full_name || "Lead " + row.id}</Typography>
                        <Typography variant="caption" color={selected?.id === row.id ? "inherit" : "text.secondary"}>
                          {row.reply_needs_review === true ? "Flagged for review" : "Reply status received"} · {STAGE_LABELS[row.stage] || row.stage || "Unknown stage"}
                        </Typography>
                      </Box>
                    </Button>
                  ))}
                </Stack>
              </Paper>
            </Grid>
            <Grid item xs={12} md={7}>
              <Paper component="section" aria-label="Reply status detail" variant="outlined" sx={{ ...panelSx, p: { xs: 2, md: 3 }, minHeight: 300 }}>
                {selected ? (
                  <>
                    <Typography variant="overline" color="text.secondary">Thread status</Typography>
                    <Typography component="h2" variant="h5" fontWeight={700}>{selected.full_name || "Lead " + selected.id}</Typography>
                    <Typography variant="body2" color="text.secondary" mt={0.5}>{selected.title || "Role not reported"} · {dateLabel(selected.created_at)}</Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" mt={1.5} mb={2}>
                      <Chip size="small" label={selected.reply_needs_review === true ? "Needs review" : "Reply received"} color={selected.reply_needs_review === true ? "warning" : "default"} />
                      <Chip size="small" variant="outlined" label={"Outbound: " + (selected.opener_status || "status not reported")} />
                    </Stack>
                    <Divider sx={{ mb: 2 }} />
                    <Alert severity="info">
                      Reply text is not provided by this integration. Open the LinkedIn thread to read the actual message; no reply body is fabricated here.
                    </Alert>
                    {profile && (
                      <Button component="a" href={profile} target="_blank" rel="noopener noreferrer" variant="outlined" sx={{ mt: 2, minHeight: 44, color: "text.primary" }}>
                        Open LinkedIn thread
                      </Button>
                    )}
                  </>
                ) : <Typography variant="body2" color="text.secondary">Choose a reply from the review queue.</Typography>}
              </Paper>
            </Grid>
          </Grid>
        )}
    </Stack>
  );
}

export default function GrowthWorkspace({ routeId, growth, ready, signedIn, identity }) {
  const state = useGrowthRead(routeId, growth, ready, signedIn, identity);
  const titles = {
    outreach: "Outreach",
    radar: "Radar",
    seo: "SEO",
    "automation-leads": "Leads",
    "automation-replies": "Replies",
    "automation-sends": "Sends",
    "automation-accounts": "Accounts",
    automation: "Automation",
  };
  const title = titles[routeId] || "Growth";
  const [seoTab, setSeoTab] = useState("performance");


  async function runRadarDecision(method, findingId) {
    const action = growth?.[method];
    if (typeof action !== "function") return null;
    const result = await action(findingId);
    if (result) state.retry();
    return result;
  }

  return (
    <Box component="section" aria-label={title + " workspace"} data-route-id={routeId} data-route-status="partial" minWidth={0}>
      <SourceStatus routeId={routeId} status={state.status} source={state.data?.source} error={state.error} onRetry={state.retry} ready={ready} />
      {state.status === "loading" && (
        <Paper variant="outlined" sx={{ ...panelSx, p: 3 }}>
          <Typography role="status" aria-live="polite" variant="body2" color="text.secondary">Loading {title.toLowerCase()} records...</Typography>
        </Paper>
      )}
      {state.status === "ready" && routeId === "outreach" && <OutreachWorkspace model={state.data} growth={growth} />}
      {state.status === "ready" && routeId === "radar" && (
        <RadarWorkspace
          data={state.data}
          onAcceptFinding={findingId => runRadarDecision("acceptRadarFinding", findingId)}
          onDismissFinding={findingId => runRadarDecision("dismissRadarFinding", findingId)}
        />
      )}
      {state.status === "ready" && routeId === "seo" && <SEOWorkspace model={state.data} growth={growth} onRefresh={state.retry} tab={seoTab} onTabChange={setSeoTab} />}
      {state.status === "ready" && ["automation-sends", "automation-accounts", "automation"].includes(routeId) && (
        <AutomationWorkspaces routeId={routeId} data={state.data} />
      )}
      {state.status === "ready" && routeId === "automation-leads" && <LeadsWorkspace model={state.data} />}
      {state.status === "ready" && routeId === "automation-replies" && <RepliesWorkspace model={state.data} />}
    </Box>
  );
}
