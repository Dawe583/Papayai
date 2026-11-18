/* D84 - Privacy. Klidny cti sloupec, zadne KPI. Vsechny texty jsou */
/* staticky anglicky a neobsahuji zadny vymysleny business zaznam. */
import React from "react";
import { Box, Typography } from "@mui/material";

/* Sloupec max 72 znaku na radku, vycentrovany v mrice d84-view-body.
   gridColumn 1 / -1 ho roztahne pres vsechny sloupce gridu. */
const sloupec = {
  gridColumn: "1 / -1",
  maxWidth: "72ch",
  mx: "auto",
  lineHeight: 1.7,
};

export default function PrivacyWorkspace() {
  return (
    <main data-view="soukromi" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Privacy
      </Typography>
      <Box className="d84-view-body">
        <Box sx={sloupec}>
          <Typography component="a" href="#nastaveni" data-ui="privacy-back" sx={{ display: "inline-block", mb: 3 }}>
            Back to Settings
          </Typography>

          <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
            This page explains where your information is kept and how it can be removed.
          </Typography>

          <Box component="section" sx={{ mb: 4 }}>
            <Typography component="h2" variant="h2" gutterBottom>
              What goes to Supabase
            </Typography>
            <Typography variant="body1" color="text.secondary" paragraph>
              Your work records live in Supabase. That includes the jobs, clients, notes, deadlines and cash entries you create in the app.
            </Typography>
            <Typography variant="body1" color="text.secondary" paragraph>
              Sign-in is handled there as well, so your account identity and session are stored in Supabase. While you are offline, the app shell is available but records are not synced until you reconnect.
            </Typography>
          </Box>

          <Box component="section" sx={{ mb: 4 }}>
            <Typography component="h2" variant="h2" gutterBottom>
              What stays on this device
            </Typography>
            <Typography variant="body1" color="text.secondary" paragraph>
              A small set of preferences is kept locally so the app opens the way you left it. This includes your chosen appearance, panel layout and which notices you have already seen.
            </Typography>
            <Typography variant="body1" color="text.secondary" paragraph>
              Those preferences never contain your work records. No business data is written to device storage; your entries live only in Supabase.
            </Typography>
          </Box>

          <Box component="section" sx={{ mb: 4 }}>
            <Typography component="h2" variant="h2" gutterBottom>
              How to request deletion
            </Typography>
            <Typography variant="body1" color="text.secondary" paragraph>
              You can ask for your account to be deleted from the account controls in Settings. Removing the account deletes the records held in Supabase.
            </Typography>
            <Typography variant="body1" color="text.secondary" paragraph>
              Local preferences stay on this device until you clear this site's storage in your browser. Deletion is permanent and cannot be undone.
            </Typography>
          </Box>

          <Typography component="a" href="#nastaveni" data-ui="privacy-back-bottom">
            Back to Settings
          </Typography>
        </Box>
      </Box>
    </main>
  );
}
