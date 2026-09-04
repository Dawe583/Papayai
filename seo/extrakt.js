/* SEO, strukturální extrakt jedné stránky.

   Z HTML udělá objekt s poli podle claude-seo scripts/parse_html.py:87
   až 105 (title, meta, canonical, h1 až h3, obrázky, odkazy, JSON-LD, og,
   twitter, počet slov, hreflang) a k tomu, co potřebují kontroly (lang,
   viewport, blokující skripty, http zdroje, otisky). Surové HTML se
   po extrakci zahodí: do artefaktu jde jen tenhle objekt a viditelný
   text oříznutý na MEZE.textu znaků.

   Parser je regulární výraz, ne DOM. Bez závislostí to jinak nejde a pro
   hlavičkové značky, nadpisy, obrázky a odkazy to stačí; co se tím nedá
   přečíst (JSON-LD vložený JavaScriptem), se poctivě neposuzuje, viz
   X04 u prázdného kořene a coreyhaines seo-audit:42.

   Doména se sem dostane jen jako základ pro rozlišení interní a cizí
   adresy. Ven jde jen cesta (bez hostu) a příznak cizi, takže extrakt
   sám o sobě doménu nenese. */

'use strict';

const { MEZE, otiskTextu } = require('./spolecne');

/* Značky, jejichž obsah není viditelný text. */
const NEVIDITELNE = /<(script|style|noscript|template|svg)\b[\s\S]*?<\/\1\s*>/gi;
const KOMENTAR = /<!--[\s\S]*?-->/g;

const ENTITY = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: ' ' };

function odentituj(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (cely, kod) => {
    if (kod[0] === '#') {
      const n = kod[1] === 'x' || kod[1] === 'X' ? parseInt(kod.slice(2), 16) : parseInt(kod.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    }
    return Object.prototype.hasOwnProperty.call(ENTITY, kod.toLowerCase()) ? ENTITY[kod.toLowerCase()] : cely;
  });
}

