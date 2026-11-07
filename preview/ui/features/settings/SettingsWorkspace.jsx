import React, { useEffect, useRef, useState } from "react";
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
  Grid,
  Radio,
  RadioGroup,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField
} from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VisionCard from "../../components/VisionCard";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";

const ERASE_HOLD_MS = 1200;

function Surface({ title, children, labelledBy }) {
  return (
    <VisionCard
      component="section"
      aria-labelledby={labelledBy}
      borderRadius="xl"
      shadow="xxl"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
      height="100%"
    >
      <VuiTypography id={labelledBy} component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </VisionCard>
  );
}

function SettingField({ settingKey, label, value, type = "text", onCommit }) {
  const [draft, setDraft] = useState(value == null ? "" : String(value));
  useEffect(() => setDraft(value == null ? "" : String(value)), [value]);
  return (
    <TextField
      fullWidth
      size="small"
      id={`setting-${settingKey.replace(/[^a-z0-9-]/gi, "-")}`}
      label={label}
      type={type}
      value={draft}
      onChange={event => setDraft(event.target.value)}
      onBlur={() => onCommit?.(settingKey, draft)}
      inputProps={{ inputMode: type === "number" ? "decimal" : undefined }}
      InputLabelProps={{
        shrink: true,
        sx: {
          transform: "translate(14px, -15px) scale(0.75)",
          color: "var(--vision-text-on-dark, #cbd5e1)",
          "&.Mui-focused": { color: "var(--vision-text-on-dark, #cbd5e1)" }
        }
      }}
    />
  );
}

function SwitchRow({ label, checked, onChange, disabled = false }) {
  const known = checked === true || checked === false;
  return (
    <FormControlLabel
      sx={{ m: 0, minHeight: 44, width: "100%", justifyContent: "space-between", gap: 1 }}
      labelPlacement="start"
      label={<VuiBox display="flex" justifyContent="space-between" gap={1} width="100%">
        <VuiTypography variant="body2" color="white">{label}</VuiTypography>
        {!known && <VuiTypography variant="caption" color="text">Unavailable</VuiTypography>}
      </VuiBox>}
      control={<Switch checked={checked === true} onChange={event => onChange?.(event.target.checked)} disabled={disabled || !known} inputProps={{ "aria-label": label }} />}
    />
  );
}

function ValueRows({ rows, emptyText }) {
  if (!rows?.length) return <VuiTypography variant="body2" color="text">{emptyText}</VuiTypography>;
  return (
    <VuiBox component="dl" sx={{ m: 0 }}>
      {rows.map((row, index) => (
        <VuiBox key={`${row.label}-${index}`} component="div" display="flex" justifyContent="space-between" gap={2} py={0.75}>
          <VuiTypography component="dt" variant="body2" color="text">{row.label}</VuiTypography>
          <VuiTypography component="dd" variant="body2" color="white" textAlign="right" sx={{ m: 0, overflowWrap: "anywhere" }}>{row.valueText}</VuiTypography>
        </VuiBox>
      ))}
    </VuiBox>
  );
}

