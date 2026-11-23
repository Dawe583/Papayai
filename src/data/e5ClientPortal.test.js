import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { ALLOWED_FIELDS, DEMO_PROJECT, buildClientPreview } = require("../../prototypes/e5-client-portal/portal-model.js");

test("E5 fixture is synthetic and the default client preview is empty", () => {
  assert.equal(DEMO_PROJECT.synthetic, true);
  assert.deepEqual(buildClientPreview(DEMO_PROJECT, []), []);
});

test("E5 client preview contains only the selected allowlisted fields", () => {
  assert.deepEqual(ALLOWED_FIELDS.map((field) => field.id), ["projectName", "timeline", "milestones"]);
  assert.deepEqual(
    buildClientPreview(DEMO_PROJECT, ["projectName", "milestones", "internalNotes", "files"]),
    [
      { id: "projectName", label: "Project name", value: DEMO_PROJECT.name },
      { id: "milestones", label: "Milestone names", value: DEMO_PROJECT.milestones },
    ]
  );
});

test("E5 sensitive fixture fields never enter the client preview", () => {
  const original = structuredClone(DEMO_PROJECT);
  const preview = buildClientPreview(DEMO_PROJECT, [
    "clientName",
    "contactEmail",
    "internalNotes",
    "priceCzk",
    "invoices",
    "payments",
    "checklist",
    "workLog",
    "files",
    ...ALLOWED_FIELDS.map((field) => field.id),
  ]);

  assert.deepEqual(preview.map((field) => field.id), ["projectName", "timeline", "milestones"]);
  for (const value of [
    DEMO_PROJECT.contactEmail,
    DEMO_PROJECT.internalNotes,
    String(DEMO_PROJECT.priceCzk),
    DEMO_PROJECT.files[0],
  ]) {
    assert.equal(JSON.stringify(preview).includes(value), false);
  }
  assert.deepEqual(DEMO_PROJECT, original);
});
