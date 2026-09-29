'use strict';
/* Cteni sluzebniho klice Supabase: lihunt/klic.js.
 *
 * PROC TENHLE TEST EXISTUJE
 *
 * Prechod z klicu `anon` a `service_role` na `sb_secret_` neni jen
 * zamena promenne. `sb_secret_` neni JWT, takze s sebou nese pravidla,
 * ktera se da porusit potichu a ktera by se v chodu projevila az
 * prvnim odmitnutym dotazem na Supabase:
 *
 *   - musi jit v hlavicce `apikey`, ne jako `Authorization: Bearer`
 *   - nesmi byt v obou hlavickach soucasne
 *   - slovnik v prostredi je JSON, ne hodnota
 *
 * A k tomu je tu stara cesta, ktera musi fungovat dnes, protoze
 * v repu jsou vyplnene jen legacy klice. Kdyby cteni klicu melo
 * prioritu spatne, prestal by fungovat bud lov, nebo jeho zaloha.
 *
 * Ciste, bez site a bez Deno: funkce si prostredi posila sama. */

const assert = require('node:assert/strict');
const { test } = require('node:test');
const k = require('./klic');

/* Takhle vypada obe strany prechodu. Hodnoty jsou vymyslene, jmenuji
   se tak, aby neslo byly s realnymi tvary bez jejich opakovani. */
const NOVY = 'sb_secret_testovaci_klic_0000000';
const JWT = 'eyJ' + 'A'.repeat(24) + '.' + 'B'.repeat(40) + '.' + 'C'.repeat(43);

test('novy klic se cte ze slovniku jako default', () => {
  const z = k.klic({ [k.SLOVNIK]: JSON.stringify({ default: NOVY }) });
  assert.equal(z.klic, NOVY);
  assert.equal(z.zpusob, k.SLOVNIK);
  assert.equal(z.jeStary, false);
});

test('stara cesta funguje, dokud jsou v repu jen legacy klice', () => {
  const z = k.klic({ SUPABASE_SERVICE_ROLE_KEY: JWT });
  assert.equal(z.klic, JWT);
  assert.equal(z.jeStary, true);
  assert.equal(z.zpusob, 'SUPABASE_SERVICE_ROLE_KEY');
  const lov = k.klic({ HUNT_SUPABASE_KLIC: JWT });
  assert.equal(lov.klic, JWT);
  assert.equal(lov.jeStary, true);
  assert.equal(lov.zpusob, 'HUNT_SUPABASE_KLIC');
});

test('novy klic ma prednost, aby prechod nemusel cistit starou vetev', () => {
  const z = k.klic({ [k.SLOVNIK]: JSON.stringify({ default: NOVY }), SUPABASE_SERVICE_ROLE_KEY: JWT });
  assert.equal(z.klic, NOVY);
  assert.equal(z.jeStary, false);
});

/* Novy klic jen v apikey, stary v obou. Rozdil je jediny, ktery
   rozhoduje o tom, jestli pozadavek projde. */
test('sb_secret nejde v Authorization, protoze to neni JWT', () => {
  const nova = k.hlavicky({ klic: NOVY, jeStary: false });
  assert.equal(nova.apikey, NOVY);
  assert.equal(Object.hasOwn(nova, 'Authorization'), false);
  const stara = k.hlavicky({ klic: JWT, jeStary: true });
  assert.equal(stara.Authorization, 'Bearer ' + JWT);
});

test('apikey a Authorization nikdy nejsou stejny retezec', () => {
  for (const jeStary of [true, false]) {
    const h = k.hlavicky({ klic: NOVY, jeStary });
    assert.notEqual(h.apikey, h.Authorization);
  }
});

test('bez klice jsou hlavicky bez hodnoty, ne s prazdnym klicem', () => {
  const h = k.hlavicky(k.klic({}));
  assert.equal(Object.hasOwn(h, 'apikey'), false);
  assert.equal(Object.hasOwn(h, 'Authorization'), false);
  assert.equal(h['Content-Type'], 'application/json');
});

