/* D84 - Report. Textovy papir z report() v datove vrstve. Zadne karty,
   zadne vymyslene udalosti. Kdyz se v obdobi nestalo nic, papir to rika. */
import React from "react";
import { Box, Divider, Typography } from "@mui/material";
import { EmptyState, Section } from "../components";

function safe(fn) {
  try { return typeof fn === "function" ? fn() : null; } catch (e) { return null; }
}

export default function ReportWorkspace() {
  const E = window.Etalon || {};
  const D = E.data || {};
  const db = D.db || {};

  const fmt = typeof E.money === "function" ? E.money
    : typeof D.cislo === "function" ? D.cislo
    : (v) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(Number(v) || 0);

  const hasData = Array.isArray(db.zakazky) || Array.isArray(db.platby);
  const r = hasData ? safe(() => D.report()) : null;
  const faze = r && Array.isArray(r.faze) ? r.faze : [];
  const sliby = r && Array.isArray(r.sliby) ? r.sliby : [];
  const faktury = r && Array.isArray(r.faktury) ? r.faktury : [];
  const empty = !r || r.prazdny;

  return (
    <main data-view="report" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title">Report</Typography>
      <Box className="d84-view-body">
        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Activity report">
            {empty ? (
              <EmptyState title="Nothing happened in this period." detail="Stage changes, kept promises and invoices will be written here." />
            ) : (
              <Box
                component="article"
                data-ui="report-paper"
                sx={{
                  maxWidth: "var(--apa-reading-max)",
                  padding: "var(--s4)",
                  background: "var(--apa-surface-2)",
                  border: "1px solid var(--apa-separator)",
                  borderRadius: "var(--apa-radius-card)",
                  lineHeight: "var(--apa-line-loose)"
                }}
              >
                <Typography variant="h2" component="h2" gutterBottom>What moved</Typography>
                <Typography variant="body1" color="text.secondary" paragraph>
                  {r.od || r.do
                    ? `Period ${r.od || "start"} to ${r.do || "today"}.`
                    : "No date boundaries, all recorded history."}
                </Typography>

                <Typography variant="h3" component="h3" gutterBottom>Progress</Typography>
                {faze.length ? (
                  faze.map((x, i) => (
                    <Typography variant="body1" key={`${x.id || "f"}-${i}`}>
                      {`${x.nazev || x.cislo || "Job"} moved to ${x.faze || "a new stage"}${x.klient ? ` for ${x.klient}` : ""}.`}
                    </Typography>
                  ))
                ) : (
                  <Typography variant="body2" color="text.secondary">No stage changes.</Typography>
                )}

                <Divider sx={{ my: "var(--s3)" }} />
                <Typography variant="h3" component="h3" gutterBottom>Promises kept</Typography>
                {sliby.length ? (
                  sliby.map((x, i) => (
                    <Typography variant="body1" key={`${x.id || "s"}-${i}`}>
                      {`${x.text || "Promise"}${x.komu ? ` for ${x.komu}` : ""}.`}
                    </Typography>
                  ))
                ) : (
                  <Typography variant="body2" color="text.secondary">No promises completed.</Typography>
                )}

                <Divider sx={{ my: "var(--s3)" }} />
                <Typography variant="h3" component="h3" gutterBottom>Invoices</Typography>
                <Typography variant="body1" paragraph>
                  {`${faktury.length} invoice(s) issued, total ${fmt(r.fakturovano)}.`}
                </Typography>
                {faktury.map((x, i) => (
                  <Typography variant="body2" key={`${x.id || "i"}-${i}`} color="text.secondary">
                    {`${x.cislo || "Invoice"}: ${fmt(x.castka)}${x.klient ? ` for ${x.klient}` : ""}.`}
                  </Typography>
                ))}
              </Box>
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
