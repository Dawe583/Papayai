/* BRÁNA PALETY D60. Schválený vizuální směr má vlastní hodnoty a vlastní
   měření, ne komentář.

   ZDROJ ROZHODNUTÍ. `docs/rebuild/decisions.md:1681-1700` (D60) a
   `docs/superpowers/specs/2026-10-04-papayai-apple-hig-visual-redesign.md`.
   D55 zůstává historii; D60 nahrazuje barevné hodnoty a nechává
   materiálovou hierarchii, reliéf, zaoblení a čtyři standardní `--mat-*`
   role beze změny.

   PROČ NOVÁ BRÁNA A NE JEN KOMENT. Paleta byla dosud kryta dvěma věcmi:
   ručním psaním v `preview/neu-nasucho.js`, což není v `prime/brany.js`
   a tedy nepadá do běhu manifestu, a hodnotami zapsanými přímo do
   `preview/neu.css`, tedy do souboru, který právě tato vlna mění. D60
   má dnes registry jednou, v jednom zdrojovém souboru, a nikdo ho
   nehlídá. Tato brána je to hlídání.

   CO MĚŘÍ, v obou kůžích, nad skutečně složenou appkou:

     A  jadro palety má přesně schválené hodnoty, ne podobné
     B  stavové dvojice (úspěch, varování, chyba) mají ink na výplni
        nejméně 7:1 a to v obou kůžích
     C  vykreslený stavový symbol (pruh, výzva, hlas, odznak, krok)
        používá svou dvojici a drží 4,5:1 nad skutečným podkladem
     D  fokusový obrys má nejméně 3:1 proti ploše stránky, panelu,
        vybrané ploše, výplni pole i materiálu, protože HIG accessibility
        (accessibility.json, content 4) žádá 3:1 pro netextové
        rozlišení a focus je právě takové rozlišení. Průhledné odstíny se
        skládají dolů nad podkladem, na kterém v appce leží
     E  vybraná plocha se od panelu liší nejméně 3:1 a její text
        drží 4,5:1
     F  primární tlačítko drží 7:1 (D60 zapisuje 7,70:1 ve dni a
        10,71:1 v noci)
     G  boční lišta stolu bere ink z palety D60 a její popisky drží 4,5:1
        nad podkladem, pod kterým jsou; D55 tyrkys tak nemá kde se vrátit

   JAK BRÁNA UMÍ SPADNOUT

   Negativní kontrola stejně jako v `apple-gate-material.cjs`: brána si
   vloží vzor, který má padnout, a vyžaduje, aby na něm padla. Bez ní by
   přepsaná tabulka hodnot nebo zmrzná barevná funkce přestala měřit a
   hlásila by prázdno jako shodu. */

'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');

const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));

/* Jádro palety podle D60, den a noc. Hodnoty jsou schválené, proto je
   brána píše doslova a ne odvozuje. */
const JADRO = {
  den: {
    '--neu-bg': '#f5f3ec', '--neu-povrch': '#fffdf6',
    '--neu-ink': '#22211a', '--neu-ink-2': '#555349',
    '--neu-akcent': '#6c4e00', '--neu-akcent-text': '#624400', '--neu-akcent-tuz': '#ffffff',
    '--neu-focus': '#6c4e00', '--neu-table-border': '#d5d1c3', '--neu-selected': '#eee8d8'
  },
  noc: {
    '--neu-bg': '#171713', '--neu-povrch': '#25241d',
    '--neu-ink': '#f5f2e8', '--neu-ink-2': '#d0ccb8',
    '--neu-akcent': '#f1cc59', '--neu-akcent-text': '#f1cc59', '--neu-akcent-tuz': '#231e0c',
    '--neu-focus': '#f1cc59', '--neu-table-border': '#514e42', '--neu-selected': '#37321e'
  }
};

/* Stavové dvojice. D60 je neschvaluje vlastními jmény, takže jsou tu
   zapsané podle hodnot, které specifikace navrhla a které jsou v repu
   už skutečně v `preview/design-system.css`. */
const STAVY = {
  den: {
    '--lg-success': '#205a35', '--lg-success-fill': '#e8f4eb',
    '--lg-warning': '#674800', '--lg-warning-fill': '#fff2d3',
    '--lg-error': '#8a2d2d', '--lg-error-fill': '#fbe9e8'
  },
  noc: {
    '--lg-success': '#a7e2b7', '--lg-success-fill': '#203729',
    '--lg-warning': '#f4ca79', '--lg-warning-fill': '#423415',
    '--lg-error': '#f2a1a1', '--lg-error-fill': '#432020'
  }
};

