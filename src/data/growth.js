/* D104 - cista datova logika pro Growth Studio: nabidky (proposals), smlouvy (contracts)
   a outreach leady (leads) vcetne konverze do klientu, zakazek a zalohovych faktur.
   Zadny React, zadny DOM, zadne zakazane pomlcky ani zelene barvy. */

import { localDate } from "./records.js";

export const PROPOSAL_STATUSES = ["draft", "sent", "approved", "rejected"];
export const CONTRACT_CYCLES = ["one-off", "monthly", "yearly"];
export const CONTRACT_STATUSES = ["active", "pending", "ended"];
export const LEAD_STATUSES = ["new", "contacted", "replied", "meeting", "won", "lost"];
const LEAD_FUNNEL_STAGES = [
  { key: "new", label: "New" },
  { key: "contacted", label: "Contacted" },
  { key: "replied", label: "Replied" },
  { key: "meeting", label: "Meeting" },
  { key: "won", label: "Won" },
];

const MS_PER_DAY = 86400000;

function trimStr(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function textOrNull(value) {
  const s = trimStr(value);
  return s === "" ? null : s;
}

function copyObj(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
}

function isCalendarDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return (
    d.getUTCFullYear() === Number(m[1]) &&
    d.getUTCMonth() === Number(m[2]) - 1 &&
    d.getUTCDate() === Number(m[3])
  );
}

function dateOrNull(value) {
  const s = trimStr(value).slice(0, 10);
  return isCalendarDate(s) ? s : null;
}

