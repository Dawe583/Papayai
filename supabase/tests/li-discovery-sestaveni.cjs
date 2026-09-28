'use strict';
/* Edge Function musi byt sestavitelna z cisteho klonu.
 *
 * PROBLEM. `supabase/functions/li-discovery/worker.js` je gitignorovany
 * a generuje ho `build.mjs` pres esbuild. `index.ts` ho importuje na
 * druhem radku. Z klonu, kde build nebezel, je tedy Edge Function
 * nenasaditelna a napadne to az pri nasazeni, ne pri testu.
 *
 * CO TA BRANA DELA. Vyhodi vygenerovany soubor, coz je presne stav
 * cisteho klonu, pusti build a overi, ze se soubor zase vytvoril a ze
 * `index.ts` na nej ukazuje import, ktery ted existuje. Kdyz build
 * spadne, brana padne a v adresari zustane stav cisteho klonu, tedy
 * uprimny, ne schovany.
 *
 * CO NE OVERUJE. Neznasazuje, nepripojuje se k Supabase a neresi, jestli
 * je nasazena spravna verze. To je prace vlastnika, ktery ji pusti.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ADRESAR = path.resolve(__dirname, '..', 'functions', 'li-discovery');
const WORKER = path.join(ADRESAR, 'worker.js');
const INDEX = path.join(ADRESAR, 'index.ts');
const BUILD = path.join(ADRESAR, 'build.mjs');

assert.ok(fs.existsSync(INDEX), 'index.ts chybi, neni co stavet');
assert.ok(fs.existsSync(BUILD), 'build.mjs chybi, worker.js se nema cim vygenerovat');

// Index musi opravdu importovat worker.js. Kdyby import zmizel, brana by
// buildovala zbytecne a chybny worker.js by nikdo nevidel.
const indexText = fs.readFileSync(INDEX, 'utf8');
const importuje = /from\s+['"]\.\/worker\.js['"]/.test(indexText);
assert.ok(importuje, 'index.ts neimportuje ./worker.js; pak je build krok zbytecny a jina chyba');

// 1. Stav cisteho klonu.
if (fs.existsSync(WORKER)) fs.unlinkSync(WORKER);
assert.ok(!fs.existsSync(WORKER), 'worker.js se nepodarilo zahodit, simulace klonu neni cista');

// 2. Build musi vytvorit znovu.
const build = spawnSync(process.execPath, [BUILD], {
  cwd: ADRESAR, encoding: 'utf8', timeout: 300000, shell: false,
});
const vystup = (build.stdout || '') + (build.error ? '\n' + build.error.message : '');
assert.equal(build.status, 0,
  'build.mjs spadl, takze z cisteho klonu neni Edge Function sestavitelná.\n' + vystup);

// 3. Vysledek musi existovat a nebyt prazdny.
assert.ok(fs.existsSync(WORKER), 'build dobehl s kodem 0, ale worker.js nevytvoril');
const velikost = fs.statSync(WORKER).size;
assert.ok(velikost > 1024, 'worker.js ma jen ' + velikost + ' bajtu; esbuild nic nesbalil');

// 4. build.mjs pred svuj vystup prepise hlavicku, aby Deno nemohl
// lezt do korene. Bez te hlavicky by to byl CommonJS v ESM souboru.
const workerText = fs.readFileSync(WORKER, 'utf8');
assert.ok(workerText.startsWith('import { createRequire }'),
  'worker.js nema hlavicku createRequire, ktera build.mjs pridava');

// 5. To, co index.ts importuje, musi v tomhle souboru opravdu být.
assert.ok(workerText.includes('proved') || workerText.includes('researchPerson'),
  'worker.js neobsahuje ani proved, ani researchPerson, ktere index.ts importuje');

// 6. Gitignor je v pořádku jen když je worker.js opravdu vygenerovaný
// a zároveň nepřehlížený. Kdyby přestal být ignorovaný, začal by se
// dostávat do commitů a build by přestal být jediným zdrojem pravdy.
let ignorovan = false;
try {
  const check = spawnSync('git', ['-C', path.resolve(__dirname, '..', '..'), 'check-ignore', '-q',
    'supabase/functions/li-discovery/worker.js'], { shell: false });
  ignorovan = check.status === 0;
} catch (e) { /* git neni, preskoci */ }
assert.ok(ignorovan,
  'worker.js uz neni gitignorovany; bud je zbytecny v repu, nebo prestal byt generovany');

console.log('Edge sestaveni: z cisteho klonu jde worker.js postavit, index.ts na nej ukazuje a git ho ignoruje.');
