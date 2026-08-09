/* Lovec, krok 1: sběr.

   Projde čtyři veřejné zdroje a uloží, co našly, do lovec/data/surove.json.
   Nic víc. Žádný model, žádné hodnocení, žádný zápis do repozitáře.

   Použití:  HLIDAC_TOKEN=xxx node lovec/sber.js
             LOVEC_ZDROJE=hlidac,rss node lovec/sber.js   (jen na ladění)

   Tenhle proces jediný v celém řetězu čte cizí web. Proto nesmí mít token
   se zápisem do repozitáře: kdyby ho měl, stačilo by do popisu zakázky
   napsat pokyn a agent by si ho sám odnesl do commitu. Rozdělení je
   v .github/workflows/lovec.yml, tady je jen ta polovina, která čte.

   Čtení samo je ve čtyřech souborech v lovec/zdroje/, tady zůstal jen
   řetěz: zavolat je po řadě, posbírat výsledky a poznamenat, který zdroj
   chyběl. Do téhle etapy tu bylo i čtení Hlídače, teď je v zdroje/hlidac.js
   a nezměnilo se v něm nic než jméno souboru.

   ROZHRANÍ ZDROJE. Všechny čtyři vypadají stejně, aby je řetěz mohl volat
   v cyklu a nemusel o žádném z nich nic vědět:

     jmeno            klíč do výstupu, bez diakritiky
     nazev            jak se zdroj jmenuje česky
     licence          pod čím jsou data
     uvedeniZdroje    věta, která musí jít s daty dál
     povinny          viz níž
     limit            { strop, dotazuZaBeh, prodlevaMs }, jen na vypsání
     seber(prostredi) vrátí { polozky, dotazu, ...vlastní pole }

     prostredi = { dnes, den, posun(dnu), stahni, pamet, token }

   Tvar položky si určuje zdroj sám, protože každý nese jinou věc: zakázku,
   firmu, cenu, termín. Společné je jen jedno pravidlo, a to platí tvrdě:
   u každé položky je zdrojová URL a datum (docs/09-agent.md, právní
   hranice). Jediná výjimka je Hlídač, jehož položky jdou dál syrové, jak
   přišly z API, a odkaz k nim skládá posud.js z id zakázky. Je to zámek,
   ne nedodělek: model tak nemá jak odkaz změnit.

   POVINNÝ ZDROJ. Spadlý zdroj nesmí položit celý běh, ale jeden z nich
   je jiný než ostatní. Zakázky vede jenom Hlídač, takže běh bez něj by
   došel na konec s prázdným seznamem, a prázdný seznam se zapisuje: smazal
   by nálezy, které minulý týden platily. Proto je Hlídač povinný a jeho
   výpadek běh ukončí dřív, než se cokoli přepíše. Zbylé tři nesou podklad
   (nové firmy, ceny, termíny) a jejich výpadek stojí řádek v logu
   a záznam v poli chybejici. */

'use strict';

const { SOUBORY, uloz, den, posun, spi, konec } = require('./spolecne');
const { stahni, pametNaDisku, orizni } = require('./zdroje/nastroje');

const hlidac = require('./zdroje/hlidac');
const res = require('./zdroje/res');
const smlouvy = require('./zdroje/smlouvy');
const rss = require('./zdroje/rss');

/* Pořadí je schválně od nejdůležitějšího. Když dojde čas práce v Actions,
   ať chybí termíny, ne zakázky. */
const ZDROJE = [hlidac, res, smlouvy, rss];

/* Mezi zdroji se čeká, i když každý mluví s jiným serverem. Je to laciné
   (běh je týdenní) a drží to jedno pravidlo: agent nikdy nespěchá. */
const PRODLEVA_MS = 2000;

/* Verze surových dat. Jednička byla jediný zdroj a plochý soubor, dvojka
   má zdroje vedle sebe. Posud.js čte jen zaznamy, takže mu na verzi
   nezáleží, ale až se tvar zase změní, ať je podle čeho poznat starý
   artefakt. */
const VERZE = 2;

/** Výběr zdrojů z LOVEC_ZDROJE. Povinný zdroj z výběru vypadnout nemůže:
    běh bez zakázek by zapsal prázdný soubor, a to je smazání, ne výsledek. */
function vyber(seznam) {
  if (!seznam) return ZDROJE;
  const chtene = new Set(String(seznam).split(',').map((s) => s.trim()).filter(Boolean));
  return ZDROJE.filter((z) => z.povinny || chtene.has(z.jmeno));
}

/** Sběr ze všech zdrojů. Volby se dají podstrčit celé, viz nasucho.js:
    stahni místo sítě, pamet místo souboru, dnes místo dneška. */
