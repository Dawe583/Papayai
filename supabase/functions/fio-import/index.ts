/* D110 B1 - Fio banka import edge fn. Cte read-only pohyby pres Fio API
   (periods endpoint - zadny cursor side effect), zapisuje platby do Postgresu
   s dedup klicem (idempotentni id fio:<transactionId>). Token zije ve vaultu,
-- nikdy se nedeployuje do browseru. */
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
  const dict = (env.SUPABASE_SECRET_KEYS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (dict.length > 0) return { klic: dict[0], jwt: false };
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

/* Fio API pohyb -> radek platby. castka nezaporna (check constraint), znamenko
   nese druh/data.typ. vs jde do data.vs pro parovani na faktury (bank
   reconciliation se deje client-side jako u CSV importu). */
function movementToPayment(m: any) {
  const amount = Math.abs(Number(m.column1 && m.column1.value));
  if (!Number.isFinite(amount) || amount === 0) return null;
  const dateRaw = m.column0 && m.column0.value;
  const date = typeof dateRaw === 'string' ? dateRaw.slice(0, 10) : null;
  if (!date) return null;
  const txId = m.column22 && m.column22.value != null ? String(m.column22.value) : null;
  if (!txId) return null;
  const out = Number(m.column1 && m.column1.value) < 0;
  const vs = m.column5 && m.column5.value != null ? String(m.column5.value) : '';
  const counterparty = m.column10 && m.column10.value != null ? String(m.column10.value) : '';
  const message = m.column16 && m.column16.value != null ? String(m.column16.value) : '';
  const note = [counterparty, message].filter(Boolean).join(' - ') || 'Fio payment';
  return {
    id: 'fio:' + txId,
    zakazka: null,
    cislo: null,
    castka: amount,
    druh: out ? 'vydaj' : 'prijem',
    zaplaceno: date,
    data: {
      popis: note.slice(0, 500),
      typ: out ? 'out' : 'in',
      importKey: 'fio:' + txId,
      importSource: 'fio-api',
      importReference: vs || undefined,
      vs: vs || undefined,
      counterparty: counterparty || undefined,
    },
  };
}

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
  const txs = (fioRes && fioRes.accountStatement && fioRes.accountStatement.transactionList.transaction) || [];
  const rows = [];
  const seen = new Set();
  for (const m of Array.isArray(txs) ? txs : []) {
    const row = movementToPayment(m);
    if (row && !seen.has(row.id)) {
      seen.add(row.id);
      rows.push(row);
    }
  }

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
  return json({ ok: true, fetched: Array.isArray(txs) ? txs.length : 0, prepared: rows.length, inserted });
}

Deno.serve(handler);
