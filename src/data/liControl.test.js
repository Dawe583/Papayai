import test from "node:test";
import assert from "node:assert/strict";
import {
  LI_CANCELLABLE_STATES,
  approvableMessageJobs,
  jobDisplayText,
  jobKindLabel,
  mergeBudgets,
  pendingOwnedJobs,
  summarizeQueue,
} from "./liControl.js";

const accounts = [
  { id: "a1", label: "Main", active: true },
  { id: "a2", label: "Second", active: true },
];

test("pendingOwnedJobs: jen vlastni, nesmazane, navrh/pending, od nejnovejsi", () => {
  const jobs = [
    { id: "j1", account: "a1", kind: "message", status: "navrh", zmeneno: "2026-12-01T10:00:00Z" },
    { id: "j2", account: "a1", kind: "invite", status: "pending", zmeneno: "2026-12-03T10:00:00Z" },
    { id: "j3", account: "a1", kind: "invite", status: "running", zmeneno: "2026-12-04T10:00:00Z" },
    { id: "j4", account: "a1", kind: "message", status: "done", zmeneno: "2026-12-05T10:00:00Z" },
    { id: "j5", account: "zzz", kind: "invite", status: "pending", zmeneno: "2026-12-05T10:00:00Z" },
    { id: "j6", account: "a1", kind: "invite", status: "pending", smazano: true },
    { id: "j7", account: "a2", kind: "hunt", status: "pending", zmeneno: "2026-12-02T10:00:00Z" },
    null,
  ];
  const out = pendingOwnedJobs(jobs, accounts);
  assert.deepEqual(out.map((j) => j.id), ["j2", "j7", "j1"]);
  assert.ok(out.every((j) => LI_CANCELLABLE_STATES.includes(j.status)));
});

test("pendingOwnedJobs: prazdny nebo vadny vstup", () => {
  assert.deepEqual(pendingOwnedJobs(null, accounts), []);
  assert.deepEqual(pendingOwnedJobs([], null), []);
  assert.deepEqual(pendingOwnedJobs([{ id: "x", account: "a1", status: "navrh" }], []), []);
});

test("pendingOwnedJobs: numericke id se normalizuje na string", () => {
  const out = pendingOwnedJobs(
    [{ id: 42, account: "a1", status: "pending", kind: "invite" }],
    accounts
  );
  assert.equal(out[0].id, "42");
});

test("jobDisplayText: payload.text, pak opener, nikdy vymysleny obsah", () => {
  assert.equal(jobDisplayText({ payload: { text: "Ahoj, mam dotaz" } }), "Ahoj, mam dotaz");
  assert.equal(jobDisplayText({ payload: { opener: "Dobry den" } }), "Dobry den");
  assert.equal(jobDisplayText({ opener: "x" }), "x");
  assert.equal(jobDisplayText({ payload: { text: "   " } }), "");
  assert.equal(jobDisplayText(null), "");
  assert.equal(jobDisplayText({ payload: "not-an-object" }), "");
});

test("jobKindLabel: mapa + fallback na puvodni druh", () => {
  assert.equal(jobKindLabel("message"), "message");
  assert.equal(jobKindLabel("invite"), "invite");
  assert.equal(jobKindLabel("hunt"), "hunt");
  assert.equal(jobKindLabel(""), "job");
  assert.equal(jobKindLabel("custom_thing"), "custom_thing");
});

test("mergeBudgets: zbytky z li_remaining_budget, neplatne = null ne 0", () => {
  const budgets = mergeBudgets(accounts, [
    { account: "a1", kind: "invite", remaining: 3 },
    { account: "a1", kind: "message", remaining: 0 },
    { account: "a2", kind: "invite", remaining: -1 },
    { account: "a2", kind: "message", remaining: "x" },
    { account: "a1", kind: "unknown", remaining: 9 },
    { account: "zz", kind: "invite", remaining: 5 },
    null,
  ]);
  assert.deepEqual(budgets.a1, { invite: 3, message: 0 });
  assert.deepEqual(budgets.a2, { invite: null, message: null });
  assert.equal(budgets.zz.invite, 5);
});

