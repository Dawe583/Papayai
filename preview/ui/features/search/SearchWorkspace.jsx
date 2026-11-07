import React, { useRef } from "react";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VisionCard from "../../components/VisionCard";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";

const SEARCH_ICON = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.2" /><path d="m15.7 15.7 4.3 4.3" /></svg>;
const CLEAR_ICON = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12" /></svg>;

function Surface({ id, title, children, heading = "h2" }) {
  return (
    <VisionCard component="section" aria-labelledby={`${id}-title`} borderRadius="xl" shadow="md" p={{ xs: 2, sm: 3 }} minWidth={0} id={id}>
      <VuiTypography id={`${id}-title`} component={heading} variant="button" color="white" fontWeight="bold" display="block" mb={2}>
        {title}
      </VuiTypography>
      {children}
    </VisionCard>
  );
}

function ResultGroup({ group, index, onNavigate }) {
  const results = Array.isArray(group.results) ? group.results : [];
  const count = Number.isFinite(group.count) ? group.count : results.length;
  const remaining = Math.max(0, count - results.length);

  return (
    <Surface id={`search-group-${index}`} title={group.name} heading="h3">
      <VuiBox component="ul" aria-label={`${group.name} results`} display="grid" gap={1} sx={{ listStyle: "none", p: 0, m: 0 }}>
        {results.map(result => (
          <VuiBox component="li" key={result.id} minWidth={0}>
            <VuiButton
              type="button"
              variant="text"
              color="white"
              disabled={Boolean(result.disabled)}
              aria-label={result.disabled ? `Unavailable in this build: ${result.title}` : `Open ${result.title}`}
              onClick={() => { if (!result.disabled) onNavigate?.(result.route, result.id); }}
              sx={{
                width: "100%",
                minWidth: 0,
                minHeight: 52,
                justifyContent: "flex-start",
                px: 1,
                textAlign: "left",
                textTransform: "none",
                borderRadius: 2,
                "&:hover": { backgroundColor: "rgba(255, 255, 255, 0.06)" }
              }}
            >
              <VuiBox display="flex" alignItems="center" justifyContent="space-between" gap={2} width="100%" minWidth={0}>
                <VuiBox display="grid" gap={1} minWidth={0}>
                  <VuiTypography component="span" variant="body2" color="white" fontWeight="medium" sx={{ overflowWrap: "anywhere" }}>
                    {result.title}
                  </VuiTypography>
                  {result.detail && (
                    <VuiTypography component="span" variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>
                      {result.detail}
                    </VuiTypography>
                  )}
                </VuiBox>
                {result.valueText && (
                  <VuiTypography component="span" variant="caption" color="white" sx={{ flexShrink: 0, textAlign: "right", overflowWrap: "anywhere" }}>
                    {result.valueText}
                  </VuiTypography>
                )}
              </VuiBox>
            </VuiButton>
            {result.disabledText && <VuiTypography role="status" variant="caption" color="text" display="block" px={1} pb={1}>{result.disabledText}</VuiTypography>}
          </VuiBox>
        ))}
      </VuiBox>
      {remaining > 0 && <VuiTypography role="status" variant="caption" color="text" display="block" mt={1}>{remaining} more {remaining === 1 ? "hit" : "hits"}. Narrow the query.</VuiTypography>}
    </Surface>
  );
}

