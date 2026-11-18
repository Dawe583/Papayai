/* D84 uzel G - Automation Leads. Frontu oslovenych lidi cte vyhradne z realnych
   dat: db.li_leads, pripadne ctenar window.Etalon.zvenku.leads(). Zadny zaznam
   se tady nevytvari; prazdna fronta je EmptyState, ne vymysleny priklad. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList, ProgressRow } from "../components";

/* Dve povolene cesty cteni: mistni synchronizovana db a pripadny zvenku ctenar.
   Kdyz neni ani jedna, vrati prazdne pole a obrazovka ukaze prazdny stav. */
function nactiLeady(db) {
  const mistni = Array.isArray(db.li_leads) ? db.li_leads : [];
  if (mistni.length) return mistni;
  const z = window.Etalon?.zvenku;
  const kandidat = z ? (typeof z.leads === "function" ? z.leads() : z.leads) : null;
  return Array.isArray(kandidat) ? kandidat : [];
}

function jmenoFirmy(db, id) {
  if (!id) return "";
  const firmy = Array.isArray(db.li_companies) ? db.li_companies : [];
  const firma = firmy.find((x) => x && x.id === id);
  return (firma && (firma.name || firma.jmeno)) || "";
}

/* Stav pochazi z datoveho modelu (NEW az CLOSED), neni to UI vymysl. */
function stav(lead) {
  return String(lead?.stage || "NEW");
}

function jeNovy(lead) {
  return stav(lead).toLocaleUpperCase() === "NEW";
}

function cekaNaOko(lead) {
  return Boolean(
    lead && (lead.reply_needs_review === true || lead.opener_status === "draft" || lead.opener_status === "review"),
  );
}

function jeUzavreny(lead) {
  const s = stav(lead).toLocaleUpperCase();
  return s === "CLOSED" || s === "REPLIED";
}

/* Jeden radek seznamu. Vsechny texty pochazeji z police leadu a firem. */
function polozka(db, lead) {
  const podtitulek = [lead.title, jmenoFirmy(db, lead.company_id)]
    .filter(Boolean)
    .map(String)
    .join(" / ");
  return {
    id: lead.id,
    title: String(lead.full_name || lead.title || lead.id || "Lead"),
    subtitle: podtitulek,
    value: "",
    chip: stav(lead),
  };
}

export default function AutomationLeadsWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const radky = nactiLeady(db);

  /* Ctyri KPI pocitaji tyto radky, zadne z nich neni pevne dane cislo. */
  const novych = radky.filter(jeNovy).length;
  const ceka = radky.filter(cekaNaOko).length;
  const uzavrenych = radky.filter(jeUzavreny).length;

  return (
    <main data-view="automation-leads" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Leads
      </Typography>
      <Box className="d84-view-body">
        <Box
          sx={{
            gridColumn: "1 / -1",
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" },
          }}
        >
          <KpiCard label="Leads" value={radky.length} hint="In the outreach queue" tone="accent" />
          <KpiCard label="New" value={novych} hint="Not contacted yet" />
          <KpiCard label="Needs review" value={ceka} hint="Opener or reply awaiting a check" />
          <KpiCard label="Closed" value={uzavrenych} hint="Replied or finished" />
        </Box>

        {radky.length === 0 ? (
          <Box sx={{ gridColumn: "1 / -1" }}>
            <EmptyState
              title="No leads found."
              detail="Leads from the outreach queue appear here once synchronized."
            />
          </Box>
        ) : (
          <React.Fragment>
            <Box sx={{ gridColumn: "1 / -1" }}>
              <ProgressRow label="New leads" value={novych} max={radky.length} />
            </Box>
            <Box sx={{ gridColumn: "1 / -1" }}>
              <Section title="Outreach queue">
                <DataList
                  items={radky.map((lead) => polozka(db, lead))}
                  empty={{ title: "No leads found." }}
                />
              </Section>
            </Box>
          </React.Fragment>
        )}
      </Box>
    </main>
  );
}
