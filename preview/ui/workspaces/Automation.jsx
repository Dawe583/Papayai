/* D84 - Automation prehled. Ctyri KPI, stav linky i seznam vychazeji */
/* vyhradne z realnych dat v window.Etalon.data.db. Zadny vymysleny zaznam. */
import React from "react";
import { Box, Chip, Typography } from "@mui/material";
import { KpiCard, Section, DataList } from "../components";

/* Pomocnik davuje praci do li_jobs se statusem navrh, pending ci running. */
/* Cekajici ci bezici uloha znamena aktivni linku, bez nich je linka neaktivni. */
/* Stav se neodhaduje a nic se do db nedoplnuje. */
function linkaBezi(jobs) {
  return jobs.some(function (j) {
    const status = String((j && j.status) || "").toLowerCase();
    return status === "pending" || status === "running";
  });
}

/* Odpoved je lead ve fazi REPLIED nebo s priznakem reply_needs_review. */
/* Oba udaje jsou v synchronizovanych li_leads, zadny se nevymysli. */
function pocetOdpovedi(leads) {
  return leads.filter(function (l) {
    if (!l) return false;
    return (
      String(l.stage || "").toUpperCase() === "REPLIED" ||
      l.reply_needs_review === true
    );
  }).length;
}

/* Radky seznamu berou jmeno a fazi z konkretniho leadu. Schazi-li jmeno, */
/* pouzije se neutralni nahradka, ne vymyslena identita. */
function radkyLeadu(leads) {
  return leads
    .slice()
    .sort(function (a, b) {
      return String(b && b.created_at || "").localeCompare(
        String(a && a.created_at || "")
      );
    })
    .slice(0, 12)
    .map(function (l) {
      return {
        id: l && l.id,
        title: String((l && l.full_name) || "Lead"),
        subtitle: l && l.created_at ? String(l.created_at) : "",
        value: String((l && l.stage) || "NEW"),
      };
    });
}

export default function AutomationWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const leads = Array.isArray(db.li_leads) ? db.li_leads : [];
  const sends = Array.isArray(db.li_jobs) ? db.li_jobs : [];
  const accounts = Array.isArray(db.li_accounts) ? db.li_accounts : [];
  const running = linkaBezi(sends);

  return (
    <main data-view="automation" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Automation
      </Typography>
      <Box className="d84-view-body">
        <Box
          sx={{
            gridColumn: "1 / -1",
            display: "grid",
            gap: 2,
            gridTemplateColumns: {
              xs: "1fr",
              sm: "repeat(2, minmax(0, 1fr))",
              md: "repeat(4, minmax(0, 1fr))",
            },
          }}
        >
          <KpiCard label="Leads" value={leads.length} hint="Tracked people" tone="accent" />
          <KpiCard label="Sends" value={sends.length} hint="Queued jobs" />
          <KpiCard label="Accounts" value={accounts.length} hint="Sender mailboxes" />
          <KpiCard label="Replies" value={pocetOdpovedi(leads)} hint="Answered or to review" />
        </Box>
        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Pipeline">
            <Box
              data-ui="automation-status"
              sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}
            >
              <Typography variant="body1" component="span">
                Pipeline
              </Typography>
              <Chip
                size="small"
                color={running ? "primary" : "default"}
                label={running ? "running" : "idle"}
              />
            </Box>
            <DataList
              items={radkyLeadu(leads)}
              empty={{
                title: "No leads in the pipeline.",
                detail: "Approved prospects and their stages will show up here.",
              }}
            />
          </Section>
        </Box>
      </Box>
    </main>
  );
}