function CollectionInventory({ backup, onSortCollections, onCollectionPage }) {
  const groups = backup.groups || [];
  const rows = backup.collections || [];
  const sort = backup.sort || {};
  const page = backup.page;
  const pageCount = backup.pageCount;
  const nextSort = key => {
    const direction = sort.key === key && sort.direction === "ascending" ? "descending" : "ascending";
    onSortCollections?.(key, direction);
  };

  return (
    <Grid container spacing={2}>
      <Grid item xs={12} lg={5}>
        <VuiTypography component="h3" variant="button" color="white" fontWeight="bold" display="block" mb={1}>What the app has loaded</VuiTypography>
        {groups.length
          ? <VuiBox component="ul" aria-label="Loaded data groups" sx={{ listStyle: "none", p: 0, m: 0 }}>
              {groups.map(group => (
                <li key={group.name}>
                  <details>
                    <summary>
                      <VuiBox display="flex" justifyContent="space-between" gap={2} py={1} sx={{ cursor: "pointer" }}>
                        <VuiTypography component="span" variant="body2" color="white">{group.name}</VuiTypography>
                        <VuiTypography component="span" variant="caption" color="text">{group.countText}</VuiTypography>
                      </VuiBox>
                    </summary>
                    <VuiBox component="ul" role="group" sx={{ listStyle: "none", pl: 2, m: 0 }}>
                      {(group.collections || []).map(collection => (
                        <VuiBox key={collection.name} component="li" display="flex" justifyContent="space-between" gap={2} py={0.5}>
                          <VuiTypography variant="caption" color="text">{collection.name}</VuiTypography>
                          <VuiTypography variant="caption" color="white">{collection.countText}</VuiTypography>
                        </VuiBox>
                      ))}
                    </VuiBox>
                  </details>
                </li>
              ))}
            </VuiBox>
          : <VuiTypography variant="body2" color="text">{backup.inventoryEmptyText || "Collection inventory is unavailable."}</VuiTypography>}
      </Grid>
      <Grid item xs={12} lg={7}>
        <VuiTypography component="h3" variant="button" color="white" fontWeight="bold" display="block" mb={1}>Collections</VuiTypography>
        {rows.length
          ? <>
              <TableContainer role="region" aria-label="Data collections" sx={{ width: "100%", overflowX: "auto" }}>
                <Table size="small" aria-label="Collections">
                  <TableHead>
                    <TableRow>
                      <TableCell scope="col" aria-sort={sort.key === "name" ? sort.direction : "none"}>
                        <Button type="button" variant="text" onClick={() => nextSort("name")} sx={{ minHeight: 44, px: 0 }}>
                          Collection
                        </Button>
                      </TableCell>
                      <TableCell scope="col" align="right" aria-sort={sort.key === "count" ? sort.direction : "none"}>
                        <Button type="button" variant="text" onClick={() => nextSort("count")} sx={{ minHeight: 44, px: 0 }}>
                          Rows
                        </Button>
                      </TableCell>
                      <TableCell scope="col">Group</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {rows.map(row => (
                      <TableRow key={row.name} hover>
                        <TableCell><VuiTypography variant="body2" color="white">{row.name}</VuiTypography></TableCell>
                        <TableCell align="right"><VuiTypography variant="body2" color="white">{row.countText}</VuiTypography></TableCell>
                        <TableCell><VuiTypography variant="caption" color="text">{row.group}</VuiTypography></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              <VuiBox display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1} mt={1}>
                {backup.collectionSummary && <VuiTypography variant="caption" color="text" role="status">{backup.collectionSummary}</VuiTypography>}
                {Number.isInteger(page) && Number.isInteger(pageCount) && pageCount > 1 && (
                  <VuiBox display="flex" gap={1}>
                    <Button type="button" variant="outlined" aria-label="Previous page" disabled={page <= 1} onClick={() => onCollectionPage?.(page - 1)} sx={{ minHeight: 44 }}>Previous</Button>
                    <Button type="button" variant="outlined" aria-label="Next page" disabled={page >= pageCount} onClick={() => onCollectionPage?.(page + 1)} sx={{ minHeight: 44 }}>Next</Button>
                  </VuiBox>
                )}
              </VuiBox>
            </>
          : <VuiTypography variant="body2" color="text">{backup.inventoryEmptyText || "Collection inventory is unavailable."}</VuiTypography>}
      </Grid>
    </Grid>
  );
}

function DataBackupPanel({ backup = {}, detailed = false, onNavigate, onExportBackup, onRestoreBackup, onImportInvoices, onRestoreSessionBackup, onEraseEverything, onSortCollections, onCollectionPage }) {
  const backupInput = useRef(null);
  const invoiceInput = useRef(null);
  const holdTimer = useRef(null);
  const holdStart = useRef(null);
  const [eraseOpen, setEraseOpen] = useState(false);
  const [eraseConfirmed, setEraseConfirmed] = useState(false);
  const [holding, setHolding] = useState(false);
  const percent = Number.isFinite(backup.sizePercent) ? Math.max(0, Math.min(100, backup.sizePercent)) : null;

  function closeErase() {
    clearTimeout(holdTimer.current);
    holdTimer.current = null;
    holdStart.current = null;
    setHolding(false);
    setEraseConfirmed(false);
    setEraseOpen(false);
  }

  function beginEraseHold(event) {
    if (!eraseConfirmed || !onEraseEverything || holdTimer.current) return;
    setHolding(true);
    if (event?.pointerId != null) {
      holdStart.current = { x: event.clientX, y: event.clientY };
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch {}
    }
    holdTimer.current = window.setTimeout(() => {
      holdTimer.current = null;
      holdStart.current = null;
      setHolding(false);
      setEraseConfirmed(false);
      setEraseOpen(false);
      onEraseEverything();
    }, ERASE_HOLD_MS);
  }

  function cancelEraseHold() {
    clearTimeout(holdTimer.current);
    holdTimer.current = null;
    holdStart.current = null;
    setHolding(false);
  }

  useEffect(() => () => clearTimeout(holdTimer.current), []);

  function chooseFile(event, callback) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) callback?.(file);
  }

  return (
    <Surface title="Data and backup" labelledBy={`data-backup-title-${detailed ? "detail" : "settings"}`}>
      <VuiBox display="flex" justifyContent="space-between" alignItems="flex-start" flexWrap="wrap" gap={1} mb={2}>
        <VuiTypography variant="caption" color="text">{backup.sinceText || "Data date unavailable."}</VuiTypography>
        {!detailed && <Button type="button" variant="text" onClick={() => onNavigate?.("data")} sx={{ minHeight: 44 }}>Open data and backup</Button>}
      </VuiBox>
      {backup.counts?.length
        ? <Grid container spacing={1.5} mb={2}>
            {backup.counts.map(item => (
              <Grid item xs={4} key={item.label}>
                <VuiBox aria-label={item.label}>
                  <VuiTypography variant="h5" color="white" fontWeight="bold">{item.valueText}</VuiTypography>
                  <VuiTypography variant="caption" color="text">{item.label}</VuiTypography>
                </VuiBox>
              </Grid>
            ))}
          </Grid>
        : <VuiTypography variant="body2" color="text" role="status" mb={2}>{backup.emptyText || "Data summary is unavailable."}</VuiTypography>}
      <VuiBox mb={2}>
        <VuiBox display="flex" justifyContent="space-between" gap={2} mb={0.75}>
          <VuiTypography variant="body2" color="text">Backup size</VuiTypography>
          <VuiTypography variant="body2" color="white">{backup.sizeText || "Unavailable"}</VuiTypography>
        </VuiBox>
        {percent !== null && (
          <LinearProgress variant="determinate" value={percent} aria-label="Backup size" />
        )}
      </VuiBox>
      <VuiBox role="status" aria-live="polite" mb={2}>
        <VuiTypography variant="body2" color="text">{backup.statusText || "Backup status is unavailable."}</VuiTypography>
      </VuiBox>
      <VuiBox display="flex" flexWrap="wrap" gap={1} mb={2}>
        <Button type="button" variant="contained" onClick={() => onExportBackup?.()} sx={{ minHeight: 44 }}>Save backup</Button>
        <Button type="button" variant="outlined" onClick={() => backupInput.current?.click()} sx={{ minHeight: 44 }}>Restore backup</Button>
        <input ref={backupInput} type="file" accept="application/json,.json" aria-label="Backup file to restore" hidden onChange={event => chooseFile(event, onRestoreBackup)} />
        {backup.invoiceImportAvailable && <>
          <Button type="button" variant="outlined" onClick={() => invoiceInput.current?.click()} sx={{ minHeight: 44 }}>Import Fakturoid invoices</Button>
          <input ref={invoiceInput} type="file" accept="application/json,.json" aria-label="Invoice export from Fakturoid" hidden onChange={event => chooseFile(event, onImportInvoices)} />
        </>}
        {backup.sessionBackupAvailable && <Button type="button" variant="outlined" onClick={() => onRestoreSessionBackup?.()} sx={{ minHeight: 44 }}>Restore previous session backup</Button>}
      </VuiBox>
      {detailed && <CollectionInventory backup={backup} onSortCollections={onSortCollections} onCollectionPage={onCollectionPage} />}
      <VuiBox mt={2}>
        <Button type="button" variant="outlined" color="error" onClick={() => { setEraseConfirmed(false); setEraseOpen(true); }} sx={{ minHeight: 44 }}>Erase everything</Button>
      </VuiBox>
      <Dialog
        open={eraseOpen}
        onClose={(_event, reason) => { if (reason === "escapeKeyDown") closeErase(); }}
        fullWidth
        maxWidth="sm"
        aria-labelledby="erase-everything-title"
      >
        <DialogTitle id="erase-everything-title">Erase everything</DialogTitle>
        <DialogContent>
          <VuiTypography variant="body2" color="text">
            Deletes the jobs, payments, clients and settings from the database, for everyone. Only loading a backup file brings them back.
          </VuiTypography>
          <FormControlLabel
            sx={{ mt: 2 }}
            control={<Checkbox checked={eraseConfirmed} onChange={event => setEraseConfirmed(event.target.checked)} inputProps={{ "aria-label": "I understand this cannot be undone" }} />}
            label="I understand this cannot be undone"
          />
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button type="button" onClick={closeErase} sx={{ minHeight: 44 }}>Cancel</Button>
          <Button
            type="button"
            variant="outlined"
            color="error"
            disabled={!eraseConfirmed || !onEraseEverything}
            onPointerDown={beginEraseHold}
            onPointerUp={cancelEraseHold}
            onPointerCancel={cancelEraseHold}
            onPointerLeave={cancelEraseHold}
            onPointerMove={event => {
              const start = holdStart.current;
              if (start && (Math.abs(event.clientX - start.x) > 10 || Math.abs(event.clientY - start.y) > 10)) cancelEraseHold();
            }}
            onKeyDown={event => {
              if ((event.key === "Enter" || event.key === " ") && !event.repeat) {
                event.preventDefault();
                beginEraseHold();
              }
            }}
            onKeyUp={cancelEraseHold}
            onBlur={cancelEraseHold}
            aria-label={holding ? "Keep holding to erase" : "Hold to erase"}
            sx={{ minHeight: 44 }}
          >
            {holding ? "Keep holding to erase" : "Hold to erase"}
          </Button>
        </DialogActions>
      </Dialog>
    </Surface>
  );
}

