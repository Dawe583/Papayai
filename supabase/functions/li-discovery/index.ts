// Papayai owns discovery. Personal helpers only execute approved deliveries.
import { proved, researchPerson, klic, hlavicky } from './worker.js';

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-discovery-secret', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const env = Deno.env.toObject();
const url = env.SUPABASE_URL;
// Service key is read through the shared reader in lihunt/klic.js, which
// prefers the new sb_secret_ dictionary (SUPABASE_SECRET_KEYS) and falls
// back to the legacy service_role key. Supabase deprecates the legacy keys
// by the end of 2026. sb_secret_ is NOT a JWT, so it may only travel in the
// `apikey` header; the legacy key still needs both headers. The reader owns
// that difference so no call site has to re-derive it.
const service = klic(env);
const serviceKey = service.klic;
const required = ['SERPER_KEY', 'PLACES_KEY', 'PAPAYAI_NVIDIA_KEY'];

function client(token: string, signal?: AbortSignal) {
  /* Two kinds of callers, two kinds of header.
   *
   * A signed-in person passes a user session JWT, which is a JWT and so
   * belongs in Authorization: Bearer, next to the project's apikey.
   *
   * The service key is the caller's own credential. Under the legacy
   * service_role key that is a JWT too and it must ride in both headers
   * or the call does not pass. Under sb_secret_ it is not a JWT: it goes
   * in apikey only, because the platform parses Authorization as a JWT
   * and rejects the request with Invalid JWT. Sending the same string in
   * both headers is not a workaround either.
   *
   * lihunt/klic.js decides which case this is, so the handler does not
   * carry a second copy of that rule. */
  const hlavickyPro = () => (token === serviceKey
    ? hlavicky(service)
    : { ...hlavicky(service), Authorization: 'Bearer ' + token });
  async function request(route: string, options: RequestInit = {}) {
    const response = await fetch(url + '/rest/v1/' + route, {
      ...options, signal: signal || AbortSignal.timeout(15000),
      headers: { ...hlavickyPro(), ...options.headers },
    });
    if (!response.ok) throw new Error('Database request failed (' + response.status + ')');
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }
  return {
    cti: (table: string, query = '') => request(table + query),
    vloz: (table: string, rows: unknown) => request(table, { method: 'POST', body: JSON.stringify(rows) }),
    oprav: (table: string, query: string, values: unknown) => request(table + query, { method: 'PATCH', body: JSON.stringify(values) }),
    pozadavek: request,
    async rpc(name: string, args: Record<string, unknown>) {
      if (token === serviceKey && (name === 'li_claim_hunt' || name === 'li_finish_hunt')) {
        const result = await request('rpc/li_backend_hunt', { method: 'POST', body: JSON.stringify({ action: name === 'li_claim_hunt' ? 'claim' : 'finish', ...args }) });
        return name === 'li_claim_hunt' ? result?.run_token || null : result?.finished === true;
      }
      return request('rpc/' + name, { method: 'POST', body: JSON.stringify(args) });
    },
  };
}

// Fixed-length digest comparison avoids exposing the scheduler secret through timing.
async function sameSecret(a: string, b: string) {
  if (!a || !b) return false;
  const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let different = 0;
  for (let i = 0; i < x.length; i++) different |= x[i] ^ y[i];
  return different === 0;
}

