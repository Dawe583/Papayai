'use strict';
/* Jedno misto, kde se v appce rozhoduje, smi-li adresa z dat do href
   nebo do okna. Tahle brana padne, kdyz se to pravidlo rozejde na
   vice mist, nebo kdyz do href nebo do window.open projde neco jineho
   nez http a https.

   Cte zdroje, ne sestaveni, protoze brana ma bezet rychle a bez
   prohlizece. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const PREVIEW = __dirname;
const guardZdroj = fs.readFileSync(path.join(PREVIEW, 'moduly/01-guard-odkazu.js'), 'utf8');

const E = {};
vm.runInNewContext(guardZdroj, { window: { Etalon: E }, URL });
const O = E.odkazy;
assert.ok(O, 'sdilena hlidka zverejnuje window.Etalon.odkazy');
assert.equal(typeof O.odkaz, 'function', 'hlidka pro href je volatelná');
assert.equal(typeof O.host, 'function', 'hlidka pro okno je volatelná');
assert.equal(typeof O.httpsAdresa, 'function', 'hlidka pro odkaz ve zprávě je volatelná');

/* Do href a do okna smi jen http a https. */
const povolene = [
  'http://a.example/p',
  'https://a.example/p',
  'http://a.example',
  'https://a.example/p?q=1#h',
  'https://xn--e1afmkfd.xn--p1ai/cesta'
];

/* DVA SEZNAMY, PROTOZE DVĚ FUNKCE MAJÍ DVĚ SMLUVY. Dřív byl jeden
   seznam na obě a brána padala na osmi věcech, které NEJSOU díra:
   host() má na starosti schéma, ne znaky v cestě. Viz následující
   blok, kde je to změřené a napsané. */

/* Co odkaz() nesmí: všechno, co není http(s) bez značky v hodnotě.
   odkaz() jde do href, takže tam je závorka, uvozovka, apostrof,
   mezera, řádek, CR i tabulator skutečná útočná hodnota. */
const zakazaneOdkaz = [
  ['javascript:alert(1)', 'javascript'],
  ['JavaScript:alert(1)', 'javascript v jinem rozmeru pismen'],
  [' javascript:alert(1)', 'javascript s mezerou vpredu'],
  ['data:text/html,<script>alert(1)</script>', 'data'],
  ['vbscript:msgbox(1)', 'vbscript'],
  ['file:///etc/passwd', 'file'],
  ['ftp://a.example/p', 'ftp'],
  ['about:blank', 'about'],
  ['mailto:a@b.de', 'mailto neni webova adresa'],
  ['http://a.example/<script>', 'zavorka v href'],
  ['http://a.example/"onload="x', 'uvozovka v href'],
  ["http://a.example/'onclick='x", 'apostrof v href'],
  ['http://a.example/a b', 'mezera v href'],
  ['http://a.example/a\nb', 'radek v href'],
  ['http://a.example/a\rb', 'carove vratky v href'],
  ['http://a.example/a\tb', 'tabulator v href'],
  ['http:/a.example', 'schema bez dvojite lomitky'],
  ['//a.example/p', 'adresa bez schematu'],
  ['ahttp://a.example', 'schema ne na zacatku'],
  ['', 'prazdno'],
  ['   ', 'jen mezery']
];
for (const [vse, proc] of zakazaneOdkaz) {
  assert.equal(O.odkaz(vse), '', 'odkaz() odmita ' + proc);
}

/* Co host() nesmí: jen jiné než http a https schéma. Změřeno, ne
   odhadeno, proč ty zbývající věci NEJSOU chyba hlídky:

   new URL('http://a.example/<script>').hostname je 'a.example' a
   new URL('http://a.example/a b').hostname je taky 'a.example'.
   Obojí jsou platné http adresy, u nichž je závorka nebo mezera
   v CESTĚ. host() vrací hostname, ne adresu, a tenhle hostname se
   v appce používá na jednom místě: v otevriApp() jako předmět
   porovnání /\.supabase\.co$/i, ne jako hodnota do href (96-
   laautomation.js:616 a :622). Do okna se pustí spojeniObjekt.url
   v původním znění, ne to, co host() vrátila.

   V okně to navíc není nebezpečné: browser cestu před otevřením
   znormalizuje, takže z 'http://a.example/<script>alert(1)</script>'
   otevře 'http://a.example/%3Cscript%3Ealert(1)%3C/script%3E/app',
   což je http adresa, ne skript. Schema zkontrolované host() a
   schéma, které okno skutečně dostane, jsou spolu svázané jen
   doplněnou cestou '/app', která schéma změnit nemůže.

   Tvrzení, na kterém tato hlídka stojí, je tedy JEDEN schematický
   seznam, a ten je níže zkontrolovaný doslova. */
