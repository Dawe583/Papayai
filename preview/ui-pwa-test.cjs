"use strict";

const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const vm = require("node:vm");
const { after, before, test } = require("node:test");
const { chromium } = require("playwright");

const root = path.resolve(__dirname, "..");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "papayai-vision-pwa-"));
const output = path.join(temp, "out");
let browser;

before(async () => {
  const result = spawnSync("python3", ["preview/build.py"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, PAPAYAI_OUT: output, PAPAYAI_UI: "vision" },
    maxBuffer: 10 * 1024 * 1024
  });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  browser = await chromium.launch({ headless: true });
});

after(async () => {
  if (browser) await browser.close();
  fs.rmSync(temp, { recursive: true, force: true });
});

function findMissingPwaFiles() {
  const problems = [];
  for (const name of ["index.html", "manifest.webmanifest", "sw.js"]) {
    if (!fs.existsSync(path.join(output, name))) problems.push(`missing ${name}`);
  }

  const manifestPath = path.join(output, "manifest.webmanifest");
  if (!fs.existsSync(manifestPath)) return problems;

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (error) {
    problems.push(`invalid manifest.webmanifest: ${error.message}`);
    return problems;
  }

  const icons = [
    ...(Array.isArray(manifest.icons) ? manifest.icons : []),
    ...(Array.isArray(manifest.shortcuts) ? manifest.shortcuts.flatMap(shortcut => shortcut.icons || []) : [])
  ];
  if (icons.length === 0) problems.push("manifest declares no icons");

  for (const icon of icons) {
    if (typeof icon.src !== "string" || icon.src.length === 0) {
      problems.push("manifest declares an icon without a source");
      continue;
    }
    try {
      const url = new URL(icon.src, "http://localhost/");
      if (url.origin !== "http://localhost") {
        problems.push(`non-local icon ${icon.src}`);
        continue;
      }
      const file = path.resolve(output, `.${decodeURIComponent(url.pathname)}`);
      if (!file.startsWith(`${path.resolve(output)}${path.sep}`) || !fs.existsSync(file)) {
        problems.push(`missing local icon ${icon.src}`);
      }
    } catch (error) {
      problems.push(`invalid icon source ${icon.src}: ${error.message}`);
    }
  }
  return problems;
}

test("isolated Vision build emits its manifest, worker, and declared local icons", () => {
  assert.deepEqual(findMissingPwaFiles(), [], "Vision build is missing PWA output files");
});

test("manifest keeps Papayai identity, five icons, and the four launch shortcuts", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(output, "manifest.webmanifest"), "utf8"));
  assert.deepEqual(
    {
      name: manifest.name,
      shortName: manifest.short_name,
      id: manifest.id,
      startUrl: manifest.start_url,
      scope: manifest.scope,
      display: manifest.display
    },
    { name: "Papayai", shortName: "Papayai", id: "/", startUrl: "/", scope: "/", display: "standalone" }
  );
  assert.deepEqual(manifest.icons.map(icon => icon.src), [
    "/icons/favicon-32.png",
    "/icons/icon-180.png",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
    "/icons/icon-maskable.png"
  ]);
  assert.deepEqual(manifest.shortcuts.map(({ name, url }) => ({ name, url })), [
    { name: "Capture", url: "/#zapis" },
    { name: "Jobs", url: "/#zakazky" },
    { name: "Cash", url: "/#kasa" },
    { name: "Runway", url: "/#vyhled" }
  ]);
});

test("manifest shortcut hashes open their declared Vision destinations", async () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(output, "manifest.webmanifest"), "utf8"));
  const shortcutIds = manifest.shortcuts.map(shortcut => new URL(shortcut.url, "http://localhost").hash.slice(1));
  assert.deepEqual(shortcutIds, ["zapis", "zakazky", "kasa", "vyhled"]);

  const page = await browser.newPage();
  try {
    const appFileUrl = pathToFileURL(path.join(output, "index.html")).href;
    for (const routeId of shortcutIds) {
      await page.goto(`${appFileUrl}#${routeId}`);
      await page.locator('[data-ui="vision-ready"]').waitFor();
      await page.locator(`section[data-route-id="${routeId}"][data-route-status]`).waitFor();
      assert.equal(
        await page.locator("section[data-route-id][data-route-status]").getAttribute("data-route-id"),
        routeId,
        `manifest shortcut #${routeId} must open its destination`
      );
    }
  } finally {
    await page.close();
  }
});

