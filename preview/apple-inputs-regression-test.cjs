'use strict';
// Strukturni sondy, zadne zaznamy businessu ani pristup k siti.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const source = name => fs.readFileSync(path.join(__dirname, name), 'utf8');

// VM kompilace najde konec funkce i s vnorenymi callbacky a komentari.
function fn(code, name) {
  const start = code.search(new RegExp('function ' + name + '\\('));
  assert.ok(start >= 0, name + ' existuje');
  for (let end = code.indexOf('}', start); end >= 0; end = code.indexOf('}', end + 1)) {
    const part = code.slice(start, end + 1);
    try { new vm.Script('(' + part + ')'); return part; } catch (_) {}
  }
  throw new Error('Konec funkce ' + name + ' nenalezen');
}
function run(code, names, context = {}) {
  return vm.runInNewContext(names.map(n => fn(code, n)).join('\n') +
    '\n({' + names.join(',') + '})', context);
}

// Půjčené jméno. Pravidlo escapování stojí v preview/esc.js a app.js si ho
// jen půjčuje pod svým vlastním jménem, aby tady brála to, co rám používá.
// Bez window by se esc nikdy nespojil, proto se obojí pustí v jednom kontextu.
function varuj(code, name) {
  const start = code.search(new RegExp('var ' + name + ' = '));
  assert.ok(start >= 0, name + ' ma v app.js vlastni jmeno');
  return code.slice(start, code.indexOf(';', start) + 1);
}
const pujcene = { window: { Etalon: {} } };
vm.runInNewContext(source('esc.js'), pujcene);
vm.runInNewContext(varuj(source('app.js'), 'esc'), pujcene);
const esc = pujcene.esc;
assert.equal(typeof esc, 'function', 'esc je z adresare jeden kus a app.js ho ma verejne');

const text = '& < > " \'';
const frame = source('app.js');
const note = source('moduly/30-zapis.js');
const trade = source('moduly/40-obchod.js');

