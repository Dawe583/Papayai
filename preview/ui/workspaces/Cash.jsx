/* D84 - Cash. Ledger plateb z db.platby. Kazdy radek je jedna realna
   faktura, zadne soucty se nevymysleji. Pokud datova vrstva neni
   pripojena, obrazovka se zobrazi jako prazdny stav. */
import React from "react";
import { Box, Chip, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section } from "../components";

/* Bezpecne volani: data.js muze chybet nebo mit nekompletni db, obrazovka
   nesmi spadnout. Vysledek null znamena "neví se", ne nulu. */
function safe(fn) {
  try { return typeof fn === "function" ? fn() : null; } catch (e) { return null; }
}

export default function CashWorkspace() {
  const E = window.Etalon || {};
  const D = E.data || {};
  const db = D.db || {};
  const platby = Array.isArray(db.platby) ? db.platby : [];

  /* money() z Etalonu ma prednost, pak formatovani z datove vrstvy.
   * Posledni fallback je cislo z db bez vymyslenych jednotek. */
  const fmt = typeof E.money === "function" ? E.money
    : typeof D.cislo === "function" ? D.cislo
    : (n) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(n) || 0);
  const dat = typeof D.datum === "function" ? D.datum
    : (s) => (s ? String(s).slice(0, 10) : "");
  const sum = (arr) => arr.reduce((a, x) => a + (Number(x.castka) || 0), 0);

  const p = platby.length ? safe(() => D.penize()) : null;
  const today = new Date().toISOString().slice(0, 10);
  const overdueRows = platby.filter((x) => !x.zaplaceno && x.vystaveno && x.splatnost && String(x.splatnost).slice(0, 10) < today);

  const paid = p ? p.zaplaceno : sum(platby.filter((x) => x.zaplaceno));
  const invoiced = p ? p.fakturovano : sum(platby.filter((x) => x.vystaveno));
  const awaiting = p ? p.ceka : sum(platby.filter((x) => !x.zaplaceno && x.vystaveno));
  const overdue = p ? p.poSplatnosti : sum(overdueRows);

  const rows = platby.map((x) => {
    const isPaid = !!x.zaplaceno;
    const isOverdue = !isPaid && !!x.vystaveno && !!x.splatnost && String(x.splatnost).slice(0, 10) < today;
    return {
      id: x.id || x.cislo || String(Math.random()),
      cislo: x.cislo || "-",
      castka: fmt(x.castka),
      vystaveno: dat(x.vystaveno),
      splatnost: dat(x.splatnost),
      stav: isPaid ? "Paid" : isOverdue ? "Overdue" : isPaid === false ? "Awaiting" : "-"
    };
  });

  const cell = {
    padding: "var(--s2)",
    borderBottom: "1px solid var(--apa-separator)",
    textAlign: "left",
    whiteSpace: "nowrap"
  };

  return (
    <main data-view="kasa" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title">Cash</Typography>
      <Box className="d84-view-body">
        <KpiCard label="Paid" value={fmt(paid)} hint="Received this month" tone="accent" />
        <KpiCard label="Invoiced" value={fmt(invoiced)} hint="Issued this month" />
        <KpiCard label="Awaiting" value={fmt(awaiting)} hint="Issued, not yet paid" />
        <KpiCard label="Overdue" value={fmt(overdue)} hint="Past the due date" />

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Payment ledger">
            {rows.length ? (
              <Box
                data-ui="data-table"
                sx={{ overflowX: "auto", border: "1px solid var(--apa-separator)", borderRadius: "var(--apa-radius-card)", background: "var(--apa-surface-2)" }}
              >
                <table style={{ width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums" }}>
                  <thead>
                    <tr>
                      <th data-ui="data-table-head-cell" style={cell}>Invoice</th>
                      <th data-ui="data-table-head-cell" style={cell}>Amount</th>
                      <th data-ui="data-table-head-cell" style={cell}>Issued</th>
                      <th data-ui="data-table-head-cell" style={cell}>Due</th>
                      <th data-ui="data-table-head-cell" style={cell}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr data-ui="data-table-row" key={r.id}>
                        <td style={cell}>{r.cislo}</td>
                        <td style={{ ...cell, fontWeight: 600 }}>{r.castka}</td>
                        <td style={cell}>{r.vystaveno || "-"}</td>
                        <td style={cell}>{r.splatnost || "-"}</td>
                        <td style={cell}>
                          <Chip
                            size="small"
                            label={r.stav}
                            color={r.stav === "Paid" ? "success" : r.stav === "Overdue" ? "error" : "default"}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Box>
            ) : (
              <EmptyState title="No payments recorded." detail="Invoices appear here once you issue them." />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
