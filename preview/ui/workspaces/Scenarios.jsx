/* D84 - Scenarios. Tri sliders nad realnou simulaci z scenar(). Zmeny
   se nikam neukladaji, je to mylenka, ne rozhodnuti. Bez datove vrstvy
   se zadne cislo nevyrobi a zustava prazdny stav. */
import React, { useState } from "react";
import { Box, Slider, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section } from "../components";

function safe(fn) {
  try { return typeof fn === "function" ? fn() : null; } catch (e) { return null; }
}

export default function ScenariosWorkspace() {
  const E = window.Etalon || {};
  const D = E.data || {};
  const db = D.db || {};
  const zakazky = Array.isArray(db.zakazky) ? db.zakazky : [];

  const [jobValue, setJobValue] = useState(0);
  const [weeksOff, setWeeksOff] = useState(0);
  const [retainer, setRetainer] = useState(0);

  const fmt = typeof E.money === "function" ? E.money
    : typeof D.cislo === "function" ? D.cislo
    : (v) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(v) || 0);

  const hasData = zakazky.length > 0 && Array.isArray(db.platby);
  const base = hasData ? safe(() => D.vyhled()) : null;
  const jobMax = Math.max(1000, ...zakazky.map((z) => Math.max(Number(z.castka) || 0, Number(z.cena) || 0)));

  const zmeny = [];
  if (jobValue > 0) zmeny.push({ co: "zakazka", cena: jobValue, odKdy: new Date() });
  if (weeksOff > 0) zmeny.push({ co: "volno", tydnu: weeksOff });
  if (retainer > 0) zmeny.push({ co: "pausal", castka: retainer });

  const after = zmeny.length ? safe(() => D.scenar(zmeny)) : null;
  const baseWeeks = base && base.runwayTydnu !== null && base.runwayTydnu !== undefined ? base.runwayTydnu : null;
  const afterWeeks = after && after.runwayTydnu !== null && after.runwayTydnu !== undefined ? after.runwayTydnu : baseWeeks;
  const delta = baseWeeks !== null && afterWeeks !== null ? afterWeeks - baseWeeks : null;

  const slider = (label, value, max, step, setter, valueText) => (
    <Box key={label} sx={{ mb: "var(--s4)" }}>
      <Typography variant="body2" gutterBottom>{label}</Typography>
      <Slider
        data-ui="scenario-slider"
        aria-label={label}
        value={value}
        min={0}
        max={max}
        step={step}
        onChange={(_e, v) => setter(Array.isArray(v) ? v[0] : v)}
        valueLabelDisplay="auto"
        valueLabelFormat={valueText}
      />
      <Typography variant="caption" color="text.secondary">{valueText(value)}</Typography>
    </Box>
  );

  return (
    <main data-view="scenarios" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title">Scenarios</Typography>
      <Box className="d84-view-body">
        <KpiCard label="Now" value={baseWeeks === null ? "-" : `${baseWeeks} weeks`} hint="Current runway" tone="accent" />
        <KpiCard label="After change" value={afterWeeks === null ? "-" : `${afterWeeks} weeks`} hint="Same simulation, new input" />
        <KpiCard label="Difference" value={delta === null ? "-" : `${delta >= 0 ? "+" : ""}${delta} weeks`} hint="Not saved anywhere" />

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Try a change">
            {hasData ? (
              <>
                {slider("New job value", jobValue, jobMax, 1000, setJobValue, (v) => fmt(v))}
                {slider("Weeks off", weeksOff, 12, 1, setWeeksOff, (v) => `${v} weeks`)}
                {slider("Monthly retainer", retainer, jobMax, 1000, setRetainer, (v) => fmt(v))}
              </>
            ) : (
              <EmptyState title="No jobs to simulate." detail="Scenarios reuse the runway simulation over your real pipeline." />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
