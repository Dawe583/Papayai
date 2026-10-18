export const PIPELINE_PROPOSAL_TEMPLATES = Object.freeze([
  Object.freeze({ id: "web", name: "Website", text: "Website including launch and handover" }),
  Object.freeze({ id: "agent", name: "Agent", text: "Agent deployment including training" }),
  Object.freeze({ id: "audit", name: "Audit", text: "Technical audit with written report" })
]);

const PIPELINE_PHASES = Object.freeze([
  Object.freeze({ phase: 0, label: "Inquiry" }),
  Object.freeze({ phase: 1, label: "Call" }),
  Object.freeze({ phase: 2, label: "Proposal" }),
  Object.freeze({ phase: 3, label: "Deposit" }),
  Object.freeze({ phase: 4, label: "Build" }),
  Object.freeze({ phase: 5, label: "Handover" })
]);

function numberValue(value) {
  if (value === null || value === undefined || value === "") return 0;
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function frozenRows(rows) {
  return Object.freeze(rows.map(row => Object.freeze(row)));
}

export function vytvorPipelineRuntime(Etalon) {
  const D = Etalon?.data;

  function signedIn() {
    return Boolean(Etalon?.ucet?.mam?.());
  }

  function ready() {
    return typeof D?.usazeno !== "function" || Boolean(D.usazeno());
  }

  function validFollowupDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        typeof D?.zDne !== "function" || typeof D.den !== "function") return false;
    try {
      const parsed = D.zDne(value);
      return parsed instanceof Date && Number.isFinite(parsed.getTime()) && D.den(parsed) === value;
    } catch {
      return false;
    }
  }

  function followupRows() {
    const proposals = Array.isArray(D?.db?.nabidky) ? D.db.nabidky : [];
    if (typeof D?.dnes !== "function" || typeof D?.den !== "function" || typeof D?.zDne !== "function") {
      return Object.freeze([]);
    }
    const today = D.den(D.dnes());
    const priority = { Overdue: 0, Today: 1, Unscheduled: 2, Upcoming: 3 };
    const rows = proposals.filter(proposal => proposal?.id && proposal.stav === "odeslaná" && !proposal.odpoved)
      .map(proposal => {
        const clientName = String(D.jmenoKlienta(proposal.klient) || "No client");
        const manualDate = validFollowupDate(proposal.followup);
        const sentDate = validFollowupDate(proposal.odeslano) ? D.zDne(proposal.odeslano) : null;
        if (sentDate) sentDate.setDate(sentDate.getDate() + 7);
        const dueDate = manualDate ? proposal.followup : sentDate ? D.den(sentDate) : "";
        const status = !dueDate ? "Unscheduled" : dueDate < today ? "Overdue" : dueDate === today ? "Today" : "Upcoming";
        return { id: String(proposal.id), title: `Proposal for ${clientName}`, clientName, dueDate, status, manualDate };
      })
      .sort((a, b) => priority[a.status] - priority[b.status] || a.dueDate.localeCompare(b.dueDate) || a.id.localeCompare(b.id));
    return frozenRows(rows);
  }

  function scheduleFollowup(id, date) {
    if (!signedIn() || !ready() || typeof id !== "string" || !id ||
        typeof date !== "string" || (date !== "" && !validFollowupDate(date)) ||
        typeof D?.zmen !== "function" || !Array.isArray(D?.db?.nabidky)) return false;
    try {
      return D.zmen(db => {
        const proposal = db.nabidky.find(item => item?.id === id);
        if (!proposal || proposal.stav !== "odeslaná" || proposal.odpoved) return false;
        proposal.followup = date;
        return true;
      }) === true;
    } catch {
      return false;
    }
  }



  function recordOutcome(id, won, reason) {
    if (!signedIn() || !ready() || typeof id !== "string" || !id ||
        typeof won !== "boolean" || typeof D?.den !== "function" ||
        typeof D?.dnes !== "function" || typeof D?.zmen !== "function" ||
        !Array.isArray(D?.db?.nabidky)) return false;
    const text = String(reason || "").trim().slice(0, 200);
    if (!won && !text) return false;
    try {
      return D.zmen(db => {
        const proposal = db.nabidky.find(item => item?.id === id);
        if (!proposal || proposal.stav !== "odeslaná" || proposal.odpoved) return false;
        proposal.stav = won ? "přijatá" : "odmítnutá";
        proposal.odpoved = D.den(D.dnes());
        proposal.duvod = text;
        proposal.followup = "";
        return id;
      }) === id;
    } catch {
      return false;
    }
  }

  function outcomeSummary() {
    const proposals = Array.isArray(D?.db?.nabidky) ? D.db.nabidky : [];
    const wins = [];
    const losses = [];
    const reasons = Object.create(null);
    for (const proposal of proposals) {
      if (!proposal) continue;
      if (proposal.stav === "přijatá") {
        wins.push(proposal);
      } else if (proposal.stav === "odmítnutá") {
        losses.push(proposal);
        const reason = String(proposal.duvod || "no reason").trim() || "no reason";
        reasons[reason] = (reasons[reason] || 0) + 1;
      }
    }
    const total = rows => rows.reduce((sum, proposal) => sum + (Number(proposal.cena) || 0), 0);
    const topReasons = Object.keys(reasons)
      .map(reason => ({ reason, count: reasons[reason] }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    return Object.freeze({
      wonCount: wins.length,
      wonAmount: total(wins),
      lostCount: losses.length,
      lostAmount: total(losses),
      topReasons: frozenRows(topReasons)
    });
  }
  function commissionSummary() {
    const totals = new Map();
    for (const job of Array.isArray(D.db?.zakazky) ? D.db.zakazky : []) {
      if (!job || !job.doporucitel || !(Number(job.provize) > 0) || job.faze < 5) continue;
      const referrer = String(job.doporucitel);
      const amount = Math.round((Number(job.cena) || 0) * Number(job.provize) / 100);
      totals.set(referrer, (totals.get(referrer) || 0) + amount);
    }
    const rows = [...totals].map(([referrer, amount]) => ({ referrer, amount }))
      .sort((a, b) => b.amount - a.amount);
    return Object.freeze({
      rows: frozenRows(rows),
      total: rows.reduce((sum, row) => sum + row.amount, 0)
    });
  }
  function sourceCounts() {
    const counts = { referral: 0, web: 0, portal: 0 };
    for (const job of Array.isArray(D.db?.zakazky) ? D.db.zakazky : []) {
      if (job && Object.prototype.hasOwnProperty.call(counts, job.zdroj)) counts[job.zdroj]++;
    }
    return Object.freeze(counts);
  }
  function sourceOptions() {
    try {
      const sources = Etalon?.crm?.zdroje?.();
      return frozenRows(Array.isArray(sources)
        ? sources.filter(source => typeof source === "string" && source).map(source => ({
          value: source,
          label: `${source[0].toUpperCase()}${source.slice(1)}`
        }))
        : []);
    } catch {
      return Object.freeze([]);
    }
  }

  function sourceJobs() {
    const jobs = D.db.zakazky
      .filter(job => typeof job?.id === "string" && job.id)
      .map(job => ({
        id: job.id,
        title: String(job.nazev || "Untitled job"),
        clientName: String(D.jmenoKlienta(job.klient) || "No client"),
        phase: Number.isInteger(job.faze) ? job.faze : null,
        source: typeof job.zdroj === "string" ? job.zdroj : "",
        referrer: String(job.doporucitel || ""),
        commissionPercent: Number.isFinite(Number(job.provize)) ? Number(job.provize) : 0
      }));
    return frozenRows(jobs);
  }



  function ctiPipeline() {
    if (!signedIn()) return Object.freeze({ state: "unavailable", message: "Sign in to see your sales pipeline." });
    if (!ready()) return Object.freeze({ state: "loading", message: "Papayai is loading the sales pipeline." });
    if (!Array.isArray(D?.db?.zakazky) || typeof D.konverze !== "function" ||
        typeof D.vystaveno !== "function" || typeof D.jmenoKlienta !== "function") {
      return Object.freeze({ state: "unavailable", message: "Papayai pipeline data is unavailable." });
    }

    try {
      const conversion = D.konverze();
      const rows = D.db.zakazky
        .filter(job => job && Number.isInteger(job.faze) && job.faze >= 0 && job.faze < PIPELINE_PHASES.length)
        .map(job => {
          const remainingAmount = Math.max(0, numberValue(job.cena) - numberValue(D.vystaveno(job.id)));
          const probability = numberValue(conversion?.[job.faze]?.vaha);
          return Object.freeze({
            id: String(job.id || ""),
            number: String(job.cislo || ""),
            title: String(job.nazev || "Untitled job"),
            clientName: String(D.jmenoKlienta(job.klient) || "No client"),
            phase: job.faze,
            remainingAmount,
            weightedAmount: Math.round(remainingAmount * probability),
            nextStep: String(job.dalsiKrok || "")
          });
        });
      const columns = PIPELINE_PHASES.map(stage => {
        const probability = numberValue(conversion?.[stage.phase]?.vaha);
        const items = rows.filter(row => row.phase === stage.phase);
        return Object.freeze({
          ...stage,
          count: items.length,
          probability,
          amount: items.reduce((sum, row) => sum + row.remainingAmount, 0),
          weightedAmount: items.reduce((sum, row) => sum + row.weightedAmount, 0),
          rows: frozenRows(items)
        });
      });
      const clients = (Array.isArray(D.db.klienti) ? D.db.klienti : [])
        .filter(client => typeof client?.id === "string" && client.id)
        .map(client => Object.freeze({
          id: client.id,
          name: String(D.jmenoKlienta(client.id) || "Unnamed client")
        }));
      const commissions = commissionSummary();
      const leadSources = sourceCounts();
      const leadSourceOptions = sourceOptions();
      const attributionJobs = sourceJobs();
      return Object.freeze({
        state: "ready",
        clients: frozenRows(clients),
        proposalTemplates: PIPELINE_PROPOSAL_TEMPLATES,
        outcomes: outcomeSummary(),
        followups: followupRows(),
        commissions: commissions.rows,
        sourceCounts: leadSources,
        sourceOptions: leadSourceOptions,
        sourceJobs: attributionJobs,
        commissionTotal: commissions.total,
        rows: frozenRows(rows),
        columns: frozenRows(columns),
        metrics: Object.freeze({
          openCount: rows.length,
          remainingAmount: rows.reduce((sum, row) => sum + row.remainingAmount, 0),
          weightedAmount: rows.reduce((sum, row) => sum + row.weightedAmount, 0)
        }),
        emptyText: rows.length ? "" : "No open jobs are recorded in the pipeline."
      });
    } catch {
      return Object.freeze({ state: "error", message: "Papayai could not read the sales pipeline." });
    }
  }

  function moveJob(id, targetPhase) {
    if (!signedIn() || !ready() || typeof id !== "string" || !id ||
        !Number.isInteger(targetPhase) || targetPhase < 0 || targetPhase >= PIPELINE_PHASES.length ||
        typeof D.zakazka !== "function" || typeof D.posunFazi !== "function") return false;
    const job = D.zakazka(id);
    if (!job || !Number.isInteger(job.faze) || job.faze < 0 ||
        job.faze >= PIPELINE_PHASES.length || job.faze === targetPhase) return false;
    try {
      return Boolean(D.posunFazi(id, targetPhase - job.faze));
    } catch {
      return false;
    }
  }

  function setLeadSource(id, source, referrer, commissionPercent) {
    const crm = Etalon?.crm;
    if (!signedIn() || !ready() || typeof id !== "string" || !id ||
        typeof source !== "string" || typeof referrer !== "string" ||
        !Number.isFinite(commissionPercent) || !Array.isArray(D?.db?.zakazky) ||
        !D.db.zakazky.some(job => job?.id === id) ||
        typeof crm?.zdroje !== "function" || typeof crm?.nastavZdroj !== "function") return false;
    let sources;
    try {
      sources = crm.zdroje();
    } catch {
      return false;
    }
    if (!Array.isArray(sources) || (source !== "" && !sources.includes(source))) return false;
    try {
      return crm.nastavZdroj(id, source, referrer, commissionPercent) === id;
    } catch {
      return false;
    }
  }

  return Object.freeze({ ctiPipeline, moveJob, scheduleFollowup, recordOutcome, setLeadSource });
}
