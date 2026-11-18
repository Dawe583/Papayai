/* D84 - Deadlines. KPI plus seznam rozdělený podle naléhavosti.
   Čerpá z reálních dat: sliby s termínem, úkoly s deadlinem a případná kolekce termíny. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList, ProgressRow } from "../components";

/* Dnešek v ISO zápisu, aby šlo data porovnávat jako řetězce. */
function isoDnes() {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const den = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${den}`;
}

/* Posun data o celé dny, výsledek opět v ISO zápisu. */
function posunIso(iso, dny) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + dny);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const den = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${den}`;
}

/* Sestavení termínů výhradně z existujících kolekcí v db. */
function seznamTerminu(db) {
  const out = [];
  (Array.isArray(db.terminy) ? db.terminy : []).forEach((t) => {
    if (t && (t.kdy || t.datum)) {
      out.push({ id: t.id || t.kdy, co: t.co || t.nazev || "Deadline", kdy: t.kdy || t.datum, koho: t.koho || "" });
    }
  });
  (Array.isArray(db.sliby) ? db.sliby : []).forEach((s) => {
    if (s && s.termin && !s.splneno) {
      out.push({ id: s.id, co: s.text || "Promise", kdy: s.termin, koho: s.komu || "" });
    }
  });
  (Array.isArray(db.ukoly) ? db.ukoly : []).forEach((u) => {
    if (u && u.deadline && !u.hotovo) {
      out.push({ id: u.id, co: u.text || "Task", kdy: u.deadline, koho: "" });
    }
  });
  return out;
}

function polozka(x) {
  return {
    id: x.id || x.kdy,
    title: x.co,
    subtitle: x.koho ? `${x.koho}, ${x.kdy}` : x.kdy,
    value: x.kdy,
  };
}

export default function DeadlinesWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const rows = seznamTerminu(db);
  const dnes = isoDnes();
  const brzy = posunIso(dnes, 7);
  const prosle = rows.filter((x) => x.kdy < dnes);
  const nastavajici = rows.filter((x) => x.kdy >= dnes && x.kdy <= brzy);
  const pozdeji = rows.filter((x) => x.kdy > brzy);

  return (
    <main data-view="terminy" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Deadlines
      </Typography>
      <Box className="d84-view-body">
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
            gap: 2,
          }}
        >
          <KpiCard label="Overdue" value={prosle.length} tone="accent" />
          <KpiCard label="Next 7 days" value={nastavajici.length} />
          <KpiCard label="All deadlines" value={rows.length} />
        </Box>
        {rows.length === 0 ? (
          <EmptyState
            title="No deadlines right now."
            detail="Dates from your promises and tasks appear here."
          />
        ) : (
          <React.Fragment>
            <Section title="Overdue">
              <DataList items={prosle.map(polozka)} empty={{ title: "Nothing overdue." }} />
            </Section>
            <Section title="Next 7 days">
              <DataList items={nastavajici.map(polozka)} empty={{ title: "Nothing due this week." }} />
            </Section>
            <Section title="Later">
              <DataList items={pozdeji.map(polozka)} empty={{ title: "Nothing further out." }} />
            </Section>
          </React.Fragment>
        )}
      </Box>
    </main>
  );
}
