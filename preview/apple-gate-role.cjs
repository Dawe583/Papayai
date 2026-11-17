/* BRANA ROLE A JMENA.
   Ovladač musi mit skutecnou roli a dostupne jmeno. status, banner,
   group ani tabpanel nejsou tlacitka a samy jmeno nevyzaduji.
   Role a jmeno cteme z browseru, ne z domaci aproximace AccName.
   aria-labelledby tedy predchazi aria-label, nativni label predchazi
   title a obsah tlacitka predchazi title podle browseru.

   Referencni cesta i negativni kontrola volaji stejne zmer/referencni.
   Playwright ariaSnapshot overuje jednotlive uzly, nikoli jen shodu
   poctu nepojmenovanych prvku. CDP poskytuje identitu DOM uzlu, aby se
   ovladac uvnitr generickeho obalu nepripsal samotnemu obalu.
   Nativni summary ma v Chromium AX roli DisclosureTriangle, kterou
   Playwright snapshot nezobrazuje jako widget. Tu cteme primo z AX.

   Dialogova strukturální hlidka zustava podle Apple alerts:
   https://developer.apple.com/design/human-interface-guidelines/alerts
   "If there's a destructive action, include a Cancel button".
   Neoveruje slovnik Cancel ani vizualni primary roli.
*/
'use strict';

const J = require('./apple-gate-journey.cjs');
/* RETARGET D73. Legacy .view.on je za Reactem skryta a jeji ovladace
   nejsou videt: na artefaktu build-react-apple mel .view.on 1 koren,
   0 vidtelnych kandidatu, zatimco zivy pracovni prostor pod
   [data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]
   jich mel 1 az 64. Navigace (AppBar, Drawer, tabbar) je mimo
   app-content a do mereni nepatri, stejne jako v apple-gate-material.cjs.
   Dialogy zustavaji portalovane do body a meri se na cely document. */
const KOREN = '[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]';
const RODINA = 'button, a[href], input, select, textarea, summary, '
  + '[role], [tabindex]:not([tabindex="-1"]), .klik, .tap';
// Separator je ovladaci jen v ohnutem tvaru okna, tedy kdyz je ve
// fokusu a ma aria-valuenow; takovy prepazk nese v repu vlastni jmeno.
// Bez tohoto zapisu by brana takovy prepazk vylozila jako ovladac bez
// role, coz je opacne: je to role platna, jen chybi v seznamu.
const ROLE_OVLADACE = new Set(['button', 'link', 'checkbox', 'radio', 'switch', 'tab',
  'menuitem', 'menuitemcheckbox', 'menuitemradio', 'textbox', 'searchbox', 'combobox',
  'slider', 'spinbutton', 'listbox', 'option', 'treeitem', 'DisclosureTriangle',
  'separator']);

