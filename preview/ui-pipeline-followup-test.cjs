"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { build } = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");

function createPipelineFixture(signedIn = true) {
  const proposal = {
    id: "proposal-1",
    klient: "client-1",
    stav: "odeslaná",
    odeslano: "2026-10-13",
    odpoved: null,
    followup: "",
    cena: 12500
  };
  const followupCalls = [];
  const data = {
    db: { zakazky: [], nabidky: [proposal], klienti: [{ id: "client-1", jmeno: "Orchard Studio" }] },
    DEN: 86400000,
    dnes: () => new Date("2026-10-14T00:00:00.000Z"),
    den: value => value instanceof Date ? value.toISOString().slice(0, 10) : String(value),
    zDne: value => new Date(`${value}T00:00:00.000Z`),
    konverze: () => Array.from({ length: 6 }, () => ({ vaha: 0 })),
    vystaveno: () => 0,
    jmenoKlienta: id => id === "client-1" ? "Orchard Studio" : ""
  };
  data.zmen = change => {
    const changed = change(data.db);
    if (changed) followupCalls.push([proposal.id, proposal.followup]);
    return changed;
  };
  const sourceCalls = [];
  const Etalon = {
    data, ucet: { mam: () => signedIn },
    crm: {
      zdroje: () => ["referral", "web", "portal"],
      nastavZdroj: (...fields) => {
        sourceCalls.push(fields);
        return fields[0];
      }
    }
  };
  return { Etalon, proposal, followupCalls, sourceCalls };
}

const harness = `
import React from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { VisionUIControllerProvider } from "context";
import { visionTheme } from "./preview/ui/theme.js";
import PipelineWorkspace from "./preview/ui/features/work/PipelineWorkspace.jsx";

const model = {
  state: "ready",
  rows: [],
  columns: [],
  clients: [{ id: "client-1", name: "Orchard Studio" }],
  proposalTemplates: [
    { id: "web", name: "Website", text: "Website including launch and handover" },
    { id: "agent", name: "Agent", text: "Agent deployment including training" },
    { id: "audit", name: "Audit", text: "Technical audit with written report" }
  ],
  metrics: { openCount: 4, remainingAmount: 56800, weightedAmount: 28400 },
  followups: [{
    id: "proposal-1",
    title: "Proposal for Orchard Studio",
    clientName: "Orchard Studio",
    dueDate: "2026-10-20",
    status: "Upcoming",
    manualDate: false
  }],
  outcomes: {
    wonCount: 2,
    wonAmount: 12000,
    lostCount: 4,
    lostAmount: 29500,
    topReasons: [{ reason: "Budget", count: 2 }, { reason: "Pricing", count: 1 }, { reason: "no reason", count: 1 }]
  },
  commissions: [{ referrer: "Bee", amount: 2500 }, { referrer: "Ada", amount: 2000 }],
  commissionTotal: 4500,
  sourceCounts: { referral: 1, web: 2, portal: 0 },
  sourceJobs: [{
    id: "job-1", title: "Kitchen update", clientName: "Orchard Studio",
    phase: 3, source: "referral", referrer: "Partner", commissionPercent: 5
  }],
  sourceOptions: [
    { value: "referral", label: "Referral" },
    { value: "web", label: "Web" },
    { value: "portal", label: "Portal" }
  ],
};
const rootNode = createRoot(document.getElementById("root"));
window.__followupCalls = [];
window.__outcomeCalls = [];
window.__proposalCalls = [];
window.__navigationCalls = [];
window.__renderPipeline = (nextModel = model) => rootNode.render(
  <ThemeProvider theme={visionTheme(window.__testThemeMode)}>
    <VisionUIControllerProvider>
      <PipelineWorkspace
        model={nextModel}
        onScheduleFollowup={(id, date) => {
          window.__followupCalls.push([id, date]);
          return true;
        }}
        onRecordOutcome={(id, won, reason) => {
          window.__outcomeCalls.push([id, won, reason]);
          return won || Boolean(reason.trim());
        }}
        onCreateProposal={fields => {
          window.__proposalCalls.push(fields);
          return "proposal-created";
        }}
        onSetLeadSource={(...fields) => {
          window.__leadSourceCalls.push(fields);
          return true;
        }}
        onNavigate={route => window.__navigationCalls.push(route)}
      />
    </VisionUIControllerProvider>
  </ThemeProvider>
);
window.__leadSourceCalls = [];
window.__renderPipeline();

`;

