/* Zpět na mazání zakázky, tedy undo-and-redo podle Apple.
   Bez sítě, bez disku a bez člověka: běží na zdrojích v tomhle
   adresáři přes vm, ne na sestaveném index.html, takže se dá pustit
   v integračním běhu bez buildu.

   PROČ VM A NE PROHLIŽEČ. Ostatní brány v repu (automation-ui-test.cjs,
   ux-states-test.js) jedou nad sestavenou appkou, protože potřebují
   kresbu. Tohle nepotřebuje kresbu, potřebuje jen datovou vrstvu a dvě
   obsluhy událostí, takže se modul načte do vm kontextu s náhradním
   úzkým DOM, jako to dělá automation-ui-test.cjs. Výhodou je, že test
   nepotřebuje build a jde spustit v jakémkoli pořadí.

   CO TU TVRDÍ, PO JEDNOTLIVÝCH KROCÍCH (Apple, undo-and-redo):
     "Let people undo multiple times."      -> poslední krok, dvě zakázky
     "Show the results of an undo or redo"  -> Undo je na obrazovce, kde
                                               řádek zmizel, tedy na Jobs

   Tři věci, které se tu kontrolují zvlášť, protože to jsou ta místa,
   kde se Undo láme:
     1. neplacená platba se vrací na SVÉM poradi, ne na konec seznamu,
     2. odvážená nabídka se znovu připojí k zakázce,
     3. dvě smazané zakázky jdou vrátit obě, Undo vrací tu poslední.
        Kdyby stav byl jedno pole, třetí bod by selhal.
*/
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

/* ---------- Náhradní DOM a data, úzké jen na to, co modul dotýká ------
   O.zakazky.sestav si na sebe navěsí jeden klik posluchač a hledá v
   události closest('[data-akce]'). hostVratit() zase hledá
   '.view.on [data-p="toastSmaz"]'. Tohle je všechno, co z UI tenhle
   krok potřebuje. */
const db = {
  nastaveni: { sloty: ['zakazky','vyhled','kasa','hromadka'], vypnute: [] },
  zakazky: [], platby: [], klienti: [], nabidky: [], sliby: [], zapisy: [],
  naklady: [], navrhovane: [], doklady: [], aktivity: []
};
const zaznamy = { 'data-p="toastSmaz"': null };

function uzel(atributy) {
  return Object.assign({
    dataset: {}, classList: { add(){}, remove(){}, toggle(){}, contains(){ return false; } },
    hidden: true, textContent: '', innerHTML: '', offsetWidth: 0,
    querySelector(){ return null; }, querySelectorAll(){ return []; },
    appendChild(){}, addEventListener(){}, focus(){}, removeAttribute(){}
  }, atributy || {});
}
const host = uzel({ querySelector(sel){ return sel === '[data-p="toastSmazText"]' ? uzel({}) : null; } });
zaznamy['data-p="toastSmaz"'] = host;

const document = {
  querySelector(sel){
    if (sel === '.view.on [data-p="toastSmaz"]') return host;
    if (sel === '.view.on .stage') return stage;
    return null;
  },
  querySelectorAll(){ return []; },
  addEventListener(){}, body: uzel({})
};
const stage = uzel({});

/* ---------- Náhradní dataová vrstva -----------------------------------
   D.zmen je jediná věc, kterou smazZakazku a vratZakazku potřebují.
   kopii si nedělá, takže zápis dovnitř je zápis do modelu, přesně jako
   v appce. kusy si necháváme, aby šlo tvrdit na pořadí. */
