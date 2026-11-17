import { Box } from "@mui/material";
import { AutomationWorkspace as GrowthAutomationWorkspace } from "./Growth.jsx";
import "./missing-routes.css";

/* Automatizace. Registr ma id `automation` (AppShell D66_GROUPS a TITLES),
   ale Growth.jsx:95,109 vystavuje `automatizace`. Tento soubor pridava chybejici
   id jako obal a deleguje obsah na Growth, aby se metriky, akce a zapisy
   nepsaly podruhy. Vnitrni `automatizace` zustava jako zpetne kompatibilni
   alias pro stavajici odkazy a brany.

   Pojmenovany region (role + aria-label) dava ctenarum obrazovky orientaci
   v oblasti automatizace podle WCAG 1.3.1. Pridava jen semanticke atributy
   na obal, nemeni delegovani, data-view, data-p ani zadny hook, ktery brany
   meri. Bez jmena by byl obal pro asistencni technologii nepojmenovany.

   D79: .s5-workspace v missing-routes.css:16 barvi text pevnou hodnotou
   --neu-ink, coz neni vazane na systemovou kuzi. sx to prepisuje na
   --apa-text / --apa-bg (tokens.css:131,134), aby obal nasledoval Den i Noc.
   Rozstup 24 px je --apa-s3 (tokens.css:38) a telefonni PWA dostava safe-area
   pres --apa-safe-* (tokens.css:71-76). Sirkovy limit 1440 px sem nepatri:
   uz ho drzi appshell.css:347-352 na [data-ui="app-content"] > [data-view],
   tento Box je presne ten prvek, takze duplicita by jen vytvorila drift. */

export function AutomationWorkspace() {
  return (
    <Box
      className="s5-workspace s5-automation"
      data-view="automation"
      data-p="automation"
      data-ui="automation-workspace"
      role="region"
      aria-label="Automation workspace"
      sx={{
        color: "var(--apa-text)",
        backgroundColor: "var(--apa-bg)",
        minWidth: 0,
        paddingTop: "var(--apa-s3)",
        paddingLeft: "calc(var(--apa-s3) + var(--apa-safe-left))",
        paddingRight: "calc(var(--apa-s3) + var(--apa-safe-right))",
        paddingBottom: "calc(var(--apa-s3) + var(--apa-safe-bottom))",
      }}
    >
      <GrowthAutomationWorkspace />
    </Box>
  );
}

export default AutomationWorkspace;
