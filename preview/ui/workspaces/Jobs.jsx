/* D84 uzel B - Jobs. Data cte z window.Etalon.data.db, zadna vymyslena data. */
import React, { useMemo, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList } from "../components";

/* Faze zakazky z preview/data.js:137. Neni to vymysleny obsah, ale pocet
   fazi ctany z konvence datoveho modelu. */
const FAZE = ["inquiry", "call", "proposal", "deposit", "build", "handover", "paid", "care"];

/* Filter je jen pohled na seznam, zadny novy zaznam nevznikne. */
const FILTERS = [
  ["all", "All"],
  ["open", "Open"],
  ["paid", "Paid"],
];

function dbData() {
  return (window.Etalon?.data?.db) || {};
}

function jobs(db) {
  return Array.isArray(db.zakazky) ? db.zakazky : [];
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

export default function JobsWorkspace() {
  const db = dbData();
  const seznam = jobs(db);
  const [filter, setFilter] = useState("all");

  const otevrene = seznam.filter((z) => Number(z.faze) < 6);
  const veVyrobe = seznam.filter((z) => Number(z.faze) === 4 || Number(z.faze) === 5);
  const zaplacene = seznam.filter((z) => Number(z.faze) >= 6);

  const filtered = useMemo(() => {
    if (filter === "open") return otevrene;
    if (filter === "paid") return zaplacene;
    return seznam;
  }, [filter, seznam, otevrene, zaplacene]);

  const items = filtered.map((z) => ({
    id: z.id,
    title: `${z.cislo || ""} ${z.nazev || "Job"}`.trim(),
    subtitle: [jmenoKlienta(db, z.klient), z.typ].filter(Boolean).join(" / "),
    value: penize(z.cena),
    chip: FAZE[Number(z.faze)] || "unknown",
  }));

  return (
    <main data-view="zakazky" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Jobs
      </Typography>
      <Box className="d84-view-body">
        <KpiCard label="Total jobs" value={seznam.length} hint="All jobs on the bench" tone="accent" />
        <KpiCard label="Open" value={otevrene.length} hint="Before payment" />
        <KpiCard label="In delivery" value={veVyrobe.length} hint="Build and handover" />
        <KpiCard label="Paid" value={zaplacene.length} hint="Paid or in care" />

        <Box
          role="group"
          aria-label="Filter jobs"
          className="d84-segmented"
          sx={{
            gridColumn: "1 / -1",
            display: "flex",
            flexWrap: "wrap",
            gap: "var(--apa-s1)",
          }}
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
          <Section
            title="Job list"
            action={
              <Button
                component="a"
                href="#nova"
                sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)" }}
              >
                New job
              </Button>
            }
          >
            {items.length ? (
              <DataList items={items} />
            ) : (
              <EmptyState
                title="No jobs yet."
                detail="The first inquiry you log appears here with its phase and value."
                action={
                  <Button
                    component="a"
                    href="#nova"
                    variant="contained"
                    sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)" }}
                  >
                    New job
                  </Button>
                }
              />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
