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

  const notes = model.filed.slice(0, limit);
  const linked = model.filed.filter((note) => note.vazba && model.jobsById.has(note.vazba)).length;
  const unlinked = model.filed.length - linked;

  // shoda 402 proti 1440: .s1-row mel flex-wrap:wrap, takze se s1-row-side
  // na telefonu prelomil pod s1-row-main a pridal 52 bodu (44 tlacitko plus
  // 8 mezera). Zmereno 17. 11. 2026: radek #1 byl 162,5 proti 110,5 a #3
  // 153,5 proti 101,5. nowrap drzi oba sloupce vedle sebe na obou sirinkach,
  // po oprave je 110,5 a 101,5 i na 402.
  return (
    <Box component="main" className="s1-workspace s1-library" data-view="knihovna" data-p="knihovna"
      sx={{ '& .s1-row': { flexWrap: 'nowrap' } }}>
      <header className="s1-header">
        <div className="s1-header-copy">
          <Typography className="s1-eyebrow" variant="caption" color="text.secondary">
            Filed and connected
          </Typography>
          <Typography className="s1-title" variant="h4" component="h1">Library</Typography>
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
            <List className="s1-list">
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
                  <ListItem disableGutters component="li" className="s1-row" key={note.id}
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
                        // --apa-* (audit 183 bod 2). Ticha textova znacka nese
                        // stejny vyznam bez cizi barvy a bez extra ovladace.
                        <Typography variant="caption"
                          sx={{ color: "var(--apa-text-tertiary)" }}>
                          No job linked
                        </Typography>
                      )}
                    </div>
                  </ListItem>
                );
              })}
            </List>
          ) : (
            <div data-capture-library-empty>
              <EmptyState
                icon="briefcase"
                title="Nothing filed"
                detail="When a note belongs to a job, file it from Inbox. Unfiled notes are never silently moved."
                action={<Button className="s1-hit" variant="primary" sx={FOKUS}
                  onClick={() => navigate("hromadka")}>Review Inbox</Button>}
              />
            </div>
          )}

          {model.filed.length > PAGE_SIZE && (
            <Typography component="p" variant="caption" color="text.secondary" role="status"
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
