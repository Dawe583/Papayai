/* D110 C2 - owner control surface pro LI hunting. Cista logika bez Reactu/DOM:
   vyber vlastni fronty k rozhodnuti (schvaleni/rušení) a souhrn rozpočtů.
   Server je autorita - li_cancel_job znovu overuje vlastnika i stav,
   li_remaining_budget počítá zbyvající limit; tady se jen rozhoduje,
   co ma smysl ukazat a nabidnout. */

/* Stavy fronty, ktere vlastnik muze zrusit (kopi s RPC li_cancel_job:
   navrh/pending; running uz worker vlastni a nedotkne se). */
export const LI_CANCELLABLE_STATES = ["navrh", "pending"];

/* Druh zpravove ulohy k schvaleni (migrace li_approve_message, kind='message'). */
export const LI_MESSAGE_KIND = "message";

export const LI_BUDGET_KINDS = ["invite", "message"];

function trimStr(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function ownedAccountIds(accounts) {
  return new Set(
    (Array.isArray(accounts) ? accounts : [])
      .filter((a) => a && a.id != null && !a.smazano)
      .map((a) => String(a.id))
  );
}

/* Vrati jen vlastni, nesmazane ulohy ve stavu navrh/pending, setridene
   od nejnovejsi. `accounts` = vlastnicka sada z li_control_state
   (uz filtrovana server-side na auth.uid()); stitkujeme jen pro pripad
   zmenenych vstupu. */
export function pendingOwnedJobs(jobs, accounts) {
  const owned = ownedAccountIds(accounts);
  const list = Array.isArray(jobs) ? jobs : [];
  return list
    .filter(
      (j) =>
        j &&
        j.id != null &&
        !j.smazano &&
        LI_CANCELLABLE_STATES.includes(trimStr(j.status)) &&
        owned.has(String(j.account))
    )
    .sort((a, b) => Date.parse(b.zmeneno || b.created_at || "") - Date.parse(a.zmeneno || a.created_at || "") || 0)
    .map((j) => ({ ...j, id: String(j.id) }));
}

/* Text ulohy pro zobrazeni - zprava navrhu (payload->>'text') nebo
   doporuceny opener; nikdy se nevymysli obsah. */
export function jobDisplayText(job) {
  if (!job || typeof job !== "object") return "";
  const payload = job.payload && typeof job.payload === "object" ? job.payload : {};
  return trimStr(payload.text) || trimStr(payload.opener) || trimStr(job.opener);
}

/* Lidsky popis druhu ulohy; nezname druhy se zobrazi tak, jak jsou. */
export function jobKindLabel(kind) {
  const k = trimStr(kind).toLowerCase();
  const map = {
    message: "message",
    msg1: "message",
    invite: "invite",
    hunt: "hunt",
    research: "research",
    followup: "follow-up",
  };
  return map[k] || trimStr(kind) || "job";
}

/* Souhrn rozpocetu: { accountId: { invite: n, message: n } } z individualnich
   odpovedi li_remaining_budget. Neplatne/nezname hodnoty = null (nevymyslet 0). */
export function mergeBudgets(accounts, entries) {
  const result = {};
  for (const account of Array.isArray(accounts) ? accounts : []) {
    if (!account || account.id == null) continue;
    result[String(account.id)] = {};
    for (const kind of LI_BUDGET_KINDS) result[String(account.id)][kind] = null;
  }
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (!entry || entry.account == null || !LI_BUDGET_KINDS.includes(entry.kind)) continue;
    const accountId = String(entry.account);
    if (!result[accountId]) result[accountId] = {};
    const n = Number(entry.remaining);
    result[accountId][entry.kind] = Number.isFinite(n) && n >= 0 ? Math.trunc(n) : null;
  }
  return result;
}

/* Kandidati na schvaleni zpravy (li_approve_message): vlastni navrh kind='message',
   ke kteremu existuje nesmazany lead na stejnem uctu se stage ACCEPTED,
   opener_status draft/approved a neprazdnym openerem. Server znovu overuje
   vsechny invarianty (opener shoda, podpis, li_research_ready, autopilot_stop,
   uncertain) - tady se jen redukuje seznam, co nema smysl nabizet. */
export function approvableMessageJobs(jobs, accounts, leads) {
  const owned = ownedAccountIds(accounts);
  const leadById = new Map(
    (Array.isArray(leads) ? leads : [])
      .filter((l) => l && l.id != null)
      .map((l) => [String(l.id), l])
  );
  return pendingOwnedJobs(jobs, accounts)
    .filter((job) => trimStr(job.kind).toLowerCase() === LI_MESSAGE_KIND && job.status === "navrh")
    .filter((job) => {
      const lead = leadById.get(String(job.lead_id ?? ""));
      if (!lead || lead.smazano) return false;
      if (trimStr(lead.stage).toUpperCase() !== "ACCEPTED") return false;
      if (!["draft", "approved"].includes(trimStr(lead.opener_status).toLowerCase())) return false;
      /* Server blokuje neprovetene profily / nevyresene odpovedi; nenabizet.
         li_research_ready a podpis zustavaji server-side. */
      if (lead.profile_needs_review === true) return false;
      if (lead.reply_needs_review === true) return false;
      if (trimStr(lead.opener) === "") return false;
      if (lead.account != null && !owned.has(String(lead.account))) return false;
      if (lead.account != null && job.account != null && String(lead.account) !== String(job.account)) return false;
      return true;
    })
    .map((job) => {
      const lead = leadById.get(String(job.lead_id ?? ""));
      /* expected_text musi byt PRESNE opener - server porovnava l.opener
         s expected_text rovnosti, zadne trimovani. */
      return { ...job, lead, lead_key: String(job.lead_id), expected_text: lead.opener };
    });
}

/* Prazdny stav fronty pro UI (zadne null checky v komponente). */
export function emptyQueueSummary() {
  return { total: 0, byKind: {}, byStatus: {}, jobs: [] };
}

export function summarizeQueue(jobs) {
  const summary = emptyQueueSummary();
  summary.jobs = Array.isArray(jobs) ? jobs : [];
  summary.total = summary.jobs.length;
  for (const job of summary.jobs) {
    const kind = jobKindLabel(job.kind);
    const status = trimStr(job.status) || "unknown";
    summary.byKind[kind] = (summary.byKind[kind] || 0) + 1;
    summary.byStatus[status] = (summary.byStatus[status] || 0) + 1;
  }
  return summary;
}
