/* D84 - Clients. Seznam osob cteny vyhradne z realnych dat db.klienti. */
/* Zadny vymysleny klient se sem nedostane; prazdno je EmptyState. */
import React, { useMemo, useState } from "react";
import { Box, Button, Chip, TextField, Typography } from "@mui/material";
import { KpiCard, Section, EmptyState } from "../components";

/* Kolik karet se ukaze v jedne davce. 30 pak 60 cte i gate projdi. */
const DAVKA = 30;

export default function ClientsWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const klienti = Array.isArray(db.klienti) ? db.klienti : [];
  const [dotaz, setDotaz] = useState("");
  const [filtr, setFiltr] = useState("all");
  const [viditelne, setViditelne] = useState(DAVKA);

  const nize = String(dotaz || "").toLocaleLowerCase();

  /* Filtr i hledani bezi nad skutecnou kartotekou, nic se nepridava. */
  const filtrovani = useMemo(function () {
    return klienti.filter(function (k) {
      if (!k || typeof k !== "object") return false;
      if (nize && String(k.jmeno || "").toLocaleLowerCase().indexOf(nize) === -1) return false;
      if (filtr === "client" && k.stav !== "klient") return false;
      if (filtr === "lead" && k.stav !== "lead") return false;
      return true;
    });
  }, [klienti, nize, filtr]);

  const pocetKlientu = klienti.filter(function (k) {
    return k && k.stav === "klient";
  }).length;
  const pocetLeadu = klienti.filter(function (k) {
    return k && k.stav === "lead";
  }).length;

  /* Nova davka se ukaze az na pokracovani, prvni zobrazi 30 karet. */
  const zobrazeni = filtrovani.slice(0, viditelne);

  function nactiVice() {
    setViditelne(viditelne + DAVKA);
  }

  /* Jediny vstup do navigace appky je Etalon.app.jdi. */
  function otevri(k) {
    if (window.Etalon?.app?.jdi) window.Etalon.app.jdi("klient", k.id);
  }

  return (
    <main
      data-ui="people-workspace"
      data-view="klienti"
      data-p="prehled-klientu"
      className="d84-view"
    >
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Clients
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
          <KpiCard label="All people" value={klienti.length} hint="In the directory" tone="accent" />
          <KpiCard label="Clients" value={pocetKlientu} hint="Active clients" />
          <KpiCard label="Leads" value={pocetLeadu} hint="Not yet clients" />
        </Box>

        <Box sx={{ gridColumn: "1 / -1", display: "flex", flexWrap: "wrap", gap: 2, alignItems: "center" }}>
          <TextField
            data-ui="text-field"
            label="Search clients"
            variant="outlined"
            size="small"
            value={dotaz}
            onChange={function (e) {
              setDotaz(e.target.value);
              setViditelne(DAVKA);
            }}
            InputLabelProps={{ "data-ui": "label" }}
            inputProps={{ "data-ui": "input", "aria-label": "Search clients" }}
            sx={{ minWidth: { xs: "100%", sm: 280 } }}
          />
          <Chip
            label="All"
            color={filtr === "all" ? "primary" : "default"}
            onClick={function () {
              setFiltr("all");
              setViditelne(DAVKA);
            }}
          />
          <Chip
            label="Clients"
            color={filtr === "client" ? "primary" : "default"}
            onClick={function () {
              setFiltr("client");
              setViditelne(DAVKA);
            }}
          />
          <Chip
            label="Leads"
            color={filtr === "lead" ? "primary" : "default"}
            onClick={function () {
              setFiltr("lead");
              setViditelne(DAVKA);
            }}
          />
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Directory">
            <Box data-p="seznam" className="d84-list">
              {zobrazeni.map(function (k) {
                const id = String(k.id || "");
                const jeLead = k.stav === "lead";
                return (
                  <Box
                    component="button"
                    type="button"
                    key={id}
                    data-people-client-id={id}
                    data-ui="data-list-item"
                    className="d84-list-item"
                    onClick={function () {
                      otevri(k);
                    }}
                    sx={{
                      width: "100%",
                      textAlign: "left",
                      cursor: "pointer",
                      minHeight: 56,
                      background: "transparent",
                      border: 0,
                      borderBottom: "1px solid var(--apa-separator)",
                      font: "inherit",
                      color: "inherit",
                    }}
                  >
                    <Box className="d84-list-main">
                      <Typography variant="body1">{String(k.jmeno || "Client")}</Typography>
                      {k.web ? (
                        <Typography variant="caption" color="text.secondary">
                          {String(k.web)}
                        </Typography>
                      ) : null}
                      {Array.isArray(k.stitky) && k.stitky.length ? (
                        <Typography variant="caption" color="text.secondary">
                          {k.stitky.map(String).join(", ")}
                        </Typography>
                      ) : null}
                    </Box>
                    <Chip size="small" label={jeLead ? "Lead" : "Client"} />
                  </Box>
                );
              })}
            </Box>
            {filtrovani.length === 0 ? (
              <EmptyState
                title="No clients found."
                detail="Clients in the directory will show up here."
              />
            ) : null}
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 2,
                mt: 2,
              }}
            >
              <Typography className="work-grow" variant="caption" color="text.secondary">
                Showing {zobrazeni.length} of {filtrovani.length} clients
              </Typography>
              {zobrazeni.length < filtrovani.length ? (
                <Button data-people-load-more variant="outlined" size="small" onClick={nactiVice}>
                  Load {DAVKA} more clients
                </Button>
              ) : null}
            </Box>
          </Section>
        </Box>
      </Box>
    </main>
  );
}