function hlavickaSnapshotu(snapshot) {
  const line = String(snapshot || '').split(/\r?\n/).find(value => value.trim()) || '';
  const match = line.match(/^\s*-\s*([^\s]+)(?:\s+("(?:\\.|[^"\\])*"))?/);
  if (!match) return null;
  let name = '';
  if (match[2]) {
    try { name = JSON.parse(match[2]); } catch { name = match[2].slice(1, -1); }
  }
  return { role: match[1].replace(/:$/, ''), name };
}
// zrus pouze zavira potvrzeni (50-system.js), smazZpet je Cancel (10-cas.js).
// Nejsou to mazaci akce. Jinak oba knofliky v potvrzeni vypadaji destructive.
// React hooky overene ve zdrojich: data-destructive a ui-button--destructive
// (Controls.jsx:94,96), ui-menu-item--destructive (Overlays.jsx:396),
// data-capture-confirm-delete na smazaci v UiDialog (workspaces/Inbox.jsx:413).
const NICIVE = '.q-btn.pozor, [data-akce="smazOpravdu"], '
  + '[data-akce="vycistiOpravdu"], [data-akce="smaz"], '
  + '[data-destructive="true"], .ui-button--destructive, '
  + '.ui-menu-item--destructive, [data-capture-confirm-delete]';
// Dialogy Reactu nesou role dialog/alertdialog na povrchu (Overlays.jsx:155-161,
// :243-248) a data-ui/data-ui-overlay na koreni (:176-177, :263-264). MUI je
// portaluje do body, proto dialogovou cast mereni cte cely document, ne .view.on.
const DIALOGY = '[role="dialog"], [role="alertdialog"], .q-dialog, '
  + '[data-ui="ui-dialog"], [data-ui-overlay="dialog"], '
  + '[data-ui="ui-sheet"], [data-ui-overlay="sheet"]';
// Pata s akcemi: legacy .q-dialog-pata, React .ui-dialog-actions (Overlays.jsx:207)
// a .ui-sheet-actions / data-ui-part actions (:300). Vsechny nesou i Cancel.
const PATA_DIALOGU = '.q-dialog-pata, .q-plachta-pata, .q-zasuvka-pata, '
  + '.ui-dialog-actions, .ui-sheet-actions, [data-ui-part="actions"]';

// Pouze DOM hranice mereni. Role, typ inputu i AccName patri browseru.
const ZMER = vstup => {
  // ZMER se serializuje do prohlizece, proto musi byt koren literal (viz KOREN vyse).
  // Legacy .view.on je az posledni fallback pro synteticky DOM regresniho
  // testu (apple-hit-role-test.cjs): ten vklada <div class="view on"> pres
  // p.setContent a React root tam chybi, takze prvni querySelector vratil
  // null, ZMER vratil null a p.evaluate spadl (10 x Cannot read properties
  // of null). V produkci ma React root prednost, .view.on se nevybere.
  const view = document.querySelector(vstup.koren
    || '[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]')
    || document.querySelector('.view.on');
  if (!view) return null;
  const znacka = el => el.tagName.toLowerCase()
    + (el.id ? '#' + el.id : '')
    + (typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/)[0] : '');
  const videt = el => {
    const r = el.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0)) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (n.hidden || n.inert || n.tagName === 'TEMPLATE' || s.display === 'none'
        || s.visibility === 'hidden' || s.visibility === 'collapse'
        || s.contentVisibility === 'hidden') return false;
      if (n.tagName === 'DETAILS' && !n.open) {
        const summary = [...n.children].find(c => c.tagName === 'SUMMARY');
        if (!summary || !summary.contains(el)) return false;
      }
    }
    return true;
  };
  const kandidati = [...view.querySelectorAll(vstup.rodina)].filter(videt).map((el, index) => {
    el.setAttribute('data-apple-role-target', String(index));
    const native = el.matches('button,a[href],input,select,textarea')
      || (el.tagName === 'SUMMARY' && el.parentElement?.tagName === 'DETAILS'
        && [...el.parentElement.children].find(c => c.tagName === 'SUMMARY') === el);
    /* TVAR OVLADACE, NE OVLADACE. Trida klik a tap nesou odezvu na
       dotyk, ne roli, a v repu lezi cast otevrena na spanu, ktery je
       uvnitr skutecneho tlacitka (02-nabidka.html, 50-system.js na
       radeku 349: <button class="mod"><span class="q-polozka klik">).
       Takovy span je tvar toho tlacitka a jmeno mu da rodic, ktery je
       dole v seznamu taky. Kdyby se takovy span pocital jako ovladac,
       brana by vypisovala 21 nalezu na obrazovce, ktera je v poradku,
       a je to vedle toho pravda, ze plocha s vlastnim jmenem nema
       chybejici roli: roli generic ji ma od browseru.

       Vcetne toho, ze rodic neni jen button, ale kterykoli z rodiny:
       anchor, input, summary i kazdy jiny element, ktery v AX nese
       roli ovladace. Bez tohoto je kazdy vnoreny klikaci tvar v repu
       nalez, at uz je uvnitr cehokoli. */
    const vnoreny = el.closest('button,a[href],input,select,textarea,summary'
      + ',[role="button"],[role="link"],[role="menuitem"],[role="tab"],[role="option"]');
    return { index, popis: znacka(el), zamysleny: native || (el.matches('.klik,.tap') && !vnoreny),
      native, id: el.id };
  });
  const bezZruseni = [];
  let dialogu = 0;
  // Sken cely document, protoze React dialogy jsou portovane do body mimo view.
  // Vyber ridi vstup.dialogy, takze role/name mereni zustava v puvodnim view.
  for (const d of document.querySelectorAll(vstup.dialogy)) {
    const pata = d.querySelector(vstup.pata) || d;
    const buttons = [...pata.querySelectorAll('button,[role="button"],input[type="button"]')];
    const destructive = buttons.filter(el => el.matches(vstup.nicive) || el.querySelector(vstup.nicive));
    if (!destructive.length) continue;
    dialogu++;
    if (!buttons.some(el => !destructive.includes(el))) bezZruseni.push(znacka(d));
  }
  return { kandidati, dialogu, bezZrušení: bezZruseni.length, bezZrušeníKde: bezZruseni };
};

