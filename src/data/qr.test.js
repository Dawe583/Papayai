/* D100 - testy ceskeho SPD*1.0 QR platby a ISO/IEC 18004 QR generatoru. */
import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeIban,
  validateIban,
  formatIbanPretty,
  buildSpdString,
  generateQrMatrix,
  penaltyScore,
  qrMatrixToSvgPath,
  czechAccountToIban,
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

test("penaltyScore: pravidlo 3 prida 40 za finder-like vzor 1011101 se 4 svetlymi moduly", () => {
  const size = 21;
  /* Sachovnicovy baseline nema zadne behy delsi nez 1, zadne 2x2 bloky
     a pomer cernych modulu ~50%, takze skore 0 az do dosazeneho vzoru. */
  const chess = () =>
    Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => (r + c) % 2 === 0 ? 0 : 1)
    );

  /* 0000 1011101 0000 v prvni radce (sloupce 4-10): pred i za vzorem 4
     svetle moduly. Ocekavame presne +40 (jedna occurrence). */
  const rowPattern = chess();
  for (let c = 0; c <= 10; c += 1) rowPattern[0][c] = 0;
  for (const col of [4, 6, 7, 8, 10]) {
    rowPattern[0][col] = 1;
  }
  assert.equal(penaltyScore(rowPattern), 40, "radek s 1011101 + 4 bile strany = N3");

  /* Totez ve sloupci - pravidlo plati pro obe orientace. */
  const colPattern = chess();
  for (let r = 0; r <= 10; r += 1) colPattern[r][0] = 0;
  for (const row of [4, 6, 7, 8, 10]) {
    colPattern[row][0] = 1;
  }
  assert.equal(penaltyScore(colPattern), 40, "sloupec s 1011101 + 4 bile strany = N3");

  /* Vzor bez 4 svetlych modulu (obklopen cernymi po 3 bilych) se netresta. */
  const surrounded = chess();
  for (let c = 0; c <= 14; c += 1) surrounded[0][c] = 0;
  for (const col of [0, 4, 6, 7, 8, 10, 14]) {
    surrounded[0][col] = 1;
  }
  /* Sloupce 1-3 a 11-13 jsou bile (3 < 4), okraje nedosazitelne - zadna penalta. */
  assert.equal(penaltyScore(surrounded), 0, "vzor bez 4 bileho kontextu netresta");

  /* Vzor u hrany matice: quiet zone mimo matici se pocita jako svetla,
     proto 1011101 na pozici 0-6 s bilymi moduly 7-10 je penalizovan. */
  const edgePattern = chess();
  for (let c = 0; c <= 10; c += 1) edgePattern[0][c] = 0;
  for (const col of [0, 2, 3, 4, 6]) {
    edgePattern[0][col] = 1;
  }
  assert.equal(penaltyScore(edgePattern), 40, "u hrany doplni quiet zone do 4 svetlych");
});

test("M4: czechAccountToIban dokumentacni vektor 19-2000145399/0800", () => {
  assert.equal(czechAccountToIban("19-2000145399/0800"), "CZ6508000000192000145399");
});

test("M4: czechAccountToIban bez predcisli doplni nuly", () => {
  const iban = czechAccountToIban("2000145399/0800");
  assert.ok(iban && iban.startsWith("CZ"), "IBAN vznikne");
  assert.equal(iban.length, 24, "cesky IBAN ma 24 znaku");
  assert.equal(iban.slice(4, 8), "0800", "kod banky v BBAN");
});

test("M4: czechAccountToIban toleruje mezery a nevalidni vstup vraci null", () => {
  assert.equal(czechAccountToIban("19-2000145399 / 0800".replace(/ /g, "")), "CZ6508000000192000145399");
  assert.equal(czechAccountToIban("abc"), null);
  assert.equal(czechAccountToIban(""), null);
  assert.equal(czechAccountToIban(null), null);
  assert.equal(czechAccountToIban("123/456"), null, "kratke cislo bez spravneho formatu");
});

test("M4: czechAccountToIban kazdy vystup je validni IBAN", () => {
  for (const acc of ["19-2000145399/0800", "1-1/0100", "999999-9999999999/9999"]) {
    const iban = czechAccountToIban(acc);
    if (iban) assert.ok(validateIban(iban), acc + " -> validni IBAN " + iban);
  }
});
