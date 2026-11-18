/* D84 - Fallback pro neznamu trasu. Klidny prazdny stav, zadny vymysleny obsah. */
/* Prechod na Today vede pres jdi, jediny vstup v appce. */
import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { EmptyState } from "../components";

/* Otevre Today pomoci jdi. Kdyz navigace jeste neni pripojena, nastavi hash. */
function otevriDnes() {
  if (window.Etalon?.app?.jdi) {
    window.Etalon.app.jdi("prehled");
    return;
  }
  window.location.hash = "#prehled";
}

export default function MissingWorkspace() {
  return (
    <main data-view="neznamy" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Not available
      </Typography>
      <Box className="d84-view-body">
        <Box sx={{ gridColumn: "1 / -1" }}>
          <EmptyState
            title="This screen is not available."
            detail="The link may be out of date. You can return to your day."
            action={
              <Button
                variant="contained"
                onClick={otevriDnes}
                data-ui="missing-action"
                sx={{ minHeight: "var(--apa-touch)", borderRadius: "var(--apa-radius-control)" }}
              >
                Go to Today
              </Button>
            }
          />
        </Box>
      </Box>
    </main>
  );
}
