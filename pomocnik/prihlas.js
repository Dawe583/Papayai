/* Pomocnik, jednorazove prihlaseni k databazi.
 *
 * Pouziti (jednou na kazdem domacim pocitaci):
 *   POMOCNIK_URL=https://xxx.supabase.co POMOCNIK_KLIC=verejny-klic
 *     POMOCNIK_EMAIL=ja@firma.cz POMOCNIK_HESLO=... node pomocnik/prihlas.js
 *
 * Heslo se pouzije jen pro tenhle jeden beh a nikam se neuklada:
 * klient si do slozky profil/ (gitignore) ulozi jen tokeny, dal se
 * jezdi na refresh tokenu. Sluzba pak bezi bez hesla, jen s URL,
 * klicem a uctem. Prihlasuje se clen tymu svym mailem do Papayai,
 * s LinkedInem to nema nic spolecneho: tam se prihlasuje vlastnik
 * sam v profilu prohlizece. */

'use strict';

const { Klient, adresarProfilu } = require('./klient');
const {zamkniProfil}=require('./zamek');

async function main() {
  const url = String(process.env.POMOCNIK_URL || '').replace(/\/+$/, '');
  const klic = String(process.env.POMOCNIK_KLIC || '');
  const email = String(process.env.POMOCNIK_EMAIL || '');
  const heslo = String(process.env.POMOCNIK_HESLO || '');
  if (!/^https:\/\/[^/]+/i.test(url) || !klic) {
    console.log('PRIHLAS chybi POMOCNIK_URL nebo POMOCNIK_KLIC.');
    process.exit(2);
  }
  if (!email || !heslo) {
    console.log('PRIHLAS chybi POMOCNIK_EMAIL nebo POMOCNIK_HESLO.');
    process.exit(2);
  }
  const odemkni=await zamkniProfil(adresarProfilu());
  try {
  const klient = new Klient(url, klic);
  await klient.prihlasMailem(email, heslo);
  const ucet=String(process.env.POMOCNIK_UCET || '');
  if (ucet) {
    if (!/^[a-z0-9_]{1,40}$/.test(ucet)) throw new Error('Neplatne POMOCNIK_UCET.');
    await klient.rpc('li_bind_account',{account_key:ucet});
  }
  console.log('PRIHLAS hotovo: token ulozen, heslo nikde.');
  } finally {await odemkni();}
}

if (require.main === module) {
  main().catch(function (e) {
    console.log('PRIHLAS se nepovedl: ' + String((e && e.message) || e));
    process.exit(1);
  });
}

module.exports = { main: main };
