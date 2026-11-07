import React, { useEffect, useState } from "react";
import { Button, Grid, TextField } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VisionCard from "../../components/VisionCard";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import { visionColors } from "../../theme.js";

/* PRVNÍ SPUŠTĚNÍ, převzaté z preview/screens/21-uvod.html a z kresliKroky
   v preview/moduly/50-system.js. Legacy obrazovka dělá tři věci: řekne,
   kudy se v appce chodí, vezme dvě čísla, ze kterých se počítá runway
   (zůstatek a osobní odběr), a nechá člověka zapsat jeho jméno. Nic z
   toho není nová funkce, jen první krok, který v legacy appce existoval
   a ve Vision plášti chyběl.

   TŘI KROKY NEJSOU PRŮVODCE. Legacy je kreslí jako schody s hotovým
   prvním krokem (navigace se pozná hned, protože ji člověk právě použil),
   druhým krokem "Numbers" a třetím "Start". Drží se to tady proto, že
   je to jediné místo, kde appka řekne, co po ní bude chtít. */

function Step({ state, sign, label, muted = false }) {
  const done = state === "done";
  const now = state === "now";
  return (
    <VuiBox
      component="li"
      data-step-state={state}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        minWidth: 0,
        color: muted ? "text.secondary" : "white"
      }}
    >
      <VuiBox
        aria-hidden="true"
        sx={{
          width: 28,
          height: 28,
          borderRadius: "50%",
          display: "grid",
          placeItems: "center",
          flex: "0 0 auto",
          fontWeight: 700,
          fontSize: 14,
          color: "white",
          backgroundColor: done ? visionColors.success : now ? visionColors.brand : "rgba(255,255,255,0.14)"
        }}
      >
        {sign}
      </VuiBox>
      <VuiTypography variant="body2" color="inherit">{label}</VuiTypography>
    </VuiBox>
  );
}

function Hint({ keys, title, detail }) {
  return (
    <VuiBox component="li" display="flex" alignItems="center" justifyContent="space-between" gap={2} py={1} sx={{ borderTop: "1px solid rgba(255,255,255,0.08)" }}>
      <VuiBox sx={{ minWidth: 0 }}>
        <VuiTypography variant="body2" color="white" display="block">{title}</VuiTypography>
        <VuiTypography variant="caption" color="text" display="block">{detail}</VuiTypography>
      </VuiBox>
      <VuiTypography variant="caption" color="white" sx={{ flex: "0 0 auto", border: "1px solid rgba(255,255,255,0.2)", borderRadius: 1, px: 1, py: 0.25 }}>
        {keys}
      </VuiTypography>
    </VuiBox>
  );
}

function Panel({ title, children }) {
  return (
    <VisionCard
      component="section"
      aria-label={title}
      borderRadius="xl"
      shadow="xxl"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
      height="100%"
    >
      <VuiTypography component="h2" variant="button" color="white" fontWeight="bold" display="block" mb={1.5}>
        {title}
      </VuiTypography>
      {children}
    </VisionCard>
  );
}

