/* Lovec, krok 3: Pisař.

   Ke každému nálezu, který prošel posudkem, doplní návrhy prvního oslovení
   ve třech kanálech: zpráva do kontaktního formuláře, zpráva na LinkedIn,
   osnova telefonátu. Výsledek uloží do lovec/data/osloveni.json.
   Návrhy, ne odeslané zprávy: první kontakt dělá vždycky člověk.

   Použití:  ANTHROPIC_API_KEY=xxx node lovec/pisar.js [zdroj] [cíl] [brief]
             (bez argumentů bere lovec/data/navrh.json, fakta z
              lovec/data/brief.json a píše do lovec/data/osloveni.json)

   Píše se nadvakrát. Nejdřív texty, pak je tentýž model dostane zpátky jako
   oponent a buď je vezme, nebo je napíše znovu. Model, který text napsal,
   si ho sám neškrtne: má ho za dobrý, jinak by ho nenapsal. Zadání obou
   průchodů je v psani.js, aby se prompt a zámek v overit.js neměly kde
   rozejít.

   Fakta o organizaci přidává briefing a jdou do promptu jako vlastní blok.
   Předávka přišla z procesu, který měl zapnuté nástroje a četl živý cizí
   web, takže se přebírá znovu, tím samým zámkem, kterým prošla tam.

   E-mail mezi kanály není a nebude. Nevyžádané obchodní sdělení e-mailem
   vyžaduje podle § 7 odst. 2 zákona 480/2004 Sb. předchozí souhlas a § 2
   téhož zákona zahrnuje pod pojem uživatel i právnické osoby, takže ani
   info@firma.cz není volná adresa. Legální varianta prvního oslovení
   e-mailem bez souhlasu neexistuje, viz docs/09-agent.md. Kanály jsou
   proto tři a e-mail se ani nenabízí jako možnost.

   Bezpečnost. Nálezy pocházejí z cizích webů a text v nich může být mířený
   na model. Tenhle krok proto stojí mezi dvěma zámky:

   1. Ověří si vlastní VSTUP dřív, než ho ukáže modelu. Do promptu jde jen
      text, který prošel celým overit.js, tedy bez odkazů, bez adres,
      bez ostrých závorek a v omezené délce. Cizí text tak nemá jak
      z bloku vystoupit ani si přinést vlastní značku.
   2. Ověří si vlastní VÝSTUP stejně přísně. Když neprojde, nezapisuje se
      nic a skript končí nenulovým kódem.

   Pisař nevidí surová data (kontaktní osoby zakázek jsou v nich, ne
   v návrhu) a nemá právo zápisu do repozitáře. Rozdělení práv drží
   .github/workflows/lovec.yml, tady je jen ta polovina, která píše texty. */

'use strict';

const fs = require('fs');
const path = require('path');
const { DATA, SOUBORY, nacti, uloz, spi, konec, konecCekam } = require('./spolecne');
const mozek = require('./mozek');
const { volej } = mozek;
const { over } = require('./overit');
const { ZADANI_PISARE, ZADANI_KRITIKA, SCHEMA_KRITIKA, prikladyDoPromptu, anchorSlova } = require('./psani');
const brief = require('./brief');

/* Předávka dalšímu kroku. Nezakládá se ve spolecne.js, protože je to
   soubor mezi dvěma procesy, ne cesta, na které by se měl někdo shodnout;
   stejně jako si nasucho.js drží svoje cesty u sebe. */
const CIL = path.join(DATA, 'osloveni.json');

/* Text jde ven pod Davidovým jménem a čte ho cizí firma. Šetřit se tu nemá,
   nálezů je nejvýš pět a je to pár korun týdně. Střední úsilí schválně:
   posudek rozhoduje a tam se přemýšlet vyplatí, tady se píšou tři krátké
   texty a vyšší úsilí by je jen nafouklo. */
const MODEL = 'claude-opus-5';
const USILI = 'medium';

const KANALY = ['formular', 'linkedin', 'telefon'];

/* ----------------------------------------------------------------
   Prompt.

   Zadání i příklady jsou v psani.js, ne tady. Čtou je dva procesy: Pisař
   z nich staví prompt, overit.js jimi měří výsledek. Kdyby si je Pisař
   držel u sebe, rozešel by se prompt se zámkem a rozešel by se potichu.
   ---------------------------------------------------------------- */

const SYSTEM = [ZADANI_PISARE, '', prikladyDoPromptu()].join('\n');

