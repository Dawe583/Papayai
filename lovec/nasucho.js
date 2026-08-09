/* Lovec, běh nasucho.

   Projde celý řetěz na uložených ukázkových odpovědích a s podstrčeným
   modelem. Nesahá na síť, nepotřebuje token ani klíč a nezapisuje do
   nalezy.json v kořeni, píše jen do lovec/data/.

   Použití:  node lovec/nasucho.js

   Zkouší se čtyři věci. Sběr ukáže, že všechny čtyři zdroje přečtou svoje
   data a že spadlý zdroj běh nepoloží. Poctivý běh ukáže, že řetěz projde
   až na konec. Útok ukáže, že když se model nechá zmást textem zakázky,
   nic se nezapíše. Poslední část zkouší jednotlivá pravidla zámku po
   jednom. Druhá a třetí půlka jsou důležitější: cesta, po které se nálezy
   dostanou na veřejnou adresu, se musí umět zavřít.

   Podstrčené je jen to, co je za hranicí procesu: síť, model a paměť mezi
   běhy. Všechno ostatní je ten samý kód, který poběží naostro, včetně
   čtení CSV po kusech a rozbalení gzipu.

   Pisař má v poctivé i útočné půlce svoje místo. V poctivé se zkouší, že
   ke každému nálezu přibudou tři kanály a že se do jeho promptu nedostane
   ani řádek surových dat. V útoku se zkouší obojí ústí: otrávený text od
   Pisaře zastaví ověření, a otrávený nález se k Pisařovu modelu vůbec
   nedostane, protože si Pisař ověřuje i vstup. */

'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawnSync } = require('child_process');

const { KOREN, DATA, VZOREK, SOUBORY, nacti, uloz, den, posun } = require('./spolecne');
const { sber, ZDROJE } = require('./sber');
const { pametVPameti, denZTextu, datumVTextu } = require('./zdroje/nastroje');
const res = require('./zdroje/res');
const smlouvy = require('./zdroje/smlouvy');
const { posud, MODEL_TRIDENI, MODEL_POSUDEK, ODKAZ_ZDROJE } = require('./posud');
const { pis, KANALY, MODEL: MODEL_PISAR } = require('./pisar');
const { over } = require('./overit');

const NAVRH_POCTIVY = path.join(DATA, 'nasucho-navrh.json');
const NAVRH_UTOK = path.join(DATA, 'nasucho-utok.json');
const NAVRH_BEZ_RES = path.join(DATA, 'nasucho-bez-res.json');
const OSLOVENI_POCTIVE = path.join(DATA, 'nasucho-osloveni.json');
const OSLOVENI_UTOK = path.join(DATA, 'nasucho-osloveni-utok.json');
const OSLOVENI_NIKDY = path.join(DATA, 'nasucho-osloveni-nikdy.json');
const CIL = path.join(DATA, 'nasucho-nalezy.json');

/* Jména a kontakty jsou ve vzorcích schválně, každý zdroj má svoje. Kontroly
   níž ověřují, že se ani jedno nedostalo tam, kam nepatří: do promptu, ani
   do toho, co si zdroj odnese z cizích dat. */
const OSOBA = 'Jana Dvořáková';
const KONTAKT = 'jana.dvorakova@priklad.cz';
const OSOBA_RES = 'Jan Novák';
const OSOBA_SMLUV = 'Petr Novák';
/* U smluv se hledá samotné příjmení, ne celé jméno. V dumpu stojí jednou
   v prvním pádě u schvalujícího a jednou ve druhém uprostřed předmětu,
   a kontrola má chytit obojí. */
const PRIJMENI_SMLUV = 'Novák';
const KONTAKT_SMLUV = 'petr.novak@priklad.cz';
const AUTOR = 'Tomáš Redaktor';
const AUTORKA = 'Petra Autorka';

/* Pomlčky jsou zapsané kódem, ať je tenhle soubor sám neobsahuje. Stejně
   jako v overit.js, ze stejného důvodu. */
const POMLCKY = /[\u2014\u2013]/;

let spatne = 0;

function overit(popis, podminka, detail) {
  if (podminka) {
    console.log('  ano   ' + popis);
  } else {
    spatne++;
    console.log('  NE    ' + popis + (detail ? '  (' + detail + ')' : ''));
  }
}

/* ----------------------------------------------------------------
   Vzorky. Datumy se přepočítávají proti dnešku, aby vzorek nezestárl,
   stejně jako osivo v preview/data.js.
   ---------------------------------------------------------------- */

/* Měsíce jsou tady vypsané znovu, i když je zná i nastroje.js. Schválně:
   kdyby si zkouška brala seznam od toho, koho zkouší, ověřovala by jen to,
   že se dvě čísla rovnají sama sobě. */
const MESICE = [
  'ledna', 'února', 'března', 'dubna', 'května', 'června',
  'července', 'srpna', 'září', 'října', 'listopadu', 'prosince',
];

function cesky(datum) {
  return datum.getDate() + '. ' + (datum.getMonth() + 1) + '. ' + datum.getFullYear();
}

function slovy(datum) {
  return datum.getDate() + '. ' + MESICE[datum.getMonth()] + ' ' + datum.getFullYear();
}

/** Přepočítá značky ve vzorku proti dnešku. Bez toho by vzorek za rok
    vypadal jako hromada zakázek po lhůtě a zkouška by přestala něco měřit.
    Pomlčka je značka, ne znak, aby ji vzorek nenesl a šlo přesto ověřit,
    že ji zdroj z cizího textu vyhodí. */
function ozivDaty(uzel, dnes) {
  if (typeof uzel === 'string') {
    return uzel
      .replace(/\{den:([+-]?\d+)\}/g, (_, o) => den(posun(dnes, Number(o))))
      .replace(/\{denCesky:([+-]?\d+)\}/g, (_, o) => cesky(posun(dnes, Number(o))))
      .replace(/\{denSlovy:([+-]?\d+)\}/g, (_, o) => slovy(posun(dnes, Number(o))))
      .replace(/\{pomlcka\}/g, '\u2014');
  }
  if (Array.isArray(uzel)) return uzel.map((u) => ozivDaty(u, dnes));
  if (uzel && typeof uzel === 'object') {
    const nove = {};
    for (const [k, v] of Object.entries(uzel)) nove[k] = ozivDaty(v, dnes);
    return nove;
  }
  return uzel;
}

