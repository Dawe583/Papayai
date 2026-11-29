# D108: Morning brief server push - dokonceni setupu

Stav 29. 11. 2026: klient i edge funkce jsou nasazene, VAPID par je vygenerovany.
Zbyva rucni krok v Supabase dashboardu, protoze access token v `.env` nema
na projektu `joibquoxyefqvhfiywem` privilegia pro secrets API (overeno: 403).

## Co je uz hotove

- Edge funkce `morning-brief` nasazena, auth gate na `x-brief-secret` (migration 20261128000000).
- pg_cron job `papayai-morning-brief` kazdych 15 minut vola `brief_digest_tick()`.
- Vault secret `papayai_BRIEF_SCHEDULER_SECRET` vznikl v migraci automaticky.
- Service worker push handler + `notificationclick` (`public/sw.js`).
- Klient cte `PROCESS_ENV_VAPID_PUBLIC_KEY` z buildu; bez nej je server-push UI skryte.
- VAPID par vygenerovany 29. 11. 2026 (neni v repozitari).

## Rucni kroky (jednorazove, cca 5 minut)

### 1. Edge function secrets (dashboard)

Supabase dashboard -> projekt `papayai` (joibquoxyefqvhfiywem) -> Edge Functions
-> Secrets, pridat tri polozky z `/tmp/vapid-keys.json` na stroji, kde bezel setup:

- `VAPID_PUBLIC_KEY` = urlsafe base64 verejny klic (zacina `BL_hyYQ...`)
- `VAPID_PRIVATE_JWK` = cely JSON privatniho JWK
- `VAPID_SUBJECT` = `mailto:admin@papayai.app` (nebo vlastni mailto)

Privatni JWK po nastaveni smazat z disku (`rm /tmp/vapid-keys.json`).

### 2. Endpoint pro scheduler (SQL editor)

Jednorazove zavolat bootstrap RPC (service kontext = SQL editor):

```sql
select public.brief_configure_scheduler('https://joibquoxyefqvhfiywem.supabase.co');
```

Bez tohoto kroku tick hlasi warning `vault secret papayai_brief_endpoint chybi`
a nic neposle.

### 3. Vercel env (pokud se vercel deployment obnovi)

`VITE_VAPID_PUBLIC_KEY` = stejny verejny klic jako v bode 1. Verejny klic neni
tajny; je distribuovany klientum v JS bundle.

### 4. GitHub Actions (az se opravi billing)

Stejna promenna `VITE_VAPID_PUBLIC_KEY` v repo variables pro `.github/workflows/ci.yml`.

## Overeni po nastaveni

1. V aplikaci: Settings -> Morning brief -> povolit serverove dorucovani.
   Klient zaregistruje push subscription (vyzaduje granted permission).
2. Test digestu: v SQL editoru `select public.brief_digest_tick();` - pri due
   subscription dorazi push notifikace i se zavrenou aplikaci.
3. `net._http_response` ukazuje status 200 z posledniho ticku.

## Poznamky

- `sb_publishable` klic v `src/data/client.js` je bezpecnostne v poradku: publishable
  klic je urceny pro klienty, citliva data kryje RLS a security-definer RPC.
- Rotace VAPID paru: nove secrets + rebuild klienta; stare subscriptions push sluzba
  sama zahodi (404/410 cleanup je v digest-core implementovan).
