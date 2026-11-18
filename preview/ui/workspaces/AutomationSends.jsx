/* D84 uzel G - Automation Sends. Frontu naplanovanych a odeslanych zprav cte
   vyhradne z realnych dat: db.li_jobs, pripadne ctenar window.Etalon.zvenku.sends().
   Zadny zaznam se tady nevytvari; prazdna fronta je EmptyState, ne vymysleny priklad. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList, ProgressRow } from "../components";

/* Dve povolene cesty cteni: mistni synchronizovana db a pripadny zvenku ctenar.
   Kdyz neni ani jedna, vrati prazdne pole a obrazovka ukaze prazdny stav. */
function nactiOdeslani(db) {
  const mistni = Array.isArray(db.li_jobs) ? db.li_jobs : [];
  if (mistni.length) return mistni;
  const z = window.Etalon?.zvenku;
  const kandidat = z ? (typeof z.sends === "function" ? z.sends() : z.sends) : null;
  return Array.isArray(kandidat) ? kandidat : [];
}

/* Stav pochazi z datoveho modelu ulohy, neni to UI vymysl. */
function stav(j) {
  return String(j?.status || "");
}

function jeNaplanovana(j) {
  return ["navrh", "pending", "running"].indexOf(stav(j)) >= 0;
}

function jeOdeslana(j) {
  return stav(j) === "done";
}

/* Cesky kod z dat na displej prevedeme na anglicky popisek. */
function stavLabel(j) {
  const s = stav(j);
  if (s === "navrh") return "Draft";
  if (s === "pending") return "Scheduled";
  if (s === "running") return "Sending";
  if (s === "done") return "Sent";
  if (s === "failed") return "Failed";
  return s ? s : "Queued";
}

/* Popisek druhu ulohy. Vsechno vychazi z police kind. */
function druh(j) {
  const k = String(j?.kind || "");
  if (k === "invite") return "Invite";
  if (k === "message") return "Message";
  if (k === "resolve") return "Resolve";
  return "Sync";
}

/* Jmeno cloveka z prirazeneho leadu, bez vymyslenych hodnot. */
function jmenoLeadu(db, id) {
  if (!id) return "";
  const lide = Array.isArray(db.li_leads) ? db.li_leads : [];
  const lead = lide.find((x) => x && x.id === id);
  return (lead && (lead.full_name || lead.title)) || "";
}

/* Jeden radek seznamu. Vsechny texty pochazeji z ulohy a police leadu. */
function polozka(db, j) {
  const pod = [jmenoLeadu(db, j.lead_id), j.account, j.requested_by]
    .filter(Boolean)
    .map(String)
    .join(" / ");
  const text = j?.payload?.text ? String(j.payload.text) : "";
  return {
    id: j.id,
    title: (druh(j) + (text ? ": " + text : "")).slice(0, 80),
    subtitle: pod,
    value: j.kdy ? String(j.kdy) : "",
    chip: stavLabel(j),
  };
}

export default function AutomationSendsWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const radky = nactiOdeslani(db);

  /* Pocitaji se jen tyte radky, zadne z cisel neni pevne dane. */
  const naplanovane = radky.filter(jeNaplanovana).length;
  const odeslane = radky.filter(jeOdeslana).length;

  return (
    <main data-view="automation-sends" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Sends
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
          <KpiCard label="Scheduled" value={naplanovane} hint="Queued or sending" tone="accent" />
          <KpiCard label="Sent" value={odeslane} hint="Completed sends" />
          <KpiCard label="All sends" value={radky.length} hint="Jobs in the send queue" />
        </Box>

        {radky.length === 0 ? (
          <Box sx={{ gridColumn: "1 / -1" }}>
            <EmptyState
              title="No sends scheduled."
              detail="Messages queued from LinkedIn outreach appear here."
            />
          </Box>
        ) : (
          <React.Fragment>
            <Box sx={{ gridColumn: "1 / -1" }}>
              <ProgressRow label="Scheduled of all sends" value={naplanovane} max={radky.length} />
            </Box>
            <Box sx={{ gridColumn: "1 / -1" }}>
              <Section title="Send queue">
                <DataList
                  items={radky.map((j) => polozka(db, j))}
                  empty={{ title: "No sends scheduled." }}
                />
              </Section>
            </Box>
          </React.Fragment>
        )}
      </Box>
    </main>
  );
}
