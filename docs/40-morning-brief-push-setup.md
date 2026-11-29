# D108: Morning brief server push - stav a provoz

Stav 29. 11. 2026 vecer: server push je PLNE NASAZEN A FUNKCNI. Zadne rucni
kroky nezbyvaji. Drivejsi predpoklad o chybejicich secrets byl mylny - veskerou
infrastrukturu zprovoznila session z 26.-28. 11. a overeni probehlo 29. 11.:

- pg_cron job `papayai-morning-brief` (*/15 min) bezi a vraci status 200 s
  payloadem `{"ok":true, due:0, sent:0, ...}` (net._http_response).
- Vault secrets `papayai_BRIEF_SCHEDULER_SECRET` + `papayai_brief_endpoint`
  existuji, scheduler bootstrap je hotovy.
- Edge funkce `morning-brief` ma VAPID secrets nastavene (par z 26. 11.,
  zaloha v `~/.papayai-deploy/vapid-public-key.txt` + `vapid-private-jwk.json`,
  chmod 600, nikdy necommitovat).
- Verejny klic je zapečen v `build.mjs` jako DEFAULT_VAPID_PUBLIC_KEY
  (`BHYuLMmFmnqceyduBKs4n...`) a zaroven jej CI cte z repo variable
  `VITE_VAPID_PUBLIC_KEY` - obe deploy cesty produkuji obsah s klicem.

## Architektura

- Klient: MorningBriefCard -> pushSubscription.js -> `pushManager.subscribe`
  s applicationServerKey z buildu; subscription se uklada do tabulky
  push_subscriptions (RLS per user).
- Server: pg_cron -> brief_digest_tick() -> net.http_post na edge funkci
  s x-brief-secret -> edge funkce vybere due subscriptions, podepise VAPID
  JWT a odesle pres Web Push; 404/410 endpointy maze (self-healing).
- Service worker: `public/sw.js` push + notificationclick handlery.

## Overeni funkcnosti (kdykoli)

1. SQL: `select jobid, status, start_time from cron.job_run_details order by start_time desc limit 3;`
2. SQL: `select status_code, left(content,120) from net._http_response order by created desc limit 1;`
   - ocekavano 200 + `{"ok":true,...}`
3. Manualni tick: `select public.brief_digest_tick();`
4. End-to-end: v aplikaci Settings -> Morning brief -> povolit serverove
   dorucovani (vyzaduje notification permission), pote pri due splatnosti
   dorazi push i se zavrenou aplikaci.

## Rotace VAPID paru

1. Vygenerovat novy EC P-256 par, privatni JWK + urlsafe base64 public ulozit
   do `~/.papayai-deploy/`.
2. Edge secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_JWK`, `VAPID_SUBJECT`.
3. `build.mjs` DEFAULT_VAPID_PUBLIC_KEY zamenit + repo variable
   `VITE_VAPID_PUBLIC_KEY` aktualizovat, rebuild + deploy.
4. Stare subscriptions push sluzba sama zahodi (404/410 cleanup).

## Poznamky

- `sb_publishable` klic v `src/data/client.js` je bezpecnostne v poradku:
  publishable klic je urceny pro klienty, citliva data kryje RLS.
- DB pristup pro operacni overeni: heslo v `~/.papayai-deploy/db-password-new.txt`,
  pooler v `supabase/.temp/pooler-url` (psql).
- Deploy: gh-pages se obsluhuje dvema cestami (CI artifact deploy i rucni
  `npm run deploy:pages`). Obe stavi ze stejneho build.mjs; CDN propagace
  trva radeji 10-15 minut.