test("built worker cache version matches the built app hash", () => {
  const app = fs.readFileSync(path.join(output, "index.html"));
  const worker = fs.readFileSync(path.join(output, "sw.js"), "utf8");
  const cacheName = worker.match(/const KES = '([^']+)';/);
  assert.ok(cacheName, "built worker must declare its cache name");
  const appHash = createHash("sha256").update(app).digest("hex").slice(0, 12);
  assert.equal(cacheName[1], `papayai-${appHash}`);
});

async function serveOutput() {
  const requests = [];
  const types = {
    ".html": "text/html; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml"
  };
  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
    requests.push(pathname);
    const relative = pathname === "/" ? "index.html" : pathname.slice(1);
    const file = path.resolve(output, relative);
    if (!file.startsWith(`${path.resolve(output)}${path.sep}`)) {
      response.writeHead(403).end();
      return;
    }
    fs.readFile(file, (error, content) => {
      if (error) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
      response.end(content);
    });
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, resolve);
  });
  return { server, requests, url: `http://localhost:${server.address().port}/` };
}

async function closeServer(server) {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}

test("Vision page registers /sw.js when served from localhost", async () => {
  const { server, requests, url } = await serveOutput();
  const context = await browser.newContext({ serviceWorkers: "allow" });
  try {
    const page = await context.newPage();
    const origin = new URL(url).origin;
    await page.route("**/*", route => {
      const requestUrl = new URL(route.request().url());
      return requestUrl.origin === origin ? route.continue() : route.abort();
    });
    await page.goto(url, { waitUntil: "load" });
    await page.locator('[data-ui="vision-ready"]').waitFor();
    const registration = await page.evaluate(async () => {
      if (!("serviceWorker" in navigator)) return null;
      const item = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise(resolve => setTimeout(() => resolve(null), 5000))
      ]);
      if (!item) return null;
      const worker = item.active || item.waiting || item.installing;
      return worker ? { scope: item.scope, scriptURL: worker.scriptURL } : null;
    });
    assert.ok(
      registration &&
      registration.scope === `${origin}/` &&
      new URL(registration.scriptURL).pathname === "/sw.js" &&
      requests.includes("/sw.js"),
      `expected localhost registration for /sw.js; got ${JSON.stringify({ registration, requests })}`
    );
  } finally {
    await context.close();
    await closeServer(server);
  }
});

test("Vision page starts from file: without requiring service-worker registration", async () => {
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.route("**/*", route => {
      const requestUrl = new URL(route.request().url());
      return requestUrl.protocol === "file:" ? route.continue() : route.abort();
    });
    await page.goto(pathToFileURL(path.join(output, "index.html")).href, { waitUntil: "load" });
    await page.locator('[data-ui="vision-ready"]').waitFor();
    const pwa = await page.evaluate(() => ({
      available: window.PapayaiPWA?.isUpdateAvailable(),
      applied: window.PapayaiPWA?.applyUpdate()
    }));
    assert.deepEqual(pwa, { available: false, applied: false });
    assert.deepEqual(pageErrors, [], "file: startup must not fail because service-worker registration is unavailable");
  } finally {
    await context.close();
  }
});


function createWorkerHarness({ fetchImpl, cachedShell, cacheNames = [] } = {}) {
  const handlers = {};
  const calls = { opened: [], precache: [], matched: [], put: [], deleted: [], skipWaiting: 0, claims: 0, fetched: 0 };
  const cache = {
    addAll: async paths => calls.precache.push(Array.from(paths)),
    put: async request => calls.put.push(typeof request === "string" ? request : request.url)
  };
  const caches = {
    open: async name => {
      calls.opened.push(name);
      return cache;
    },
    match: async request => {
      const key = typeof request === "string" ? request : request.url;
      calls.matched.push(key);
      return key === "/" ? cachedShell : null;
    },
    keys: async () => Array.from(cacheNames),
    delete: async name => {
      calls.deleted.push(name);
      return true;
    }
  };
  const self = {
    addEventListener: (name, handler) => { handlers[name] = handler; },
    skipWaiting: async () => { calls.skipWaiting += 1; },
    clients: { claim: async () => { calls.claims += 1; } }
  };
  const context = {
    self,
    caches,
    URL,
    location: { origin: "https://papayai.test" },
    fetch: async request => {
      calls.fetched += 1;
      if (fetchImpl) return fetchImpl(request);
      return { ok: true, type: "basic", clone() { return this; } };
    }
  };
  vm.runInNewContext(fs.readFileSync(path.join(root, "preview/sw.js"), "utf8"), context);
  return { handlers, calls };
}