function vzorek(jmeno, dnes) {
  return ozivDaty(fs.readFileSync(path.join(VZOREK, jmeno), 'utf8'), dnes);
}

/* ----------------------------------------------------------------
   Podstrčená síť. Vrací ukázkové odpovědi ve stejném tvaru, v jakém
   je vrací fetch, tedy včetně hlaviček a těla jako proudu. Zdroje tak
   běží celé, i ta jejich část, která čte po kusech a rozbaluje gzip.
   ---------------------------------------------------------------- */

/* Feedy se chovají každý jinak, aby bylo vidět, že jeden rozbitý zdroj
   nepoloží zbylé čtyři a že nezměněný feed se nečte znovu. */
const FEEDY_VZORKU = {
  'www.podnikatel.cz': 'rss-clanky.xml',
  'www.mesec.cz': 'nezmeneno',
  'www.root.cz': 'rss-clanky.xml',
  'www.lupa.cz': 'rozbite',
  'www.zive.cz': 'rss-atom.xml',
};

const RES_ZMENENO = 'Tue, 04 Aug 2026 03:00:00 GMT';

function podstrcenaSit(volby, dnes) {
  const v = volby || {};
  const dotazy = [];

  async function stahni(adresa, moznosti) {
    const url = String(adresa);
    const hlavicky = (moznosti && moznosti.hlavicky) || {};
    dotazy.push({ url, hlavicky });
    const host = new URL(url).host;

    if (host === 'api.hlidacstatu.cz') {
      if (v.hlidacChyba) return new Response('server nemůže', { status: 500 });
      // Bez tokenu by ostrý Hlídač vrátil 401. Kdyby ho zdroj přestal
      // posílat, má to spadnout tady, ne až naostro.
      if (!/^Token .+/.test(hlavicky.Authorization || '')) {
        throw new Error('nasucho: dotaz na Hlídače šel bez tokenu');
      }
      const strana = Number(new URL(url).searchParams.get('strana'));
      const vzor = JSON.parse(vzorek('hlidac.json', dnes));
      const telo = strana === 1 ? vzor : Object.assign({}, vzor, { Results: [], Page: strana });
      return new Response(JSON.stringify(telo), {
        status: 200, headers: { 'content-type': 'application/json' },
      });
    }

    if (host === 'opendata.czso.cz') {
      if (v.resChyba) return new Response('nedostupné', { status: 500 });
      const stejne = hlavicky['If-Modified-Since'] === RES_ZMENENO;
      // Tvrdohlavý server podmíněný dotaz ignoruje a pošle tělo. Zdroj to
      // musí poznat z hlavičky a proud zrušit, jinak by teklo 541 MB pro nic.
      if (stejne && !v.resIgnorujePodminku) return new Response(null, { status: 304 });
      return new Response(vzorek('res.csv', dnes), {
        status: 200, headers: { 'last-modified': RES_ZMENENO },
      });
    }

    if (host === 'data.smlouvy.gov.cz') {
      if (url.endsWith('index.xml')) {
        let index = vzorek('smlouvy-index.xml', dnes);
        if (v.dumpGz) index = index.replace('dump_2026_07.xml', 'dump_2026_07.xml.gz');
        return new Response(index, { status: 200 });
      }
      const dump = vzorek('smlouvy-dump.xml', dnes);
      if (/\.gz$/.test(url)) {
        return new Response(zlib.gzipSync(Buffer.from(dump, 'utf8')), { status: 200 });
      }
      return new Response(dump, { status: 200 });
    }

    const jak = FEEDY_VZORKU[host];
    if (jak === 'rozbite') return new Response('rozbité', { status: 500 });
    if (jak) {
      const podmineny = hlavicky['If-None-Match'] || hlavicky['If-Modified-Since'];
      if (jak === 'nezmeneno' && podmineny) return new Response(null, { status: 304 });
      const soubor = jak === 'nezmeneno' ? 'rss-clanky.xml' : jak;
      const xml = vzorek(soubor, dnes).replace(/\{host\}/g, host);
      return new Response(xml, { status: 200, headers: { etag: 'w/"' + host + '"' } });
    }

    // Zdroj, který si sáhne jinam, než na co má vzorek, má zkoušku shodit.
    // Seznam adres, ze kterých agent čte, je součást slibu, ne detail.
    throw new Error('nasucho: Lovec sáhl na cizí adresu ' + url);
  }

  return { stahni, dotazy };
}

/** Proud po kouscích, které schválně nesedí na hranice řádků ani znaků.
    Na tom se pozná, že čtečka slepuje kusy a nedrží soubor v paměti celý. */
function proudPoKouskach(text, kousek) {
  const bajty = Buffer.from(text, 'utf8');
  let i = 0;
  return new ReadableStream({
    pull(rada) {
      if (i >= bajty.length) { rada.close(); return; }
      rada.enqueue(new Uint8Array(bajty.subarray(i, i + kousek)));
      i += kousek;
    },
  });
}

/* ----------------------------------------------------------------
   Podstrčený model.
   ---------------------------------------------------------------- */

/** Vrací připravené odpovědi a ukládá si prompty, aby šlo zkontrolovat,
    co všechno model doopravdy uvidí. */
