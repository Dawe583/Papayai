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
  const drobne = await p.evaluate(() => {
    const out = [];
    const videt = el => {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    // Měří se aktivní obrazovka, React shell, plachta i hláška rámu.
    // Laťka 11 bodů platí pro každý viditelný text, ne jen pro DOM
    // původního pohledu.
    for (const el of document.querySelectorAll(
      '.view.on, .view.on *, #papayai-vision-shell-root, #papayai-vision-shell-root *, #plocha, #plocha *, .hlaska'
    )) {
      if (!videt(el)) continue;
      let text = '';
      for (const uzel of el.childNodes) if (uzel.nodeType === 3) text += uzel.nodeValue;
      if (!text.trim()) continue;
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < 11) out.push({ text: text.trim().slice(0, 30), size });
    }
    return out;
  });
  assert.equal(drobne.length, 0,
    kde + ': viditelný text pod 11 body, laťka Apple pro iOS. Naměřeno: ' + JSON.stringify(drobne));
  return drobne;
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

/* Kontrast měříme na popiscích Vision Sidenav, jehož průsvitný materiál
   sedí nad obsahem. Starý výběr prohledával celý dock; při 402x874 proto
   připsal skrytému textu pod dockem y=788..864 nulový počet glyfů.
   Laťka 4,5:1 i pixelové měření zůstávají beze změny. */
