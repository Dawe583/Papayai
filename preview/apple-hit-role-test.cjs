'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { chromium } = require('playwright');
const hit = require('./apple-gate-hit.cjs');
const role = require('./apple-gate-role.cjs');
const hitVstup = { rodina: hit.RODINA, minimum: hit.MINIMUM,
  vychozi: hit.VYCHOZI, tolerance: hit.TOLERANCE };

// Mutant existuje pouze v pameti testu. Menime skutecnou implementaci,
// nikoli druhy vzorec nebo odpoved browseru; repo se nikdy neprepisuje.
function mutant(file, before, after) {
  const filename = require.resolve(file);
  const source = fs.readFileSync(filename, 'utf8');
  assert.ok(source.includes(before), 'mutation seam musi existovat');
  const box = { require: createRequire(filename), module: { exports: {} }, process, console };
  vm.runInNewContext(source.replace(before, after), box, { filename });
  return box.module.exports;
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  let failures = 0;
  async function test(name, run) {
    try { await run(); console.log('PASS ' + name); }
    catch (e) { failures++; console.error('FAIL ' + name + '\n' + e.stack); }
  }
  try {
    await test('hit: zavrene details, template, hidden a nulovy box nejsou cile; 1px zustava chybou', async () => {
      await p.setContent(`<div class="view on"><div class="stage">
        <details><summary style="width:44px;height:44px">Otevrit</summary>
          <button id="closed" style="width:20px;height:20px">Zavrene</button></details>
        <template><button style="width:20px;height:20px">Sablona</button></template>
        <button hidden style="display:block;width:20px;height:20px">Skryte</button>
        <button style="display:none">Display</button>
        <button style="visibility:hidden">Visibility</button>
        <button style="width:0;height:0;padding:0;border:0">Nulove</button>
        <button id="tiny" style="width:1px;height:1px;padding:0;border:0">Male</button>
      </div></div>`);
      const m = await p.evaluate(hit.ZMER, hitVstup);
      console.log('HIT visibility ' + JSON.stringify(m));
      assert.equal(m.cile, 2);
      assert.equal(m.podMin, 1);
      assert.match(m.podMinKde.join(' '), /1x1/);
    });
    await test('role: status a banner nepotrebuji jmeno; zavrene details nejsou viditelne ovladani', async () => {
      await p.setContent(`<div class="view on"><div class="stage">
        <div role="status">Stav</div><div role="banner">Zahlavi</div>
        <button>Pokracovat</button>
        <details><summary>Otevrit</summary><input aria-label="Zavrene"></details>
      </div></div>`);
      console.log('PLAYWRIGHT AX ' + JSON.stringify(await p.locator('.view.on').ariaSnapshotJSON()));
      const m = await role.zmer(p);
      console.log('ROLE regions ' + JSON.stringify(m));
      assert.equal(m.bezJmena, 0);
      assert.equal(m.bezRole, 0);
      assert.equal(m.ovladac, 2); // Tlacitko a nativni disclosure summary.
    });
    await test('role: daleko pod viewportem stale existuje skutecny ovladac', async () => {
      await p.setContent('<div class="view on"><div style="height:20000px"></div>'
        + '<button id="far">Pod viewportem</button></div>');
      const m = await role.zmer(p);
      console.log('OFFSCREEN AX ' + JSON.stringify(m.uzly));
      assert.equal(m.bezRole, 0);
      assert.equal(m.bezJmena, 0);
      assert.equal(m.rozchod, 0);
    });
    await test('inert: neinteraktivni obsah neni aktivnim ovladanim ani pri nenulove geometrii', async () => {
      await p.setContent('<div class="view on"><div inert><button>Neaktivni</button></div>'
        + '<button style="width:44px;height:44px">Aktivni</button></div>');
      const h = await p.evaluate(hit.ZMER, hitVstup);
      const r = await role.zmer(p);
      console.log('INERT ' + JSON.stringify({ hit: h.cile, role: r.ovladac, bezRole: r.bezRole }));
      assert.equal(h.cile, 1);
      assert.equal(r.ovladac, 1);
      assert.equal(r.bezRole, 0);
    });
    await test('hit: realny 20px input uvnitr obalu zustava vadou', async () => {
      await p.setContent('<div class="view on"><div class="volic" style="width:100px;height:100px">'
        + '<input id="nested" style="box-sizing:border-box;width:20px;height:20px;padding:0;border:0">'
        + '</div></div>');
      const m = await p.evaluate(hit.ZMER, hitVstup);
      console.log('NESTED HIT ' + JSON.stringify(m));
      assert.equal(m.cile, 1);
      assert.equal(m.podMin, 1);
      assert.match(m.podMinKde[0], /#nested 20x20/);
    });
    await test('hit: nezmenene minimum 28, tolerance 0.5, klikaci vs neklikaci pseudo', async () => {
      await p.setContent(`<style>button{padding:0;border:0}
        #yes::before,#no::before{content:"";position:absolute;width:44px;height:44px}
        #no::before{pointer-events:none}</style><div class="view on">
        <button style="width:27.4px;height:28px">Pod</button>
        <button style="width:27.5px;height:28px">Tolerance</button>
        <button style="width:28px;height:28px">Minimum</button>
        <button id="yes" style="position:relative;width:20px;height:20px">Cil</button>
        <button id="no" style="position:relative;width:20px;height:20px">Kresba</button>
        </div>`);
      const m = await p.evaluate(hit.ZMER, hitVstup);
      assert.equal(hit.MINIMUM, 28);
      assert.equal(hit.TOLERANCE, 0.5);
      assert.equal(m.cile, 5);
      assert.equal(m.podMin, 2);
      assert.ok(m.podMinKde.some(x => x.includes('#no ')));
      assert.ok(!m.podMinKde.some(x => x.includes('#yes ')));
    });
    await test('role: AccName poradi a nativni input role podle obou browser API', async () => {
      await p.setContent(`<div class="view on"><span id="lab" hidden>Reference</span>
        <button id="priority" aria-labelledby="lab" aria-label="Prime" title="Title">Obsah</button>
        <button id="content" title="Title">Obsah</button>
        <label for="labels">Prvni</label><label for="labels">Druhy</label>
        <input id="labels" title="Title"><label>Obal<input id="wrapped" title="Title"></label>
        <button id="fallback" aria-labelledby="neexistuje" aria-label="Prime">Obsah</button>
        <input id="check" type="checkbox" aria-label="Check">
        <input id="radio" type="radio" aria-label="Radio">
        <input id="search" type="search" aria-label="Search">
        <input id="range" type="range" aria-label="Range">
        <input id="number" type="number" aria-label="Number">
        <input id="button" type="button" value="Button">
        <input id="submit" type="submit" value="Submit">
        <input id="reset" type="reset" value="Reset">
        <input id="image" type="image" alt="Image">
        <input id="file" type="file" aria-label="File">
        <input id="password" type="password" aria-label="Password">
        <input id="date" type="date" aria-label="Date">
        <input id="color" type="color" aria-label="Color">
        <input id="hidden" type="hidden" aria-label="Hidden">
        <select id="multiple" multiple aria-label="Multiple"><option>Volba</option></select>
        <select id="select" aria-label="Select"><option>Volba</option></select>
        <details><summary id="summary" aria-label="Disclosure">Obsah</summary></details>
      </div>`);
      const m = await role.zmer(p);
      console.log('INPUT/ACCNAME AX ' + JSON.stringify(m.uzly.map(u =>
        ({ id: u.id, role: u.role, jmeno: u.jmeno, playwright: u.playwright }))));
      const at = id => m.uzly.find(u => u.id === id);
      for (const [id, name] of Object.entries({ priority: 'Reference', content: 'Obsah',
        labels: 'Prvni Druhy', wrapped: 'Obal', fallback: 'Prime', summary: 'Disclosure' })) {
        assert.equal(at(id).jmeno, name, id);
      }
      for (const [id, r] of Object.entries({ check: 'checkbox', radio: 'radio', search: 'searchbox',
        range: 'slider', number: 'spinbutton', button: 'button', submit: 'button', reset: 'button',
        image: 'button', file: 'button', password: 'textbox', date: 'textbox', color: 'textbox',
        multiple: 'listbox', select: 'combobox', summary: 'DisclosureTriangle' })) {
        assert.equal(at(id).role, r, id);
      }
      assert.equal(at('hidden'), undefined);
      assert.equal(m.bezRole + m.bezJmena + m.rozchod, 0);
    });
    await test('role: skutecna ztrata jmena/role se nesmi maskovat pojmenovanym potomkem', async () => {
      await p.setContent('<div class="view on"><button id="unnamed"><svg></svg></button>'
        + '<input id="unlabelled"><div id="plain" class="klik">Klik</div>'
        + '<div id="parent" class="klik"><button>Pojmenovany potomek</button></div>'
        + '<div role="status" tabindex="0">Stav</div><div role="banner">Zahlavi</div>'
        + '<button id="tinyRole" style="width:1px;height:1px;border:0;padding:0"></button></div>');
      const m = await role.zmer(p);
      console.log('NEGATIVE ROLE ' + JSON.stringify({ bezRole: m.bezRoleKde,
        bezJmena: m.bezJmenaKde, rozchod: m.rozchod }));
      assert.equal(m.bezRole, 2);
      assert.equal(m.bezJmena, 3);
      assert.equal(m.rozchod, 0);
      assert.ok(m.bezRoleKde.includes('div#parent.klik'));
    });
    await test('role: hidden, nulovy box, template a vnorene details maji stejnou hranici reference', async () => {
      await p.setContent(`<div class="view on"><button id="visible">Viditelne</button>
        <button hidden style="display:block">Hidden override</button>
        <template><button>Template</button></template>
        <button style="width:0;height:0;padding:0;border:0">Zero</button>
        <details><summary id="outer">Vnejsi</summary><details open><summary>Vnitrni</summary>
          <input aria-label="Uvnitř"></details></details></div>`);
      const m = await role.zmer(p);
      assert.deepEqual(m.uzly.map(u => u.id), ['visible', 'outer']);
      assert.equal(m.bezRole + m.bezJmena + m.rozchod, 0);
      await p.locator('details').first().evaluate(el => { el.open = true; });
      const opened = await role.zmer(p);
      assert.equal(opened.ovladac, 4);
      assert.equal(opened.bezRole + opened.bezJmena + opened.rozchod, 0);
    });
    await test('negativni kontroly opravdu pouzivaji exportovanou produkcni cestu', async () => {
      await p.setContent('<div class="view on"></div>');
      assert.equal(await hit.KONTROLA(p), true);
      assert.equal(await role.KONTROLA(p), true);
      assert.equal(await p.locator('#brana-hit-vzor,#brana-role-vzor,[data-apple-role-target]').count(), 0);
    });
    await test('dialogy: zrus/smazZpet zrusi potvrzeni, info dialog neni destructive', async () => {
      await p.setContent(`<div class="view on"><button>Otevrit</button>
        <div role="dialog" class="q-dialog" hidden><div class="q-dialog-pata">
          <button class="q-btn holy" data-akce="zrus">Cancel</button>
          <button class="q-btn pozor" data-akce="vycistiOpravdu">Erase</button>
        </div></div>
        <div role="dialog" class="q-dialog" hidden><div class="q-dialog-pata">
          <button class="q-btn holy" data-akce="smazZpet">Cancel</button>
          <button class="q-btn pozor" data-akce="smazOpravdu">Delete</button>
        </div></div>
        <div role="dialog" class="q-dialog" hidden><div class="q-dialog-pata">
          <button class="q-btn" data-akce="zrus">Read More</button>
        </div></div></div>`);
      const m = await role.zmer(p);
      console.log('DIALOG CLASSIFICATION ' + JSON.stringify({ dialogu: m.dialogu, bezZruseni: m.bezZrušení }));
      assert.equal(m.dialogu, 2);
      assert.equal(m.bezZrušení, 0);
      await p.locator('[data-akce="smazZpet"]').evaluate(el => el.remove());
      const bad = await role.zmer(p);
      assert.equal(bad.dialogu, 2);
      assert.equal(bad.bezZrušení, 1);
    });
    await test('mutace: vypnuta detekce cilu/jmena musi rozbit negativni kontrolu teze implementace', async () => {
      await p.setContent('<div class="view on"></div>');
      const badHit = mutant('./apple-gate-hit.cjs', '.filter(videt);', '.filter(() => false);');
      const badRole = mutant('./apple-gate-role.cjs', 'u.widget && !u.jmeno.trim()', 'false');
      const hitAccepted = await badHit.KONTROLA(p);
      const roleAccepted = await badRole.KONTROLA(p);
      console.log('MUTANT CONTROLS ' + JSON.stringify({ hitAccepted, roleAccepted }));
      assert.equal(hitAccepted, false);
      assert.equal(roleAccepted, false);
    });
    if (process.argv.includes('--negative')) {
      await test('INJECTED REAL BUG musi shodit stejny harness: 20px nepopsane tlacitko', async () => {
        await p.setContent('<div class="view on"><button style="width:20px;height:20px;padding:0;border:0"></button></div>');
        const h = await p.evaluate(hit.ZMER, hitVstup);
        const r = await role.zmer(p);
        console.log('INJECTED REAL BUG ' + JSON.stringify({ podMin: h.podMin,
          bezJmena: r.bezJmena, bezRole: r.bezRole }));
        assert.equal(h.podMin + r.bezJmena + r.bezRole, 0);
      });
    }
  } finally { await b.close(); }
  console.log('failures=' + failures);
  process.exitCode = failures ? 1 : 0;
})().catch(e => { console.error(e.stack); process.exitCode = 1; });