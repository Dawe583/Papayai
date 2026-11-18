/* D84 - Pripojeni a synchronizace. Stav cten vyhradne z datove vrstvy, */
/* zadny vymysleny zaznam se sem nedostane, vsechny texty jsou staticky anglicky. */
import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { Section } from "../components";

/* Sloupec max 72 znaku na radku, vycentrovany v mrice d84-view-body.
   gridColumn 1 / -1 ho roztahne pres vsechny sloupce gridu. */
const sloupec = {
  gridColumn: "1 / -1",
  maxWidth: "72ch",
  mx: "auto",
  lineHeight: 1.7,
};

/* usazeno() rika, zda datova vrstva uz dokoncila pripojeni k Supabase.
   Kdyz jeste neni pripojena, vratime false a ukazeme cekajici stav. */
function jeUsazeno() {
  const usazeno = window.Etalon?.data?.usazeno;
  return typeof usazeno === "function" ? usazeno() === true : false;
}

/* Prechod na GitHub vede pres jdi, jediny vstup v appce. Fallback na hash,
   kdyz navigace jeste neni pripojena. */
function otevriGithub() {
  if (window.Etalon?.app?.jdi) {
    window.Etalon.app.jdi("github");
    return;
  }
  window.location.hash = "#github";
}

export default function ConnectionWorkspace() {
  const pripojeno = jeUsazeno();

  return (
    <main data-view="pripojeni" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Connection
      </Typography>
      <Box className="d84-view-body">
        <Box sx={sloupec}>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
            This screen shows how the app is connected to its data service and where your records are kept.
          </Typography>

          <Section title="Connection status">
            <Box
              data-ui="connection-status"
              role="status"
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                borderRadius: 3,
                p: { xs: 3, sm: 4 },
                border: "1px solid",
                borderColor: "divider",
              }}
            >
              <Box
                aria-hidden="true"
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  flexShrink: 0,
                  bgcolor: pripojeno ? "var(--apa-success)" : "var(--apa-warning)",
                }}
              />
              <Box>
                <Typography variant="body1">
                  {pripojeno ? "Connected and synced" : "Waiting for data sync"}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {pripojeno
                    ? "The app has finished loading your records from Supabase."
                    : "The app is still connecting to Supabase."}
                </Typography>
              </Box>
            </Box>
          </Section>

          <Section title="GitHub">
            <Box
              sx={{
                borderRadius: 3,
                p: { xs: 3, sm: 4 },
                border: "1px solid",
                borderColor: "divider",
              }}
            >
              <Typography variant="body1" color="text.secondary" paragraph>
                Connect GitHub to bring activity from your repositories into the app. You can manage the connection from the GitHub screen.
              </Typography>
              <Button
                variant="contained"
                onClick={otevriGithub}
                data-ui="connect-github"
              >
                Connect GitHub
              </Button>
            </Box>
          </Section>

          <Section title="Supabase sync">
            <Typography variant="body1" color="text.secondary" paragraph>
              Your work records live in Supabase. While you are online, changes are saved there and kept in sync.
            </Typography>
            <Typography variant="body1" color="text.secondary" paragraph>
              Offline, the app shell still opens, but records are not synced until the connection is back. Sign-in is handled by Supabase as well.
            </Typography>
            <Typography variant="body1" color="text.secondary" paragraph>
              No sample or demo data is created here. Your entries stay yours.
            </Typography>
          </Section>
        </Box>
      </Box>
    </main>
  );
}
