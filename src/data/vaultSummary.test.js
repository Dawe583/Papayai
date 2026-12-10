/* Testy ciste logiky centralniho Document Vault prehledu (M2).
   Jen node:test a node:assert/strict, zadne externi zavislosti, pouze ASCII. */
import test from "node:test";
import assert from "node:assert/strict";
import { buildVaultItems, filterVaultItems, searchVaultItems } from "./vaultSummary.js";

const SAMPLE_STORE = {
  payments: [
    {
      id: "pay-1",
      castka: -1800,
      druh: "expense",
      smazano: false,
      data: { popis: "Figma Pro" },
    },
    {
      id: "pay-2",
      castka: 25000,
      druh: "income",
      smazano: false,
      data: { popis: "Deposit Acme", mena: "CZK" },
    },
    {
      id: "pay-deleted",
      castka: -500,
      druh: "expense",
      smazano: true,
      data: { popis: "Old expense" },
    },
  ],
  jobs: [
    { id: "job-1", nazev: "Web redesign", smazano: false },
    { id: "job-deleted", nazev: "Cancelled job", smazano: true },
  ],
  clients: [
    { id: "cli-1", jmeno: "Acme Studio", smazano: false },
    { id: "cli-deleted", jmeno: "Ghost Client", smazano: true },
  ],
  invoices: [
    { id: "inv-1", cislo: "2026-001", smazano: false, data: { popis: "Retainer" } },
    { id: "inv-deleted", cislo: "2026-002", smazano: true },
  ],
};

test("buildVaultItems handles empty or invalid inputs cleanly", () => {
  const empty = buildVaultItems([], {});
  assert.deepEqual(empty.items, []);
  assert.deepEqual(empty.counts, {
    all: 0,
    payment: 0,
    job: 0,
    client: 0,
    invoice: 0,
    orphaned: 0,
  });
  assert.equal(empty.totalBytes, 0);

  const nullish = buildVaultItems(null, null);
  assert.deepEqual(nullish.items, []);
  assert.equal(nullish.counts.all, 0);
  assert.equal(nullish.totalBytes, 0);
});

test("buildVaultItems links attachments to payment, job, client, and invoice parents", () => {
  const attachments = [
    {
      id: "att-1",
      entityKey: "payment:pay-1",
      entityType: "payment",
      entityId: "pay-1",
      name: "figma-receipt.pdf",
      mime: "application/pdf",
      size: 2048,
      createdAt: "2026-12-01T10:00:00.000Z",
    },
    {
      id: "att-2",
      entityKey: "job:job-1",
      entityType: "job",
      entityId: "job-1",
      name: "wireframes.png",
      mime: "image/png",
      size: 4096,
      createdAt: "2026-12-02T10:00:00.000Z",
    },
    {
      id: "att-3",
      entityKey: "client:cli-1",
      entityType: "client",
      entityId: "cli-1",
      name: "nda.pdf",
      mime: "application/pdf",
      size: 1024,
      createdAt: "2026-12-03T10:00:00.000Z",
    },
    {
      id: "att-4",
      entityKey: "invoice:inv-1",
      name: "inv-2026-001.pdf",
      mime: "application/pdf",
      size: 512,
      createdAt: "2026-12-04T10:00:00.000Z",
    },
  ];

  const summary = buildVaultItems(attachments, SAMPLE_STORE);
  assert.equal(summary.items.length, 4);
  assert.equal(summary.totalBytes, 2048 + 4096 + 1024 + 512);
  assert.deepEqual(summary.counts, {
    all: 4,
    payment: 1,
    job: 1,
    client: 1,
    invoice: 1,
    orphaned: 0,
  });

  const [payItem, jobItem, cliItem, invItem] = summary.items;
  assert.equal(payItem.orphaned, false);
  assert.match(payItem.parentLabel, /Figma Pro/);
  assert.match(payItem.parentLabel, /1,800/);
  assert.equal(payItem.parentRoute, "#cash");

  assert.equal(jobItem.orphaned, false);
  assert.equal(jobItem.parentLabel, "Web redesign");
  assert.equal(jobItem.parentRoute, "#jobs");

  assert.equal(cliItem.orphaned, false);
  assert.equal(cliItem.parentLabel, "Acme Studio");
  assert.equal(cliItem.parentRoute, "#clients");

  assert.equal(invItem.orphaned, false);
  assert.equal(invItem.entityType, "invoice");
  assert.equal(invItem.entityId, "inv-1");
  assert.equal(invItem.parentLabel, "2026-001 - Retainer");
  assert.equal(invItem.parentRoute, "#cash");
});

