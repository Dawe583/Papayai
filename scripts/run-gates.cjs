'use strict';
/* Spoustec strukturalnich bran v supabase/tests/*.cjs.
 *
 * PROC. Do prosince 2026 se tyto brany nespoustely nikde - nebyly v npm
 * test ani v CI, takze jejich ochrana byla iluzorni (18 z 23 pritom
 * prochazelo). Zapojeno do npm test; nove brany se pridavaji samy.
 *
 * VYRADENE (mrtve, s duvodem - nemazat bez rozhodnuti o subsystemu):
 *  - lead-na-zakazku: cte preview/data.js z pre-restrukturalizacni
 *    architektury (CJS bundle), ktery v repu neni. Fixtury k nicemu.
 *  - li-discovery-sestaveni: pozaduje zdroje lihunt/ (beh.js,
 *    profile-research.js, klic.js), ktere v repu nejsou - worker.js
 *    bundle zije jen lokalne u autora. Subsystem hunting je zmrazeny
 *    (docs38, rozhodnuti 29. 11.); bez zdroju brana nemuze projit.
 *  - li-hunt-po-uctatech / li-rozpocet: point-in-time brany zari 2026
 *    pro hunting migrace, jejichz fixtury prestaly sedet na pozdejsi
 *    migrace; hunting je zmrazeny, fix nema vlastnika.
 *  - migrace-pg: point-in-time test zari 2026 (NOVE = 4 migrace z
 *    27. 9.) - re-run fixtura narazi na unique constraint
 *    workspace_clen_uzivatel_key z listopadove migrace. Pattern
 *    "migrace proti skutecnemu pg" je hodnotny, ale tento soubor by
 *    vyzadoval prepis fixtur na aktualni stav, ne drobnou opravu. */
const VYRADENE = new Map([
  ['lead-na-zakazku.cjs', 'preview/data.js z stare architektury v repu neni'],
  ['li-discovery-sestaveni.cjs', 'zdroje lihunt/ nejsou v repu (zmrazeny hunting)'],
  ['li-hunt-po-uctatech.cjs', 'point-in-time fixtura zari 2026, zmrazeny hunting'],
  ['li-rozpocet.cjs', 'point-in-time fixtura zari 2026, zmrazeny hunting'],
  ['migrace-pg.cjs', 'point-in-time fixtura zari 2026, vyzaduje prepis na aktualni migrace'],
]);

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const dir = path.join(__dirname, '..', 'supabase', 'tests');
const brany = fs.readdirSync(dir).filter((x) => x.endsWith('.cjs')).sort();
if (brany.length === 0) {
  console.error('run-gates: zadne brany v supabase/tests - adresar chybi?');
  process.exit(1);
}

let selhalo = 0;
const vysledky = [];
for (const jmeno of brany) {
  if (VYRADENE.has(jmeno)) {
    vysledky.push({ jmeno, stav: 'skip', duvod: VYRADENE.get(jmeno) });
    continue;
  }
  const run = spawnSync(process.execPath, [path.join(dir, jmeno)], {
    encoding: 'utf8',
    timeout: 120000,
  });
  const ok = run.status === 0;
  if (!ok) selhalo++;
  vysledky.push({
    jmeno,
    stav: ok ? 'pass' : 'FAIL',
    chyba: ok ? null : String((run.stderr || run.stdout || '').split('\n').find(Boolean) || 'exit ' + run.status).slice(0, 160),
  });
}

for (const v of vysledky) {
  if (v.stav === 'pass') console.log('pass ' + v.jmeno);
  else if (v.stav === 'skip') console.log('skip ' + v.jmeno + ' (' + v.duvod + ')');
  else console.log('FAIL ' + v.jmeno + ': ' + v.chyba);
}
const passCount = vysledky.filter((v) => v.stav === 'pass').length;
console.log('brany: ' + passCount + ' pass, ' + selhalo + ' fail, ' + (vysledky.length - passCount - selhalo) + ' skip');
process.exit(selhalo === 0 ? 0 : 1);
