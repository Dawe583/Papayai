/* D84 uzel H - Goal. Runway target se cte vyhradne z realnych dat v
   window.Etalon.data.db. Soucastny runway pocita datova vrstva pres vyhled(),
   zadny vlastni vzorec a zadne vymyslene cislo. Kdyz cil neni nastaveny,
   ukaze se prazdny stav misto odhadovane hodnoty. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, ProgressRow } from "../components";

/* Bezpecne volani ctenare z datove vrstvy. Kdyz ctenar neni pripojeny,
   vratime null a obrazovka se spokoji s prazdnym stavem. */
function safe(fn) {
  try { return typeof fn === "function" ? fn() : null; } catch (e) { return null; }
}

/* Konverze na konecne kladne cislo. Neplatny nebo chybejici cil neni nula,
   ale neurceno, aby se v KPI neobjevila vymyslena nula. */
function positivni(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export default function GoalWorkspace() {
  const E = window.Etalon || {};
  const D = E.data || {};
  const db = D.db || {};
  const nast = db.nastaveni && typeof db.nastaveni === "object" ? db.nastaveni : {};

  /* Soucastny runway v mesicich z realni simulace. Kdyz neni zustatek
     vyplneny, vyhled() vrati null a KPI ukaze pomlcku misto nuly. */
  const v = safe(() => D.vyhled());
  const aktualni = v && positivni(v.runwayMesicu);

  /* Cil muze byt ulozen v nastaveni nebo primo v db. Soucasne schema ho
     neobsahuje, takze bez realni hodnoty se zobrazi prazdny stav. */
  const target = positivni(nast.runwayCil) || positivni(db.runwayCil);
  const maCil = target !== null;

  return (
    <main data-view="goal" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Goal
      </Typography>
      <Box className="d84-view-body">
        <Box sx={{ gridColumn: "1 / -1" }}>
          <KpiCard
            label="Current runway"
            value={aktualni === null ? "-" : String(aktualni)}
            hint="Months of covered costs from your balance"
            tone="accent"
          />
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Runway target">
            {maCil ? (
              <ProgressRow
                label={`${aktualni === null ? 0 : aktualni} of ${target} months`}
                value={aktualni === null ? 0 : aktualni}
                max={target}
              />
            ) : (
              <EmptyState
                title="No runway target set."
                detail="Set a runway target in your data to track progress toward it."
              />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
