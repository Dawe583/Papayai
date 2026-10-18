"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { build } = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");

const harness = `
import React from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { VisionUIControllerProvider } from "context";
import { visionTheme } from "./preview/ui/theme.js";
import ProposalsWorkspace from "./preview/ui/features/work/ProposalsWorkspace.jsx";

const model = {
  activeFilter: "all",
  filters: [
    { id: "all", label: "All" },
    { id: "draft", label: "Drafts" },
    { id: "sent", label: "Sent" },
    { id: "accepted", label: "Accepted" },
    { id: "declined", label: "Declined" }
  ],
  metrics: [
    { label: "Awaiting reply", valueText: "1" },
    { label: "Win rate", valueText: "50%" },
    { label: "Longest silence", valueText: "7 days" }
  ],
  responseBalanceText: "1 / 5",
  forecastSample: {
    answered: 2,
    required: 5,
    weightPercent: 40,
    usesOwnWeight: false,
    description: "Borrowed 40 % until five replies, 3 replies to go."
  },
  clients: [{ id: "client-id", label: "client" }],
  rows: [
    { id: "proposal-draft", clientId: "client-id", clientName: "client", amountText: "10000", status: "draft", statusLabel: "Draft", sentLabel: "Not sent", silenceLabel: "", reason: "", canStartJob: false },
    { id: "proposal-sent", clientId: "client-id", clientName: "client", amountText: "20000", status: "sent", statusLabel: "Sent", sentLabel: "sent today", silenceLabel: "7 days", reason: "", canStartJob: false },
    { id: "proposal-accepted", clientId: "client-id", clientName: "client", amountText: "30000", status: "accepted", statusLabel: "Accepted", sentLabel: "sent last week", silenceLabel: "", reason: "", canStartJob: true },
    { id: "proposal-declined", clientId: "client-id", clientName: "client", amountText: "40000", status: "declined", statusLabel: "Declined", sentLabel: "sent last month", silenceLabel: "", reason: "too expensive", canStartJob: false }
  ],
  emptyText: "No proposals yet.",
  noClientsText: "Add a client before you log a proposal."
};

const rootNode = createRoot(document.getElementById("root"));
window.__proposalCalls = [];
window.__proposalStatusResult = true;
window.__proposalStatusThrow = false;
window.__renderProposals = nextModel => {
  window.__lastProposalModel = nextModel;
  return rootNode.render(
    <ThemeProvider theme={visionTheme}>
      <VisionUIControllerProvider>
        <ProposalsWorkspace
          model={nextModel}
          onFilterChange={filter => window.__proposalCalls.push(["filter", filter])}
          onCreateProposal={input => { window.__proposalCalls.push(["create", input]); return "proposal-created"; }}
          onSetProposalStatus={(id, status) => {
            window.__proposalCalls.push(["status", id, status]);
            if (window.__proposalStatusThrow) throw new Error("offline");
            return window.__proposalStatusResult;
          }}
          onRejectProposal={(id, reason) => window.__proposalCalls.push(["reject", id, reason])}
          onAcceptedAction={(id, action) => window.__proposalCalls.push(["accepted", id, action])}
          onNavigate={(route, id) => window.__proposalCalls.push(["navigate", route, id || null])}
        />
      </VisionUIControllerProvider>
    </ThemeProvider>
  );
};
window.__renderProposals(model);
`;

async function renderHarness(t) {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "proposals-harness.jsx", loader: "jsx" },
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
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setContent('<!doctype html><html><body><div id="root"></div></body></html>');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return { page, pageErrors };
}

