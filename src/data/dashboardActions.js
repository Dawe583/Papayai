const BUCKET_LABELS = {
  overdue: "Overdue",
  due: "Today",
  upcoming: "Upcoming",
};

export function buildDashboardActions(deadlines, followUps) {
  const actions = (Array.isArray(deadlines) ? deadlines : []).map((item) => ({
    ...item,
    kind: "deadline",
    priority: Number(item.priority) || 99,
    route: { screen: "tasks", intent: { type: "openTask", taskId: item.id } },
  }));

  for (const item of Array.isArray(followUps) ? followUps : []) {
    const status = item.bucket === "due" ? "today" : item.bucket;
    actions.push({
      kind: "growth",
      type: item.type,
      id: item.id,
      title: item.title,
      due: item.date,
      status,
      statusText: BUCKET_LABELS[item.bucket] || item.bucket,
      priority: 99,
      route: {
        screen: "growth",
        intent: { type: "openFollowUp", followUpType: item.type, followUpId: item.id },
      },
    });
  }

  return actions
    .sort((a, b) => a.due.localeCompare(b.due) || a.priority - b.priority)
    .slice(0, 5);
}
