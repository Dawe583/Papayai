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
     výdaj            20-penize.js MÁ Undo od kroku 5 plánu. Hromádka,
                                    ne jedno pole, dvě smazané výdaje
                                    za sebou jdou vrátit obě. Krok 4.
     smazání klienta  40-obchod.js MÁ Undo od 4. října 2026. Hromádka,
                                    ne jedno pole; karta se vrací na
                                    SVŮJ index v db.klienti a znovu
                                    připojí zakázky i nabídky. Krok 5.
     redo            nikde v repu MIMO. Viz níže.

   PROČ SE KLIENT PROSAZUJE JAKO TVRZENÍ, A PROČ TO DŘÍV NEŽ MINULO.
   Tahle věta platila do 4. října 2026, kdy Undo u karty klienta
   nebylo a tvrzení "u klienta Undo není" zavřelo dveře tomu, že jednou
   bude. Dveře se otevřely: 40-obchod.js dnes má vratitKlienty jako
   zásobník, hlášku ze stohu s tlačítkem Undo a vratKlienta(), která
   kartu vloží na její původní index v db.klienti a znovu připojí
   všechny odvázané zakázky a nabídky. Argument, že smazání klienta
   "neodvazuje nic, co by šlo dopočítat", neplatil ani tehdy: maže se
   JEDNA karta, takže úplný výčet dotčených id je znám PŘED zapisem
   (40-obchod.js:1833-1839). Brána nesmí tvrdit chybějící věc, ale
   nesmí přestat tvrdit přítomnou: Krok 5 dole drží, že Undo existuje,
   že vrací kartu na její místo a že dvě smazání za sebou jdou vrátit
   obě. Viz PROČ ANO A PROČ NE dole.

   CO TU TVRDÍ, PO JEDNOTLIVÝCH KROCÍCH (Apple, undo-and-redo):
     "Let people undo multiple times."      -> Krok 2, dvě zakázky,
                                              v Inboxu jednou,
                                              Krok 4 dvě výdaje,
                                              Krok 5 dvě karty
     "Show the results of an undo or redo"  -> Undo je tam, kde řádek
                                              zmizel: na Jobs, v
                                              Inboxu, u výdaje,
                                              u karty klienta

   Věci, které se tu kontrolují zvlášť, protože to jsou ta místa,
   kde se Undo láme:
     1. neplacená platba se vrací na SVÉM poradi, ne na konec seznamu,
     2. odvážená nabídka se znovu připojí k zakázce,
     3. dvě smazané zakázky jdou vrátit obě, Undo vrací tu poslední.
        Kdyby stav byl jedno pole, třetí bod by selhal,
     4. zápis, který měl vazbu na zakázku, dostane po Undo SVOU vazbu
        zpátky, ne prázdnou. Zařazení bez odhadu vazbu maže, takže
        Undo, který vrací jen příznak, by tu vazbu ztratil potichu,
     5. výdaj se vrací na SVOU pozici v db.naklady a se CELÝM
        záznamem, tedy i s vazbou na zakázku a s měsíčním opakováním.
        Undo, které by zkusilo spočítat chybějící pole zpátky, by je
        vymyslelo jiné a záznam by se už nikdy nevrátil do Původní
        podoby,
     6. dvě smazané výdaje jdou vrátit obě, Undo vrací tu poslední.
        Stejná past jako bod 3, a v repu se to potrefilo už u Inboxu,
        kde stav držel v proměnné `vratit` a dvě smazání za sebou
        nešla vrátit obě. Zásobník je hromádka s push a pop, ne
        jedno pole.

    7. karta klienta se vrací na SVŮJ index v db.klienti, ne na konec,
       a znovu si připojí všechny odvázané zakázky i nabídky. Klienti
       se řadí podle tepla, takže vrácení jinam by rozbilo pořadí bez
       jediné hlášky, a Undo, které by vrátilo jen kartu, by nechalo
       cizím záznamům prázdné pole klient potichu.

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
     chybí." Bylo tedy špatně obojí: velká plocha místo Undo, a dialog
     v 20-penize.js, který sám psal "Deleting cannot be undone.", ačkoli
     výdaj šel vrátit celý, protože jde o prostý řádek bez odvazovaných
     vazeb. Krok 5 plánu (:794-797) ten dialog zrušil a dal mu Undo
     v hlášce se stohem (povel.js). Krok 4 tady drží, že se Undo
     opravdu nabízí, že se vrací celý záznam na jeho místo, a že dvě
     smazání za sebou jdou vrátit obě.

     KLIENT A ROZDÍL, KTERÝ SE NESMÍ ZAMĚSTIT. Výdaj a klient
     vypadají stejně: dva křížky, dvě malá tlačítka. Rozdíl je v tom,
     co smazání bere. Výdaj je jeden řádek a jeho kopie se vejde do
     paměti, takže se vrátí celý. Klient maže vazby, a to ne na
     jednom místě: provedSmazani (40-obchod.js:1819-1849) odvazuje
     zakázky i nabídky. Podle téže věty Apple je to "uncommon
     destructive action", tedy nevšedný zničitelný úkon, a na ten se
     má alert. Ten v repu je a zůstává, protože karta drží cizí jméno,
     na něm visí cizí zakázky a cizí nabídky a nikdo nečekal, že ji
     někdo uklídí (40-obchod.js:1871-1878). Jenže ta věta říká
     "that they can't undo": Undo u karty tu je, a je na místě alertu,
     ne místo něj, protože PŘED zápisem je znám úplný výčet dotčených
     id (40-obchod.js:1830-1839) a nedopočítat se nic nemusí. To byl
     omyl, na který plán (:701) psal chybějící Undo jako nízké riziko;
     dnes je to čtvrtý zásobník a Krok 5. Křížek u jednoho řádku a
     křížek u cizí osoby zůstávají dvě různé věci, jen se už nesmějí
     lišit tím, že na jednom je Undo a na druhém ne.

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
   tady chovalo jinak, Krok 3 by padal na nesmyslu místo na vadu.

   smazNaklad patří Kroku 4. Je opsaný z data.js doslova (filter po
   id, true když něco ubylo). Kdyby tady vracel jinak, Krok 4 by padal
   na nesmyslu místo na vadu. */