test("ProposalsWorkspace preserves linked proposal states and actions", async t => {
  const { page, pageErrors } = await renderHarness(t);
  const workspace = page.getByRole("region", { name: "Proposals workspace" });
  await workspace.waitFor({ timeout: 5000 });
  assert.equal(await workspace.getByRole("button", { name: "Pipeline", exact: true }).count(), 1);
  assert.equal(await workspace.getByText("Awaiting reply", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("50%", { exact: true }).count(), 1);
  assert.equal(await workspace.getByText("Accepted / sent: 1 / 5", { exact: true }).count(), 1);
  const signals = workspace.locator('dl[aria-label="Proposal signals"]');
  assert.deepEqual(await signals.locator("dt").evaluateAll(nodes => nodes.map(node => node.textContent.trim())), [
    "Awaiting reply", "Win rate", "Longest silence"
  ], "proposal metrics must read as a compact definition list, not repeated metric cards");
  assert.deepEqual(await signals.locator("dd").evaluateAll(nodes => nodes.map(node => node.textContent.trim())), [
    "1", "50%", "7 days"
  ]);
  const forecast = workspace.getByRole("region", { name: "Forecast confidence" });
  assert.equal(await forecast.getByText("Borrowed 40 % until five replies, 3 replies to go.", { exact: true }).count(), 1);
  const runwaySample = forecast.getByRole("meter", { name: "Runway sample, 2 of 5 answered proposals, borrowed weight" });
  assert.equal(await runwaySample.getAttribute("aria-valuenow"), "2");
  assert.equal(await runwaySample.getAttribute("aria-valuemax"), "5");
  const sentFilter = workspace.getByRole("button", { name: "Sent", exact: true });
  await sentFilter.click();
  assert.deepEqual(await page.evaluate(() => window.__proposalCalls.at(-1)), ["filter", "sent"]);

  const markDraftSent = workspace.getByRole("button", { name: "Mark proposal draft as sent", exact: true });
  assert.equal((await markDraftSent.innerText()).trim(), "Mark as sent");
  await workspace.getByText("This records the sent date only. It does not send email.", { exact: true }).waitFor({ timeout: 5000 });
  await markDraftSent.click();
  assert.deepEqual(await page.evaluate(() => window.__proposalCalls.at(-1)), ["status", "proposal-draft", "sent"]);
  await workspace.getByRole("button", { name: "Accept proposal sent", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__proposalCalls.at(-1)), ["status", "proposal-sent", "accepted"]);
  await workspace.getByRole("button", { name: "Mark proposal sent again", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__proposalCalls.at(-1)), ["status", "proposal-sent", "sent"]);
  await workspace.getByRole("button", { name: "Reject proposal sent", exact: true }).click();
  const rejection = page.getByRole("dialog", { name: "Decline proposal" });
  assert.deepEqual(await rejection.evaluate(dialog => ({
    background: getComputedStyle(dialog).backgroundColor,
    color: getComputedStyle(dialog).color
  })), {
    background: "rgb(255, 255, 255)",
    color: "rgb(15, 21, 53)"
  }, "decline dialog must use the same light form surface");
  await rejection.getByRole("textbox", { name: "Reason", exact: true }).fill("  TOO HIGH PRICE  ");
  await rejection.getByRole("button", { name: "Save reason", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__proposalCalls.at(-1)), ["reject", "proposal-sent", "too high price"]);

  await page.evaluate(() => { window.__proposalStatusResult = false; });
  await markDraftSent.click();
  const statusError = workspace.getByRole("alert").filter({ hasText: "Proposal status could not be updated. Try again." });
  await statusError.waitFor({ timeout: 1000 });
  assert.equal(await statusError.count(), 1, "a refused status write must report an accessible error");
  await page.evaluate(() => { window.__proposalStatusThrow = true; });
  await markDraftSent.click();
  assert.equal(await statusError.count(), 1, "a thrown status write must report the same accessible error");

  await workspace.getByRole("button", { name: "Start job from proposal accepted", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__proposalCalls.at(-1)), ["accepted", "proposal-accepted", "start-job"]);
  await workspace.getByRole("button", { name: "Keep proposal accepted without a job", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__proposalCalls.at(-1)), ["accepted", "proposal-accepted", "just-looking"]);

  await workspace.getByRole("button", { name: "New proposal", exact: true }).click();
  const creation = page.getByRole("dialog", { name: "Create proposal" });
  assert.deepEqual(await creation.evaluate(dialog => ({
    background: getComputedStyle(dialog).backgroundColor,
    color: getComputedStyle(dialog).color
  })), {
    background: "rgb(255, 255, 255)",
    color: "rgb(15, 21, 53)"
  }, "proposal creation must use the light form surface");
  const proposalAmount = creation.getByRole("spinbutton", { name: "Amount", exact: true });
  assert.deepEqual(await proposalAmount.evaluate(input => ({
    color: getComputedStyle(input).color,
    background: getComputedStyle(input.closest(".MuiInputBase-root")).backgroundColor
  })), {
    color: "rgb(15, 21, 53)",
    background: "rgb(255, 255, 255)"
  }, "proposal amount entry must stay legible on the light form");
  const create = creation.getByRole("button", { name: "Create proposal", exact: true });
  await creation.getByRole("combobox", { name: "Client", exact: true }).selectOption("client-id");
  await creation.getByRole("spinbutton", { name: "Amount", exact: true }).fill("0");
  assert.equal(await create.isDisabled(), true, "proposal amount must be positive");
  await creation.getByRole("spinbutton", { name: "Amount", exact: true }).fill("10000");
  assert.equal(await create.isDisabled(), false);
  await create.click();
  assert.deepEqual(await page.evaluate(() => window.__proposalCalls.at(-1)), ["create", { clientId: "client-id", amount: 10000 }]);

  const noClients = await page.evaluate(() => ({ ...window.__lastProposalModel, clients: [], rows: [] }));
  await page.evaluate(nextModel => window.__renderProposals(nextModel), noClients);
  await workspace.getByText("Add a client before you log a proposal.", { exact: true }).waitFor({ timeout: 5000 });
  await workspace.getByRole("button", { name: "Go to Clients", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__proposalCalls.at(-1)), ["navigate", "Clients", null]);
  assert.deepEqual(pageErrors, []);
});
