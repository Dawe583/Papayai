/* Zkouška zdroje recenzí nasucho, bez sítě a bez klíče.

   Stojí zvlášť, ne v lovec/nasucho.js, jen dočasně: hlavní zkouška se
   zrovna přepisuje kvůli přechodu na Prime Agenta a dva souběžné zápisy
   do jednoho souboru se přepíšou. Až přechod dosedne, zavolá se tohle
   z nasucho.js jedním řádkem a soubor zmizí.

   Zkouší se to, co nezávisí na tvaru cizího rozhraní, tedy skoro všechno
   podstatné: třídění stížností, zámek na osobní údaje a skládání nálezu.
   Volání platformy se tu nezkouší, protože její tvar odpovědi zatím nikdo
   neviděl, viz komentář v recenze.js.

   Použití:  node lovec/zdroje/recenze-nasucho.js */

'use strict';

const R = require('./recenze');

let ok = 0;
let ne = 0;

function t(jmeno, skutecnost, ocekavani) {
  const a = JSON.stringify(skutecnost);
  const b = JSON.stringify(ocekavani);
  if (a === b) { ok += 1; console.log('  ano   ' + jmeno); return; }
  ne += 1;
  console.log('  NE    ' + jmeno + ', čekalo se ' + b + ', přišlo ' + a);
}

/* Dlouhá pomlčka se skládá z kódu. Napsaná jako znak by ležela v souboru
   Lovce a shodila by kontrolu, která je tam hledá. */
const POMLCKA = String.fromCharCode(0x2014);

console.log('\nTřídění stížností');
t('web bez diakritiky', R.kategorieTextu('Web nefunguje, nejde nacist.'), 'web');
t('web s diakritikou', R.kategorieTextu('Stránky nefungují už měsíc.'), 'web');
t('objednávání', R.kategorieTextu('Nejde se objednat online, museli jsme volat.'), 'objednavani');
t('dostupnost', R.kategorieTextu('Nedovoláte se, nikdo to nebere.'), 'dostupnost');
t('eshop', R.kategorieTextu('Platba neprošla a košík nefunguje.'), 'eshop');
t('obyčejná nadávka není stížnost na digitál',
  R.kategorieTextu('Jídlo bylo studené a obsluha nepříjemná.'), null);
t('prázdný text', R.kategorieTextu(''), null);

console.log('\nZámek na osobní údaje');
t('e-mail neprojde', R.copropadlo({ f: 'Pizza a@b.cz' }), ['e-mail']);
t('odkaz neprojde', R.copropadlo({ f: 'Pizza www.pizza.cz' }), ['odkaz']);
t('ostrá závorka neprojde', R.copropadlo({ f: 'Pizza <b>' }), ['ostrá závorka']);
t('pomlčka neprojde', R.copropadlo({ f: 'Pizza ' + POMLCKA + ' Plzeň' }), ['pomlčka']);
t('devítimístné číslo je telefon', R.copropadlo({ f: 'volejte 377 226 111' }), ['telefon']);
// Tohle je regrese. Vzor na telefon s nižším prahem považoval datum za
// číslo a každý nález kvůli tomu propadl, což vypadalo jako prázdný zdroj.
t('datum není telefon', R.copropadlo({ f: '2026-08-09' }), []);
t('směrovací číslo není telefon', R.copropadlo({ f: 'Plzeň 301 00' }), []);
t('čistý název projde', R.copropadlo({ f: 'Pizzerie U Salzmannu' }), []);

console.log('\nSkládání nálezu');
const firma = {
  nazev: 'Penzion Klid', hodnoceni: 3.4, recenzi: 22, mesto: 'Plzeň',
  recenze: ['Web nefunguje.', 'Nejde se objednat online.',
    'Stránky nejdou načíst.', 'Dobré jídlo, doporučuji.'],
};
const nalez = R.nalezZFirmy(firma, '2026-08-09');
t('vyhraje častější kategorie', nalez && nalez.kategorie, 'web');
t('spočítají se všechny stížnosti', nalez && nalez.stiznosti, 3);
t('text recenze se neuloží',
  nalez && JSON.stringify(nalez).indexOf('Web nefunguje') < 0, true);
t('pochvala se nepočítá jako stížnost',
  nalez && nalez.stiznosti < firma.recenze.length, true);
t('málo recenzí neprojde',
  R.nalezZFirmy({ nazev: 'X', recenzi: 2, recenze: ['Web nefunguje.'] }, '2026-08-09'), null);
t('firma bez stížnosti neprojde',
  R.nalezZFirmy({ nazev: 'X', recenzi: 50, recenze: ['Super.'] }, '2026-08-09'), null);
t('odkaz v názvu firmy nález zahodí',
  R.nalezZFirmy({ nazev: 'Pizza www.p.cz', recenzi: 9, recenze: ['Web nefunguje.'] },
    '2026-08-09'), null);

console.log('\nTvar cizí odpovědi');
t('pozná obálku results',
  R.normalizuj({ results: [{ name: 'A', rating: 4, reviews_count: 9 }] }).firmy.length, 1);
t('pozná holé pole',
  R.normalizuj([{ title: 'B', stars: 3, count: 7 }]).firmy[0].nazev, 'B');
t('neznámý tvar nevrátí nic', R.normalizuj({ neco: 1 }).firmy.length, 0);

console.log('\nBez klíče');
const bylKlic = process.env.NAIVE_API_KEY;
delete process.env.NAIVE_API_KEY;
R.seber({ dnes: '2026-08-09' }).then((v) => {
  t('bez klíče se zdroj přeskočí, ne spadne', v.polozky.length, 0);
  t('a řekne proč', typeof v.preskoceno, 'string');
  if (bylKlic) process.env.NAIVE_API_KEY = bylKlic;
  console.log(ne ? '\nNEPROŠLO ' + ne + ' z ' + (ok + ne) : '\nRecenze nasucho: prošlo všech ' + ok + '.');
  process.exit(ne ? 1 : 0);
});