async function renderHarness(t, themeMode = "dark") {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "pipeline-followup-harness.jsx", loader: "jsx" },
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    alias: {
      assets: path.join(root, "preview/ui/vendor/vision-ui/src/assets"),
      components: path.join(root, "preview/ui/vendor/vision-ui/src/components"),
      context: path.join(root, "preview/ui/vendor/vision-ui/src/context"),
      examples: path.join(root, "preview/ui/vendor/vision-ui/src/examples")
    },
    jsx: "automatic",
    loader: { ".js": "jsx", ".png": "dataurl", ".woff2": "dataurl", ".css": "empty" },
    legalComments: "none"
  });
  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") pageErrors.push(message.text());
  });
  await page.setContent(`<!doctype html><html><body style="margin:0;background:${themeMode === "light" ? "#f4f6fb" : "#060b26"}"><div id="root"></div></body></html>`);
  await page.evaluate(mode => { window.__testThemeMode = mode; }, themeMode);
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return { page, pageErrors };
}

test("Pipeline runtime projects sent proposals and writes follow-up dates through data", async () => {
  const { vytvorPipelineRuntime } = await import("./ui/pipeline-runtime.mjs");
  const fixture = createPipelineFixture();
  fixture.Etalon.data.db.nabidky.push(
    { ...fixture.proposal, id: "overdue-proposal", followup: "2026-10-13" },
    { ...fixture.proposal, id: "today-proposal", followup: "2026-10-14" },
    { ...fixture.proposal, id: "unscheduled-proposal", odeslano: "invalid", followup: "2026-02-30" },
    { ...fixture.proposal, id: "answered-proposal", odpoved: "2026-10-14" },
    { ...fixture.proposal, id: "draft-proposal", stav: "draft" },
    { ...fixture.proposal, id: null }
  );
  const runtime = vytvorPipelineRuntime(fixture.Etalon);
  const model = runtime.ctiPipeline();
  assert.deepEqual(model.followups.map(({ id, dueDate, status, manualDate }) => ({ id, dueDate, status, manualDate })), [
    { id: "overdue-proposal", dueDate: "2026-10-13", status: "Overdue", manualDate: true },
    { id: "today-proposal", dueDate: "2026-10-14", status: "Today", manualDate: true },
    { id: "unscheduled-proposal", dueDate: "", status: "Unscheduled", manualDate: false },
    { id: "proposal-1", dueDate: "2026-10-20", status: "Upcoming", manualDate: false }
  ]);
  assert.equal(runtime.scheduleFollowup("proposal-1", "2026-10-24"), true);
  assert.deepEqual(fixture.followupCalls, [["proposal-1", "2026-10-24"]]);
  assert.equal(fixture.proposal.followup, "2026-10-24");
  assert.equal(runtime.scheduleFollowup("", "2026-10-24"), false);
  assert.equal(runtime.scheduleFollowup("proposal-1", null), false);
  assert.equal(fixture.followupCalls.length, 1, "invalid input must not reach the data writer");
  assert.equal(runtime.scheduleFollowup("proposal-1", ""), true, "clearing manual date must restore the automatic reminder");
  assert.equal(fixture.proposal.followup, "");
  assert.equal(runtime.ctiPipeline().followups.find(row => row.id === "proposal-1")?.dueDate, "2026-10-20");
  assert.deepEqual(fixture.followupCalls, [["proposal-1", "2026-10-24"], ["proposal-1", ""]]);

  const signedOut = createPipelineFixture(false);
  assert.equal(vytvorPipelineRuntime(signedOut.Etalon).scheduleFollowup("proposal-1", "2026-10-24"), false);
  assert.equal(signedOut.followupCalls.length, 0, "signed-out callers must not mutate proposals");
});
test("Pipeline records proposal outcomes through the canonical data writer", async () => {
  const { vytvorPipelineRuntime } = await import("./ui/pipeline-runtime.mjs");
  const fixture = createPipelineFixture();
  const runtime = vytvorPipelineRuntime(fixture.Etalon);

  assert.equal(runtime.recordOutcome("proposal-1", false, "  "), false, "a rejection requires a reason");
  assert.equal(runtime.recordOutcome("proposal-1", "won", ""), false, "the outcome must be explicit");
  assert.equal(fixture.followupCalls.length, 0, "invalid outcomes must not reach the writer");
  const longReason = `  ${"x".repeat(205)}  `;
  assert.equal(runtime.recordOutcome("proposal-1", false, longReason), true);
  assert.equal(fixture.proposal.stav, "odmítnutá");
  assert.equal(fixture.proposal.odpoved, "2026-10-14");
  assert.equal(fixture.proposal.duvod, "x".repeat(200));
  assert.equal(fixture.proposal.followup, "");
  assert.equal(fixture.followupCalls.length, 1);

  const accepted = createPipelineFixture();
  assert.equal(vytvorPipelineRuntime(accepted.Etalon).recordOutcome("proposal-1", true, ""), true);
  assert.equal(accepted.proposal.stav, "přijatá");
  assert.equal(accepted.proposal.odpoved, "2026-10-14");
  assert.equal(accepted.proposal.duvod, "");
  assert.equal(accepted.proposal.followup, "");

  const signedOut = createPipelineFixture(false);
  assert.equal(vytvorPipelineRuntime(signedOut.Etalon).recordOutcome("proposal-1", true, ""), false);
  assert.equal(signedOut.proposal.stav, "odeslaná");
  assert.equal(signedOut.followupCalls.length, 0);

  const alreadyAnswered = createPipelineFixture();
  alreadyAnswered.proposal.odpoved = "2026-10-13";
  assert.equal(vytvorPipelineRuntime(alreadyAnswered.Etalon).recordOutcome("proposal-1", true, ""), false);
  assert.equal(alreadyAnswered.proposal.stav, "odeslaná");
});
test("Pipeline runtime aggregates recorded proposal outcomes and ranks loss reasons", async () => {
  const { vytvorPipelineRuntime } = await import("./ui/pipeline-runtime.mjs");
  const fixture = createPipelineFixture();
  fixture.Etalon.data.db.nabidky.push(
    { ...fixture.proposal, id: "won-one", stav: "přijatá", cena: 8000 },
    { ...fixture.proposal, id: "won-two", stav: "přijatá", cena: "4000" },
    { ...fixture.proposal, id: "lost-one", stav: "odmítnutá", cena: 16000, duvod: "Budget" },
    { ...fixture.proposal, id: "lost-two", stav: "odmítnutá", cena: 6000, duvod: "Pricing" },
    { ...fixture.proposal, id: "lost-three", stav: "odmítnutá", cena: 7000, duvod: "Budget" },
    { ...fixture.proposal, id: "lost-four", stav: "odmítnutá", cena: 500, duvod: "" },
    { ...fixture.proposal, id: "lost-five", stav: "odmítnutá", cena: 100, duvod: "Timeline" },
    { ...fixture.proposal, id: "lost-six", stav: "odmítnutá", cena: 100, duvod: "Scope" },
    { ...fixture.proposal, id: "lost-seven", stav: "odmítnutá", cena: 100, duvod: "Communication" }
  );
  const summary = vytvorPipelineRuntime(fixture.Etalon).ctiPipeline().outcomes;
  assert.deepEqual({
    wonCount: summary.wonCount,
    wonAmount: summary.wonAmount,
    lostCount: summary.lostCount,
    lostAmount: summary.lostAmount
  }, { wonCount: 2, wonAmount: 12000, lostCount: 7, lostAmount: 29800 });
  assert.deepEqual(summary.topReasons, [
    { reason: "Budget", count: 2 },
    { reason: "Pricing", count: 1 },
    { reason: "no reason", count: 1 },
    { reason: "Timeline", count: 1 },
    { reason: "Scope", count: 1 }
  ]);
  assert.equal(Object.isFrozen(summary.topReasons), true);

  const empty = vytvorPipelineRuntime(createPipelineFixture().Etalon).ctiPipeline().outcomes;
  assert.deepEqual({
    wonCount: empty.wonCount,
    wonAmount: empty.wonAmount,
    lostCount: empty.lostCount,
    lostAmount: empty.lostAmount,
    topReasons: empty.topReasons
  }, { wonCount: 0, wonAmount: 0, lostCount: 0, lostAmount: 0, topReasons: [] });
});
test("Pipeline projects real clients and canonical proposal templates", async () => {
  const { vytvorPipelineRuntime } = await import("./ui/pipeline-runtime.mjs");
  const model = vytvorPipelineRuntime(createPipelineFixture().Etalon).ctiPipeline();
  assert.deepEqual(model.clients, [{ id: "client-1", name: "Orchard Studio" }]);
  assert.deepEqual(model.proposalTemplates, [
    { id: "web", name: "Website", text: "Website including launch and handover" },
    { id: "agent", name: "Agent", text: "Agent deployment including training" },
    { id: "audit", name: "Audit", text: "Technical audit with written report" }
  ]);
});
test("Pipeline projects earned referral commissions only from won jobs", async () => {
  const { vytvorPipelineRuntime } = await import("./ui/pipeline-runtime.mjs");
  const fixture = createPipelineFixture();
  fixture.Etalon.data.db.zakazky.push(
    { id: "pre-handover", faze: 4, cena: 30000, doporucitel: "Early", provize: 50 },
    { id: "handover-bee", faze: 5, cena: 10001, doporucitel: "Bee", provize: 10 },
    { id: "paid-ada", faze: 6, cena: 5000, doporucitel: "Ada", provize: 20 },
    { id: "care-bee", faze: 7, cena: 7500, doporucitel: "Bee", provize: 20 },
    { id: "care-ada", faze: 7, cena: 5000, doporucitel: "Ada", provize: 10 },
    { id: "care-zoe", faze: 7, cena: 15000, doporucitel: "Zoe", provize: 10 },
    { id: "no-referrer", faze: 7, cena: 20000, provize: 50 }
  );
  const model = vytvorPipelineRuntime(fixture.Etalon).ctiPipeline();
  assert.deepEqual(model.commissions, [
    { referrer: "Bee", amount: 2500 },
    { referrer: "Ada", amount: 1500 },
    { referrer: "Zoe", amount: 1500 }
  ]);
  assert.equal(model.commissionTotal, 5500);
  assert.equal(model.commissions.every(Object.isFrozen), true);

  const empty = vytvorPipelineRuntime(createPipelineFixture().Etalon).ctiPipeline();
  assert.deepEqual(empty.commissions, []);
  assert.equal(empty.commissionTotal, 0);
});
test("Pipeline counts only canonical lead sources across all job phases", async () => {
  const { vytvorPipelineRuntime } = await import("./ui/pipeline-runtime.mjs");
  const fixture = createPipelineFixture();
  fixture.Etalon.data.db.zakazky.push(
    { id: "referral-open", faze: 1, zdroj: "referral" },
    { id: "web-paid", faze: 6, zdroj: "web" },
    { id: "web-care", faze: 7, zdroj: "web" },
    { id: "portal-archived", faze: 8, zdroj: "portal" },
    { id: "other-source", faze: 6, zdroj: "inbound" }
  );
  const model = vytvorPipelineRuntime(fixture.Etalon).ctiPipeline();
  assert.deepEqual(model.sourceCounts, { referral: 1, web: 2, portal: 1 });
  assert.equal(Object.isFrozen(model.sourceCounts), true);

  const empty = vytvorPipelineRuntime(createPipelineFixture().Etalon).ctiPipeline();
  assert.deepEqual(empty.sourceCounts, { referral: 0, web: 0, portal: 0 });
});
test("Pipeline projects existing job attribution for editing", async () => {
  const { vytvorPipelineRuntime } = await import("./ui/pipeline-runtime.mjs");
  const fixture = createPipelineFixture();
  fixture.Etalon.data.db.zakazky.push({
    id: "archived-job", faze: 7, nazev: "Archived project", klient: "client-1",
    zdroj: "referral", doporucitel: "Partner", provize: "7"
  });
  const model = vytvorPipelineRuntime(fixture.Etalon).ctiPipeline();
  assert.deepEqual(model.sourceJobs, [{
    id: "archived-job", title: "Archived project", clientName: "Orchard Studio",
    phase: 7, source: "referral", referrer: "Partner", commissionPercent: 7
  }]);
  assert.equal(Object.isFrozen(model.sourceJobs), true);
  assert.equal(Object.isFrozen(model.sourceJobs[0]), true);
});
test("Pipeline refuses lead-source edits for unknown jobs and source values", async () => {
  const { vytvorPipelineRuntime } = await import("./ui/pipeline-runtime.mjs");
  const fixture = createPipelineFixture();
  fixture.Etalon.data.db.zakazky.push({ id: "job-1", faze: 2, zdroj: "web" });
  const runtime = vytvorPipelineRuntime(fixture.Etalon);
  assert.equal(runtime.setLeadSource("missing-job", "web", "", 0), false);
  assert.equal(runtime.setLeadSource("job-1", "inbound", "", 0), false);
  assert.deepEqual(fixture.sourceCalls, [], "refused edits must not reach the CRM owner");

  const signedOut = createPipelineFixture(false);
  signedOut.Etalon.data.db.zakazky.push({ id: "job-1", faze: 2, zdroj: "web" });
  assert.equal(vytvorPipelineRuntime(signedOut.Etalon).setLeadSource("job-1", "referral", "Partner", 5), false);
  assert.deepEqual(signedOut.sourceCalls, []);
});




