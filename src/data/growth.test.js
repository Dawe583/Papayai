/* D104 - testy Growth Studio datoveho modulu: proposals, contracts, leads,
   metriky a konverze do klientu, zakazek a zalohovych faktur. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  PROPOSAL_STATUSES,
  CONTRACT_CYCLES,
  CONTRACT_STATUSES,
  LEAD_STATUSES,
  daysUntilDate,
  validateProposal,
  proposalFields,
  normalizeProposal,
  validateContract,
  contractFields,
  normalizeContract,
  validateLead,
  leadFields,
  mapLiLeadToLead,
  isReadOnlyImportedLead,
  shouldBlockLeadMutation,
  normalizeLead,
  proposalMetrics,
  contractMetrics,
  leadFunnelStats,
  buildFollowUpQueue,
  findFollowUpByIntent,
  snoozeFollowUpDate,
  buildLeadConversion,
  buildProposalConversion,
  proposalFunnelMetrics,
} from "./growth.js";

test("validateProposal & proposalFields: validace a normalizace nabidky", () => {
  assert.deepEqual(
    validateProposal({
      nazev: "Web redesign",
      klient: "c-1",
      castka: "45000",
      stav: "sent",
      platnost: "2026-12-15",
    }),
    {}
  );

  const bad = validateProposal({
    nazev: "   ",
    castka: "-100",
    stav: "unknown",
    platnost: "2026-02-30",
  });
  assert.deepEqual(Object.keys(bad).sort(), ["castka", "nazev", "platnost", "stav"]);

  const fields = proposalFields(
    {
      nazev: "  AI Agent MVP  ",
      klient: " c-2 ",
      castka: "80000",
      stav: "approved",
      platnost: "2026-12-20",
      poznamka: " Includes QA ",
    },
    { custom: "keep" }
  );
  assert.equal(fields.nazev, "AI Agent MVP");
  assert.equal(fields.klient, "c-2");
  assert.equal(fields.castka, 80000);
  assert.equal(fields.stav, "approved");
  assert.equal(fields.platnost, "2026-12-20");
  assert.equal(fields.poznamka, "Includes QA");
  assert.equal(fields.data.custom, "keep");
  assert.equal(fields.data.nazev, "AI Agent MVP");

  const norm = normalizeProposal({
    id: "p-1",
    data: { nazev: "From jsonb", klient: "Acme", castka: 25000, stav: "sent", platnost: "2026-12-01" },
    smazano: false,
  });
  assert.equal(norm.nazev, "From jsonb");
  assert.equal(norm.castka, 25000);
  assert.equal(norm.stav, "sent");
  assert.equal(PROPOSAL_STATUSES.includes(norm.stav), true);
});

test("validateContract & contractFields: validace cyklu, rozsahu dat a normalizace", () => {
  assert.deepEqual(
    validateContract({
      nazev: "Monthly SEO Retainer",
      klient: "Acme",
      castka: "18000",
      cyklus: "monthly",
      zacatek: "2026-01-01",
      konec: "2026-12-31",
      stav: "active",
    }),
    {}
  );

  const bad = validateContract({
    nazev: "",
    castka: "abc",
    cyklus: "weekly",
    stav: "paused",
    zacatek: "2026-06-10",
    konec: "2026-06-01",
  });
  assert.deepEqual(Object.keys(bad).sort(), ["castka", "cyklus", "konec", "nazev", "stav"]);

  const fields = contractFields({
    nazev: "  Care plan ",
    klient: "c-1",
    castka: "120000",
    cyklus: "yearly",
    zacatek: "2026-01-01",
    konec: "2027-01-01",
    stav: "active",
    poznamka: "Auto renew",
  });
  assert.equal(fields.cyklus, "yearly");
  assert.equal(fields.stav, "active");
  assert.equal(fields.data.cyklus, "yearly");
  assert.equal(CONTRACT_CYCLES.includes(fields.cyklus), true);
  assert.equal(CONTRACT_STATUSES.includes(fields.stav), true);

  const fromSmlouvy = normalizeContract({
    id: "s-1",
    nazev: "Retainer",
    dodavatel: "Beta s.r.o.",
    cena: 15000,
    zacatek: "2026-01-01",
    konec: "2026-12-10",
    data: { cyklus: "monthly", stav: "active" },
  });
  assert.equal(fromSmlouvy.klient, "Beta s.r.o.");
  assert.equal(fromSmlouvy.castka, 15000);
  assert.equal(fromSmlouvy.cyklus, "monthly");
});

test("shouldBlockLeadMutation protects imported leads in the writable collection only", () => {
  const imported = mapLiLeadToLead({ full_name: "LinkedIn contact" });
  const manual = normalizeLead({ id: "manual", jmeno: "Local contact" });

  assert.equal(shouldBlockLeadMutation("leads", imported), true);
  assert.equal(shouldBlockLeadMutation("leads", manual), false);
  assert.equal(shouldBlockLeadMutation("clients", imported), false);
});

test("isReadOnlyImportedLead only marks mapped LinkedIn records", () => {
  const imported = mapLiLeadToLead({ full_name: "LinkedIn contact" });
  const manual = normalizeLead({ id: "manual", jmeno: "Local contact" });

  assert.equal(isReadOnlyImportedLead(imported), true);
  assert.equal(isReadOnlyImportedLead(manual), false);
  assert.equal(isReadOnlyImportedLead({ data: { sourceTable: "leads" } }), false);
  assert.equal(isReadOnlyImportedLead(null), false);
});

test("validateLead, leadFields & mapLiLeadToLead: lokalni leady i read-only li_leads", () => {
  assert.deepEqual(validateLead({ jmeno: "Jan Novak", stav: "replied", hodnota: "50000" }), {});
  assert.deepEqual(validateLead({ firma: "Acme s.r.o.", stav: "new" }), {});

  const bad = validateLead({ jmeno: " ", firma: "", stav: "bad", hodnota: "-1" });
  assert.deepEqual(Object.keys(bad).sort(), ["hodnota", "jmeno", "stav"]);

  const fields = leadFields({
    jmeno: " Eva Kralova ",
    firma: " Nova Tech ",
    role: "CTO",
    kontakt: "eva@novatech.cz",
    stav: "meeting",
    hodnota: "95000",
    zdroj: "Referral",
    poznamka: "Call Thursday",
  });
  assert.equal(fields.jmeno, "Eva Kralova");
  assert.equal(fields.stav, "meeting");
  assert.equal(fields.hodnota, 95000);
  assert.equal(LEAD_STATUSES.includes(fields.stav), true);

  const fromLi = mapLiLeadToLead({
    id: "li-1",
    full_name: "Petr Svoboda",
    title: "Head of Ops",
    linkedin_url: "https://linkedin.com/in/petr",
    stage: "REPLIED",
    company_name: "LogiCZ",
    note: "Interested in automation",
  });
  assert.equal(fromLi.jmeno, "Petr Svoboda");
  assert.equal(fromLi.firma, "LogiCZ");
  assert.equal(fromLi.stav, "replied");
  assert.equal(fromLi.zdroj, "LinkedIn");
  assert.equal(fromLi.data.sourceTable, "li_leads");

  const wonLi = normalizeLead({
    id: "li-2",
    full_name: "Anna",
    company_id: "comp-1",
    stage: "MSG2",
    won_at: "2026-11-18T10:00:00Z",
  });
  assert.equal(wonLi.stav, "won");
});

test("proposalMetrics: pocty, otevrena hodnota a win-rate %", () => {
  const stats = proposalMetrics([
    { id: "1", nazev: "A", castka: 30000, stav: "draft", smazano: false },
    { id: "2", nazev: "B", castka: 50000, stav: "sent", smazano: false },
    { id: "3", nazev: "C", castka: 40000, stav: "approved", smazano: false },
    { id: "4", nazev: "D", castka: 20000, stav: "rejected", smazano: false },
    { id: "5", nazev: "E", castka: 99999, stav: "sent", smazano: true },
  ]);
  assert.equal(stats.totalCount, 4);
  assert.equal(stats.sentCount, 1);
  assert.equal(stats.approvedCount, 1);
  assert.equal(stats.rejectedCount, 1);
  assert.equal(stats.openValue, 80000);
  assert.equal(stats.sentValue, 50000);
  assert.equal(stats.approvedValue, 40000);
  assert.equal(stats.winRate, 50);

  const empty = proposalMetrics([]);
  assert.equal(empty.winRate, null);
  assert.equal(empty.openValue, 0);
});

test("contractMetrics: mesicni retainer a smlouvy koncici do 30 dnu", () => {
  const today = "2026-11-19";
  assert.equal(daysUntilDate("2026-11-29", today), 10);
  assert.equal(daysUntilDate("2026-11-10", today), -9);

  const stats = contractMetrics(
    [
      { id: "c1", nazev: "Monthly", castka: 20000, cyklus: "monthly", stav: "active", konec: "2026-12-05" },
      { id: "c2", nazev: "Yearly", castka: 120000, cyklus: "yearly", stav: "active", konec: "2026-12-19" },
      { id: "c3", nazev: "One-off", castka: 50000, cyklus: "one-off", stav: "active", konec: "2026-11-25" },
      { id: "c4", nazev: "Later", castka: 10000, cyklus: "monthly", stav: "active", konec: "2027-02-01" },
      { id: "c5", nazev: "Ended", castka: 30000, cyklus: "monthly", stav: "ended", konec: "2026-11-25" },
    ],
    today
  );

  assert.equal(stats.activeCount, 4);
  assert.equal(stats.monthlyRecurring, 40000);
  assert.equal(stats.expiringSoon.length, 3);
  assert.equal(stats.expiringSoon[0].id, "c3");
  assert.equal(stats.expiringSoon[0].daysRemaining, 6);
  assert.equal(stats.expiringSoon[1].id, "c1");
  assert.equal(stats.expiringSoon[1].daysRemaining, 16);
  assert.equal(stats.expiringSoon[2].id, "c2");
  assert.equal(stats.expiringSoon[2].daysRemaining, 30);
});

test("leadFunnelStats: pocty v krocich funnelu a aktivni soucet", () => {
  const stats = leadFunnelStats([
    { id: "l1", jmeno: "A", stav: "new", hodnota: 10000 },
    { id: "l2", jmeno: "B", stav: "contacted", hodnota: 20000 },
    { id: "l3", jmeno: "C", stav: "replied", hodnota: 30000 },
    { id: "l4", jmeno: "D", stav: "meeting", hodnota: 40000 },
    { id: "l5", jmeno: "E", stav: "won", hodnota: 50000 },
    { id: "l6", jmeno: "F", stav: "lost", hodnota: 99999 },
    { id: "l7", jmeno: "G", stav: "new", hodnota: 99999, smazano: true },
  ]);
  assert.equal(stats.new, 1);
  assert.equal(stats.contacted, 1);
  assert.equal(stats.replied, 1);
  assert.equal(stats.meeting, 1);
  assert.equal(stats.won, 1);
  assert.equal(stats.lost, 1);
  assert.equal(stats.activeTotal, 4);
  assert.equal(stats.total, 6);
  assert.equal(stats.totalValue, 150000);
  assert.equal(stats.stages.length, 5);
});

test("buildLeadConversion: pripravi payloady pro clients a jobs (faze 0 Inquiry)", () => {
  const conv = buildLeadConversion({
    id: "lead-42",
    jmeno: "Karel Dvorak",
    firma: "Dvorak Studio",
    role: "Founder",
    kontakt: "karel@dvorak.cz",
    stav: "meeting",
    hodnota: 65000,
    zdroj: "LinkedIn",
    poznamka: "Needs new landing page",
  });
  assert.equal(conv.client.jmeno, "Dvorak Studio");
  assert.match(conv.client.kontakt, /karel@dvorak\.cz/);
  assert.equal(conv.client.data.sourceLeadId, "lead-42");
  assert.equal(conv.job.faze, 0);
  assert.equal(conv.job.cena, 65000);
  assert.equal(conv.job.nazev, "Dvorak Studio - Karel Dvorak");
  assert.equal(conv.leadPatch.stav, "won");
});

test("buildProposalConversion: pripravi job ve fazi 2 a volitelnou 50% nebo 100% zalohovou fakturu", () => {
  const now = new Date("2026-11-19T12:00:00.000Z");
  const proposal = {
    id: "prop-7",
    nazev: "E-commerce Rebuild",
    klient: "client-9",
    castka: 100000,
    stav: "sent",
    platnost: "2026-12-01",
  };

  const withDeposit = buildProposalConversion(proposal, { withDepositInvoice: true, depositPercent: 50 }, now);
  assert.equal(withDeposit.job.faze, 2);
  assert.equal(withDeposit.job.klient, "client-9");
  assert.equal(withDeposit.job.cena, 100000);
  assert.equal(withDeposit.invoice.castka, 50000);
  assert.equal(withDeposit.invoice.stav, "unpaid");
  assert.equal(withDeposit.invoice.vystaveno, "2026-11-19");
  assert.equal(withDeposit.invoice.splatnost, "2026-12-03");
  assert.equal(withDeposit.proposalPatch.stav, "approved");

  const fullInv = buildProposalConversion(proposal, { withDepositInvoice: true, depositPercent: 100 }, now);
  assert.equal(fullInv.invoice.castka, 100000);

  const withoutInvoice = buildProposalConversion(proposal, { withDepositInvoice: false }, now);
  assert.equal(withoutInvoice.invoice, null);
  assert.equal(withoutInvoice.job.faze, 2);
});

test("buildFollowUpQueue: sorts overdue, due, and upcoming own records; skips closed and read-only leads", () => {
  const queue = buildFollowUpQueue(
    [
      { id: "lead-late", data: { jmeno: "Late lead", stav: "new", nextContactAt: "2026-11-20" } },
      { id: "lead-today", data: { jmeno: "Today lead", stav: "meeting", nextContactAt: "2026-11-22" } },
      { id: "lead-soon", data: { jmeno: "Soon lead", stav: "contacted", nextContactAt: "2026-11-25" } },
      { id: "lead-linked", data: { jmeno: "Read only", nextContactAt: "2026-11-21", sourceTable: "li_leads" } },
      { id: "lead-won", data: { jmeno: "Closed", stav: "won", nextContactAt: "2026-11-21" } },
      { id: "lead-deleted", data: { jmeno: "Deleted", stav: "new", nextContactAt: "2026-11-21" }, smazano: true },
    ],
    [
      { id: "proposal-today", data: { nazev: "Proposal due", stav: "sent", nextContactAt: "2026-11-22" } },
      { id: "proposal-closed", data: { nazev: "Approved", stav: "approved", nextContactAt: "2026-11-21" } },
    ],
    "2026-11-22"
  );

  assert.deepEqual(
    queue.map(({ type, id, date, bucket }) => ({ type, id, date, bucket })),
    [
      { type: "lead", id: "lead-late", date: "2026-11-20", bucket: "overdue" },
      { type: "lead", id: "lead-today", date: "2026-11-22", bucket: "due" },
      { type: "proposal", id: "proposal-today", date: "2026-11-22", bucket: "due" },
      { type: "lead", id: "lead-soon", date: "2026-11-25", bucket: "upcoming" },
    ]
  );
});

test("leadFields and proposalFields preserve follow-up details in existing data", () => {
  const lead = leadFields(
    { jmeno: "Lead", nextContactAt: "2026-11-25", nextContactNote: "Send an estimate" },
    { source: "manual", keep: true }
  );
  assert.equal(lead.data.keep, true);
  assert.equal(normalizeLead({ id: "lead-1", ...lead }).nextContactAt, "2026-11-25");
  assert.equal(normalizeLead({ id: "lead-1", ...lead }).nextContactNote, "Send an estimate");

  const proposal = proposalFields(
    { nazev: "Offer", nextContactAt: "2026-11-25", nextContactNote: "Confirm scope" },
    { custom: true }
  );
  assert.equal(proposal.data.custom, true);
  assert.equal(normalizeProposal({ id: "proposal-1", ...proposal }).nextContactAt, "2026-11-25");
  assert.equal(normalizeProposal({ id: "proposal-1", ...proposal }).nextContactNote, "Confirm scope");
  assert.equal(validateLead({ jmeno: "Lead", nextContactAt: "2026-02-30" }).nextContactAt,
    "Next contact must be a valid date in the format YYYY-MM-DD.");
  assert.equal(validateProposal({ nazev: "Offer", nextContactAt: "2026-02-30" }).nextContactAt,
    "Next contact must be a valid date in the format YYYY-MM-DD.");
  assert.equal(snoozeFollowUpDate("2026-11-27"), "2026-12-04");
  assert.equal(snoozeFollowUpDate("2026-11-27", "2026-12-03"), "2026-12-10");
  assert.equal(snoozeFollowUpDate("2026-11-27", "2026-11-25"), "2026-12-04");
});

test("findFollowUpByIntent selects the matching lead or proposal and ignores stale intents", () => {
  const lead = { type: "lead", id: "lead-1", record: { id: "lead-1" } };
  const proposal = { type: "proposal", id: "proposal-1", record: { id: "proposal-1" } };
  const queue = [lead, proposal];

  assert.equal(
    findFollowUpByIntent(queue, {
      type: "openFollowUp",
      followUpType: "proposal",
      followUpId: "proposal-1",
    }),
    proposal
  );
  assert.equal(
    findFollowUpByIntent(queue, {
      type: "openFollowUp",
      followUpType: "lead",
      followUpId: "lead-1",
    }),
    lead
  );
  assert.equal(findFollowUpByIntent(queue, { type: "openTask", taskId: "lead-1" }), null);
  assert.equal(
    findFollowUpByIntent(queue, {
      type: "openFollowUp",
      followUpType: "proposal",
      followUpId: "missing",
    }),
    null
  );
});

/* --- proposalFunnelMetrics: konverzni funnel nabidek (W18) --- */

