#!/usr/bin/env node
/* Obal bran pro autonomní běh. Vlna 18, dráha D7 (docs/41-vlna18.md,
   oddíl 3.5, P3).

   K ČEMU TO JE

   Prime Agent umí v autonomním režimu po každém kole spustit jeden
   příkaz a podle jeho návratového kódu se rozhodnout, jestli pokračuje:

     prime-agent --autonomous-gate "node prime/brany.js" \
                 --autonomous-gate-timeout-ms 900000

   Jeden příkaz, ale bran je patnáct. Tenhle skript je ten jeden příkaz:
   pustí je v pořadí od nejlevnější k nejdražší, každou do vlastního
   souboru, vypíše tabulku a skončí kódem první brány, která nevrátila
   nulu. Strop se nastavuje schválně vysoko: výchozích pět minut
   (`prime-agent --help`, řádek 55) nestačí ani na check.js samotný,
   který běží kolem tří minut, natož na celou sadu.

   PROČ KAŽDÁ DO VLASTNÍHO SOUBORU

   Brány jsou upovídané (projdi.js a check.js vypisují stovky řádků)
   a slepený výstup by v okně agenta přebil zadání. Do tabulky jde jen
   poslední neprázdný řádek, tedy ta věta, kterou brána končí, a cesta
   k souboru s celým během. Roura do `tail` by tenhle skript nespravila,
   naopak rozbila: kód roury je kód posledního článku, takže by spadlá
   brána vypadala jako prošlá.

   CO TENHLE SKRIPT NIKDY NEUDĚLÁ

   Nenastaví MEZERY_ZNOVU, KOMPOZICE_ZNOVU ani PRETEK_ZNOVU. Ty tři
   proměnné přeměří zapsaný snímek nebo rohatku, tedy prohlásí dnešní
   stav za normu. V autonomním běhu, kde se nikdo nedívá, by to
   znamenalo, že si agent rozbití zapíše jako novou laťku a brána od
   té chvíle mlčí. Skript je proto z prostředí potomků maže, i kdyby je
   měl zděděné.

   POUŽITÍ

     node prime/brany.js                 celá sada, v pořadí níž
     node prime/brany.js build fikce     jen jmenované brány (klíč vlevo
                                         v tabulce), na měření a na ladění

   Návratový kód: 0, když všechny spuštěné brány vrátily nulu, jinak kód
   té první, která nevrátila. */

'use strict';

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const KOREN = path.resolve(__dirname, '..');

/* Pořadí je pořadí ceny, ne důležitosti: napřed to, co spadne za vteřiny
   a co ostatní brány stejně předpokládají (sestavení), pak brány
   s prohlížečem, a úplně nakonec ty tři, které měří proti zapsanému
   snímku. Kdo běh zastaví po prvním pádu, ušetří nejvíc právě tímhle
   pořadím. */
const BRANY = [
  { klic: 'build', prikaz: 'python3', argumenty: ['preview/build.py'],
    co: 'appka a galerie se složí, žádné vymyšlené jméno neprojde' },
  { klic: 'fikce', prikaz: 'python3', argumenty: ['preview/fikce.py'], rozsah: souboryFikce,
    co: 'kde leží vymyšlené záznamy v appce a v galerii' },
  { klic: 'projdi', prikaz: 'node', argumenty: ['preview/projdi.js'],
    co: 'nula k opravě, nula chyb v konzoli, prázdná appka bez potíží' },
  { klic: 'elevace', prikaz: 'node', argumenty: ['preview/elevace.js'],
    co: 'stíny mimo žebřík' },
  { klic: 'check', prikaz: 'node', argumenty: ['preview/check.js'],
    co: 'nula problémových obrazovek, nula textu pod kontrastní laťkou' },
  { klic: 'shoda', prikaz: 'node', argumenty: ['preview/shoda.js'],
    co: 'shoda kresby na 402 a na 1440' },
  { klic: 'pretek', prikaz: 'node', argumenty: ['preview/pretek.js'],
    co: 'nic nepřetéká, šest tříd nálezu ve čtyřech kombinacích' },
  { klic: 'lovec', prikaz: 'node', argumenty: ['lovec/nasucho.js'],
    co: 'Lovec nasucho, celý řetěz proti falešné binárce' },
  { klic: 'tym', prikaz: 'node', argumenty: ['tym/nasucho.js'],
    co: 'Tým nasucho' },
  { klic: 'seo', prikaz: 'node', argumenty: ['seo/nasucho.js'],
    co: 'SEO nasucho, bez modelu a bez sítě' },
  { klic: 'ios', prikaz: 'python3', argumenty: ['ios/Papayai/nasucho.py'],
    co: 'obal pro macOS je celý a nic neodkazuje do prázdna' },
  { klic: 'store', prikaz: 'python3', argumenty: ['ios/Papayai/store.py'],
    co: 'blokátory odeslání do App Store' },
  { klic: 'stul', prikaz: 'node', argumenty: ['preview/stul.js'],
    co: 'nula přetečení a nula rozdílů povrchu telefon proti stolu' },
  { klic: 'mezery', prikaz: 'node', argumenty: ['preview/mezery.js'],
    co: 'svislé díry a vodorovné využití proti zapsanému snímku' },
  { klic: 'kompozice', prikaz: 'node', argumenty: ['preview/kompozice.js'],
    co: 'deset pravidel kompozice proti rohatce' },
];

