import fs from "node:fs";
import { chromium } from "playwright";

/* MĚŘENÍ POVRCHU KARTY NA OBOU STRANÁCH. Bere se první prvek, jehož
   vypočtené pozadí je gradient: na Papayai straně to je karta panelu
   (VuiBox variant="gradient"), na referenci MuiCard s gradientem z tématu.
   Porovnávají se jen hodnoty, které obě strany opravdu mají. */

const html = fs.readFileSync("/tmp/shots-app/index.html", "utf8");
const fixture = `
window.Etalon.ucet = Object.assign({}, window.Etalon.ucet, {
  mam: () => true, kdo: () => ({ mail: "tokens@example.test", uid: "tokens-owner", kdy: "" }),
  priRelaci: () => () => {}, obnov: () => Promise.resolve("ticho")
});
window.Etalon.sklad.stav = () => ({ vazany: true, fronta: 0, bezi: false, kdy: "" });
window.Etalon.sklad.zaloha = () => null;
window.Etalon.data.nastav("uvidel", true);
window.fetch = async () => new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
`;
const coreEnd = html.indexOf("</script>");
const appHtml = html.slice(0, coreEnd + 9) + `<script>${fixture}</script>` + html.slice(coreEnd + 9);

const readGradient = (tab) => tab.evaluate(() => {
  const all = [...document.querySelectorAll("div, section")];
  const el = all.find(node => {
    const style = getComputedStyle(node);
    return style.backgroundImage.includes("linear-gradient") && node.getBoundingClientRect().width > 200;
  });
  if (!el) return null;
  const style = getComputedStyle(el);
  return {
    tag: el.tagName.toLowerCase(),
    radius: style.borderRadius,
    shadow: style.boxShadow,
    gradient: style.backgroundImage.slice(0, 120),
    padding: style.padding,
    width: Math.round(el.getBoundingClientRect().width)
  };
});

const browser = await chromium.launch({ headless: true });
const out = {};
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const tab = await context.newPage();
  await tab.setContent(appHtml);
  await tab.locator('[data-ui="vision-ready"]').waitFor({ timeout: 15000 });
  await tab.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno, null, { timeout: 15000 });
  for (const route of ["prehled", "nastaveni", "kasa"]) {
    await tab.evaluate(id => { window.location.hash = "#" + id; }, route);
    await tab.waitForTimeout(250);
    out["app:" + route] = await readGradient(tab);
  }
  await context.close();

  const refContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const refTab = await refContext.newPage();
  await refTab.route("**/*", route => {
    const url = route.request().url();
    return url.startsWith("file:") || url.startsWith("data:") || url.startsWith("blob:") ? route.continue() : route.abort();
  });
  for (const page of ["dashboard", "billing", "profile"]) {
    await refTab.goto("file:///tmp/papayai-upstream-reference/" + page + ".html");
    await refTab.waitForTimeout(250);
    out["reference:" + page] = await readGradient(refTab);
  }
  await refContext.close();
} finally {
  await browser.close();
}
fs.writeFileSync("/tmp/surface-compare.json", JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