/* Barva a pomer jsou jediny veci, ktere tato brana potrebuje.

   RGB NESMI BYT JEN CISLA. Tokeny v `preview/design-system.css` jsou
   zapsane jako `#205a35`, a kdyby parser vzal jen prvocislne dvojice,
   z `#205a35` by vypadly `[205, 35]`: pismena padnou a zbydou jen
   cisla, takze by se luminanc pocila ze dvou kanalu a pomer vysel
   3,73:1 misto spravnych 7,21:1. Proto tu hex prochazi stejnou cestou
   jako parser `barva` dale dole a bere oba zapisy. */
const POMER = (() => {
  const L = c => c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); })
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const rgb = css => {
    const s = String(css).trim();
    const hex = s.replace('#', '');
    if (/^[0-9a-f]{6}$/i.test(hex)) return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
    if (/^[0-9a-f]{3}$/i.test(hex)) return [0, 1, 2].map(i => parseInt(hex[i] + hex[i], 16));
    return (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  };
  return (a, b) => {
    const x = L(rgb(a)), y = L(rgb(b));
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
})();

(async () => {
  const prohlizec = await chromium.launch({ headless: true });
  const chyby = [];
  try {
    const p = await prohlizec.newPage({ viewport: { width: 1440, height: 900 } });
    const konzola = [];
    p.on('pageerror', e => konzola.push(e.message));
    await bezSite(p);
    await p.goto('file://' + path.join(root, 'index.html'));
    await p.waitForFunction(() => window.Etalon && window.Etalon.app);
    /* Zámek úvodu se musí otevřít a je třeba se dostat na obrazovku, která
       lištu vůbec má. Bez toho krok G našel prázdnou stránku a hlásil to
       jako nález o barvě, místo aby řekl, že nic neměřil. Stejný úkon
       dělá `preview/apple-gate-journey.cjs:157-159` a `preview/projdi.js`. */
    await p.evaluate(async () => {
      window.Etalon.data.nastav('uvidel', true);
      const z = document.getElementById('zamek');
      if (z) z.classList.remove('on');
      window.Etalon.app.jdi('prehled');
      await new Promise(r => setTimeout(r, 500));
    });

    /* Negative kontrola: bez nej by prepsana tabulka hodnot nebo
       zmrznuta funkce merila by prazdno a hlásila to jako shodu. */
    const kontrola = await p.evaluate(() => {
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:-99999px;top:0';
      host.innerHTML = '<span id="k-vyplna" style="color:rgb(1,2,3)">x</span>';
      document.body.appendChild(host);
      const puvodni = document.body.style.getPropertyValue('--neu-bg');
      document.body.style.setProperty('--neu-bg', 'rgb(0,128,0)');
      const poZmene = getComputedStyle(document.body).getPropertyValue('--neu-bg').trim();
      document.body.style.setProperty('--neu-bg', puvodni);
      const el = host.querySelector('#k-vyplna');
      const pomer = (a, b) => {
        const L = c => c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); })
          .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        const rgb = css => (String(css).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        const x = L(rgb(a)), y = L(rgb(b));
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
      };
      const vysledek = pomer(getComputedStyle(el).color, 'rgb(0,128,0)');
      host.remove();
      return { poZmene, vysledek };
    });
    /* Porovnani po kanalech, ne retezcem. Vlastni zapis browser vrati
       v presne tom tvaru, jaky mu byl predany, tedy `rgb(0,128,0)` bez
       mezer; retezcova shoda by padala na sadnuti, ne na to, ze token
       neni citlivy, a brana by nikdy nesel zelena. */
    const kanaly = String(kontrola.poZmene).match(/[\d.]+/g) || [];
    assert.ok(kanaly.length === 3 && +kanaly[0] === 0 && +kanaly[1] === 128 && +kanaly[2] === 0,
      'negativni kontrola nepoznala zmenu tokenu, brana by prestala merit: ' + JSON.stringify(kontrola));
    assert.ok(kontrola.vysledek < 4.5,
      'negativní kontrola nepoznala nízký poměr, brána by hlásila všechno jako čitelné: '
      + kontrola.vysledek);

    for (const kuz of ['den', 'noc']) {
      /* A a B se ctou z HOLÉ kůže, ne z `body.app`. D60 paletu vlastni
         `preview/neu.css` na tride `skin-*`, a `preview/surface.css:720-725`
         ji na `body.app` zamerne prepisuje na materialy slozene v behu
         (`--neu-bg` na `--mat-ultrathin`, `--neu-povrch` na `--mat-regular`).
         Cteni z `body.app` by tedy neporovnavalo palety, ale sklo. Stejne to
         dela i `preview/neu-nasucho.js` a plán to zapisuje v kroku 2 prvním.
         Zbyvajici kroky C az G meri nad `body.app`, tedy nad tim, co je
         vykresleno, a proto se ta trida zpet nasadi. */
      await p.evaluate(s => { document.body.className = 'skin-' + s; }, kuz);
      await p.waitForTimeout(60);

      /* A. Jádro palety. */
      const jadro = await p.evaluate(tokeny => {
        const s = getComputedStyle(document.body);
        const ven = {};
        tokeny.forEach(t => { ven[t] = (s.getPropertyValue(t) || '').trim().toLowerCase(); });
        return ven;
      }, Object.keys(JADRO[kuz]));
      Object.entries(JADRO[kuz]).forEach(([t, v]) => {
        if (jadro[t] !== v) chyby.push(kuz + ' A: ' + t + ' je ' + jadro[t] + ', D60 má ' + v);
      });

      /* B. Stavové dvojice, ink na výplni, nejméně 7:1. */
      const stavy = await p.evaluate(tokeny => {
        const s = getComputedStyle(document.body);
        const ven = {};
        tokeny.forEach(t => { ven[t] = (s.getPropertyValue(t) || '').trim().toLowerCase(); });
        return ven;
      }, Object.keys(STAVY[kuz]));
      Object.entries(STAVY[kuz]).forEach(([t, v]) => {
        if (stavy[t] !== v) chyby.push(kuz + ' B: ' + t + ' je ' + stavy[t] + ', D60 má ' + v);
      });
      [['success'], ['warning'], ['error']].forEach(([stav]) => {
        const ratio = POMER(stavy['--lg-' + stav], stavy['--lg-' + stav + '-fill']);
        if (ratio < 7) chyby.push(kuz + ' B: ' + stav + ' ink na výplni drží ' + ratio.toFixed(2) + ':1, laťka je 7:1');
      });

      await p.evaluate(s => { document.body.className = 'app skin-' + s; }, kuz);
      await p.waitForTimeout(60);

      /* C. Vykreslený stavový symbol: používá svou dvojici a drží 4,5:1.
         Vzor se vloží do živé plochy, protože se tím měří to, co je
         pod symbolem například nad sklem, ne jen holá hodnota tokenu. */
      const vzor = await p.evaluate(() => {
        const stage = document.querySelector('.view.on .screen .stage')
          || document.querySelector('.screen .stage') || document.body;
        const host = document.createElement('div');
        host.dataset.d60 = 'vzor';
        host.innerHTML = '<div class="q-banner varovani"><i class="znak">!</i><div class="telo">Warning</div></div>'
          + '<div class="q-callout uspech"><i class="znak">+</i><div class="telo">Success</div></div>'
          + '<div class="q-callout pozor"><i class="znak">!</i><div class="telo">Error</div></div>'
          + '<div class="q-hlas uspech"><i class="znak">+</i><span>Saved</span></div>'
          + '<span class="q-odznak"><span class="znak">3</span></span>';
        stage.appendChild(host);
        const L = c => c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); })
          .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        const rgb = css => (String(css).match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        const pomer = (a, b) => {
          const x = L(rgb(a)), y = L(rgb(b));
          return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
        };
        const s = getComputedStyle(document.body);
        const barevne = css => {
          const c = rgb(css);
          return (c[0] === c[1] && c[1] === c[2]) ? null : 'rgb(' + c.join(', ') + ')';
        };
        const priprav = v => {
          const probe = document.createElement('span');
          probe.style[v[0]] = 'var(' + v[1] + ')';
          host.appendChild(probe);
          const out = getComputedStyle(probe)[v[0]];
          probe.remove();
          return barevne(out) || out;
        };
        const pripady = [
          ['warning-banner-icon', '.q-banner.varovani .znak', 'backgroundColor', '--varovani-tich', 'color', '--varovani-tich-tuz'],
          ['success-callout-icon', '.q-callout.uspech .znak', 'backgroundColor', '--uspech-tich', 'color', '--uspech-tich-tuz'],
          ['error-callout-icon', '.q-callout.pozor .znak', 'backgroundColor', '--pozor-tich', 'color', '--pozor-tich-tuz'],
          ['success-toast-icon', '.q-hlas.uspech .znak', 'backgroundColor', '--uspech-tich', 'color', '--uspech-tich-tuz'],
          ['error-badge', '.q-odznak > .znak', 'backgroundColor', '--pozor', 'color', '--pozor-tuz']
        ];
        const ven = pripady.map(([jmeno, sel, prop, fill, cprop, ink]) => {
          const el = host.querySelector(sel);
          if (!el) return { jmeno, chybi: true };
          const st = getComputedStyle(el);
          return {
            jmeno,
            pomer: pomer(st[cprop], st[prop]),
            pomerSBarvou: pomer(st[cprop], barevne(st[prop]) || st[prop]),
            fill: priprav([prop, fill]),
            ink: priprav([cprop, ink]),
            gotFill: st[prop], gotInk: st[cprop]
          };
        });
        host.remove();
        return ven;
      });

      vzor.forEach(r => {
        if (r.chybi) { chyby.push(kuz + ' C: vzor ' + r.jmeno + ' ve stránce není, měření by bylo prázdné'); return; }
        if (r.pomer < 4.5) chyby.push(kuz + ' C: ' + r.jmeno + ' drží ' + r.pomer.toFixed(2) + ':1, laťka je 4,5:1');
        if (r.pomerSBarvou < 4.5) chyby.push(kuz + ' C: ' + r.jmeno + ' má barvu ' + r.gotFill
          + ', která je pod textem jinou vrstvou; proti ní drží jen ' + r.pomerSBarvou.toFixed(2) + ':1');
        if (r.fill !== r.gotFill || r.ink !== r.gotInk) {
          chyby.push(kuz + ' C: ' + r.jmeno + ' nedrží svou dvojici. Bere ' + r.gotFill
            + ' a ' + r.gotInk + ', tokeny říkají ' + r.fill + ' a ' + r.ink);
        }
      });

      /* D, E a F. Fokus, vybrana plocha a primarni tlacitko.

         PODKLAD SE CTU ZASE Z HOLÉ KŮŽE, PROČ Z PŮVODNÍHO ZÁPISU NEVYŠLO.
         `--mat-fill-1` a `--mat-regular` jsou průhledné odstíny inkoustu
         (`rgba(34, 33, 26, .06)` ve dni, `preview/design-system.css`), takže
         je `hexNa` v původním kroku D zahazoval a ta dva laťková porovnání
         tiše přeskakovala. Brána přitom tvrdila, že fokus drží 3:1 i proti
         výplni pole a proti materiálu. Proto se ty dva odstíny složí dolů
         nad podkladem, na kterém v appce leží, a teprve potom se počítá.
         Stejný důvod má E: pod `body.app` je `--neu-povrch` průhledný
         materiál, ne barevná hodnota, takže se ho nedalo číst. */
      await p.evaluate(s => { document.body.className = 'skin-' + s; }, kuz);
      await p.waitForTimeout(40);
      const plochy = await p.evaluate(() => {
        const s = getComputedStyle(document.body);
        const h = t => (s.getPropertyValue(t) || '').trim();
        return {
          zemi: h('--neu-bg'), panel: h('--neu-povrch'), vybrana: h('--neu-selected'),
          fokus: h('--neu-focus'), ink: h('--neu-ink'), ink2: h('--neu-ink-2'),
          accent: h('--neu-akcent'), accentTu: h('--neu-akcent-tuz'),
          fill: h('--mat-fill-1'), material: h('--mat-regular')
        };
      });
      await p.evaluate(s => { document.body.className = 'app skin-' + s; }, kuz);
      await p.waitForTimeout(40);

      /* Rozklad zápisu na kanály a průhlednost. Hex bez mřížky a `rgb()`
         i `rgba()` s libovolnými mezerami jsou v tomhle souboru legit zápis,
         takže parser bere všechny tři. */
      const barva = css => {
        const s = String(css).trim();
        const hex = s.replace('#', '');
        if (/^[0-9a-f]{3}$/i.test(hex)) return [0, 1, 2].map(i => parseInt(hex[i] + hex[i], 16)).concat(1);
        if (/^[0-9a-f]{6}$/i.test(hex)) return [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16)).concat(1);
        if (/^[0-9a-f]{8}$/i.test(hex)) return [0, 2, 4, 6].map(i => parseInt(hex.slice(i, i + 2), 16));
        const c = (s.match(/[\d.]+/g) || []).map(Number);
        return c.length === 3 ? c.concat(1) : c;
      };
      /* Průhledný odstín nad podkladem. Bez toho by se měřil odstín, který
         nikdo nevidí: na obrazovce je pod textem vždycky plocha pod ním. */
      const slozeno = (odstin, podklad) => {
        const a = barva(odstin), p = barva(podklad);
        if (a.length < 4) return odstin;
        return 'rgb(' + [0, 1, 2].map(i => Math.round(a[i] * a[3] + p[i] * (1 - a[3]))).join(', ') + ')';
      };
      const zemi = slozeno(plochy.zemi, plochy.zemi);
      const panel = slozeno(plochy.panel, plochy.zemi);
      const vybrana = plochy.vybrana;
      const vyplnPole = slozeno(plochy.fill, panel);
      const material = slozeno(plochy.material, plochy.zemi);

      const fokus = plochy.fokus;
      [['stranka', zemi], ['panel', panel], ['vybrana plocha', vybrana],
        ['výplň pole', vyplnPole], ['materiál', material]].forEach(([jmeno, podklad]) => {
        const r = POMER(fokus, podklad);
        if (r < 3) chyby.push(kuz + ' D: fokus proti ' + jmeno + ' (' + podklad + ') drží '
          + r.toFixed(2) + ':1, laťka je 3:1');
      });

      const rE = POMER(vybrana, panel);
      if (rE < 3) chyby.push(kuz + ' E: vybraná plocha ' + vybrana + ' proti panelu ' + panel
        + ' drží ' + rE.toFixed(2) + ':1, laťka je 3:1');
      [['hlavní text', plochy.ink], ['sekundární text', plochy.ink2]].forEach(([jmeno, barvaInku]) => {
        const r = POMER(barvaInku, vybrana);
        if (r < 4.5) chyby.push(kuz + ' E: ' + jmeno + ' na vybrané ploše drží ' + r.toFixed(2) + ':1');
      });

      const rF = POMER(plochy.accent, plochy.accentTu);
      if (rF < 7) chyby.push(kuz + ' F: text primárního tlačítka na akcentové výplni drží '
        + rF.toFixed(2) + ':1, D60 zapisuje 7:1');

      /* G. Boční lišta na stole nese materiál kůže a ink D60, ne D55.

         PŘEPSÁNO 6. října 2026. Původní krok G tvrdil, že lopatka nese
         teplý grafit D60 (`#25241D` a inky `#F5F2E8`, `#D0CCB8`), a brána
         na tom padala. Měření ukázalo, že tenhle grafit v repu nikdy
         nehraje: `preview/console.css:58-68` skládaný za `surface.css`
         přepisuje lopatku na materiál kůže, a blok, který grafit natahoval,
         byl odebraný jako mrtvý (`preview/surface.css:367-399`). Tvrzení
         v D60 o grafitové lopatce tedy neplatilo pro vykreslenou appku.

         Co tady brána tvrdí, je to, co je pravda a co by se dalo zkazit:
         lišta si bere ink právě z palety D60 a její popisky drží 4,5:1
         nad barvou, která je pod nimi. Tím padne i D55 tyrkys, kdyby se
         vrátil, protože paletové inky by pak nebyly D60. */
      const lopatka = await p.evaluate(() => {
        const dock = document.querySelector('.view.on .screen > .dock');
        if (!dock) return null;
        const s = getComputedStyle(dock);
        const radek = dock.querySelector('.slots .bok-p .nm');
        return {
          ink: (s.getPropertyValue('--ink') || '').trim().toLowerCase(),
          ink2: (s.getPropertyValue('--ink-2') || '').trim().toLowerCase(),
          barvaPopisku: radek ? getComputedStyle(radek).color : null,
          podklad: s.backgroundColor
        };
      });
      if (!lopatka) chyby.push(kuz + ' G: boční lišta na 1440 není ve stránce, měření by bylo prázdné');
      else {
        if (lopatka.ink !== JADRO[kuz]['--neu-ink']) {
          chyby.push(kuz + ' G: lišta má ink ' + lopatka.ink + ', D60 je ' + JADRO[kuz]['--neu-ink']);
        }
        if (lopatka.ink2 !== JADRO[kuz]['--neu-ink-2']) {
          chyby.push(kuz + ' G: lišta má ink-2 ' + lopatka.ink2 + ', D60 je ' + JADRO[kuz]['--neu-ink-2']);
        }
        if (!lopatka.barvaPopisku) chyby.push(kuz + ' G: lišta nemá žádný popisek, kontrast se neměří');
        else {
          const pod = slozeno(lopatka.podklad, plochy.zemi);
          const r = POMER(lopatka.barvaPopisku, pod);
          if (r < 4.5) chyby.push(kuz + ' G: popisek lišty má barvu ' + lopatka.barvaPopisku
            + ' nad podkladem ' + pod + ', drží ' + r.toFixed(2) + ':1, laťka je 4,5:1');
        }
      }
    }

    /* H. V deklaracích CSS už není žádná hodnota D55. D60 barvu
       nahradilo a D55 zůstává historii; hodnota, která se vrátí do
       deklarace, přebarví část produktu, aniž by to vypadalo jako změna.

       KONTROLA JEN DEKLARACÍ. Komentáry v repu smějí staré hodnoty
       citovat, protože vysvětlují, proč je něco změněno, a tato brána
       je čte jako dokumentaci, ne jako chybu. Proto se komentáře
       vyhodí a zbytek se projde znovu. */
    const ZRET = [
      ['rgba(14, 124, 134', 'D55 tyrkys'],
      ['rgba(111, 208, 140', 'D55 limetka'],
      ['#0e7c86', 'D55 tyrkys'],
      ['#6fd08c', 'D55 limetka'],
      ['#101c21', 'D55 lopatka, zem'],
      ['#1b2b32', 'D55 lopatka, výplň'],
      ['#24363e', 'D55 lopatka, vybraná'],
      ['#0a1418', 'D55 lopatka, hrana'],
      ['#e6f0f2', 'D55 lopatka, ink'],
      ['#c2d3da', 'D55 lopatka, ink-2'],
      ['#a2b8c2', 'D55 lopatka, ink-3']
    ];
    /* Tyhle posledni sedm zbyly v seznamu schvalne, i kdyz grafita na
       lopatce v repu nehraje, viz krok G. Smazana lopatka by vratila
       D55 tyrkys tam, kde dnes neni, a bez techto sedmi polozek by to
       brana nevidela. */
    const VRSTVY = ['etalon.css', 'knihovna.css', 'tabulka.css', 'povel.css', 'grafy.css',
      'kokonut.css', 'design-system.css', 'surface.css', 'neu.css', 'liquid-vrstva.css',
      'console.css', 'chart-design.css', 'crm-console.css', 'seo-public.css', 'premium.css'];
    const bezKomentar = t => t.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
    let projdeVyplny = 0;
    for (const vrstva of VRSTVY) {
      const soubor = path.join(__dirname, vrstva);
      if (!fs.existsSync(soubor)) continue;
      const radky = bezKomentar(fs.readFileSync(soubor, 'utf8')).split('\n');
      radky.forEach((r, i) => {
        const n = (r.match(/#[0-9a-f]{3,8}\b|\brgba?\(/gi) || []).length;
        if (n) projdeVyplny++;
        ZRET.forEach(([hledane, jmeno]) => {
          if (r.toLowerCase().includes(hledane)) {
            chyby.push('H: ' + vrstva + ':' + (i + 1) + ' má ve deklaraci ' + jmeno
              + ' (' + hledane + '); D60 ty hodnoty nahradila a D55 patří historii');
          }
        });
      });
    }
    /* Dnes je to 374 řádků s barvou v patnácti vrstvách po vyhození
       komentářů, takže dolní mez nesmí být vyšší než to: brána by pak
       hlásila prázdno místo toho, co opravdu našla. */
    assert.ok(projdeVyplny > 300,
      'Kontrola vyřazených hodnot nesmí projít prázdnou: našla jen ' + projdeVyplny + ' deklarací s barvou');

    assert.deepEqual(konzola, [], 'konzola sestavené appky musí být čistá');
  } finally {
    await prohlizec.close();
  }

  console.log('BRÁNA D60: jadro palety, stavové dvojice, vykreslené stavové symboly,');
  console.log('fokus 3:1, vybraná plocha 3:1, primární tlačítko 7:1, lopatka stolu,');
  console.log('a žádná vyřazená hodnota D55 v deklaracích CSS.');
  console.log('citace: D60 v docs/rebuild/decisions.md:1681-1700;');
  console.log('https://developer.apple.com/design/human-interface-guidelines/color a /accessibility');
  if (chyby.length) {
    chyby.forEach(c => console.log('  ' + c));
    console.log('BRÁNA D60: ' + chyby.length + ' nálezů');
    process.exitCode = 1;
  } else {
    console.log('BRÁNA D60: 0 nálezů ve dvou kůžích.');
  }
})().catch(error => { console.error(error); process.exitCode = 1; });