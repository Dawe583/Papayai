"use strict";

/* POKRYTÍ TRAS. Každá registrovaná obrazovka musí mít v sestaveném
   Vision plášti vlastní povrch, musí se do něj dojít přes hash a nesmí
   na ní zůstat věta o nedostupné obrazovce. Měří se i vodorovné
   přetečení na stole a na telefonu, protože rozbitý layout na 390 px
   se v žádném jiném testu neprojeví: testy komponent mountují jednu
   plochu bez pláště.

   Test staví appku sám (PAPAYAI_OUT dočasně), takže měří tentýž
   artefakt, který vzniká z preview/build.py, ne ručně složené HTML. */

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");

test("every registered route renders its own Vision surface on desktop and phone", async t => {
  const { routeRegistry, resolveRoute } = await import("./ui/route-registry.mjs");
  const buildSource = fs.readFileSync(path.join(root, "preview", "build.py"), "utf8");
  const viewBlock = buildSource.match(/OBRAZOVKY = \[([\s\S]*?)\n\]/);
  assert.ok(viewBlock, "preview/build.py must expose the registered screen list");
  const registeredViews = [...viewBlock[1].matchAll(/^\s*\("([^"]+)",\s*"([^"]+)",\s*"([^"]+)"\),?$/gm)]
    .map(([, fragment, id, label]) => ({ id, label }));
  assert.deepEqual(routeRegistry.map(route => route.id), registeredViews.map(view => view.id),
    "the route registry must cover every registered view exactly once");
  assert.deepEqual(routeRegistry.filter(route => route.status === "unavailable").map(route => route.id), [],
    "no registered view may be marked unavailable while the shell claims full coverage");

  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "papayai-vision-routes-"));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const output = path.join(temp, "out");
  const build = spawnSync("python3", ["preview/build.py"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, PAPAYAI_OUT: output, PAPAYAI_UI: "vision" }
  });
  assert.equal(build.status, 0, `${build.stdout}
${build.stderr}`);
  const html = fs.readFileSync(path.join(output, "index.html"), "utf8");

  /* Deterministický fixture: přihlášený vlastník, spuštěný přístroj a
     pět záznamů, na kterých je vidět, že obrazovka kreslí data, ne
     prázdno. Žádný zápis neopustí stránku, protože fetch je stub. */
  const fixture = `
window.Etalon.ucet = Object.assign({}, window.Etalon.ucet, {
  mam: () => true,
  kdo: () => ({ mail: "routes@example.test", uid: "routes-owner", kdy: "2026-10-01" }),
  adresa: () => "https://fixture.supabase.co",
  klic: () => "fixture-key",
  token: () => "fixture-token",
  priRelaci: () => () => {},
  obnov: () => Promise.resolve("ticho")
});
window.Etalon.sklad.stav = () => ({ vazany: true, fronta: 0, kdy: "", bezi: false });
window.Etalon.sklad.zaloha = () => null;
window.Etalon.data.nastav("uvidel", true);
window.fetch = async () => new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
`;
  const coreEnd = html.indexOf("</script>");
  assert.notEqual(coreEnd, -1, "the built app must expose its inline core script");
  const fixtureHtml = html.slice(0, coreEnd + 9) + `<script>${fixture}</script>` + html.slice(coreEnd + 9);

  const browser = await chromium.launch({ headless: true });
  t.after(async () => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setContent(fixtureHtml);
  await page.locator('[data-ui="vision-ready"]').waitFor({ timeout: 15000 });
  await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno, null, { timeout: 15000 });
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
      db.nabidky.push({ id: "routes-proposal", klient: client, cena: 60000, stav: "odeslaná", odeslano: today, odpoved: "", duvod: "", polozky: [], kdo: D.ja() });
      db.sliby.push({ id: "routes-promise", text: "Routes promise", kdo: D.ja(), termín: today, splneno: false, klient: client });
      db.zapisy.push({ id: "routes-note", text: "Routes note", prepis: "", zdroj: "ručně", navrh: null, vazba: null, zarazeno: false, cas: Date.now(), kdo: D.ja() });
    });
  });
  await page.waitForFunction(() => window.PapayaiRuntime.cti().pripraveno);

  const failures = [];
  const visited = [];

  /* Cílová trasa: `nabidka` je hlavní nabídka a legacy ji vede na Přehled,
     `zakazka`, `klient` a `klient-plus` mají vlastní cíl. Ověřuje se
     povrch, který plášť opravdu vykreslí, ne id, na které se kliklo. */
  const targetOf = route => {
    const target = route.target ? resolveRoute(route.target).id : route.id;
    return target === "nabidka" ? "prehled" : target;
  };

  /* Šířka je vnější smyčka, trasa vnitřní. Když se mezi dvěma měřeními
     mění jen šířka, plášť nemá důvod překreslit, a rozvržení po resize
     chvíli doznívá (grafy ApexCharts mají vlastní reflow). Přetečení se
     proto měří dvakrát: hned po vykreslení a po 300 ms. Trvalé přetečení
     je vada, doznívající rozvržení ne. */
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.waitForTimeout(200);
    for (const route of routeRegistry) {
      const expected = targetOf(route);
      await page.evaluate(id => { window.location.hash = "#" + id; }, route.id);
      await page.waitForFunction(
        id => Boolean(document.querySelector(`section[data-route-id="${id}"]`)),
        expected,
        { timeout: 5000 }
      ).catch(() => {});
      const measure = () => page.evaluate(id => {
        const section = document.querySelector(`section[data-route-id="${id}"]`);
        return {
          rendered: Boolean(section),
          status: section ? section.getAttribute("data-route-status") : null,
          placeholder: document.body.innerText.includes("This screen is unavailable in the Vision UI build."),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1
        };
      }, expected);
      const state = await measure();
      const settled = state.overflow ? await page.waitForTimeout(300).then(measure) : state;
      if (!settled.rendered) failures.push(`${route.id} @${width}: no surface for ${expected}`);
      if (settled.placeholder) failures.push(`${route.id} @${width}: the unavailable placeholder is still rendered`);
      if (settled.overflow) failures.push(`${route.id} @${width}: the document scrolls sideways`);
      if (!["partial", "flow"].includes(settled.status || "")) failures.push(`${route.id} @${width}: unexpected route status ${settled.status}`);
      visited.push(`${route.id}@${width}`);
    }
  }

  /* Pojistka proti prázdnému běhu: kdyby smyčka nic nenavštívila, byly
     by prázdné i `failures` a test by mlčel o zelené. */
  assert.equal(visited.length, routeRegistry.length * 2,
    "every route must be visited at both widths");
  assert.deepEqual(failures, [], `route coverage failures:
${failures.join("\n")}`);
  assert.deepEqual(pageErrors, []);
});
