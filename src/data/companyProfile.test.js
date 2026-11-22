/* D107 - testy pro Company Profile & Billing Settings.
   Cista logika normalizace, validace a mockovaneho localStorage + eventu. */
import test from "node:test";
import assert from "node:assert/strict";
import { accountStorageKey } from "./storageScope.js";
import {
  COMPANY_PROFILE_EVENT,
  COMPANY_PROFILE_KEY,
  DEFAULT_COMPANY_PROFILE,
  hasCompanyProfileData,
  normalizeCompanyProfile,
  readCompanyProfile,
  resetCompanyProfile,
  validateCompanyProfile,
  writeCompanyProfile,
} from "./companyProfile.js";

function createMockStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, val) {
      map.set(key, String(val));
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

function createMockEventTarget() {
  const events = [];
  return {
    events,
    dispatchEvent(evt) {
      events.push(evt);
      return true;
    },
  };
}

test("normalizeCompanyProfile: normalizes fields, trims strings, cleans IBAN and rate", () => {
  const out = normalizeCompanyProfile({
    companyName: "  Studio Papayai s.r.o.  ",
    ownerName: " Jan Novak ",
    ico: " 12345678 ",
    dic: " cz12345678 ",
    iban: "cz65 0800 0000 1920 0014 5399",
    address: " Vinohradska 12, Praha ",
    email: " billing@papayai.dev ",
    vatPayer: 1,
    defaultRateCzk: "1850",
    invoicePrefix: " 2026- ",
  });

  assert.equal(out.companyName, "Studio Papayai s.r.o.");
  assert.equal(out.ownerName, "Jan Novak");
  assert.equal(out.ico, "12345678");
  assert.equal(out.dic, "CZ12345678");
  assert.equal(out.iban, "CZ6508000000192000145399");
  assert.equal(out.address, "Vinohradska 12, Praha");
  assert.equal(out.email, "billing@papayai.dev");
  assert.equal(out.vatPayer, true);
  assert.equal(out.defaultRateCzk, 1850);
  assert.equal(out.invoicePrefix, "2026-");
});

test("normalizeCompanyProfile: handles null/invalid inputs without fabricating data", () => {
  assert.deepEqual(normalizeCompanyProfile(null), DEFAULT_COMPANY_PROFILE);
  assert.deepEqual(normalizeCompanyProfile(undefined), DEFAULT_COMPANY_PROFILE);
  const badRate = normalizeCompanyProfile({ defaultRateCzk: -50, vatPayer: false });
  assert.equal(badRate.defaultRateCzk, null);
  assert.equal(badRate.vatPayer, false);
});

test("validateCompanyProfile: validates IBAN, email, and hourly rate when provided", () => {
  assert.deepEqual(validateCompanyProfile(DEFAULT_COMPANY_PROFILE), {});

  const invalid = validateCompanyProfile({
    iban: "CZ001234",
    email: "not-an-email",
    defaultRateCzk: "-10",
  });
  assert.ok(invalid.iban);
  assert.ok(invalid.email);
  assert.ok(invalid.defaultRateCzk);

  const valid = validateCompanyProfile({
    companyName: "Studio",
    iban: "CZ65 0800 0000 1920 0014 5399",
    email: "team@example.com",
    defaultRateCzk: 2000,
  });
  assert.deepEqual(valid, {});
});

test("readCompanyProfile & writeCompanyProfile: persists under account-scoped key and emits event", () => {
  const storage = createMockStorage();
  const target = createMockEventTarget();
  const userId = "profile-test";
  const storageKey = accountStorageKey(COMPANY_PROFILE_KEY, userId);

  assert.deepEqual(readCompanyProfile(storage, userId), DEFAULT_COMPANY_PROFILE);
  assert.equal(hasCompanyProfileData(DEFAULT_COMPANY_PROFILE), false);

  const saved = writeCompanyProfile(
    {
      companyName: "Papayai Lab",
      iban: "CZ65 0800 0000 1920 0014 5399",
      ico: "09876543",
      address: "Prague 2",
      vatPayer: true,
      defaultRateCzk: 2200,
      invoicePrefix: "INV-",
    },
    storage,
    target,
    userId
  );

  assert.equal(saved.companyName, "Papayai Lab");
  assert.equal(saved.iban, "CZ6508000000192000145399");
  assert.equal(hasCompanyProfileData(saved), true);

  const raw = JSON.parse(storage.getItem(storageKey));
  assert.equal(raw.companyName, "Papayai Lab");
  assert.equal(raw.ico, "09876543");
  assert.equal(target.events.length, 1);
  assert.equal(target.events[0].type, COMPANY_PROFILE_EVENT);

  const readBack = readCompanyProfile(storage, userId);
  assert.deepEqual(readBack, saved);

  const cleared = resetCompanyProfile(storage, target, userId);
  assert.deepEqual(cleared, DEFAULT_COMPANY_PROFILE);
  assert.equal(storage.getItem(storageKey), null);
  assert.equal(target.events.length, 2);
});

test("readCompanyProfile: corrupted JSON falls back safely to defaults", () => {
  const userId = "broken-profile";
  const storageKey = accountStorageKey(COMPANY_PROFILE_KEY, userId);
  const storage = createMockStorage({ [storageKey]: "{broken json" });
  assert.deepEqual(readCompanyProfile(storage, userId), DEFAULT_COMPANY_PROFILE);
});

test("company profile is isolated by account without adopting the legacy profile", () => {
  const legacy = { companyName: "Legacy", iban: "CZ6508000000192000145399" };
  const storage = createMockStorage({ [COMPANY_PROFILE_KEY]: JSON.stringify(legacy) });
  const target = createMockEventTarget();

  assert.deepEqual(readCompanyProfile(storage, "user-a"), DEFAULT_COMPANY_PROFILE);
  writeCompanyProfile({ companyName: "Account A" }, storage, target, "user-a");
  writeCompanyProfile({ companyName: "Account B" }, storage, target, "user-b");

  assert.equal(readCompanyProfile(storage, "user-a").companyName, "Account A");
  assert.equal(readCompanyProfile(storage, "user-b").companyName, "Account B");
  assert.equal(JSON.parse(storage.getItem(COMPANY_PROFILE_KEY)).companyName, "Legacy");

  resetCompanyProfile(storage, target, "user-a");
  assert.deepEqual(readCompanyProfile(storage, "user-a"), DEFAULT_COMPANY_PROFILE);
  assert.equal(readCompanyProfile(storage, "user-b").companyName, "Account B");
});