const D = {
  db,
  zmen(fn){ fn(db); },
  zive(){ return db.zakazky.filter(z => !z.smazano); },
  zakazka(id){ return db.zakazky.filter(z => z && z.id === id)[0] || null; },
  kusy(n, jedno){ return n + ' ' + (n === 1 ? jedno : jedno + 's'); },
  FAZE: ['new','smluv','predani'], cislo: String
};
let hlas = [];
let navigace = [];
const E = {
  data: D,
  obrazovky: {},
  pohyb: new Proxy({}, { get(){ return function(){ return true; }; } }),
  zvuk: { cvak(){} },
  app: {
    arg: null, aktualni: 'zakazky',
    jdi(v){ navigace.push(v); }, prekresli(){},
    rekni(t){ hlas.push(t); },
    zpet(){ navigace.push('zpet'); },
    plachta(){ return null; }
  },
  ucet: { mam(){ return true; } }
};
const ctx = vm.createContext({
  window: { Etalon: E, addEventListener(){}, location: { hash: '' } },
  document, console, setTimeout, clearTimeout, JSON, Math, Date, Object, Array, String, Number, console
});
vm.runInContext('window.location = window.location || { hash: "" };', ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'moduly/10-cas.js'), 'utf8'), ctx);

const O = E.obrazovky;
assert.ok(O.zakazky && O.zakazky.sestav, 'O.zakazky musí být v modulu');
assert.ok(O.zakazka && O.zakazka.sestav, 'O.zakazka musí být v modulu');


/* ---------- Data: dvě zakázky, dvě platby, nabídka a slib ------------ */
function osad(poradi) {
  const id = 'z' + (poradi + 1);
  db.zakazky.push({ id, cislo: '00' + (poradi + 1), nazev: 'Job ' + id, klient: 'k1', faze: 1 });
  return id;
}
const zA = osad(0);
const zB = osad(1);
// Neplacená platba NA PRVNÍM MÍSTĚ a druhá až za ní. Kdyby Undo
// přidával na konec, pořadí by se rozbilo právě tady, a to je celý
// důvod, proč se na tohledí.
db.platby.push({ id: 'p-in', zakazka: zA, castka: 100, zaplaceno: null, kdy: '2026-09-01' });
db.platby.push({ id: 'p-cizi', zakazka: null, castka: 50, zaplaceno: null, kdy: '2026-09-02' });
db.platby.push({ id: 'p-a2', zakazka: zA, castka: 200, zaplaceno: null, kdy: '2026-09-03' });
// Zaplacená zůstává v Cash, jen se odváže. Undo ji musí připojit zpět.
db.platby.push({ id: 'p-plna', zakazka: zA, castka: 300, zaplaceno: '2026-09-04', kdy: '2026-09-04' });
db.nabidky.push({ id: 'n1', zakazka: zA, nazev: 'Offer', cena: 900, stav: 'navrh' });
db.sliby.push({ id: 's1', zakazka: zA, text: 'Promise', kdy: '2026-10-01' });
const poradiPred = db.platby.map(p => p.id);
assert.deepEqual(poradiPred, ['p-in','p-cizi','p-a2','p-plna'], 'výchozí pořadí plateb');

/* Oba posluchače se navěsí na sestav(), takže je musíme odchytit.
   O.zakazka.sestav má klik posluchačů DVA (datum a data-akce), takže se
   událost posílá VŠEM v pořadí, jak to udělá prohlížeč. Kdyby se
   pustila jen první, test by tiše nic nesmazal a selhal by až na
   tvrzení "zakázka musí zmizet", což by mátlo jinou příčinu. */
function poslouchej(el) {
  const posluchaci = [];
  el.addEventListener = (typ, fn) => { if (typ === 'click') posluchaci.push(fn); };
  return posluchaci;
}
function udalost(cíl) {
  return { target: cíl, preventDefault(){}, stopPropagation(){} };
}
/* closest() musí odpovídět i na presny atributovy selektor
   [data-akce="smazVratit"], ne jen na [data-akce]. Modul hledá
   nejdřív data-akce="faze", pak fazeVse, a teprve pak smazVratit, takže
   selektor musí souhlasit JEN s tím jménem, které do něj patří, jinak
   by první větev spadla do cizí a Undo by se nikdy nespustil. */
