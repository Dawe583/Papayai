/* D100 - Supabase client s vychozim zivym projektem Papayai a volitelnym
   lokalnim prekrytim konfigurace. Pouze verejny publishable klic, zadny secret. */
import { createClient } from "@supabase/supabase-js";

export const DEFAULT_SUPABASE_URL = "https://joibquoxyefqvhfiywem.supabase.co";
export const DEFAULT_SUPABASE_KEY = "sb_publishable_2SiG6ENpSljxxxaOmVj1Iw_y17deAtr";
export const SUPABASE_CONFIG_KEY = "papayai-supabase-config";

function bezpecnyStorage() {
  try {
    return typeof globalThis.localStorage !== "undefined" ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

function readLocalOverride() {
  const store = bezpecnyStorage();
  if (!store) return null;
  try {
    const raw = store.getItem(SUPABASE_CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const url = typeof parsed?.url === "string" ? parsed.url.trim() : "";
    const anonKey = typeof (parsed?.anonKey || parsed?.key) === "string"
      ? String(parsed.anonKey || parsed.key).trim()
      : "";
    if (!url || !anonKey) return null;
    return { url, anonKey };
  } catch {
    return null;
  }
}

function readEnvConfig() {
  const envUrl =
    typeof PROCESS_ENV_SUPABASE_URL !== "undefined"
      ? String(PROCESS_ENV_SUPABASE_URL || "").trim()
      : "";
  const envKey =
    typeof PROCESS_ENV_SUPABASE_ANON_KEY !== "undefined"
      ? String(PROCESS_ENV_SUPABASE_ANON_KEY || "").trim()
      : "";
  const winUrl =
    typeof globalThis.window !== "undefined" && typeof globalThis.window.__SUPABASE_URL__ === "string"
      ? globalThis.window.__SUPABASE_URL__.trim()
      : "";
  const winKey =
    typeof globalThis.window !== "undefined" && typeof globalThis.window.__SUPABASE_ANON_KEY__ === "string"
      ? globalThis.window.__SUPABASE_ANON_KEY__.trim()
      : "";

  const url = envUrl || winUrl;
  const anonKey = envKey || winKey;
  if (url && anonKey) return { url, anonKey };
  return null;
}

function extractProjectRef(url) {
  try {
    const host = new URL(url).hostname;
    return host.split(".")[0] || "";
  } catch {
    return "";
  }
}

export function getSupabaseConfig() {
  const local = readLocalOverride();
  if (local) {
    return {
      url: local.url,
      anonKey: local.anonKey,
      source: "local",
      projectRef: extractProjectRef(local.url),
    };
  }
  const env = readEnvConfig();
  if (env) {
    return {
      url: env.url,
      anonKey: env.anonKey,
      source: "env",
      projectRef: extractProjectRef(env.url),
    };
  }
  return {
    url: DEFAULT_SUPABASE_URL,
    anonKey: DEFAULT_SUPABASE_KEY,
    source: "default",
    projectRef: extractProjectRef(DEFAULT_SUPABASE_URL),
  };
}

function createActiveClient(cfg) {
  if (!cfg.url || !cfg.anonKey) return null;
  return createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
  });
}

let activeConfig = getSupabaseConfig();
export let supabase = createActiveClient(activeConfig);
export let configured = Boolean(supabase);

export function getSupabase() {
  return supabase;
}

export function saveSupabaseConfig(input) {
  const url = typeof input?.url === "string" ? input.url.trim().replace(/\/+$/, "") : "";
  const anonKey = typeof input?.anonKey === "string" ? input.anonKey.trim() : "";
  if (!url || !anonKey) {
    return { ok: false, error: "Enter both Supabase URL and publishable key." };
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { ok: false, error: "Supabase URL must start with https:// or http://." };
    }
  } catch {
    return { ok: false, error: "Supabase URL is not valid." };
  }
  if (/service_role|^sb_secret_/i.test(anonKey)) {
    return { ok: false, error: "Never enter a secret or service_role key in the browser." };
  }
  const store = bezpecnyStorage();
  if (store) {
    store.setItem(SUPABASE_CONFIG_KEY, JSON.stringify({ url, anonKey }));
  }
  activeConfig = getSupabaseConfig();
  supabase = createActiveClient(activeConfig);
  configured = Boolean(supabase);
  return { ok: true, config: activeConfig };
}

export function clearSupabaseConfig() {
  const store = bezpecnyStorage();
  if (store) {
    store.removeItem(SUPABASE_CONFIG_KEY);
  }
  activeConfig = getSupabaseConfig();
  supabase = createActiveClient(activeConfig);
  configured = Boolean(supabase);
  return activeConfig;
}

/* D95 - chyba vraci null, ne []. Prazdna tabulka a neuspesne nacteni se
   musi lisit, jinak by slouceni ve store prepsalo mistni data. */
export async function load(table) {
  const client = getSupabase();
  /* Chybejici klient = stav "nelze nacist", ne prazdna data. Navrat []
       by ve store merge prepsal mistni data prazdnotou (review data medium). */
  if (!client) return null;
  const { data, error } = await client.from(table).select("*");
  if (error) return null;
  return data || [];
}

export async function getSession() {
  const client = getSupabase();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error) return null;
  return data?.session || null;
}

export async function currentUser() {
  const client = getSupabase();
  if (!client) return null;
  const session = await getSession();
  if (session?.user) return session.user;
  const { data } = await client.auth.getUser();
  return data?.user || null;
}

export async function signInWithPassword(email, password) {
  const client = getSupabase();
  if (!client) return { error: new Error("Supabase is not configured.") };
  return client.auth.signInWithPassword({ email, password });
}

export async function signIn(email, password) {
  return signInWithPassword(email, password);
}

export async function signInWithOtp(email, options = {}) {
  const client = getSupabase();
  if (!client) return { error: new Error("Supabase is not configured.") };
  const redirectTo =
    options.emailRedirectTo ||
    (typeof globalThis.window !== "undefined" ? globalThis.window.location.origin : undefined);
  return client.auth.signInWithOtp({
    email,
    options: {
      ...options,
      ...(redirectTo ? { emailRedirectTo: redirectTo } : {}),
    },
  });
}

export async function signOut() {
  const client = getSupabase();
  if (!client) return { error: null };
  return client.auth.signOut();
}

export function onAuthStateChange(callback) {
  const client = getSupabase();
  if (!client || typeof callback !== "function") return () => {};
  const { data } = client.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
  return () => {
    if (data?.subscription && typeof data.subscription.unsubscribe === "function") {
      data.subscription.unsubscribe();
    }
  };
}
