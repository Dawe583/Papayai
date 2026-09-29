import behavior from '../../../lihunt/beh.js';
import research from '../../../lihunt/profile-research.js';
import * as klicModul from '../../../lihunt/klic.js';
export const proved = behavior.proved;
export const researchPerson = research.researchPerson;

/* Cteni sluzebniho klice Supabase pro index.ts.
 *
 * PROC TU, PROC NE V INDEX.TS
 *
 * index.ts smi importovat jen './worker.js', protoze to je jediny
 * soubor, ktery se nasazuje. Brana supabase/tests/li-discovery-sestaveni.cjs
 * kontroluje, ze index.ts na nej ukazuje, a nasazeni posila prave bundl.
 * Dalsi relativni import z index.ts by tedy nebyl v repu pri nasazeni a
 * selhal by az u vlastnika na cizi stroji, kde by nikdo nebyl schopny
 * chybu dohledat.
 *
 * Proto klic vchazi do bundlu tady, kde se uz beha takhle: worker-entry.mjs
 * bere z lihunt/ beh.js a profile-research.js pres '../../../lihunt/...',
 * takze lihunt/klic.js se sestavuje stejnou cestou a neni v bundlech nove
 * misto, kde by se mohla rozstrelit.
 *
 * Cely modul se reexportuje, ne jen dve funkce, aby pri pridani dalsiho
 * exportu v lihunt/klic.js nemusel nikdo sem chodit dopisovat radek a aby
 * neselhala tise, kdyz se jmeno v lihunt/klic.js prejmenuje.
 *
 * Funkce bere prostredi jako argument, ne z Deno.env, aby sel spustit
 * v Node brane supabase/functions/li-discovery/auth-test.cjs, ktera
 * index.ts spousti ve virtualnim kontextu s vlastnim slovnikem promennych.
 * Deno.env zde neni, a v tomhle souboru ani jinde neni potreba. */
export const { klic, hlavicky, chyba, SLOVNIK } = klicModul;