function akce(selektor) {
  const uzelAkce = {
    dataset: { akce: selektor },
    classList: { contains(){ return false; } },
    closest(s) {
      // Hole [data-akce] musi sednout vzdy, i kdyz v nem jmeno neni.
      // Atributovy typu [data-akce="smazVratit"] jen pro sve jmeno,
      // jinak by sel ['faze'] chytil i cizi prvek a Undo by se nespustil.
      if (s === '[data-akce]') return uzelAkce;
      if (s.indexOf('[data-akce') === 0 && s.indexOf(selektor) >= 0) return uzelAkce;
      return null;
    }
  };
  return uzelAkce;
}
function posli(seznam, cíl) { seznam.forEach(fn => fn(udalost(cíl))); }
const elZakazky = uzel({}); const hZakazky = poslouchej(elZakazky);
O.zakazky.sestav(elZakazky);
assert.ok(hZakazky.length >= 1, 'O.zakazky.sestav musí navěsit klik posluchače');
const elDetail = uzel({}); const hDetail = poslouchej(elDetail);
O.zakazka.sestav(elDetail);
assert.ok(hDetail.length >= 1, 'O.zakazka.sestav musí navěsit klik posluchače');
/* ---------- Ovladače: stejná cesta jako UI -------------------------- */
function smaz(id) {
  E.app.arg = id;
  // data-akce="smaz" otevře dialog, data-akce="smazOpravdu" potvrdí.
  // Když na detailu není [data-p="potvrzeni"], otevriSmazani() vrátí
  // false a modul smaže rovnou, takže stačí poslat oba kliky.
  posli(hDetail, akce('smaz'));
  posli(hDetail, akce('smazOpravdu'));
}
function klikniUndo() {
  posli(hZakazky, akce('smazVratit'));
}
const je = (id, kde) => {
  const v = db[kde].filter(x => x && x.id === id)[0];
  assert.ok(v, id + ' chybí v ' + kde);
  return v;
};

/* ---------- Krok 1: smazání a vrácení ------------------------------- */
smaz(zA);
assert.equal(D.zakazka(zA), null, 'zakázka musí po smazání zmizet');
assert.equal(db.platby.filter(p => p.id === 'p-in').length, 0, 'neplacená faktura zmizela se zakázkou');
assert.equal(je('p-plna', 'platby').zakazka, null, 'zaplacená faktura zůstala, ale je odvážená');
assert.equal(je('n1', 'nabidky').zakazka, null, 'nabídka zůstala, ale je odvážená');
assert.equal(je('s1', 'sliby').zakazka, null, 'slib zůstal, ale je odvážený');
assert.equal(host.hidden, false, 'oznámení s Undo musí být odkryté');

klikniUndo();
assert.ok(D.zakazka(zA), 'zakázka je po Undo zpět');
assert.equal(je('n1', 'nabidky').zakazka, zA, 'nabídka se znovu připojila k zakázce');
assert.equal(je('s1', 'sliby').zakazka, zA, 'slib se znovu připojil k zakázce');
assert.equal(je('p-plna', 'platby').zakazka, zA, 'odvážená zaplacená faktura je připojená zpět');
assert.deepEqual(db.platby.map(p => p.id), poradiPred,
  'neplacená faktura musí být zpět na SVÉM poradi, ne na konci: ' + JSON.stringify(db.platby.map(p => p.id)));
assert.equal(db.platby.length, 4, 'všech pět plateb je zpět, žádná se nezduplikovala');

/* ---------- Krok 2: dvě zakázky za sebou, Undo vrací poslední -------- */
smaz(zA);
smaz(zB);
assert.equal(D.zakazka(zA), null, 'první zakázka smazána');
assert.equal(D.zakazka(zB), null, 'druhá zakázka smazána');
klikniUndo();
assert.ok(D.zakazka(zB), 'Undo vrací POSLEDNÍ smazanou zakázku');
assert.equal(D.zakazka(zA), null, 'první zakázka zůstává smazaná, to je hromádka, ne jedno pole');
klikniUndo();
assert.ok(D.zakazka(zA), 'druhé Undo vrací i tu první, protože je tam hromádka');
assert.ok(D.zakazka(zB), 'druhá zakázka zůstává vrácená, první Undo ji už odložil zpět do dat');

console.log('OK: undo na mazání zakázky vrátí zakázku, platbu na původním místě, ' +
  'odváženou nabídku a slib, a dvě smazané za sebou jdou vrátit obě');
