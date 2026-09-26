# Papayai discovery backend

Discovery, profile retrieval and message preparation run in this Edge Function.
Personal Windows helpers only deliver explicitly approved messages using their own
LinkedIn session. They do not need search or model credentials.

## Build and configuration

`worker.js` is generated and git-ignored, so a fresh clone does not contain it.
**Run `node supabase/functions/li-discovery/build.mjs` before every deploy.** Without
that step the function is not deployable at all: `index.ts` imports `./worker.js` on
its second line and the deploy fails on a missing module. The pinned esbuild
invocation bundles current collector, analysis and approved templates into the
ignored `worker.js`, and `build.mjs` then prepends the `createRequire` shim that
gives the CommonJS bundle access to the Node builtins it still calls. Rebuild after
changing any of those sources. No local profile files or credentials are part of this
bundle.

This directory also carries its own `deno.json`. Without it Deno walks up and finds
the repository root `package.json`, treats the directory as a CommonJS Node project,
injects an implicit `@types/node` type reference, and `deno check` fails on that
missing package — it is not a dependency anywhere in this repository. The
`compilerOptions.lib` set is not cosmetic either: `deno.ns` alone leaves `console`,
`AbortController` and `Response.json` undefined and reports 21 errors, so the
`deno.ns` + `dom` + `dom.iterable` combination used by `lovec-hunt` is the minimum
this file needs. Its `imports` map is deliberately empty. `index.ts` imports only the
relative `./worker.js`, which an import map does not remap, and the bundle resolves
`node:module`, `node:crypto`, `node:http`, `node:https`, `node:dns/promises`,
`node:net`, `node:zlib`, `fs` and `path` through the prepended `createRequire`, which
Deno satisfies natively. Any future bare specifier has to be added there.

Configure `SERPER_KEY`, `PLACES_KEY` and `PAPAYAI_NVIDIA_KEY`
through Papayai's discovery backend form. The authenticated sender owner submits
new values to `li_configure_discovery`; this stores them in Supabase Vault. Empty
fields preserve existing values, inputs clear after saving, and the status RPC
returns only configured/missing booleans. Neither application data nor browser
storage retains these credentials. Analysis uses the fixed NVIDIA Build model:
`z-ai/glm-5.3-flash` through `https://integrate.api.nvidia.com/v1/chat/completions`.
Server environment secrets remain a fallback; nonempty
Vault values take precedence. Supabase supplies `SUPABASE_URL` and
`SUPABASE_SERVICE_ROLE_KEY`. Never embed credentials in generated HTML.

Each invocation obtains credentials through service-role-only
`li_discovery_server_config`, merges an allowlist into a per-request environment,
and passes that environment to the worker. It does not mutate shared process
environment or return secret values to the caller. Configuration status only
proves presence, not successful provider access.

Deployment requires the `li_backend_hunt` migration. Deploy with gateway JWT
verification disabled because the handler validates current user sessions itself
and also accepts a separate scheduler secret. Disabling gateway verification does
not make the endpoint anonymous: every POST must pass handler authentication.

The manual caller supplies its user bearer token. The handler verifies the token
through Auth, calls `je_nas` with that user token, and checks ownership of the
designated active discovery account. It records `li_request_hunt`, then schedules
the bounded job with `EdgeRuntime.waitUntil`. The database lease prevents overlap.
`POST {"action":"health"}` performs the same authorization and checks required
configuration without requesting discovery or spending provider credits.

The backend-secrets migration generates a strong scheduler secret in Supabase
Vault. Install recurring execution with the service-only
`li_schedule_discovery(project_url)` RPC. It schedules `li_discovery_tick()` every
five minutes; that function skips work while configuration is incomplete,
discovery is stopped, or no account has `li_hunt_state.hunt_enabled`, otherwise
it posts with the `x-discovery-secret` header.
The scheduler path does not create a manual request: database intervals, stop
switches and budgets still apply. Scheduling is an additional deployment step,
not created by the build script. It is installed on the current project.

Each invocation requests at most one company and aborts its own provider work after
145 seconds, leaving a margin inside the 150-second hosted limit.
Runtime limits still apply; `waitUntil` does not remove Edge Function limits. A 202
response only acknowledges dispatch, and its `accounts` field only counts how many
accounts were dispatched. Completion and failures are visible through
`li_hunt_state`; it is not proof that a profile or draft was found. Since
`20260926190000_li_hunt_po_uctatech.sql` that table holds one row per account, so
read the row of the account you care about (`?account=eq.<id>`); a bare read
returns whichever account answers first.

