import { useRef, useState } from "react";
import { Alert, Button, Chip, TextField } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

function PersonalActivity({ personal }) {
  if (personal?.state !== "ready") {
    return <Alert severity="info" role="status">{personal?.emptyText || "No personal GitHub snapshot is available."}</Alert>;
  }

  return (
    <VuiBox component="section" aria-label="Personal GitHub activity" display="grid" gap={2} minWidth={0}>
      <VuiBox display="flex" flexWrap="wrap" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ borderBottom: "1px solid", borderColor: "divider", pb: 1.5 }}>
        <VuiBox>
          <VuiTypography variant="overline" color="text">Personal activity</VuiTypography>
          <VuiTypography component="h2" variant="h4" color="white" fontWeight="bold">{personal.totalLabel}</VuiTypography>
          <VuiTypography variant="body2" color="text">{personal.periodLabel}</VuiTypography>
        </VuiBox>
        <Chip label={`${personal.days} days`} variant="outlined" />
      </VuiBox>

      <VuiBox role="img" aria-label={personal.gridLabel} tabIndex={0} sx={{ maxWidth: "100%", overflowX: "auto", p: 0.5, outlineOffset: 3 }}>
        <VuiBox display="grid" sx={{ gridAutoFlow: "column", gridTemplateRows: "repeat(7, 0.75rem)", gridAutoColumns: "0.75rem", gap: "0.25rem", width: "max-content", minWidth: "100%" }}>
          {personal.cells.map(cell => {
            const level = Number.isInteger(cell.level) ? Math.max(0, Math.min(4, cell.level)) : 0;
            const opacity = [1, 0.35, 0.55, 0.75, 1][level];
            return <VuiBox component="span" key={cell.id} title={cell.dateLabel} aria-hidden="true" sx={theme => ({ width: "0.75rem", height: "0.75rem", borderRadius: "2px", backgroundColor: cell.unknown || level === 0 ? "transparent" : theme.palette.success.main, opacity, border: cell.unknown ? `1px dashed ${theme.palette.divider}` : `1px solid ${theme.palette.divider}` })} />;
          })}
        </VuiBox>
      </VuiBox>
      <VuiTypography variant="caption" color="text">{personal.sourceLabel} {personal.snapshotLabel}</VuiTypography>

      <VuiBox component="dl" aria-label="Personal activity summary" display="grid" gap={2} sx={{ m: 0, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" } }}>
        {personal.metrics.map(metric => (
          <VuiBox component="div" key={metric.key}>
            <VuiTypography component="dt" variant="caption" color="text">{metric.label}</VuiTypography>
            <VuiTypography component="dd" variant="h6" color="white" fontWeight="bold" sx={{ m: 0 }}>{metric.valueText}</VuiTypography>
          </VuiBox>
        ))}
      </VuiBox>

      <VuiBox component="section" aria-label="Repositories in personal snapshot" sx={theme => ({ overflowX: "auto", "& table": { width: "100%", minWidth: 620, borderCollapse: "collapse", textAlign: "left" }, "& th, & td": { padding: "10px 8px", borderBottom: `1px solid ${theme.palette.divider}`, verticalAlign: "top", overflowWrap: "anywhere" }, "& th": { whiteSpace: "nowrap" } })}>
        <VuiTypography component="h3" variant="h6" color="white" fontWeight="bold" mb={1}>Repositories in this snapshot</VuiTypography>
        {personal.repositories.length ? (
          <table>
            <thead><tr><th scope="col">Repository</th><th scope="col">Language</th><th scope="col">Commits</th><th scope="col">Availability</th></tr></thead>
            <tbody>{personal.repositories.map(repo => (
              <tr key={repo.id}>
                <td>{repo.name}</td><td>{repo.language || "Not recorded"}</td>
                <td>{repo.commits === null ? "Unavailable" : repo.commits}</td><td>{repo.statusLabel}</td>
              </tr>
            ))}</tbody>
          </table>
        ) : <VuiTypography variant="body2" color="text">No repository details were returned in this snapshot.</VuiTypography>}
      </VuiBox>
      {personal.languages.length > 0 && (
        <VuiBox component="section" aria-label="Languages in personal snapshot">
          <VuiTypography component="h3" variant="h6" color="white" fontWeight="bold" mb={1}>Languages</VuiTypography>
          <VuiBox display="flex" flexWrap="wrap" gap={1}>
            {personal.languages.map(language => <Chip key={language.id} label={`${language.name} · ${language.repositoryCount}`} variant="outlined" />)}
          </VuiBox>
        </VuiBox>
      )}
    </VuiBox>
  );
}

