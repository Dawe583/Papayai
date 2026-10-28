
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { routeRegistry } from "../preview/ui/route-registry.mjs";

const out = process.argv[2] || "/tmp/settings-slice";
const html = fs.readFileSync(path.join(out, "index.html"), "utf8");

const fixture = `
window.Etalon.ucet = Object.assign({}, window.Etalon.ucet, {
  mam: () => true,
  kdo: () => ({ mail: "owner@example.test", uid: "owner-uid", kdy: "2026-10-01" }),
  adresa: () => "https://fixture.supabase.co",
  klic: () => "fixture-key",
  token: () => "fixture-token",
  priRelaci: () => () => {},
  obnov: () => Promise.resolve("ticho")
});
window.Etalon.sklad.stav = () => ({ vazany: true, fronta: 0, kdy: "2026-10-27", bezi: false });
window.Etalon.sklad.zaloha = () => null;
window.Etalon.data.nastav("uvidel", true);
window.fetch = async () => new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
`;

const coreEnd = html.indexOf("</script>");
const page1 = html.slice(0, coreEnd + 9) + `<script>${fixture}</script>` + html.slice(coreEnd + 9);

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", error => errors.push("pageerror: " + error.message));
await page.setContent(page1);
await page.locator('[data-ui="vision-ready"]').waitFor({ timeout: 20000 });
await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno, null, { timeout: 20000 });

await page.evaluate(() => {
  const D = window.Etalon.data;
  const today = D.den(D.dnes());
  const k = D.novyKlient({ jmeno: "Matrix Studio", stav: "klient" });
  D.novyKlient({ jmeno: "Matrix Lead", stav: "lead" });
  const z = D.novaZakazka({ klient: k, nazev: "Matrix web", typ: "Web", cena: 60000, odhad: 0, termin: "", dalsiKrok: "", kdo: D.ja() });
  D.fakturuj(z, "2026-001");
  D.zmen(db => {
    db.nastaveni.zustatek = 180000;
    db.nastaveni.zustatekKdy = today;
    db.nastaveni.osobniOdber = 35000;
    db.nastaveni.cenik = { Web: 60000, Automatizace: 45000 };
    db.nabidky.push({ id: "m-nabidka", klient: k, cena: 60000, stav: "odeslaná", odeslano: today, odpoved: "", duvod: "", polozky: [], kdo: D.ja() });
    db.sliby.push({ id: "m-slib", text: "Matrix promise", kdo: D.ja(), termín: today, splneno: false, klient: k });
    db.zapisy.push({ id: "m-zapis", text: "Matrix note", prepis: "", zdroj: "ručně", navrh: null, vazba: null, zarazeno: false, cas: Date.now(), kdo: D.ja() });
  });
});
await page.waitForFunction(() => window.PapayaiRuntime.cti().pripraveno);

const results = [];
const placeholder = "This screen is unavailable in the Vision UI build.";

async function visit(id, width) {
  await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
  await page.evaluate(route => { window.location.hash = "#" + route; }, id);
  await page.waitForTimeout(120);
  const measure = await page.evaluate(() => {
    const section = document.querySelector("section[data-route-id]");
    return {
      routeId: section ? section.getAttribute("data-route-id") : null,
      status: section ? section.getAttribute("data-route-status") : null,
      heading: document.querySelector("h1, h4") ? document.querySelector("h1, h4").innerText.trim().slice(0, 60) : "",
      placeholder: document.body.innerText.includes("This screen is unavailable in the Vision UI build."),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      text: document.body.innerText.replace(/\s+/g, " ").slice(0, 160)
    };
  });
  return { id, width, ...measure };
}

const routes = routeRegistry.map(route => route.id);
for (const id of routes) {
  const wide = await visit(id, 1440);
  const phone = await visit(id, 390);
  results.push({
    id,
    target: wide.routeId,
    status: wide.status,
    heading: wide.heading,
    placeholder: wide.placeholder || phone.placeholder,
    overflowWide: wide.scrollWidth > wide.innerWidth,
    overflowPhone: phone.scrollWidth > phone.innerWidth,
    sample: wide.text.slice(0, 90)
  });
}

console.log(JSON.stringify({ routes: results.length, results, errors }, null, 1));
await browser.close();