Before deployment verify the generated worker imports under the target Deno
runtime, run collector/research tests, and check health, ownership rejection,
parallel lease handling and a real bounded discovery run. Building alone is not
evidence of successful deployment or real profile retrieval.

## Activating the scheduler after deploy

Deploying the function is not enough. `li_discovery_tick()` reads the endpoint URL
from `papayai_li_endpoint` in Vault, and that secret is written only inside
`li_schedule_discovery(project_url)` — which is also the call that creates the cron
job, so neither half exists until somebody runs it. The `do` block in the migration
creates the scheduler secret, not the endpoint. Build the bundle, deploy, and then
run these steps in the Supabase SQL editor.

1. Point the database at this deployment and install the job. The URL is checked
   against `^https://[a-z0-9]+\.supabase\.co$` and anything else is rejected:

   ```sql
   select public.li_schedule_discovery('https://YOUR-PROJECT-REF.supabase.co');
   ```

2. Confirm both halves landed — the endpoint secret and the cron row:

   ```sql
   select exists(select 1 from vault.secrets where name='papayai_li_endpoint') as endpoint_present,
          exists(select 1 from cron.job where jobname='papayai-li-discovery' and active) as cron_active;
   ```

3. Turn the hunt on and the stop switch off. The tick reads both on every run, and
   it also needs at least one account whose own state row enables hunting:

   ```sql
   select key, value from public.li_settings where key in ('autopilot_hunt','autopilot_stop');
   select account, hunt_enabled from public.li_hunt_state order by account;
   ```

   `autopilot_hunt` must be `true` and `autopilot_stop` must not be `true`. At
   least one row in `li_hunt_state` must have `hunt_enabled` true for an active,
   undeleted account; the row is the per-account permission, since
   `20260926190000_li_hunt_po_uctatech.sql`. `hunt_account` is no longer the gate
   for anything: it is the account the UI has selected, and
   `li_set_outreach_mode` writes it next to the per-account permission.

4. Confirm all four Vault keys the tick requires, without printing any of them:

   ```sql
   select (public.li_discovery_server_config()
             ?& array['SERPER_KEY','PLACES_KEY','PAPAYAI_NVIDIA_KEY','LI_DISCOVERY_SCHEDULER_SECRET'])
            as keys_present;
   ```

5. Fire one manual tick and read what the Edge Function answered:

   ```sql
   select public.li_discovery_tick() as request_id;
   select id, status_code, left(content, 200) as body
     from net._http_response where id = <request_id>;
   ```

   `202` means the request reached the function and passed `x-discovery-secret`.

### Recognising a missing activation

This is the part that costs time, because it is completely silent. `li_discovery_tick()`
returns `NULL` without raising anything, without logging, and without a failed cron
entry, for six independent reasons: `autopilot_hunt` is not `true`, `autopilot_stop`
is `true`, no account has an enabled `li_hunt_state` row, one of the four Vault keys
is missing, `papayai_li_endpoint` does not exist because `li_schedule_discovery` was
never called, or the cron job itself is not installed. A `NULL` return from the manual
tick and an empty `net._http_response` are indistinguishable from "the function has
nothing to do right now".

One query separates them, and prints no secret material:

```sql
select exists(select 1 from public.li_settings where key='autopilot_hunt' and value='true'::jsonb) as autopilot_on,
       not exists(select 1 from public.li_settings where key='autopilot_stop' and value='true'::jsonb) as not_stopped,
       exists(select 1 from public.li_hunt_state s join public.li_accounts a on a.id=s.account
                where s.hunt_enabled and a.active and not a.smazano and a.owner_user_id is not null) as account_enabled,
       (public.li_discovery_server_config()
          ?& array['SERPER_KEY','PLACES_KEY','PAPAYAI_NVIDIA_KEY','LI_DISCOVERY_SCHEDULER_SECRET']) as keys_present,
       exists(select 1 from vault.secrets where name='papayai_li_endpoint') as endpoint_present,
       exists(select 1 from cron.job where jobname='papayai-li-discovery' and active) as cron_active;
```

If `endpoint_present` or `cron_active` is false, step 1 was never run. If both are
true and `autopilot_on` and `not_stopped` are true, the silent stops left are
`account_enabled` and `keys_present`. The first one means nobody switched hunting
on for an account: `li_set_outreach_mode` is the only function that writes
`hunt_enabled`, and Papayai's Automation screen is its only caller. The second one
Papayai's discovery backend form fixes.

