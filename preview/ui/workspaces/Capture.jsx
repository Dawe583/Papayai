/* D84 - Capture. Rychla poznamka (text nebo hlas) a seznam poslednich */
/* poznamek. Ctou se vyhradne z realnych dat v window.Etalon.data.db. */

import React, { useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  TextField,
  Typography,
} from "@mui/material";
import { Mic as MicIcon } from "@mui/icons-material";
import { Section, DataList } from "../components";

/* Klic razeni odpovida kliciCasu() v data.js: datum a cas jako text.
   Lexikograficky sestupny porad dava nejnovejsi zaznam napred. */
function klicCasu(a) {
  return String(a.kdy || "") + " " + String(a.cas || "");
}

export default function CaptureWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const [text, setText] = useState("");
  const [nahrava, setNahrava] = useState(false);

  /* Denik contenu aktivity; poznamka je jeden z jeho druhu. Zadny
     vymysleny zaznam se sem nedostane. */
  const aktivity = Array.isArray(db.aktivity) ? db.aktivity : [];
  const poznamky = aktivity
    .filter(function (a) {
      return a && a.druh === "poznamka";
    })
    .slice()
    .sort(function (a, b) {
      return klicCasu(b).localeCompare(klicCasu(a));
    })
    .slice(0, 8)
    .map(function (a) {
      const kdy = String(a.kdy || "");
      const cas = String(a.cas || "");
      return {
        id: a.id,
        title: String(a.text || "Note"),
        subtitle: cas ? kdy + " " + cas : kdy,
      };
    });

  /* Zapinac Record je jen mistni UI stav rendereru, nic se neuklada
     ani nezapisuje do db. Skutecny zapis patri appce pres D.zmen(). */
  function prepniNahravani() {
    setNahrava(function (pred) {
      return !pred;
    });
  }

  return (
    <main data-view="zapis" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Capture
      </Typography>
      <Box className="d84-view-body">
        <Box sx={{ gridColumn: { xs: "1 / -1", md: "span 1" } }}>
          <Section title="Quick note">
            <Card variant="outlined" sx={{ borderRadius: 3, p: 1 }}>
              <CardContent>
                <TextField
                  data-ui="text-field"
                  label="Note"
                  placeholder="Write a note or capture a thought..."
                  value={text}
                  onChange={function (e) {
                    setText(e.target.value);
                  }}
                  multiline
                  minRows={4}
                  fullWidth
                  variant="outlined"
                  InputLabelProps={{ "data-ui": "label" }}
                  inputProps={{ "data-ui": "input" }}
                  helperText="Type a note or record a voice memo."
                />
                <Box sx={{ display: "flex", mt: 2 }}>
                  <Button
                    variant="contained"
                    startIcon={<MicIcon aria-hidden="true" />}
                    onClick={prepniNahravani}
                    aria-pressed={nahrava}
                    data-ui="record-button"
                  >
                    {nahrava ? "Recording" : "Record"}
                  </Button>
                </Box>
              </CardContent>
            </Card>
          </Section>
        </Box>

        <Box sx={{ gridColumn: { xs: "1 / -1", md: "span 2" } }}>
          <Section title="Recent notes">
            <DataList
              items={poznamky}
              empty={{
                title: "No notes yet.",
                detail: "Notes you capture will show up here.",
              }}
            />
          </Section>
        </Box>
      </Box>
    </main>
  );
}