/* Rozbity slovnik nesmi shodit lov, ale nesmi se ani promenit v tichy
   prazdny klic, ktery by vypadal jako kdyby ho nikdo nenastavil. */
test('rozbity slovnik spadne na starou cestu, ne na prazdno', () => {
  const rozbit = { [k.SLOVNIK]: 'to neni json' };
  assert.equal(k.klic(rozbit).klic, '');
  const sFallbackem = k.klic({ ...rozbit, SUPABASE_SERVICE_ROLE_KEY: JWT });
  assert.equal(sFallbackem.klic, JWT);
  assert.equal(sFallbackem.jeStary, true);
});

test('ve slovniku musi byt klic, ne jen nejaky retezec', () => {
  for (const spatna of [{ default: JWT }, { default: 'sb_publishable_x' },
    { default: 42 }, { jine: NOVY }, { default: '' }, [NOVY], null, '"text"']) {
    assert.equal(k.klic({ [k.SLOVNIK]: JSON.stringify(spatna) }).klic, '',
      'slovnik ' + JSON.stringify(spatna) + ' nesmi projit jako klic');
  }
});

test('prazdne a bile hodnoty nejsou klic', () => {
  assert.equal(k.klic({ SUPABASE_SERVICE_ROLE_KEY: '   ' }).klic, '');
  assert.equal(k.klic({ [k.SLOVNIK]: '' }).klic, '');
  assert.equal(k.klic({}).klic, '');
  assert.equal(k.klic(undefined).klic, '');
});

/* Klic nesmi odejit do hlasky, ani kdyz je chyba. */
test('chybova hlaska jmenuje promenne, ne hodnotu', () => {
  const h = k.chyba('databaze');
  assert.match(h, /^databaze: chybi sluzebni klic/);
  assert.equal(h.includes(NOVY), false);
  assert.equal(h.includes(JWT), false);
  assert.ok(h.includes(k.SLOVNIK));
  for (const jmeno of k.STARE) assert.ok(h.includes(jmeno), 'hlaska nejmenuje ' + jmeno);
});

/* Rozhodne se podle tvaru hodnoty, ne podle jmena promenne. Kdyby to byla
   jedna a tataz vec, stacilo by do SUPABASE_SERVICE_ROLE_KEY vlozit
   sb_secret_ a vsechny tri klienty by posilaly klic jako Bearer, ktery
   server odmitne. */
test('hlavicka se voli podle tvaru klice, ne podle jmena promenne', () => {
  const vNovemJmenne = k.klic({ SUPABASE_SERVICE_ROLE_KEY: NOVY });
  assert.equal(vNovemJmenne.jeStary, false, 'sb_secret_ ve stare promenne musi jet jen v apikey');
  assert.equal(Object.hasOwn(k.hlavicky(vNovemJmenne), 'Authorization'), false);
  const JWTVeStarJmenne = k.klic({ HUNT_SUPABASE_KLIC: JWT });
  assert.equal(JWTVeStarJmenne.jeStary, true);
  assert.equal(k.hlavicky(JWTVeStarJmenne).Authorization, 'Bearer ' + JWT);
});

test('fixture hodnota, ktera neni ani jeden tvar, se posle jako JWT', () => {
  const divna = k.klic({ SUPABASE_SERVICE_ROLE_KEY: 'jen-nahodny-retezec' });
  assert.equal(divna.klic, 'jen-nahodny-retezec', 'crena nesmi zahodit klic, o kterem nic nevime');
  assert.equal(divna.jeStary, true);
});

test('klic.js neobsahuje zadnou hodnotu klice', () => {
  const zdroj = require('node:fs').readFileSync(require.resolve('./klic'), 'utf8');
  const zKodu = zdroj.match(/sb_secret_[A-Za-z0-9_-]+/g) || [];
  for (const v of zKodu) assert.equal(v, 'sb_secret_', 'v kodu je konkretni klic: ' + v);
  assert.equal(/eyJ[A-Za-z0-9_-]{10,}/.test(zdroj), false, 'v kodu je JWT literal');
});