test("mergeBudgets: prazdny vstup zaklada nully pro zname ucety", () => {
  const budgets = mergeBudgets(accounts, []);
  assert.deepEqual(budgets.a1, { invite: null, message: null });
  assert.deepEqual(mergeBudgets(null, null), {});
});

test("summarizeQueue: pocty podle druhu a stavu", () => {
  const summary = summarizeQueue([
    { kind: "invite", status: "pending" },
    { kind: "invite", status: "navrh" },
    { kind: "message", status: "pending" },
  ]);
  assert.equal(summary.total, 3);
  assert.equal(summary.byKind.invite, 2);
  assert.equal(summary.byKind.message, 1);
  assert.equal(summary.byStatus.pending, 2);
  assert.equal(summary.byStatus.navrh, 1);
  assert.equal(summarizeQueue(null).total, 0);
});

test("approvableMessageJobs: jen vlastni navrh kind=message s ACCEPTED leadem a neprazdnym openerem", () => {
  const accountsOwned = [{ id: "a1" }];
  const jobs = [
    { id: "j1", account: "a1", kind: "message", status: "navrh", lead_id: "l1" },
    { id: "j2", account: "a1", kind: "message", status: "pending", lead_id: "l2" },
    { id: "j3", account: "a1", kind: "invite", status: "navrh", lead_id: "l3" },
    { id: "j4", account: "a1", kind: "message", status: "navrh", lead_id: "l4" },
    { id: "j5", account: "a1", kind: "message", status: "navrh", lead_id: "l5" },
    { id: "j6", account: "a1", kind: "message", status: "navrh", lead_id: "zz" },
  ];
  const leads = [
    { id: "l1", account: "a1", stage: "ACCEPTED", opener_status: "draft", opener: "Dobry den,\n\npodpis" },
    { id: "l2", account: "a1", stage: "ACCEPTED", opener_status: "approved", opener: "x" },
    { id: "l3", account: "a1", stage: "ACCEPTED", opener_status: "draft", opener: "x" },
    { id: "l4", account: "a1", stage: "ACCEPTED", opener_status: "draft", opener: "   " },
    { id: "l5", account: "a1", stage: "INVITED", opener_status: "draft", opener: "x" },
  ];
  const out = approvableMessageJobs(jobs, accountsOwned, leads);
  assert.equal(out.length, 1);
  assert.equal(out[0].id, "j1");
  assert.equal(out[0].lead_key, "l1");
  /* expected_text je PRESNE opener vcetne whitespace. */
  assert.equal(out[0].expected_text, "Dobry den,\n\npodpis");
});

test("approvableMessageJobs: lead na cizim uctu a smazany lead se vynecha", () => {
  const jobs = [{ id: "j1", account: "a1", kind: "message", status: "navrh", lead_id: "l1" }];
  const accountsOwned = [{ id: "a1" }];
  const leadBase = { id: "l1", stage: "ACCEPTED", opener_status: "draft", opener: "x" };
  assert.equal(approvableMessageJobs(jobs, accountsOwned, [{ ...leadBase, account: "zz" }]).length, 0);
  assert.equal(approvableMessageJobs(jobs, accountsOwned, [{ ...leadBase, account: "a1", smazano: true }]).length, 0);
  assert.equal(approvableMessageJobs(jobs, accountsOwned, [{ ...leadBase, account: null }]).length, 1);
});

test("approvableMessageJobs: profile_needs_review / reply_needs_review se vynecha", () => {
  const jobs = [{ id: "j1", account: "a1", kind: "message", status: "navrh", lead_id: "l1" }];
  const lead = { id: "l1", account: "a1", stage: "ACCEPTED", opener_status: "draft", opener: "x\n\nS" };
  assert.equal(approvableMessageJobs(jobs, [{ id: "a1" }], [{ ...lead, profile_needs_review: true }]).length, 0);
  assert.equal(approvableMessageJobs(jobs, [{ id: "a1" }], [{ ...lead, reply_needs_review: true }]).length, 0);
  assert.equal(approvableMessageJobs(jobs, [{ id: "a1" }], [lead]).length, 1);
});
