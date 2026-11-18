/* D84 - Documents. Archiv dokladů s vyhledávacím polem.
   Položky se berou jen z reálných kolekcí v db: dokumenty, náklady a objednávky. */
import React, { useState } from "react";
import { Box, TextField, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList, ProgressRow } from "../components";

function castka(v) {
  return v ? new Intl.NumberFormat("en-US").format(v) : "-";
}

/* Sestavení archivu. Každý řádek odkazuje na skutečný záznam v db. */
function seznamDokumentu(db) {
  const out = [];
  (Array.isArray(db.dokumenty) ? db.dokumenty : []).forEach((d) => {
    out.push({
      id: d.id || d.cislo,
      title: d.nazev || d.cislo || "Document",
      subtitle: d.datum || d.dodavatel || "",
      value: castka(d.castka),
    });
  });
  (Array.isArray(db.naklady) ? db.naklady : []).forEach((n) => {
    out.push({
      id: n.id,
      title: n.nazev || "Expense",
      subtitle: n.datum || n.dalsi || "",
      value: castka(n.castka),
    });
  });
  (Array.isArray(db.objednavky) ? db.objednavky : []).forEach((o) => {
    out.push({
      id: o.id || o.cislo,
      title: o.cislo ? `Order ${o.cislo}` : "Order",
      subtitle: o.datum || o.dodavatel || "",
      value: castka(o.castka),
    });
  });
  return out;
}

export default function DocumentsWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const rows = seznamDokumentu(db);
  const [dotaz, setDotaz] = useState("");
  const hledani = dotaz.trim().toLowerCase();
  const filtrovane = rows.filter(
    (r) => !hledani || `${r.title} ${r.subtitle}`.toLowerCase().includes(hledani)
  );

  return (
    <main data-view="dokumenty" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Documents
      </Typography>
      <Box className="d84-view-body">
        <Box sx={{ maxWidth: { sm: 420 } }}>
          <TextField
            data-ui="text-field"
            fullWidth
            size="small"
            label="Search documents"
            placeholder="Search documents"
            value={dotaz}
            onChange={(e) => setDotaz(e.target.value)}
            inputProps={{ "data-ui": "text-field", "aria-label": "Search documents" }}
          />
        </Box>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
            gap: 2,
          }}
        >
          <KpiCard label="In archive" value={rows.length} />
          <KpiCard label="Matching search" value={filtrovane.length} tone="accent" />
        </Box>
        <Section title="Archive">
          {rows.length === 0 ? (
            <EmptyState
              title="No documents yet."
              detail="Expenses and orders you record appear here."
            />
          ) : filtrovane.length === 0 ? (
            <EmptyState
              title="No documents match your search."
              detail="Try a different title or date."
            />
          ) : (
            <DataList items={filtrovane} />
          )}
        </Section>
      </Box>
    </main>
  );
}
