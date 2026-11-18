import { Box } from "@mui/material";
import { AutomationWorkspace as GrowthAutomationWorkspace } from "./Growth.jsx";
import "./missing-routes.css";

/* Automatizace. Registr ma id `automation` (AppShell D66_GROUPS a TITLES),
   ale Growth.jsx:95,109 vystavuje `automatizace`. Tento soubor pridava chybejici
   id jako obal a deleguje obsah na Growth, aby se metriky, akce a zapisy
   nepsaly podruhy. Vnitrni `automatizace` zustava jako zpetne kompatibilni
   alias pro stavajici odkazy a brany.

   Jeden pojmenovany region: koren Growth.jsx:346-352 uz nese role="region" s
   aria-labelledby na <h1> "Automation" (WCAG 1.3.1). Obal proto zadny dalsi
   region nepridava, aby asistencni technologie neohlasovala dva skoro stejne
   pojmenovane landmarks za sebou (audit 41 F3). data-view a data-p obalu
   zustavaji: registruji id `automation` a jsou zpetne kompatibilni (F12).

   D79: .s5-workspace v missing-routes.css:16 barvi text pevnou hodnotou
   --neu-ink, coz neni vazane na systemovou kuzi. sx to prepisuje na
   --apa-text / --apa-bg (tokens.css:131,134), aby obal nasledoval Den i Noc.
   backgroundColor je nosny pro kontrast delegata: koren Growth.jsx:68-69
   vedome nema zadne pozadi, takze bez neho by text v Noci ztratil kontrast
   (F4). Geometrie je na obalu zamerne neutralni (F1/F2/F6): vodorovny i
   spodni pad uz resi app-shell-content (appshell.css:335-338) a jediny koren
   Growth.jsx:70-96 se svym px/pt/pb a --apa-safe-bottom. Sirkovy limit
   1440 px sem nepatri: drzi ho appshell.css:347-352 na [data-ui="app-content"]
   > [data-view], tento Box je presne ten prvek. */

export function AutomationWorkspace() {
  return (
    <Box
      className="s5-workspace s5-automation"
      data-view="automation"
      data-p="automation"
      data-ui="automation-workspace"
      sx={{
        color: "var(--apa-text)",
        backgroundColor: "var(--apa-bg)",
        minWidth: 0,
      }}
    >
      <GrowthAutomationWorkspace />
    </Box>
  );
}

export default AutomationWorkspace;
