/* D100 - testy ceskeho SPD*1.0 QR platby a ISO/IEC 18004 QR generatoru. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeIban,
  validateIban,
  formatIbanPretty,
  buildSpdString,
  generateQrMatrix,
  qrMatrixToSvgPath,
} from "./qr.js";

test("validateIban: overi cesky IBAN s mezerami i bez mezer a odmitne neplatny", () => {
  assert.equal(normalizeIban("cz65 0800 0000 1920 0014 5399"), "CZ6508000000192000145399");
  assert.equal(validateIban("CZ65 0800 0000 1920 0014 5399"), true);
  assert.equal(validateIban("CZ64 0800 0000 1920 0014 5399"), false);
  assert.equal(validateIban("INVALID"), false);
  assert.equal(formatIbanPretty("CZ6508000000192000145399"), "CZ65 0800 0000 1920 0014 5399");
});

test("buildSpdString: formatuje SPD*1.0 s 2 desetinami, bez diakritiky a hvezdicek", () => {
  const spd = buildSpdString({
    acc: "cz65 0800 0000 1920 0014 5399",
    amount: 12500.5,
    currency: "czk",
    vs: "2026-001",
    msg: "Faktura c. 1 * Prilis zlutoucky kun",
    dt: "2026-11-19",
  });
  assert.equal(
    spd,
    "SPD*1.0*ACC:CZ6508000000192000145399*AM:12500.50*CC:CZK*X-VS:2026001*MSG:Faktura c. 1 Prilis zlutoucky kun*DT:20261119"
  );
});

test("buildSpdString: odmitne neplatny IBAN nebo nulovou/zapornou castku", () => {
  assert.throws(() => buildSpdString({ acc: "CZ00123", amount: 100 }), /IBAN/i);
  assert.throws(() => buildSpdString({ acc: "CZ6508000000192000145399", amount: 0 }), /amount/i);
  assert.throws(() => buildSpdString({ acc: "CZ6508000000192000145399", amount: -50 }), /amount/i);
});

test("generateQrMatrix: vytvari platnou deterministickou matici se 3 finder patterny a timing pasem", () => {
  const spd = buildSpdString({
    acc: "CZ6508000000192000145399",
    amount: 1500,
    vs: "2026001",
    msg: "Invoice 2026001",
    dt: "2026-11-30",
  });
  const m1 = generateQrMatrix(spd);
  const m2 = generateQrMatrix(spd);
  assert.deepEqual(m1, m2);

  const n = m1.length;
  assert.equal((n - 17) % 4, 0);
  assert.ok(n >= 29);

  /* Overeni 7x7 finder patternu v hornim levem rohu */
  for (let i = 0; i < 7; i += 1) {
    assert.equal(m1[0][i], 1);
    assert.equal(m1[6][i], 1);
    assert.equal(m1[i][0], 1);
    assert.equal(m1[i][6], 1);
  }
  /* Stredovy 3x3 blok v top-right a bottom-left finderu */
  assert.equal(m1[3][n - 4], 1);
  assert.equal(m1[n - 4][3], 1);
  /* Dark module na (n - 8, 8) */
  assert.equal(m1[n - 8][8], 1);
  /* Timing pattern */
  assert.equal(m1[6][8], 1);
  assert.equal(m1[6][9], 0);

  const svg = qrMatrixToSvgPath(m1, 4);
  assert.equal(svg.size, n + 8);
  assert.equal(svg.viewBox, `0 0 ${n + 8} ${n + 8}`);
  assert.ok(svg.path.startsWith("M"));
});

test("generateQrMatrix: zvlada i delsi payload nad verzi 7 s version info bloky", () => {
  const longText = "SPD*1.0*ACC:CZ6508000000192000145399*AM:987654.32*CC:CZK*X-VS:2026123456*MSG:" +
    "Delsi popis zakazky pro testovani verze sedm a vyssi matice QR kodu";
  const m = generateQrMatrix(longText);
  assert.ok(m.length >= 45);
});
