export function vytvorDriverRuntime(Etalon) {
  const D = Etalon.data;

  function cti() {
    const api = Etalon.ridic;
    const tasksApi = Etalon.ukoly;
    if (!Etalon.ucet.mam() || typeof api?.kpi !== "function" || typeof api?.alerty !== "function" ||
        typeof api?.tydenniReport !== "function" || typeof tasksApi?.dnes !== "function" ||
        typeof Etalon.zazemi?.smlouvyKonci !== "function" || typeof D.cislo !== "function" ||
        typeof D.zbyva !== "function") return null;

    const kpi = api.kpi();
    const alerts = api.alerty();
    const reportText = api.tydenniReport();
    const tasks = tasksApi.dnes();
    if (!kpi || !Array.isArray(alerts) || typeof reportText !== "string" || !Array.isArray(tasks)) return null;
    if (![kpi.cashMesic, kpi.overdue, kpi.pipelineVazena, kpi.ukolyDnes, kpi.smlouvyKonci].every(Number.isFinite) ||
        (kpi.runway != null && !Number.isFinite(kpi.runway))) return null;

    const metrics = [
      { label: "Runway", valueText: Number.isFinite(kpi.runway) ? `${D.cislo(kpi.runway)} days` : "Unknown" },
      { label: "Cash this month", valueText: `${D.cislo(kpi.cashMesic)} CZK` },
      { label: "Overdue invoices", valueText: `${D.cislo(kpi.overdue)} CZK` },
      { label: "Weighted pipeline", valueText: `${D.cislo(kpi.pipelineVazena)} CZK` },
      { label: "Tasks today", valueText: D.cislo(kpi.ukolyDnes) },
      { label: "Contracts ending", valueText: D.cislo(kpi.smlouvyKonci) }
    ];
    const alertRows = alerts.filter(alert => alert && typeof alert.text === "string").map(alert => ({
      id: String(alert.id || alert.text),
      text: alert.text,
      severityLabel: alert.uroven === "pozor" ? "Watch" : alert.uroven === "varovani" ? "Warning" : "Unknown"
    }));
    const todayRows = tasks.filter(task => task && typeof task.text === "string" && task.text.trim()).map(task => ({
      id: String(task.id || task.text),
      label: task.text,
      detail: [
        Number.isFinite(task.priorita) ? `Priority ${D.cislo(task.priorita)}` : "",
        typeof task.deadline === "string" && task.deadline ? D.zbyva(task.deadline) : ""
      ].filter(Boolean).join(" · ")
    }));

    return Object.freeze({
      route: "ridic",
      summary: Object.freeze(metrics.map(metric => Object.freeze(metric))),
      driver: Object.freeze({
        alerts: Object.freeze(alertRows.map(row => Object.freeze(row))),
        reportText,
        today: Object.freeze(todayRows.map(row => Object.freeze(row)))
      })
    });
  }

  return Object.freeze({ cti });
}
