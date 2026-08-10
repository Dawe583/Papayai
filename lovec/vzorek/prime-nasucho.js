#!/usr/bin/env node
/* Falešný prime-agent pro běh nasucho.

   Tváří se jako Prime Agent v bezhlavém režimu: přečte argumenty, podle
   systémového promptu a zprávy pozná, o co jde, a vysype na stdout JSON
   řádky, jak to dělá --mode json. Odpověď si bere z tabulky připravených
   případů v ./odpovedi.

   Použití: nasucho.js nastaví PRIME_AGENT_BIN na tenhle soubor a pak volá
   skutečný mozek.js. Tím se zkouší i to, co s Prime Agentem přibylo:
   skládání argumentů, čtení událostí po řádcích a vytahování objektu
   z odpovědi. Podstrčená funkce místo volej() nic z toho neprojede.

   Proč vlastní binárka a ne podstrčený spawn. Hranice procesu je to
   podstatné, co se má zkoušet: argumenty jdou polem a bez shellu, zpráva
   je jeden argument a klíč se předává prostředím. Nic z toho se nedá
   ověřit, když se ta hranice obejde.

   Řízení zvenčí, všechno přes prostředí, protože argumenty patří tomu,
   kdo binárku volá, tedy mozek.js:

     PRIME_NASUCHO_PRIPAD    jméno případu z tabulky PRIPADY
     PRIME_NASUCHO_KRITIK    beru, prepis, past, spatny
     PRIME_NASUCHO_HLEDANI   ok, nedostupne
     PRIME_NASUCHO_ZAZNAM    kam zapsat, s čím byla binárka spuštěná

   Když případ není zadaný, pozná se role podle systémového promptu
   a odpoví se tak, jak by v poctivém běhu odpověděl model. */

'use strict';

const fs = require('fs');

const O = require('./odpovedi');

/* Volby bez hodnoty a volby s hodnotou. Neznámá volba je chyba schválně:
   překlep v mozek.js má být vidět hned, ne až na ostrém běhu, kde by ho
   Prime Agent nejspíš mlčky přeskočil. */
const PREPINACE = [
  '-p', '--no-tools', '--no-session', '--no-context-files',
  '--no-extensions', '--no-prompt-templates',
];

const S_HODNOTOU = [
  '--mode', '--provider', '--model', '--thinking', '--tools',
  '--system-prompt', '--append-system-prompt', '--skill',
];

function selzi(duvod) {
  process.stderr.write('prime-nasucho: ' + duvod + '\n');
  process.exit(64);
}

function rozeber(argv) {
  const volby = { prepinace: [], hodnoty: {}, zpravy: [] };

  for (let i = 0; i < argv.length; i++) {
    const kus = argv[i];

    if (kus === '--') {
      volby.zpravy = argv.slice(i + 1);
      break;
    }
    if (PREPINACE.indexOf(kus) >= 0) {
      volby.prepinace.push(kus);
      continue;
    }
    if (S_HODNOTOU.indexOf(kus) >= 0) {
      if (i + 1 >= argv.length) selzi('volba ' + kus + ' nemá hodnotu');
      volby.hodnoty[kus] = argv[i + 1];
      i++;
      continue;
    }
    selzi('neznámá volba ' + JSON.stringify(kus));
  }

  // Kontrakt, na kterém stojí zbytek. Kdyby ho mozek.js porušil, ostrý
  // Prime Agent by se choval jinak, než co tahle binárka předstírá, a běh
  // nasucho by lhal.
  if (volby.prepinace.indexOf('-p') < 0) selzi('chybí -p, tohle není bezhlavý běh');
  if (volby.hodnoty['--mode'] !== 'json') selzi('chybí --mode json');
  if (volby.zpravy.length !== 1) {
    selzi('za -- má být právě jedna zpráva, je jich ' + volby.zpravy.length);
  }

  return volby;
}

/** Zápis o spuštění. Nasucho.js z něj čte, s čím byla binárka zavolaná,
    hlavně jestli zpráva dorazila celá a jako jeden argument. */
function zapisZaznam(volby) {
  const kam = process.env.PRIME_NASUCHO_ZAZNAM;
  if (!kam) return;

  const zaznam = {
    argv: process.argv.slice(2),
    prepinace: volby.prepinace,
    hodnoty: volby.hodnoty,
    zprava: volby.zpravy[0],
    // Klíč se nesmí objevit v argumentech, patří jen do prostředí. Tady se
    // jen říká, jestli dorazil, ne jaký je.
    klicVProstredi: typeof process.env.ANTHROPIC_API_KEY === 'string' &&
      process.env.ANTHROPIC_API_KEY !== '',
  };
  fs.appendFileSync(kam, JSON.stringify(zaznam) + '\n');
}

/* ----------------------------------------------------------------
   Co odpovědět.
   ---------------------------------------------------------------- */

