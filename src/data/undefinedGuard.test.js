/* Regression guard: undefined identifier crashe nalezene statickou analyzou
   (vlna 24). Kazdy test zachycuje konkretni podminku, ktera by za provozu
   hodila ReferenceError/TypeError. */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("Tasks.jsx importuje deadlineFields (tax calendar sync)", () => {
  const src = readFileSync(new URL("../views/Tasks.jsx", import.meta.url), "utf8");
  assert.ok(/import\s*{[^}]*\bdeadlineFields\b[^}]*}\s*from\s*["']\.\.\/data\/records["']/s.test(src),
    "deadlineFields musi byt v importu z ../data/records - jinak tax sync button crashuje");
});

test("AttachmentTray.jsx importuje extractAmountFromFilename", () => {
  const src = readFileSync(new URL("../components/AttachmentTray.jsx", import.meta.url), "utf8");
  assert.ok(/import\s*{[^}]*\bextractAmountFromFilename\b[^}]*}\s*from\s*["']\.\.\/data\/finance(\.js)?["']/s.test(src),
    "extractAmountFromFilename je z finance.js - bez importu upload prilohy crashuje");
});

test("PaymentForm neodkazuje na neexistujici payments mimo scope", () => {
  const src = readFileSync(new URL("../components/PaymentForm.jsx", import.meta.url), "utf8");
  const sigMatch = src.match(/function PaymentForm\(\{([^}]*)\}/);
  assert.ok(sigMatch, "PaymentForm destructure signature nalezena");
  const props = sigMatch[1];
  assert.ok(/\bpayments\b/.test(props),
    "payments musi byt destructure prop - suggestCategory ho pouziva v navrzenaKategorie");
});

test("Cash.jsx predava payments prop do PaymentForm", () => {
  const src = readFileSync(new URL("../views/Cash.jsx", import.meta.url), "utf8");
  assert.ok(/<PaymentForm[\s\S]*?payments=\{/.test(src),
    "PaymentForm v Cash.jsx musi dostat payments prop");
});

test("store.js importuje cleanupOrphanAttachments z vault", () => {
  const src = readFileSync(new URL("./store.js", import.meta.url), "utf8");
  assert.ok(/import\s*{[^}]*\bcleanupOrphanAttachments\b[^}]*}\s*from\s*["']\.\/vault["']/s.test(src) ||
            /import\s*{[^}]*\bcleanupOrphanAttachments\b[^}]*}\s*from\s*["']\.\/vault\.js["']/s.test(src),
    "cleanupOrphanAttachments je z vault.js - bez importu vault sweep vyhodi unhandled rejection");
});

test("Trends.jsx vzdy ukonci loading po allSettled (regression vlna 24)", () => {
  const src = readFileSync(new URL("../views/Trends.jsx", import.meta.url), "utf8");
  const thenBlock = src.match(/allSettled\(\[[^\]]+\]\)\.then\(\s*\(vysledky\)\s*=>\s*\{([\s\S]*?)\}\s*\)/);
  assert.ok(thenBlock, "then blok nalezen");
  assert.ok(/setLoading\(false\)/.test(thenBlock[1]),
    "setLoading(false) musi byt uvnitr then - jinak sekcni skeletony nikdy nezmizi");
});
