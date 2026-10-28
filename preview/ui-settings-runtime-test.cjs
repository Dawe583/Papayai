"use strict";

/* MODEL NASTAVENÍ A ZÁLOHY BEZ PROHLÍŽEČE. ui-shell-test měří obrazovku
   v plášti, ui-settings-workspace-test jednu plochu s hotovým modelem;
   chyběl důkaz, že model sám čte a zapisuje správná pole. Tady je
   falešná datová vrstva s týmž tvarem, jaký má preview/data.js, takže
   test padá na chybě v mapování, ne na chybě v MUI. */

const assert = require("node:assert/strict");
const test = require("node:test");

const root = require("node:path").resolve(__dirname, "..");

function fakeEtalon(overrides = {}) {
  const db = {
    zalozeno: "2026-01-05",
    nastaveni: {
      zustatek: 0,
      zustatekKdy: "",
      osobniOdber: 0,
      danovyRezim: "pausalni",
      pausalniDan: 9984,
      rezerva: 0,
      limitDPH: 2000000,
      cenik: { Web: 60000, Audit: 12000 },
      lide: [{ id: "owner", jm: "Owner", gh: "" }],
      sloty: ["prehled", "zakazky"],
      vypnutaPravidla: [],
      zvuk: false,
      haptika: true,
      zamek: true,
      mikrofon: false,
      uvidel: false,
      skin: "auto"
    },
    zakazky: [{ id: "j1", nazev: "Job", ceny: [], historie: [] }],
    platby: [{ id: "p1", vystaveno: "2026-02-01" }],
    klienti: [{ id: "c1" }],
    nabidky: [],
    zapisy: [],
    sliby: [],
    ukoly: [],
    checklisty: [],
    naklady: [],
    predplatne: [],
    objednavky: [],
    cesty: [],
    kontakty: [],
    smlouvy: [],
    majetek: [],
    rozhodnuti: []
  };

  const data = {
    db,
    MODULY: [{ jm: "Overview", kam: "prehled" }, { jm: "Jobs", kam: "zakazky" }, { jm: "Cash", kam: "kasa" }],
    cislo: value => String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ","),
    kusy: (count, one) => count + " " + one + (count === 1 ? "" : "s"),
    den: date => new Date(date).toISOString().slice(0, 10),
    dnes: () => new Date(2026, 9, 10, 12),
    datum: value => {
      const day = new Date(value + "T12:00:00");
      return day.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    },
    zbyva: value => (value === "2026-10-10" ? "today" : "earlier"),
    odtok: () => ({ provoz: 1000, odber: 35000, dan: 9984, celkem: 45984 }),
    vyhled: () => ({ maZustatek: false, runwayTydnu: null, doKdy: null }),
    lide: () => db.nastaveni.lide,
    ja: () => "owner",
    clovek: id => db.nastaveni.lide.find(person => person.id === id) || null,
    jmenoCloveka: id => (db.nastaveni.lide.find(person => person.id === id) || {}).jm || "",
    nastavGh: (id, name) => {
      const person = db.nastaveni.lide.find(entry => entry.id === id);
      if (!person) return null;
      person.gh = name;
      return person;
    },
    nastav: (key, value) => { db.nastaveni[key] = value; },
    zmen: mutator => { mutator(db); return true; },
    export: () => JSON.stringify(db),
    import: text => {
      const parsed = JSON.parse(text);
      if (!parsed || !parsed.zakazky) throw new Error("these are not Papayai data");
      data.db = parsed;
      return true;
    },
    vycisti: () => { db.zakazky = []; db.platby = []; db.klienti = []; },
    ...overrides.data
  };

  return {
    data,
    ucet: {
      mam: () => true,
      kdo: () => ({ mail: "owner@example.test", uid: "owner", kdy: "" })
    },
    sklad: { zaloha: () => overrides.zaloha ?? null }
  };
}

