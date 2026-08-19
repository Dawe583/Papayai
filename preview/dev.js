/* Vývojová smyčka pro jednu obrazovku.
   Použití:  node preview/dev.js preview/screens/01-panel.html
   Vypíše přetečení obrazovky a uloží dva snímky, Den a Noc.
   Snímky jsou v /tmp/claude-0/.../scratchpad/dev/, cesty vypíše na konci. */

const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
// Seznam vyvýšených prvků je v repozitáři jednou a sdílejí ho čtyři brány,
// viz preview/vyvysene.js. Do stránky se posílá argumentem, protože
// funkce uvnitř $$eval běží v prohlížeči a na proměnné z Node nedosáhne.
const { VYVYSENE } = require('./vyvysene');

const OUT = process.env.ETALON_OUT || '/tmp/etalon-dev';
const frag = process.argv[2];
if (!frag) { console.error('chybí cesta k fragmentu'); process.exit(1); }

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'preview/etalon.css'), 'utf8');
const body = fs.readFileSync(path.resolve(frag), 'utf8');
const name = path.basename(frag, '.html');

// Musí sedět na DEFS v build.py, jinak se ve vývojové smyčce nekreslí sklo
// nad ciferníkem a snímek ukazuje jiný přístroj, než co složí appka.
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="dialGrad" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" class="grad-a"/><stop offset="1" class="grad-b"/></linearGradient>
<linearGradient id="glassBand" x1="0" y1="0.08" x2="1" y2="0.62">
<stop offset="0" class="gb-0"/><stop offset="0.5" class="gb-1"/><stop offset="1" class="gb-2"/></linearGradient>
<linearGradient id="glassLift" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" class="gl-0"/><stop offset="1" class="gl-1"/></linearGradient>
<mask id="skinSrpek" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
<rect width="24" height="24" fill="#fff"/><circle class="srpek" cx="22" cy="1" r="7" fill="#000"/></mask></defs></svg>`;

const page = `<!doctype html><html lang="cs"><head><meta charset="utf-8">
<title>${name}</title><style>${css}
body { display: grid; place-items: center; min-height: 100vh; padding: 40px; }
</style></head><body class="skin-den">${DEFS}${body}</body></html>`;

fs.mkdirSync(OUT, { recursive: true });
const html = path.join(OUT, name + '.html');
fs.writeFileSync(html, page);

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 460, height: 800 }, deviceScaleFactor: 3 });
  const errs = [];
  p.on('pageerror', e => errs.push(String(e)));
  await p.goto('file://' + html);
  await p.waitForTimeout(350);

  const m = await p.$$eval('.screen', (els, vyvysene) => els.map(e => {
    const over = e.scrollHeight - e.clientHeight;
    const stage = e.querySelector('.stage');
    // Plocha je pružná, takže obsah z ní může vytéct na lištu, aniž by
    // přetekla celá obrazovka. Tohle je ta důležitější kontrola.
    const stageOver = stage ? stage.scrollHeight - stage.clientHeight : 0;
    // Volné místo dole nad lištou. Pod 24 bodů to na medailon naráží.
    let clear = null;
    if (stage) {
      const kids = [...stage.children].filter(n => n.getBoundingClientRect().height > 0);
      const last = kids[kids.length - 1];
      if (last) clear = Math.round(stage.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom);
    }
    /* Kolik plochy zabírají vystupující předměty. Medailon v liště se
       nepočítá, doktrína ho bere jako součást rámu appky; ve fragmentu
       lišta obvykle není, ale filtr tu stojí, aby dev.js počítal totéž
       co check.js a stul.js.

       JMENOVATEL JE OBDÉLNÍK .stage, ne .screen, a je to změna z 19.
       srpna. Doktrína měří rozpočet proti ploše displeje a na telefonu
       to vypadá jako totéž, ale není: .screen nese nahoře stavový řádek
       a dole lištu a kolem dokola výplň var(--pad-t) a var(--pad-x),
       takže je o polovinu větší než rám obsahu. Změřeno v tomhle
       rámečku na fragmentu 26-radar: .screen 302 na 648, .stage 246 na
       558, tedy poměr ploch 1,426. V galerii vyjde 1,569, protože tam
       pod plochou stojí ještě lišta a .stage měří 246 na 505; fragment
       ji obvykle nemá. Na stole je rozdíl ještě větší, tam je .screen celé okno
       včetně seznamu modulů 240 bodů a osmnáctiprocentní strop by proti
       němu neměřil nic. Čísla proti .screen se s čísly proti .stage tedy
       NEDAJÍ srovnávat, jsou zhruba o třetinu nižší.

       DRUHÁ VĚC, KTEROU MÁ ČÍST KAŽDÝ, KOMU TU VYSKOČÍ POZOR: fragment
       se tu kreslí v rámečku 302 na 648 bodů, což je užší i nižší než
       každý skutečný telefon (nejužší, který iOS obsluhuje, má 375).
       Plocha obsahu tu měří 246 na 558, v appce na iPhonu 16 měří 346
       na 749, tedy 1,89 krát víc, a vyvýšený předmět je přitom v obou
       stejně velký. Podíl tady proto vychází vyšší: Radar 18,6 % ve
       fragmentu proti 9,9 % v appce a Přihlášení 19,8 % proti 13,4 %,
       tedy zhruba dvojnásobek, a Scenarios 23,7 % proti 3,1 %, tedy
       osminásobek, protože pult ve fragmentu drží zástupný obsah a
       natáhne se přes celou šířku plochy. Naměřená tabulka z živé appky
       na třech telefonech je v hlavičce preview/check.js.

       PROTO SE TO JMENUJE vyvysRamec A NENÍ TO BRANA. Rozhodnuto 19.
       srpna: osmnáctiprocentní strop z doktríny se měří tam, kde je
       geometrie skutečná, tedy v preview/projdi.js nad appkou na 390 na
       844 (tam je nejvýš 13,9 % a číslo jde do návratového kódu) a na
       stole v preview/stul.js (nejvýš 6,4 %). Tady se číslo vypisuje
       dál, protože ve vývojové smyčce je užitečné vidět, že plocha
       fragmentu povyrostla, ale POZOR z něj nedělá: v rámečku 302 na
       648 bodů, který není žádný telefon, by hlásilo poplach u tří
       fragmentů, které v appce projdou s rezervou. Celý důvod je
       v hlavičce preview/check.js, oddíl ROZHODNUTO. */
    const raised = [...e.querySelectorAll(vyvysene)]
      .filter(n => !n.closest('.dock'))
      .map(n => { const r = n.getBoundingClientRect(); return r.width * r.height; })
      .reduce((a, c) => a + c, 0);
    const st = stage ? stage.getBoundingClientRect() : null;
    return {
      overflow: over,
      stageOver,
      clear,
      stageHeight: stage ? Math.round(st.height) : null,
      vyvysRamec: st && st.width * st.height
        ? Math.round(1000 * raised / (st.width * st.height)) / 10 : null
    };
  }), VYVYSENE);

  const phone = await p.$('.phone');
  const den = path.join(OUT, name + '-den.png');
  const noc = path.join(OUT, name + '-noc.png');
  await phone.screenshot({ path: den });
  await p.evaluate(() => { document.body.className = 'skin-noc'; });
  await p.waitForTimeout(250);
  await phone.screenshot({ path: noc });
  await b.close();

  const r = m[0] || {};
  console.log(JSON.stringify({
    obrazovka: name,
    preteceniObrazovky: r.overflow,   // musí být 0
    preteceniPlochy: r.stageOver,     // musí být 0
    mistoNadListou: r.clear,          // musí být aspoň 24
    vyskaPlochy: r.stageHeight,
    vyvysRamec: r.vyvysRamec,         // proti .stage RÁMEČKU, není brána, viz komentář výš
    chyby: errs
  }, null, 1));
  console.log('DEN: ' + den);
  console.log('NOC: ' + noc);
  const bad = [];
  if (r.overflow > 0) bad.push('obrazovka přetéká o ' + r.overflow + ' bodů');
  if (r.stageOver > 0) bad.push('obsah vytéká z plochy o ' + r.stageOver + ' bodů a leze na lištu');
  if (r.clear !== null && r.clear < 24) bad.push('nad lištou je jen ' + r.clear + ' bodů místa, medailon do obsahu naráží');
  if (bad.length) console.log('POZOR: ' + bad.join('; ') + '. Zkrať obsah nebo zvětš mezery.');
  else console.log('OK, obrazovka sedí.');
  if (r.vyvysRamec !== null && r.vyvysRamec > 18) console.log(
    'Vyvýšené plochy zabírají ' + r.vyvysRamec.toFixed(1) + ' procenta plochy RÁMEČKU. ' +
    'Není to brána: rámeček je 302 na 648 bodů a podíl v něm vychází zhruba dvojnásobný ' +
    'než v appce. Rozpočet z doktríny hlídá preview/projdi.js na 390 na 844.');
})();