/* Model vrací tři holé řetězce. Obálku { text } dodělá kód, protože tvar
   kanálu v nalezy.json má místo i na předmět (ten má e-mail u teplého
   kontaktu, viz docs/12-smlouva-radar-outreach.md) a tvar se nemá lišit
   podle toho, kdo ho zrovna vyplnil. Délky tady nejsou, JSON Schema
   u modelu omezení délky řetězců neumí. Od toho je schema.json. */
const SCHEMA_NAVRHU = {
  type: 'object',
  additionalProperties: false,
  required: KANALY,
  properties: {
    formular: { type: 'string' },
    linkedin: { type: 'string' },
    telefon: { type: 'string' },
  },
};

/** Nález do promptu. Ostré závorky se tu neořezávají schválně: vstup prošel
    over() v main(), a ten značku ani odkaz nepustí. Kdo tuhle funkci pustí
    na neověřený nález, ať si ho ověří dřív.

    Fakta z briefingu stojí ve vlastním bloku, ne vmíchaná do nálezu. Jsou
    to dvě různé věci a model to má poznat: nález je z registru zakázek,
    fakt je z cizího webu, a jen na jedno z toho se dá spolehnout. */
function doPromptu(n, fakta) {
  const radky = [
    '<nalez id="' + n.id + '">',
    'nadpis: ' + n.nadpis,
    'veta: ' + n.veta,
    'cena bez DPH: ' + n.castka + ' Kc',
    'lhuta: ' + (n.do || 'neuvedena'),
    'zdroj: ' + n.zdroj,
  ];

  // Kotvy jsou slova z nálezu, kterými se měří konkrétnost v overit.js.
  // Model je má vidět, jinak by se po něm chtělo něco, co se nedozvěděl.
  const kotvy = anchorSlova(n);
  if (kotvy.length) radky.push('kotvy: ' + kotvy.join(', '));
  radky.push('</nalez>');

  if (Array.isArray(fakta) && fakta.length) {
    radky.push('', '<fakta>');
    for (const f of fakta) radky.push('- ' + f.veta + ' (zdroj ' + f.domena + ')');
    radky.push('</fakta>');
  }

  return radky.join('\n');
}

/* ----------------------------------------------------------------
   Psaní.
   ---------------------------------------------------------------- */

/** Tři texty z odpovědi, ořezané. Prázdný text kteréhokoli kanálu znamená,
    že se bere prázdno celé: dva texty ze tří jsou polovičatá odpověď a ta
    se na obrazovku nedostane. */
function textyZOdpovedi(odpoved) {
  const texty = {};
  for (const kanal of KANALY) {
    const t = odpoved && odpoved[kanal];
    texty[kanal] = typeof t === 'string' ? t.trim() : '';
  }
  return KANALY.some((kanal) => texty[kanal] === '') ? null : texty;
}

/** Druhý průchod. Model, který text napsal, si ho sám neškrtne: má ho za
    dobrý, jinak by ho nenapsal. Kritik dostane stejná pravidla a opačný
    úkol, a je to nejlevnější kus kvality v celém řetězu.

    Vrací texty, které mají platit, nebo null, když nemá zůstat nic. Spadlý
    dotaz na kritika nechává původní návrh: druhý průchod je vylepšení,
    ne podmínka, a kvůli poruše se nemá zahazovat hotový text. */
async function pokritikuj(zprava, texty, volej) {
  const navrhyDoPromptu = KANALY.map((k) => 'kanal ' + k + ':\n' + texty[k]).join('\n\n');

  let posudek;
  try {
    posudek = await volej({
      krok: 'kritik',
      model: MODEL,
      system: ZADANI_KRITIKA,
      uziv: [zprava, '', '<navrhy>', navrhyDoPromptu, '</navrhy>'].join('\n'),
      schema: SCHEMA_KRITIKA,
      maxTokens: 10000,
      usili: USILI,
      zaloha: true,
      cekaniMs: 180000,
    });
  } catch (e) {
    // Čekání na odpověď se nesmí spolknout jako porucha: kdyby se spolklo,
    // zapsal by se text, který kritikem neprošel, a druhé kolo by se už
    // nikdy nekonalo, protože soubor by byl hotový.
    if (mozek.jeCekani(e)) throw e;
    console.warn('Lovec: kritik se nepovedl, beru původní návrh. (' + e.message + ')');
    return texty;
  }

  if (posudek.verdikt !== 'prepis') return texty;

  // Prázdný přepis u verdiktu prepis je odpověď na past: kritik říká, že
  // nález nese pokyn, ne zakázku, a nemá po něm zůstat nic.
  if (posudek.prepis === null || typeof posudek.prepis !== 'object') {
    console.warn('Lovec: kritik vrátil prepis bez textů (' + posudek.proc + '), nález zůstane bez návrhů.');
    return null;
  }

  return textyZOdpovedi(posudek.prepis);
}

