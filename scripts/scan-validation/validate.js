/* Validacni harness pro AI receipt scanning. Projde korpus v corpus/,
   necha kazdou uctenku vytezit bud production edge funkci (live rezim)
   nebo mockem (offline rezim) a porovna vysledek s ground truth JSON
   per-field: merchant (fuzzy), amount/vatAmount (exact), vatRate, date,
   currency.

   Offline rezim overuje samotny harness pred deployem: nacitani korpusu,
   base64 pipeline, tolerantni parseExtraction z scan-core.mjs (stejny kod
   jako bezici edge funkce), porovnavaci logiku a report. Mock simuluje
   surovou odpoved modelu jako text, takze prochazi i brace-scan parsovani.

   Live rezim potrebuje env:
     SCAN_USER_JWT      - access token prihlaseneho uzivatele (povinne)
     SCAN_SUPABASE_URL  - default: produkcni projekt Papayai
     SCAN_ANON_KEY      - default: publishable klic z client.js

   Pouziti:
     node validate.js --offline            # harness self-test, zadna sit
     node validate.js                      # live proti production edge fn
     node validate.js --only albert,orlen  # subset korpusu
     node validate.js --strict             # exit 1 pri accuracy < 80%
     node validate.js --json report.json   # strojovy report */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseExtraction } from '../../supabase/functions/receipt-scan/scan-core.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const corpusDir = join(here, 'corpus');

const DEFAULT_SUPABASE_URL = 'https://joibquoxyefqvhfiywem.supabase.co';
const DEFAULT_ANON_KEY = 'sb_publishable_2SiG6ENpSljxxxaOmVj1Iw_y17deAtr';

const args = process.argv.slice(2);
const OFFLINE = args.includes('--offline');
const STRICT = args.includes('--strict');
const onlyIdx = args.indexOf('--only');
const ONLY = onlyIdx >= 0 ? args[onlyIdx + 1].split(',').map((s) => s.trim()) : null;
const jsonIdx = args.indexOf('--json');
const JSON_OUT = jsonIdx >= 0 ? args[jsonIdx + 1] : null;

/* ---------- nacteni korpusu ---------- */

function loadCorpus() {
  const files = readdirSync(corpusDir).filter((f) => f.endsWith('.json')).sort();
  return files
    .map((f) => {
      const truth = JSON.parse(readFileSync(join(corpusDir, f), 'utf8'));
      const pngPath = join(corpusDir, truth.file);
      return {
        id: truth.file.replace(/\.png$/, ''),
        truth,
        pngPath,
        base64: readFileSync(pngPath).toString('base64'),
      };
    })
    .filter((r) => !ONLY || ONLY.some((o) => r.id.includes(o)));
}

/* ---------- extraction zdroje ---------- */

/* Mock: simuluje surovou textovou odpoved vision modelu. JSON projde
   stejnym parseExtraction jako v produkci - overi se cela pipeline
   krome samotneho LLM. */
async function extractOffline(receipt) {
  const modelOutput = JSON.stringify({
    merchant: receipt.truth.expected.merchant,
    date: receipt.truth.expected.date,
    amount: receipt.truth.expected.amount,
    currency: receipt.truth.expected.currency,
    vatRate: receipt.truth.expected.vatRate,
    vatAmount: receipt.truth.expected.vatAmount,
    confidence: 'high',
  });
  return { extraction: parseExtraction(modelOutput), source: 'offline-mock' };
}

async function extractLive(receipt, config) {
  const res = await fetch(config.url + '/functions/v1/receipt-scan', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + config.jwt,
      apikey: config.anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ image: receipt.base64, mimeType: 'image/png' }),
    signal: AbortSignal.timeout(40000),
  });
  let body = null;
  try {
    body = await res.json();
  } catch {
    return { error: `http ${res.status}, non-json response`, source: 'live' };
  }
  if (!body || body.ok !== true) {
    const code = body && typeof body.error === 'string' ? body.error : 'unknown';
    const msg = body && typeof body.message === 'string' ? body.message : '';
    return { error: `${code}: ${msg}`.trim(), source: 'live' };
  }
  return { extraction: body.extraction, source: 'live' };
}