## Rotating the scheduler secret

`LI_DISCOVERY_SCHEDULER_SECRET` has no UI path and must be rotated in SQL.
`li_configure_discovery` rejects it: the RPC has a hard allowlist of `SERPER_KEY`,
`PLACES_KEY` and `PAPAYAI_NVIDIA_KEY`, and raises `Unsupported backend setting.`
for anything else, so the RPC can never rotate this key. That is also why the
`if not exists` block in `20260919220000_li_backend_secrets.sql` is idempotent
without an `else` branch: an existing secret is never overwritten, and re-running
the migration is not a rotation.

The key shape must stay exactly 64 lowercase hex characters — two UUIDs with the
dashes stripped — because `supabase/tests/li-backend-secrets.cjs:37` asserts that
length. Every step below is ordered and verifiable.

1. **Check whether a hunt is in flight before touching anything.** A running hunt
   holds the old secret in the header of the request it already sent, and the
   scheduler does not overlap it. Since `20260926190000` there is one row per
   account, so read them all rather than one shared row:

   ```sql
   select account, status, run_token, lease_expires_at, last_started_at, last_success_at,
          lease_expires_at > now() as lease_live,
          last_success_at > now() - interval '7 days' as weekly_cooldown
     from public.li_hunt_state where account is not null order by account;
   ```

   Wait until `lease_live` is false on every row before continuing. The lease lasts
   one hour, so a crashed run self-releases after that. If `weekly_cooldown` is true
   the next claim is refused for up to seven days, and the rotation cannot be
   observed through a successful hunt until then — use step 3 for verification
   instead. A row without `lease_live` at all means hunting was never enabled for
   that account, and the tick would skip it.

2. **Stop the scheduler, then rotate the value in place.** Unsubscribe the job
   first so no tick races the change:

   ```sql
   select cron.unschedule(jobid) from cron.job where jobname='papayai-li-discovery';
   ```

   Then update the existing Vault row through its own `id`. Do **not** delete the
   secret and create a new one — that mints a different Vault id and breaks anything
   holding a reference to it, including the grants and the `vault.secrets` lookups
   that resolve this key by name at tick time:

   ```sql
   do $$
   declare secret_id uuid;
   begin
     select id into secret_id from vault.secrets
       where name='papayai_li_LI_DISCOVERY_SCHEDULER_SECRET';
     if secret_id is null then
       raise exception 'Scheduler secret missing; apply 20260919220000_li_backend_secrets.sql first.';
     end if;
     perform vault.update_secret(secret_id,
       replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''));
   end $$;
   ```

3. **Verify without leaking the value.** Check the length of a truncated prefix
   rather than printing the secret, plus the total length and hex shape:

   ```sql
   select length(left(decrypted_secret, 8)) as prefix_len,
          length(decrypted_secret) as total_len,
          decrypted_secret ~ '^[0-9a-f]{64}$' as shape_ok
     from vault.decrypted_secrets
    where name='papayai_li_LI_DISCOVERY_SCHEDULER_SECRET';
   ```

   Expect `prefix_len` 8, `total_len` 64 and `shape_ok` true. Then fire one manual
   tick and read the response the database recorded:

   ```sql
   select public.li_discovery_tick() as request_id;
   select id, status_code, left(content, 200) as body
     from net._http_response where id = <request_id>;
   ```

   `status_code` must be `202`. A `401` means the secret the function compared
   against is not the one Vault now holds. A `NULL` request id means one of the
   activation flags in the previous section is still closed, not that the secret is
   wrong.

4. **Put the scheduler back.** The job is recreated with the same name and
   five-minute schedule:

   ```sql
   select cron.schedule('papayai-li-discovery','*/5 * * * *','select public.li_discovery_tick();');
   select jobid, schedule, active from cron.job where jobname='papayai-li-discovery';
   ```

   Rotation needs no deploy and no restart. The only consumer of the key is the
   database — `pg_cron` → `pg_net` → `li_discovery_server_config()` → the
   `x-discovery-secret` header — and the function reads that configuration from the
   RPC on every single request, so the new value is live the moment `vault.update_secret`
   commits. The digest comparison in `sameSecret()` hashes both sides with SHA-256
   and compares all 32 bytes without an early return, so a wrong key is simply
   rejected and leaks nothing about how much of it matched.