/* Rozsah hledače vymyšlených dat. Bez argumentů projde fikce.py celé
   preview, docs, lovec i tym a vrací dnes jedničku s 38 nálezy (naměřeno
   4. 9. 2026): jsou to vlastní vzory v build.py:82 a 113, próza
   v dokumentech (docs/41-vlna18.md:1491, jméno dráhy s iniciálou) a
   vzorky, na kterých stojí zkoušky Lovce (lovec/vzorek/odpovedi.js). Zákaz z
   CLAUDE.md míří na appku a galerii a přesně ten rozsah vynucuje
   build.py, takže obal měří totéž: sestavené soubory a zdroje, ze
   kterých se skládají. V tomhle rozsahu je dnes 0 nálezů, takže brána
   něco tvrdí. Kdyby se pouštěla bez argumentů, zastavila by každý
   autonomní běh hned na druhé bráně a zbylých třináct by se nikdy
   nespustilo.

   Jméno začínající podtržítkem se přeskakuje stejně jako ve fikce.py
   (nářadí vlny, ne appka) a adresáře lenis a motion taky (cizí knihovny). */
function souboryFikce() {
  const cile = [];
  for (const jmeno of ['index.html', 'nahled/index.html']) {
    if (fs.existsSync(path.join(KOREN, jmeno))) cile.push(jmeno);
  }

  const kam = ['preview', 'preview/screens', 'preview/moduly'];
  for (const adresar of kam) {
    let jmena = [];
    try {
      jmena = fs.readdirSync(path.join(KOREN, adresar));
    } catch (e) {
      continue;
    }
    for (const jmeno of jmena.sort()) {
      if (jmeno.startsWith('_')) continue;
      if (!/\.(js|html|css)$/.test(jmeno)) continue;
      cile.push(adresar + '/' + jmeno);
    }
  }
  return cile;
}

/* Rohatky. Vypisují se jmenovitě, ať je v kódu vidět, co se maže a proč,
   a ať to jde ověřit grepem. */
const ROHATKY = ['MEZERY_ZNOVU', 'KOMPOZICE_ZNOVU', 'PRETEK_ZNOVU'];

function prostrediBezRohatek() {
  const e = Object.assign({}, process.env);
  for (const jmeno of ROHATKY) delete e[jmeno];
  return e;
}

/** Poslední neprázdný řádek textu. To je věta, kterou brána končí, tedy
    jediný řádek, který v tabulce dává smysl.

    Čte se ze standardního výstupu, ne ze slepeného souboru. Brány si na
    chybový výstup píšou i průběh (lovec/nasucho.js tam hlásí opakovaný
    dotaz: "mozek: odpověď neprošla tvarem, ptám se znovu"), a kdyby se
    tabulka brala z konce slepeného souboru, jmenovala by tenhle průběh
    místo závěru. */
function posledniRadek(telo) {
  const radky = String(telo || '').split('\n').map((r) => r.trim()).filter((r) => r !== '');
  if (!radky.length) return '(bez výstupu)';
  return radky[radky.length - 1];
}

/** Zkrácení na šířku sloupce. Delší věta se v tabulce zalomí a tabulka
    přestane být tabulkou; celý text zůstává v souboru. */