export default function SettingsWorkspace({
  section = "settings",
  model = {},
  onSettingCommit,
  onSettingChange,
  onRuleChange,
  onEditPerson,
  onSignOut,
  onDockSlotSelect,
  onNavigate,
  onSyncNow,
  onAutomationTest,
  onExportBackup,
  onRestoreBackup,
  onImportInvoices,
  onRestoreSessionBackup,
  onEraseEverything,
  onSortCollections,
  onCollectionPage
}) {
  const settings = model.settings || {};
  const finance = settings.finance || {};
  const backup = model.backup || {};
  const appearance = settings.appearance || {};
  const device = settings.device || {};
  const account = settings.account || {};

  if (section === "data") {
    return (
      <VuiBox component="section" aria-label="Data and backup workspace" data-settings-section="data" sx={{ minWidth: 0 }}>
        <DataBackupPanel
          backup={backup}
          detailed
          onNavigate={onNavigate}
          onExportBackup={onExportBackup}
          onRestoreBackup={onRestoreBackup}
          onImportInvoices={onImportInvoices}
          onRestoreSessionBackup={onRestoreSessionBackup}
          onEraseEverything={onEraseEverything}
          onSortCollections={onSortCollections}
          onCollectionPage={onCollectionPage}
        />
      </VuiBox>
    );
  }

  return (
    <VuiBox component="section" aria-label="Settings workspace" data-settings-section="settings" sx={{ minWidth: 0 }}>
      {!account.signedIn && account.signedIn !== undefined && (
        <VuiBox role="status" aria-live="polite" mb={2}>
          <VuiTypography variant="body2" color="warning">Not signed in, so nothing is written to the team database. <Button type="button" variant="text" onClick={() => onNavigate?.("prihlaseni")}>Sign in</Button></VuiTypography>
        </VuiBox>
      )}
      <Grid container spacing={2}>
        <Grid item xs={12} lg={6}>
          <Surface title="Money and burn" labelledBy="settings-money-title">
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={6}><SettingField settingKey="zustatek" label="Account balance (CZK)" type="number" value={finance.balance?.value} onCommit={onSettingCommit} /></Grid>
              <Grid item xs={12} sm={6}><SettingField settingKey="zustatekKdy" label="Balance as of" type="date" value={finance.balance?.asOf} onCommit={onSettingCommit} /></Grid>
              <Grid item xs={12}><SettingField settingKey="osobniOdber" label="Personal draw per month (CZK)" type="number" value={finance.personalDraw} onCommit={onSettingCommit} /></Grid>
            </Grid>
            {finance.balance?.note && <VuiTypography variant="caption" color="text" display="block" mt={1}>{finance.balance.note}</VuiTypography>}
            <VuiTypography component="h3" variant="button" color="white" fontWeight="bold" display="block" mt={2} mb={1}>Tax</VuiTypography>
            <RadioGroup
              aria-label="Tax regime"
              value={finance.taxMode || ""}
              onChange={event => onSettingChange?.("danovyRezim", event.target.value)}
            >
              <FormControlLabel value="pausalni" control={<Radio />} label="Flat tax" />
              <FormControlLabel value="zalohy" control={<Radio />} label="Tax prepayments" />
            </RadioGroup>
            {finance.taxMode === "pausalni"
              ? <SettingField settingKey="pausalniDan" label="Flat tax per month (CZK)" type="number" value={finance.flatTax} onCommit={onSettingCommit} />
              : finance.taxMode === "zalohy" && <SettingField settingKey="rezerva" label="Tax reserve (%)" type="number" value={finance.reservePercent} onCommit={onSettingCommit} />}
          </Surface>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Surface title="Price list and VAT registration" labelledBy="settings-prices-title">
            <Grid container spacing={1.5}>
              {(finance.priceList || []).map(item => (
                <Grid item xs={12} sm={6} key={item.type}>
                  <SettingField settingKey={`cenik:${item.type}`} label={`${item.label}, from (CZK)`} type="number" value={item.value} onCommit={onSettingCommit} />
                </Grid>
              ))}
              <Grid item xs={12}>
                <SettingField settingKey="limitDPH" label="VAT registration threshold (CZK)" type="number" value={finance.vatLimit} onCommit={onSettingCommit} />
              </Grid>
            </Grid>
            <VuiTypography variant="caption" color="text" display="block" mt={1}>Turnover is counted per calendar year, not over twelve rolling months.</VuiTypography>
          </Surface>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Surface title="Appearance" labelledBy="settings-appearance-title">
            <VuiBox display="flex" justifyContent="space-between" alignItems="center" gap={2} mb={1}>
              <VuiTypography variant="body2" color="white">
                {appearance.skin === "auto" ? "Skin follows the system" : appearance.skin === "skin-den" ? "Day skin" : appearance.skin === "skin-noc" ? "Night skin" : "Skin status unavailable"}
              </VuiTypography>
              <Button type="button" variant="outlined" onClick={() => onSettingChange?.("skin", "auto")} sx={{ minHeight: 44 }}>Follow system</Button>
            </VuiBox>
            <RadioGroup aria-label="Skin" value={appearance.skin || ""} onChange={event => onSettingChange?.("skin", event.target.value)}>
              <FormControlLabel value="skin-den" control={<Radio />} label="Day" />
              <FormControlLabel value="skin-noc" control={<Radio />} label="Night" />
            </RadioGroup>
            <SwitchRow label="Moving light" checked={appearance.movingLight} onChange={checked => onSettingChange?.("svetlo", checked)} />
            <SwitchRow label="Liquid Glass" checked={appearance.liquidGlass} onChange={checked => onSettingChange?.("liquid", checked)} />
          </Surface>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Surface title="Device and account" labelledBy="settings-device-title">
            <VuiTypography variant="body2" color="white" fontWeight="bold">{account.name || (account.signedIn === false ? "Not signed in" : "Account status unavailable")}</VuiTypography>
            {account.email && <VuiTypography variant="caption" color="text" display="block" mb={1}>{account.email}</VuiTypography>}
            <Button type="button" variant="text" onClick={() => onNavigate?.("prihlaseni")} sx={{ minHeight: 44, mb: 1 }}>{account.signedIn ? "Open account" : "Sign in"}</Button>
            <SwitchRow label="Interface sounds" checked={device.interfaceSounds} onChange={checked => onSettingChange?.("zvuk", checked)} />
            {device.hapticsAvailable && <SwitchRow label="Haptics" checked={device.haptics} onChange={checked => onSettingChange?.("haptika", checked)} />}
            <SwitchRow label="Cover the app at every open" checked={device.coverAtOpen} onChange={checked => onSettingChange?.("zamek", checked)} />
            <SwitchRow label="Microphone and transcript" checked={device.microphone} onChange={checked => onSettingChange?.("mikrofon", checked)} />
            <VuiBox display="flex" flexWrap="wrap" gap={1} mt={1}>
              <Button type="button" variant="outlined" onClick={() => onNavigate?.("prihlaseni")} sx={{ minHeight: 44 }}>Profile</Button>
              {account.signedIn && <Button type="button" variant="outlined" onClick={() => onSignOut?.()} sx={{ minHeight: 44 }}>Sign out</Button>}
              <Button type="button" variant="outlined" onClick={() => onNavigate?.("pripojeni")} sx={{ minHeight: 44 }}>GitHub connections</Button>
            </VuiBox>
          </Surface>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Surface title="People" labelledBy="settings-people-title">
            {(settings.people || []).length
              ? settings.people.map(person => (
                  <VuiBox key={person.id} display="grid" gridTemplateColumns={{ xs: "1fr", sm: "minmax(0, 1fr) minmax(0, 1fr)" }} gap={1.5} mb={1.5}>
                    <Button type="button" variant="text" onClick={() => onEditPerson?.(person.id)} sx={{ minHeight: 44, justifyContent: "flex-start" }}>{person.name}</Button>
                    <SettingField settingKey={`gh:${person.id}`} label={`GitHub name, ${person.name}`} value={person.githubName} onCommit={onSettingCommit} />
                  </VuiBox>
                ))
              : <VuiTypography variant="body2" color="text">People data is unavailable.</VuiTypography>}
            <VuiTypography variant="caption" color="text">The signed-in account determines who is using this device.</VuiTypography>
          </Surface>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Surface title="Dock" labelledBy="settings-dock-title">
            {(settings.dock || []).length
              ? settings.dock.map((slot, index) => (
                  <Button key={`${slot.label}-${index}`} type="button" variant="text" onClick={() => onDockSlotSelect?.(index)} sx={{ minHeight: 44, width: "100%", justifyContent: "space-between" }}>
                    <span>{slot.label}</span><strong>{slot.module}</strong>
                  </Button>
                ))
              : <VuiTypography variant="body2" color="text">Dock slots are unavailable.</VuiTypography>}
            <VuiTypography variant="caption" color="text" display="block" mt={1}>Modules are enabled or disabled in the menu.</VuiTypography>
          </Surface>
        </Grid>
        {settings.sync?.available && <Grid item xs={12} lg={6}>
          <Surface title="Sync" labelledBy="settings-sync-title">
            <ValueRows rows={settings.sync.rows} emptyText={settings.sync.status || "Sync status is unavailable."} />
            <Button type="button" variant="outlined" disabled={!settings.sync.canSync} onClick={() => onSyncNow?.()} sx={{ minHeight: 44, mt: 1 }}>Sync now</Button>
          </Surface>
        </Grid>}
        <Grid item xs={12} lg={6}>
          <Surface title="GitHub connection" labelledBy="settings-github-title">
            <ValueRows rows={settings.github?.rows} emptyText={settings.github?.status || "GitHub connection status is unavailable."} />
            <Button type="button" variant="outlined" onClick={() => onNavigate?.("pripojeni")} sx={{ minHeight: 44, mt: 1 }}>Connect and download</Button>
          </Surface>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Surface title="Automation" labelledBy="settings-automation-title">
            <VuiTypography variant="body2" color="text" role="status">{settings.automation?.status || "Automation status is unavailable."}</VuiTypography>
            {settings.automation?.result && <VuiTypography variant="caption" color="text" display="block" mt={1}>{settings.automation.result}</VuiTypography>}
            <Button type="button" variant="outlined" onClick={() => onAutomationTest?.()} sx={{ minHeight: 44, mt: 1 }}>Test connection</Button>
          </Surface>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Surface title="Rules" labelledBy="settings-rules-title">
            {(settings.rules || []).length
              ? settings.rules.map(rule => <SwitchRow key={rule.key} label={rule.label} checked={rule.enabled} onChange={checked => onRuleChange?.(rule.key, checked)} />)
              : <VuiTypography variant="body2" color="text">Rule settings are unavailable.</VuiTypography>}
            <VuiTypography variant="caption" color="text" display="block" mt={1}>Switched-off rules stay silent everywhere.</VuiTypography>
          </Surface>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Surface title="Burn per month" labelledBy="settings-burn-title">
            <ValueRows rows={finance.burnRows} emptyText="Burn projection is unavailable." />
          </Surface>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Surface title="What it adds up to" labelledBy="settings-runway-title">
            <ValueRows rows={finance.runwayRows} emptyText="Runway projection is unavailable." />
          </Surface>
        </Grid>
        <Grid item xs={12}>
          <DataBackupPanel
            backup={backup}
            onNavigate={onNavigate}
            onExportBackup={onExportBackup}
            onRestoreBackup={onRestoreBackup}
            onImportInvoices={onImportInvoices}
            onRestoreSessionBackup={onRestoreSessionBackup}
            onEraseEverything={onEraseEverything}
          />
        </Grid>
      </Grid>
    </VuiBox>
  );
}
