// D108b - server-side morning brief digest.
// Cyklicky volana Edge Function (pg_cron/scheduled invocation): najde due
// push subscriptions, sestavi digest z faktur a odesle Web Push zpravu.
// Secrets pres env: SUPABASE_URL, service key (sb_secret_ nebo legacy),
// VAPID_PRIVATE_JWK (JSON), VAPID_PUBLIC_KEY, VAPID_SUBJECT (mailto:).
// Zadny secret neni v repozitari; bez env se funkce hlasi jako unconfigured.

import { selectDueSubscriptions, buildDigestContent, markSentUpdate } from './digest-core.mjs';
import { encryptPushPayload, buildVapidJwt } from './push-crypto.mjs';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-brief-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function serviceKey(env: Record<string, string>): string {
  /* Vlastni secret SB_SERVICE_ROLE ma prednost: nove projekty redactuji sb_secret
     hodnoty a auto-injektovany SUPABASE_SECRET_KEYS rest() prijmout nemusi
     (overeno 2026-11-26 live: due:0 pri validni due subscription). */
  if (env.SB_SERVICE_ROLE) return env.SB_SERVICE_ROLE;
  // sb_secret_ dictionary; legacy service_role zustava fallback.
  const dict = env.SUPABASE_SECRET_KEYS;
  if (dict) {
    try {
      const parsed = JSON.parse(dict);
      const first = Object.values(parsed).find((v) => typeof v === 'string' && v);
      if (first) return first as string;
    } catch { /* fall through to legacy */ }
  }
  return env.SUPABASE_SERVICE_ROLE_KEY || '';
}

function isSecretJwt(key: string): boolean {
  return key.split('.').length === 3;
}

function restHeaders(key: string): Record<string, string> {
  // sb_secret_ neni JWT a smi cestovat jen v apikey; legacy JWT potrebuje oboji.
  if (isSecretJwt(key)) return { apikey: key, Authorization: 'Bearer ' + key };
  return { apikey: key };
}

