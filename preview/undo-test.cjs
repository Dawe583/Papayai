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

   JMENOVITÝ VÝČET ÚKONŮ, O KTERÝM BRÁNA JDE. To chce krok 13 plánu
   (docs/apple-plans/09-patterns.md:838-845): výčet jmenovitý, ne
   "všechno, co se vrátit dá". Verdikt pro každého kandidáta, kterého
   plán jmenuje:

     mazání zakázky   10-cas.js    MÁ Undo. Hromádka, ne jedno pole,
                                    dvě zakázky za sebou jdou obě.
                                    Krok 1 a Krok 2.
     Inbox            30-zapis.js  MÁ Undo. Drží poslední stav.
                                    Krok 3.
     výdaj            20-penize.js NEMÁ a MĚL BY. Chybí, viz níže.
     smazání klienta  40-obchod.js NEMÁ a MÍT NEMUSÍ. Viz níže.
     redo            nikde v repu MIMO. Viz níže.

   PROČ SE VÝDAJ A KLIENT NEPROSAZUJÍ JAKO TVRZENÍ. Oba nemají Undo a
   podle Apple by ho měli, ale brána to tvrdit nesmí. Tvrzení "tady
   Undo není" by při pinu zavřelo dveře plánovému kroku 5
   (09-patterns.md:794-797), který má Undo oběma přidat, a brána by pak
   padala sama na sobě. Chybějící Undo je vada, ne smlouva, a vadu
   nemá trefit podložka. Viz PROČ ANO A PROČ NE dole.

   CO TU TVRDÍ, PO JEDNOTLIVÝCH KROCÍCH (Apple, undo-and-redo):
     "Let people undo multiple times."      -> Krok 2, dvě zakázky;
                                               v Inboxu jednou
     "Show the results of an undo or redo"  -> Undo je na obrazovce,
                                               kde řádek zmizel, tedy
                                               na Jobs a v Inboxu

   Věci, které se tu kontrolují zvlášť, protože to jsou ta místa,
   kde se Undo láme:
     1. neplacená platba se vrací na SVÉM poradi, ne na konec seznamu,
     2. odvážená nabídka se znovu připojí k zakázce,
     3. dvě smazané zakázky jdou vrátit obě, Undo vrací tu poslední.
        Kdyby stav byl jedno pole, třetí bod by selhal,
     4. zápis, který měl vazbu na zakázku, dostane po Undo SVOU vazbu
        zpátky, ne prázdnou. Zařazení bez odhadu vazbu maže, takže
        Undo, který vrací jen příznak, by tu vazbu ztratil potichu.

   PROČ ANO A PROČ NE, slovy plánu. Apple, Alerts (09-patterns.md
   :220-226): "you don't need to alert people about data loss every time
   they delete an email or file because they do so with the intention of
   discarding data, and they can undo the action. In comparison, when
   people take an uncommon destructive action that they can't undo,
   it's important to display an alert in case they initiated the action
   accidentally." Z toho dvě různé povinnosti, ne jedna:

     VÝDAJ. Jedno ťuknutí na křížek u jednoho řádku, ztráta je
     očekávaný výsledek, nikdo na ni nenaráží. To je přesně ten příklad
     s e-mailem a souborem, který Apple jmenuje, a plán to potvrzuje
     v tabulce 2.2 (09-patterns.md:630): "Vydání očekávaného smazání
     nemusí mít další varování, ale možnost vrácení u výdaje a klienta
     chybí." Dnes je tedy špatně obojí: velká plocha místo Undo. Chybí to
     v 20-penize.js:3153-3182, kde dialog sám píše "Deleting cannot be
     undone." Oprava je v modulu, tenhle krok se jí nedotýká.

     KLIENT. Řídce se to, ale nejde o jednu kartu: provedSmazani
     (40-obchod.js:1780-1801) odvazuje zakázky i nabídky, tedy ztrácí
     vědění, které se nedá dopočítat, protože po smazání zůstane jen
     prázdné pole. Podle téže věty Apple je to "uncommon destructive
     action that they can't undo", a na tu se má alert, ne Undo. Alert
     tam je. Chybí Undo, který by byl lepší, to plán píše jako nízké
     riziko v :701, a to není důvod pro bránu tvrdit chybějící věc.

     REDO. Není v repu a brána na to nesmí sahat. Apple větu o počtu
     ("Avoid placing unnecessary limits on the number of times people
     can undo or redo", 09-patterns.md:251-254) omezuje NA HORNÍ MEZ,
     když už daná věc existuje; neříká, že má existovat. A redo není
     zničitelný úkon, je to opačný směr, tak do výčtu zničitelných
     úkonů nepatří. Navíc tenhle zásobník žije v oznámení a po šesti
     sekundách se sám vyprázdní (10-cas.js:160-170), což je jiný model
     než trvalý správce dějin v appce. To je práce pro app.js, ne pro
     bránu, a plán ji mezi kroky nedává.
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
   v appce. kusy si necháváme, aby šlo tvrdit na pořadí.

   Dolní čtyři funce patří Inboxu (30-zapis.js). Semantika je opsaná
   z data.js doslova: zaradVse přepíše vazbu odhadem, nezarazene
   hází jen nezaražené, podleFiltru tady nic nefiltruje. kdyby se to
   tady chovalo jinak, Krok 3 by padal na nesmyslu místo na vadu. */
const D = {
  db,
  zmen(fn){ fn(db); },
  zive(){ return db.zakazky.filter(z => !z.smazano); },
  zakazka(id){ return db.zakazky.filter(z => z && z.id === id)[0] || null; },
  kusy(n, jedno){ return n + ' ' + (n === 1 ? jedno : jedno + 's'); },
  nezarazene(){ return db.zapisy.filter(z => !z.zarazeno); },
  podleFiltru(klic, pole){ return pole || []; },
  nastavFiltr(){},
  zaradVse(ids){
    let n = 0;
    D.zmen(d => {
      d.zapisy.forEach(w => {
        if (w.zarazeno) return;
        if (ids && ids.indexOf(w.id) < 0) return;
        w.vazba = w.navrh;
        w.zarazeno = true;
        n++;
      });
    });
    return n;
  },
  FAZE: ['new','smluv','predani'], cislo: String
};
let hlas = [];
/* Ptání v ploše. Modul si ji řídí sám, takže tady jen odložíme, kdo se
   ptal, a krok 3 odpoví. Ticho by nebylo na místě: potvrzení je věc,
   kterou brála chce vidět. */
let dotaz = null;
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
    plachta(){ return null; },
    vyber(nadpis, polozky, hotovo){ dotaz = { nadpis, polozky, hotovo }; }
  },
  ucet: { mam(){ return true; } }
};
const ctx = vm.createContext({
  window: { Etalon: E, addEventListener(){}, location: { hash: '' } },
  document, console, setTimeout, clearTimeout, JSON, Math, Date, Object, Array, String, Number, console
});
vm.runInContext('window.location = window.location || { hash: "" };', ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'esc.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'moduly/10-cas.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'moduly/30-zapis.js'), 'utf8'), ctx);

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

