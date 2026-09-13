/* Lov hledani, zkouska nasucho.
 *
 * Projede cely retez bez site a bez tajemstvi: parsovani vsech tri
 * portalu nad ulozenymi strankami, prevody (data, mzdy), skore,
 * vyrazeni, skladani davky, overeni a odmitnuti spatnych davek.
 *
 * Pouziti:  node lihunt/nasucho.js
 *
 * BEZ SITE, BEZ TOKENU, JEN CHECKOUT. Vzor je tym/nasucho.js. */

'use strict';

const fs = require('fs');
const path = require('path');
const sber = require('./sber');
const { over } = require('./overit');

let hotovo = 0;
let spatne = 0;

function kontrola(jmeno, plati) {
  hotovo++;
  if (!plati) {
    spatne++;
    console.log('NASUCHO nesedi: ' + jmeno);
  }
}

function vzorek(jmeno) {
  return fs.readFileSync(path.join(__dirname, 'vzorek', jmeno), 'utf8');
}

function main() {
  /* 1. Parsovani vsech tri portalu. */
  const jobs = sber.kartaJobsCz(vzorek('jobs.html').match(/<article[\s\S]*?<\/article>/gi)[0]);
  kontrola('jobs nazev', jobs && jobs.nazev === 'Administrativní pracovník');
  kontrola('jobs firma', jobs && jobs.firma === 'Vzorkova firma s.r.o.');
  kontrola('jobs odkaz bez parametru', jobs && jobs.odkaz === 'https://www.jobs.cz/rpd/vzorek-1/');
  kontrola('jobs lokalita', jobs && jobs.lokalita === 'Brno');
  kontrola('jobs mzda text', jobs && jobs.mzda === '35 000 Kč');

  const prace = sber.kartaPraceCz(vzorek('prace.html').match(/<article[\s\S]*?<\/article>/gi)[0]);
  kontrola('prace nazev', prace && prace.nazev === 'Administrativní pracovník');
  kontrola('prace firma', prace && prace.firma === 'Vzorkova firma s.r.o.');
  kontrola('prace odkaz absolutni', prace && prace.odkaz === 'https://www.prace.cz/rpd/vzorek-3/');

  const prof = sber.kartaProfesia(vzorek('profesia.html').match(/<li[^>]*list-row[^>]*>[\s\S]*?<\/li>/gi)[0]);
  kontrola('profesia nazev', prof && prof.nazev === 'Administratívny pracovník');
  kontrola('profesia firma', prof && prof.firma === 'Vzorkova firma s.r.o.');

  /* 2. Prevody. */
  kontrola('vcera', sber.relativniDen('Přidáno včera') !== null);
  kontrola('dnes', sber.relativniDen('Dnešní') !== null);
  kontrola('pred 2 dny', sber.relativniDen('Pred 2 dňami') !== null);
  kontrola('neznamy tvar', sber.relativniDen('brzy') === null);
  kontrola('mzda Kc', sber.mzdaKc('35 000 Kč') === 35000);
  kontrola('mzda eur', sber.mzdaKc('1 500 €') === 37500);
  kontrola('mzda prazdna', sber.mzdaKc('') === 0);
  kontrola('norma sro', sber.normaNazvu('Vzorkova firma, s.r.o.') === 'vzorkova firma');
  kontrola('podobnost stejna', sber.podobnost('Abc s.r.o.', 'abc sro') === 1);
  kontrola('podobnost cizi', sber.podobnost('Abc s.r.o.', 'Xyz a.s.') < 0.82);

  /* 3. Skore a vyrazeni. */
  const cil = { zeme: 'CZ', segment: 'admin', pozitivni: ['administrativ'], negativni: [], nace: ['47'] };
  const sk = sber.skore(
    { nazev: 'Administrativní pracovník', mzdaCzk: 35000, zverejneno: null },
    { velikost: '130', nace: ['47.11'], vznik: '2010-01-01' }, cil);
  kontrola('skore kladne', sk.body > 0 && !sk.vyrazeno);
  const mimo = sber.skore({ nazev: 'Administrativní pracovník', mzdaCzk: 0, zverejneno: null },
    { velikost: '340', nace: ['47.11'], vznik: '' }, cil);
  kontrola('velka firma ven', mimo.vyrazeno === true);
  kontrola('agentura ven', sber.vyrazeni('Personalni agentura ABC', null, cil) !== '');
  kontrola('call centrum ven', sber.vyrazeni('Call centrum XYZ', null, cil) !== '');
  kontrola('bezna projde', sber.vyrazeni('Vzorkova firma s.r.o.', { nace: ['47.11'] }, cil) === '');

  /* 4. Serper vyber. */
  const odp = {
    organic: [
      { link: 'https://www.linkedin.com/in/vzorkovy-profil/', title: 'Vzorkova Osoba | Vzorkova firma' },
      { link: 'https://www.linkedin.com/in/cizi-profil/', title: 'Cizi Clovek | Jina firma' }
    ]
  };
  const vyber = sber.serperVyber('d', odp, 'Vzorkova Osoba', 'Vzorkova firma s.r.o.');
  kontrola('serper sedi', !!vyber && vyber.sediJmeno && vyber.sediFirma);
  const cizi = sber.serperVyber('d', odp, 'Neexistujici Nikdo', 'Vzorkova firma s.r.o.');
  kontrola('serper ciziho nebere', !cizi);

  /* 5. Skladani a overeni davky. */
  const davka = sber.slozDavku(
    { zeme: 'CZ', segment: 'admin' },
    [{
      firma: 'Vzorkova firma s.r.o.',
      inzerat: { nazev: 'Administrativní pracovník', odkaz: 'https://www.jobs.cz/rpd/vzorek-1/', mzdaCzk: 35000, den: '2026-09-07' },
      obohaceni: { ico: '99999999', nace: ['47.11'], kraj: 'Jihomoravský' },
      skore: { body: 65, vyrazeno: false, proc: '' },
      lide: [{ jmeno: 'Vzorkova Osoba', funkce: 'jednatel', profil: 'https://www.linkedin.com/in/vzorkovy-profil/', xray: '' }]
    }]);
  kontrola('davka jedna firma', davka.length === 1);
  kontrola('davka projde', over(davka) === null);
  kontrola('prazdna neprojde', over([]) !== null);
  const duplicitni = davka.concat([Object.assign({}, davka[0])]);
  kontrola('duplicita neprojde', over(duplicitni) !== null);
  kontrola('audit klice projdou', over([Object.assign({}, davka[0], {
    website: 'https://vzorkova-firma.cz', audit: [{ kod: 'kontakt', veta: 'x', zavaznost: 3 }]
  })]) === null);
  kontrola('spatny audit neprojde', over([Object.assign({}, davka[0], {
    audit: [{ kod: '', veta: 'x', zavaznost: 9 }]
  })]) !== null);

  /* 6. Audit webu nad ulozenou strankou. */
  const audit = require('./audit');
  const stranka = vzorek('web.html');
  const nalezy = audit.zkontroluj(stranka, { ttfb: 300, htmlKb: 12, spatneOdkazy: 1, smiseny: false });
  const kody = nalezy.map(function (n) { return n.kod; });
  ['viewport', 'title-dlouhy', 'popisek', 'alt', 'lang', 'kontakt', 'favicon', 'stari', 'odkazy', 'h1-dvakrat'].forEach(function (kod) {
    kontrola('audit najde ' + kod, kody.indexOf(kod) >= 0);
  });
  kontrola('audit prvni nejvaznejsi', nalezy.length > 0 && nalezy[0].zavaznost === 3);
  kontrola('prvni strana sedi', audit.prvniStrana('Vzorkova firma s.r.o.', 'https://vzorkova-firma.cz/kontakt') === true);
  kontrola('cizi domena ne', audit.prvniStrana('Vzorkova firma s.r.o.', 'https://cizi-domena.cz/') === false);
  kontrola('titulek', audit.titulek(stranka).indexOf('Vzorkova') < 0 && audit.titulek(stranka).length > 60);
  kontrola('adresa neprojde', over([Object.assign({}, davka[0], {
    lide: [{ jmeno: 'X', funkce: '', linkedinUrl: '', xrayUrl: '', adresa: 'Nekde' }]
  })]) !== null);

  console.log('NASUCHO ' + (hotovo - spatne) + ' z ' + hotovo + ' kontrol proslo.');
  process.exit(spatne ? 1 : 0);
}

if (require.main === module) main();
