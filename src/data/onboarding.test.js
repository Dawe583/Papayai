/* Testy pro onboarding checklist prazdneho workspace. */
import test from "node:test";
import assert from "node:assert/strict";
import { onboardingProgress } from "./onboarding.js";

test("empty workspace: 0 percent, next step is client, visible", () => {
  const result = onboardingProgress({});
  assert.equal(result.percentDone, 0);
  assert.equal(result.completedCount, 0);
  assert.equal(result.totalCount, 4);
  assert.equal(result.nextStep.id, "client");
  assert.equal(result.isVisible, true);
  for (const step of result.steps) {
    assert.equal(step.done, false);
    assert.equal(step.count, 0);
  }
});

test("client and job done: 50 percent, next step is invoice", () => {
  const data = {
    clients: [{ id: "c1" }],
    jobs: [{ id: "j1" }, { id: "j2", smazano: true }],
    invoices: [],
    payments: [],
  };
  const result = onboardingProgress(data);
  assert.equal(result.percentDone, 50);
  assert.equal(result.completedCount, 2);
  assert.equal(result.nextStep.id, "invoice");
  /* Smazana zakazka se nepocita. */
  const jobStep = result.steps.find((step) => step.id === "job");
  assert.equal(jobStep.count, 1);
  assert.equal(result.isVisible, true);
});

test("everything done: 100 percent, next step null, hidden automatically", () => {
  const data = {
    clients: [{ id: "c1" }],
    jobs: [{ id: "j1" }],
    invoices: [{ id: "f1" }],
    payments: [{ id: "p1", druh: "income" }],
  };
  const result = onboardingProgress(data);
  assert.equal(result.percentDone, 100);
  assert.equal(result.completedCount, 4);
  assert.equal(result.nextStep, null);
  assert.equal(result.isVisible, false);
});

test("expense payment does not complete payment step", () => {
  const data = { payments: [{ id: "p1", druh: "expense" }] };
  const result = onboardingProgress(data);
  const paymentStep = result.steps.find((step) => step.id === "payment");
  assert.equal(paymentStep.done, false);
  assert.equal(paymentStep.count, 0);
});

test("dismissed flag hides the card even when incomplete", () => {
  const result = onboardingProgress({}, { dismissed: true });
  assert.equal(result.dismissed, true);
  assert.equal(result.isVisible, false);
  assert.equal(result.percentDone, 0);
  /* Progress se dal pocita - dismiss je jen prezentacni stav. */
  assert.equal(result.nextStep.id, "client");
});

test("null data is safe and treated as empty workspace", () => {
  const result = onboardingProgress(null);
  assert.equal(result.percentDone, 0);
  assert.equal(result.nextStep.id, "client");
});
