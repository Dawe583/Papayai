/* D100 - Supabase client s vychozim zivym projektem Papayai a volitelnym
   lokalnim prekrytim konfigurace. Pouze verejny publishable klic, zadny secret. */
/* Lazy dynamic import: supabase-js (226 KB raw / ~60 KB gzip) je mimo
   critical path - offline guest sessions ho nikdy nestahuji. Modul se
   nacte az pri prvnim async pouziti klienta (perf audit docs/43). */
let libPromise = null;
function importSupabaseLib() {
  if (!libPromise) {
    /* Rejected import se nesmi cachovat navzdy (final review #4): offline
       prvni sign-in nebo vypadek chunku by jinak zavrtal auth i sync az do
       reloadu stranky. Zachyceni je vedlejsi subscription - calleri porad
       dostanou puvodni rejection. Identity guard resetuje jen vlastni
       instanci, cizi novejsi pokus se nikdy neshodi. */
    const p = import("@supabase/supabase-js");
    libPromise = p;
    p.catch(() => {
      if (libPromise === p) libPromise = null;
    });
  }
  return libPromise;
}

export const DEFAULT_SUPABASE_URL = "https://joibquoxyefqvhfiywem.supabase.co";
export const DEFAULT_SUPABASE_KEY = "sb_publishable_2SiG6ENpSljxxxaOmVj1Iw_y17deAtr";
const SUPABASE_CONFIG_KEY = "papayai-supabase-config";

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

/* Klient se vytvari az za behu - createClient vyzaduje knihovnu, ktera se
   lazy importuje. Cache je klicovana na url+anonKey: zmena konfigurace
   klic prirozene invaliduje a zahybe promise se nikdy nepouzije. */
let clientCacheKey = null;
let clientCachePromise = null;

function resolveClientPromise() {
  const cfg = activeConfig;
  if (!cfg.url || !cfg.anonKey) return Promise.resolve(null);
  const key = cfg.url + "\n" + cfg.anonKey;
  if (clientCacheKey === key && clientCachePromise) return clientCachePromise;
  clientCacheKey = key;
  clientCachePromise = importSupabaseLib().then((lib) => {
    /* Test seam: DOM smoke testy komponent (src/testDomHarness.js) importuji
       store -> client, ale supabase autoRefreshToken timer by drzel node
       --test runner 30 s po dobehnuti. Produkce vzdy chce refresh. */
    const authRefresh = typeof globalThis.__PAPAYAI_TEST_NO_AUTH_REFRESH__ === "undefined";
    const client = lib.createClient(cfg.url, cfg.anonKey, {
      auth: authRefresh
        ? { persistSession: true, autoRefreshToken: true }
        : { persistSession: false, autoRefreshToken: false },
    });
    /* Pending auth subscriptions se pripoji synchronne s konstrukci, DRIVE
       nez promise rezolvuje callerovi - auth udalost (sign-in completion)
       tak nemuze uniknout mezi konstrukci a attach. */
    for (const entry of pendingAuthSubscriptions) {
      /* Config zmena vytvari noveho klienta - stara subscription se nejdriv
         odpoji, jinak by entry poslouchala na mrtvem klientovi dvojce. */
      if (entry.subscription && typeof entry.subscription.unsubscribe === "function") {
        entry.subscription.unsubscribe();
        entry.subscription = null;
      }
      attachAuthEntry(client, entry);
    }
    return client;
  });
  /* Rejected promise se z cache vyhazuje - jinak by jeden offline import
     zavrtal klienta az do reloadu (review medium #6). Zachyceni je vedlejsi
     subscription: calleri porad dostavaji puvodni rejection. */
  const cached = clientCachePromise;
  cached.catch(() => {
    if (clientCachePromise === cached) {
      clientCacheKey = null;
      clientCachePromise = null;
    }
  });
  return clientCachePromise;
}

let activeConfig = getSupabaseConfig();
/* configured je ciste funkce pritomnosti url+klice - knihovna k tomu neni
   potreba, takze sync live binding zustava zachovan beze zmeny semantiky. */
export let configured = Boolean(activeConfig.url && activeConfig.anonKey);

export async function getSupabaseAsync() {
  return resolveClientPromise();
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
  configured = Boolean(activeConfig.url && activeConfig.anonKey);
  return { ok: true, config: activeConfig };
}

