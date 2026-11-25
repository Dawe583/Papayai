# Production recovery runbook

> Napsáno 2026-11-26 po ztrátě produkčního projektu `Quant` (bsjzzrrdnyrltjoobqdv,
> "Resource has been removed", DNS neexistuje). Lokální data v aplikaci přežila
> (outbox + IndexedDB), cloudové schema a data nikoli.

## Předpoklady

- `supabase` CLI v3.4.0+ (`npm install -g supabase@latest`), přihlášení přes
  `supabase login` v interaktivním shellu uživatele.
- Volný projektový slot v organizaci `eesyrlndgtoqnlruggly` — free tier má
  limit 2 aktivní projekty; v době incidentu zabírají VOID a
  crypto-tracker-paper. Jeden z nich je nutné v dashboardu pozastavit
  (pause/delete), CLI pause neexistuje.
- VAPID keypair je připraven v `~/.papayai-deploy/` (`vapid-public-key.txt`,
  `vapid-private-jwk.json`; chmod 600). Nikdy necommitovat.

## Kroky obnovy

1. **Nový projekt** (po uvolnění slotu):
   `supabase projects create papayai --org-id eesyrlndgtoqnlruggly --region eu-west-1 --db-password <silne-heslo>`
   Poznamenat ref + API keys: `supabase projects api-keys --project-ref <ref>`.
2. **Link + migrace**:
   `supabase link --project-ref <ref>` a `supabase db push` — aplikuje všech
   59 migrací včetně membership lifecycle a push_subscriptions. Membership
   trigger automaticky založí workspace při prvním signupu.
3. **Secrets**:
   - `VAPID_PUBLIC_KEY` = obsah `vapid-public-key.txt`
   - `VAPID_PRIVATE_JWK` = obsah `vapid-private-jwk.json` (jako jednořádkový JSON)
   - `VAPID_SUBJECT` = `mailto:` kontakt provozovatele
   - příkaz: `supabase secrets set KEY=value --project-ref <ref>`
4. **Edge Functions**: `supabase functions deploy morning-brief` (a případně
   li-discovery, lovec-hunt podle potřeby — jejich externí API klíče ověřit
   zvlášť, v repo nejsou).
5. **pg_cron** (SQL editor dashboardu):
   ```sql
   select cron.schedule('morning-brief', '*/15 * * * *',
     $$select net.http_post(
       url := '<project-url>/functions/v1/morning-brief',
       headers := '{"Content-Type": "application/json"}'::jsonb
     )$$);
   ```
   Due logika dobíhá zmeškané spuštění ještě tentýž lokální den — 15min
   interval je komfortní, ne kritický.
6. **Klient**: nastavit `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` a
   `VITE_VAPID_PUBLIC_KEY` v build prostředí (Vercel env), redeploy.
7. **Ověření**:
   - signup nového účtu → v databázi vznikne workspace + owner membership
     (signup trigger),
   - `supabase tests` harness je lokální PGlite, ale RLS-STAGING-VERIFY-01
     skript připravený pro live ověření spustit proti novému projektu,
   - test push: povolit server delivery v Settings → morning brief, počkat na
     cron tick nebo zavolat funkci ručně přes dashboard.

## Co se neobnovuje

- Data bývalé produkce jsou nevratná. Lokální outbox v prohlížečích klientů
  obsahuje poslední stav — po přepnutí na nový projekt se synchronizace chová
  jako first-sync a nahraje lokální kolekce (merge policy: record-level LWW,
  viz docs/35-sync-conflict-policy.md). Duplicitní ids zůstávají stabilní,
  protože jsou klientem generované UUID.