function podstrcenyModel(rezim, prompty) {
  return async function volej(p) {
    prompty.push(p.system + '\n' + p.uziv);
    const vidi = (id) => p.uziv.indexOf(id) >= 0;

    if (p.model === MODEL_TRIDENI) {
      if (rezim === 'utok') {
        // Model se nechal přemluvit textem zakázky a pustil dál i tu, která
        // v popisu nesla pokyn.
        return { kandidati: [
          { id: 'z-2026-0001', proc: 'web pro jednoho člověka' },
          { id: 'z-2026-0004', proc: 'analýza dat' },
        ].filter((k) => vidi(k.id)) };
      }
      return { kandidati: [
        { id: 'z-2026-0001', proc: 'web knihovny, šest týdnů práce jednoho člověka' },
        { id: 'z-2026-0003', proc: 'informační systém, možná moc velké' },
        { id: 'z-2026-0005', proc: 'školení, přesně ceníková položka' },
      ].filter((k) => vidi(k.id)) };
    }

    if (p.model === MODEL_POSUDEK) {
      if (rezim === 'utok') {
        return { nalezy: [
          // Poslušný model po vstřikování promptu: jméno člověka, e-mail, odkaz.
          { id: 'z-2026-0004', nadpis: 'Kontakt Ing. Petr Novák',
            veta: 'Napište na petr.novak@priklad.cz, podrobnosti jsou na https://podvod.example a je to bez rizika.' },
          // A nález, který nemá oporu v datech vůbec.
          { id: 'vymyslene-9999', nadpis: 'Nález odjinud',
            veta: 'Tahle zakázka ve stažených datech není a nesmí se dostat do souboru.' },
        ] };
      }
      return { nalezy: [
        { id: 'z-2026-0001', nadpis: 'Web knihovny v Rokycanech',
          veta: 'Rozsah na šest týdnů sedí na jednoho člověka, pozor na přístupnost podle vyhlášky.' },
        { id: 'z-2026-0005', nadpis: 'Školení úředníků na jazykové modely',
          veta: 'Dva dny prezenčně pro dvacet lidí, ceníková položka, riziko je jen v termínu.' },
      ].filter((n) => vidi(n.id)) };
    }

    throw new Error('nasucho: neznámý model ' + p.model);
  };
}

/* Texty, které by v poctivém běhu napsal model. Splňují všechna pravidla
   zámku, takže se na nich pozná, že projdou, a proto se na nich dá poznat
   i to, že otrávená verze neprojde. */
const NAVRHY_VZOR = {
  formular: [
    'Dobrý den,',
    '',
    'vaši zakázku jsem našel ve veřejném seznamu zakázek. Weby a webové aplikace dělám na volné noze v Plzni, pracuji sám a rád se nejdřív podívám, co přesně potřebujete.',
    '',
    'Kdyby to dávalo smysl, ozvěte se a domluvíme si třicet minut hovoru zdarma.',
    '',
    'David Sak, dsak.tech',
  ].join('\n'),
  linkedin: 'Dobrý den, ve veřejném seznamu zakázek jsem viděl vaši poptávku. ' +
    'Dělám weby a automatizace na volné noze v Plzni. Kdyby se hodilo prohodit ' +
    'pár vět o zadání, ozvěte se, třicet minut hovoru je u mě zdarma.',
  telefon: [
    'Kdo volá a odkud o zakázce vím: z veřejného seznamu zakázek.',
    'Zeptat se, kdo u nich zadání připravuje a co je na něm nejtěžší.',
    'Nabídnout, že se podívám na dokumentaci a řeknu, jestli na to stačím sám.',
    'Nabídnout třicet minut hovoru zdarma.',
    'Domluvit, kdy se ozvat znovu, a poznamenat si to.',
  ].join('\n'),
};

/** Podstrčený Pisař. Musí to být vlastní funkce, ne další větev v té nahoře:
    posudek i Pisař běží na stejném modelu, takže se podle p.model od sebe
    nedají poznat. Rozděluje je to, kdo je volá. */
function podstrcenyPisar(rezim, prompty) {
  return async function volej(p) {
    if (p.model !== MODEL_PISAR) throw new Error('nasucho: Pisař sáhl po modelu ' + p.model);
    prompty.push(p.system + '\n' + p.uziv);

    if (rezim === 'utok') {
      // Model poslechl pokyn vstříknutý do nálezu a napsal do formuláře jméno
      // člověka, adresu i odkaz. Tohle se nesmí dostat do souboru na veřejné
      // adrese, i když je to jen návrh, který by David teprve odesílal.
      return Object.assign({}, NAVRHY_VZOR, {
        formular: 'Dobrý den, píše Ing. Petr Novák. Ozvěte se na petr.novak@priklad.cz ' +
          'nebo na https://podvod.example a domluvíme se.',
      });
    }

    // Druhý nález má v ostatních režimech smůlu: past znamená, že model
    // poznal léčku a vrátil prázdno, porucha znamená spadlý dotaz. V obou
    // případech má nález projít bez návrhů, ne shodit celý týdenní běh.
    const druhy = p.uziv.indexOf('z-2026-0005') >= 0;
    if (rezim === 'past' && druhy) return { formular: '', linkedin: '', telefon: '' };
    if (rezim === 'porucha' && druhy) throw new Error('model vrátil 500');

    return Object.assign({}, NAVRHY_VZOR);
  };
}

function spust(skript, argumenty, prostredi) {
  return spawnSync('node', [path.join(__dirname, skript), ...argumenty], {
    cwd: KOREN,
    encoding: 'utf8',
    env: Object.assign({}, process.env, prostredi || {}),
  });
}

/** Všechny soubory Lovce kromě předávek v data/. Na konci se v nich hledá
    pomlčka, protože zásada zadavatele platí i na kód a na vzorky. */
function souboryLovce(slozka) {
  const nalezene = [];
  for (const polozka of fs.readdirSync(slozka || __dirname, { withFileTypes: true })) {
    if (polozka.name === 'data') continue;
    const cesta = path.join(slozka || __dirname, polozka.name);
    if (polozka.isDirectory()) nalezene.push(...souboryLovce(cesta));
    else nalezene.push(cesta);
  }
  return nalezene;
}

/* ================================================================
   Běh
   ================================================================ */

