/* D84 uzel G - Automation Accounts. Seznam pripojenych schranek cte vyhradne
   z realnych dat: db.li_accounts, pripadne ctenar window.Etalon.zvenku.
   Zadny zaznam se tady nevytvari; prazdno je EmptyState, ne vymysleny priklad. */
import React from "react";
import { Box, Typography } from "@mui/material";
import { KpiCard, EmptyState, Section, DataList } from "../components";

/* Dve povolene cesty cteni: mistni synchronizovana db.li_accounts a pripadny
   ctenar zvenku. Kdyz neni ani jedna, vrati prazdne pole a obrazovka ukaze
   prazdny stav. Schranky maji v datech pouze label, active a autopilot. */
function nactiUcty(db) {
  const mistni = Array.isArray(db.li_accounts) ? db.li_accounts : [];
  if (mistni.length) return mistni;
  const z = window.Etalon?.zvenku;
  if (!z) return [];
  const kandidat =
    typeof z.accounts === "function"
      ? z.accounts()
      : typeof z.ucty === "function"
        ? z.ucty()
        : z.accounts || z.ucty;
  return Array.isArray(kandidat) ? kandidat : [];
}

/* Priznak active pochazi z datoveho modelu, ne z UI. Schranka bez priznaku
   je aktivni, stejne jako v modulu 96-lautomation.js: vypnuty ucet se
   ze seznamu nevyrazuje, ale nese podradku Inactive. */
function jeAktivni(uct) {
  return Boolean(uct) && uct.active !== false;
}

/* Autopilot se v datech oznacuje pouze tehdy, kdyz je priznak presne true. */
function maAutopilot(uct) {
  return Boolean(uct) && uct.autopilot === true;
}

/* Jeden radek seznamu. Vsechny texty pochazeji z police uctu. */
function polozka(uct) {
  const stav = jeAktivni(uct) ? "Active" : "Inactive";
  const casti = [stav];
  if (maAutopilot(uct)) casti.push("Autopilot on");
  return {
    id: uct.id,
    title: String(uct.label || uct.id || "Account"),
    subtitle: casti.join(" / "),
    value: "",
    chip: stav,
  };
}

export default function AutomationAccountsWorkspace() {
  const db = (window.Etalon?.data?.db) || {};
  const ucty = nactiUcty(db);

  /* Vsechny tri KPI pocitaji tyto radky, zadne neni pevne dane cislo. */
  const aktivni = ucty.filter(jeAktivni).length;
  const autopilot = ucty.filter(maAutopilot).length;

  return (
    <main data-view="automation-accounts" data-p="hlavni" className="d84-view">
      <Typography component="h1" variant="h1" data-ui="app-title" className="d84-view-title">
        Accounts
      </Typography>
      <Box className="d84-view-body">
        <Box
          sx={{
            gridColumn: "1 / -1",
            display: "grid",
            gap: 2,
            gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
          }}
        >
          <KpiCard label="Connected accounts" value={ucty.length} hint="Mailboxes in sync" tone="accent" />
          <KpiCard label="Active" value={aktivni} hint="Ready to send" />
          <KpiCard label="Autopilot" value={autopilot} hint="Running unattended" />
        </Box>

        {ucty.length === 0 ? (
          <Box sx={{ gridColumn: "1 / -1" }}>
            <EmptyState
              title="No accounts connected."
              detail="Accounts appear here once they are synchronized from the automation database."
            />
          </Box>
        ) : (
          <Box sx={{ gridColumn: "1 / -1" }}>
            <Section title="Connected accounts">
              <DataList
                items={ucty.map(polozka)}
                empty={{ title: "No accounts connected." }}
              />
            </Section>
          </Box>
        )}
      </Box>
    </main>
  );
}