// ZMER vybere mereny koren presne: prvni querySelector(koren), az jako
// posledni fallback .view.on. Referencni cteni i cleanup musi pouzit ten
// samy koren, jinak se labelovane uzly hledaji jinde, nez kde je ZMER
// oznacil. Regresni test (apple-hit-role-test.cjs) vklada synteticky DOM
// pres <div class="view on"> bez React rootu: puvodni p.locator(koren) tam
// nenasel cil a 7 x ariaSnapshot vyprselo na 30000ms. V produkci React root
// existuje, ma prednost, takze se chovani mereni nemeni.
async function korenMereni(p, koren) {
  const maRoot = await p.evaluate(k => !!document.querySelector(k), koren);
  return p.locator(maRoot ? koren : '.view.on');
}

async function referencni(p, m, koren = KOREN) {
  const cdp = await p.context().newCDPSession(p);
  const korenLocator = await korenMereni(p, koren);
  try {
    const dom = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
    const targets = new Map();
    function projdi(n) {
      const a = n.attributes || [];
      const i = a.indexOf('data-apple-role-target');
      if (i >= 0) targets.set(Number(a[i + 1]), n.backendNodeId);
      (n.children || []).forEach(projdi);
    }
    projdi(dom.root);
    const uzly = [];
    for (const k of m.kandidati) {
      const backendNodeId = targets.get(k.index);
      if (!backendNodeId) throw new Error('AX target chybi v DOM: ' + k.popis);
      // Dotaz na konkretni backendNodeId ma presnou identitu i ignoredReasons,
      // nikoli jmeno/roli odhadnute podle potomku generickeho obalu.
      const ax = await cdp.send('Accessibility.getPartialAXTree', { backendNodeId, fetchRelatives: false });
      const n = ax.nodes.find(u => u.backendDOMNodeId === backendNodeId);
      const rawRole = n && !n.ignored ? n.role?.value || '' : '';
      // Playwright zobrazuje nativni date/color jako textbox, Chromium jako
      // Date/ColorWell. Jde o pojmenovani role v API, nikoli whitelist chyb.
      const role = ['Date', 'DateTime', 'ColorWell'].includes(rawRole) ? 'textbox' : rawRole;
      const jmeno = n && !n.ignored ? n.name?.value || '' : '';
      const snapshot = await korenLocator.locator('[data-apple-role-target="' + k.index + '"]')
        .ariaSnapshot();
      const pw = hlavickaSnapshotu(snapshot);
      const widget = ROLE_OVLADACE.has(role);
      // Pouze koren snapshotu: jmeno potomka nesmi zakryt vadu jeho rodice.
      const rozchod = widget && role !== 'DisclosureTriangle'
        && (!pw || (pw.name || '') !== jmeno);
      uzly.push({ ...k, role, jmeno, widget, rozchod, playwright: pw, snapshot });
    }
    return uzly;
  } finally { await cdp.detach(); }
}