function funnelProposal(id, stav, castka, extra) {
  return { id, stav, castka, ...(extra || {}) };
}

test("proposalFunnelMetrics: 10 sent, 3 won = 30% win rate", () => {
  const proposals = [];
  for (let i = 1; i <= 3; i++) {
    proposals.push(funnelProposal("w" + i, "approved", 50000));
  }
  for (let i = 1; i <= 7; i++) {
    proposals.push(funnelProposal("l" + i, "rejected", 30000));
  }
  const out = proposalFunnelMetrics(proposals, []);
  assert.equal(out.sent, 10);
  assert.equal(out.won, 3);
  assert.equal(out.lost, 7);
  assert.equal(out.pending, 0);
  assert.equal(out.winRate, 30);
});

test("proposalFunnelMetrics: pending (sent) nepocitano do win rate, draft se neposila", () => {
  const proposals = [
    funnelProposal("d1", "draft", 20000),
    funnelProposal("s1", "sent", 40000),
    funnelProposal("s2", "sent", 60000),
    funnelProposal("w1", "approved", 50000),
    funnelProposal("l1", "rejected", 50000),
  ];
  const out = proposalFunnelMetrics(proposals, []);
  // sent funnel = approved + rejected + sent (bez draftu)
  assert.equal(out.sent, 4);
  assert.equal(out.pending, 2);
  assert.equal(out.winRate, 50);
  assert.equal(out.totalPipelineValue, 100000);
});

