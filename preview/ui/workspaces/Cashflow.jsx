/* D84 - Cashflow. KPI prijem/odtok a rozpad mesicniho odtoku z odtok().
   Vsechna cisla pochazeji z datove vrstvy, zadny odhad. Kdyz neni
   pripojena, zustava prazdny stav misto vymysleneho mesice. */
import React from "react";
import { Box, Divider, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList } from "../components";

function safe(fn) {
  try { return typeof fn === "function" ? fn() : null; } catch (e) { return null; }
}

export default function CashflowWorkspace() {
  const E = window.Etalon || {};
  const D = E.data || {};
  const db = D.db || {};
  const platby = Array.isArray(db.platby) ? db.platby : [];
  const n = db.nastaveni || {};

  const fmt = typeof E.money === "function" ? E.money
    : typeof D.cislo === "function" ? D.cislo
    : (v) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(v) || 0);

  const o = platby.length ? safe(() => D.odtok()) : null;
  const p = platby.length ? safe(() => D.penize()) : null;
  const sum = (arr) => arr.reduce((a, x) => a + (Number(x.castka) || 0), 0);

  const income = p ? p.zaplaceno : sum(platby.filter((x) => x.zaplaceno));
  const outflow = o ? o.celkem : (Number(n.osobniOdber) || 0) + (Number(n.pausalniDan) || 0);
  const net = income - outflow;
  const balance = Number(n.zustatek) || 0;

  const rows = o ? [
    { id: "provoz", title: "Operations", subtitle: "Costs and subscriptions", value: fmt(o.provoz) },
    { id: "odber", title: "Personal draw", subtitle: "Monthly take home", value: fmt(o.odber) },
    { id: "dan", title: "Tax", subtitle: n.danovyRezim === "pausalni" ? "Flat rate" : "Reserve based", value: fmt(o.dan) },
    { id: "dph", title: "VAT", subtitle: "Tax office transfer", value: fmt(o.dph) },
    { id: "celkem", title: "Total outflow", subtitle: "Per month", value: fmt(o.celkem) }
  ] : [];

  return (
    <main data-view="cashflow" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title">Cashflow</Typography>
      <Box className="d84-view-body">
        <KpiCard label="Income" value={fmt(income)} hint="Paid this month" tone="accent" />
        <KpiCard label="Outflow" value={fmt(outflow)} hint="Planned per month" />
        <KpiCard label="Net" value={fmt(net)} hint={net >= 0 ? "Positive month" : "Negative month"} />
        <KpiCard label="Balance" value={fmt(balance)} hint="Account, entered by hand" />

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Monthly outflow">
            {rows.length ? (
              <>
                <DataList items={rows} />
                <Divider sx={{ my: "var(--s2)" }} />
                <Typography variant="caption" color="text.secondary">
                  Outflow is computed in the data layer and shared with Runway and Scenarios.
                </Typography>
              </>
            ) : (
              <EmptyState title="No outflow data yet." detail="Add costs and an account balance to see the monthly breakdown." />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
