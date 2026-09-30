/* ============================================================
   Papayai, sdílená hlídka adres z dat. JEDNO MÍSTO, KDE SE
   ROZHODUJE, SMÍ-LI ADRESA DO href NEBO DO OKNA.

   Bez toho si každý modul napsal vlastní pravidlo a pravidla se
   rozešla: vnější soubor v app.py, odkaz() v sablony.js, jeden
   v obchodě a druhý v automatizaci. To jsou čtyři místa, kde se
   to dá přehlédnout, a tři z nich jsou dnes mrtvá. Kdyby se pravidlo
   jednou opravilo, opravilo by se jen v jednom.

   POVOLENO JE JEN http A https. Cokoliv jiného, hlavně javascript:
   a data:, je v souboru psaném agentem útok, ne překlep. Přes esc()
   by to prošlo, protože esc() utaví jen značku, ne schéma. Adresa
   se proto vrací jako prázdno, nikdy jako původní text, aby chybná
   hodnota nezůstala v atributu a nebylo v ní nic, co by otevřelo.

   OBDĚ FUNKCE, PROČ NE JEDNA:
     odkaz(x)  pro hodnotu v href. Navíc odmítá mezeru, uvozovku
               a závorku kdekoli v řetězci, protože tvoří značku,
               a zkracuje na 300 znaků.
     host(x)   pro window.open, kde se adresa čte přes new URL().
               Vrátí hostname, ne adresu: volající si k ní pak lepí
               vlastní cestu a hostname potřebuje zvlášť. Prázdno
               znamená nepustit, tedy v okně se nic neotevře.

   Toto je sdílené nářadí, ne obrazovka: stoji pred vsemi moduly
   diky jmenu souboru a moduly si to hledaji pri pouziti, ne pri
   nacteni, protoze poradi modulú drzi build.py. Bez tohoto
   souboru je spetaveni proste bez nej a adresy se nepusti, coz je
   spravny stav, ne chyba.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  /* Seznam schemat je schvalne tak kratky, jak jde: http a https.
     Cokoliv dalsiho, co by slo otevrit neco jineho nez web, tady
     neni. */
  var SCHEMATA = ['http:', 'https:'];

  function jeSchema(s) {
    return SCHEMATA.indexOf(s) >= 0;
  }

  function odkaz(x) {
    if (typeof x !== 'string') return '';
    var i = x.indexOf('://');
    if (i < 1 || !jeSchema(x.slice(0, i + 1))) return '';
    var zbytek = x.slice(i + 3);
    if (!zbytek || /[\s"'<>]/.test(zbytek)) return '';
    return x.slice(0, 300);
  }

  /* Treti tvar, pro sablony.js: jen https a bez zkraceni. Odkaz se tam
     lepi do zpravy, kterou chlovek posle dal pod svym jmenem, tak se
     zkracovat nesmi a http by byl odstup o schorem. Je to proto
     zamerne ostrejsi nez odkaz(), ne odnoz od nej. */
  function httpsAdresa(x) {
    if (typeof x !== 'string') return '';
    var i = x.indexOf('://');
    if (x.slice(0, i + 1) !== 'https:') return '';
    var zbytek = x.slice(i + 3);
    if (!zbytek || /[\s"'<>]/.test(zbytek)) return '';
    return x;
  }

  function host(x) {
    var u;
    try {
      u = new URL(x);
    } catch (e) {
      return '';
    }
    if (!jeSchema(u.protocol)) return '';
    return u.hostname || '';
  }

  window.Etalon.odkazy = {
    odkaz: odkaz,
    httpsAdresa: httpsAdresa,
    host: host
  };
})();
