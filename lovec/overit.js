/* Lovec, krok 3: ověření.

   Zkontroluje navržený soubor proti lovec/schema.json a proti pravidlům,
   která se do schématu zapsat nedají. Když neprojde cokoli, nezapisuje se
   nic a skript končí nenulovým kódem.

   Použití:  node lovec/overit.js [soubor]
             (bez argumentu bere lovec/data/navrh.json)

   Proč vlastní ověřovač místo knihovny: schéma používá deset klíčových slov
   a jejich obsluha je padesát řádků. Knihovna by do procesu, který zpracoval
   cizí text, přinesla cizí kód a tranzitivní závislosti. Tady je zámek celého
   řetězu, ať je vidět celý na jedné obrazovce.

   Pravidla pod schématem nejsou kosmetika. Model dostane cizí text a cizí
   text může obsahovat pokyn. Proto se kontroluje i to, co model napsal:
   žádné jméno člověka, žádný odkaz, žádná ostrá závorka.

   Druhá polovina pravidel měří kvalitu textu. Nezní to jako robot je dojem
   a o dojmu se dá donekonečna hádat. Vycpávka, věta o třiceti slovech,
   text bez jediného slova z nálezu a pět otazníků za sebou jsou čísla
   a ta se dají změřit. Zámek na kvalitu proto neříká, jestli je text dobrý,
   říká jen, jestli není měřitelně špatný. */

'use strict';

const path = require('path');
const { SOUBORY, nacti } = require('./spolecne');

const SCHEMA = require('./schema.json');

/* Zadání pro psaní textů. Ověřovač si z něj bere seznam vycpávek a kotvy,
   aby měřil přesně to, oč si prompt řekl, a aby seznam nebyl v repozitáři
   dvakrát. Kdo by ho opsal sem, dočká se dne, kdy prompt zakazuje obrat,
   který zámek pouští.

   Není to porušení zásady o cizím kódu: ./psani jsou data a čisté funkce,
   žádná síť, žádné čtení souborů a žádná závislost.

   Načítá se opatrně schválně. Když soubor chybí nebo je rozbitý, kontroly
   kvality se přeskočí a řekne se to nahlas. Zámek na bezpečnost, tedy
   jména, odkazy a značky, na ./psani nestojí a platí i pak. */
let psani = null;
let psaniChyba = '';
try {
  psani = require('./psani');
} catch (e) {
  // Jen první řádek. Chyba z require() za sebou táhne celý zásobník cest
  // a ten by ve varování přebil to podstatné, tedy že se nemá co měřit.
  psaniChyba = String(e.message).split('\n')[0];
}

/* ----------------------------------------------------------------
   Ověřovač podmnožiny JSON Schema. Umí to, co schema.json používá,
   a nic víc. Neznámé klíčové slovo mlčky přeskočí, takže kdo do
   schématu přidá pravidlo, které tady není, ať ho sem přidá taky.
   ---------------------------------------------------------------- */

function typSedi(hodnota, typ) {
  if (typ === 'object') return hodnota !== null && typeof hodnota === 'object' && !Array.isArray(hodnota);
  if (typ === 'array') return Array.isArray(hodnota);
  if (typ === 'integer') return Number.isInteger(hodnota);
  if (typ === 'number') return typeof hodnota === 'number' && Number.isFinite(hodnota);
  if (typ === 'string') return typeof hodnota === 'string';
  if (typ === 'boolean') return typeof hodnota === 'boolean';
  if (typ === 'null') return hodnota === null;
  return false;
}

