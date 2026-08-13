/* Lovec, kontrola překladu jmen modelů.

   Použití:  node lovec/mapa.js

   Lovec si o modely říká jmény, jak je zná Anthropic, tedy claude-opus-5.
   Když běh jede přes jiného poskytovatele, musí se ta jména přeložit
   proměnnou PRIME_MODEL_MAPA, viz mozek.js a docs/13-prime-agent.md.

   Bez překladu se nestane nic hezkého. OpenRouter jméno bez předpony
   odmítne, jenže až ve chvíli, kdy se ho na ten model někdo zeptá, a to je
   v běhu Actions až po sběru, tedy po dvaceti pěti minutách stahování
   registru ekonomických subjektů. Tenhle skript se ptá na to samé dřív, za
   vteřinu a bez sítě, a proto stojí v první práci běhu vedle volby
   poskytovatele. Je to stejný důvod, proč tam ta volba je: běh, který nemá
   čím data posoudit, má skončit dřív, než je stáhne.

   Vypisuje se to vždycky, i když je všechno v pořádku. V logu má být vidět,
   který model doopravdy poběží. Platit za jiný model, než o kterém si
   všichni myslí, že běží, je tichá vada, a tiché vady jsou nejdražší. */

'use strict';

const { poskytovatel, prelozModel, mapaModelu } = require('./mozek');
const { MODEL_TRIDENI, MODEL_POSUDEK } = require('./posud');
const { MODEL: MODEL_PISAR } = require('./pisar');
const { MODEL: MODEL_BRIEF } = require('./brief');

/* Poskytovatel, který zná jména Lovce tak, jak jsou. Jediný, u kterého
   překlad není potřeba, protože přesně z jeho ceníku ta jména pochází. */
const DOMACI = 'anthropic';

/* Poskytovatel, jehož jméno modelu má vždycky tvar vyrobce/model. Lomítko
   je tu jediné pravidlo, které se dá ověřit bez sítě a bez klíče, a chytí
   všechny tři obvyklé případy naráz: mapa chybí celá, mapa chybí u jednoho
   modelu, a v mapě je jméno bez předpony. */
const S_LOMITKEM = 'openrouter';

/** Role a model, o který si každá říká. Bere se to z modulů, ne z opsaného
    seznamu: opsaný seznam by přežil první změnu modelu a od té chvíle by
    kontrola hlídala něco, co už neběží. */
function role() {
  return [
    { role: 'třídění', kdo: 'posud.js', model: MODEL_TRIDENI },
    { role: 'posudek', kdo: 'posud.js', model: MODEL_POSUDEK },
    { role: 'briefing', kdo: 'brief.js', model: MODEL_BRIEF },
    { role: 'psaní', kdo: 'pisar.js', model: MODEL_PISAR },
  ];
}

/** Jména modelů, o která si Lovec říká, každé jednou a v pořadí výskytu. */
function zadanaJmena() {
  const videna = [];
  for (const r of role()) {
    if (videna.indexOf(r.model) < 0) videna.push(r.model);
  }
  return videna;
}

/** Co se dnešním nastavením doopravdy stane. Nic neověřuje, jen to složí
    dohromady, aby se to dalo naráz vypsat i posoudit. */
function stav() {
  const kdo = poskytovatel();
  const mapa = mapaModelu() || Object.create(null);
  const radky = role().map((r) => ({
    role: r.role,
    kdo: r.kdo,
    zadano: r.model,
    odejde: prelozModel(r.model),
    vMape: Object.prototype.hasOwnProperty.call(mapa, r.model),
  }));
  return { kdo, mapa, radky };
}

/** Co je na dnešním nastavení špatně. Prázdné pole znamená, že je to
    v pořádku. Vrací věty, ne kódy: čte to člověk v logu běhu. */