async function readBody(request: Request) {
  if (Number(request.headers.get('content-length')) > 16384) throw new Error('large');
  const reader = request.body?.getReader();
  if (!reader) return {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const read = async () => {
      const chunks: Uint8Array[] = []; let size = 0;
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 16384) throw new Error('large');
        chunks.push(part.value);
      }
      const bytes = new Uint8Array(size); let offset = 0;
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
      const body = size ? JSON.parse(new TextDecoder().decode(bytes)) : {};
      if (!body || Array.isArray(body) || typeof body !== 'object') throw new Error('json');
      return body;
    };
    return await Promise.race([read(), new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(new Error('timeout')), 5000); })]);
  } finally { clearTimeout(timer); await reader.cancel().catch(() => {}); }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return json({ error: 'Use POST' }, 405);
  if (!url || !serviceKey) return json({ error: 'Backend database configuration is missing' }, 503);
  let body;
  try { body = await readBody(request); }
  catch (error) { return json({ error: 'Request must be a JSON object smaller than 16 KB' }, error instanceof Error && error.message === 'large' ? 413 : 400); }
  try {
    const saved = await client(serviceKey).rpc('li_discovery_server_config', {});
    const runtimeEnv = { ...env };
    for (const key of [...required, 'LI_DISCOVERY_SCHEDULER_SECRET']) {
      if (typeof saved?.[key] === 'string' && saved[key].trim()) runtimeEnv[key] = saved[key];
    }
    const scheduler = await sameSecret(request.headers.get('x-discovery-secret') || '', runtimeEnv.LI_DISCOVERY_SCHEDULER_SECRET || '');
    const bearer = /^Bearer (.+)$/i.exec(request.headers.get('authorization') || '')?.[1];
    let uid = '';
    if (!scheduler) {
      if (!bearer) return json({ error: 'Sign in required' }, 401);
      // The session here is a user JWT, so it rides in Authorization.
      // The apikey beside it is the project's key and is subject to the
      // same rule as everywhere else: sb_secret_ in apikey only.
      const userResponse = await fetch(url + '/auth/v1/user', { headers: { ...hlavicky(service), Authorization: 'Bearer ' + bearer }, signal: AbortSignal.timeout(15000) });
      if (!userResponse.ok) return json({ error: 'Invalid session' }, 401);
      uid = (await userResponse.json()).id || '';
      if (!uid || await client(bearer).rpc('je_nas', {}) !== true) return json({ error: 'Workspace access required' }, 403);
    }
    const db = client(serviceKey);
    // WHICH ACCOUNTS EXIST. Bound, active and not deleted, plus ownership
    // for a personal call. service_role bypasses RLS, so ownership is
    // checked here, not by a table policy. The hunt permission is a
    // separate step below, because it is not a property of the account.
    const bound = await db.cti('li_accounts', '?select=id,owner_user_id,active,smazano&active=eq.true&smazano=eq.false&order=id.asc');
    if (!bound || !bound.length) return json({ error: 'Choose a discovery account in Papayai' }, 409);
    const accounts = bound.filter(a => a && a.active && !a.smazano && a.owner_user_id && (scheduler || a.owner_user_id === uid));
    if (!accounts.length) return json({ error: 'Discovery account owner required' }, 403);
    const missing = required.filter(key => !runtimeEnv[key]?.trim());
    // Klient dostane jen generickou hlasku; seznam chybejicich klicu by
    // prozradil interni konfiguraci backendu (review low). Detail zustava
    // v serverovem logu pro operatora.
    if (missing.length) {
      console.error('li-discovery missing configuration keys: ' + missing.join(', '));
      return json({ error: 'Backend configuration incomplete' }, 503);
    }
    if (body.action === 'health') return json({ ready: true, execution: 'papayai_backend' });
    if (body.action && body.action !== 'run') return json({ error: 'Unknown action' }, 400);
    if (!scheduler && await client(bearer!).rpc('li_request_hunt', {}) !== true) return json({ error: 'Discovery was not requested. Check Hunting, Stop all and sender ownership. A request may already be pending; wait at least 60 seconds before retrying.' }, 409);
    // Same rule and same order by id as li_request_hunt, so a manual run
    // executes the account the database marked, not the first one owned.
    // The scheduler asks for every account that may hunt.
    const povolene = new Set<string>(((await db.cti('li_hunt_state', '?select=account&hunt_enabled=eq.true')) || []).map((s) => s && s.account).filter(Boolean));
    const lovici = accounts.filter((a) => povolene.has(a.id));
    if (!lovici.length) return json({ error: 'No sender account has discovery switched on. Switch hunting on for a sender account in Papayai.' }, 409);
    const targets = scheduler ? lovici : lovici.slice(0, 1);
    // EDGE LIMITY, stav k 29. zari 2026, jen z oficialni dokumentace
    // (https://supabase.com/docs/guides/functions/limits, ceteno tenhle den).
    // V repu je do ted zapsana jen hlavicka "must answer within 150 s", a to
    // je nepresne, protoze 150 s neni jediny limit a neni ani ten, ktery
    // tuhle funkci svazuje. Cely seznam:
    //
    //   Pamet                     256 MB
    //   Wall clock (delka workera) Free 150 s, Placen 400 s
    //   Idle timeout (bez odpovedi) 150 s -> bez odpovedi 504
    //   CPU cas na request         2 s (nestaci do tohoto, asynchronni I/O se nespocita)
    //   Velikost funkce            20 MB pres CLI, 5 MB kdyz se bundluje na serveru
    //   Pocet funkci               Free 100, Pro 1000, Team 2000, Enterprise bez limitu
    //   Delka zpravy v logu        10 000 znaku
    //   Logovaci threshold         100 udalosti na 10 s
    //   Rekurze                    30 requestu na jedno stopovani v okne 60 s
    //   Vychodni porty             25 a 587 zakazane
    //   Tajemstvi                  az 100 na projekt, jmeno do 256 znaku, hodnota do 48 KiB,
    //                             jmeno nesmi zacinat na SUPABASE_
    //
    // PROCH ZDE JE 145 S A NE 150
    //
    // Toto mereni neni na wall clock, ale na idle timeout, a to je jediny
    // limit, ktery je 150 s na vsech planech. Placenych 400 s se ho
    // netyka, takze rezerva 145 s sedi i tam, kde by 400 s dovolilo delsi
    // beh. Padeset sekund navic neni zbytecnych 5 s marginu: po abortu se
    // jeste musi ulozit overeny vysledek, ktery proved vraci az po odpovedi
    // NVIDIA, a bez nej zustane lov bez zaznamu o tom, co vyslo.
    //
    // CO SE ZLEMIT NESMI
    //
    // CPU 2 s je neni delka behu, ale skutecny cas na procesoru, takze se
    // sem netyka a vetsi mnozstvi cekani na sit v nem nesedi. 5 MB
    // serveroveho bundlu je vetsi ohrozeni nez 150 s: worker.js je ted
    // okolo 165 kB, takze je masova rezerva, ale kazdy novy require v
    // lihunt/ do nej pribude a karta se nemusi hlidat jinde.
    const controller = new AbortController();
    // Hosted Edge Functions must answer within 150 s. Leave a small margin for
    // persisting the validated result after NVIDIA finishes its response.
    const timer = setTimeout(() => controller.abort(), 145000);
    // Each account has its own lease, cooldown and run number. A deadline
    // or a crash stops the loop before the next account is claimed, so an
    // unclaimed account stays idle instead of leaving a lease dangling.
    const work = (async () => {
      for (const target of targets) {
        if (controller.signal.aborted) break;
        await proved(db, target.id, {
          maxCompanies: 1, signal: controller.signal, env: runtimeEnv,
          modelExchange: (requestBody: unknown, requestId: number | null) => db.rpc('li_nvidia_exchange', { request_body: requestBody, request_id: requestId }),
          research: (company: unknown, person: unknown, options: Record<string, unknown>) => researchPerson(company, person, { ...options, env: runtimeEnv, signal: controller.signal }),
        }).catch(() => {
          // proved records a sanitized failure in the hunted account's own
          // li_hunt_state row. Never log provider bodies or keys.
          console.error('Papayai discovery failed; inspect the discovery status in Papayai.');
        });
      }
    })().finally(() => clearTimeout(timer));
    EdgeRuntime.waitUntil(work);
    return json({ accepted: true, accounts: targets.length, execution: 'papayai_backend' }, 202);
  } catch {
    return json({ error: 'Discovery request failed; inspect backend configuration and discovery status' }, 500);
  }
});
