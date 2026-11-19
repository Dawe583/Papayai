/* D86 - jediny Supabase client. Env z Vercel pres build define. */
import { createClient } from "@supabase/supabase-js";

/* build.mjs vlozi PROCESS_ENV_SUPABASE_URL / _KEY pres define,
   nebo je lze nastavit na window pred startem (lokalni test). */
const URL =
  typeof PROCESS_ENV_SUPABASE_URL !== "undefined"
    ? PROCESS_ENV_SUPABASE_URL
    : window.__SUPABASE_URL__ || "";
const KEY =
  typeof PROCESS_ENV_SUPABASE_ANON_KEY !== "undefined"
    ? PROCESS_ENV_SUPABASE_ANON_KEY
    : window.__SUPABASE_ANON_KEY__ || "";

export const configured = Boolean(URL && KEY);

export const supabase = configured
  ? createClient(URL, KEY, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null;

/* D95 - chyba vraci null, ne []. Prazdna tabulka a neuspesne nacteni se
   musi lisit, jinak by slouceni ve store prepsalo mistni data. */
export async function load(table) {
  if (!supabase) return [];
  const { data, error } = await supabase.from(table).select("*");
  if (error) return null;
  return data || [];
}

export async function currentUser() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data?.user || null;
}

export async function signIn(email, password) {
  if (!supabase) return { error: new Error("Supabase neni nakonfigurovan") };
  return supabase.auth.signInWithPassword({ email, password });
}

export async function signOut() {
  if (!supabase) return;
  return supabase.auth.signOut();
}