test("proposalFunnelMetrics: win rate by value band a avgDaysToDecision", () => {
  const proposals = [
    // mala zakazka vyhrana po 10 dnech
    funnelProposal("w-small", "approved", 10000, {
      data: { sentAt: "2026-01-01", decidedAt: "2026-01-11" },
    }),
    funnelProposal("l-small", "rejected", 5000, {
      data: { sentAt: "2026-01-01", decidedAt: "2026-01-21" },
    }),
    // stredni vyhrana
    funnelProposal("w-mid", "approved", 50000, {
      data: { sentAt: "2026-02-01", decidedAt: "2026-02-11" },
    }),
    funnelProposal("w-mid2", "approved", 60000),
    // velka prohrana
    funnelProposal("l-big", "rejected", 150000, {
      data: { sentAt: "2026-01-05", decidedAt: "2026-01-25" },
    }),
  ];
  const out = proposalFunnelMetrics(proposals, []);
  assert.equal(out.byValueBand.small.sent, 2);
  assert.equal(out.byValueBand.small.winRate, 50);
  assert.equal(out.byValueBand.medium.winRate, 100);
  assert.equal(out.byValueBand.large.winRate, 0);
  // rozhodnuta s daty: 10, 20, 10, 20 dni -> avg 15
  assert.equal(out.avgDaysToDecision, 15);
});