const D = {
  db,
  zmen(fn){ fn(db); },
  zive(){ return db.zakazky.filter(z => !z.smazano); },
  zakazka(id){ return db.zakazky.filter(z => z && z.id === id)[0] || null; },
  klient(id){ return db.klienti.filter(k => k && k.id === id)[0] || null; },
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
  smazNaklad(id){
    if (!id) return false;
    let bylo = false;
    D.zmen(d => {
      const pred = d.naklady.length;
      d.naklady = d.naklady.filter(x => x && x.id !== id);
      bylo = d.naklady.length < pred;
    });
    return bylo;
  },
  FAZE: ['new','smluv','predani'], cislo: String
};
let hlas = [];
/* Stoh hlášek (povel.js). Modul posílá do stohu hlášku s tlačítkem
   Undo; tady se odloží, kdo ji nabídl a s jakou akcí, aby Krok 4
   stiskl to pravé tlačítko, ne zavolal vedlejší funkci. Stoh samotný
   je kus DOM, o který tu nejde. */
let stoh = [];
const povel = {
  rekni(text, volby){
    stoh.push({ text: text, akce: (volby && volby.akce) || null });
    return 'h' + stoh.length;
  }
};
/* Ptání v ploše. Modul si ji řídí sám, takže tady jen odložíme, kdo se
   ptal, a krok 3 odpoví. Ticho by nebylo na místě: potvrzení je věc,
   kterou brála chce vidět. */
let dotaz = null;
/* Otevřené plachty. Zapisuje se sem, protože Krok 4 tvrdí, že smazání
   výdaje žádnou neotevírá, a ticho tady na místě není: plachta, která
   se neotevřela, a plachta, na kterou se nikdo nepodíval, v tomhle
   zápisu vypadají stejně. */
