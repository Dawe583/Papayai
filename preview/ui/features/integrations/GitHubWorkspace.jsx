import React, { useRef } from "react";
import Alert from "@mui/material/Alert";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

const LIST_STYLE = { listStyle: "none", p: 0, m: 0 };
const SEVERITIES = ["error", "info", "success", "warning"];

function rows(value) {
  return Array.isArray(value) ? value : [];
}

function severityFor(connection) {
  if (SEVERITIES.includes(connection?.severity)) return connection.severity;
  return connection?.state === "connected" ? "success" : connection?.state === "not-connected" ? "warning" : "info";
}

function Panel({ id, title, children, ...props }) {
  return (
    <VuiBox
      component="section"
      aria-labelledby={`${id}-title`}
      variant="gradient"
      bgColor="dark"
      borderRadius="lg"
      boxShadow="md"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
      display="grid"
      gap={1.5}
      {...props}
    >
      <VuiTypography id={`${id}-title`} component="h2" variant="button" color="white" fontWeight="bold">
        {title}
      </VuiTypography>
      {children}
    </VuiBox>
  );
}

function MetricList({ items }) {
  const values = rows(items);
  if (!values.length) return null;

  return (
    <VuiBox component="dl" display="grid" gap={1.5} sx={{ m: 0, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(3, minmax(0, 1fr))" } }}>
      {values.map(item => (
        <VuiBox component="div" key={item.key || item.label} minWidth={0}>
          <VuiTypography component="dt" variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>{item.label}</VuiTypography>
          <VuiTypography component="dd" variant="h6" color="white" fontWeight="bold" sx={{ m: 0, overflowWrap: "anywhere" }}>{item.valueText}</VuiTypography>
        </VuiBox>
      ))}
    </VuiBox>
  );
}

function RowList({ items, emptyText }) {
  const values = rows(items);
  if (!values.length) return <VuiTypography role="status" variant="body2" color="text">{emptyText || "No items in this snapshot."}</VuiTypography>;

  return (
    <VuiBox component="ul" display="grid" gap={1} sx={LIST_STYLE}>
      {values.map(item => (
        <VuiBox component="li" key={item.id || item.key || item.label || item.name} display="grid" gap={0.5} minWidth={0} sx={{ borderBottom: "1px solid rgba(255,255,255,0.12)", pb: 1 }}>
          <VuiBox display="flex" justifyContent="space-between" alignItems="baseline" gap={2} minWidth={0}>
            <VuiTypography variant="body2" color="white" fontWeight="medium" sx={{ minWidth: 0, overflowWrap: "anywhere" }}>{item.name || item.title || item.label}</VuiTypography>
            {item.valueText && <VuiTypography variant="body2" color="white" sx={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{item.valueText}</VuiTypography>}
          </VuiBox>
          {(item.detail || item.statusLabel || item.dateLabel) && (
            <VuiTypography variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>
              {[item.detail, item.statusLabel, item.dateLabel].filter(Boolean).join(" · ")}
            </VuiTypography>
          )}
        </VuiBox>
      ))}
    </VuiBox>
  );
}

function ContributionGrid({ personal }) {
  const cells = rows(personal.cells);
  if (!cells.length) return null;

  return (
    <VuiBox
      role="img"
      aria-label={personal.gridLabel || "GitHub contribution grid"}
      tabIndex={0}
      sx={{ overflowX: "auto", maxWidth: "100%", outlineOffset: 3 }}
    >
      <VuiBox display="grid" sx={{ gridAutoFlow: "column", gridTemplateRows: "repeat(7, 0.625rem)", gridAutoColumns: "0.625rem", gap: "0.25rem", width: "max-content", minWidth: "100%" }}>
        {cells.map(cell => {
          const level = Number.isInteger(cell.level) ? Math.max(0, Math.min(4, cell.level)) : 0;
          const opacity = [0.16, 0.32, 0.5, 0.72, 1][level];
          return (
            <VuiBox
              component="span"
              key={cell.id || cell.dateLabel}
              title={cell.dateLabel || undefined}
              aria-hidden="true"
              sx={theme => ({ width: "0.625rem", height: "0.625rem", borderRadius: "2px", backgroundColor: level ? theme.palette.primary.main : "rgba(255,255,255,0.08)", opacity, border: "1px solid rgba(255,255,255,0.2)" })}
            />
          );
        })}
      </VuiBox>
    </VuiBox>
  );
}

function Notice({ error, notice, busy, busyLabel }) {
  if (error) return <Alert severity="error" role="alert">{error}</Alert>;
  if (notice) return <Alert severity="info" role="status">{notice}</Alert>;
  if (busy) return <VuiTypography role="status" aria-live="polite" variant="body2" color="text">{busyLabel || "Please wait..."}</VuiTypography>;
  return null;
}

function ConnectionStatus({ connection, onNavigate }) {
  if (!connection?.statusText) return null;
  const severity = severityFor(connection);

  return (
    <Panel id="github-connection-status" title="Connection">
      <Alert severity={severity} role="status">{connection.statusText}</Alert>
      {connection.accountLabel && <VuiTypography variant="body2" color="text">Account: {connection.accountLabel}</VuiTypography>}
      {connection.snapshotLabel && <VuiTypography variant="caption" color="text">{connection.snapshotLabel}</VuiTypography>}
      <VuiButton type="button" variant="outlined" color="white" onClick={() => onNavigate?.("pripojeni")} disabled={!onNavigate} sx={{ minHeight: 44, justifySelf: "start" }}>
        Manage connection
      </VuiButton>
    </Panel>
  );
}

function PersonalSnapshot({ personal }) {
  if (!personal || personal.state !== "ready") {
    return (
      <Panel id="github-personal" title="My year">
        <VuiTypography role="status" variant="body2" color="text">
          {personal?.emptyText || "Personal GitHub data is unavailable."}
        </VuiTypography>
      </Panel>
    );
  }

  return (
    <Panel id="github-personal" title="My year">
      {personal.periodLabel && <VuiTypography variant="caption" color="text">{personal.periodLabel}</VuiTypography>}
      {personal.valueText && <VuiTypography variant="h4" color="white" fontWeight="bold">{personal.valueText}</VuiTypography>}
      <ContributionGrid personal={personal} />
      <MetricList items={personal.metrics} />
      {personal.sourceLabel && <VuiTypography variant="caption" color="text">{personal.sourceLabel}</VuiTypography>}
      {personal.snapshotLabel && <VuiTypography variant="caption" color="text">{personal.snapshotLabel}</VuiTypography>}
    </Panel>
  );
}

function TeamSnapshot({ team }) {
  if (!team || team.state !== "ready") {
    return (
      <Panel id="github-team" title="Team, from GitHub Actions">
        <VuiTypography role="status" variant="body2" color="text">
          {team?.emptyText || "No GitHub Actions snapshot is available."}
        </VuiTypography>
      </Panel>
    );
  }

  const people = rows(team.people);
  const repositories = rows(team.repositories);
  const queues = rows(team.queues);

  return (
    <VuiBox display="grid" gap={2} minWidth={0}>
      <Panel id="github-team-summary" title="Team, from GitHub Actions">
        {team.windowLabel && <VuiTypography variant="caption" color="text">{team.windowLabel}</VuiTypography>}
        {team.statusLabel && <Alert severity={team.severity && SEVERITIES.includes(team.severity) ? team.severity : "info"} role="status">{team.statusLabel}</Alert>}
        <MetricList items={team.metrics} />
        {team.snapshotLabel && <VuiTypography variant="caption" color="text">{team.snapshotLabel}</VuiTypography>}
      </Panel>
      {people.length > 0 && <Panel id="github-people" title="By person"><RowList items={people} emptyText={team.peopleEmptyText} /></Panel>}
      {repositories.length > 0 && <Panel id="github-repositories" title="By repository"><RowList items={repositories} emptyText={team.repositoriesEmptyText} /></Panel>}
      {queues.map(queue => (
        <Panel id={`github-queue-${queue.id}`} key={queue.id} title={queue.label}>
          <RowList items={queue.items} emptyText={queue.emptyText} />
        </Panel>
      ))}
    </VuiBox>
  );
}

function ConnectionWorkspace({ connection, busy, busyLabel, error, notice, onNavigate, onConnect, onImport, onDisconnect }) {
  const tokenInput = useRef(null);
  const state = connection?.state || "unavailable";
  const people = rows(connection?.people);

  function submitToken(event) {
    event.preventDefault();
    const input = tokenInput.current;
    const token = String(input?.value || "").trim();
    if (!token) {
      input?.focus();
      return;
    }
    if (input) input.value = "";
    onConnect?.(token);
  }

  return (
    <VuiBox component="section" aria-label="GitHub connection workspace" display="grid" gap={2} minWidth={0}>
      <Panel id="github-connection" title="GitHub connection">
        {connection?.statusText && <Alert severity={severityFor(connection)} role="status">{connection.statusText}</Alert>}
        <Notice error={error} notice={notice} busy={busy} busyLabel={busyLabel} />
        {state === "not-connected" && (
          <>
            <VuiTypography variant="body2" color="text">Use a fine-grained personal access token with read-only access. The token stays out of backups and never appears in this screen after you submit it.</VuiTypography>
            <VuiBox component="form" onSubmit={submitToken} display="grid" gap={1.5}>
              <VuiTypography component="label" htmlFor="github-token" variant="caption" color="text" fontWeight="medium">GitHub token</VuiTypography>
              <VuiInput
                id="github-token"
                name="token"
                type="password"
                inputRef={tokenInput}
                required
                disabled={busy || !onConnect}
                inputProps={{ autoComplete: "off", autoCapitalize: "off", spellCheck: false, "aria-describedby": "github-token-help" }}
                sx={{ width: "100%", minHeight: 48 }}
              />
              <VuiTypography id="github-token-help" variant="caption" color="text">Paste it from your clipboard. The field clears when you connect.</VuiTypography>
              <VuiButton type="submit" variant="contained" color="info" disabled={busy || !onConnect} sx={{ minHeight: 44, justifySelf: "start" }}>
                Connect GitHub
              </VuiButton>
            </VuiBox>
          </>
        )}
        {state === "connected" && (
          <>
            {connection.accountLabel && <VuiTypography variant="h6" color="white" fontWeight="bold">{connection.accountLabel}</VuiTypography>}
            {connection.snapshotLabel && <VuiTypography variant="body2" color="text">{connection.snapshotLabel}</VuiTypography>}
            <VuiTypography variant="caption" color="text">Import runs only when you ask for it. No token value is shown here.</VuiTypography>
            <VuiBox display="flex" flexWrap="wrap" gap={1}>
              <VuiButton type="button" variant="contained" color="info" onClick={() => onImport?.()} disabled={busy || !onImport} sx={{ minHeight: 44 }}>Import data</VuiButton>
              <VuiButton type="button" variant="outlined" color="white" onClick={() => onDisconnect?.()} disabled={busy || !onDisconnect} sx={{ minHeight: 44 }}>Disconnect GitHub</VuiButton>
            </VuiBox>
          </>
        )}
        {state === "unavailable" && <VuiTypography role="status" variant="body2" color="text">GitHub connection data is unavailable.</VuiTypography>}
      </Panel>
      {people.length > 0 && (
        <Panel id="github-connection-people" title="People">
          <RowList items={people.map(person => ({ ...person, name: person.isCurrent ? `${person.name}, you` : person.name, valueText: person.statusLabel }))} />
        </Panel>
      )}
      <VuiButton type="button" variant="text" color="white" onClick={() => onNavigate?.("github")} disabled={!onNavigate} sx={{ minHeight: 44, justifySelf: "start" }}>
        GitHub overview
      </VuiButton>
    </VuiBox>
  );
}

export default function GitHubWorkspace({
  routeId,
  model,
  busy = false,
  busyLabel = "",
  error = "",
  notice = "",
  onNavigate,
  onConnect,
  onImport,
  onDisconnect
}) {
  if (routeId === "pripojeni") {
    return <ConnectionWorkspace connection={model?.connection} busy={busy} busyLabel={busyLabel} error={error} notice={notice} onNavigate={onNavigate} onConnect={onConnect} onImport={onImport} onDisconnect={onDisconnect} />;
  }

  if (routeId !== "github") {
    return <VuiBox role="status" py={2}>This GitHub view is unavailable.</VuiBox>;
  }

  return (
    <VuiBox component="section" aria-label="GitHub workspace" display="grid" gap={2} minWidth={0}>
      <Notice error={error} notice={notice} busy={busy} busyLabel={busyLabel} />
      <ConnectionStatus connection={model?.connection} onNavigate={onNavigate} />
      <VuiBox display="grid" gap={2} minWidth={0} sx={{ gridTemplateColumns: { xs: "minmax(0, 1fr)", xl: "minmax(0, 1.2fr) minmax(18rem, 0.8fr)" } }}>
        <PersonalSnapshot personal={model?.personal} />
        <TeamSnapshot team={model?.team} />
      </VuiBox>
    </VuiBox>
  );
}
