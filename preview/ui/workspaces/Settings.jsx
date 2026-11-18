/* D84 - Settings. Tri karty vychazeji vyhradne z realneho stavu. */
/* Zadny vymysleny zaznam se sem nedostane, vse cte z window.Etalon. */
import React, { useState } from "react";
import { Box, Button, Card, CardContent, Typography } from "@mui/material";
import { KpiCard } from "../components";

/* Moznosti vzhledu. Interni hodnota je mala, UI popisek anglicky. */
const MOZNOSTI = [
  { hodnota: "system", popisek: "System" },
  { hodnota: "light", popisek: "Light" },
  { hodnota: "dark", popisek: "Dark" },
];

/* Pocatek odvozime z realne tridy na tele, kterou pouziva i AppShell.
   Neni-li tmava trida pritomna, vychazime z systemoveho nastaveni. */
function pocatecniVzhled() {
  if (typeof document === "undefined" || !document.body) return "system";
  return document.body.classList.contains("skin-noc") ? "dark" : "system";
}

export default function SettingsWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const ucet = window.Etalon?.ucet || {};
  const [vzhled, setVzhled] = useState(pocatecniVzhled);

  /* Pocet skutecne nactenych zaznamu v pameti. Interni klice zacina-
   * ji podtrzitkem a nejsou to uzivatelska data, proto je preskocime. */
  const celkem = Object.keys(db).reduce(function (soucet, klic) {
    if (klic.charAt(0) === "_" || !Array.isArray(db[klic])) return soucet;
    return soucet + db[klic].length;
  }, 0);

  const prihlasen = typeof ucet.mam === "function" ? !!ucet.mam() : false;
  const kdo = typeof ucet.kdo === "function" ? ucet.kdo() : {};
  const mail = typeof kdo?.mail === "string" ? kdo.mail : "";

  /* Zmena vzhledu prepne realnou tridu na tele, stejne jako ji prepina
     AppShell. Neni to odpojeny prepinac, zadny stav se nevymysli. */
  function nastavVzhled(hodnota) {
    setVzhled(hodnota);
    if (typeof document === "undefined" || !document.body) return;
    let tmavy = hodnota === "dark";
    if (hodnota === "system" && typeof window !== "undefined" && window.matchMedia) {
      tmavy = window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    document.body.classList.toggle("skin-noc", tmavy);
  }

  const popisek = MOZNOSTI.find(function (m) {
    return m.hodnota === vzhled;
  })?.popisek || "System";

  return (
    <main data-view="nastaveni" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Settings
      </Typography>
      <Box className="d84-view-body">
        {/* Karta vzhledu pouziva MUI Card, aby pojala ovladac. Ostatni
            dve pouzivaji KpiCard, vsechny tri nesou data-ui metric-card. */}
        <Card data-ui="metric-card" className="d84-kpi" variant="outlined">
          <CardContent>
            <Typography data-ui="metric-card-label" variant="caption" color="text.secondary" className="d84-kpi-label">
              Appearance
            </Typography>
            <Typography data-ui="metric-card-value" variant="h1" className="d84-kpi-value">
              {popisek}
            </Typography>
            <Box
              role="group"
              aria-label="Appearance"
              sx={{
                display: "flex",
                gap: "2px",
                mt: 2,
                p: "3px",
                borderRadius: 999,
                backgroundColor: "var(--apa-surface)",
              }}
            >
              {MOZNOSTI.map(function (moznost) {
                const vybrano = moznost.hodnota === vzhled;
                return (
                  <Button
                    key={moznost.hodnota}
                    type="button"
                    data-ui="segmented-option"
                    data-value={moznost.hodnota}
                    aria-pressed={vybrano}
                    onClick={function () {
                      nastavVzhled(moznost.hodnota);
                    }}
                    sx={{
                      flex: 1,
                      minHeight: 40,
                      px: 1.5,
                      borderRadius: 999,
                      fontSize: "0.8125rem",
                      color: vybrano ? "var(--apa-accent-contrast)" : "var(--apa-text-secondary)",
                      backgroundColor: vybrano ? "var(--apa-accent)" : "transparent",
                      "&:hover": {
                        backgroundColor: vybrano ? "var(--apa-accent)" : "var(--apa-surface-2)",
                      },
                    }}
                  >
                    {moznost.popisek}
                  </Button>
                );
              })}
            </Box>
            <Typography data-ui="metric-card-hint" variant="caption" color="text.secondary" className="d84-kpi-hint">
              Follow the system setting or choose a fixed theme.
            </Typography>
          </CardContent>
        </Card>

        <KpiCard
          label="Data and backup"
          value={celkem}
          hint="Supabase is the source of truth."
        />

        <KpiCard
          label="Connection"
          value={prihlasen ? "Connected" : "Not connected"}
          hint={prihlasen && mail ? mail : prihlasen ? "Account session is active." : "Sign in to sync data."}
        />
      </Box>
    </main>
  );
}
