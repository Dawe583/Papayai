/* D84 - Today. KPI a seznam terminu vychazeji vyhradne z realnych dat */
/* v window.Etalon.data.db. Zadny vymysleny zaznam se sem nedostane. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, Section, DataList } from "../components";

/* Den v mistnim case jako YYYY-MM-DD, aby porovnani s deadline sedelo.
   ISO format umoznuje lexikograficke srovnani bez parsovani. */
function dnes() {
  const d = new Date();
  const mesic = String(d.getMonth() + 1).padStart(2, "0");
  const den = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + mesic + "-" + den;
}

export default function TodayWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const today = dnes();
  const ukoly = Array.isArray(db.ukoly) ? db.ukoly : [];

  /* Jen otevrene ukoly s vyplnenym deadline, bez hotovych. */
  const aktivni = ukoly.filter(function (u) {
    return u && u.deadline && !(u.hotovo || u.splneno);
  });

  const pocet = function (pred) {
    return aktivni.filter(function (u) {
      return pred(String(u.deadline));
    }).length;
  };
  const overdue = pocet(function (den) {
    return den < today;
  });
  const dueTodayValue = pocet(function (den) {
    return den === today;
  });
  const upcoming = pocet(function (den) {
    return den > today;
  });

  const seznam = aktivni
    .slice()
    .sort(function (a, b) {
      return String(a.deadline).localeCompare(String(b.deadline));
    })
    .slice(0, 12)
    .map(function (u) {
      const den = String(u.deadline);
      return {
        id: u.id,
        title: String(u.text || "Task"),
        subtitle: den,
        value: den < today ? "Overdue" : den === today ? "Today" : "Upcoming",
      };
    });

  return (
    <main data-view="prehled" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Today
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
          <KpiCard label="Overdue" value={overdue} hint="Past deadline" />
          <KpiCard label="Due today" value={dueTodayValue} hint="Today" />
          <KpiCard label="Upcoming" value={upcoming} hint="Scheduled ahead" />
        </Box>
        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Deadlines">
            <DataList
              items={seznam}
              empty={{
                title: "No deadlines right now.",
                detail: "Open tasks with a deadline will show up here.",
              }}
            />
          </Section>
        </Box>
      </Box>
    </main>
  );
}
