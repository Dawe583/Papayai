import React, { useEffect, useRef, useState } from "react";
import { Card, Dialog, DialogActions, DialogContent, DialogTitle, Table, TableBody, TableContainer, TableHead, TableRow } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";

const TOUCH_TARGET = { minHeight: 44, minWidth: 44 };
const LIST_STYLE = { listStyle: "none", p: 0, m: 0 };

function Surface({ id, title, children, ...props }) {
  return (
    <VuiBox
      component="section"
      aria-labelledby={id}
      variant="gradient"
      bgColor="dark"
      borderRadius="lg"
      boxShadow="md"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
      {...props}
    >
      <VuiTypography id={id} component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </VuiBox>
  );
}

function SummarySection({ id, title, summary }) {
  const rows = Array.isArray(summary?.rows) ? summary.rows : [];
  return (
    <Surface id={id} title={title}>
      {rows.length ? (
        <VuiBox component="ul" display="grid" gap={1} sx={LIST_STYLE}>
          {rows.map(row => (
            <VuiBox component="li" key={row.key || row.label} display="flex" justifyContent="space-between" gap={2} minWidth={0}>
              <VuiTypography variant="body2" color="text" sx={{ overflowWrap: "anywhere" }}>{row.label}</VuiTypography>
              <VuiTypography variant="body2" color="white" sx={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{row.valueText}</VuiTypography>
            </VuiBox>
          ))}
        </VuiBox>
      ) : summary?.emptyText ? (
        <VuiTypography role="status" variant="body2" color="text">{summary.emptyText}</VuiTypography>
      ) : null}
    </Surface>
  );
}

function InboxNoteSummary({ item, onOpenNote }) {
  return (
    <VuiBox display="grid" gap={1} minWidth={0}>
      <VuiButton
        type="button"
        variant="text"
        color="white"
        aria-label={`Open note ${item.title}`}
        onClick={() => onOpenNote?.(item.id)}
        sx={{ justifyContent: "flex-start", minWidth: 0, p: 0, textTransform: "none", textAlign: "left" }}
      >
        <VuiTypography variant="body2" color="white" fontWeight="medium" sx={{ overflowWrap: "anywhere" }}>
          {item.title}
        </VuiTypography>
      </VuiButton>
      {item.detail && (
        <VuiTypography variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>
          {item.detail}
        </VuiTypography>
      )}
    </VuiBox>
  );
}

function InboxItemActions({ item, onChooseDestination, onFileSuggestion, onClearNote }) {
  return (
    <VuiBox display="flex" flexWrap="wrap" gap={1}>
      {typeof onChooseDestination === "function" && (
        <VuiButton
          type="button"
          variant="text"
          color="white"
          aria-label={`Choose destination for ${item.title}`}
          onClick={() => onChooseDestination(item)}
          sx={{ ...TOUCH_TARGET, minWidth: 0, flex: { xs: "1 1 100%", xl: "0 1 auto" }, whiteSpace: "normal", justifyContent: "flex-start", px: 1, textTransform: "none" }}
        >
          Choose destination
        </VuiButton>
      )}
      {typeof onFileSuggestion === "function" && (
        <VuiButton
          type="button"
          variant="outlined"
          color="white"
          aria-label={`File suggestion for ${item.title}`}
          disabled={!item.canFileSuggestion}
          onClick={() => onFileSuggestion(item.id)}
          sx={{ ...TOUCH_TARGET, flex: { xs: "1 1 4rem", xl: "0 1 auto" }, textTransform: "none" }}
        >
          File
        </VuiButton>
      )}
      {typeof onClearNote === "function" && (
        <VuiButton
          type="button"
          variant="text"
          color="text"
          aria-label={`Clear ${item.title} from Inbox`}
          onClick={() => onClearNote(item.id)}
          sx={{ ...TOUCH_TARGET, flex: { xs: "1 1 4rem", xl: "0 1 auto" }, textTransform: "none" }}
        >
          Clear
        </VuiButton>
      )}
    </VuiBox>
  );
}

function InboxItem({ item, onOpenNote, onChooseDestination, onFileSuggestion, onClearNote }) {
  return (
    <TableRow data-inbox-note={item.id}>
      <VuiBox component="th" scope="row" textAlign="left" verticalAlign="top" p={1.25} sx={{ minWidth: { xl: 240 }, overflowWrap: "anywhere" }}>
        <InboxNoteSummary item={item} onOpenNote={onOpenNote} />
      </VuiBox>
      <VuiBox component="td" p={1.25} sx={{ minWidth: { xl: 100 } }}>
        <VuiTypography variant="body2" color="text">{item.sourceLabel || "Other"}</VuiTypography>
      </VuiBox>
      <VuiBox component="td" p={1.25} sx={{ minWidth: { xl: 120 } }}>
        <VuiTypography variant="body2" color="text">{item.ownerName || "Nobody"}</VuiTypography>
      </VuiBox>
      <VuiBox component="td" p={1.25} sx={{ minWidth: { xl: 290 } }}>
        <InboxItemActions item={item} onChooseDestination={onChooseDestination} onFileSuggestion={onFileSuggestion} onClearNote={onClearNote} />
      </VuiBox>
    </TableRow>
  );
}

function InboxListItem({ item, onOpenNote, onChooseDestination, onFileSuggestion, onClearNote }) {
  return (
    <VuiBox component="li" display="grid" gap={1.5} minWidth={0} p={2} sx={{ borderBottom: "1px solid rgba(255,255,255,0.12)" }}>
      <InboxNoteSummary item={item} onOpenNote={onOpenNote} />
      <VuiBox display="flex" flexWrap="wrap" alignItems="center" gap={1}>
        {item.sourceLabel && (
          <VuiTypography component="span" variant="caption" color="text">{item.sourceLabel}</VuiTypography>
        )}
        {item.ownerName && (
          <VuiTypography component="span" variant="caption" color="text">Captured by {item.ownerName}</VuiTypography>
        )}
      </VuiBox>
      <InboxItemActions item={item} onChooseDestination={onChooseDestination} onFileSuggestion={onFileSuggestion} onClearNote={onClearNote} />
    </VuiBox>
  );
}

function InboxFilter({ options, activeFilter, onFilterChange }) {
  const buttons = useRef([]);
  if (!options.length) return null;

  function moveFilter(event, index) {
    const direction = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 :
      event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 :
      direction ? (index + direction + options.length) % options.length : -1;
    if (next < 0) return;
    event.preventDefault();
    buttons.current[next]?.focus();
    onFilterChange?.(options[next].value);
  }

  return (
    <VuiBox role="group" aria-label="Inbox view filter" display="grid" gap={1} mb={2}>
      <VuiTypography component="span" variant="caption" color="text">Show</VuiTypography>
      <VuiBox role="radiogroup" aria-label="Inbox filter options" display="flex" flexWrap="wrap" gap={1}>
        {options.map((option, index) => {
          const selected = option.value === activeFilter;
          return (
            <VuiButton
              key={option.value}
              ref={element => { buttons.current[index] = element; }}
              type="button"
              variant={selected ? "contained" : "outlined"}
              color={selected ? "primary" : "white"}
              role="radio"
              aria-checked={selected}
              tabIndex={selected || (!options.some(item => item.value === activeFilter) && index === 0) ? 0 : -1}
              onKeyDown={event => moveFilter(event, index)}
              onClick={() => onFilterChange?.(option.value)}
              sx={{ ...TOUCH_TARGET, px: 2, textTransform: "none" }}
            >
              {option.label}
            </VuiButton>
          );
        })}
      </VuiBox>
    </VuiBox>
  );
}

function InboxComposer({ manualNote, onDraftChange, onManualOwnerChange, onSubmitManualNote }) {
  const inputRef = useRef(null);
  const draft = String(manualNote?.draft || "");
  const owners = Array.isArray(manualNote?.ownerOptions) ? manualNote.ownerOptions : [];

  useEffect(() => {
    if (manualNote?.open) inputRef.current?.focus();
  }, [manualNote?.open]);

  function submit(event) {
    event?.preventDefault();
    const text = draft.trim();
    if (text && typeof onSubmitManualNote === "function") {
      onSubmitManualNote({ text, ownerId: manualNote?.ownerId || "" });
    }
  }

  return (
    <VuiBox
      component="form"
      id="inbox-note-form"
      aria-label="New Inbox note"
      hidden={!manualNote?.open}
      display={manualNote?.open ? "grid" : "none"}
      gap={2}
      mt={2}
      onSubmit={submit}
    >
      <VuiTypography id="inbox-note-label" component="label" htmlFor="inbox-note-draft" variant="caption" color="text">New note</VuiTypography>
      <VuiInput
        id="inbox-note-draft"
        inputRef={inputRef}
        value={draft}
        onChange={event => onDraftChange?.(event.target.value)}
        onKeyDown={event => {
          if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); submit(event); }
        }}
        multiline
        minRows={2}
        maxRows={8}
        inputProps={{ "aria-labelledby": "inbox-note-label", "aria-label": "New note" }}
        sx={{ width: "100%", minHeight: 88 }}
      />
      <VuiBox display="grid" gap={1}>
        <VuiTypography component="label" htmlFor="inbox-note-owner" variant="caption" color="text">Who captured this note</VuiTypography>
        <VuiBox
          component="select"
          id="inbox-note-owner"
          value={manualNote?.ownerId || ""}
          onChange={event => onManualOwnerChange?.(event.target.value)}
          sx={{
            ...TOUCH_TARGET,
            width: "100%",
            px: 2,
            border: "1px solid rgba(255,255,255,0.24)",
            borderRadius: 1,
            backgroundColor: "rgba(255,255,255,0.04)",
            color: visionColors.white,
            font: "inherit"
          }}
        >
          {owners.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
        </VuiBox>
      </VuiBox>
      <VuiButton type="submit" variant="contained" color="primary" disabled={!draft.trim() || typeof onSubmitManualNote !== "function"} sx={TOUCH_TARGET}>Send note</VuiButton>
    </VuiBox>
  );
}

