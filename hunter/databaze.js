/* Kanonická Papayai databáze. Pevná REST cesta, bez klíčů v URL a výpisu. */
'use strict';
/* Cteni sluzebniho klice je v lihunt/klic.js, sdilene se zapisem Lovu a
 * edge funkci. Supabase do konce roku 2026 odebere klicum service_role
 * JWT verzi a nahradi ji kratkym retezcem sb_secret_, ktery neni JWT
 * a musi jet jen v hlavicce apikey. Tady se proto nerozhoduje, ktera
 * hlavicka patri ke kteremu klici: to vi tenhle soubor. */
const { klic, hlavicky, chyba } = require('../lihunt/klic');
function klient() {
  const url = new URL(process.env.SUPABASE_URL || 'https://invalid');
  if (url.origin !== 'https://bsjsrzrdryrltjoobqdv.supabase.co' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('databaze: nastav kanonický SUPABASE_URL');
  }
  const k = klic(process.env);
  if (!k.klic) throw new Error(chyba('databaze'));
  async function dotaz(cesta, { method = 'GET', body, prefer } = {}) {
    if (!/^(?:li_leads|li_companies|rpc\/hunter_save_draft)(?:\?|$)/.test(cesta)) throw new Error('databaze: nepovolená cesta');
    const odpoved = await fetch(url.origin + '/rest/v1/' + cesta, { method, redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { ...hlavicky(k), ...(prefer ? { Prefer: prefer } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    if (!odpoved.ok) {
      await odpoved.body?.cancel();
      throw new Error('databaze: HTTP ' + odpoved.status);
    }
    if (odpoved.status === 204) return null;
    return odpoved.json();
  }
  return { dotaz };
}
const filtr = (op, hodnota) => op + '.' + JSON.stringify(String(hodnota));
module.exports = { klient, filtr };
