"use strict";

const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { build } = require("esbuild");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");

const harness = `
import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { visionTheme } from "./preview/ui/theme.js";
import { VisionUIControllerProvider } from "./preview/ui/vendor/vision-ui/src/context";
import JobsWorkspace from "./preview/ui/features/work/JobsWorkspace.jsx";

const rows = [
  {
    id: "fixture-job-inquiry",
    number: "cislo",
    title: "nazev",
    client: "klient",
    phase: 0,
    phaseLabel: "Inquiry",
    ownerId: "owner-1",
    owner: "Me",
    deadline: "No deadline",
    deadlineDate: "",
    priceText: "10000",
    priceInputText: "10000",
    estimateText: "0",
    nextStep: "dalsiKrok"
  },
  {
    id: "fixture-job-call",
    number: "cislo",
    title: "nazev",
    client: "klient",
    phase: 1,
    phaseLabel: "Call",
    ownerId: "",
    owner: "Anyone",
    deadline: "No deadline",
    deadlineDate: "",
    priceText: "0",
    priceInputText: "0",
    estimateText: "0",
    nextStep: "dalsiKrok"
  }
];

function Harness() {
  const [ownerFilter, setOwnerFilter] = useState("vsichni");
  const [selectedPhases, setSelectedPhases] = useState([]);
  const [selectedJobId, setSelectedJobId] = useState(null);
  const [jobPrefill, setJobPrefill] = useState(null);
  window.__setJobPrefill = setJobPrefill;
  if (typeof window.__jobPrefillConsumed !== "number") window.__jobPrefillConsumed = 0;
  if (!Array.isArray(window.__jobCreateCalls)) window.__jobCreateCalls = [];
  window.__setOrphanJobOwner = () => {
    rows[0].ownerId = "deleted-owner";
    rows[0].owner = "Previous owner";
    setSelectedPhases(current => current.slice());
  };
  const clients = [{ id: "client-1", name: "klient" }];
  const jobs = {
    ownerFilterAvailable: true,
    ownerFilter,
    currentOwnerId: "owner-1",
    ownerOptions: [
      { id: "", label: "Anyone" },
      { id: "owner-1", label: "Me" },
      { id: "owner-2", label: "Other owner" }
    ],
    phaseOptions: [
      { phase: 0, label: "Inquiry" },
      { phase: 1, label: "Call" },
      { phase: 2, label: "Proposal" },
      { phase: 3, label: "Deposit" },
      { phase: 4, label: "Build" },
      { phase: 5, label: "Handover" },
      { phase: 6, label: "Paid" },
      { phase: 7, label: "Care" }
    ],
    rows,
    phases: [
      { phase: 0, label: "Inquiry", count: 1 },
      { phase: 1, label: "Call", count: 1 }
    ],
    archive: []
  };

  return <JobsWorkspace
    jobs={jobs}
    clients={clients}
    onOwnerFilter={value => {
      window.__ownerFilter = value;
      setOwnerFilter(value);
    }}
    selectedPhases={selectedPhases}
    onSelectedPhases={setSelectedPhases}
    selectedJobId={selectedJobId}
    onSelectJob={id => {
      window.__selectedJobId = id;
      setSelectedJobId(id);
    }}
    getJob={id => rows.find(job => job.id === id) || null}
    onSaveField={() => true}
    onAssignJobOwner={(id, ownerId) => {
      window.__ownerAssignments = [...(window.__ownerAssignments || []), [id, ownerId]];
      return true;
    }}
    onMoveJobToPhase={(id, targetPhase) => {
      window.__phaseMoves = [...(window.__phaseMoves || []), [id, targetPhase]];
      return true;
    }}
    jobPrefill={jobPrefill}
    onJobPrefillConsumed={() => {
      window.__jobPrefillConsumed++;
      setJobPrefill(null);
    }}
    onCreateJob={fields => {
      window.__jobCreateCalls.push(fields);
      window.__createdJob = fields;
      rows.unshift({
        id: "job-created",
        number: "999",
        title: fields.nazev,
        client: "klient",
        phase: 0,
        phaseLabel: "Inquiry",
        owner: "Me",
        ownerId: "owner-1",
        deadlineDate: fields.termin,
        priceInputText: String(fields.cena),
        estimateText: String(fields.odhad),
        nextStep: fields.dalsiKrok
      });
      return "job-created";
    }}
  />;
}

createRoot(document.getElementById("root")).render(
  <ThemeProvider theme={visionTheme}>
    <VisionUIControllerProvider><Harness /></VisionUIControllerProvider>
  </ThemeProvider>
);
`;

