/* Vygeneruje ikony appky z loga a designu medailonu.
   Použití:  node preview/icons.js
   Ikona je vlastně medailon bez vroubkovaného prstence: černá eloxovaná
   destička, bílá rytina loga, jedno světlo zleva nahoře. */

const fs = require('fs');
const path = require('path');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node22/lib/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'preview/etalon.css'), 'utf8');
const logo = (css.match(/--logo:\s*url\("([^"]+)"\)/) || [])[1];
if (!logo) { console.error('logo se nepodařilo najít v etalon.css'); process.exit(1); }

const out = path.join(root, 'icons');
fs.mkdirSync(out, { recursive: true });

// velikost, jméno, podíl loga na ploše, zaoblení v procentech
const IKONY = [
  { s: 180, f: 'icon-180.png', logo: 0.46, r: 0 },      // apple touch icon, iOS si roh ořízne sám
  { s: 192, f: 'icon-192.png', logo: 0.46, r: 22 },
  { s: 512, f: 'icon-512.png', logo: 0.46, r: 22 },
  { s: 512, f: 'icon-maskable.png', logo: 0.30, r: 0 }, // maskable má rezervu na ořez
  { s: 32, f: 'favicon-32.png', logo: 0.56, r: 0 },
];

const strana = (i) => `<!doctype html><meta charset="utf-8"><style>
  * { margin: 0; box-sizing: border-box; }
  body { width: ${i.s}px; height: ${i.s}px; }
  .plate {
    width: 100%; height: 100%;
    border-radius: ${i.r}%;
    background: linear-gradient(145deg, #2a2a2a, #000);
    display: grid; place-items: center;
    position: relative; overflow: hidden;
  }
  /* Jedno světlo zleva nahoře, stejné jako v celé appce. */
  .plate::before {
    content: ""; position: absolute; inset: 0;
    background: linear-gradient(145deg, rgba(255,255,255,0.16), rgba(255,255,255,0) 58%);
  }
  .mark {
    position: relative;
    width: ${Math.round(i.s * i.logo)}px; height: ${Math.round(i.s * i.logo)}px;
    background: #fff;
    -webkit-mask: url("${logo}") center / contain no-repeat;
    mask: url("${logo}") center / contain no-repeat;
    filter: drop-shadow(0 ${Math.max(1, Math.round(i.s / 180))}px 0 rgba(0,0,0,0.55));
  }
</style><div class="plate"><i class="mark"></i></div>`;

(async () => {
  const b = await chromium.launch();
  for (const i of IKONY) {
    const p = await b.newPage({ viewport: { width: i.s, height: i.s }, deviceScaleFactor: 1 });
    await p.setContent(strana(i));
    await p.waitForTimeout(120);
    const f = path.join(out, i.f);
    await p.screenshot({ path: f, omitBackground: true });
    await p.close();
    console.log(i.f + '  ' + i.s + 'x' + i.s);
  }
  await b.close();
})();
