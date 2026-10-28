import {
  Alert,
  Box,
  Chip,
  Divider,
  Grid,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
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
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not reported" : date.toLocaleString();
}

function valueLabel(value) {
  return value === null || value === undefined ? "Not reported" : Number(value).toLocaleString();
}

function booleanLabel(value) {
  return value === true ? "Enabled" : value === false ? "Disabled" : "Not reported";
}

function booleanChip(value) {
  const label = booleanLabel(value);
  return <Chip size="small" variant="outlined" color={value === true ? "success" : "default"} label={label} />;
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

function actionLabel(kind) {
  return ({ invite: "Invitation", message: "Message", reply: "Reply logged" })[kind] || "Action";
}

function jobActivityLabel(job) {
  switch (job.activity) {
    case "pending": return "Waiting for helper";
    case "running": return "Lease and heartbeat current; delivery not implied";
    case "stale": return "Stale claim; not evidence of delivery";
    case "uncertain": return "Uncertain delivery; verify before any retry";
    case "failed": return "Failed before confirmed delivery";
    case "confirmed": return "Matching delivery audit recorded";
    case "completed-without-evidence": return "Job completed; no matching delivery audit";
    case "cancelled": return "Cancelled";
    default: return "Status not reported";
  }
}

function freshnessLabel(value) {
  if (value === "fresh") return "Heartbeat within 10 minutes";
  if (value === "stale") return "Stale heartbeat";
  return "Heartbeat not reported";
}

function discoveryLabel(account) {
  const activity = account.discovery?.activity;
  if (activity === "running") return "Discovery lease and heartbeat current";
  if (activity === "stale") return "Stale running record";
  if (activity === "completed") return "Last discovery completed";
  if (activity === "failed") return "Last discovery failed";
  if (activity === "idle") return "Idle";
  return "Not reported";
}

function AccountRoster({ accounts, label }) {
  if (!accounts.length) {
    return <Alert severity="info">No account rows were returned. Account authorization and helper health are not reported.</Alert>;
  }
  return (
    <TableContainer
      role="region"
      aria-label="Account table scroll area"
      tabIndex={0}
      onKeyDown={event => {
        if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        const region = event.currentTarget;
        const maxScrollLeft = Math.max(0, region.scrollWidth - region.clientWidth);
        const nextScrollLeft = Math.max(0, Math.min(
          maxScrollLeft,
          region.scrollLeft + (event.key === "ArrowRight" ? 40 : -40),
        ));
        if (nextScrollLeft === region.scrollLeft) return;
        event.preventDefault();
        region.scrollLeft = nextScrollLeft;
      }}
      sx={{ width: "100%", overflowX: "auto" }}
    >
      <Table size="small" aria-label={label} sx={{ minWidth: 1040 }}>
        <TableHead sx={{ display: "table-header-group" }}>
          <TableRow>
            <TableCell>Account</TableCell>
            <TableCell>Active</TableCell>
            <TableCell>Autopilot</TableCell>
            <TableCell>LinkedIn authorization</TableCell>
            <TableCell>Helper heartbeat</TableCell>
            <TableCell>Sanitized helper state</TableCell>
            <TableCell>Discovery</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {accounts.map(account => (
            <TableRow key={account.id} data-account-row={account.id}>
              <TableCell component="th" scope="row">{account.label || "Account label not reported"}</TableCell>
              <TableCell>{booleanLabel(account.active)}</TableCell>
              <TableCell>{booleanLabel(account.autopilot)}</TableCell>
              <TableCell>{account.authorization === "authorized" ? "Authorized" : "Not reported"}</TableCell>
              <TableCell>
                <Stack spacing={0.5}>
                  <Typography variant="body2">{freshnessLabel(account.worker?.freshness)}</Typography>
                  <Typography variant="caption" color="text.secondary">{dateLabel(account.worker?.seenAt)}</Typography>
                </Stack>
              </TableCell>
              <TableCell>{account.worker?.state || "Not reported"}</TableCell>
              <TableCell>
                <Stack spacing={0.5} alignItems="flex-start">
                  <Chip size="small" variant="outlined" label={`Enabled: ${booleanLabel(account.discovery?.enabled)}`} />
                  <Typography variant="body2">{discoveryLabel(account)}</Typography>
                  <Typography variant="caption" color="text.secondary">Last success: {dateLabel(account.discovery?.lastSuccessAt)}</Typography>
                </Stack>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function AccountCards({ accounts }) {
  if (!accounts.length) {
    return <Alert severity="info">No account rows were returned. Account authorization and helper health are not reported.</Alert>;
  }
  return (
    <Stack component="ul" aria-label="Sender account status" spacing={1.5} sx={{ listStyle: "none", p: 0, m: 0 }}>
      {accounts.map(account => (
        <Paper component="li" key={account.id} data-account-row={account.id} variant="outlined" sx={{ ...panelSx, p: { xs: 2, sm: 2.5 } }}>
          <Stack spacing={2}>
            <Stack direction={{ xs: "column", sm: "row" }} justifyContent="space-between" alignItems={{ xs: "stretch", sm: "flex-start" }} gap={1.5}>
              <Box minWidth={0}>
                <Typography component="h3" variant="h6" fontWeight={750} sx={{ overflowWrap: "anywhere" }}>
                  {account.label || "Account label not reported"}
                </Typography>
                <Typography variant="caption" color="text.secondary">Sender account</Typography>
              </Box>
              <Stack direction="row" flexWrap="wrap" gap={0.75}>
                <Chip size="small" variant="outlined" color={account.active === true ? "success" : "default"} label={`Active: ${booleanLabel(account.active)}`} />
                <Chip size="small" variant="outlined" color={account.autopilot === true ? "success" : "default"} label={`Autopilot: ${booleanLabel(account.autopilot)}`} />
                <Chip size="small" variant="outlined" color={account.authorization === "authorized" ? "success" : "default"} label={`LinkedIn authorization: ${account.authorization === "authorized" ? "Authorized" : "Not reported"}`} />
              </Stack>
            </Stack>
            <Divider />
            <Grid container spacing={2} sx={{ minWidth: 0, width: "100%", marginLeft: 0, marginTop: 0 }}>
              <Grid item xs={12} md={6} sx={{ minWidth: 0 }}>
                <Typography component="h4" variant="overline" color="text.secondary">Helper health</Typography>
                <Typography variant="body2">{freshnessLabel(account.worker?.freshness)}</Typography>
                <Typography variant="caption" color="text.secondary">Last heartbeat: {dateLabel(account.worker?.seenAt)}</Typography>
                <Typography variant="body2" mt={0.5}>Sanitized state: {account.worker?.state || "Not reported"}</Typography>
              </Grid>
              <Grid item xs={12} md={6} sx={{ minWidth: 0 }}>
                <Typography component="h4" variant="overline" color="text.secondary">Discovery</Typography>
                <Typography variant="body2">Enabled: {booleanLabel(account.discovery?.enabled)}</Typography>
                <Typography variant="body2">{discoveryLabel(account)}</Typography>
                <Typography variant="caption" color="text.secondary">Last success: {dateLabel(account.discovery?.lastSuccessAt)}</Typography>
              </Grid>
            </Grid>
          </Stack>
        </Paper>
      ))}
    </Stack>
  );
}

function SendsWorkspace({ data }) {
  const metrics = data?.metrics || {};
  const limits = data?.limits || {};
  const actions = data?.actions || [];
  const jobs = data?.jobs || [];
  return (
    <Stack spacing={2.5} data-growth-workspace="automation-sends">
      <Paper component="section" aria-label="Delivery ledger" variant="outlined" sx={{ ...panelSx, p: { xs: 2.25, md: 3 } }}>
        <Grid container spacing={2.5} alignItems="flex-end" sx={{ minWidth: 0, width: "100%", marginLeft: 0, marginTop: 0 }}>
          <Grid item xs={12} md={7} sx={{ minWidth: 0 }}>
            <Typography variant="overline" color="primary.light">Evidence ledger</Typography>
            <Typography component="h1" variant="h4" fontWeight={800}>Sends</Typography>
            <Typography variant="body1" color="text.secondary" mt={1}>
              Confirmed actions come from the immutable non-preview audit. Queue state alone is never delivery evidence.
            </Typography>
          </Grid>
          <Grid item xs={12} md={5} sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" display="block">Audit day</Typography>
            <Typography variant="h6" fontWeight={700}>{data?.today || "Not reported"}</Typography>
          </Grid>
        </Grid>
      </Paper>

      <Section title="Confirmed today" label="Confirmed send counts" description="Only non-dry-run invite and message audit rows count toward these totals. Replies remain a separate action type.">
        <Grid container spacing={1.5} sx={{ minWidth: 0, width: "100%", marginLeft: 0, marginTop: 0 }}>
          <Grid item xs={12} sm={4} sx={{ minWidth: 0 }}>
            <Box sx={{ borderLeft: "2px solid", borderColor: "primary.main", pl: 1.5 }}>
              <Typography variant="overline" color="text.secondary">Invitations</Typography>
              <Typography variant="h4" fontWeight={800}>{valueLabel(metrics.confirmedInvites)}</Typography>
              <Typography variant="caption" color="text.secondary">Configured per-account cap: {valueLabel(limits.invite)}</Typography>
            </Box>
          </Grid>
          <Grid item xs={12} sm={4} sx={{ minWidth: 0 }}>
            <Box sx={{ borderLeft: "2px solid", borderColor: "info.main", pl: 1.5 }}>
              <Typography variant="overline" color="text.secondary">Messages</Typography>
              <Typography variant="h4" fontWeight={800}>{valueLabel(metrics.confirmedMessages)}</Typography>
              <Typography variant="caption" color="text.secondary">Configured per-account cap: {valueLabel(limits.message)}</Typography>
            </Box>
          </Grid>
          <Grid item xs={12} sm={4} sx={{ minWidth: 0 }}>
            <Box sx={{ borderLeft: "2px solid", borderColor: "divider", pl: 1.5 }}>
              <Typography variant="overline" color="text.secondary">Replies logged</Typography>
              <Typography variant="h4" fontWeight={800}>{valueLabel(metrics.confirmedReplies)}</Typography>
              <Typography variant="caption" color="text.secondary">Not included in invitation or message caps.</Typography>
            </Box>
          </Grid>
        </Grid>
      </Section>

      <Section title="Confirmed action audit" label="Confirmed action audit" description="No message body, recipient content, or private helper detail is loaded into this view.">
        {!actions.length
          ? <Typography variant="body2" color="text.secondary">No confirmed action rows were returned for this period.</Typography>
          : <TableContainer sx={{ width: "100%", overflowX: "auto" }}>
            <Table size="small" aria-label="Confirmed action rows">
              <TableHead><TableRow><TableCell>Action</TableCell><TableCell>Account</TableCell><TableCell>Day</TableCell><TableCell>Audit ID</TableCell></TableRow></TableHead>
              <TableBody>{actions.map(action => <TableRow key={action.id}>
                <TableCell>{actionLabel(action.kind)}</TableCell><TableCell>{action.accountLabel}</TableCell><TableCell>{action.day || "Not reported"}</TableCell><TableCell>{action.id}</TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </TableContainer>}
      </Section>

      <Section title="Queue and delivery exceptions" label="Queue and delivery exceptions" description="Pending, stale, failed, uncertain, and completed-without-audit jobs are separate from confirmed sends.">
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
          <Chip size="small" variant="outlined" label={`Pending: ${valueLabel(metrics.pending)}`} />
          <Chip size="small" variant="outlined" label={`Running with current evidence: ${valueLabel(metrics.running)}`} />
          <Chip size="small" variant="outlined" label={`Stale: ${valueLabel(metrics.stale)}`} />
          <Chip size="small" variant="outlined" label={`Uncertain: ${valueLabel(metrics.uncertain)}`} />
          <Chip size="small" variant="outlined" label={`Failed: ${valueLabel(metrics.failed)}`} />
          <Chip size="small" variant="outlined" label={`Completed without audit: ${valueLabel(metrics.completedWithoutEvidence)}`} />
        </Stack>
        {!jobs.length
          ? <Typography variant="body2" color="text.secondary">No recent job rows were returned.</Typography>
          : <Stack spacing={1}>{jobs.map(job => (
            <Box key={job.id} sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "minmax(150px, 0.7fr) minmax(0, 1.3fr) auto" }, alignItems: "center", gap: 1, py: 1, borderBottom: "1px solid", borderColor: "divider" }}>
              <Box><Typography variant="body2" fontWeight={700}>{actionLabel(job.kind)}</Typography><Typography variant="caption" color="text.secondary">{job.accountLabel} - {dateLabel(job.createdAt)}</Typography></Box>
              <Typography variant="body2">{jobActivityLabel(job)}</Typography>
              <Chip size="small" variant="outlined" label={job.id} />
            </Box>
          ))}</Stack>}
        <Alert severity="warning">Uncertain outcomes reserve budget. This view does not retry, send, approve, or change queue state.</Alert>
      </Section>
    </Stack>
  );
}

function AccountsWorkspace({ data }) {
  const accounts = data?.accounts || [];
  return (
    <Stack spacing={2.5} data-growth-workspace="automation-accounts">
      <Paper component="section" aria-label="Account roster" variant="outlined" sx={{ ...panelSx, p: { xs: 2.25, md: 3 } }}>
        <Typography variant="overline" color="primary.light">Operational roster</Typography>
        <Typography component="h1" variant="h4" fontWeight={800}>Accounts</Typography>
        <Typography variant="body1" color="text.secondary" mt={1} maxWidth={760}>
          Sender configuration, LinkedIn authorization, helper heartbeat, and discovery lease are shown as separate facts.
        </Typography>
      </Paper>
      <Section title="Sender accounts" label="Sender account roster" description="A configured active account is not proof of LinkedIn authorization or worker health.">
        <AccountCards accounts={accounts} />
      </Section>
    </Stack>
  );
}

function flagRows(settings) {
  return [
    ["Company and profile discovery", settings?.autopilotHunt],
    ["Automatic invitations", settings?.autopilotInvite],
    ["Automatic messages", settings?.autopilotMessage],
    ["Emergency stop", settings?.autopilotStop],
  ];
}

function AutomationWorkspace({ data }) {
  const settings = data?.settings || {};
  const accounts = data?.accounts || [];
  const selectedAccount = accounts.find(account => account.id === settings.huntAccountId);
  const config = settings.huntConfig || {};
  return (
    <Stack spacing={2.5} data-growth-workspace="automation">
      <Paper component="section" aria-label="Automation control record" variant="outlined" sx={{ ...panelSx, p: { xs: 2.25, md: 3 } }}>
        <Grid container spacing={2.5} alignItems="flex-end" sx={{ minWidth: 0, width: "100%", marginLeft: 0, marginTop: 0 }}>
          <Grid item xs={12} md={8} sx={{ minWidth: 0 }}>
            <Typography variant="overline" color="primary.light">Read-only control record</Typography>
            <Typography component="h1" variant="h4" fontWeight={800}>Automation</Typography>
            <Typography variant="body1" color="text.secondary" mt={1} maxWidth={760}>
              Enabled settings, authorization evidence, and live helper health are distinct. This screen cannot change automation or start work.
            </Typography>
          </Grid>
          <Grid item xs={12} md={4} sx={{ minWidth: 0 }}>
            <Chip variant="outlined" label="No activation controls" />
          </Grid>
        </Grid>
      </Paper>

      <Section title="Configured policy" label="Automation policy flags" description="These are saved flags from the shared workspace settings, not proof of execution or authorization.">
        <Grid container spacing={1.5} sx={{ minWidth: 0, width: "100%", marginLeft: 0, marginTop: 0 }}>
          {flagRows(settings).map(([label, value]) => (
            <Grid item xs={12} sm={6} key={label} sx={{ minWidth: 0 }}>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1.5, py: 1, borderBottom: "1px solid", borderColor: "divider" }}>
                <Typography variant="body2">{label}</Typography>{booleanChip(value)}
              </Box>
            </Grid>
          ))}
        </Grid>
        <Divider />
        <Grid container spacing={1.5} sx={{ minWidth: 0, width: "100%", marginLeft: 0, marginTop: 0 }}>
          <Grid item xs={12} sm={6} sx={{ minWidth: 0 }}>
            <Typography variant="overline" color="text.secondary">Selected discovery account</Typography>
            <Typography variant="body2">{selectedAccount?.label || (settings.huntAccountId ? "Selected account is not in the current roster" : "Not reported")}</Typography>
          </Grid>
          <Grid item xs={12} sm={6} sx={{ minWidth: 0 }}>
            <Typography variant="overline" color="text.secondary">Discovery mode and interval</Typography>
            <Typography variant="body2">{config.mode || "Not reported"} - {config.intervalHours ? `${config.intervalHours} hours` : "interval not reported"}</Typography>
          </Grid>
          <Grid item xs={12} sm={6} sx={{ minWidth: 0 }}>
            <Typography variant="overline" color="text.secondary">Configured services</Typography>
            <Typography variant="body2">{config.serviceIds?.length ? config.serviceIds.join(", ") : "Not reported"}</Typography>
          </Grid>
          <Grid item xs={12} sm={6} sx={{ minWidth: 0 }}>
            <Typography variant="overline" color="text.secondary">Configured regions</Typography>
            <Typography variant="body2">{config.regions?.length ? config.regions.join(", ") : "Not reported"}</Typography>
          </Grid>
          <Grid item xs={12} sx={{ minWidth: 0 }}>
            <Typography variant="overline" color="text.secondary">Job listings included</Typography>
            <Typography variant="body2">{config.includeJobListings === null || config.includeJobListings === undefined ? "Not reported" : config.includeJobListings ? "Yes" : "No"}</Typography>
          </Grid>
        </Grid>
      </Section>

      <Section title="Authorization and health evidence" label="Automation authorization and health" description="Authorization is not represented by the available schema. Helper freshness and discovery leases are per-account evidence.">
        <AccountRoster accounts={accounts} label="Automation account evidence" />
      </Section>
      <Alert severity="info">Discovery findings are not messages. A completed discovery run does not confirm any LinkedIn delivery.</Alert>
    </Stack>
  );
}

export default function AutomationWorkspaces({ routeId, data }) {
  if (routeId === "automation-sends") return <SendsWorkspace data={data} />;
  if (routeId === "automation-accounts") return <AccountsWorkspace data={data} />;
  if (routeId === "automation") return <AutomationWorkspace data={data} />;
  return null;
}