const zakazaneHost = [
  ['javascript:alert(1)', 'javascript'],
  ['JavaScript:alert(1)', 'javascript v jinem rozmeru pismen'],
  [' javascript:alert(1)', 'javascript s mezerou vpredu'],
  ['data:text/html,<script>alert(1)</script>', 'data'],
  ['vbscript:msgbox(1)', 'vbscript'],
  ['file:///etc/passwd', 'file'],
  ['ftp://a.example/p', 'ftp'],
  ['about:blank', 'about'],
  ['mailto:a@b.de', 'mailto neni webova adresa'],
  ['//a.example/p', 'adresa bez schematu, kterou new URL nerozlozi'],
  ['ahttp://a.example', 'schema ne na zacatku'],
  ['', 'prazdno'],
  ['   ', 'jen mezery']
];
for (const [vse, proc] of zakazaneHost) {
  assert.equal(O.host(vse), '', 'host() odmita ' + proc);
}

/* A to, co host() vrací, nesmi nikdy být schopno utéct z atributu.
   Toto je tvrzení o návratové hodnotě, ne o vstupu, a je dnes
   splněno i tehdy, když se mu nic nevymetá. */
for (const [vse] of zakazaneOdkaz.concat(zakazaneHost)) {
  assert.doesNotMatch(O.host(vse), /["'<>[:space:]]/,
    'hostname z ' + JSON.stringify(vse) + ' nese znak, kterym by se vyletelo z atributu');
}

/* Cely sloup se zkontroluje najednou, protože to je veta, na ktere
   brana stoji: schema z dat nesmi dojst do href ani do okna jine
   nez http a https. Mereno nad novym URL, ne psano z hlavy. */
const VSE_SCHEMA = ['javascript:', 'data:', 'vbscript:', 'file:', 'ftp:', 'about:',
  'mailto:', 'blob:', 'filesystem:', 'ws:', 'wss:'];
for (const schema of VSE_SCHEMA) {
  const vzor = schema + '//a.example/p';
  assert.equal(O.odkaz(vzor), '', 'odkaz() odmita ' + schema);
  assert.equal(O.host(vzor), '', 'host() odmita ' + schema);
  /* A okno, kdyby hlídka selhala, by dostalo prave tohle: schema
     zpusobene, protoze '/app' na konci schema nezmeni. */
  assert.equal(new URL(vzor + '/app').protocol, schema,
    'doplnena cesta /app schema ' + schema + ' nemení');
}
for (const vse of povolene) {
  assert.equal(O.odkaz(vse), vse.slice(0, 300), 'odkaz() pusti ' + vse);
  assert.notEqual(O.host(vse), '', 'host() pusti ' + vse);
}
for (const vse of [null, undefined, 42, {}, [], true, function () {}]) {
  assert.equal(O.odkaz(vse), '', 'odkaz() odmita ne-retezec');
  assert.equal(O.host(vse), '', 'host() odmita ne-retezec');
}

/* Zkraceni na 300 znaku je soucast puvodniho pravidla a nesmi se
   ztracet: dlouha adresa se v href zkrati, v okne ne. */
const dlouha = 'https://a.example/' + 'x'.repeat(500);
assert.equal(O.odkaz(dlouha).length, 300, 'href se zkraci na 300 znaku');
assert.equal(O.httpsAdresa(dlouha), dlouha, 'odkaz ve zprave se nezkracuje');

/* Odkaz, ktery chlovek posle dal pod svym jmenem, je ostrejsi: jen
   https a v plne delce. To je zamerne, ne odnoz od odkaz(). */
assert.equal(O.httpsAdresa('http://a.example/p'), '', 'zprava nepusti http');
assert.equal(O.httpsAdresa('https://a.example/p'), 'https://a.example/p', 'zprava pusti https');
assert.equal(O.httpsAdresa('javascript:alert(1)'), '', 'zprava nepusti javascript');

/* ------------------------------------------------------------------
   OtevriApp z 96-lautomation.js, spustena na ostrych vstupech. Tahle
   cast brany spousti opravdu oteviraci cestu a chyta to, co by jine
   kontroly minuly: kdyz hlidka schematu chybi, okno se nesmi otevrit.
   ------------------------------------------------------------------ */
const laut = fs.readFileSync(path.join(PREVIEW, 'moduly/96-lautomation.js'), 'utf8');
function cast(zdroj, name) {
  const start = zdroj.indexOf('  function ' + name + '(');
  assert.ok(start >= 0, name + ' existuje ve zdroji');
  const end = zdroj.indexOf('\n  function ', start + 1);
  return zdroj.slice(start, end < 0 ? zdroj.length : end);
}
function otevraciHarness(sdilenaHlidka) {
  const otevrene = [], rekne = [];
  const Etalon = { app: { rekni: t => rekne.push(t) } };
  if (sdilenaHlidka) Etalon.odkazy = O;
  const c = vm.createContext({
    URL,
    window: { Etalon, open: (adresa, cil, vlastnosti) => otevrene.push({ adresa, cil, vlastnosti }) },
    rekni: t => rekne.push(t)
  });
  // otevriApp si bere sdilenou hlidku pres ODK(), tak se vidi obe.
  vm.runInContext(cast(laut, 'ODK') + '\n' + cast(laut, 'otevriApp') +
    '\nwindow.__otevriApp = otevriApp;', c);
  return { otevriApp: c.window.__otevriApp, otevrene, rekne };
}
const h = otevraciHarness(true);

function zkusOtevreni(spojeni, expected) {
  h.otevrene.length = 0;
  h.rekne.length = 0;
  h.otevriApp(spojeni);
  if (expected) {
    assert.equal(h.otevrene.length, 1, 'okno se otevre pro ' + expected);
    assert.equal(h.otevrene[0].adresa, expected, 'okno otevira prave tuto adresu');
    assert.equal(h.otevrene[0].cil, '_blank', 'okno jde do noveho kontextu');
    assert.match(h.otevrene[0].vlastnosti, /noopener/, 'okno nese noopener');
  } else {
    assert.equal(h.otevrene.length, 0, 'okno se neotevre pro ' + JSON.stringify(spojeni.url));
    assert.equal(h.rekne.length, 1, 'clovek dostane jednu znamou misto ticha');
  }
}
zkusOtevreni({ url: 'https://app.lautomation.example' }, 'https://app.lautomation.example/app');
zkusOtevreni({ url: 'http://app.lautomation.example' }, 'http://app.lautomation.example/app');
zkusOtevreni({ url: 'javascript:alert(1)' }, null);
zkusOtevreni({ url: 'data:text/html,<script>alert(1)</script>' }, null);
zkusOtevreni({ url: 'file:///etc/passwd' }, null);
zkusOtevreni({ url: 'ftp://app.example' }, null);
zkusOtevreni({ url: 'about:blank' }, null);
zkusOtevreni({ url: 'not-a-url-at-all' }, null);
zkusOtevreni({ url: '' }, null);
zkusOtevreni({ lokalni: true, url: 'https://app.lautomation.example' }, null);

/* Hostname je vedle schematu. Adresa databaze neni adresa aplikace a
   /app na ni konci 404, takze se okno neotevre. Tato hlidka nesmi
   zmizet spolu s tim, ze se schemata presunula do sdileneho mista. */
zkusOtevreni({ url: 'https://projekt.supabase.co' }, null);
zkusOtevreni({ url: 'https://PROJEKT.SUPABASE.CO' }, null);
zkusOtevreni({ url: 'https://podsupabase.co.evil.example' }, 'https://podsupabase.co.evil.example/app');

/* Chybi-li sdilena hlidka, nesmi se otevrit nic. To je fail-closed:
   radej nic nez skript v novem okně. */
const bez = otevraciHarness(false);
bez.otevriApp({ url: 'https://app.lautomation.example' });
assert.equal(bez.otevrene.length, 0, 'bez sdilene hlidky se okno neotevre');

/* ------------------------------------------------------------------
   mailto v 40-obchod.js. Schema je jedno, ale mailto si bere jine
   pravidlo: musi vypadat jako e-mail, jinak si hodnota s '?subject='
   dopise do linku vlastni parametry.
   ------------------------------------------------------------------ */
const obch = fs.readFileSync(path.join(PREVIEW, 'moduly/40-obchod.js'), 'utf8');
// Usek je ohranicen dvema sousednimi deklaracemi, ne prazdnym radkem:
// prazdny radek mezi MAIL a mailtoPro by usek rozdelil a brana by
// spadla be z duvodu.
const odMail = obch.indexOf('  function ODK()');
const doMail = obch.indexOf('\n  function velke(', odMail);
assert.ok(odMail >= 0 && doMail > odMail, '40-obchod.js ma vzor e-mailu');
const mc = vm.createContext({ window: { Etalon: {} } });
vm.runInContext(obch.slice(odMail, doMail) + '\nwindow.__m = mailtoPro;', mc);
const mailtoPro = mc.window.__m;
assert.equal(typeof mailtoPro, 'function', 'mailtoPro existuje');

assert.equal(mailtoPro('david@dsak.tech'), 'mailto:david@dsak.tech', 'e-mail se sklada');
assert.equal(mailtoPro('  david@dsak.tech  '), 'mailto:david@dsak.tech', 'mezery okolo se odstrani');

/* Znaky, kvuli kterym ta kontrola vlastne vznikla. Oba puvodni
   vzore v tomhle souboru mely cerny seznam a '?', '&' a '=' v nem
   nebyly, takze parametry do mailto propadly. */
for (const uhozene of ['david@dsak.tech?subject=hooked', 'david@dsak.tech&bcc=cizi@example.invalid',
  'david@dsak.tech=x', 'david@dsak.tech/a?subject=hooked', 'david@dsak.tech#x']) {
  assert.equal(mailtoPro(uhozene), '', 'mailto odmita parametry v ' + JSON.stringify(uhozene));
}

/* Skutecne e-maily musi projit, jinak by kontrola znemoznila ulozit
   kontakt a nebyla by kontrola, ale zrada. */
for (const dobry of ['david@dsak.tech', 'a.b+c%d-e@sub.domain.example', 'x@y.co']) {
  assert.equal(mailtoPro(dobry), 'mailto:' + dobry, 'skutecny e-mail projde: ' + dobry);
}
for (const spatne of [
  'david@dsak.tech?subject=hooked',
  'david@dsak.tech&bcc=cizi@example.invalid',
  'javascript:alert(1)',
  'david@dsak.tech=x',
  'david@dsak.tech/a?subject=hooked',
  'david@dsak.tech#x',
  'david@dsak.tech%0aBcc:cizi@example.invalid',
  'david@@dsak.tech',
  'a@b.de<script>',
  'a<b>@c.de',
  'a b@c.de',
  'a@b',
  '@b.de',
  'a@.de',
  '',
  '   ',
  null,
  undefined,
  42,
  {}
]) {
  assert.equal(mailtoPro(spatne), '', 'mailto odmita ' + JSON.stringify(spatne));
}

/* Bez e-mailu se atribut vubec nenastavi, takze v href nezustane ani
   prazdno, ani javascript:. */
assert.equal(mailtoPro('javascript:alert(1)') ? 'href' : '', '', 'odmitaeny kontakt necha odkaz bez href');
assert.match(obch, /mailtoPro\(k\.kontakt\)/, 'karta sklada mailto pres jedno pravidlo');

/* Schéma v repu nesmí být jen na papíře. Kdyby se sdílená hlídka
   ztratila, oba moduly by neměly čím adresu ověřit, a to je stav,
   který brála musí umět pojmenovat. */
assert.match(obch, /var odk = ODK\(\);\s*\n\s*var puvodUrl = odk \? odk\.odkaz\(puvodText\) : '';/, 'karta si adresu pujcuje od sdilene hlidky');
assert.match(laut, /ODK\(\) \? ODK\(\)\.host\(spojeniObjekt\.url\) : ''/, 'otevriApp si hostname pujcuje od sdilene hlidky');
assert.doesNotMatch(obch, /function odkazExterni/, 'lokalni kopie hlidky v obchodu je pry');
assert.doesNotMatch(laut, /new URL\(spojeniObjekt\.url\)/, 'otevriApp si nestesti schema samo');

console.log('URL guard: jedno schema, href, window.open a mailto jsou vsechny fail-closed');