function nakratko(text, sirka) {
  const t = String(text).replace(/\s+/g, ' ');
  return t.length <= sirka ? t : t.slice(0, sirka - 3) + '...';
}

function doba(ms) {
  if (ms < 1000) return ms + ' ms';
  return (ms / 1000).toFixed(1) + ' s';
}

function main() {
  const zadane = process.argv.slice(2);
  const vybrane = zadane.length
    ? BRANY.filter((b) => zadane.indexOf(b.klic) >= 0)
    : BRANY;

  const nezname = zadane.filter((k) => !BRANY.some((b) => b.klic === k));
  if (nezname.length) {
    console.error('brany: neznámá brána ' + JSON.stringify(nezname.join(', ')) +
      '. Klíče jsou: ' + BRANY.map((b) => b.klic).join(', '));
    process.exit(64);
  }

  const kam = fs.mkdtempSync(path.join(os.tmpdir(), 'prime-brany-'));
  const prostredi = prostrediBezRohatek();
  const radky = [];
  let kodBehu = 0;

  console.log('Brány Papayai, výstupy v ' + kam);
  console.log('');

  for (const brana of vybrane) {
    const cesta = path.join(KOREN, brana.argumenty[0]);

    /* Chybějící soubor není pád brány. Sada se v čase mění (seo/nasucho.js
       vznikl až ve vlně 18) a obal, který kvůli nenapsané bráně zastaví
       celý autonomní běh, by lhal o stavu appky. Řádek v tabulce ale
       zůstane, aby chybějící brána nebyla neviditelná. */
    if (!fs.existsSync(cesta)) {
      radky.push({ klic: brana.klic, kod: 'chybí', posledni: brana.argumenty[0] +
        ' v repozitáři není', doba: '' });
      continue;
    }

    const zacatek = Date.now();
    const soubor = path.join(kam, brana.klic + '.txt');
    const argumenty = brana.rozsah ? brana.argumenty.concat(brana.rozsah()) : brana.argumenty;
    const hotovo = spawnSync(brana.prikaz, argumenty, {
      cwd: KOREN,
      encoding: 'utf8',
      env: prostredi,
      shell: false,
      maxBuffer: 64 * 1024 * 1024,
    });

    const stdout = hotovo.stdout || '';
    const stderr = hotovo.stderr || '';
    fs.writeFileSync(soubor, stdout +
      (stderr ? '\n==== chybový výstup ====\n' + stderr : ''));

    /* Brána, kterou se nepodařilo spustit, nemá návratový kód. Bere se
       jako pád, protože nespuštěná brána nic netvrdí. */
    const kod = hotovo.error ? 1 : (hotovo.status === null ? 1 : hotovo.status);
    if (hotovo.error) fs.appendFileSync(soubor, '\nbrany: ' + hotovo.error.message + '\n');

    radky.push({
      klic: brana.klic,
      kod: String(kod),
      posledni: posledniRadek(stdout || stderr),
      doba: doba(Date.now() - zacatek),
    });

    console.log((kod === 0 ? '  ano  ' : '  NE   ') + brana.klic + '  kód ' + kod +
      '  ' + doba(Date.now() - zacatek) + '  ' + soubor);

    /* Konec u první nenulové. Další brány by měřily appku, o které se už
       ví, že neprošla, a v autonomním běhu by jen protáhly kolo. */
    if (kod !== 0) {
      kodBehu = kod;
      for (const zbyla of vybrane.slice(vybrane.indexOf(brana) + 1)) {
        radky.push({ klic: zbyla.klic, kod: '', posledni: 'nespuštěno', doba: '' });
      }
      break;
    }
  }

  console.log('');
  console.log('| brána | kód | poslední řádek | doba |');
  console.log('| --- | --- | --- | --- |');
  for (const r of radky) {
    console.log('| ' + r.klic + ' | ' + r.kod + ' | ' + nakratko(r.posledni, 70) +
      ' | ' + r.doba + ' |');
  }
  console.log('');
  console.log(kodBehu === 0
    ? 'Všechny spuštěné brány vrátily nulu.'
    : 'Běh zastavila brána s kódem ' + kodBehu + '. Celý výstup je v ' + kam + '.');

  process.exit(kodBehu);
}

main();
