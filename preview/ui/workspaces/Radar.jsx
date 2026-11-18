/* D84 - Radar. Prehled vztahu a rozhodnuti o nalezech z realnych dat. */
/* Radar.jsx neobsahuje zadny vymysleny nalez, prazdno je prazdno databaze. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, Section, DataList } from "../components";

export default function RadarWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const klienti = Array.isArray(db.klienti) ? db.klienti : [];
  const radar = db.radar && typeof db.radar === "object" ? db.radar : {};
  const prijate = radar.prijate && typeof radar.prijate === "object" ? radar.prijate : {};
  const schovane = radar.schovane && typeof radar.schovane === "object" ? radar.schovane : {};

  const pocetLeadu = klienti.filter(function (k) {
    return k && k.stav === "lead";
  }).length;

  /* Vztahy jsou jen klienti z kartoteky, zadne domyslene vazby. */
  const vztahy = klienti
    .filter(function (k) {
      return k && typeof k === "object";
    })
    .map(function (k) {
      return {
        id: String(k.id || ""),
        title: String(k.jmeno || "Relationship"),
        subtitle: String(k.web || ""),
        value: k.stav === "lead" ? "Lead" : "Client",
      };
    });

  const prijateRadky = Object.keys(prijate).map(function (id) {
    return { id: "p-" + id, title: String(prijate[id] || id), subtitle: "Accepted" };
  });
  const schovaneRadky = Object.keys(schovane).map(function (id) {
    return { id: "s-" + id, title: String(schovane[id] || id), subtitle: "Hidden" };
  });

  return (
    <main data-view="radar" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Radar
      </Typography>
      <Box className="d84-view-body">
        <Box data-p="radar" sx={{ gridColumn: "1 / -1" }}>
          <Box
            sx={{
              display: "grid",
              gap: 2,
              gridTemplateColumns: { xs: "1fr", sm: "repeat(4, minmax(0, 1fr))" },
            }}
          >
            <KpiCard label="Relationships" value={klienti.length} hint="In the directory" tone="accent" />
            <KpiCard label="Leads" value={pocetLeadu} hint="Warm contacts" />
            <KpiCard label="Accepted" value={Object.keys(prijate).length} hint="Kept findings" />
            <KpiCard label="Hidden" value={Object.keys(schovane).length} hint="Dismissed findings" />
          </Box>

          <Box data-p="seznam">
            <Section title="Relationships">
              <DataList
                items={vztahy}
                empty={{
                  title: "No relationships yet.",
                  detail: "Clients in the directory will show up here.",
                }}
              />
            </Section>
          </Box>

          <Section title="Findings">
            <DataList
              items={prijateRadky.concat(schovaneRadky)}
              empty={{ title: "No findings yet.", detail: "Accepted and hidden findings show up here." }}
            />
          </Section>
        </Box>
      </Box>
    </main>
  );
}
