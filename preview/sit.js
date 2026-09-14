/* Brány nepouštějí stránku ven.
   ===========================================================

   PROČ TENHLE SOUBOR VZNIKL. 27. srpna se do appky vestavělo připojení
   k projektu LAutomation (96-lautomation.js). Do té chvíle bylo prázdné
   a moduly Leads, Sends, Accounts a Replies se nikam neptaly; od té
   chvíle se ptají vždycky. Brány otevírají appku ze souboru, kde síť
   není, takže z toho bylo 50 hlášek "Failed to load resource:
   net::ERR_CONNECTION_RESET" v konzoli a čtyři brány spadly na chybách,
   které nejsou vadou appky. stul.js hlásil doslova "problémových: 0,
   rozdílů povrchu telefon proti stolu: 0" a přesto vracel jedničku.

   DRUHÝ DŮVOD JE HORŠÍ NEŽ PRVNÍ a je to ten skutečný. Brána projde
   34 obrazovek krát 5 šířek krát 2 vzhledy, tedy 340 otevření stránky,
   a každé z nich pošle na cizí projekt až pět dotazů. Jeden běh brány
   by cizí databázi vystřelil sedmnáct set dotazů. To se nemá stát ani
   omylem a nemá se to stát ani tehdy, když síť zrovna je.

   PROČ SE ODPOVÍDÁ MÍSTO ZAHOZENÍ. route.abort() vyrobí v konzoli tutéž
   hlášku, jakou má tenhle soubor odstranit, jen s jiným kódem. Dotazy
   na PostgREST se proto vyřídí prázdným polem, tedy platnou odpovědí:
   modul nakreslí prázdný stav a konzole zůstane čistá. MĚŘÍ SE TÍM
   PRÁZDNÝ STAV těch čtyř obrazovek, a to je schválně: brána má měřit
   rozvržení, ne cizí data, která se mění každou hodinu a s nimi by
   se měnil i výsledek brány.

   Co na PostgREST nevypadá, se zahazuje. Appka je jeden soubor a nic
   dalšího zvenku k vykreslení nepotřebuje, takže sem nemá co přijít;
   kdyby přišlo, ať je to vidět jako chyba, ne jako prázdno.
   =========================================================== */

'use strict';

/** Zavře stránce cestu ven. Volá se HNED po newPage a před goto:
    obsluha nasazená po načtení by první vlnu dotazů nechala projít. */
async function bezSite(p, options = {}) {
  await p.route(/^https?:\/\//i, function (route) {
    const u = route.request().url();
    // Projdi serves controlled fixtures on loopback; no public host is allowed.
    if (options.local && ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(u).hostname)) return route.continue();
    if (/\/(rest|auth)\/v1\//.test(u)) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: '[]'
      });
    }
    return route.abort();
  });
}

module.exports = { bezSite };
