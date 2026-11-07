"use strict";

const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "..");

function jsxFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? jsxFiles(file) : entry.name.endsWith(".jsx") ? [file] : [];
  });
}

test("all dark Vision panels share the theme-aware VisionCard surface", () => {
  const files = jsxFiles(path.join(root, "preview/ui")).filter(file => !file.includes(`${path.sep}vendor${path.sep}`));
  const oldDarkGradient = /<VuiBox\b(?=[^>]*\bvariant="gradient")(?=[^>]*\bbgColor="dark")[^>]*>/;
  const directCards = files.flatMap(file => {
    const source = fs.readFileSync(file, "utf8");
    return oldDarkGradient.test(source) ? [path.relative(root, file)] : [];
  });
  assert.deepEqual(directCards, [], `Dark panels must use VisionCard rather than the legacy 310-degree gradient: ${directCards.join(", ")}`);

  const count = files.reduce((total, file) => total + (fs.readFileSync(file, "utf8").match(/<VisionCard\b/g) || []).length, 0);
  assert.equal(count, 20, "the sixteen migrated panels and four added theme-aware surfaces must use the single VisionCard component");
});

test("isolated static build includes the Vision UI React mount", t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "papayai-vision-build-"));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));

  const result = spawnSync("python3", ["preview/build.py"], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, PAPAYAI_OUT: path.join(temp, "out"), PAPAYAI_UI: "vision" }
  });
  assert.equal(result.status, 0, `${result.stdout}
${result.stderr}`);

  const app = fs.readFileSync(path.join(temp, "out", "index.html"), "utf8");
  assert.ok(app.includes('id="papayai-react-root"'), "Built HTML is missing the React mount root");
  assert.ok(app.includes("PapayaiVisionUI"), "Built HTML is missing the inline React bundle");
  assert.ok(app.includes("data:font/woff2;base64,"), "Built HTML is missing the embedded Vision UI font");
  assert.ok(!/@import\s+url\(\s*https?:/i.test(app), "Vision UI build must not load fonts remotely");
  assert.ok(!/<script\b[^>]*\bsrc=/i.test(app), "Vision UI build must not load scripts remotely");
  assert.ok(!/<(?:script|link|img|iframe)\b[^>]*(?:src|href)=["\']https?:\/\//i.test(app), "Vision UI build must not reference remote runtime assets");
  assert.ok(!/url\(\s*["\']?https?:\/\//i.test(app), "Vision UI CSS must not reference remote assets");
});

test("default build selects Vision UI", t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "papayai-default-build-"));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const env = { ...process.env, PAPAYAI_OUT: path.join(temp, "out") };
  delete env.PAPAYAI_UI;
  const result = spawnSync("python3", ["preview/build.py"], { cwd: root, encoding: "utf8", env });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  const app = fs.readFileSync(path.join(temp, "out", "index.html"), "utf8");
  assert.ok(app.includes('id="papayai-react-root"'), "Default build is missing the Vision React mount");
  assert.ok(app.includes("PapayaiVisionUI"), "Default build is missing the Vision application bundle");
});

test("PAPAYAI_UI=legacy builds the original interface", t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "papayai-legacy-build-"));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const env = { ...process.env, PAPAYAI_OUT: path.join(temp, "out"), PAPAYAI_UI: "legacy" };
  const result = spawnSync("python3", ["preview/build.py"], { cwd: root, encoding: "utf8", env });
  assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}`);
  const app = fs.readFileSync(path.join(temp, "out", "index.html"), "utf8");
  assert.ok(app.includes('data-view="prehled"'), "Legacy build lost the existing screen registry");
  assert.ok(!app.includes("papayai-react-root"), "Legacy mode unexpectedly selected the Vision UI");
});
