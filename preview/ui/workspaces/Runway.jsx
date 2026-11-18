/* D84 - Runway. Progress radky pokryti prijmem proti odtoku, dvanact
   mesicu dopredu. Vse se cte z vyhled() v datove vrstve, zadny vlastni
   vzorec. Bez zustatku se runway nepocita a ukaze se prazdny stav. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, ProgressRow } from "../components";

function safe(fn) {
  try { return typeof fn === "function" ? fn() : null; } catch (e) { return null; }
}

export default function RunwayWorkspace() {
  const E = window.Etalon || {};
  const D = E.data || {};
  const db = D.db || {};

  const fmt = typeof E.money === "function" ? E.money
    : typeof D.cislo === "function" ? D.cislo
    : (v) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(v) || 0);
  const dat = typeof D.datum === "function" ? D.datum
    : (s) => (s ? String(s).slice(0, 10) : "");

  const hasJobs = Array.isArray(db.zakazky) && Array.isArray(db.platby);
  const v = hasJobs ? safe(() => D.vyhled()) : null;
  const mesice = v && Array.isArray(v.mesice) ? v.mesice : [];
  const odtok = v && v.odtok ? v.odtok.celkem : 0;

  const moneyMonths = v && v.runwayMesicu !== null && v.runwayMesicu !== undefined ? v.runwayMesicu : null;
  const weeks = v && v.runwayTydnu !== null && v.runwayTydnu !== undefined ? v.runwayTydnu : null;
  const until = v && v.doKdy ? dat(v.doKdy) : "";
  const coverageMax = Math.max(1, odtok);

  return (
    <main data-view="vyhled" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title">Runway</Typography>
      <Box className="d84-view-body">
        <KpiCard label="Runway" value={moneyMonths === null ? "-" : String(moneyMonths)} hint="Months of covered costs" tone="accent" />
        <KpiCard label="In weeks" value={weeks === null ? "-" : String(weeks)} hint="Until the account runs dry" />
        <KpiCard label="Runs dry" value={until || "-"} hint="Projected crossing date" />
        <KpiCard label="Monthly outflow" value={fmt(odtok)} hint="Same number as Cashflow" />

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Monthly coverage">
            {v && v.maZustatek && mesice.length ? (
              <>
                <ProgressRow label="Overall runway" value={moneyMonths === null ? 0 : moneyMonths} max={12} />
                {mesice.map((m) => (
                  <ProgressRow
                    key={String(m.mesic || m.popisek || m.nazev)}
                    label={`${m.popisek || m.nazev || "Month"} ${fmt(m.prijem)} income`}
                    value={Number(m.prijem) || 0}
                    max={coverageMax}
                  />
                ))}
              </>
            ) : (
              <EmptyState
                title="Set an account balance first."
                detail="Runway is a simulation from your balance. An empty account is unknown, not zero."
              />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
