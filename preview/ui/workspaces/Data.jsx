/* D84 - Data a zaloha. Pocet zaznamu cten vyhradne z realne db. */
/* Zadny vymysleny zaznam se sem nedostane, vse jde pres window.Etalon.data. */
import React, { useRef, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import { KpiCard, Section } from "../components";

/* Pocet polozek kolekce. Chybejici kolekce neni chyba, ale nula. */
function pocet(db, klic) {
  return Array.isArray(db[klic]) ? db[klic].length : 0;
}

/* Export jednim souborem ven. Text dava datova vrstva, ne obrazovka. */
function exportuj(setStav) {
  const D = window.Etalon?.data;
  if (!D || typeof D.export !== "function") {
    setStav("Export is not available in this build.");
    return;
  }
  try {
    const text = D.export();
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const odkaz = document.createElement("a");
    odkaz.href = url;
    odkaz.download = "papayai-backup.json";
    document.body.appendChild(odkaz);
    odkaz.click();
    odkaz.remove();
    URL.revokeObjectURL(url);
    setStav("Backup exported.");
  } catch (e) {
    setStav("Export failed.");
  }
}

/* Import cte vybrany soubor a predhozi text datove vrstve. */
function importuj(text, setStav) {
  const D = window.Etalon?.data;
  if (!D || typeof D.import !== "function") {
    setStav("Import is not available in this build.");
    return;
  }
  try {
    D.import(text);
    setStav("Backup imported.");
  } catch (e) {
    setStav("Import failed. The file was not changed.");
  }
}

export default function DataWorkspace() {
  /* Jeden pametni obraz dat. Zmena stavu jen u zapisu, ne u cteni. */
  const db = (window.Etalon?.data?.db) || {};
  const [stav, setStav] = useState("Ready.");
  const soubor = useRef(null);

  const naSoubor = function (udalost) {
    const vybrany = udalost.target.files && udalost.target.files[0];
    if (!vybrany) return;
    vybrany
      .text()
      .then(function (text) {
        importuj(text, setStav);
      })
      .catch(function () {
        setStav("Could not read the file.");
      });
    udalost.target.value = "";
  };

  return (
    <main data-view="data" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Data and backup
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
          <KpiCard label="Jobs" value={pocet(db, "zakazky")} hint="Records" />
          <KpiCard label="Clients" value={pocet(db, "klienti")} hint="Records" />
          <KpiCard label="Payments" value={pocet(db, "platby")} hint="Records" />
          <KpiCard label="Proposals" value={pocet(db, "nabidky")} hint="Records" />
          <KpiCard label="Notes" value={pocet(db, "zapisy")} hint="Records" />
          <KpiCard label="Promises" value={pocet(db, "sliby")} hint="Records" />
        </Box>
        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Backup">
            <Box
              sx={{
                borderRadius: 3,
                p: { xs: 3, sm: 4 },
                border: "1px solid",
                borderColor: "divider",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 2,
              }}
            >
              <Button
                variant="contained"
                data-akce="export"
                onClick={function () {
                  exportuj(setStav);
                }}
              >
                Export backup
              </Button>
              <Button
                variant="outlined"
                data-akce="import"
                onClick={function () {
                  if (soubor.current) soubor.current.click();
                }}
              >
                Import backup
              </Button>
              <input
                ref={soubor}
                type="file"
                accept="application/json,.json"
                onChange={naSoubor}
                hidden
                aria-hidden="true"
              />
              <Typography
                data-ui="backup-status"
                role="status"
                variant="body2"
                color="text.secondary"
                sx={{ flex: "1 1 16ch" }}
              >
                {stav}
              </Typography>
            </Box>
          </Section>
        </Box>
      </Box>
    </main>
  );
}
