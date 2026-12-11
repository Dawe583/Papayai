/* client.js konfiguracni logika: precedence zdroju, validace saveSupabaseConfig.
 *
 * PROC. saveSupabaseConfig je security boundary - odmitnuti service_role
 * klicu v browseru. Regression target: nekdo "zlepsi" validaci a propusti
 * secret key, nebo zmeni precedence a produkce prepne na spatny projekt.
 * Site se nedotykame - testujeme jen cistou config logiku.
 */
import { test, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { installDom } from "../testDomHarness.js";

installDom();
globalThis.localStorage = window.localStorage;

const CONFIG_KEY = "papayai-supabase-config";

let client;
before(async () => {
  client = await import("./client.js");
});

beforeEach(() => {
  window.localStorage.clear();
  // reset na default stav
  client.clearSupabaseConfig();
});

test("getSupabaseConfig: bez override padne na default projekt", () => {
  const cfg = client.getSupabaseConfig();
  assert.equal(cfg.source, "default");
  assert.equal(cfg.url, client.DEFAULT_SUPABASE_URL);
  assert.equal(cfg.projectRef, "joibquoxyefqvhfiywem");
});

test("saveSupabaseConfig: validni config se ulozi a prepne source na local", () => {
  const res = client.saveSupabaseConfig({
    url: "https://abcdefgh.supabase.co",
    anonKey: "sb_publishable_testkey123",
  });
  assert.equal(res.ok, true);
  assert.equal(res.config.source, "local");
  assert.equal(res.config.projectRef, "abcdefgh");
  // persistence: localStorage obsahuje zapis
  const stored = JSON.parse(window.localStorage.getItem(CONFIG_KEY) || "{}");
  assert.equal(stored.url, "https://abcdefgh.supabase.co");
});

test("saveSupabaseConfig: prazdne vstupy odmitne bez zapisu", () => {
  const res = client.saveSupabaseConfig({ url: "", anonKey: "" });
  assert.equal(res.ok, false);
  assert.match(res.error, /both/i);
  assert.equal(window.localStorage.getItem(CONFIG_KEY), null);
});

test("saveSupabaseConfig: neplatne URL odmitne", () => {
  const res = client.saveSupabaseConfig({ url: "not-a-url", anonKey: "key" });
  assert.equal(res.ok, false);
  assert.match(res.error, /not valid/i);
});

test("saveSupabaseConfig: javascript: scheme odmitne", () => {
  const res = client.saveSupabaseConfig({ url: "javascript:alert(1)", anonKey: "key" });
  assert.equal(res.ok, false);
});

test("saveSupabaseConfig: service_role key je vzdy odmitnut (security)", () => {
  const res = client.saveSupabaseConfig({
    url: "https://abcdefgh.supabase.co",
    anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.service_role.xxx",
  });
  assert.equal(res.ok, false);
  assert.match(res.error, /secret|service_role/i);
  assert.equal(window.localStorage.getItem(CONFIG_KEY), null);
});

test("saveSupabaseConfig: sb_secret_ key je odmitnut (security)", () => {
  const res = client.saveSupabaseConfig({
    url: "https://abcdefgh.supabase.co",
    anonKey: "sb_secret_abc123",
  });
  assert.equal(res.ok, false);
  assert.match(res.error, /secret|service_role/i);
});

test("saveSupabaseConfig: trailing slash se normalizuje", () => {
  const res = client.saveSupabaseConfig({
    url: "https://abcdefgh.supabase.co///",
    anonKey: "sb_publishable_k",
  });
  assert.equal(res.ok, true);
  assert.equal(res.config.url, "https://abcdefgh.supabase.co");
});

test("saveSupabaseConfig: whitespace ve vstupech se trimuje", () => {
  const res = client.saveSupabaseConfig({
    url: "  https://abcdefgh.supabase.co  ",
    anonKey: "  sb_publishable_k  ",
  });
  assert.equal(res.ok, true);
  assert.equal(res.config.anonKey, "sb_publishable_k");
});

test("clearSupabaseConfig: smaze override a vrati default", () => {
  client.saveSupabaseConfig({ url: "https://abcdefgh.supabase.co", anonKey: "sb_publishable_k" });
  assert.equal(client.getSupabaseConfig().source, "local");
  const cfg = client.clearSupabaseConfig();
  assert.equal(cfg.source, "default");
  assert.equal(window.localStorage.getItem(CONFIG_KEY), null);
});

test("getSupabaseConfig: korumpovany JSON v localStorage netvori override", () => {
  window.localStorage.setItem(CONFIG_KEY, "{corrupt json!!");
  const cfg = client.getSupabaseConfig();
  assert.equal(cfg.source, "default");
});

test("getSupabaseConfig: override bez anonKey se ignoruje", () => {
  window.localStorage.setItem(CONFIG_KEY, JSON.stringify({ url: "https://abcdefgh.supabase.co" }));
  const cfg = client.getSupabaseConfig();
  assert.equal(cfg.source, "default");
});

test("extractProjectRef pres config: subdomain prvni cast", () => {
  client.saveSupabaseConfig({ url: "https://xyz-123-test.supabase.co", anonKey: "sb_publishable_k" });
  assert.equal(client.getSupabaseConfig().projectRef, "xyz-123-test");
});

test("lazy client: currentUser bez evidence je fast-null, getSupabaseAsync zkonstruuje klienta", async () => {
  /* Perf audit docs/43: guest bez session nesmi zaplatit download supabase-js.
     Fast-path currentUser rezolvuje null bez lazy importu; getSupabaseAsync
     naopak klienta skutecne zkonstruuje (wiring dynamickeho importu). */
  const store = window.localStorage;
  store.clear();
  const user = await client.currentUser();
  assert.equal(user, null, "bez evidence session je null");

  const sb = await client.getSupabaseAsync();
  assert.ok(sb, "klient se zkonstruuje z default konfigurace");
  assert.equal(typeof sb.auth.signInWithPassword, "function", "auth API kompletni");
  assert.equal(typeof sb.from, "function", "postgrest API kompletni");
  assert.equal(typeof sb.rpc, "function", "rpc API kompletni");
});

test("lazy client: evidence session klice aktivuje auth subscription path", async () => {
  /* Boot gating: ulozeny sb-<ref>-auth-token = vracejici se uzivatel -
     subscription se attachne hned. Bez nej zustane pending. Test overi
     jen mechaniku unsubscriberu (vraci callable a nehaze). */
  const unsub = client.onAuthStateChange(() => {});
  assert.equal(typeof unsub, "function");
  unsub();
});
