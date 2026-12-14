/* D110 B1 - Fio banka import edge fn. Cte read-only pohyby pres Fio API
   (periods endpoint - zadny cursor side effect), zapisuje platby do Postgresu
   s dedup klicem (idempotentni id fio:<transactionId>). Token zije ve vaultu,
-- nikdy se nedeployuje do browseru. */
import { extractTransactions, movementsToPaymentRows } from './fio-core.mjs';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-fio-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function serviceKey(env: Record<string, string>): { klic: string; jwt: boolean } {
  /* sb_secret_ (nove klice) nejsou JWT - patri jen do apikey. Legacy
     service_role je JWT a musi jet v obou. Stejne pravidlo jako li-discovery. */
  const legacy = env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (legacy) return { klic: legacy, jwt: true };
  /* Supabase injektuje SUPABASE_SECRET_KEYS jako JSON objekt, ne CSV.
     Comma-split poslal cely JSON jako apikey a REST vratil 401. */
  const dict = env.SUPABASE_SECRET_KEYS;
  if (dict) {
    try {
      const parsed = JSON.parse(dict);
      const first = Object.values(parsed).find((v) => typeof v === 'string' && v);
      if (first) return { klic: first as string, jwt: false };
    } catch { /* fall through to missing key */ }
  }
  return { klic: '', jwt: false };
}

function headersFor(key: { klic: string; jwt: boolean }) {
  const base: Record<string, string> = { apikey: key.klic, 'Content-Type': 'application/json' };
  if (key.jwt) base.Authorization = 'Bearer ' + key.klic;
  return base;
}

async function vaultConfig(url: string, key: { klic: string; jwt: boolean }) {
  const res = await fetch(url + '/rest/v1/rpc/fio_server_config', {
    method: 'POST',
    headers: headersFor(key),
    body: '{}',
  });
  if (!res.ok) throw new Error('vault read failed: ' + res.status);
  return (await res.json()) as Record<string, string>;
}

/* Mapovaci logika zije v fio-core.mjs (pure, testovana node:test kontraktem). */

async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const env = Deno.env.toObject();
  const url = env.SUPABASE_URL;
  if (!url) return json({ error: 'misconfigured' }, 500);
  const key = serviceKey(env);
  if (!key.klic) return json({ error: 'service key missing' }, 500);

  let config: Record<string, string>;
  try {
    config = await vaultConfig(url, key);
  } catch (e) {
    return json({ error: 'vault unavailable' }, 500);
  }
  /* Scheduler authentication: caller musi znat secret z vaultu. Tim je fn
     nepouzitelna pro cizi volajici i kdyby ji objevili. */
  if (req.headers.get('x-fio-secret') !== config.FIO_SCHEDULER_SECRET) {
    return json({ error: 'unauthorized' }, 401);
  }
  const token = config.FIO_TOKEN;
  if (!token) return json({ error: 'token not configured' }, 400);

  /* Service klic nema auth.uid(), takze dopln_workspace() nic nedoplni.
     Bez explicitniho workspace by platby zustaly neviditelne pod RLS. */
  const workspaceId = String(config.FIO_WORKSPACE_ID || '').trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(workspaceId)) {
    return json({ error: 'workspace not configured' }, 500);
  }

  /* Import 3 dni zpet s overlapem - holes v bance jsou vzacne, overlap je levny
     a dedup pres importKey cely overlap zneškodni. */
  const end = new Date();
  const start = new Date(end.getTime() - 3 * 86400000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const fioUrl =
    'https://fioapi.fio.cz/v1/restful/periods/' + token + '/' + fmt(start) + '/' + fmt(end) + '/transactions.json';
  let fioRes: any;
  try {
    const res = await fetch(fioUrl);
    if (!res.ok) return json({ error: 'fio api error: ' + res.status }, 502);
    fioRes = await res.json();
  } catch {
    return json({ error: 'fio api unreachable' }, 502);
  }
  const txs = extractTransactions(fioRes);
  const rows = movementsToPaymentRows(txs, workspaceId);

  /* Idempotentni insert: id je deterministicky z transactionId, prefer ignore
     na duplicitu. RLS povoluje jen je_nas() vlastnika - service key RLS bypassuje,
     coz je zamyslene: import patri pracovnimu prostoru, ne uzivateli. */
  let inserted = 0;
  if (rows.length > 0) {
    const res = await fetch(url + '/rest/v1/platby?on_conflict=id', {
      method: 'POST',
      headers: { ...headersFor(key), Prefer: 'resolution=ignore-duplicates' },
      body: JSON.stringify(rows),
    });
    if (!res.ok) {
      const detail = await res.text();
      return json({ error: 'insert failed', detail: detail.slice(0, 400) }, 500);
    }
    inserted = rows.length;
  }
  return json({ ok: true, fetched: txs.length, prepared: rows.length, inserted });
}

Deno.serve(handler);
