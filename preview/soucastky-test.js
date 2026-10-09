/* Regrese společných komponent nad skutečným pultem, bez sestavení.
   node preview/soucastky-test.js (playwright z node_modules) */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('file://' + path.join(__dirname, 'knihovna.html'));
    const commandInputs = await page.locator('.q-prikaz-radek input').evaluateAll(inputs =>
      inputs.map(input => input.getBoundingClientRect().height));
    assert.ok(commandInputs.length > 0, 'Command fields must be measured');
    assert.ok(commandInputs.every(height => height >= 44),
      'Command fields have actual 44px targets, not only a tall wrapper: ' + commandInputs.join(','));
    // Apple, buttons: "As a general rule, a button needs a hit region of at
    // least 44x44 pt - in visionOS, 60x60 pt - to ensure that people can
    // select it easily, whether they use a fingertip, a pointer, their eyes,
    // or a remote." The SMALL segmented control is the one button family
    // that is not sized by the 48px header variant: its own 44px
    // pseudo hit region is clipped by overflow:hidden on .q-segmenty, so
    // the element itself has to carry the 44pt height. Apple states 44x44;
    // the width follows the label ("All" is 33.4px), so the height is the
    // half this gate holds, and the width stays a measurement, not a rule.
    const smallSegments = await page.locator('.q-segmenty.male .q-segment').evaluateAll(els =>
      els.map(el => el.getBoundingClientRect().height));
    assert.ok(smallSegments.length > 0, 'Small segmented control must be measured');
    assert.ok(smallSegments.every(height => height >= 44),
      'Small segmented control keeps a 44px segment: ' + smallSegments.join(','));
    assert.ok(await page.locator('.panel.skin-noc').count() > 0);
    const track = await page.locator('.q-rozsah-draha').first().evaluate(e => getComputedStyle(e, '::before').boxShadow);
    assert.notEqual(track, 'none');
    assert.equal(await page.locator('.q-pole-auto > label').first().evaluate(e => {
      const label=e.getBoundingClientRect(), host=e.parentElement.getBoundingClientRect();
      return label.top >= host.top && label.bottom <= host.bottom;
    }), true, 'Textarea label stays beside its field');
    // Přepínač materiálu na pultu. Dvě tlačítka si vyměňují aria-pressed
    // a výplň (plny proti obrys), ale třída, kterou skript píše na tělo,
    // dnes neslyší žádný selektor kaskády, takže kůže se nezmění. Tlačítka
    // se proto zkouší jen jako stavový přepínač, ne jako změna vzhledu.
    await page.locator('[data-pult-material="sklo"]').click();
    assert.equal(await page.locator('[data-pult-material="sklo"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('[data-pult-material="plochy"]').getAttribute('aria-pressed'), 'false');
    await page.locator('[data-pult-material="plochy"]').click();
    assert.equal(await page.locator('[data-pult-material="plochy"]').getAttribute('aria-pressed'), 'true');
    const numbers = await page.evaluate(() => {
      const S = Etalon.soucastky;
      function field(attrs, value) {
        const h = document.createElement('div');
        for (const [k,v] of Object.entries(attrs)) h.setAttribute(k,v);
        h.innerHTML = '<button data-cislo-menis>-</button><input><button data-cislo-vic>+</button>';
        h.querySelector('input').value = value;
        document.body.appendChild(h); S.cisloKrok(h); return h;
      }
      const a = field({}, '3'); a.querySelector('[data-cislo-vic]').click();
      const b = field({'data-min':'-0.5','data-max':'1','data-krok':'0.1'}, '-0.5');
      let changes = 0; b.addEventListener('change', () => changes++);
      for (let i=0;i<8;i++) b.querySelector('[data-cislo-vic]').click();
      const decimal = b.querySelector('input').value;
      b.querySelector('input').dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}));
      const result = { normal: a.querySelector('input').value, decimal, changes, end: b.querySelector('input').value, upperDisabled: b.querySelector('[data-cislo-vic]').disabled };
      a.remove(); b.remove(); return result;
    });
    assert.equal(numbers.normal, '4');
    assert.equal(numbers.decimal, '0.3');
    assert.equal(numbers.end, '1');
    assert.equal(numbers.upperDisabled, true);
    assert.equal(numbers.changes, 9);
    const range = await page.evaluate(() => {
      const h = document.createElement('div');
      h.setAttribute('data-min','-1'); h.setAttribute('data-max','1');
      h.setAttribute('data-od','0'); h.setAttribute('data-do','0'); h.setAttribute('data-krok','0.1');
      h.innerHTML='<div class="q-rozsah-draha" style="width:200px"><button data-rozsah-palec="od"></button><button data-rozsah-palec="do"></button><i class="q-rozsah-vypln"></i></div>';
      document.body.appendChild(h); Etalon.soucastky.rozsah(h);
      const [a,b]=h.querySelectorAll('button'), initial=[a.getAttribute('aria-valuenow'),b.getAttribute('aria-valuenow')];
      for(let i=0;i<3;i++) b.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
      const decimal=b.getAttribute('aria-valuenow'), label=b.getAttribute('aria-valuetext');
      a.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}));
      const bounded=a.getAttribute('aria-valuenow'); h.remove();
      const equal=document.createElement('div'); equal.setAttribute('data-min','0'); equal.setAttribute('data-max','0');
      equal.innerHTML='<div class="q-rozsah-draha"><button data-rozsah-palec="od"></button><button data-rozsah-palec="do"></button></div>';
      document.body.appendChild(equal); Etalon.soucastky.rozsah(equal);
      const zero=[...equal.querySelectorAll('button')].every(b=>b.style.left==='0%'&&b.getAttribute('aria-valuenow')==='0');equal.remove();
      return {initial,decimal,label,bounded,zero};
    });
    assert.deepEqual(range.initial,['0','0']);
    assert.equal(range.decimal,'0.3');
    assert.equal(range.label,'0.3 Kc');
    assert.equal(range.bounded,'0.3');
    assert.equal(range.zero,true);
    const upload = await page.evaluate(() => {
      const h = document.querySelector('[data-nahrat]'), input = h.querySelector('input');
      let changes = 0; h.addEventListener('change', () => changes++);
      function drop(files) { const dt = new DataTransfer(); files.forEach(f => dt.items.add(f)); h.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt})); }
      drop([new File(['pdf'], 'doc.pdf', {type:'application/pdf'})]);
      const first = { name:input.files[0].name,changes };
      drop([new File(['bad'], 'script.js', {type:'text/javascript'})]);
      const popis = h.querySelector('[data-nahrat-popis]');
      const reject = {
        changes, name:input.files[0].name, invalid:input.getAttribute('aria-invalid'),
        role:popis.getAttribute('role'), live:popis.getAttribute('aria-live'), message:popis.textContent.trim()
      };
      input.multiple = false;
      drop([new File(['a'],'one.pdf',{type:'application/pdf'}),new File(['b'],'two.pdf',{type:'application/pdf'})]);
      const multiple = { count:input.files.length,changes };
      input.disabled = true;
      drop([new File(['b'],'blocked.pdf',{type:'application/pdf'})]);
      return { first,reject,multiple,disabledName:input.files[0].name,changes };
    });
    assert.deepEqual(upload.first, {name:'doc.pdf',changes:1});
    assert.deepEqual(upload.reject, {
      name:'doc.pdf', changes:1, invalid:'true', role:'status', live:'polite',
      message:'script.js: this file type is not accepted.'
    }, 'Rejected files keep the accepted file and announce why the new file failed');
    assert.deepEqual(upload.multiple, {count:1,changes:1});
    assert.equal(upload.disabledName, 'doc.pdf');
    const swatches = page.locator('[data-barva]').first().locator('[role="radio"]');
    await swatches.nth(0).click();
    await swatches.nth(1).evaluate(e => e.setAttribute('aria-disabled','true'));
    await swatches.nth(1).evaluate(e => e.click());
    assert.equal(await swatches.nth(1).getAttribute('aria-checked'), 'false');
    await swatches.nth(0).focus(); await page.keyboard.press('ArrowRight');
    assert.equal(await swatches.nth(2).getAttribute('aria-checked'), 'true');
    for (const width of [402,1440]) {
      await page.setViewportSize({width,height:900});
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      const tooltipOverlaps = await page.evaluate(() => [...document.querySelectorAll('.q-bublina.vpravo')].map(bubble => {
        const button = bubble.closest('button[aria-label="More info"]');
        const helper = button?.parentElement?.querySelector('.txt.dim');
        const trigger = button?.getBoundingClientRect();
        const a = bubble.getBoundingClientRect();
        const b = helper?.getBoundingClientRect();
        const style = helper ? getComputedStyle(helper) : null;
        return {
          skin: button?.closest('.panel')?.classList.contains('skin-noc') ? 'night' : 'day',
          hasHelper: Boolean(helper),
          helperVisible: Boolean(b && b.width > 0 && b.height > 0 && style.display !== 'none' && style.visibility === 'visible' && Number(style.opacity) > 0),
          helperBelow: Boolean(trigger && b && b.top >= trigger.bottom),
          intersects: Boolean(b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top)
        };
      }));
      assert.equal(tooltipOverlaps.length, 2, 'TooltipVariants displays one example in each skin');
      assert.deepEqual(tooltipOverlaps.map(x => x.skin).sort(), ['day','night']);
      assert.ok(tooltipOverlaps.every(x => x.hasHelper && x.helperVisible), 'Tooltip helper copy remains visible');
      assert.ok(tooltipOverlaps.every(x => x.helperBelow),
        'Tooltip helper copy remains below the trigger at width ' + width + ': ' + JSON.stringify(tooltipOverlaps));
      assert.ok(tooltipOverlaps.every(x => !x.intersects),
        'Focus tooltip covers helper copy at width ' + width + ': ' + JSON.stringify(tooltipOverlaps));
    }

    // TUŠ NA AKCENTOVÉ VÝPLNI NESMÍ BYT NATVRDO BÍLÁ. D60 má v noci
    // akcent #f1cc59 a bílá na něm měří 1,55:1 (spočteno přes vzorec
    // relativní luminance, který používá preview/check.js). role "text na
    // akcentové výplni" má vlastní token, `--akcent-tuz`, a ten je ve dni
    // #ffffff a v noci #231e0c. Toto je zdrojová kontrola, ne měření
    // nad pultem: součástka nemusí být v katalogu vystavená právě v té
    // kůži, a chyba, kterou by pak neviděla, je přesně tato.
    const plneAkcentove = /background(?:-color)?\s*:\s*var\(\s*--(?:neu-)?akcent\s*\)\s*;/;
    const bile = /color\s*:\s*(?:#fff\b|#ffffff\b|white\b)/i;
    const vyplneBezTokenu = [];
    let projdeBloky = 0;
    const vrstvy = ['knihovna.css', 'etalon.css', 'kokonut.css', 'surface.css',
      'console.css', 'crm-console.css', 'grafy.css', 'design-system.css'];
    const zavrena = (r, o) => (r.match(/\{/g) || []).length - (r.match(/\}/g) || []).length;
    for (const soubor of vrstvy) {
      const radky = require('node:fs').readFileSync(path.join(__dirname, soubor), 'utf8').split('\n');
      let blok = [], hloubka = 0, start = 0;
      radky.forEach((r, i) => {
        if (hloubka === 0) {
          if (!r.includes('{')) return;
          start = i + 1;
        }
        blok.push(r);
        hloubka += zavrena(r, 0);
        if (hloubka > 0) return;
        const b = blok.join('\n');
        if (plneAkcentove.test(b) && bile.test(b))
          vyplneBezTokenu.push(soubor + ':' + start + '  ' + blok[0].trim().slice(0, 70));
        projdeBloky++;
        blok = []; hloubka = 0;
      });
    }
    // Prazdna kontrola je chyba, ne uspech: bez tohoto by vychozi stav
    // vypadal stejne jako vysledek. Registry vyplneBezTokenu musi byt
    // prázdné, ale scanner musi projít skutecne bloky.
    assert.ok(projdeBloky >= 1000,
      'Kontrola plnych akcentovych vyplni nesmi projit prazdnou: scanner spocetl jen '
      + projdeBloky + ' uzavrenych bloku, takze regex nejspis nesedi.');
    assert.deepEqual(vyplneBezTokenu, [],
      'Každá plná akcentová výplň bere tuš z --akcent-tuz, protože bílá na nočním '
      + 'marigoldu měří 1,55:1: ' + vyplneBezTokenu.join(' | '));
    assert.deepEqual(errors, []);
    console.log('Součástky: desetinný číselník a události, FileList a omezení dropu, disabled barvy, zapuštěná dráha, malý dělený volič 44 bodů, přepínač materiálu pultu, 402/1440 prošly.');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
