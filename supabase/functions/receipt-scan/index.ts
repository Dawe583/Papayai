/* Receipt AI scanner edge fn. Vezme fotku uctenky (base64), zavola vision
   LLM pres OpenAI-compatible API a vrati strict JSON extrakci pro predvyplneni
   payment formulare. Extrakcni logika zije v scan-core.mjs (pure, testovana
   node:test kontraktem). API klic je ve vaultu, cte ho jen service_role -
   nikdy se nedeployuje do browseru a nikdy se neloguje (ani image data). */
import { buildScanMessages, parseExtraction, ScanParseError, DEFAULT_BASE_URL, DEFAULT_MODEL } from './scan-core.mjs';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const fail = (error: string, message: string, status: number) => json({ ok: false, error, message }, status);

/* DEFAULT_BASE_URL/DEFAULT_MODEL sdili scan-core.mjs s browser klientem. */
const MAX_IMAGE_CHARS = 4_000_000; // ~4MB base64 payload
const MIME_RE = /^image\/(jpeg|png|webp|heic)$/;
const BASE64_RE = /^[A-Za-z0-9+/=\r\n]+$/;

function serviceKey(env: Record<string, string>): { klic: string; jwt: boolean } {
  /* sb_secret_ (nove klice) nejsou JWT - patri jen do apikey. Legacy
     service_role je JWT a musi jet v obou. Stejne pravidlo jako ostatni edge funkce. */
  const legacy = env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (legacy) return { klic: legacy, jwt: true };
  /* Supabase injektuje SUPABASE_SECRET_KEYS jako JSON objekt, ne CSV. */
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
  const res = await fetch(url + '/rest/v1/rpc/ai_scanner_server_config', {
    method: 'POST',
    headers: headersFor(key),
    body: '{}',
  });
  if (!res.ok) throw new Error('vault read failed: ' + res.status);
  return (await res.json()) as Record<string, string>;
}

