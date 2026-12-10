/* receiptScan: chybove kody a prefill mapovani. compressReceiptImage je
   browser-only (canvas) - pokryva ji browser QA, tady se netestuje. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeScanError, extractionToPaymentPrefill, scanReceipt, invokeScan, scanDirect, scannerSpdParams } from "./receiptScan.js";

test("normalizeScanError: not-configured propaguje navod do Settings", () => {
  const err = normalizeScanError(200, { ok: false, error: "not-configured" });
  assert.equal(err.code, "not-configured");
  assert.match(err.message, /Settings/);
});

test("normalizeScanError: unauthorized z 401 i z body", () => {
  assert.equal(normalizeScanError(401, null).code, "unauthorized");
  assert.equal(normalizeScanError(200, { error: "unauthorized" }).code, "unauthorized");
});

test("normalizeScanError: ai-error pro serverove chyby a 5xx", () => {
  assert.equal(normalizeScanError(200, { error: "ai-error" }).code, "ai-error");
  assert.equal(normalizeScanError(502, {}).code, "ai-error");
});

test("normalizeScanError: 404 / function-not-found je srozumitelna unavailable hlaska", () => {
  /* Pred deployi edge funkce (nebo na self-host) gateway vraci 404 se syrovou
     hlaskou - uzivatel ma videt akcinutelnejsi zpravu. */
  const err404 = normalizeScanError(404, {});
  assert.equal(err404.code, "unavailable");
  assert.match(err404.message, /not available/);
  const errMsg = normalizeScanError(200, { message: "Requested function was not found" });
  assert.equal(errMsg.code, "unavailable");
});

test("normalizeScanError: parse-error a bad-image zustanou rozlisene", () => {
  assert.equal(normalizeScanError(200, { error: "parse-error" }).code, "parse-error");
  assert.equal(normalizeScanError(200, { error: "bad-image", message: "too blurry" }).code, "bad-image");
});

test("normalizeScanError: neznama kombinace pada na unknown", () => {
  assert.equal(normalizeScanError(200, { error: "cokoliv-jineho" }).code, "unknown");
  assert.equal(normalizeScanError(null, null).code, "unknown");
});

test("extractionToPaymentPrefill: uctenka je vzdy naklad s merchant popisem", () => {
  const prefill = extractionToPaymentPrefill({
    merchant: "Albert", amount: 350.5, currency: "CZK", date: "2026-12-05",
    vatRate: 21, vatAmount: 60.8, confidence: "high",
  });
  assert.equal(prefill.druh, "expense");
  assert.equal(prefill.popis, "Albert");
  assert.equal(prefill.castka, 350.5);
  assert.equal(prefill.sazba, 21);
  assert.equal(prefill.zaplaceno, "2026-12-05");
  assert.equal(prefill.data.scanner.confidence, "high");
  assert.equal(prefill.data.scanner.currency, "CZK");
  assert.equal(prefill.data.scanner.vatAmount, 60.8);
});

test("extractionToPaymentPrefill: null hodnoty se propaguji jako null prazdne", () => {
  const prefill = extractionToPaymentPrefill({ merchant: null, amount: null, date: null });
  assert.equal(prefill.popis, "");
  assert.equal(prefill.castka, null);
  assert.equal(prefill.sazba, null);
  assert.equal(prefill.zaplaceno, null);
});

test("extractionToPaymentPrefill: zaporna castka se neprefiluje", () => {
  const prefill = extractionToPaymentPrefill({ amount: -50 });
  assert.equal(prefill.castka, null);
});

test("extractionToPaymentPrefill: nulovy vstup vraci null", () => {
  assert.equal(extractionToPaymentPrefill(null), null);
  assert.equal(extractionToPaymentPrefill("string"), null);
});

test("invokeScan: bez supabase klienta hlasi unauthorized", async () => {
  assert.equal(typeof scanReceipt, "function");
  await assert.rejects(() => invokeScan(null, {}), (err) => {
    assert.equal(err.code, "unauthorized");
    return true;
  });
});

test("invokeScan: ok odpoved vraci extraction", async () => {
  const extraction = { merchant: "Shell", amount: 1200, confidence: "high" };
  const client = {
    functions: { invoke: async () => ({ data: { ok: true, extraction }, error: null }) },
  };
  const out = await invokeScan(client, { image: "xx", mimeType: "image/jpeg" });
  assert.equal(out.merchant, "Shell");
});

test("invokeScan: not-configured v 200 body se normalizuje", async () => {
  const client = {
    functions: { invoke: async () => ({ data: { ok: false, error: "not-configured" }, error: null }) },
  };
  await assert.rejects(() => invokeScan(client, {}), (err) => {
    assert.equal(err.code, "not-configured");
    return true;
  });
});

