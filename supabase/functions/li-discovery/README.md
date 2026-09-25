# Papayai discovery backend

Discovery, profile retrieval and message preparation run in this Edge Function.
Personal Windows helpers only deliver explicitly approved messages using their own
LinkedIn session. They do not need search or model credentials.

## Build and configuration

Run `node supabase/functions/li-discovery/build.mjs` from the repository. The pinned
esbuild invocation bundles current collector, analysis and approved templates into
the ignored `worker.js`. Rebuild after changing any of those sources. No local
profile files or credentials are part of this bundle.

Configure `SERPER_KEY`, `PLACES_KEY` and `PAPAYAI_NVIDIA_KEY`
through Papayai's discovery backend form. The authenticated sender owner submits
new values to `li_configure_discovery`; this stores them in Supabase Vault. Empty
fields preserve existing values, inputs clear after saving, and the status RPC
returns only configured/missing booleans. Neither application data nor browser
storage retains these credentials. Analysis uses the fixed NVIDIA Build model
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
five minutes; that function skips work while configuration is incomplete or
discovery is stopped, otherwise it posts with the `x-discovery-secret` header.
The scheduler path does not create a manual request: database intervals, stop
switches and budgets still apply. Scheduling is an additional deployment step,
not created by the build script. It is installed on the current project.

Each invocation requests at most one company and supplies a 120-second abort
signal. Runtime limits still apply; `waitUntil` does not remove Edge Function
limits. A 202 response only acknowledges dispatch. Completion and failures are
visible through `li_hunt_state`; it is not proof that a profile or draft was found.

Before deployment verify the generated worker imports under the target Deno
runtime, run collector/research tests, and check health, ownership rejection,
parallel lease handling and a real bounded discovery run. Building alone is not
evidence of successful deployment or real profile retrieval.
