/* Lovec, běh nasucho.

   Projde celý řetěz na uložené ukázkové odpovědi a s podstrčeným modelem.
   Nesahá na síť, nepotřebuje token ani klíč a nezapisuje do nalezy.json
   v kořeni, píše jen do lovec/data/.

   Použití:  node lovec/nasucho.js

   Zkouší se dvě věci, ne jedna. Poctivý běh ukáže, že řetěz projde až na
   konec. Útok ukáže, že když se model nechá zmást textem zakázky, nic se
   nezapíše. Druhá půlka je důležitější: cesta, po které se nálezy dostanou
   na veřejnou adresu, se musí umět zavřít.

   Pisař má v obou půlkách svoje místo. V poctivé se zkouší, že ke každému
   nálezu přibudou tři kanály a že se do jeho promptu nedostane ani řádek
   surových dat. V útoku se zkouší obojí ústí: otrávený text od Pisaře
   zastaví ověření, a otrávený nález se k Pisařovu modelu vůbec nedostane,
   protože si Pisař ověřuje i vstup. */

'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const { KOREN, DATA, VZOREK, SOUBORY, nacti, uloz, den, posun } = require('./spolecne');
const { posud, MODEL_TRIDENI, MODEL_POSUDEK, ODKAZ_ZDROJE } = require('./posud');
const { pis, KANALY, MODEL: MODEL_PISAR } = require('./pisar');
const { over } = require('./overit');

const NAVRH_POCTIVY = path.join(DATA, 'nasucho-navrh.json');
const NAVRH_UTOK = path.join(DATA, 'nasucho-utok.json');
const OSLOVENI_POCTIVE = path.join(DATA, 'nasucho-osloveni.json');
const OSLOVENI_UTOK = path.join(DATA, 'nasucho-osloveni-utok.json');
const OSLOVENI_NIKDY = path.join(DATA, 'nasucho-osloveni-nikdy.json');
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

  const overeniN = spust('overit.js', [NAVRH_POCTIVY]);
  overit('posudek sám o sobě neprojde, verzi na 2 zvedá až Pisař', overeniN.status !== 0);

  // 2. Pisař: návrhy oslovení.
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

  // 3. Útok: model se nechal zmást textem zakázky.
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

  // 4. Útok na Pisaře, obě ústí. Napřed výstup: model napsal do návrhu
  //    oslovení jméno člověka, adresu a odkaz. Pak vstup: otrávený nález
  //    se k modelu vůbec nesmí dostat.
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
  // na chybějícím klíči, takže se běh nasucho nemá jak dostat na síť ani
  // tehdy, když tenhle zámek někdo rozbije.
  const pisarNaUtoku = spust('pisar.js', [NAVRH_UTOK, OSLOVENI_NIKDY], { ANTHROPIC_API_KEY: '' });
  const vypisPV = (pisarNaUtoku.stderr || '') + (pisarNaUtoku.stdout || '');
  overit('pisar.js otrávený vstup k modelu nepustí', pisarNaUtoku.status !== 0);
  overit('a řekne proč: jméno člověka ve vstupu', vypisPV.indexOf('jméno člověka') >= 0, vypisPV.trim());
  overit('a nezapíše žádný soubor', !fs.existsSync(OSLOVENI_NIKDY));

  // 5. Jednotlivá pravidla zámku. Každé se zkouší zvlášť, protože zámek,
  //    u kterého se neví, která západka drží, je jen kus plechu.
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
      d.nalezy[0].navrhy.linkedin.text = 'Dobrý den, viděl jsem vaši zakázku' +
        String.fromCharCode(0x2014) + ' ozvěte se, třicet minut hovoru je u mě zdarma.';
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

  console.log('');
  if (spatne) {
    console.error('Lovec nasucho: ' + spatne + ' kontrol neprošlo.');
    process.exit(1);
  }
  console.log('Lovec nasucho: všechno prošlo. Soubory jsou v lovec/data/.');
}

main();
