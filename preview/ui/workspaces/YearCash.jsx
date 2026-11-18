/* D84 - YearCash. Dvanact sloupcu prijmu dopredu z vyhled().mesice.
   Kazdy sloupec je realny mesic simulace, zadne dekorativni ctverce. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section } from "../components";

function safe(fn) {
  try { return typeof fn === "function" ? fn() : null; } catch (e) { return null; }
}

export default function YearCashWorkspace() {
  const E = window.Etalon || {};
  const D = E.data || {};
  const db = D.db || {};

  const fmt = typeof E.money === "function" ? E.money
    : typeof D.cislo === "function" ? D.cislo
    : (v) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(v) || 0);

  const hasJobs = Array.isArray(db.zakazky) && Array.isArray(db.platby);
  const v = hasJobs ? safe(() => D.vyhled()) : null;
  const mesice = v && Array.isArray(v.mesice) ? v.mesice.slice(0, 12) : [];
  const values = mesice.map((m) => Math.max(0, Number(m.prijem) || 0));
  const max = Math.max(1, ...values);
  const total = values.reduce((a, b) => a + b, 0);
  const avg = values.length ? Math.round(total / values.length) : 0;
  const best = values.length ? Math.max(...values) : 0;

  return (
    <main data-view="kasa-rok" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title">Year cash</Typography>
      <Box className="d84-view-body">
        <KpiCard label="12 month income" value={fmt(total)} hint="From the simulator" tone="accent" />
        <KpiCard label="Monthly average" value={fmt(avg)} hint="Across twelve months" />
        <KpiCard label="Best month" value={fmt(best)} hint="Highest projected income" />

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Income by month">
            {mesice.length ? (
              <Box
                data-ui="year-cash-bars"
                sx={{
                  display: "grid",
                  gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
                  gap: "var(--s1)",
                  alignItems: "end",
                  minHeight: "220px",
                  padding: "var(--s2)",
                  border: "1px solid var(--apa-separator)",
                  borderRadius: "var(--apa-radius-card)",
                  background: "var(--apa-surface-2)"
                }}
              >
                {mesice.map((m, i) => (
                  <Box key={String(m.mesic || i)} sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--s1)" }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                      {fmt(values[i])}
                    </Typography>
                    <Box
                      sx={{
                        width: "100%",
                        height: `${Math.max(4, Math.round((values[i] / max) * 160))}px`,
                        background: "var(--apa-accent)",
                        borderRadius: "var(--apa-radius-control) var(--apa-radius-control) 0 0"
                      }}
                    />
                    <Typography variant="caption" color="text.secondary">
                      {m.popisek || m.nazev || ""}
                    </Typography>
                  </Box>
                ))}
              </Box>
            ) : (
              <EmptyState title="No forecast available." detail="Add jobs and an account balance to project the next twelve months." />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
