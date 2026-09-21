/* Kanonická Papayai databáze. Pevná REST cesta, bez klíčů v URL a výpisu. */
'use strict';
function klient() {
  const url = new URL(process.env.SUPABASE_URL || 'https://invalid');
  if (url.origin !== 'https://bsjsrzrdryrltjoobqdv.supabase.co' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('databaze: nastav kanonický SUPABASE_URL');
  }
  const klic = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!klic) throw new Error('databaze: chybí SUPABASE_SERVICE_ROLE_KEY');
  async function dotaz(cesta, { method = 'GET', body, prefer } = {}) {
    if (!/^(?:li_leads|li_companies|rpc\/hunter_save_draft)(?:\?|$)/.test(cesta)) throw new Error('databaze: nepovolená cesta');
    const odpoved = await fetch(url.origin + '/rest/v1/' + cesta, { method, redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { apikey: klic, Authorization: 'Bearer ' + klic, 'Content-Type': 'application/json',
        ...(prefer ? { Prefer: prefer } : {}) }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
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
