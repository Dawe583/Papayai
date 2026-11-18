/* D84 uzel B - Pipeline. Sloupce fazi ctene z db.zakazky, bez vymyslenych dat. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList } from "../components";

/* Pracovni faze z preview/data.js:137. Faze paid a care uz do pipeline
   nepatri, proto se v seznamu sloupcu nezobrazuji. */
const FAZE = ["inquiry", "call", "proposal", "deposit", "build", "handover", "paid", "care"];
const AKTIVNI = FAZE.slice(0, 6);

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

export default function PipelineWorkspace() {
  const db = dbData();
  const seznam = Array.isArray(db.zakazky) ? db.zakazky : [];
  const aktivni = seznam.filter((z) => Number(z.faze) < 6);
  const prodej = aktivni.filter((z) => Number(z.faze) < 4);
  const dodavka = aktivni.filter((z) => Number(z.faze) >= 4);
  const objem = aktivni.reduce((suma, z) => suma + (Number(z.cena) || 0), 0);

  const sloupce = AKTIVNI.map((nazev, index) => {
    const radky = aktivni.filter((z) => Number(z.faze) === index);
    return {
      nazev,
      index,
      celkem: radky.reduce((suma, z) => suma + (Number(z.cena) || 0), 0),
      items: radky.map((z) => ({
        id: z.id,
        title: `${z.cislo || ""} ${z.nazev || "Job"}`.trim(),
        subtitle: jmenoKlienta(db, z.klient) || z.typ || "",
        value: penize(z.cena),
      })),
    };
  });

  return (
    <main data-view="pipeline" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Pipeline
      </Typography>
      <Box className="d84-view-body">
        <KpiCard label="In pipeline" value={aktivni.length} hint="Active work phases" tone="accent" />
        <KpiCard label="Sales" value={prodej.length} hint="Inquiry to deposit" />
        <KpiCard label="Delivery" value={dodavka.length} hint="Build and handover" />
        <KpiCard label="Open value" value={penize(objem)} hint="Agreed value in pipeline" />

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Stages">
            {aktivni.length ? (
              <Box
                sx={{
                  display: "flex",
                  gap: "var(--apa-s2)",
                  overflowX: "auto",
                  paddingBottom: "var(--apa-s1)",
                  alignItems: "flex-start",
                }}
              >
                {sloupce.map((sloupec) => (
                  <Box
                    key={sloupec.nazev}
                    component="section"
                    aria-label={`${sloupec.nazev} stage`}
                    sx={{
                      flex: "0 0 min(320px, 86vw)",
                      minWidth: 0,
                      borderRadius: "var(--apa-radius-card)",
                      border: "1px solid var(--apa-separator)",
                      bgcolor: "var(--apa-surface-2)",
                      padding: "var(--apa-s2)",
                    }}
                  >
                    <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "var(--apa-s1)" }}>
                      <Typography component="h2" variant="h2">{sloupec.nazev}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {sloupec.items.length} jobs
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {penize(sloupec.celkem)}
                    </Typography>
                    <Box sx={{ marginTop: "var(--apa-s2)" }}>
                      {sloupec.items.length ? (
                        <DataList items={sloupec.items} />
                      ) : (
                        <Typography variant="body2" color="text.secondary">
                          No jobs in this stage.
                        </Typography>
                      )}
                    </Box>
                  </Box>
                ))}
              </Box>
            ) : (
              <EmptyState
                title="The pipeline is empty."
                detail="New jobs enter at inquiry and move through the stages as work progresses."
              />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
