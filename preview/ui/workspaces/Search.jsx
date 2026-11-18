/* D84 - Search. Hledani bezi nad realnymi daty, prazdny vysledek je EmptyState. */
/* Zadny vysledek se nevyrobi, zadny vymysleny zaznam se neukaze. */
import React, { useMemo, useState } from "react";
import { Box, IconButton, Typography } from "@mui/material";
import { Close } from "@mui/icons-material";
import { EmptyState, Section, DataList } from "../components";

/* Uzky vyber policek, aby hledani zustalo rychle i na velke kartotece. */
const STROP = 20;

export default function SearchWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const [dotaz, setDotaz] = useState("");
  const q = String(dotaz || "").trim().toLocaleLowerCase();

  const vysledky = useMemo(function () {
    if (!q) return [];
    const out = [];

    (Array.isArray(db.klienti) ? db.klienti : []).forEach(function (k) {
      if (k && String(k.jmeno || "").toLocaleLowerCase().indexOf(q) !== -1) {
        out.push({ id: "klient-" + k.id, title: String(k.jmeno || "Client"), subtitle: "Client" });
      }
    });
    (Array.isArray(db.zakazky) ? db.zakazky : []).forEach(function (z) {
      if (z && String(z.nazev || "").toLocaleLowerCase().indexOf(q) !== -1) {
        out.push({ id: "zakazka-" + z.id, title: String(z.nazev || "Job"), subtitle: "Job" });
      }
    });
    (Array.isArray(db.ukoly) ? db.ukoly : []).forEach(function (u) {
      if (u && String(u.text || "").toLocaleLowerCase().indexOf(q) !== -1) {
        out.push({ id: "ukol-" + u.id, title: String(u.text || "Task"), subtitle: "Task" });
      }
    });
    (Array.isArray(db.kontakty) ? db.kontakty : []).forEach(function (k, i) {
      if (k && String(k.jmeno || "").toLocaleLowerCase().indexOf(q) !== -1) {
        out.push({ id: "kontakt-" + (k.id || i), title: String(k.jmeno || "Contact"), subtitle: "Contact" });
      }
    });

    return out.slice(0, STROP);
  }, [db, q]);

  return (
    <main data-view="hledani" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Search
      </Typography>
      <Box className="d84-view-body">
        <Box data-ui="text-field" sx={{ gridColumn: "1 / -1" }}>
          <Typography component="label" data-ui="label" variant="caption" htmlFor="d84-search-input">
            Search everything
          </Typography>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              mt: 1,
              px: 2,
              minHeight: 48,
              border: "1px solid",
              borderColor: "divider",
              borderRadius: "var(--apa-radius-control)",
              background: "var(--apa-surface-2)",
            }}
          >
            <Box
              component="input"
              id="d84-search-input"
              data-ui="input"
              type="search"
              value={dotaz}
              aria-label="Search"
              placeholder="Search clients, jobs, tasks"
              onChange={function (e) {
                setDotaz(e.target.value);
              }}
              sx={{
                flex: 1,
                minWidth: 0,
                border: 0,
                outline: "none",
                background: "transparent",
                font: "inherit",
                color: "inherit",
              }}
            />
            <IconButton
              data-ui="search-clear"
              aria-label="Clear search"
              size="small"
              disabled={!dotaz}
              onClick={function () {
                setDotaz("");
              }}
            >
              <Close fontSize="small" />
            </IconButton>
          </Box>
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Results">
            {vysledky.length ? (
              <DataList items={vysledky} />
            ) : (
              <EmptyState
                title="Nothing found."
                detail="Try a different search term."
              />
            )}
          </Section>
        </Box>
      </Box>
    </main>
  );
}