export default function SearchWorkspace({ model, onQueryChange, onScopeChange, onNavigate, onRunCommand }) {
  const queryInput = useRef(null);
  const scopeButtons = useRef([]);
  const query = typeof model?.query === "string" ? model.query : "";
  const scope = typeof model?.scope === "string" ? model.scope : "";
  const commands = Array.isArray(model?.commands) ? model.commands : [];
  const scopeOptions = Array.isArray(model?.scopeOptions) ? model.scopeOptions : [];
  const groups = Array.isArray(model?.groups) ? model.groups : [];
  const collections = Array.isArray(model?.collections) ? model.collections : [];
  const emptyState = model?.emptyState || null;

  function clearSearch() {
    onQueryChange?.("");
    onScopeChange?.("");
    queryInput.current?.focus();
  }

  function jumpToGroup(index) {
    document.getElementById(`search-group-${index}`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  }

  function moveScope(event, index) {
    const direction = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!direction || scopeOptions.length < 2) return;
    event.preventDefault();
    const nextIndex = (index + direction + scopeOptions.length) % scopeOptions.length;
    onScopeChange?.(scopeOptions[nextIndex].value || "");
    scopeButtons.current[nextIndex]?.focus();
  }

  return (
    <VuiBox component="section" aria-label="Search workspace" minWidth={0} display="grid" gap={2} gridTemplateColumns={{ xs: "minmax(0, 1fr)", lg: "minmax(0, 1.6fr) minmax(15rem, 0.8fr)" }}>
      <VuiBox display="grid" alignContent="start" gap={2} minWidth={0}>
        <Surface id="search-panel" title="Search">
          <VuiBox display="flex" alignItems="center" gap={1} minWidth={0}>
            <VuiInput
              inputRef={queryInput}
              type="search"
              value={query}
              onChange={event => onQueryChange?.(event.target.value)}
              onKeyDown={event => {
                if (event.key !== "Escape" || (!query && !scope)) return;
                event.preventDefault();
                clearSearch();
              }}
              inputProps={{
                "aria-label": "Search",
                autoComplete: "off",
                autoCapitalize: "off",
                spellCheck: false,
                inputMode: "search"
              }}
              fullWidth
              sx={{ flex: 1, minWidth: 0, minHeight: 48 }}
            />
            {query.trim() && (
              <VuiButton
                type="button"
                variant="outlined"
                color="white"
                aria-label="Clear search"
                onClick={clearSearch}
                sx={{ minWidth: 44, minHeight: 44, p: 0, flexShrink: 0, borderRadius: "50%" }}
              >
                {CLEAR_ICON}
              </VuiButton>
            )}
          </VuiBox>
        </Surface>

        {commands.length > 0 && (
          <Surface id="search-commands" title="Commands">
            <VuiBox display="grid" gap={1}>
              {commands.map(command => (
                <VuiButton key={command.id} type="button" variant="text" color="white" disabled={Boolean(command.disabled)} onClick={() => onRunCommand?.(command.id)} sx={{ minHeight: 48, justifyContent: "flex-start", textTransform: "none", textAlign: "left" }}>
                  <VuiBox display="grid" gap={1} minWidth={0}>
                    <VuiTypography component="span" variant="body2" color="white" fontWeight="medium" sx={{ overflowWrap: "anywhere" }}>{command.label}</VuiTypography>
                    {command.detail && <VuiTypography component="span" variant="caption" color="text" sx={{ overflowWrap: "anywhere" }}>{command.detail}</VuiTypography>}
                  </VuiBox>
                </VuiButton>
              ))}
            </VuiBox>
          </Surface>
        )}

        {scopeOptions.length > 0 && (
          <VuiBox component="div" role="radiogroup" aria-label="Search scope" display="flex" flexWrap="wrap" gap={1}>
            {scopeOptions.map((option, index) => {
              const value = option.value || "";
              const selected = value === scope;
              return (
                <VuiButton
                  key={value || "all"}
                  ref={element => { scopeButtons.current[index] = element; }}
                  type="button"
                  variant="text"
                  color="white"
                  role="radio"
                  aria-checked={selected}
                  tabIndex={selected || (!scope && index === 0) ? 0 : -1}
                  onKeyDown={event => moveScope(event, index)}
                  onClick={() => onScopeChange?.(selected ? "" : value)}
                  sx={theme => ({
                    minHeight: 44,
                    px: 1,
                    border: "1px solid",
                    borderColor: selected ? theme.palette.primary.main : "rgba(255, 255, 255, 0.2)",
                    borderRadius: 999,
                    backgroundColor: selected ? "rgba(255, 255, 255, 0.08)" : "transparent",
                    color: selected ? theme.palette.white.main : visionColors.text,
                    textTransform: "none",
                    "&:hover": { backgroundColor: "rgba(255, 255, 255, 0.1)" }
                  })}
                >
                  {option.label} {option.count}
                </VuiButton>
              );
            })}
          </VuiBox>
        )}

        <VuiBox component="section" aria-label="Search results" display="grid" gap={2} minWidth={0}>
          {groups.map((group, index) => <ResultGroup key={group.name} group={group} index={index} onNavigate={onNavigate} />)}
          {groups.length === 0 && emptyState && (
            <Surface id="search-empty" title={emptyState.title}>
              <VuiTypography role="status" variant="body2" color="text" mb={2}>{emptyState.description}</VuiTypography>
              {emptyState.actionLabel && emptyState.actionRoute && <VuiButton type="button" variant="contained" color="primary" onClick={() => onNavigate?.(emptyState.actionRoute)} sx={{ minHeight: 44 }}>{emptyState.actionLabel}</VuiButton>}
            </Surface>
          )}
          {!model && <VuiTypography role="status" variant="body2" color="text">Search data is unavailable.</VuiTypography>}
        </VuiBox>
      </VuiBox>

      <VuiBox component="aside" aria-label="Search details" display="grid" alignContent="start" gap={2} minWidth={0}>
        {groups.length > 0 && (
          <Surface id="search-groups" title="Groups">
            <VuiBox component="ul" display="grid" gap={1} sx={{ listStyle: "none", p: 0, m: 0 }}>
              {groups.map((group, index) => (
                <VuiBox component="li" key={group.name}>
                  <VuiButton type="button" variant="text" color="white" onClick={() => jumpToGroup(index)} sx={{ width: "100%", minHeight: 44, justifyContent: "space-between", px: 1, textTransform: "none" }}>
                    <VuiTypography component="span" variant="body2" color="white" sx={{ overflowWrap: "anywhere" }}>{group.name}</VuiTypography>
                    <VuiTypography component="span" variant="caption" color="text" sx={{ flexShrink: 0 }}>{group.count}</VuiTypography>
                  </VuiButton>
                </VuiBox>
              ))}
            </VuiBox>
          </Surface>
        )}

        {collections.length > 0 && (
          <Surface id="search-collections" title="In the data">
            <VuiBox component="ul" display="grid" gap={1} sx={{ listStyle: "none", p: 0, m: 0 }}>
              {collections.map(collection => (
                <VuiBox component="li" key={collection.label} display="flex" justifyContent="space-between" gap={2} minWidth={0}>
                  <VuiTypography variant="body2" color="text" sx={{ overflowWrap: "anywhere" }}>
                    {collection.label}
                  </VuiTypography>
                  <VuiTypography variant="body2" color="white" sx={{ flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
                    {collection.count}
                  </VuiTypography>
                </VuiBox>
              ))}
            </VuiBox>
          </Surface>
        )}

        {model?.coverageText && <Surface id="search-coverage" title="Where it looks"><VuiTypography variant="body2" color="text" sx={{ overflowWrap: "anywhere" }}>{model.coverageText}</VuiTypography></Surface>}
      </VuiBox>
    </VuiBox>
  );
}