test("Pipeline displays outcome totals and the common loss reasons", async t => {
  const { page } = await renderHarness(t);
  assert.equal(await page.locator('[data-pipeline-layout="vision-tables"] .MuiCard-root').count(), 2,
    "Pipeline must follow the pinned two-card Tables composition instead of adding a generic third card");
  const overview = page.getByRole("region", { name: "Pipeline overview" });
  assert.equal(await overview.getByText("4", { exact: true }).count(), 1);
  assert.equal(await overview.getByText("56,800 CZK", { exact: true }).count(), 1);
  assert.equal(await overview.getByText("28,400 CZK", { exact: true }).count(), 1);
  await page.setViewportSize({ width: 320, height: 800 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true,
    "the pipeline overview must fit a 320px phone viewport");
  const summary = page.getByRole("region", { name: "Proposal outcomes summary" });
  assert.equal(await summary.count(), 1);
  assert.equal(await summary.getByRole("heading", { name: "Proposal outcomes", exact: true }).count(), 1);
  assert.equal(await summary.getByText("2 proposals · 12,000 CZK", { exact: true }).count(), 1);
  assert.equal(await summary.getByText("4 proposals · 29,500 CZK", { exact: true }).count(), 1);
  assert.equal(await summary.getByText("Budget · 2", { exact: true }).count(), 1);

  await page.evaluate(() => window.__renderPipeline({
    state: "ready", rows: [], columns: [], metrics: { openCount: 0, remainingAmount: 0, weightedAmount: 0 },
    outcomes: { wonCount: 0, wonAmount: 0, lostCount: 0, lostAmount: 0, topReasons: [] }, followups: []
  }));
  assert.equal(await page.getByText("No outcomes recorded yet.", { exact: true }).count(), 1);
});
test("Pipeline displays grouped commissions to pay and an honest empty state", async t => {
  const { page } = await renderHarness(t);
  const commission = page.getByRole("region", { name: "Commission to pay" });
  await page.setViewportSize({ width: 320, height: 800 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true,
    "the commission summary must fit a 320px phone viewport");
  assert.equal(await commission.getByText("Bee", { exact: true }).count(), 1);
  assert.equal(await commission.getByText("2,500 CZK", { exact: true }).count(), 1);
  assert.equal(await commission.getByText("Total due · 4,500 CZK", { exact: true }).count(), 1);
  await page.setViewportSize({ width: 1280, height: 800 });

  await page.evaluate(() => window.__renderPipeline({
    state: "ready", rows: [], columns: [], clients: [], proposalTemplates: [],
    metrics: { openCount: 0, remainingAmount: 0, weightedAmount: 0 },
    outcomes: { wonCount: 0, wonAmount: 0, lostCount: 0, lostAmount: 0, topReasons: [] },
    commissions: [], commissionTotal: 0, followups: []
  }));
  await commission.getByText("No commission pending.", { exact: true }).waitFor();
});
test("Pipeline shows canonical lead-source counts including zeroes", async t => {
  const { page } = await renderHarness(t);
  const sources = page.getByRole("region", { name: "Lead sources" });
  await sources.getByText("Referral · 1", { exact: true }).waitFor();
  await sources.getByText("Web · 2", { exact: true }).waitFor();
  await sources.getByText("Portal · 0", { exact: true }).waitFor();
  await page.evaluate(() => window.__renderPipeline({
    state: "ready", rows: [], columns: [], clients: [], proposalTemplates: [],
    metrics: { openCount: 0, remainingAmount: 0, weightedAmount: 0 },
    outcomes: { wonCount: 0, wonAmount: 0, lostCount: 0, lostAmount: 0, topReasons: [] },
    commissions: [], commissionTotal: 0,
    sourceCounts: { referral: 0, web: 0, portal: 0 },
    followups: []
  }));
  await sources.getByText("Referral · 0", { exact: true }).waitFor();
});
test("Pipeline updates selected job lead-source attribution", async t => {
  const { page } = await renderHarness(t);
  await page.getByRole("button", { name: "Edit lead attribution", exact: true }).click({ timeout: 1500 });
  const form = page.getByRole("form", { name: "Edit lead attribution" });
  await form.getByRole("combobox", { name: "Job", exact: true }).click();
  await page.getByRole("option", { name: "Kitchen update · Orchard Studio · Phase 3", exact: true }).click();
  await form.getByRole("combobox", { name: "Lead source", exact: true }).click();
  await page.getByRole("option", { name: "Portal", exact: true }).click();
  await form.getByRole("textbox", { name: "Referrer", exact: true }).fill("North");
  await form.getByRole("spinbutton", { name: "Commission percent", exact: true }).fill("8");
  await form.getByRole("button", { name: "Save lead attribution", exact: true }).click();
  await form.getByRole("status").getByText("Lead attribution saved.", { exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.__leadSourceCalls), [["job-1", "portal", "North", 8]]);
});

test("Pipeline outcome controls require a rejection reason and expose both decisions", async t => {
  const { page } = await renderHarness(t);
  const row = page.locator('[data-proposal-followup="proposal-1"]');
  const reason = row.getByLabel("Reason for rejecting Proposal for Orchard Studio");
  await reason.fill("  ");
  await row.getByRole("button", { name: "Record rejection for Proposal for Orchard Studio", exact: true }).click();
  await row.getByRole("alert").getByText("Write a reason before recording a rejection.", { exact: true }).waitFor();
  await reason.fill("Budget deferred");
  await row.getByRole("button", { name: "Record rejection for Proposal for Orchard Studio", exact: true }).click();
  await row.getByRole("button", { name: "Record win for Proposal for Orchard Studio", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__outcomeCalls), [
    ["proposal-1", false, "Budget deferred"],
    ["proposal-1", true, ""]
  ]);
});
test("Pipeline creates a client-linked proposal draft from a template", async t => {
  const { page } = await renderHarness(t);
  const createButton = page.getByRole("button", { name: "Create from template", exact: true });
  assert.equal(await createButton.count(), 1);
  await createButton.click();
  const form = page.getByRole("form", { name: "Create proposal from template" });
  await page.setViewportSize({ width: 320, height: 800 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true,
    "the template form must not widen the phone page");
  await form.getByRole("combobox", { name: "Proposal client" }).click();
  await page.getByRole("option", { name: "Orchard Studio", exact: true }).click();
  await form.getByRole("combobox", { name: "Proposal template" }).click();
  await page.getByRole("option", { name: "Website", exact: true }).click();
  await form.getByLabel("Proposal amount").fill("1.5");
  assert.equal(await form.getByRole("button", { name: "Create draft from template", exact: true }).isDisabled(), true,
    "fractional amounts must not reach the proposal writer");
  await form.getByLabel("Proposal amount").fill("5000");
  await form.getByRole("button", { name: "Create draft from template", exact: true }).click();
  await page.setViewportSize({ width: 1280, height: 800 });
  assert.deepEqual(await page.evaluate(() => window.__proposalCalls), [
    { clientId: "client-1", amount: 5000, templateId: "web" }
  ]);
  await form.getByRole("status").getByText("Proposal draft created.", { exact: true }).waitFor();
  await form.getByRole("button", { name: "Open proposals", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__navigationCalls), ["Proposals"]);
});
test("Pipeline template form refuses to create a draft without a client", async t => {
  const { page } = await renderHarness(t);
  await page.evaluate(() => window.__renderPipeline({
    state: "ready",
    rows: [],
    columns: [],
    clients: [],
    proposalTemplates: [],
    metrics: { openCount: 0, remainingAmount: 0, weightedAmount: 0 },
    followups: []
  }));
  await page.getByRole("button", { name: "Create from template", exact: true }).click();
  const form = page.getByRole("form", { name: "Create proposal from template" });
  await form.getByRole("status").getByText("Add a client before creating a proposal.", { exact: true }).waitFor();
  assert.equal(await form.getByRole("button", { name: "Create draft from template" }).count(), 0);
  assert.deepEqual(await page.evaluate(() => window.__proposalCalls), []);
});


test("Pipeline follow-up table saves an explicit date and remains usable on a phone", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const table = page.getByRole("region", { name: "Proposal follow-ups" });
  await table.waitFor({ timeout: 5000 });
  const row = table.locator('[data-proposal-followup="proposal-1"]');
  assert.equal(await row.getByText("Proposal for Orchard Studio", { exact: true }).count(), 1);
  assert.equal(await row.getByText("Orchard Studio", { exact: true }).count(), 1);
  const date = row.getByLabel("Next contact date for Proposal for Orchard Studio");
  await date.fill("2026-10-24");
  await row.getByRole("button", { name: "Save follow-up for Proposal for Orchard Studio", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__followupCalls), [["proposal-1", "2026-10-24"]]);
  await row.getByRole("status").getByText("Follow-up saved.", { exact: true }).waitFor();

  await page.setViewportSize({ width: 320, height: 800 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true,
    "Pipeline follow-ups must scroll within their table rather than widen the phone page");
  assert.equal(await row.isVisible(), true);
  assert.deepEqual(pageErrors, []);

  await page.evaluate(() => window.__renderPipeline({
    state: "ready", rows: [], columns: [], metrics: { openCount: 0, remainingAmount: 0, weightedAmount: 0 }, followups: []
  }));
  await page.getByText("No sent proposals need a follow-up.", { exact: true }).waitFor({ timeout: 5000 });
});
test("Pipeline tables use a legible Vision surface in light appearance", async t => {
  const { page, pageErrors } = await renderHarness(t, "light");
  const card = page.locator('[data-pipeline-layout="vision-tables"] .MuiPaper-root').last();
  await card.waitFor();
  const appearance = await page.evaluate(() => {
    const cards = document.querySelectorAll('[data-pipeline-layout="vision-tables"] .MuiPaper-root');
    const card = cards[cards.length - 1];
    const title = card.querySelector("h2");
    const client = card.querySelector('[data-proposal-followup="proposal-1"] td:nth-child(2) p');
    const date = card.querySelector('input[type="date"]');
    const rejectionReason = card.querySelector('input[aria-label^="Reason for rejecting"]');
    const rejectionAction = card.querySelector('[aria-label^="Record rejection"]');
    const saveAction = card.querySelector('[aria-label^="Save follow-up"]');
    const proposalAction = document.querySelector('[aria-label="Open proposals"]');
    return {
      surface: getComputedStyle(card).backgroundColor,
      image: getComputedStyle(card).backgroundImage,
      title: getComputedStyle(title).color,
      client: getComputedStyle(client).color,
      date: getComputedStyle(date).color,
      dateFill: getComputedStyle(date).backgroundColor,
      rejectionReason: getComputedStyle(rejectionReason).color,
      rejectionFill: getComputedStyle(rejectionReason).backgroundColor,
      rejectionAction: getComputedStyle(rejectionAction).color,
      saveAction: getComputedStyle(saveAction).color,
      proposalAction: getComputedStyle(proposalAction).color
    };
  });
  assert.deepEqual(appearance, {
    surface: "rgb(255, 255, 255)",
    image: "none",
    title: "rgb(31, 41, 55)",
    client: "rgb(31, 41, 55)",
    date: "rgb(31, 41, 55)",
    dateFill: "rgb(237, 242, 247)",
    rejectionReason: "rgb(31, 41, 55)",
    rejectionFill: "rgb(237, 242, 247)",
    rejectionAction: "rgb(67, 24, 255)",
    saveAction: "rgb(67, 24, 255)",
    proposalAction: "rgb(67, 24, 255)"
  });
  assert.deepEqual(pageErrors, []);
});