function ConnectionStatus({ connection, onNavigate }) {
  if (!connection) return null;
  const severity = connection.severity === "success" || connection.severity === "warning" || connection.severity === "error" ? connection.severity : "info";
  return (
    <VuiBox component="section" aria-label="GitHub connection status" display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1.5} sx={{ borderLeft: "3px solid", borderColor: `${severity}.main`, pl: 1.5, py: 0.5 }}>
      <VuiBox>
        <VuiTypography variant="caption" color="text">Connection</VuiTypography>
        <VuiTypography variant="body2" color="white" fontWeight="medium">{connection.statusText}</VuiTypography>
        {connection.accountLabel && <VuiTypography variant="caption" color="text">{connection.accountLabel}</VuiTypography>}
      </VuiBox>
      <Button type="button" variant="outlined" onClick={() => onNavigate?.("Connections")} disabled={!onNavigate} sx={{ minHeight: 44 }}>Manage connection</Button>
    </VuiBox>
  );
}

function ConnectionWorkspace({ model, onNavigate, onConnect, onImport, onDisconnect }) {
  const tokenInput = useRef(null);
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState("");
  const connection = model?.connection;
  const state = connection?.state || "unavailable";
  const busy = Boolean(model?.busy);
  const handleSubmit = event => {
    event.preventDefault();
    const input = tokenInput.current;
    const token = String(input?.value || "").trim();
    if (!token) {
      input?.focus();
      return;
    }
    if (input) input.value = "";
    onConnect?.(token);
  };
  const disconnect = () => {
    const outcome = onDisconnect?.(true);
    setResult(outcome?.status === "disconnected"
      ? "The device token was removed. The Papayai snapshot remains."
      : outcome?.error || "The device token could not be removed.");
    setConfirming(false);
  };

  return (
    <VuiBox component="section" aria-label="GitHub connection workspace" display="grid" gap={2.5} minWidth={0}>
      <VuiBox component="header" sx={{ borderBottom: "1px solid", borderColor: "divider", pb: 2 }}>
        <VuiTypography variant="overline" color="text">Device settings</VuiTypography>
        <VuiTypography component="h2" variant="h4" color="white" fontWeight="bold">GitHub connection</VuiTypography>
        <VuiTypography variant="body2" color="text">Papayai sends read requests only. GitHub controls the token's permissions.</VuiTypography>
      </VuiBox>
      {connection?.statusText && <Alert severity={connection.severity || "info"} role="status">{connection.statusText}</Alert>}
      {model?.error && <Alert severity="error" role="alert">{model.error}</Alert>}
      {model?.notice && <Alert severity="info" role="status">{model.notice}</Alert>}
      {result && <Alert severity="info" role="status">{result}</Alert>}

      {state === "not-connected" && (
        <VuiBox component="form" aria-label="Connect a GitHub account" onSubmit={handleSubmit} display="grid" gap={1.5} sx={{ maxWidth: 640, borderLeft: "3px solid", borderColor: "warning.main", pl: 2 }}>
          <VuiTypography variant="body2" color="text">Create a GitHub token with the minimum permissions you choose. Papayai only reads GitHub data. The token stays in this device's local storage; it is not added to Papayai backups, sync, or exports.</VuiTypography>
          <TextField id="github-token" name="token" label="GitHub token" type="password" inputRef={tokenInput} required disabled={busy || !onConnect} autoComplete="off" inputProps={{ autoCapitalize: "off", spellCheck: false }} />
          <Button type="submit" variant="contained" disabled={busy || !onConnect} sx={{ minHeight: 44, justifySelf: "start" }}>Verify and connect</Button>
        </VuiBox>
      )}

      {state === "connected" && (
        <VuiBox display="grid" gap={1.5} sx={{ maxWidth: 720 }}>
          <VuiTypography variant="h6" color="white" fontWeight="bold">{connection.accountLabel}</VuiTypography>
          <VuiTypography variant="body2" color="text">{connection.storageLabel}</VuiTypography>
          <VuiTypography variant="caption" color="text">{connection.snapshotLabel}</VuiTypography>
          <VuiBox display="flex" flexWrap="wrap" gap={1}>
            <Button type="button" variant="contained" onClick={() => onImport?.()} disabled={busy || !onImport} sx={{ minHeight: 44 }}>Import personal snapshot</Button>
            {!confirming && <Button type="button" variant="outlined" onClick={() => setConfirming(true)} disabled={busy || !onDisconnect} sx={{ minHeight: 44 }}>Disconnect this device</Button>}
          </VuiBox>
          {confirming && (
            <Alert severity="warning" role="alert" action={(
              <VuiBox display="flex" flexWrap="wrap" gap={1}>
                <Button color="inherit" onClick={() => setConfirming(false)}>Cancel</Button>
                <Button color="inherit" onClick={disconnect}>Confirm disconnect</Button>
              </VuiBox>
            )}>
              This removes only the local token on this device. The imported Papayai snapshot remains.
            </Alert>
          )}
        </VuiBox>
      )}

      {state === "unavailable" && <Alert severity="error" role="status">{connection?.storageLabel || "Local connection management is unavailable."}</Alert>}
      {state === "signed-out" && <Alert severity="info" role="status">Sign in to Papayai before managing a GitHub connection.</Alert>}
      <Alert severity="info" role="note">{model?.snapshotStorageLabel || "The GitHub token and imported Papayai snapshot are stored separately."}</Alert>
      <Button type="button" variant="text" onClick={() => onNavigate?.("GitHub")} disabled={!onNavigate} sx={{ minHeight: 44, justifySelf: "start" }}>Back to personal GitHub activity</Button>
    </VuiBox>
  );
}