test("invokeScan: http chyba se cte z context status a json", async () => {
  const client = {
    functions: {
      invoke: async () => ({
        data: null,
        error: {
          context: { status: 401, json: async () => ({ error: "unauthorized" }) },
        },
      }),
    },
  };
  await assert.rejects(() => invokeScan(client, {}), (err) => {
    assert.equal(err.code, "unauthorized");
    return true;
  });
});

test("invokeScan: vyhozena vyjimka invoke je network chyba", async () => {
  const client = {
    functions: { invoke: async () => { throw new Error("socket hangup"); } },
  };
  await assert.rejects(() => invokeScan(client, {}), (err) => {
    assert.equal(err.code, "network");
    return true;
  });
});

/* --- browser-direct scan (scanDirect + lokalni klic) -------------------- */

test("scanDirect: ok odpoved se parseuje na extraction", async () => {
  const extractionJson = JSON.stringify({
    merchant: "Albert", date: "2026-12-07", amount: 350.5, currency: "CZK",
    vatRate: 21, vatAmount: 60.8, confidence: "high",
  });
  const fetchImpl = async (url, init) => {
    assert.ok(url.includes("openrouter.ai"));
    assert.equal(init.method, "POST");
    assert.equal(init.headers.Authorization, "Bearer sk-or-test");
    const body = JSON.parse(init.body);
    assert.equal(body.model, "nvidia/nemotron-3.5-super-vl:free");
    assert.equal(body.temperature, 0);
    assert.ok(Array.isArray(body.messages));
    return {
      ok: true,
      json: async () => ({ choices: [{ message: { content: extractionJson } }] }),
    };
  };
  const out = await scanDirect({ base64Image: "aGVsbG8=", mimeType: "image/jpeg", apiKey: "sk-or-test", fetchImpl });
  assert.equal(out.merchant, "Albert");
  assert.equal(out.amount, 350.5);
  assert.equal(out.confidence, "high");
});

test("scanDirect: bez klice hlasi not-configured", async () => {
  await assert.rejects(() => scanDirect({ base64Image: "x", mimeType: "image/jpeg", apiKey: "" }), (err) => {
    assert.equal(err.code, "not-configured");
    return true;
  });
});

test("scanDirect: 401 z OpenRouter je invalid-key", async () => {
  const fetchImpl = async () => ({ ok: false, status: 401 });
  await assert.rejects(
    () => scanDirect({ base64Image: "x", mimeType: "image/jpeg", apiKey: "sk-or-bad", fetchImpl }),
    (err) => {
      assert.equal(err.code, "invalid-key");
      return true;
    }
  );
});

test("scanDirect: 5xx upstream je ai-error, network vyjimka je network", async () => {
  const fetch500 = async () => ({ ok: false, status: 503 });
  await assert.rejects(
    () => scanDirect({ base64Image: "x", mimeType: "image/jpeg", apiKey: "k", fetchImpl: fetch500 }),
    (err) => {
      assert.equal(err.code, "ai-error");
      return true;
    }
  );
  const fetchThrow = async () => { throw new Error("socket hangup"); };
  await assert.rejects(
    () => scanDirect({ base64Image: "x", mimeType: "image/jpeg", apiKey: "k", fetchImpl: fetchThrow }),
    (err) => {
      assert.equal(err.code, "network");
      return true;
    }
  );
});

test("scanDirect: neparsovatelna odpoved modelu je parse-error", async () => {
  const fetchImpl = async () => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content: "toto neni zadny json" } }] }),
  });
  await assert.rejects(
    () => scanDirect({ base64Image: "x", mimeType: "image/jpeg", apiKey: "k", fetchImpl }),
    (err) => {
      assert.equal(err.code, "parse-error");
      return true;
    }
  );
});

test("scanDirect: content jako array textovych partu se spoji", async () => {
  const extractionJson = JSON.stringify({ merchant: "Shell", amount: 100, confidence: "medium" });
  const fetchImpl = async () => ({
    ok: true,
    json: async () => ({
      choices: [{ message: { content: [{ type: "text", text: extractionJson }] } }],
    }),
  });
  const out = await scanDirect({ base64Image: "x", mimeType: "image/jpeg", apiKey: "k", fetchImpl });
  assert.equal(out.merchant, "Shell");
});

