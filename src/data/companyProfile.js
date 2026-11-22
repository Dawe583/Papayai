/* D107 - sprava firemnich udaju a fakturacniho profilu v localStorage.
   Uklada se pod klicem papayai-company-profile-v1 a emituje udalost
   papayai-company-profile-change. Komentare cesky bez diakritiky, pouze ASCII. */

import { normalizeIban, validateIban } from "./qr.js";
import { scopedStorage } from "./storageScope.js";

export const COMPANY_PROFILE_KEY = "papayai-company-profile-v1";
export const COMPANY_PROFILE_EVENT = "papayai-company-profile-change";

export const DEFAULT_COMPANY_PROFILE = Object.freeze({
  companyName: "",
  ownerName: "",
  ico: "",
  dic: "",
  iban: "",
  address: "",
  email: "",
  vatPayer: false,
  defaultRateCzk: null,
  invoicePrefix: "",
});

function cleanText(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function normalizeRate(value) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(String(value).trim());
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

function resolveStorage(explicitStorage) {
  if (explicitStorage) return explicitStorage;
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null;
  }
}

function resolveAccountStorage(explicitStorage, userId) {
  return scopedStorage(resolveStorage(explicitStorage), userId);
}

function resolveEventTarget(explicitTarget) {
  if (explicitTarget) return explicitTarget;
  try {
    return typeof window !== "undefined" ? window : null;
  } catch {
    return null;
  }
}

function emitProfileChange(profile, eventTarget) {
  const target = resolveEventTarget(eventTarget);
  if (!target || typeof target.dispatchEvent !== "function") return;
  try {
    const evt =
      typeof CustomEvent === "function"
        ? new CustomEvent(COMPANY_PROFILE_EVENT, { detail: profile })
        : { type: COMPANY_PROFILE_EVENT, detail: profile };
    target.dispatchEvent(evt);
  } catch {
    try {
      target.dispatchEvent({ type: COMPANY_PROFILE_EVENT, detail: profile });
    } catch {
      /* prostredi bez Event konstruktoru */
    }
  }
}

/* Normalizace vstupniho objektu na bezpecny tvar profilu firmy. */
export function normalizeCompanyProfile(input) {
  const src = input && typeof input === "object" ? input : {};
  const dicClean = cleanText(src.dic).replace(/\s+/g, "").toUpperCase();
  const ibanClean = normalizeIban(src.iban);
  return {
    companyName: cleanText(src.companyName),
    ownerName: cleanText(src.ownerName),
    ico: cleanText(src.ico).replace(/\s+/g, ""),
    dic: dicClean,
    iban: ibanClean,
    address: cleanText(src.address),
    email: cleanText(src.email),
    vatPayer: Boolean(src.vatPayer),
    defaultRateCzk: normalizeRate(src.defaultRateCzk),
    invoicePrefix: cleanText(src.invoicePrefix),
  };
}

/* Validace volitelnych poli profilu. Prazdna pole jsou v poradku,
   vyplnena pole musi mit platny format. */
export function validateCompanyProfile(input) {
  const src = input && typeof input === "object" ? input : {};
  const errors = {};

  const ibanRaw = cleanText(src.iban);
  if (ibanRaw !== "" && !validateIban(ibanRaw)) {
    errors.iban = "Enter a valid IBAN (e.g. CZ6508000000192000145399).";
  }

  const emailRaw = cleanText(src.email);
  if (emailRaw !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
    errors.email = "Enter a valid email address.";
  }

  const rateRaw = src.defaultRateCzk;
  if (rateRaw !== null && rateRaw !== undefined && String(rateRaw).trim() !== "") {
    const n = Number(String(rateRaw).trim());
    if (!Number.isFinite(n) || n < 0) {
      errors.defaultRateCzk = "Default hourly rate must be 0 or greater.";
    }
  }

  return errors;
}

export function hasCompanyProfileData(profile) {
  const p = normalizeCompanyProfile(profile);
  return Boolean(
    p.companyName ||
      p.ownerName ||
      p.ico ||
      p.dic ||
      p.iban ||
      p.address ||
      p.email ||
      p.vatPayer ||
      p.defaultRateCzk !== null ||
      p.invoicePrefix
  );
}

/* Cteni profilu firmy z localStorage. Nikdy nevyhazuje vyjimku. */
export function readCompanyProfile(explicitStorage, userId) {
  const storage = resolveAccountStorage(explicitStorage, userId);
  if (!storage || typeof storage.getItem !== "function") {
    return { ...DEFAULT_COMPANY_PROFILE };
  }
  try {
    const raw = storage.getItem(COMPANY_PROFILE_KEY);
    if (!raw) return { ...DEFAULT_COMPANY_PROFILE };
    const parsed = JSON.parse(raw);
    return normalizeCompanyProfile(parsed);
  } catch {
    return { ...DEFAULT_COMPANY_PROFILE };
  }
}

/* Zapis profilu firmy do localStorage + vyvolani udalosti zmeny. */
export function writeCompanyProfile(patchOrNext, explicitStorage, explicitTarget, userId) {
  const storage = resolveAccountStorage(explicitStorage, userId);
  const current = readCompanyProfile(explicitStorage, userId);
  const next = normalizeCompanyProfile({
    ...current,
    ...(patchOrNext && typeof patchOrNext === "object" ? patchOrNext : {}),
  });
  if (storage && typeof storage.setItem === "function") {
    try {
      storage.setItem(COMPANY_PROFILE_KEY, JSON.stringify(next));
    } catch {
      /* soukromy rezim - zustane jen v pameti */
    }
  }
  emitProfileChange(next, explicitTarget);
  return next;
}

/* Vymazani profilu firmy z localStorage. */
export function resetCompanyProfile(explicitStorage, explicitTarget, userId) {
  const storage = resolveAccountStorage(explicitStorage, userId);
  if (storage && typeof storage.removeItem === "function") {
    try {
      storage.removeItem(COMPANY_PROFILE_KEY);
    } catch {
      /* soukromy rezim */
    }
  }
  const fresh = { ...DEFAULT_COMPANY_PROFILE };
  emitProfileChange(fresh, explicitTarget);
  return fresh;
}
