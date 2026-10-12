import React, { useEffect, useRef } from "react";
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

function InboxItem({ item, onChooseDestination, onFileSuggestion, onClearNote }) {
  return (
    <VuiBox component="li" display="grid" gap={1} minWidth={0} sx={{ borderBottom: "1px solid rgba(255,255,255,0.12)", pb: 1 }}>
      <VuiBox display="flex" alignItems="center" gap={2} minWidth={0}>
        {item.ownerInitial && (
          <VuiBox
            component="span"
            role={item.ownerName ? "img" : undefined}
            aria-label={item.ownerName ? `Captured by ${item.ownerName}` : undefined}
            aria-hidden={item.ownerName ? undefined : true}
            display="grid"
            sx={{
              width: 32,
              height: 32,
              flex: "0 0 32px",
              placeItems: "center",
              borderRadius: "50%",
              backgroundColor: "rgba(255,255,255,0.12)",
              color: visionColors.white,
              fontSize: "0.75rem",
              fontWeight: 600
            }}
          >
            {item.ownerInitial}
          </VuiBox>
        )}
        <VuiBox display="grid" gap={1} minWidth={0} flex={1}>
          <VuiTypography variant="body2" color="white" fontWeight="medium" sx={{ overflowWrap: "anywhere" }}>
            {item.title}
          </VuiTypography>
          {item.detail && (
            <VuiTypography variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>
              {item.detail}
            </VuiTypography>
          )}
        </VuiBox>
        {item.sourceLabel && (
          <VuiBox
            component="span"
            sx={{
              flexShrink: 0,
              border: "1px solid rgba(255,255,255,0.18)",
              borderRadius: 999,
              px: 1,
              py: 1,
              color: visionColors.text,
              fontSize: "0.75rem",
              lineHeight: 1.2
            }}
          >
            {item.sourceLabel}
          </VuiBox>
        )}
      </VuiBox>
      <VuiBox display="flex" flexWrap="wrap" gap={1}>
        {typeof onChooseDestination === "function" && (
          <VuiButton
            type="button"
            variant="text"
            color="white"
            aria-label={`Choose destination for ${item.title}`}
            onClick={() => onChooseDestination(item.id)}
            sx={{ ...TOUCH_TARGET, justifyContent: "flex-start", px: 1, textTransform: "none" }}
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
            sx={{ ...TOUCH_TARGET, textTransform: "none" }}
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
            sx={{ ...TOUCH_TARGET, textTransform: "none" }}
          >
            Clear
          </VuiButton>
        )}
      </VuiBox>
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
  onChooseDestination,
  onFileSuggestion,
  onClearNote,
  onAssignOwner,
  onConfirmAll,
  onUndo
}) {
  const options = Array.isArray(model?.filterOptions) ? model.filterOptions : [];
  const metrics = Array.isArray(model?.metrics) ? model.metrics : [];
  const items = Array.isArray(model?.items) ? model.items : [];
  const manualNote = model?.manualNote || {};
  const openNote = model?.openNote;

  return (
    <VuiBox
      component="section"
      aria-label="Inbox workspace"
      minWidth={0}
      display="grid"
      gap={2}
      gridTemplateColumns={{ xs: "minmax(0, 1fr)", lg: "minmax(0, 1.6fr) minmax(16rem, 0.8fr)" }}
    >
      <VuiBox component="header" gridColumn="1 / -1" display="flex" alignItems="center" minWidth={0}>
        <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">Inbox</VuiTypography>
      </VuiBox>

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
                onClick={() => onAssignOwner(openNote.id)}
                sx={{ ...TOUCH_TARGET, justifySelf: "start" }}
              >
                Change owner
              </VuiButton>
            )}
          </VuiBox>
        </Surface>
      )}

      <VuiBox display="grid" gap={2} minWidth={0}>
        <Surface id="inbox-items-title" title="Inbox entries">
          <InboxFilter options={options} activeFilter={model?.activeFilter} onFilterChange={onFilterChange} />
          {items.length ? (
            <VuiBox component="ul" aria-label="Inbox entries" display="grid" gap={2} sx={LIST_STYLE}>
              {items.map(item => <InboxItem key={item.id} item={item} onChooseDestination={onChooseDestination} onFileSuggestion={onFileSuggestion} onClearNote={onClearNote} />)}
            </VuiBox>
          ) : model?.emptyState ? (
            <VuiBox role="status" display="grid" gap={1}>
              <VuiTypography variant="body2" color="white" fontWeight="medium">{model.emptyState.title}</VuiTypography>
              <VuiTypography variant="body2" color="text">{model.emptyState.description}</VuiTypography>
            </VuiBox>
          ) : null}
        </Surface>
        {model?.canConfirmAll && typeof onConfirmAll === "function" && (
          <VuiButton type="button" variant="contained" color="primary" onClick={onConfirmAll} sx={{ ...TOUCH_TARGET, justifySelf: "center" }}>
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
            {typeof onUndo === "function" && (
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
    </VuiBox>
  );
}
