import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Card, CardContent, Chip, List, ListItem, Typography } from "@mui/material";
import { Button, TextField } from "../components/Controls.jsx";
import { UiAlert } from "../components/Overlays.jsx";
import { EmptyState } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import AppIcon from "../AppIcon.jsx";
import "./today.css";

// S1: Search vola D.hledej, tedy jediny strojovy vyhledavaci kontrakt.
// Rozsah zuzuje uz vracené výsledky, nepřidává žádná nová data. Prázdný
// dotaz je záměrně prázdný stav s akcí Clear, ne chyba.

const PAGE_SIZE = 30;
const BASE_GROUPS = ["Jobs", "Capture"];

// Brána hit naměřila u klikacích Chipů 31x24, 45x24 a 64x24 bodů.
// MUI size="small" kreslí 24 bodů, cíl zvedáme na 28, popisky a akce zůstávají.
// D79: tuto hodnotu neměníme, 28 je podpis brány apple-gate-hit.cjs:75.
const VYSKA_CILU = { minHeight: 28 };

/* D79: jedna vrstva tokenu pro celou obrazovku. Sedí na koreni .s1-search,
 * takze sdileny today.css (Today, Capture, Inbox, Library) zustava netknut.
 * Vsechny barvy, rozestupy, radia, typografie i fokus cteny z --apa-*
 * (tokens.css), tedy reaguji na prefers-color-scheme, prefers-contrast a
 * prefers-reduced-transparency bez JS prepisu theme. Zadny contained button,
 * apple-gate-prominence.cjs:157-158 drzi pro hledani 0 prominentnich ploch.
 *
 * Vady pred přestavbou (U1): pole melo cizi MUI outline misto tokenoveho
 * podkladu a fokusu; Chipy nemely vyberovy tvar ani token barvu; seznam i
 * prazdne stav cly z legacy --neu-/--mat-/--lg- slovniku; typografie nemela
 * spolecnou zebriku a na telefonu chybela vlastni vetev. */