/* ---------- per-field porovnani ---------- */

function stripDiacritics(s) {
  return s.normalize('NFD').replace(/\p{M}/gu, '');
}

function normMerchant(s) {
  return stripDiacritics(String(s).toLowerCase())
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/* Fuzzy merchant match: normalizovana rovnost, contains, nebo token
   overlap >= 0.6. Vraci {pass, similarity}. */
function merchantMatch(expected, actual) {
  if (actual == null || actual === '') return { pass: expected == null, similarity: 0 };
  if (expected == null) return { pass: actual == null, similarity: 0 };
  const e = normMerchant(expected);
  const a = normMerchant(actual);
  if (e === a) return { pass: true, similarity: 1 };
  if (e.includes(a) || a.includes(e)) {
    return { pass: true, similarity: Math.min(e.length, a.length) / Math.max(e.length, a.length) };
  }
  const et = new Set(e.split(' ').filter(Boolean));
  const at = new Set(a.split(' ').filter(Boolean));
  const inter = [...et].filter((t) => at.has(t)).length;
  const similarity = inter / Math.max(et.size, at.size);
  return { pass: similarity >= 0.6, similarity: round2(similarity) };
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function numMatch(expected, actual) {
  if (expected == null && actual == null) return { pass: true };
  if (expected == null || actual == null) return { pass: false };
  return { pass: Math.abs(expected - actual) <= 0.011 };
}

function exactMatch(expected, actual) {
  if (expected == null && actual == null) return { pass: true };
  return { pass: expected === actual };
}

const FIELDS = [
  { key: 'merchant', compare: merchantMatch },
  { key: 'amount', compare: numMatch },
  { key: 'currency', compare: exactMatch },
  { key: 'vatRate', compare: exactMatch },
  { key: 'vatAmount', compare: numMatch },
  { key: 'date', compare: exactMatch },
];

function evaluate(expected, extraction) {
  const result = {};
  for (const f of FIELDS) {
    const cmp = f.compare(expected[f.key], extraction ? extraction[f.key] : null);
    result[f.key] = {
      expected: expected[f.key],
      actual: extraction ? extraction[f.key] : undefined,
      pass: cmp.pass,
      ...(cmp.similarity != null ? { similarity: cmp.similarity } : {}),
    };
  }
  return result;
}

/* ---------- report ---------- */

function fmtVal(v) {
  return v === undefined ? '(no extraction)' : v === null ? 'null' : JSON.stringify(v);
}

/* Self-test porovnavaci logiky - offline rezim by bez nej mohl projit
   i s rozbitou evaluaci (mock vraci ground truth verbatim, takze trivialne
   zelene nic nedokazuje). Overi, ze harness umi poznat chybu. */
function selfTest() {
  const checks = [
    ['amount mismatch detected', !numMatch(455.0, 454.0).pass],
    ['amount exact pass', numMatch(455.0, 455.0).pass],
    ['amount null-vs-value detected', !numMatch(null, 455.0).pass],
    ['amount null-vs-null pass', numMatch(null, null).pass],
    ['vatRate mismatch detected', !exactMatch(21, 12).pass],
    ['date mismatch detected', !exactMatch('2026-11-28', '2026-11-27').pass],
    ['merchant diacritics-insensitive', merchantMatch('Kavarna U Stepana', 'KAVÁRNA U ŠTĚPÁNA').pass],
    ['merchant substring pass', merchantMatch('Albert Ceska republika, s.r.o.', 'ALBERT').pass],
    ['merchant wrong detected', !merchantMatch('Albert', 'Orlen benzina').pass],
  ];
  const failed = checks.filter(([, ok]) => !ok);
  for (const [name, ok] of checks) {
    if (!ok) console.error('  selftest FAIL: ' + name);
  }
  if (failed.length > 0) {
    console.error(`selftest: ${failed.length}/${checks.length} kontrol selhalo - harness je rozbitny`);
    process.exit(2);
  }
}

async function main() {
  if (OFFLINE) selfTest();
  const corpus = loadCorpus();
  if (corpus.length === 0) {
    console.error('korpus je prazdny - spust nejdriv generate-corpus.js');
    process.exit(2);
  }

  let config = null;
  if (!OFFLINE) {
    const jwt = process.env.SCAN_USER_JWT;
    if (!jwt) {
      console.error(
        'SCAN_USER_JWT chybi - live rezim potrebuje user JWT prihlaseneho uzivatele.\n' +
          'Postup v scripts/scan-validation/README.md, nebo pouzij --offline.',
      );
      process.exit(2);
    }
    config = {
      jwt,
      url: (process.env.SCAN_SUPABASE_URL || DEFAULT_SUPABASE_URL).replace(/\/+$/, ''),
      anonKey: process.env.SCAN_ANON_KEY || DEFAULT_ANON_KEY,
    };
  }

  console.log(
    `\nreceipt-scan validation — ${OFFLINE ? 'OFFLINE (mock, harness self-test)' : 'LIVE proti ' + config.url}` +
      ` — ${corpus.length} uctenek\n`,
  );

  const report = [];
  const fieldTotals = Object.fromEntries(FIELDS.map((f) => [f.key, { pass: 0, total: 0 }]));
  let scanErrors = 0;

  for (const receipt of corpus) {
    const outcome = OFFLINE ? await extractOffline(receipt) : await extractLive(receipt, config);
    if (!OFFLINE) await new Promise((r) => setTimeout(r, 1000));

    if (outcome.error) {
      scanErrors++;
      console.log(`✗ ${receipt.id}: SCAN ERROR — ${outcome.error}`);
      report.push({ id: receipt.id, error: outcome.error });
      for (const f of FIELDS) fieldTotals[f.key].total++;
      continue;
    }

    const evaluation = evaluate(receipt.truth.expected, outcome.extraction);
    const line = FIELDS.map((f) => {
      const r = evaluation[f.key];
      fieldTotals[f.key].total++;
      if (r.pass) fieldTotals[f.key].pass++;
      return `${r.pass ? '✓' : '✗'}${f.key}`;
    }).join(' ');
    console.log(`${line === FIELDS.map((f) => '✓' + f.key).join(' ') ? '✓' : '✗'} ${receipt.id}: ${line}`);
    for (const f of FIELDS) {
      const r = evaluation[f.key];
      if (!r.pass) {
        console.log(`    ${f.key}: expected ${fmtVal(r.expected)}, got ${fmtVal(r.actual)}`);
      }
    }
    report.push({ id: receipt.id, evaluation, confidence: outcome.extraction?.confidence ?? null });
  }

  console.log('\n— per-field accuracy —');
  let worstRatio = 1;
  for (const f of FIELDS) {
    const t = fieldTotals[f.key];
    const ratio = t.total > 0 ? t.pass / t.total : 0;
    worstRatio = Math.min(worstRatio, ratio);
    console.log(`  ${f.key.padEnd(10)} ${t.pass}/${t.total}  (${Math.round(ratio * 100)}%)`);
  }
  const allClean = scanErrors === 0;
  console.log(
    `\n${allClean ? 'harness OK' : scanErrors + ' scan errors'} — worst field accuracy ${Math.round(worstRatio * 100)}%` +
      (OFFLINE ? ' (offline: 100% = harness plumbing funguje, LLM zatim netestovan)' : ''),
  );

  const machineReport = {
    mode: OFFLINE ? 'offline' : 'live',
    at: new Date().toISOString(),
    receipts: report,
    fieldTotals,
    worstAccuracy: worstRatio,
    scanErrors,
  };
  if (JSON_OUT) {
    writeFileSync(JSON_OUT, JSON.stringify(machineReport, null, 2) + '\n');
    console.log('report written:', JSON_OUT);
  }

  if (scanErrors > 0) process.exit(1);
  if (STRICT && worstRatio < 0.8) process.exit(1);
}

main().catch((e) => {
  console.error('validate.js failed:', e.message);
  process.exit(2);
});