async function rest(url: string, key: string, route: string, options: RequestInit = {}) {
  const response = await fetch(url + '/rest/v1/' + route, {
    ...options,
    signal: AbortSignal.timeout(15000),
    headers: { ...restHeaders(key), 'Content-Type': 'application/json', ...options.headers },
  });
  if (!response.ok) {
    throw new Error('rest ' + route + ' -> ' + response.status);
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

async function sendWebPush(endpoint: string, subscription: { p256dh: string; auth: string }, payload: string, vapid: { privateJwk: unknown; publicKey: string; subject: string }) {
  const audience = new URL(endpoint).origin;
  const encrypted = await encryptPushPayload({
    payload,
    uaPublicKey: subscription.p256dh,
    uaAuthSecret: subscription.auth,
  });
  const jwt = await buildVapidJwt({
    audience,
    subject: vapid.subject,
    privateKeyJwk: vapid.privateJwk as JsonWebKey,
  });
  const response = await fetch(endpoint, {
    method: 'POST',
    signal: AbortSignal.timeout(15000),
    headers: {
      Authorization: 'vapid t=' + jwt + ', k=' + vapid.publicKey,
      'Content-Encoding': 'aes128gcm',
      TTL: '86400',
    },
    body: encrypted.body,
  });
  return response.status;
}

// Fixed-length digest comparison: scheduler secret nesmi leakovat timingem.
// Stejny pattern jako li-discovery (review 2026-11, issue #55).
async function sameSecret(a: string, b: string) {
  if (!a || !b) return false;
  const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let different = 0;
  for (let i = 0; i < x.length; i++) different |= x[i] ^ y[i];
  return different === 0;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405);

  const env = Deno.env.toObject();
  const url = env.SUPABASE_URL;
  const key = serviceKey(env);
  if (!url || !key) return json({ error: 'unconfigured: missing supabase credentials' }, 500);

  /* verify_jwt je zrusene, protoze pg_cron vola bez user JWT - ovsem funkce
     bezi pod service roli, takze bez gate ji muze spustit kdokoliv z internetu
     (spam push, subscription deletion 404/410 smyckou, DB zatez). Scheduler
     posila sdileny secret v x-brief-secret (stejny model jako x-discovery-secret
     u li-discovery); secret zije v li_settings/vault, ne v repozitari.
     FAIL-CLOSED: chybejici server-side konfigurace = odmitnuto, ne open. */
  const schedulerSecret = env.BRIEF_SCHEDULER_SECRET || '';
  if (!schedulerSecret) {
    return json({ error: 'unconfigured: BRIEF_SCHEDULER_SECRET not set' }, 500);
  }
  const callerSecret = request.headers.get('x-brief-secret') || '';
  if (!(await sameSecret(callerSecret, schedulerSecret))) {
    return json({ error: 'unauthorized' }, 401);
  }

  if (!env.VAPID_PRIVATE_JWK || !env.VAPID_PUBLIC_KEY || !env.VAPID_SUBJECT) {
    return json({ error: 'unconfigured: missing vapid env' }, 500);
  }
  let privateJwk: unknown;
  try {
    privateJwk = JSON.parse(env.VAPID_PRIVATE_JWK);
  } catch {
    return json({ error: 'unconfigured: VAPID_PRIVATE_JWK is not valid json' }, 500);
  }

  const now = new Date();
  const report = { due: 0, sent: 0, gone: 0, failed: 0 };
  try {
    const subscriptions = await rest(url, key, 'push_subscriptions?enabled=eq.true&select=id,owner_user_id,endpoint,p256dh,auth,hour,minute,timezone,enabled,last_sent_local_date');
    const due = selectDueSubscriptions(Array.isArray(subscriptions) ? subscriptions : [], now);
    report.due = due.length;

    for (const { subscription, localDate } of due) {
      /* Fetch faktur je uvnitr per-subscription zpracovani - selhani u jednoho
         uzivatele inkrementuje failed a beh pokracuje pro ostatni. Drive byl
         fetch mimo try a jeden padly dotaz zabil cely digest (review infra). */
      let invoices: unknown;
      try {
        invoices = await rest(
          url, key,
          'faktury?owner_user_id=eq.' + subscription.owner_user_id + '&splatnost=lt.' + localDate +
          '&smazano=eq.false&castka=gt.0&stav=eq.unpaid&zaplaceno=is.null&order=splatnost,id&select=cislo,splatnost'
        );
      } catch {
        report.failed += 1;
        continue;
      }
      const digest = buildDigestContent(Array.isArray(invoices) ? invoices : [], localDate);
      try {
        const status = await sendWebPush(
          subscription.endpoint,
          subscription,
          JSON.stringify({ title: digest.title, body: digest.body }),
          { privateJwk, publicKey: env.VAPID_PUBLIC_KEY, subject: env.VAPID_SUBJECT }
        );
        if (status === 404 || status === 410) {
          // Endpoint je mrtvy: registrace se maze, at se neposila znovu.
          await rest(url, key, 'push_subscriptions?id=eq.' + subscription.id, { method: 'DELETE' });
          report.gone += 1;
          continue;
        }
        if (status >= 200 && status < 300) {
          await rest(url, key, 'push_subscriptions?id=eq.' + subscription.id, {
            method: 'PATCH',
            body: JSON.stringify(markSentUpdate(localDate, now)),
          });
          report.sent += 1;
        } else {
          report.failed += 1;
        }
      } catch {
        report.failed += 1;
      }
    }
    return json({ ok: true, at: now.toISOString(), ...report });
  } catch (error) {
    /* Interni detail (url, key fragmenty v error.message) se klientovi
       nevraci - jen diagnosticky log (review infra medium). */
    console.error('morning-brief digest failed', error);
    return json({ ok: false, error: 'digest failed' }, 500);
  }
});