export default function FirstRunWorkspace({ model = {}, onStart, onSignIn, onNavigate, signedIn = false }) {
  const [balance, setBalance] = useState("");
  const [draw, setDraw] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setBalance(model.balance ? String(model.balance) : "");
    setDraw(model.personalDraw ? String(model.personalDraw) : "");
    setName(model.name || "");
  }, [model.balance, model.personalDraw, model.name]);

  const numbersReady = balance.trim() !== "" || draw.trim() !== "";
  const start = () => {
    const result = onStart?.({ balance, personalDraw: draw, name });
    if (result === false) setError("The device was not started. Check the two amounts and try again.");
    else setError("");
  };

  return (
    <VuiBox component="section" aria-label="First run" data-first-run="vision" sx={{ minWidth: 0 }}>
      <Panel title="Welcome to Papayai">
        <VuiTypography variant="h4" color="white" fontWeight="bold" display="block" gutterBottom>
          Jobs, money and runway, in one place.
        </VuiTypography>
        <VuiBox component="ol" aria-label="First run steps" sx={{ listStyle: "none", p: 0, m: 0, display: "grid", gap: 1, mt: 2 }}>
          <Step state="done" sign="check" label="Navigation" />
          <Step state={numbersReady ? "done" : "now"} sign={numbersReady ? "check" : "2"} label="Numbers" />
          <Step state={numbersReady ? "now" : "todo"} sign="3" label="Start" />
        </VuiBox>
        <VuiBox role="status" aria-live="polite" mt={2}>
          <VuiTypography variant="body2" color="text">
            {numbersReady
              ? "Both numbers are in. Starting the device keeps them."
              : "Two numbers make runway possible. Both can stay empty."}
          </VuiTypography>
        </VuiBox>
      </Panel>

      <Grid container spacing={2} mt={0.5}>
        <Grid item xs={12} lg={6}>
          <Panel title="Move around Papayai">
            <VuiBox component="ul" aria-label="Navigation hints" sx={{ listStyle: "none", p: 0, m: 0 }}>
              <Hint keys="M" title="Open all modules" detail="Every destination in the left sidebar" />
              <Hint keys="Tabs" title="Open a pinned space" detail="Use one of the four dock tabs" />
              <Hint keys="/" title="Open Search" detail="Toolbar or the slash key" />
              <Hint keys="Capture" title="Capture a thought" detail="Then find it in Inbox" />
            </VuiBox>
          </Panel>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Panel title="What runway is counted from">
            <VuiTypography variant="body2" color="text" display="block" mb={1.5}>
              Both numbers can stay empty. Without the balance Runway has nothing to count from, and Settings takes them later.
            </VuiTypography>
            <VuiBox display="grid" gap={1.5}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Balance, CZK"
                inputProps={{ inputMode: "decimal", "aria-label": "Balance, CZK" }}
                helperText="Where runway starts. The app cannot see your bank."
                value={balance}
                onChange={event => setBalance(event.target.value)}
              />
              <TextField
                fullWidth
                size="small"
                type="number"
                label="Personal draw, CZK"
                inputProps={{ inputMode: "decimal", "aria-label": "Personal draw, CZK" }}
                helperText="What you pay yourself each month."
                value={draw}
                onChange={event => setDraw(event.target.value)}
              />
              <TextField
                fullWidth
                size="small"
                label="Your name"
                inputProps={{ maxLength: 20, "aria-label": "Your name" }}
                helperText="Shown beside the records you enter."
                value={name}
                onChange={event => setName(event.target.value)}
              />
            </VuiBox>
          </Panel>
        </Grid>
      </Grid>

      <VuiBox mt={2}>
        <Panel title="Where the work is kept">
          <VuiTypography variant="body2" color="text" display="block">
            In the team database, and everyone on the team sees it. Nothing stays on this device, so sign in first.
          </VuiTypography>
          {model.started && (
            <VuiBox role="status" mt={1.5}>
              <VuiTypography variant="body2" color="warning">
                Starting the device overwrites the balance and the draw that are in Settings now.
              </VuiTypography>
            </VuiBox>
          )}
          {error && (
            <VuiBox role="alert" mt={1.5}>
              <VuiTypography variant="body2" color="error">{error}</VuiTypography>
            </VuiBox>
          )}
          <VuiBox display="flex" flexWrap="wrap" gap={1} mt={2}>
            <Button
              type="button"
              variant="contained"
              disabled={!signedIn}
              onClick={start}
              sx={{ minHeight: 44 }}
            >
              Start the device
            </Button>
            {signedIn ? (
              <Button type="button" variant="outlined" onClick={() => onNavigate?.("Overview")} sx={{ minHeight: 44 }}>
                Open Overview
              </Button>
            ) : (
              <Button type="button" variant="outlined" onClick={() => onSignIn?.()} sx={{ minHeight: 44 }}>
                Sign in
              </Button>
            )}
          </VuiBox>
        </Panel>
      </VuiBox>
    </VuiBox>
  );
}