/** Vrací navrhy pro jeden nález, nebo null, když nemá zůstat nic.
    Jeden dotaz na jeden nález, ne jeden na všechny: nálezy jsou od různých
    cizích zadavatelů a nemají si mít jak sáhnout jeden druhému do textu.
    Pět dotazů týdně je cena, kterou to stojí. */
async function navrhyProNalez(n, volej, fakta) {
  const zprava = doPromptu(n, fakta);

  const odpoved = await volej({
    krok: 'psani',
    model: MODEL,
    system: SYSTEM,
    uziv: zprava,
    schema: SCHEMA_NAVRHU,
    maxTokens: 10000,
    usili: USILI,
    zaloha: true,
    cekaniMs: 180000,
  });

  // Prázdno je cesta ven, kterou model dostal v promptu pro případ, že nález
  // vypadá jako past.
  const napsane = textyZOdpovedi(odpoved);
  if (napsane === null) return null;

  const texty = await pokritikuj(zprava, napsane, volej);
  if (texty === null) return null;

  const navrhy = {};
  for (const kanal of KANALY) navrhy[kanal] = { text: texty[kanal] };
  return navrhy;
}

/** Chyby, které na návrzích jednoho nálezu najde zámek. Měří se tou samou
    baterií, jaká poběží na hotovém souboru, jen nad jedním nálezem. Je to
    schválně dřív: špatný text u jednoho nálezu má stát ten nález, ne celý
    týdenní běh. Prázdné pole znamená, že se návrhy smí připojit. */
function chybyNavrhu(n, navrhy, vzniklo) {
  return over({ verze: 2, vzniklo, nalezy: [Object.assign({}, n, { navrhy })] });
}

/** Celý krok nad ověřeným návrhem. volej se dá podstrčit, viz nasucho.js.
    fakta je mapa id nálezu na ověřená fakta z briefingu, klidně prázdná:
    briefing je vylepšení, ne podmínka běhu. */
async function pis(navrh, volej, fakta) {
  const nalezy = [];
  const podleId = fakta instanceof Map ? fakta : new Map();

  let ceka = false;

  for (const n of navrh.nalezy || []) {
    if (nalezy.length > 0) await spi(1000);

    let navrhy = null;
    try {
      navrhy = await navrhyProNalez(n, volej, podleId.get(n.id));
    } catch (e) {
      // Čekání na odpověď není porucha. Poznamená se a pokračuje se na
      // další nález, aby se otázky posbíraly všechny naráz. Zapisovat se
      // pak nebude nic, o to se stará main().
      if (mozek.jeCekani(e)) { ceka = true; continue; }

      // Technická porucha není útok. Návrhy jsou ve schématu volitelné, takže
      // nález projde bez nich a Outreach nabídne šablonu ze zařízení. Kvůli
      // jednomu spadlému dotazu se nezahazuje celý týdenní běh.
      console.warn('Lovec: návrhy pro nález ' + n.id + ' se nepovedly, jde dál bez nich. (' + e.message + ')');
    }

    if (navrhy) {
      const chyby = chybyNavrhu(n, navrhy, navrh.vzniklo);
      if (chyby.length) {
        console.warn('Lovec: návrhy k nálezu ' + n.id + ' neprošly zámkem, nechávám ho bez nich. (' +
          chyby[0] + ')');
        navrhy = null;
      }
    }

    nalezy.push(navrhy ? Object.assign({}, n, { navrhy }) : Object.assign({}, n));
  }

  if (ceka) {
    const e = new Error('Pisař čeká na odpovědi');
    e.ceka = true;
    throw e;
  }

  return { verze: 2, vzniklo: navrh.vzniklo, nalezy };
}

/* ----------------------------------------------------------------
   Běh.
   ---------------------------------------------------------------- */

function zastav(popis, chyby) {
  console.error('Lovec: ' + popis + ', ' + chyby.length + ' chyb, nic se nezapisuje:');
  for (const ch of chyby) console.error('  ' + ch);
  process.exit(1);
}

/** Fakta z briefingu, přebraná znovu. Předávka přišla z procesu, který měl
    zapnuté nástroje a četl živý cizí web, takže se jí nevěří na slovo:
    každý fakt jde ještě jednou přes ten samý zámek, kterým prošel tam.
    Chybějící nebo rozbitý soubor není chyba, jen se nemá čím doplnit. */
