import { Box } from "@mui/material";
import { AutomationWorkspace as GrowthAutomationWorkspace } from "./Growth.jsx";
import "./missing-routes.css";

/* Automatizace. Registr ma id `automation` (AppShell D66_GROUPS a TITLES),
   ale Growth.jsx:66 vystavuje `automatizace`. Tento soubor pridava chybejici
   id jako obal a deleguje obsah na Growth, aby se metriky, akce a zapisy
   nepsaly podruhy. Vnitrni `automatizace` zustava jako zpetne kompatibilni
   alias pro stavajici odkazy a brany.

   Pojmenovany region (role + aria-label) dava ctenarum obrazovky orientaci
   v oblasti automatizace podle WCAG 1.3.1. Pridava jen semanticke atributy
   na obal, nemeni delegovani, data-view, data-p ani zadny hook, ktery brany
   meri. Bez jmena by byl obal pro asistencni technologii nepojmenovany. */

export function AutomationWorkspace() {
  return (
    <Box className="s5-workspace s5-automation" data-view="automation" data-p="automation" data-ui="automation-workspace" role="region" aria-label="Automation workspace">
      <GrowthAutomationWorkspace />
    </Box>
  );
}

export default AutomationWorkspace;
