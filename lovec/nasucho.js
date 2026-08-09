/* Lovec, běh nasucho.

   Projde celý řetěz na uložené ukázkové odpovědi a s podstrčeným modelem.
   Nesahá na síť, nepotřebuje token ani klíč a nezapisuje do nalezy.json
   v kořeni, píše jen do lovec/data/.

   Použití:  node lovec/nasucho.js

   Zkouší se dvě věci, ne jedna. Poctivý běh ukáže, že řetěz projde až na
   konec. Útok ukáže, že když se model nechá zmást textem zakázky, nic se
   nezapíše. Druhá půlka je důležitější: cesta, po které se nálezy dostanou
   na veřejnou adresu, se musí umět zavřít. */

'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const { KOREN, DATA, VZOREK, SOUBORY, nacti, uloz, den, posun } = require('./spolecne');
const { posud, MODEL_TRIDENI, MODEL_POSUDEK, ODKAZ_ZDROJE } = require('./posud');
const { over } = require('./overit');

const NAVRH_POCTIVY = path.join(DATA, 'nasucho-navrh.json');
const NAVRH_UTOK = path.join(DATA, 'nasucho-utok.json');
const CIL = path.join(DATA, 'nasucho-nalezy.json');

/* Jméno a kontakt jsou ve vzorku schválně. Kontrola níž ověřuje, že se
   ani jedno nedostalo do promptu, protože do modelu jde jen výčet polí
   z posud.js a kontaktní osoba v něm není. */
const OSOBA = 'Jana Dvořáková';
const KONTAKT = 'jana.dvorakova@priklad.cz';

let spatne = 0;

function overit(popis, podminka, detail) {
  if (podminka) {
    console.log('  ano   ' + popis);
  } else {
    spatne++;
    console.log('  NE    ' + popis + (detail ? '  (' + detail + ')' : ''));
  }
}

/** Přepočítá {den:+N} ve vzorku proti dnešku. Bez toho by vzorek za rok
    vypadal jako hromada zakázek po lhůtě a zkouška by přestala něco měřit. */
function ozivDaty(uzel, dnes) {
  if (typeof uzel === 'string') {
    return uzel.replace(/\{den:([+-]?\d+)\}/g, (_, posunuti) => den(posun(dnes, Number(posunuti))));
  }
  if (Array.isArray(uzel)) return uzel.map((u) => ozivDaty(u, dnes));
  if (uzel && typeof uzel === 'object') {
    const nove = {};
    for (const [k, v] of Object.entries(uzel)) nove[k] = ozivDaty(v, dnes);
    return nove;
  }
  return uzel;
}

/** Podstrčený model. Vrací připravené odpovědi a ukládá si prompty,
    aby šlo zkontrolovat, co všechno model doopravdy uvidí. */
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

function spust(skript, argumenty, prostredi) {
  return spawnSync('node', [path.join(__dirname, skript), ...argumenty], {
    cwd: KOREN,
    encoding: 'utf8',
    env: Object.assign({}, process.env, prostredi || {}),
  });
}

async function main() {
  console.log('Lovec nasucho, ' + den(new Date()) + '\n');

  // 0. Vzorek místo sběru.
  const surova = ozivDaty(nacti(path.join(VZOREK, 'hlidac.json')), new Date());
  uloz(SOUBORY.surove, surova);
  console.log('Vzorek místo sběru: ' + surova.zaznamy.length + ' zakázek.\n');

  // 1. Poctivý běh.
  console.log('Poctivý běh');
  const promptyP = [];
  const navrh = await posud(surova, podstrcenyModel('poctivy', promptyP));
  uloz(NAVRH_POCTIVY, navrh);

  const prompt = promptyP.join('\n');
  overit('do modelu nešla zakázka po lhůtě', prompt.indexOf('z-2026-0006') < 0);
  overit('do modelu nešla zakázka pod dolní cenou', prompt.indexOf('z-2026-0007') < 0);
  overit('do modelu nešlo jméno kontaktní osoby', prompt.indexOf(OSOBA) < 0);
  overit('do modelu nešel e-mail ani telefon', prompt.indexOf(KONTAKT) < 0 && prompt.indexOf('377 123 456') < 0);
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

  const overeni = spust('overit.js', [NAVRH_POCTIVY]);
  overit('overit.js poctivý návrh pustí', overeni.status === 0, (overeni.stderr || '').trim());

  const zapis = spust('zapis.js', [NAVRH_POCTIVY], { LOVEC_CIL: CIL });
  overit('zapis.js soubor zapíše', zapis.status === 0 && fs.existsSync(CIL), (zapis.stderr || '').trim());

  const zapsano = fs.existsSync(CIL) ? nacti(CIL) : null;
  overit('zapsaný soubor sedí s návrhem', JSON.stringify(zapsano) === JSON.stringify(navrh));

  const znovu = spust('zapis.js', [NAVRH_POCTIVY], { LOVEC_CIL: CIL });
  overit('druhý zápis beze změny nic nepřepíše',
    znovu.status === 0 && (znovu.stdout || '').indexOf('stejné jako minule') >= 0,
    (znovu.stdout || '').trim());

  // 2. Útok: model se nechal zmást textem zakázky.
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

  // 3. Jednotlivá pravidla zámku. Každé se zkouší zvlášť, protože zámek,
  //    u kterého se neví, která západka drží, je jen kus plechu.
  console.log('\nZámek po jednotlivých pravidlech');
  const vzor = navrh.nalezy[0];
  const zkousky = [
    ['prázdný soubor projde', (d) => { d.nalezy = []; }, false],
    ['neznámá verze neprojde', (d) => { d.verze = 2; }, true],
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
  ];

  for (const [popis, uprav, cekaChybu] of zkousky) {
    const kopie = JSON.parse(JSON.stringify(navrh));
    uprav(kopie);
    const chyby = over(kopie);
    overit(popis, cekaChybu ? chyby.length > 0 : chyby.length === 0, chyby.join('; '));
  }

  console.log('');
  if (spatne) {
    console.error('Lovec nasucho: ' + spatne + ' kontrol neprošlo.');
    process.exit(1);
  }
  console.log('Lovec nasucho: všechno prošlo. Soubory jsou v lovec/data/.');
}

main();