test("lokalni klic: write/read/clear roundtrip pres localStorage mock", async () => {
  const { readLocalAiKey, writeLocalAiKey, clearLocalAiKey } = await import("./receiptScan.js");
  const map = new Map();
  const original = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
  try {
    assert.equal(readLocalAiKey(), "");
    writeLocalAiKey("  sk-or-muj-klic  ");
    assert.equal(readLocalAiKey(), "sk-or-muj-klic");
    clearLocalAiKey();
    assert.equal(readLocalAiKey(), "");
    assert.throws(() => writeLocalAiKey("   "), (err) => {
      assert.equal(err.code, "invalid-key");
      return true;
    });
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});

test("M4: extractionToPaymentPrefill mapuje invoice pole do cislo a scanner metadat", () => {
  const prefill = extractionToPaymentPrefill({
    merchant: "Dodavatel sro",
    amount: 12100,
    currency: "CZK",
    date: "2026-12-01",
    invoiceNumber: "FA-2026-042",
    dueDate: "2026-12-24",
    variableSymbol: "2026042",
    bankAccount: "CZ6508000000192000145399",
    supplierIco: "12345678",
    confidence: "high",
  });
  assert.equal(prefill.cislo, "FA-2026-042");
  assert.equal(prefill.data.vs, "2026042", "VS se propisuje do data.vs pro bankovni parovani");
  assert.equal(prefill.data.scanner.dueDate, "2026-12-24");
  assert.equal(prefill.data.scanner.variableSymbol, "2026042");
  assert.equal(prefill.data.scanner.bankAccount, "CZ6508000000192000145399");
  assert.equal(prefill.data.scanner.supplierIco, "12345678");
  assert.equal(prefill.druh, "expense");
  assert.equal(prefill.castka, 12100);
});

test("M4: receipt prefill ma invoice metadata null a cislo null", () => {
  const prefill = extractionToPaymentPrefill({
    merchant: "Alza",
    amount: 500,
    confidence: "medium",
  });
  assert.equal(prefill.cislo, null);
  assert.equal(prefill.data.scanner.dueDate, null);
  assert.equal(prefill.data.scanner.variableSymbol, null);
});

test("M4: scanReceipt posila documentType do invokeScan payloadu", async () => {
  /* Fake supabase client zachyti payload edge fn volani. Kompresi obrazku
     mockneme pres minimalni file - compressReceiptImage v node pada, proto
     testujeme jen signaturu pres scanDirect variantu. */
  let captured = null;
  const fakeClient = {
    functions: {
      invoke: async (name, opts) => {
        captured = { name, body: opts && opts.body };
        return { data: { ok: true, extraction: { merchant: "X", amount: 1 } }, error: null };
      },
    },
  };
  const ex = await invokeScan(fakeClient, { image: "AAAA", mimeType: "image/jpeg", documentType: "invoice" });
  assert.equal(captured.body.documentType, "invoice");
  assert.equal(ex.merchant, "X");
});

test("M4: scanDirect posila documentType do buildScanMessages pres fetch body", async () => {
  let capturedBody = null;
  const fakeFetch = async (url, opts) => {
    capturedBody = JSON.parse(opts.body);
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ merchant: "Y", amount: 2 }) } }],
      }),
    };
  };
  await scanDirect({ base64Image: "AAAA", mimeType: "image/jpeg", apiKey: "test-key", fetchImpl: fakeFetch, documentType: "invoice" });
  /* System role nese prompt jako plaintext (injection hardening). */
  const prompt = capturedBody.messages[0].content;
  assert.ok(typeof prompt === "string" && prompt.includes("dodavatelskych"), "invoice prompt v request body");
});

test("M4: scannerSpdParams z ceskeho uctu posklada SPD parametry", () => {
  const params = scannerSpdParams({
    castka: -12100,
    popis: "Dodavatel sro",
    cislo: "FA-2026-042",
    data: {
      scanner: {
        bankAccount: "19-2000145399/0800",
        variableSymbol: "2026042",
        dueDate: "2026-12-24",
        currency: "CZK",
      },
    },
  });
  assert.equal(params.acc, "CZ6508000000192000145399");
  assert.equal(params.amount, 12100, "expense zaporna castka -> kladna pro QR");
  assert.equal(params.vs, "2026042");
  assert.equal(params.dt, "2026-12-24");
});

test("M4: scannerSpdParams IBAN primo projde, bez scanneru nebo uctu null", () => {
  const ibanParams = scannerSpdParams({
    castka: -100,
    data: { scanner: { bankAccount: "CZ65 0800 0000 1920 0014 5399" } },
  });
  assert.equal(ibanParams.acc, "CZ6508000000192000145399");
  assert.equal(scannerSpdParams({ castka: -100 }), null);
  assert.equal(scannerSpdParams({ castka: -100, data: { scanner: {} } }), null);
  assert.equal(scannerSpdParams({ castka: -100, data: { scanner: { bankAccount: "neplatny" } } }), null);
});

test("M4: scannerSpdParams VS fallback na cislo platby", () => {
  const params = scannerSpdParams({
    castka: -50,
    cislo: "2026042",
    data: { scanner: { bankAccount: "19-2000145399/0800" } },
  });
  assert.equal(params.vs, "2026042");
});
