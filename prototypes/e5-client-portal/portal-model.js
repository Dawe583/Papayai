(function (root, createModel) {
  const model = createModel();
  if (typeof module === "object" && module.exports) module.exports = model;
  else root.PapayaiPortalModel = model;
})(typeof window === "undefined" ? globalThis : window, function () {
  const ALLOWED_FIELDS = Object.freeze([
    Object.freeze({ id: "projectName", label: "Project name" }),
    Object.freeze({ id: "timeline", label: "Timeline" }),
    Object.freeze({ id: "milestones", label: "Milestone names" }),
  ]);

  const DEMO_PROJECT = Object.freeze({
    synthetic: true,
    id: "demo-project-1",
    clientName: "Willow Studio",
    name: "Website refresh",
    startDate: "2026-11-03",
    endDate: "2026-12-12",
    milestones: Object.freeze(["Kickoff", "Visual direction", "Launch"]),
    contactEmail: "client@example.invalid",
    internalNotes: "Synthetic private note: waiting for the signed estimate.",
    priceCzk: 128000,
    invoices: Object.freeze([{ number: "DEMO-INV-01", status: "unpaid" }]),
    payments: Object.freeze([{ amount: 64000, currency: "CZK" }]),
    checklist: Object.freeze(["Internal review"]),
    workLog: Object.freeze(["Synthetic private work entry"]),
    files: Object.freeze(["demo-contract.pdf"]),
  });

  function buildClientPreview(project, selectedFieldIds) {
    if (!project || !Array.isArray(selectedFieldIds)) return [];
    const selected = new Set(selectedFieldIds);
    const values = {
      projectName: project.name,
      timeline: [project.startDate, project.endDate].filter(Boolean).join(" to "),
      milestones: Array.isArray(project.milestones) ? [...project.milestones] : [],
    };

    return ALLOWED_FIELDS.filter((field) => selected.has(field.id)).map((field) => ({
      ...field,
      value: values[field.id],
    }));
  }

  return { ALLOWED_FIELDS, DEMO_PROJECT, buildClientPreview };
});
