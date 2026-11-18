/* D84 uzel B - detail zakazky. Vse cte z db, zadny zaznam se nevymysli. */
import React from "react";
import { Box, Button, Card, CardContent, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList, ProgressRow } from "../components";

/* Faze zakazky z preview/data.js:137, pouzita jako popisek a rozsah. */
const FAZE = ["inquiry", "call", "proposal", "deposit", "build", "handover", "paid", "care"];

function dbData() {
  return (window.Etalon?.data?.db) || {};
}

function vybranaZakazka(db) {
  const seznam = Array.isArray(db.zakazky) ? db.zakazky : [];
  const hash = window.location.hash || "";
  const match = hash.match(/zakazka[/:]([\w-]+)/);
  const id = match && match[1];
  const z = id ? seznam.find((item) => item && item.id === id) : null;
  return z || seznam[0] || null;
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

export default function JobDetailWorkspace() {
  const db = dbData();
  const z = vybranaZakazka(db);

  if (!z) {
    return (
      <main data-view="zakazka" data-p="hlavni" className="d84-view">
        <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
          Job detail
        </Typography>
        <Box className="d84-view-body">
          <EmptyState
            title="No job selected."
            detail="Open Jobs and choose a job to see its detail."
            action={
              <Button
                component="a"
                href="#zakazky"
                variant="contained"
                sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)" }}
              >
                Back to Jobs
              </Button>
            }
          />
        </Box>
      </main>
    );
  }

  const fazeIndex = Number(z.faze) || 0;
  const fazeNazev = FAZE[fazeIndex] || "unknown";
  const klient = jmenoKlienta(db, z.klient);

  const prehled = [
    { id: "cislo", title: "Job number", subtitle: "Sequence in the job list", value: z.cislo || "" },
    { id: "nazev", title: "Name", subtitle: "What the job is called", value: z.nazev || "" },
    { id: "klient", title: "Client", subtitle: "Linked from the client list", value: klient || "None" },
    { id: "typ", title: "Kind of work", subtitle: "Service line", value: z.typ || "" },
    { id: "faze", title: "Phase", subtitle: "Current work phase", chip: fazeNazev },
    { id: "termin", title: "Deadline", subtitle: "Agreed delivery date", value: z.termin || "None" },
    { id: "krok", title: "Next step", subtitle: "What happens next", value: z.dalsiKrok || "None" },
  ].filter((item) => item.value !== "" || item.chip);

  const historie = Array.isArray(z.historie)
    ? z.historie.map((h, i) => ({
        id: `${z.id}-historie-${i}`,
        title: FAZE[Number(h.faze)] || "unknown",
        subtitle: "Phase change",
        value: h.kdy || "",
      }))
    : [];

  return (
    <main data-view="zakazka" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Job detail
      </Typography>
      <Box className="d84-view-body">
        <KpiCard label="Job price" value={penize(z.cena)} hint={z.cislo ? `Job ${z.cislo}` : "Job"} tone="accent" />
        <KpiCard label="Deposit" value={penize(z.zaloha)} hint="Paid upfront" />
        <KpiCard label="Estimate" value={penize(z.odhad)} hint="Hours estimate" />
        <KpiCard label="Phase" value={`${fazeIndex + 1} / ${FAZE.length}`} hint={fazeNazev} />

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Progress">
            <ProgressRow label={fazeNazev} value={fazeIndex + 1} max={FAZE.length} />
          </Section>
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Overview">
            <DataList items={prehled} />
          </Section>
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Next step">
            <Card variant="outlined" sx={{ borderRadius: "var(--apa-radius-card)", bgcolor: "var(--apa-surface-2)" }}>
              <CardContent>
                <Typography variant="body1">{z.dalsiKrok || "No next step is recorded for this job."}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {klient ? `Client: ${klient}` : "No client linked"}
                </Typography>
              </CardContent>
            </Card>
          </Section>
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Phase history">
            {historie.length ? (
              <DataList items={historie} />
            ) : (
              <EmptyState title="No phase changes yet." detail="The first move to another phase appears here." />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