test('AP-01: vyber dostane surovy nadpis i pod a escapuje prave jednou', () => {
  const D = {
    zakazka: () => ({ id: '', cislo: '', nazev: text, faze: '' }),
    jmenoKlienta: () => '',
    zive: () => [{ id: '', cislo: '', nazev: text, faze: '' }],
    vPeci: () => [], FAZE: { '': text }
  };
  const reader = run(note, ['stitek', 'kamPatri'], { D, esc });
  const suggested = reader.kamPatri({ navrh: true });
  const other = reader.kamPatri({})[0];
  const rows = [suggested[0], other];

  // Skutecny renderer ramce, bez DOM a bez vykonani volby.
  const list = { addEventListener() {} };
  const renderer = run(frame, ['vyber'], {
    esc,
    plachta: () => ({ querySelector: () => list }),
    plocha: { querySelector: () => ({}) },
    P: { lamely() {} }, hrany() {}, Z: { cvak() {} }, zavriPlochu() {}
  });
  renderer.vyber(text, rows, () => {});
  assert.match(list.innerHTML, /&amp; &lt; &gt; &quot; &#39;/);
  assert.doesNotMatch(list.innerHTML, /&amp;amp;|&amp;lt;|&amp;quot;/);
  for (const row of rows) assert.equal(row.nadpis, text, 'nadpis je surovy text');
  assert.equal(other.pod, text, 'pod je surovy text');
});

test('AP-01: oba vybery majitele predaji surovy text', () => {
  for (const code of [note, trade]) {
    let received;
    const D = { db: { sliby: [{ id: '' }] }, lide: () => [{ id: '', jm: text }], ja: () => '' };
    const h = run(code, ['zeptejSeNaMajitele'], {
      D, esc, A: () => ({ vyber: (_, rows) => { received = rows; } }),
      zapisPodle: () => ({})
    });
    h.zeptejSeNaMajitele('');
    assert.equal(received[0].nadpis, text);
  }
});

test('AP-01: vsechny volajici vyber nemaji predcasny esc titulku ani poli', () => {
  const calls = [];
  for (const name of fs.readdirSync(path.join(__dirname, 'moduly')).filter(n => n.endsWith('.js'))) {
    const code = source('moduly/' + name);
    const lines = code.split('\n');
    lines.forEach((line, i) => {
      if (/\.vyber\(/.test(line)) {
        calls.push(name + ':' + (i + 1));
        assert.doesNotMatch(line, /\.vyber\(.*esc\(/, name + ' titulek');
      }
    });
    assert.doesNotMatch(code, /(?:nadpis|pod):\s*esc\(/, name + ' pole vyberu');
  }
  console.log('Inventar vyber(): ' + calls.length + ' volajicich\n' + calls.join('\n'));
});

test('AP-01: sourozenecke titulky plachta a dialog take zustanou surove', () => {
  for (const name of ['10-cas.js', '40-obchod.js']) {
    for (const line of source('moduly/' + name).split('\n')) {
      if (/\.(plachta|dialog)\(/.test(line)) {
        assert.doesNotMatch(line, /\.(plachta|dialog)\(.*esc\(/, name + ' titulek');
      }
    }
  }
});

const linkNamespace = {};
vm.runInNewContext(source('moduly/01-guard-odkazu.js'), { window: { Etalon: linkNamespace }, URL });
const linkGuard = linkNamespace.odkazy.odkaz;
const linkPaths = [
  ['72-github.js', 'hlavaPolozky', url => ({ url })],
  ['90-radar.js', 'zdroj', url => ({ url })],
  ['96-lautomation.js', 'radekLeada', url => ({ company: { job_url: url } })],
  ['96-lautomation.js', 'radekLeada', url => ({ linkedin_url: url })],
  ['96-lautomation.js', 'radekLeada', url => ({ xray_url: url })],
  ['96-lautomation.js', 'radekOdpovedi', url => ({ linkedin_url: url })],
  ['96-lautomation.js', 'zdrojLeadu', url => url],
  ['96-lautomation.js', 'zdrojLeadu', url => ({ source_url: url })]
];

function linkRenderer(file, name, guard) {
  const code = source('moduly/' + file);
  const context = {
    URL, esc, ODK: () => guard,
    window: { Etalon: { odkazy: guard } },
    domena: x => x, velke: x => x, kratce: x => x, stavJmeno: () => '',
    handleZAdresy: () => '', iniciala: () => '', dorucenoHtml: () => '',
    OPENER_VETA: {}, D: { datumKratce: () => '' }
  };
  const names = code.includes('function ODK(') ? ['ODK', name] : [name];
  return run(code, names, context)[name];
}

for (const [file, name, input] of linkPaths) {
  test('AP-02: ' + file + '/' + name + '/' + JSON.stringify(input('')) + ' sdilene fail-closed href', () => {
    const render = linkRenderer(file, name, { odkaz: linkGuard });
    for (const url of ['javascript:alert(1)', 'data:text/html,<b>', 'ftp://a.example/p',
      'https://a.example/a b', 'https://a.example/"', 'https://a.example/\n']) {
      assert.doesNotMatch(render(input(url)), /\bhref=/, 'odmitnuta adresa ' + url);
    }
    for (const url of ['http://a.example/p', 'https://a.example/p?q=1&b=2']) {
      const html = render(input(url));
      assert.ok(html.includes('href="' + esc(url) + '"'), 'povolena adresa je kotva');
      assert.match(html, /rel="[^\"]*noopener/);
    }
    const absent = linkRenderer(file, name, null);
    assert.doesNotMatch(absent(input('https://a.example/p')), /\bhref=/, 'bez hlidky bez kotvy');
    let passed;
    const delegated = linkRenderer(file, name, { odkaz: url => { passed = url; return ''; } });
    assert.doesNotMatch(delegated(input('https://a.example/p')), /\bhref=/, 'verdikt sdilene hlidky plati');
    assert.equal(passed, 'https://a.example/p', 'raw adresa jde do sdilene hlidky');
  });
}

test('AP-02: research zachova zakaz prihlasovacich udaju v URL', () => {
  const render = linkRenderer('96-lautomation.js', 'zdrojLeadu', { odkaz: linkGuard });
  for (const url of ['https://user:pass@localhost/p', 'https://user@localhost/p']) {
    assert.equal(render(url), '');
  }
});

function map(code, name) {
  const start = code.indexOf('var ' + name + ' = ');
  assert.ok(start >= 0, name + ' existuje');
  return vm.runInNewContext(code.slice(start, code.indexOf(';', start) + 1) + '\n' + name);
}
const calendar = source('moduly/65-kalendar.js');
const meaning = map(calendar, 'VYZNAM');
const calendarMarks = run(calendar, ['typDruhu', 'tecky', 'radekAgendy'], {
  esc,
  VYZNAM: meaning, DRUH: map(calendar, 'DRUH'),
  TYP: map(calendar, 'TYP'), TYPJMENO: map(calendar, 'TYPJMENO'),
  D: { datumKratce: () => '', zbyva: () => '' }
});

test('AP-04: grid a agenda maji pristupny druh udalosti ze stejne legendy', () => {
  const deadlineMeaning = map(source('moduly/70-terminy.js'), 'DL_DRUK');
  for (const kind of Object.keys(meaning)) {
    if (deadlineMeaning[kind]) assert.equal(meaning[kind], deadlineMeaning[kind]);
    for (const html of [calendarMarks.tecky([{ druh: kind }]), calendarMarks.radekAgendy({ druh: kind })]) {
      assert.ok(html.includes('class="kal-tecka t-' + kind + '" role="img" aria-label="' + meaning[kind] + '"'));
      assert.doesNotMatch(html, /aria-hidden="true"/);
    }
  }
});

test('AP-04: kresba gridu ma stejne tridy, poradi, tri znacky a pocet', () => {
  const html = calendarMarks.tecky([{ druh: 'faktura' }, { druh: 'ukol' },
    { druh: 'smlouva' }, { druh: 'moje' }, { druh: 'ukol' }]);
  const drawing = html.replace(/ role="img" aria-label="[^"]*"| aria-hidden="true"/g, '');
  assert.equal(drawing, '<span class="kal-tecky"><i class="kal-tecka t-faktura"></i>' +
    '<i class="kal-tecka t-ukol"></i><i class="kal-tecka t-smlouva"></i>' +
    '<b class="kal-kolik">5</b></span>');
});