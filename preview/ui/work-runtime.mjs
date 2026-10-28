const REPORT_PERIODS = Object.freeze([
  Object.freeze({ key: "tyden", label: "Last week" }),
  Object.freeze({ key: "mesic", label: "Last month" }),
  Object.freeze({ key: "odFaktury", label: "Since the last invoice" })
]);
const HISTORY_LIMIT = 5;
const REPORT_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

function frozenRows(rows) {
  return Object.freeze(rows.map(row => Object.freeze(row)));
}

function dateLabel(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Not recorded";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return "Not recorded";
  return REPORT_DATE.format(date);
}

function numberValue(value) {
  if (value === null || value === undefined || value === "") return 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function amountText(D, value) {
  return `${D.cislo(numberValue(value))} CZK`;
}

function csvCell(value) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  let text = String(value ?? "");
  if (/^\s*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function markdownCell(value) {
  return String(value ?? "").replaceAll("|", "\\|").replace(/[\r\n]+/g, " ");
}

function reportCsv(report) {
  const rows = [
    ["section", "period", "from", "to", "scope", "item", "amount", "date", "status"],
    ["summary", report.period.label, report.period.from, report.period.to, report.scope.activity, "Phase changes", report.metrics.phaseChangeCount, "", ""],
    ["summary", report.period.label, report.period.from, report.period.to, report.scope.activity, "Promises kept", report.metrics.promiseCount, "", ""],
    ["summary", report.period.label, report.period.from, report.period.to, report.scope.activity, "Invoices issued", report.metrics.issuedAmount, "", `${report.metrics.invoiceCount} invoices`],
    ["summary", report.period.label, report.period.from, report.period.to, report.scope.cash, "Cash received", report.metrics.cashReceivedAmount, "", `${report.metrics.cashReceivedCount} payments`],
    ["summary", report.period.label, report.period.from, report.period.to, report.scope.costs, "Costs recorded", report.metrics.accountCostsAmount, "", ""],
    ...report.invoices.map(invoice => ["invoice", report.period.label, report.period.from, report.period.to, report.scope.activity, invoice.number, invoice.amount, invoice.issued, invoice.currentStatus]),
    ...report.expenses.map(expense => ["cost", report.period.label, report.period.from, report.period.to, report.scope.costs, expense.name, expense.amount, expense.date, expense.kind])
  ];
  return rows.map(row => row.map(csvCell).join(",")).join("\r\n");
}

function reportMarkdown(report) {
  const table = rows => rows.length
    ? rows.map(row => `| ${row.map(markdownCell).join(" | ")} |`).join("\n")
    : "No records in this period.";
  const invoices = report.invoices.map(row => [row.number, row.name, row.amountText, row.issuedLabel, row.currentStatus]);
  const expenses = report.expenses.map(row => [row.name, row.kind, row.amountText, row.dateLabel]);
  return [
    `# Papayai report: ${markdownCell(report.period.label)}`,
    "",
    `Period: ${report.period.from} to ${report.period.to}`,
    `Activity scope: ${markdownCell(report.scope.activity)}`,
    `Cash scope: ${markdownCell(report.scope.cash)}`,
    `Cost scope: ${markdownCell(report.scope.costs)}`,
    `Source status: ${markdownCell(report.sourceStatus)}`,
    "",
    "## Summary",
    "",
    table([
      ["Measure", "Value"],
      ["Phase changes", report.metrics.phaseChangeCount],
      ["Promises kept", report.metrics.promiseCount],
      ["Invoices issued", report.metrics.issuedAmountText],
      ["Cash received, account-wide", report.metrics.cashReceivedAmountText],
      ["Costs recorded, account-wide", report.metrics.accountCostsAmountText]
    ]),
    "",
    "## Invoices issued in this period",
    "",
    table([["Invoice", "Job", "Amount", "Issued", "Current payment status"], ...invoices]),
    "",
    "## Costs recorded in this period",
    "",
    table([["Cost", "Category", "Amount", "Date"], ...expenses]),
    ""
  ].join("\n");
}

export function serializujReport(report, format) {
  if (!report || report.state !== "ready") throw new TypeError("A ready report is required");
  if (format === "json") {
    const exported = { ...report, scope: { ...report.scope } };
    delete exported.scope.ownerId;
    return JSON.stringify(exported, null, 2);
  }
  if (format === "csv") return reportCsv(report);
  if (format === "markdown") return reportMarkdown(report);
  throw new RangeError("Unsupported report export format");
}

export function vytvorWorkRuntime(Etalon, inboxRuntime, oznam = () => {}) {
  const D = Etalon?.data;
  let reportPeriod = "tyden";
  let history = [];
  let nextHistoryId = 1;

  function signedIn() {
    return Boolean(Etalon?.ucet?.mam?.());
  }

  function ready() {
    return typeof D?.usazeno !== "function" || Boolean(D.usazeno());
  }

  function scopeOwner() {
    const ownerId = typeof D?.ja === "function" ? String(D.ja() || "") : "";
    const ownerName = ownerId && typeof D?.jmenoCloveka === "function" ? D.jmenoCloveka(ownerId) : "";
    return Object.freeze({
      ownerId,
      label: ownerName || (ownerId ? "Current profile" : "Profile not set"),
      description: "Includes unassigned records. Work assigned to another profile is not shown."
    });
  }

  function recordHistory(id, outcome, detail) {
    history = [Object.freeze({ id: `action-${nextHistoryId++}`, actionId: id, outcome, detail }), ...history]
      .slice(0, HISTORY_LIMIT);
    oznam();
    return history[0];
  }

  function ctiBoard() {
    if (!signedIn()) return Object.freeze({ state: "unavailable", message: "Sign in to see your work." });
    if (!ready()) return Object.freeze({ state: "loading", message: "Papayai is loading your work." });
    if (typeof D.rozdelovnik !== "function") return Object.freeze({ state: "unavailable", message: "Papayai work data is unavailable." });

    try {
      const source = D.rozdelovnik();
      const scope = scopeOwner();
      const statusNames = typeof D.nazvyStavu === "function" ? D.nazvyStavu() : {};
      const rows = (Array.isArray(source?.radky) ? source.radky : [])
        .filter(row => row && (!row.kdo || row.kdo === scope.ownerId))
        .map(row => Object.freeze({
          id: String(row.id || ""),
          kind: row.druh === "slib" ? "promise" : "job",
          kindLabel: row.druh === "slib" ? "Promise" : "Job",
          title: String(row.nazev || "No title recorded"),
          detail: String(row.popis || ""),
          dueLabel: String(row.kdy || (row.termin ? dateLabel(row.termin) : "No due date recorded")),
          dateLabel: row.termin ? dateLabel(row.termin) : "No due date recorded",
          status: String(row.stav || ""),
          statusLabel: String(statusNames?.[row.stav] || row.stav || "Status not recorded"),
          route: row.kam === "zakazka" ? "zakazka" : "sliby",
          targetId: row.kam === "zakazka" ? String(row.arg || row.id || "") : "",
          unassigned: !row.kdo
        }));
      const statusKeys = Array.isArray(source?.stavy) ? source.stavy : [];
      const columns = statusKeys.map(key => {
        const items = rows.filter(row => row.status === key);
        return Object.freeze({
          key,
          label: String(statusNames?.[key] || key),
          count: items.length,
          rows: frozenRows(items)
        });
      });
      return Object.freeze({
        state: "ready",
        scope,
        rows: frozenRows(rows),
        columns: frozenRows(columns),
        metrics: Object.freeze({
          openCount: rows.length,
          urgentCount: rows.filter(row => row.status === "hori").length,
          unassignedCount: rows.filter(row => row.unassigned).length,
          jobCount: rows.filter(row => row.kind === "job").length,
          promiseCount: rows.filter(row => row.kind === "promise").length
        }),
        emptyText: rows.length ? "" : "No open commitments are recorded for this profile."
      });
    } catch {
      return Object.freeze({ state: "error", message: "Papayai could not read your work records." });
    }
  }


  function ctiReport() {
    if (!signedIn()) return Object.freeze({ state: "unavailable", message: "Sign in to create a report." });
    if (!ready()) return Object.freeze({ state: "loading", message: "Papayai is loading your records." });
    if (typeof D.obdobi !== "function" || typeof D.report !== "function" ||
        typeof D.obratObdobi !== "function" || typeof D.nakladyObdobi !== "function") {
      return Object.freeze({ state: "unavailable", message: "Papayai report sources are unavailable." });
    }

    try {
      const range = D.obdobi(reportPeriod);
      const scope = scopeOwner();
      const activity = D.report(range.od, range.do, scope.ownerId);
      const cash = D.obratObdobi(range.od, range.do);
      const costs = D.nakladyObdobi(range.od, range.do);
      const sync = typeof Etalon?.sklad?.stav === "function" ? Etalon.sklad.stav() : {};
      const invoices = (Array.isArray(activity?.faktury) ? activity.faktury : []).map(invoice => Object.freeze({
        id: String(invoice.id || ""),
        number: String(invoice.cislo || "Invoice number not recorded"),
        name: String(invoice.nazev || "Job not recorded"),
        amount: numberValue(invoice.castka),
        amountText: amountText(D, invoice.castka),
        issued: String(invoice.vystaveno || ""),
        issuedLabel: dateLabel(invoice.vystaveno),
        paid: String(invoice.zaplaceno || ""),
        currentStatus: invoice.zaplaceno ? "Paid" : "Open"
      }));
      const expenses = (Array.isArray(costs?.polozky) ? costs.polozky : []).map(expense => Object.freeze({
        id: String(expense.id || ""),
        name: String(expense.nazev || "Cost not recorded"),
        kind: String(expense.druh || expense.zdroj || "Other"),
        amount: numberValue(expense.celkem),
        amountText: amountText(D, expense.celkem),
        date: String(expense.datum || ""),
        dateLabel: dateLabel(expense.datum)
      }));
      const syncQueue = Number(sync.fronta);
      const sourceStatus = !sync.vazany
        ? "Supabase sync is not connected."
        : sync.bezi
          ? "Papayai sync is in progress."
          : Number.isFinite(syncQueue) && syncQueue > 0
            ? `${syncQueue} Papayai changes are waiting to sync.`
            : sync.kdy
              ? `Papayai data last synced ${dateLabel(String(sync.kdy).slice(0, 10))}.`
              : "No completed Papayai sync is recorded yet.";
      return Object.freeze({
        state: "ready",
        period: Object.freeze({
          key: reportPeriod,
          label: String(range.nazev || REPORT_PERIODS.find(item => item.key === reportPeriod)?.label || "Report period"),
          from: String(range.od || ""),
          to: String(range.do || ""),
          invoiceAnchor: String(range.faktura || "")
        }),
        periodOptions: REPORT_PERIODS,
        scope: Object.freeze({
          ownerId: scope.ownerId,
          activity: `Current profile: ${scope.label}. Includes ownerless activity per Papayai rules.`,
          cash: "Account-wide. Receipts use payment date and include all profile owners.",
          costs: "Account-wide. Cost records do not have an owner field."
        }),
        sourceStatus,
        sources: Object.freeze({
          activity: "Papayai job, promise, and invoice records for the selected profile and period.",
          cash: "Papayai payment records, filtered by payment date across the account.",
          costs: "Papayai costs, subscriptions, and contracts across the account."
        }),
        metrics: Object.freeze({
          phaseChangeCount: Array.isArray(activity?.faze) ? activity.faze.length : 0,
          promiseCount: Array.isArray(activity?.sliby) ? activity.sliby.length : 0,
          invoiceCount: invoices.length,
          issuedAmount: numberValue(activity?.fakturovano),
          issuedAmountText: amountText(D, activity?.fakturovano),
          cashReceivedAmount: numberValue(cash?.obrat),
          cashReceivedAmountText: amountText(D, cash?.obrat),
          cashReceivedCount: numberValue(cash?.faktur),
          accountCostsAmount: numberValue(costs?.celkem),
          accountCostsAmountText: amountText(D, costs?.celkem)
        }),
        phaseChanges: frozenRows((Array.isArray(activity?.faze) ? activity.faze : []).map(item => Object.freeze({
          id: String(item.id || ""),
          name: String(item.nazev || "Job not recorded"),
          phase: String(item.faze || "Phase not recorded"),
          date: String(item.kdy || ""),
          dateLabel: dateLabel(item.kdy),
          initial: Boolean(item.zalozeno)
        }))),
        promises: frozenRows((Array.isArray(activity?.sliby) ? activity.sliby : []).map(item => Object.freeze({
          id: String(item.id || ""),
          name: String(item.text || "Promise not recorded"),
          date: String(item.kdy || ""),
          dateLabel: dateLabel(item.kdy),
          estimated: Boolean(item.odhad)
        }))),
        invoices: frozenRows(invoices),
        expenses: frozenRows(expenses)
      });
    } catch {
      return Object.freeze({ state: "error", message: "Papayai could not assemble this report." });
    }
  }

  function nastavObdobi(key) {
    if (!REPORT_PERIODS.some(period => period.key === key)) return false;
    if (reportPeriod === key) return true;
    reportPeriod = key;
    oznam();
    return true;
  }

  function ctiActions() {
    if (!signedIn()) return Object.freeze({ state: "unavailable", message: "Sign in to see available actions." });
    if (!ready()) return Object.freeze({ state: "loading", message: "Papayai is loading your action queue." });
    const inbox = inboxRuntime && typeof inboxRuntime.cti === "function" ? inboxRuntime.cti() : null;
    const inboxItems = Array.isArray(inbox?.items) ? inbox.items : [];
    const ownerId = typeof D.ja === "function" ? String(D.ja() || "") : "";
    const sourceJobs = typeof D.zive === "function" ? D.zive() : [];
    const jobs = Array.isArray(sourceJobs) ? sourceJobs : [];
    const candidateJobs = typeof D.kFakturaci === "function"
      ? jobs.filter(job => job && (!job.kdo || job.kdo === ownerId) && numberValue(D.kFakturaci(job)) > 0)
      : [];
    const routeActions = [
      Object.freeze({ id: "capture", label: "Capture a note", detail: "Add a thought to Inbox without losing its source.", route: "zapis", available: true }),
      Object.freeze({ id: "new-job", label: "Create a job", detail: "Open Jobs and start a new record.", route: "zakazky", available: true }),
      Object.freeze({ id: "invoice", label: "Review invoicing", detail: candidateJobs.length ? `${candidateJobs.length} job${candidateJobs.length === 1 ? " is" : "s are"} ready for invoice review.` : "No current job is ready for invoice review.", route: "kasa", available: candidateJobs.length > 0, candidateCount: candidateJobs.length }),
      Object.freeze({ id: "report", label: "Open the weekly report", detail: "Review last week's recorded activity and money sources.", route: "report", available: true })
    ];
    return Object.freeze({
      state: "ready",
      inbox: Object.freeze({
        visibleCount: inboxItems.length,
        withoutSuggestionCount: inboxItems.filter(item => !item.canFileSuggestion).length,
        ids: Object.freeze(inboxItems.map(item => item.id).filter(id => typeof id === "string" && id)),
        items: frozenRows(inboxItems.map(item => Object.freeze({
          id: item.id,
          title: item.title,
          detail: item.detail,
          suggestionLabel: item.suggestionLabel,
          canFileSuggestion: item.canFileSuggestion
        }))),
        canUndo: Boolean(inbox?.hasUndo),
        emptyText: inbox?.emptyState?.description || "No Inbox notes are waiting to be filed."
      }),
      invoiceCandidateCount: candidateJobs.length,
      actions: frozenRows(routeActions),
      history: Object.freeze(history.slice())
    });
  }

  function openAction(id) {
    if (!signedIn() || !ready()) return Object.freeze({ status: "unavailable", changedData: false });
    const model = ctiActions();
    const action = model.actions?.find(item => item.id === id);
    if (!action || !action.available) return Object.freeze({ status: "unavailable", changedData: false });
    if (id === "report") reportPeriod = "tyden";
    recordHistory(id, "opened", `Opened ${action.label}. No business data was changed.`);
    return Object.freeze({ status: "opened", route: action.route, changedData: false });
  }

  function confirmFileInbox(ids) {
    if (!signedIn() || !ready() || !Array.isArray(ids) || !inboxRuntime ||
        typeof inboxRuntime.potvrditViditelne !== "function" || typeof inboxRuntime.cti !== "function") {
      return Object.freeze({ status: "unavailable", count: 0, undoAvailable: false });
    }
    try {
      const visible = new Set((inboxRuntime.cti().items || []).map(item => item?.id).filter(id => typeof id === "string" && id));
      const safeIds = [...new Set(ids.filter(id => typeof id === "string" && visible.has(id)))];
      if (!safeIds.length) {
        const detail = "No notes were filed because the visible Inbox queue changed before confirmation.";
        recordHistory("file-inbox", "no-change", detail);
        return Object.freeze({ status: "no-change", count: 0, undoAvailable: Boolean(inboxRuntime.cti().hasUndo), detail });
      }
      const count = inboxRuntime.potvrditViditelne(safeIds);
      const result = inboxRuntime.cti();
      if (!count) {
        const detail = "No notes were filed because the visible Inbox queue changed before confirmation.";
        recordHistory("file-inbox", "no-change", detail);
        return Object.freeze({ status: "no-change", count: 0, undoAvailable: Boolean(result.hasUndo), detail });
      }
      const detail = result.toast?.text || `Filed ${count} visible Inbox notes.`;
      const undoAvailable = Boolean(result.hasUndo);
      recordHistory("file-inbox", "success", detail);
      return Object.freeze({ status: "success", count, undoAvailable, detail });
    } catch {
      const detail = "Inbox filing failed. No success was recorded.";
      recordHistory("file-inbox", "error", detail);
      return Object.freeze({ status: "error", count: 0, undoAvailable: false, detail });
    }
  }

  function undoFileInbox() {
    if (!signedIn() || !ready() || typeof inboxRuntime?.vratZmenu !== "function") {
      return Object.freeze({ status: "unavailable", changedData: false });
    }
    try {
      if (!inboxRuntime.vratZmenu()) {
        recordHistory("undo-file-inbox", "no-change", "No Inbox filing was available to undo.");
        return Object.freeze({ status: "no-change", changedData: false });
      }
      recordHistory("undo-file-inbox", "undone", "The last Inbox filing was reversed.");
      return Object.freeze({ status: "undone", changedData: true });
    } catch {
      recordHistory("undo-file-inbox", "error", "Inbox filing could not be reversed.");
      return Object.freeze({ status: "error", changedData: false });
    }
  }

  return Object.freeze({
    ctiBoard,
    ctiReport,
    ctiActions,
    nastavObdobi,
    openAction,
    confirmFileInbox,
    undoFileInbox,
    get reportPeriod() { return reportPeriod; }
  });
}