function nonNegativeNumber(value) {
  const s = trimStr(value);
  if (s === "") return 0;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function parseUtcDay(dateStr) {
  if (!isCalendarDate(dateStr)) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function addDays(dateStr, days) {
  const baseMs = parseUtcDay(dateStr);
  if (baseMs === null) return dateStr;
  return new Date(baseMs + days * MS_PER_DAY).toISOString().slice(0, 10);
}

function followUpFields(input, existingData) {
  const data = copyObj(existingData);
  const nextContactAt = dateOrNull(input.nextContactAt);
  const nextContactNote = textOrNull(input.nextContactNote);
  if (nextContactAt) data.nextContactAt = nextContactAt;
  else delete data.nextContactAt;
  if (nextContactNote) data.nextContactNote = nextContactNote;
  else delete data.nextContactNote;
  return data;
}

/* Pocet kalendarnich dnu mezi today a dateStr (kladne = v budoucnu). */
export function daysUntilDate(dateStr, today = localDate()) {
  const targetMs = parseUtcDay(trimStr(dateStr).slice(0, 10));
  const todayMs = parseUtcDay(trimStr(today).slice(0, 10));
  if (targetMs === null || todayMs === null) return null;
  return Math.round((targetMs - todayMs) / MS_PER_DAY);
}

/* --- Proposals (nabidky) --- */

export function validateProposal(input) {
  const v = input || {};
  const errors = {};

  if (trimStr(v.nazev) === "") {
    errors.nazev = "Enter a proposal title.";
  }

  const rawAmount = trimStr(v.castka);
  if (rawAmount !== "" && nonNegativeNumber(rawAmount) === null) {
    errors.castka = "Amount must be a number, 0 or more.";
  }

  const stav = trimStr(v.stav || "draft").toLowerCase();
  if (!PROPOSAL_STATUSES.includes(stav)) {
    errors.stav = "Choose draft, sent, approved, or rejected.";
  }

  const platnost = trimStr(v.platnost);
  if (platnost !== "" && !isCalendarDate(platnost)) {
    errors.platnost = "Valid until must be a valid date in the format YYYY-MM-DD.";
  }

  const nextContactAt = trimStr(v.nextContactAt);
  if (nextContactAt !== "" && !isCalendarDate(nextContactAt)) {
    errors.nextContactAt = "Next contact must be a valid date in the format YYYY-MM-DD.";
  }

  return errors;
}

export function proposalFields(input, existingData) {
  const v = input || {};
  const stavRaw = trimStr(v.stav || "draft").toLowerCase();
  const stav = PROPOSAL_STATUSES.includes(stavRaw) ? stavRaw : "draft";
  const amount = nonNegativeNumber(v.castka);
  const castka = amount === null ? 0 : amount;
  const klient = textOrNull(v.klient);
  const platnost = dateOrNull(v.platnost);
  const poznamka = textOrNull(v.poznamka);
  const nazev = trimStr(v.nazev);
  const data = followUpFields(v, existingData);
  data.nazev = nazev;
  data.castka = castka;
  data.stav = stav;
  if (klient === null) delete data.klient;
  else data.klient = klient;
  if (platnost === null) delete data.platnost;
  else data.platnost = platnost;
  if (poznamka === null) delete data.poznamka;
  else data.poznamka = poznamka;

  return {
    nazev,
    klient,
    castka,
    stav,
    platnost,
    poznamka,
    data,
  };
}

export function normalizeProposal(row) {
  if (!row || typeof row !== "object") return null;
  const d = copyObj(row.data);
  const stavRaw = trimStr(row.stav ?? d.stav ?? "draft").toLowerCase();
  const stav = PROPOSAL_STATUSES.includes(stavRaw) ? stavRaw : "draft";
  const rawAmt = row.castka ?? d.castka ?? 0;
  const parsedAmt = Number(rawAmt);
  const castka = Number.isFinite(parsedAmt) && parsedAmt >= 0 ? parsedAmt : 0;

  return {
    id: row.id ?? null,
    nazev: trimStr(row.nazev ?? d.nazev),
    klient: textOrNull(row.klient ?? d.klient),
    castka,
    stav,
    platnost: dateOrNull(row.platnost ?? d.platnost),
    poznamka: textOrNull(row.poznamka ?? d.poznamka),
    nextContactAt: dateOrNull(d.nextContactAt),
    nextContactNote: textOrNull(d.nextContactNote),
    data: d,
    smazano: Boolean(row.smazano),
    zmeneno: row.zmeneno ?? null,
  };
}

/* --- Contracts (smlouvy) --- */

export function validateContract(input) {
  const v = input || {};
  const errors = {};

  if (trimStr(v.nazev) === "") {
    errors.nazev = "Enter a contract title.";
  }

  const rawAmount = trimStr(v.castka);
  if (rawAmount !== "" && nonNegativeNumber(rawAmount) === null) {
    errors.castka = "Amount must be a number, 0 or more.";
  }

  const cyklus = trimStr(v.cyklus || "monthly").toLowerCase();
  if (!CONTRACT_CYCLES.includes(cyklus)) {
    errors.cyklus = "Choose one-off, monthly, or yearly.";
  }

  const stav = trimStr(v.stav || "active").toLowerCase();
  if (!CONTRACT_STATUSES.includes(stav)) {
    errors.stav = "Choose active, pending, or ended.";
  }

  const zacatek = trimStr(v.zacatek);
  if (zacatek !== "" && !isCalendarDate(zacatek)) {
    errors.zacatek = "Start date must be a valid date in the format YYYY-MM-DD.";
  }

  const konec = trimStr(v.konec);
  if (konec !== "" && !isCalendarDate(konec)) {
    errors.konec = "End date must be a valid date in the format YYYY-MM-DD.";
  }

  if (isCalendarDate(zacatek) && isCalendarDate(konec) && konec < zacatek) {
    errors.konec = "End date cannot be earlier than start date.";
  }

  return errors;
}

export function contractFields(input, existingData) {
  const v = input || {};
  const cyklusRaw = trimStr(v.cyklus || "monthly").toLowerCase();
  const cyklus = CONTRACT_CYCLES.includes(cyklusRaw) ? cyklusRaw : "monthly";
  const stavRaw = trimStr(v.stav || "active").toLowerCase();
  const stav = CONTRACT_STATUSES.includes(stavRaw) ? stavRaw : "active";
  const amount = nonNegativeNumber(v.castka);
  const castka = amount === null ? 0 : amount;
  const klient = textOrNull(v.klient);
  const zacatek = dateOrNull(v.zacatek);
  const konec = dateOrNull(v.konec);
  const poznamka = textOrNull(v.poznamka);

  const data = copyObj(existingData);
  data.cyklus = cyklus;
  data.stav = stav;
  if (klient === null) delete data.klient;
  else data.klient = klient;
  /* Opt-in automaticke fakturace retaineru - jen kdyz formular hodnotu posle,
     jinak se necha drivejsi nastaveni v existingData nedotcene. */
  if (v.autoIssue !== undefined) data.autoIssue = v.autoIssue === true;

  return {
    nazev: trimStr(v.nazev),
    klient,
    castka,
    cyklus,
    zacatek,
    konec,
    stav,
    poznamka,
    data,
  };
}

export function normalizeContract(row) {
  if (!row || typeof row !== "object") return null;
  const d = copyObj(row.data);
  const cyklusRaw = trimStr(row.cyklus ?? d.cyklus ?? "monthly").toLowerCase();
  const cyklus = CONTRACT_CYCLES.includes(cyklusRaw) ? cyklusRaw : "monthly";
  const stavRaw = trimStr(row.stav ?? d.stav ?? "active").toLowerCase();
  const stav = CONTRACT_STATUSES.includes(stavRaw) ? stavRaw : "active";
  const rawAmt = row.castka ?? row.cena ?? d.castka ?? 0;
  const parsedAmt = Number(rawAmt);
  const castka = Number.isFinite(parsedAmt) && parsedAmt >= 0 ? parsedAmt : 0;

  return {
    id: row.id ?? null,
    nazev: trimStr(row.nazev ?? d.nazev),
    klient: textOrNull(row.klient ?? d.klient ?? row.dodavatel),
    castka,
    cyklus,
    zacatek: dateOrNull(row.zacatek ?? d.zacatek),
    konec: dateOrNull(row.konec ?? d.konec),
    stav,
    poznamka: textOrNull(row.poznamka ?? d.poznamka),
    data: d,
    smazano: Boolean(row.smazano),
    zmeneno: row.zmeneno ?? null,
  };
}

/* --- Leads (outreach & local) --- */

export function validateLead(input) {
  const v = input || {};
  const errors = {};

  if (trimStr(v.jmeno) === "" && trimStr(v.firma) === "") {
    errors.jmeno = "Enter a lead name or company.";
  }

  const stav = trimStr(v.stav || "new").toLowerCase();
  if (!LEAD_STATUSES.includes(stav)) {
    errors.stav = "Choose a valid lead status.";
  }

  const rawValue = trimStr(v.hodnota);
  if (rawValue !== "" && nonNegativeNumber(rawValue) === null) {
    errors.hodnota = "Estimated value must be a number, 0 or more.";
  }

  const nextContactAt = trimStr(v.nextContactAt);
  if (nextContactAt !== "" && !isCalendarDate(nextContactAt)) {
    errors.nextContactAt = "Next contact must be a valid date in the format YYYY-MM-DD.";
  }

  return errors;
}

export function leadFields(input, existingData) {
  const v = input || {};
  const stavRaw = trimStr(v.stav || "new").toLowerCase();
  const stav = LEAD_STATUSES.includes(stavRaw) ? stavRaw : "new";
  const valueNum = nonNegativeNumber(v.hodnota);
  const hodnota = valueNum === null ? 0 : valueNum;
  const data = followUpFields(v, existingData);

  return {
    jmeno: trimStr(v.jmeno),
    firma: textOrNull(v.firma),
    role: textOrNull(v.role),
    kontakt: textOrNull(v.kontakt),
    stav,
    hodnota,
    zdroj: textOrNull(v.zdroj),
    poznamka: textOrNull(v.poznamka),
    data,
  };
}

/* Mapovani radku z Supabase tabulky li_leads do lokalniho tvaru Lead. */
export function mapLiLeadToLead(liRow) {
  if (!liRow || typeof liRow !== "object") return null;
  const d = copyObj(liRow.data);
  const stage = trimStr(liRow.stage).toUpperCase();

  let stav = "new";
  if (liRow.won_at) stav = "won";
  else if (liRow.meeting_at) stav = "meeting";
  else if (stage === "REPLIED") stav = "replied";
  else if (["INVITED", "ACCEPTED", "MSG1", "MSG2", "MSG3"].includes(stage)) stav = "contacted";
  else if (stage === "CLOSED") stav = "lost";

  const companyName =
    textOrNull(liRow.company_name) ||
    textOrNull(liRow.li_companies && liRow.li_companies.name) ||
    textOrNull(d.firma) ||
    textOrNull(d.company);

  const rawVal = Number(d.hodnota ?? 0);
  const hodnota = Number.isFinite(rawVal) && rawVal >= 0 ? rawVal : 0;

  return {
    id: liRow.id ?? null,
    jmeno: trimStr(liRow.full_name || liRow.jmeno || companyName),
    firma: companyName,
    role: textOrNull(liRow.title || liRow.role),
    kontakt: textOrNull(liRow.linkedin_url || liRow.kontakt || d.kontakt),
    stav,
    hodnota,
    zdroj: textOrNull(d.zdroj) || "LinkedIn",
    poznamka: textOrNull(liRow.note || liRow.poznamka),
    data: {
      ...d,
      sourceTable: "li_leads",
      stage: stage || null,
      linkedin_url: liRow.linkedin_url || null,
    },
    smazano: Boolean(liRow.smazano),
    zmeneno: liRow.zmeneno || liRow.created_at || null,
  };
}

export function isReadOnlyImportedLead(lead) {
  return lead?.data?.sourceTable === "li_leads";
}

export function shouldBlockLeadMutation(collection, lead) {
  return collection === "leads" && isReadOnlyImportedLead(lead);
}

export function normalizeLead(row) {
  if (!row || typeof row !== "object") return null;
  if ("full_name" in row || "company_id" in row || "linkedin_url" in row) {
    return mapLiLeadToLead(row);
  }
  const d = copyObj(row.data);
  const stavRaw = trimStr(row.stav ?? d.stav ?? "new").toLowerCase();
  const stav = LEAD_STATUSES.includes(stavRaw) ? stavRaw : "new";
  /* Seedy starsich verzi ukladaly hodnotu leadu do castka/value - tolerantni
     fallback, jinak funnel ukazuje CZK 0 prestoze leadi castku maji. */
  const rawVal = row.hodnota ?? d.hodnota ?? row.castka ?? d.castka ?? row.value ?? d.value ?? 0;
  const parsedVal = Number(rawVal);
  const hodnota = Number.isFinite(parsedVal) && parsedVal >= 0 ? parsedVal : 0;

  return {
    id: row.id ?? null,
    jmeno: trimStr(row.jmeno ?? d.jmeno),
    firma: textOrNull(row.firma ?? d.firma),
    role: textOrNull(row.role ?? d.role),
    kontakt: textOrNull(row.kontakt ?? d.kontakt),
    stav,
    hodnota,
    zdroj: textOrNull(row.zdroj ?? d.zdroj),
    poznamka: textOrNull(row.poznamka ?? d.poznamka),
    nextContactAt: dateOrNull(d.nextContactAt),
    nextContactNote: textOrNull(d.nextContactNote),
    data: d,
    smazano: Boolean(row.smazano),
    zmeneno: row.zmeneno ?? null,
  };
}

/* --- Metriky a statistiky --- */

export function proposalMetrics(proposals) {
  const rows = (Array.isArray(proposals) ? proposals : [])
    .map(normalizeProposal)
    .filter((p) => p && !p.smazano);

  let draftCount = 0;
  let sentCount = 0;
  let approvedCount = 0;
  let rejectedCount = 0;
  let draftValue = 0;
  let sentValue = 0;
  let approvedValue = 0;

  for (const p of rows) {
    if (p.stav === "draft") {
      draftCount += 1;
      draftValue += p.castka;
    } else if (p.stav === "sent") {
      sentCount += 1;
      sentValue += p.castka;
    } else if (p.stav === "approved") {
      approvedCount += 1;
      approvedValue += p.castka;
    } else if (p.stav === "rejected") {
      rejectedCount += 1;
    }
  }

  const decided = approvedCount + rejectedCount;
  const winRate = decided > 0 ? Math.round((approvedCount / decided) * 100) : null;

  return {
    totalCount: rows.length,
    draftCount,
    sentCount,
    approvedCount,
    rejectedCount,
    openCount: draftCount + sentCount,
    openValue: draftValue + sentValue,
    sentValue,
    approvedValue,
    winRate,
  };
}

/* Konverzni funnel nabidek: kolik odeslanych nabidek skonci vyhrane/prohrane,
   jak dlouho trva rozhodnuti a jak si vedou jednotlive cenove pasmo (male/stredni/velke).
   Ceska praxe: freelancer posila faktury v CZK, male zakazky do cca 25k, stredni do 80k. */
export function proposalFunnelMetrics(proposals, jobs, options) {
  const rows = (Array.isArray(proposals) ? proposals : [])
    .map(normalizeProposal)
    .filter((p) => p && !p.smazano);

  const opts = options && typeof options === "object" ? options : {};
  const smallMax = Number.isFinite(Number(opts.smallMax)) && Number(opts.smallMax) > 0 ? Number(opts.smallMax) : 25000;
  const mediumMax = Number.isFinite(Number(opts.mediumMax)) && Number(opts.mediumMax) > smallMax ? Number(opts.mediumMax) : 80000;

  const emptyBand = () => ({ sent: 0, won: 0, lost: 0, pending: 0, winRate: null });
  const byValueBand = { small: emptyBand(), medium: emptyBand(), large: emptyBand() };

  let sent = 0;
  let won = 0;
  let lost = 0;
  let pending = 0;
  let totalPipelineValue = 0;
  let decisionDaysSum = 0;
  let decisionDaysCount = 0;

  const bandOf = (castka) => (castka < smallMax ? "small" : castka < mediumMax ? "medium" : "large");

  /* Hodnoty v jednotlivych bucketech - UI je ukazuje pod kazdym krokem
     funnelu, drive se rendrovalo money(0) pro vsechno krome pending. */
  let sentValue = 0;
  let wonValue = 0;
  let lostValue = 0;

  for (const p of rows) {
    // draft nikdy neodesel - do funnelu nepatri
    if (p.stav === "draft") continue;
    sent += 1;
    sentValue += p.castka;
    const band = byValueBand[bandOf(p.castka)];
    band.sent += 1;

    if (p.stav === "approved") {
      won += 1;
      wonValue += p.castka;
      band.won += 1;
    } else if (p.stav === "rejected") {
      lost += 1;
      lostValue += p.castka;
      band.lost += 1;
    } else {
      pending += 1;
      band.pending += 1;
      totalPipelineValue += p.castka;
    }

    // doba rozhodnuti: odeslani (sentAt) vs rozhodnuti (decidedAt), fallback zmeneno
    const d = p.data || {};
    const sentAt = dateOrNull(d.sentAt);
    const decidedAt = dateOrNull(d.decidedAt) || dateOrNull(p.zmeneno);
    if ((p.stav === "approved" || p.stav === "rejected") && sentAt && decidedAt) {
      const a = parseUtcDay(sentAt);
      const b = parseUtcDay(decidedAt);
      if (a !== null && b !== null && b >= a) {
        decisionDaysSum += Math.round((b - a) / MS_PER_DAY);
        decisionDaysCount += 1;
      }
    }
  }

  const decided = won + lost;
  const winRate = decided > 0 ? Math.round((won / decided) * 100) : null;
  for (const key of Object.keys(byValueBand)) {
    const band = byValueBand[key];
    const bandDecided = band.won + band.lost;
    band.winRate = bandDecided > 0 ? Math.round((band.won / bandDecided) * 100) : null;
  }

  return {
    sent,
    won,
    lost,
    pending,
    sentValue,
    wonValue,
    lostValue,
    winRate,
    avgDaysToDecision: decisionDaysCount > 0 ? Math.round(decisionDaysSum / decisionDaysCount) : null,
    byValueBand,
    totalPipelineValue,
  };
}

export function contractMetrics(contracts, today = localDate()) {
  const rows = (Array.isArray(contracts) ? contracts : [])
    .map(normalizeContract)
    .filter((c) => c && !c.smazano);

  let activeCount = 0;
  let monthlyRecurring = 0;
  let totalActiveValue = 0;
  const expiringSoon = [];

  for (const c of rows) {
    if (c.stav !== "active") continue;
    activeCount += 1;
    totalActiveValue += c.castka;
    if (c.cyklus === "monthly") {
      monthlyRecurring += c.castka;
    } else if (c.cyklus === "yearly") {
      monthlyRecurring += c.castka / 12;
    }

    if (c.konec) {
      const days = daysUntilDate(c.konec, today);
      if (days !== null && days >= 0 && days <= 30) {
        expiringSoon.push({ ...c, daysRemaining: days });
      }
    }
  }

  expiringSoon.sort((a, b) => a.daysRemaining - b.daysRemaining);

  return {
    totalCount: rows.length,
    activeCount,
    monthlyRecurring: Math.round(monthlyRecurring),
    totalActiveValue,
    expiringSoon,
  };
}

export function leadFunnelStats(leads) {
  const rows = (Array.isArray(leads) ? leads : [])
    .map(normalizeLead)
    .filter((l) => l && !l.smazano);

  const counts = {
    new: 0,
    contacted: 0,
    replied: 0,
    meeting: 0,
    won: 0,
    lost: 0,
  };
  const values = {
    new: 0,
    contacted: 0,
    replied: 0,
    meeting: 0,
    won: 0,
    lost: 0,
  };

  let totalValue = 0;

  for (const l of rows) {
    const key = LEAD_STATUSES.includes(l.stav) ? l.stav : "new";
    counts[key] += 1;
    values[key] += l.hodnota;
    if (key !== "lost") {
      totalValue += l.hodnota;
    }
  }

  const activeTotal = counts.new + counts.contacted + counts.replied + counts.meeting;
  const stages = LEAD_FUNNEL_STAGES.map((stage) => ({
    key: stage.key,
    label: stage.label,
    count: counts[stage.key],
    value: values[stage.key],
  }));

  return {
    ...counts,
    activeTotal,
    total: rows.length,
    totalValue,
    stages,
  };
}

export function findFollowUpByIntent(queue, intent) {
  if (!Array.isArray(queue) || intent?.type !== "openFollowUp") return null;
  return queue.find((item) =>
    item.type === intent.followUpType && item.id === intent.followUpId
  ) || null;
}

export function buildFollowUpQueue(leads, proposals, today = localDate()) {
  const queue = [];
  const add = (type, row) => {
    const date = row.nextContactAt;
    const days = daysUntilDate(date, today);
    if (row.id == null || !date || days === null) return;
    queue.push({
      type,
      id: row.id,
      date,
      days,
      bucket: days < 0 ? "overdue" : days === 0 ? "due" : "upcoming",
      title: type === "lead" ? row.jmeno || row.firma || "Lead" : row.nazev || "Proposal",
      record: row,
    });
  };

  for (const row of Array.isArray(leads) ? leads : []) {
    const lead = normalizeLead(row);
    if (
      !lead || lead.smazano || lead.data.sourceTable === "li_leads" ||
      lead.stav === "won" || lead.stav === "lost"
    ) continue;
    add("lead", lead);
  }

  for (const row of Array.isArray(proposals) ? proposals : []) {
    const proposal = normalizeProposal(row);
    if (!proposal || proposal.smazano || !["draft", "sent"].includes(proposal.stav)) continue;
    add("proposal", proposal);
  }

  return queue.sort((a, b) =>
    a.date.localeCompare(b.date) || a.type.localeCompare(b.type) || String(a.id).localeCompare(String(b.id))
  );
}

export function snoozeFollowUpDate(today = localDate(), scheduledDate = today) {
  const baseDate = isCalendarDate(scheduledDate) && scheduledDate > today ? scheduledDate : today;
  return addDays(baseDate, 7);
}

/* --- Konverzni buildery (Lead -> Client + Job, Proposal -> Job + Deposit Invoice) --- */

export function buildLeadConversion(lead) {
  const norm = normalizeLead(lead);
  if (!norm) {
    throw new Error("Lead record is required for conversion.");
  }

  const clientName = norm.firma || norm.jmeno || "New client";
  const contactParts = [norm.kontakt, norm.jmeno && norm.firma ? norm.jmeno : null, norm.role]
    .filter(Boolean);
  const noteParts = [
    norm.zdroj ? "Source: " + norm.zdroj : null,
    norm.poznamka || null,
  ].filter(Boolean);

  const clientData = {};
  if (norm.id) clientData.sourceLeadId = norm.id;
  if (norm.firma) clientData.firma = norm.firma;
  if (norm.role) clientData.role = norm.role;
  if (norm.zdroj) clientData.zdroj = norm.zdroj;

  const client = {
    jmeno: clientName,
    kontakt: contactParts.length > 0 ? contactParts.join(" | ") : null,
    mesto: null,
    poznamka: noteParts.length > 0 ? noteParts.join("\n") : null,
    data: clientData,
  };

  const jobTitle = norm.firma
    ? norm.firma + (norm.jmeno && norm.jmeno !== norm.firma ? " - " + norm.jmeno : "")
    : norm.jmeno || "Inquiry";

  const job = {
    nazev: jobTitle,
    klient: null,
    faze: 0,
    cena: norm.hodnota > 0 ? norm.hodnota : null,
    termin: null,
    dalsiKrok: "Discovery call & scope",
    checklist: [],
    data: norm.id ? { sourceLeadId: norm.id } : {},
  };

  const leadPatch = {
    stav: "won",
  };

  return { client, job, leadPatch };
}

export function buildProposalConversion(proposal, options = {}, now = new Date()) {
  const norm = normalizeProposal(proposal);
  if (!norm) {
    throw new Error("Proposal record is required for conversion.");
  }

  const opts = options && typeof options === "object" ? options : {};
  const withDepositInvoice = opts.withDepositInvoice !== false;
  /* Cislo zalohove faktury dodava volajici vrstva (server RPC nebo offline
     fallback z invoiceNumbering) - cista funkce zadne IO nema. */
  const depositInvoiceNumber = typeof opts.depositInvoiceNumber === "string" && opts.depositInvoiceNumber.trim() !== ""
    ? opts.depositInvoiceNumber.trim()
    : null;
  const rawPct = Number(opts.depositPercent ?? 50);
  const depositPercent = Number.isFinite(rawPct) && rawPct > 0 && rawPct <= 100 ? rawPct : 50;
  const resolvedClient = opts.clientId ?? norm.klient ?? null;
  const today = localDate(now);

  const job = {
    nazev: norm.nazev || "Approved proposal",
    klient: resolvedClient,
    faze: 2,
    cena: norm.castka > 0 ? norm.castka : null,
    termin: norm.platnost || null,
    dalsiKrok: withDepositInvoice ? "Await deposit & kickoff" : "Kickoff project",
    checklist: [],
    data: norm.id ? { sourceProposalId: norm.id } : {},
  };

  let invoice = null;
  if (withDepositInvoice && norm.castka > 0) {
    const depositAmount = Math.round((norm.castka * depositPercent) / 100);
    const label = depositPercent === 100 ? "Full invoice" : "Deposit " + depositPercent + "%";
    const popis = label + " - " + (norm.nazev || "Proposal");
    invoice = {
      cislo: depositInvoiceNumber,
      popis,
      klient: resolvedClient,
      zakazka: null,
      castka: depositAmount,
      stav: "unpaid",
      vystaveno: today,
      splatnost: addDays(today, 14),
      zaplaceno: null,
      data: {
        popis,
        depositPercent,
        /* Bez deposit priznaku ji deposit reconciliation ani dedukce finalni
           faktury neuvidi - zaloha z konverze by zustala neviditelna (vlna 40
           audit bug: recon report ukazal deposit job jako bez zaloh). */
        deposit: true,
        ...(norm.id ? { sourceProposalId: norm.id } : {}),
      },
    };
  }

  const proposalPatch = {
    stav: "approved",
  };

  return { job, invoice, proposalPatch };
}
