import * as React from "react";
import { createRoot } from "react-dom/client";
import { AppShell, currentRoute } from "./AppShell.jsx";
import "@fontsource-variable/plus-jakarta-sans/wght.css";

import { TodayWorkspace } from "./workspaces/Today.jsx";
import { CaptureWorkspace } from "./workspaces/Capture.jsx";
import { InboxWorkspace } from "./workspaces/Inbox.jsx";
import { SearchWorkspace } from "./workspaces/Search.jsx";
import { LibraryWorkspace } from "./workspaces/Library.jsx";
import { DeadlinesWorkspace } from "./workspaces/Deadlines.jsx";
import DriverWorkspace from "./workspaces/Driver.jsx";
import JobsWorkspace, { NewJobWorkspace } from "./workspaces/Jobs.jsx";
import JobDetailWorkspace from "./workspaces/JobDetail.jsx";
import ClientsWorkspace from "./workspaces/Clients.jsx";
import { ClientPlusWorkspace } from "./workspaces/ClientPlus.jsx";
import PipelineWorkspace from "./workspaces/Pipeline.jsx";
import ProposalsWorkspace from "./workspaces/Proposals.jsx";
import { NewProposalWorkspace } from "./workspaces/NewProposal.jsx";
import PromisesWorkspace from "./workspaces/Promises.jsx";
import CalendarWorkspace from "./workspaces/Calendar.jsx";
import DocumentsWorkspace from "./workspaces/Documents.jsx";
import { CashWorkspace } from "./workspaces/Cash.jsx";
import { YearCashWorkspace } from "./workspaces/YearCash.jsx";
import { RunwayWorkspace } from "./workspaces/Runway.jsx";
import { CashflowWorkspace } from "./workspaces/Cashflow.jsx";
import { ReportWorkspace } from "./workspaces/Report.jsx";
import { ScenariosWorkspace } from "./workspaces/Scenarios.jsx";
import { SeoWorkspace } from "./workspaces/Seo.jsx";
import { RadarWorkspace } from "./workspaces/Radar.jsx";
import {
  AutomationWorkspace as GrowthAutomationWorkspace,
  AutomationLeadsWorkspace,
  AutomationSendsWorkspace,
  AutomationAccountsWorkspace,
  AutomationRepliesWorkspace,
  OutreachWorkspace,
} from "./workspaces/Growth.jsx";
import { AutomationWorkspace } from "./workspaces/Automation.jsx";
import {
  ProvozWorkspace,
  UkonyWorkspace,
  BoardWorkspace,
  ReportWorkspace as OperationsReportWorkspace,
  GithubWorkspace,
} from "./workspaces/Operations.jsx";
import { GithubWorkspace as RadarGithubWorkspace } from "./workspaces/Github.jsx";
import { NastaveniWorkspace, PripojeniWorkspace } from "./workspaces/Settings.jsx";
import { DataWorkspace } from "./workspaces/Data.jsx";
import { SoukromiWorkspace } from "./workspaces/Privacy.jsx";
import { UvodWorkspace } from "./workspaces/Onboarding.jsx";
import { PrihlaseniWorkspace } from "./workspaces/SignIn.jsx";

/* D73: jediny renderer. Klic je legacy id z app.js, aby jdi() a brany
   pouzivaly stejny kontrakt. Zadny prvek neni vynechan jen proto, ze je
   v galerii nebo v plachtne. */
const WORKSPACES = {
  prehled: TodayWorkspace,
  ridic: DriverWorkspace,
  zakazky: JobsWorkspace,
  nova: NewJobWorkspace,
  zakazka: JobDetailWorkspace,
  pipeline: PipelineWorkspace,
  nabidky: ProposalsWorkspace,
  nabidka: NewProposalWorkspace,
  sliby: PromisesWorkspace,
  terminy: DeadlinesWorkspace,
  kalendar: CalendarWorkspace,
  dokumenty: DocumentsWorkspace,
  kasa: CashWorkspace,
  "kasa-rok": YearCashWorkspace,
  vyhled: RunwayWorkspace,
  cashflow: CashflowWorkspace,
  report: ReportWorkspace,
  scenarios: ScenariosWorkspace,
  klienti: ClientsWorkspace,
  klient: ClientsWorkspace,
  "klient-plus": ClientPlusWorkspace,
  zapis: CaptureWorkspace,
  hromadka: InboxWorkspace,
  hledani: SearchWorkspace,
  knihovna: LibraryWorkspace,
  seo: SeoWorkspace,
  radar: RadarWorkspace,
  outreach: OutreachWorkspace,
  "automation-leads": AutomationLeadsWorkspace,
  "automation-sends": AutomationSendsWorkspace,
  "automation-accounts": AutomationAccountsWorkspace,
  "automation-replies": AutomationRepliesWorkspace,
  automation: AutomationWorkspace,
  automatizace: GrowthAutomationWorkspace,
  ukony: UkonyWorkspace,
  provoz: ProvozWorkspace,
  board: BoardWorkspace,
  github: RadarGithubWorkspace,
  nastaveni: NastaveniWorkspace,
  data: DataWorkspace,
  pripojeni: PripojeniWorkspace,
  soukromi: SoukromiWorkspace,
  prihlaseni: PrihlaseniWorkspace,
  uvod: UvodWorkspace,
};

function App() {
  const [route, setRoute] = React.useState(() => currentRoute());
  React.useEffect(() => {
    const refresh = () => setRoute(currentRoute());
    window.addEventListener("hashchange", refresh);
    window.addEventListener("popstate", refresh);
    return () => {
      window.removeEventListener("hashchange", refresh);
      window.removeEventListener("popstate", refresh);
    };
  }, []);
  const Workspace = WORKSPACES[route] || TodayWorkspace;
  return (
    <AppShell>
      <Workspace key={route} route={route} />
    </AppShell>
  );
}

const root = document.getElementById("papayai-vision-shell-root");
if (root) createRoot(root).render(<App />);
