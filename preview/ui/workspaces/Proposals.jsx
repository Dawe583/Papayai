/* D84 - Proposals. Seznam nabídek se status chips.
   Data čtena výhradně z window.Etalon.data.db, žádné vymyšlené položky. */
import React from "react";
import { Box, Chip, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList, ProgressRow } from "../components";

/* Popisky stavů nabídky. Klíče jsou řetězce, které do db zapisuje data.js. */
const STAVY = {
  rozepsaná: "Draft",
  odeslaná: "Sent",
  přijatá: "Accepted",
  odmítnutá: "Declined",
};

/* Barva chipu odvozená ze stavu, nic víc než mapa na MUI barevný token. */
function barvaStavu(stav) {
  if (stav === "přijatá") return "success";
  if (stav === "odmítnutá") return "error";
  if (stav === "odeslaná") return "info";
  return "default";
}

function cz(v) {
  return v ? new Intl.NumberFormat("en-US").format(v) : "-";
}

function jmenoKlienta(db, id) {
  if (!id) return "Unassigned";
  const k = (Array.isArray(db.klienti) ? db.klienti : []).find((x) => x && x.id === id);
  return (k && (k.jmeno || k.nazev || k.firma)) || String(id);
}

export default function ProposalsWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const rows = Array.isArray(db.nabidky) ? db.nabidky.slice() : [];
  const odeslane = rows.filter((n) => n && n.stav && n.stav !== "rozepsaná").length;
  const prijate = rows.filter((n) => n && n.stav === "přijatá").length;

  return (
    <main data-view="nabidky" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Proposals
      </Typography>
      <Box className="d84-view-body">
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
            gap: 2,
          }}
        >
          <KpiCard label="Total" value={rows.length} />
          <KpiCard label="Sent" value={odeslane} />
          <KpiCard label="Accepted" value={prijate} tone="accent" />
        </Box>
        <Section title="All proposals">
          {rows.length ? (
            <Box className="d84-list" data-ui="data-list">
              {rows.map((n, i) => (
                <Box data-ui="data-list-item" className="d84-list-item" key={n.id || i}>
                  <Box className="d84-list-main">
                    <Typography variant="body1">Proposal for {jmenoKlienta(db, n.klient)}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {n.odeslano ? `Sent ${n.odeslano}` : "Not sent yet"}
                    </Typography>
                  </Box>
                  <Typography variant="body2" className="d84-list-value">{cz(n.cena)}</Typography>
                  <Chip
                    size="small"
                    color={barvaStavu(n.stav)}
                    label={STAVY[n.stav] || n.stav || "Unknown"}
                    data-ui="status-chip"
                  />
                </Box>
              ))}
            </Box>
          ) : (
            <EmptyState
              title="No proposals yet."
              detail="Proposals you send to clients appear here."
            />
          )}
        </Section>
      </Box>
    </main>
  );
}