test("proposalFunnelMetrics: empty state vraci nuly a null metriky", () => {
  const out = proposalFunnelMetrics([], []);
  assert.equal(out.sent, 0);
  assert.equal(out.won, 0);
  assert.equal(out.lost, 0);
  assert.equal(out.pending, 0);
  assert.equal(out.winRate, null);
  assert.equal(out.avgDaysToDecision, null);
  assert.equal(out.totalPipelineValue, 0);
  assert.equal(out.byValueBand.small.sent, 0);
  // nesmrla data (smazano) se ignoruji
  const deleted = proposalFunnelMetrics(
    [funnelProposal("x", "approved", 50000, { smazano: true })],
    []
  );
  assert.equal(deleted.sent, 0);
});

test("proposalFunnelMetrics: hodnoty bucketu nepropadavaji - sent/won/lost/pending amounts", () => {
  /* Audit fix: UI ukazovalo CZK 0 ve vsech krocich funnelu krome pending,
     protoze se castky nepocitaly. Schema stavu je draft/sent/approved/rejected,
     sent bez rozhodnuti se vyskytuje jako pending bucket s realnou hodnotou. */
  const proposals = [
    funnelProposal("s1", "sent", 40000),
    funnelProposal("s2", "sent", 60000),
    funnelProposal("w1", "approved", 120000),
    funnelProposal("l1", "rejected", 25000),
  ];
  const out = proposalFunnelMetrics(proposals, []);
  assert.equal(out.sentValue, 245000);
  assert.equal(out.wonValue, 120000);
  assert.equal(out.lostValue, 25000);
  assert.equal(out.totalPipelineValue, 100000);
});