async function zmer(p, vstup = {}, domMereni) {
  const args = { rodina: RODINA, nicive: NICIVE, dialogy: DIALOGY, pata: PATA_DIALOGU, ...vstup };
  const m = domMereni || await p.evaluate(ZMER, args);
  if (!m) return null;
  try {
    const uzly = await referencni(p, m, args.koren || KOREN);
    const bezRole = uzly.filter(u => u.zamysleny && !u.widget);
    const bezJmena = uzly.filter(u => u.widget && !u.jmeno.trim());
    const rozchod = uzly.filter(u => u.rozchod);
    return { ...m, uzly, ovladac: uzly.filter(u => u.widget || u.zamysleny).length,
      regionu: uzly.filter(u => !u.widget && !u.zamysleny).length,
      bezRole: bezRole.length, bezRoleKde: bezRole.map(u => u.popis),
      bezJmena: bezJmena.length, bezJmenaKde: bezJmena.map(u => u.popis + ' (' + u.role + ')'),
      rozchod: rozchod.length, rozchodKde: rozchod.map(u => u.popis) };
  } finally {
    const korenLocator = await korenMereni(p, args.koren || KOREN);
    await korenLocator.locator('[data-apple-role-target]').evaluateAll(els =>
      els.forEach(el => el.removeAttribute('data-apple-role-target')));
  }
}

async function KONTROLA(p) {
  await p.evaluate(() => {
    const host = document.createElement('div');
    host.id = 'brana-role-vzor';
    host.style.cssText = 'position:fixed;left:-99999px;top:0;width:600px;height:400px';
    host.innerHTML = '<button id="vz-dobre">ulozit</button>'
      + '<button id="vz-bezjmena"><svg></svg></button>'
      + '<div id="vz-bezrole" class="klik">radek</div>'
      + '<span id="vz-spravna" role="button" tabindex="0">dalsi</span>'
      + '<div role="status">stav</div><div role="banner">zahlavi</div>'
      + '<label>popisek obalovy<input id="vz-obal"></label>'
      + '<label for="vz-for">popisek for</label><input id="vz-for" title="nizsi title">'
      + '<span id="vz-lab">reference</span>'
      + '<button id="vz-poradi" aria-labelledby="vz-lab" aria-label="nizsi aria">obsah</button>'
      /* DVA TVARY PRO NOVE PRAVIDLO. Vnoreny tvar nesmí spadnout, a
         volny tvar uvnitr stejne rodiny spadnout musi. Kdyby se
         vyloucena cast rodiny vratila zpet, bezRole by byl 2 misto 1;
         kdyby se vyloucil cely klik, byl by 0. */
      + '<button id="vz-tvar"><span id="vz-tvar-span" class="klik">tvarna plocha</span></button>'
      + '<span class="volic"><span id="vz-volny" class="klik">volna plocha</span></span>'
      /* Prepazk v ohnutem tvaru okna nese roli separator i jmeno, coz
         je platna dvojice ARIA, ne chybejici role. */
      + '<button id="vz-prepazka" role="separator" aria-label="Posunout prepazku"'
      + ' aria-orientation="vertical" aria-valuenow="50" aria-valuemin="20"'
      + ' aria-valuemax="80"><span class="ryhy"></span></button>';
    document.body.appendChild(host);
  });
  try {
    const m = await zmer(p, { koren: '#brana-role-vzor' });
    const at = id => m.uzly.find(u => u.id === id);
    /* DVA ZAMYSLENE NALEZY, NE JEDEN. vz-bezrole je puvodni vzor (div.klik
       mimo rodinu), vz-volny je ten novy: tvar mimo rodiny, ktery musi
       spadnout stejne. Kdyby se vylouceni vnoreneho tvaru vratilo zpet,
       byl by treti a KONTROLA by neprosla. */
    return m.bezRole === 2 && m.bezJmena === 1 && m.rozchod === 0
      && at('vz-bezrole').widget === false && at('vz-bezjmena').jmeno === ''
      && at('vz-dobre').jmeno === 'ulozit' && at('vz-spravna').jmeno === 'dalsi'
      && at('vz-obal').jmeno === 'popisek obalovy' && at('vz-for').jmeno === 'popisek for'
      && at('vz-poradi').jmeno === 'reference'
      /* Vnoreny tvar je tvarna plocha uvnitr tlacitka, ne ovladac: musi
         spadnout ze zamyslenych a nesmi vytvorit bezRole ani bezJmena. */
      && at('vz-tvar-span') && at('vz-tvar-span').zamysleny === false
      && at('vz-tvar-span').widget === false
      && at('vz-tvar').zamysleny === true && at('vz-tvar').widget === true
      /* Volny tvar mimo rodinu je ovladac, takze chybejici role je
         nalez, ktery musi zustat. */
      && at('vz-volny').zamysleny === true && at('vz-volny').widget === false
      /* Prepazk nese roli separator, ktera je tedy v seznamu, a jmeno. */
      && at('vz-prepazka').widget === true && at('vz-prepazka').jmeno === 'Posunout prepazku';
  } finally { await p.evaluate(() => document.getElementById('brana-role-vzor')?.remove()); }
}

