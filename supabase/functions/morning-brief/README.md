# morning-brief Edge Function (D108b)

Server-side doručení ranního briefu, když aplikace neběží. Doplňuje lokální
plánování z D108a; klient i server používají stejnou due logiku vůči civilnímu
datu v explicitní časové zóně.

## Nasazení (mimo povolený rozsah lokální práce, postup pro uživatele)

1. VAPID keypair jednorázově:
   `npx web-push generate-vapid-keys` (nebo openssl ecparam; JWK export viz
   `push-crypto.mjs` formát). **Nikdy necommitovat privátní klíč.**
2. Supabase secrets:
   - `VAPID_PUBLIC_KEY` — urlsafe base64 veřejný bod
   - `VAPID_PRIVATE_JWK` — JSON serializace privátního JWK
   - `VAPID_SUBJECT` — `mailto:` kontakt provozovatele
   - service klíč podle sdíleného readeru (`SUPABASE_SECRET_KEYS` nebo legacy)
3. Deploy: `supabase functions deploy morning-brief`
4. Scheduler secret z vaultu do edge secretu — povinný krok, bez něj je každé
   volání 401 a brief se nikdy nerozešle:
   - v SQL editoru: `select decrypted_secret from vault.decrypted_secrets
     where name='papayai_BRIEF_SCHEDULER_SECRET'`
   - hodnotu uložit jako edge secret `BRIEF_SCHEDULER_SECRET`
     (`supabase secrets set BRIEF_SCHEDULER_SECRET=...`)
5. Endpoint schedulera — povinný krok, bez něj `brief_digest_tick()` tiše
   vrací null (jen warning v logu):
   `select public.brief_configure_scheduler('https://<ref>.supabase.co');`
6. Naplánování zajišťuje migrace 20261128000000 přes pg_cron každých 15 minut
   (push služby tolerují zpoždění; due logika dobíhá zmeškané spuštění ještě
   tentýž lokální den). Ověření: `select public.brief_digest_tick()` vrátí
   request id, ne null.
5. Klient nastaví `applicationServerKey` z `VAPID_PUBLIC_KEY` vloženého do
   build konfigurace (`import.meta.env.VITE_VAPID_PUBLIC_KEY`).

## Autentizace (issue #55)

`verify_jwt=false` zůstává — pg_cron volá bez user JWT — ale handler ověřuje
sdílený scheduler secret v hlavičce `x-brief-secret` konstantním časem.
Bez platného secretu je každý POST 401. Secret žije ve vaultu
(`papayai_BRIEF_SCHEDULER_SECRET`) a musí být zkopírován do edge secretu
`BRIEF_SCHEDULER_SECRET` při nasazení; pg_cron ho posílá z
`public.brief_digest_tick()` (migrace 20261128000000).

## Bezpečnostní poznámky

- Push endpointy a auth secret jsou citlivé identifikátory zařízení: tabulka
  `push_subscriptions` je owner-only pod RLS, service kontext zapisuje volně
  (digest ji spravuje).
- Mrtvé endpointy (404/410) se mažou — GDPR minimizace i úspora push kvóty.
- Dedupe per civilní datum: opakované cron spuštění tentýž den nic nezdvojí.