test("settings model maps stored fields, price list, rules, and the backup cap", async () => {
  const { vytvorSettingsRuntime } = await import("./ui/settings-runtime.mjs");
  const Etalon = fakeEtalon();
  const runtime = vytvorSettingsRuntime(Etalon, {});
  Etalon.data.db.nastaveni.zustatek = 180000;
  Etalon.data.db.nastaveni.zustatekKdy = "2026-10-10";
  Etalon.data.db.nastaveni.vypnutaPravidla = ["TICHO"];

  const model = runtime.cti();
  assert.equal(model.settings.finance.balance.value, 180000);
  assert.equal(model.settings.finance.balance.note, "Entered today.");
  assert.equal(model.settings.finance.priceList.find(item => item.type === "Web").value, 60000);
  assert.equal(model.settings.finance.burnRows.find(row => row.label === "Total").valueText, "45,984 CZK");
  assert.equal(model.settings.rules.find(rule => rule.key === "TICHO").enabled, false);
  assert.equal(model.settings.rules.find(rule => rule.key === "R5").enabled, true);
  assert.equal(model.settings.people[0].githubName, "");
  assert.equal(model.settings.dock.length, 4, "the dock always has four slots");
  assert.match(model.backup.sizeText, / of 5 MB$/, "the backup size carries the legacy five megabyte cap");
  assert.ok(model.backup.sizePercent >= 0 && model.backup.sizePercent <= 100);
  assert.equal(model.backup.collections.length, 6, "one page of the collection table holds six rows");
  assert.equal(model.backup.pageCount, 3, "sixteen collections over six rows per page");
});

test("settings actions write through the data owner and refuse what it cannot store", async () => {
  const { vytvorSettingsRuntime } = await import("./ui/settings-runtime.mjs");
  const Etalon = fakeEtalon();
  const runtime = vytvorSettingsRuntime(Etalon, {});
  const n = Etalon.data.db.nastaveni;

  assert.equal(runtime.ulozNastaveni("zustatek", "180000"), true);
  assert.equal(n.zustatek, 180000);
  assert.equal(n.zustatekKdy, "2026-10-10", "a stored balance carries today's date");

  assert.equal(runtime.ulozNastaveni("cenik:Agent", "80000"), true);
  assert.deepEqual(n.cenik, { Web: 60000, Audit: 12000, Agent: 80000 }, "the price list is extended, not replaced");

  assert.equal(runtime.ulozNastaveni("gh:owner", "octocat"), true);
  assert.equal(n.lide[0].gh, "octocat");

  assert.equal(runtime.nastavPravidlo("ZALOHA", false), true);
  assert.deepEqual(n.vypnutaPravidla, ["ZALOHA"]);

  assert.equal(runtime.zacniUvod({ balance: "180000", personalDraw: "", name: "Owner" }), true);
  assert.equal(n.uvidel, true, "starting the device closes the first run flag");
  assert.equal(n.osobniOdber, 0, "an empty draw stays empty instead of inventing a number");

  assert.equal(runtime.ulozNastaveni("rezerva", "500"), false, "a reserve above ninety percent is refused");
  assert.equal(n.rezerva, 0, "a refused value must not reach the data");
  assert.equal(runtime.ulozNastaveni("zustatek", "abc"), false);
  assert.equal(runtime.ulozNastaveni("neznamy:klic", "1"), false);
  assert.equal(runtime.nastavPrepinac("skin", "modra"), false);
});

test("restore outcomes are visible instead of failing silently", async () => {
  const { vytvorSettingsRuntime } = await import("./ui/settings-runtime.mjs");
  const Etalon = fakeEtalon();
  const runtime = vytvorSettingsRuntime(Etalon, {});

  assert.equal(runtime.obnovZalohu("not json"), false);
  assert.equal(runtime.cti().backup.statusText, "That file is not from Papayai, so nothing was loaded.",
    "a rejected backup file must say so in the status line");

  assert.equal(runtime.obnovZalohu(JSON.stringify(Etalon.data.db)), true);
  assert.match(runtime.cti().backup.statusText, /^Loaded 1 job\.$/);

  assert.equal(runtime.obnovZalohuSession(), false);
  assert.equal(runtime.cti().backup.statusText, "This tab holds no copy from before the download.");

  assert.equal(runtime.vymazVse(), true);
  assert.equal(runtime.cti().backup.statusText, "The device is empty.");
});
