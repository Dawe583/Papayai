/* D84 - Replies. Fronta cte vyhradne synchronizovany model li_leads. */
/* window.Etalon.zvenku nema ctenar leadu (app.js:3247), takze odpovedi */
/* bereme z realneho db. Bez zaznamu nasleduje EmptyState, nic se nevymysli. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList, ProgressRow } from "../components";

/* Stavy openeru a cesty zustavaji v datech cesky/anglicky podle schema; */
/* na displej jdou anglicka pojmenovani, ne odhadovana veta odpovedi. */
const OPENER_EN = { draft: "Draft", approved: "Approved", sent: "Sent" };
const STAGE_EN = {
  NEW: "New",
  CONTACTED: "Contacted",
  REPLIED: "Replied",
  ACCEPTED: "Accepted",
  CLOSED: "Closed",
};

/* li_leads byva pole, misty slovnik dle id (app.js:2507 cte for-in). */
/* Oba tvary se prevedou na pole realnych zaznamu, zadna nova data. */
function leadsZ(db) {
  const raw = db && db.li_leads;
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (raw && typeof raw === "object") {
    return Object.keys(raw).map(function (k) { return raw[k]; }).filter(Boolean);
  }
  return [];
}

/* Den vzniku leadu jen z skutecneho created_at. Neplatny cas se ukaze */
/* jako prazdno, aby se v seznamu neobjevil vymysleny datum. */
function datum(x) {
  if (!x || !x.created_at) return "";
  const d = new Date(String(x.created_at).slice(0, 10));
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

/* Stitek radku nese stav openeru, ktery je s odpovedi jedina resitelna */
/* vec. Neni-li, sahlne se po realnem stavu cesty. */
function stitek(x) {
  const opener = String((x && x.opener_status) || "").toLowerCase();
  if (OPENER_EN[opener]) return OPENER_EN[opener];
  const stage = String((x && x.stage) || "").toUpperCase();
  return STAGE_EN[stage] || stage || "New";
}

export default function AutomationRepliesWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const leads = leadsZ(db);

  /* Ceka ten, kdo odpovedal a jeste nema zavreno (96-lautomation.js:2021). */
  const ceka = leads.filter(function (x) {
    return x.reply_needs_review === true &&
      String(x.stage || "").toUpperCase() !== "CLOSED";
  });
  const odpovedelo = leads.filter(function (x) {
    return String(x.stage || "").toUpperCase() === "REPLIED";
  }).length;
  const konceptu = leads.filter(function (x) {
    return String(x.opener_status || "").toLowerCase() === "draft";
  }).length;

  const openery = { draft: 0, approved: 0, sent: 0 };
  leads.forEach(function (x) {
    const k = String((x && x.opener_status) || "").toLowerCase();
    if (Object.prototype.hasOwnProperty.call(openery, k)) openery[k]++;
  });
  const celkemOpeneru = openery.draft + openery.approved + openery.sent;

  const radky = ceka
    .slice()
    .sort(function (a, b) {
      return String(b.created_at || "").localeCompare(String(a.created_at || ""));
    })
    .map(function (x, i) {
      return {
        id: x.id === undefined ? i : x.id,
        title: x.full_name || ("Lead" + (x.id === undefined ? "" : " #" + x.id)),
        subtitle: [x.title, datum(x)].filter(Boolean).join(" / "),
        chip: stitek(x),
      };
    });

  return (
    <main data-view="automation-replies" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Replies
      </Typography>
      <Box className="d84-view-body">
        <Box
          sx={{
            gridColumn: "1 / -1",
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
          }}
        >
          <KpiCard label="Waiting" value={ceka.length} hint="Replies needing review" tone="accent" />
          <KpiCard label="Replied" value={odpovedelo} hint="Leads that wrote back" />
          <KpiCard label="Drafts" value={konceptu} hint="Openers not sent yet" />
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Replies to review">
            <DataList
              items={radky}
              empty={{
                title: "No replies yet.",
                detail: "Leads with a reply waiting for review appear here.",
              }}
            />
          </Section>
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Opener status">
            {celkemOpeneru ? (
              <Box sx={{ display: "grid", gap: 2 }}>
                <ProgressRow label="Draft" value={openery.draft} max={celkemOpeneru} />
                <ProgressRow label="Approved" value={openery.approved} max={celkemOpeneru} />
                <ProgressRow label="Sent" value={openery.sent} max={celkemOpeneru} />
              </Box>
            ) : (
              <EmptyState
                title="No openers yet."
                detail="Opener statuses from synced leads appear here."
              />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
