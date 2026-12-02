/* Testy pro czBusinessIds: ICO mod 11, DIC formaty, CZ IBAN mod 97.
   Kontrolni udaje se v testu generuji ze stejneho algoritmu, aby nevznikl
   prepisovany nesmysl - plus jedno zname realne ICO (Skoda Auto 00177041). */
import test from "node:test";
import assert from "node:assert/strict";
import { validateIco, validateDic, validateIbanCz } from "./czBusinessIds.js";

/* Pomocnik: dopocita kontrolni cislici ICO pro prvnich 7 cifer. */
function icoCheckDigit(first7) {
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += Number(first7[i]) * (8 - i);
  const r = sum % 11;
  if (r === 0) return 1;
  if (r === 1) return 0;
  return 11 - r;
}

test("validateIco: zname realne ICO 25596641 a 00177041 prochazi", () => {
  assert.equal(validateIco("25596641").valid, true);
  assert.equal(validateIco("00177041").valid, true);
});

test("validateIco: generovane ICO s checksumem prochazi, zmenena cislice ne", () => {
  const base = "1234567";
  const ico = base + String(icoCheckDigit(base));
  const res = validateIco(ico);
  assert.equal(res.valid, true);
  assert.equal(res.normalized, ico);
  const posledni = Number(ico[7]);
  const spatne = ico.slice(0, 7) + String((posledni + 1) % 10);
  assert.equal(validateIco(spatne).valid, false);
});

test("validateIco: toleruje mezery a trim, odmiva spatnou delku a znaky", () => {
  const base = "1234567";
  const ico = base + String(icoCheckDigit(base));
  const sMezerami = "  " + ico.slice(0, 4) + " " + ico.slice(4) + " ";
  const res = validateIco(sMezerami);
  assert.equal(res.valid, true);
  assert.equal(res.normalized, ico);
  assert.equal(validateIco("123").valid, false);
  assert.equal(validateIco("abcdefgh").valid, false);
  assert.equal(validateIco("").valid, false);
});

test("validateDic: CZ + platne ICO prochazi, CZ + neplatne ICO ne", () => {
  assert.equal(validateDic("CZ25596641").valid, true);
  assert.equal(validateDic("cz25596641").valid, true);
  assert.equal(validateDic("CZ25596642").valid, false);
  assert.equal(validateDic("").valid, false);
  assert.equal(validateDic("CZ123").valid, false);
});

test("validateDic: 9/10mistne FO format s vahovanym souctem, mezery tolerovane", () => {
  /* 9mistne: vahy 2..8 na cifry 1-7, osma se preskoci, devata = soucet mod 11.
     Zde je devata cifra primo soucet, takze platne jen pro soucet 0-9. */
  const digits9 = [7, 1, 0, 4, 3, 2, 4];
  const weights9 = [2, 3, 4, 5, 6, 7, 8];
  const sum9 = digits9.reduce((acc, d, i) => acc + d * weights9[i], 0);
  assert.ok(sum9 % 11 < 10, "testovaci data musi mit zbytek 0-9");
  const dic9 = "CZ" + digits9.join("") + "0" + String(sum9 % 11);
  const res9 = validateDic(dic9);
  assert.equal(res9.valid, true);
  assert.equal(res9.normalized, dic9);
  /* mezery a lowercase tolerovane */
  const sMezerami = " cz " + dic9.slice(2, 5) + " " + dic9.slice(5);
  assert.equal(validateDic(sMezerami).valid, true);
  /* spatna kontrolni cislice */
  const spatne9 = dic9.slice(0, -1) + String((sum9 % 11 + 1) % 10);
  assert.equal(validateDic(spatne9).valid, false);
  /* 10mistne: vahy 2..8 na 1-7, 9 na osmou, devata se preskoci,
     desata = soucet mod 11 */
  const digits10 = [1, 2, 0, 3, 4, 5, 6];
  const sum10 = digits10.reduce((acc, d, i) => acc + d * weights9[i], 0) + 7 * 9;
  assert.ok(sum10 % 11 < 10, "testovaci data musi mit zbytek 0-9");
  const dic10 = "CZ" + digits10.join("") + "7" + "0" + String(sum10 % 11);
  assert.equal(validateDic(dic10).valid, true);
});

test("validateIbanCz: znamy platny IBAN prochazi, mod 97 chyba ne", () => {
  assert.equal(validateIbanCz("CZ6508000000192000145399").valid, true);
  /* bezny formatovany zapis s mezerami po 4 znacich */
  assert.equal(validateIbanCz("CZ65 0800 0000 1920 0014 5399").valid, true);
  assert.equal(validateIbanCz("CZ6508000000192000145398").valid, false);
  assert.equal(validateIbanCz("CZ123").valid, false);
  assert.equal(validateIbanCz("DE6508000000192000145399").valid, false);
  assert.equal(validateIbanCz("").valid, false);
  const res = validateIbanCz("cz65 0800 0000 1920 0014 5399");
  assert.equal(res.normalized, "CZ6508000000192000145399");
});
