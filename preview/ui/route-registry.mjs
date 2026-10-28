export const routeRegistry = Object.freeze([
  Object.freeze({ id: "uvod", screenLabel: "First run", label: "First run", status: "unavailable" }),
  Object.freeze({ id: "prehled", screenLabel: "Overview", label: "Overview", status: "partial" }),
  Object.freeze({ id: "nabidka", screenLabel: "Main menu", label: "Main menu", status: "flow", target: "Overview" }),
  Object.freeze({ id: "zakazky", screenLabel: "Jobs", label: "Jobs", status: "partial" }),
  Object.freeze({ id: "zakazka", screenLabel: "Job detail", label: "Job detail", status: "flow", target: "Jobs" }),
  Object.freeze({ id: "nova", screenLabel: "New job", label: "New job", status: "partial" }),
  Object.freeze({ id: "vyhled", screenLabel: "Runway", label: "Runway", status: "partial" }),
  Object.freeze({ id: "kasa", screenLabel: "Cash", label: "Cash", status: "partial" }),
  Object.freeze({ id: "zapis", screenLabel: "Capture, recording", label: "Capture", status: "partial" }),
  Object.freeze({ id: "hromadka", screenLabel: "Inbox", label: "Inbox", status: "partial" }),
  Object.freeze({ id: "hledani", screenLabel: "Search", label: "Search", status: "partial" }),
  Object.freeze({ id: "klienti", screenLabel: "Clients", label: "Clients", status: "partial" }),
  Object.freeze({ id: "klient", screenLabel: "Client detail", label: "Client detail", status: "flow", target: "Clients" }),
  Object.freeze({ id: "nabidky", screenLabel: "Proposals", label: "Proposals", status: "partial" }),
  Object.freeze({ id: "sliby", screenLabel: "Promises", label: "Promises", status: "partial" }),
  Object.freeze({ id: "terminy", screenLabel: "Deadlines", label: "Deadlines", status: "partial" }),
  Object.freeze({ id: "kalendar", screenLabel: "Calendar", label: "Calendar", status: "partial" }),
  Object.freeze({ id: "seo", screenLabel: "SEO", label: "SEO", status: "partial" }),
  Object.freeze({ id: "radar", screenLabel: "Radar", label: "Radar", status: "partial" }),
  Object.freeze({ id: "outreach", screenLabel: "Outreach", label: "Outreach", status: "partial" }),
  Object.freeze({ id: "automation-leads", screenLabel: "Leads", label: "Leads", status: "partial" }),
  Object.freeze({ id: "automation-sends", screenLabel: "Sends", label: "Sends", status: "partial" }),
  Object.freeze({ id: "automation-accounts", screenLabel: "Accounts", label: "Accounts", status: "partial" }),
  Object.freeze({ id: "automation-replies", screenLabel: "Replies", label: "Replies", status: "partial" }),
  Object.freeze({ id: "automation", screenLabel: "Automation", label: "Automations", status: "partial" }),
  Object.freeze({ id: "board", screenLabel: "Board", label: "Board", status: "partial" }),
  Object.freeze({ id: "report", screenLabel: "Report", label: "Reports", status: "partial" }),
  Object.freeze({ id: "ukony", screenLabel: "Actions", label: "Actions", status: "partial" }),
  Object.freeze({ id: "github", screenLabel: "GitHub", label: "GitHub", status: "partial" }),
  Object.freeze({ id: "pripojeni", screenLabel: "GitHub connection", label: "Connections", status: "partial" }),
  Object.freeze({ id: "prihlaseni", screenLabel: "Sign in", label: "Sign in", status: "partial" }),
  Object.freeze({ id: "data", screenLabel: "Data and backup", label: "Data and backup", status: "partial" }),
  Object.freeze({ id: "nastaveni", screenLabel: "Settings", label: "Settings", status: "partial" }),
  Object.freeze({ id: "soukromi", screenLabel: "Privacy policy", label: "Privacy policy", status: "partial" }),
  Object.freeze({ id: "cashflow", screenLabel: "Cashflow", label: "Cashflow", status: "partial" }),
  Object.freeze({ id: "pipeline", screenLabel: "Pipeline", label: "Pipeline", status: "partial" }),
  Object.freeze({ id: "klient-plus", screenLabel: "Client plus", label: "Client plus", status: "flow", target: "Clients" }),
  Object.freeze({ id: "provoz", screenLabel: "Operations", label: "Operations", status: "partial" }),
  Object.freeze({ id: "dokumenty", screenLabel: "Documents", label: "Documents", status: "partial" }),
  Object.freeze({ id: "ridic", screenLabel: "Driver overview", label: "Driver overview", status: "partial" }),
]);

export const routeById = Object.freeze(Object.fromEntries(routeRegistry.map(route => [route.id, route])));

const routeByLabel = new Map();
for (const route of routeRegistry) {
  routeByLabel.set(route.label, route);
  routeByLabel.set(route.screenLabel, route);
}

export function resolveRoute(value) {
  const key = typeof value === "string" ? value.trim() : "";
  if (Object.prototype.hasOwnProperty.call(routeById, key)) return routeById[key];
  return routeByLabel.get(key) || {
    id: null,
    screenLabel: null,
    label: key || "Unknown screen",
    status: "unavailable",
    target: null,
  };
}

export function routeTarget(value) {
  const route = resolveRoute(value);
  return route.target || route.label;
}