async function main() {
  const zacatek = Date.now();
  const jenPohled = process.argv.slice(2).find(a => !a.startsWith('--')) || null;
  const { b, p, pohledy, ARG, chyby } = await J.otevri();
  const cile = J.vyber(pohledy, jenPohled);
  const vstup = { rodina: RODINA, nicive: NICIVE, dialogy: DIALOGY, pata: PATA_DIALOGU, arg: ARG };
  let data;
  try {
    if (!await KONTROLA(p)) throw new Error('BRANA ROLE: negativni kontrola nerozpoznala skutecne vady');
    const cesta = await J.prechod(p, { cile, mereni: ZMER, vstup,
      sirky: J.SIRKY, skiny: J.SKINY,
      po: async (pp, v, skin, zar, m) => Object.assign(m, await zmer(pp, vstup, m)) });
    data = cesta.data;
    chyby.push(...cesta.chyby);
  } finally { await b.close(); }
  console.log('BRANA ROLE: role a jmeno skutecneho ovladani podle Chromium AX a Playwright ariaSnapshot');
  console.log('Nativni summary: Chromium DisclosureTriangle; Playwright tuto roli ve snapshotu nepublikuje.');
  console.log('Neformove regiony nemaji povinne jmeno. Negativni kontrola pouziva stejnou referencni cestu.');
  let nalez = chyby.length;
  for (const [klic, m] of Object.entries(data)) {
    console.log(klic + ': ovladacu=' + m.ovladac + ' regionu=' + m.regionu
      + ' bezRole=' + m.bezRole + ' bezJmena=' + m.bezJmena + ' rozchod=' + m.rozchod
      + ' dialoguBezZruseni=' + m.bezZrušení);
    for (const [nazev, kde] of [['bez role', m.bezRoleKde], ['bez jmena', m.bezJmenaKde],
      ['rozchod AX/Playwright', m.rozchodKde], ['dialog bez zruseni', m.bezZrušeníKde]]) {
      if (kde.length) console.log('  ' + nazev + ': ' + kde.join(', '));
    }
    nalez += m.bezRole + m.bezJmena + m.rozchod + m.bezZrušení + (!m.ovladac ? 1 : 0);
  }
  console.log('chyby v konzoli: ' + chyby.length);
  chyby.forEach(x => console.log(x));
  console.log('trvalo: ' + Math.round((Date.now() - zacatek) / 1000) + ' s');
  J.ukonci(nalez, nalez ? 'role/jmeno/dialog: nalezu ' + nalez : 'role/jmeno/dialog: zadny nalez');
}

module.exports = { ZMER, zmer, referencni, KONTROLA, RODINA, NICIVE, ROLE_OVLADACE,
  DIALOGY, PATA_DIALOGU };
if (require.main === module) main().catch(e => { console.error(e.stack || e); process.exit(1); });