async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, error: 'bad-image', message: 'POST only' }, 405);
  const env = Deno.env.toObject();
  const url = env.SUPABASE_URL;
  if (!url) return fail('ai-error', 'Backend is misconfigured.', 500);
  const key = serviceKey(env);
  if (!key.klic) return fail('ai-error', 'Backend is misconfigured.', 500);

  /* Auth: gateway verify_jwt pusti jen validni user JWT, tady jeste overime
     ze user existuje (nesmazany ucet) pres auth endpoint. Token volajiciho
     zustava v Authorization, vedle nej jede projektovy apikey. */
  const auth = req.headers.get('authorization') || '';
  if (!auth.toLowerCase().startsWith('bearer ')) {
    return fail('unauthorized', 'Sign in required.', 401);
  }
  try {
    const userRes = await fetch(url + '/auth/v1/user', {
      headers: { apikey: key.klic, Authorization: auth },
      signal: AbortSignal.timeout(10000),
    });
    if (!userRes.ok) return fail('unauthorized', 'Invalid session.', 401);
  } catch {
    return fail('unauthorized', 'Session verification unavailable.', 401);
  }

  let body: { image?: unknown; mimeType?: unknown; documentType?: unknown; documentText?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail('bad-image', 'Invalid JSON body.', 400);
  }
  const image = body?.image;
  const mimeType = body?.mimeType;
  /* M4 PDF: documentText je alternativa k image - born-digital faktury
     posilaji textovou vrstvu, vision model cte plaintext. Validace je XOR:
     presne jeden ze dvou vstupu musi byt validni. */
  const documentText = body?.documentText;
  /* trim: whitespace-only text neni dokument - bez trimu by prosel hasText
     a v buildScanMessages spadl do malformed vetve. */
  const hasText = typeof documentText === 'string' && documentText.trim().length > 0 && documentText.length <= 20000;
  const hasImage =
    typeof image === 'string' && image.length > 0 && image.length <= MAX_IMAGE_CHARS &&
    BASE64_RE.test(image) &&
    typeof mimeType === 'string' && MIME_RE.test(mimeType);
  /* Skutecny XOR: oba vstupy najednou jsou konflikt - text by tise vyhral
     a obrazek by se zahodil, coz je neprehlednutelny stav pro klienta. */
  if (hasImage && hasText) {
    return fail('bad-image', 'Send either an image or documentText, not both.', 400);
  }
  if (!hasImage && !hasText) {
    return fail('bad-image', 'Expected base64 image up to ~4MB as image/jpeg, image/png, image/webp or image/heic, or documentText up to 20k chars.', 400);
  }

  /* M4: documentType je volitelny enum receipt|invoice, default receipt.
     Neznamy typ odmitneme hned - tichy fallback by maskoval client bug. */
  const documentType = body?.documentType === undefined ? 'receipt' : body.documentType;
  if (documentType !== 'receipt' && documentType !== 'invoice') {
    return fail('bad-image', 'documentType must be receipt or invoice.', 400);
  }

  let config: Record<string, string>;
  try {
    config = await vaultConfig(url, key);
  } catch {
    return fail('ai-error', 'Scanner configuration is unavailable.', 500);
  }
  const apiKey = config.AI_API_KEY;
  /* 200 i pro not-configured: UI podle kodu ukaze navod na nastaveni,
     ne jidelni chybu. */
  if (!apiKey) return fail('not-configured', 'AI scanner is not configured. Add the API key in Settings.', 200);
  const baseUrl = (config.AI_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const model = config.AI_MODEL || DEFAULT_MODEL;

  /* Base64 muze teoreticky prijit s line breaky (mime wrapping) - data uri
     by pak nekteri provideri odmitli, strip je levny. */
  /* image muze chybet v textovem rezimu (PDF) - replace jen kdyz existuje. */
  const cleanImage = typeof image === 'string' ? image.replace(/[\r\n]/g, '') : undefined;
  let aiRes: Response;
  try {
    aiRes = await fetch(baseUrl + '/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: buildScanMessages({ base64Image: cleanImage, mimeType, documentType, documentText: hasText ? documentText : undefined }),
        max_tokens: 800,
        temperature: 0,
      }),
      signal: AbortSignal.timeout(25000),
    });
  } catch {
    return fail('ai-error', 'AI service is unreachable or timed out.', 502);
  }
  if (!aiRes.ok) {
    return fail('ai-error', 'AI service refused the request (upstream ' + aiRes.status + ').', 502);
  }
  let aiData: unknown;
  try {
    aiData = await aiRes.json();
  } catch {
    return fail('ai-error', 'AI service returned a broken response.', 502);
  }

  /* OpenAI-compatible content: string, nekdy array textovych partu.
     Tvar odpovedi je externi - cte se pres in/typeof guardy, ne pres cast. */
  const choices = aiData && typeof aiData === 'object' && 'choices' in aiData ? aiData.choices : null;
  const first = Array.isArray(choices) && choices.length > 0 ? choices[0] : null;
  const message = first && typeof first === 'object' && 'message' in first ? first.message : null;
  const rawContent: unknown = message && typeof message === 'object' && 'content' in message ? message.content : null;
  let content = '';
  if (typeof rawContent === 'string') content = rawContent;
  else if (Array.isArray(rawContent)) {
    content = rawContent
      .map((p: unknown) => {
        if (typeof p === 'string') return p;
        if (p && typeof p === 'object' && 'text' in p && typeof p.text === 'string') return p.text;
        return '';
      })
      .join('');
  }
  if (!content) {
    return fail('ai-error', 'AI service returned no completion.', 502);
  }

  try {
    const extraction = parseExtraction(content);
    return json({ ok: true, extraction });
  } catch (e) {
    if (e instanceof ScanParseError) {
      const preview = content.replace(/\s+/g, ' ').slice(0, 120);
      return fail('parse-error', 'AI output was not readable: ' + preview, 422);
    }
    return fail('ai-error', 'Unexpected scanner failure.', 500);
  }
}

Deno.serve(handler);