export default function InboxWorkspace({
  model,
  onFilterChange,
  onCapture,
  onToggleManualNote,
  onDraftChange,
  onManualOwnerChange,
  onSubmitManualNote,
  onOpenNote,
  onChooseDestination,
  onFileDestination,
  onFileSuggestion,
  onClearNote,
  onAssignOwner,
  onConfirmAll,
  onUndo
}) {
  const options = Array.isArray(model?.filterOptions) ? model.filterOptions : [];
  const metrics = Array.isArray(model?.metrics) ? model.metrics : [];
  const items = Array.isArray(model?.items) ? model.items : [];
  const destinationOptions = Array.isArray(model?.destinationOptions) ? model.destinationOptions : [];
  const manualNote = model?.manualNote || {};
  const openNote = model?.openNote;
  const [destinationItem, setDestinationItem] = useState(null);
  const [destinationId, setDestinationId] = useState("");
  const [clearItem, setClearItem] = useState(null);
  const [pendingConfirmIds, setPendingConfirmIds] = useState(null);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [ownerId, setOwnerId] = useState("");

  const chooseDestination = item => {
    onChooseDestination?.(item.id);
    const hasSuggestion = item.suggestionId && destinationOptions.some(option => option.id === item.suggestionId);
    setDestinationItem(item);
    setDestinationId(hasSuggestion ? item.suggestionId : "");
  };
  const fileToDestination = () => {
    if (!destinationItem || !destinationId || typeof onFileDestination !== "function") return;
    const result = onFileDestination(destinationItem.id, destinationId);
    if (result !== false && result !== 0) setDestinationItem(null);
  };
  const clearSelectedNote = () => {
    if (!clearItem || typeof onClearNote !== "function") return;
    const result = onClearNote(clearItem.id);
    if (result !== false) setClearItem(null);
  };
  const confirmVisibleNotes = () => {
    if (!Array.isArray(pendingConfirmIds) || typeof onConfirmAll !== "function") return;
    const result = onConfirmAll(pendingConfirmIds);
    if (result !== false && result !== 0) setPendingConfirmIds(null);
  };
  const openOwnerPicker = () => {
    setOwnerId(String(openNote?.ownerId || ""));
    setOwnerOpen(true);
  };
  const saveOwner = () => {
    if (!openNote || typeof onAssignOwner !== "function") return;
    const result = onAssignOwner(openNote.id, ownerId);
    if (result !== false) setOwnerOpen(false);
  };
  const destinationChoices = destinationItem
    ? [
        ...(destinationItem.suggestionId && !destinationOptions.some(option => option.id === destinationItem.suggestionId)
          ? [{ id: destinationItem.suggestionId, label: destinationItem.suggestionLabel || "Suggested job" }]
          : []),
        ...destinationOptions
      ]
    : [];
  return (
    <VuiBox
      component="section"
      aria-label="Inbox workspace"
      minWidth={0}
      display="grid"
      gap={2}
      gridTemplateColumns={{ xs: "minmax(0, 1fr)", lg: "minmax(0, 1.6fr) minmax(16rem, 0.8fr)" }}
    >

      <Surface id="inbox-capture-title" title="Capture first. Sort when ready." gridColumn="1 / -1">
        <VuiBox display="grid" gap={2} alignItems="center" gridTemplateColumns={{ xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) auto" }}>
          <VuiBox display="grid" gap={1} minWidth={0}>
            <VuiTypography variant="body2" color="text" sx={{ overflowWrap: "anywhere" }}>Keep a thought here until you know where it belongs.</VuiTypography>
            {metrics.length > 0 && (
              <VuiBox role="status" aria-label="Inbox status" display="flex" flexWrap="wrap" gap={{ xs: 2, sm: 3 }} mt={1}>
                {metrics.map(metric => (
                  <VuiBox key={metric.label} display="flex" alignItems="baseline" gap={1}>
                    <VuiTypography component="span" variant="h5" color="white" fontWeight="medium" sx={{ fontVariantNumeric: "tabular-nums" }}>{metric.valueText}</VuiTypography>
                    <VuiTypography component="span" variant="caption" color="text">{metric.label}</VuiTypography>
                  </VuiBox>
                ))}
              </VuiBox>
            )}
          </VuiBox>
          <VuiBox display="flex" flexWrap="wrap" gap={1}>
            {typeof onCapture === "function" && <VuiButton type="button" variant="contained" color="primary" onClick={onCapture} sx={TOUCH_TARGET}>Capture</VuiButton>}
            {typeof onToggleManualNote === "function" && (
              <VuiButton
                type="button"
                variant="outlined"
                color="white"
                aria-expanded={!!manualNote.open}
                aria-controls="inbox-note-form"
                onClick={onToggleManualNote}
                sx={TOUCH_TARGET}
              >
                Write a note
              </VuiButton>
            )}
          </VuiBox>
        </VuiBox>
        <InboxComposer manualNote={manualNote} onDraftChange={onDraftChange} onManualOwnerChange={onManualOwnerChange} onSubmitManualNote={onSubmitManualNote} />
      </Surface>

      {openNote && (
        <Surface id="inbox-open-note-title" title={openNote.title} gridColumn={{ xs: "1", lg: "2" }}>
          <VuiBox display="grid" gap={2}>
            {openNote.detail && <VuiTypography variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>{openNote.detail}</VuiTypography>}
            <VuiTypography variant="body2" color="white" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{openNote.body}</VuiTypography>
            {openNote.ownerLabel && <VuiTypography variant="caption" color="text">{openNote.ownerLabel}</VuiTypography>}
            {typeof onAssignOwner === "function" && (
              <VuiButton
                type="button"
                variant="outlined"
                color="white"
                aria-label={`Assign owner for ${openNote.title}`}
                onClick={openOwnerPicker}
                sx={{ ...TOUCH_TARGET, justifySelf: "start" }}
              >
                Change owner
              </VuiButton>
            )}
          </VuiBox>
        </Surface>
      )}

      <VuiBox display="grid" gap={2} minWidth={0}>
        <Card component="section" aria-labelledby="inbox-items-title" sx={{ minWidth: 0 }}>
          <VuiBox p={{ xs: 2, sm: 3 }}>
            <VuiBox display="flex" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={2} mb="22px">
              <VuiTypography id="inbox-items-title" component="h2" variant="lg" color="white">Inbox entries</VuiTypography>
              <InboxFilter options={options} activeFilter={model?.activeFilter} onFilterChange={onFilterChange} />
            </VuiBox>
            {items.length ? (
              <>
                <VuiBox component="ul" aria-label="Inbox entries" display={{ xs: "grid", xl: "none" }} gap={2} sx={LIST_STYLE}>
                  {items.map(item => (
                    <InboxListItem
                      key={item.id}
                      item={item}
                      onOpenNote={onOpenNote}
                      onChooseDestination={chooseDestination}
                      onFileSuggestion={onFileSuggestion}
                      onClearNote={id => setClearItem(items.find(entry => entry.id === id) || { id, title: "this note" })}
                    />
                  ))}
                </VuiBox>
              <TableContainer
                component={VuiBox}
                role="region"
                aria-label="Inbox entries table"
                tabIndex={0}
                sx={{
                  display: { xs: "none", xl: "block" },
                  overflowX: "auto",
                  "& th": { borderBottom: "1px solid", borderColor: "divider" },
                  "& .MuiTableRow-root:not(:last-child) td": { borderBottom: "1px solid", borderColor: "divider" }
                }}
              >
                <Table aria-label="Inbox entries" size="small" sx={{ minWidth: { xs: 0, xl: 760 }, tableLayout: "fixed" }}>
                  <TableHead>
                    <TableRow>
                      <VuiBox component="th" scope="col" width={{ xs: "55%", xl: "35%" }} pt={1.5} pb={1.25} px={1.25} textAlign="left" color="text" opacity={0.7} borderBottom="1px solid" borderColor="divider">
                        <VuiTypography component="span" variant="caption" color="text" fontWeight="bold" sx={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Note</VuiTypography>
                      </VuiBox>
                      <VuiBox component="th" scope="col" width="15%" pt={1.5} pb={1.25} px={1.25} display={{ xs: "none", xl: "table-cell" }} color="text" opacity={0.7} borderBottom="1px solid" borderColor="divider">
                        <VuiTypography component="span" variant="caption" color="text" fontWeight="bold" sx={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Source</VuiTypography>
                      </VuiBox>
                      <VuiBox component="th" scope="col" width="20%" pt={1.5} pb={1.25} px={1.25} display={{ xs: "none", xl: "table-cell" }} color="text" opacity={0.7} borderBottom="1px solid" borderColor="divider">
                        <VuiTypography component="span" variant="caption" color="text" fontWeight="bold" sx={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Captured by</VuiTypography>
                      </VuiBox>
                      <VuiBox component="th" scope="col" width={{ xs: "45%", xl: "30%" }} pt={1.5} pb={1.25} px={1.25} color="text" opacity={0.7} borderBottom="1px solid" borderColor="divider">
                        <VuiTypography component="span" variant="caption" color="text" fontWeight="bold" sx={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Next action</VuiTypography>
                      </VuiBox>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {items.map(item => (
                      <InboxItem
                        key={item.id}
                        item={item}
                        onOpenNote={onOpenNote}
                        onChooseDestination={chooseDestination}
                        onFileSuggestion={onFileSuggestion}
                        onClearNote={id => setClearItem(items.find(entry => entry.id === id) || { id, title: "this note" })}
                      />
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              </>
            ) : model?.emptyState ? (
              <VuiBox role="status" display="grid" gap={1}>
                <VuiTypography variant="body2" color="white" fontWeight="medium">{model.emptyState.title}</VuiTypography>
                <VuiTypography variant="body2" color="text">{model.emptyState.description}</VuiTypography>
              </VuiBox>
            ) : null}
          </VuiBox>
        </Card>
        {model?.canConfirmAll && typeof onConfirmAll === "function" && (
          <VuiButton type="button" variant="contained" color="primary" onClick={() => setPendingConfirmIds(items.map(item => item.id))} sx={{ ...TOUCH_TARGET, justifySelf: "center" }}>
            Confirm all
          </VuiButton>
        )}
        {model?.toast?.text && (
          <VuiBox
            role="status"
            aria-live="polite"
            display="flex"
            alignItems="center"
            justifyContent="space-between"
            flexWrap="wrap"
            gap={1}
            px={2}
            py={1}
            borderRadius="lg"
            sx={{ backgroundColor: "rgba(255,255,255,0.08)" }}
          >
            <VuiTypography variant="body2" color="white" sx={{ overflowWrap: "anywhere" }}>
              {model.toast.text}
            </VuiTypography>
            {model?.toast?.undoable && model?.hasUndo && typeof onUndo === "function" && (
              <VuiButton type="button" variant="text" color="white" onClick={onUndo} sx={TOUCH_TARGET}>
                Undo
              </VuiButton>
            )}
          </VuiBox>
        )}
      </VuiBox>

      <VuiBox component="aside" aria-label="Inbox details" display="grid" alignContent="start" gap={2} minWidth={0} gridColumn={{ xs: "1", lg: "2" }}>
        <SummarySection id="inbox-source-title" title="By source" summary={model?.sourceSummary} />
        <SummarySection id="inbox-destination-title" title="Where it lands" summary={model?.destinationSummary} />
        <SummarySection id="inbox-people-title" title="By person" summary={model?.peopleSummary} />
      </VuiBox>
      <Dialog open={Boolean(destinationItem)} onClose={() => setDestinationItem(null)} fullWidth maxWidth="sm" aria-labelledby="inbox-destination-dialog-title">
        <DialogTitle id="inbox-destination-dialog-title">Choose destination</DialogTitle>
        <DialogContent dividers>
          {destinationItem && (
            <VuiBox display="grid" gap={2}>
              <VuiTypography variant="body2" color="text">{destinationItem.title}</VuiTypography>
              {destinationChoices.length ? (
                <VuiBox display="grid" gap={1}>
                  <VuiTypography component="label" htmlFor="inbox-destination-choice" variant="caption" color="text">Destination</VuiTypography>
                  <VuiBox component="select" id="inbox-destination-choice" role="combobox" aria-label="Destination" value={destinationId} onChange={event => setDestinationId(event.target.value)} sx={{ ...TOUCH_TARGET, width: "100%", px: 2, border: "1px solid rgba(255,255,255,0.24)", borderRadius: 1, backgroundColor: "rgba(255,255,255,0.04)", color: visionColors.white, font: "inherit" }}>
                    <option value="">Choose a job</option>
                    {destinationChoices.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
                  </VuiBox>
                </VuiBox>
              ) : (
                <VuiTypography role="status" variant="body2" color="text">No open job is available. Create a job before filing this note.</VuiTypography>
              )}
            </VuiBox>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <VuiButton type="button" variant="text" color="text" onClick={() => setDestinationItem(null)} sx={TOUCH_TARGET}>Cancel</VuiButton>
          <VuiButton type="button" variant="contained" color="primary" onClick={fileToDestination} disabled={!destinationId || typeof onFileDestination !== "function"} sx={TOUCH_TARGET}>File to job</VuiButton>
        </DialogActions>
      </Dialog>
      <Dialog open={Boolean(clearItem)} onClose={() => setClearItem(null)} fullWidth maxWidth="xs" aria-labelledby="inbox-clear-title">
        <DialogTitle id="inbox-clear-title">Clear note?</DialogTitle>
        <DialogContent dividers>
          <VuiTypography variant="body2" color="text">This leaves the note saved without a job. Undo will return it to Inbox.</VuiTypography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <VuiButton type="button" variant="text" color="text" onClick={() => setClearItem(null)} sx={TOUCH_TARGET}>Keep in Inbox</VuiButton>
          <VuiButton type="button" variant="contained" color="error" onClick={clearSelectedNote} sx={TOUCH_TARGET}>Clear note</VuiButton>
        </DialogActions>
      </Dialog>
      <Dialog open={Array.isArray(pendingConfirmIds)} onClose={() => setPendingConfirmIds(null)} fullWidth maxWidth="xs" aria-labelledby="inbox-confirm-title">
        <DialogTitle id="inbox-confirm-title">File all visible notes?</DialogTitle>
        <DialogContent dividers>
          <VuiTypography variant="body2" color="text">
            {pendingConfirmIds?.length || 0} notes in this view will leave Inbox. Notes without a suggestion stay unlinked.
          </VuiTypography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <VuiButton type="button" variant="text" color="text" onClick={() => setPendingConfirmIds(null)} sx={TOUCH_TARGET}>Cancel</VuiButton>
          <VuiButton type="button" variant="contained" color="primary" onClick={confirmVisibleNotes} sx={TOUCH_TARGET}>Confirm all</VuiButton>
        </DialogActions>
      </Dialog>
      <Dialog open={ownerOpen} onClose={() => setOwnerOpen(false)} fullWidth maxWidth="xs" aria-labelledby="inbox-owner-title">
        <DialogTitle id="inbox-owner-title">Assign Inbox owner</DialogTitle>
        <DialogContent dividers>
          <VuiBox display="grid" gap={1}>
            <VuiTypography variant="body2" color="text">Choose who captured {openNote?.title || "this note"}.</VuiTypography>
            <VuiTypography component="label" htmlFor="inbox-owner-choice" variant="caption" color="text">Owner</VuiTypography>
            <VuiBox component="select" id="inbox-owner-choice" role="combobox" aria-label="Owner" value={ownerId} onChange={event => setOwnerId(event.target.value)} sx={{ ...TOUCH_TARGET, width: "100%", px: 2, border: "1px solid rgba(255,255,255,0.24)", borderRadius: 1, backgroundColor: "rgba(255,255,255,0.04)", color: visionColors.white, font: "inherit" }}>
              {(Array.isArray(openNote?.ownerOptions) ? openNote.ownerOptions : []).map(option => <option key={option.id || "nobody"} value={option.id}>{option.label}</option>)}
            </VuiBox>
          </VuiBox>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <VuiButton type="button" variant="text" color="text" onClick={() => setOwnerOpen(false)} sx={TOUCH_TARGET}>Cancel</VuiButton>
          <VuiButton type="button" variant="contained" color="primary" onClick={saveOwner} sx={TOUCH_TARGET}>Save assignment</VuiButton>
        </DialogActions>
      </Dialog>
    </VuiBox>
  );
}