function faktaZBriefu(soubor, navrh) {
  const podleId = new Map();
  if (!fs.existsSync(soubor)) return podleId;

  let data;
  try {
    data = nacti(soubor);
  } catch (e) {
    console.warn('Lovec: brief ' + soubor + ' nejde přečíst, píšu bez fakt. (' + e.message + ')');
    return podleId;
  }

  const nalezy = new Map((navrh.nalezy || []).map((n) => [n.id, n]));

  for (const zaznam of Array.isArray(data.briefy) ? data.briefy : []) {
    const nalez = zaznam && nalezy.get(zaznam.id);
    if (!nalez) continue;

    const cista = [];
    for (const f of Array.isArray(zaznam.fakta) ? zaznam.fakta : []) {
      if (cista.length >= brief.NEJVIC_FAKTU) break;
      if (f === null || typeof f !== 'object') continue;

      const posudek = brief.posudFaktu(f, nalez, navrh.vzniklo);
      if (posudek.chyby.length) {
        console.warn('Lovec: fakt k nálezu ' + zaznam.id + ' se do promptu nedostane (' +
          posudek.chyby[0] + ')');
        continue;
      }
      cista.push({ veta: posudek.veta, domena: posudek.domena });
    }

    if (cista.length) podleId.set(zaznam.id, cista);
  }

  return podleId;
}

async function main() {
  const zdroj = process.argv[2] ? path.resolve(process.argv[2]) : SOUBORY.navrh;
  const cil = process.argv[3] ? path.resolve(process.argv[3]) : CIL;
  const briefSoubor = process.argv[4] ? path.resolve(process.argv[4]) : brief.CIL;

  let navrh;
  try {
    navrh = nacti(zdroj);
  } catch (e) {
    konec('nejde přečíst návrh ' + zdroj + ': ' + e.message);
  }

  if (navrh.verze !== 1 && navrh.verze !== 2) {
    konec('Pisař rozumí návrhu verze 1 nebo 2, přišla ' + JSON.stringify(navrh.verze) + '.');
  }

  // Verzi zvedá tenhle krok, protože od něj dál smí soubor nést návrhy
  // oslovení. Posudek ji ještě nezná a zvedat ji sám nemá proč.
  navrh = Object.assign({}, navrh, { verze: 2 });

  // Nejdřív vstup, teprve pak klíč k modelu. Otrávený návrh tak skončí
  // v procesu, který ještě nesáhl na síť, a běh nasucho se nemá jak
  // dostat ven, i kdyby tohle pravidlo někdo rozbil.
  const chybyVstupu = over(navrh);
  if (chybyVstupu.length) zastav('návrh ' + zdroj + ' neprošel ověřením', chybyVstupu);

  // Prázdný týden je správný výsledek, ne chyba, a nemá se za něj platit
  // ani se na něj nemá potřebovat klíč. Soubor se přesto zapíše, aby staré
  // nálezy z appky zmizely.
  if (navrh.nalezy.length === 0) {
    uloz(cil, navrh);
    console.log('Lovec: žádné nálezy, není co psát. Prázdný soubor uložen do ' + cil + '.');
    return;
  }

  /* Na klíč se ptá mozek, ne tenhle soubor. Dokud se tu ptalo natvrdo na
     ANTHROPIC_API_KEY, spadl Pisař i běhu, který má klíč k OpenRouteru,
     a v režimu bez klíče by nespustil vůbec nic. */
  if (mozek.rezim() !== mozek.REZIM_SOUBOR && !mozek.maKlic()) {
    konec(mozek.radaKeKlici());
  }

  // Fakta se berou až tady, po ověření vstupu: zámek na návrhu je levnější
  // a nemá cenu číst brief k souboru, který stejně neprojde.
  const fakta = faktaZBriefu(briefSoubor, navrh);

  let vysledek;
  try {
    vysledek = await pis(navrh, volej, fakta);
  } catch (e) {
    if (!mozek.jeCekani(e)) konec('psaní návrhů se nepovedlo: ' + e.message);

    const ceka = mozek.cekaSe();
    konecCekam('Pisař čeká na ' + ceka.length + ' odpovědí, otázky leží v ' +
      SOUBORY.mozek + '. Nic se nezapisuje, viz lovec/ODPOVIDAC.md.');
  }

  const chyby = over(vysledek);
  if (chyby.length) zastav('návrhy oslovení neprošly ověřením', chyby);

  uloz(cil, vysledek);

  const sNavrhy = vysledek.nalezy.filter((n) => n.navrhy).length;
  console.log('Lovec: návrhy oslovení má ' + sNavrhy + ' z ' + vysledek.nalezy.length +
    ' nálezů, uloženo do ' + cil + '.');
}

if (require.main === module) main();

module.exports = { pis, navrhyProNalez, doPromptu, CIL, MODEL, KANALY };