function potize(s) {
  if (s.kdo === DOMACI) return [];

  const problemy = [];

  const chybi = zadanaJmena().filter((m) =>
    !Object.prototype.hasOwnProperty.call(s.mapa, m));
  if (chybi.length) {
    problemy.push('PRIME_MODEL_MAPA nepřekládá ' + chybi.join(' ani ') +
      ', takže by Lovec o ten model požádal poskytovatele ' + s.kdo +
      ' jménem z ceníku Anthropicu.');
  }

  if (s.kdo === S_LOMITKEM) {
    const bezLomitka = s.radky
      .filter((r) => r.odejde.indexOf('/') < 0)
      .map((r) => r.odejde);
    const jednou = bezLomitka.filter((m, i) => bezLomitka.indexOf(m) === i);
    // Chybějící překlad se tímhle projeví podruhé, a to je schválně: každá
    // věta říká něco jiného, tahle to, co odmítne druhá strana.
    if (jednou.length) {
      problemy.push('OpenRouter chce jméno ve tvaru vyrobce/model a odmítne ' +
        jednou.join(', ') + '. Lomítko v tom jméně chybí.');
    }
  }

  return problemy;
}

/** Položky mapy, o které si nikdo neřekne. Není to chyba běhu, ale skoro
    vždycky je to překlep na levé straně, a ten se jinak pozná až tím, že
    se překlad neprovede. */
function nepouzite(s) {
  const zadana = zadanaJmena();
  return Object.keys(s.mapa).filter((k) => zadana.indexOf(k) < 0);
}

/** Hotová hodnota k vložení, se zástupným jménem na pravé straně. Vzory
   modelů sem schválně nepatří: ceny i nabídka se mění a doporučení, které
   za půl roku neplatí, je horší než odkaz na dokument, kde se udržuje. */
function vzorHodnoty() {
  return zadanaJmena().map((m) => m + '=vyrobce/model').join(',');
}

function sirka(radky, pole) {
  return radky.reduce((n, r) => Math.max(n, r[pole].length), 0);
}

function vypis(s) {
  console.log('Poskytovatel modelu: ' + s.kdo +
    (s.kdo === DOMACI ? ', jména modelů se nepřekládají' : ''));

  const a = sirka(s.radky, 'role');
  const b = sirka(s.radky, 'kdo');
  const c = sirka(s.radky, 'zadano');
  for (const r of s.radky) {
    console.log('  ' + r.role.padEnd(a) + '  ' + r.kdo.padEnd(b) + '  ' +
      r.zadano.padEnd(c) + '  jde jako  ' + r.odejde);
  }

  for (const k of nepouzite(s)) {
    console.log('  pozor: PRIME_MODEL_MAPA překládá ' + k +
      ', o ten model si ale nikdo neřekne. Překlep na levé straně?');
  }
}

/** Vrací počet potíží. Nula znamená, že se běh může rozjet. */
function zkontroluj() {
  const s = stav();
  vypis(s);

  const problemy = potize(s);
  if (!problemy.length) return 0;

  const rada = 'Nastav proměnnou repozitáře PRIME_MODEL_MAPA (Settings, ' +
    'Secrets and variables, Actions, záložka Variables) na tvar ' +
    vzorHodnoty() + '. Není to tajemství, je to nastavení. ' +
    'Doporučené modely a jejich ceny jsou v docs/13-prime-agent.md.';

  // V Actions se hláška zvýrazní a vyskočí nad log, jinde je to obyčejný
  // řádek na chybový výstup.
  if (process.env.GITHUB_ACTIONS === 'true') {
    console.log('::error title=Lovec neumí přeložit jména modelů::' +
      problemy.join(' ') + ' ' + rada);
  } else {
    for (const p of problemy) console.error('mapa: ' + p);
    console.error('mapa: ' + rada);
  }

  return problemy.length;
}

function main() {
  let potizi;
  try {
    potizi = zkontroluj();
  } catch (e) {
    // Sem spadne rozsypaná mapa, na kterou mozek.js schválně vyhazuje.
    // Hlášku má, takže z ní tady zbývá udělat řádek, ne výpis zásobníku:
    // ten v logu běhu nikomu neporadí a tu jednu užitečnou větu utopí.
    // Pokyn pro Actions musí jít na standardní výstup, jinak se z něj
    // anotace nestane a zbyde z něj obyčejný řádek v logu.
    if (process.env.GITHUB_ACTIONS === 'true') {
      console.log('::error title=Lovec nerozumí PRIME_MODEL_MAPA::' + e.message);
    } else {
      console.error('mapa: ' + e.message);
    }
    process.exit(1);
  }

  if (potizi > 0) process.exit(1);
  console.log('Překlad jmen modelů je v pořádku.');
}

if (require.main === module) main();

module.exports = { zkontroluj, stav, potize, nepouzite, zadanaJmena, vzorHodnoty };