test("worker precaches the app shell without activating an update immediately", async () => {
  const worker = createWorkerHarness();
  let installation;
  worker.handlers.install({ waitUntil: promise => { installation = promise; } });
  await installation;
  assert.deepEqual(worker.calls.precache, [[
    "/",
    "/manifest.webmanifest",
    "/icons/favicon-32.png",
    "/icons/icon-180.png",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
    "/icons/icon-maskable.png"
  ]]);
  assert.equal(worker.calls.skipWaiting, 0, "install must not skip a previous worker that may have active UI edits");
});

test("only the explicit SKIP_WAITING message activates a waiting worker", async () => {
  const worker = createWorkerHarness();
  assert.equal(typeof worker.handlers.message, "function", "worker must handle the explicit activation message");
  if (typeof worker.handlers.message !== "function") return;

  worker.handlers.message({ data: "OTHER_MESSAGE", waitUntil() {} });
  assert.equal(worker.calls.skipWaiting, 0);
  let activation;
  worker.handlers.message({ data: "SKIP_WAITING", waitUntil: promise => { activation = promise; } });
  await activation;
  assert.equal(worker.calls.skipWaiting, 1);
});

test("activation deletes only stale Papayai caches and claims clients", async () => {
  const source = fs.readFileSync(path.join(root, "preview/sw.js"), "utf8");
  const currentCache = source.match(/const KES = '([^']+)';/);
  assert.ok(currentCache, "the source worker must declare its current cache name");
  const worker = createWorkerHarness({
    cacheNames: ["papayai-old", "etalon-old", currentCache[1], "unrelated-cache"]
  });
  let activation;
  worker.handlers.activate({ waitUntil: promise => { activation = promise; } });
  await activation;
  assert.deepEqual(worker.calls.deleted, ["papayai-old", "etalon-old"]);
  assert.equal(worker.calls.claims, 1);
});

test("offline navigation still falls back to the cached app shell", async () => {
  const cachedShell = { source: "cached root" };
  const worker = createWorkerHarness({
    cachedShell,
    fetchImpl: async () => { throw new Error("offline"); }
  });
  const request = {
    method: "GET",
    url: "https://papayai.test/jobs",
    mode: "navigate",
    headers: { get: () => "text/html" }
  };
  let response;
  worker.handlers.fetch({ request, respondWith: promise => { response = promise; } });
  assert.equal(await response, cachedShell);
  assert.deepEqual(worker.calls.matched, [request.url, "/"]);
});

test("feeds and cross-origin data requests bypass Cache Storage", () => {
  const worker = createWorkerHarness();
  const urls = [
    "https://papayai.test/tym.json",
    "https://papayai.test/seo.json",
    "https://papayai.test/seo-public.json",
    "https://papayai.test/nested/seo-public.json",
    "https://project.supabase.co/rest/v1/jobs",
    "https://feed.example.test/data.json"
  ];
  let intercepted = 0;
  for (const url of urls) {
    worker.handlers.fetch({
      request: {
        method: "GET",
        url,
        mode: "cors",
        headers: { get: () => "application/json" }
      },
      respondWith: () => { intercepted += 1; }
    });
  }
  assert.equal(intercepted, 0);
  assert.deepEqual(worker.calls.opened, []);
  assert.deepEqual(worker.calls.put, []);
  assert.equal(worker.calls.fetched, 0);
});

