/* D84 - Uvodni obrazovka. Klidny start s jednou akci, zadny vymysleny obsah. */
/* navigace jde pres window.Etalon.app.jdi, tj. jediny vstup v appce. */
import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { Section } from "../components";

/* Fallback nastavi hash, kdyz jeste neni navigace appky pripojena. */
function otevriDnes() {
  if (window.Etalon?.app?.jdi) {
    window.Etalon.app.jdi("prehled");
    return;
  }
  window.location.hash = "#prehled";
}

export default function OnboardingWorkspace() {
  return (
    <main data-view="uvod" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Welcome
      </Typography>
      <Box className="d84-view-body">
        <Box sx={{ gridColumn: "1 / -1" }}>
          <Section title="Getting started">
            <Box
              sx={{
                borderRadius: 3,
                p: { xs: 3, sm: 5 },
                textAlign: "center",
                border: "1px solid",
                borderColor: "divider",
              }}
            >
              <Typography variant="h2" gutterBottom>
                Your work in one place
              </Typography>
              <Typography
                variant="body1"
                color="text.secondary"
                sx={{ maxWidth: "52ch", mx: "auto", mb: 3 }}
              >
                Jobs, cash and promises stay together. Start with today.
              </Typography>
              <Button
                variant="contained"
                onClick={otevriDnes}
                data-ui="onboarding-action"
              >
                Go to Today
              </Button>
            </Box>
          </Section>
        </Box>
      </Box>
    </main>
  );
}