let plachty = [];
let navigace = [];
const E = {
  data: D,
  obrazovky: {},
  pohyb: new Proxy({}, { get(){ return function(){ return true; }; } }),
  zvuk: { cvak(){} },
  qr: {},
  povel,
  app: {
    arg: null, aktualni: 'zakazky',
    jdi(v){ navigace.push(v); }, prekresli(){},
    rekni(t){ hlas.push(t); },
    zpet(){ navigace.push('zpet'); },
    plachta(nadpis){ plachty.push(nadpis); return null; },
    zavriPlochu(){},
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
/* Stejné pořadí jako build: helper založí klientiPlus a slovník pro šest API modulu 40. */
vm.runInContext(fs.readFileSync(path.join(__dirname, 'crm-spolecne.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'moduly/10-cas.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'moduly/30-zapis.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'moduly/20-penize.js'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, 'moduly/40-obchod.js'), 'utf8'), ctx);

const O = E.obrazovky;
assert.ok(O.zakazky && O.zakazky.sestav, 'O.zakazky musí být v modulu');
assert.ok(O.zakazka && O.zakazka.sestav, 'O.zakazka musí být v modulu');
assert.ok(O.kasa && O.kasa.sestav, 'O.kasa musí být v modulu');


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
/* Věta se nesrovnává kusem textu: vetaVratit (30-zapis.js:1088-1093) píše
   'Back in Inbox' jen když se vrací víc zápisů nebo když ten jediný
   nemá název, a jmenovaný tvar 'Note X back in Inbox' jinak. Tady se
   vrací tři zápisy, takže přesně ten první tvar, a částečný shoda
   by prošla i na větě o jiné kartě. */
assert.equal(hlas[hlas.length - 1], 'Back in Inbox',
  'Undo v Inboxu musí říct nahlas, že je zpět: ' + JSON.stringify(hlas[hlas.length - 1]));

/* ---------- Krok 4: výdaj, Undo místo dialogu ----------------------
   Třetí zásobník, třetí úkon, třetí plocha. Křížek u jednoho řádku
   se v UI jmenuje stejně jako křížek u zakázky, ale rozdíl je v tom,
   co smazání bere, a právě proto má jiný dialog: žádný.

   DATA. Tři výdaje v pořadí e1, e2, e3 a prostřední z nich nese všechna
   pole, o která jde: vazbu na zakázku, měsíční opakování a jeho
   datum. db.naklady se v UI řadí nové nahoře (novyNaklad dělá unshift),
   takže prostřední řádek musí být prostřední taky, a to je důvod, proč
   se vrací POŘADÍ, ne jen přítomnost.

   e2 je zlý případ pro Undo, které vrací jen částku: částka je jediné
   pole, které se v dialogu a v hlášce vůbec ukazuje. Kdyby Undo
   sestavovalo řádek znovu, zbylo by pět nul, žádná zakázka a žádné
   opakování, a chyba by byla v tichu jen do dalšího měsíce, kdy se
   součet provozu nesedl. Tady se proto tvrdí celý záznam. */
db.naklady.push(
  { id: 'e1', popis: 'Fuel', druh: 'Travel', castka: 300, datum: '2026-09-01',
    zakazka: null, mesicne: false, dalsi: '', predplatne: false },
  { id: 'e2', popis: 'Hosting', druh: 'Software', castka: 500, datum: '2026-09-05',
    zakazka: zA, mesicne: true, dalsi: '2026-10-05', predplatne: false },
  { id: 'e3', popis: 'Paper', druh: 'Office', castka: 200, datum: '2026-09-09',
    zakazka: null, mesicne: false, dalsi: '', predplatne: false }
);
const e2Pred = JSON.parse(JSON.stringify(db.naklady[1]));
const poradiNakladyPred = db.naklady.map(n => n.id);
const vsechnyPred = JSON.parse(JSON.stringify(db.naklady));

const elKasa = uzel({});
const hKasa = poslouchej(elKasa);
O.kasa.sestav(elKasa);
assert.ok(hKasa.length >= 1, 'O.kasa.sestav musí navěsit klik posluchače');
function kasaKlik(id) {
  const b = uzel({ dataset: { akce: 'smazVydaj', id: id } });
  b.closest = (s) => (s === '[data-akce]' ? b : null);
  posli(hKasa, b);
}
/* Poslední hláška ze stohu a její tlačítko. Tlačítko se stiskne jako
   ve stohu, tedy přes akci, kterou modul poslal, ne zavoláním vedlejší
   funkce: jinak by test ověřoval, že funkce existuje, a ne to, že na
   ni míří to tlačítko, které člověk vidí. */
function posledniHlaska() {
  const h = stoh[stoh.length - 1];
  assert.ok(h, 'úkon musí něco říct, jinak o Undo nikdo neví');
  return h;
}
function stiskniUndo() {
  const h = posledniHlaska();
  assert.ok(h.akce && typeof h.akce.kdyz === 'function', 'hláška musí mít Undo, ne jen text');
  h.akce.kdyz();
}

const plachtyPred = plachty.length;
kasaKlik('e2');
assert.equal(plachty.length, plachtyPred, 'smazání výdaje je běžný úkon, takže žádný dialog');
assert.equal(db.naklady.filter(n => n.id === 'e2').length, 0, 'výdaj musí po smazání zmizet');
assert.deepEqual(db.naklady.map(n => n.id), ['e1', 'e3'], 'zbylé výdaje musí zůstat v pořadí');
assert.ok(posledniHlaska().text.indexOf('Hosting') >= 0,
  'hláška musí jmenovat výdaj, který zmizel: ' + posledniHlaska().text);

stiskniUndo();
assert.deepEqual(db.naklady.map(n => n.id), poradiNakladyPred,
  'výdaj musí být zpět na SVÉM poradi, ne na konci: ' + JSON.stringify(db.naklady.map(n => n.id)));
assert.deepEqual(db.naklady[1], e2Pred, 'Undo musí vrátit CELÝ záznam, i s vazbou na zakázku a s měsíčním opakováním');
assert.equal(db.naklady.length, 3, 'výdaj se nesmí zduplikovat');
assert.ok(hlas.some(t => t.indexOf('Hosting') >= 0 && t.indexOf('back') >= 0),
  'Undo musí říct nahlas, jaký výdaj je zpět: ' + JSON.stringify(hlas.slice(-2)));

/* DVĚ MAZÁNÍ ZA SEBOU, HROMÁDKA, NE JEDNO POLE. Tohle je ta past, ve
   které to v repu už jednou spadlo: u Inboxu držel stav jen poslední
   v proměnné, takže dvě smazání za sebou nešla vrátit obě. */
kasaKlik('e1');
kasaKlik('e3');
assert.equal(db.naklady.length, 1, 'dva výdaje jsou pryč');
stiskniUndo();
assert.deepEqual(db.naklady.map(n => n.id), ['e2', 'e3'], 'první Undo vrací POSLEDNÍ smazaný výdaj');
assert.equal(db.naklady.filter(n => n.id === 'e1').length, 0,
  'první výdaj zůstává smazaný, to je hromádka, ne jedno pole');
stiskniUndo();
assert.deepEqual(db.naklady.map(n => n.id), poradiNakladyPred,
  'druhé Undo musí vrátit i ten první, protože je tam hromádka');
assert.deepEqual(db.naklady, vsechnyPred, 'po dvou Undech musí být celý seznam stejný jako před smazáním');

/* ---------- Krok 5: karta klienta, Undo na SVÉM místě ----------------
   Čtvrtý zásobník, čtvrtý úkon. Karta klienta je ze tří zničitelných
   věcí jediná, u níž smazání bere vazby CIZÍCH záznamů: zakázky a
   nabídky dostanou prázdné pole klient. Undo, které by vrátilo jen
   kartu, by ty vazby nechalo prázdné potichu, takže spadlo by až
   později a nikdo by si toho nevšiml. Apple, undo-and-redo: "Let people
   undo multiple times." Tady je ostrý bod i ten, že karta patří na
   SVŮJ index v db.klienti, ne na konec: klienti se řadí podle tepla,
   takže vrácení jinam by rozbilo pořadí bez jediné hlášky.

   DATA. Tři karty kc1, kc2, kc3 a maže se PROSTŘEDNÍ, aby se Undo
   nemohlo trefit na konec a vyjít správně omylem. Na kc2 visí dvě
   zakázky a jedna nabídka; kc1 má zakázku taky, ta se smazáním kc2
   dotknout nesmí, protože do výčtu odvazovaných nevstupuje. */
db.klienti.push(
  { id: 'kc1', jmeno: 'Prvni', stav: 'aktivni', teplo: 40 },
  { id: 'kc2', jmeno: 'Prostredni', stav: 'aktivni', teplo: 50 },
  { id: 'kc3', jmeno: 'Posledni', stav: 'aktivni', teplo: 60 }
);
db.zakazky.push({ id: 'zk-a', cislo: '00A', nazev: 'Job kc2 a', klient: 'kc2', faze: 1 });
db.zakazky.push({ id: 'zk-b', cislo: '00B', nazev: 'Job kc2 b', klient: 'kc2', faze: 1 });
db.zakazky.push({ id: 'zk-c', cislo: '00C', nazev: 'Job kc1', klient: 'kc1', faze: 1 });
db.nabidky.push({ id: 'nk-a', zakazka: zA, nazev: 'Offer kc2', cena: 800, stav: 'navrh', klient: 'kc2' });
const klientiPred = db.klienti.map(k => k.id);
const kc2Pred = JSON.parse(JSON.stringify(db.klienti[1]));
assert.deepEqual(klientiPred, ['kc1', 'kc2', 'kc3'], 'výchozí pořadí karet klienta');

const elKlienti = uzel({});
const hKlienti = poslouchej(elKlienti);
O.klienti.sestav(elKlienti);
assert.ok(hKlienti.length >= 1, 'O.klienti.sestav musí navěsit klik posluchače');
function klientiKlik(id) {
  const b = uzel({ dataset: { akce: 'smazKlienta', id: id } });
  b.closest = (s) => (s === '[data-akce]' ? b : null);
  posli(hKlienti, b);
}

klientiKlik('kc2');
/* Ptání zůstalo i po příchodu Undo (40-obchod.js, blok ZPET NA KARTU
   KLIENTA): karta drží cizí jméno, na něm visí cizí zakázky a cizí
   nabídky. Undo je druhá záchrana vedle plochy, ne místo ní. Ticho
   by tu prošlo i na modulu, který se vůbec nezeptal. */
assert.ok(dotaz, 'smazání karty klienta se musí zeptat, než se dotkne dat');
assert.ok(dotaz.polozky.filter(p => p.ano)[0], 'v dotazu musí být volba, která smaže');
odpoviedz('ano');
assert.equal(db.klienti.filter(k => k.id === 'kc2').length, 0, 'karta musí po smazání zmizet');
assert.deepEqual(db.klienti.map(k => k.id), ['kc1', 'kc3'], 'zbylé karty musí zůstat v pořadí');
assert.equal(je('zk-a', 'zakazky').klient, '', 'zakázka zůstala, ale je odvázaná');
assert.equal(je('zk-b', 'zakazky').klient, '', 'druhá zakázka zůstala, ale je odvázaná');
assert.equal(je('nk-a', 'nabidky').klient, '', 'nabídka zůstala, ale je odvázaná');
assert.ok(posledniHlaska().text.indexOf('Prostredni') >= 0,
  'hláška musí jmenovat kartu, která zmizela: ' + posledniHlaska().text);

stiskniUndo();
assert.deepEqual(db.klienti.map(k => k.id), klientiPred,
  'karta musí být zpět na SVÉM indexu, ne na konci: ' + JSON.stringify(db.klienti.map(k => k.id)));
assert.deepEqual(db.klienti[1], kc2Pred, 'Undo musí vrátit CELOU kartu, ne prázdný obal');
assert.equal(je('zk-a', 'zakazky').klient, 'kc2', 'zakázka se znovu připojila ke kartě');
assert.equal(je('zk-b', 'zakazky').klient, 'kc2', 'i druhá zakázka se připojila zpět');
assert.equal(je('nk-a', 'nabidky').klient, 'kc2', 'nabídka se znovu připojila ke kartě');
assert.equal(je('zk-c', 'zakazky').klient, 'kc1', 'cizí karta zůstala u svého klienta');
assert.ok(hlas.some(t => t.indexOf('Prostredni') >= 0 && t.indexOf('back') >= 0),
  'Undo musí říct nahlas, jaká karta je zpět: ' + JSON.stringify(hlas.slice(-2)));

/* DVĚ MAZÁNÍ ZA SEBOU, HROMÁDKA, NE JEDNO POLE. Týž vzor jako u zakázky
   a výdaje: stav v proměnné by držel jen poslední kartu a první by zůstal
   smazaný navždy, tiše. */
klientiKlik('kc1');
odpoviedz('ano');
klientiKlik('kc3');
odpoviedz('ano');
assert.deepEqual(db.klienti.map(k => k.id), ['kc2'], 'dvě karty jsou pryč');
stiskniUndo();
assert.deepEqual(db.klienti.map(k => k.id), ['kc2', 'kc3'], 'první Undo vrací POSLEDNÍ smazanou kartu');
assert.equal(db.klienti.filter(k => k.id === 'kc1').length, 0,
  'první karta zůstává smazaná, to je hromádka, ne jedno pole');
stiskniUndo();
assert.deepEqual(db.klienti.map(k => k.id), klientiPred,
  'druhé Undo musí vrátit i tu první, protože je tam hromádka');

console.log('OK: undo na mazání zakázky vrátí zakázku, platbu na původním místě, ' +
  'odváženou nabídku a slib, dvě smazané za sebou jdou vrátit obě, Undo v Inboxu ' +
  'vrátí zápis do hromádky i s jeho původní vazbou na zakázku, smazání výdaje je ' +
  'bez dialogu, Undo vrací celý záznam na jeho místo a dvě smazané výdaje za sebou ' +
  'jdou vrátit obě, a smazání karty klienta Undo vrátí na její původní místo v ' +
  'db.klienti i s odvázanými zakázkami a nabídkami');
