import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

/* SNÍMKY REFERENČNÍCH STRÁNEK. Protějšek k preview/ui-shots.mjs, který fotí
   Papayai. Tady se fotí připnutá upstream kompozice z
   preview/ui/upstream-reference/render.mjs, aby se daly dvojice porovnat.
   Každý externí požadavek se zablokuje a spočítá: referenční stránka
   nesmí na síť, jinak by srovnání měřilo internet, ne šablonu. */

const pages = [
  { name: "dashboard", marker: "Sales Overview" },
  { name: "tables", marker: "Authors table" },
  { name: "billing", marker: "Payment Method" },
  { name: "profile", marker: "platform settings" },
  { name: "sign-in", marker: "Nice to see you!" }
];
const widths = [390, 768, 1440, 1920];
const schemes = ["dark", "light"];
const source = "/tmp/papayai-upstream-reference";
const out = process.env.SHOTS_OUT || "/tmp/papayai-upstream-shots";
fs.mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ headless: true });
const shots = [];
const problems = [];
try {
  for (const page of pages) {
    const file = path.join(source, page.name + ".html");
    if (!fs.existsSync(file)) {
      problems.push(page.name + ": reference html missing at " + file);
      continue;
    }
    for (const scheme of schemes) {
      for (const width of widths) {
        const context = await browser.newContext({
          viewport: { width, height: width === 390 ? 844 : width === 768 ? 1024 : width === 1440 ? 900 : 1080 },
          colorScheme: scheme,
          serviceWorkers: "block"
        });
        const tab = await context.newPage();
        const errors = [];
        const external = [];
        tab.on("pageerror", error => errors.push(error.message));
        await tab.route("**/*", route => {
          const url = route.request().url();
          if (url.startsWith("file:") || url.startsWith("data:") || url.startsWith("blob:") || url === "about:blank") return route.continue();
          external.push(url.slice(0, 120));
          return route.abort();
        });
        await tab.goto("file://" + file);
        await tab.waitForTimeout(250);
        const state = await tab.evaluate(marker => ({
          markerFound: document.body.innerText.toLowerCase().includes(marker.toLowerCase()),
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          bodyBackground: getComputedStyle(document.body).backgroundColor
        }), page.marker);
        const file_name = page.name + "@" + width + "-" + scheme + ".png";
        await tab.screenshot({ path: path.join(out, file_name), fullPage: true });
        shots.push({
          page: page.name,
          width,
          scheme,
          file: file_name,
          marker: page.marker,
          markerFound: state.markerFound,
          overflow: state.scrollWidth > state.innerWidth + 1,
          scrollWidth: state.scrollWidth,
          innerWidth: state.innerWidth,
          bodyBackground: state.bodyBackground,
          pageErrors: errors,
          externalRequests: external
        });
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}

const manifest = {
  source,
  capturedAt: new Date().toISOString(),
  shots,
  problems,
  summary: {
    shots: shots.length,
    pages: pages.length,
    markerMissing: shots.filter(s => !s.markerFound).map(s => s.page + "@" + s.width),
    overflow: shots.filter(s => s.overflow).map(s => s.page + "@" + s.width),
    pageErrors: shots.filter(s => s.pageErrors.length).map(s => s.page + "@" + s.width + " " + s.pageErrors.join(" | ")),
    externalRequests: shots.reduce((total, shot) => total + shot.externalRequests.length, 0)
  }
};
fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 1));
console.log(JSON.stringify(manifest.summary, null, 1));
