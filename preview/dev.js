/* Vývojová smyčka pro jednu obrazovku.
   Použití:  node preview/dev.js preview/screens/09-kasa.html
   Vypíše přetečení obrazovky a uloží dva snímky, Den a Noc.
   Snímky jsou v /tmp/claude-0/.../scratchpad/dev/, cesty vypíše na konci. */

const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
// Žebřík elevace je v repozitáři jednou a sdílejí ho brány, viz
// preview/elevace.js (nahradil preview/vyvysene.js při změně doktríny
// 20. srpna). Do stránky se posílá argumentem, protože funkce uvnitř
// $$eval běží v prohlížeči a na proměnné z Node nedosáhne.
const { ELEVACE } = require('./elevace');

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

  const m = await p.$$eval('.screen', (els, vstup) => els.map(e => {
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
    /* Kolik různých receptů stínu ve fragmentu stojí a kolik z nich
       není na žebříku doktríny (0, 1, 4, 8, 24, viz preview/elevace.js).

       Do 20. srpna tu stál sloupec vyvysRamec, tedy podíl vyvýšené
       plochy proti obdélníku .stage se stropem 18 procent. Byl to
       rozpočet ze skeuomorfní doktríny, ta padla (docs/03-design.md,
       oddíl ZMĚNA DOKTRÍNY) a rozpočet s ní; celé zdůvodnění drží
       hlavička preview/elevace.js.

       BRANOU TO TADY NENÍ, stejně jako jí nebyl rozpočet před tím.
       Fragment se kreslí v rámečku 302 na 648 bodů, což není žádný
       telefon, a stojí v něm zástupný obsah, ne appka nad daty. Ve
       vývojové smyčce je ale užitečné vidět hned, že do fragmentu
       přibyl další recept stínu, protože právě tady se povrch píše. */
    const zkusebni = document.createElement('div');
    zkusebni.style.position = 'absolute';
    zkusebni.style.left = '-9999px';
    document.body.appendChild(zkusebni);
    const zebrik = {};
    Object.keys(vstup.zebrik).forEach(uroven => {
      zkusebni.style.boxShadow = '';
      zkusebni.style.boxShadow = vstup.zebrik[uroven];
      zebrik[getComputedStyle(zkusebni).boxShadow] = uroven;
    });
    zkusebni.remove();
    const stiny = {};
    [...e.querySelectorAll('*')].forEach(n => {
      const bs = getComputedStyle(n).boxShadow;
      if (!bs || bs === 'none') return;
      stiny[bs] = (stiny[bs] || 0) + 1;
    });
    const mimo = Object.keys(stiny).filter(x => !(x in zebrik));
    const st = stage ? stage.getBoundingClientRect() : null;
    return {
      overflow: over,
      stageOver,
      clear,
      stageHeight: stage ? Math.round(st.height) : null,
      elevaci: Object.keys(stiny).length,
      mimoZebrik: mimo.length,
      seznamMimo: mimo
    };
  }), { zebrik: ELEVACE });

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
    receptuStinu: r.elevaci,          // není brána, viz komentář výš
    mimoZebrikElevace: r.mimoZebrik,  // cíl je nula, viz preview/elevace.js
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
  if (r.mimoZebrik) {
    console.log('Receptů stínu mimo žebřík doktríny: ' + r.mimoZebrik + ' z ' + r.elevaci +
      '. Není to brána, jen zpráva: žebřík je 0, 1, 4, 8, 24 (preview/elevace.js) a cíl');
    console.log('je nula. Tvrdou bránu drží preview/projdi.js nad živou appkou.');
    r.seznamMimo.slice(0, 4).forEach(x => console.log('  ' + x.slice(0, 110)));
  }
})();