async function zmerTextNaSkle(p, kde) {
  // Sidenav má vlastní rolovací seznam. Měří se až po posunu textu do
  // viditelné části a po ustálení geometrie jeho skleněného panelu.
  await p.evaluate(() => new Promise(res => {
    const nosic = [...document.querySelectorAll('.papayai-vision-app [data-ui="vision-sidenav"] .MuiDrawer-paper *')].find(el => {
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
    for (const el of document.querySelectorAll('.papayai-vision-app [data-ui="vision-sidenav"] .MuiDrawer-paper *')) {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || parseFloat(s.opacity) === 0 ||
          s.webkitTextFillColor === 'transparent' || s.webkitTextFillColor === 'rgba(0, 0, 0, 0)') continue;
      let text = '';
      for (const uzel of el.childNodes) if (uzel.nodeType === 3) text += uzel.nodeValue;
      if (!text.trim() || !naSkle(el)) continue;
      const clip = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
      for (let parent = el.parentElement; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent), box = parent.getBoundingClientRect();
        if (style.overflowX !== 'visible') {
          clip.left = Math.max(clip.left, box.left + parent.clientLeft);
          clip.right = Math.min(clip.right, box.left + parent.clientLeft + parent.clientWidth);
        }
        if (style.overflowY !== 'visible') {
          clip.top = Math.max(clip.top, box.top + parent.clientTop);
          clip.bottom = Math.min(clip.bottom, box.top + parent.clientTop + parent.clientHeight);
        }
      }
      // Vision Collapse renders labels in a line-height:0 span. At 1400px
      // GitHub yielded zero glyphs there; use its ListItemText box if the
      // actual text range collapses.
      const details = el.closest('details:not([open])');
      if (el.closest('[hidden], [inert]') || (details && !el.closest('summary'))) continue;
      const textRects = [];
      for (const node of el.childNodes) {
        if (node.nodeType !== Node.TEXT_NODE || !node.nodeValue.trim()) continue;
        const range = document.createRange();
        range.selectNode(node);
        for (const rect of range.getClientRects()) {
          if (rect.right <= clip.left || rect.left >= clip.right ||
              rect.bottom <= clip.top || rect.top >= clip.bottom) continue;
          const x = Math.max(clip.left, Math.min(clip.right - 1, (rect.left + rect.right) / 2));
          const y = Math.max(clip.top, Math.min(clip.bottom - 1, (rect.top + rect.bottom) / 2));
          const hit = document.elementFromPoint(x, y);
          if (hit && (el.contains(hit) || hit.contains(el))) textRects.push(rect);
        }
      }
      let sampleRects = textRects.filter(rect => rect.width >= 2 && rect.height >= 2);
      if (!sampleRects.length) {
        const labelBox = el.closest('.MuiListItemText-root')?.getBoundingClientRect();
        if (labelBox && labelBox.width >= 2 && labelBox.height >= 2) sampleRects = [labelBox];
      }
      if (!sampleRects.length) continue;
      const x = Math.max(Math.ceil(clip.left), Math.floor(Math.min(...sampleRects.map(rect => rect.left))));
      const y = Math.max(Math.ceil(clip.top), Math.floor(Math.min(...sampleRects.map(rect => rect.top))));
      const b = Math.min(Math.floor(clip.right), Math.ceil(Math.max(...sampleRects.map(rect => rect.right))));
      const d = Math.min(Math.floor(clip.bottom), Math.ceil(Math.max(...sampleRects.map(rect => rect.bottom))));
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
    await skryv.evaluate(n => { n.sheet.disabled = true; });
    await pockejNaBarvu(p);
    const sTusi = dekodujPng(await p.screenshot({ clip: klip }));
    await skryv.evaluate(n => { n.sheet.disabled = false; });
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
        // Harmonika se teď jmenuje Appearance, ne Device: Liquid Glass je
        // vzhled plochy a 4. října 2026 se blok Settings rozdělil na
        // Appearance a Device (docs/apple-plans/09-patterns.md, řádek 718).
        // Brána hledala harmoniku podle popisku a po rozdělení otevřela tu
        // prázdnou, takže přepínač pod ní nebyl vidět. Otevíráme tu, kterou
        // opravdu chce, a aserce i latičky zůstávají stejné.
        await page.locator('.q-harmonika-hlava').filter({ hasText: 'Appearance' }).click();
        const darkNavbar = await page.locator('.view.on .dock .console-toolbar').evaluate(el => {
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
          background: 'rgb(3, 12, 29)',
          image: 'linear-gradient(123.64deg, rgba(255, 255, 255, 0) -22.38%, rgba(255, 255, 255, 0.04) 70.38%)',
          color: 'rgb(255, 255, 255)',
          height: '75px',
          radius: '20px',
          blur: 'blur(42px)'
        }, 'dark DashboardNavbar uses the pinned Vision surface');
        const media = await context.newCDPSession(page);
        for (const preference of [
          { name: 'prefers-reduced-transparency', value: 'reduce' },
          { name: 'prefers-contrast', value: 'more' }
        ]) {
          await media.send('Emulation.setEmulatedMedia', { features: [preference] });
          await page.waitForFunction(() => !document.querySelector('.view.on .screen')?.getAnimations({ subtree: true })
            .some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity), null, { timeout: 5000 });
          const accessibleGlass = await page.evaluate(() => {
            const surface = document.querySelector('.view.on .dock .console-toolbar');
            const style = getComputedStyle(surface);
            const settings = getComputedStyle(document.querySelector('.view.on #nast-vzhled'));
            const backup = getComputedStyle(document.querySelector('.view.on #nast-data'));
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
          assert.equal(accessibleGlass.settingsBackground, 'rgb(3, 12, 29)');
          assert.equal(accessibleGlass.settingsImage, 'none');
          assert.equal(accessibleGlass.backupBackground, 'rgb(3, 12, 29)');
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
        await page.waitForFunction(() => !document.querySelector('.view.on .screen')?.getAnimations({ subtree: true })
          .some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity), null, { timeout: 5000 });
        await media.detach();
        assert.notEqual(await page.evaluate(() => getComputedStyle(document.querySelector('.view.on .dock .console-toolbar')).backdropFilter), 'none');
      }
      await page.evaluate(() => {
        if (document.querySelector('.view.on')?.dataset.view !== 'nastaveni') {
          Etalon.app.jdi('nastaveni');
        }
      });
      await page.waitForFunction(() => document.querySelector('.view.on')?.dataset.view === 'nastaveni');
      const appearanceCard = page.locator('.view.on .s-nastaveni #nast-vzhled');
      if (!await appearanceCard.evaluate(el => el.classList.contains('ven'))) {
        await page.locator('#nast-vzhled > .q-harmonika-hlava').click();
      }
      const appearanceSurface = await appearanceCard.evaluate(el => {
        const style = getComputedStyle(el);
        return {
          background: style.backgroundColor,
          image: style.backgroundImage,
          color: style.color,
          radius: style.borderRadius
        };
      });
      assert.equal(appearanceSurface.background, 'rgb(3, 12, 29)');
      assert.match(appearanceSurface.image,
        /^linear-gradient\(127\.09deg, rgba\(6, 11, 40, 0\.94\) 19\.41%, rgba\(10, 14, 35, 0\.49\) 76\.65%\)$/);
      assert.equal(appearanceSurface.color, 'rgb(255, 255, 255)');
      assert.equal(appearanceSurface.radius, '20px');
      const dataCard = page.locator('.view.on .s-nastaveni #nast-data');
      if (!await dataCard.evaluate(el => el.classList.contains('ven'))) {
        await page.locator('#nast-data > .q-harmonika-hlava').click();
      }
      const dataSurface = await dataCard.evaluate(el => {
        const style = getComputedStyle(el);
        return {
          background: style.backgroundColor,
          image: style.backgroundImage,
          color: style.color,
          radius: style.borderRadius,
          empty: el.querySelector('[data-p="pocty"]')?.innerText || '',
          backupStatus: el.querySelector('[data-p="zalohaVeta"]')?.textContent || ''
        };
      });
      assert.equal(dataSurface.background, 'rgb(3, 12, 29)');
      assert.match(dataSurface.image,
        /^linear-gradient\(127\.09deg, rgba\(6, 11, 40, 0\.94\) 19\.41%, rgba\(10, 14, 35, 0\.49\) 76\.65%\)$/);
      assert.equal(dataSurface.color, 'rgb(255, 255, 255)');
      assert.equal(dataSurface.radius, '20px');
      assert.match(dataSurface.empty, /Nothing to back up yet/);
      assert.match(dataSurface.backupStatus, /The database holds your work/);
      const deviceCard = page.locator('.view.on .s-nastaveni #nast-pristroj');
      if (!await deviceCard.evaluate(el => el.classList.contains('ven'))) {
        await page.locator('#nast-pristroj > .q-harmonika-hlava').click();
      }
      const deviceSurface = await deviceCard.evaluate(el => {
        const style = getComputedStyle(el);
        return {
          background: style.backgroundColor,
          image: style.backgroundImage,
          color: style.color,
          radius: style.borderRadius,
          accountMenu: el.querySelector('[data-otevre="#nast-ucet-nabidka"]') !== null,
          identity: el.querySelector('[data-p="ucetMail"]')?.textContent || ''
        };
      });
      assert.equal(deviceSurface.background, 'rgb(3, 12, 29)');
      assert.match(deviceSurface.image,
        /^linear-gradient\(127\.09deg, rgba\(6, 11, 40, 0\.94\) 19\.41%, rgba\(10, 14, 35, 0\.49\) 76\.65%\)$/);
      assert.equal(deviceSurface.color, 'rgb(255, 255, 255)');
      assert.equal(deviceSurface.radius, '20px');
      assert.equal(deviceSurface.accountMenu, true);
      assert.match(deviceSurface.identity, /the account has no address|@/i);
      const connectionCard = page.locator('.view.on .s-nastaveni #nast-pripojeni');
      if (!await connectionCard.evaluate(el => el.classList.contains('ven'))) {
        await page.locator('#nast-pripojeni > .q-harmonika-hlava').click();
      }
      const connectionSurface = await connectionCard.evaluate(el => {
        const style = getComputedStyle(el);
        return {
          background: style.backgroundColor,
          image: style.backgroundImage,
          color: style.color,
          radius: style.borderRadius,
          status: el.querySelector('[data-p="ghPod"]')?.textContent || '',
          route: el.querySelector('[data-go="pripojeni"]') !== null
        };
      });
      assert.equal(connectionSurface.background, 'rgb(3, 12, 29)');
      assert.match(connectionSurface.image,
        /^linear-gradient\(127\.09deg, rgba\(6, 11, 40, 0\.94\) 19\.41%, rgba\(10, 14, 35, 0\.49\) 76\.65%\)$/);
      assert.equal(connectionSurface.color, 'rgb(255, 255, 255)');
      assert.equal(connectionSurface.radius, '20px');
      assert.equal(connectionSurface.status, 'not connected');
      assert.equal(connectionSurface.route, true);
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
        await page.waitForSelector('#start', { state: 'detached' });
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
        await page.waitForSelector('.view.on .console-layout');
        const wide = await page.evaluate(() => {
          const stage = document.querySelector('.view.on .stage');
          const layout = stage.querySelector('.console-layout');
          const main = layout.querySelector('.console-main');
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
        // Viz výše: Liquid Glass žil v harmonice Appearance.
        await page.locator('.q-harmonika-hlava').filter({ hasText: 'Appearance' }).click();
        await page.evaluate(() => {
          Etalon.data.nastav('liquid', false);
          Etalon.app.nastavRezimy();
        });
        const glassSwitch = page.locator('[data-akce="packa"][data-klic="liquid"]');
        assert.equal(await glassSwitch.getAttribute('aria-label'), 'Liquid Glass');
        /* Apple, toggles: "Use the switch toggle style only in a list row."
           Tato veta je meritelna, proto se meri: prepinac neni prepinac
           sama o sobe, ale ovladac na konci radku seznamu. Brana si proto
           necte Radek, ne tlacitko, a chce tri veci: radek existuje,
           nese viditelny popisek a prepinac v nem je opravdu koncovy.
           role="switch" bez radku je stylisticky beze zbytku, tedy
           presne ta veta, ktera by neplatila. */
        const prepinacVRadku = await page.evaluate(() => {
          const b = document.querySelector('.view.on [data-akce="packa"][data-klic="liquid"]');
          const radek = b && b.closest('.row, .q-polozka, [role="listitem"]');
          if (!b || !radek) return { radek: false };
          const popis = radek.querySelector('.k');
          const deti = [...radek.children].filter(x => x.getClientRects().length > 0);
          return {
            radek: true,
            vDialogu: !!b.closest('.q-dialog'),
            popis: popis ? popis.textContent.trim() : null,
            popisViditelny: !!popis && popis.getClientRects().length > 0,
            koncovy: deti.length > 0 && deti[deti.length - 1] === b
          };
        });
        assert.ok(prepinacVRadku.radek && !prepinacVRadku.vDialogu,
          'switch is a row control, not a free-standing button: '
          + JSON.stringify(prepinacVRadku));
        assert.ok(prepinacVRadku.popisViditelny && prepinacVRadku.koncovy,
          'switch sits at the trailing end of a list row that carries its label: '
          + JSON.stringify(prepinacVRadku));
        const dockBefore = await page.evaluate(() => {
          const surface = document.querySelector('.view.on .dock .console-toolbar');
          const style = getComputedStyle(surface);
          return { image: style.backgroundImage, color: style.backgroundColor, shadow: style.boxShadow };
        });
        await glassSwitch.click();
        await page.waitForFunction(() => document.body.classList.contains('liquid'));
        assert.equal(await glassSwitch.getAttribute('aria-checked'), 'true');
        const glass = await page.evaluate(() => {
          const surface = document.querySelector('.view.on .dock .console-toolbar');
          const css = getComputedStyle(document.body);
          const material = document.createElement('div');
          material.style.backgroundColor = css.getPropertyValue('--lg-regular');
          document.body.append(material);
          const fill = getComputedStyle(material).backgroundColor;
          material.remove();
          return {
            filter: getComputedStyle(surface).backdropFilter,
            fill,
            surfaceFill: getComputedStyle(surface).backgroundColor,
            surfaceImage: getComputedStyle(surface).backgroundImage,
            surfaceShadow: getComputedStyle(surface).boxShadow
          };
        });
        assert.equal(glass.filter, 'blur(42px)');
        assert.equal(glass.surfaceFill, 'rgb(3, 12, 29)');
        assert.match(glass.surfaceImage, /^linear-gradient\(123\.64deg,/);
        assert.notEqual(glass.surfaceShadow, dockBefore.shadow);
        jePolopruhledne(glass.fill, 'sklo ve Dni: výplň');
        await glassSwitch.click();
        await page.waitForFunction(() => !document.body.classList.contains('liquid'));
        assert.equal(await glassSwitch.getAttribute('aria-checked'), 'false');
        assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.view.on .dock .console-toolbar')).backdropFilter), 'none');
        await page.waitForFunction(before => {
          const style = getComputedStyle(document.querySelector('.view.on .dock .console-toolbar'));
          return style.backgroundImage === before.image && style.backgroundColor === before.color && style.boxShadow === before.shadow;
        }, dockBefore);
        await page.setViewportSize({ width: 402, height: 874 });
      }
      await page.setViewportSize({ width: 1400, height: 900 });
      const todayConsoleErrors = [];
      const captureTodayErrors = message => {
        if (message.type() === 'error') todayConsoleErrors.push(message.text());
      };
      page.on('console', captureTodayErrors);
      await page.evaluate(() => Etalon.app.jdi('prehled'));
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="today-workspace"]');
      await page.waitForTimeout(50);
      page.off('console', captureTodayErrors);
      assert.deepEqual(todayConsoleErrors, [],
        'Today opens without legacy-renderer console errors');
      await page.waitForSelector('[data-ui="vision-app-shell"]');
      await page.waitForFunction(() => window.scrollY === 0);
      await page.waitForFunction(() => {
        const paper = document.querySelector('[data-ui="vision-sidenav"] .MuiDrawer-paper');
        return paper && getComputedStyle(paper).backdropFilter === 'blur(120px)';
      });
      const shellState = await page.evaluate(() => {
        const paper = document.querySelector('[data-ui="vision-sidenav"] .MuiDrawer-paper');
        const nav = document.querySelector('[data-ui="vision-sidenav"]');
        const active = nav.querySelector('[data-route="prehled"]');
        const icon = active.querySelector('.MuiListItemIcon-root');
        const layout = document.querySelector('[data-ui="vision-dashboard-layout"]');
        return {
          root: document.documentElement.classList.contains('papayai-vision-active'),
          width: paper.getBoundingClientRect().width,
          left: paper.getBoundingClientRect().left,
          layoutLeft: layout.getBoundingClientRect().left,
          blur: getComputedStyle(paper).backdropFilter,
          background: getComputedStyle(paper).backgroundImage,
          current: active.getAttribute('aria-current'),
          activeIcon: getComputedStyle(icon).backgroundColor,
          routeCount: nav.querySelectorAll('.papayai-nav-link').length,
          legacyDisplay: getComputedStyle(document.querySelector('.view.on')).display,
          overflow: document.documentElement.scrollWidth - innerWidth
        };
      });
      assert.equal(shellState.root, true);
      assert.equal(shellState.width, 250);
      assert.equal(shellState.left, 16);
      assert.equal(shellState.layoutLeft, 274);
      assert.equal(shellState.blur, 'blur(120px)');
      assert.match(shellState.background,
        /linear-gradient\(127\.09deg, rgba\(6, 11, 40, 0\.94\) 19\.41%, rgba\(10, 14, 35, 0\.49\) 76\.65%\)/);
      assert.equal(shellState.current, 'page');
      assert.equal(shellState.activeIcon, 'rgb(0, 117, 255)');
      assert.ok(shellState.routeCount >= 20, JSON.stringify(shellState));
      assert.equal(shellState.legacyDisplay, 'none');
      assert.ok(shellState.overflow <= 2, JSON.stringify(shellState));
      const todayRoot = page.locator('[data-ui="vision-app-shell"] [data-ui="today-workspace"]');
      assert.equal(await todayRoot.count(), 1, 'Today mounts its purpose-built workspace');
      await page.evaluate(() => {
        const D = Etalon.data;
        const day = offset => {
          const date = D.dnes();
          return D.den(new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset));
        };
        D.zmen(db => {
          db.sliby.unshift(
            { id: 'today-promise-overdue-contract', text: 'text', termin: day(-1), splneno: false },
            { id: 'today-promise-upcoming-contract', text: 'text', termin: day(2), splneno: false }
          );
          db.zapisy.unshift({
            id: 'today-capture-contract',
            text: 'text',
            prepis: 'prepis',
            cas: new Date().toISOString(),
            zarazeno: false,
            zdroj: 'text'
          });
        });
      });
      await page.waitForSelector('[data-today-event-id="today-promise-overdue-contract"]');
      await page.waitForSelector('[data-today-event-id="today-promise-upcoming-contract"]');
      await page.waitForSelector('[data-today-capture-id="today-capture-contract"]');
      const todayOrder = await todayRoot.locator('[data-today-event-id]').evaluateAll(rows =>
        rows.map(row => row.dataset.todayEventId));
      assert.ok(
        todayOrder.indexOf('today-promise-overdue-contract') < todayOrder.indexOf('today-promise-upcoming-contract'),
        'overdue promises precede future deadlines'
      );
      assert.ok(
        await todayRoot.locator('[data-today-capture-id="today-capture-contract"]').getByText('prepis').count(),
        'unprocessed captures remain visible until filed'
      );
      await todayRoot.locator('[data-today-complete-promise="today-promise-overdue-contract"]').click();
      await page.waitForFunction(() =>
        Etalon.data.db.sliby.find(item => item.id === 'today-promise-overdue-contract')?.splneno === true);
      await page.waitForFunction(() =>
        !document.querySelector('[data-today-event-id="today-promise-overdue-contract"]'));
      assert.equal(
        await page.evaluate(() =>
          Etalon.data.db.sliby.find(item => item.id === 'today-promise-overdue-contract').splneno),
        true,
        'completing a promise writes through the existing data contract'
      );
      await todayRoot.locator('[data-today-open-inbox]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'hromadka');
      await page.evaluate(() => Etalon.app.jdi('prehled'));
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="today-workspace"]');
      await page.evaluate(() => Etalon.app.jdi("vyhled"));
      await page.waitForSelector('[data-ui="vision-app-shell"][data-route="vyhled"] [data-ui="runway-workspace"]');
      const initialRunway = page.locator('[data-ui="runway-workspace"]');
      assert.equal(await initialRunway.locator("[data-runway-month]").count(), 12);
      assert.equal(await initialRunway.getByText("Set opening balance", { exact: true }).count(), 1);
      assert.equal(await initialRunway.getByText("No opening balance is recorded.", { exact: false }).count(), 1);
      assert.equal(await initialRunway.locator('[data-runway-month="0"]').getAttribute("data-runway-closing"), "");
      await page.evaluate(() => Etalon.app.jdi("prehled"));
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="today-workspace"]');
      const cashFixture = await page.evaluate(() => {
        const D = window.Etalon.data;
        const today = D.den(D.dnes());
        const CASTKA = 10000;
        D.nastav("zustatek", CASTKA);
        const clientId = D.novyKlient({ jmeno: "jmeno" });
        const invoice = D.rucnaFaktura({
          klient: clientId,
          castka: CASTKA,
          nazev: "nazev",
          splatnost: today
        }, "");
        const expenseId = D.novyNaklad({
          castka: CASTKA,
          popis: "popis",
          druh: "Other",
          datum: today
        });
        return { invoiceId: invoice.id, expenseId, clientId };
      });
      await page.evaluate(() => Etalon.app.jdi("kasa"));
      await page.waitForSelector('[data-ui="vision-app-shell"][data-route="kasa"] [data-ui="cash-workspace"]');
      const cashRoot = page.locator('[data-ui="cash-workspace"]');
      assert.equal(await cashRoot.locator('[data-cash-payment="' + cashFixture.invoiceId + '"]').count(), 1);
      assert.equal(await cashRoot.locator('[data-cash-expense="' + cashFixture.expenseId + '"]').count(), 1);
      assert.equal(await cashRoot.getByText("Actual cash", { exact: true }).count(), 1);
      assert.equal(await cashRoot.getByText("Runway forecast", { exact: true }).count(), 0,
        "Cash does not repeat the forward forecast");
      await cashRoot.locator('[data-cash-mark-paid="' + cashFixture.invoiceId + '"]').click();
      await page.waitForFunction(id =>
        !!Etalon.data.db.platby.find(payment => payment.id === id)?.zaplaceno,
      cashFixture.invoiceId);
      assert.equal(
        await page.evaluate(id => Etalon.data.db.platby.find(payment => payment.id === id).zaplaceno,
          cashFixture.invoiceId),
        await page.evaluate(() => Etalon.data.den(Etalon.data.dnes())),
        "marking paid uses the existing payment write contract"
      );
      const runwayFixture = await page.evaluate(() => {
        const CASTKA = 10000;
        const D = window.Etalon.data;
        D.nastav("zustatek", CASTKA);
        D.novyNaklad({
          castka: CASTKA,
          popis: "popis",
          druh: "Tools",
          datum: D.den(D.dnes()),
          mesicne: true
        });
        const model = D.vyhled();
        return {
          opening: Number(D.db.nastaveni.zustatek),
          monthCount: model.mesice.length,
          first: {
            inflow: model.mesice[0].prijem,
            outflow: model.mesice[0].odtok,
            closing: model.mesice[0].zustatek
          }
        };
      });
      await page.evaluate(() => Etalon.app.jdi("vyhled"));
      await page.waitForSelector('[data-ui="vision-app-shell"][data-route="vyhled"] [data-ui="runway-workspace"]');
      const runwayRoot = page.locator('[data-ui="runway-workspace"]');
      assert.equal(runwayFixture.monthCount, 12, "Runway uses the complete forecast horizon");
      assert.equal(await runwayRoot.locator("[data-runway-month]").count(), runwayFixture.monthCount);
      assert.equal(Number(await runwayRoot.getAttribute("data-runway-opening-balance")), runwayFixture.opening);
      const firstForecast = runwayRoot.locator('[data-runway-month="0"]');
      assert.equal(Number(await firstForecast.getAttribute("data-runway-inflow")), runwayFixture.first.inflow);
      assert.equal(Number(await firstForecast.getAttribute("data-runway-outflow")), runwayFixture.first.outflow);
      assert.equal(Number(await firstForecast.getAttribute("data-runway-closing")), runwayFixture.first.closing);
      assert.equal(await runwayRoot.getByText("Actual cash", { exact: true }).count(), 0,
        "Runway shows forecast balances rather than Cash's actual ledger");
      await runwayRoot.locator("[data-runway-balance-input]").fill("10000");
      await runwayRoot.locator("[data-runway-update-balance]").click();
      await page.waitForFunction(() => Number(Etalon.data.db.nastaveni.zustatek) === 10000);
      await page.waitForFunction(() =>
        Number(document.querySelector('[data-ui="runway-workspace"]')
          ?.getAttribute("data-runway-opening-balance")) === 10000);

      const cashflowFixture = await page.evaluate(clientId => {
        const D = window.Etalon.data;
        const CASTKA = 10000;
        const today = D.dnes();
        const due = D.den(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 10));
        const payment = D.rucnaFaktura({
          klient: clientId,
          castka: CASTKA,
          nazev: "nazev",
          splatnost: due
        }, "");
        return payment.id;
      }, cashFixture.clientId);
      await page.evaluate(() => Etalon.app.jdi("cashflow"));
      await page.waitForSelector('[data-ui="vision-app-shell"][data-route="cashflow"] [data-ui="cashflow-workspace"]');
      const cashflowRoot = page.locator('[data-ui="cashflow-workspace"]');
      assert.equal(Number(await cashflowRoot.getAttribute("data-cashflow-advance-total")), 0,
        "unlinked manual invoices are not counted as project advances");
      assert.equal(await cashflowRoot.locator('[data-cashflow-overdue-id="' + cashflowFixture + '"]').count(), 1);
      await cashflowRoot.locator('[data-cashflow-advance-reminder="' + cashflowFixture + '"]').click();
      await page.waitForFunction(id =>
        window.Etalon.data.db.platby.find(payment => payment.id === id)?.upominka === 1,
      cashflowFixture);
      await cashflowRoot.locator("[data-cashflow-add-subscription]").click();
      await page.locator("[data-cashflow-subscription-name]").fill("nazev");
      await page.locator("[data-cashflow-subscription-amount]").fill("10000");
      await page.locator("[data-cashflow-save-subscription]").click();
      await page.waitForFunction(() =>
        window.Etalon.data.db.predplatne.some(item =>
          item.nazev === "nazev" && item.castka === 10000));
      const subscriptionId = await page.evaluate(() =>
        window.Etalon.data.db.predplatne.find(item =>
          item.nazev === "nazev").id);
      await cashflowRoot.locator('[data-cashflow-pay-subscription="' + subscriptionId + '"]').click();
      await page.waitForFunction(id =>
        window.Etalon.data.db.predplatne.find(item => item.id === id)?.dalsi !==
          window.Etalon.data.den(window.Etalon.data.dnes()),
      subscriptionId);
      const vatBefore = await page.evaluate(() => !!window.Etalon.data.db.nastaveni.dphPlatce);
      await cashflowRoot.locator("[data-cashflow-vat-toggle]").click();
      await page.waitForFunction(value =>
        !!window.Etalon.data.db.nastaveni.dphPlatce !== value,
      vatBefore);
      assert.equal(await cashflowRoot.getByText("Runway forecast", { exact: true }).count(), 0,
        "Cashflow keeps recurring commitments separate from Runway forecast");
      const peopleFixture = await page.evaluate(() => ({
        leadId: Etalon.data.novyKlient({ jmeno: "jmeno", stav: "lead" })
      }));
      const peopleClientName = "jmeno";
      await page.evaluate(() => Etalon.app.jdi("klienti"));
      await page.waitForSelector('[data-ui="vision-app-shell"][data-route="klienti"] [data-ui="people-workspace"]');
      const peopleRoot = page.locator('[data-ui="people-workspace"]');
      assert.equal(await peopleRoot.locator("[data-people-client-id]").count(),
        await page.evaluate(() => Etalon.data.db.klienti.length));
      await peopleRoot.locator('[data-people-filter="lead"]').click();
      assert.equal(await peopleRoot.locator("[data-people-client-id]").count(),
        await page.evaluate(() => Etalon.data.db.klienti.filter(client => client.stav === "lead").length));
      await peopleRoot.locator('[data-people-filter="all"]').click();
      await peopleRoot.locator("[data-people-add-client]").first().click();
      await page.locator("[data-people-create-name]").fill(peopleClientName);
      const beforeDuplicate = await page.evaluate(() => Etalon.data.db.klienti.length);
      await page.locator("[data-people-save-client]").click();
      await page.getByText(/possible matching record/).waitFor();
      assert.equal(await page.evaluate(() => Etalon.data.db.klienti.length), beforeDuplicate,
        "possible duplicates require a second explicit confirmation");
      await page.getByRole("button", { name: "Create separate client" }).click();
      await page.waitForFunction(count => Etalon.data.db.klienti.length === count + 1, beforeDuplicate);
      const peopleClientId = await page.evaluate(name =>
        Etalon.data.db.klienti.findLast(client => client.jmeno === name).id,
      peopleClientName);
      await page.waitForSelector('[data-people-selected-id="' + peopleClientId + '"]');
      await peopleRoot.locator("[data-people-add-contact]").click();
      await page.locator('[role="dialog"]').getByLabel("Name").fill("jmeno");
      await page.locator('[role="dialog"]').getByRole("button", { name: "Save contact" }).click();
      await page.waitForFunction(id =>
        Etalon.data.db.kontakty.some(contact => contact.klient === id && contact.jmeno === "jmeno"),
      peopleClientId);
      const todayForPeople = await page.evaluate(() => Etalon.data.den(Etalon.data.dnes()));
      await peopleRoot.locator("[data-people-activity-text]").fill("text");
      await peopleRoot.locator("[data-people-next-step]").fill("dalsiKrok");
      await peopleRoot.locator("[data-people-followup-date]").fill(todayForPeople);
      await peopleRoot.locator("[data-people-save-activity]").click();
      await page.waitForFunction(id =>
        Etalon.data.db.aktivity.some(activity =>
          activity.klient === id && activity.text === "text" && activity.dalsiKrok === "dalsiKrok"),
      peopleClientId);
      await page.waitForSelector('[data-people-attention]');
      assert.ok(await peopleRoot.locator('[data-people-history="aktivita"]').count() > 0,
        "logged activities appear in the same canonical client history");
      const leadRow = peopleRoot.locator('[data-people-client-id="' + peopleFixture.leadId + '"]');
      await peopleRoot.locator('[data-people-filter="lead"]').click();
      await leadRow.click();
      await peopleRoot.locator('[data-people-convert="klient"]').click();
      await page.locator('[role="dialog"]').getByLabel("Reason").fill("duvod");
      await page.locator('[role="dialog"]').getByRole("button", { name: "Save status" }).click();
      await page.waitForFunction(id =>
        Etalon.data.db.klienti.find(client => client.id === id)?.stav === "klient",
      peopleFixture.leadId);
      assert.equal(await peopleRoot.locator("[data-people-status]").innerText(), "Client");
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        const peopleOverflow = await peopleRoot.evaluate(root => ({
          page: document.documentElement.scrollWidth - innerWidth,
          workspace: root.scrollWidth - root.clientWidth
        }));
        assert.ok(peopleOverflow.page <= 2 && peopleOverflow.workspace <= 2,
          `People overflows at ${width}px: ${JSON.stringify(peopleOverflow)}`);
      }
      const proposalBackup = await page.evaluate(() => ({
        clients: structuredClone(Etalon.data.db.klienti),
        jobs: structuredClone(Etalon.data.db.zakazky),
        proposals: structuredClone(Etalon.data.db.nabidky)
      }));
      try {
        const conversion = await page.evaluate(() => {
          const D = Etalon.data;
          const CRM = Etalon.crm;
          const jobsBefore = D.db.zakazky.length;
          const clientId = D.novyKlient({ jmeno: "jmeno" });
          const acceptedId = CRM.nabidkaZeSablony(clientId, "web", 10000);
          D.zmen(database => {
            const proposal = database.nabidky.find(item => item.id === acceptedId);
            proposal.stav = "odeslaná";
            proposal.odeslano = D.den(D.dnes());
          });
          CRM.ukonciNabidku(acceptedId, true, "");
          const draftId = CRM.nabidkaZeSablony(clientId, "web", 10000);
          const draftResult = D.novaZakazka({
            klient: clientId, nazev: "nazev", cena: 10000, nabidkaId: draftId
          });
          const mismatchedClient = D.novaZakazka({
            klient: "missing-client", nazev: "nazev", cena: 10000, nabidkaId: acceptedId
          });
          const input = {
            klient: clientId, nazev: "nazev", cena: 10000, nabidkaId: acceptedId
          };
          const jobId = D.novaZakazka(input);
          const proposal = D.db.nabidky.find(item => item.id === acceptedId);
          const jobsAfterFirstConversion = D.db.zakazky.length;
          const linkedJobId = proposal.zakazka;
          const repeatedJobId = D.novaZakazka(input);
          const jobsAfterRetry = D.db.zakazky.length;
          D.zmen(database => {
            database.nabidky.find(item => item.id === acceptedId).zakazka = null;
          });
          const retryAfterLostLink = D.novaZakazka(input);
          return {
            jobsBefore,
            jobsAfterFirstConversion,
            jobsAfterRetry,
            jobsAfterLostLinkRetry: D.db.zakazky.length,
            draftResult,
            mismatchedClient,
            jobId,
            linkedJobId,
            proposalClientId: proposal.klient,
            linkedClientId: D.db.zakazky.find(item => item.id === linkedJobId)?.klient,
            repeatedJobId,
            retryAfterLostLink
          };
        });
        assert.equal(conversion.draftResult, null, "a draft proposal cannot create a job");
        assert.equal(conversion.mismatchedClient, null, "conversion cannot change the proposal client");
        assert.ok(conversion.jobId, "an accepted proposal creates a job");
        assert.equal(conversion.linkedJobId, conversion.jobId, "the proposal records its one created job");
        assert.equal(conversion.linkedClientId, conversion.proposalClientId,
          "the created job preserves the proposal client");
        assert.equal(conversion.jobsAfterFirstConversion, conversion.jobsBefore + 1);
        assert.equal(conversion.repeatedJobId, conversion.jobId, "retry returns the existing linked job");
        assert.equal(conversion.jobsAfterRetry, conversion.jobsAfterFirstConversion,
          "repeating conversion does not create a duplicate");
        assert.equal(conversion.retryAfterLostLink, conversion.jobId,
          "retry recovers the same job if its proposal link was not acknowledged");
        assert.equal(conversion.jobsAfterLostLinkRetry, conversion.jobsAfterFirstConversion,
          "recovering the proposal link does not add a second job");
      } finally {
        await page.evaluate(backup => {
          Etalon.data.zmen(database => {
            database.klienti = backup.clients;
            database.zakazky = backup.jobs;
            database.nabidky = backup.proposals;
          });
        }, proposalBackup);
      }
      const captureFixture = await page.evaluate(() => ({
        jobs: structuredClone(Etalon.data.db.zakazky),
        notes: structuredClone(Etalon.data.db.zapisy),
        jobId: Etalon.data.novaZakazka({ nazev: "nazev", cena: 10000 })
      }));
      let speechWasInstalled = false;

      try {
        await page.evaluate(() => Etalon.app.jdi("zapis"));
        await page.waitForSelector('[data-ui="capture-workspace"][data-capture-route="zapis"]');
        const captureRoot = page.locator('[data-ui="capture-workspace"]');
        const saveCapture = async text => {
          const before = await page.evaluate(() => Etalon.data.db.zapisy.map(note => note.id));
          await captureRoot.locator("[data-capture-draft]").fill(text);
          assert.equal(await captureRoot.locator("[data-capture-saved]").count(), 0,
            "editing the next note clears the previous save prompt");
          await captureRoot.locator("[data-capture-save]").click();
          await page.waitForFunction(({ ids, text }) =>
            Etalon.data.db.zapisy.some(note => !ids.includes(note.id) && note.prepis === text),
          { ids: before, text });
          return page.evaluate(({ ids, text }) =>
            Etalon.data.db.zapisy.find(note => !ids.includes(note.id) && note.prepis === text).id,
          { ids: before, text });
        };
        const firstSuggestedId = await saveCapture("nazev");
        assert.equal(await page.evaluate(id =>
          Etalon.data.db.zapisy.find(note => note.id === id)?.navrh,
        firstSuggestedId), captureFixture.jobId, "capture preserves the data layer's job suggestion");

        speechWasInstalled = await page.evaluate(() => {
          window.__papayaiSpeechBefore = window.SpeechRecognition;
          window.__papayaiHadSpeechBefore = Object.prototype.hasOwnProperty.call(window, "SpeechRecognition");
          window.SpeechRecognition = function () {
            this.start = () => { throw new Error("microphone permission denied"); };
          };
          return true;
        });
        await captureRoot.locator("[data-capture-voice]").click();
        await captureRoot.locator(".capture-compose-panel [role=status]")
          .filter({ hasText: "Microphone access did not start" }).waitFor();
        await page.evaluate(() => {
          if (window.__papayaiHadSpeechBefore) {
            window.SpeechRecognition = window.__papayaiSpeechBefore;
          } else {
            delete window.SpeechRecognition;
          }
          delete window.__papayaiSpeechBefore;
          delete window.__papayaiHadSpeechBefore;
        });
        speechWasInstalled = false;
        const leftInInboxId = await saveCapture("prepis");
        const secondSuggestedId = await saveCapture("nazev");
        const linkedIndividuallyId = await saveCapture("text");
        await page.evaluate(() => Etalon.app.jdi("hromadka"));
        await page.waitForSelector("[data-capture-inbox]");
        const inboxRoot = page.locator("[data-capture-inbox]");
        for (const id of [firstSuggestedId, secondSuggestedId]) {
          await inboxRoot.locator(`[data-capture-note="${id}"] input[type="checkbox"]`).check();
        }
        await inboxRoot.locator("[data-capture-file-selected]").click();
        await page.waitForFunction(({ ids, jobId }) =>
          ids.every(id => {
            const note = Etalon.data.db.zapisy.find(item => item.id === id);
            return note?.zarazeno && note.vazba === jobId;
          }),
        { ids: [firstSuggestedId, secondSuggestedId], jobId: captureFixture.jobId });
        assert.equal(await page.evaluate(id =>
          Etalon.data.db.zapisy.find(note => note.id === id)?.zarazeno,
        leftInInboxId), false, "bulk filing leaves every unselected note in Inbox");
        assert.equal(await page.evaluate(id =>
          Etalon.data.db.zapisy.find(note => note.id === id)?.zarazeno,
        linkedIndividuallyId), false, "bulk filing does not consume the rest of Inbox");

        await inboxRoot.locator(`[data-capture-review="${leftInInboxId}"]`).click();
        await inboxRoot.locator(`[data-capture-keep-note="${leftInInboxId}"]`).click();
        await inboxRoot.getByRole("status").filter({ hasText: "Note remains in Inbox." }).waitFor();
        assert.equal(await page.evaluate(id =>
          Etalon.data.db.zapisy.find(note => note.id === id)?.zarazeno,
        leftInInboxId), false);

        await inboxRoot.locator(`[data-capture-review="${linkedIndividuallyId}"]`).click();
        const jobPicker = inboxRoot.getByRole("combobox", { name: "Link to a job" });
        await jobPicker.fill("nazev");
        await page.getByRole("option", { name: /nazev/ }).click();
        await inboxRoot.locator(`[data-capture-file-note="${linkedIndividuallyId}"]`).click();
        await page.waitForFunction(({ id, jobId }) => {
          const note = Etalon.data.db.zapisy.find(item => item.id === id);
          return note?.zarazeno && note.vazba === jobId;
        }, { id: linkedIndividuallyId, jobId: captureFixture.jobId });

        await inboxRoot.locator(`[data-capture-review="${leftInInboxId}"]`).click();
        await inboxRoot.locator(`[data-capture-delete-note="${leftInInboxId}"]`).click();
        const deleteDialog = page.getByRole("dialog");
        await deleteDialog.getByRole("button", { name: "Delete permanently" }).click();
        await page.waitForFunction(id =>
          !Etalon.data.db.zapisy.some(note => note.id === id), leftInInboxId);

        await page.evaluate(() => Etalon.app.jdi("knihovna"));
        await page.waitForSelector('[data-capture-route="knihovna"]');
        const libraryRoot = page.locator("[data-capture-library]");
        for (const id of [firstSuggestedId, secondSuggestedId, linkedIndividuallyId]) {
          assert.equal(await libraryRoot.locator(`[data-capture-filed-note="${id}"]`).count(), 1,
            "Library lists the exact filed note " + id);
        }
        await libraryRoot.locator(`[data-capture-open-job="${captureFixture.jobId}"]`).first().click();
        await page.waitForSelector('[data-ui="vision-app-shell"][data-route="zakazka"]');
        assert.equal(await page.evaluate(() => Etalon.app.aktualni), "zakazka");

        await page.evaluate(() => Etalon.app.jdi("hledani"));
        await page.waitForSelector("[data-capture-search]");
        const searchRoot = page.locator("[data-capture-search]");
        const searchInput = searchRoot.locator("[data-capture-search-input]");
        await searchInput.evaluate(input =>
          input.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true })));
        await searchInput.fill("nazev");
        assert.equal(await searchRoot.locator("#capture-search-status").innerText(),
          "Composing search terms.");
        assert.equal(await searchRoot.locator("[data-capture-search-results]").count(), 0,
          "IME composition does not commit an incomplete query");
        await searchInput.evaluate(input =>
          input.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: input.value })));
        await searchRoot.locator("[data-capture-search-results]").waitFor();
        await searchInput.fill("notfound");
        await searchRoot.getByText(/No matches for/).waitFor();
        await searchInput.press("Escape");
        await page.waitForFunction(() => {
          const input = document.querySelector("[data-capture-search-input]");
          return input?.value === "" && document.activeElement === input;
        });
        for (const route of ["zapis", "hromadka", "hledani", "knihovna"]) {
          await page.evaluate(destination => Etalon.app.jdi(destination), route);
          await page.waitForFunction(destination =>
            document.querySelector(`[data-capture-route="${destination}"]`), route);
          const root = page.locator("[data-ui='capture-workspace']");
          for (const width of [320, 390, 768, 1024, 1440]) {
            await page.setViewportSize({ width, height: 900 });
            const overflow = await root.evaluate(element => {
              const bounds = element.getBoundingClientRect();
              const offenders = [...element.querySelectorAll("*")]
                .filter(node => {
                  const box = node.getBoundingClientRect();
                  return box.right > bounds.right + 2 || box.left < bounds.left - 2 ||
                    node.scrollWidth > node.clientWidth + 2;
                })
                .slice(0, 12)
                .map(node => {
                  const box = node.getBoundingClientRect();
                  return {
                    tag: node.tagName,
                    className: typeof node.className === "string" ? node.className : "",
                    left: Math.round(box.left),
                    right: Math.round(box.right),
                    width: Math.round(box.width),
                    scrollWidth: node.scrollWidth,
                    clientWidth: node.clientWidth
                  };
                });
              return {
                page: document.documentElement.scrollWidth - innerWidth,
                workspace: element.scrollWidth - element.clientWidth,
                offenders
              };
            });
            assert.ok(overflow.page <= 2 && overflow.workspace <= 2,
              `Capture route ${route} overflows at ${width}px: ${JSON.stringify(overflow)}`);
          }
        }
        await page.setViewportSize({ width: 1400, height: 900 });
      } finally {
        if (speechWasInstalled) {
          await page.evaluate(() => {
            if (window.__papayaiHadSpeechBefore) {
              window.SpeechRecognition = window.__papayaiSpeechBefore;
            } else {
              delete window.SpeechRecognition;
            }
            delete window.__papayaiSpeechBefore;
            delete window.__papayaiHadSpeechBefore;
          });
        }
        await page.evaluate(({ jobs, notes }) => {
          Etalon.data.zmen(database => {
            database.zakazky = jobs;
            database.zapisy = notes;
          });
          Etalon.app.jdi("prehled");
        }, { jobs: captureFixture.jobs, notes: captureFixture.notes });
      }
      await page.waitForSelector('[data-ui="vision-app-shell"][data-route="prehled"]');
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="today-workspace"]');
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.evaluate(() => Etalon.app.jdi("prehled"));
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="today-workspace"]');
      await page.evaluate(() => Etalon.app.jdi('ridic'));
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="driver-overview"]');
      const driverRoot = page.locator('[data-ui="vision-app-shell"] [data-ui="driver-overview"]');
      assert.equal(await driverRoot.count(), 1, 'Driver route mounts the React workspace');
      assert.equal(await driverRoot.locator('[data-driver-kpi]').count(), 6);
      assert.equal(await driverRoot.locator('[data-driver-alerts]').count(), 1);
      assert.equal(await driverRoot.locator('[data-driver-report]').count(), 1);
      assert.equal(await page.locator('.view.on .s-ridic .kpi').count(), 0,
        'Driver route no longer renders legacy KPI markup');
      const driverSurface = await driverRoot.evaluate(el => {
        const card = getComputedStyle(el.querySelector('[data-driver-kpi="runway"]'));
        const title = getComputedStyle(document.querySelector('[data-ui="vision-navbar-heading"]'));
        return {
          background: getComputedStyle(document.querySelector('.papayai-vision-app')).backgroundColor,
          titleColor: title.color,
          cardGradient: card.backgroundImage,
          cardRadius: card.borderRadius
        };
      });
      assert.equal(driverSurface.background, 'rgb(3, 12, 29)');
      assert.equal(driverSurface.titleColor, 'rgb(255, 255, 255)');
      assert.match(driverSurface.cardGradient,
        /^linear-gradient\(127\.09deg, rgba\(6, 11, 40, 0\.94\) 19\.41%, rgba\(10, 14, 35, 0\.49\) 76\.65%\)$/);
      assert.equal(driverSurface.cardRadius, '20px');
      await page.waitForFunction(() =>
        document.querySelector('[data-ui="vision-navbar-title"]')?.textContent.includes('Weekly review'));
      const driverMetrics = await page.evaluate(() => {
        const k = window.Etalon.ridic.kpi();
        const D = window.Etalon.data;
        return {
          runway: k.runway == null ? 'unknown' : String(k.runway),
          cash: D.cislo(k.cashMesic || 0) + ' Kč',
          overdue: D.cislo(k.overdue || 0) + ' Kč',
          pipeline: D.cislo(k.pipelineVazena || 0) + ' Kč',
          tasks: String(k.ukolyDnes),
          contracts: String(k.smlouvyKonci)
        };
      });
      const visibleDriverMetrics = await driverRoot.evaluate(el => Object.fromEntries(
        [...el.querySelectorAll('[data-driver-kpi]')].map(card => [
          card.dataset.driverKpi,
          card.querySelector('[data-driver-value]')?.textContent.trim() || ''
        ])
      ));
      assert.deepEqual(visibleDriverMetrics, driverMetrics,
        'Driver dashboard shows live values from the existing Papayai data model');
      await page.waitForFunction(() =>
        document.querySelector('[data-ui="vision-navbar-title"]')?.textContent.includes('Weekly review'));
      assert.match(await page.locator('[data-ui="vision-navbar-title"]').innerText(), /Weekly Review/i);
      assert.equal(await driverRoot.locator('h1').count(), 0);
      const driverReport = await driverRoot.locator('[data-driver-report] pre').innerText();
      const emailReport = driverRoot.locator('[data-driver-email]');
      assert.equal(await emailReport.count(), 1);
      assert.equal(await emailReport.getAttribute('href'), 'mailto:?subject=Papayai%20weekly%20report&body=' + encodeURIComponent(driverReport));
      assert.equal(await driverRoot.getByRole('button', { name: 'Copy text' }).count(), 1);
      await page.evaluate(() => Etalon.app.jdi('dokumenty'));
      await page.evaluate(() => Etalon.app.jdi('dokumenty'));
      const documentCard = await page.locator('.view.on .s-dokumenty .neu-card-well').evaluate(el => {
        const style = getComputedStyle(el);
        return { background: style.backgroundColor, image: style.backgroundImage, radius: style.borderRadius, copy: el.innerText };
      });
      assert.equal(documentCard.background, 'rgb(15, 21, 53)');
      assert.match(documentCard.image,
        /^linear-gradient\(127\.09deg, rgba\(6, 11, 40, 0\.94\) 19\.41%, rgba\(10, 14, 35, 0\.49\) 76\.65%\)$/);
      assert.equal(documentCard.radius, '20px');
      assert.match(documentCard.copy, /Checklist lives on each job/);
      const documentMedia = await context.newCDPSession(page);
      await documentMedia.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }]
      });
      const accessibleDocumentCard = await page.locator('.view.on .s-dokumenty .neu-card-well').evaluate(el => {
        const style = getComputedStyle(el);
        return { image: style.backgroundImage, border: style.borderTopWidth, radius: style.borderRadius };
      });
      assert.equal(accessibleDocumentCard.image, 'none');
      assert.equal(accessibleDocumentCard.border, '1px');
      assert.equal(accessibleDocumentCard.radius, '20px');
      await documentMedia.send('Emulation.setEmulatedMedia', { features: [] });
      await documentMedia.detach();
      await page.evaluate(() => Etalon.app.jdi('soukromi'));
      await page.evaluate(() => Etalon.app.jdi('soukromi'));
      const privacyBanner = await page.locator('.view.on .s-soukromi .q-banner').evaluate(el => {
        const style = getComputedStyle(el);
        return { background: style.backgroundColor, radius: style.borderRadius, text: el.innerText };
      });
      assert.equal(privacyBanner.background, 'rgb(3, 12, 29)');
      assert.equal(privacyBanner.radius, '20px');
      assert.match(privacyBanner.text, /no analytics/i);
      await page.evaluate(() => Etalon.app.jdi('prehled'));
      await page.evaluate(() => Etalon.app.jdi('zakazky'));
      const jobsHero = await page.locator('.view.on .s-zakazky .hero').evaluate(el => {
        const style = getComputedStyle(el);
        return { color: style.color, radius: style.borderRadius };
      });
      assert.deepEqual(jobsHero, { color: 'rgb(255, 255, 255)', radius: '20px' },
        'Jobs hero uses readable Vision typography and card radius');
      await page.evaluate(() => Etalon.app.jdi('prehled'));
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.waitForSelector('[data-ui="vision-app-shell"]');
      const shellNavigation = await page.evaluate(() => {
        const nav = document.querySelector('[data-ui="vision-sidenav"]');
        const active = nav.querySelector('[data-route="prehled"]');
        const icon = active.querySelector('.MuiListItemIcon-root');
        const toolbar = document.querySelector('[data-ui="vision-navbar"]');
        const navbar = getComputedStyle(toolbar);
        return {
          brand: nav.textContent.includes('Papayai'),
          active: active.getAttribute('aria-current'),
          linkTag: active.tagName,
          linkHref: active.getAttribute('href'),
          activeIcon: getComputedStyle(icon).backgroundColor,
          title: toolbar.textContent.includes('Today'),
          search: !!toolbar.querySelector('[aria-label="Search Papayai"]'),
          settings: !!toolbar.querySelector('[aria-label="Settings"]'),
          alerts: !!toolbar.querySelector('[aria-label="Radar alerts"]'),
          navbar: {
            position: navbar.position,
            top: navbar.top,
            minHeight: navbar.minHeight,
            radius: navbar.borderRadius,
            background: navbar.backgroundImage,
            blur: navbar.backdropFilter,
            shadow: navbar.boxShadow
          }
        };
      });
      assert.deepEqual(shellNavigation, {
        brand: true,
        active: 'page',
        linkTag: 'A',
        linkHref: '#prehled',
        activeIcon: 'rgb(0, 117, 255)',
        title: true,
        search: true,
        settings: true,
        alerts: true,
        navbar: {
          position: 'sticky',
          top: '12px',
          minHeight: '75px',
          radius: '20px',
          background: 'none',
          blur: 'none',
          shadow: 'none'
        }
      });
      await page.evaluate(() => Etalon.app.jdi('ridic'));
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="driver-overview"]');
      await page.locator('[data-ui="vision-sidenav"] [data-route="prehled"]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'prehled');
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="today-workspace"]');
      await zadniVelikostPisma(page, 'Today, ' + colorScheme);

      await page.evaluate(() => Etalon.app.jdi('zakazky'));
      await page.waitForFunction(() => Etalon.app.aktualni === 'zakazky');
      assert.equal(
        await page.locator('[data-ui="vision-app-shell"] [data-ui="vision-jobs"]').count(),
        1,
        'Jobs uses the pinned Vision Projects workspace instead of the legacy screen'
      );
      const jobsRoot = page.locator('[data-ui="vision-app-shell"] [data-ui="vision-jobs"]');
      const jobFixture = await page.evaluate(() => {
        const D = Etalon.data;
        const mine = D.novaZakazka({
          nazev: 'name', typ: 'Web', cena: 0, termin: D.den(D.dnes())
        });
        const other = D.novaZakazka({
          nazev: 'name', typ: 'Audit', cena: 10000, termin: D.den(D.dnes())
        });
        const archived = D.novaZakazka({ nazev: 'name', cena: 10000 });
        const owner = D.db.zakazky.find(job => job.id === mine).kdo;
        const otherOwner = owner === 'vision-test-owner'
          ? 'vision-test-owner-2'
          : 'vision-test-owner';
        D.zmen(data => {
          const job = data.zakazky.find(item => item.id === other);
          if (job) job.kdo = otherOwner;
        });
        for (let phase = 0; phase < 6; phase++) D.posunFazi(archived, 1);
        D.posunFazi(other, 1);
        return { mine, other, archived, otherOwner };
      });
      await page.waitForFunction(id => {
        const root = document.querySelector('[data-ui="vision-jobs"]');
        return root && root.querySelector(`[data-job-row="${id}"]`);
      }, jobFixture.mine);
      const mineState = await page.evaluate(() => {
        const D = Etalon.data;
        const model = Etalon.obrazovky.zakazky.ctiModel();
        return {
          ownerFilter: model.ownerFilter,
          showOwnerFilter: model.showOwnerFilter,
          ids: model.jobs.map(job => job.id),
          totalValue: model.totalValue,
          expectedValue: D.podleFiltru('zakazky', D.zive())
            .reduce((sum, job) => sum + (job.cena || 0), 0),
          archive: model.archive.map(job => job.id)
        };
      });
      assert.equal(mineState.ownerFilter, 'ja');
      assert.equal(mineState.showOwnerFilter, true);
      assert.ok(mineState.ids.includes(jobFixture.mine), JSON.stringify(mineState));
      assert.ok(!mineState.ids.includes(jobFixture.other), JSON.stringify(mineState));
      assert.equal(mineState.totalValue, mineState.expectedValue);
      assert.ok(mineState.archive.includes(jobFixture.archived), JSON.stringify(mineState));
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForTimeout(100);
      const jobsVisual = await page.evaluate(() => {
        const root = document.querySelector('[data-ui="vision-jobs"]');
        const table = root.querySelector('[data-jobs-table] table');
        const header = table.querySelector('thead tr')?.firstElementChild ||
          table.querySelector('tr')?.firstElementChild;
        const row = table.querySelector('[data-job-row]')?.firstElementChild;
        const owner = root.querySelector('[data-owner-filter="mine"]');
        return {
          headerTag: header?.tagName || null,
          header: header ? getComputedStyle(header).backgroundColor : null,
          rowTag: row?.tagName || null,
          row: row ? getComputedStyle(row).backgroundColor : null,
          ownerText: owner ? getComputedStyle(owner).color : null,
          phaseHeight: Math.round(root.querySelector('[data-jobs-phases]').getBoundingClientRect().height),
          upcomingHeight: Math.round(root.querySelector('[data-jobs-upcoming]').getBoundingClientRect().height),
          servicesHeight: Math.round(root.querySelector('[data-jobs-services]').getBoundingClientRect().height)
        };
      });
      assert.ok(jobsVisual.phaseHeight < jobsVisual.servicesHeight,
        `Phase chart card stretches to services: ${JSON.stringify(jobsVisual)}`);
      assert.ok(jobsVisual.upcomingHeight < jobsVisual.servicesHeight,
        `Upcoming card stretches to services: ${JSON.stringify(jobsVisual)}`);
      await page.setViewportSize({ width: 1400, height: 900 });
      assert.ok(jobsVisual.headerTag && jobsVisual.rowTag, JSON.stringify(jobsVisual));
      assert.notEqual(jobsVisual.header, 'rgb(255, 255, 255)', JSON.stringify(jobsVisual));
      assert.notEqual(jobsVisual.row, 'rgb(255, 255, 255)', JSON.stringify(jobsVisual));
      assert.equal(jobsVisual.ownerText, 'rgb(255, 255, 255)', JSON.stringify(jobsVisual));
      await jobsRoot.locator('[data-owner-filter="everyone"]').click();
      await page.waitForFunction(id => {
        const model = Etalon.obrazovky.zakazky.ctiModel();
        return model.ownerFilter === 'vsichni' && model.jobs.some(job => job.id === id);
      }, jobFixture.other);
      const phaseText = await jobsRoot.locator('[data-phase-filter]').first().evaluate(el => getComputedStyle(el).color);
      assert.equal(phaseText, 'rgb(255, 255, 255)');
      const phaseIndex = await page.evaluate(id => Etalon.data.zakazka(id).faze, jobFixture.other);
      await jobsRoot.locator(`[data-phase-filter="${phaseIndex}"]`).click();
      const phaseState = await page.evaluate(() => Etalon.obrazovky.zakazky.ctiModel().jobs
        .map(job => ({ id: job.id, phase: job.phaseIndex })));
      assert.ok(phaseState.some(job => job.id === jobFixture.other && job.phase === phaseIndex));
      assert.ok(phaseState.every(job => job.phase === phaseIndex), JSON.stringify(phaseState));
      assert.ok(!phaseState.some(job => job.id === jobFixture.mine), JSON.stringify(phaseState));
      await jobsRoot.locator('[data-clear-phase-filters]').first().click();
      await page.waitForFunction(() => Etalon.obrazovky.zakazky.ctiModel().phaseFilterCount === 0);
      const phaseBeforeMove = await page.evaluate(id => Etalon.data.zakazka(id).faze, jobFixture.other);
      await jobsRoot.locator(`[data-job-menu="${jobFixture.other}"]`).click();
      await page.getByRole('menuitem', { name: /Move on to/ }).click();
      await page.waitForFunction(({ id, phase }) => Etalon.data.zakazka(id).faze === phase + 1,
        { id: jobFixture.other, phase: phaseBeforeMove });
      await jobsRoot.locator(`[data-job-menu="${jobFixture.mine}"]`).click();
      await page.locator('[data-job-action="mistniOtevri"]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'zakazka');
      const detailRouteState = await page.evaluate(() => ({
        route: Etalon.app.aktualni,
        arg: Etalon.app.arg,
        shell: !!document.querySelector('[data-ui="vision-app-shell"]'),
        root: !!document.querySelector('[data-ui="vision-job-detail"]'),
        jobs: !!document.querySelector('[data-ui="vision-jobs"]'),
        locked: !!document.querySelector('.zamek.on'),
        legacy: document.querySelector('.view.on')?.dataset.view || null
      }));
      const openedDetail = page.locator('[data-ui="vision-app-shell"] [data-ui="vision-job-detail"]');
      assert.equal(detailRouteState.root, true,
        'Open mounts the Vision Job detail: ' + JSON.stringify({ detailRouteState, errors }));
      await openedDetail.locator('[data-job-back]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'zakazky');
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="vision-jobs"]');
      const jobCountBeforeRepeat = await page.evaluate(() => Etalon.data.db.zakazky.length);
      await jobsRoot.locator(`[data-job-menu="${jobFixture.mine}"]`).click();
      await page.locator('[data-job-action="mistniZnovu"]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'nova');
      const repeatState = await page.evaluate(() => {
        const legacy = document.querySelector('.view.on');
        const before = JSON.stringify(Etalon.data.db);
        const route = Etalon.obrazovky.nova;
        const model = route && typeof route.ctiModel === 'function' ? route.ctiModel() : null;
        return {
          count: Etalon.data.db.zakazky.length,
          root: !!document.querySelector('[data-ui="vision-new-job"]'),
          shell: !!document.querySelector('[data-ui="vision-app-shell"]'),
          legacyDisplay: legacy ? getComputedStyle(legacy).display : null,
          model,
          unchanged: before === JSON.stringify(Etalon.data.db)
        };
      });
      assert.equal(repeatState.shell, true);
      assert.equal(repeatState.root, true, 'New job uses the pinned Vision form instead of the legacy screen');
      assert.equal(repeatState.legacyDisplay, 'none');
      assert.equal(repeatState.model.values.name, 'name');
      assert.equal(repeatState.model.values.type, 'Web');
      assert.ok(repeatState.model.copiedFrom);
      assert.equal(repeatState.unchanged, true, 'reading the new job model does not write business data');
      assert.equal(repeatState.count, jobCountBeforeRepeat, 'Repeat opens a prefilled form without creating a job');
      await page.locator('[data-new-job-create]').click();
      await page.waitForSelector('[data-new-job-error="client"]');
      assert.equal(await page.locator('[data-new-job-error="client"]').innerText(), 'A client is required');
      assert.equal(await page.evaluate(() => Etalon.data.db.zakazky.length), jobCountBeforeRepeat);
      await page.evaluate(() => Etalon.app.jdi('zakazky'));
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="vision-jobs"]');
      const newJobFixture = await page.evaluate(() => {
        const D = Etalon.data;
        D.zmen(data => {
          data.nastaveni = data.nastaveni || {};
          data.nastaveni.lide = [{ id: 'vision-test-owner', jm: 'owner' }];
        });
        const clientId = D.novyKlient({ jmeno: 'client' });
        return {
          clientId,
          clientCount: D.db.klienti.length,
          jobCount: D.db.zakazky.length,
          currentOwner: D.ja(),
          nextNumber: Math.max(0, ...D.db.zakazky.map(job => parseInt(job.cislo, 10) || 0)) + 1
        };
      });
      await page.evaluate(() => Etalon.app.jdi('nova'));
      await page.waitForSelector('[data-ui="vision-new-job"]');
      const newJobTitle = page.locator('[data-ui="vision-navbar-title"]');
      assert.match(await newJobTitle.innerText(), /New Job/);
      assert.equal(await page.locator('[data-ui="vision-new-job"] h1').count(), 0);
      assert.equal(await page.locator('[data-ui="vision-sidenav"] [data-route="zakazky"]').getAttribute('aria-current'), 'page');
      const newJobModel = await page.evaluate(() => {
        const before = JSON.stringify(Etalon.data.db);
        const model = Etalon.obrazovky.nova.ctiModel();
        return {
          clients: model.clients,
          unchanged: before === JSON.stringify(Etalon.data.db),
          benchCount: model.bench.count,
          expectedBenchCount: Etalon.data.zive().length
        };
      });
      assert.equal(newJobModel.unchanged, true);
      assert.ok(newJobModel.clients.some(client => client.id === newJobFixture.clientId && client.name === 'client'));
      assert.equal(newJobModel.benchCount, newJobModel.expectedBenchCount);
      await page.locator('[data-new-job-field="client"]').fill('CLIENT');
      assert.equal(await page.locator('[data-new-job-client-hint]').innerText(), 'Known client');
      await page.locator('[data-new-job-field="name"]').fill('job');
      await page.locator('[data-new-job-type]').click();
      await page.locator('[data-new-job-kind="Automatizace"]').click();
      await page.locator('[data-new-job-owner="vision-test-owner"]').click();
      await page.locator('[data-new-job-field="price"]').fill('1,250');
      const estimate = page.locator('[data-new-job-field="estimate"]');
      await estimate.fill('0');
      await page.locator('[data-new-job-estimate-plus]').click();
      assert.equal(await estimate.inputValue(), '5');
      await page.locator('[data-new-job-estimate-minus]').click();
      assert.equal(await estimate.inputValue(), '0');
      await estimate.fill('999');
      await page.locator('[data-new-job-estimate-plus]').click();
      assert.equal(await estimate.inputValue(), '999');
      await estimate.fill('60');
      await page.locator('[data-new-job-field="deadline"]').fill('');
      await page.locator('[data-new-job-field="nextStep"]').fill('');
      await page.evaluate(() => Etalon.app.jdi('zakazky'));
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="vision-jobs"]');
      await page.evaluate(() => Etalon.app.jdi('nova'));
      await page.waitForSelector('[data-ui="vision-new-job"]');
      const retainedDraft = await page.evaluate(() => Etalon.obrazovky.nova.ctiModel().values);
      assert.deepEqual(retainedDraft, {
        client: 'CLIENT',
        name: 'job',
        type: 'Automatizace',
        price: '1,250',
        estimate: '60',
        deadline: '',
        nextStep: '',
        ownerId: 'vision-test-owner'
      });
      await page.locator('[data-new-job-create]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'zakazka');
      const createdJob = await page.evaluate(clientId => {
        const D = Etalon.data;
        const job = D.db.zakazky.find(item => item.klient === clientId && item.nazev === 'job');
        return {
          job,
          clientCount: D.db.klienti.length,
          jobCount: D.db.zakazky.length,
          currentOwner: D.ja()
        };
      }, newJobFixture.clientId);
      assert.ok(createdJob.job);
      assert.equal(createdJob.job.klient, newJobFixture.clientId);
      assert.equal(createdJob.job.typ, 'Automatizace');
      assert.equal(createdJob.job.cena, 1250);
      assert.equal(createdJob.job.odhad, 60);
      assert.equal(createdJob.job.termin, '');
      assert.equal(createdJob.job.dalsiKrok, 'Reach out and arrange a call.');
      assert.equal(createdJob.job.kdo, 'vision-test-owner');
      assert.equal(createdJob.clientCount, newJobFixture.clientCount);
      assert.equal(createdJob.jobCount, newJobFixture.jobCount + 1);
      assert.equal(parseInt(createdJob.job.cislo, 10), newJobFixture.nextNumber);
      const duplicateCreateCount = await page.evaluate(() => {
        const before = Etalon.data.db.zakazky.length;
        Etalon.obrazovky.nova.vytvor({
          client: 'CLIENT',
          name: 'job',
          type: 'Automatizace',
          price: '1,250',
          estimate: '60',
          deadline: '',
          nextStep: '',
          ownerId: 'vision-test-owner'
        });
        return Etalon.data.db.zakazky.length - before;
      });
      assert.equal(duplicateCreateCount, 0, 'a second create cannot duplicate the job');
      await page.evaluate(() => Etalon.app.jdi('nova'));
      await page.waitForSelector('[data-ui="vision-new-job"]');
      const clearedNewJob = await page.evaluate(() => {
        const D = Etalon.data;
        const model = Etalon.obrazovky.nova.ctiModel();
        return { ...model.values, copiedFrom: model.copiedFrom, currentOwner: D.ja() };
      });
      assert.equal(clearedNewJob.client, '');
      assert.equal(clearedNewJob.name, '');
      assert.equal(clearedNewJob.type, 'Automatizace');
      assert.equal(clearedNewJob.price, '');
      assert.equal(clearedNewJob.estimate, '');
      assert.equal(clearedNewJob.deadline, '');
      assert.equal(clearedNewJob.nextStep, '');
      assert.equal(clearedNewJob.ownerId, clearedNewJob.currentOwner);
      assert.equal(clearedNewJob.copiedFrom, '');
      await page.locator('[data-new-job-field="client"]').fill('name');
      assert.equal(await page.locator('[data-new-job-client-hint]').innerText(), 'New client, will be created');
      await page.locator('[data-new-job-field="name"]').fill('job');
      await page.locator('[data-new-job-create]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'zakazka');
      const createdClient = await page.evaluate(() => {
        const D = Etalon.data;
        const client = D.db.klienti.find(item => item.jmeno.toLowerCase() === 'name');
        const job = client && D.db.zakazky.find(item => item.klient === client.id && item.nazev === 'job');
        return { client, job, clientCount: D.db.klienti.length, jobCount: D.db.zakazky.length };
      });
      assert.ok(createdClient.client);
      assert.ok(createdClient.job);
      assert.equal(createdClient.clientCount, newJobFixture.clientCount + 1);
      assert.equal(createdClient.jobCount, newJobFixture.jobCount + 2);
      assert.equal(createdClient.job.typ, 'Automatizace');
      assert.equal(createdClient.job.kdo, newJobFixture.currentOwner);
      assert.equal(createdClient.job.dalsiKrok, 'Reach out and arrange a call.');
      await page.evaluate(() => Etalon.app.jdi('nova'));
      await page.waitForSelector('[data-ui="vision-new-job"]');
      await page.evaluate(() => {
        document.scrollingElement.scrollTop = 0;
        window.scrollTo(0, 0);
      });
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(overflow <= 2, `New job overflows at ${width}px: ${overflow}px`);
        if (width <= 390) {
          const createLabel = page.locator('[data-new-job-step="3"]').getByText('Create', { exact: true });
          const lines = await createLabel.evaluate(element => {
            const range = document.createRange();
            range.selectNodeContents(element);
            return range.getClientRects().length;
          });
          assert.equal(lines, 1, `New job Create step label wraps at ${width}px`);
        }
      }
      await page.evaluate(() => Etalon.app.jdi('zakazky'));
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="vision-jobs"]');
      const undoId = await page.evaluate(() => Etalon.data.novaZakazka({
        nazev: 'name', cena: 10000
      }));
      await page.waitForFunction(id => document.querySelector(`[data-job-row="${id}"]`), undoId);
      await jobsRoot.locator(`[data-job-menu="${undoId}"]`).click();
      await page.locator('[data-job-action="mistniOtevri"]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'zakazka');
      const undoDetail = page.locator('[data-ui="vision-app-shell"] [data-ui="vision-job-detail"]');
      assert.equal(await undoDetail.count(), 1);
      await undoDetail.locator('[data-job-delete]').click();
      await page.waitForSelector('[data-job-delete-confirm]');
      await page.getByRole('button', { name: 'Cancel' }).click();
      assert.ok(await page.evaluate(id => Etalon.data.zakazka(id), undoId));
      await undoDetail.locator('[data-job-delete]').click();
      await page.waitForSelector('[data-job-delete-confirm]');
      await page.waitForTimeout(100);
      await page.evaluate(() => {
        const button = document.querySelector('[data-job-delete-confirm]');
        const rect = button.getBoundingClientRect();
        button.dispatchEvent(new PointerEvent('pointerdown', {
          bubbles: true,
          button: 0,
          isPrimary: true,
          pointerType: 'mouse',
          clientX: rect.left + 2,
          clientY: rect.top + 2
        }));
      });
      const holdState = await page.evaluate(() => ({
        active: document.querySelector('[data-job-delete-confirm]')?.classList.contains('drzi'),
        available: typeof Etalon.pohyb?.drzeni === 'function'
      }));
      assert.deepEqual(holdState, { active: true, available: true }, JSON.stringify(holdState));
      await page.waitForTimeout(500);
      const deleteState = await page.evaluate(id => ({
        route: Etalon.app.aktualni,
        exists: !!Etalon.data.zakazka(id),
        undoVisible: !!document.querySelector('[data-ui="vision-jobs"] [data-jobs-undo]')
      }), undoId);
      assert.deepEqual(deleteState, { route: 'zakazky', exists: false, undoVisible: true }, JSON.stringify(deleteState));
      assert.match(await jobsRoot.locator('[data-jobs-undo]').innerText(), /One job deleted/);
      await jobsRoot.locator('[data-job-undo]').click();
      await page.waitForFunction(id => {
        return Etalon.data.zakazka(id) &&
          document.querySelector(`[data-ui="vision-jobs"] [data-job-row="${id}"]`);
      }, undoId);
      assert.equal(await jobsRoot.locator('[data-jobs-undo]').count(), 0);
      await jobsRoot.locator('[data-jobs-archive] .MuiAccordionSummary-root').click();
      await page.waitForSelector(`[data-job-archive-row="${jobFixture.archived}"]`);
      await jobsRoot.locator('[data-service-type="LeadGen"]').click();
      await page.evaluate(id => Etalon.app.jdi('zakazka', id), jobFixture.mine);
      await page.waitForFunction(() => Etalon.app.aktualni === 'zakazka');
      const jobDetailRoot = page.locator('[data-ui="vision-app-shell"] [data-ui="vision-job-detail"]');
      assert.equal(await jobDetailRoot.count(), 1,
        'Job detail uses the pinned Vision workspace instead of the legacy screen');
      assert.equal(await page.locator('[data-ui="vision-sidenav"] [data-route="zakazky"]').getAttribute('aria-current'), 'page');
      assert.equal(await page.locator('.view.on').evaluate(el => getComputedStyle(el).display), 'none');
      const detailFacts = await page.evaluate(id => {
        const D = Etalon.data;
        const z = D.zakazka(id);
        const before = JSON.stringify(z);
        const model = Etalon.obrazovky.zakazka.ctiModel();
        return {
          id: model.id,
          name: model.name,
          price: model.price,
          phase: model.phaseIndex,
          paid: model.paid,
          expectedPaid: D.db.platby.reduce((sum, payment) =>
            payment.zakazka === id && payment.zaplaceno ? sum + payment.castka : sum, 0),
          toInvoice: model.toInvoice,
          expectedToInvoice: D.kFakturaci(z),
          history: model.history.length,
          expectedHistory: D.historieFazi(z).length,
          checklist: model.checklist?.id,
          expectedChecklist: z.checklist,
          unchanged: JSON.stringify(D.zakazka(id)) === before
        };
      }, jobFixture.mine);
      assert.equal(detailFacts.id, jobFixture.mine);
      assert.equal(detailFacts.name, 'name');
      assert.equal(detailFacts.price, 0);
      assert.equal(detailFacts.phase, 0);
      assert.equal(detailFacts.paid, detailFacts.expectedPaid);
      assert.equal(detailFacts.toInvoice, detailFacts.expectedToInvoice);
      assert.equal(detailFacts.history, detailFacts.expectedHistory);
      assert.equal(detailFacts.checklist, detailFacts.expectedChecklist);
      assert.equal(detailFacts.unchanged, true, 'reading the detail model does not write business data');
      assert.equal(await jobDetailRoot.locator('[data-job-fields]').count(), 1);
      assert.equal(await jobDetailRoot.locator('[data-job-owner="anyone"]').getAttribute('aria-pressed'), 'true');
      await jobDetailRoot.locator('[data-job-field="name"]').fill('job');
      await jobDetailRoot.locator('[data-job-field="name"]').press('Tab');
      await page.waitForFunction(id => Etalon.data.zakazka(id).nazev === 'job', jobFixture.mine);
      await jobDetailRoot.locator('[data-job-field="price"]').fill('10000');
      await jobDetailRoot.locator('[data-job-field="price"]').press('Tab');
      await page.waitForFunction(id => Etalon.data.zakazka(id).cena === 10000, jobFixture.mine);
      await jobDetailRoot.locator('[data-job-field="nextStep"]').fill('next step');
      await jobDetailRoot.locator('[data-job-field="nextStep"]').press('Tab');
      await page.waitForFunction(id => Etalon.data.zakazka(id).dalsiKrok === 'next step', jobFixture.mine);
      await jobDetailRoot.locator('[data-job-change-phase]').click();
      await page.locator('[data-job-phase-choice="1"]').click();
      await page.waitForFunction(id => Etalon.data.zakazka(id).faze === 1, jobFixture.mine);
      const checklistBefore = await page.evaluate(id => {
        const z = Etalon.data.zakazka(id);
        return Etalon.data.db.checklisty.find(item => item.id === z.checklist).polozky[0].done;
      }, jobFixture.mine);
      await jobDetailRoot.locator('[data-job-checklist]').click();
      await page.waitForSelector('[data-job-checklist-dialog]');
      const checklistItem = page.locator('[data-job-checklist-row="0"]');
      await checklistItem.click();
      await page.waitForFunction(({ id, before }) => {
        const z = Etalon.data.zakazka(id);
        const checklist = Etalon.data.db.checklisty.find(item => item.id === z.checklist);
        return checklist.polozky[0].done === !before;
      }, { id: jobFixture.mine, before: checklistBefore });
      await checklistItem.click();
      await page.waitForFunction(({ id, before }) => {
        const z = Etalon.data.zakazka(id);
        const checklist = Etalon.data.db.checklisty.find(item => item.id === z.checklist);
        return checklist.polozky[0].done === before;
      }, { id: jobFixture.mine, before: checklistBefore });
      await page.getByRole('button', { name: 'Done' }).click();
      await page.evaluate(() => {
        document.scrollingElement.scrollTop = 0;
        window.scrollTo(0, 0);
      });
      await page.waitForFunction(() => window.scrollY === 0);
      for (const width of [320, 390, 768, 1023, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(overflow <= 2, `Job detail overflows at ${width}px: ${overflow}px`);
        const metricRows = await page.evaluate(() => {
          const grid = document.querySelector('[data-job-overview]').nextElementSibling
            .querySelector(':scope > .MuiGrid-container');
          return new Set(Array.from(grid.children, item =>
            Math.round(item.getBoundingClientRect().top)
          )).size;
        });
        const expectedMetricRows = { 320: 4, 390: 2, 768: 2, 1023: 2, 1024: 2, 1440: 1 }[width];
        assert.equal(metricRows, expectedMetricRows,
          `Job detail metrics use expected rows at ${width}px`);
        const detailColumns = await page.evaluate(() => {
          const fields = document.querySelector('[data-job-fields]').getBoundingClientRect();
          const financials = document.querySelector('[data-job-financials]').getBoundingClientRect();
          return {
            fieldsLeft: Math.round(fields.left),
            fieldsTop: Math.round(fields.top),
            financialsLeft: Math.round(financials.left),
            financialsTop: Math.round(financials.top)
          };
        });
        if (width >= 1024) {
          assert.ok(detailColumns.financialsLeft > detailColumns.fieldsLeft &&
            Math.abs(detailColumns.financialsTop - detailColumns.fieldsTop) <= 2,
          `Job detail should use two columns at ${width}px: ${JSON.stringify(detailColumns)}`);
        } else {
          assert.equal(detailColumns.financialsLeft, detailColumns.fieldsLeft,
            `Job detail should stack at ${width}px: ${JSON.stringify(detailColumns)}`);
          assert.ok(detailColumns.financialsTop > detailColumns.fieldsTop,
            `Financials should follow Work details below 1024px: ${JSON.stringify(detailColumns)}`);
        }
      }
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.evaluate(() => Etalon.app.jdi('zakazky'));
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="vision-jobs"]');
      for (const width of [320, 390, 599, 600, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        const widerElements = overflow > 2 ? await page.evaluate(() => Array.from(document.querySelectorAll('body *'))
          .map(el => {
            const rect = el.getBoundingClientRect();
            const style = getComputedStyle(el);
            return {
              tag: el.tagName,
              id: el.id,
              className: typeof el.className === 'string' ? el.className : '',
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              width: Math.round(rect.width),
              position: style.position,
              overflow: style.overflow
            };
          })
          .filter(el => el.width > 0 && (el.left < -2 || el.right > innerWidth + 2))
          .slice(0, 12)) : [];
        const layoutTree = overflow > 2 ? await page.evaluate(() => {
          const table = document.querySelector('[data-jobs-table] table');
          const nodes = [];
          for (let node = table; node; node = node.parentElement) {
            const style = getComputedStyle(node);
            const rect = node.getBoundingClientRect();
            nodes.push({
              tag: node.tagName,
              className: typeof node.className === 'string' ? node.className : '',
              width: Math.round(rect.width),
              clientWidth: node.clientWidth,
              scrollWidth: node.scrollWidth,
              minWidth: style.minWidth,
              maxWidth: style.maxWidth,
              display: style.display,
              overflowX: style.overflowX
            });
          }
          return { innerWidth, nodes, cells: Array.from(table.querySelectorAll('th,td')).map(cell => ({
            text: cell.innerText.trim().slice(0, 24),
            display: getComputedStyle(cell).display,
            width: Math.round(cell.getBoundingClientRect().width),
            minWidth: getComputedStyle(cell).minWidth
          })) };
        }) : null;
        assert.ok(overflow <= 2,
          `Jobs overflows at ${width}px: ${overflow}px ${JSON.stringify({ widerElements, layoutTree })}`);
        const jobsOrder = await page.evaluate(() => {
          const root = document.querySelector('[data-ui="vision-jobs"]');
          return {
            projects: root.querySelector('[data-jobs-table]').getBoundingClientRect().top,
            phases: root.querySelector('[data-jobs-phases]').getBoundingClientRect().top
          };
        });
        if (width < 600) {
          assert.ok(jobsOrder.projects < jobsOrder.phases,
            `Projects must precede context cards on phones at ${width}px: ${JSON.stringify(jobsOrder)}`);
        } else {
          assert.ok(jobsOrder.phases < jobsOrder.projects,
            `Desktop card order changed at ${width}px: ${JSON.stringify(jobsOrder)}`);
        }
      }
      await page.setViewportSize({ width: 402, height: 874 });
      const sklo = [];
      for (const sirka of [
        { w: 402, h: 874, kde: 'mobile' },
        { w: 1400, h: 900, kde: 'desktop' }
      ]) {
        await page.setViewportSize({ width: sirka.w, height: sirka.h });
        await page.waitForTimeout(300);
        if (sirka.w < 1200) {
          await page.getByRole('button', { name: 'Open navigation' }).click();
          await page.waitForFunction(() => {
            const paper = document.querySelector('[data-ui="vision-sidenav"] .MuiDrawer-paper');
            return paper && getComputedStyle(paper).transform === 'matrix(1, 0, 0, 1, 0, 0)';
          });
          const popisky = 'Vision Sidenav mobile, ' + colorScheme;
          sklo.push(...tvrdKontrastNaSkle(
            await zmerTextNaSkle(page, popisky), popisky, false));
          await page.getByRole('button', { name: 'Close sidebar' }).click();
          await page.waitForFunction(() => {
            const paper = document.querySelector('[data-ui="vision-sidenav"] .MuiDrawer-paper');
            return paper && getComputedStyle(paper).transform === 'matrix(1, 0, 0, 1, -320, 0)';
          });
        } else {
          const labelColors = await page.locator('[data-ui="vision-sidenav"] .MuiListItemText-primary').evaluateAll(
            labels => labels.map(label => getComputedStyle(label).color)
          );
          assert.ok(labelColors.length >= 20, JSON.stringify(labelColors));
          assert.ok(labelColors.every(color => color === 'rgb(255, 255, 255)'), JSON.stringify(labelColors));
        }
        await zadniVelikostPisma(page, 'Vision Sidenav ' + sirka.kde + ', ' + colorScheme);
      }
      const nejnizsi = sklo.reduce((a, v) => Math.min(a, v.pomer), Infinity);
      assert.ok(Number.isFinite(nejnizsi), 'measured Sidenav text contrast is numeric: ' + JSON.stringify(sklo));
      const shellMedia = await context.newCDPSession(page);
      for (const preference of [
        { name: 'prefers-reduced-transparency', value: 'reduce' },
        { name: 'prefers-contrast', value: 'more' }
      ]) {
        await shellMedia.send('Emulation.setEmulatedMedia', { features: [preference] });
        await page.waitForTimeout(100);
        const accessibleSidenav = await page.locator('[data-ui="vision-sidenav"] .MuiDrawer-paper').evaluate(el => {
          const style = getComputedStyle(el);
          return {
            reduced: matchMedia('(prefers-reduced-transparency: reduce)').matches,
            more: matchMedia('(prefers-contrast: more)').matches,
            background: style.backgroundColor,
            image: style.backgroundImage,
            filter: style.backdropFilter,
            borderWidth: style.borderTopWidth,
            borderColor: style.borderTopColor
          };
        });
        assert.equal(accessibleSidenav.reduced, preference.name === 'prefers-reduced-transparency');
        assert.equal(accessibleSidenav.more, preference.name === 'prefers-contrast');
        assert.equal(accessibleSidenav.background, 'rgb(3, 12, 29)');
        assert.equal(accessibleSidenav.image, 'none');
        assert.equal(accessibleSidenav.filter, 'none');
        if (preference.name === 'prefers-contrast') {
          assert.equal(accessibleSidenav.borderWidth, '1px');
          assert.match(accessibleSidenav.borderColor, /rgba\(255, 255, 255, 0\.9\)/);
        }
      }
      await shellMedia.send('Emulation.setEmulatedMedia', { features: [] });
      await page.waitForFunction(() => getComputedStyle(
        document.querySelector('[data-ui="vision-sidenav"] .MuiDrawer-paper')
      ).backdropFilter === 'blur(120px)');
      await shellMedia.detach();
      const actionsLink = page.locator('[data-ui="vision-sidenav"] [data-route="ukony"]');
      assert.equal(await actionsLink.count(), 1, 'Actions is available in Vision navigation');
      await actionsLink.click();
      await page.waitForSelector('[data-ui="vision-app-shell"] [data-ui="vision-actions"]');
      const actionsRoot = page.locator('[data-ui="vision-app-shell"] [data-ui="vision-actions"]');
      assert.equal(await page.locator('[data-ui="vision-sidenav"] [data-route="ukony"]').getAttribute('aria-current'), 'page');
      assert.equal(await actionsRoot.locator('[data-actions-back]').count(), 1);
      const visionNavbarTitle = page.locator('[data-ui="vision-navbar-title"]');
      assert.equal(await visionNavbarTitle.count(), 1, 'Actions uses the pinned Vision breadcrumb title');
      assert.match(await visionNavbarTitle.innerText(), /Actions/);
      assert.equal(await actionsRoot.locator('h1').count(), 0, 'Actions title is not duplicated in page content');
      const actionsFacts = await page.evaluate(() => {
        const D = Etalon.data;
        const before = JSON.stringify(D.db);
        const model = Etalon.obrazovky.ukony.ctiModel();
        return {
          model,
          unchanged: before === JSON.stringify(D.db),
          tasks: Etalon.ukoly.seznam().length,
          inbox: D.podleFiltru('hromadka', D.nezarazene()).length,
          invoices: D.db.zakazky.reduce((sum, job) => sum + D.kFakturaci(job), 0),
          blockers: D.rozdelovnik().radky.filter(row => row.stav === 'hori').length
        };
      });
      assert.deepEqual(actionsFacts.model.actions.map(action => action.key),
        ['zapis', 'zaradit', 'faktura', 'report', 'zakazka']);
      assert.equal(actionsFacts.unchanged, true, 'reading Actions does not write business data');
      assert.equal(actionsFacts.model.tasks.count, actionsFacts.tasks);
      assert.equal(actionsFacts.model.inbox.count, actionsFacts.inbox);
      assert.equal(actionsFacts.model.invoices.total, actionsFacts.invoices);
      assert.equal(actionsFacts.model.blockers.count, actionsFacts.blockers);
      assert.equal(actionsFacts.model.actions.find(action => action.key === 'zapis').available, true);
      assert.equal(actionsFacts.model.actions.find(action => action.key === 'zakazka').available, true);
      assert.equal(
        (await actionsRoot.locator('[data-action-key="faktura"]').innerText()).trim(),
        "Open invoice draft",
        "the invoice action opens a draft instead of issuing an invoice"
      );
      const overviewTable = actionsRoot.locator('[data-actions-overview] table');
      assert.equal(await overviewTable.count(), 1, 'Actions uses the Vision Tables overview card');
      assert.equal(await actionsRoot.locator('[data-actions-panels]').count(), 0, 'Actions follows the two-card Tables composition');
      for (const context of ['inbox', 'invoices', 'week', 'acting', 'blockers', 'upcoming', 'activity']) {
        assert.ok(await overviewTable.locator(`[data-actions-context="${context}"]`).count() > 0,
          `Actions overview keeps ${context} data in its Vision table`);
      }

      const actionTasks = await page.evaluate(jobId => ({
        today: Etalon.ukoly.pridej('name', 1, '', { zakazka: jobId }),
        week: Etalon.ukoly.pridej('name', 2, '', { zakazka: jobId })
      }), jobFixture.mine);
      await page.waitForFunction(ids => {
        const model = Etalon.obrazovky.ukony.ctiModel().tasks;
        return model.items.some(task => task.id === ids.today) &&
          model.items.some(task => task.id === ids.week);
      }, actionTasks);
      await actionsRoot.locator('[data-actions-priority="1"]').click();
      await page.waitForFunction(ids => {
        const tasks = Etalon.obrazovky.ukony.ctiModel().tasks.items;
        return tasks.some(task => task.id === ids.today) &&
          !tasks.some(task => task.id === ids.week) &&
          tasks.every(task => task.priority === 1);
      }, actionTasks);
      await actionsRoot.locator('[data-actions-clear-priorities]').click();
      await page.waitForFunction(ids => {
        const tasks = Etalon.obrazovky.ukony.ctiModel().tasks.items;
        return tasks.some(task => task.id === ids.today) && tasks.some(task => task.id === ids.week);
      }, actionTasks);
      await actionsRoot.locator(`[data-actions-task="${actionTasks.today}"]`).click();
      await page.waitForFunction(id => Etalon.app.aktualni === 'zakazka' && Etalon.app.arg === id, jobFixture.mine);
      await page.waitForSelector('[data-ui="vision-job-detail"]');
      await page.evaluate(() => Etalon.app.zpet());
      await page.waitForFunction(() => Etalon.app.aktualni === 'ukony');
      await page.waitForSelector('[data-ui="vision-actions"]');
      await page.evaluate(id => {
        const D = Etalon.data;
        const period = D.obdobi('tyden');
        D.zmen(data => {
          const job = data.zakazky.find(item => item.id === id);
          job.historie.push({ faze: job.faze, kdy: period.od });
        });
        return period;
      }, jobFixture.mine);
      await page.waitForFunction(() =>
        Etalon.obrazovky.ukony.ctiModel().actions.find(action => action.key === 'report').available);
      await actionsRoot.locator('[data-action-key="report"]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'report');
      await page.waitForFunction(() =>
        document.querySelector('.view[data-view="report"]')?.dataset.obdobi === 'tyden');
      assert.equal(await page.evaluate(() => document.querySelector('.view[data-view="report"]').dataset.obdobi),
        'tyden');
      await page.evaluate(() => Etalon.app.zpet());
      await page.waitForFunction(() => Etalon.app.aktualni === 'zakazky');
      await page.waitForSelector('[data-ui="vision-jobs"]');
      await page.locator('[data-ui="vision-sidenav"] [data-route="ukony"]').click();
      await page.waitForSelector('[data-ui="vision-actions"]');

      const noteCountBeforeAction = await page.evaluate(() => Etalon.data.db.zapisy.length);
      await actionsRoot.locator('[data-action-key="zapis"]').click();
      await page.waitForSelector('#plocha textarea.psaci');
      await page.locator('#plocha textarea.psaci').fill('name');
      await page.locator('#plocha [data-ok]').click();
      await page.waitForFunction(before => Etalon.data.db.zapisy.length === before + 1, noteCountBeforeAction);
      const actionNote = await page.evaluate(() => Etalon.data.db.zapisy[0]);
      assert.equal(actionNote.text, 'name');
      assert.equal(actionNote.zdroj, 'psaní');
      assert.equal(actionNote.zarazeno, false);
      await actionsRoot.locator('[data-action-key="zaradit"]').click();
      await page.waitForFunction(id => {
        const note = Etalon.data.db.zapisy.find(item => item.id === id);
        return note && note.zarazeno;
      }, actionNote.id);
      assert.equal(await page.evaluate(() => Etalon.app.aktualni), 'ukony');
      assert.equal(await page.evaluate(() => Etalon.obrazovky.ukony.ctiModel().inbox.count), 0);
      const globalNotice = page.locator("#hlaska");
      await page.waitForFunction(() => {
        const notice = document.querySelector("#hlaska");
        return notice?.classList.contains("on") && /^Filed /.test(notice.textContent || "");
      });
      assert.match((await globalNotice.innerText()).trim(), /^Filed /);
      assert.equal(await actionsRoot.locator("[data-actions-notice]").count(), 0);
      await page.waitForFunction(
        () => !document.querySelector("#hlaska")?.classList.contains("on"),
        null,
        { timeout: 3000 }
      );

      const invoiceFixture = await page.evaluate(clientId => {
        const D = Etalon.data;
        const id = D.novaZakazka({ klient: clientId, nazev: 'name', cena: 10000 });
        for (let step = 0; step < 8 && D.kFakturaci(D.zakazka(id)) === 0; step++) D.posunFazi(id, 1);
        return { id, amount: D.kFakturaci(D.zakazka(id)) };
      }, newJobFixture.clientId);
      assert.ok(invoiceFixture.amount > 0);
      await page.waitForFunction(id =>
        Etalon.obrazovky.ukony.ctiModel().invoices.items.some(item => item.id === id), invoiceFixture.id);
      await actionsRoot.locator('[data-action-key="faktura"]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'kasa' &&
        document.querySelector('#plocha')?.classList.contains('on'));
      assert.ok(await page.evaluate(() => document.querySelector('#plocha').classList.contains('on')));
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => Etalon.app.aktualni === 'kasa' &&
        !document.querySelector('#plocha')?.classList.contains('on'));
      await page.evaluate(() => Etalon.app.zpet());
      await page.waitForFunction(() => Etalon.app.aktualni === 'ukony');

      await actionsRoot.locator('[data-action-key="zakazka"]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'nova');
      await page.waitForSelector('[data-ui="vision-new-job"]');
      await page.waitForFunction(() =>
        document.activeElement?.dataset.newJobField === 'client' &&
        document.activeElement.getClientRects().length > 0);
      await page.evaluate(() => Etalon.app.zpet());
      await page.waitForFunction(() => Etalon.app.aktualni === 'zakazky');
      await page.waitForSelector('[data-ui="vision-jobs"]');

      await page.locator('[data-ui="vision-sidenav"] [data-route="ukony"]').click();
      await page.waitForSelector('[data-ui="vision-actions"]');
      await page.evaluate(() => window.scrollTo(0, 0));
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(overflow <= 2, `Actions route overflows at ${width}px: ${overflow}px`);
      }
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.locator('[data-ui="vision-actions"] [data-actions-back]').click();
      await page.waitForFunction(() => Etalon.app.aktualni === 'zakazky');
      await page.waitForSelector('[data-ui="vision-jobs"]');
      const documentsLink = page.locator('[data-ui="vision-sidenav"] [data-route="dokumenty"]');
      assert.equal(await documentsLink.count(), 1, "Documents is available in Vision navigation");
      await documentsLink.click();
      await page.waitForSelector('[data-ui="vision-documents"]');
      const documentsRoot = page.locator('[data-ui="vision-documents"]');
      const archiveSection = documentsRoot.locator("[data-documents-archive]");
      const ordersSection = documentsRoot.locator("[data-documents-orders]");
      assert.equal(await archiveSection.count(), 1);
      assert.equal(await ordersSection.count(), 1);
      assert.match(await archiveSection.innerText(), /Archive search/);
      assert.match(await ordersSection.innerText(), /Orders/);
      assert.equal(await archiveSection.locator("table").count(), 1);
      assert.equal(await ordersSection.locator("table").count(), 1);
      assert.match(await page.locator('[data-ui="vision-navbar-title"]').innerText(), /Documents/);
      assert.equal(await documentsRoot.locator("h1").count(), 0, "Documents title is not duplicated in page content");
      assert.equal(await documentsRoot.getByText("No orders yet").count(), 1);
      assert.equal(await documentsRoot.getByText("Checklist lives on each job").count(), 1);
      assert.equal(await documentsRoot.getByText("Search the archive").count(), 1);
      const archiveSearch = archiveSection.locator('input[type="search"]');
      await archiveSearch.fill("x");
      await archiveSection.getByRole("button", { name: "Search" }).click();
      await page.waitForFunction(() =>
        document.querySelector('[data-documents-archive]')?.innerText.includes("Keep typing"));
      await archiveSearch.fill("no-match");
      await archiveSection.getByRole("button", { name: "Search" }).click();
      await page.waitForFunction(() =>
        document.querySelector('[data-documents-archive]')?.innerText.includes("No documents found"));

      const documentsBefore = await page.evaluate(() => Etalon.data.db.objednavky.length);
      const newOrderButton = ordersSection.getByRole("button", { name: "New order" });
      await newOrderButton.click();
      await page.waitForFunction(() => document.querySelector("#plocha")?.classList.contains("on"));
      await page.waitForFunction(() =>
        document.activeElement?.id === "documents-order-supplier" &&
        document.activeElement.getClientRects().length > 0);
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => document.activeElement?.id), "documents-order-supplier");
      const modalState = await page.evaluate(() => {
        const sheet = document.querySelector("#plocha");
        const app = document.querySelector(".papayai-vision-app");
        const view = document.querySelector(".view");
        return {
          role: sheet?.getAttribute("role"),
          modal: sheet?.getAttribute("aria-modal"),
          title: sheet?.getAttribute("aria-labelledby"),
          appInert: app?.inert,
          viewInert: view?.inert,
        };
      });
      assert.deepEqual(modalState, {
        role: "dialog",
        modal: "true",
        title: "plocha-nadpis",
        appInert: true,
        viewInert: true,
      });
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "documents-order-amount");
      const bodyFocus = await page.evaluate(() => {
        document.body.setAttribute("tabindex", "-1");
        document.body.focus();
        return {
          isBody: document.activeElement === document.body,
          activeTag: document.activeElement?.tagName,
          activeId: document.activeElement?.id,
          activeClass: typeof document.activeElement?.className === "string" ? document.activeElement.className : "",
          appInert: document.querySelector(".papayai-vision-app")?.inert,
        };
      });
      assert.equal(bodyFocus.isBody, true, `Body focus was lost: ${JSON.stringify(bodyFocus)}`);
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "documents-order-supplier");
      await page.evaluate(() => {
        document.body.setAttribute("tabindex", "-1");
        document.body.focus();
      });
      await page.keyboard.press("Shift+Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.innerText.trim()), "Back");
      await page.evaluate(() => document.body.removeAttribute("tabindex"));
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "documents-order-supplier");
      await page.keyboard.press("Shift+Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.innerText.trim()), "Back");
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "documents-order-supplier");
      const supplierField = page.locator("#plocha #documents-order-supplier");
      const amountField = page.locator("#plocha #documents-order-amount");
      await amountField.fill("10000");
      await page.locator('#plocha button[type="submit"]').click();
      await page.waitForFunction(() =>
        document.querySelector("#plocha [role=alert]")?.textContent.includes("Name the supplier first."));
      assert.equal(await page.evaluate(() => Etalon.data.db.objednavky.length), documentsBefore);
      assert.equal(await page.evaluate(() => document.activeElement?.id), "documents-order-supplier");
      await supplierField.fill("name");
      for (const invalidAmount of ["1e309", "9007199254740993", "0"]) {
        await amountField.fill(invalidAmount);
        await page.locator('#plocha button[type="submit"]').click();
        await page.waitForFunction(() =>
          document.querySelector("#plocha [role=alert]")?.textContent.includes("Enter a valid amount."));
        assert.equal(await page.evaluate(() => Etalon.data.db.objednavky.length), documentsBefore);
        assert.equal(await page.evaluate(() => document.activeElement?.id), "documents-order-amount");
      }
      await amountField.fill("10000");
      await page.locator('#plocha button[type="submit"]').click();
      await page.waitForFunction(before => Etalon.data.db.objednavky.length === before + 1, documentsBefore);
      const createdOrder = await page.evaluate(() => {
        const order = Etalon.data.db.objednavky[0];
        return { id: order.id, number: order.cislo, supplier: order.dodavatel, amount: order.castka };
      });
      assert.equal(createdOrder.supplier, "name");
      assert.equal(createdOrder.amount, 10000);
      assert.ok(createdOrder.number);
      await page.waitForFunction(() => !document.querySelector("#plocha")?.classList.contains("on"));
      assert.equal(await page.evaluate(() => document.activeElement?.innerText.trim()), "New order");
      await page.waitForFunction(number =>
        document.querySelector('[data-ui="vision-documents"]')?.innerText.includes(number), createdOrder.number);
      await archiveSearch.fill(createdOrder.number);
      await archiveSection.getByRole("button", { name: "Search" }).click();
      await page.waitForFunction(number =>
        document.querySelector('[data-documents-archive]')?.innerText.includes(number), createdOrder.number);
      assert.equal(await archiveSection.locator("table").count(), 1);
      assert.equal(await ordersSection.locator("table").count(), 1);

      const originalSheetAttributes = await page.locator("#plocha").evaluate(sheet => ({
        role: sheet.getAttribute("role"),
        modal: sheet.getAttribute("aria-modal"),
        title: sheet.getAttribute("aria-labelledby"),
        tabindex: sheet.getAttribute("tabindex"),
      }));
      await newOrderButton.click();
      await page.waitForFunction(() => document.querySelector("#plocha")?.classList.contains("on"));
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("#plocha")?.classList.contains("on"));
      const restoredSheetAttributes = await page.locator("#plocha").evaluate(sheet => ({
        role: sheet.getAttribute("role"),
        modal: sheet.getAttribute("aria-modal"),
        title: sheet.getAttribute("aria-labelledby"),
        tabindex: sheet.getAttribute("tabindex"),
      }));
      assert.deepEqual(restoredSheetAttributes, originalSheetAttributes);
      assert.equal(await page.evaluate(() => document.querySelector(".papayai-vision-app")?.inert), false);
      assert.equal(await page.evaluate(() => document.querySelector(".view")?.inert), false);
      assert.equal(await page.evaluate(() => Etalon.app.aktualni), "dokumenty");
      assert.equal(await page.evaluate(() => document.activeElement?.innerText.trim()), "New order");
      await page.evaluate(() => Etalon.app.plachta("Read-only", "<p>Nothing to change</p>"));
      await page.waitForFunction(() =>
        document.querySelector("#plocha")?.classList.contains("on") &&
        document.activeElement === document.querySelector("#plocha"));
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "plocha");
      await page.keyboard.press("Shift+Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "plocha");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("#plocha")?.classList.contains("on"));
      const restoredReadOnlyAttributes = await page.locator("#plocha").evaluate(sheet => ({
        role: sheet.getAttribute("role"),
        modal: sheet.getAttribute("aria-modal"),
        title: sheet.getAttribute("aria-labelledby"),
        tabindex: sheet.getAttribute("tabindex"),
      }));
      assert.deepEqual(restoredReadOnlyAttributes, originalSheetAttributes);
      assert.equal(await page.evaluate(() => document.activeElement?.innerText.trim()), "New order");


      await newOrderButton.click();
      await page.waitForFunction(() => document.querySelector("#plocha")?.classList.contains("on"));
      await page.evaluate(() => Etalon.app.jdi("zakazky"));
      await page.waitForFunction(() => Etalon.app.aktualni === "zakazky");
      await page.waitForFunction(() => !document.querySelector("#plocha")?.classList.contains("on"));
      assert.equal(await page.evaluate(() => document.querySelector(".papayai-vision-app")?.inert), false);
      assert.equal(await page.evaluate(() => document.querySelector(".view")?.inert), false);
      await page.waitForSelector('[data-ui="vision-jobs"]');
      await documentsLink.click();
      await page.waitForSelector('[data-ui="vision-documents"]');
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(overflow <= 2, `Documents route overflows at ${width}px: ${overflow}px`);
      }
      await page.setViewportSize({ width: 1400, height: 900 });
      await page.locator('[data-ui="vision-sidenav"] [data-route="zakazky"]').click();
      await page.waitForSelector('[data-ui="vision-jobs"]');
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