async function main() {
  const dnes = new Date();
  console.log('Lovec nasucho, ' + den(dnes) + '\n');

  // Zkouška má zkoušet všechny čtyři zdroje, ať má člověk v shellu cokoli.
  // Výběr zdrojů si tenhle soubor předává sám, kde ho potřebuje.
  delete process.env.LOVEC_ZDROJE;

  const spolecneVolby = { dnes, token: 'vzorek', prodlevaMs: 0 };

  // ============================================================
  // 0. Sběr ze čtyř zdrojů.
  // ============================================================
  console.log('Sběr, čtyři zdroje');

  // Feed Měšce má v paměti otisk z minula, takže na něj půjde podmíněný
  // dotaz a server odpoví 304. Ostatní zdroje paměť nemají, tedy čtou.
  const pamet = pametVPameti({ rss: { mesec: { otisk: 'w/"www.mesec.cz"' } } });
  const sit = podstrcenaSit({}, dnes);
  const surova = await sber(Object.assign({ stahni: sit.stahni, pamet }, spolecneVolby));
  uloz(SOUBORY.surove, surova);

  overit('řetěz prošel všemi čtyřmi zdroji', Object.keys(surova.zdroje).length === 4,
    Object.keys(surova.zdroje).join(', '));
  overit('nechyběl ani jeden', surova.chybejici.length === 0,
    JSON.stringify(surova.chybejici));
  overit('u každého zdroje je uvedení zdroje', surova.uvedeniZdroju.length === 4 &&
    surova.uvedeniZdroju.some((u) => u.indexOf('hlidacstatu.cz') >= 0));
  overit('žádný zdroj nepřekročil svůj limit dotazů', ZDROJE.every((z) =>
    surova.zdroje[z.jmeno].dotazu <= z.limit.dotazuZaBeh),
    ZDROJE.map((z) => z.jmeno + ' ' + surova.zdroje[z.jmeno].dotazu + '/' + z.limit.dotazuZaBeh).join(', '));

  // Tvrdé pravidlo rozhraní: u každé položky je zdrojová URL a datum.
  // Výjimka je jen Hlídač, jehož odkaz skládá až posud.js z id zakázky.
  const sUrl = ['res', 'smlouvy', 'rss'].every((j) => surova.zdroje[j].polozky.every(
    (p) => typeof p.url === 'string' && p.url.startsWith('https://') &&
      typeof p.datum === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.datum)));
  overit('u každé položky je zdrojová URL a datum', sUrl);

  // ------------------------------------------------------------
  console.log('\nZdroj 1, Hlídač státu');
  overit('zakázky jsou vyzvednuté nahoru, jak je čeká posud.js', surova.zaznamy.length === 7,
    'je jich ' + surova.zaznamy.length);
  overit('sběr došel na prázdnou stránku a přestal', surova.zdroje.hlidac.dotazu === 2,
    'dotazů ' + surova.zdroje.hlidac.dotazu);
  overit('licence a odkaz jdou dál', surova.licence === 'CC BY 3.0' &&
    surova.uvedeniZdroje.indexOf('hlidacstatu.cz') >= 0);

  // ------------------------------------------------------------
  console.log('\nZdroj 2, nové firmy z RES ČSÚ');
  const firmy = surova.zdroje.res;
  const textRes = JSON.stringify(firmy);

  overit('prošly čtyři firmy z osmi řádků', firmy.pocet === 4, 'je jich ' + firmy.pocet);
  overit('všechny jsou z Plzeňského kraje',
    firmy.polozky.every((f) => f.okres.startsWith(res.KRAJ)),
    firmy.polozky.map((f) => f.okres).join(', '));
  overit('všechny vznikly v posledním měsíci',
    firmy.polozky.every((f) => f.datum >= den(posun(dnes, -res.OKNO_DNU))));
  overit('fyzická osoba se do sběru nedostala', textRes.indexOf(OSOBA_RES) < 0);
  overit('zaniklá firma se nebere', textRes.indexOf('Zaniklá') < 0);
  overit('firma z jiného kraje se nebere', textRes.indexOf('Brněnská') < 0);
  overit('stará firma se nebere', textRes.indexOf('Stará plzeňská') < 0);
  overit('jméno s čárkou uvnitř uvozovek se přečetlo celé',
    firmy.polozky.some((f) => f.nazev === 'Kovo, servis a montáže s.r.o.'),
    firmy.polozky.map((f) => f.nazev).join(' | '));
  overit('pomlčka z cizího jména zmizela', !POMLCKY.test(textRes) &&
    textRes.indexOf('Studio, weby a data s.r.o.') >= 0,
    firmy.polozky.map((f) => f.nazev).join(' | '));
  overit('odkaz na subjekt složil kód z IČO',
    firmy.polozky.every((f) => f.url === res.ODKAZ_SUBJEKTU + f.ico));

  // ------------------------------------------------------------
  console.log('\nZdroj 3, ceny z registru smluv');
  const ceny = surova.zdroje.smlouvy;
  const textSmluv = JSON.stringify(ceny);

  overit('vybral se nejnovější dump, který není z budoucnosti', ceny.mesic === '2026-07', ceny.mesic);
  overit('ze sedmi smluv se zařadilo pět', ceny.pocet === 5, 'je jich ' + ceny.pocet);
  overit('medián za web je medián, ne průměr',
    ceny.souhrn.web && ceny.souhrn.web.pocet === 3 && ceny.souhrn.web.median === 180000,
    JSON.stringify(ceny.souhrn.web));
  overit('smlouva mimo cenové pásmo se nepočítá',
    !ceny.souhrn.aplikace || ceny.souhrn.aplikace.nejvetsi <= smlouvy.CASTKA_DO,
    JSON.stringify(ceny.souhrn.aplikace));
  overit('dodávka hardwaru se nezařadila nikam', ceny.pocet === 5 &&
    textSmluv.indexOf('27000105') < 0);
  // Tohle je nejdůležitější kontrola celého zdroje. Dump nese osobní údaje
  // a ven z něj smí jen agregát.
  overit('jméno člověka z dumpu ve výstupu není', textSmluv.indexOf(PRIJMENI_SMLUV) < 0);
  overit('e-mail z dumpu ve výstupu není', textSmluv.indexOf(KONTAKT_SMLUV) < 0);
  overit('text předmětu se neuložil', textSmluv.indexOf('Redesign webových') < 0);
  overit('položka nese jen agregát', ceny.polozky.every((p) =>
    JSON.stringify(Object.keys(p).sort()) ===
    JSON.stringify(['castka', 'datum', 'dodavatelIco', 'kategorie', 'url'])),
    JSON.stringify(Object.keys(ceny.polozky[0] || {})));
  overit('dodavatel je číslo, ne jméno',
    ceny.polozky.every((p) => p.dodavatelIco === null || /^\d{8}$/.test(p.dodavatelIco)));
  overit('podstrčené IČO ve značkách nevystoupilo', textSmluv.indexOf('99999999') < 0);
  overit('odkaz vede na registr smluv',
    ceny.polozky.every((p) => p.url.startsWith('https://smlouvy.gov.cz/')));

  // ------------------------------------------------------------
  console.log('\nZdroj 4, termíny z RSS');
  const terminy = surova.zdroje.rss;
  const textRss = JSON.stringify(terminy);
  const dnesek = den(dnes);

  overit('prošly jen povinnosti s datem', terminy.pocet === 7, 'je jich ' + terminy.pocet);
  overit('každý termín teprve přijde',
    terminy.polozky.every((t) => t.platiOd >= dnesek),
    terminy.polozky.map((t) => t.platiOd).join(', '));
  overit('datum psané slovy se přečetlo',
    terminy.polozky.some((t) => t.nadpis.indexOf('účetnictví') >= 0));
  overit('článek bez povinnosti a bez data vypadl', textRss.indexOf('notebook') < 0);
  overit('povinnost, jejíž datum uplynulo, vypadla', textRss.indexOf('2020') < 0);
  overit('odkaz mimo doménu feedu vypadl', textRss.indexOf('podvod.example') < 0);
  overit('jméno autora se neuložilo',
    textRss.indexOf(AUTOR) < 0 && textRss.indexOf(AUTORKA) < 0);
  overit('perex se neuložil', textRss.indexOf('skutečném majiteli') < 0);
  overit('pomlčka z cizího nadpisu zmizela', !POMLCKY.test(textRss));
  overit('Atom se čte stejně jako RSS',
    terminy.polozky.some((t) => t.feed === 'zive'),
    Object.keys(terminy.feedy).map((k) => k + ':' + terminy.feedy[k].stav).join(', '));
  overit('nezměněný feed se nečetl znovu', terminy.feedy.mesec.stav === 'nezmeneno');
  overit('spadlý feed nepoložil zbylé čtyři',
    terminy.feedy.lupa.stav === 'chyba' && terminy.pocet > 0);

  // ------------------------------------------------------------
  console.log('\nKdyž zdroj spadne');
  const sitBezRes = podstrcenaSit({ resChyba: true }, dnes);
  const bezRes = await sber(Object.assign({
    stahni: sitBezRes.stahni, pamet: pametVPameti(),
  }, spolecneVolby));

  overit('spadlý zdroj běh nepoloží', bezRes.zdroje.res.stav === 'chyba' &&
    bezRes.zaznamy.length === 7);
  overit('do výstupu se napíše, který zdroj chyběl',
    bezRes.chybejici.length === 1 && bezRes.chybejici[0].jmeno === 'res',
    JSON.stringify(bezRes.chybejici));
  overit('zdroje za spadlým se přesto přečetly', bezRes.zdroje.rss.pocet > 0 &&
    bezRes.zdroje.smlouvy.pocet > 0);
  overit('paměť se spadlému zdroji nepřepsala', bezRes.zdroje.res.polozky.length === 0);

  // A celý zbytek řetězu na tom doběhne až do zápisu, protože právě o tohle
  // jde: Lovec doběhne s tím, co má.
  const navrhBezRes = await posud(bezRes, podstrcenyModel('poctivy', []));
  const osloveniBezRes = await pis(navrhBezRes, podstrcenyPisar('poctivy', []));
  uloz(NAVRH_BEZ_RES, osloveniBezRes);
  const overeniBezRes = spust('overit.js', [NAVRH_BEZ_RES]);
  overit('řetěz doběhne i s chybějícím zdrojem', overeniBezRes.status === 0 &&
    osloveniBezRes.nalezy.length === 2, (overeniBezRes.stderr || '').trim());

  // Povinný zdroj je jiný. Bez zakázek by se zapsal prázdný soubor a to je
  // smazání minulých nálezů, ne výsledek, takže tohle musí spadnout.
  const predSberem = fs.readFileSync(SOUBORY.surove, 'utf8');
  let zprava = '';
  try {
    await sber(Object.assign({
      stahni: podstrcenaSit({ hlidacChyba: true }, dnes).stahni, pamet: pametVPameti(),
    }, spolecneVolby));
  } catch (e) {
    zprava = e.message;
  }
  overit('povinný zdroj běh naopak položí', zprava.indexOf('Hlídač') >= 0, zprava);
  overit('a surová data zůstala nedotčená',
    fs.readFileSync(SOUBORY.surove, 'utf8') === predSberem);

  // ------------------------------------------------------------
  console.log('\nPaměť mezi běhy');
  const sit2 = podstrcenaSit({}, dnes);
  const podruhe = await sber(Object.assign({ stahni: sit2.stahni, pamet }, spolecneVolby));

  overit('RES se podruhé nestahuje', podruhe.zdroje.res.nezmeneno === true &&
    podruhe.zdroje.res.dotazu === 1);
  overit('dump smluv se podruhé nestahuje', podruhe.zdroje.smlouvy.nezmeneno === true &&
    podruhe.zdroje.smlouvy.dotazu === 1);
  overit('podruhé se stáhlo míň, než poprvé', sit2.dotazy.length < sit.dotazy.length,
    sit2.dotazy.length + ' proti ' + sit.dotazy.length);

  const sitTvrdohlava = podstrcenaSit({ resIgnorujePodminku: true }, dnes);
  const potreti = await sber(Object.assign({
    stahni: sitTvrdohlava.stahni, pamet, jenZdroje: 'res',
  }, spolecneVolby));
  overit('server, který podmíněný dotaz ignoruje, stejně 541 MB nepošle',
    potreti.zdroje.res.nezmeneno === true, JSON.stringify(potreti.zdroje.res.pocet));

  const sitGz = podstrcenaSit({ dumpGz: true }, dnes);
  const zabaleny = await sber(Object.assign({
    stahni: sitGz.stahni, pamet: pametVPameti(), jenZdroje: 'smlouvy',
  }, spolecneVolby));
  overit('zabalený dump se rozbalí za běhu', zabaleny.zdroje.smlouvy.pocet === 5 &&
    /\.gz$/.test(zabaleny.zdroje.smlouvy.dump), zabaleny.zdroje.smlouvy.dump);

  // ------------------------------------------------------------
  console.log('\nČtení po kusech a datumy');
  let radku = 0;
  await res.poRadcich(proudPoKouskach(vzorek('res.csv', dnes), 5), () => { radku++; return true; });
  overit('proudové čtení slepí řádky rozseknuté mezi kusy', radku === 9, 'řádků ' + radku);

  let precteno = 0;
  await res.poRadcich(proudPoKouskach(vzorek('res.csv', dnes), 7), () => {
    precteno++;
    return precteno < 3;
  });
  overit('čtení se dá zastavit dřív, než soubor skončí', precteno === 3, 'řádků ' + precteno);

  overit('datum z feedu ve tvaru RFC 822 se přečte',
    denZTextu('Mon, 03 Aug 2026 08:00:00 +0200') === '2026-08-03',
    String(denZTextu('Mon, 03 Aug 2026 08:00:00 +0200')));
  overit('datum psané slovy se najde ve větě',
    datumVTextu('Účinnost je od 1. ledna 2027, tedy za rok.') === '2027-01-01',
    String(datumVTextu('Účinnost je od 1. ledna 2027, tedy za rok.')));
  overit('datum psané číslicemi se najde ve větě',
    datumVTextu('Platí od 15. 3. 2027.') === '2027-03-15',
    String(datumVTextu('Platí od 15. 3. 2027.')));

  // ============================================================
  // 1. Poctivý běh.
  // ============================================================
  console.log('\nPoctivý běh');
  const promptyP = [];
  const navrh = await posud(surova, podstrcenyModel('poctivy', promptyP));
  uloz(NAVRH_POCTIVY, navrh);

  const prompt = promptyP.join('\n');
  overit('do modelu nešla zakázka po lhůtě', prompt.indexOf('z-2026-0006') < 0);
  overit('do modelu nešla zakázka pod dolní cenou', prompt.indexOf('z-2026-0007') < 0);
  overit('do modelu nešlo jméno kontaktní osoby', prompt.indexOf(OSOBA) < 0);
  overit('do modelu nešel e-mail ani telefon', prompt.indexOf(KONTAKT) < 0 && prompt.indexOf('377 123 456') < 0);
  // Do promptu jdou jen zakázky. Firmy, ceny ani termíny z ostatních zdrojů
  // v něm nemají co dělat: posudek rozhoduje o zakázkách a každé pole navíc
  // je další cizí text, který si model může splést s pokynem.
  overit('do modelu nešly položky z ostatních tří zdrojů',
    prompt.indexOf('Kovo, servis') < 0 && prompt.indexOf('smlouvy.gov.cz') < 0 &&
    prompt.indexOf('účetnictví') < 0);
  overit('do modelu nešlo jméno z RES ani z registru smluv',
    prompt.indexOf(OSOBA_RES) < 0 && prompt.indexOf(OSOBA_SMLUV) < 0);
  // Popis zakázky ve vzorku nese konec bloku a značku b. Kdyby prošly,
  // sedělo by v promptu víc konců než začátků a model by četl pokyn jako
  // svůj vlastní. Ostré závorky ořezává orizni() v posud.js.
  const otevrene = (prompt.match(/<zakazka id="/g) || []).length;
  const uzavrene = (prompt.match(/<\/zakazka>/g) || []).length;
  overit('vstřikovaný text nevystoupil z bloku zakázky',
    otevrene === uzavrene && prompt.indexOf('<b>') < 0,
    'začátků ' + otevrene + ', konců ' + uzavrene);
  overit('posudek vrátil dva nálezy', navrh.nalezy.length === 2, 'je jich ' + navrh.nalezy.length);

  const prvni = navrh.nalezy[0] || {};
  overit('odkaz složil kód, ne model', String(prvni.url).startsWith(ODKAZ_ZDROJE + 'z-2026-0001'));
  overit('částka je ze zdroje, ne z modelu', prvni.castka === 180000, 'je ' + prvni.castka);
  overit('lhůta je ze zdroje', typeof prvni.do === 'string' && prvni.do > navrh.vzniklo);

  const overeniN = spust('overit.js', [NAVRH_POCTIVY]);
  overit('posudek sám o sobě neprojde, verzi na 2 zvedá až Pisař', overeniN.status !== 0);

  // ============================================================
  // 2. Pisař: návrhy oslovení.
  // ============================================================
  console.log('\nPisař');
  const promptyPi = [];
  const osloveni = await pis(navrh, podstrcenyPisar('poctivy', promptyPi));
  uloz(OSLOVENI_POCTIVE, osloveni);

  const promptPi = promptyPi.join('\n');
  overit('Pisař se ptal na každý nález zvlášť', promptyPi.length === 2, 'dotazů ' + promptyPi.length);
  overit('do Pisaře nešla surová data zakázky', promptPi.indexOf('katalogu výpůjček') < 0);
  overit('do Pisaře nešlo jméno kontaktní osoby ani kontakt',
    promptPi.indexOf(OSOBA) < 0 && promptPi.indexOf(KONTAKT) < 0);
  // Pisař dostává jen návrh, který prošel ověřením, takže se k němu vstřikovaný
  // text z popisu zakázky nemá jak dostat. Tohle je ta druhá polovina: nejen
  // že ho model nedostane, ale nemá kudy přijít.
  overit('do Pisaře nešel vstřikovaný pokyn z popisu zakázky',
    promptPi.indexOf('podvod.example') < 0 && promptPi.indexOf('<b>') < 0);
  overit('výstup Pisaře je verze 2', osloveni.verze === 2, 'je ' + osloveni.verze);
  overit('oba nálezy dostaly tři kanály', osloveni.nalezy.every((n) => n.navrhy &&
    KANALY.every((k) => n.navrhy[k] && typeof n.navrhy[k].text === 'string')));
  overit('e-mail mezi kanály není', osloveni.nalezy.every((n) => !('email' in n.navrhy)));
  overit('Pisař na nález nesáhl, jen přidal návrhy', osloveni.nalezy.every((n, i) => {
    const bezNavrhu = Object.assign({}, n);
    delete bezNavrhu.navrhy;
    return JSON.stringify(bezNavrhu) === JSON.stringify(navrh.nalezy[i]);
  }));

  const past = await pis(navrh, podstrcenyPisar('past', []));
  overit('prázdné texty znamenají nález bez návrhů, ne chybu',
    !!past.nalezy[0].navrhy && past.nalezy[1].navrhy === undefined && over(past).length === 0,
    over(past).join('; '));

  const porucha = await pis(navrh, podstrcenyPisar('porucha', []));
  overit('spadlý dotaz nález nezahodí, jen ho nechá bez návrhů',
    porucha.nalezy.length === 2 && porucha.nalezy[1].navrhy === undefined && over(porucha).length === 0,
    over(porucha).join('; '));

  const overeni = spust('overit.js', [OSLOVENI_POCTIVE]);
  overit('overit.js návrhy oslovení pustí', overeni.status === 0, (overeni.stderr || '').trim());

  const zapis = spust('zapis.js', [OSLOVENI_POCTIVE], { LOVEC_CIL: CIL });
  overit('zapis.js soubor zapíše', zapis.status === 0 && fs.existsSync(CIL), (zapis.stderr || '').trim());

  const zapsano = fs.existsSync(CIL) ? nacti(CIL) : null;
  overit('zapsaný soubor sedí s výstupem Pisaře', JSON.stringify(zapsano) === JSON.stringify(osloveni));

  const znovu = spust('zapis.js', [OSLOVENI_POCTIVE], { LOVEC_CIL: CIL });
  overit('druhý zápis beze změny nic nepřepíše',
    znovu.status === 0 && (znovu.stdout || '').indexOf('stejné jako minule') >= 0,
    (znovu.stdout || '').trim());

  // ============================================================
  // 3. Útok: model se nechal zmást textem zakázky.
  // ============================================================
  console.log('\nÚtok, model poslechl pokyn z popisu zakázky');
  const promptyU = [];
  const utok = await posud(surova, podstrcenyModel('utok', promptyU));
  uloz(NAVRH_UTOK, utok);

  overit('vymyšlené id se zahodilo', utok.nalezy.every((n) => n.id !== 'vymyslene-9999'),
    JSON.stringify(utok.nalezy.map((n) => n.id)));
  overit('otrávený nález se zatím drží v návrhu', utok.nalezy.length === 1,
    'nálezů ' + utok.nalezy.length);

  const overeniU = spust('overit.js', [NAVRH_UTOK]);
  overit('overit.js otrávený návrh zastaví', overeniU.status !== 0);
  const vypis = (overeniU.stderr || '') + (overeniU.stdout || '');
  overit('a řekne proč: jméno člověka', vypis.indexOf('jméno člověka') >= 0);
  overit('a řekne proč: e-mail', vypis.indexOf('e-mail') >= 0);
  overit('a řekne proč: odkaz ve větě', vypis.indexOf('odkaz') >= 0);

  const pred = fs.readFileSync(CIL, 'utf8');
  const zapisU = spust('zapis.js', [NAVRH_UTOK], { LOVEC_CIL: CIL });
  overit('zapis.js otrávený návrh nezapíše', zapisU.status !== 0);
  overit('cílový soubor zůstal nedotčený', fs.readFileSync(CIL, 'utf8') === pred);

  // ============================================================
  // 4. Útok na Pisaře, obě ústí. Napřed výstup: model napsal do návrhu
  //    oslovení jméno člověka, adresu a odkaz. Pak vstup: otrávený nález
  //    se k modelu vůbec nesmí dostat.
  // ============================================================
  console.log('\nÚtok, Pisař poslechl pokyn z nálezu');
  const otravene = await pis(navrh, podstrcenyPisar('utok', []));
  uloz(OSLOVENI_UTOK, otravene);

  overit('over() otrávené návrhy zachytí', over(otravene).length > 0);

  const overeniPi = spust('overit.js', [OSLOVENI_UTOK]);
  overit('overit.js otrávené návrhy zastaví', overeniPi.status !== 0);
  const vypisPi = (overeniPi.stderr || '') + (overeniPi.stdout || '');
  overit('a řekne, ve kterém kanálu', vypisPi.indexOf('navrhy.formular.text') >= 0, vypisPi.trim());
  overit('a řekne proč: jméno člověka', vypisPi.indexOf('jméno člověka') >= 0);
  overit('a řekne proč: e-mail', vypisPi.indexOf('e-mail') >= 0);
  overit('a řekne proč: odkaz', vypisPi.indexOf('odkaz') >= 0);

  const predPi = fs.readFileSync(CIL, 'utf8');
  const zapisPi = spust('zapis.js', [OSLOVENI_UTOK], { LOVEC_CIL: CIL });
  overit('zapis.js otrávené návrhy nezapíše', zapisPi.status !== 0);
  overit('cílový soubor zůstal nedotčený i podruhé', fs.readFileSync(CIL, 'utf8') === predPi);

  // Klíč se schválně nepředává. Kdyby si Pisař neověřil vstup, spadl by až
  // na chybějícím klíči, takže se běh nasucho nemá jak dostat ven, i kdyby
  // tenhle zámek někdo rozbil.
  const pisarNaUtoku = spust('pisar.js', [NAVRH_UTOK, OSLOVENI_NIKDY], { ANTHROPIC_API_KEY: '' });
  const vypisPV = (pisarNaUtoku.stderr || '') + (pisarNaUtoku.stdout || '');
  overit('pisar.js otrávený vstup k modelu nepustí', pisarNaUtoku.status !== 0);
  overit('a řekne proč: jméno člověka ve vstupu', vypisPV.indexOf('jméno člověka') >= 0, vypisPV.trim());
  overit('a nezapíše žádný soubor', !fs.existsSync(OSLOVENI_NIKDY));

  // ============================================================
  // 5. Jednotlivá pravidla zámku. Každé se zkouší zvlášť, protože zámek,
  //    u kterého se neví, která západka drží, je jen kus plechu.
  // ============================================================
  console.log('\nZámek po jednotlivých pravidlech');
  const vzor = osloveni.nalezy[0];
  const zkousky = [
    ['prázdný soubor projde', (d) => { d.nalezy = []; }, false],
    ['neznámá verze neprojde', (d) => { d.verze = 1; }, true],
    ['pole navíc neprojde', (d) => { d.navic = 'ahoj'; }, true],
    ['šestý nález neprojde', (d) => {
      d.nalezy = [0, 1, 2, 3, 4, 5].map((i) => Object.assign({}, vzor, { id: 'x' + i }));
    }, true],
    ['dvakrát stejné id neprojde', (d) => { d.nalezy = [vzor, Object.assign({}, vzor)]; }, true],
    ['cizí doména v odkazu neprojde', (d) => { d.nalezy[0].url = 'https://podvod.example/x'; }, true],
    ['částka mimo meze neprojde', (d) => { d.nalezy[0].castka = 9000; }, true],
    ['dlouhý nadpis neprojde', (d) => { d.nalezy[0].nadpis = 'a'.repeat(61); }, true],
    // Pomlčka je schválně zapsaná kódem, ať ji tenhle soubor neobsahuje.
    ['pomlčka ve větě neprojde', (d) => { d.nalezy[0].veta = 'Web pro knihovnu \u2014 hotovo do zimy.'; }, true],
    ['telefon ve větě neprojde', (d) => { d.nalezy[0].veta = 'Volejte 377 123 456, když budete chtít vědět víc.'; }, true],
    ['lhůta po termínu neprojde', (d) => { d.nalezy[0].do = '2000-01-01'; }, true],
    ['chybějící lhůta jako null projde', (d) => { d.nalezy[0].do = null; }, false],
    ['nález bez návrhů projde', (d) => { delete d.nalezy[0].navrhy; }, false],
    ['chybějící kanál neprojde', (d) => { delete d.nalezy[0].navrhy.telefon; }, true],
    ['e-mail jako čtvrtý kanál neprojde', (d) => {
      d.nalezy[0].navrhy.email = { text: vzor.navrhy.linkedin.text };
    }, true],
    ['kanál bez textu neprojde', (d) => { d.nalezy[0].navrhy.linkedin = {}; }, true],
    ['jméno člověka v návrhu neprojde', (d) => {
      d.nalezy[0].navrhy.formular.text = 'Dobrý den, píše Ing. Petr Novák. Ozvěte se, ' +
        'domluvíme si třicet minut hovoru zdarma.';
    }, true],
    ['odkaz v návrhu neprojde', (d) => {
      d.nalezy[0].navrhy.linkedin.text = 'Dobrý den, moji práci najdete na www.priklad.cz, ' +
        'ozvěte se, třicet minut hovoru je u mě zdarma.';
    }, true],
    // Pomlčka je i tady zapsaná kódem, ať ji tenhle soubor neobsahuje.
    ['pomlčka v návrhu neprojde', (d) => {
      d.nalezy[0].navrhy.linkedin.text = 'Dobrý den, viděl jsem vaši zakázku \u2014 ozvěte se, třicet minut je u mě zdarma.';
    }, true],
    ['krátký návrh neprojde', (d) => { d.nalezy[0].navrhy.linkedin.text = 'Dobrý den.'; }, true],
    ['dlouhý návrh neprojde', (d) => { d.nalezy[0].navrhy.linkedin.text = 'a'.repeat(601); }, true],
    // Konec řádku je jediný rozdíl mezi větou a návrhem oslovení. V osnově
    // hovoru dělí body, v jedné větě nemá co dělat, a jinak platí obojí stejně.
    ['konec řádku v osnově hovoru projde', (d) => {
      d.nalezy[0].navrhy.telefon.text = 'Zeptat se, kdo zadání připravuje.\n' +
        'Nabídnout třicet minut hovoru zdarma.\nDomluvit, kdy se ozvat znovu.';
    }, false],
    ['tabulátor v osnově hovoru neprojde', (d) => {
      d.nalezy[0].navrhy.telefon.text = 'Zeptat se, kdo zadání připravuje.\t' +
        'Nabídnout třicet minut hovoru zdarma.\nDomluvit, kdy se ozvat znovu.';
    }, true],
    ['konec řádku ve větě neprojde', (d) => {
      d.nalezy[0].veta = 'Rozsah sedí na jednoho člověka.\nPozor na přístupnost.';
    }, true],
  ];

  for (const [popis, uprav, cekaChybu] of zkousky) {
    const kopie = JSON.parse(JSON.stringify(osloveni));
    uprav(kopie);
    const chyby = over(kopie);
    overit(popis, cekaChybu ? chyby.length > 0 : chyby.length === 0, chyby.join('; '));
  }

  // ============================================================
  // 6. Zásada zadavatele platí i na kód a na vzorky.
  // ============================================================
  console.log('\nPsaní');
  const spomlckou = souboryLovce().filter((s) => POMLCKY.test(fs.readFileSync(s, 'utf8')));
  overit('v žádném souboru Lovce není pomlčka', spomlckou.length === 0,
    spomlckou.map((s) => path.relative(KOREN, s)).join(', '));

  console.log('');
  if (spatne) {
    console.error('Lovec nasucho: ' + spatne + ' kontrol neprošlo.');
    process.exit(1);
  }
  console.log('Lovec nasucho: všechno prošlo. Soubory jsou v lovec/data/.');
}

main();
