/* D84 uzel B - Board. Deska zakazek, vse se cte z db, nic neni vymysleno. */
import React, { useMemo, useState } from "react";
import { Box, Button, Card, CardContent, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, ProgressRow } from "../components";

const FAZE = ["inquiry", "call", "proposal", "deposit", "build", "handover", "paid", "care"];

/* Rozsahy odpovidaji fazim z preview/data.js:137. Jsou to jen filtry
   pohledu na desku, zadne nove business stavy. */
const ROZSAHY = {
  all: [0, 1, 2, 3, 4, 5, 6, 7],
  sales: [0, 1, 2, 3],
  delivery: [4, 5, 6, 7],
};

const FILTERS = [
  ["all", "All"],
  ["sales", "Sales"],
  ["delivery", "Delivery"],
];

function dbData() {
  return (window.Etalon?.data?.db) || {};
}

function jmenoKlienta(db, id) {
  const list = Array.isArray(db.klienti) ? db.klienti : [];
  const k = list.find((item) => item && item.id === id);
  return k && k.jmeno ? k.jmeno : "";
}

function penize(value) {
  const castka = Number(value) || 0;
  return `${new Intl.NumberFormat("en-US").format(castka)} K\u010d`;
}

export default function BoardWorkspace() {
  const db = dbData();
  const seznam = Array.isArray(db.zakazky) ? db.zakazky : [];
  const [filter, setFilter] = useState("all");
  const rozsah = ROZSAHY[filter] || ROZSAHY.all;

  const dokoncene = seznam.filter((z) => Number(z.faze) >= 5).length;
  const aktivni = seznam.filter((z) => Number(z.faze) < 6).length;

  const sloupce = useMemo(
    () =>
      FAZE.map((nazev, index) => {
        const radky = seznam.filter((z) => Number(z.faze) === index);
        return {
          nazev,
          index,
          radky,
          objem: radky.reduce((suma, z) => suma + (Number(z.cena) || 0), 0),
        };
      }).filter((sloupec) => rozsah.includes(sloupec.index)),
    [seznam, filter, rozsah]
  );

  return (
    <main data-view="board" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Board
      </Typography>
      <Box className="d84-view-body">
        <KpiCard label="Jobs" value={seznam.length} hint="All recorded jobs" tone="accent" />
        <KpiCard label="Active" value={aktivni} hint="Before payment" />
        <KpiCard label="Completed" value={dokoncene} hint="Handover and later" />
        <KpiCard label="Board value" value={penize(seznam.reduce((suma, z) => suma + (Number(z.cena) || 0), 0))} hint="Agreed value" />

        <Box
          role="group"
          aria-label="Filter board"
          sx={{ gridColumn: "1 / -1", display: "flex", flexWrap: "wrap", gap: "var(--apa-s1)" }}
        >
          {FILTERS.map(([value, label]) => (
            <Button
              key={value}
              type="button"
              data-ui="segmented-option"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              sx={{
                minHeight: "var(--apa-touch)",
                borderRadius: "var(--apa-radius-control)",
                border: "1px solid var(--apa-separator)",
                bgcolor: filter === value ? "var(--apa-accent)" : "var(--apa-surface-2)",
                color: filter === value ? "var(--apa-accent-contrast)" : "var(--apa-text)",
              }}
            >
              {label}
            </Button>
          ))}
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Completion">
            <ProgressRow label="Jobs past handover" value={dokoncene} max={seznam.length} />
          </Section>
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Board">
            {seznam.length ? (
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 260px), 1fr))",
                  gap: "var(--apa-s2)",
                  alignItems: "start",
                }}
              >
                {sloupce.map((sloupec) => (
                  <Card
                    key={sloupec.nazev}
                    component="section"
                    variant="outlined"
                    aria-label={`${sloupec.nazev} column`}
                    sx={{ borderRadius: "var(--apa-radius-card)", bgcolor: "var(--apa-surface-2)" }}
                  >
                    <CardContent>
                      <Box sx={{ display: "flex", justifyContent: "space-between", gap: "var(--apa-s1)" }}>
                        <Typography component="h2" variant="h2">{sloupec.nazev}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {sloupec.radky.length}
                        </Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        {penize(sloupec.objem)}
                      </Typography>
                      <Box sx={{ display: "grid", gap: "var(--apa-s1)", marginTop: "var(--apa-s2)" }}>
                        {sloupec.radky.length ? (
                          sloupec.radky.map((z) => (
                            <Box
                              key={z.id}
                              data-ui="data-list-item"
                              sx={{
                                borderRadius: "var(--apa-radius-control)",
                                border: "1px solid var(--apa-separator)",
                                borderLeft: "3px solid var(--apa-accent)",
                                bgcolor: "var(--apa-surface)",
                                padding: "var(--apa-s2)",
                                minWidth: 0,
                              }}
                            >
                              <Typography variant="body1">{`${z.cislo || ""} ${z.nazev || "Job"}`.trim()}</Typography>
                              <Typography variant="caption" color="text.secondary">
                                {jmenoKlienta(db, z.klient) || z.typ || "No client linked"}
                              </Typography>
                              <Typography variant="body2">{penize(z.cena)}</Typography>
                            </Box>
                          ))
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            No jobs in this column.
                          </Typography>
                        )}
                      </Box>
                    </CardContent>
                  </Card>
                ))}
              </Box>
            ) : (
              <EmptyState title="The board is empty." detail="Jobs appear on the board as soon as one is logged." />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
