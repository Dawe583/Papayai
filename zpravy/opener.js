/* Legacy generátor je vypnutý. Hunter používá pouze overOtevreny.
 * Obnova generování patří do pevného Hunter runtime, ne do dalšího provideru. */
'use strict';

const POMLCKY = new RegExp('[\\u2010-\\u2015\\u2212]', 'u');
const RODOVE = /(viděl|viděla|videli|mohl|mohla|chtěl|chtěla|říkal|říkala|řekl|řekla|psal|psala|myslel|myslela)\b/u;
const ZARGON = /\bsloty\b/i;
/* Koncova otazka je zmrazena ve zpravy/overit.js: opener bez ni
   neni schvaleny text a do fronty nepatri. */
const OTAZKA = 'Mělo by to pro Vás využití?';

function overOtevreny(text) {
  if (!text || text.length > 500) return 'příliš dlouhý nebo prázdný';
  if (POMLCKY.test(text)) return 'obsahuje zakázanou pomlčku';
  if (RODOVE.test(text)) return 'není rodově neutrální';
  if (ZARGON.test(text)) return 'obsahuje systémový žargon';
  if (text.indexOf(OTAZKA) < 0) return 'chybí koncová otázka';
  return null;
}

async function generujOpener() {
  return {
    disabled: true,
    code: 'LEGACY_OPENER_DISABLED',
    chyba: 'Legacy generátor je vypnutý. Návrhy vytváří pouze Hunter.',
  };
}

async function volejOpenRouter() {
  throw Object.assign(new Error('Legacy modelový transport je vypnutý.'), {
    code: 'LEGACY_OPENER_DISABLED',
  });
}

module.exports = { generujOpener, volejOpenRouter, overOtevreny };