async function openVisionApp({ controlled = true, waiting = true } = {}) {
  const hosted = await serveOutput();
  let context;
  try {
    context = await browser.newContext({ serviceWorkers: "allow" });
    const page = await context.newPage();
    const origin = new URL(hosted.url).origin;
    await page.addInitScript(({ controlled, waiting }) => {
      const waitingWorker = new EventTarget();
      waitingWorker.state = "installed";
      waitingWorker.scriptURL = `${location.origin}/sw.js`;
      waitingWorker.messages = [];
      waitingWorker.postMessage = message => waitingWorker.messages.push(message);

      const installingWorker = new EventTarget();
      installingWorker.state = "installing";
      installingWorker.scriptURL = `${location.origin}/sw.js`;

      const registration = new EventTarget();
      registration.waiting = waiting ? waitingWorker : null;
      registration.active = { state: "activated", scriptURL: `${location.origin}/sw.js` };
      registration.installing = null;

      const serviceWorker = new EventTarget();
      serviceWorker.controller = controlled ? registration.active : null;
      serviceWorker.register = async script => {
        window.__papayaiPwaTest.registeredPath = script;
        return registration;
      };

      window.__papayaiPwaTest = { registration, serviceWorker, waitingWorker, installingWorker };
      Object.defineProperty(navigator, "serviceWorker", {
        configurable: true,
        value: serviceWorker
      });
      const remember = name => {
        const key = "__papayaiPwaEvents";
        const events = JSON.parse(sessionStorage.getItem(key) || "[]");
        events.push(name);
        sessionStorage.setItem(key, JSON.stringify(events));
      };
      window.addEventListener("papayai:pwa-update-available", () => remember("available"));
      window.addEventListener("papayai:pwa-updated", () => remember("updated"));
      window.addEventListener("papayai:pwa-update-activated", () => remember("activated"));
    }, { controlled, waiting });
    await page.route("**/*", route => {
      const requestUrl = new URL(route.request().url());
      return requestUrl.origin === origin ? route.continue() : route.abort();
    });
    await page.goto(hosted.url, { waitUntil: "load" });
    await page.locator('[data-ui="vision-ready"]').waitFor();
    await page.waitForFunction(() => window.__papayaiPwaTest?.registeredPath === "/sw.js", undefined, { timeout: 5000 });
    return {
      ...hosted,
      context,
      page,
      async close() {
        await context.close();
        await closeServer(hosted.server);
      }
    };
  } catch (error) {
    if (context) await context.close();
    await closeServer(hosted.server);
    throw error;
  }
}

test("a waiting update is visible to late consumers and only reloads after requested activation", async () => {
  const app = await openVisionApp({ controlled: true, waiting: true });
  try {
    const initial = await app.page.evaluate(() => ({
      available: window.PapayaiPWA?.isUpdateAvailable(),
      events: JSON.parse(sessionStorage.getItem("__papayaiPwaEvents") || "[]"),
      messages: window.__papayaiPwaTest.waitingWorker.messages.slice()
    }));
    assert.equal(initial.available, true);
    assert.ok(initial.events.includes("available"));
    assert.deepEqual(initial.messages, []);
    assert.equal(app.requests.filter(path => path === "/").length, 1, "a waiting update must not reload automatically");

    const applied = await app.page.evaluate(() => window.PapayaiPWA.applyUpdate());
    assert.equal(applied, true);
    assert.deepEqual(
      await app.page.evaluate(() => window.__papayaiPwaTest.waitingWorker.messages.slice()),
      ["SKIP_WAITING"]
    );
    assert.equal(app.requests.filter(path => path === "/").length, 1, "requesting activation alone must not reload the page");

    const navigation = app.page.waitForEvent("framenavigated", { timeout: 5000 });
    const activation = app.page.evaluate(() => {
      const test = window.__papayaiPwaTest;
      test.registration.waiting = null;
      test.registration.active = test.waitingWorker;
      test.serviceWorker.controller = test.waitingWorker;
      test.serviceWorker.dispatchEvent(new Event("controllerchange"));
    }).catch(() => null);
    await Promise.all([navigation, activation]);
    const events = await app.page.evaluate(() => JSON.parse(sessionStorage.getItem("__papayaiPwaEvents") || "[]"));
    assert.ok(events.includes("updated"));
    assert.equal(app.requests.filter(path => path === "/").length, 2, "a controlled page reloads after requested activation");
  } finally {
    await app.close();
  }
});

test("an installing update becomes available and the stable API reports no waiting worker", async () => {
  const app = await openVisionApp({ controlled: false, waiting: false });
  try {
    await app.page.evaluate(() => {
      const test = window.__papayaiPwaTest;
      test.registration.installing = test.installingWorker;
      test.registration.dispatchEvent(new Event("updatefound"));
      test.registration.waiting = test.waitingWorker;
      test.installingWorker.state = "installed";
      test.installingWorker.dispatchEvent(new Event("statechange"));
    });
    await app.page.waitForFunction(() => window.PapayaiPWA?.isUpdateAvailable() === true, undefined, { timeout: 5000 });
    const state = await app.page.evaluate(() => ({
      available: window.PapayaiPWA.isUpdateAvailable(),
      events: JSON.parse(sessionStorage.getItem("__papayaiPwaEvents") || "[]")
    }));
    assert.equal(state.available, true);
    assert.ok(state.events.includes("available"));

    await app.page.evaluate(() => {
      const test = window.__papayaiPwaTest;
      test.registration.waiting = null;
      test.registration.installing = null;
    });
    const unavailable = await app.page.evaluate(() => ({
      available: window.PapayaiPWA.isUpdateAvailable(),
      applied: window.PapayaiPWA.applyUpdate(),
      messages: window.__papayaiPwaTest.waitingWorker.messages.slice()
    }));
    assert.deepEqual(unavailable, { available: false, applied: false, messages: [] });
  } finally {
    await app.close();
  }
});