/* ---------- Krok 3: Inbox, zařazení a Undo --------------------------
   Druhý zásobník, jiný úkon, jiná plocha. Zatímco zakázka mizí ze
   seznamu, zápis v Inboxu jen přestane být vidět, protože je zařazený,
   a Undo ho musí dát zpátky do stejného stavu, ne jen odstranit
   příznak.

   Data jsou tři zápisy a každý má jinou předchozí vazbu:
     w1 bez vazby a s odhadem  -> po Undu bez vazby
     w2 VÁZANÝ na zA, bez odhadu -> po Undu zase zA, ne nic
     w3 bez vazby, bez odhadu   -> po Undu bez vazby
   w2 je celý důvod tohoto kroku. ZaradVse v data.js:5897 píše
   w.vazba = w.navrh, a w2 odhad nemá, takže jeho vazba na zA se
   při zařazení přepíše na prázdnou. Undo, které by vrátilo jen
   zarazeno, by zápis vrátilo do hromádky BEZ vazby, tedy spadlo by
   jinam než bylo, a nikdo by si toho nevšiml. VratHromadne()
   (30-zapis.js:1100-1116) proto vrací obě pole. */
const w1 = { id: 'w1', text: 'First', navrh: zA, vazba: null, zarazeno: false, cas: 1, kdo: 'ja' };
const w2 = { id: 'w2', text: 'Second', navrh: null, vazba: zA, zarazeno: false, cas: 2, kdo: 'ja' };
const w3 = { id: 'w3', text: 'Third', navrh: null, vazba: null, zarazeno: false, cas: 3, kdo: 'ja' };
db.zapisy.push(w1, w2, w3);