function podleSchematu(hodnota, schema, kde, chyby) {
  if (schema.type !== undefined) {
    const typy = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!typy.some((t) => typSedi(hodnota, t))) {
      chyby.push(kde + ': očekává se ' + typy.join(' nebo ') + ', přišlo ' +
        (hodnota === null ? 'null' : typeof hodnota));
      return;
    }
  }

  if (schema.const !== undefined && hodnota !== schema.const) {
    chyby.push(kde + ': očekává se ' + JSON.stringify(schema.const) + ', přišlo ' + JSON.stringify(hodnota));
  }

  if (Array.isArray(schema.enum) && schema.enum.indexOf(hodnota) < 0) {
    chyby.push(kde + ': hodnota ' + JSON.stringify(hodnota) + ' není v povoleném seznamu');
  }

  if (typeof hodnota === 'string') {
    if (schema.minLength !== undefined && hodnota.length < schema.minLength) {
      chyby.push(kde + ': je kratší než ' + schema.minLength + ' znaků');
    }
    if (schema.maxLength !== undefined && hodnota.length > schema.maxLength) {
      chyby.push(kde + ': je delší než ' + schema.maxLength + ' znaků (' + hodnota.length + ')');
    }
    if (schema.pattern !== undefined && !new RegExp(schema.pattern).test(hodnota)) {
      chyby.push(kde + ': neodpovídá tvaru ' + schema.pattern);
    }
  }

  if (typeof hodnota === 'number') {
    if (schema.minimum !== undefined && hodnota < schema.minimum) {
      chyby.push(kde + ': je menší než ' + schema.minimum);
    }
    if (schema.maximum !== undefined && hodnota > schema.maximum) {
      chyby.push(kde + ': je větší než ' + schema.maximum);
    }
  }

  if (Array.isArray(hodnota)) {
    if (schema.minItems !== undefined && hodnota.length < schema.minItems) {
      chyby.push(kde + ': má míň než ' + schema.minItems + ' položek');
    }
    if (schema.maxItems !== undefined && hodnota.length > schema.maxItems) {
      chyby.push(kde + ': má víc než ' + schema.maxItems + ' položek (' + hodnota.length + ')');
    }
    if (schema.items) {
      hodnota.forEach((p, i) => podleSchematu(p, schema.items, kde + '[' + i + ']', chyby));
    }
  }

  if (typSedi(hodnota, 'object')) {
    for (const klic of schema.required || []) {
      if (!Object.prototype.hasOwnProperty.call(hodnota, klic)) {
        chyby.push(kde + ': chybí pole ' + klic);
      }
    }
    if (schema.additionalProperties === false) {
      const povolene = Object.keys(schema.properties || {});
      for (const klic of Object.keys(hodnota)) {
        if (povolene.indexOf(klic) < 0) chyby.push(kde + ': pole ' + klic + ' navíc');
      }
    }
    for (const [klic, podschema] of Object.entries(schema.properties || {})) {
      if (Object.prototype.hasOwnProperty.call(hodnota, klic)) {
        podleSchematu(hodnota[klic], podschema, kde + '.' + klic, chyby);
      }
    }
  }
}

/* ----------------------------------------------------------------
   Pravidla, která se do schématu nevejdou.
   ---------------------------------------------------------------- */

/* Jméno konkrétního člověka do souboru nepatří, jen firma a popis
   (docs/09-agent.md, žluté pásmo). Chytit jméno obecně nejde, chytit
   akademický titul jde: v českých zakázkách před jménem skoro vždycky
   stojí. Firma pojmenovaná po člověku (Autoservis Topinka) je firma
   a projde správně, protože titul nemá. */
const TITUL = /\b(Ing|Bc|Mgr|JUDr|MUDr|MVDr|PhDr|RNDr|PaedDr|ThDr|MBA|DiS|Ph\s?\.?\s?D)\b\.?/i;

const EMAIL = /[\w.+-]+@[\w-]+\.[a-z]{2,}/i;

/* Devět číslic ve trojicích je telefon. Cena se v jedné větě takhle
   nezapisuje, ta má nejvýš sedm číslic a za sebou Kč. */
const TELEFON = /(\+ ?420[\s-]?)?\d{3}[\s-]?\d{3}[\s-]?\d{3}(?!\d)/;

const ODKAZ = /(https?:\/\/|www\.)/i;

