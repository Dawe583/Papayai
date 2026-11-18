/* D84 - Library. Ulazene poznamky a zaznamy cte vyhradne z realnych dat
   v window.Etalon.data.db. Zadny vymysleny zaznam se sem nedostane. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { DataList, EmptyState, Section } from "../components";

/* Casove razitko zapsane v milisekundach na YYYY-MM-DD, aby popisek
   sedel s ostatnimi obrazovkami a nepotreboval zadnou knihovnu. */
function datumZ(cas) {
  if (!cas) return "";
  const d = new Date(cas);
  if (Number.isNaN(d.getTime())) return "";
  const mesic = String(d.getMonth() + 1).padStart(2, "0");
  const den = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + mesic + "-" + den;
}

/* Druh deniku je v datech cesky, v rozhrani anglicky. Mapa je uplna
   pro vsechny DRUHY_AKTIVITY, neznamy druh spadne na obecnou znacku. */
const DRUH_EN = {
  hovor: "Call",
  schuzka: "Meeting",
  mail: "Mail",
  poznamka: "Note",
  stav: "Update",
};

/* Prvni radek textu jako nadpis, zbytek nechava DataList na popisku. */
function prvniRadek(text, limit) {
  return String(text || "")
    .split("\n")[0]
    .slice(0, limit);
}

export default function LibraryWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const zapisy = Array.isArray(db.zapisy) ? db.zapisy : [];
  const aktivity = Array.isArray(db.aktivity) ? db.aktivity : [];

  /* Poznamky: text je kratky nadpis, prepis plny zaznam. Razeni
   od nejnovejsiho, aby se stary obsah nevracel na vrchol. */
  const poznamky = zapisy
    .slice()
    .sort(function (a, b) {
      return (b.cas || 0) - (a.cas || 0);
    })
    .map(function (w) {
      const titulek = prvniRadek(w.text || w.prepis || "Note", 120);
      return {
        id: w.id,
        title: titulek || "Note",
        subtitle: datumZ(w.cas) || "Saved note",
        chip: w.zdroj === "hlas" ? "Voice" : "Typed",
      };
    });

  /* Clipy: zaznamy deniku s textem. Znacka nese druh, ne barvu,
   aby stav nezel jen z odstinu (HIG Inclusive color). */
  const clipy = aktivity
    .filter(function (a) {
      return a && a.text;
    })
    .slice()
    .sort(function (a, b) {
      return String(b.kdy || b.cas || "").localeCompare(String(a.kdy || a.cas || ""));
    })
    .map(function (a) {
      return {
        id: a.id,
        title: prvniRadek(a.text, 120) || "Clip",
        subtitle: a.kdy ? String(a.kdy) : datumZ(a.cas) || "Saved clip",
        chip: DRUH_EN[a.druh] || "Clip",
      };
    });

  const celkem = poznamky.length + clipy.length;

  return (
    <main data-view="knihovna" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Library
      </Typography>
      <Box className="d84-view-body">
        <Box sx={{ gridColumn: "1 / -1" }}>
          {celkem === 0 ? (
            <EmptyState
              title="Your library is empty."
              detail="Saved notes and clipped entries will show up here."
            />
          ) : (
            <Box sx={{ display: "grid", gap: 3 }}>
              {poznamky.length > 0 ? (
                <Section title="Saved notes">
                  <DataList
                    items={poznamky}
                    empty={{ title: "Your library is empty." }}
                  />
                </Section>
              ) : null}
              {clipy.length > 0 ? (
                <Section title="Saved clips">
                  <DataList
                    items={clipy}
                    empty={{ title: "Your library is empty." }}
                  />
                </Section>
              ) : null}
            </Box>
          )}
        </Box>
      </Box>
    </main>
  );
}
