/* D84 uzel G - Growth. Signaly rustu cteny vyhradne z realnych dat v
   window.Etalon.data.db, konkretne z kolekce seoData. Zadny zaznam se tady
   nevytvari: prazdna data znamena prazdny stav, ne vymysleny priklad. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList } from "../components";

/* seoData je jeden objekt. Ctem obranne, protoze starsi data kolekci nemaji.
   Kdyz chybi, vrati prazdny tvar a obrazovka ukaze prazdny stav. */
function seoZ(db) {
  const s = db && db.seoData;
  if (!s || typeof s !== "object" || Array.isArray(s)) {
    return { slova: [], linky: [], audit: {}, gsc: [] };
  }
  return {
    slova: Array.isArray(s.slova) ? s.slova : [],
    linky: Array.isArray(s.linky) ? s.linky : [],
    audit: s.audit && typeof s.audit === "object" && !Array.isArray(s.audit) ? s.audit : {},
    gsc: Array.isArray(s.gsc) ? s.gsc : [],
  };
}

/* Posun pozice v historii slova je jediny spolehlivy rustovy signal. Nizsi
   cislo je lepsi pozice, takze zlepseni je posledni bod mensi nez prvni.
   Druhym signalem je zive zpetne odkazy, jak je eviduje seoData.linky. */
function rustoveSignaly(seo) {
  const vysledky = [];
  seo.slova.forEach(function (w) {
    if (!w || !Array.isArray(w.historie) || w.historie.length < 2) return;
    const prvni = Number(w.historie[0] && w.historie[0].pozice);
    const posledni = Number(w.historie[w.historie.length - 1] && w.historie[w.historie.length - 1].pozice);
    if (!isFinite(prvni) || !isFinite(posledni) || posledni >= prvni) return;
    vysledky.push({
      id: w.id || w.slovo,
      title: String(w.slovo || "Keyword"),
      subtitle: "Rank improved",
      value: "from " + prvni + " to " + posledni,
    });
  });
  seo.linky.forEach(function (l) {
    if (!l || String(l.stav).toLowerCase() !== "live") return;
    vysledky.push({
      id: l.id || l.url,
      title: String(l.anchor || l.url || "Backlink"),
      subtitle: "Backlink live",
      value: String(l.typ || ""),
    });
  });
  return vysledky;
}

/* Ctyri KPI pocitaji primo z dat, zadne z nich neni pevne dane cislo. */
function pocetAuditu(audit) {
  return Object.keys(audit).filter(function (k) {
    return Boolean(audit[k]);
  }).length;
}

export default function GrowthWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const seo = seoZ(db);
  const signaly = rustoveSignaly(seo);

  const ziveLinky = seo.linky.filter(function (l) {
    return l && String(l.stav).toLowerCase() === "live";
  }).length;
  const kliky = seo.gsc.reduce(function (n, r) {
    return n + (Number(r && r.prokliky) || 0);
  }, 0);

  return (
    <main data-view="seo" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Growth
      </Typography>
      <Box className="d84-view-body">
        <Box
          sx={{
            gridColumn: "1 / -1",
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" },
          }}
        >
          <KpiCard label="Keywords" value={seo.slova.length} hint="Tracked in the rank table" tone="accent" />
          <KpiCard label="Live backlinks" value={ziveLinky} hint="Currently live" />
          <KpiCard label="Audit checks" value={pocetAuditu(seo.audit)} hint="Completed checks" />
          <KpiCard label="Search clicks" value={kliky} hint="From imported search data" />
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Growth signals">
            {signaly.length ? (
              <DataList items={signaly} empty={{ title: "No growth signals." }} />
            ) : (
              <EmptyState
                title="No growth signals."
                detail="Rank improvements and live backlinks appear here once synchronized."
              />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