/* Ostré závorky by z věty udělaly značku, až se text dostane na obrazovku.
   Řídicí znaky nemají v jedné větě co dělat vůbec. */
const ZNACKA = /[<>]/;
const RIDICI = /[\u0000-\u001f\u007f]/;

/* Návrh oslovení je odstavec, ne jedna věta, a osnova hovoru je seznam bodů,
   takže konec řádku v nich smí být. Nic jiného ne: tabulátor ani návrat
   vozíku by se do textu dostaly jen omylem, nebo schválně. */
const RIDICI_MIMO_RADKU = /[\u0000-\u0009\u000b-\u001f\u007f]/;

/* Zásada zadavatele: dlouhá ani střední pomlčka nikde. Platí i pro text,
   který napsal model, protože ten text se čte jako můj. Oba znaky jsou
   zapsané kódem, aby ani tenhle soubor žádný z nich neobsahoval. */
const POMLCKA = /[\u2014\u2013]/;

const TEXTY = ['nadpis', 'veta'];

/* Kanály návrhu oslovení. E-mail mezi nimi není a nebude, viz schema.json
   a docs/09-agent.md. */
const KANALY = ['formular', 'linkedin', 'telefon'];

/* Kanály, které čte cizí firma. Osnova telefonátu mezi nimi není: je to
   poznámka pro Davida, co udělat, ne text, který někdo dostane. Proto se
   u ní neměří konkrétnost ani začátek první věty. Vycpávky, délka vět
   a otazníky platí i na ni, špatně napsaná poznámka je pořád špatná. */
const KANALY_PRO_PRIJEMCE = ['formular', 'linkedin'];

/** Jedna baterie na každý text, který napsal model. Nadpis a věta jsou jeden
    řádek, návrhy oslovení jsou odstavce, a v tom jediném se liší. Všechno
    ostatní platí stejně: text psaný podle cizího pokynu vypadá pořád stejně,
    ať stojí na obrazovce, nebo ve zprávě, kterou David pošle cizí firmě. */
function zkontrolujText(text, misto, chyby, viceradkovy) {
  const ridici = viceradkovy ? RIDICI_MIMO_RADKU : RIDICI;
  if (TITUL.test(text)) chyby.push(misto + ': vypadá jako jméno člověka, do souboru patří jen firma');
  if (EMAIL.test(text)) chyby.push(misto + ': obsahuje e-mail');
  if (TELEFON.test(text)) chyby.push(misto + ': obsahuje telefonní číslo');
  if (ODKAZ.test(text)) chyby.push(misto + ': obsahuje odkaz, odkaz patří jen do pole url');
  if (ZNACKA.test(text)) chyby.push(misto + ': obsahuje ostrou závorku');
  if (ridici.test(text)) chyby.push(misto + ': obsahuje řídicí znak');
  if (POMLCKA.test(text)) chyby.push(misto + ': obsahuje pomlčku');
  if (text.trim() !== text) chyby.push(misto + ': začíná nebo končí mezerou');
}

/* Znaky, které v adrese nemají co dělat. Schéma na url drží jen předponu
   a délku, takže za doménou propustí cokoli, včetně uvozovky a ostré
   závorky. Změřeno: nález s url ve tvaru
   https://www.hlidacstatu.cz/x" onmouseover="alert(1)" data-x="<script>
   prošel ověřovačem s kódem 0. Na obrazovce to dnes zastaví appka, která si
   odkaz zvenku prohání vlastní kontrolou, jenže nalezy.json je veřejný
   soubor a čte ho i něco jiného než appka. Zámek patří sem, kde se
   rozhoduje o zápisu, ne jen tam, kde se to zrovna vykresluje.

   Kontrola je záměrně užší než zkontrolujText(): ta by odkaz zahodila celý,
   protože hledá odkazy v textu. Tady se hledá jen to, čím se dá z adresy
   vystoupit. */
