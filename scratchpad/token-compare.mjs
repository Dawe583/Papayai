import fs from "node:fs";
import { chromium } from "playwright";

/* SROVNÁNÍ TOKENŮ, NE DOJMŮ. Papayai i připnutá šablona staví na témže
   vendored Vision tématu, takže se dají číst vypočtené hodnoty z obou
   stran a porovnat číslem. Měří se jen vlastnosti, které existují na obou
   stranách; co na jedné chybí, se hlásí jako chybějící, ne jako shoda. */

const appBundle = process.argv[2] || "/tmp/shots-app/index.html";
const reference = "/tmp/papayai-upstream-reference";
const html = fs.readFileSync(appBundle, "utf8");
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

const PROPS = ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "textTransform",
  "color", "backgroundColor", "backgroundImage", "borderRadius", "boxShadow", "padding", "minHeight"];

async function read(tab, selector) {
  return tab.evaluate(({ selector, props }) => {
    const el = document.querySelector(selector);
    if (!el) return null;
    const style = getComputedStyle(el);
    const out = {};
    for (const prop of props) out[prop] = String(style[prop] ?? "").slice(0, 80);
    return out;
  }, { selector, props: PROPS });
}

const browser = await chromium.launch({ headless: true });
const result = { app: {}, reference: {} };
try {
  for (const scheme of ["dark", "light"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });
    const tab = await context.newPage();
    await tab.setContent(appHtml);
    await tab.locator('[data-ui="vision-ready"]').waitFor({ timeout: 15000 });
    await tab.waitForFunction(() => window.PapayaiRuntime?.cti().pripraveno, null, { timeout: 15000 });
    for (const route of ["prehled", "nastaveni"]) {
      await tab.evaluate(id => { window.location.hash = "#" + id; }, route);
      await tab.waitForTimeout(150);
      result.app[scheme + ":" + route] = {
        heading: await read(tab, "h4.MuiTypography-root, h1"),
        button: await read(tab, "button.MuiButtonBase-root"),
        body: await read(tab, "body")
      };
    }
    await context.close();

    const refContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });
    const refTab = await refContext.newPage();
    await refTab.route("**/*", route => {
      const url = route.request().url();
      return url.startsWith("file:") || url.startsWith("data:") || url.startsWith("blob:") ? route.continue() : route.abort();
    });
    for (const page of ["dashboard", "profile"]) {
      await refTab.goto("file://" + reference + "/" + page + ".html");
      await refTab.waitForTimeout(200);
      result.reference[scheme + ":" + page] = {
        heading: await read(refTab, "h4.MuiTypography-root, h1"),
        button: await read(refTab, "button.MuiButtonBase-root"),
        body: await read(refTab, "body"),
        card: await read(refTab, "div.MuiCard-root")
      };
    }
    await refContext.close();
  }
} finally {
  await browser.close();
}
fs.writeFileSync("/tmp/token-compare.json", JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1).slice(0, 4000));