test("JobsWorkspace renders Papayai fields, filters, selection, and New job callback", async t => {
  const bundle = await build({
    absWorkingDir: root,
    stdin: { contents: harness, resolveDir: root, sourcefile: "jobs-workspace-harness.jsx", loader: "jsx" },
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
  try {
    await page.getByRole("button", { name: "New job", exact: true }).waitFor({ timeout: 5000 });
  } catch (error) {
    throw new Error(`${error.message}\npageErrors: ${pageErrors.join("\n") || "(none)"}`);
  }

  const jobsCard = page.getByRole("region", { name: "Work in progress", exact: true });
  const cardStyle = await jobsCard.evaluate(element => {
    const style = getComputedStyle(element);
    return {
      radius: style.borderRadius,
      shadow: style.boxShadow,
      image: style.backgroundImage,
      padding: style.padding,
      background: style.backgroundColor
    };
  });
  assert.equal(cardStyle.radius, "20px", "Jobs must use the pinned Vision Card radius");
  assert.notEqual(cardStyle.shadow, "none", "Jobs must use the pinned Vision Card shadow");
  assert.match(cardStyle.image, /^linear-gradient\(/, "Jobs must use the pinned Vision Card gradient");
  assert.equal(cardStyle.padding, "22px", "Jobs must use the pinned Vision Card padding");
  assert.equal(cardStyle.background, "rgb(3, 12, 29)", "Jobs keeps the source Card gradient on a dark underlay");
  const jobDataCell = page.locator("[data-job-row] td").first();
  assert.equal(await jobDataCell.evaluate(cell => getComputedStyle(cell).backgroundColor), "rgba(0, 0, 0, 0)",
    "Jobs cells must use the pinned transparent VuiBox table cells");
  assert.equal(await jobsCard.locator("h2").evaluate(element => getComputedStyle(element).color), "rgb(255, 255, 255)",
    "Jobs Card headings must use the pinned white type");
  assert.equal(await jobsCard.locator("thead th").first().evaluate(cell => getComputedStyle(cell).textTransform), "uppercase",
    "Jobs table headers must follow the pinned uppercase style");
  const jobClientCell = page.locator("[data-job-row] td").nth(1).locator(".MuiTypography-root");
  assert.equal(await jobClientCell.evaluate(element => getComputedStyle(element).color), "rgb(203, 213, 225)",
    "Jobs uses the Vision on-dark text token inside its Card");

  assert.equal(await page.locator("[data-job-row]").count(), 2);
  assert.equal(await page.locator('[data-job-row="fixture-job-inquiry"]').getByText("klient", { exact: true }).count(), 1);
  assert.equal(await page.locator('[data-job-row="fixture-job-inquiry"]').getByText("10000", { exact: true }).count(), 1);
  const tableColumns = await page.locator("table").evaluate(table => ({
    head: Array.from(table.tHead.rows[0].cells, cell => Math.round(cell.getBoundingClientRect().left)),
    row: Array.from(table.tBodies[0].rows[0].cells, cell => Math.round(cell.getBoundingClientRect().left))
  }));
  assert.deepEqual(tableColumns.head, tableColumns.row, "Jobs header columns must align with job data cells");

  await page.getByRole("button", { name: "Mine", exact: true }).click();
  assert.equal(await page.evaluate(() => window.__ownerFilter), "ja");
  assert.equal(await page.getByRole("button", { name: "Mine", exact: true }).getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Everyone", exact: true }).click();
  assert.equal(await page.evaluate(() => window.__ownerFilter), "vsichni");

  await page.getByRole("button", { name: "Inquiry 1", exact: true }).click();
  assert.equal(await page.locator("[data-job-row]").count(), 1);
  const inquiryRow = page.locator('[data-job-row="fixture-job-inquiry"]');
  await inquiryRow.getByRole("button", { name: "Open job cislo nazev", exact: true }).click();
  assert.equal(await page.getByLabel("Job name").inputValue(), "nazev");
  assert.equal(await page.getByText("klient", { exact: true }).count(), 1);
  assert.equal(await page.getByText("Inquiry", { exact: true }).count(), 1);
  assert.equal(await page.getByText("Me", { exact: true }).count(), 1);
  assert.equal(await page.getByLabel("Deadline").inputValue(), "");
  assert.equal(await page.getByLabel("Price").inputValue(), "10000");
  assert.equal(await page.getByLabel("Estimated scope").inputValue(), "0");
  assert.equal(await page.getByLabel("Next step").inputValue(), "dalsiKrok");

  const ownerSelect = page.getByRole("combobox", { name: "Owner" });
  assert.equal(await ownerSelect.count(), 1, "job detail must expose a labelled owner selector");
  await ownerSelect.click();
  await page.getByRole("option", { name: "Other owner", exact: true }).click();
  await page.getByRole("combobox", { name: "Owner" }).click();
  await page.getByRole("option", { name: "Anyone", exact: true }).click();
  const phaseSelect = page.getByRole("combobox", { name: "Phase" });
  assert.equal(await phaseSelect.count(), 1, "job detail must expose a labelled phase selector");
  await phaseSelect.click();
  await page.getByRole("option", { name: "Build", exact: true }).click();
  assert.deepEqual(await page.evaluate(() => window.__ownerAssignments), [
    ["fixture-job-inquiry", "owner-2"],
    ["fixture-job-inquiry", ""]
  ]);
  assert.deepEqual(await page.evaluate(() => window.__phaseMoves), [["fixture-job-inquiry", 4]]);

  await page.evaluate(() => window.__setOrphanJobOwner());
  await page.waitForFunction(() =>
    document.getElementById("job-owner")?.textContent?.trim() === "Previous owner",
  null, { timeout: 1500 });
  await page.getByRole("combobox", { name: "Owner" }).click();
  const orphanOwnerOption = page.getByRole("option", { name: "Previous owner", exact: true });
  assert.equal(await orphanOwnerOption.count(), 1, "a stale owner must remain visible in the selector");
  assert.equal(await orphanOwnerOption.getAttribute("aria-disabled"), "true",
    "a stale owner must not be assignable again");
  await page.keyboard.press("Escape");
  assert.deepEqual(await page.evaluate(() => window.__ownerAssignments), [
    ["fixture-job-inquiry", "owner-2"],
    ["fixture-job-inquiry", ""]
  ], "showing an orphaned owner must not issue a new assignment");

  await page.getByRole("button", { name: "Back to Jobs", exact: true }).click();
  assert.equal(await page.locator("[data-job-row]").count(), 1);
  assert.equal(await page.locator('[data-job-row="fixture-job-inquiry"]').count(), 1);
  await page.getByRole("button", { name: "Clear phase filters", exact: true }).click();
  assert.equal(await page.locator("[data-job-row]").count(), 2);

  const browseServices = page.getByRole("button", { name: "Browse services", exact: true });
  assert.equal(await browseServices.count(), 1, "Jobs must expose its service catalog");
  await browseServices.click();
  const catalog = page.getByRole("region", { name: "What we do" });
  await catalog.waitFor({ timeout: 5000 });
  await catalog.getByRole("button", { name: "Create Automation job", exact: true }).click();
  const catalogDialog = page.getByRole("dialog", { name: "New job" });
  await catalogDialog.waitFor({ timeout: 5000 });
  await page.waitForFunction(() => document.querySelector("#new-job-kind")?.textContent?.trim() === "Automation");
  assert.equal(await catalogDialog.getByRole("combobox", { name: "Kind" }).innerText(), "Automation");
  assert.equal(await page.evaluate(() => window.__createdJob), undefined, "choosing a catalog item must prefill rather than create a job");
  await catalogDialog.getByRole("button", { name: "Cancel", exact: true }).click();

  await page.getByRole("button", { name: "New job", exact: true }).click();
  const client = page.getByRole("combobox", { name: "Client" });
  await client.click();
  await page.getByRole("option", { name: "klient", exact: true }).click();
  await page.getByLabel("Job name").fill("nazev");
  const kind = page.getByRole("combobox", { name: "Kind" });
  const legacyKinds = ["Web", "App development", "Automation", "Agent", "LeadGen", "Ads", "Audit", "Training"];
  const nativeSelect = await kind.evaluate(element => element.tagName === "SELECT");
  if (!nativeSelect) await kind.click();
  const kindOptions = nativeSelect ? kind.locator("option") : page.getByRole("option");
  assert.deepEqual(
    (await kindOptions.allTextContents()).map(label => label.trim()),
    legacyKinds
  );
  if (nativeSelect) {
    await kind.selectOption({ label: "Automation" });
  } else {
    await page.getByRole("option", { name: "Automation", exact: true }).click();
  }
  await page.getByLabel("Price").fill("-1");
  await page.getByLabel("Estimate").fill("0");
  await page.getByLabel("Deadline").fill("");
  await page.getByLabel("Next step").fill("dalsiKrok");
  await page.getByRole("button", { name: /^Create(?: job)?$/ }).click();
  assert.match(
    await page.getByRole("alert").innerText(),
    /^Price must be a nonnegative whole number/
  );
  assert.equal(await page.evaluate(() => window.__createdJob), undefined);

  await page.getByLabel("Price").fill("10000");
  await page.getByRole("button", { name: /^Create(?: job)?$/ }).click();

  const created = await page.evaluate(() => window.__createdJob);
  assert.ok(created, "Create must call the Papayai job callback");
  assert.deepEqual(
    {
      klient: created.klient,
      nazev: created.nazev,
      typ: created.typ,
      cena: created.cena,
      odhad: created.odhad,
      termin: created.termin,
      dalsiKrok: created.dalsiKrok,
      kdo: created.kdo
    },
    {
      klient: "client-1",
      nazev: "nazev",
      typ: "Automatizace",
      cena: 10000,
      odhad: 0,
      termin: "",
      dalsiKrok: "dalsiKrok",
      kdo: "owner-1"
    }
  );
  assert.equal(await page.evaluate(() => window.__selectedJobId), "job-created",
    "creating a job must select the ID returned by the Papayai callback");
  assert.equal(await page.getByRole("heading", { name: "999 nazev", exact: true }).count(), 1,
    "successful creation must open the created job detail");

  await page.getByRole("button", { name: "Back to Jobs", exact: true }).click();
  await page.evaluate(() => {
    window.__jobCreateCalls = [];
    window.__setJobPrefill({
      clientId: "client-1",
      clientName: "klient",
      sourceText: "the proposal for Example client",
      amount: 12500,
      ownerId: "owner-2"
    });
  });
  const proposalJobDialog = page.getByRole("dialog", { name: "New job" });
  await proposalJobDialog.waitFor({ timeout: 5000 });
  assert.equal(await proposalJobDialog.getByRole("combobox", { name: "Client" }).innerText(), "klient");
  assert.equal(await proposalJobDialog.getByLabel("Job name").inputValue(), "");
  assert.equal(await proposalJobDialog.getByLabel("Price").inputValue(), "12500");
  assert.equal(await proposalJobDialog.getByRole("combobox", { name: "Owner" }).innerText(), "Other owner");
  assert.equal(await proposalJobDialog.getByText("the proposal for Example client", { exact: true }).count(), 1);
  assert.equal(await page.evaluate(() => window.__jobPrefillConsumed), 1);
  assert.deepEqual(await page.evaluate(() => window.__jobCreateCalls), [], "opening a proposal form must not create a job");
  await proposalJobDialog.getByLabel("Job name").fill("Proposal job");
  await proposalJobDialog.getByRole("button", { name: /^Create(?: job)?$/ }).click();
  assert.deepEqual(await page.evaluate(() => window.__jobCreateCalls.map(fields => ({
    klient: fields.klient,
    nazev: fields.nazev,
    typ: fields.typ,
    cena: fields.cena,
    odhad: fields.odhad,
    termin: fields.termin,
    dalsiKrok: fields.dalsiKrok,
    kdo: fields.kdo
  }))), [{
    klient: "client-1",
    nazev: "Proposal job",
    typ: "Web",
    cena: 12500,
    odhad: 0,
    termin: "",
    dalsiKrok: "",
    kdo: "owner-2"
  }], "saving the form must submit the prefilled fields and selected owner");
  assert.deepEqual(pageErrors, []);
});
