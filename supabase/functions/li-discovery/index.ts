// Papayai owns discovery. Personal helpers only execute approved deliveries.
import { proved, researchPerson } from './worker.js';

declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void };
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-discovery-secret', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const env = Deno.env.toObject();
const url = env.SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
const required = ['SERPER_KEY', 'PLACES_KEY', 'PAPAYAI_NVIDIA_KEY'];

function client(token: string, signal?: AbortSignal) {
  async function request(route: string, options: RequestInit = {}) {
    const response = await fetch(url + '/rest/v1/' + route, {
      ...options, signal: signal || AbortSignal.timeout(15000),
      headers: { apikey: serviceKey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...options.headers },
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
      const userResponse = await fetch(url + '/auth/v1/user', { headers: { apikey: serviceKey, Authorization: 'Bearer ' + bearer }, signal: AbortSignal.timeout(15000) });
      if (!userResponse.ok) return json({ error: 'Invalid session' }, 401);
      uid = (await userResponse.json()).id || '';
      if (!uid || await client(bearer).rpc('je_nas', {}) !== true) return json({ error: 'Workspace access required' }, 403);
    }
    const db = client(serviceKey);
    const settings = await db.cti('li_settings', '?select=value&key=eq.hunt_account&limit=1');
    const account = settings[0]?.value;
    if (typeof account !== 'string' || !account) return json({ error: 'Choose a discovery account in Papayai' }, 409);
    const accounts = await db.cti('li_accounts', '?select=id,owner_user_id,active,smazano&id=eq.' + encodeURIComponent(account) + '&limit=1');
    if (!accounts[0]?.active || accounts[0]?.smazano || !accounts[0]?.owner_user_id) return json({ error: 'Discovery account is unavailable' }, 409);
    if (!scheduler && accounts[0].owner_user_id !== uid) return json({ error: 'Discovery account owner required' }, 403);
    const missing = required.filter(key => !runtimeEnv[key]?.trim());
    if (missing.length) return json({ error: 'Backend configuration incomplete', missing }, 503);
    if (body.action === 'health') return json({ ready: true, execution: 'papayai_backend' });
    if (body.action && body.action !== 'run') return json({ error: 'Unknown action' }, 400);
    if (!scheduler && await client(bearer!).rpc('li_request_hunt', {}) !== true) return json({ error: 'Discovery was not requested. Check Hunting, Stop all and sender ownership. A request may already be pending; wait at least 60 seconds before retrying.' }, 409);
    const controller = new AbortController();
    // Hosted Edge Functions must answer within 150 s. Leave a small margin for
    // persisting the validated result after NVIDIA finishes its response.
    const timer = setTimeout(() => controller.abort(), 145000);
    const work = proved(client(serviceKey), account, {
      maxCompanies: 1, signal: controller.signal, env: runtimeEnv,
      modelExchange: (requestBody: unknown, requestId: number | null) => db.rpc('li_nvidia_exchange', { request_body: requestBody, request_id: requestId }),
      research: (company: unknown, person: unknown, options: Record<string, unknown>) => researchPerson(company, person, { ...options, env: runtimeEnv, signal: controller.signal }),
    }).catch(() => {
      // proved records sanitized failure in li_hunt_state. Never log provider bodies or keys.
      console.error('Papayai discovery failed; inspect the discovery status in Papayai.');
    }).finally(() => clearTimeout(timer));
    EdgeRuntime.waitUntil(work);
    return json({ accepted: true, execution: 'papayai_backend' }, 202);
  } catch {
    return json({ error: 'Discovery request failed; inspect backend configuration and discovery status' }, 500);
  }
});
