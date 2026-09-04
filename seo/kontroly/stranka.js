/* SEO, kontroly nad jednou stránkou a nad dvojicemi stránek.

   Každý kód se na jedné stránce hlásí nejvýš jednou; počet výskytů jde do
   dovětku jako číslo (tři obrázky bez alt je jeden nález O01 s "3x").
   Jinak by třicetimístný strop nálezů zaplnila jedna galerie.

   Duplicity (S02, S04) se hlásí na druhé a další stránce, ne na první:
   první výskyt je originál a nález u něj by říkal "oprav správnou stránku".

   Prahy (docs/41, S5, sloučené claude-seo a ECC): title 50 až 60, pod 30
   nízká, nad 60 střední; meta nad 160 střední, pod 120 nízká;
   přesměrování 2 skoky střední, nad 2 nebo smyčka kritická. */

'use strict';

const { nalez } = require('./katalog');

/* Zastaralé typy JSON-LD podle claude-seo seo-schema:55 až 62. FAQPage je
   zvlášť (X05, info): nedává bohatý výsledek, ale není chyba. */
const ZASTARALE = ['HowTo', 'SpecialAnnouncement', 'CourseInfo', 'EstimatedSalary', 'BookAction'];

const TITLE_MIN = 30;
const TITLE_MAX = 60;
const META_MIN = 120;
const META_MAX = 160;
const ALT_MIN = 10;
const ALT_MAX = 125;
const URL_MAX = 100;
const BLOKUJICICH_MAX = 3;
const HTML_MAX = 2 * 1024 * 1024;

/** Adresa je hezká: do 100 znaků, bez velkých písmen. */
function osklivaAdresa(cesta) {
  const bezDotazu = cesta.split('?')[0];
  return bezDotazu.length > URL_MAX || /[A-Z]/.test(bezDotazu);
}

/** Kontroly jedné stránky. stavy je mapa cesta -> záznam stránky, kvůli
    I01 (odkaz na chybu) a T05 (smyčka canonical). */