function cistyText(html) {
  return odentituj(String(html).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

/** Atributy jedné značky jako objekt s klíči malými písmeny. */
function atributy(znacka) {
  const ven = {};
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  const telo = znacka.replace(/^<\s*[a-zA-Z0-9]+/, '').replace(/\/?>$/, '');
  let m;
  while ((m = re.exec(telo)) !== null) {
    const hodnota = m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : '';
    ven[m[1].toLowerCase()] = odentituj(hodnota);
  }
  return ven;
}

function znacky(html, jmeno) {
  const re = new RegExp('<' + jmeno + '\\b[^>]*>', 'gi');
  return (html.match(re) || []).map(atributy);
}

/** Cesta z adresy vůči základu. Vrací { cesta, cizi }: cesta bez hostu
    a bez fragmentu; cizi je pravda, když adresa vede na jiný host. */
function cestaZ(adresa, zaklad) {
  let u;
  try {
    u = new URL(String(adresa).trim(), zaklad);
  } catch (e) {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  const cizi = u.hostname.toLowerCase() !== zaklad.hostname.toLowerCase();
  return { cesta: u.pathname + u.search, cizi, http: u.protocol === 'http:' };
}

/** Extrakt. html je řetězec, zaklad je objekt URL stránky (po přesměrování). */
function extrakt(html, zaklad) {
  const h = String(html);
  const bezKomentaru = h.replace(KOMENTAR, '');
  const headM = bezKomentaru.match(/<head\b[^>]*>([\s\S]*?)<\/head\s*>/i);
  const head = headM ? headM[1] : bezKomentaru.slice(0, 200000);

  const ven = {
    cesta: zaklad.pathname + zaklad.search,
    title: null,
    meta: null,
    robots: null,
    canonical: null,
    h1: [], h2: [], h3: [],
    nadpisy: [],
    obrazky: [],
    odkazy: { interni: [], externich: 0, http: 0 },
    jsonld: [],
    og: [],
    twitter: [],
    slov: 0,
    hreflang: [],
    lang: null,
    viewport: null,
    blokujicich: 0,
    httpZdroju: 0,
    prazdnyKoren: false,
    otiskTela: null,
    otiskSchematu: null,
    text: '',
  };

  const titleM = bezKomentaru.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i);
  if (titleM) ven.title = cistyText(titleM[1]) || null;

  const htmlM = bezKomentaru.match(/<html\b[^>]*>/i);
  if (htmlM) {
    const a = atributy(htmlM[0]);
    ven.lang = a.lang ? a.lang.trim() : null;
  }

  for (const m of znacky(head, 'meta')) {
    const jmeno = (m.name || '').toLowerCase();
    const vlastnost = (m.property || '').toLowerCase();
    if (jmeno === 'description' && ven.meta === null) ven.meta = (m.content || '').trim() || null;
    if (jmeno === 'robots' && ven.robots === null) ven.robots = (m.content || '').trim().toLowerCase() || null;
    if (jmeno === 'viewport' && ven.viewport === null) ven.viewport = (m.content || '').trim().toLowerCase() || null;
    if (vlastnost.indexOf('og:') === 0) ven.og.push(vlastnost.slice(3));
    if (jmeno.indexOf('twitter:') === 0) ven.twitter.push(jmeno.slice(8));
  }

  for (const l of znacky(head, 'link')) {
    const rel = (l.rel || '').toLowerCase().split(/\s+/);
    if (rel.indexOf('canonical') >= 0 && ven.canonical === null && l.href) {
      const c = cestaZ(l.href, zaklad);
      if (c) ven.canonical = { cesta: c.cesta, cizi: c.cizi };
    }
    if (rel.indexOf('alternate') >= 0 && l.hreflang && l.href) {
      const c = cestaZ(l.href, zaklad);
      ven.hreflang.push({
        lang: String(l.hreflang).toLowerCase().slice(0, 12),
        sebe: !!c && !c.cizi && c.cesta === ven.cesta,
      });
    }
  }

  const nadpisRe = /<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1\s*>/gi;
  let nm;
  while ((nm = nadpisRe.exec(bezKomentaru)) !== null) {
    const uroven = Number(nm[1]);
    const text = cistyText(nm[2]);
    ven.nadpisy.push(uroven);
    if (uroven <= 3) ven['h' + uroven].push(text);
  }

  const obrazky = znacky(bezKomentaru, 'img');
  obrazky.forEach((o, i) => {
    const src = cestaZ(o.src || '', zaklad);
    ven.obrazky.push({
      alt: Object.prototype.hasOwnProperty.call(o, 'alt') ? o.alt : null,
      rozmery: !!(o.width && o.height),
      lazy: (o.loading || '').toLowerCase() === 'lazy',
      srcset: !!o.srcset,
      prvni: i === 0,
    });
    if (src && src.http) ven.httpZdroju++;
  });

  for (const s of znacky(bezKomentaru, 'script')) {
    if (!s.src) continue;
    const c = cestaZ(s.src, zaklad);
    if (c && c.http) ven.httpZdroju++;
  }
  for (const s of znacky(head, 'script')) {
    if (!s.src) continue;
    const typ = (s.type || '').toLowerCase();
    const blokuje = !Object.prototype.hasOwnProperty.call(s, 'defer') &&
      !Object.prototype.hasOwnProperty.call(s, 'async') && typ !== 'module';
    if (blokuje) ven.blokujicich++;
  }
  for (const l of znacky(head, 'link')) {
    const rel = (l.rel || '').toLowerCase();
    if (rel === 'stylesheet' && l.href) {
      const c = cestaZ(l.href, zaklad);
      if (c && c.http) ven.httpZdroju++;
    }
  }

  const videne = new Set();
  for (const a of znacky(bezKomentaru, 'a')) {
    if (!a.href) continue;
    const c = cestaZ(a.href, zaklad);
    if (!c) continue;
    if (c.cizi) { ven.odkazy.externich++; continue; }
    if (c.http) ven.odkazy.http++;
    if (!videne.has(c.cesta)) {
      videne.add(c.cesta);
      ven.odkazy.interni.push(c.cesta);
    }
  }

  const jsonldRe = /<script\b[^>]*type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script\s*>/gi;
  let jm;
  const schemata = [];
  while ((jm = jsonldRe.exec(bezKomentaru)) !== null) {
    const surove = jm[1].trim();
    schemata.push(surove);
    let data = null;
    let platny = true;
    try {
      data = JSON.parse(surove);
    } catch (e) {
      platny = false;
    }
    const typy = [];
    let kontext = false;
    const projdi = (u) => {
      if (Array.isArray(u)) { u.forEach(projdi); return; }
      if (!u || typeof u !== 'object') return;
      if (u['@context']) kontext = true;
      const t = u['@type'];
      if (typeof t === 'string') typy.push(t);
      else if (Array.isArray(t)) t.forEach((x) => { if (typeof x === 'string') typy.push(x); });
      if (Array.isArray(u['@graph'])) u['@graph'].forEach(projdi);
    };
    if (platny) projdi(data);
    ven.jsonld.push({ platny, kontext, typy: typy.slice(0, 20) });
  }
  ven.otiskSchematu = schemata.length ? otiskTextu(schemata.join('\n')) : null;

  const bodyM = bezKomentaru.match(/<body\b[^>]*>([\s\S]*?)<\/body\s*>/i);
  const telo = bodyM ? bodyM[1] : bezKomentaru;
  const text = cistyText(telo.replace(NEVIDITELNE, ' '));
  ven.slov = text ? text.split(' ').length : 0;
  ven.text = text.slice(0, MEZE.textu);
  ven.otiskTela = otiskTextu(text);
  /* Prázdný kořen: tělo bez viditelného textu a bez nadpisu, typicky
     aplikace, která se kreslí až JavaScriptem. Pro takovou stránku je
     chybějící JSON-LD jen info, protože ho curl nevidí (X04). */
  ven.prazdnyKoren = ven.slov < 5 && ven.nadpisy.length === 0;

  return ven;
}

module.exports = { extrakt, cistyText, atributy, cestaZ };