export default function GitHubWorkspace({ routeId, model, onNavigate, onConnect, onImport, onDisconnect }) {
  if (routeId === "pripojeni") {
    return <ConnectionWorkspace model={model} onNavigate={onNavigate} onConnect={onConnect} onImport={onImport} onDisconnect={onDisconnect} />;
  }
  if (routeId !== "github") return <Alert severity="info" role="status">This GitHub view is unavailable.</Alert>;
  if (model?.state !== "ready") return <Alert severity="info" role="status">GitHub data is unavailable.</Alert>;

  return (
    <VuiBox component="section" aria-label="GitHub workspace" display="grid" gap={2.5} minWidth={0}>
      <VuiBox component="header" sx={{ borderBottom: "1px solid", borderColor: "divider", pb: 2 }}>
        <VuiTypography variant="overline" color="text">Personal account</VuiTypography>
        <VuiTypography component="h2" variant="h4" color="white" fontWeight="bold">GitHub activity</VuiTypography>
        <VuiTypography variant="body2" color="text">{model.readOnlyLabel}</VuiTypography>
      </VuiBox>
      {model.error && <Alert severity="error" role="alert">{model.error}</Alert>}
      {model.notice && <Alert severity="info" role="status">{model.notice}</Alert>}
      {model.busy && <VuiTypography role="status" aria-live="polite" variant="body2" color="text">{model.busyLabel || "Importing personal GitHub data."}</VuiTypography>}
      <ConnectionStatus connection={model.connection} onNavigate={onNavigate} />
      <PersonalActivity personal={model.personal} />
      <Alert severity="info" role="note">{model.snapshotStorageLabel}</Alert>
    </VuiBox>
  );
}
