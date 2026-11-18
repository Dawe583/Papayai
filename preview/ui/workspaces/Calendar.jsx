/* D84 - Calendar. Měsíční mřížka s reálnými daty ze slibů, úkolů, schůzek a nabídek.
   Začátek týdne je neděle podle getDay(), žádný den se nedoplňuje fikcí. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList, ProgressRow } from "../components";

const DNY_TYDNE = ["S", "M", "T", "W", "T", "F", "S"];

/* Sběr událostí, které mají v datech reálné datum. */
function sestavUdalosti(db) {
  const out = [];
  (Array.isArray(db.sliby) ? db.sliby : []).forEach((s) => {
    if (s && s.termin) out.push({ id: s.id, den: s.termin, popis: s.text || "Promise" });
  });
  (Array.isArray(db.ukoly) ? db.ukoly : []).forEach((u) => {
    if (u && u.deadline) out.push({ id: u.id, den: u.deadline, popis: u.text || "Task" });
  });
  (Array.isArray(db.schuzky) ? db.schuzky : []).forEach((m) => {
    if (m && m.cas) out.push({ id: m.id, den: String(m.cas).slice(0, 10), popis: "Meeting" });
  });
  (Array.isArray(db.nabidky) ? db.nabidky : []).forEach((n) => {
    if (n && n.odeslano) out.push({ id: n.id, den: n.odeslano, popis: "Proposal sent" });
  });
  return out.filter((x) => /^\d{4}-\d{2}-\d{2}/.test(x.den));
}

export default function CalendarWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const udalosti = sestavUdalosti(db);
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const mesic = String(month + 1).padStart(2, "0");
  const klicMesice = `${year}-${mesic}`;
  const pocetDni = new Date(year, month + 1, 0).getDate();
  const prvniDen = new Date(year, month, 1).getDay();
  const dnes = now.getDate();

  const podleDne = {};
  udalosti.forEach((e) => {
    if (e.den.startsWith(klicMesice)) {
      const den = Number(e.den.slice(8, 10));
      (podleDne[den] = podleDne[den] || []).push(e);
    }
  });
  const vMesici = udalosti.filter((e) => e.den.startsWith(klicMesice));
  const popisekMesice = now.toLocaleString("en-US", { month: "long", year: "numeric" });

  return (
    <main data-view="kalendar" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Calendar
      </Typography>
      <Box className="d84-view-body">
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
            gap: 2,
          }}
        >
          <KpiCard label="This month" value={vMesici.length} />
          <KpiCard label="Tracked events" value={udalosti.length} />
        </Box>
        <Section title={popisekMesice}>
          <Box sx={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 0.5 }}>
            {DNY_TYDNE.map((n, i) => (
              <Box key={`h${i}`} sx={{ textAlign: "center", fontWeight: 600, py: 1 }}>
                <Typography variant="caption">{n}</Typography>
              </Box>
            ))}
            {Array.from({ length: prvniDen }).map((_, i) => (
              <Box key={`b${i}`} aria-hidden="true" />
            ))}
            {Array.from({ length: pocetDni }).map((_, i) => {
              const den = i + 1;
              const polozky = podleDne[den] || [];
              const jeDnes = den === dnes;
              return (
                <Box
                  key={den}
                  data-ui="calendar-day"
                  aria-label={`Day ${den}${polozky.length ? `, ${polozky.length} events` : ""}`}
                  sx={{
                    minHeight: 64,
                    p: 0.5,
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 1,
                    bgcolor: jeDnes ? "action.selected" : "background.paper",
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: jeDnes ? 700 : 400 }}>
                    {den}
                  </Typography>
                  <Box sx={{ display: "flex", gap: 0.5, mt: 0.5, flexWrap: "wrap" }}>
                    {polozky.slice(0, 4).map((p, j) => (
                      <Box
                        key={j}
                        data-ui="calendar-event"
                        title={p.popis}
                        aria-label={p.popis}
                        sx={{ width: 6, height: 6, borderRadius: "50%", bgcolor: "primary.main" }}
                      />
                    ))}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Section>
        <Section title="Scheduled this month">
          {vMesici.length ? (
            <DataList
              items={vMesici.map((e) => ({
                id: e.id || e.den,
                title: e.popis,
                subtitle: e.den,
                value: e.den.slice(8, 10),
              }))}
            />
          ) : (
            <EmptyState
              title="Nothing scheduled this month."
              detail="Dated promises, tasks and meetings appear on the grid."
            />
          )}
        </Section>
      </Box>
    </main>
  );
}