async function sber(volby) {
  const v = volby || {};
  const dnes = v.dnes || new Date();

  const prostredi = {
    dnes,
    den: den(dnes),
    posun: (dnu) => den(posun(dnes, dnu)),
    stahni: v.stahni || stahni,
    pamet: v.pamet || pametNaDisku(),
    token: v.token || null,
    prodlevaMs: v.prodlevaMs,
  };

  const prodleva = v.prodlevaMs === undefined ? PRODLEVA_MS : v.prodlevaMs;
  const vybrane = vyber(v.jenZdroje || process.env.LOVEC_ZDROJE);

  const zdroje = {};
  const chybejici = [];
  const uvedeniZdroju = [];

  for (const zdroj of vybrane) {
    if (Object.keys(zdroje).length > 0 && prodleva) await spi(prodleva);

    try {
      const vysledek = await zdroj.seber(prostredi);
      const polozky = vysledek.polozky || [];

      zdroje[zdroj.jmeno] = Object.assign({
        stav: 'ok',
        nazev: zdroj.nazev,
        licence: zdroj.licence,
        uvedeniZdroje: zdroj.uvedeniZdroje,
        pocet: polozky.length,
      }, vysledek);

      uvedeniZdroju.push(zdroj.uvedeniZdroje);
      console.log('Lovec: ' + zdroj.nazev + ', ' + polozky.length + ' položek, ' +
        (vysledek.dotazu || 0) + ' dotazů' + (vysledek.nezmeneno ? ', beze změny od minule' : '') + '.');
    } catch (e) {
      if (zdroj.povinny) throw new Error(zdroj.nazev + ': ' + e.message);

      // Cizí hláška se ořezává. Do logu Actions vidí každý, kdo vidí
      // repozitář, a chybová odpověď cizího serveru není místo, kam se dá
      // spolehnout, že se nic nevejde.
      const duvod = orizni(e.message, 200);
      zdroje[zdroj.jmeno] = {
        stav: 'chyba',
        nazev: zdroj.nazev,
        licence: zdroj.licence,
        uvedeniZdroje: zdroj.uvedeniZdroje,
        pocet: 0,
        polozky: [],
        duvod,
      };
      chybejici.push({ jmeno: zdroj.jmeno, nazev: zdroj.nazev, duvod });
      console.warn('Lovec: zdroj ' + zdroj.nazev + ' chyběl, běh pokračuje bez něj. (' + duvod + ')');
    }
  }

  const zakazky = zdroje[hlidac.jmeno] || { polozky: [], dotaz: null };

  return {
    verze: VERZE,
    stazeno: new Date().toISOString(),
    uvedeniZdroju,
    chybejici,
    zdroje,

    /* Zakázky z Hlídače vyzvednuté nahoru, protože přesně tohle čte posud.js
       a jeho tvar se touhle etapou nemění. Nálezy do appky plynou zatím
       z jediného zdroje: schema.json má v poli zdroj jen Hlídač a odkaz musí
       vést na hlidacstatu.cz. Až se to změní, mění se schéma, tedy smlouva
       s obrazovkou, a to je vlastní krok, ne vedlejší účinek tohohle. */
    zdroj: hlidac.nazev,
    licence: hlidac.licence,
    uvedeniZdroje: hlidac.uvedeniZdroje,
    dotaz: zakazky.dotaz || null,
    pocet: (zakazky.polozky || []).length,
    zaznamy: zakazky.polozky || [],
  };
}

async function main() {
  let surova;
  try {
    surova = await sber();
  } catch (e) {
    konec('sběr se nepovedl: ' + e.message);
  }

  // Surová odpověď se ukládá tak, jak přišla, včetně polí, která nikdo dál
  // nepotřebuje. Kontaktní osoba u zakázky je jméno konkrétního člověka
  // a končí právě tady: do modelu ani do nalezy.json se nedostane
  // (posud.js posílá dál jen vyjmenovaná pole). Artefakt s tímhle souborem
  // proto v Actions žije jen pár dní, viz retention-days ve workflow.
  uloz(SOUBORY.surove, surova);

  const pocetZdroju = Object.keys(surova.zdroje).length;
  console.log('Lovec: hotovo, ' + pocetZdroju + ' zdrojů, ' + surova.pocet +
    ' zakázek, uloženo do ' + SOUBORY.surove);

  if (surova.chybejici.length) {
    console.log('Lovec: chyběly zdroje: ' +
      surova.chybejici.map((c) => c.nazev).join(', ') + '. Běh doběhl s tím, co má.');
  }
}

if (require.main === module) main();

module.exports = { sber, vyber, ZDROJE, VERZE };
