/* Regrese hlavního vzhledu: start, uložená volba, obnova a data mimo disk.
   Běží nad skutečným sestavením v izolovaném profilu bez odchozí sítě. */
'use strict';
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
const key = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8').match(/var KLIC = '([^']+)'/)[1];

function luminance(hex) {
  const rgb = hex.match(/[\da-f]{2}/gi).map(x => parseInt(x, 16) / 255);
  const linear = rgb.map(x => x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(foreground, background) {
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/* SLOŽENÍ PRŮHLEDNÉHO TOKENU NAD PODKLADEM. Rozhodnutí vlastníka D31,
   30. září 2026. Brána si dřív vzala hodnotu tokenu jako řetězec z
   výpočetního stylu a posílala ji do `contrastRatio`, který umí jen
   hex. `luminance()` na `rgba(69, 88, 108, 0.11)` nevrací chybu, ale
   nesmysl: `[\da-f]{2}` vytáhne z řetězce dvojice, které v barvě nejsou,
   a laťka pak vyjde proti nesmyslnému podkladu. Pro `#ffffff` to fungovalo,
   pro materiál to nefunguje, a `--mat-*` je od 30. září 2026 poloprůhledný
   výslovně: "By allowing color to pass through from background to
   foreground, a material establishes visual hierarchy" (HIG, materials).

   Tato funkce neskládá odhad, nechá složit prohlížeč. Drží canvas o
   velikosti jednoho bodu, vypíše do něj podklad a na něj vrstvu, a
   přečte výsledný bod. To je stejný postup, jaký používá
   `preview/check.js` nad vykreslenými pixely, tady nad třemi hodnotami
   z výpočetního stylu. Laťka 4,5:1 se nemění. */
async function slozNadPodkladem(page, vrstva, podklad) {
  return page.evaluate(([v, p]) => {
    const resolve = color => {
      const node = document.createElement('div');
      node.style.backgroundColor = color;
      document.body.append(node);
      const value = getComputedStyle(node).backgroundColor;
      node.remove();
      return value;
    };
    const c = document.createElement('canvas');
    c.width = c.height = 1;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = resolve(p);
    g.fillRect(0, 0, 1, 1);
    g.fillStyle = resolve(v);
    g.fillRect(0, 0, 1, 1);
    const d = g.getImageData(0, 0, 1, 1).data;
    return '#' + [d[0], d[1], d[2]].map(x => x.toString(16).padStart(2, '0')).join('');
  }, [vrstva, podklad]);
}

/* LAŤKA VELIKOSTI PÍSMA. Apple, typography: výchozí velikost pro iOS je
   17 bodů a nejmenší, jakou má být text čitelný, je 11 bodů. Měří se
   viditelný text, tedy uzel, který má vlastní obsah: prázdný uzel velikost
   písma nemá a skrytá plocha se na obrazovce nečte. Tvrzení je o chování
   (žádný viditelný text pod jedenácti body), ne o konkrétní hodnotě, aby
   posun žebříku o dva body nerozbil nic, co by kdy šlo vidět. */
async function zadniVelikostPisma(p, kde) {
  const mereni = await p.evaluate(() => {
    const out = [];
    let scanovano = 0;
    const videt = el => {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    // D73 měří aktivní React shell i jeho plochy a hlášky. Laťka 11 bodů
    // platí pro každý viditelný text, ne jen pro jeden strom. Prázdný výběr
    // nesmí projet tiše: bez viditelného textu by tvrzení neříkalo nic.
    for (const el of document.querySelectorAll(
      '[data-ui="vision-app-shell"][data-route],' +
      ' [data-ui="vision-app-shell"][data-route] *,' +
      ' [data-ui^="ui-dialog"] [role="dialog"],' +
      ' [data-ui^="ui-dialog"] [role="dialog"] *,' +
      ' [data-ui="empty-state"], [data-p="toast"], #plocha, #plocha *'
    )) {
      if (!videt(el)) continue;
      let text = '';
      for (const uzel of el.childNodes) if (uzel.nodeType === 3) text += uzel.nodeValue;
      if (!text.trim()) continue;
      scanovano++;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 11) out.push({ text: text.trim().slice(0, 30), size });
    }
    return { out, scanovano };
  });
  assert.ok(mereni.scanovano > 0,
    kde + ': výběr viditelného textu je prázdný, 11 bodů by se nemělo čím měřit');
  assert.equal(mereni.out.length, 0,
    kde + ': viditelný text pod 11 body, laťka Apple pro iOS. Naměřeno: ' + JSON.stringify(mereni.out));
  return mereni.out;
}

/* KONTRAST TEXTU, KTERÝ LEŽÍ NA SKLE, NAD SKUTECNÝM OBSAHEM.

   Tento soubor měřil dosud jen VLASTNOSTI skla: jePolopruhledne() na
   výplni a accessibleGlass na doku a na plovoucím tlačítku, a to vždy
   na prázdné appce. Čísla, která z toho vznikla, jsou v plánu
   (docs/apple-plans/05-accessibility.md, nález 3.4a) a jsou pravda
   PRÁZDNÉ obrazovky:

     Thicker materials, which are more opaque, can provide better
     contrast for text and other elements with fine features. Thinner
     materials, which are more translucent, can help people retain
     their context by providing a visible reminder of the content
     that's in the background.
     (materials, Liquid-Glass)

   .dock má náplň rgba(28, 28, 30, 0.6) a backdrop-filter, takže to, co
   písmo opravdu čte, je obsah, který prosákne zespodu. Tady se proto
   text MĚŘÍ na pixelech: dva snímky téhož výřezu, jeden s viditelnou
   tuší a jeden se skrytou. Pixely, které se mezi nimi liší, jsou
   glyfy; podkladem je týž výřez ze snímku se skrytou tuší, čtený pod
   glyfy a o pixel kolem, protože proti tomu oko čte.

   Laťka je 4,5:1 a není to volba: všechen tento text je do 17 bodů a
   accessibility#Vision píše "Up to 17 pts All 4.5:1". Postup je
   stejný jako v preview/check.js (SBER_TEXTU a kontrastPodGlyfy),
   jen nad sklem a nad živou appkou místo nad galerií; PNG se tu musí
   rozbalit v Node, protože knihovna na to v tomhle prostředí není a
   snímek z prohlížeče je vždycky osmibitový RGB nebo RGBA bez
   prokládání, jiný tvar je chyba a řekne to nahlas. */
function dekodujPng(buf) {
  let i = 8, w = 0, h = 0, typ = 0;
  const kusy = [];
  while (i + 8 <= buf.length) {
    const delka = buf.readUInt32BE(i);
    const znacka = buf.toString('ascii', i + 4, i + 8);
    const telo = buf.slice(i + 8, i + 8 + delka);
    if (znacka === 'IHDR') {
      w = telo.readUInt32BE(0);
      h = telo.readUInt32BE(4);
      typ = telo[9];
      if (telo[8] !== 8 || (typ !== 2 && typ !== 6) || telo[12] !== 0) {
        throw new Error('neočekávaný tvar PNG ze snímku');
      }
    } else if (znacka === 'IDAT') kusy.push(telo);
    else if (znacka === 'IEND') break;
    i += 12 + delka;
  }
  const kan = typ === 6 ? 4 : 3;
  const syrove = zlib.inflateSync(Buffer.concat(kusy));
  const px = Buffer.alloc(w * h * kan);
  const radek = w * kan;
  for (let y = 0; y < h; y++) {
    const filtr = syrove[y * (radek + 1)];
    const zdroj = y * (radek + 1) + 1;
    const cil = y * radek;
    for (let x = 0; x < radek; x++) {
      const a = x >= kan ? px[cil + x - kan] : 0;
      const b = y > 0 ? px[cil - radek + x] : 0;
      const c = (x >= kan && y > 0) ? px[cil - radek + x - kan] : 0;
      const s = syrove[zdroj + x];
      let v;
      if (filtr === 0) v = s;
      else if (filtr === 1) v = s + a;
      else if (filtr === 2) v = s + b;
      else if (filtr === 3) v = s + ((a + b) >> 1);
      else {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v = s + (pa <= pb && pa <= pc ? a : (pb <= pc ? b : c));
      }
      px[cil + x] = v & 255;
    }
  }
  return { w, h, kan, px };
}

const jasKanalu = (r, g, b) => {
  const v = [r, g, b].map(x => x / 255)
    .map(x => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const pomerJasu = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/* Tuš je rgba a v obou kůžích má krytí pod jednou, takže se skládá na
   pixel podkladu. Bez tohoto kroku by se počítal jas prvních tří čísel
   a vycházel by VÝŠ, než jak to na obrazovce je. */
const jasTuse = (tus, r, g, b) => {
  const m = String(tus).match(/[\d.]+/g);
  if (!m || m.length < 3) return jasKanalu(0, 0, 0);
  const a = m.length > 3 ? Number(m[3]) : 1;
  return jasKanalu(
    Number(m[0]) * a + r * (1 - a),
    Number(m[1]) * a + g * (1 - a),
    Number(m[2]) * a + b * (1 - a));
};

/* Nejnižší poměr POD GLYFY, ne v celém obdélníku. Obdélník je box
   prvku, ne písmeno, sahá i tam, kam žádný tah nevede, a tam se
   měřila cizí hrana místo podkladu. Nula rozdílných pixelů znamená,
   že v obdélníku není glyf: buď ho zakrývá cizí prvek, nebo míření
   míří vedle, a to je vada měření, ne úspěch. */
function kontrastPodGlyfy(tus, bez, s) {
  const w = bez.w, kan = bez.kan;
  const glyf = new Uint8Array(bez.w * bez.h);
  let glyfu = 0;
  const barva = new Set();   // odstiny podkladu, ne jejich pocet
  for (let y = 0; y < bez.h; y++)
    for (let x = 0; x < bez.w; x++) {
      const o = (y * w + x) * kan;
      barva.add(((bez.px[o] >> 3) << 10) | ((bez.px[o + 1] >> 3) << 5) | (bez.px[o + 2] >> 3));
      for (let i = 0; i < kan; i++)
        if (bez.px[o + i] !== s.px[o + i]) { glyf[y * w + x] = 1; glyfu++; break; }
    }
  if (!glyfu) return { pomer: null, glyfu: 0, odstiny: Array.from(barva) };
  let nejtmavsi = 2, nejsvetlejsi = -1;
  let tm = [0, 0, 0], sv = [255, 255, 255];
  const vezmi = (x, y) => {
    const o = (y * w + x) * kan;
    const L = jasKanalu(bez.px[o], bez.px[o + 1], bez.px[o + 2]);
    if (L < nejtmavsi) { nejtmavsi = L; tm = [bez.px[o], bez.px[o + 1], bez.px[o + 2]]; }
    if (L > nejsvetlejsi) { nejsvetlejsi = L; sv = [bez.px[o], bez.px[o + 1], bez.px[o + 2]]; }
  };
  for (let y = 0; y < bez.h; y++)
    for (let x = 0; x < bez.w; x++) {
      if (!glyf[y * w + x]) continue;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < bez.w && yy < bez.h) vezmi(xx, yy);
        }
    }
  return {
    pomer: Math.min(
      pomerJasu(jasTuse(tus, tm[0], tm[1], tm[2]), nejtmavsi),
      pomerJasu(jasTuse(tus, sv[0], sv[1], sv[2]), nejsvetlejsi)),
    glyfu, odstiny: Array.from(barva)
  };
}

/* PŘEPNUTÍ TUŠE JE PŘECHOD BARVY, NE OKAMŽITÝ STAV.

   Skrytí tuše tu nebylo čekáním na čas, ale na to, aby barva dojela.
   `.slot .nm` má v preview/etalon.css:4456
   `transition: color var(--t-navrat, 0.25s) var(--ease)`, takže
   `n.disabled = true` rozjede barvu a hned potom je snímek pořízen
   uprostřed přechodu. Změřeno 3. října 2026 v živém Chromiu na
   sestaveném index.html, 402 x 874, `skin-den`, DSF 2: po přepnutí
   hlásí `getAnimations()` na všech čtyřech popiscích lišty čtyři
   běžící CSSTransition a po dvou dalších rámcích stále.

   NAMĚŘENO NA TÉŽ LIŠTĚ, DESET BĚHŮ BRÁNY NA BYTE SHODNÉM SESTAVENÍ:

   1. Bez čekání. Druhý snímek je pořízen dřív, než stav vykreslí, takže
      oba snímky ukazují totéž. Rozdíl mezi nimi byl 3 až 18 ze 255 na
      kanál, kdežto skutečná tuš proti podkladu dělá 169 až 185. Ink se
      ve druhém snímku neobjevila vůbec a `kontrastPodGlyfy` počítal ten
      rozdíl jako glyfy: glyfů 377 až 689, ale poměr kolísal mezi 2,445
      a 10,976 podle toho, kde zrovna ležel šum. Žádná barva se přitom
      nezměnila, jen poloha šumu, a proto byl výsledek brány jiný
      pokaždé.
   2. Po dvou rámcích. Ink je ve druhém snímku (rozdíl 169 až 185), ale
      přechod ještě běží, takže poměr u "Ctrl K" na stole skákal mezi
      5,667 a 6,325.
   3. Po tomto čekání, tedy až přechody doběhnou a jeden rámec se
      vykreslí. Ve všech deseti bězích vyšlo u všech 26 výřezů (4 na
      telefonu, 22 na stole) pořád stejné číslo, rozptyl nula, a hodnoty
      souhlasily na čtyři desetinná místa s měřením bez této masky
      (například popisky na liště v Dni 5,061 a 10,861 proti 10,976).

   Laťka 4,5:1 se nemění, nemění se co se měří ani kde. Mění se jen to,
   že snímek se pořídí v ustáleném stavu, ne v přechodu. */
async function pockejNaBarvu(p) {
  // Dva rámce, ne jeden: přechod vzniká až na dalším rámci a bez nich
  // by `getAnimations()` nic nesplnilo a čekání by skončilo hned.
  await p.evaluate(() => new Promise(res =>
    requestAnimationFrame(() => requestAnimationFrame(() => res()))));
  await p.evaluate(() => Promise.all(
    [...document.querySelectorAll('[data-mereno]')]
      .flatMap(el => el.getAnimations({ subtree: true }))
      // Nekonečné animace se nedočkají, tady se přeskakují stejně jako
      // v ostatních krocích tohoto souboru.
      .filter(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity)
      .map(a => a.finished.catch(() => {}))));
  // Ještě jeden vykreslený rámec, ať je na displeji konečný stav.
  await p.evaluate(() => new Promise(res =>
    requestAnimationFrame(() => requestAnimationFrame(() => res()))));
}

/* Změří všechen viditelný text, který leží na ploše s backdrop-filter,
   tedy na skle. Vrací seznam s nejnižším poměrem na položku.

   SKLO SE NESMÍ ZMĚŘIT MIMO PLOCU, A TO NENÍ KOSMETIKA. Katalog má na
   telefonu vzorník vysoký 420 bodů při scrollHeight 19808, tedy 47
   výšek obrazovky, a plovoucí tlačítko .q-fab leží pod ním. Když se
   měří hned po jdi('knihovna') a přepnutí na 402 x 874, je všechno
   tohle sklo POD okrajem: sběr našel 34 uzlů s backdrop-filter a
   žádný z nich neprošel, takže tvrzení "na skle není žádný viditelný
   text" padalo na zdravé skle. Když se plovák dostane do středu
   obrazovky, stejný sběr vrací 7 kusů. Proč: ořez výřezu (řádky
   219 až 229) počítá .stage i .vzornik, oba mají přetok, a text,
   jehož klienty leží nad clip.bottom, se do výřezu nedostane.

   Není to výjimka a není to snížení laťky. Laťka 4,5:1, tvrzení na
   prázdném sběru i měření nad obsahem zůstávají ve stejné podobě;
   opravuje se jen to, že se měří to sklo, které je na displeji. */
async function zmerTextNaSkle(p, kde) {
  // Sklo, které je pod okrajem, se změří, jakmile je na displeji.
  // Bez posunu by tvrzení hlásilo prázdnou obrazovku, misto aby hlásilo
  // chybu, ktera je. Vratka je nizdice, ne bily kolo: hleda se prvni
  // nosic, ktery nese text, a ten se dostal do stredu obrazovky.
  //
  // POSUV SE MUSÍ PŘEPNUT NA OKAMŽITÝ, JINAK SE NEMÁ CO ČEKAT.
  // .q-posuv má scroll-behavior: smooth (knihovna.css:3005) a to je
  // záměr aplikace, ne chyba. Pro branu to znamená dvě věci. Za prvé
  // se roleta rozjíždí až na dalším rámci, takže čekání "až se dva
  // odečty shodnou" se splní hned, nad původní polohou, a bráma pak
  // snímkuje právě jedoucí obsah: obdélník ze staré geometrie,
  // v něm glyfu 0, a tvrzení hlásí "v obdélníku není písmo". Za druhé
  // je rozdíl vidět jen na širokém displeji, protože na telefonu je
  // roleta krátká. Proto se posouvá okamžitě (behavior instant, což
  // je hodnota z CSS, ne potlačení), a pak se stejně čeká na dva
  // shodné odečty, protože tenhle krok měří až po setkání.
  await p.evaluate(() => new Promise(res => {
    const nosic = [...document.querySelectorAll('[data-ui="app-topbar"], [data-ui="app-tabbar"], [data-ui="app-nav-link"], [data-ui="app-content"] *')].find(el => {
      const s = getComputedStyle(el);
      if (!((s.backdropFilter && s.backdropFilter !== 'none') ||
            (s.webkitBackdropFilter && s.webkitBackdropFilter !== 'none'))) return false;
      for (const uzel of el.childNodes) if (uzel.nodeType === 3 && uzel.nodeValue.trim()) return true;
      return false;
    });
    if (!nosic) return res();
    nosic.scrollIntoView({ block: 'center', behavior: 'instant' });
    const radek = () => { const r = nosic.getBoundingClientRect(); return r.top + ':' + r.bottom; };
    let predchozi = radek(), shodne = 0;
    const krok = () => {
      const ted = radek();
      shodne = ted === predchozi ? shodne + 1 : 0;
      predchozi = ted;
      if (shodne < 2) return requestAnimationFrame(krok);
      requestAnimationFrame(() => res());
    };
    requestAnimationFrame(krok);
  }));
  const kusy = await p.evaluate(() => {
    const out = [];
    const naSkle = el => {
      for (let u = el; u && u.nodeType === 1; u = u.parentElement) {
        const s = getComputedStyle(u);
        if ((s.backdropFilter && s.backdropFilter !== 'none') ||
            (s.webkitBackdropFilter && s.webkitBackdropFilter !== 'none')) return true;
      }
      return false;
    };
    for (const el of document.querySelectorAll('[data-ui="app-topbar"], [data-ui="app-tabbar"], [data-ui="app-nav-link"], [data-ui="app-content"] *')) {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) continue;
      let text = '';
      for (const uzel of el.childNodes) if (uzel.nodeType === 3) text += uzel.nodeValue;
      if (!text.trim() || !naSkle(el)) continue;
      const r = el.getBoundingClientRect();
      const clip = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      for (let pred = el.parentElement; pred; pred = pred.parentElement) {
        const cs = getComputedStyle(pred), box = pred.getBoundingClientRect();
        if (cs.overflowX !== 'visible') {
          clip.left = Math.max(clip.left, box.left + pred.clientLeft);
          clip.right = Math.min(clip.right, box.left + pred.clientLeft + pred.clientWidth);
        }
        if (cs.overflowY !== 'visible') {
          clip.top = Math.max(clip.top, box.top + pred.clientTop);
          clip.bottom = Math.min(clip.bottom, box.top + pred.clientTop + pred.clientHeight);
        }
      }
      // Cast tlacitka muze byt v okne, zatimco vsechen jeho text uz je
      // pod okrajem. Zmereno: Last week box y=864, text y=874 na 874px.
      // Rozhoduje viditelny text, nikoli pouha geometrie jeho obalu.
      const textVidi = [...el.childNodes].some(n => {
        if (n.nodeType !== Node.TEXT_NODE || !n.nodeValue.trim()) return false;
        const range = document.createRange(); range.selectNode(n);
        return [...range.getClientRects()].some(t => t.right > clip.left &&
          t.left < clip.right && t.bottom > clip.top && t.top < clip.bottom);
      });
      if (!textVidi) continue;
      const x = Math.max(Math.ceil(clip.left), Math.round(r.left));
      const y = Math.max(Math.ceil(clip.top), Math.round(r.top));
      const b = Math.min(Math.floor(clip.right), Math.round(r.right));
      const d = Math.min(Math.floor(clip.bottom), Math.round(r.bottom));
      if (b - x < 2 || d - y < 2) continue;
      el.setAttribute('data-mereno', String(out.length));
      out.push({ text: text.trim().slice(0, 24), tus: s.color, x, y, w: b - x, h: d - y });
    }
    return out;
  });
  // Prázdný sběr by prošel tiše, a přesně tímhle průchodem pustily brány
  // balík. Bez textu na skle se tu nemá co měřit a to je chyba.
  assert.ok(kusy.length > 0, kde + ': na skle není žádný viditelný text, kontrast se nemá čím měřit');
  const skryv = await p.addStyleTag({ content:
    '[data-mereno], [data-mereno] * { color: transparent !important;' +
    ' -webkit-text-fill-color: transparent !important; text-shadow: none !important;' +
    ' caret-color: transparent !important; }' });
  // Značka, podle níž se tag dá najít a uklidit, viz níže. addStyleTag
  // vrací ElementHandle, takže se značka píše přes něj, ne jako argument.
  await skryv.evaluate(n => n.setAttribute('data-vzhled-skryti', ''));
  await pockejNaBarvu(p);
  const vysledky = [];
  for (const k of kusy) {
    const klip = { x: k.x, y: k.y, width: k.w, height: k.h };
    const bezTusi = dekodujPng(await p.screenshot({ clip: klip }));
    await skryv.evaluate(n => { n.disabled = true; });
    await pockejNaBarvu(p);
    const sTusi = dekodujPng(await p.screenshot({ clip: klip }));
    await skryv.evaluate(n => { n.disabled = false; });
    await pockejNaBarvu(p);
    const m = kontrastPodGlyfy(k.tus, bezTusi, sTusi);
    vysledky.push({ text: k.text, pomer: m.pomer, glyfu: m.glyfu, odstiny: m.odstiny });
  }
  // TAG SE MUSÍ ODSTRANIT, JINAK SE DRUHÝ SBĚR NEZMĚŘÍ VŮBEC.
  // addStyleTag nechává svůj <style> v dokumentu, a tady se volá dvakrát,
  // tedy na telefonu a na stole. Druhý sběr tak najde v DOM dva shodné
  // tagy, vypne jen ten, který si právě přidal, a první zůstane zapnutý:
  // při "bez tushi" schovají oba, při "s tushi" schovává pořád první,
  // oba snímky vyjdou stejné a kontrastPodGlyfy vrátí glyfu 0. Bez
  // odstranění padla brána na telefonu bez problémů a na stole s
  // "v obdélníku není písmo", tedy na zdravém textu. Nejde o laťku
  // ani o styl, jde o to, že se v katalogu měřilo prázdno.
  await p.evaluate(() => {
    document.querySelectorAll('style[data-vzhled-skryti]').forEach(n => n.remove());
  });
  await p.evaluate(() => {
    document.querySelectorAll('[data-mereno]').forEach(n => n.removeAttribute('data-mereno'));
  });
  return vysledky;
}

/* Tvrzení nad výsledkem zmerTextNaSkle. Dvě podmínky vedle sebe a obě
   jsou potřeba. První je laťka Apple. Druhá říká, že se měřilo NAD
   OBSAHEM: podklad s jedním odstínem je prázdná obrazovka, a to je
   přesně ten stav, proti kterému tohle měření vzniklo. */
function tvrdKontrastNaSkle(vysledky, kde, vyzadujeObsahPodPopisky = true) {
  const bezGlyfu = vysledky.filter(v => v.pomer === null);
  assert.deepEqual(bezGlyfu, [],
    kde + ': v obdélníku není písmo, takže se pod ním nemá co měřit. Naměřeno: ' + JSON.stringify(bezGlyfu));
  if (vyzadujeObsahPodPopisky) {
    assert.ok(jeObsahPodSklem(vysledky),
      kde + ': podklad pod sklem má barvu jako jedinou, tedy se měřila prázdná obrazovka, ne obsah. Naměřeno: ' +
      JSON.stringify(vysledky));
  }
  const podLatkou = vysledky.filter(v => v.pomer < 4.5);
  assert.deepEqual(podLatkou, [],
    kde + ': text na skle pod 4,5:1 proti vykreslenému podkladu, laťka Apple pro text do 17 bodů. Naměřeno: ' +
    JSON.stringify(podLatkou));
  return vysledky;
}

/* POD SKLEM JE OBSAH, NE PRAZDNA OBRAZOVKA.
   Podmínka je o SOUNU odstínů napříč VŠEMI výřezy, ne o jednom výřezu.
   Chyba, kterou tu byla opravená: původně stačilo, aby JEDEN výřez měl
   víc odstínů, a to je chybné. Výřez je třicetistovcový obdélník pod
   jedním popiskem docku, kde za ním leží často jedna plocha, takže
   jeden výřez má právě jeden odstín i na obsahové obrazovce, a brána
   by padla na zdravém skle. Obsah se pozná až tehdy, když se odstín
   liší MEZI výřezy: dva popisky stojí nad různými kusy stránky.

   Prázdná obrazovka má jediný odstín přes celou šířku, takže jedna
   barva ve spojení je přesně ta chyba, kterou tu chceme chytit.
   (Nález 3.4a v docs/apple-plans/05-accessibility.md.) */
function jeObsahPodSklem(vysledky) {
  if (vysledky.length < 2) return false;
  const vsechny = new Set();
  vysledky.forEach(v => (v.odstiny || []).forEach(o => vsechny.add(o)));
  return vsechny.size > 1;
}

/* Průhlednost barvy, kterou prohlížeč vrací. Tento test už dlouho držel
   konkrétní hodnoty výplně skla (0,6 a 0,78) místo tvrzení o chování, takže
   jediná přípustná změna průhlednosti skla ho složila, aniž by se pokazilo
   něco, co by kdy šlo vidět. Tady je jedno místo, které říká, co sklo
   MEZ nimi dělá: je polopruhledné, není plné a není neviditelné. */
function pruhlednost(c) {
  const m = /^rgba?\(([^)]+)\)$/i.exec(String(c || '').trim());
  if (!m) {
    const modern = /^color\([^/]+\/\s*([\d.]+)\s*\)$/i.exec(String(c || '').trim());
    return modern ? Number(modern[1]) : null;
  }
  const x = m[1].split(/[,\s/]+/).filter(Boolean).map(Number);
  if (x.length >= 4) return x[3];
  if (x.length === 3) return 1;
  return null;
}

function jePolopruhledne(c, klic) {
  const a = pruhlednost(c);
  assert.ok(a !== null, klic + ' musí být barva s průhledností, naměřeno: ' + c);
  assert.ok(a > 0 && a < 0.85,
    klic + ' musí být polopruhledná, ne plná ani ne neviditelná. Naměřeno alpha: ' + a);
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const colorScheme of ['light', 'dark']) {
      const context = await browser.newContext({ colorScheme, viewport: { width: 402, height: 874 }, deviceScaleFactor: 2 });
      const page = await context.newPage();
      await bezSite(page);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('file://' + path.join(root, 'index.html'));
      await page.waitForFunction(() => window.Etalon?.app);
      await page.waitForSelector('#start', { state: 'detached' });
      assert.equal(await page.evaluate(() => Etalon.data.db.nastaveni.plochy), false);
      /* Telo nese PRAVE JEDNU kuzi. Predtim tu bylo tvrzeni na .plochy,
         ktere telo nikdy nema, takze prochazelo v kazdem stavu a nechytalo
         nic. Kuzi se zkontroluje oboji: ze nejaka je, a ze nejsou obe. */
      const kuzi = await page.evaluate(() => ({
        den: document.body.classList.contains('skin-den'),
        noc: document.body.classList.contains('skin-noc')
      }));
      assert.ok(kuzi.den || kuzi.noc, 'telo nese alespon jednu kuzi');
      assert.ok(!(kuzi.den && kuzi.noc), 'telo nese prave jednu kuzi, ne obe');
      assert.equal(await page.evaluate(() => document.body.classList.contains('liquid')), true);
      assert.equal(await page.evaluate(() => document.body.classList.contains('skin-noc')), colorScheme === 'dark');
      const tokeny = await page.evaluate(() => {
        const s = getComputedStyle(document.body);
        const vezmi = t => s.getPropertyValue(t).trim();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        const hex = color => {
          const node = document.createElement('span');
          node.style.color = color;
          document.body.append(node);
          const resolved = getComputedStyle(node).color;
          node.remove();
          context.fillStyle = '#000000';
          context.fillRect(0, 0, 1, 1);
          context.fillStyle = resolved;
          context.fillRect(0, 0, 1, 1);
          return '#' + [...context.getImageData(0, 0, 1, 1).data.slice(0, 3)]
            .map(v => v.toString(16).padStart(2, '0')).join('');
        };
        return {
          foreground: hex(vezmi('--ink-3')),
          /* Podklad má dvě vrstvy, ne jednu. `--page` je poloprůhledný
             materiál a leží na barvě dokumentu, která je jediná neprůhledná
             vrstva v celém řetězci. Kdyby se složila jen jedna, do
             výsledku by se dostal průhledný základ canvasu a poměr by byl
             porovnán s barvou, která na displeji není. */
          zaklad: getComputedStyle(document.documentElement).backgroundColor,
          podklad: vezmi('--page'),
          vrstvy: { studna: vezmi('--neu-well'), vrchol: vezmi('--neu-top') }
        };
      });
      const plnaPodklad = await slozNadPodkladem(page, tokeny.podklad, tokeny.zaklad);
      const merene = {};
      for (const [klic, hodnota] of Object.entries(tokeny.vrstvy)) {
        merene[klic] = await slozNadPodkladem(page, hodnota, plnaPodklad);
      }
      const pomer = Object.fromEntries(
        Object.entries(merene).map(([k, v]) => [k, contrastRatio(tokeny.foreground, v)]));
      assert.ok(Math.min(...Object.values(pomer)) >= 4.5,
        'ink-3 contrast on the darkest well stop must meet 4.5:1 against the '
        + 'COMPOSITED backdrop, not against the raw token: '
        + JSON.stringify({ ...tokeny, slozene: merene, pomer }));
      await zadniVelikostPisma(page, 'Úvod, ' + colorScheme);
      if (colorScheme === 'dark') {
        await page.evaluate(() => Etalon.app.jdi('nastaveni'));
        await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')
          ?.getAttribute('data-route') === 'nastaveni' &&
          document.querySelector('[data-ui="app-content"] [data-view="nastaveni"]'));
        /* D73: horní lišta a mobilní dock jsou dva samostatné skleněné
           povrchy React shellu. Měří se oba, žádný se nevynechává a žádná
           očekávaná hodnota pinu se nemění. */
        const darkNavbar = await page.locator('[data-ui="app-topbar"]').evaluate(el => {
          const style = getComputedStyle(el);
          return {
            background: style.backgroundColor,
            image: style.backgroundImage,
            color: style.color,
            height: style.height,
            radius: style.borderRadius,
            blur: style.backdropFilter
          };
        });
        assert.deepEqual(darkNavbar, {
          background: 'rgba(28, 28, 30, 0.72)',
          image: 'none',
          color: 'rgb(245, 245, 247)',
          height: '64px',
          radius: '0px',
          blur: 'blur(20px) saturate(1.8)'
        }, 'dark topbar uses the pinned functional surface');
        const media = await context.newCDPSession(page);
        for (const preference of [
          { name: 'prefers-reduced-transparency', value: 'reduce' },
          { name: 'prefers-contrast', value: 'more' }
        ]) {
          await media.send('Emulation.setEmulatedMedia', { features: [preference] });
          await page.waitForFunction(() => !document.querySelector('[data-ui="vision-app-shell"]')?.getAnimations({ subtree: true })
            .some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity), null, { timeout: 5000 });
          const accessibleGlass = await page.evaluate(() => {
            const surface = document.querySelector('[data-ui="app-topbar"]');
            const style = getComputedStyle(surface);
            /* D71 pin meri tri karty nastaveni v React shellu; poradi je
               Account, Money and burn, Language. Ctvrty prvek neexistuje. */
            const karty = document.querySelectorAll('[data-view="nastaveni"][data-p="nastaveni"] .s4-card');
            const settings = getComputedStyle(karty[0]);
            const backup = getComputedStyle(karty[1]);
            return {
              reduced: matchMedia('(prefers-reduced-transparency: reduce)').matches,
              more: matchMedia('(prefers-contrast: more)').matches,
              background: style.backgroundColor,
              image: style.backgroundImage,
              filter: style.backdropFilter,
              border: [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor],
              settingsBackground: settings.backgroundColor,
              settingsImage: settings.backgroundImage,
              settingsBorder: [settings.borderTopColor, settings.borderRightColor, settings.borderBottomColor, settings.borderLeftColor],
              backupBackground: backup.backgroundColor,
              backupImage: backup.backgroundImage,
              backupBorder: [backup.borderTopColor, backup.borderRightColor, backup.borderBottomColor, backup.borderLeftColor]
            };
          });
          assert.equal(accessibleGlass.reduced, preference.name === 'prefers-reduced-transparency');
          assert.equal(accessibleGlass.more, preference.name === 'prefers-contrast');
          assert.match(accessibleGlass.background, /^(?:rgb|color)\(/);
          assert.equal(accessibleGlass.image, 'none');
          assert.equal(accessibleGlass.filter, 'none');
          /* D74 pin dostupneho rezimu prebazoval D80: D79 jednotny --apa-*
             material uz je nepruhledny, takze obe preference namerily
             rgb(28, 28, 30) a obraz 'none' (vsechny tri karty). Topbar,
             latky 4,5:1, 11 bodu a nepruhledny podklad zustavaji vyse
             nedotcene. */
          assert.equal(accessibleGlass.settingsBackground, 'rgb(28, 28, 30)');
          assert.equal(accessibleGlass.settingsImage, 'none');
          assert.equal(accessibleGlass.backupBackground, 'rgb(28, 28, 30)');
          assert.equal(accessibleGlass.backupImage, 'none');
          if (preference.name === 'prefers-contrast') {
            assert.equal(new Set(accessibleGlass.settingsBorder).size, 1);
            assert.equal(new Set(accessibleGlass.backupBorder).size, 1);
          }
          if (preference.name === 'prefers-contrast') {
            assert.equal(new Set(accessibleGlass.border).size, 1);
            assert.match(accessibleGlass.border[0], /^(?:rgba?|color)\(/);
          }
        }
        await media.send('Emulation.setEmulatedMedia', { features: [] });
        await page.waitForFunction(() => !document.querySelector('[data-ui="vision-app-shell"]')?.getAnimations({ subtree: true })
          .some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity), null, { timeout: 5000 });
        await media.detach();
        assert.notEqual(await page.evaluate(() => getComputedStyle(document.querySelector('[data-ui="app-topbar"]')).backdropFilter), 'none');
      }
      await page.evaluate(() => {
        if (document.querySelector('[data-ui="vision-app-shell"]')?.getAttribute('data-route') !== 'nastaveni') {
          Etalon.app.jdi('nastaveni');
        }
      });
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')
        ?.getAttribute('data-route') === 'nastaveni' &&
        document.querySelector('[data-ui="app-content"] [data-view="nastaveni"]'));
      /* D71 pin meri tri karty nastaveni. React karty jsou vzdy viditelne,
         harmoniku uz neni treba otevirat. */
      /* D74 pin karet nastaveni prebazoval D80 po koncove vizualni
         prestavbe D79. Jednotny --apa-* material nahradil pruhlednou bilou
         plnou neutralni barvu a polomer 18px se zmenil na 8px. Namereno na
         build-final/index.html se stejnym nastavenim jako tato brana,
         vsechny tri karty v obou kuzich: den background rgb(245, 245, 247)
         a color rgb(29, 29, 31), noc background rgb(28, 28, 30) a color
         rgb(245, 245, 247). Obraz je 'none' a polomer '8px' v obou kuzich.
         Zadna latka se nemeni, zadny prag se nesnizuje. */
      const kartaPozadiReact = colorScheme === 'dark'
        ? 'rgb(28, 28, 30)'
        : 'rgb(245, 245, 247)';
      const kartaBarvaReact = colorScheme === 'dark'
        ? 'rgb(245, 245, 247)'
        : 'rgb(29, 29, 31)';
      const kartaObrazReact = 'none';
      const kartaPolomerReact = '8px';
      const kartyNastaveni = page.locator('[data-view="nastaveni"][data-p="nastaveni"] .s4-card');
      assert.equal(await kartyNastaveni.count(), 3,
        'React build ma tri karty nastaveni (Account, Money and burn, Language)');
      const appearanceCard = kartyNastaveni.nth(0);
      const appearanceSurface = await appearanceCard.evaluate(el => {
        const style = getComputedStyle(el);
        return {
          background: style.backgroundColor,
          image: style.backgroundImage,
          color: style.color,
          radius: style.borderRadius
        };
      });
      assert.equal(appearanceSurface.background, kartaPozadiReact);
      assert.equal(appearanceSurface.image, kartaObrazReact);
      assert.equal(appearanceSurface.color, kartaBarvaReact);
      assert.equal(appearanceSurface.radius, kartaPolomerReact);
      const dataCard = kartyNastaveni.nth(1);
      const dataSurface = await dataCard.evaluate(el => {
        const style = getComputedStyle(el);
        return {
          background: style.backgroundColor,
          image: style.backgroundImage,
          color: style.color,
          radius: style.borderRadius
        };
      });
      assert.equal(dataSurface.background, kartaPozadiReact);
      assert.equal(dataSurface.image, kartaObrazReact);
      assert.equal(dataSurface.color, kartaBarvaReact);
      assert.equal(dataSurface.radius, kartaPolomerReact);
      /* D73: obsah prazdneho stavu a zalohy zije na samostatne trase data,
         ne v karte nastaveni. Cte se pred vlozenim fixture, takze databaze
         je prazdna a React ukazuje prazdny stav i vetu o tom, ze kopii drzi
         jen soubor, ktery si uzivatel ulozi. Puvodni legacy retezce se tu
         presouvaji na React ekvivalenty beze zmeny presnosti tvrzeni. */
      await page.evaluate(() => Etalon.app.jdi('data'));
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')
        ?.getAttribute('data-route') === 'data' &&
        document.querySelector('[data-ui="app-content"] [data-view="data"][data-p="data"]'));
      const dataReact = await page.evaluate(() => {
        const v = document.querySelector('[data-ui="app-content"] [data-view="data"][data-p="data"]');
        return {
          empty: v.querySelector('[data-p="prazdno"]')?.textContent || '',
          backupStatus: v.querySelector('[data-p="zalohaVeta"]')?.textContent || ''
        };
      });
      assert.match(dataReact.empty, /No records yet/);
      assert.match(dataReact.backupStatus, /Only a file you save holds a copy outside the database/);
      await page.evaluate(() => Etalon.app.jdi('nastaveni'));
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')
        ?.getAttribute('data-route') === 'nastaveni' &&
        document.querySelector('[data-ui="app-content"] [data-view="nastaveni"]'));
      /* Ucet je v Reactu prvni karta, ne treti. Legarni otvirac uctu
         ([data-otevre]) nema v Reactu ekvivalent; zastupuje ho odkaz na
         prihlaseni v radku Profile and sign out. Oba cteny zustavaji
         presnymi tvrzenimi o stavu, ne prazdnym pruchodem. */
      const deviceCard = kartyNastaveni.nth(0);
      const deviceSurface = await deviceCard.evaluate(el => {
        const style = getComputedStyle(el);
        return {
          background: style.backgroundColor,
          image: style.backgroundImage,
          color: style.color,
          radius: style.borderRadius,
          accountMenu: el.querySelector('[data-go="prihlaseni"]') !== null,
          identity: el.querySelector('[data-p="ucetMail"]')?.textContent || ''
        };
      });
      assert.equal(deviceSurface.background, kartaPozadiReact);
      assert.equal(deviceSurface.image, kartaObrazReact);
      assert.equal(deviceSurface.color, kartaBarvaReact);
      assert.equal(deviceSurface.radius, kartaPolomerReact);
      assert.equal(deviceSurface.accountMenu, true);
      assert.match(deviceSurface.identity, /Not signed in/);
      /* Ctvrta karta z legacy buildu (pripojeni) v React buildu neexistuje;
         pocet karet je nameren vyse (3). Uzel s ghPod a odkazem pripojeni
         zije v unikatnim panelu .drawer.q-harmonika. Aserce se na nej
         presouva, ne maze, a hodnoty jsou namerene na tomto prvku. */
      const connectionCard = page.locator('[data-view="nastaveni"] .drawer.q-harmonika:has([data-p="ghPod"])');
      assert.equal(await connectionCard.count(), 1,
        'pripojovaci panel je unikatni');
      const connectionSurface = await connectionCard.evaluate(el => {
        const style = getComputedStyle(el);
        return {
          background: style.backgroundColor,
          image: style.backgroundImage,
          color: style.color,
          radius: style.borderRadius,
          route: el.querySelector('[data-go="pripojeni"]') !== null
        };
      });
      assert.equal(connectionSurface.background, 'rgb(3, 12, 29)');
      assert.match(connectionSurface.image,
        /^linear-gradient\(127\.09deg, rgba\(6, 11, 40, 0\.94\) 19\.41%, rgba\(10, 14, 35, 0\.49\) 76\.65%\)$/);
      assert.equal(connectionSurface.color, 'rgb(255, 255, 255)');
      assert.equal(connectionSurface.radius, '20px');
      assert.equal(connectionSurface.route, true);
      /* D73: stav pripojeni ma React na trase pripojeni v radku se
         stabilni znackou [data-p="pripojeniStav"]. Puvodni text z legacy
         draweru se presouva na presny React retezec, zadna latka se nemeni. */
      await page.evaluate(() => Etalon.app.jdi('pripojeni'));
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')
        ?.getAttribute('data-route') === 'pripojeni' &&
        document.querySelector('[data-ui="app-content"] [data-view="pripojeni"]'));
      const connectionStav = await page.evaluate(() =>
        document.querySelector('[data-ui="app-content"] [data-view="pripojeni"] [data-p="pripojeniStav"]')?.textContent || '');
      assert.equal(connectionStav, 'Not connected');
      // Staré plochy=false bez hodnoty liquid znamená původní sklo;
      // explicitní uložená volba liquid má před historickou třídou přednost.
      for (const flat of [false, true]) {
        await page.evaluate(([k, value]) => {
          localStorage.setItem(k + '-zarizeni', JSON.stringify({
            skin: 'skin-den', plochy: value, uvidel: true
          }));
        }, [key, flat]);
        await page.reload();
        await page.waitForFunction(() => window.Etalon?.app);
        await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"][data-route]'));
        /* Stejna vec po ulozene volbe: kuzi, ktera je v ulozisti, musi byt
           jedina na tele. Zadna jina nesmi viset vedle ni. */
        const kuzi = await page.evaluate(() => ({
          den: document.body.classList.contains('skin-den'),
          noc: document.body.classList.contains('skin-noc')
        }));
        assert.deepEqual(kuzi, { den: true, noc: false }, 'ulozena kuzi skin-den musi byt jedina na tele');
        assert.equal(await page.evaluate(() => document.body.classList.contains('liquid')), !flat);
        const stored = await page.evaluate(k => JSON.parse(localStorage.getItem(k + '-zarizeni')), key);
        assert.equal(stored.liquid, !flat);
        assert.equal(await page.evaluate(k => localStorage.getItem(k), key), null);
        await page.setViewportSize({ width: 3008, height: 1485 });
        await page.evaluate(() => Etalon.app.jdi('vyhled'));
        await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')
          ?.getAttribute('data-route') === 'vyhled' &&
          document.querySelector('[data-ui="app-content"] [data-view="vyhled"]'));
        const wide = await page.evaluate(() => {
          const stage = document.querySelector('[data-ui="app-content"]');
          const layout = stage.querySelector('[data-view]');
          const main = layout.querySelector('.money-note') || layout.lastElementChild;
          const stageBox = stage.getBoundingClientRect();
          const layoutBox = layout.getBoundingClientRect();
          const style = getComputedStyle(stage);
          return {
            stage: stage.clientWidth,
            available: stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
            limit: parseFloat(getComputedStyle(document.body).getPropertyValue('--ui-content')),
            centerOffset: Math.abs((layoutBox.left + layoutBox.right) / 2 - (stageBox.left + stageBox.right) / 2),
            layout: Math.round(layoutBox.width),
            main: Math.round(main.getBoundingClientRect().width),
            overflow: document.documentElement.scrollWidth - window.innerWidth
          };
        });
        // Apple kompozice omezují pracovní obsah na čitelnou šířku
        // --ui-content. Měření ověřuje, že se při šířce 3008 px sloupec
        // vystředí, vyplní svou mez a nezpůsobí vodorovné přetečení.
        assert.ok(Number.isFinite(wide.limit) && wide.limit > 0, 'wide layout has a readable-column limit: ' + JSON.stringify(wide));
        assert.ok(Math.abs(wide.layout - Math.min(wide.available, wide.limit)) <= 2,
          'wide layout fills the bounded content column: ' + JSON.stringify(wide));
        assert.ok(wide.centerOffset <= 2, 'wide layout is centered in its stage: ' + JSON.stringify(wide));
        assert.ok(wide.main > 0 && wide.main < wide.layout, 'wide layout keeps both content columns: ' + JSON.stringify(wide));
        assert.ok(wide.overflow <= 2, 'wide view has no horizontal page overflow: ' + JSON.stringify(wide));
        await zadniVelikostPisma(page, 'Přehled na stole, ' + colorScheme);
        const theme = await page.evaluate(() => ({
          meta: document.querySelector('meta[name="theme-color"]:not([media])').content,
          page: getComputedStyle(document.body).getPropertyValue('--page').trim()
        }));
        assert.equal(theme.meta, theme.page);
        await page.evaluate(() => Etalon.app.jdi('nastaveni'));
        await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')
          ?.getAttribute('data-route') === 'nastaveni' &&
          document.querySelector('[data-ui="app-content"] [data-view="nastaveni"]'));
        /* D73, rozhodnutí vlastníka: Apple HIG je vizuální zdroj a Apple
           dark-mode.md zakazuje aplikaci nabízet volbu vzhledu. React
           nastavení proto nemá ruční přepínač kůže; kůže následuje
           prefers-color-scheme sama. Vlastník 18. 11. 2026 (záznam 246)
           ale rozhodl vrátit funkční ovladač Liquid Glass (398a86b5),
           který zapisuje přes D.nastav() a nastavRezimy(). Brána proto
           měří vypočítaný styl v obou schématech, nepřítomnost ruční volby
           kůže a přítomnost právě jednoho ovladače skla. */
        await page.evaluate(() => {
          Etalon.data.nastav('liquid', false);
          Etalon.data.nastav('skin', 'auto');
          Etalon.app.nastavRezimy();
        });
        const cdp = await page.context().newCDPSession(page);
        const stylSchemat = {};
        try {
          for (const scheme of ['light', 'dark']) {
            await cdp.send('Emulation.setEmulatedMedia', {
              features: [{ name: 'prefers-color-scheme', value: scheme }]
            });
            await page.waitForFunction(s =>
              matchMedia('(prefers-color-scheme: dark)').matches === (s === 'dark'), scheme);
            await page.evaluate(() => Etalon.app.nastavRezimy());
            const styl = await page.evaluate(() => ({
              tma: matchMedia('(prefers-color-scheme: dark)').matches,
              den: document.body.classList.contains('skin-den'),
              noc: document.body.classList.contains('skin-noc'),
              page: getComputedStyle(document.body).getPropertyValue('--page').trim(),
              meta: document.querySelector('meta[name="theme-color"]:not([media])').content
            }));
            assert.equal(styl.tma, scheme === 'dark',
              'emulace prefers-color-scheme musí být potvrzena v prohlížeči: ' + JSON.stringify(styl));
            assert.equal(styl.noc, scheme === 'dark',
              'kůže těla následuje systémové schéma: ' + JSON.stringify(styl));
            assert.equal(styl.den, scheme === 'light',
              'tělo nese právě jednu odpovídající kůži: ' + JSON.stringify(styl));
            assert.equal(styl.meta, styl.page,
              'theme-color meta následuje --page ve schématu ' + scheme + ': ' + JSON.stringify(styl));
            stylSchemat[scheme] = styl;
          }
          assert.notEqual(stylSchemat.light.page, stylSchemat.dark.page,
            'světlé a tmavé schéma musí mít různý vypočítaný --page: ' + JSON.stringify(stylSchemat));
        } finally {
          await cdp.send('Emulation.setEmulatedMedia', { features: [] });
        }
        const rucni = await page.evaluate(() => {
          const view = document.querySelector('[data-ui="app-content"] [data-view="nastaveni"]');
          const q = s => view ? view.querySelectorAll(s).length : -1;
          const prepinac = view ? view.querySelector('[data-klic="liquid"]') : null;
          return {
            view: !!view,
            skin: q('[data-skin], .appearance-select, [data-akce="packa"][data-klic="skin"]'),
            liquid: q('[data-klic="liquid"]'),
            liquidRole: prepinac ? prepinac.getAttribute('role') : null,
            liquidName: prepinac ? prepinac.getAttribute('aria-label') : null,
            liquidKlic: prepinac ? prepinac.getAttribute('data-klic') : null
          };
        });
        /* Vlastník 18. 11. 2026 (záznam 246) rozhodl zapojit ovladač skla do
           Reactu (398a86b5): MUI tlačítko nese role=switch, accessible name
           "Liquid Glass" přes aria-label a data-klic="liquid", zapisuje přes
           D.nastav() a a.nastavRezimy(). Naměřeno: view:true, skin:0,
           liquid:1. Původní očekávání liquid:0 vzniklo před rozhodnutím a
           je zastaralé; laťka se nesnižuje, opravuje se jen popis produktu. */
        assert.equal(rucni.view, true, 'nastavení musí být namontováno, neprázdný výběr');
        assert.deepEqual(rucni, {
          view: true,
          skin: 0,
          liquid: 1,
          liquidRole: 'switch',
          liquidName: 'Liquid Glass',
          liquidKlic: 'liquid'
        }, 'React nastavení: bez ruční volby kůže (skin:0), právě jeden funkční přepínač Liquid Glass (role=switch, aria-label="Liquid Glass", data-klic="liquid"), namontovaný view (view:true): ' + JSON.stringify(rucni));
        await page.setViewportSize({ width: 402, height: 874 });
      }
      /* D73: všechny níže uvedené kontroly běží nad React shellu. Navigace
         jde přes Etalon.app.jdi(), aktivní cesta je data-route na shellu a
         sklo nesou app-topbar a app-tabbar pod body.liquid. Žádná laťka
         se nesnižuje: mění se jen cesta k stavu a DOM, který se měří. */
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.evaluate(() => {
        Etalon.data.nastav('liquid', true);
        Etalon.app.nastavRezimy();
        Etalon.app.jdi('prehled');
      });
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')?.getAttribute('data-route') === 'prehled');
      const chybyPred = errors.length;
      await page.waitForTimeout(80);
      assert.deepEqual(errors.slice(chybyPred), [],
        'Today se otevře bez chyb legacy rendereru: ' + JSON.stringify(errors.slice(chybyPred)));

      /* D73: horní lišta nese sklo, postranní navigace má nejméně dvacet
         cest, aktivní cesta je označena aria-current a mobilní dock má
         značku. Žádná laťka se nesnižuje, mění se jen DOM, který se měří. */
      await page.waitForSelector('[data-ui="app-topbar"]');
      const dockState = await page.evaluate(() => {
        const toolbar = document.querySelector('[data-ui="app-topbar"]');
        const slots = [...document.querySelectorAll('[data-ui="app-nav-link"]')];
        const aktivni = slots.find(s => s.getAttribute('aria-current') === 'page');
        return {
          toolbarBlur: getComputedStyle(toolbar).backdropFilter,
          slotCount: slots.length,
          activeGo: aktivni ? aktivni.getAttribute('data-route') : null,
          breadcrumb: aktivni ? aktivni.textContent.trim() : null,
          contentDisplay: getComputedStyle(document.querySelector('[data-ui="app-content"]')).display,
          shell: !!document.querySelector('[data-ui="vision-app-shell"][data-route]'),
          overflow: document.documentElement.scrollWidth - innerWidth
        };
      });
      assert.notEqual(dockState.toolbarBlur, 'none', 'React topbar uses glass: ' + JSON.stringify(dockState));
      assert.ok(dockState.slotCount >= 20, 'navigation keeps the full module routes: ' + JSON.stringify(dockState));
      assert.equal(dockState.activeGo, 'prehled', 'navigation marks the active route: ' + JSON.stringify(dockState));
      assert.equal(dockState.breadcrumb, 'Today', 'active link names the active view: ' + JSON.stringify(dockState));
      assert.notEqual(dockState.contentDisplay, 'none', 'React content is the rendered surface');
      assert.equal(dockState.shell, true, 'single React renderer shell is mounted');
      assert.ok(dockState.overflow <= 2, 'React shell has no horizontal overflow: ' + JSON.stringify(dockState));
      await page.setViewportSize({ width: 402, height: 874 });
      await page.waitForFunction(() => document.querySelector('[data-ui="app-brand"]'));
      const znacka = await page.locator('[data-ui="app-brand"]').innerText();
      assert.match(znacka, /Papayai/, 'mobile shell keeps the visible brand: ' + znacka);
      await page.setViewportSize({ width: 1400, height: 900 });

      /* TODAY WORKFLOW NAD LEGACY MODELEM. D67 vzal DOM pracovního
         prostoru Today, ale ponechal jeho zdroj pravdy: O.prehled.ctiModel()
         je model, ze kterého legacy obrazovka čte. Testuje se tedy totéž:
         pořadí událostí, viditelnost zachycených poznámek, průchod zápisu
         datovým kontraktem a přechod do inboxu. */
      const todayBefore = await page.evaluate(() => {
        const D = Etalon.data;
        const day = offset => {
          const now = D.dnes();
          return D.den(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
        };
        const m = Etalon.obrazovky.prehled.ctiModel();
        return {
          overdue: m.deadlines.overdue.map(u => u.id),
          upcoming: m.deadlines.upcoming.map(u => u.id),
          captures: m.captures.map(c => c.id)
        };
      });
      const todayFixture = await page.evaluate(() => {
        const D = Etalon.data;
        const day = offset => {
          const now = D.dnes();
          return D.den(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset));
        };
        D.zmen(db => {
          db.sliby.unshift(
            { id: 'today-promise-overdue-legacy', text: 'text', termin: day(-1), splneno: false },
            { id: 'today-promise-upcoming-legacy', text: 'text', termin: day(2), splneno: false }
          );
          db.zapisy.unshift({
            id: 'today-capture-legacy',
            text: 'text',
            prepis: 'prepis',
            cas: new Date().toISOString(),
            zarazeno: false,
            zdroj: 'text'
          });
        });
        return {
          overdue: 'today-promise-overdue-legacy',
          upcoming: 'today-promise-upcoming-legacy',
          capture: 'today-capture-legacy'
        };
      });
      const todayAfter = await page.evaluate(() => {
        const m = Etalon.obrazovky.prehled.ctiModel();
        return {
          overdue: m.deadlines.overdue.map(u => u.id),
          upcoming: m.deadlines.upcoming.map(u => u.id),
          captures: m.captures.map(c => c.id),
          captureText: (m.captures.find(c => c.id === 'today-capture-legacy') || {}).text || ''
        };
      });
      assert.ok(todayAfter.overdue.includes(todayFixture.overdue),
        'overdue promise is in the Today overdue list: ' + JSON.stringify(todayAfter));
      assert.ok(todayAfter.upcoming.includes(todayFixture.upcoming),
        'future promise is in the Today upcoming list: ' + JSON.stringify(todayAfter));
      assert.ok(todayAfter.captures.includes(todayFixture.capture),
        'unfiled capture stays visible in Today: ' + JSON.stringify(todayAfter));
      assert.equal(todayAfter.captureText, 'prepis');
      assert.ok(!todayBefore.overdue.includes(todayFixture.overdue) &&
        !todayBefore.upcoming.includes(todayFixture.upcoming),
      'the fixture is new, not a stale record');
      await page.evaluate(() => {
        Etalon.data.zmen(db => {
          const s = db.sliby.find(item => item.id === 'today-promise-overdue-legacy');
          if (s) s.splneno = true;
        });
      });
      const completed = await page.evaluate(() => ({
        stored: Etalon.data.db.sliby.find(item => item.id === 'today-promise-overdue-legacy')?.splneno,
        overdue: Etalon.obrazovky.prehled.ctiModel().deadlines.overdue.map(u => u.id)
      }));
      assert.equal(completed.stored, true, 'completing a promise writes through the data contract');
      assert.ok(!completed.overdue.includes(todayFixture.overdue),
        'completed promise leaves the Today overdue list: ' + JSON.stringify(completed));
      await page.evaluate(() => Etalon.app.jdi('hromadka'));
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')?.getAttribute('data-route') === 'hromadka');
      assert.equal(await page.evaluate(() => Etalon.app.aktualni), 'hromadka', 'Today opens the Inbox');

      /* DATA A MODELŮ LEGACY WORKSPACE. Každá cesta se otevře přes jdi,
         aktivní pohled se musí shodovat, jeviště musí mít obsah a dock
         musí nést popisku cesty. To je legacy ekvivalent tvrzení, že se
         pracovní prostory mountují a kreslí z živých dat. */
      const fixture = await page.evaluate(() => {
        const D = Etalon.data;
        const today = D.den(D.dnes());
        D.nastav('zustatek', 10000);
        const clientId = D.novyKlient({ jmeno: 'jmeno' });
        const invoice = D.rucnaFaktura({ klient: clientId, castka: 10000, nazev: 'nazev', splatnost: today }, '');
        const costId = D.novyNaklad({ castka: 10000, popis: 'popis', druh: 'Other', datum: today });
        const jobId = D.novaZakazka({ nazev: 'nazev', typ: 'Web', cena: 10000, termin: today });
        const model = D.vyhled();
        return {
          clientId, invoiceId: invoice.id, costId, jobId,
          opening: Number(D.db.nastaveni.zustatek),
          monthCount: model.mesice.length,
          runwayTydnu: model.runwayTydnu,
          first: { inflow: model.mesice[0].prijem, outflow: model.mesice[0].odtok, closing: model.mesice[0].zustatek }
        };
      });
      assert.equal(fixture.monthCount, 12, 'Runway uses the full 12 month horizon');
      assert.equal(fixture.opening, 10000);
      const cesty = ['vyhled', 'kasa', 'cashflow', 'klienti', 'zapis', 'hromadka',
        'knihovna', 'hledani', 'ridic', 'zakazky', 'ukony', 'dokumenty', 'nastaveni', 'soukromi'];
      for (const cesta of cesty) {
        await page.evaluate(kam => Etalon.app.jdi(kam), cesta);
        await page.waitForFunction(kam => document.querySelector('[data-ui="vision-app-shell"]')?.getAttribute('data-route') === kam, cesta);
        const stav = await page.evaluate(() => {
          const v = document.querySelector('[data-ui="app-content"] [data-view]');
          const toolbar = document.querySelector('[data-ui="app-topbar"]');
          const aktivni = document.querySelector('[data-ui="app-nav-link"][aria-current="page"]');
          return {
            id: v.dataset.view,
            elements: v.querySelectorAll('*').length,
            stageText: (v.innerText || '').replace(/\s+/g, ' ').trim().length,
            toolbar: !!toolbar,
            toolbarBlur: toolbar ? getComputedStyle(toolbar).backdropFilter : null,
            breadcrumb: aktivni ? aktivni.textContent.trim() : null,
            broken: v.classList.contains('rozbite'),
            overflow: document.documentElement.scrollWidth - innerWidth
          };
        });
        assert.equal(stav.id, cesta, cesta + ' mounts its legacy view: ' + JSON.stringify(stav));
        /* Některé doplňkové toky (knihovna) mají málo uzlů, ale plný
           text. Rozhoduje viditelný obsah, ne počet značek. */
        assert.ok(stav.elements > 5, cesta + ' renders legacy content: ' + JSON.stringify(stav));
        assert.ok(stav.stageText > 10, cesta + ' has visible content: ' + JSON.stringify(stav));
        /* Zapis a knihovna jsou v legacy doplňkové toky bez lišty, viz
           preview/screens/10-zapis.html a 51-knihovna.html. Tam, kde
           lišta je, musí nést sklo a popisku cesty. */
        if (stav.toolbar) {
          assert.notEqual(stav.toolbarBlur, 'none', cesta + ' dock uses glass: ' + JSON.stringify(stav));
          assert.ok(stav.breadcrumb, cesta + ' names itself in the breadcrumb');
        }
        assert.equal(stav.broken, false, cesta + ' draws without a module error');
        assert.ok(stav.overflow <= 2, cesta + ' has no horizontal overflow: ' + JSON.stringify(stav));
      }
      assert.deepEqual(errors.slice(chybyPred), [],
        'all legacy routes draw without page errors: ' + JSON.stringify(errors.slice(chybyPred)));

      /* RUNWAY A CASH: legacy desky čtou D.vyhled(). Ověřuje se shoda
         mezi modelem a vykresleným číslem, ne přítomnost React prvků. */
      await page.evaluate(() => Etalon.app.jdi('vyhled'));
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')?.getAttribute('data-route') === 'vyhled');
      const runwayDom = await page.evaluate(() => {
        const v = document.querySelector('[data-ui="app-content"] [data-view="vyhled"]');
        const odo = v.querySelector('[data-p="tydnu"]');
        /* Pohyb.odometr drží cílovou hodnotu v dataset.odo a teprve
           protočí kolečka. Čte se cíl, ne právě běžící snímek. */
        return {
          cil: odo?.dataset.odo || null,
          klicku: odo ? odo.querySelectorAll('.col').length : 0,
          text: (v.innerText || '').replace(/\s+/g, ' ').trim()
        };
      });
      assert.match(runwayDom.text, /Runway/, 'Runway desk has its heading');
      assert.ok(runwayDom.klicku > 0, 'Runway renders an odometer for the horizon: ' + JSON.stringify(runwayDom));
      assert.equal(runwayDom.cil, String(fixture.runwayTydnu),
        'Runway horizon matches the live data model: ' + JSON.stringify({ runwayDom, fixture }));

      /* ACTIONS MODEL. Legacy O.ukony.ctiModel() nese tutéž pětici akcí
         a počty jako dřívější pracovní prostor. Čtení modelu nesmí psát
         do databáze, což je původní tvrzení beze změny. */
      await page.evaluate(() => Etalon.app.jdi('ukony'));
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')?.getAttribute('data-route') === 'ukony');
      const actions = await page.evaluate(() => {
        const D = Etalon.data;
        const before = JSON.stringify(D.db);
        const model = Etalon.obrazovky.ukony.ctiModel();
        return {
          keys: model.actions.map(a => a.key),
          unchanged: before === JSON.stringify(D.db),
          tasks: model.tasks.count,
          expectedTasks: Etalon.ukoly.seznam().length,
          inbox: model.inbox.count,
          expectedInbox: D.podleFiltru('hromadka', D.nezarazene()).length,
          invoices: model.invoices.total,
          expectedInvoices: D.db.zakazky.reduce((s, j) => s + D.kFakturaci(j), 0),
          blockers: model.blockers.count,
          expectedBlockers: D.rozdelovnik().radky.filter(r => r.stav === 'hori').length
        };
      });
      assert.deepEqual(actions.keys, ['zapis', 'zaradit', 'faktura', 'report', 'zakazka']);
      assert.equal(actions.unchanged, true, 'reading Actions does not write business data');
      assert.equal(actions.tasks, actions.expectedTasks);
      assert.equal(actions.inbox, actions.expectedInbox);
      assert.equal(actions.invoices, actions.expectedInvoices);
      assert.equal(actions.blockers, actions.expectedBlockers);

      /* DRIVER KPI. Legacy rámec drží stejný výpočet; ověřuje se, že se
         hodnoty z modelu objevují v náhledu, ne že existuje React karta. */
      await page.evaluate(() => Etalon.app.jdi('ridic'));
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')?.getAttribute('data-route') === 'ridic');
      const driver = await page.evaluate(() => {
        const D = Etalon.data;
        const k = Etalon.ridic.kpi();
        const v = D.vyhled();
        const stageText = (document.querySelector('[data-ui="app-content"]')?.innerText || '').replace(/\s+/g, ' ').trim();
        return {
          raw: {
            runway: v.runwayDnu, cash: k.cashMesic || 0, overdue: k.overdue || 0,
            pipeline: k.pipelineVazena || 0, tasks: k.ukolyDnes, contracts: k.smlouvyKonci
          },
          values: {
            runway: v.runwayDnu == null ? 'unknown' : String(v.runwayDnu) + ' days',
            cash: D.cislo(k.cashMesic || 0) + ' Kč',
            overdue: D.cislo(k.overdue || 0) + ' Kč',
            pipeline: D.cislo(k.pipelineVazena || 0) + ' Kč',
            tasks: String(k.ukolyDnes),
            contracts: String(k.smlouvyKonci)
          },
          stageText,
          report: Etalon.ridic.tydenniReport().slice(0, 80)
        };
      });
      /* D67 vzal i Driver DOM: preview/screens/49-ridic.html:6 je prázdný
         React mount point. Měří se tedy zdroj pravdy, Etalon.ridic.kpi(),
         a to, že formátovaná hodnota obsahuje syrové číslo z modelu. Titulek
         v Reactu je Weekly review (workspaces/Driver.jsx:59-60), nikoli
         legacy Driver overview; check.js ho nadále používá jen jako název
         snímku galerie, ne jako obsahové tvrzení. */
      assert.match(driver.stageText, /Weekly review/, 'React Driver workspace still mounts');
      for (const [klic, hodnota] of Object.entries(driver.values)) {
        const syrove = String(driver.raw[klic]);
        assert.ok(hodnota.replace(/[^\d]/g, '').includes(syrove.replace(/[^\d]/g, '')) ||
          hodnota === 'unknown',
        'Driver KPI ' + klic + ' is formatted from the live model: ' + hodnota + ' vs ' + syrove);
      }
      assert.ok(driver.report.length > 10, 'Driver keeps a readable weekly report');

      /* ÚPRAVA ZAKÁZKY KLÁVESNICÍ. Legacy detail ukládá na událost
         change, tedy po Tabu. Původní brána četla React input a čekala
         na tutéž změnu v datech. Tady se determinant drží: fill + Tab
         musí zapsat do D.db přes existující kontrakt. */
      await page.evaluate(id => Etalon.app.jdi('zakazka', id), fixture.jobId);
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')?.getAttribute('data-route') === 'zakazka');
      const nazevPole = page.locator('[data-ui="app-content"] [data-view="zakazka"] [data-pole="nazev"]');
      await nazevPole.fill('job');
      await nazevPole.press('Tab');
      await page.waitForFunction(id => Etalon.data.zakazka(id).nazev === 'job', fixture.jobId);
      assert.equal(await page.evaluate(id => Etalon.data.zakazka(id).nazev, fixture.jobId), 'job');
      const cenaPole = page.locator('[data-ui="app-content"] [data-view="zakazka"] [data-pole="cena"]');
      await cenaPole.fill('20000');
      await cenaPole.press('Tab');
      await page.waitForFunction(id => Etalon.data.zakazka(id).cena === 20000, fixture.jobId);
      assert.equal(await page.evaluate(id => Etalon.data.zakazka(id).cena, fixture.jobId), 20000);

      /* NOVÁ ZAKÁZKA: prázdný formulář nesmí založit záznam. Legacy
         formulář má [data-pole] a [data-akce="zaloz"]. */
      const predNovou = await page.evaluate(() => Etalon.data.db.zakazky.length);
      await page.evaluate(() => Etalon.app.jdi('nova'));
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')?.getAttribute('data-route') === 'nova');
      await page.locator('[data-ui="app-content"] [data-view="nova"] [data-akce="zaloz"]').click();
      await page.waitForTimeout(80);
      assert.equal(await page.evaluate(() => Etalon.data.db.zakazky.length), predNovou,
        'an empty new-job form does not create a job');

      /* KLÁVESNICE A FOKUS V PLOŠCE. Tuhle část brána měla už dřív nad
         legacy #plocha, protože ji React workspace pouze volal. Nyní se
         plocha otevírá přímo z legacy tlačítka [data-akce="novaObj"];
         laťky zůstávají: dialog, inert pozadí, Tab/Shift+Tab uvnitr,
         Escape zavře, validace nezapisuje a fokus se vrátí. */
      await page.evaluate(() => Etalon.app.jdi('dokumenty'));
      await page.waitForFunction(() => document.querySelector('[data-ui="vision-app-shell"]')?.getAttribute('data-route') === 'dokumenty');
      const objednavkyPred = await page.evaluate(() => Etalon.data.db.objednavky.length);
      /* Prázdný i neprázdný stav mají vlastní tlačítko New order; obě
         vedou na tutéž plochu. Bereme stabilní tlačítko v sekci Orders:
         prázdné stavové se po vytvoření objednávky překreslí a fokus by
         se do něj nemohl vrátit. */
      const novaObj = page.locator('[data-ui="app-content"] [data-order-new]');
      await novaObj.click();
      await page.waitForFunction(() => document.querySelector('#documents-order-supplier'));
      await page.waitForFunction(() => document.activeElement?.id === 'documents-order-supplier' &&
        document.activeElement.getClientRects().length > 0, null, { timeout: 3000 });
      const modalState = await page.evaluate(() => {
        const paper = document.querySelector('[data-p="objednavka-form"] [role="dialog"],' +
          ' [data-p="objednavka-form"] .MuiDialog-paper');
        return {
          role: paper?.getAttribute('role'),
          modal: paper?.getAttribute('aria-modal'),
          title: paper?.getAttribute('aria-labelledby'),
          viewInert: document.querySelector('[data-ui="app-content"]')?.inert === true,
          activePole: document.activeElement?.id || ''
        };
      });
      assert.deepEqual(modalState, {
        role: 'dialog', modal: 'true', title: 'plocha-nadpis',
        viewInert: true, activePole: 'documents-order-supplier'
      }, JSON.stringify(modalState));
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'documents-order-amount');
      await page.keyboard.press('Shift+Tab');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'documents-order-supplier');
      const supplier = page.locator('#documents-order-supplier');
      const amount = page.locator('#documents-order-amount');
      await amount.fill('10000');
      /* Tlačítko Issue order je v Reactu v DialogActions mimo formulář
         a je k němu připojeno atributem form="documents-order-form". Selector
         proto pokrývá obě platná umístění: potomka formuláře i tlačítko
         vázané atributem form, bez změny očekávání ani prahů. */
      await page.locator('#documents-order-form button[type="submit"], button[form="documents-order-form"][type="submit"]').click();
      await page.waitForFunction(() => document.querySelector('#documents-order-error')?.textContent.includes('Name the supplier first.'));
      assert.equal(await page.evaluate(() => Etalon.data.db.objednavky.length), objednavkyPred);
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'documents-order-supplier');
      await supplier.fill('name');
      for (const invalid of ['1e309', '9007199254740993', '0']) {
        await amount.fill(invalid);
        await page.locator('#documents-order-form button[type="submit"], button[form="documents-order-form"][type="submit"]').click();
        await page.waitForFunction(() => document.querySelector('#documents-order-amount'));
        assert.equal(await page.evaluate(() => Etalon.data.db.objednavky.length), objednavkyPred,
          'invalid amount creates no order: ' + invalid);
      }
      await amount.fill('10000');
      await page.locator('#documents-order-form button[type="submit"], button[form="documents-order-form"][type="submit"]').click();
      await page.waitForFunction(before => Etalon.data.db.objednavky.length === before + 1, objednavkyPred);
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-order-new') !== null), true,
        'focus returns to the New order button');
      await novaObj.click();
      await page.waitForFunction(() => document.querySelector('#documents-order-supplier'));
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('#documents-order-supplier'));
      assert.equal(await page.evaluate(() => !document.querySelector('[data-p="objednavka-form"]')), true,
        'closing the sheet removes the dialog');
      assert.equal(await page.evaluate(() => document.querySelector('[data-ui="app-content"]')?.inert !== true), true,
        'closing the sheet restores the content to keyboard access');
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('data-order-new') !== null), true);
      await novaObj.click();
      await page.waitForFunction(() => document.querySelector('#documents-order-supplier'));
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement?.id), 'documents-order-amount');
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('#documents-order-supplier'));
      await novaObj.click();
      await page.waitForFunction(() => document.querySelector('#documents-order-supplier'));
      await page.evaluate(() => Etalon.app.jdi('zakazky'));
      await page.waitForFunction(() => Etalon.app.aktualni === 'zakazky');
      /* Dialog v Reactu se při změně cesty zavře sám. Ověřuje se, že
         navigace proběhla, dialog je pryč a obsah je opět dostupný. */
      await page.waitForFunction(() => !document.querySelector('#documents-order-supplier'));
      assert.equal(await page.evaluate(() => Etalon.app.aktualni), 'zakazky');
      assert.equal(await page.evaluate(() => document.querySelector('[data-ui="app-content"]')?.inert !== true), true);

      /* KONTRAST TEXTU NA SKLE NAD SKUTEČNÝM OBSAHEM, NA LEGACY LIŠTĚ.
         D27 i nadále platí: měří se pixely pod glyfy, laťka 4,5:1 a
         obsah pod sklem. Legacy dock je jediné sklo, které v appce je. */
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.evaluate(() => {
        Etalon.data.nastav('liquid', true);
        Etalon.app.nastavRezimy();
        Etalon.app.jdi('prehled');
      });
      await zadniVelikostPisma(page, 'Přehled, ' + colorScheme);
      await page.waitForFunction(() => document.querySelector('[data-ui="app-topbar"]'));
      const sklo = [];
      for (const sirka of [{ w: 402, h: 874, kde: 'na telefonu' }, { w: 1400, h: 900, kde: 'na stole' }]) {
        await page.setViewportSize({ width: sirka.w, height: sirka.h });
        await page.waitForTimeout(400);
        const popisky = 'Lišta ' + sirka.kde + ', ' + colorScheme;
        /* Mobilní lišta leží v bezpečné oblasti pod obsahem, proto se u
           ní nevyžaduje různorodý podklad. Desktopový sidebar leží nad
           obsahem, proto pro něj kontrola zůstává zapnutá. */
        sklo.push(...tvrdKontrastNaSkle(
          await zmerTextNaSkle(page, popisky), popisky, sirka.w > 899));
        await zadniVelikostPisma(page, popisky);
      }
      const nejnizsi = sklo.reduce((a, v) => Math.min(a, v.pomer), Infinity);
      assert.ok(Number.isFinite(nejnizsi), 'naměřený kontrast textu na skle není číslo: ' + JSON.stringify(sklo));

      /* PŘÍSTUPNOSTNÍ PREFERENCE SKLA na legacy docku. */
      await page.setViewportSize({ width: 1400, height: 900 });
      const dockMedia = await context.newCDPSession(page);
      for (const preference of [
        { name: 'prefers-reduced-transparency', value: 'reduce' },
        { name: 'prefers-contrast', value: 'more' }
      ]) {
        await dockMedia.send('Emulation.setEmulatedMedia', { features: [preference] });
        await page.waitForFunction(() => !document.querySelector('[data-ui="vision-app-shell"]')?.getAnimations({ subtree: true })
          .some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity), null, { timeout: 5000 });
        const accessibleDock = await page.evaluate(() => {
          const style = getComputedStyle(document.querySelector('[data-ui="app-topbar"]'));
          return {
            reduced: matchMedia('(prefers-reduced-transparency: reduce)').matches,
            more: matchMedia('(prefers-contrast: more)').matches,
            background: style.backgroundColor,
            image: style.backgroundImage,
            filter: style.backdropFilter,
            border: [style.borderTopColor, style.borderRightColor, style.borderBottomColor, style.borderLeftColor]
          };
        });
        assert.equal(accessibleDock.reduced, preference.name === 'prefers-reduced-transparency');
        assert.equal(accessibleDock.more, preference.name === 'prefers-contrast');
        assert.match(accessibleDock.background, /^(?:rgb|color)\(/);
        assert.equal(accessibleDock.image, 'none');
        assert.equal(accessibleDock.filter, 'none');
        if (preference.name === 'prefers-contrast') {
          assert.equal(new Set(accessibleDock.border).size, 1);
          /* Stejna vlastnost uz nize v teto brane (!629) povoluje rgba a CSS
             ji pouziva zamerne pro kontrastni hranu. Puvodni regex ji zde
             odmitel, takze brana odporovala sama sobe; sjednoceni neni
             uvolneni latky. */
          assert.match(accessibleDock.border[0], /^(?:rgba?|color)\(/);
        }
      }
      await dockMedia.send('Emulation.setEmulatedMedia', { features: [] });
      await page.waitForFunction(() => !document.querySelector('[data-ui="vision-app-shell"]')?.getAnimations({ subtree: true })
        .some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity), null, { timeout: 5000 });
      await dockMedia.detach();

      /* RESPONSIVNÍ NAVIGACE na třech reprezentativních pohledech. Původní brána
         měřila přetečení na React workspacích; tady se měří na legacy
         pohledech, které dnes jediné existují. Laťka 2 px se nemění. */
      for (const cesta of ['prehled', 'zakazky', 'dokumenty']) {
        await page.evaluate(kam => Etalon.app.jdi(kam), cesta);
        await page.waitForFunction(kam => document.querySelector('[data-ui="vision-app-shell"]')?.getAttribute('data-route') === kam, cesta);
        for (const width of [320, 390, 768, 1024, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          await page.waitForTimeout(100);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          assert.ok(overflow <= 2, cesta + ' overflows at ' + width + 'px: ' + overflow);
        }
      }
      await page.setViewportSize({ width: 1400, height: 900 });

      /* ŽÁDNÁ BUSINESS DATA NA DISKU. Po všech mutacích smí pod klíčem
         zařízení zůstat jen čtveřice volb, žádný záznam z D.db. */
      const disk = await page.evaluate(k => ({
        raw: localStorage.getItem(k),
        zarizeni: JSON.parse(localStorage.getItem(k + '-zarizeni') || '{}'),
        keys: Object.keys(localStorage)
      }), key);
      assert.equal(disk.raw, null, 'business data never lands on disk under the data key');
      const povolene = ['liquid', 'plochy', 'skin', 'uvidel'];
      assert.ok(Object.keys(disk.zarizeni).length > 0, 'device preferences are saved');
      assert.ok(Object.keys(disk.zarizeni).every(k => povolene.includes(k)),
        'only the four allowed device keys survive on disk: ' + JSON.stringify(disk.zarizeni));
      assert.ok(disk.keys.every(k => k === key + '-zarizeni' || !k.startsWith(key)),
        'only the device preference key survives: ' + JSON.stringify(disk.keys));

      /* VALIDACE FÁZÍ a žádné page errors zůstávají beze změny. */
      const guard = await page.evaluate(() => {
        const D = Etalon.data;
        const id = D.novaZakazka({ nazev: 'Test phase guard' });
        const invalid = [NaN, Infinity, 0.5, '1'].map(n => D.posunFazi(id, n));
        const before = D.zakazka(id).faze;
        const valid = D.posunFazi(id, 1);
        const after = D.zakazka(id).faze;
        return { invalid, before, valid, after };
      });
      assert.deepEqual(guard.invalid, [null, null, null, null]);
      assert.equal(guard.before, 0);
      assert.equal(guard.after, 1);
      assert.equal(guard.valid, 'call');
      assert.deepEqual(errors, []);
      await context.close();
      console.log('OK: ' + colorScheme + ', Vision shell, live Today workflow, responsive navigation, contrast preferences, metadata and phase validation');
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
