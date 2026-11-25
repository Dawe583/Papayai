import test from "node:test";
import assert from "node:assert/strict";
import { buildDashboardActions } from "./dashboardActions.js";

const today = "2026-11-22";

function deadline(id, due, priority) {
  return { id, title: `Deadline ${id}`, due, priority, status: "upcoming", statusText: due };
}

function followUp(type, id, date, bucket) {
  return { type, id, date, bucket, title: `${type} ${id}` };
}

test("merges deadline and Growth rows, ranks them, and limits the combined queue to five", () => {
  const actions = buildDashboardActions(
    [
      deadline("d1", "2026-11-23", 1),
      deadline("d2", "2026-11-24", 2),
      deadline("d3", "2026-11-24", 1),
      deadline("d4", "2026-11-25", 1),
      deadline("d5", "2026-11-26", 1),
    ],
    [
      followUp("lead", "l1", "2026-11-24", "due"),
      followUp("proposal", "p1", "2026-11-27", "upcoming"),
    ]
  );

  assert.deepEqual(
    actions.map(({ kind, id }) => [kind, id]),
    [
      ["deadline", "d1"],
      ["deadline", "d3"],
      ["deadline", "d2"],
      ["growth", "l1"],
      ["deadline", "d4"],
    ]
  );
});

test("maps Growth due buckets to the existing deadline badge labels", () => {
  const actions = buildDashboardActions([], [
    followUp("lead", "late", "2026-11-20", "overdue"),
    followUp("lead", "today", today, "due"),
    followUp("proposal", "later", "2026-11-25", "upcoming"),
  ]);

  assert.deepEqual(
    actions.map(({ status, statusText }) => [status, statusText]),
    [
      ["overdue", "Overdue"],
      ["today", "Today"],
      ["upcoming", "Upcoming"],
    ]
  );
});

test("routes deadlines to their task and Growth follow-ups to the follow-up screen", () => {
  const [task, growth] = buildDashboardActions(
    [deadline("task-7", "2026-11-23", 1)],
    [followUp("proposal", "proposal-9", "2026-11-24", "upcoming")]
  );

  assert.deepEqual(task.route, {
    screen: "tasks",
    intent: { type: "openTask", taskId: "task-7" },
  });
  assert.deepEqual(growth.route, {
    screen: "growth",
    intent: { type: "openFollowUp", followUpType: "proposal", followUpId: "proposal-9" },
  });
});

test("returns an empty queue and does not mutate input rows", () => {
  const empty = buildDashboardActions([], []);
  assert.deepEqual(empty, []);

  const deadlines = Object.freeze([Object.freeze(deadline("d1", "2026-11-23", 1))]);
  const followUps = Object.freeze([Object.freeze(followUp("lead", "l1", "2026-11-24", "due"))]);
  const before = JSON.stringify([deadlines, followUps]);

  buildDashboardActions(deadlines, followUps);

  assert.equal(JSON.stringify([deadlines, followUps]), before);
});
