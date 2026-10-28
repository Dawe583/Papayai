
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const root = "/Users/dawe/Developer/Claude-Projects/Papayai/.worktrees/vision-ui-rebuild";
const html = fs.readFileSync("/tmp/settings-slice/index.html", "utf8");
const outDir = "/tmp/papayai-settings-slice";
fs.mkdirSync(outDir, { recursive: true });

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
window.Etalon.data.nastav("uvidel", false);
window.Etalon.sklad.zaloha = () => null;
window.fetch = async () => new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
`;

const coreEnd = html.indexOf("</script>");
const page1 = html.slice(0, coreEnd + 9) + `<script>${fixture}</script>` + html.slice(coreEnd + 9);

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", error => errors.push("pageerror: " + error.message));
page.on("console", message => { if (message.type() === "error") errors.push("console: " + message.text()); });
await page.setContent(page1);
await page.locator('[data-ui="vision-ready"]').waitFor({ timeout: 15000 });
await page.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno, null, { timeout: 15000 });

await page.evaluate(() => {
  const D = window.Etalon.data;
  const today = D.den(D.dnes());
  const klientId = D.novyKlient({ jmeno: "Orchard Studio", stav: "klient" });
  D.novyKlient({ jmeno: "Northwind", stav: "klient" });
  const zakazkaId = D.novaZakazka({
    klient: klientId, nazev: "Orchard web", typ: "Web", cena: 60000,
    odhad: 0, termin: "", dalsiKrok: "", kdo: D.ja()
  });
  D.fakturuj(zakazkaId, "2026-001");
  D.zmen(db => {
    db.nastaveni.zustatek = 180000;
    db.nastaveni.zustatekKdy = today;
    db.nastaveni.osobniOdber = 35000;
    db.nastaveni.cenik = { Web: 60000, Autonomie: 45000, Automatizace: 45000, Agent: 80000 };
  });
});
await page.waitForFunction(() => window.PapayaiRuntime.cti().nastaveni?.backup?.counts?.length === 3);

const shoot = async (name, colorScheme) => {
  await page.emulateMedia({ colorScheme });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(outDir, name + ".png"), fullPage: true });
};

const measurements = {};
/* První spuštění: plášť na čerstvém přístroji musí otevřít úvod, ne
   prázdný Přehled. Změří se, že dvě čísla i jméno dojdou do dat a že
   po startu appka skončí na Přehledu. */
const firstRun = page.getByRole("region", { name: "First run", exact: true });
await firstRun.waitFor({ timeout: 10000 });
measurements.firstRunDesktop = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
await shoot("first-run-light-desktop", "light");
await shoot("first-run-dark-desktop", "dark");
await firstRun.getByLabel("Balance, CZK", { exact: true }).fill("180000");
await firstRun.getByLabel("Personal draw, CZK", { exact: true }).fill("35000");
await firstRun.getByLabel("Your name", { exact: true }).fill("Vision owner");
await page.getByRole("button", { name: "Start the device", exact: true }).click();
await page.waitForFunction(() => window.Etalon.data.db.nastaveni.uvidel === true);
measurements.startedDevice = await page.evaluate(() => ({
  zustatek: window.Etalon.data.db.nastaveni.zustatek,
  odber: window.Etalon.data.db.nastaveni.osobniOdber,
  kdy: window.Etalon.data.db.nastaveni.zustatekKdy,
  jmeno: window.Etalon.data.jmenoCloveka(window.Etalon.data.ja()),
  home: Boolean(document.querySelector('section[data-route-id="prehled"]'))
}));

await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Settings", exact: true }).click();
const settingsRegion = page.getByRole("region", { name: "Settings workspace" });
await settingsRegion.waitFor({ timeout: 10000 });
measurements.settingsDesktop = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
await shoot("settings-light-desktop", "light");
await shoot("settings-dark-desktop", "dark");

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(250);
measurements.settingsPhone = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
await shoot("settings-light-phone", "light");

await page.setViewportSize({ width: 1440, height: 900 });
await page.emulateMedia({ colorScheme: "light" });
await settingsRegion.getByRole("button", { name: "Open data and backup", exact: true }).first().click();
const dataRegion = page.getByRole("region", { name: "Data and backup workspace" });
await dataRegion.waitFor({ timeout: 10000 });
measurements.dataDesktop = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
measurements.collectionRows = await dataRegion.getByRole("row").count();
measurements.statements = await dataRegion.evaluate(el => el.innerText.split("\n").filter(Boolean).slice(0, 14));
await shoot("data-light-desktop", "light");
await shoot("data-dark-desktop", "dark");

await page.setViewportSize({ width: 390, height: 844 });
await page.waitForTimeout(250);
measurements.dataPhone = await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth }));
await shoot("data-light-phone", "light");
await page.setViewportSize({ width: 1440, height: 900 });

await page.getByRole("navigation", { name: "Main navigation" }).getByRole("button", { name: "Settings", exact: true }).click();
await settingsRegion.waitFor();
measurements.surfaceBeforeNight = await page.evaluate(() => {
  const card = document.querySelector('[data-route-id="nastaveni"] section');
  const style = card ? getComputedStyle(card) : null;
  return {
    bodyImage: getComputedStyle(document.body).backgroundImage.slice(0, 24),
    cardBackground: style ? style.backgroundImage.slice(0, 40) : "",
    cardColor: style ? style.color : ""
  };
});
await settingsRegion.getByLabel("Interface sounds", { exact: true }).click();
await page.waitForFunction(() => window.Etalon.data.db.nastaveni.zvuk === true);
measurements.soundsWritten = await page.evaluate(() => window.Etalon.data.db.nastaveni.zvuk);
await settingsRegion.getByRole("radio", { name: "Night", exact: true }).click();
await page.waitForFunction(() => window.Etalon.data.db.nastaveni.skin === "skin-noc");
await page.waitForTimeout(300);
measurements.skinWritten = await page.evaluate(() => window.Etalon.data.db.nastaveni.skin);
/* Důkaz, že volba skinu opravdu převlékne plášť: legacy app.js sázel
   třídu na body, Vision plášť drží téma v MUI, takže se měří barva
   povrchu karty a obrázek pozadí, ne třída. */
measurements.surfaceAfterNight = await page.evaluate(() => {
  const card = document.querySelector('[data-route-id="nastaveni"] section');
  const style = card ? getComputedStyle(card) : null;
  return {
    bodyImage: getComputedStyle(document.body).backgroundImage.slice(0, 24),
    cardBackground: style ? style.backgroundImage.slice(0, 40) : "",
    cardColor: style ? style.color : ""
  };
});
await page.screenshot({ path: path.join(outDir, "settings-night-choice.png"), fullPage: false });
await settingsRegion.getByRole("button", { name: "Follow system", exact: true }).click();
await page.waitForFunction(() => window.Etalon.data.db.nastaveni.skin === "auto");

console.log(JSON.stringify({ measurements, errors, outDir }, null, 2));
await browser.close();