const DESIGN = {
  fontFamily: "var(--apa-font-family)",
  color: "var(--apa-text)",

  // Hlavicka: jeden rád, nadpis nese 34 px (token hero = MUI h4), eyebrow
  // je 11 px (token xs) a popis 15 px (token md). Mezi texty a linkou je 24 px.
  "& .s1-header": {
    alignItems: "flex-start",
    paddingBottom: "var(--apa-s3)",
    borderBottom: "1px solid var(--apa-separator)",
  },
  "& .s1-eyebrow": {
    marginBottom: "var(--apa-s1)",
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .s1-title": {
    color: "var(--apa-text)",
    fontSize: "var(--apa-font-size-hero)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .s1-intro": {
    marginTop: "var(--apa-s1)",
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
  },

  // Karty jsou obsahova vrstva: zadne sklo (apple-hig materials.md), jedna
  // hrana --apa-separator a podklad --apa-surface. MUI Card variant outlined
  // mel vlastni border z palety, ktery v Noci zustal svetly.
  "& .s1-section": {
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface)",
    padding: "var(--apa-s3)",
  },
  "& .s1-section-head .MuiTypography-h5": {
    color: "var(--apa-text)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },

  // Rozsahy: kapsle s hranou, vyber nese vypln, tvar i vahu, ne jen barvu
  // (HIG color.md: "Avoid relying solely on color"). aria-checked zustava
  // pro ctecku; minHeight 28 z VYSKA_CILU zustava pro branu hit.
  '& [data-akce="rozsah"]': {
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-capsule)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-medium)",
    padding: "0 var(--apa-s2)",
    "&:hover": {
      backgroundColor: "var(--apa-action-hover)",
      color: "var(--apa-text)",
    },
    '&[aria-checked="true"]': {
      borderColor: "var(--apa-text)",
      backgroundColor: "var(--apa-action-selected)",
      color: "var(--apa-text)",
      fontWeight: "var(--apa-weight-semibold)",
    },
  },

  // Pole: MUI outlined internals prepsane na --apa-* tokeny. Vypnuty je jen
  // cizi odstin palety; label, placeholder, data-pole a aria-describedby
  // zustavaji. Fokusovy kruh pouziva --apa-focus a --apa-focus-width.
  "& [role='search']": {
    alignItems: "center",
    gap: "var(--apa-s1)",
  },
  "& .s1-search-mark": {
    color: "var(--apa-text-tertiary)",
  },
  "& .s1-field": {
    "& .MuiOutlinedInput-root": {
      borderRadius: "var(--apa-radius-control)",
      backgroundColor: "var(--apa-surface-2)",
      "& fieldset": { borderColor: "var(--apa-separator)" },
      "&:hover fieldset": { borderColor: "var(--apa-text-tertiary)" },
      "&.Mui-focused fieldset": {
        borderColor: "var(--apa-focus)",
        borderWidth: "var(--apa-focus-width)",
      },
    },
    "& .MuiInputLabel-root": {
      color: "var(--apa-text-secondary)",
      fontSize: "var(--apa-font-size-md)",
    },
    "& .MuiInputLabel-root.Mui-focused": { color: "var(--apa-text)" },
    "& .MuiInputBase-input": {
      color: "var(--apa-text)",
      fontSize: "var(--apa-font-size-md)",
      lineHeight: "var(--apa-line-base)",
    },
    "& .MuiInputBase-input::placeholder": {
      color: "var(--apa-text-tertiary)",
      opacity: 1,
    },
  },
  "& .s1-status": {
    marginTop: "var(--apa-s1)",
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },

  // Vysledky: skupina ma 40 px odstup, radek 44 px dotyk (apple buttons.md),
  // cena a popis cte tokeny, hover dava zpetnou vazbu pres --apa-action-hover.
  "& .s1-group": { marginBottom: "var(--apa-s4)" },
  "& .s1-group-head": {
    gap: "var(--apa-s1)",
    marginBottom: "var(--apa-s2)",
  },
  "& .s1-group-head .MuiTypography-subtitle1": {
    color: "var(--apa-text)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .s1-group-head .MuiChip-root": {
    borderRadius: "var(--apa-radius-capsule)",
    backgroundColor: "var(--apa-surface)",
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-xs)",
  },
  "& .s1-list .s1-row": {
    minHeight: "var(--apa-touch)",
    padding: "var(--apa-s2) 0",
    borderBottom: "1px solid var(--apa-separator)",
    "&:hover": { backgroundColor: "var(--apa-action-hover)" },
  },
  "& .s1-row-main strong": {
    color: "var(--apa-text)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .s1-row-sub": {
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },
  "& .s1-row .MuiTypography-caption": {
    color: "var(--apa-text-tertiary)",
    fontSize: "var(--apa-font-size-xs)",
  },
  '& [data-capture-search-result]': {
    justifyContent: "flex-start",
    color: "var(--apa-text)",
    textAlign: "left",
    textTransform: "none",
    "&:hover": { backgroundColor: "var(--apa-action-hover)" },
  },

  // Prazdne stavy: sdileny EmptyState (audit 196 G1) dostava token hranu a
  // podklad misto legacy --mat-/--neu- hodnot. Titulek "Nothing here yet"
  // a absence akce u promptu zustavaji (prazdno.cjs:100 a :255). Barva
  // outlined akce z data.css:368-373 se neprepisuje.
  "& .pap-data-empty": {
    border: "1px dashed var(--apa-separator)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface)",
    color: "var(--apa-text-secondary)",
    padding: "var(--apa-s4) var(--apa-s3)",
  },
  "& .pap-data-empty__title": {
    color: "var(--apa-text)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .pap-data-empty__detail": {
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },

  // Pravy sloupec a tlacitka: 44 px cil zustava, bez contained (prominence 0).
  "& .s1-rail .s1-section": { padding: "var(--apa-s2)" },
  "& .s1-rail .MuiTypography-h6": {
    color: "var(--apa-text)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .s1-rail .s1-row": {
    color: "var(--apa-text-secondary)",
    fontSize: "var(--apa-font-size-sm)",
  },
  "& .s1-rail .s1-row strong": {
    color: "var(--apa-text)",
    fontVariantNumeric: "tabular-nums",
  },
  "& .s1-hit": { minHeight: "var(--apa-touch)" },

  // Fokus: token kruh misto currentColor ze sdileneho today.css:185-188.
  "& :focus-visible": {
    outline: "var(--apa-focus-width) solid var(--apa-focus)",
    outlineOffset: "var(--apa-focus-offset)",
  },

  // Telefon 402: jedny sloupec, mensi padding a nadpis, vsechny akce dostupne.
  "@media (max-width: 599.95px)": {
    "&": { padding: "var(--apa-s2)" },
    "& .s1-header": {
      flexDirection: "column",
      alignItems: "stretch",
      gap: "var(--apa-s2)",
    },
    "& .s1-title": { fontSize: "var(--apa-font-size-xl)" },
    "& .s1-intro": { fontSize: "var(--apa-font-size-sm)" },
    "& .s1-section": { padding: "var(--apa-s2)" },
    "& .s1-rail .s1-section": { padding: "var(--apa-s2)" },
    "& .s1-field": { width: "100%" },
  },

  // Pohyb: autoritativni vetev zustava v today.css:256-263, tady jen
  // zrcadlime tokenovou hodnotu na potomky; zadna zmena geometrie.
  "@media (prefers-reduced-motion: reduce)": {
    "& *": {
      transitionDuration: "var(--apa-duration-fast)",
      animationDuration: "var(--apa-duration-fast)",
    },
  },
};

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
  const scopeOptions = [...new Set([...BASE_GROUPS, ...results.map((item) => item.skupina)])];
  // První položka je "All" s prázdným kódem, proto ji řadíme před skupiny.
  // Roving tabindex potřebuje stabilní pořadí i bez výsledku (audit 195 G8).
  const rozsahy = ["", ...scopeOptions];
  const aktivniRozsah = rozsahy.includes(scope) ? scope : "";
  // F1: filtr i aria-checked čtou aktivniRozsah místo surového scope. Když se
  // dotaz vymaže, může skupina vypadnout z rozsahu (hledej("") vrací [],
  // data.js:2964); pak nesmí zůstat neviditelný filtr ani rádio bez zaškrtnutí.
  const scoped = aktivniRozsah ? results.filter((item) => item.skupina === aktivniRozsah) : results;
  const visible = scoped.slice(0, limit);
  const groups = visible.reduce((out, item) => {
    const group = out.get(item.skupina) || [];
    group.push(item);
    out.set(item.skupina, group);
    return out;
  }, new Map());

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
    <Box component="main" className="s1-workspace s1-search" data-view="hledani" data-p="hledani" sx={DESIGN}>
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
                <Chip size="small" label="All" role="radio" aria-checked={!aktivniRozsah}
                  sx={VYSKA_CILU} tabIndex={aktivniRozsah === "" ? 0 : -1}
                  ref={(prvek) => nastavRefRozsahu("", prvek)}
                  data-akce="rozsah" data-skupina="" onClick={() => setScope("")} />
                {scopeOptions.map((group) => (
                  <Chip key={group} size="small" label={group} role="radio"
                    aria-checked={aktivniRozsah === group} data-akce="rozsah" data-skupina={group}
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
                      // F1: prázdný dotaz vrací [] (data.js:2964); zrušit i scope,
                      // aby nezbyl neviditelný filtr po mazání klávesou, ne tlačítkem.
                      if (!value) setScope("");
                    }
                  }}
                  onCompositionStart={() => { composition.current = true; setComposing(true); }}
                  onCompositionEnd={(event) => {
                    composition.current = false;
                    setComposing(false);
                    setQuery(event.target.value);
                    setCommittedQuery(event.target.value);
                    if (!event.target.value) setScope("");
                  }}
                  onKeyDown={handleKeyDown}
                  inputProps={{
                    "data-capture-search-input": true,
                    "data-pole": "dotaz",
                    "aria-describedby": "s1-search-status",
                  }}
                />
                {/* Tlačítko zůstává v DOM vždy (ux-states-test.js:577): skryté,
                    když je dotaz prázdný, aby existovalo jediné pojmenované clear
                    control. Inline display mění jen viditelnost, geometrii aktivního
                    tlačítka ani barvy nechává beze změny. */}
                <Button className="s1-hit" size="small" variant="text" data-capture-clear-search
                  aria-label="Clear search" data-akce="dotazVypni" onClick={clear}
                  style={{ display: query ? undefined : "none" }}>Clear</Button>
              </div>

              <UiAlert urgency="status" severity="info" className="s1-status" id="s1-search-status">
                {composing
                  ? "Composing search terms."
                  : !committedQuery.trim()
                    ? "Search starts as you type. Press Escape to clear and keep focus here."
                    : scoped.length
                      ? `${scoped.length} ${scoped.length === 1 ? "result" : "results"}${visible.length < scoped.length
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
                  data-skupina="Capture" onClick={() => navigate("zapis")}>Capture</Button>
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
