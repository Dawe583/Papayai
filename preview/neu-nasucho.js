/* Console rebuild: exact 3D recipes, fifteen destinations, full-width
   desktop workspace, both skins, keyboard focus and reduced motion.
   No operational data is created; all network requests are blocked. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { bezSite } = require('./sit');
const { ELEVACE_CONSOLE, ELEVACE_CONSOLE_NOC } = require('./elevace');
const root = path.resolve(process.env.PAPAYAI_OUT || path.join(__dirname, '..'));
const tableSurfacesOnly = process.env.PAPAYAI_TABLE_SURFACES_ONLY === '1';
async function waitForPanelFaces(page) {
  // :has() recipes can start finite transitions when a renderer fills a list.
  // Observe their natural final state; never finish animations on its behalf.
  await page.locator('.view.on .deska-bok').evaluateAll(owners => Promise.allSettled(owners.flatMap(owner => owner.getAnimations())
    .filter(animation => Number.isFinite(animation.effect.getComputedTiming().endTime))
    .map(animation => animation.finished)));
}
(async () => {
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    await bezSite(page);
    page.on('pageerror', e => errors.push(e.message));
    const key = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8').match(/var KLIC = '([^']+)'/)[1];
    await page.addInitScript(key => {
      localStorage.setItem(key + '-zarizeni', JSON.stringify({ skin: 'skin-den', plochy: false, uvidel: true }));
    }, key);
    await page.goto('file://' + path.join(root, 'index.html'));
    await page.waitForFunction(() => window.Etalon && Etalon.app);
    await page.waitForTimeout(500);
    // Open the cosmetic cover through its handler so keyboard inert state also clears.
    await page.evaluate(() => document.getElementById('zamek')?.click());
    await page.waitForFunction(() => !document.getElementById('zamek')?.classList.contains('on'));
    // Tělo nese KŮŽI, ne třídu plochy. D12 odstranila `plochy` z těla
    // a nahradila ji kůží `skin-den` a `skin-noc` (app.js, funkce kůže).
    // Starý uložený klíč `plochy` ve volbě vzhledu zůstává, ale třídu na
    // těle už nevrací, takže se tu netvrží, že tam je.
    const kuzi = await page.evaluate(() => ({
      den: document.body.classList.contains('skin-den'),
      noc: document.body.classList.contains('skin-noc')
    }));
    assert(kuzi.den || kuzi.noc, 'Stara volba skla nesmi vzit kuzi plochy');
    assert(!(kuzi.den && kuzi.noc), 'Telo nese prave jednu kuzi, ne obe');
    assert.equal(await page.locator('[data-klic="plochy"]').count(), 0, 'V appce zustal prepinac materialu');
    const tokenyPovrchu = [
      '--sk-zem-lesk', '--sk-plat', '--sk-plocha', '--sk-list', '--sk-lic-plat',
      '--sk-ovladac', '--sk-ovladac-najeti'
    ];
    const staraAlfaPaleta = /rgba?\(\s*(?:255\s*,\s*255\s*,\s*255|198\s*,\s*235\s*,\s*214)\s*,/i;
    for (const kuze of ['den', 'noc']) {
      await page.evaluate(skin => { document.body.className = 'app skin-' + skin; }, kuze);
      const skutecnePovrchy = await page.evaluate(tokeny => {
        const styly = getComputedStyle(document.body);
        return Object.fromEntries(tokeny.map(token => [token, styly.getPropertyValue(token).trim()]));
      }, tokenyPovrchu);
      for (const [token, povrch] of Object.entries(skutecnePovrchy)) {
        assert(povrch, kuze + ' surface token ' + token + ' must have a value');
        assert(!staraAlfaPaleta.test(povrch), kuze + ' surface token ' + token + ' must not use a retired D55 alpha color: ' + povrch);
      }
    }
    const ocekavanaMaterialPlna = { den: '#f5f3ec', noc: '#171713' };
    const ocekavanaZemeDokumentu = { den: 'rgb(245, 243, 236)', noc: 'rgb(23, 23, 19)' };
    for (const [kuze, ocekavana] of Object.entries(ocekavanaMaterialPlna)) {
      await page.evaluate(skin => { document.body.className = 'app skin-' + skin; }, kuze);
      const skutecna = await page.evaluate(() => getComputedStyle(document.body).getPropertyValue('--material-plna').trim().toLowerCase());
      assert.equal(skutecna, ocekavana, kuze + ' opaque material ground');
      const zemeDokumentu = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
      assert.equal(zemeDokumentu, ocekavanaZemeDokumentu[kuze], kuze + ' D60 document ground');
    }
    const ocekavanaPaleta = {
      den: {
        '--neu-bg': '#f5f3ec', '--neu-povrch': '#fffdf6', '--neu-ink': '#22211a',
        '--neu-ink-2': '#555349', '--neu-akcent-text': '#624400', '--neu-akcent': '#6c4e00',
        '--neu-akcent-tuz': '#ffffff', '--neu-focus': '#6c4e00',
        '--neu-table-border': '#d5d1c3', '--neu-selected': '#eee8d8'
      },
      noc: {
        '--neu-bg': '#171713', '--neu-povrch': '#25241d', '--neu-ink': '#f5f2e8',
        '--neu-ink-2': '#d0ccb8', '--neu-akcent-text': '#f1cc59', '--neu-akcent': '#f1cc59',
        '--neu-akcent-tuz': '#231e0c', '--neu-focus': '#f1cc59',
        '--neu-table-border': '#514e42', '--neu-selected': '#37321e'
      }
    };
    for (const [kuze, role] of Object.entries(ocekavanaPaleta)) {
      await page.evaluate(skin => { document.body.className = 'skin-' + skin; }, kuze);
      const skutecna = await page.evaluate(nazvy => {
        const styly = getComputedStyle(document.body);
        return Object.fromEntries(nazvy.map(token => [token, styly.getPropertyValue(token).trim().toLowerCase()]));
      }, Object.keys(role));
      assert.deepEqual(skutecna, role, kuze + ' Graphite & Marigold semantic tokens');
    }
    // Materiálové tóny vycházejí z jádra D60 a drží kontrast popisku.
    const ocekavanePovrchy = {
      den: { '--neu-top': [255, 254, 249], '--neu-bottom': [234, 232, 226], '--neu-well': [228, 226, 219], '--neu-ink-3': [102, 100, 90] },
      noc: { '--neu-top': [49, 48, 41], '--neu-bottom': [25, 25, 20], '--neu-well': [17, 17, 14], '--neu-ink-3': [191, 187, 168] }
    };
    const vlastnostiPovrchu = {
      '--neu-top': 'backgroundColor', '--neu-bottom': 'backgroundColor',
      '--neu-well': 'backgroundColor', '--neu-ink-3': 'color'
    };
    for (const [kuze, ocekavano] of Object.entries(ocekavanePovrchy)) {
      await page.evaluate(skin => { document.body.className = 'skin-' + skin; }, kuze);
      const skutecne = await page.evaluate(vlastnosti => {
        const rgb = hodnota => (hodnota.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        return Object.fromEntries(Object.entries(vlastnosti).map(([token, vlastnost]) => {
          const prvek = document.createElement('span');
          prvek.style[vlastnost] = 'var(' + token + ')';
          document.body.append(prvek);
          const barva = rgb(getComputedStyle(prvek)[vlastnost]);
          prvek.remove();
          return [token, barva];
        }));
      }, vlastnostiPovrchu);
      for (const [token, barva] of Object.entries(ocekavano)) {
        assert(barva.every((kanal, index) => Math.abs(kanal - skutecne[token][index]) <= 1), kuze + ' D60 material tone ' + token + ': ' + skutecne[token]);
      }
      const kontrasty = await page.evaluate(() => {
        const rgb = hodnota => (hodnota.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
        const lum = barva => barva.map(kanal => {
          kanal /= 255;
          return kanal <= .04045 ? kanal / 12.92 : Math.pow((kanal + .055) / 1.055, 2.4);
        }).reduce((soucet, kanal, index) => soucet + kanal * [.2126, .7152, .0722][index], 0);
        const barva = (token, vlastnost) => {
          const prvek = document.createElement('span');
          prvek.style[vlastnost] = 'var(' + token + ')';
          document.body.append(prvek);
          const vysledek = rgb(getComputedStyle(prvek)[vlastnost]);
          prvek.remove();
          return vysledek;
        };
        const ink = lum(barva('--neu-ink-3', 'color'));
        return ['--neu-bg', '--neu-povrch', '--neu-top', '--neu-bottom', '--neu-well', '--neu-selected'].map(token => {
          const plocha = lum(barva(token, 'backgroundColor'));
          return (Math.max(ink, plocha) + .05) / (Math.min(ink, plocha) + .05);
        });
      });
      console.log(kuze + ' D60 tertiary ink: minimum ' + Math.min(...kontrasty).toFixed(2) + ':1');
      assert(kontrasty.every(pomer => pomer >= 4.5), kuze + ' D60 tertiary ink must meet 4.5:1 on every material surface: ' + kontrasty.join(', '));
    }
    const ocekavaneRelief = {
      den: { '--neu-edge': [255, 253, 246, .96], '--neu-stin-tmavy': [34, 33, 26, .36], '--neu-stin-svetly': [255, 253, 246, .98], '--neu-stin-46': [34, 33, 26, .166], '--neu-stin-30': [34, 33, 26, .108], '--neu-stin-65': [34, 33, 26, .234], '--neu-stin-54': [34, 33, 26, .194] },
      noc: { '--neu-edge': [245, 242, 232, .2], '--neu-stin-tmavy': [0, 0, 0, .7], '--neu-stin-svetly': [245, 242, 232, .2], '--neu-stin-46': [0, 0, 0, .322], '--neu-stin-30': [0, 0, 0, .21], '--neu-stin-65': [0, 0, 0, .455], '--neu-stin-54': [0, 0, 0, .378] }
    };
    for (const [kuze, ocekavano] of Object.entries(ocekavaneRelief)) {
      await page.evaluate(skin => { document.body.className = 'skin-' + skin; }, kuze);
      const skutecne = await page.evaluate(tokeny => {
        const styl = getComputedStyle(document.body);
        return Object.fromEntries(tokeny.map(token => {
          const rgba = (styl.getPropertyValue(token).match(/rgba?\(([^)]+)\)/i)?.[1] || '').split(/[, ]+/).filter(Boolean).map(Number);
          return [token, rgba];
        }));
      }, Object.keys(ocekavano));
      assert.deepEqual(skutecne, ocekavano, kuze + ' D60 relief colors');
    }
    const ocekavanaSkla = {
      den: { '--lg-regular': [255, 253, 246, .55], '--lg-regular-label': [34, 33, 26, .16], '--lg-text-primary': [34, 33, 26, 1], '--lg-text-secondary': [85, 83, 73, 1], '--lg-text-plny': [34, 33, 26, 1], '--lg-focus': [108, 78, 0, 1] },
      noc: { '--lg-regular': [37, 36, 29, .38], '--lg-regular-label': [245, 242, 232, .12], '--lg-text-primary': [245, 242, 232, 1], '--lg-text-secondary': [208, 204, 184, 1], '--lg-text-plny': [245, 242, 232, 1], '--lg-focus': [241, 204, 89, 1] }
    };
    const vlastnostiSkla = { '--lg-regular': 'backgroundColor', '--lg-regular-label': 'borderColor', '--lg-text-primary': 'color', '--lg-text-secondary': 'color', '--lg-text-plny': 'color', '--lg-focus': 'outlineColor' };
    for (const [kuze, ocekavano] of Object.entries(ocekavanaSkla)) {
      await page.evaluate(skin => { document.body.className = 'skin-' + skin; }, kuze);
      const skutecne = await page.evaluate(vlastnosti => Object.fromEntries(Object.entries(vlastnosti).map(([token, vlastnost]) => {
        const prvek = document.createElement('span');
        prvek.style[vlastnost] = 'var(' + token + ')';
        document.body.append(prvek);
        const styl = getComputedStyle(prvek)[vlastnost];
        const hodnoty = (styl.match(/[\d.]+/g) || []).slice(0, 4).map(Number);
        if (!/^rgba/i.test(styl)) hodnoty.push(1);
        prvek.remove();
        return [token, hodnoty];
      })), vlastnostiSkla);
      assert.deepEqual(skutecne, ocekavano, kuze + ' D60 Liquid Glass colors');
      const kontrastSkla = await page.evaluate(() => {
        const barva = (token, vlastnost) => {
          const prvek = document.createElement('span');
          prvek.style[vlastnost] = 'var(' + token + ')';
          document.body.append(prvek);
          const cisla = (getComputedStyle(prvek)[vlastnost].match(/[\d.]+/g) || []).map(Number);
          prvek.remove();
          return cisla.length > 3 ? cisla.slice(0, 4) : [...cisla.slice(0, 3), 1];
        };
        const lum = rgb => rgb.slice(0, 3).map(kanal => {
          kanal /= 255;
          return kanal <= .04045 ? kanal / 12.92 : Math.pow((kanal + .055) / 1.055, 2.4);
        }).reduce((soucet, kanal, index) => soucet + kanal * [.2126, .7152, .0722][index], 0);
        const fill = barva('--lg-regular', 'backgroundColor');
        const ground = barva('--neu-bg', 'backgroundColor');
        const composed = fill.slice(0, 3).map((kanal, index) => kanal * fill[3] + ground[index] * (1 - fill[3]));
        return ['--lg-text-primary', '--lg-text-secondary'].map(token => {
          const ink = lum(barva(token, 'color'));
          const face = lum(composed);
          return (Math.max(ink, face) + .05) / (Math.min(ink, face) + .05);
        });
      });
      console.log(kuze + ' D60 Liquid Glass text contrast: ' + kontrastSkla.map(pomer => pomer.toFixed(2)).join(', ') + ':1');
      assert(kontrastSkla.every(pomer => pomer >= 4.5), kuze + ' D60 Liquid Glass text contrast must meet 4.5:1');
    }
    const ocekavaneMaterialy = {
      den: { '--mat-ultrathin': [255, 253, 246, .10], '--mat-thin': [255, 253, 246, .28], '--mat-regular': [255, 253, 246, .36], '--mat-thick': [255, 253, 246, .46], '--mat-label-1': [34, 33, 26, 1], '--mat-label-2': [85, 83, 73, 1], '--mat-label-3': [102, 100, 90, 1], '--mat-separator': [34, 33, 26, .52] },
      noc: { '--mat-ultrathin': [0, 0, 0, .10], '--mat-thin': [37, 36, 29, .09], '--mat-regular': [37, 36, 29, .14], '--mat-thick': [37, 36, 29, .22], '--mat-label-1': [245, 242, 232, 1], '--mat-label-2': [208, 204, 184, 1], '--mat-label-3': [191, 187, 168, 1], '--mat-separator': [245, 242, 232, .30] }
    };
    const vlastnostiMaterialu = { '--mat-ultrathin': 'backgroundColor', '--mat-thin': 'backgroundColor', '--mat-regular': 'backgroundColor', '--mat-thick': 'backgroundColor', '--mat-label-1': 'color', '--mat-label-2': 'color', '--mat-label-3': 'color', '--mat-separator': 'borderColor' };
    for (const [kuze, ocekavano] of Object.entries(ocekavaneMaterialy)) {
      await page.evaluate(skin => { document.body.className = 'skin-' + skin; }, kuze);
      const skutecne = await page.evaluate(vlastnosti => Object.fromEntries(Object.entries(vlastnosti).map(([token, vlastnost]) => {
        const prvek = document.createElement('span');
        prvek.style[vlastnost] = 'var(' + token + ')';
        document.body.append(prvek);
        const styl = getComputedStyle(prvek)[vlastnost];
        const hodnoty = (styl.match(/[\d.]+/g) || []).slice(0, 4).map(Number);
        if (!/^rgba/i.test(styl)) hodnoty.push(1);
        prvek.remove();
        return [token, hodnoty];
      })), vlastnostiMaterialu);
      assert.deepEqual(skutecne, ocekavano, kuze + ' D60 standard material tokens');
      const metriky = await page.evaluate(() => {
        const barva = (token, vlastnost) => {
          const prvek = document.createElement('span');
          prvek.style[vlastnost] = 'var(' + token + ')';
          document.body.append(prvek);
          const cisla = (getComputedStyle(prvek)[vlastnost].match(/[\d.]+/g) || []).map(Number);
          prvek.remove();
          return cisla.length > 3 ? cisla.slice(0, 4) : [...cisla.slice(0, 3), 1];
        };
        const lum = rgb => rgb.slice(0, 3).map(kanal => {
          kanal /= 255;
          return kanal <= .04045 ? kanal / 12.92 : Math.pow((kanal + .055) / 1.055, 2.4);
        }).reduce((soucet, kanal, index) => soucet + kanal * [.2126, .7152, .0722][index], 0);
        const ratio = (a, b) => { const la = lum(a), lb = lum(b); return (Math.max(la, lb) + .05) / (Math.min(la, lb) + .05); };
        const zaklad = barva('--neu-bg', 'backgroundColor');
        const povrchy = ['--mat-ultrathin', '--mat-thin', '--mat-regular', '--mat-thick'].map(token => {
          const fill = barva(token, 'backgroundColor');
          return fill.slice(0, 3).map((kanal, index) => kanal * fill[3] + zaklad[index] * (1 - fill[3]));
        });
        const ink3 = barva('--mat-label-3', 'color');
        const cara = barva('--mat-separator', 'borderColor');
        return {
          povrchy: povrchy.map(rgb => rgb.map(Math.round).join(',')),
          kontrastInk3: povrchy.map(rgb => ratio(ink3, rgb)),
          kontrastCary: povrchy.map(rgb => ratio(cara.slice(0, 3).map((kanal, index) => kanal * cara[3] + rgb[index] * (1 - cara[3])), rgb))
        };
      });
      console.log(kuze + ' D60 material surfaces: ' + metriky.povrchy.join(' | ') + '; ink-3 min ' + Math.min(...metriky.kontrastInk3).toFixed(2) + ':1; separator ' + Math.min(...metriky.kontrastCary).toFixed(2) + ':1');
      assert(new Set(metriky.povrchy).size === 4, kuze + ' four standard materials must render as four distinct surfaces');
      assert(metriky.kontrastInk3.every(pomer => pomer >= 4.5), kuze + ' tertiary material ink must meet 4.5:1');
      assert(metriky.kontrastCary.every(pomer => pomer >= 1.5), kuze + ' material separators must remain visible at 1.5:1');
    }
    await page.evaluate(() => { document.body.className = 'app skin-den'; });
    if (tableSurfacesOnly) {
      // Exercise the three owned source sheets without rebuilding shared output.
      // Appending them is deliberate: every production selector below starts at
      // body:is(.skin-den,.skin-noc) and therefore still has to beat the existing Surface rules.
      for (const name of ['tabulka.css', 'neu.css', 'crm-console.css']) {
        await page.addStyleTag({ content: fs.readFileSync(path.join(__dirname, name), 'utf8') });
      }
      const examples = {
        kasa: ['.list.horici', '.deska-bok:has(> .list.cesty)'],
        klienti: ['.crm-panel.crm-primary'],
        nabidky: ['.crm-panel.crm-primary'],
        sliby: ['.crm-panel.crm-primary'],
        terminy: ['.q-seznam.prejezdovy'],
        automatizace: ['.q-seznam.pr-mrizka']
      };
      const measurements = [];
      for (const [width, height] of [[402, 874], [1024, 768], [1440, 900], [1920, 1080]]) {
        await page.setViewportSize({ width, height });
        for (const skin of ['den', 'noc']) {
          await page.evaluate(skin => { document.body.className = 'app skin-' + skin; }, skin);
          for (const [view, selectors] of Object.entries(examples)) {
            await page.evaluate(view => Etalon.app.jdi(view), view);
            for (const selector of selectors) {
              const measured = await page.locator('.view.on ' + selector).first().evaluate((owner, selector) => {
                const rgba = value => {
                  const match = value.match(/rgba?\(([^)]+)\)/);
                  if (!match) return null;
                  const parts = match[1].split(/[, ]+/).filter(Boolean).map(Number);
                  return [parts[0], parts[1], parts[2], parts.length > 3 ? parts[3] : 1];
                };
                const alpha = value => rgba(value)?.[3] ?? 1;
                const visiblePaint = style => style.backgroundImage !== 'none' || alpha(style.backgroundColor) > 0;
                const paintKey = style => style.backgroundImage !== 'none' ? style.backgroundImage : style.backgroundColor;
                const localPaint = element => {
                  for (let node = element; node; node = node.parentElement) {
                    const style = getComputedStyle(node);
                    if (visiblePaint(style)) return paintKey(style);
                  }
                  return '';
                };
                const style = getComputedStyle(owner);
                const parentPaint = localPaint(owner.parentElement);
                const borderWidths = ['Top', 'Right', 'Bottom', 'Left'].map(side => parseFloat(style['border' + side + 'Width']));
                const borderColors = ['Top', 'Right', 'Bottom', 'Left'].map(side => style['border' + side + 'Color']);
                const rows = [...owner.querySelectorAll(':scope > .row, :scope > .q-polozka, :scope > .tb-seznam > .q-polozka, tbody > tr:not([hidden])')];
                const rowPart = row => row?.querySelector(':scope > th, :scope > td') || row;
                const second = rows[1] && getComputedStyle(rowPart(rows[1]));
                const first = rows[0] && getComputedStyle(rowPart(rows[0]));
                const last = rows.at(-1) && getComputedStyle(rowPart(rows.at(-1)));
                const header = owner.querySelector('thead th, :scope > .tb-hlavicka');
                const headerStyle = header && getComputedStyle(header);
                const nested = [...owner.querySelectorAll('table.q-tabulka, table.crm-table, .tb-okno, .crm-table-wrap, .list, .q-seznam')]
                  .filter(node => node !== owner && node.getBoundingClientRect().width > 0 && node.getBoundingClientRect().height > 0)
                  .map(node => {
                    const nestedStyle = getComputedStyle(node);
                    return {
                      selector: node.tagName.toLowerCase() + '.' + [...node.classList].join('.'),
                      framed: ['Top', 'Right', 'Bottom', 'Left'].every(side =>
                        parseFloat(nestedStyle['border' + side + 'Width']) >= 1 && alpha(nestedStyle['border' + side + 'Color']) > 0)
                    };
                  });
                return {
                  selector,
                  face: paintKey(style), parentFace: parentPaint,
                  faceOpaque: visiblePaint(style) && !/rgba\([^)]*,\s*0(?:\.0+)?\)/.test(paintKey(style)),
                  faceDiffers: paintKey(style) !== parentPaint,
                  borderWidths, borderColors,
                  borderOpaque: borderColors.every(color => alpha(color) > 0),
                  radius: parseFloat(style.borderRadius), overflow: style.overflow,
                  ownerInset: Math.min(...['Top', 'Right', 'Bottom', 'Left'].map(side => parseFloat(style['padding' + side]) || 0)),
                  shadow: style.boxShadow,
                  rowCount: rows.length,
                  separator: !second || parseFloat(second.borderTopWidth) >= 1 || parseFloat(first.borderBottomWidth) >= 1,
                  headerSeparated: !headerStyle || paintKey(headerStyle) !== paintKey(style) || parseFloat(headerStyle.borderBottomWidth) >= 1 || headerStyle.boxShadow !== 'none',
                  breath: first ? Math.min(parseFloat(first.paddingLeft), parseFloat(first.paddingRight)) : 16,
                  lastBottom: last ? parseFloat(last.borderBottomWidth) : 0,
                  nested
                };
              }, selector);
              const label = width + 'px ' + skin + ' ' + view + ' ' + selector;
              assert(measured.faceOpaque && measured.faceDiffers, label + ': instrument face must be opaque and differ from its local ground');
              assert(measured.borderWidths.every(n => n >= 1) && measured.borderOpaque, label + ': owner needs a nontransparent four-edge perimeter');
              assert(measured.radius >= 18, label + ': data owner radius must be at least 18px');
              assert(measured.ownerInset >= 1 || measured.overflow !== 'visible', label + ': edge-to-edge rows must clip to the rounded owner');
              assert.notEqual(measured.shadow, 'none', label + ': data owner needs short physical depth');
              assert(measured.separator, label + ': visible rows need a separator');
              assert(measured.headerSeparated, label + ': table header needs tonal or ruled separation');
              assert(measured.breath >= 16, label + ': data needs at least 16px horizontal breath');
              assert.equal(measured.lastBottom, 0, label + ': the perimeter, not a duplicate row edge, must close the last row');
              assert(!measured.nested.some(node => node.framed), label + ': nested data markup must not draw a duplicate four-edge frame: ' + JSON.stringify(measured.nested));
              measurements.push({ width, skin, view, ...measured });
            }
          }
          // A list and a table exercise both data families. Their visible title
          // must be the top face of the same instrument, not loose ink above a
          // second rounded box.
          await page.evaluate(() => Etalon.app.jdi('knihovna'));
          for (const selector of ['.skupina > .q-seznam.mt1', '.skupina > table.q-tabulka.mt1']) {
            const joined = await page.locator('.view.on ' + selector).first().evaluate(owner => {
              const heading = owner.previousElementSibling;
              const hs = heading && getComputedStyle(heading);
              const os = getComputedStyle(owner);
              const hr = heading && heading.getBoundingClientRect();
              const or = owner.getBoundingClientRect();
              return {
                hasHeading: !!heading && heading.matches('.lbl,.head-line'),
                gap: hr ? or.top - hr.bottom : Infinity,
                leftDelta: hr ? Math.abs(or.left - hr.left) : Infinity,
                rightDelta: hr ? Math.abs(or.right - hr.right) : Infinity,
                headingPaint: hs ? hs.backgroundImage : 'none',
                headingColor: hs ? hs.backgroundColor : 'rgba(0, 0, 0, 0)',
                headingTopRadius: hs ? parseFloat(hs.borderTopLeftRadius) : 0,
                headingBottomRadius: hs ? parseFloat(hs.borderBottomLeftRadius) : 0,
                ownerTopRadius: parseFloat(os.borderTopLeftRadius),
                headingEdges: hs ? [hs.borderTopWidth, hs.borderRightWidth, hs.borderLeftWidth].map(parseFloat) : [],
                ownerEdges: [os.borderRightWidth, os.borderBottomWidth, os.borderLeftWidth].map(parseFloat),
                ownerPaint: os.backgroundImage,
                ownerColor: os.backgroundColor,
                shadow: hs && hs.boxShadow !== 'none' ? hs.boxShadow : os.boxShadow
              };
            });
            const label = width + 'px ' + skin + ' knihovna ' + selector;
            assert(joined.hasHeading, label + ': data instrument needs a preceding heading');
            assert(joined.gap <= 1, label + ': heading and data body must meet without ground between them');
            assert(joined.leftDelta <= 1 && joined.rightDelta <= 1, label + ': heading and body must share both outer edges');
            assert(joined.headingPaint !== 'none' || joined.headingColor !== 'rgba(0, 0, 0, 0)', label + ': heading needs the instrument face');
            assert(joined.headingTopRadius >= 18 && joined.headingBottomRadius === 0, label + ': only the heading may close the top corners');
            assert(joined.ownerTopRadius === 0, label + ': body must continue the heading instead of starting a second box');
            assert(joined.headingEdges.every(edge => edge >= 1) && joined.ownerEdges.every(edge => edge >= 1), label + ': the joined instrument needs one complete outer perimeter');
            assert(joined.ownerPaint !== 'none' || joined.ownerColor !== 'rgba(0, 0, 0, 0)', label + ': data body needs an opaque instrument face');
            assert.notEqual(joined.shadow, 'none', label + ': the joined instrument needs physical depth');
          }
          // Data's table-only sidebar does not own a panel frame. Its local
          // heading stays ink, so the table must retain its own top edge.
          await page.evaluate(() => Etalon.app.jdi('data'));
          const sidebarTable = await page.locator('.view.on .deska-bok > table.q-tabulka').evaluate(table => {
            const ts = getComputedStyle(table);
            const hs = getComputedStyle(table.previousElementSibling);
            return {
              edges: ['Top', 'Right', 'Bottom', 'Left'].map(side => parseFloat(ts['border' + side + 'Width'])),
              topRadius: parseFloat(ts.borderTopLeftRadius),
              image: ts.backgroundImage,
              shadow: ts.boxShadow,
              headingImage: hs.backgroundImage,
              headingColor: hs.backgroundColor,
              headingShadow: hs.boxShadow
            };
          });
          const sidebarLabel = width + 'px ' + skin + ' data sidebar table';
          assert(sidebarTable.edges.every(edge => edge >= 1), sidebarLabel + ': standalone table needs all four edges');
          assert(sidebarTable.topRadius >= 18, sidebarLabel + ': standalone table must close its own top corners');
          assert(sidebarTable.image.startsWith('linear-gradient') && sidebarTable.shadow !== 'none', sidebarLabel + ': standalone table needs physical material');
          assert(sidebarTable.headingImage === 'none' && sidebarTable.headingColor === 'rgba(0, 0, 0, 0)' && sidebarTable.headingShadow === 'none', sidebarLabel + ': local heading must not add another frame');
          // Inside an already framed side panel the parent remains the only
          // owner. Its local heading and list must not recreate the joined
          // sibling instrument used on bare ground.
          await page.evaluate(() => Etalon.app.jdi('zakazky'));
          const delegated = await page.locator('.view.on .deska-bok > .lbl:has(+ .list)').first().evaluate(heading => {
            const owner = heading.closest('.deska-bok');
            const body = heading.nextElementSibling;
            const hs = getComputedStyle(heading);
            const os = getComputedStyle(owner);
            const bs = getComputedStyle(body);
            return {
              headingBackground: hs.backgroundColor,
              headingImage: hs.backgroundImage,
              headingShadow: hs.boxShadow,
              ownerBackground: os.backgroundImage,
              ownerColor: os.backgroundColor,
              ownerShadow: os.boxShadow,
              bodyEdges: [bs.borderTopWidth, bs.borderRightWidth, bs.borderBottomWidth, bs.borderLeftWidth].map(parseFloat),
              bodyShadow: bs.boxShadow
            };
          });
          const delegatedLabel = width + 'px ' + skin + ' nested data heading';
          assert(delegated.headingImage === 'none' && delegated.headingBackground === 'rgba(0, 0, 0, 0)', delegatedLabel + ': nested heading must stay transparent');
          assert.equal(delegated.headingShadow, 'none', delegatedLabel + ': nested heading must not add a second shadow');
          assert(delegated.ownerBackground !== 'none' || delegated.ownerColor !== 'rgba(0, 0, 0, 0)', delegatedLabel + ': enclosing panel needs the instrument face');
          assert.notEqual(delegated.ownerShadow, 'none', delegatedLabel + ': enclosing panel needs physical depth');
          assert(delegated.bodyEdges.every(edge => edge === 0), delegatedLabel + ': nested data body must delegate its perimeter');
          assert.equal(delegated.bodyShadow, 'none', delegatedLabel + ': nested data body must not add a second shadow');
          // Documents nests panels inside a grid rather than directly under
          // console-aside. Their content still needs the same owner inset.
          await page.evaluate(() => Etalon.app.jdi('dokumenty'));
          await page.locator('.view.on [data-p="dkObjednavky"] .prazdno').waitFor({ state: 'attached' });
          // Filling the empty list activates its :has() owner recipe. Even
          // reduced-motion transitions have a pre-frame 0px inset; measure
          // after their natural completion, without changing the animation.
          await waitForPanelFaces(page);
          const documentPanels = await page.locator('.view.on .deska-bok:has(> .list:not(:empty))').evaluateAll(owners => owners.map(owner => {
            const s = getComputedStyle(owner);
            const heading = owner.querySelector(':scope > .lbl');
            const row = owner.querySelector(':scope > .list > .row');
            return { inset: Math.min(parseFloat(s.paddingLeft), parseFloat(s.paddingRight)),
              headingX: heading.getBoundingClientRect().left,
              rowX: row?.getBoundingClientRect().left };
          }));
          assert.equal(documentPanels.length, 2, width + 'px ' + skin + ' Documents owner inventory');
          assert.equal(await page.locator('.view.on [data-p="dkObjednavky"]').locator('..').locator('.prazdno').count(), 1,
            width + 'px ' + skin + ' Orders must have only one empty-state message');
          documentPanels.forEach((panel, index) => {
            const label = width + 'px ' + skin + ' Documents panel ' + index;
            assert(panel.inset >= 16, label + ': nested grid panel needs a real content inset');
            if (panel.rowX !== undefined) assert(Math.abs(panel.headingX - panel.rowX) <= 1, label + ': heading and row must share one inset');
          });
          await page.evaluate(() => {
            Etalon.app.jdi('kasa');
            Etalon.kresba.prstenec(document.querySelector('.view.on [data-p="rozpadPrstenec"]'), {
              dily: [{ jmeno: 'Paid', hodnota: 20 }, { jmeno: 'To invoice', hodnota: 80 }],
              format: String, stred: '100'
            });
          });
          const chart = await page.locator('.view.on [data-p="rozpadPrstenec"]').evaluate(owner => {
            const read = element => { const s = getComputedStyle(element); return {
              border: ['Top', 'Right', 'Bottom', 'Left'].map(side => parseFloat(s['border' + side + 'Width'])),
              background: s.backgroundColor, image: s.backgroundImage, radius: parseFloat(s.borderRadius), shadow: s.boxShadow
            }; };
            const svg = owner.querySelector('svg.kresba.prstenec');
            return { owner: read(owner), svg: svg ? read(svg) : null };
          });
          assert(chart.svg, skin + ' donut test must exercise the rendered SVG');
          for (const [part, style] of Object.entries(chart)) {
            if (!style) continue;
            assert(style.border.every(n => n === 0) && style.background === 'rgba(0, 0, 0, 0)' &&
              style.image === 'none' && style.radius === 0 && style.shadow === 'none', skin + ' donut ' + part + ' must remain unframed');
          }
        }
      }
      console.log('TABLE_SURFACE_MEASUREMENTS=' + JSON.stringify(measurements));
      console.log('Table surfaces: ' + measurements.length + ' real owner/skin/viewport checks passed.');
      assert.deepEqual(errors, []);
      return;
    }
    let measured = 0;
    for (const width of [402, 1024, 1440]) {
      await page.setViewportSize({ width, height: width === 402 ? 874 : (width === 1024 ? 768 : 900) });
      for (const skin of ['den', 'noc']) {
        await page.evaluate(skin => { document.body.className = 'app skin-' + skin; }, skin);
        const views = await page.locator('.view[data-view]').evaluateAll(xs => xs.map(x => x.dataset.view).filter(x => x !== 'rejstrik'));
        assert.equal(views.length, 41, 'Root modules and internal detail views must all remain reachable');
        for (const view of views) {
          await page.evaluate(view => Etalon.app.jdi(view), view);
          await waitForPanelFaces(page);
          const result = await page.evaluate(() => {
            const view = document.querySelector('.view.on');
            const s = getComputedStyle(view.querySelector('.screen'));
            const dataTables = [...view.querySelectorAll('table.q-tabulka, table.crm-table')];
            const owners = dataTables.map(t =>
              t.classList.contains('crm-table') ? t.closest('.crm-table-wrap') :
              (t.classList.contains('tb-mrizka') ? t.closest('.tb-okno') : t));
            const frames = [...new Set(owners.filter(Boolean))];
            return {
              view: view.dataset.view, color: s.backgroundColor, image: s.backgroundImage,
              hidden: [...view.querySelectorAll('[hidden]')].filter(x => getComputedStyle(x).display !== 'none').length,
              blur: [...view.querySelectorAll('*')].filter(x => getComputedStyle(x).backdropFilter !== 'none').length,
              raisedHeaders: [...view.querySelectorAll(':is(.q-karta,.crm-panel,.sk-plat,.neu-card,.deska-bok,.drawer,.sheet,.q-dialog,.material) .head-line')]
                .filter(x => getComputedStyle(x).boxShadow !== 'none').length,
              tableSurfaces: owners.every(Boolean) && frames.every(x => {
                const flat = element => {
                  const c = getComputedStyle(element);
                  return c.backgroundColor === 'rgba(0, 0, 0, 0)' && c.backgroundImage === 'none' &&
                    c.boxShadow === 'none' && parseFloat(c.borderTopWidth) === 0 &&
                    parseFloat(c.borderRightWidth) === 0 && parseFloat(c.borderBottomWidth) === 0 &&
                    parseFloat(c.borderLeftWidth) === 0 && (c.outlineStyle === 'none' || parseFloat(c.outlineWidth) === 0);
                };
                const heading = x.previousElementSibling;
                return flat(x) && (!heading || !heading.matches('.lbl,.head-line') || flat(heading));
              }),
              tableBottoms: dataTables.every(t => [...t.querySelectorAll('tbody tr:last-child > td')]
                .every(td => parseFloat(getComputedStyle(td).borderBottomWidth) === 0)),
              numberFaces: [...view.querySelectorAll('.pocet')].filter(x => {
                const b = x.getBoundingClientRect(), c = getComputedStyle(x);
                return b.width > 0 && b.height > 0 && c.visibility !== 'hidden';
              }).every(x => {
                const c = getComputedStyle(x);
                return c.backgroundColor === 'rgba(0, 0, 0, 0)' && c.backgroundImage === 'none' &&
                  c.boxShadow === 'none' && parseFloat(c.borderTopWidth) === 0;
              }),
              dockSelection: [...view.querySelectorAll('.dock .slot.on,.dock .slot[aria-current="page"]')].every(x => {
                const c = getComputedStyle(x), before = getComputedStyle(x, '::before');
                return c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.backgroundImage === 'none' &&
                  c.boxShadow === 'none' && before.content === 'none';
              }),
              panelFrames: [...view.querySelectorAll('.deska-bok:has(> :is(.list,.q-seznam):not(:empty))')].filter(x => {
                const b = x.getBoundingClientRect(), c = getComputedStyle(x);
                return b.width > 0 && b.height > 0 && c.visibility !== 'hidden';
              }).every(x => {
                const face = getComputedStyle(x);
                return parseFloat(face.borderTopWidth) >= 1 && parseFloat(face.borderRightWidth) >= 1 &&
                  parseFloat(face.borderBottomWidth) >= 1 && parseFloat(face.borderLeftWidth) >= 1 &&
                  parseFloat(face.borderRadius) >= 18 && face.boxShadow !== 'none' &&
                  (face.backgroundImage !== 'none' || face.backgroundColor !== 'rgba(0, 0, 0, 0)');
              }),
              buttonDepth: [...view.querySelectorAll('.q-btn,.pill,.neu-btn,.neu-btn-primary')].filter(x => {
                const b = x.getBoundingClientRect(), c = getComputedStyle(x);
                return b.width > 0 && b.height > 0 && c.visibility !== 'hidden' &&
                  !x.matches('.dock .slot.on,.dock .slot[aria-current="page"]');
              }).every(x => {
                const c = getComputedStyle(x);
                if (x.matches('.q-btn.tichy,.q-btn.text,.q-btn.holy,.pill.ghost')) {
                  const face = getComputedStyle(x, '::before');
                  return face.boxShadow !== 'none' && face.backgroundImage !== 'none';
                }
                return c.boxShadow !== 'none' && c.backgroundImage !== 'none';
              }),
              hoverShapes: [...view.querySelectorAll('.q-btn,.pill,.neu-btn,.neu-btn-primary,.slot,.q-chip,.q-nabidka-polozka')].filter(x => {
                const b = x.getBoundingClientRect(), c = getComputedStyle(x);
                return b.width > 0 && b.height > 0 && c.visibility !== 'hidden';
              }).every(x => {
                const c = getComputedStyle(x);
                return parseFloat(c.borderRadius) >= 8;
              })
            };
          });
          assert.equal(result.view, view);
          assert.equal(result.color, skin === 'den' ? 'rgb(213, 219, 226)' : 'rgb(32, 40, 50)', view);
          assert.equal(result.image, 'none', view);
          assert.equal(result.hidden, 0, view + ': hidden');
          assert.equal(result.blur, 0, view + ': blur');
          assert.equal(result.raisedHeaders, 0, view + ': headings must not become nested raised objects');
          assert(result.tableSurfaces, view + ': table numbers must sit on the page without a raised light perimeter');
          assert(result.tableBottoms, view + ': the last row must not paint a second bottom edge');
          assert(result.numberFaces, view + ': count numbers must not paint a light badge or frame');
          assert(result.dockSelection, view + ': active navigation must be one flat full tile without a pseudo-element');
          assert(result.panelFrames, view + ': every visible side data panel must have four edges, corners and physical depth');
          assert(result.buttonDepth, view + ': every visible button control must retain a material face and physical depth');
          assert(result.hoverShapes, view + ': hoverable controls must clip their highlight to a rounded face');
          measured++;
        }
        await page.evaluate(() => Etalon.app.jdi('prehled'));
        const layout = await page.evaluate(() => {
          const stage = document.querySelector('.view.on .stage').getBoundingClientRect();
          const dock = document.querySelector('.view.on .dock').getBoundingClientRect();
          return { stageWidth: stage.width, stageX: stage.x, stagePaddingTop: parseFloat(getComputedStyle(document.querySelector('.view.on .stage')).paddingTop), dockX: dock.x, dockY: dock.y, dockWidth: dock.width, dockHeight: dock.height,
            navigation: [...document.querySelectorAll('.view.on .dock .slots [data-go]')].map(x => x.dataset.go) };
        });
        assert(Math.abs(layout.stageWidth - width) <= 1 && Math.abs(layout.stageX) <= 1, 'Workspace must use the viewport, without the former left rail');
        if (width === 1024) {
          assert(layout.dockHeight <= 161, 'Intermediate desktop navigation must stay compact');
          assert(layout.stagePaddingTop <= 192, 'Intermediate desktop content must begin within one quarter of the viewport');
          for (const crmView of ['klienti', 'nabidky', 'sliby', 'pipeline', 'klient-plus']) {
            await page.evaluate(view => Etalon.app.jdi(view), crmView);
            const crmStage = await page.locator('.view.on .stage.crm-shell').boundingBox();
            assert(crmStage && Math.abs(crmStage.x) <= 1 && Math.abs(crmStage.width - width) <= 1,
              crmView + ': simulated phone status bar must not shift the desktop workspace');
          }
          await page.evaluate(() => Etalon.app.jdi('prehled'));
        }
        if (width === 1440) {
          assert.equal(layout.navigation.length, 15, 'Desktop navigation must expose exactly fifteen modules');
          assert.equal(new Set(layout.navigation).size, 15, 'Navigation destinations must be unique');
          assert(layout.navigation.includes('github') && layout.navigation.includes('seo'), 'GitHub and SEO must be direct destinations');
          assert.equal(layout.dockX, 24); assert.equal(layout.dockY, 12); assert.equal(layout.dockWidth, width - 48);
          assert.equal(await page.locator('.view.on .console-emblem').count(), 0,
            'Desktop brand must carry no emblem: the Papayai fruit mark was removed on 2 October 2026');
          assert.equal(await page.locator('.view.on .console-tools .console-emblem').count(), 0,
            'No emblem may sit beside Capture either');
          assert.equal(await page.locator('.view.on .pr-logo').count(), 0,
            'Overview must not carry a brand mark of its own');
          const detailMarker = await page.locator('.view.on .pr-values summary').first().evaluate(el => {
            const c = getComputedStyle(el, '::before');
            return { content: c.content, width: parseFloat(c.width), transform: c.transform };
          });
          assert(!/[+\-]/.test(detailMarker.content) && detailMarker.width >= 7 && detailMarker.transform !== 'none',
            'Overview details use a drawn chevron, not an ASCII plus or minus');
          const commandKey = await page.locator('.view.on .bok-povel .q-klavesa').evaluate(el => {
            const c = getComputedStyle(el);
            return { image: c.backgroundImage, shadow: c.boxShadow, face: c.getPropertyValue('--sk-ovladac').trim() };
          });
          assert(!/rgb\(48, 48, 48\)|rgb\(41, 41, 41\)/.test(commandKey.image),
            'The light Command key must not inherit the retired black rail material');
          assert.notEqual(commandKey.shadow, 'none', 'The Command shortcut must read as a physical key');
          if (skin === 'den') {
            await page.locator('.view.on [data-povel]').click();
            const commandSelection = await page.locator('.povel-vstup').evaluate(el => {
              const c = getComputedStyle(el, '::selection');
              return { background: c.backgroundColor, color: c.color };
            });
            assert(!/rgb\(25, 36, 45\)|rgb\(0, 0, 0\)/.test(commandSelection.background),
              'Selecting text in the light Command search must not black out the field');
            assert(commandSelection.color.match(/\d+/g).slice(0, 3).every(v => Number(v) < 100),
              'Selected Command search text must retain dark light-skin ink');
            await page.keyboard.press('Escape');
          }
          await page.evaluate(() => {
            Etalon.app.jdi('kasa');
            const host = document.querySelector('.view.on [data-p="rozpadPrstenec"]');
            Etalon.kresba.prstenec(host, {
              dily: [{ jmeno: 'Paid', hodnota: 20 }, { jmeno: 'To invoice', hodnota: 80 }],
              format: String, stred: '100'
            });
          });
          const donutHost = await page.locator('.view.on [data-p="rozpadPrstenec"]').evaluate(el => {
            const c = getComputedStyle(el), svg = el.querySelector('svg.kresba.prstenec'), s = getComputedStyle(svg);
            return { border: [c.borderTopWidth, c.borderRightWidth, c.borderBottomWidth, c.borderLeftWidth],
              shadow: c.boxShadow, background: c.backgroundColor, padding: c.padding, radius: c.borderRadius,
              svg: { border: [s.borderTopWidth, s.borderRightWidth, s.borderBottomWidth, s.borderLeftWidth],
                shadow: s.boxShadow, background: s.backgroundColor, padding: s.padding, radius: s.borderRadius } };
          });
          assert.deepEqual(donutHost.border, ['0px', '0px', '0px', '0px'], 'The Cash donut host must remain unboxed');
          assert.equal(donutHost.shadow, 'none', 'The Cash donut host must not acquire a card shadow');
          assert.equal(donutHost.background, 'rgba(0, 0, 0, 0)', 'The Cash donut host must remain on the parent surface');
          assert.equal(donutHost.padding, '0px', 'The Cash donut host must not create a padded square');
          assert.equal(parseFloat(donutHost.radius), 0, 'The Cash donut host must not draw rounded card corners');
          assert.deepEqual(donutHost.svg.border, ['0px', '0px', '0px', '0px'], 'The donut SVG must have no frame');
          assert.equal(donutHost.svg.shadow, 'none', 'The donut SVG must have no inset card shadow');
          assert.equal(donutHost.svg.background, 'rgba(0, 0, 0, 0)', 'The donut SVG must remain transparent');
          assert.equal(donutHost.svg.padding, '0px', 'The donut SVG must not create a padded square');
          assert.equal(parseFloat(donutHost.svg.radius), 0, 'The donut SVG must not draw rounded card corners');
          await page.evaluate(() => Etalon.app.jdi('prehled'));
        }
        if (width === 402) {
          const menu = page.locator('.view.on [data-medailon]');
          const box = await menu.boundingBox();
          assert.equal(box.width, 52, 'Console module launcher must retain its 52px touch target');
          assert.equal(box.height, 52);
          const plus = await menu.evaluate(el => {
            const nodes = [el, ...el.querySelectorAll('*')];
            return nodes.flatMap(node => [node.textContent, getComputedStyle(node, '::before').content, getComputedStyle(node, '::after').content]).join(' ');
          });
          assert(!plus.includes('+'), 'The workspace launcher must not expose the old plus sign');
          assert.equal(await menu.locator('.menu-znak').count(), 1, 'The launcher must expose one workspace menu mark');
          const slots = await page.locator('.view.on .dock .slots .slot').evaluateAll(xs => xs.map(x => {
            const b = x.getBoundingClientRect(), hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
            return { width: b.width, height: b.height, left: b.left, right: b.right, clickable: x === hit || x.contains(hit) };
          }));
          assert.equal(slots.length, 4, 'Mobile quick routes must flank the module launcher');
          assert(slots.every(x => x.width >= 44 && x.height >= 44 && x.left >= 0 && x.right <= width && x.clickable), 'Every mobile quick route must fit, retain its target and receive pointer hits');
          const response = await menu.evaluate(async el => {
            const t = performance.now();
            el.click();
            const sync = performance.now() - t;
            const frame = await new Promise(resolve => requestAnimationFrame(() => resolve(performance.now() - t)));
            const durations = [...document.querySelectorAll('.view.on .stage')].flatMap(x => x.getAnimations({ subtree: true })).map(x => x.effect && x.effect.getTiming().duration).filter(Number.isFinite);
            return { sync, frame, max: durations.length ? Math.max(...durations) : 0 };
          });
          assert(response.sync < 50, 'Launcher handler must not block the first response: ' + JSON.stringify(response));
          assert(response.frame < 80, 'Launcher must paint within five frames: ' + JSON.stringify(response));
          assert(response.max <= 300, 'Menu arrival must settle within 300 ms: ' + JSON.stringify(response));
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'nabidka');
          await page.evaluate(() => Etalon.app.jdi('prehled'));
          await page.waitForTimeout(240);
          await menu.hover();
          await page.mouse.down();
          await page.waitForTimeout(600);
          await page.mouse.up();
          await page.waitForTimeout(50);
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'nabidka', 'Holding or tapping the launcher may only open the workspace menu');
          assert.equal(await page.locator('.view.on .mods .mod:not([data-menu-utility])').count(), 15, 'Mobile menu must retain all fifteen destinations');
          assert.equal(await page.locator('.view.on .mods .mod[data-menu-utility][data-go="zapis"]').count(), 1, 'Voice capture must be one explicit menu utility');
          const centered = await page.locator('.view.on .console-main').evaluate(x => {
            const b = x.getBoundingClientRect();
            const view = x.closest('.view');
            const stage = view.querySelector('.stage');
            const dock = view.querySelector('.dock').getBoundingClientRect();
            return { x: b.x + b.width / 2, top: b.top, height: b.height, dockTop: dock.top,
              scrollHeight: stage.scrollHeight, clientHeight: stage.clientHeight };
          });
          assert(Math.abs(centered.x - 201) <= 1, 'Mobile workspace menu must be horizontally centered');
          assert(centered.top >= 0 && centered.top <= 80 && centered.scrollHeight > centered.clientHeight,
            'Grouped Menu must start near the top and scroll inside its stage: ' + JSON.stringify(centered));
          const finalClearance = await page.locator('.view.on .stage').evaluate(stage => {
            stage.scrollTop = stage.scrollHeight;
            const view = stage.closest('.view');
            const last = view.querySelector('[data-menu-utility]').getBoundingClientRect();
            const dock = view.querySelector('.dock').getBoundingClientRect();
            return dock.top - last.bottom;
          });
          assert(finalClearance >= 8, 'The final Menu row must clear the fixed dock after scrolling: ' + finalClearance);
          await page.locator('.view.on [data-menu-utility][data-go="zapis"]').click();
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'zapis', 'Voice utility must open Capture without using the launcher');
          assert.equal(await page.locator('.view.on [data-hlas-toggle]').count(), 1, 'Capture must expose its own recording control');
          const voiceControl = page.locator('.view.on [data-hlas-toggle]');
          await voiceControl.click();
          assert(await voiceControl.evaluate(x => x.classList.contains('nahrava') && x.getAttribute('aria-pressed') === 'true'), 'Capture control must start recording on its own click');
          await page.waitForTimeout(1100);
          await voiceControl.click();
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'hromadka', 'Second Capture click must stop and save the note');
          await page.evaluate(() => Etalon.app.jdi('nabidka'));
          const held = page.locator('.view.on .mods .mod[data-go="prehled"]');
          await held.hover();
          await page.mouse.down();
          await page.waitForTimeout(600);
          await page.mouse.up();
          assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'prehled', 'Holding a module must activate it normally, not enter the removed edit mode');
          await page.evaluate(() => Etalon.app.jdi('prehled'));
        }
        const values = page.locator('.view.on .pr-values').first();
        await values.locator('summary').click();
        assert.equal(await values.locator('dd').count(), 6);
        assert(await values.locator('dl').isVisible());
        await values.locator('summary').click();
        assert(!(await values.locator('dl').isVisible()));
        const balance = page.locator('.view.on .pr-chart-empty [data-go="nastaveni"]');
        await balance.click();
        assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'nastaveni', 'Zadani zustatku musi vest do Settings');
        await page.evaluate(() => Etalon.app.jdi('prehled'));
        const card = page.locator('.view.on .pr-hero');
        const recipes = skin === 'den' ? ELEVACE_CONSOLE : ELEVACE_CONSOLE_NOC;
        const material = await page.evaluate(recipes => {
          const probe = document.createElement('div'); probe.style.transition = 'none'; document.body.appendChild(probe);
          const expected = {};
          for (const [key, recipe] of Object.entries(recipes)) {
            probe.style.setProperty('box-shadow', recipe, 'important');
            expected[key] = getComputedStyle(probe).boxShadow;
          }
          probe.remove();
          const read = selector => { const x = document.querySelector('.view.on ' + selector), s = getComputedStyle(x); return { shadow: s.boxShadow, image: s.backgroundImage }; };
          return { expected, raised: read('.pr-hero'), well: read('.pr-bars'), key: read('.pr-cta'), chassis: read('.dock') };
        }, recipes);
        assert.equal(material.raised.shadow, material.expected.consoleOut, 'Raised financial instrument must have the exact four-layer recipe');
        assert.equal(material.well.shadow, material.expected.consoleIn, 'Inset revenue plot must have its inner depth plus edge');
        assert.equal(material.key.shadow, material.expected.consoleKey, 'Primary control must have the exact raised-key recipe');
        assert.equal(material.chassis.shadow, material.expected.consoleFloat, 'Console chassis must have the floating recipe');
        assert.match(material.raised.image, /^linear-gradient\(145deg,/, 'Instrument face must carry directional light');
        assert.match(material.well.image, /^linear-gradient\(145deg,/, 'Recess must carry directional light');
        const capture = page.locator('.view.on .pr-cta');
        await page.keyboard.press('Tab');
        await capture.focus();
        assert.equal(await capture.evaluate(x => getComputedStyle(x).outlineStyle), 'solid');
        // surface.css preserves a .01ms completion event under reduced motion.
        assert(await capture.evaluate(x => getComputedStyle(x).transitionDuration.split(',').every(n => parseFloat(n) <= .00001)), 'Reduced motion must be immediate, at most .01ms');
        assert.equal(await capture.evaluate(x => getComputedStyle(x).color), skin === 'den' ? 'rgb(29, 40, 52)' : 'rgb(20, 32, 43)');
        const contrast = await capture.evaluate(x => {
          const s = getComputedStyle(x);
          const rgb = text => (text.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
          const lum = c => c.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0);
          const ink = lum(rgb(s.color));
          return (s.backgroundImage.match(/rgb\([^)]*\)/g) || []).map(c => { const face = lum(rgb(c)); return (Math.max(ink, face) + .05) / (Math.min(ink, face) + .05); });
        });
        assert(contrast.length >= 2 && contrast.every(n => n >= 4.5), 'Primary text must meet 4.5:1 against every gradient stop');
        const days = page.locator('.view.on .pr-week .pr-day');
        assert.equal(await days.count(), 7, 'The weekly agenda must keep all seven days');
        for (const day of await days.all()) {
          await day.scrollIntoViewIfNeeded();
          const b = await day.boundingBox();
          assert(b.width >= 44 && b.height >= 44, 'Agenda day must retain its own 44px target in the horizontal scroller');
        }
        await days.last().click();
        assert.equal(await page.locator('.view.on').getAttribute('data-view'), 'kalendar', 'Agenda day must open the real calendar');
        await page.evaluate(() => Etalon.app.jdi('prehled'));
        await page.evaluate(() => { document.activeElement?.blur(); document.querySelector('.view.on .stage').scrollTop = 0; });
        await page.screenshot({ path: '/tmp/papayai-console-' + width + '-' + skin + '.png' });
        console.log(width + 'px ' + skin + ': 41 views, navigation, material and contrast passed');
      }
    }
    assert.deepEqual(errors, []);
    console.log('Console: ' + measured + ' view/skin/width combinations; exact 3D recipes, 15 modules, full-width layout, contrast, hidden, focus and reduced motion passed.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
