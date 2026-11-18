/* D84 - Inbox (hromadka). Seznam nezarazenych zapsu cte vyhradne z realnych */
/* dat v window.Etalon.data.db. Zadny vymysleny zaznam se sem nedostane. */
import React, { useState } from "react";
import { Box, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import TextField from "@mui/material/TextField";
import { DataList, Section } from "../components";

/* Datum zapsu z casu (milisekundy). Neplatny cas se neukaze vubec, aby se */
/* v seznamu neobjevilo vymyslene "today" tam, kde data nic ne nesou. */
function datum(z) {
  if (!z || !z.cas) return "";
  const d = new Date(z.cas);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

/* Zdroj poznamky na displej. 'hlas' je hlasova poznamka, vse ostatni */
/* je text. Kody v datech zustavaji cesky, na displej idou anglicky. */
function zdrojLabel(z) {
  return z && z.zdroj === "hlas" ? "Voice" : "Text";
}

export default function InboxWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const [segment, setSegment] = useState("all");
  const [dotaz, setDotaz] = useState("");

  /* Nezarazene zapisy jsou Inbox. Nic se tady netvori, jen se cte a filtruje. */
  const ceka = Array.isArray(db.zapisy)
    ? db.zapisy.filter(function (z) { return z && !z.zarazeno; })
    : [];

  const odpovidaSegmentu = function (z) {
    if (segment === "voice") return z.zdroj === "hlas";
    if (segment === "text") return z.zdroj !== "hlas";
    return true;
  };

  const nalezne = function (z) {
    const q = dotaz.trim().toLowerCase();
    if (!q) return true;
    const text = String(z.text || "") + " " + String(z.prepis || "");
    return text.toLowerCase().indexOf(q) >= 0;
  };

  const viditelne = ceka
    .filter(odpovidaSegmentu)
    .filter(nalezne)
    .slice()
    .sort(function (a, b) { return (b.cas || 0) - (a.cas || 0); })
    .map(function (z) {
      return {
        id: z.id,
        title: String(z.text || (z.prepis ? z.prepis.split("\n")[0] : "") || "Note").slice(0, 80),
        subtitle: datum(z),
        value: z.navrh ? "Suggested" : "",
        chip: zdrojLabel(z),
      };
    });

  return (
    <main data-view="hromadka" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Inbox
      </Typography>
      <Box className="d84-view-body">
        <Box sx={{ gridColumn: "1 / -1", display: "grid", gap: 2 }}>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={segment}
            data-ui="segmented"
            aria-label="Filter inbox"
            onChange={function (e, value) { if (value) setSegment(value); }}
          >
            <ToggleButton value="all" data-ui="segmented-option" aria-label="All notes">
              All
            </ToggleButton>
            <ToggleButton value="voice" data-ui="segmented-option" aria-label="Voice notes">
              Voice
            </ToggleButton>
            <ToggleButton value="text" data-ui="segmented-option" aria-label="Text notes">
              Text
            </ToggleButton>
          </ToggleButtonGroup>

          <TextField
            size="small"
            fullWidth
            data-ui="text-field"
            label="Search inbox"
            value={dotaz}
            onChange={function (e) { setDotaz(e.target.value); }}
            inputProps={{ "data-ui": "text-field-input", "aria-label": "Search inbox" }}
          />
        </Box>

        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Waiting to sort">
            <DataList
              items={viditelne}
              empty={{
                title: ceka.length === 0 ? "Inbox zero. Nothing to sort." : "No matching notes.",
                detail: ceka.length === 0
                  ? "Captured notes land here until you file them."
                  : "Try another filter or search term.",
              }}
            />
          </Section>
        </Box>
      </Box>
    </main>
  );
}
