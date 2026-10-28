import fs from "node:fs";
import { chromium } from "playwright";

const html = fs.readFileSync("/tmp/shots-app/index.html", "utf8");
const fixture = `
window.Etalon.ucet = Object.assign({}, window.Etalon.ucet, {
  mam: () => true, kdo: () => ({ mail: "t@example.test", uid: "t-owner", kdy: "" }),
  priRelaci: () => () => {}, obnov: () => Promise.resolve("ticho")
});
window.Etalon.sklad.stav = () => ({ vazany: true, fronta: 0, bezi: false, kdy: "" });
window.Etalon.sklad.zaloha = () => null;
window.Etalon.data.nastav("uvidel", true);
window.fetch = async () => new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
`;
const coreEnd = html.indexOf("</script>");
const appHtml = html.slice(0, coreEnd + 9) + `<script>${fixture}</script>` + html.slice(coreEnd + 9);

const read = (tab, selector) => tab.evaluate(selector => {
  const el = document.querySelector(selector);
  if (!el) return null;
  const style = getComputedStyle(el);
  const box = el.getBoundingClientRect();
  return {
    radius: style.borderRadius,
    shadow: style.boxShadow,
    gradient: style.backgroundImage.slice(0, 100),
    padding: style.padding,
    width: Math.round(box.width)
  };
}, selector);

const browser = await chromium.launch({ headless: true });
const out = {};
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
  const tab = await context.newPage();
  await tab.setContent(appHtml);
  await tab.locator('[data-ui="vision-ready"]').waitFor({ timeout: 15000 });
  await tab.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno, null, { timeout: 15000 });
  await tab.evaluate(() => { window.location.hash = "#prehled"; });
  await tab.waitForTimeout(300);
  out["app:prehled-kpi-card"] = await read(tab, '[data-home-stat="cash"]');
  await tab.evaluate(() => { window.location.hash = "#nastaveni"; });
  await tab.waitForTimeout(300);
  out["app:nastaveni-surface"] = await read(tab, '[data-settings-section="settings"] section');
  await tab.evaluate(() => { window.location.hash = "#kasa"; });
  await tab.waitForTimeout(300);
  out["app:kasa-card"] = await read(tab, 'section[data-route-id="kasa"] .MuiCard-root');
  await context.close();

  const refContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const refTab = await refContext.newPage();
  await refTab.route("**/*", route => {
    const url = route.request().url();
    return url.startsWith("file:") || url.startsWith("data:") || url.startsWith("blob:") ? route.continue() : route.abort();
  });
  await refTab.goto("file:///tmp/papayai-upstream-reference/dashboard.html");
  await refTab.waitForTimeout(300);
  out["reference:dashboard-card"] = await read(refTab, "div.MuiCard-root");
  await refTab.goto("file:///tmp/papayai-upstream-reference/profile.html");
  await refTab.waitForTimeout(300);
  out["reference:profile-card"] = await read(refTab, "div.MuiCard-root");
  await refContext.close();
} finally {
  await browser.close();
}
console.log(JSON.stringify(out, null, 1));