/* Inbox má vlastní posluchač a vlastní oznámení, hostVratit() ze
   zakázky tady neplatí. Jeho tlačítko je data-akce="zpet", ne
   "smazVratit". */
const oznInbox = uzel({});
const elInbox = uzel({
  querySelector(sel){
    if (sel === '[data-p="toast"]') return oznInbox;
    if (sel === '[data-p="toastText"]') return uzel({});
    return null;
  }
});
const hInbox = poslouchej(elInbox);
O.hromadka.sestav(elInbox);
assert.ok(hInbox.length >= 1, 'O.hromadka.sestav musí navěsit klik posluchače');

function inboxKlik(jmeno, id) {
  const b = uzel({ dataset: { akce: jmeno, id: id } });
  b.closest = (s) => (s === '[data-akce]' ? b : null);
  posli(hInbox, b);
}
/* Potvrzení musí být odpověděné, jinak by `hotovo` nikdo nezavolal a
   Krok 3 by mlčky tvrdil, že se zařadilo, i když se nic nestalo.
   Ticho by prošlo i na rozbitém modulu. */
function odpoviedz(jmeno) {
  assert.ok(dotaz, 'úkon se musí zeptat, než se dotkne dat');
  const volba = dotaz.polozky.filter(p => p[jmeno])[0];
  assert.ok(volba, 'v dotazu není volba ' + jmeno);
  const hotovo = dotaz.hotovo;
  dotaz = null;
  hotovo(volba);
}

inboxKlik('potvrdit');
odpoviedz('file');
assert.ok(w1.zarazeno && w2.zarazeno && w3.zarazeno, 'potvrzení zařadí všechny tři');
assert.equal(w1.vazba, zA, 'zápis s odhadem se připojí k odhadované zakázce');
assert.equal(w2.vazba, null, 'zápis bez odhadu se zařadí bez zakázky, to je v pořádku');
assert.equal(oznInbox.hidden, false, 'oznámení s Undo musí být odkryté');

inboxKlik('zpet');
assert.equal(w1.zarazeno, false, 'první zápis je po Undo zpět v hromádce');
assert.equal(w2.zarazeno, false, 'druhý zápis je po Undo zpět v hromádce');
assert.equal(w3.zarazeno, false, 'třetí zápis je po Undo zpět v hromádce');
assert.equal(w1.vazba, null, 'zápis bez vazby zůstává bez vazby');
// Tohle je ostrý bod. Undo, které vrací jen příznak, by tady nechalo
// w2 bez zA, protože zařazení bez odhadu jeho vazbu maže.
assert.equal(w2.vazba, zA, 'Undo musí vrátit i VAZBU, ne jen příznak: ' + JSON.stringify(w2.vazba));
assert.equal(oznInbox.hidden, true, 'oznámení po Undu zmizí, jinak by Undo nabízelo dvakrát');
assert.ok(hlas.indexOf('Back in Inbox') >= 0, 'Undo v Inboxu musí říct nahlas, že je zpět');

console.log('OK: undo na mazání zakázky vrátí zakázku, platbu na původním místě, ' +
  'odváženou nabídku a slib, dvě smazané za sebou jdou vrátit obě, a Undo v Inboxu ' +
  'vrátí zápis do hromádky i s jeho původní vazbou na zakázku');