export function clearSupabaseConfig() {
  const store = bezpecnyStorage();
  if (store) {
    store.removeItem(SUPABASE_CONFIG_KEY);
  }
  activeConfig = getSupabaseConfig();
  configured = Boolean(activeConfig.url && activeConfig.anonKey);
  return activeConfig;
}

/* D95 - chyba vraci null, ne []. Prazdna tabulka a neuspesne nacteni se
   musi lisit, jinak by slouceni ve store prepsalo mistni data. */
function libAlreadyResolved() {
  /* Knihovna uz se nacla (nejaky sign-in flow/bezici sync) - evidence gate
     neplati, in-memory session muze existovat i bez storage klice. */
  return Boolean(clientCachePromise);
}

async function getSession() {
  if (!libAlreadyResolved() && !hasSessionEvidence()) return null;
  const client = await resolveClientPromise();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error) return null;
  return data?.session || null;
}

export async function currentUser() {
  if (!libAlreadyResolved() && !hasSessionEvidence()) return null;
  const client = await resolveClientPromise();
  if (!client) return null;
  const session = await getSession();
  if (session?.user) return session.user;
  const { data } = await client.auth.getUser();
  return data?.user || null;
}

export async function signInWithPassword(email, password) {
  const client = await resolveClientPromise();
  if (!client) return { error: new Error("Supabase is not configured.") };
  return client.auth.signInWithPassword({ email, password });
}


export async function signInWithOtp(email, options = {}) {
  const client = await resolveClientPromise();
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
  const client = await resolveClientPromise();
  if (!client) return { error: null };
  return client.auth.signOut();
}

/* Registry pending subscriptions - entry se attachne pri konstrukci
   klienta (drain v resolveClientPromise). Zavod unsubscribe-pred-attach
   resi cancelled priznak: attach na cancelnuty entry se hned zrusi. */
const pendingAuthSubscriptions = new Set();

function attachAuthEntry(client, entry) {
  const { data } = client.auth.onAuthStateChange((event, session) => {
    if (!entry.cancelled) entry.callback(event, session);
  });
  entry.subscription = data?.subscription || null;
  if (entry.cancelled && entry.subscription && typeof entry.subscription.unsubscribe === "function") {
    entry.subscription.unsubscribe();
  }
}

/* Ma smysl nacitat knihovnu pro auth hned pri bootu? Jen se skutecnou
   evidenci session: perzistentni auth-token v localStorage (vracejici se
   uzivatel) nebo auth redirect v URL hash (magic link / recovery navrat).
   Guest bez session zadny auth event vyprodukovat nemuze - subscription
   se pripoji az knihovnu nezavisle zazada sign-in flow. */
/* Evidence perzistovane session. Invariant: prihlasena session existuje JEN
   pres persistovany storage klic nebo in-memory po sign-in v teto session
   (coz implikuje nactenou knihovnu). Bez evidence a bez nactene knihovny
   je currentUser DEFINICTORICKY null - fast path bez 232 KB downloadu. */
function hasSessionEvidence() {
  try {
    const ref = extractProjectRef(activeConfig.url || "");
    const store = bezpecnyStorage();
    if (ref && store && store.getItem("sb-" + ref + "-auth-token")) return true;
  } catch {
    /* storage nedostupne - fallback defer */
  }
  try {
    const hash = typeof globalThis.window !== "undefined" ? String(globalThis.window.location.hash || "") : "";
    return hash.includes("access_token") || hash.includes("refresh_token") || hash.includes("error_description");
  } catch {
    return false;
  }
}

export function onAuthStateChange(callback) {
  if (typeof callback !== "function") return () => {};
  const entry = { callback, cancelled: false, subscription: null };
  pendingAuthSubscriptions.add(entry);
  /* Evidence session pri bootu -> hned zkus klienta vybudovat, drain
     prichyti subscription. Bez evidence zustava pending - nestahujeme
     232 KB knihovnu pro offline guesta, ktery se nikdy neprihlasi. */
  if (hasSessionEvidence()) {
    resolveClientPromise().then((client) => {
      /* Drain v konstrukci uz entry mohl prichytit; tady jen pojistka pro
         klienta zkonstruovaneho pred registraci entry. */
      if (client && !entry.subscription && !entry.cancelled) attachAuthEntry(client, entry);
    });
  }
  return () => {
    entry.cancelled = true;
    pendingAuthSubscriptions.delete(entry);
    if (entry.subscription && typeof entry.subscription.unsubscribe === "function") {
      entry.subscription.unsubscribe();
    }
  };
}