function kontrolyStranky(st, stavy) {
  const ven = [];
  const cesta = st.cesta;

  /* Přesměrování se posuzuje i u stránek, které nakonec nejsou HTML. */
  if (st.smycka || st.prekroceno || st.skoku > 2) {
    ven.push(nalez('T06', cesta, st.smycka ? 'smyčka' : st.skoku + ' skoky'));
  } else if (st.skoku === 2) {
    ven.push(nalez('T07', cesta));
  }

  const e = st.extrakt;
  if (!e) return ven;

  if (st.preteklo || st.bajtu > HTML_MAX) ven.push(nalez('C01', cesta, Math.round(st.bajtu / 1024) + ' kB'));

  /* Title a meta. */
  if (e.title === null) ven.push(nalez('S01', cesta));
  else if (e.title.length > TITLE_MAX) ven.push(nalez('S07', cesta, e.title.length + ' znaků'));
  else if (e.title.length < TITLE_MIN) ven.push(nalez('S12', cesta, e.title.length + ' znaků'));

  if (e.meta === null) ven.push(nalez('S03', cesta));
  else if (e.meta.length > META_MAX) ven.push(nalez('S08', cesta, e.meta.length + ' znaků'));
  else if (e.meta.length < META_MIN) ven.push(nalez('S13', cesta, e.meta.length + ' znaků'));

  /* Nadpisy. Prázdný kořen nemá nadpisy vůbec, a to je věc X04, ne S05. */
  if (!e.prazdnyKoren) {
    if (e.h1.length === 0) ven.push(nalez('S05', cesta));
    else if (e.h1.length > 1) ven.push(nalez('S06', cesta, e.h1.length + 'x'));
  }
  let preskoceno = 0;
  for (let i = 1; i < e.nadpisy.length; i++) {
    if (e.nadpisy[i] > e.nadpisy[i - 1] + 1) preskoceno++;
  }
  if (preskoceno) ven.push(nalez('S09', cesta, preskoceno + 'x'));

  if (e.og.length === 0) ven.push(nalez('S10', cesta));
  if (!e.lang) ven.push(nalez('S11', cesta));

  /* Mobil. */
  if (!e.viewport) ven.push(nalez('M01', cesta));
  else if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/.test(e.viewport)) ven.push(nalez('M02', cesta));

  /* Canonical: cizí host, nebo smyčka přes jinou stránku (A míří na B a B
     zpátky na A). Chybějící canonical se nehlásí: Google si ho odvodí
     a claude-seo ho vede jen jako doporučení, ne jako kód. */
  if (e.canonical) {
    if (e.canonical.cizi) {
      ven.push(nalez('T05', cesta, 'cizí host'));
    } else if (e.canonical.cesta !== e.cesta) {
      const cil = stavy.get(e.canonical.cesta);
      const zpet = cil && cil.extrakt && cil.extrakt.canonical && !cil.extrakt.canonical.cizi &&
        cil.extrakt.canonical.cesta === e.cesta;
      if (zpet) ven.push(nalez('T05', cesta, 'smyčka'));
    }
  }

  /* hreflang bez odkazu na sebe. */
  if (e.hreflang.length && !e.hreflang.some((h) => h.sebe)) ven.push(nalez('L01', cesta));

  /* Smíšený obsah. */
  if (e.httpZdroju) ven.push(nalez('P02', cesta, e.httpZdroju + 'x'));

  /* Blokující skripty v head. */
  if (e.blokujicich >= BLOKUJICICH_MAX) ven.push(nalez('R02', cesta, e.blokujicich + 'x'));

  /* Adresa stránky a interní odkazy. */
  let osklivych = osklivaAdresa(cesta) ? 1 : 0;
  let chybnych = 0;
  for (const o of e.odkazy.interni) {
    if (osklivaAdresa(o)) osklivych++;
    const cil = stavy.get(o);
    if (cil && (cil.stav >= 400 || cil.stav === 0)) chybnych++;
  }
  if (osklivych) ven.push(nalez('U01', cesta, osklivych + 'x'));
  if (chybnych) ven.push(nalez('I01', cesta, chybnych + 'x'));

  /* Obrázky. */
  const o = { O01: 0, O02: 0, O03: 0, O04: 0, O05: 0 };
  for (const im of e.obrazky) {
    if (im.alt === null) o.O01++;
    else if (im.alt.length < ALT_MIN || im.alt.length > ALT_MAX) o.O04++;
    if (!im.rozmery) o.O02++;
    if (!im.lazy && !im.prvni) o.O03++;
    if (!im.srcset) o.O05++;
  }
  for (const kod of Object.keys(o)) if (o[kod]) ven.push(nalez(kod, cesta, o[kod] + 'x'));

  /* JSON-LD. */
  if (e.jsonld.length === 0) {
    const n = nalez('X04', cesta, e.prazdnyKoren ? 'prázdný kořen, curl JavaScript nevidí' : undefined);
    /* U prázdného kořene jen info (docs/41, S4): stránka se kreslí
       JavaScriptem a schéma může být v ní, jen ho bez prohlížeče nevidíme. */
    if (e.prazdnyKoren) n.zavaznost = 'info';
    ven.push(n);
  } else {
    let neplatnych = 0;
    let bezKontextu = 0;
    const zastarale = new Set();
    let faq = false;
    for (const j of e.jsonld) {
      if (!j.platny) { neplatnych++; continue; }
      if (!j.kontext) bezKontextu++;
      for (const t of j.typy) {
        if (ZASTARALE.indexOf(t) >= 0) zastarale.add(t);
        if (t === 'FAQPage') faq = true;
      }
    }
    if (neplatnych) ven.push(nalez('X01', cesta, neplatnych + 'x'));
    if (bezKontextu) ven.push(nalez('X02', cesta, bezKontextu + 'x'));
    if (zastarale.size) ven.push(nalez('X03', cesta, Array.from(zastarale).join(', ')));
    if (faq) ven.push(nalez('X05', cesta));
  }

  return ven;
}

/** Duplicity title a meta napříč stránkami webu. */
function kontrolyDvojic(stranky) {
  const ven = [];
  const tituly = new Map();
  const popisy = new Map();
  for (const st of stranky) {
    const e = st.extrakt;
    if (!e) continue;
    if (e.title !== null) {
      if (tituly.has(e.title)) ven.push(nalez('S02', st.cesta));
      else tituly.set(e.title, st.cesta);
    }
    if (e.meta !== null) {
      if (popisy.has(e.meta)) ven.push(nalez('S04', st.cesta));
      else popisy.set(e.meta, st.cesta);
    }
  }
  return ven;
}

module.exports = { kontrolyStranky, kontrolyDvojic, ZASTARALE, TITLE_MIN, TITLE_MAX, META_MIN, META_MAX };
