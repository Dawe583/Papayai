import { chromium } from './node_modules/playwright/index.mjs';
import path from 'node:path';
const ROOT = process.env.MEASURE_ROOT || process.cwd();
const SEL = ['.view.on > .screen > .dock', '.view.on .dock .bok-znak', '.view.on .dock .bok-p', '.view.on .dock .bok-p.on', '.view.on .dock .bok-p .nm', '.view.on .dock .bok-povel', '.view.on > .screen > .stage'];
const PROPS = ['position','inset','top','left','right','bottom','width','height','backgroundColor','borderRadius','borderRightWidth','borderRightColor','padding','color','fontSize','fontWeight','letterSpacing','gap','boxShadow','overflowY','zIndex'];
const b = await chromium.launch({ headless: true });
const out = {};
for (const skin of ['skin-den liquid', 'skin-noc liquid']) {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.route(/^https?:\/\//i, r => /\/(rest|auth)\/v1\//.test(r.request().url()) ? r.fulfill({ status:200, contentType:'application/json', body:'[]' }) : r.abort());
  await p.goto('file://' + path.join(ROOT, 'index.html'));
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app));
  await p.evaluate(s => { window.Etalon.data.nastav('uvidel', true); const z=document.getElementById('zamek'); if (z) z.classList.remove('on'); document.body.className = 'app ' + s; }, skin);
  await p.evaluate(async () => { window.Etalon.app.jdi('prehled'); await new Promise(r=>setTimeout(r,500)); });
  out[skin] = await p.evaluate(({SEL,PROPS}) => {
    const r = {};
    for (const sel of SEL) { const el = document.querySelector(sel); if (!el) { r[sel] = null; continue; }
      const cs = getComputedStyle(el); const o = {}; for (const pr of PROPS) o[pr] = cs[pr];
      o._rect = (() => { const b = el.getBoundingClientRect(); return [Math.round(b.x),Math.round(b.y),Math.round(b.width),Math.round(b.height)]; })();
      const bef = getComputedStyle(el, '::before'), aft = getComputedStyle(el, '::after');
      o._pseudo = { beforeContent: bef.content, beforeDisplay: bef.display, afterContent: aft.content, afterDisplay: aft.display };
      r[sel] = o; }
    r._bok = getComputedStyle(document.body).getPropertyValue('--bok-sirka').trim();
    return r;
  }, {SEL, PROPS});
  await p.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
