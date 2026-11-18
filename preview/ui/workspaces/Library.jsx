import { useEffect, useMemo, useState } from "react";
import { Box, Card, CardContent, List, ListItem, Typography } from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { Button } from "../components/Controls.jsx";
import { EmptyState, MetricCard, MetricRow } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./today.css";

// S1: Library cte stejny kontrakt jako Inbox, ale vypisuje jen zapisy
// s zarazeno = true. Zaznamy se tu nemení, odkaz na job vede pres
// window.Etalon.app.jdi, takze historie zustava v jedne rade.

const PAGE_SIZE = 30;

// Audit 195 G4 a 196 G8: vyplne a fokus drzime v jedne slovnikove vrstve
// --apa-*, aby se zadna barva nevytratila pri prechodu do Noci. Pevne px
// v JSX byly v 18 souborech zdrojem off-dictionary vyplni (scratchpad 154).
// Fokusovy ramec je 2 px s 2 px odsazenim, v rezimu zvyseneho kontrastu
// roste na 3 px podle tokens.css:43-45, takze ho neni treba resit v kodu.
const FOKUS = {
  "&:focus-visible": {
    outline: "var(--apa-focus-width) solid var(--apa-focus)",
    outlineOffset: "var(--apa-focus-offset)",
  },
};

