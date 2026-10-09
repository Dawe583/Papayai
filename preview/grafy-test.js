/* Cílené regrese grafů: skutečné SVG, klávesnice, dotyk a shoda rozměrů.
   node preview/grafy-test.js (playwright z node_modules) */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

/* Matice Machado et al., IEEE TVCG 15(6), 2009, DOI 10.1109/TVCG.2009.113,
   s parametrem severity 1.0 simulují protanopii, deuteranopii a tritanopii.
   Tah se měří nad plochou i po simulaci; 3:1 je mez netextové grafiky
   dle WCAG 2.2, SC 1.4.11. */
const CVD_MATRICES = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.011820, 0.042940, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]]
};
function linearSrgb(value) {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
function srgbChannel(value) {
  const v = Math.max(0, Math.min(1, value));
  return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
}
function contrastRatio(foreground, background) {
  const luminance = rgb => {
    const [r, g, b] = rgb.map(linearSrgb);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}
function simulateCvd(rgb, matrix) {
  const linear = rgb.map(linearSrgb);
  return matrix.map(row => srgbChannel(row.reduce((sum, value, i) => sum + value * linear[i], 0)));
}

/* Čtyři obrazce, které mají vlastní kresbu, ale žádnou druhou cestu k
   hodnotě: pořadí na radaru, dva prstence a denní mřížka. Jejich volby
   se skládají v modulech, ne tady, takže se berou ze zdroje modulu a
   kreslí skutečným rendererem. Stejný idiom jako
   preview/apple-inputs-regression-test.cjs:10-23: funkce se vytne podle
   svých vlastních závorek, zkompiluje a dostane jména, která potřebuje.
   Datum a jeho tvary jsou ze skutečného data.js, ne z náhrady, takže
   řetězce níže jsou řetězce, které appka vykreslí. */
const vm = require('node:vm');
const modul = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
function tvorba(kod, jmeno) {
  const zacatek = kod.search(new RegExp('function ' + jmeno + '\\('));
  assert.ok(zacatek >= 0, jmeno + ' je deklarovana v modulu');
  for (let konec = kod.indexOf('}', zacatek); konec >= 0; konec = kod.indexOf('}', konec + 1)) {
    const kus = kod.slice(zacatek, konec + 1);
    try { new vm.Script('(' + kus + ')'); return kus; } catch (_) {}
  }
  throw new Error('Konec funkce ' + jmeno + ' nenalezen');
}
function volby(kod, jmena, kontext) {
  return vm.runInNewContext(jmena.map(j => tvorba(kod, j)).join('\n')
    + '\n({' + jmena.join(',') + '})', kontext);
}
function konstanta(kod, jmeno) {
  const zacatek = kod.indexOf('var ' + jmeno + ' = ');
  assert.ok(zacatek >= 0, jmeno + ' existuje');
  return vm.runInNewContext(kod.slice(zacatek, kod.indexOf(';', zacatek) + 1) + '\n' + jmeno);
}
const DATA = (() => {
  const c = { window: { Etalon: {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    Date, TextEncoder, console, setTimeout: () => 0, clearTimeout() {} };
  vm.createContext(c);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'esc.js'), 'utf8'), c);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8'), c);
  return c.window.Etalon.data;
})();
const ESC = require('./esc.js');
const RADAR = modul('moduly/90-radar.js');
const OBCHOD = modul('moduly/40-obchod.js');
const KALENDAR = modul('moduly/65-kalendar.js');
const GRAF = modul('moduly/05-graf.js');
const CLIENT_PROFILE_FIXTURE = { osy: ['Revenue', 'On time', 'Jobs', 'Age', 'Warmth'], hodnoty: [80, 70, 50, 20, 90] };
let clientRadarCall = null;
const CLIENT_RADAR_OWNER = volby(OBCHOD, ['p', 'pavucinaProfilu'], {
  D: { profilKlienta: () => CLIENT_PROFILE_FIXTURE },
  kresba: (host, name, data, options) => {
    clientRadarCall = { name, data, options };
    return true;
  }
});
CLIENT_RADAR_OWNER.pavucinaProfilu({ querySelector: () => ({}) }, { id: 'fixture' });
assert.equal(clientRadarCall.name, 'pavucina');
assert.deepEqual(Array.from(clientRadarCall.data.osy), CLIENT_PROFILE_FIXTURE.osy);
assert.deepEqual(Array.from(clientRadarCall.data.rady[0].hodnoty), CLIENT_PROFILE_FIXTURE.hodnoty);
assert.equal(clientRadarCall.options.popis, 'Client profile');
assert.equal(clientRadarCall.options.souhrn,
  'Scores range from 0 to 100. Higher scores indicate more of each measure.');
assert.deepEqual(JSON.parse(JSON.stringify(clientRadarCall.options.tabulka)),
  CLIENT_PROFILE_FIXTURE.osy.map((popis, i) => ({ popis, hodnota: CLIENT_PROFILE_FIXTURE.hodnoty[i] })));
assert.equal(clientRadarCall.options.nadpisTabulky, 'Client profile scores (0 to 100)');
const SEO_JISKRA = volby(RADAR, ['seoJiskraVolby'], { D: DATA }).seoJiskraVolby;
const SEO_RADEK = volby(RADAR, ['seoRadekSlova'],
  { esc: ESC, D: DATA, SEO_ZAMERY: konstanta(RADAR, 'SEO_ZAMERY') }).seoRadekSlova;
const KAL_MRIZKA = volby(KALENDAR, ['tecky', 'jmenoDne', 'mrizka'], {
  D: DATA, esc: ESC,
  DRUH: konstanta(KALENDAR, 'DRUH'), VYZNAM: konstanta(KALENDAR, 'VYZNAM'),
  pohled: 'mesic', mesic: new Date(2026, 7, 1), vybranyDen: '',
  window: { Etalon: { graf: { stupenHustoty: volby(GRAF, ['stupenHustoty'],
    { HUSTOTA_PEVNE: konstanta(GRAF, 'HUSTOTA_PEVNE') }).stupenHustoty } } }
});
/* Tenhle kus běží v okně, ne ve vm: prstencové funkce z modulu neznají
   data.js, jen Etalon.kresba, a hostitele si hledají samy. Schování za
   jednu funkci drží jejich volná jména uvnitř, ne v window. */
const OBCHOD_V_OKNE = '(function(){\n'
  + 'var D = window.Etalon.data;\n'
  + 'var JISKRA_MESICU = 12;\n'
  + 'var esc = window.testEsc;\n'
  + 'var cislo = window.testCislo;\n'
  + 'function jehoZakazky() { return { job1: true }; }\n'
  + 'function p(el, klic) { return el.querySelector(\'[data-p="\' + klic + \'"]\'); }\n'
  + ['mesicniObrat', 'popiskyMesicu', 'jiskraKlienta', 'kresliJiskryKlientu',
    'prstenecBezDat', 'prstenecDilySlibu', 'kresliPrstenecSlibu', 'prstenecSegmentu', 'kresliSegmentDonut']
    .map(j => tvorba(OBCHOD, j)).join('\n') + '\n'
  + 'window.obchodOkno = { jiskraKlienta: jiskraKlienta, kresliJiskryKlientu: kresliJiskryKlientu, kresliPrstenecSlibu: kresliPrstenecSlibu, kresliSegmentDonut: kresliSegmentDonut };\n'
  + '})();';
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent('<body class="app skin-den liquid"><div class="view"><div class="screen s-kasa"><div class="stage"><div class="console-layout"><div id="palette-surface" class="console-main"><div id="palette-lines" class="graf-host graf-instrument"></div></div></div></div></div></div><div id="line"></div><div id="line-accessibility"></div><div id="spark"></div><div id="spark-auto"></div><div id="gauge"></div><div id="hist"></div><div id="hist-accessibility"></div><div id="empty"></div><div id="legend"></div><div class="graf"><div id="bars" class="bars"></div></div></body>');
    await page.addStyleTag({ path: path.join(__dirname, 'etalon.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'knihovna.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'grafy.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'design-system.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'surface.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'neu.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'liquid-vrstva.css') });
    await page.addStyleTag({ path: path.join(__dirname, 'console.css') });
    await page.addStyleTag({ content: 'body{padding:0;margin:0}body>div{margin-bottom:24px;max-width:100%}#palette-surface{width:100%;padding:12px 0 4px}#palette-lines{height:256px;--graf-pas:256px}#bars{height:74px;--graf-pas:74px;--graf-zaklad:20px}#bars>div{width:24px;height:40px}' });
    await page.evaluate(() => { window.Etalon = {}; });
    await page.addScriptTag({ path: path.join(__dirname, 'moduly/05-graf.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'vendor/floating-ui/core-1.8.0.umd.min.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'vendor/floating-ui/dom-1.8.0.umd.min.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'pohyb.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'kresba.js') });
    await page.addScriptTag({ path: path.join(__dirname, 'kresby.js') });
    await page.addStyleTag({ path: path.join(__dirname, 'chart-design.css') });
    const chartCss = ['chart-design.css', 'grafy.css'].map(file =>
      fs.readFileSync(path.join(__dirname, file), 'utf8')).join('\n')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    const retiredChartColors = ['#f7fafb', '#16232b', '#2e4450', '#0b6a74', '#0e7c86', '#6fd08c'];
    assert.deepEqual(retiredChartColors.filter(color => chartCss.toLowerCase().includes(color)), [],
      'Chart styles must not retain active D55 palette literals');
    const chartMeasurements = await page.evaluate(() => {
      const results = {};
      for (const skin of ['den', 'noc']) {
        document.body.className = 'app skin-' + skin + ' liquid';
        const style = getComputedStyle(document.body);
        results[skin] = Object.fromEntries(['paper', 'ink', 'label', 'primary', 'series-2', 'series-3', 'series-4']
          .map(name => [name, style.getPropertyValue('--chart-' + name).trim()]));
        for (const [chartName, neuName] of [['paper', 'povrch'], ['ink', 'ink'], ['label', 'ink-2'], ['primary', 'focus']]) {
          if (results[skin][chartName] !== style.getPropertyValue('--neu-' + neuName).trim()) {
            throw new Error('Chart ' + chartName + ' must follow the D60 token in ' + skin);
          }
        }
      }
      return results;
    });
    assert(!JSON.stringify(chartMeasurements).toLowerCase().includes('#0e7c86'),
      'Night chart series must not keep the retired D55 turquoise');
    const paletteMeasurements = {};
    for (const skin of ['den', 'noc']) {
      const raw = await page.evaluate(async skin => {
        const K = Etalon.kresba;
        const host = document.getElementById('palette-lines');
        const surface = document.getElementById('palette-surface');
        const names = ['Revenue', 'Forecast', 'Costs', 'Target'];
        const data = {
          rady: [
            { jmeno: names[0], hodnoty: [2, 18, 8] },
            { jmeno: names[1], hodnoty: [15, 8, 24] },
            { jmeno: names[2], hodnoty: [8, 22, 12] },
            { jmeno: names[3], hodnoty: [22, 14, 27] }
          ],
          popisky: ['Sep 1', 'Sep 2', 'Sep 3'],
          popis: 'Four series palette fixture', souhrn: 'Four series',
          jednotka: 'USD', obdobi: 'three dates'
        };
        document.body.className = 'app skin-' + skin + ' liquid';
        K.cara(host, data);
        host.getAnimations({ subtree: true }).forEach(animation => animation.finish());
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const rect = surface.getBoundingClientRect();
        const referencePoint = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        const fractions = [0.1, 0.3, 0.5, 0.7, 0.9];
        const colorCanvas = document.createElement('canvas');
        colorCanvas.width = colorCanvas.height = 1;
        const colorContext = colorCanvas.getContext('2d', { willReadFrequently: true });
        const colorBytes = css => {
          colorContext.clearRect(0, 0, 1, 1);
          colorContext.globalCompositeOperation = 'copy';
          colorContext.fillStyle = css;
          colorContext.fillRect(0, 0, 1, 1);
          colorContext.globalCompositeOperation = 'source-over';
          return Array.from(colorContext.getImageData(0, 0, 1, 1).data);
        };
        const series = names.map((name, index) => {
          const line = host.querySelector('svg.kresba path.cara.r' + index);
          const item = host.querySelector('.graf-legenda .kus[data-index="' + index + '"]');
          const swatch = item && item.querySelector('.vzorek');
          if (!line || !item || !swatch) return { name, missing: true };
          const style = getComputedStyle(line);
          let opacity = Number.parseFloat(style.strokeOpacity || '1');
          for (let element = line; element; element = element.parentElement) {
            opacity *= Number.parseFloat(getComputedStyle(element).opacity || '1');
          }
          const itemStyle = getComputedStyle(item);
          const swatchStyle = getComputedStyle(swatch);
          const rawPattern = swatchStyle.backgroundImage;
          const pattern = rawPattern
            .replace(/(?:rgba?|color)\([^)]*\)/g, 'color')
            .replace(/#[\da-f]{3,8}/gi, 'color');
          const swatchColor = rawPattern.match(/(?:rgba?|color)\([^)]*\)|#[\da-f]{3,8}/i)?.[0]
            || swatchStyle.backgroundColor;
          const legendColorMatchesLine = JSON.stringify(colorBytes(style.stroke)) ===
            JSON.stringify(colorBytes(swatchColor));
          const patternPositions = Array.from(pattern.matchAll(/(-?\d*\.?\d+)px/g), match => Number(match[1]));
          const itemRect = item.getBoundingClientRect();
          const swatchRect = swatch.getBoundingClientRect();
          const legendVisible = itemRect.width > 0 && itemRect.height > 0 &&
            swatchRect.width > 0 && swatchRect.height > 0 &&
            itemStyle.visibility === 'visible' && Number.parseFloat(itemStyle.opacity || '1') > 0 &&
            swatchStyle.visibility === 'visible' && Number.parseFloat(swatchStyle.opacity || '1') > 0;
          const length = line.getTotalLength();
          const matrix = line.getScreenCTM();
          const points = fractions.map(fraction => {
            const point = line.getPointAtLength(length * fraction);
            return {
              x: matrix.a * point.x + matrix.c * point.y + matrix.e,
              y: matrix.b * point.x + matrix.d * point.y + matrix.f
            };
          });
          return {
            name: item.querySelector('.jmeno')?.textContent.trim() || '',
            lineSeries: line.classList.contains('r' + index),
            legendSeries: swatch.classList.contains('r' + index),
            legendVisible,
            legendColorMatchesLine,
            stroke: style.stroke,
            opacity,
            dash: style.strokeDasharray,
            pattern,
            patternPositions,
            points
          };
        });
        return { referencePoint, series };
      }, skin);
      // Snímek podkladu bez SVG zachytí výsledné barvy těla, obrazovky i materiálu.
      const hideChart = await page.addStyleTag({ content: '#palette-lines > svg { visibility:hidden !important; }' });
      try {
        const screenshot = await page.screenshot({ type: 'png', scale: 'css' });
        paletteMeasurements[skin] = await page.evaluate(async ({ png, raw }) => {
          const image = new Image();
          image.src = 'data:image/png;base64,' + png;
          await image.decode();
          const captureCanvas = document.createElement('canvas');
          captureCanvas.width = image.naturalWidth;
          captureCanvas.height = image.naturalHeight;
          const capture = captureCanvas.getContext('2d', { willReadFrequently: true });
          capture.drawImage(image, 0, 0);
          const sx = image.naturalWidth / window.innerWidth;
          const sy = image.naturalHeight / window.innerHeight;
          const backgroundAt = point => {
            const x = Math.floor(point.x * sx);
            const y = Math.floor(point.y * sy);
            if (x < 0 || y < 0 || x >= captureCanvas.width || y >= captureCanvas.height) {
              throw new Error('Chart sample falls outside the app screenshot');
            }
            return Array.from(capture.getImageData(x, y, 1, 1).data).slice(0, 3);
          };
          const lineCanvas = document.createElement('canvas');
          lineCanvas.width = lineCanvas.height = 1;
          const context = lineCanvas.getContext('2d', { willReadFrequently: true });
          const composite = (foreground, opacity, background) => {
            context.clearRect(0, 0, 1, 1);
            context.globalAlpha = 1;
            context.globalCompositeOperation = 'copy';
            context.fillStyle = 'rgb(' + background.join(',') + ')';
            context.fillRect(0, 0, 1, 1);
            context.globalCompositeOperation = 'source-over';
            context.globalAlpha = opacity;
            context.fillStyle = foreground;
            context.fillRect(0, 0, 1, 1);
            context.globalAlpha = 1;
            return Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3);
          };
          const referenceBackground = backgroundAt(raw.referencePoint);
          const series = raw.series.map(item => {
            if (item.missing) return item;
            return {
              ...item,
              color: composite(item.stroke, item.opacity, referenceBackground),
              colorByPoint: item.points.map((point, index) => {
                const background = backgroundAt(point);
                return {
                  name: 'point-' + (index + 1),
                  background,
                  color: composite(item.stroke, item.opacity, background)
                };
              })
            };
          });
          return { referenceBackground, series };
        }, { png: screenshot.toString('base64'), raw });
      } finally {
        await hideChart.evaluate(style => style.remove());
      }
    }
    const paletteIssues = [];
    const paletteReadout = {};
    for (const skin of ['den', 'noc']) {
      const measured = paletteMeasurements[skin];
      const series = measured.series;
      const expectedNames = ['Revenue', 'Forecast', 'Costs', 'Target'];
      const expectedPatternPairs = [
        { dash: '1px', positions: [] },
        { dash: '0.02px, 0.014px', positions: [0, 4, 4, 7] },
        { dash: '0.004px, 0.014px', positions: [0, 1, 1, 5] },
        { dash: '0.02px, 0.01px, 0.004px, 0.01px', positions: [0, 5, 5, 8, 8, 10, 10, 13] }
      ];
      const colorKey = rgb => rgb ? rgb.map(Math.round).join(',') : 'missing';
      if (series.some(item => item.missing) ||
          JSON.stringify(series.map(item => item.name)) !== JSON.stringify(expectedNames) ||
          series.some(item => !item.lineSeries || !item.legendSeries || !item.legendVisible || !item.legendColorMatchesLine)) {
        paletteIssues.push(skin + ' line and legend colors or labels do not match');
      }
      const patternPairs = series.map(item => ({ dash: item.dash, positions: item.patternPositions }));
      if (JSON.stringify(patternPairs) !== JSON.stringify(expectedPatternPairs)) {
        paletteIssues.push(skin + ' line dash and legend pattern mapping changed: ' + JSON.stringify(patternPairs));
      }
      if (new Set(series.map(item => item.dash)).size !== 4) {
        paletteIssues.push(skin + ' line patterns are not unique: ' + JSON.stringify(series.map(item => item.dash)));
      }
      if (new Set(series.map(item => item.pattern)).size !== 4) {
        paletteIssues.push(skin + ' legend patterns are not unique: ' + JSON.stringify(series.map(item => item.pattern)));
      }
      if (new Set(series.map(item => colorKey(item.color))).size !== 4) {
        paletteIssues.push(skin + ' series colors are not unique: ' + JSON.stringify(series.map(item => item.color)));
      }
      console.log('D60 line-to-legend pattern map (' + skin + '): ' + JSON.stringify(
        series.map(({ name, dash, pattern }) => ({ name, dash, pattern }))));
      paletteReadout[skin] = {};
      for (const [vision, matrix] of [['normal', null], ...Object.entries(CVD_MATRICES)]) {
        paletteReadout[skin][vision] = [];
        series.forEach(item => {
          if (!item.colorByPoint) return;
          item.colorByPoint.forEach(point => {
            const foreground = matrix ? simulateCvd(point.color, matrix) : point.color;
            const background = matrix ? simulateCvd(point.background, matrix) : point.background;
            const ratio = contrastRatio(foreground, background);
            paletteReadout[skin][vision].push({
              name: item.name, point: point.name, contrast: Number(ratio.toFixed(2))
            });
            if (ratio < 3) paletteIssues.push(skin + ' ' + vision + ' ' + item.name +
              ' at ' + point.name + ' is ' + ratio.toFixed(2) + ':1, below 3:1');
          });
        });
      }
    }
    assert.deepEqual(paletteIssues, [], 'D60 lines need matching legend colors and patterns plus 3:1 contrast on rendered app surfaces: ' + JSON.stringify({ paletteReadout, paletteMeasurements }));
    console.log('D60 line contrast, both skins and CVD: ' + JSON.stringify(paletteReadout));
    const data = await page.evaluate(() => {
      const K = Etalon.kresba, G = Etalon.graf, q = id => document.getElementById(id);
      q('line').setAttribute('role', 'img');
      q('line').style.setProperty('--graf-pas', '256px');
      q('line').setAttribute('aria-label', 'Clicks chart');
      K.cara(q('line'), { kompaktni: true, rady: [{ jmeno: 'Clicks', hodnoty: [0, 20, 10], plocha: true }], popisky: ['Sep 1', 'Sep 2', 'Sep 3'], zaklad: 20, popis: 'Clicks over time' });
      K.cara(q('line-accessibility'), {
        rady: [{ jmeno: 'Current', hodnoty: [1, null, 3] }, { jmeno: 'Forecast', hodnoty: [4, 5, 6] }],
        popisky: ['May 1', 'May 2', 'May 3'], popis: 'Revenue trend',
        souhrn: 'Daily values', jednotka: 'USD', obdobi: 'May 1 to May 3'
      });
      K.jiskra(q('spark'), { hodnoty: [2, 5, 8], cil: 9, cilPopis: 'Goal rank 1' });
      K.jiskra(q('spark-auto'), {
        hodnoty: [10, null, 30], popisky: ['Jan 2026', 'Feb 2026', 'Mar 2026'],
        popis: 'Cumulative paid total', souhrn: 'Paid amount gathered over time',
        jednotka: 'Kč', obdobi: 'Jan 2026 to Mar 2026'
      });
      K.merak(q('gauge'), { hodnota: 75, max: 100, popis: 'Health' });
      K.histogram(q('hist'), { pasma: Array.from({ length: 25 }, (_, i) => ({ popis: 'Band ' + i, pocet: i === 24 ? 1000 : 1 })) });
      K.histogram(q('hist-accessibility'), {
        popis: 'Sample distribution',
        souhrn: 'Labels are categories. Values are counts.',
        pasma: [{ popis: 'Range A', pocet: 0 }, { popis: 'Range B', pocet: 1 }, { popis: 'Range C', pocet: null }]
      });
      K.merak(q('empty'), { hodnota: null });
      q('legend').appendChild(K.legenda([{ jmeno: 'No clicks', hodnota: 0 }]));
      q('bars').innerHTML = '<div title="September, 10"></div>';
      G.osad(q('bars'), 1, true, 90000, 'kc');
      return { arc: q('gauge').querySelector('.hodnota').getAttribute('d'),
        minY: Math.min(...Array.from(q('hist').querySelectorAll('.sloupec'), e => +e.getAttribute('y'))),
        noData: !!q('empty').querySelector('.graf-prazdno'),
        zeroLegend: q('legend').textContent,
        fractional: G.formatOsy('procenta')(0.5, true),
        axis: G.osa(90000, 0, 54),
        nonFiniteAxis: G.osa(Infinity).length };
    });
    assert.match(data.arc, / 0 0 1 /, 'Gauge must use the short arc');
    assert.equal(await page.locator('#spark-auto svg').getAttribute('aria-label'),
      'Cumulative paid total. Paid amount gathered over time. Units Kč, Period Jan 2026 to Mar 2026');
    assert.deepEqual(await page.locator('#spark-auto + .graf-tabulka').evaluate(details => ({
      summary: details.querySelector('summary')?.textContent.trim(),
      caption: details.querySelector('caption')?.textContent.trim(),
      rows: Array.from(details.querySelectorAll('tbody tr'), row => Array.from(row.cells, cell => cell.textContent.trim()))
    })), {
      summary: 'Cumulative paid total (Kč)', caption: 'Cumulative paid total (Kč)',
      rows: [['Jan 2026', '10'], ['Feb 2026', 'No data'], ['Mar 2026', '30']]
    }, 'Sparkline must expose each dated value, including missing values, in a unit-labeled data table');
    assert.equal(await page.locator('#gauge svg').getAttribute('aria-label'), 'Health. 75 of 100, 75%', 'Gauge must expose its current value and scale to assistive technology');
    assert.ok(data.minY >= 0, 'Histogram outlier must fit its axis');
    assert.equal(await page.locator('#hist-accessibility svg').getAttribute('aria-label'), 'Sample distribution. Labels are categories. Values are counts.');
    const alternativeCount = await page.locator('#hist-accessibility + .graf-tabulka table.q-tabulka').count();
    assert.equal(alternativeCount, 1, 'Histogram must expose a data table alternative');
    const alternative = await page.locator('#hist-accessibility + .graf-tabulka').evaluate(details => ({
      summary: details.querySelector('summary')?.textContent.trim(),
      caption: details.querySelector('caption')?.textContent.trim(),
      rows: Array.from(details.querySelectorAll('tbody tr'), row => Array.from(row.cells, cell => cell.textContent.trim()))
    }));
    assert.deepEqual(alternative, {
      summary: 'Sample distribution',
      caption: 'Sample distribution',
      rows: [['Range A', '0'], ['Range B', '1'], ['Range C', 'No data']]
    }, 'Histogram alternative must include every range, including zero and missing data');
    assert.equal(await page.locator('#line-accessibility svg').getAttribute('aria-label'),
      'Revenue trend. Daily values. Units USD, Period May 1 to May 3', 'Line chart must name its title, summary, units, and period');
    const lineAlternativeCount = await page.locator('#line-accessibility + .graf-tabulka').count();
    assert.equal(lineAlternativeCount, 1, 'Line chart must expose a data table alternative');
    const lineAlternative = await page.locator('#line-accessibility + .graf-tabulka').evaluate(details => ({
      summary: details.querySelector('summary')?.textContent.trim(),
      caption: details.querySelector('caption')?.textContent.trim(),
      rows: Array.from(details.querySelectorAll('tbody tr'), row => Array.from(row.cells, cell => cell.textContent.trim()))
    }));
    assert.deepEqual(lineAlternative, {
      summary: 'Revenue trend (USD)', caption: 'Revenue trend (USD)',
      rows: [['Current, May 1', '1'], ['Current, May 2', 'No data'], ['Current, May 3', '3'],
        ['Forecast, May 1', '4'], ['Forecast, May 2', '5'], ['Forecast, May 3', '6']]
    }, 'Line chart must expose every series and point, including missing data');
    await page.evaluate(() => Etalon.kresba.cara(document.getElementById('line-accessibility'), {
      rady: [{ jmeno: 'Current', hodnoty: [null, null, null] }], popisky: ['May 1', 'May 2', 'May 3'],
      popis: 'Revenue trend', prazdno: 'No measured values.'
    }));
    assert.equal(await page.locator('#line-accessibility + .graf-tabulka').count(), 0,
      'Empty chart must remove its stale data alternative');
    assert.equal(data.noData, true);
    assert.equal(await page.locator('#line').getAttribute('role'), 'group');
    assert.equal(await page.locator('#line').getAttribute('aria-label'), 'Clicks chart');
    assert.match(data.zeroLegend, /0/);
    assert.equal(data.fractional, '0.5%');
    assert.equal(data.nonFiniteAxis, 0);
    const finish = await page.locator('#line').evaluate(host => {
      const face = getComputedStyle(host), svgFace = getComputedStyle(host.querySelector('svg')), guide = host.querySelector('.vodic');
      const label = host.querySelector('text.kon-cifra');
      const point = host.querySelector('.vzorek');
      return { background: face.backgroundColor, image: face.backgroundImage, shadow: face.boxShadow, svgShadow: svgFace.boxShadow, svgBackground: svgFace.backgroundColor,
        borders: ['Top', 'Right', 'Bottom', 'Left'].map(side => parseFloat(face['border' + side + 'Width'])),
        dots: host.querySelectorAll('.rastr-tecka').length, guides: host.querySelectorAll('.vodic').length,
        guideDash: guide ? getComputedStyle(guide).strokeDasharray : '',
        label: label ? { text: label.textContent, stroke: getComputedStyle(label).strokeWidth } : null,
        pointOpacity: point ? getComputedStyle(point).opacity : null, height: host.querySelector('svg').getAttribute('height') };
    });
    assert.equal(finish.height, '256', 'Compact primary chart honors its responsive height token');
    assert.equal(finish.background, 'rgba(0, 0, 0, 0)', 'Shared line chart must use the parent surface');
    assert.equal(finish.image, 'none', 'Shared line chart must not paint an inner card');
    assert.equal(finish.shadow, 'none', 'Shared line chart must not paint an inset well');
    assert.equal(finish.svgShadow, 'none', 'Shared line SVG must not paint an inset well');
    assert.equal(finish.svgBackground, 'rgba(0, 0, 0, 0)', 'Shared line SVG stays open to the parent surface');
    assert(finish.borders.every(value => value === 0), 'Shared line chart must not paint a perimeter');
    assert.equal(finish.dots, 0, 'Shared line chart must not use dotted wallpaper');
    assert(finish.guides > 0 && ['none', ''].includes(finish.guideDash), 'Shared line chart uses quiet solid guides');
    assert(finish.label && finish.label.text === '10' && parseFloat(finish.label.stroke) === 0,
      'Shared line chart prints one clean direct end value');
    assert.equal(finish.pointOpacity, '0', 'Intermediate samples stay available to interaction without visual clutter');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const reducedDurations = await page.locator('#line').evaluate(host =>
      host.getAnimations({ subtree: true }).map(animation => animation.effect && animation.effect.getTiming().duration).filter(Number.isFinite));
    assert(reducedDurations.every(duration => duration <= 0.01), 'Reduced motion keeps chart data settled');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const stages = await page.evaluate(() => {
      const h = document.createElement('div'); h.id = 'stage-bars'; h.style.width = '320px'; document.body.appendChild(h);
      Etalon.kresby.trychtyr(h, { faze: [
        { jmeno: 'First', hodnota: 10 }, { jmeno: 'Larger', hodnota: 40 }, { jmeno: 'Zero', hodnota: 0 }
      ] }, { sirka: 300, popis: 'Stage amounts', souhrn: 'Values compare amounts across stages.' });
      return { widths: [...h.querySelectorAll('.faze-hmota')].map(e => +e.getAttribute('width')),
        labels: [...h.querySelectorAll('.faze-hodnota')].map(e => e.textContent),
        accessibleName: h.querySelector('svg')?.getAttribute('aria-label'),
        targets: h.querySelectorAll('.cil').length };
    });
    assert.equal(stages.widths[1] / stages.widths[0], 4, 'Later larger stage must not be clipped to first-stage size');
    assert.equal(stages.widths[2], 0, 'Zero stage has no filled value');
    assert.deepEqual(stages.labels, ['10', '40', '0']);
    assert.equal(stages.targets, 3);
    assert.equal(stages.accessibleName, 'Stage amounts. Values compare amounts across stages.',
      'K2 charts must preserve the supplied summary in their accessible description');
    await page.locator('#stage-bars').scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    const stageTarget = await page.locator('#stage-bars .cil').nth(1).boundingBox();
    await page.mouse.move(stageTarget.x + stageTarget.width / 2, stageTarget.y + stageTarget.height / 2);
    await page.waitForTimeout(120);
    assert.match(await page.locator('.graf-bublina').textContent(), /Larger.*40/s, 'Pointer selects the correct horizontal row');
    await page.locator('#stage-bars svg').focus();
    await page.keyboard.press('End');
    assert.match(await page.locator('.graf-hlas').textContent(), /Zero.*0/s, 'Keyboard reaches the final zero-valued stage');
    await page.keyboard.press('Escape');
    await page.evaluate(() => document.getElementById('stage-bars').remove());
    await page.evaluate(() => {
      const h = document.createElement('div'); h.id = 'responsive-history'; h.style.width = '320px'; document.body.appendChild(h);
      Etalon.kresba.cara(h, { vyplnit: true, pas: 256, osaY: true,
        rady: [{ jmeno: 'Paid', hodnoty: [0, 20, 10], plocha: true }], popisky: ['One', 'Two', 'Three'] });
    });
    await page.waitForTimeout(100);
    await page.evaluate(() => document.getElementById('responsive-history').style.width = '240px');
    await page.waitForFunction(() => {
      const h = document.getElementById('responsive-history'), svg = h.querySelector('svg');
      return svg && svg.getBoundingClientRect().right <= h.getBoundingClientRect().right + 1;
    });
    assert.equal(await page.locator('#responsive-history svg').getAttribute('height'), '256');
    const heights = await page.evaluate(() => {
      const h = document.getElementById('responsive-history');
      const options = { rady: [{ jmeno: 'Series', hodnoty: [1, 2, 3] }], popisky: ['One', 'Two', 'Three'] };
      const explicit = Etalon.kresba.cara(h, { ...options, pas: 320 }).getAttribute('height');
      h.style.setProperty('--graf-pas', '144px');
      const implicit = Etalon.kresba.cara(h, options).getAttribute('height');
      const compact = Etalon.kresba.cara(h, { ...options, pas: 96 }).getAttribute('height');
      return { explicit, implicit, compact };
    });
    assert.deepEqual(heights, { explicit: '320', implicit: '320', compact: '96' }, 'Explicit plot geometry and implicit full-plot minimum are separate contracts');
    await page.evaluate(() => {
      const h = document.getElementById('responsive-history'); Etalon.kresba.prazdno(h, 'No history');
      if (h.querySelector('svg.kresba')) throw new Error('Empty state retained a stale plotted history');
      h.remove();
    });


    const zeroRing = await page.evaluate(() => {
      const h = document.createElement('div'); document.body.appendChild(h);
      const svg = Etalon.kresba.prstenec(h, { dily: [{ jmeno: 'Clicks', hodnota: 0 }] });
      const result = !!svg && svg.querySelector('.stred-cifra').textContent === '0';
      h.remove(); return result;
    });
    assert.equal(zeroRing, true, 'Zero shares are measured zeros, not missing data');

    /* Regression: the material highlight is decoration, not a data series.
       On hover it must never overpower the donut segments and turn the chart
       into one pale ring. The chart itself remains unframed. */
    await page.evaluate(() => {
      const h = document.createElement('div');
      h.id = 'hover-ring';
      h.setAttribute('data-sirka', '120');
      h.setAttribute('data-vyska', '120');
      document.body.appendChild(h);
      Etalon.kresba.prstenec(h, { dily: [
        { jmeno: 'Paid', hodnota: 60, tuz: 'd0' },
        { jmeno: 'Waiting', hodnota: 25, tuz: 'd1' },
        { jmeno: 'Overdue', hodnota: 15, tuz: 'd2' }
      ], stred: '100%', stredPopis: 'Total' });
    });
    await page.locator('#hover-ring').scrollIntoViewIfNeeded();
    const hoverPoint = await page.locator('#hover-ring .dil.d1').evaluate(el => {
      const svg = el.ownerSVGElement, box = svg.getBoundingClientRect();
      const from = Number(el.dataset.od), to = Number(el.dataset.do);
      const angle = ((from + to) / 2) * Math.PI * 2 - Math.PI / 2;
      const radius = box.width * .36;
      return { x: box.x + box.width / 2 + Math.cos(angle) * radius,
        y: box.y + box.height / 2 + Math.sin(angle) * radius };
    });
    await page.mouse.move(hoverPoint.x, hoverPoint.y);
    await page.waitForFunction(() => {
      const active = document.querySelector('#hover-ring .dil.mirim');
      return active && Number(getComputedStyle(active).opacity) > .99;
    });
    const hoverRing = await page.locator('#hover-ring').evaluate(host => {
      const svg = host.querySelector('svg'), active = svg.querySelector('.dil.mirim');
      const neighbours = [...svg.querySelectorAll('.dil:not(.mirim)')];
      const material = svg.querySelector('.sk-telo');
      const centre = svg.querySelector('.stred-cifra');
      const hs = getComputedStyle(host);
      return {
        active: active && active.classList.contains('d1') && Number(getComputedStyle(active).opacity),
        neighbours: neighbours.map(el => Number(getComputedStyle(el).opacity)),
        material: Number(getComputedStyle(material).opacity),
        centre: { text: centre.textContent, children: centre.childElementCount },
        frame: [hs.borderTopWidth, hs.borderRightWidth, hs.borderBottomWidth, hs.borderLeftWidth],
        shadow: hs.boxShadow,
        background: hs.backgroundColor
      };
    });
    assert.equal(hoverRing.active, 1, 'The hovered donut segment must stay fully legible');
    assert(hoverRing.neighbours.every(value => value >= .7), 'Neighbouring donut data must remain visible during hover');
    assert(hoverRing.material <= .45, 'The decorative ring highlight must not overpower the data during hover');
    assert.deepEqual(hoverRing.centre, { text: '25', children: 0 },
      'The SVG centre value must remain renderable when hover changes it');
    assert.deepEqual(hoverRing.frame, ['0px', '0px', '0px', '0px'], 'The donut must not gain its own box or frame');
    assert.equal(hoverRing.shadow, 'none', 'The donut must not gain a card shadow');
    await page.evaluate(() => document.getElementById('hover-ring').remove());

    const reportGrid = await page.evaluate(() => {
      const h = document.createElement('div'); h.className = 's-report';
      h.innerHTML = '<div class="mrizka-host"><svg class="mrizka pevna" width="765" height="110"><text x="750" y="10">Sep</text></svg></div>';
      document.body.appendChild(h);
      const label = h.querySelector('text'), svg = h.querySelector('svg');
      const result = { font: getComputedStyle(label).fontSize, width: svg.getBoundingClientRect().width, scroll: getComputedStyle(h.firstElementChild).overflowX };
      h.remove(); return result;
    });
    assert.equal(reportGrid.font, '12px');
    assert.equal(reportGrid.width, 765);
    assert.equal(reportGrid.scroll, 'auto');
    const legendWidths = await page.evaluate(() => {
      const h = document.createElement('div'); h.className = 's-report';
      h.innerHTML='<style>.s-report .legenda i{width:5px;height:8px;flex:none}</style><div class="legenda"><span class="kus"><i>4+</i></span></div>';
      document.body.appendChild(h); const el=h.querySelector('i'), range=document.createRange();range.selectNodeContents(el);
      const fits=el.getBoundingClientRect().width >= range.getBoundingClientRect().width;h.remove();return fits;
    });
    assert.equal(legendWidths,true);

    await page.evaluate(() => {
      Etalon.kresba.pristupny(null);
      Etalon.data = { db: { github: { od: '2026-09-01', pocty: [0, 7], zdroj: 'commity' } },
        zDne: s => new Date(s + 'T12:00:00'), datumKratce: s => s };
      const h = document.createElement('div'); h.id = 'external-grid';
      h.innerHTML = '<svg class="mrizka pevna" width="44" height="44"><rect x="0" y="0" width="11" height="11"/><rect x="0" y="14" width="11" height="11"/></svg>';
      document.body.appendChild(h);
      Etalon.kresba.pristupny(h.firstElementChild);
    });
    await page.locator('#external-grid svg').focus();
    await page.keyboard.press('End');
    assert.match(await page.locator('.graf-hlas').textContent(), /2026-09-02.*7 commits/);
    await page.evaluate(() => document.querySelector('#external-grid').remove());
    await page.locator('#line svg').focus();
    await page.locator('#line svg').scrollIntoViewIfNeeded();
    const lineBounds = await page.locator('#line svg').boundingBox();
    for (let i = 0; i < 250; i++) await page.mouse.move(
      lineBounds.x + lineBounds.width * ((i % 3) + .5) / 3,
      lineBounds.y + lineBounds.height / 2);
    const monthPill = await page.evaluate(() => {
      return { spans: [...document.querySelectorAll('.graf-pilulka .valec')].map(x => x.querySelectorAll('.kus').length),
        liveRegions: document.querySelectorAll('.graf-hlas').length,
        floating: typeof window.FloatingUIDOM?.computePosition };
    });
    assert(monthPill.spans.length > 0 && monthPill.spans.every(n => n === 1), '250 pointer moves must leave one persistent month span per axis-pill part');
    assert.equal(monthPill.liveRegions, 1, 'Chart interaction must reuse one accessible live region');
    assert.equal(monthPill.floating, 'function', 'Load the real vendored Floating UI implementation');
    await page.waitForFunction(() => !!document.querySelector('.graf-bublina')?.dataset.placement);
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowRight');
    assert.match(await page.locator('.graf-hlas').textContent(), /Sep 2.*Clicks 20/);
    await page.keyboard.press('End');
    assert.match(await page.locator('.graf-hlas').textContent(), /Sep 3.*Clicks 10/);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.graf-bublina.je').count(), 0);
    await page.locator('#bars').focus();
    await page.evaluate(() => document.querySelector('#bars>div').setAttribute('title', 'September, 25'));
    await page.keyboard.press('Home');
    assert.match(await page.locator('.graf-hlas').textContent(), /25/);
    await page.locator('#spark svg').focus();
    await page.keyboard.press('Home');
    assert.match(await page.locator('.graf-hlas').textContent(), /Goal rank 1/);
    const mobile = await page.locator('#line svg').boundingBox();
    await page.setViewportSize({ width: 1440, height: 1000 });
    // ResizeObserver obnovuje SVG; měření musí počkat na dokončenou kresbu.
    await page.waitForFunction(() => { const s = document.querySelector('#line svg'); return s && s.getBoundingClientRect().width > 0; });
    const desktop = await page.locator('#line svg').boundingBox();
    assert.ok(mobile, 'Phone chart remains visible after all data alternatives render');
    assert.ok(desktop, 'Desktop chart remains visible after its responsive redraw');
    assert.equal(mobile.width, desktop.width);
    assert.equal(mobile.height, desktop.height);
    await page.evaluate(() => Etalon.kresba.merak(document.querySelector('#gauge'), { hodnota: 0, max: 100 }));
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    await page.locator('#gauge svg').scrollIntoViewIfNeeded();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const gauge = await page.locator('#gauge svg').boundingBox();
    await page.locator('#gauge svg').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 7, clientX: gauge.x + gauge.width / 2, clientY: gauge.y + 10 });
    assert.match(await page.locator('.graf-bublina.je').textContent(), /0 of 100/);
    // Merge guard: novější záporné osy, čitelné popisky a interakce
    // musí fungovat spolu s nulovými stavy a naším veřejným helperem.
    const merged = await page.evaluate(() => {
      const K = Etalon.kresba, G = Etalon.graf;
      const host = document.createElement('div'); host.id = 'merged-chart';
      document.body.appendChild(host);
      const chart = K.cara(host, {
        rady: [{ jmeno: 'Balance', hodnoty: [-100, 0, 100], bilance: true },
          { jmeno: 'Forecast', hodnoty: [10, 20, 30], carkovana: true }],
        popisky: ['One', 'Two', 'Three'], osaY: true, druh: 'kc',
        znacky: [{ index: 1, nadpis: 'Invoice', popis: 'Issued' }]
      });
      const stackedHost = document.createElement('div'); document.body.appendChild(stackedHost);
      const stacked = K.skladane(stackedHost, { sloupce: [{ dily: [2, 3] }, { dily: [4, 1] }], popisky: ['A', 'B'] });
      const histogramHost = document.createElement('div'); document.body.appendChild(histogramHost);
      const histogram = K.histogram(histogramHost, { pasma: [{ popis: 'Missing', pocet: null }, { popis: 'Zero', pocet: 0 }, { popis: 'Paid', pocet: 10 }] });
      const values = Array.from(histogram.querySelectorAll('.cil'), el => el.getAttribute('data-bublina'));
      let escaped = 0;
      const outside = e => { if (e.key === 'ArrowRight') escaped++; };
      document.addEventListener('keydown', outside);
      chart.focus();
      chart.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }));
      chart.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
      document.removeEventListener('keydown', outside);
      const result = {
        negativeAxis: G.osa(100, 0, -100), boundedAxis: G.osa(1, 0, -50000).length,
        negativeUnit: G.formatOsy('kc')(-100, true),
        negativePath: !!chart.querySelector('.cara.zaporny'),
        axisText: Array.from(chart.querySelectorAll('.osa-y'), el => el.textContent),
        marker: !!host.querySelector('.znacka[aria-label="Invoice"]'),
        dashedLegend: !!host.querySelector('.graf-legenda .vzorek.carkovana'),
        stackedLabels: Array.from(stacked.querySelectorAll('.popisek'), el => el.textContent),
        values, escaped,
        spoken: document.querySelector('.graf-hlas').textContent,
        resize: typeof K.obnovKresbu === 'function' && typeof K.sledujKresbu === 'function'
      };
      stackedHost.remove(); histogramHost.remove();
      return result;
    });
    assert.ok(merged.negativeAxis.some(tick => tick.hodnota < 0));
    assert.ok(merged.negativeAxis.some(tick => tick.nula && tick.hodnota === 0));
    assert.ok(merged.boundedAxis <= 101, 'Deep signed axis must have bounded tick count');
    assert.equal(merged.negativeUnit, '-100 Kč');
    assert.equal(merged.negativePath, true);
    assert.ok(merged.axisText.some(text => text.startsWith('-')));
    assert.equal(merged.marker, true);
    assert.equal(merged.dashedLegend, true);
    assert.deepEqual(merged.stackedLabels, ['A', 'B']);
    assert.deepEqual(merged.values, ['Missing\nNo data', 'Zero\n0', 'Paid\n10']);
    assert.equal(merged.escaped, 0, 'Chart arrows must not reach app screen navigation');
    assert.match(merged.spoken, /Two.*Balance 0/);
    assert.equal(merged.resize, true);

    /* ČTYŘI PRŮKAZY, KDE DATOVÁ TABULKA A JMENO DNE CHYBĚLY.

       Každý bere volby z modulu, ne zkopírované sem, a kreslí je
       skutečný renderer, takže test zachycuje to, co appka ukáže. */
    const SEO_SLOVO = { slovo: 'invoice', pozice: 7, cil: 3, id: 'w1', den: '2026-08-15',
      historie: [{ den: '2026-08-01', pozice: 12 }, { den: '2026-08-08', pozice: 9 },
        { den: '2026-08-15', pozice: null }] };
    const seoVolby = SEO_JISKRA(SEO_SLOVO);
    await page.evaluate(vstup => {
      const K = Etalon.kresba;
      const radek = document.createElement('div');
      radek.id = 'seo-radar-radek';
      // Tento flex řádek je ten z 26-radar.html:705-713, kam modul píše
      // .seo-rank-cisla. Šířka 326 bodů je šířka karty radaru na 402.
      radek.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;width:326px';
      radek.innerHTML = vstup.radek;
      document.body.appendChild(radek);
      const o = JSON.parse(vstup.volby);
      // Funkce nejdou přes hranici evaluate, a jiskra ji potřebuje na
      // bublinu a koncové číslo; zdroj se postaví zpět v okně. Format
      // zavírá nad stropem, a strop v těchto volbách je právě ten max,
      // který si spočítalo seoJiskraVolby, takže se předá jako argument.
      o.format = new Function('max', 'return ' + vstup.format)(o.strop);
      K.jiskra(radek.querySelector('.seo-jiskra'), o);
      window.obchodOknoHost = (() => {
        const el = document.createElement('div');
        el.innerHTML = '<div data-p="hlavaPrstenec"></div><div data-p="clSegmentDonut"></div>';
        document.body.appendChild(el);
        return el;
      })();
    }, { radek: SEO_RADEK(SEO_SLOVO), volby: JSON.stringify(seoVolby),
      format: seoVolby.format.toString() });
    await page.evaluate(() => {
      window.Etalon.data = {
        db: { platby: [{ zakazka: 'job1', castka: 25, zaplaceno: '2026-09-01' }] },
        dnes: () => new Date(2026, 8, 15),
        den: datum => datum.toISOString().slice(0, 10),
        zDne: datum => new Date(datum + 'T12:00:00'),
        MESICE_3: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      };
      window.testEsc = value => String(value);
      window.testCislo = value => Number(value).toLocaleString('en-US');
    });
    await page.addScriptTag({ content: OBCHOD_V_OKNE });
    await page.evaluate(() => {
      const host = document.createElement('div');
      host.id = 'client-sparkline';
      host.innerHTML = window.obchodOkno.jiskraKlienta({ id: 'client-1' });
      document.body.appendChild(host);
      window.obchodOkno.kresliJiskryKlientu(host);
      window.obchodOkno.kresliPrstenecSlibu(window.obchodOknoHost,
        [{ id: 'a', splneno: true }, { id: 'b', splneno: true }, { id: 'c', splneno: true },
          { id: 'd', splneno: false }, { id: 'e', splneno: false }], true);
      window.obchodOkno.kresliSegmentDonut(window.obchodOknoHost,
        [{ k: { segment: 'Retail' } }, { k: { segment: 'Wholesale' } },
          { k: { segment: 'Retail' } }, { k: {} }]);
    });
    const tabulkaRuku = host => page.locator(host + ' + .graf-tabulka').evaluate(details => ({
      summary: details.querySelector('summary')?.textContent.trim(),
      caption: details.querySelector('caption')?.textContent.trim(),
      rows: Array.from(details.querySelectorAll('tbody tr'), row => Array.from(row.cells, cell => cell.textContent.trim()))
    }));

    assert.equal(await page.locator('#client-sparkline svg').getAttribute('aria-label'),
      'Cumulative paid income. 25 Kč received in the last 12 months. Units Kč, Period Oct 2025 to Sep 2026',
      'Client revenue sparkline must name its measure, units, period, and recent total');
    const clientSparkTable = await page.locator('#client-sparkline .crm-jiskra-host + .graf-tabulka').evaluate(details => ({
      summary: details.querySelector('summary')?.textContent.trim(),
      caption: details.querySelector('caption')?.textContent.trim(),
      rows: Array.from(details.querySelectorAll('tbody tr'), row => Array.from(row.cells, cell => cell.textContent.trim()))
    }));
    assert.equal(clientSparkTable.summary, 'Paid total by month (Kč)');
    assert.equal(clientSparkTable.caption, 'Paid total by month (Kč)');
    assert.equal(clientSparkTable.rows.length, 12, 'Client sparkline alternative must expose all 12 months');
    assert.deepEqual(clientSparkTable.rows[0], ['Oct 2025', '0']);
    assert.deepEqual(clientSparkTable.rows[11], ['Sep 2026', '25']);

    assert.equal(await page.locator('#seo-radar-radek .seo-jiskra svg').getAttribute('aria-label'),
      'Rank history, lower is better. 3 measurements from Aug 1 to Aug 15',
      'Rank sparkline must name its span and its measurement range to assistive technology');
    assert.deepEqual(await tabulkaRuku('#seo-radar-radek .seo-jiskra'), {
      summary: 'Rank history', caption: 'Rank history',
      rows: [['Aug 1', 'position 12'], ['Aug 8', 'position 9'], ['Aug 15', 'No data']]
    }, 'Rank sparkline must expose every measured day, including the one that has no position');
    const umisteni = await page.locator('#seo-radar-radek .seo-rank-cisla').evaluate(radek => ({
      prime: Array.from(radek.children).map(el => el.tagName.toLowerCase()),
      vRadku: !!radek.querySelector(':scope > .graf-tabulka'),
      vObalu: !!radek.querySelector('div > .graf-tabulka')
    }));
    assert.deepEqual(umisteni.prime, ['strong', 'span', 'div'],
      'The sparkline must keep a block of its own, or its data table becomes a flex item of the rank row');
    assert.equal(umisteni.vRadku, false,
      'The rank data table must not land directly in the wrapping flex row of 26-radar.html:705');
    assert.equal(umisteni.vObalu, true,
      'The rank data table must sit inside the block that owns the sparkline');

    assert.equal(await page.locator('[data-p="hlavaPrstenec"] svg').getAttribute('aria-label'),
      'Promises kept, 3 of 5. 3 of 5 promises kept, 60 %',
      'Promises ring must name its count, its scale and its share to assistive technology');
    assert.deepEqual(await tabulkaRuku('[data-p="hlavaPrstenec"]'), {
      summary: 'Promises kept', caption: 'Promises kept',
      rows: [['Done', '3'], ['Open', '2']]
    }, 'Promises ring must expose both segments it draws, with the counts it draws them from');
    assert.equal(await page.locator('[data-p="hlavaPrstenec"] .graf-legenda').count(), 0,
      'Promises ring keeps its legend off, so the header never shows the same two numbers twice');

    assert.equal(await page.locator('[data-p="clSegmentDonut"] svg').getAttribute('aria-label'),
      'Clients by segment. 3 clients in 2 segments',
      'Segment ring must name the client count and how many segments hold it');
    assert.deepEqual(await tabulkaRuku('[data-p="clSegmentDonut"]'), {
      summary: 'Clients by segment', caption: 'Clients by segment',
      rows: [['Retail', '2'], ['Wholesale', '1']]
    }, 'Segment ring must expose one row per segment, in the same order the ring draws');
    await page.evaluate(() => window.obchodOkno.kresliSegmentDonut(window.obchodOknoHost,
      [{ k: { segment: 'Retail' } }, { k: { segment: 'Retail' } }, { k: { segment: 'Retail' } }]));
    assert.deepEqual(await tabulkaRuku('[data-p="clSegmentDonut"]'), {
      summary: 'Clients by segment', caption: 'Clients by segment', rows: [['Retail', '3']]
    }, 'A redraw with different segments must replace the stale table, not leave the old rows beside the new ring');
    await page.evaluate(() => window.obchodOkno.kresliSegmentDonut(window.obchodOknoHost, []));
    assert.equal(await page.locator('[data-p="clSegmentDonut"] + .graf-tabulka').count(), 0,
      'An empty ring must remove the data alternative it can no longer fill');
    await page.evaluate(() => window.obchodOkno.kresliPrstenecSlibu(window.obchodOknoHost, [], false));
    assert.equal(await page.locator('[data-p="hlavaPrstenec"] + .graf-tabulka').count(), 0,
      'A promises ring taken off screen must remove the data alternative it can no longer fill');
    await page.evaluate(() => window.obchodOkno.kresliPrstenecSlibu(window.obchodOknoHost,
      [{ id: 'a', splneno: true }, { id: 'b', splneno: true }, { id: 'c', splneno: true },
        { id: 'd', splneno: false }, { id: 'e', splneno: false }], true));
    await page.evaluate(() => window.obchodOkno.kresliPrstenecSlibu(window.obchodOknoHost, [], true));
    assert.equal(await page.locator('[data-p="hlavaPrstenec"] + .graf-tabulka').count(), 0,
      'An empty promises ring must remove the data alternative it can no longer fill');

    const mrizka = KAL_MRIZKA.mrizka([
      { den: '2026-08-04', druh: 'zakazka', nadpis: 'Phase handed over', pod: 'in 2 days', id: 'z1' },
      { den: '2026-08-04', druh: 'faktura', nadpis: 'Invoice 2026-014', pod: 'today', id: 'f1' }
    ]);
    assert.match(mrizka, /<span aria-label="Monday">Mon<\/span><span aria-label="Tuesday">Tue<\/span>/,
      'Weekday header must carry the full weekday name, not only the three letter form');
    assert.equal((mrizka.match(/aria-label="Monday"/g) || []).length, 1,
      'Each weekday header cell names one weekday');
    assert.match(mrizka, /data-den="2026-08-04" data-sloupec="2026-08-04" aria-label="August 4, 2 events: Job milestone Phase handed over, Deadline Invoice 2026-014"><span class="kal-cislo">4<\/span><span class="kal-tecky"><i class="kal-tecka t-zakazka" role="img" aria-label="deadline of a job"><\/i><i class="kal-tecka t-faktura" role="img" aria-label="payment due on an invoice"><\/i><\/span><\/button>/,
      'A day with events must name the full date and what the day holds, and keep its visible number and marks untouched');
    assert.match(mrizka, /data-den="2026-08-05" data-sloupec="2026-08-05" aria-label="August 5, no events"><span class="kal-cislo">5<\/span><\/button>/,
      'A day without events must say so, so silence is not read as an unread day');
    assert.match(mrizka, /<i class="kal-tecka t-zakazka" role="img" aria-label="deadline of a job">/,
      'Day marks keep their own kind name from the same legend the grid uses');
    assert.deepEqual(errors, []);
    if (process.env.PAPAYAI_GRAFY_SNIMEK) {
      await page.setViewportSize({ width: 402, height: 874 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: process.env.PAPAYAI_GRAFY_SNIMEK, fullPage: true });
    }
    console.log('Grafy: osy, outlier, null a nula, legenda, klávesnice, obnovená data, cíl SEO, dotyk a shoda rozměrů prošly.');
    console.log('D60 barvy grafů, Den/Noc: ' + JSON.stringify(chartMeasurements));
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
