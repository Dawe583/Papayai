/* D84 - Operations. KPI a seznam vychazeji vyhradne z realnych dat */
/* v window.Etalon.data.db. Zadny vymysleny zaznam se sem nedostane. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, Section, DataList } from "../components";

/* Soucet kilometru z cest. Chybejici nebo neciselna pole se preskoci, */
/* aby se do KPI nedostalo NaN. Zaokrouhleni na cela km. */
function celkemKm(cesty) {
  const soucet = cesty.reduce(function (suma, c) {
    const km = Number(c && c.km);
    return Number.isFinite(km) ? suma + km : suma;
  }, 0);
  return Math.round(soucet);
}

/* Datum zaznamu pro razeni. Ruzne kolekce pouzivaji ruzna pole. */
function kdy(zaznam) {
  return String(
    zaznam.datum || zaznam.porizeno || zaznam.konec || zaznam.deadline || ""
  );
}

/* Posledni operace ze ctyr realnych kolekci, serazene podle data. */
/* Bez vymyslenych zaznamu: co v db neni, to se ani neukaze. */
function posledni(db) {
  const radky = [];

  (db.cesty || []).forEach(function (c) {
    if (!c) return;
    radky.push({
      id: c.id,
      title: [c.odkud, c.kam].filter(Boolean).join(" to ") || "Trip",
      subtitle: c.datum ? String(c.datum) : "Trip",
      value: c.km ? String(c.km) + " km" : "",
      _kdy: kdy(c),
    });
  });

  (db.majetek || []).forEach(function (j) {
    if (!j || !j.nazev) return;
    radky.push({
      id: j.id,
      title: String(j.nazev),
      subtitle: j.porizeno ? "Bought " + String(j.porizeno) : "Asset",
      value: j.cena ? String(j.cena) : "",
      _kdy: kdy(j),
    });
  });

  (db.smlouvy || []).forEach(function (s) {
    if (!s || !s.nazev) return;
    radky.push({
      id: s.id,
      title: String(s.nazev),
      subtitle: [s.dodavatel, s.konec ? "ends " + String(s.konec) : ""]
        .filter(Boolean)
        .join(", ") || "Contract",
      value: s.cena ? String(s.cena) + "/y" : "",
      _kdy: kdy(s),
    });
  });

  (db.ukoly || []).forEach(function (u) {
    if (!u || !u.text) return;
    radky.push({
      id: u.id,
      title: String(u.text).slice(0, 60),
      subtitle: u.deadline ? String(u.deadline) : "Task",
      value: u.priorita ? "P" + String(u.priorita) : "",
      _kdy: kdy(u),
    });
  });

  return radky
    .sort(function (a, b) {
      return b._kdy.localeCompare(a._kdy);
    })
    .slice(0, 12)
    .map(function (r) {
      return { id: r.id, title: r.title, subtitle: r.subtitle, value: r.value };
    });
}

export default function OperationsWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const smlouvy = Array.isArray(db.smlouvy) ? db.smlouvy : [];
  const ukoly = Array.isArray(db.ukoly) ? db.ukoly : [];
  const cesty = Array.isArray(db.cesty) ? db.cesty : [];
  const majetek = Array.isArray(db.majetek) ? db.majetek : [];

  return (
    <main data-view="provoz" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Operations
      </Typography>
      <Box className="d84-view-body">
        <Box
          sx={{
            gridColumn: "1 / -1",
            display: "grid",
            gap: 2,
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, minmax(0, 1fr))",
              md: "repeat(4, minmax(0, 1fr))",
            },
          }}
        >
          <KpiCard label="Contracts" value={smlouvy.length} hint="Active agreements" tone="accent" />
          <KpiCard label="Tasks" value={ukoly.length} hint="All tasks" />
          <KpiCard label="Mileage" value={celkemKm(cesty)} hint="Total kilometres" />
          <KpiCard label="Assets" value={majetek.length} hint="Tracked items" />
        </Box>
        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Recent operations">
            <DataList
              items={posledni(db)}
              empty={{
                title: "Nothing recorded yet.",
                detail: "Contracts, trips, assets and tasks will show up here as you add them.",
              }}
            />
          </Section>
        </Box>
      </Box>
    </main>
  );
}
