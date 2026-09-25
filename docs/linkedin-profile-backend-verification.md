# LinkedIn discovery: backend and profile evidence

Current state, 19 September 2026. This supersedes the earlier local-helper
discovery description. No commit or Git push was made.

## Execution

Papayai invokes the deployed `li-discovery` Supabase Edge Function. The backend
uses Google Places for companies and Serper X-ray search for profile candidates,
including company-first search when registry officers have no profile match.
It retrieves actual profile text through the Serper scraper. Search snippets and
registry roles cannot substitute for that text.

A configured NVIDIA Build model `z-ai/glm-5.3-flash` reads the professional profile and company website,
verifies current identity/company, selects an enabled service and produces the
template fields with exact profile quotes. The validator requires attributable
quotes and an explicit reason for the service; missing data leaves research
blocked and creates no opener. Website proposals additionally require a measured
broken-link finding. AI agent proposals require actual fetched website content.
Semantic interpretation remains model output for human review; quote validation
does not mathematically prove every generated claim.

NVIDIA Build can keep its free endpoint queued longer than the 150 second wall
clock of a free Supabase Edge Function. Model calls therefore use `pg_net`: the
first discovery cycle stores a pending request and returns, and a later scheduler
cycle collects and validates the response. The request ID and its creation time
are persisted with the lead, duplicate requests are avoided, and a lost request
can be replaced after 15 minutes. The API key remains in Supabase Vault.

Papayai shows sources, quotes, retrieval time, the service reason and blocked
causes. Old automatic drafts without profile research are visibly outdated and
cannot be approved or queued. Human edits are preserved during research retries.
An existing profile can be researched again without paying for company discovery
again, including when the weekly company quota is full.

The personal helper no longer runs discovery or loads search/model credentials.
It uses its own bound account and LinkedIn browser session. For an accepted
connection, `Approve & queue message` atomically approves the exact visible text
and creates a manual delivery job. It does not enable sending autopilot. New
connections still require the invitation and acceptance workflow. Delivery remains
subject to the existing working hours, pauses and limits.

## Deployed and locally verified

- Backend migrations through `20260919260000` applied.
- Edge Function `li-discovery` deployed, version 16.
- Recurring scheduler installed every five minutes. The database enforces the
  selected discovery interval and lease. Missing model configuration skips work.
- Existing Serper and Places keys copied from the owner's local configuration to
  encrypted Supabase Vault using the owner's authenticated RPC. Browser forms
  return configured/missing booleans, never saved keys.
- Live anonymous backend health call: HTTP 401.
- Live backend configuration status: Serper, Places and NVIDIA Build are configured.
- Live Serper scrape probe returned HTTP 200 and 30,655 characters. This verifies
  the scraper endpoint, not a complete personalized lead. Ten credits were reported;
  twenty credits reserved for the two probe attempts including one timeout.
- Live end-to-end acceptance succeeded for Pavel Kříž at RTR - TRANSPORT A
  LOGISTIKA s.r.o. Papayai found the company and LinkedIn URL, scraped the profile,
  verified the current role/company against a direct quote, stored three exact
  profile quotes, selected `automatizace`, and rendered a Czech draft. The draft
  does not mention ARES, a registry, scraping or research tools.
- A mismatched Sergei Malkov profile was correctly blocked because its current
  company did not match MS-INVEST a.s.; no draft was created for that person.
- The live message remained an unapproved draft. Production outgoing jobs and
  delivery actions remained zero. Invites and Messages autopilots remained off;
  the local helper remains configured for approved deliveries only.
- Live search usage after acceptance was 92 Serper credits for September 2026.

## Tests

- `lihunt/analyza-test.cjs`: strict evidence gate, 33 rejection cases and all four
  rendered services.
- `lihunt/profile-research-test.cjs`: missing configuration, no premature paid
  request, invalid URL/login page, valid quotes and invented quote rejection.
- `lihunt/pipeline-test.cjs`: actual collector, audit, scraper/model parsing,
  draft renderer and persistence, using external-response fixtures. Missing
  profile produces no draft; no sending jobs are created.
- `lihunt/recurring-test.cjs`: budget accounting, retry without discovery,
  cooldown/explicit request, full weekly quota, ownership and concurrent edits.
- Existing 69 public HTTP checks plus Deno transport framing, DNS pinning, TLS,
  redirect and response-size checks.
- Backend database suite: 45 checks, including server-only research, credit
  accounting, evidence protection, owner-only atomic approval, duplicate clicks,
  exact text/signature, stop and autopilot-off manual delivery.
- Vault RPC suite: owner-only writes, service-only decryption, boolean status,
  input validation, scheduler URL and stop checks. Extension internals are test
  stubs; live Vault configuration was separately verified through the owning user.
- Backend auth/dispatch tests and frontend automation regressions pass.
- Local build passes JavaScript syntax and the no-fiction content gate.

## Remaining user acceptance

The discovery, profile analysis and draft path is live-verified. The user still
needs to review the Pavel Kříž profile in localhost, confirm that it is the right
person, approve the visible draft, accept/connect on LinkedIn as required, and run
the local helper for the delivery test. No approval or delivery was performed
during backend verification.
