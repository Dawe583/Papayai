/* Spolecna hlidka pro ty tri SQL kontrakty, ktere potrebuji PGlite.
 *
 * PROCH DVA ROZNE POCHOPY BY BYLY NEPRAVIDELNE. `migrace-pg.cjs` pri
 * chybejicim PostgreSQLu vypise SKIP a skonci kodem 0, protoze tam jeste
 * jina brana, ktera migrace posoudi ctenim textu. Tady to neplati: tyto
 * tri brany jedou jedine tak, ze opravdu spusti migrace, a zadna jina je
 * nahradit nemuze. `prime/brany.js:262-263` to rika primo: nespubena
 * brana nic netvrdi a ticho preskocit by bylo presne to, coz tyto tri
 * brany maji chranit.
 *
 * PROTO KOD 1. Tichy zluty je lez a krasny nadpis v tabulce bran by byl
 * pravdivy jen napul: klic pise svelte, kod 0, ale zadna kontrola se
 * nespustila. Kdyz ma modul chybet, at to vypise takhle:
 *
 *   SKIP  li-worker-contract: chybi modul @electric-sql/pglite.
 *         Bez nej se migrace nespusti a brana nic neoveruje.
 *         Instaluj ho podle supabase/tests/README.md:9-14
 *
 * Posledni neprazdny radek je zamerne veta o instalaci, protoze
 * `prime/brany.js:295` bere do tabulky prave posledni radek vystupu.
 * Chyba `module not found` by se v tabulce neukazala vubec.
 *
 * Pouziti: const { PGlite } = require('./pglite-bez-modulu.cjs').PGlite('li-worker-contract');
 *
 * VRACI CELY MODUL, NE TRIDU. Vsechny tri volajici si sahaji na
 * `{ PGlite }`, tedy na jmenovany export; kdyby helper vracel samotnou
 * tridu, rozpadlo by to na `undefined` a brana skoncila na
 * `PGlite is not a constructor`, coz vypada jako rozbitý modul, ač je
 * v pořádku nainstalovaný. */
'use strict';

const MODUL = '@electric-sql/pglite';
/** Vrati modul @electric-sql/pglite, nebo ukonci branu s vysvetlenim, proc nebezi. */

/** Vrati modul v ocakavanem tvaru, nebo ukonci branu s vysvetlenim. */
function PGlite(jmenoBrany) {
  try {
    return { PGlite: require(MODUL).PGlite };
  } catch (chyba) {
    /* Hleda se presne ta jedna zprava, kterou Node napise pro chybejici
       primou zavislost. Rozbity balicek pise jine cislo: `Cannot find
       module 'neco' from '@electric-sql/pglite'`. Ten nesmi skoncit jako
       SKIP, protože pak by brana tvrdila, že chybi modul, když ve
       skutecnosti modul je a selhal uvnitr. Porovnava se jen prvni radek,
       protoze od Node 12 k tomu pripojuje `Require stack:` se cestami. */
    const prvniRadek = chyba && String(chyba.message || '').split('\n')[0];
    const chybi = chyba && chyba.code === 'MODULE_NOT_FOUND' &&
      prvniRadek === "Cannot find module '" + MODUL + "'";
    if (!chybi) throw chyba;
    console.log('SKIP  ' + jmenoBrany + ': chybi modul ' + MODUL + '. Bez nej se migrace nespusti a brana nic neoveruje. Instaluj ho podle supabase/tests/README.md:9-14');
    process.exit(1);
  }
}

module.exports = { PGlite };