test("buildVaultItems marks attachments as orphaned when parent is missing or soft-deleted", () => {
  const attachments = [
    {
      id: "att-soft-pay",
      entityKey: "payment:pay-deleted",
      entityType: "payment",
      entityId: "pay-deleted",
      name: "old-receipt.jpg",
      mime: "image/jpeg",
      size: 1000,
    },
    {
      id: "att-missing-job",
      entityKey: "job:job-nonexistent",
      entityType: "job",
      entityId: "job-nonexistent",
      name: "lost-brief.pdf",
      mime: "application/pdf",
      size: 2500,
    },
    {
      id: "att-soft-client",
      entityKey: "client:cli-deleted",
      entityType: "client",
      entityId: "cli-deleted",
      name: "old-contract.pdf",
      mime: "application/pdf",
      size: 3000,
    },
    {
      id: "att-soft-inv",
      entityKey: "invoice:inv-deleted",
      entityType: "invoice",
      entityId: "inv-deleted",
      name: "void-inv.pdf",
      mime: "application/pdf",
      size: 1500,
    },
    {
      id: "att-live",
      entityKey: "job:job-1",
      entityType: "job",
      entityId: "job-1",
      name: "live.png",
      mime: "image/png",
      size: 500,
    },
  ];

  const summary = buildVaultItems(attachments, SAMPLE_STORE);
  assert.deepEqual(summary.counts, {
    all: 5,
    payment: 1,
    job: 2,
    client: 1,
    invoice: 1,
    orphaned: 4,
  });
  assert.equal(summary.totalBytes, 8500);

  for (const item of summary.items.slice(0, 4)) {
    assert.equal(item.orphaned, true);
    assert.equal(item.parentLabel, null);
    assert.equal(item.parentRoute, null);
  }
  assert.equal(summary.items[4].orphaned, false);
  assert.equal(summary.items[4].parentLabel, "Web redesign");
});

test("filterVaultItems filters by all, entity types, and orphaned without mutating input", () => {
  const attachments = [
    { id: "a1", entityType: "payment", entityId: "pay-1", name: "p.pdf", size: 100 },
    { id: "a2", entityType: "payment", entityId: "pay-deleted", name: "p2.pdf", size: 200 },
    { id: "a3", entityType: "job", entityId: "job-1", name: "j.png", size: 300 },
    { id: "a4", entityType: "client", entityId: "cli-1", name: "c.pdf", size: 400 },
    { id: "a5", entityType: "invoice", entityId: "inv-1", name: "i.pdf", size: 500 },
  ];

  const { items, counts } = buildVaultItems(attachments, SAMPLE_STORE);

  assert.equal(filterVaultItems(items, "all").length, counts.all);
  assert.equal(filterVaultItems(items, "").length, counts.all);
  assert.equal(filterVaultItems(items, null).length, counts.all);
  assert.deepEqual(
    filterVaultItems(items, "payment").map((i) => i.id),
    ["a1", "a2"]
  );
  assert.deepEqual(
    filterVaultItems(items, "job").map((i) => i.id),
    ["a3"]
  );
  assert.deepEqual(
    filterVaultItems(items, "client").map((i) => i.id),
    ["a4"]
  );
  assert.deepEqual(
    filterVaultItems(items, "invoice").map((i) => i.id),
    ["a5"]
  );
  assert.deepEqual(
    filterVaultItems(items, "orphaned").map((i) => i.id),
    ["a2"]
  );
  assert.deepEqual(filterVaultItems(null, "all"), []);
});

test("buildVaultItems falls back to blob.size when size field is missing or invalid", () => {
  const attachments = [
    {
      id: "att-blob",
      entityType: "job",
      entityId: "job-1",
      name: "scan.webp",
      mime: "image/webp",
      size: -10,
      blob: { size: 777 },
    },
  ];
  const summary = buildVaultItems(attachments, SAMPLE_STORE);
  assert.equal(summary.items[0].size, 777);
  assert.equal(summary.totalBytes, 777);
});

test("searchVaultItems: hleda v nazvu, parent label a typu, case-insensitive", () => {
  const items = [
    { id: "1", name: "uctenka-alza.pdf", parentLabel: "Invoice 2026-01", entityLabel: "Payment" },
    { id: "2", name: "smlouva.pdf", parentLabel: "Web redesign", entityLabel: "Job" },
    { id: "3", name: "foto.png", parentLabel: "Alpha Studio", entityLabel: "Client" },
  ];
  assert.equal(searchVaultItems(items, "uctenka").length, 1);
  assert.equal(searchVaultItems(items, "ALZA").length, 1);
  assert.equal(searchVaultItems(items, "web").length, 1);
  assert.equal(searchVaultItems(items, "alpha").length, 1);
  assert.equal(searchVaultItems(items, "invoice").length, 1, "entity label match");
  assert.equal(searchVaultItems(items, "nic").length, 0);
  assert.equal(searchVaultItems(items, "").length, 3, "prazdny dotaz vraci vse");
  assert.deepEqual(searchVaultItems(null, "x"), []);
});
