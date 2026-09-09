/* Automatizace, overeni navrhu proti smlouve.
 *
 * Overi navrh driv, nez se cokoli zapise. Kdyz overeni neprojde,
 * nezapisuje se nic, nikam, a skript konci nenulovym kodem.
 *
 * Pouziti:  node automatizace/overit.js [zdroj]
 *           zdroj je cesta k navrh.json, vychozi automatizace/data/navrh.json
 *
 * Smlouva je automatizace/schema.json. Overeni je psane rukou, bez
 * zavislosti: repozitar nema pro tuhle ulohu node_modules a tahat je
 * kvuli jednomu souboru by byla vetsi zavislost nez cely skript.
 * Pravidla kopiruji schema.json doslova; kdyz se smlouva zmeni, meni
 * se obe mista a nasucho.js to pozná, protoze vzorek projde obema.
 *
 * PROC SE TU HLIDA I TO, CO SCHEMA NEREKNE. Schema rika tvar, ale
 * osobni udaj muze mit spravny tvar: retezec misto cisla neprojde,
 * ale e-mail v klici schranky ano. Proto klic schranky nesmi obsahovat
 * zavinac a navrh nesmi obsahovat klice full_name, linkedin_url,
 * xray_url, email ani company. Kdo bude chtit videt jmena, otevre si
 * jejich /app, kde ta data patri.
 *
 * Vystup: na stdout jedna veta, kod 0 proslo, 1 neproslo, 2 soubor
 * neni nebo se neda precist. */

'use strict';

const fs = require('fs');
const path = require('path');

const STAVY = ['NEW', 'INVITED', 'ACCEPTED', 'MSG1', 'MSG2', 'MSG3', 'REPLIED', 'CLOSED'];
const DEN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const KLIC = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const ZAKAZANE_KLICE = ['full_name', 'fullname', 'linkedin_url', 'xray_url', 'email', 'company', 'jmeno', 'telefon', 'ico'];

/* Cele cislo v rozmezi. Cislo z venku se kresli na displeji, takze musi
   mit strop: pokazeny beh nesmi psat miliony. */
function pocet(x, strop) {
  return Number.isInteger(x) && x >= 0 && x <= strop;
}

function den(x) {
  if (typeof x !== 'string' || !DEN.test(x)) return false;
  const d = new Date(x + 'T00:00:00Z');
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === x;
}

/* Rekurze pres cely navrh: zadny klic z vyctu zakazanych, zadny zavinac
   v retezcich. Zavinac v textu znamena e-mail a e-mail sem nepatri. */
function bezOsobnich(x) {
  if (Array.isArray(x)) return x.every(bezOsobnich);
  if (x && typeof x === 'object') {
    return Object.keys(x).every(function (k) {
      if (ZAKAZANE_KLICE.indexOf(k.toLowerCase()) >= 0) return false;
      return bezOsobnich(x[k]);
    });
  }
  if (typeof x === 'string') return x.indexOf('@') < 0;
  return true;
}

function schranka(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return 'schranka neni objekt';
  const klice = Object.keys(x).sort().join(',');
  if (klice !== 'chyby7d,dnes,klic,posledniChyba,strop' &&
      klice !== 'chyby7d,dnes,klic,strop') return 'schranka ma jine klice: ' + klice;
  if (typeof x.klic !== 'string' || !KLIC.test(x.klic)) return 'spatny klic schranky';
  if (x.klic.indexOf('@') >= 0) return 'klic schranky nese zavinac';
  if (!pocet(x.dnes, 99999)) return 'spatne dnes u schranky';
  if (!pocet(x.strop, 99999)) return 'spatny strop u schranky';
  if (!pocet(x.chyby7d, 99999)) return 'spatne chyby u schranky';
  if (x.posledniChyba !== undefined && x.posledniChyba !== null && !den(x.posledniChyba)) {
    return 'spatna posledniChyba u schranky';
  }
  return null;
}

/* Vraci null, kdyz je navrh v poradku, jinak vetu s duvodem. */
function over(navrh) {
  if (!navrh || typeof navrh !== 'object' || Array.isArray(navrh)) return 'navrh neni objekt';
  const klice = Object.keys(navrh).sort().join(',');
  if (klice !== 'dnes,fronta,kOku,schranky,ulohy,verze,vzniklo') return 'spatne klice navrhu: ' + klice;
  if (navrh.verze !== 1) return 'neznama verze, hadat se nebude';
  if (!den(navrh.vzniklo)) return 'spatne vzniklo, ceka se den YYYY-MM-DD';

  const f = navrh.fronta;
  if (!f || typeof f !== 'object') return 'spatna fronta';
  if (!pocet(f.celkem, 999999)) return 'spatny pocet fronty';
  if (!f.podleStavu || typeof f.podleStavu !== 'object' || Array.isArray(f.podleStavu)) {
    return 'spatny rozpad fronty';
  }
  const spatnyStav = Object.keys(f.podleStavu).filter(function (k) { return STAVY.indexOf(k) < 0; });
  if (spatnyStav.length) return 'neznamy stav cesty: ' + spatnyStav.join(',');
  const spatnyPocet = Object.keys(f.podleStavu).filter(function (k) { return !pocet(f.podleStavu[k], 999999); });
  if (spatnyPocet.length) return 'spatny pocet u stavu: ' + spatnyPocet.join(',');

  const d = navrh.dnes;
  if (!d || typeof d !== 'object') return 'spatny dnesek';
  if (!den(d.den)) return 'spatny den dneska';
  if (!pocet(d.pozvanky, 99999)) return 'spatne pozvanky';
  if (!pocet(d.stropPozvanky, 99999)) return 'spatny strop pozvanek';
  if (!pocet(d.zpravy, 99999)) return 'spatne zpravy';
  if (!pocet(d.stropZpravy, 99999)) return 'spatny strop zprav';

  if (!Array.isArray(navrh.schranky)) return 'schranky nejsou pole';
  if (navrh.schranky.length > 50) return 'schranek je pres padesat';
  for (let i = 0; i < navrh.schranky.length; i++) {
    const chyba = schranka(navrh.schranky[i]);
    if (chyba) return 'schranka ' + i + ': ' + chyba;
  }

  if (!navrh.kOku || typeof navrh.kOku !== 'object') return 'spatne kOku';
  if (!pocet(navrh.kOku.ceka, 99999)) return 'spatne cekajici k oku';
  if (!pocet(navrh.kOku.koncepty, 99999)) return 'spatne koncepty';

  if (!navrh.ulohy || typeof navrh.ulohy !== 'object') return 'spatne ulohy';
  if (!pocet(navrh.ulohy.ceka, 99999)) return 'spatne cekajici ulohy';

  if (!bezOsobnich(navrh)) return 'navrh nese osobni udaj nebo zakazany klic';
  return null;
}

function main() {
  const zdroj = process.argv[2] ||
    path.join(__dirname, 'data', 'navrh.json');
  let syrove;
  try {
    syrove = fs.readFileSync(zdroj, 'utf8');
  } catch (e) {
    console.log('OVERIT navrh neni: ' + zdroj);
    process.exit(2);
  }
  let navrh;
  try {
    navrh = JSON.parse(syrove);
  } catch (e) {
    console.log('OVERIT navrh neni JSON: ' + e.message);
    process.exit(1);
  }
  const chyba = over(navrh);
  if (chyba) {
    console.log('OVERIT neprosel: ' + chyba);
    process.exit(1);
  }
  console.log('OVERIT prosel: ' + zdroj);
}

if (require.main === module) main();

module.exports = { over: over, STAVY: STAVY };
