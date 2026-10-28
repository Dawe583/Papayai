
import fs from "node:fs";
import { chromium } from "playwright";

const html = fs.readFileSync("/tmp/settings-slice/index.html", "utf8");
const fixture = `
window.Etalon.ucet = Object.assign({}, window.Etalon.ucet, {
  mam: () => true,
  kdo: () => ({ mail: "owner@example.test", uid: "owner-uid", kdy: "2026-10-01" }),
  priRelaci: () => () => {}, obnov: () => Promise.resolve("ticho")
});
window.Etalon.sklad.stav = () => ({ vazany: true, fronta: 0, kdy: "", bezi: false });
window.Etalon.sklad.zaloha = () => null;
window.Etalon.data.nastav("uvidel", true);
window.fetch = async () => new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
`;
const coreEnd = html.indexOf("</script>");
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.setContent(html.slice(0, coreEnd + 9) + `<script>${fixture}</script>` + html.slice(coreEnd + 9));
await page.locator('[data-ui="vision-ready"]').waitFor({ timeout: 20000 });
await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno, null, { timeout: 20000 });
await page.evaluate(() => {
  const D = window.Etalon.data;
  const today = D.den(D.dnes());
  const client = D.novyKlient({ jmeno: "Routes Studio", stav: "klient" });
  D.novyKlient({ jmeno: "Routes Lead", stav: "lead" });
  const job = D.novaZakazka({ klient: client, nazev: "Routes web", typ: "Web", cena: 60000, odhad: 0, termin: "", dalsiKrok: "", kdo: D.ja() });
  D.fakturuj(job, "2026-101");
  D.zmen(db => {
    db.nastaveni.zustatek = 180000;
    db.nastaveni.zustatekKdy = today;
    db.nastaveni.osobniOdber = 35000;
    db.nastaveni.cenik = { Web: 60000 };
  });
});
await page.waitForTimeout(600);
await page.evaluate(() => { window.location.hash = "#prehled"; });
await page.waitForTimeout(400);
const bad = await page.evaluate(() => {
  const width = window.innerWidth;
  const out = [];
  for (const el of document.querySelectorAll("body *")) {
    const box = el.getBoundingClientRect();
    if (box.width === 0) continue;
    if (box.right > width + 1 || el.scrollWidth > el.clientWidth + 1) {
      out.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className || "").toString().slice(0, 70),
        right: Math.round(box.right),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        text: (el.innerText || "").replace(/\s+/g, " ").slice(0, 60)
      });
    }
  }
  return { width, docScroll: document.documentElement.scrollWidth, items: out.slice(0, 25) };
});
console.log(JSON.stringify(bad, null, 1));
await browser.close();
