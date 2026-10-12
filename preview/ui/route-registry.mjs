export const routeRegistry = Object.freeze([
  Object.freeze({ id: "uvod", screenLabel: "First run", label: "First run", status: "unavailable" }),
  Object.freeze({ id: "prehled", screenLabel: "Overview", label: "Overview", status: "partial" }),
  Object.freeze({ id: "nabidka", screenLabel: "Main menu", label: "Main menu", status: "flow", target: "Overview" }),
  Object.freeze({ id: "zakazky", screenLabel: "Jobs", label: "Jobs", status: "partial" }),
  Object.freeze({ id: "zakazka", screenLabel: "Job detail", label: "Job detail", status: "flow", target: "Jobs" }),
  Object.freeze({ id: "nova", screenLabel: "New job", label: "New job", status: "unavailable" }),
  Object.freeze({ id: "vyhled", screenLabel: "Runway", label: "Runway", status: "partial" }),
  Object.freeze({ id: "kasa", screenLabel: "Cash", label: "Cash", status: "partial" }),
  Object.freeze({ id: "zapis", screenLabel: "Capture, recording", label: "Capture", status: "partial" }),
  Object.freeze({ id: "hromadka", screenLabel: "Inbox", label: "Inbox", status: "unavailable" }),
  Object.freeze({ id: "hledani", screenLabel: "Search", label: "Search", status: "partial" }),
  Object.freeze({ id: "klienti", screenLabel: "Clients", label: "Clients", status: "partial" }),
  Object.freeze({ id: "klient", screenLabel: "Client detail", label: "Client detail", status: "flow", target: "Clients" }),
  Object.freeze({ id: "nabidky", screenLabel: "Proposals", label: "Proposals", status: "partial" }),
  Object.freeze({ id: "sliby", screenLabel: "Promises", label: "Promises", status: "partial" }),
  Object.freeze({ id: "terminy", screenLabel: "Deadlines", label: "Deadlines", status: "unavailable" }),
  Object.freeze({ id: "kalendar", screenLabel: "Calendar", label: "Calendar", status: "partial" }),
  Object.freeze({ id: "seo", screenLabel: "SEO", label: "SEO", status: "unavailable" }),
  Object.freeze({ id: "radar", screenLabel: "Radar", label: "Radar", status: "unavailable" }),
  Object.freeze({ id: "outreach", screenLabel: "Outreach", label: "Outreach", status: "unavailable" }),
  Object.freeze({ id: "automation-leads", screenLabel: "Leads", label: "Leads", status: "unavailable" }),
  Object.freeze({ id: "automation-sends", screenLabel: "Sends", label: "Sends", status: "unavailable" }),
  Object.freeze({ id: "automation-accounts", screenLabel: "Accounts", label: "Accounts", status: "unavailable" }),
  Object.freeze({ id: "automation-replies", screenLabel: "Replies", label: "Replies", status: "unavailable" }),
  Object.freeze({ id: "automation", screenLabel: "Automation", label: "Automations", status: "unavailable" }),
  Object.freeze({ id: "board", screenLabel: "Board", label: "Board", status: "unavailable" }),
  Object.freeze({ id: "report", screenLabel: "Report", label: "Reports", status: "unavailable" }),
  Object.freeze({ id: "ukony", screenLabel: "Actions", label: "Actions", status: "unavailable" }),
  Object.freeze({ id: "github", screenLabel: "GitHub", label: "GitHub", status: "unavailable" }),
  Object.freeze({ id: "pripojeni", screenLabel: "GitHub connection", label: "Connections", status: "unavailable" }),
  Object.freeze({ id: "prihlaseni", screenLabel: "Sign in", label: "Sign in", status: "unavailable" }),
  Object.freeze({ id: "data", screenLabel: "Data and backup", label: "Data and backup", status: "unavailable" }),
  Object.freeze({ id: "nastaveni", screenLabel: "Settings", label: "Settings", status: "unavailable" }),
  Object.freeze({ id: "soukromi", screenLabel: "Privacy policy", label: "Privacy policy", status: "partial" }),
  Object.freeze({ id: "cashflow", screenLabel: "Cashflow", label: "Cashflow", status: "unavailable" }),
  Object.freeze({ id: "pipeline", screenLabel: "Pipeline", label: "Pipeline", status: "unavailable" }),
  Object.freeze({ id: "klient-plus", screenLabel: "Client plus", label: "Client plus", status: "unavailable" }),
  Object.freeze({ id: "provoz", screenLabel: "Operations", label: "Operations", status: "unavailable" }),
  Object.freeze({ id: "dokumenty", screenLabel: "Documents", label: "Documents", status: "unavailable" }),
  Object.freeze({ id: "ridic", screenLabel: "Driver overview", label: "Driver overview", status: "unavailable" }),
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
