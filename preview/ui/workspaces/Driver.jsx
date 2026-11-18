/* D84 - Driver overview (Weekly review). Vsechny KPI a radky vychazeji */
/* vyhradne z realnych kolekci v window.Etalon.data.db. Zadny vymysleny */
/* zaznam se sem nedostane. Kdyz neni co reviewnout, ukaze se EmptyState. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList } from "../components";

/* Bezpecne pole z db. Chybejici kolekce znamena prazdny seznam, ne chybu. */
function pole(db, klic) {
  return Array.isArray(db[klic]) ? db[klic] : [];
}

/* Radky weekly review ze ctyr realnych kolekci. Co v db neni, to se ani */
/* neukaze. Resi se otevrene ukoly s termimen, nesplnene sliby s terminem, */
/* odeslane nabidky bez odpovedi a smlouvy s datem konce. */
function reviewRadky(db) {
  const radky = [];

  pole(db, "ukoly").forEach(function (u) {
    if (!u || !u.deadline || u.hotovo || u.splneno) return;
    radky.push({
      id: u.id || u.text,
      title: String(u.text || "Task"),
      subtitle: "Task" + (u.priorita ? ", P" + String(u.priorita) : ""),
      value: String(u.deadline),
    });
  });

  pole(db, "sliby").forEach(function (s) {
    if (!s || !s.termin || s.splneno) return;
    radky.push({
      id: s.id || s.text,
      title: String(s.text || "Promise"),
      subtitle: s.komu ? "Promise to " + String(s.komu) : "Promise",
      value: String(s.termin),
    });
  });

  pole(db, "nabidky").forEach(function (n) {
    if (!n || !n.odeslano || n.odpoved) return;
    radky.push({
      id: n.id || n.klient,
      title: "Proposal" + (n.klient ? " to " + String(n.klient) : ""),
      subtitle: n.stav ? String(n.stav) : "Awaiting reply",
      value: String(n.odeslano),
    });
  });

  pole(db, "smlouvy").forEach(function (s) {
    if (!s || !s.konec) return;
    radky.push({
      id: s.id || s.nazev,
      title: String(s.nazev || "Contract"),
      subtitle: s.dodavatel ? String(s.dodavatel) : "Contract",
      value: String(s.konec),
    });
  });

  return radky;
}

export default function DriverWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const review = reviewRadky(db);
  const cesty = pole(db, "cesty");
  const ukoly = pole(db, "ukoly");

  return (
    <main data-view="ridic" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Weekly review
      </Typography>
      <Box className="d84-view-body">
        <Box
          sx={{
            gridColumn: "1 / -1",
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
          }}
        >
          <KpiCard label="Weekly review items" value={review.length} hint="Needing attention" tone="accent" />
          <KpiCard label="Trips" value={cesty.length} hint="Logged journeys" />
          <KpiCard label="Tasks" value={ukoly.length} hint="All tasks" />
        </Box>
        <Box sx={{ gridColumn: "1 / -1" }}>
          {review.length === 0 ? (
            <EmptyState
              title="Nothing to review."
              detail="Open tasks, promises, proposals and contracts will show up here."
            />
          ) : (
            <Section title="Weekly review">
              <DataList items={review} />
            </Section>
          )}
        </Box>
      </Box>
    </main>
  );
}
