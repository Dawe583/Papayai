import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Card, CardContent, Chip, List, ListItem, Typography } from "@mui/material";
import { Button, TextField } from "../components/Controls.jsx";
import { UiAlert } from "../components/Overlays.jsx";
import { EmptyState } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import AppIcon from "../AppIcon.jsx";
import "./today.css";

// S1: Search vola D.hledej, tedy jediny strojovy vyhledavaci kontrakt.
// Rozsah zuzuje uz vrácené výsledky, nepřidává žádná nová data. Prázdný
// dotaz je záměrně prázdný stav s akcí Clear, ne chyba.

const PAGE_SIZE = 30;
const BASE_GROUPS = ["Jobs", "Capture"];

// Brána hit naměřila u klikacích Chipů 31x24, 45x24 a 64x24 bodů.
// MUI size="small" kreslí 24 bodů, cíl zvedáme na 28, popisky a akce zůstávají.
const VYSKA_CILU = { minHeight: 28 };

function data() {
  const D = window.Etalon?.data || window.Etalon?.D;
  if (!D) throw new Error("Papayai data contract is unavailable");
  return D;
}

function navigate(route, id) {
  window.Etalon?.app?.jdi(route, id || undefined);
}

export function SearchWorkspace() {
  const [version, setVersion] = useState(0);
  const [query, setQuery] = useState("");
  const [committedQuery, setCommittedQuery] = useState("");
  const [scope, setScope] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [composing, setComposing] = useState(false);
  const composition = useRef(false);
  const input = useRef(null);
  const scopeRefs = useRef(new Map());

  useEffect(() => subscribeDataChanged(() => setVersion((current) => current + 1)), []);
  useEffect(() => { input.current?.focus(); }, []);
  useEffect(() => { setLimit(PAGE_SIZE); }, [committedQuery, scope]);

  const results = useMemo(() => data().hledej(committedQuery), [committedQuery, version]);
  const scoped = scope ? results.filter((item) => item.skupina === scope) : results;
  const visible = scoped.slice(0, limit);
  const groups = visible.reduce((out, item) => {
    const group = out.get(item.skupina) || [];
    group.push(item);
    out.set(item.skupina, group);
    return out;
  }, new Map());
  const scopeOptions = [...new Set([...BASE_GROUPS, ...results.map((item) => item.skupina)])];
  // První položka je "All" s prázdným kódem, proto ji řadíme před skupiny.
  // Roving tabindex potřebuje stabilní pořadí i bez výsledku (audit 195 G8).
  const rozsahy = ["", ...scopeOptions];
  const aktivniRozsah = rozsahy.includes(scope) ? scope : "";

  const clear = () => {
    setQuery("");
    setCommittedQuery("");
    setScope("");
    setLimit(PAGE_SIZE);
    input.current?.focus();
  };

  const nastavRefRozsahu = (group, prvek) => {
    if (prvek) scopeRefs.current.set(group, prvek);
    else scopeRefs.current.delete(group);
  };

  // Radiogroup podle APG: jediná zastávka Tab, výběr posouvají šipky, Home a
  // End. Bez toho je každý Chip samostatná zastávka a role="radio" ztrácí
  // význam (audit 195 G8, apple-gate-role.cjs:37). Roving tabindex to sjednává.
  const handleScopeKeyDown = (event) => {
    const krok = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!krok && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const index = rozsahy.indexOf(aktivniRozsah);
    const novyIndex = event.key === "Home" ? 0
      : event.key === "End" ? rozsahy.length - 1
        : (index + krok + rozsahy.length) % rozsahy.length;
    const dalsi = rozsahy[novyIndex];
    setScope(dalsi);
    scopeRefs.current.get(dalsi)?.focus();
  };

  const handleKeyDown = (event) => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    if (composition.current) return;
    event.preventDefault();
    clear();
  };

  const corpus = data().db;
  const corpusRows = [
    ["Jobs", (corpus.zakazky || []).length],
    ["Clients", (corpus.klienti || []).length],
    ["Capture", (corpus.zapisy || []).length],
    ["Proposals", (corpus.nabidky || []).length],
  ];

  return (
    <Box component="main" className="s1-workspace s1-search" data-view="hledani" data-p="hledani">
      <header className="s1-header">
        <div className="s1-header-copy">
          <Typography className="s1-eyebrow" variant="caption" color="text.secondary">
            Across the work
          </Typography>
          <Typography className="s1-title" variant="h4" component="h1">Search</Typography>
          <Typography className="s1-intro s1-measure" variant="body2" color="text.secondary">
            Find a fact across the records you already keep here.
          </Typography>
        </div>
        <div className="s1-actions">
          <Button className="s1-hit" variant="secondary" onClick={() => navigate("hromadka")}>
            Open Inbox
          </Button>
        </div>
      </header>

      <div className="s1-columns">
        <div className="s1-main">
          <Card variant="outlined" className="s1-section">
            <CardContent>
              <div className="s1-section-head">
                <Typography variant="h5" component="h2">Find a record</Typography>
              </div>
              <div className="s1-actions" data-p="hledaniRozsah" role="radiogroup"
                aria-label="Search scope" onKeyDown={handleScopeKeyDown}>
                <Chip size="small" label="All" role="radio" aria-checked={!scope}
                  sx={VYSKA_CILU} tabIndex={aktivniRozsah === "" ? 0 : -1}
                  ref={(prvek) => nastavRefRozsahu("", prvek)}
                  data-akce="rozsah" data-skupina="" onClick={() => setScope("")} />
                {scopeOptions.map((group) => (
                  <Chip key={group} size="small" label={group} role="radio"
                    aria-checked={scope === group} data-akce="rozsah" data-skupina={group}
                    sx={VYSKA_CILU} tabIndex={group === aktivniRozsah ? 0 : -1}
                    ref={(prvek) => nastavRefRozsahu(group, prvek)}
                    onClick={() => setScope(group)} />
                ))}
              </div>

              {/* Audit 182 G3 a apple-liquid-glass.md:161: ascii znak nahrazuje
                  systémová ikona. aria-hidden zůstává, aby si čtečka nepřečetla
                  dekoraci; barva z --apa-text-tertiary drží 5,07:1 v Dni a
                  8,16:1 v Noci (tokens.css:59,90). */}
              <div className="s1-actions" role="search" aria-label="Search records">
                <span className="s1-search-mark" aria-hidden="true">
                  <AppIcon name="search" size="xs" barva="var(--apa-text-tertiary)" />
                </span>
                <TextField
                  className="s1-field"
                  inputRef={input}
                  label="Search"
                  placeholder="Try a client, invoice number, promise, or phrase"
                  value={query}
                  onChange={(event) => {
                    const value = event.target.value;
                    setQuery(value);
                    if (!composition.current) {
                      setCommittedQuery(value);
                      setLimit(PAGE_SIZE);
                    }
                  }}
                  onCompositionStart={() => { composition.current = true; setComposing(true); }}
                  onCompositionEnd={(event) => {
                    composition.current = false;
                    setComposing(false);
                    setQuery(event.target.value);
                    setCommittedQuery(event.target.value);
                  }}
                  onKeyDown={handleKeyDown}
                  inputProps={{
                    "data-capture-search-input": true,
                    "data-pole": "dotaz",
                    "aria-describedby": "s1-search-status",
                  }}
                />
                {query && (
                  <Button className="s1-hit" size="small" variant="text" data-capture-clear-search
                    data-akce="dotazVypni" onClick={clear}>Clear</Button>
                )}
              </div>

              <UiAlert urgency="status" severity="info" className="s1-status" id="s1-search-status">
                {composing
                  ? "Composing search terms."
                  : !committedQuery.trim()
                    ? "Search starts as you type. Press Escape to clear and keep focus here."
                    : scoped.length
                      ? `${scoped.length} results${visible.length < scoped.length
                        ? `, showing ${visible.length}` : ""}.`
                      : `No matches for ${committedQuery.trim()}. Try a shorter phrase.`}
              </UiAlert>

              <div data-p="nalezy" data-capture-search-results>
                {/* Oba prázdné stavy používají sdílený symbol (audit 196 G1).
                    Výchozí titulek "Nothing here yet" a absence akce u promptu
                    jsou smlouva prazdno.cjs:100 a :255, neměníme je. */}
                {groups.size > 0 ? (
                  [...groups.entries()].map(([group, items]) => (
                    <section key={group} className="s1-group"
                      aria-label={`${group}, ${items.length} ${items.length === 1 ? "result" : "results"}`}>
                      {/* Název sekce nese i počet, aby čtečka nečetla osamělé číslo
                          z Chips bez souvislosti (audit 195 G8). */}
                      <div className="s1-group-head">
                        <Typography variant="subtitle1" component="h3">{group}</Typography>
                        <Chip size="small" label={String(items.length)} />
                      </div>
                      <List className="s1-list">
                        {items.map((item, index) => (
                          <ListItem disableGutters className="s1-row" key={`${item.kam}-${item.id}-${index}`}>
                            <div className="s1-row-main">
                              <Button className="s1-hit" size="small" variant="text"
                                data-capture-search-result={item.id} data-akce="skoc"
                                data-kam={item.kam}
                                onClick={() => navigate(item.kam, item.id)}>
                                <strong>{item.nadpis || "Untitled record"}</strong>
                              </Button>
                              <Typography className="s1-row-sub" variant="body2" color="text.secondary">
                                {item.pod || group}
                              </Typography>
                              {item.strana && (
                                <Typography variant="caption" color="text.secondary">
                                  {item.strana}
                                </Typography>
                              )}
                            </div>
                          </ListItem>
                        ))}
                      </List>
                    </section>
                  ))
                ) : committedQuery.trim() ? (
                  <div data-p="hledaniPrazdno">
                    {/* Ikona z sdílené EmptyState (audit 196 G1). Akce musí být
                        outlined: prazdno.cjs:268 měří kontrast a data.css:368-372
                        ošetřuje jen .MuiButton-outlined, text varianta by v Noci
                        propadla pod 4,5:1. */}
                    <EmptyState
                      title="No record found"
                      detail="Nothing in the current data matches this phrase. Shorten it or try a job number."
                      icon="search"
                      action={<Button className="s1-hit" variant="secondary" data-capture-no-results-clear
                        onClick={clear}>Clear the search</Button>}
                      {...{ "data-capture-no-results": true }}
                    />
                  </div>
                ) : (
                  <EmptyState {...{ "data-capture-search-prompt": true }}
                    icon="search"
                    detail="One search covers the business records already in this account." />
                )}
              </div>

              {scoped.length > visible.length && (
                <Button className="s1-hit" variant="secondary" size="small"
                  data-capture-search-more
                  onClick={() => setLimit((current) => current + PAGE_SIZE)}>
                  Show more results
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="s1-rail">
          <Card variant="outlined" className="s1-section" data-p="rozcestnik">
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>Shortcuts</Typography>
              <div className="s1-actions">
                <Button className="s1-hit" size="small" variant="text" data-akce="skoc"
                  data-skupina="Jobs" onClick={() => navigate("zakazky")}>Jobs</Button>
                <Button className="s1-hit" size="small" variant="text" data-akce="skoc"
                  data-skupina="Capture" onClick={() => navigate("hromadka")}>Capture</Button>
                <Button className="s1-hit" size="small" variant="text"
                  onClick={() => navigate("knihovna")}>Library</Button>
              </div>
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="hledaniKorpus" data-pole="korpus">
            <CardContent>
              <Typography variant="h6" component="h2" gutterBottom>Records in this account</Typography>
              <List className="s1-list">
                {corpusRows.map(([label, count]) => (
                  <ListItem disableGutters className="s1-row" key={label}>
                    <span>{label}</span><strong>{count}</strong>
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>

          <Card variant="outlined" className="s1-section" data-p="prikazy" hidden>
            <CardContent>
              <Typography variant="h6" component="h2">Commands</Typography>
            </CardContent>
          </Card>
        </aside>
      </div>
    </Box>
  );
}

export default SearchWorkspace;
