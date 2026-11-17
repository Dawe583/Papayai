import { createElement } from "react";

/* Stabilní mapa trasa -> React workspace. Není to druhý registr: 41 obrazovek
   beru z OBRAZOVKY (preview/build.py:144-231) a 2 vysunuté plochy z PLACHTY
   (preview/build.py:369-372), celkem 43 klíčů. Pořadí klíčů se řídí touto
   registrací, ne abecedou a ne nabídkou v AppShell.jsx. */
import AutomationWorkspace from "./workspaces/Automation.jsx";
import CalendarWorkspace from "./workspaces/Calendar.jsx";
import CaptureWorkspace from "./workspaces/Capture.jsx";
import CashWorkspace from "./workspaces/Cash.jsx";
import CashflowWorkspace from "./workspaces/Cashflow.jsx";
import ClientPlusWorkspace from "./workspaces/ClientPlus.jsx";
import ClientsWorkspace from "./workspaces/Clients.jsx";

/* Dva soubory sdílejí název Data.jsx. Trasa "data" používá
   workspaces/Data.jsx (obrazovka nastavení a zálohy). components/Data.jsx
   je pouze knihovna sdílených komponent (MetricCard, Table, EmptyState)
   a žádnou trasu nereprezentuje, proto se sem neimportuje. */
import { DataWorkspace } from "./workspaces/Data.jsx";

import DeadlinesWorkspace from "./workspaces/Deadlines.jsx";
import DocumentsWorkspace from "./workspaces/Documents.jsx";
import DriverWorkspace from "./workspaces/Driver.jsx";
import { GithubWorkspace } from "./workspaces/Github.jsx";

/* Growth.jsx má několik pojmenovaných exportů a žádný default. Trasa
   "automation" používá samostatný Automation.jsx, ne jeho pojmenovaný
   AutomationWorkspace, aby se vyhnula kolizi jmen. */
import {
  AutomationAccountsWorkspace,
  AutomationLeadsWorkspace,
  AutomationRepliesWorkspace,
  AutomationSendsWorkspace,
  OutreachWorkspace,
} from "./workspaces/Growth.jsx";

import InboxWorkspace from "./workspaces/Inbox.jsx";
import JobDetailWorkspace from "./workspaces/JobDetail.jsx";
import JobsWorkspace, { NewJobWorkspace } from "./workspaces/Jobs.jsx";
import LibraryWorkspace from "./workspaces/Library.jsx";
import NewProposalWorkspace from "./workspaces/NewProposal.jsx";
import { UvodWorkspace } from "./workspaces/Onboarding.jsx";

/* Operations.jsx nese čtyři pojmenované workspaces bez default exportu.
   Pro trasu "report" však beru samostatný Report.jsx, který nese
   data-ui="report-workspace" a čte skutečný kontrakt D.report(). */
import { BoardWorkspace, ProvozWorkspace, UkonyWorkspace } from "./workspaces/Operations.jsx";
import PipelineWorkspace from "./workspaces/Pipeline.jsx";
import { SoukromiWorkspace } from "./workspaces/Privacy.jsx";
import PromisesWorkspace from "./workspaces/Promises.jsx";
import ProposalsWorkspace from "./workspaces/Proposals.jsx";
import { RadarWorkspace } from "./workspaces/Radar.jsx";
import ReportWorkspace from "./workspaces/Report.jsx";
import RunwayWorkspace from "./workspaces/Runway.jsx";
import ScenariosWorkspace from "./workspaces/Scenarios.jsx";
import SearchWorkspace from "./workspaces/Search.jsx";
import { SeoWorkspace } from "./workspaces/Seo.jsx";
import { NastaveniWorkspace, PripojeniWorkspace } from "./workspaces/Settings.jsx";
import { PrihlaseniWorkspace } from "./workspaces/SignIn.jsx";
import TodayWorkspace from "./workspaces/Today.jsx";
import YearCashWorkspace from "./workspaces/YearCash.jsx";

/* Pět tras (terminy, nabidka, automation, klient-plus, kasa-rok) má
   workspace připravený v druhé dráze. Importuji je přes default export,
   aby nezáleželo na přesném názvu jejich pojmenovaného exportu. */
export const WORKSPACES = {
  uvod: UvodWorkspace,
  prehled: TodayWorkspace,
  nabidka: NewProposalWorkspace,
  zakazky: JobsWorkspace,
  zakazka: JobDetailWorkspace,
  nova: NewJobWorkspace,
  vyhled: RunwayWorkspace,
  kasa: CashWorkspace,
  zapis: CaptureWorkspace,
  hromadka: InboxWorkspace,
  hledani: SearchWorkspace,
  knihovna: LibraryWorkspace,
  klienti: ClientsWorkspace,
  klient: ClientsWorkspace,
  nabidky: ProposalsWorkspace,
  sliby: PromisesWorkspace,
  terminy: DeadlinesWorkspace,
  kalendar: CalendarWorkspace,
  seo: SeoWorkspace,
  radar: RadarWorkspace,
  outreach: OutreachWorkspace,
  "automation-leads": AutomationLeadsWorkspace,
  "automation-sends": AutomationSendsWorkspace,
  "automation-accounts": AutomationAccountsWorkspace,
  "automation-replies": AutomationRepliesWorkspace,
  automation: AutomationWorkspace,
  board: BoardWorkspace,
  report: ReportWorkspace,
  ukony: UkonyWorkspace,
  github: GithubWorkspace,
  pripojeni: PripojeniWorkspace,
  prihlaseni: PrihlaseniWorkspace,
  data: DataWorkspace,
  nastaveni: NastaveniWorkspace,
  soukromi: SoukromiWorkspace,
  cashflow: CashflowWorkspace,
  pipeline: PipelineWorkspace,
  "klient-plus": ClientPlusWorkspace,
  provoz: ProvozWorkspace,
  dokumenty: DocumentsWorkspace,
  ridic: DriverWorkspace,
  "kasa-rok": YearCashWorkspace,
  scenarios: ScenariosWorkspace,
};

/* Shell integruje přes tenhle název. Není to kopie mapy, ale její alias,
   aby existovala jedna pravda o tom, co se na které trase maluje. */
export const ROUTE_COMPONENTS = WORKSPACES;

/* Vrací prvek pro aktuální trasu, nebo null, když trasa není registrovaná.
   Jediným zdrojem dat je kontrakt window.Etalon: app se použije jako
   fallback pro jméno trasy (app.aktualni z preview/app.js:3607), žádné
   label ani záznam se tady nevymýšlí. Komponenty si data čtou samy z
   window.Etalon.data a dalších kontraktů. */
export function resolveWorkspace(route, app) {
  const etalon = typeof window === "undefined" ? null : window.Etalon;
  const zdroj = app || (etalon && etalon.app);
  const jmeno = route || (zdroj && zdroj.aktualni);
  const Komponenta = WORKSPACES[jmeno];
  if (!Komponenta) return null;
  return createElement(Komponenta, { key: jmeno });
}
