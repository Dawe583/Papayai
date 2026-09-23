/* Pomocnik, prohlizec. Jedine misto, ktere sahá na LinkedIn.
 *
 * BEZI JEN NA DOMACIM POCITACI. Stejna IP, stejne zarizeni, stejna
 * session jako rucni pouzivani. Zadny cloud, zadny server, zadne
 * kopirovani sušenek jinam.
 *
 * NANECISTO JE VYCHOZI. Bez --live se vsechno spocita, zapise a ukaze
 * v deniku, ale na LinkedIn se nesahne. Ostry rezim vyzaduje --live
 * A zapnuty autopilot (nebo rucni ulohu): jedno bez druheho nestaci.
 *
 * Playwright tu neni zavislost repozitare: instaluje se na domacim
 * stroji (node 22, npm i playwright, npx playwright install chromium).
 * Bez nej zive klikani odmitne s navodem, nanečisto jede vzdycky.
 *
 * ZIVE KLIKANI SE DODELAVA NA DOMACIM STROJI. Kostry metod nesou presne
 * odkazy, odkud portovat: lauotomation/outreach/browser.py (session,
 * checkpoint), campaign.py (fronta a faze), inbox.py (cteni schranky).
 * Duvod je poctivy: klik se neda overit bez prihlasene session a ta
 * patri na domaci pocitac, ne do vyvojoveho prostredi. Nasucho zkousi
 * vsechno krome kliku.
 *
 * CHECKPOINT ZNAMENA STOP. Jakmile LinkedIn ukaze overeni, leti chyba
 * Checkpoint a ucet ma klid 24 hodin. Zkouset to dal by byla cesta
 * k omezeni uctu. */

'use strict';

let playwright; // undefined = nezkouseno, null = chybejici zavislost.

function nactiPlaywright() {
  if (playwright !== undefined) return playwright;
  try {
    playwright = require('playwright');
  } catch (e) {
    playwright = null;
  }
  return playwright;
}

function Checkpoint(zprava) {
  const e = new Error(zprava || 'LinkedIn chce overeni.');
  e.checkpoint = true;
  return e;
}

/* Ziva pojistka pro smycku: dokud metody pozvi/zprava/prectiSchranku
   nejsou portovane a doma overene, vraci false a --live se vubec
   nespusti. Prepnout na true smi jen clovek, ktery tri akce videl
   projit vlastnima ocima. */
Prohlizec.liveHotovo = function () {
  return false;
};

/* Profil prohlizece na disku domaciho pocitace. Prihlasuje se vlastnik
   sam: pomocnik profil jen pouziva, nikdy do nej nepise heslo. */
function Prohlizec(slozkaProfilu, zivi) {
  this.slozka = slozkaProfilu;
  this.zivi = !!zivi;
  this.prohlizec = null;
  this.stranka = null;
}

Prohlizec.prototype.otevri = async function () {
  if (!this.zivi) return true;
  // Oprava loaderu nesmi obejit live pojistku ani pri primem volani obalu.
  if (!Prohlizec.liveHotovo()) throw new Error('Zive klikani neni hotove.');
  const pw = nactiPlaywright();
  if (!pw) {
    throw new Error('Bez Playwrightu se klika neda: npm i playwright a npx playwright install chromium.');
  }
  const fs = require('fs');
  fs.mkdirSync(this.slozka, { recursive: true });
  this.prohlizec = await pw.chromium.launchPersistentContext(this.slozka, {
    headless: false,
    viewport: { width: 1280, height: 900 }
  });
  this.stranka = this.prohlizec.pages()[0] || await this.prohlizec.newPage();
  return true;
};

Prohlizec.prototype.zavri = async function () {
  try {
    if (this.prohlizec) await this.prohlizec.close();
  } catch (e) { /* zavirani nesmi polozit beh */ }
  this.prohlizec = null;
  this.stranka = null;
};

/* Pozvanka na profil. Nanečisto vrati popis, co by se stalo.
 * Zive: portovat z lauotomation/outreach/campaign.py (pozvi) +
 * browser.py (session, cekani, checkpoint). Dokoncit na domacim stroji
 * s prihlasenou session a overit rucne prvni tri pozvanky. */
Prohlizec.prototype.pozvi = async function (profilUrl) {
  if (!this.zivi) return { poslano: false, nahled: 'pozvanka na ' + profilUrl };
  throw new Error('Zive klikani neni hotove: portovat campaign.py/pozvi a overit doma (viz hlavicka).');
};

/* Zprava na profil. Nanečisto vrati popis vcetne delky textu.
 * Zive: portovat z lauotomation/outreach/campaign.py (zprava) +
 * sablony z templates/*.yaml. Dokoncit na domacim stroji. */
Prohlizec.prototype.zprava = async function (profilUrl, textZpravy) {
  if (!this.zivi) {
    return { poslano: false, nahled: 'zprava na ' + profilUrl + ' (' + String(textZpravy || '').length + ' znaku)' };
  }
  throw new Error('Zive klikani neni hotove: portovat campaign.py/zprava a overit doma (viz hlavicka).');
};

/* Precteni schranky: kdo odepsal od minule. Nanečisto vrati prazdno.
 * Zive: portovat z lauotomation/outreach/inbox.py (read_conversations,
 * match_replies: autor podle predpony "Vy: ", nalez vzdy K POTVRZENI).
 * Rucni tlacitko "odpovedel" v appce zustava plnohodnotna cesta. */
Prohlizec.prototype.prectiSchranku = async function () {
  if (!this.zivi) return [];
  throw new Error('Zive cteni neni hotove: portovat inbox.py a overit doma (viz hlavicka).');
};

module.exports = { Prohlizec: Prohlizec, Checkpoint: Checkpoint, nactiPlaywright: nactiPlaywright };
