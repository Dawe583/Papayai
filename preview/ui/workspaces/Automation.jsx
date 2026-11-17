import { Box } from "@mui/material";
import { AutomationWorkspace as GrowthAutomationWorkspace } from "./Growth.jsx";
import "./missing-routes.css";

/* Automatizace. Registr ma id `automation` (AppShell D66_GROUPS a TITLES),
   ale Growth.jsx:66 vystavuje `automatizace`. Tento soubor pridava chybejici
   id jako obal a deleguje obsah na Growth, aby se metriky, akce a zapisy
   nepsaly podruhy. Vnitrni `automatizace` zustava jako zpetne kompatibilni
   alias pro stavajici odkazy a brany. */

export function AutomationWorkspace() {
  return (
    <Box className="s5-workspace s5-automation" data-view="automation" data-p="automation" data-ui="automation-workspace">
      <GrowthAutomationWorkspace />
    </Box>
  );
}

export default AutomationWorkspace;
