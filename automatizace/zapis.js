/* Automatizace, krok 3: zapis.
 *
 * Overi navrh a teprve pak ho zapise. Kdyz overeni neprojde, nezapisuje
 * se nic, nikam, a skript konci nenulovym kodem.
 *
 * Cil je jediny a je to tabulka automation_snimek v Supabase. Pise se
 * JEN TEHDY, kdyz jsou nastavene obe promenne prostredi
 * AUTOMATION_SUPABASE_URL a AUTOMATION_SUPABASE_KLIC.
 *
 * Pouziti:  node automatizace/zapis.js [zdroj]
 *            AUTOMATION_CIL=/jina/cesta.json node automatizace/zapis.js
 *            (pro nasucho)
 *
 * BEZ TAJEMSTVI SE TENHLE SKRIPT CHOVA STEJNE KLIDNE JAKO SBĚR. Kdyz
 * promenne nejsou, overi navrh a skonci nulou, aniz by sahl na sit.
 * Kdyby chybejici tajemstvi znamenalo pad, polozil by beh kazdemu, kdo
 * si repozitar rozklonuje nebo kdo secret jeste nedoplnil. Vzor je
 * tym/zapis.js.
 *
 * DO REPOZITARE SE NEZAPISUJE NIC. Rozdil proti tym/zapis.js je zamer:
 * snimek je radek za beh a hodinovy beh by vyrobil 8 760 commitu rocne.
 * Proto tu neni ani krok s commitem a workflow nema pravo zapisu.
 * Appka cte tabulku primo pres PostgREST pod vlastni RLS.
 *
 * SHODNY OBSAH SE ZNOVU NEVKLADA. Porovna se posledni ulozeny snimek
 * bez data vzniku s navrhem bez data vzniku; kdyz sedi, zapise se nic
 * a skript skonci nulou. Bez toho by hodinovy beh vyrobil 8 760 radku
 * rocne po par kilobajtech, ktere se lisi jednim datem. Vzor je
 * stejnyObsah() v tym/zapis.js.
 *
 * KLIC JE TAJNY A PATRI JEN DO PROSTREDI BEHU. Nikdy do repozitare,
 * nikdy do chatu, nikdy do artefaktu mezi pracemi. Brana
 * ios/Papayai/store.py ho hlida vzorem sb_secret_. Tajny klic RLS
 * obchazi, a prave proto smi psat do tabulky, do ktere appka psat
 * nesmi (migrace 0014 nema politiku na zapis).
 *
 * Overeni je tady schvalne znovu, i kdyz se da pustit i samostatne jako
 * overit.js. Zapis je posledni misto, kde se da cokoli zastavit, a kdo ho
 * pusti rucne bez overeni, at se mu to nepovede.
 *
 * Tenhle proces jako jediny drzi tajny klic k nasi databazi. Nema
 * v ruce nic ciziho: cte jen soubor, ktery prosel schematem. To je cela
 * pointa rozdeleni, viz .github/workflows/automatizace.yml. */

'use strict';

const fs = require('fs');
const path = require('path');
const { over } = require('./overit');

/* Kopie bez data vzniku. Datum se meni pri kazdem behu, obsah ne, a jen
   obsah rozhoduje, jestli ma cenu vkladat. */
function bezData(x) {
  const kopie = Object.assign({}, x);
  delete kopie.vzniklo;
  if (kopie.dnes && typeof kopie.dnes === 'object') {
    kopie.dnes = Object.assign({}, kopie.dnes);
    delete kopie.dnes.den;
  }
  return kopie;
}

function stejnyObsah(a, b) {
  return JSON.stringify(bezData(a)) === JSON.stringify(bezData(b));
}

async function posledni(url, key) {
  let r;
  try {
    r = await fetch(url + '/rest/v1/automation_snimek?select=snimek&order=vzniklo.desc&limit=1', {
      headers: { apikey: key, Authorization: 'Bearer ' + key }
    });
  } catch (e) {
    throw { sit: true };
  }
  if (r.status >= 400) throw { status: r.status };
  let json = null;
  try {
    json = await r.json();
  } catch (e) {
    json = null;
  }
  if (!Array.isArray(json) || !json.length) return null;
  return (json[0] && json[0].snimek) || null;
}

async function vloz(url, key, navrh) {
  let r;
  try {
    r = await fetch(url + '/rest/v1/automation_snimek', {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify({ snimek: navrh })
    });
  } catch (e) {
    throw { sit: true };
  }
  if (r.status !== 201 && r.status !== 200 && r.status !== 204) throw { status: r.status };
}

async function main() {
  const zdroj = process.argv[2] ||
    process.env.AUTOMATION_CIL ||
    path.join(__dirname, 'data', 'navrh.json');
  let navrh;
  try {
    navrh = JSON.parse(fs.readFileSync(zdroj, 'utf8'));
  } catch (e) {
    console.log('ZAPIS navrh neni: ' + zdroj);
    process.exit(2);
  }
  const chyba = over(navrh);
  if (chyba) {
    console.log('ZAPIS neprosel overenim: ' + chyba);
    process.exit(1);
  }
  const url = String(process.env.AUTOMATION_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = String(process.env.AUTOMATION_SUPABASE_KLIC || '').trim();
  if (!/^https:\/\/[^/]+/i.test(url) || !key) {
    console.log('ZAPIS overeno, neni kam psat: chybi AUTOMATION_SUPABASE_URL nebo AUTOMATION_SUPABASE_KLIC.');
    process.exit(0);
  }
  let predchozi;
  try {
    predchozi = await posledni(url, key);
  } catch (e) {
    console.log('ZAPIS posledni snimek se nedal precist, koncim kodem 1.');
    process.exit(1);
  }
  if (predchozi && stejnyObsah(predchozi, navrh)) {
    console.log('ZAPIS beze zmeny obsahu, nevklada se nic.');
    process.exit(0);
  }
  try {
    await vloz(url, key, navrh);
  } catch (e) {
    console.log('ZAPIS vlozeni selhalo, koncim kodem 1.');
    process.exit(1);
  }
  console.log('ZAPIS hotovo: snimek je v tabulce automation_snimek.');
}

if (require.main === module) main();

module.exports = { stejnyObsah: stejnyObsah, bezData: bezData };