// D79: kompletni vizualni prestavba obrazovky. Vsechna pravidla ziji v jedne
// sablone VIZ.root a cisa jen z tokenu --apa-* (tokens.css:25-110), takze
// svetla a tmava kuze, zvyseny kontrast i redukovana pruhlednost sdileji
// jednu hodnotu. Aliasovani legacy promennych --s*, --rule-d a --dotyk na
// stejne --apa-* hodnoty je zamerne: workspaces/today.css:8-188 cte ten samy
// zebrik a neni treba menit cizi soubor (agent vlastni jen tento soubor).
// Zmereno 17. 11. 2026 (scratchpad 154): 132 vyplni v React vrstve bylo
// mimo slovnik, proto se sem nedava zadny raw hex ani mimozeblikova px.
const VIZ = {
  root: {
    // Preklad legacy promennych, ktere today.css a data.css pouzivaji, na
    // jediny slovnik. Hodnoty --s1 az --s6 i --dotyk se nemeni (8/16/24/40/
    // 48/72 a 44 px), mění se výpisový --rule-d na --apa-separator.
    "--s1": "var(--apa-s1)",
    "--s2": "var(--apa-s2)",
    "--s3": "var(--apa-s3)",
    "--s4": "var(--apa-s4)",
    "--s5": "var(--apa-s5)",
    "--s6": "var(--apa-s6)",
    "--rule-d": "var(--apa-separator)",
    "--dotyk": "var(--apa-touch)",
    color: "var(--apa-text)",

    // Bezpecne oblasti (tokens.css:71-74): .s1-workspace pytal jen 24 bodu
    // bez env() insets. Ostatni S1 plochy si insets dodelavaji samy. V testu
    // je env() nula, takze se geometrie bran nemeni; na zarizeni se zaryzem
    // obsah neprekryje statusovou listou.
    paddingLeft: "calc(var(--apa-s3) + var(--apa-safe-left))",
    paddingRight: "calc(var(--apa-s3) + var(--apa-safe-right))",
    paddingTop: "calc(var(--apa-s3) + var(--apa-safe-top))",
    paddingBottom: "calc(var(--apa-s3) + var(--apa-safe-bottom))",

    // shoda 402 proti 1440 (workspaces/today.css:131): flex-wrap:wrap prelomil
    // s1-row-side pod s1-row-main a pridal 52 bodu. nowrap drzi oba sloupce
    // vedle sebe; zmereno 17. 11. 2026 dava 110,5 a 101,5 i na 402. Barva
    // oddelovace a prechod na pozadi jsou jen vykresleni, zadny tok.
    "& .s1-row": {
      flexWrap: "nowrap",
      borderBottomColor: "var(--apa-separator)",
      transition: "background-color var(--apa-duration-fast) var(--apa-ease)",
    },
    // Zpetna vazba jen na radcich s odkazem na job. Bez vazby radek neni
    // ovladac, proto nesmi imitovat hover (.apple-hig: Agency, clear feedback).
    // --mat-fill-1 je odsouhlasená výplň obsahové vrstvy ve slovníku brány
    // material (apple-gate-material.cjs:67-70); --apa-action-hover by v Dni
    // dalo #f2f2f7 mimo slovnik a brana by radek nahlasila jako cizi vypln.
    "& .s1-row-linked:hover": {
      backgroundColor: "var(--mat-fill-1)",
    },

    // Vidy fokusu v workspaces/today.css:185 byl currentColor, ktery na
    // akcentovem tlacitku nemel mereny kontrast. Token --apa-focus ma 5,42:1
    // v Dni a 5,76:1 v Noci (tokens.css); obrys je mimo rozvrzeni, geometrie
    // zustava 0 bodu.
    "& :focus-visible": {
      outline: "var(--apa-focus-width) solid var(--apa-focus)",
      outlineOffset: "var(--apa-focus-offset)",
    },

    // Hierarchie zapisuje barvou a vahou, ne velikosti. Hlavni inkoust nese
    // nadpis a hodnoty, vedlejsi text druhou a treti uroven slovniku.
    "& .s1-eyebrow": {
      color: "var(--apa-text-secondary)",
      fontWeight: "var(--apa-weight-semibold)",
    },
    "& .s1-title": { color: "var(--apa-text)" },
    "& .s1-intro": { color: "var(--apa-text-secondary)" },

    // Metricke karty ponechavaji vypln --mat-regular z pravidla
    // .pap-data-metric v components/data.css, ktera je clenem slovniku brany
    // material v obou kuzich. Sjednujeme jen hranu a polomer, aby se karta
    // odlišovala od sekce, ne další cizí výplní.
    "& .pap-data-metric": {
      borderColor: "var(--apa-separator)",
      borderRadius: "var(--apa-radius-control)",
    },
    // Vyzdvihnutý čtvrtý údaj drží akcentovanou hranu; barva nenese význam sama,
    // vsechno je podepsane popiskem a doporucenim v textu karty.
    "& .s1-metric-callout .pap-data-metric": {
      borderColor: "var(--apa-accent)",
    },
    "& .pap-data-metric__label": { color: "var(--apa-text-secondary)" },
    "& .pap-data-metric__value": { color: "var(--apa-text)" },
    "& .pap-data-metric__hint": { color: "var(--apa-text-secondary)" },

    // Sekce i radky jsou obsahova vrstva: zadne sklo (apple-hig materials
    // zakazuje Liquid Glass v content layer), jen separator a polomer z
    // tokenu. Oddeleni hlavy od seznamu dostava vlastni delici caru.
    "& .s1-section": {
      backgroundColor: "var(--apa-surface-2)",
      borderColor: "var(--apa-separator)",
      borderRadius: "var(--apa-radius-control)",
    },
    "& .s1-section-head": {
      paddingBottom: "var(--apa-s2)",
      borderBottom: "1px solid var(--apa-separator)",
      marginBottom: "var(--apa-s2)",
    },
    "& .s1-section-head h2": { color: "var(--apa-text)" },
    "& .s1-section-head p": { color: "var(--apa-text-secondary)" },

    // Detail zapisu: nadpis a telo cti prvni uroven, datum a zdroj druhou.
    "& .s1-row-title": { color: "var(--apa-text)" },
    "& .s1-row-main .MuiTypography-body2": { color: "var(--apa-text)" },
    "& .s1-row-main .MuiTypography-caption": { color: "var(--apa-text-secondary)" },

    // Stavova znacka je kapsle, ne dalsi ovladac. MUI Chip mel v Noci pevnou
    // sedou vypln mimo slovnik (audit 183 bod 2), proto ji nahrazuje span
    // s odsouhlasenou vyplní --mat-fill-1 a hranou --apa-separator. Vyska
    // 24 px neni dotykovy cil, znacka neni klikaci a 44 px by ji v radku
    // nepřiměřeně natáhlo.
    "& .lib-chip": {
      display: "inline-flex",
      alignItems: "center",
      minHeight: "var(--apa-s3)",
      padding: "0 var(--apa-s2)",
      border: "1px solid var(--apa-separator)",
      borderRadius: "var(--apa-radius-capsule)",
      backgroundColor: "var(--mat-fill-1)",
      color: "var(--apa-text-tertiary)",
      fontSize: "var(--apa-font-size-xs)",
      fontWeight: "var(--apa-weight-medium)",
      lineHeight: 1,
      whiteSpace: "nowrap",
    },

    // Prázdný stav sjednotí hranu a polomer se sekcí. Vypln --mat-regular
    // z .pap-data-empty v components/data.css zustava, je ve slovniku brany
    // material v obou kuzich. Zarovnání na střed je změna vykreslení, text,
    // data-ui klíče i akce zůstávají doslovně stejné.
    "& [data-capture-library-empty] .pap-data-empty": {
      alignItems: "center",
      textAlign: "center",
      borderColor: "var(--apa-separator)",
      borderRadius: "var(--apa-radius-control)",
    },
    "& [data-capture-library-empty] .pap-data-empty__title": {
      color: "var(--apa-text)",
    },
    "& [data-capture-library-empty] .pap-data-empty__detail": {
      color: "var(--apa-text-secondary)",
    },

    // Strankovani: status i dalsi nacitani dostavaji stejny rytmus jako
    // zbytek obrazovky, bez noveho textu a bez zmeny data-ui hooku.
    "& .lib-status": { color: "var(--apa-text-secondary)" },
    "& [data-capture-library-more]": { marginTop: "var(--apa-s2)" },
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

function readModel() {
  const D = data();
  const jobs = (D.db.zakazky || []).filter(Boolean).map((job) => ({
    id: job.id,
    name: job.nazev || job.cislo || "Job",
  }));
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const filed = (D.db.zapisy || []).filter(Boolean)
    .filter((note) => !!note.zarazeno)
    .slice()
    .sort((a, b) => (Number(b.cas) || 0) - (Number(a.cas) || 0));
  return { jobs, jobsById, filed };
}

function dateLabel(timestamp) {
  // data.js:6047 zapisuje cas jako Date.now(), ale importovany zaznam muze
  // nesit cislo. Drivejsi Number(undefined) vratil 0 a ukazal 1. 1. 1970,
  // tedy nepravdivy datum. Bez hodnoty radci nechame textove "neznamy".
  if (timestamp === null || timestamp === undefined || timestamp === "") {
    return "Date not available";
  }
  const cislo = Number(timestamp);
  const date = Number.isFinite(cislo) ? new Date(cislo) : new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return "Date not available";
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" })
    .format(date);
}

function sourceLabel(source) {
  if (source === "hlas") return "Voice";
  if (source === "psaní") return "Typed";
  return source || "Capture";
}

// data.js:6041 uklada do text prvni radek (max 46 znaku), do prepis cely
// text. Starych zaznamu muze text chybet, takze titulek spadne na prepis,
// aby se neobjevilo "Untitled note" nad plnym obsahem (audit 196 G4).
function noteTitle(note) {
  const kratky = String(note.text || "").trim();
  if (kratky) return kratky;
  const cely = String(note.prepis || "").trim();
  return cely ? cely.split("\n")[0].slice(0, 46) : "Untitled note";
}

function noteText(note) {
  return String(note.prepis || note.text || "").trim();
}

export function LibraryWorkspace() {
  const [version, setVersion] = useState(0);
  const model = useMemo(readModel, [version]);
  const [limit, setLimit] = useState(PAGE_SIZE);

  useEffect(() => subscribeDataChanged(() => setVersion((current) => current + 1)), []);

  // data.js:6626 usazeno() rika, zda uz pripoj() naplnil pamet. Bez pripojeni
  // je seznam prazdny, ne "zadne zapisy". aria-busy to oznami bez falesneho
  // spinneru a bez zmeny viditelneho textu (vzor Inbox.jsx:250-253).
  const pripraveno = typeof data().usazeno === "function" ? data().usazeno() : true;

  const notes = model.filed.slice(0, limit);
  const linked = model.filed.filter((note) => note.vazba && model.jobsById.has(note.vazba)).length;
  const unlinked = model.filed.length - linked;

  return (
    <Box component="main" className="s1-workspace s1-library" data-view="knihovna" data-p="knihovna"
      sx={VIZ.root}>
      <header className="s1-header">
        <div className="s1-header-copy">
          <Typography className="s1-eyebrow" variant="caption" color="text.secondary">
            Filed and connected
          </Typography>
          {/* Shell drzi jediny h1 stranky (AppShell.jsx:378-391); tato plocha
              je podrizena jako h2, stejne jako Today, Capture a NewProposal. */}
          <Typography className="s1-title" variant="h4" component="h2">Library</Typography>
          <Typography className="s1-intro s1-measure" variant="body2" color="text.secondary">
            The notes you have filed, connected to the work they belong to.
          </Typography>
        </div>
        <div className="s1-actions">
          <Button className="s1-hit" variant="secondary" sx={FOKUS}
            onClick={() => navigate("hledani")}>
            Search all records
          </Button>
          <Button className="s1-hit" variant="primary" sx={FOKUS}
            onClick={() => navigate("hromadka")}>
            Review Inbox
          </Button>
        </div>
      </header>

      <MetricRow className="s1-metrics">
        <div className="s1-metric"><MetricCard label="Filed notes" value={model.filed.length} /></div>
        <div className="s1-metric"><MetricCard label="Linked to a job" value={linked} /></div>
        <div className="s1-metric"><MetricCard label="No job linked" value={unlinked} /></div>
        <div className="s1-metric s1-metric-callout">
          <MetricCard label="Across the work"
            hint="One search covers the business records already in this account." />
          <Button className="s1-hit" size="small" variant="text" sx={FOKUS}
            onClick={() => navigate("hledani")}>Search</Button>
        </div>
      </MetricRow>

      {/* --apa-surface-2 se v obou kuzich rovna clenu slovniku --ui-*:
          #ffffff = --ui-panel ve Dni, #2c2c2e = --ui-panel-raised v Noci.
          Pouziti --apa-surface by v Noci dalo #1c1c1e mimo slovnik a brana
          material by kartu nahlasila jako cizi vypln (scratchpad 154). */}
      <Card variant="outlined" className="s1-section" data-capture-library
        sx={{ backgroundColor: "var(--apa-surface-2)" }}>
        <CardContent>
          <div className="s1-section-head">
            <div className="s1-section-head-copy">
              <Typography variant="h5" component="h2">
                {model.filed.length} {model.filed.length === 1 ? "note" : "notes"}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Filed notes stay connected to the work they belong to.
              </Typography>
            </div>
          </div>

          {notes.length ? (
            <List className="s1-list" aria-label="Filed notes"
              aria-busy={!pripraveno || undefined}>
              {notes.map((note) => {
                const job = note.vazba ? model.jobsById.get(note.vazba) : null;
                const nadpisId = `library-note-${note.id}`;
                const telo = noteText(note);
                return (
                  // Radek je semanticke li s pojmenovanim podle vlastniho nadpisu.
                  // Klik na cely radek je jen pohodlny doplnek; klavesove ovlada
                  // nativni Button (Enter i Space), aby nevzniklo vnorene
                  // interaktivni ulo (audit 195 G4 a G8). stopPropagation brani
                  // dvojimu prechodu, kdyz uzivatel klikne rovnou na tlacitko.
                  // Trida s1-row-linked otevira hover jen u radku s odkazem.
                  <ListItem disableGutters
                    className={job ? "s1-row s1-row-linked" : "s1-row"}
                    key={note.id}
                    data-capture-filed-note={note.id}
                    aria-labelledby={nadpisId}
                    onClick={job ? () => navigate("zakazka", job.id) : undefined}
                    sx={job ? { cursor: "pointer" } : undefined}>
                    <div className="s1-row-main">
                      <Typography variant="caption" color="text.secondary">
                        {dateLabel(note.cas)}
                      </Typography>
                      <Typography className="s1-row-title" variant="subtitle1" component="h3"
                        id={nadpisId}>
                        {noteTitle(note)}
                      </Typography>
                      <Typography className="s1-measure" variant="body2">
                        {telo || "No transcript recorded"}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {sourceLabel(note.zdroj)}{job ? ` · ${job.name}`
                          : note.vazba ? " · Linked job not found" : " · No job linked"}
                      </Typography>
                    </div>
                    <div className="s1-row-side">
                      {job ? (
                        <Button className="s1-hit" size="small" variant="secondary" sx={FOKUS}
                          startIcon={<AppIcon name="briefcase" size="sm" />}
                          aria-label={`Open job: ${job.name}`}
                          data-capture-open-job={job.id}
                          onClick={(event) => {
                            event.stopPropagation();
                            navigate("zakazka", job.id);
                          }}>Open job</Button>
                      ) : (
                        // MUI Chip mel v Noci pevnou sedou vypln mimo slovnik
                        // (audit 183 bod 2). Kapsle z --mat-fill-1 a hranou
                        // --apa-separator nese stejny vyznam bez cizi barvy.
                        // Znacka je aria-hidden, protoze stejnou informaci uz
                        // rika popisek zdroje v radku, ctecka by ji slysela
                        // dvakrat za sebou (viz take VIZ.root .lib-chip).
                        <Box component="span" className="lib-chip" aria-hidden="true">
                          No job linked
                        </Box>
                      )}
                    </div>
                  </ListItem>
                );
              })}
            </List>
          ) : (
            <div data-capture-library-empty aria-busy={!pripraveno || undefined}>
              <EmptyState
                icon="briefcase"
                title="Nothing filed"
                detail="When a note belongs to a job, file it from Inbox. Unfiled notes are never silently moved."
                action={<Button className="s1-hit" variant="primary" sx={FOKUS}
                  aria-label="Review Inbox (no filed notes)"
                  onClick={() => navigate("hromadka")}>Review Inbox</Button>}
              />
            </div>
          )}

          {model.filed.length > PAGE_SIZE && (
            <Typography className="lib-status" component="p" variant="caption" role="status"
              sx={{ mt: "var(--apa-s1)" }}>
              Showing {notes.length} of {model.filed.length} notes
            </Typography>
          )}

          {model.filed.length > notes.length && (
            <Button className="s1-hit" size="small" variant="text" sx={FOKUS}
              data-capture-library-more
              onClick={() => setLimit((current) => current + PAGE_SIZE)}>
              Load more notes
            </Button>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}

export default LibraryWorkspace;