test("requested activation notifies an uncontrolled page without reloading it", async () => {
  const app = await openVisionApp({ controlled: false, waiting: true });
  try {
    assert.equal(await app.page.evaluate(() => window.PapayaiPWA.applyUpdate()), true);
    const unexpectedNavigation = app.page.waitForEvent("framenavigated", { timeout: 300 })
      .then(() => true, () => false);
    await app.page.evaluate(() => {
      const test = window.__papayaiPwaTest;
      test.registration.waiting = null;
      test.registration.active = test.waitingWorker;
      test.serviceWorker.controller = test.waitingWorker;
      test.serviceWorker.dispatchEvent(new Event("controllerchange"));
    });
    assert.equal(await unexpectedNavigation, false, "an uncontrolled page must not reload");
    const events = await app.page.evaluate(() => JSON.parse(sessionStorage.getItem("__papayaiPwaEvents") || "[]"));
    assert.ok(events.includes("updated"));
    assert.equal(app.requests.filter(path => path === "/").length, 1);
  } finally {
    await app.close();
  }
});

test("an update activated by another tab asks before this page reloads", async () => {
  const app = await openVisionApp({ controlled: true, waiting: true });
  try {
    await app.page.getByRole("button", { name: "Update now", exact: true }).waitFor({ timeout: 5000 });
    await app.page.evaluate(() => {
      const test = window.__papayaiPwaTest;
      test.registration.waiting = null;
      test.registration.active = test.waitingWorker;
      test.serviceWorker.controller = test.waitingWorker;
      test.serviceWorker.dispatchEvent(new Event("controllerchange"));
    });

    await app.page.getByRole("button", { name: "Reload to update", exact: true }).waitFor({ timeout: 5000 });
    assert.equal(await app.page.getByRole("button", { name: "Update now", exact: true }).count(), 0);
    assert.equal(app.requests.filter(path => path === "/").length, 1,
      "activation in another tab must not reload this page automatically");
    const events = await app.page.evaluate(() => JSON.parse(sessionStorage.getItem("__papayaiPwaEvents") || "[]"));
    assert.ok(events.includes("activated"), "the app must notify this tab about external activation");

    const navigation = app.page.waitForEvent("framenavigated", { timeout: 5000 });
    await app.page.getByRole("button", { name: "Reload to update", exact: true }).click();
    await navigation;
    assert.equal(app.requests.filter(path => path === "/").length, 2,
      "the explicit reload action must load the active version");
  } finally {
    await app.close();
  }
});
test("Vision shell exposes real offline and reconnect states", async () => {
  const app = await openVisionApp({ waiting: false });
  try {
    await app.context.setOffline(true);
    const offlineStatus = app.page.getByRole("status").filter({ hasText: "Offline" });
    await offlineStatus.waitFor();
    assert.match(await offlineStatus.innerText(), /Reconnect to restore live account sync\./,
      "the installed shell must distinguish offline access from live account sync");

    await app.context.setOffline(false);
    await offlineStatus.waitFor({ state: "detached" });
    assert.equal(await app.page.getByRole("status").filter({ hasText: "Back online" }).count(), 0,
      "reconnection must remove the interruption instead of leaving a stale warning");
  } finally {
    await app.close();
  }
});
test("Vision exposes the browser's install action only after installability is granted", async () => {
  const app = await openVisionApp({ waiting: false });
  try {
    const installButton = app.page.getByRole("button", { name: "Install Papayai", exact: true });
    assert.equal(await installButton.count(), 0, "no install action may be shown before the browser grants installability");
    const defaultPrevented = await app.page.evaluate(() => {
      window.__papayaiInstallPromptCalls = 0;
      const event = new Event("beforeinstallprompt", { cancelable: true });
      event.prompt = async () => { window.__papayaiInstallPromptCalls += 1; };
      event.userChoice = Promise.resolve({ outcome: "accepted" });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    });
    const install = app.page.getByRole("button", { name: "Install Papayai", exact: true });
    await install.waitFor();
    assert.equal(defaultPrevented, true, "Papayai must defer the browser prompt until the user asks to install");
    await install.dblclick();
    await install.waitFor({ state: "detached" });
    assert.equal(await app.page.evaluate(() => window.__papayaiInstallPromptCalls), 1,
      "the install control must invoke the browser's real install prompt exactly once");
  } finally {
    await app.close();
  }
});
