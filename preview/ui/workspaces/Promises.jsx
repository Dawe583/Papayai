/* D84 - Promises. Jednoduchý seznam slibů rozdělený na otevřené a splněné.
   Čte pouze window.Etalon.data.db, žádná data se nevymyšlí. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList, ProgressRow } from "../components";

function jmenoKlienta(db, id) {
  if (!id) return "Unassigned";
  const k = (Array.isArray(db.klienti) ? db.klienti : []).find((x) => x && x.id === id);
  return (k && (k.jmeno || k.nazev || k.firma)) || String(id);
}

/* Převod jednoho slibu na položku seznamu. Všechny hodnoty pocházejí z db. */
function polozka(db, s) {
  const komu = jmenoKlienta(db, s.komu);
  return {
    id: s.id,
    title: s.text || "Promise",
    subtitle: s.termin ? `${komu}, due ${s.termin}` : komu,
    value: "",
    chip: s.splneno ? "Done" : "Open",
  };
}

export default function PromisesWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const rows = Array.isArray(db.sliby) ? db.sliby.slice() : [];
  const otevrene = rows.filter((s) => s && !s.splneno);
  const hotove = rows.filter((s) => s && s.splneno);

  return (
    <main data-view="sliby" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Promises
      </Typography>
      <Box className="d84-view-body">
        {rows.length === 0 ? (
          <EmptyState
            title="No promises yet."
            detail="Promises you make to clients appear here."
          />
        ) : (
          <React.Fragment>
            <Section title="Open">
              <DataList
                items={otevrene.map((s) => polozka(db, s))}
                empty={{ title: "Nothing open right now." }}
              />
            </Section>
            <Section title="Completed">
              <DataList
                items={hotove.map((s) => polozka(db, s))}
                empty={{ title: "Nothing completed yet." }}
              />
            </Section>
          </React.Fragment>
        )}
      </Box>
    </main>
  );
}
