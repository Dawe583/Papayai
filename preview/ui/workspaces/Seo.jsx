/* D84 - SEO. Slova a stranky ctene z realne kolekce seoData. */
/* Zadne slovo ani stranka se nevymysli; bez dat nasleduje EmptyState. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, Section, DataList } from "../components";

/* Kolekce seoData je jeden objekt. Starsi zaznamy nemaji vsechny klice,
   proto se kazde pole cti obrannne jako pole. Zamer a pozice zustavaji
   presne tak, jak je uzivatel na Radaru zapsal. */
export default function SeoWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const seo =
    db.seoData && typeof db.seoData === "object" && !Array.isArray(db.seoData)
      ? db.seoData
      : {};
  const slova = Array.isArray(seo.slova) ? seo.slova : [];
  const stranky = Array.isArray(seo.stranky) ? seo.stranky : [];
  const linky = Array.isArray(seo.linky) ? seo.linky : [];

  /* Radek slova nese slovo, pozici, cil a volitelny zamer. Bez slova
     se radek do seznamu nedostane, aby se neukazala prazdna polozka. */
  const slovaData = slova
    .filter(function (w) {
      return w && w.slovo;
    })
    .map(function (w, i) {
      return {
        id: String(w.id || i),
        title: String(w.slovo),
        subtitle: w.cil ? "Goal: " + String(w.cil) : "",
        value: w.pozice ? String(w.pozice) : "",
        chip: w.zamer ? String(w.zamer) : undefined,
      };
    });

  /* Stranky jsou rucni inventar: adresa a kratka poznamka. */
  const strankyData = stranky
    .filter(function (p) {
      return p && p.url;
    })
    .map(function (p, i) {
      return {
        id: String(p.id || i),
        title: String(p.url),
        subtitle: p.poznamka ? String(p.poznamka) : "",
      };
    });

  return (
    <main data-view="seo" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        SEO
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
          <KpiCard label="Keywords" value={slovaData.length} hint="Tracked search terms" tone="accent" />
          <KpiCard label="Pages" value={strankyData.length} hint="Pages in the inventory" />
          <KpiCard label="Backlinks" value={linky.length} hint="Recorded backlinks" />
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Keywords">
            <DataList
              items={slovaData}
              empty={{
                title: "No SEO keywords tracked.",
                detail: "Keywords added on the Radar will show up here.",
              }}
            />
          </Section>
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Pages">
            <DataList
              items={strankyData}
              empty={{
                title: "No pages tracked.",
                detail: "Pages added on the Radar will show up here.",
              }}
            />
          </Section>
        </Box>
      </Box>
    </main>
  );
}