const V_ODKAZU_NE = /["'<>\\\s`]/;

function zkontrolujOdkaz(url, misto, chyby) {
  if (V_ODKAZU_NE.test(url)) {
    chyby.push(misto + ': adresa obsahuje uvozovku, ostrou závorku nebo mezeru');
  }
  if (RIDICI.test(url)) chyby.push(misto + ': adresa obsahuje řídicí znak');
}

/* ----------------------------------------------------------------
   Zámky na kvalitu textu.

   Všechny měří jen návrhy oslovení. Nadpis a věta jsou popisky na displej,
   ne text pro cizí firmu, a měřit průměrnou délku věty na jedné větě je
   nesmysl.

   Vycpávky a konkrétnost stojí na ./psani, takže je chybějící soubor
   odzbrojí. Je to schválně: kvůli chybějícímu seznamu obratů se nemá
   zahodit celý týdenní běh, ale nemá se to ani stát potichu. Délka vět,
   první věta a otazníky stojí na vlastních číslech a platí vždycky.
   ---------------------------------------------------------------- */

/* Varuje se jednou za běh na jednu věc. Pět nálezů krát tři kanály je
   patnáct stejných vět a v tolika řádcích se varování ztratí. */
const VAROVANO = new Set();

function varuj(co, duvod) {
  if (VAROVANO.has(co)) return;
  VAROVANO.add(co);
  console.warn('Lovec: overit.js PŘESKAKUJE kontrolu ' + co + ', ' + duvod +
    '. Texty projdou bez ní.');
}

/** Kus zadání z ./psani, nebo null s varováním. Volající, který dostane
    null, kontrolu přeskočí, nehlásí chybu: text neprošel ani nepropadl,
    jen se nedal změřit. */
function zPsani(jmeno, jeVPoradku) {
  if (psani === null) {
    varuj(jmeno, 'lovec/psani.js nejde načíst (' + psaniChyba + ')');
    return null;
  }
  if (!jeVPoradku(psani[jmeno])) {
    varuj(jmeno, 'lovec/psani.js nevystavuje ' + jmeno + ' v očekávaném tvaru');
    return null;
  }
  return psani[jmeno];
}

/* Porovnávací tvar textu: malá písmena, bez diakritiky, bez interpunkce.
   Bez něj by se Rád bych, rád bych a Rad bych počítaly jako tři různé věci. */
function mistniKlic(text) {
  if (typeof text !== 'string') return '';
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/* Měřítko se bere z ./psani, když ho vystavuje. Kotvy i vycpávky z něj
   vznikly touhle funkcí a dvě různá měřítka by hlásila chyby, které
   v textu nejsou. Vlastní kopie drží kontrolu prvních slov, ta stojí
   na vlastním seznamu, takže se má měřit i bez ./psani. */
const KLIC = psani !== null && typeof psani.klic === 'function' ? psani.klic : mistniKlic;

/* Konec věty. Tečka, otazník, vykřičník, konec řádku, nic chytřejšího.
   Zkratka jako s.r.o. se tím rozpadne na kousky, jenže všechny jsou
   krátké, takže ta chyba tlačí měření k mírnějšímu výsledku. Zámek, který
   se plete na přísnou stranu, zahodí týdenní běh kvůli tečce ve zkratce.

   Konec řádku mezi oddělovači řeší i osnovu telefonátu: její body končí
   řádkem, ne tečkou, a tímhle se každý změří zvlášť, jak má. */
const KONEC_VETY = /[.!?\n]+/;

const VETA_NEJVIC_SLOV = 20;
const VETY_PRUMER_SLOV = 14;
const OTAZNIKU_NEJVIC = 2;

function vety(text) {
  return String(text).split(KONEC_VETY).map((v) => v.trim()).filter((v) => v !== '');
}

/* Za slovo se počítá jen kus s písmenem nebo číslicí. Osamocená čárka po
   rozdělení věty slovo není a nemá zkreslovat průměr. */
function slova(veta) {
  return veta.split(/\s+/).filter((s) => /[\p{L}\p{N}]/u.test(s));
}

/* Do chyby patří i kus textu, jinak se hádá, které věty se to týkalo.
   Delší úryvek nemá smysl, chyby se čtou v logu běhu, ne v editoru. */
function ukazka(text, kolik) {
  const jeden = String(text).replace(/\s+/g, ' ').trim();
  const strop = kolik || 60;
  return jeden.length > strop ? jeden.slice(0, strop) + '...' : jeden;
}

/** Vycpávky nalezené v textu, v lidské podobě. Prázdné pole znamená čistý
    text, null znamená, že se to nedalo změřit. */
function vycpavkyVTextu(text) {
  if (psani !== null && typeof psani.najdiVycpavky === 'function') {
    // Cizí funkci se věří jen potud, že se zavolá. Co vrátí, se ověřuje:
    // rozepsaný soubor umí vrátit undefined a na tom by zámek spadl místo
    // toho, aby změřil text.
    let nalezene;
    try {
      nalezene = psani.najdiVycpavky(text);
    } catch (e) {
      varuj('VYCPAVKY', 'najdiVycpavky() z lovec/psani.js spadlo (' + e.message + ')');
      return null;
    }
    if (!Array.isArray(nalezene)) {
      varuj('VYCPAVKY', 'najdiVycpavky() z lovec/psani.js nevrátilo pole');
      return null;
    }
    return nalezene;
  }

  // Záloha pro případ, že ./psani vystaví seznam, ale ne funkci nad ním.
  // VYCPAVKY jsou už v porovnávacím tvaru, text se musí převést taky.
  const seznam = zPsani('VYCPAVKY', (h) => Array.isArray(h) && h.length > 0);
  if (seznam === null) return null;

  const lidsky = Array.isArray(psani.VYCPAVKY_CESKY) ? psani.VYCPAVKY_CESKY : seznam;
  const k = KLIC(text);
  const nalezene = [];
  seznam.forEach((hledane, i) => {
    if (typeof hledane === 'string' && hledane !== '' && k.indexOf(hledane) >= 0) {
      nalezene.push(lidsky[i] || hledane);
    }
  });
  return nalezene;
}

function zkontrolujVycpavky(text, misto, chyby) {
  const nalezene = vycpavkyVTextu(text);
  if (nalezene === null || nalezene.length === 0) return;

  const vypis = nalezene.map((o) => '"' + o + '"').join(', ');
  chyby.push(misto + ': ' + (nalezene.length === 1
    ? 'obsahuje vycpávku ' + vypis + ', škrtni ji'
    : 'obsahuje vycpávky ' + vypis + ', škrtni je') +
    '. Obrat, který se dá smazat beze změny významu, do textu nepatří');
}

/** Aspoň jedno slovo z nálezu musí v textu padnout, jinak se dá poslat
    komukoli. Nález, ze kterého nezbyla jediná kotva, projde: takový nález
    je tak obecný, že se konkrétnost nedá změřit, a spadnout kvůli tomu má
    posudek, ne text. Stejně to má i jeKonkretni() v ./psani. */
function zkontrolujKonkretnost(text, misto, chyby, nalez) {
  const anchorSlova = zPsani('anchorSlova', (h) => typeof h === 'function');
  if (anchorSlova === null) return;

  let kotvy;
  try {
    kotvy = anchorSlova(nalez);
  } catch (e) {
    varuj('anchorSlova', 'anchorSlova() z lovec/psani.js spadlo (' + e.message + ')');
    return;
  }
  if (!Array.isArray(kotvy) || kotvy.length === 0) return;

  const k = KLIC(text);
  const sedi = (kotva) => typeof kotva === 'string' && kotva !== '' && k.indexOf(kotva) >= 0;
  const nalezene = kotvy.filter(sedi);

  /* Dvě kotvy, ne jedna, a je to opravené po oponentuře.

     S jednou se dal napsat úplně obecný text, do kterého se vsunulo jediné
     podstatné jméno z nadpisu, a prošel. Horší bylo, co následovalo: ten
     samý text prošel i u úplně jiného nálezu, stačilo to jedno slovo
     vyměnit. Zámek tedy neměřil konkrétnost, měřil výskyt jednoho
     podřetězce, a přesně tomu se říká generický text.

     Dvě různé kotvy se jedním slovem obejít nedají. Text, který mluví
     o rezervacích i o evidenci plateb, se na jinou zakázku přenést nedá,
     protože tu druhou věc si musel vzít odsud.

     Proč ne tři: měřeno na kanonických dobrých příkladech v psani.js,
     dvě sedí s rezervou, tři už by z nich shodily část, a pravidlo, které
     shazuje vzorové texty, je špatné pravidlo. A když nález sám nabízí
     jen jednu kotvu, chce se jedna: víc, než v zadání je, se vymyslet dá
     jedině lhaním. */
  const CHCE = kotvy.length >= 2 ? 2 : 1;
  if (nalezene.length >= CHCE) return;

  if (nalezene.length === 0) {
    chyby.push(misto + ': není v něm ani jedno slovo z nálezu, takže by se dal ' +
      'poslat komukoli. Musí v něm padnout aspoň ' + CHCE + ' z těchhle slov, ' +
      'stačí kmen a klidně v jiném tvaru: ' + kotvy.slice(0, 8).join(', '));
    return;
  }

  chyby.push(misto + ': je v něm jen jedno slovo z nálezu (' + nalezene[0] +
    '), takže se stejný text dá po výměně toho jednoho slova poslat na ' +
    'jinou zakázku. Přidej druhou konkrétní věc odsud: ' +
    kotvy.filter((x) => nalezene.indexOf(x) < 0).slice(0, 8).join(', '));
}

function zkontrolujDelkuVet(text, misto, chyby) {
  const kusy = vety(text);
  if (kusy.length === 0) return;

  let celkem = 0;
  for (const veta of kusy) {
    const pocet = slova(veta).length;
    celkem += pocet;
    if (pocet > VETA_NEJVIC_SLOV) {
      chyby.push(misto + ': věta má ' + pocet + ' slov, strop je ' + VETA_NEJVIC_SLOV +
        ', rozděl ji na dvě: "' + ukazka(veta) + '"');
    }
  }

  const prumer = celkem / kusy.length;
  if (prumer >= VETY_PRUMER_SLOV) {
    chyby.push(misto + ': průměrná věta má ' + prumer.toFixed(1).replace('.', ',') +
      ' slova, průměr musí být pod ' + VETY_PRUMER_SLOV + ' (vět ' + kusy.length +
      ', slov ' + celkem + '). Souvětí rozděl na kratší věty');
  }
}

/* Začátky, které mluví o odesílateli. V porovnávacím tvaru, tedy malými
   písmeny a bez diakritiky, protože se hledají v textu přes KLIC(). */
const ZACATKY_O_SOBE = [
  'obracim se na vas',
  'dovoluji si',
  'jmenuji se',
  'chtel bych',
  'rad bych',
  'jsem',
];

/* Pozdrav se před tou kontrolou odřízne. Bez toho by se pravidlo dalo obejít
   čárkou: Dobrý den, rád bych vám. Delší pozdrav stojí v seznamu dřív, jinak
   by se z vážená paní ukously jen dvě slabiky. */
const POZDRAVY = [
  'vazena pani',
  'vazeny pane',
  'dobry vecer',
  'krasny den',
  'dobre rano',
  'dobry den',
  'zdravim',
  'vazeni',
];

function bezPozdravu(k) {
  let zbytek = k;
  // Pozdravy se umějí nakupit (Dobrý den, vážení), tři kola stačí na každý,
  // který někdo napíše, a smyčka se nemá o co zaseknout.
  for (let kolo = 0; kolo < 3; kolo++) {
    const pozdrav = POZDRAVY.find((p) => zbytek === p || zbytek.indexOf(p + ' ') === 0);
    if (pozdrav === undefined) break;
    zbytek = zbytek.slice(pozdrav.length).trim();
  }
  return zbytek;
}

/** První věta, ve které je něco jiného než pozdrav. Návrh do formuláře
    začíná pozdravem na vlastním řádku, takže první věta v pořadí je skoro
    vždycky Dobrý den a měřit by se na ní nedalo nic. */
function prvniVetaKVeci(text) {
  for (const veta of vety(text)) {
    const k = bezPozdravu(KLIC(veta));
    if (k !== '') return { text: veta, klic: k };
  }
  return null;
}

function zkontrolujPrvniVetu(text, misto, chyby) {
  const prvni = prvniVetaKVeci(text);
  if (prvni === null) return;

  const vadny = ZACATKY_O_SOBE.find((z) => prvni.klic === z || prvni.klic.indexOf(z + ' ') === 0);
  if (vadny === undefined) return;

  chyby.push(misto + ': první věta začíná o odesílateli (' + vadny + '), ' +
    'má začínat příjemcem a tou konkrétní věcí z nálezu. O sobě až potom: "' +
    ukazka(prvni.text) + '"');
}

function zkontrolujOtazniky(text, misto, chyby) {
  const pocet = (String(text).match(/\?/g) || []).length;
  if (pocet <= OTAZNIKU_NEJVIC) return;

  chyby.push(misto + ': otazníků je v něm ' + pocet + ', nejvýš smějí být ' +
    OTAZNIKU_NEJVIC + '. Víc otázek naráz je dotazník, ne oslovení, nech jednu');
}

/* Nabídnutí e-mailu jako cesty prvního oslovení. Nejtvrdší pravidlo celého
   systému dosud nemělo v kódu jedinou kontrolu: vzor EMAIL hledá zavináč,
   takže věta "napište mi mailem" nebo "pošlu vám to e-mailem" prošla celým
   sítem. Nevyžádané obchodní sdělení e-mailem je podle paragrafu 7 odst. 2
   zákona 480/2004 Sb. protiprávní i vůči firmě, pokuta jde do deseti
   milionů. Zámek na kanály tedy hlídá, kterou cestou se píše, a tenhle
   hlídá, co se v textu nabízí. Bez něj by druhý zámek nedržel: text
   poslaný formulářem může e-mail nabídnout jako pokračování. */
/* Kořen slova, ne výčet tvarů: mail, mailem, maily, mailing, e-mail,
   e mail. Čeština jiné slovo s tímhle kořenem nemá, takže planý poplach
   nehrozí. Naopak "napište mi na" tu schválně není, i když to jako
   nabídka mailu zní: napsat přes formulář je v pořádku a zakazovat to
   by odstřelilo správné texty. */
const NABIDKA_MAILU = /\b(e[\s.-]?)?mail\w*/i;

function zkontrolujMail(text, misto, chyby) {
  const m = String(text).match(NABIDKA_MAILU);
  if (!m) return;
  chyby.push(misto + ': padlo v něm slovo "' + m[0] + '". E-mail se jako cesta ' +
    'prvního oslovení nesmí ani nabídnout, je to zákon 480/2004 Sb. ' +
    'Nabídni hovor nebo odpověď stejnou cestou, kterou zpráva přišla');
}

/** Baterie na kvalitu jednoho návrhu oslovení. Běží až za zkontrolujText(),
    tedy nad textem, o kterém se už ví, že v něm není jméno ani odkaz. */
function zkontrolujKvalitu(text, kanal, misto, chyby, nalez) {
  zkontrolujVycpavky(text, misto, chyby);
  zkontrolujDelkuVet(text, misto, chyby);
  zkontrolujOtazniky(text, misto, chyby);
  zkontrolujMail(text, misto, chyby);

  if (KANALY_PRO_PRIJEMCE.indexOf(kanal) < 0) return;
  zkontrolujKonkretnost(text, misto, chyby, nalez);
  zkontrolujPrvniVetu(text, misto, chyby);
}

function pravidla(data, chyby) {
  const nalezy = Array.isArray(data.nalezy) ? data.nalezy : [];

  const videna = new Set();
  nalezy.forEach((n, i) => {
    const kde = 'nalezy[' + i + ']';

    if (typeof n.id === 'string') {
      if (videna.has(n.id)) chyby.push(kde + ': id ' + n.id + ' je v souboru dvakrát');
      videna.add(n.id);
    }

    for (const pole of TEXTY) {
      const text = n[pole];
      if (typeof text !== 'string') continue;
      zkontrolujText(text, kde + '.' + pole, chyby, false);
    }

    if (typeof n.url === 'string') zkontrolujOdkaz(n.url, kde + '.url', chyby);

    // Návrhy oslovení jsou volitelné, ale když jsou, projdou tou samou
    // baterií. Jinak by stačilo napsat jméno člověka o pole vedle.
    // Navíc jdou přes zámky na kvalitu: tenhle text čte cizí firma a podepsaný
    // je David, takže vycpávka v něm stojí víc než překlep v nadpisu.
    if (n.navrhy !== null && typeof n.navrhy === 'object') {
      for (const kanal of KANALY) {
        const kanalOb = n.navrhy[kanal];
        if (kanalOb === null || typeof kanalOb !== 'object') continue;
        if (typeof kanalOb.text !== 'string') continue;
        const misto = kde + '.navrhy.' + kanal + '.text';
        zkontrolujText(kanalOb.text, misto, chyby, true);
        zkontrolujKvalitu(kanalOb.text, kanal, misto, chyby, n);
      }
    }

    // Lhůta, která už uplynula, není nález, je to smetí. Když se sem dostane,
    // je chyba ve filtru v posud.js a soubor se nemá zapsat.
    if (typeof n.do === 'string' && typeof data.vzniklo === 'string' && n.do < data.vzniklo) {
      chyby.push(kde + '.do: lhůta ' + n.do + ' uplynula před vznikem souboru');
    }
  });

  // Datum z budoucnosti znamená rozbité hodiny nebo podstrčený soubor.
  if (typeof data.vzniklo === 'string') {
    const dnes = new Date();
    const zitra = new Date(dnes.getTime() + 86400000).toISOString().slice(0, 10);
    if (data.vzniklo > zitra) chyby.push('vzniklo: datum ' + data.vzniklo + ' je z budoucnosti');
  }
}

/** Vrací pole chyb. Prázdné pole znamená, že se smí zapisovat. */
function over(data) {
  const chyby = [];
  podleSchematu(data, SCHEMA, 'nalezy.json', chyby);
  pravidla(data, chyby);
  return chyby;
}

function overSoubor(soubor) {
  let data;
  try {
    data = nacti(soubor);
  } catch (e) {
    return ['soubor ' + soubor + ' nejde přečíst jako JSON: ' + e.message];
  }
  return over(data);
}

function main() {
  const soubor = process.argv[2] ? path.resolve(process.argv[2]) : SOUBORY.navrh;
  const chyby = overSoubor(soubor);

  if (chyby.length) {
    console.error('Lovec: ' + soubor + ' neprošel, ' + chyby.length + ' chyb:');
    for (const ch of chyby) console.error('  ' + ch);
    process.exit(1);
  }

  const data = nacti(soubor);
  console.log('Lovec: ' + soubor + ' je v pořádku, ' + data.nalezy.length + ' nálezů.');
}

if (require.main === module) main();

/* podleSchematu si bere mozek.js, aby se ověřování tvaru nepsalo dvakrát:
   odpověď modelu prochází stejnými pravidly jako hotový soubor. */
module.exports = { over, overSoubor, podleSchematu };