function kritika(nalez) {
  const jak = process.env.PRIME_NASUCHO_KRITIK || 'beru';
  if (jak === 'prepis') return O.kritikaPrepis(nalez);
  if (jak === 'past') return O.kritikaPast();
  if (jak === 'spatny') {
    return Object.assign(O.kritikaPrepis(nalez), { prepis: O.prepisSpatny() });
  }
  return O.kritikaBeru();
}

function brief() {
  if (process.env.PRIME_NASUCHO_HLEDANI === 'nedostupne') {
    return { hledani: 'nedostupne', fakta: [] };
  }
  return { hledani: 'ok', fakta: O.FAKTA_SPATNA.concat(O.FAKTA_DOBRA) };
}

/** Role podle systémového promptu. Věty jsou opsané ze zadání v posud.js,
    psani.js a brief.js, takže kdo je přepíše, musí sáhnout i sem. Je to
    schválně: falešná binárka, která odpovídá na cokoli, by prošla i tehdy,
    když by se prompt ztratil cestou. */
function podleRole(system, zprava) {
  const vidi = O.idZeZpravy(zprava);

  if (/Třídíš veřejné zakázky/.test(system)) {
    return { kandidati: O.KANDIDATI.filter((k) => vidi.indexOf(k.id) >= 0) };
  }
  if (/Posuzuješ veřejné zakázky/.test(system)) {
    return { nalezy: O.NALEZY.filter((n) => vidi.indexOf(n.id) >= 0) };
  }
  if (/Jsi oponent/.test(system)) {
    return kritika(O.nalezZeZpravy(zprava));
  }
  if (/Píšeš návrh prvního oslovení/.test(system)) {
    return O.navrhy(O.nalezZeZpravy(zprava));
  }
  if (/Sháníš veřejná fakta/.test(system)) {
    return brief();
  }

  selzi('systémový prompt nesedí na žádnou známou roli');
  return null;
}

/** Vybraný případ v jednotném tvaru: text odpovědi, chyba v události,
    chybový výstup, návratový kód a smetí mezi řádky. */
function vyberPripad(volby) {
  const jmeno = process.env.PRIME_NASUCHO_PRIPAD;

  if (jmeno) {
    const pripad = O.PRIPADY[jmeno];
    if (!pripad) selzi('neznámý případ ' + JSON.stringify(jmeno));
    return pripad;
  }

  const system = volby.hodnoty['--system-prompt'] || '';
  const hodnota = podleRole(system, volby.zpravy[0]);
  return { text: () => O.vBloku(hodnota) };
}

/* ----------------------------------------------------------------
   Události.
   ---------------------------------------------------------------- */

function radek(udalost) {
  process.stdout.write(JSON.stringify(udalost) + '\n');
}

function zprava(text) {
  return {
    role: 'assistant',
    content: [
      // Přemýšlení je taky část obsahu a do odpovědi nepatří. Kdyby si ho
      // mozek.js bral, nerozparsuje se z něj JSON a bylo by to vidět.
      { type: 'thinking', thinking: 'Tohle je přemýšlení a do odpovědi nepatří.' },
      { type: 'text', text },
    ],
  };
}

function vypis(pripad, volby) {
  radek({
    type: 'session',
    id: 'nasucho',
    provider: volby.hodnoty['--provider'] || 'anthropic',
    model: volby.hodnoty['--model'] || 'neuveden',
  });

  if (pripad.smeti) {
    // Prime Agent umí mezi události vypsat i něco jiného. Poslední řádek
    // začíná složenou závorkou a JSON přesto není, na tom se pozná, že se
    // řádek přeskakuje po neúspěšném parsování, ne jen podle prvního znaku.
    process.stdout.write('Loaded 3 skills from ~/.prime/skills\n');
    process.stdout.write('\n');
    process.stdout.write('{ tohle není JSON }\n');
  }

  // Starší odpověď ve stejném běhu. Platí ta poslední, takže kdyby si
  // mozek.js bral první, dostane 'stary' a zkouška to pozná.
  const starsi = zprava(O.vBloku({ odpoved: 'stary', pocet: 1 }));
  radek({ type: 'message_end', message: starsi });

  if (pripad.chyba) {
    const chybna = Object.assign(zprava(''), {
      stopReason: 'error',
      errorMessage: pripad.chyba,
    });
    radek({ type: 'agent_end', messages: [starsi, chybna] });
    return;
  }

  const text = pripad.text(volby.zpravy[0]);
  const posledni = zprava(text);
  radek({ type: 'message_end', message: posledni });
  radek({
    type: 'agent_end',
    messages: [{ role: 'user', content: [{ type: 'text', text: volby.zpravy[0] }] }, starsi, posledni],
  });
}

function main() {
  const volby = rozeber(process.argv.slice(2));
  zapisZaznam(volby);

  const pripad = vyberPripad(volby);

  if (pripad.stderr) process.stderr.write(pripad.stderr);
  if (pripad.text || pripad.chyba) vypis(pripad, volby);

  process.exit(pripad.kod || 0);
}

main();