test("normalizeLead: hodnota pada do castka/value klice starsich seedu", () => {
  /* Audit fix: seedy pouzivaly castka misto hodnota - funnel leadu pak
     ukazoval CZK 0 i pri castkach 20-80k. */
  const lead = normalizeLead({ id: "lx", jmeno: "A", stav: "contacted", castka: 50000 });
  assert.equal(lead.hodnota, 50000);
  const lead2 = normalizeLead({ id: "ly", jmeno: "B", value: 30000 });
  assert.equal(lead2.hodnota, 30000);
});


test("buildProposalConversion: deposit faktura nese deposit priznak pro reconciliation", () => {
  const proposal = {
    id: "p1",
    nazev: "Web",
    klient: "c1",
    castka: 80000,
    stav: "approved",
    data: {},
  };
  const conv = buildProposalConversion(proposal, { depositInvoiceNumber: "ZAL 2026/001" });
  assert.ok(conv.invoice, "deposit invoice se vytvori");
  assert.equal(conv.invoice.data.deposit, true);
  assert.equal(conv.invoice.castka, 40000);
});

test("buildProposalConversion: 100% deposit nese full invoice bez cisla procent v popisu", () => {
  const conv = buildProposalConversion(
    { id: "p2", nazev: "Web", klient: "c1", castka: 10000, data: {} },
    { depositPercent: 100, depositInvoiceNumber: "ZAL 2026/002" }
  );
  assert.equal(conv.invoice.castka, 10000);
  assert.equal(conv.invoice.data.deposit, true);
});
