# Release readiness: D67 PWA rebuild

Date: 17 November 2026. Branch `feature/apple-hig-legacy`, HEAD `7cfaa6c`, 40
commits ahead of `origin/main` (`git log --oneline origin/main..HEAD`,
`git rev-list --count origin/main..HEAD`).

Snapshot caveat: `docs/27-current-state.md:3-4` records HEAD `6743a17` and 34
commits. That snapshot is six commits stale; the orchestrator state revision 3
already reflects work through `7cfaa6c`
(`00-orchestrator-state.md:54-55,70,77,126-127`). Agents are still active in this
shared worktree. At read time `git status --short` shows dirty
`.ua/intermediate/*` artifacts plus a foreign `preview/knihovna.css` edit, none
of which this document owns or changes. A graph is a map, never evidence
(`docs/26-agent-charters.md:10-12`). Every claim below carries an exit code or a
file:line citation to the cited evidence.

## 1. Verdict

NOT ready for a release candidate: the stated definition of done, all 95 gates
green twice on one build with no `*_ZNOVU` and no hand-edited ratchet, has never
been exercised, and `projdi` is still red on a real non-text contrast defect
(`docs/23-apple-hig-production-plan.md:393-394`, `docs/27-current-state.md:14-16,42-44`).

## 2. Criterion table

Status vocabulary: met, unmet, not run. "Not run" is not a pass.

| Criterion | Evidence (exit code or file:line) | Status |
| --- | --- | --- |
| One renderer in the shipped artifact, React sources preserved on disk | Isolated build exit 0, 3414666 chars, 41 views, 2 sheets, zero React bundle markers, `node --check` clean (`docs/23:125-133`; `docs/27:24,67-72`; `00-orchestrator-state.md:204-206`). React append removed in commit `03fb5a6`. Caveat: five inert React strings remain, one carrying the live `data-public-seo-first-run` marker (`docs/23:129-135`; `00-orchestrator-state.md:79-85`). The word zero refers to the removed bundle, not every string in the artifact. | met, with the marker tracked as an open item |
| All 95 gates green twice on one build, no `*_ZNOVU`, no hand-edited ratchet | Manifest is 95 gates (`docs/23:17`; `docs/27:73-74`). Definition of done at `docs/23:275-284,369-370,393-394` and `docs/27:53,118-120`; named as the next node at `00-orchestrator-state.md:181-183`. No such run recorded. | not run, therefore unmet |
| Visual gates (`vzhled`, `projdi`, `ui02-vazby`, `ui02-ack`, `seo-public-browser`) | `ui02-ack` exit 0 twice, 14.5 s (`docs/25:48`); `ui02-vazby` exit 0, 16.8 s, 33 assertions (`docs/25:49`); `seo-public-browser` 16 pass / 0 fail, exit 0 twice, 9.7 s (`docs/25:50`); `vzhled` exit 0 once, 50.1 s, both skins OK, but one recorded run and not two (`docs/27:29,34-36`; `00-orchestrator-state.md:126-135`); `projdi` exit 1, 191.1 s, 7 findings including a real `.q-chip.klik` flat-mode non-text contrast defect at 1.02:1 (`docs/27:42-44`; `00-orchestrator-state.md:91-94`). C3 added a 3.13:1 outline but did not re-run the gate (`00-orchestrator-state.md:55-61`). No threshold or ratchet was lowered (`docs/25:57-58`). | unmet |
| Four SQL gates (`dat-cas`, `li-worker-contract`, `li-backend-discovery`, `li-backend-secrets`) | PGlite installed to `${TMPDIR}/papayai-li-db-test`, preflight then printed the module path (`docs/23:104-109`; `docs/27:56`). Preflight text still says "tyto tri" although four gates declare the dependency (`docs/23:24`). No green result recorded on this branch (`docs/27:56`). | not run |
| Six Apple component gates sharing `apple-gate-journey.cjs` | No React coupling found in the shared helper, but no final-build result recorded (`docs/25:20-21`; `docs/27:55`). | not run |
| PWA shell: installability, icons, start URL, offline shell, service-worker stamp | Wave 5 planned, not executed (`docs/23:265-279`; `docs/27:57,59`). Build gate green (`docs/27:24`). Stamp is `sha256(built app)[:12]`, never hand-written; `index.html`, `nahled/index.html` and `sw.js` are build output. Vercel dry-run pending (`docs/23:259-273,377`). | not run, except the build gate |
| Accessibility, including a separate 44x44 target measurement | C1 control contracts and C2 table and chart anatomy pass static checks only, no gate run (`docs/27:32`; `00-orchestrator-state.md:118-125,162-166`). A11Y capture script produced 68/68 screenshots with two byte-identical runs (`00-orchestrator-state.md:70-76`). The `hit` gate still measures 28x28 and a distinct 44x44 measurement is unwritten (`docs/23:235-238`; `docs/27:137`). | unmet, partial evidence only |
| No invented business data and no local business storage | `fikce` exit 0, 0 invented records (`docs/27:25`). Built-in invented-data guard and intentionally empty seed (`docs/23:121-122`). One in-memory `db`, all writes through `zmen()` into the Supabase queue, no business data on disk (`docs/27:75-77`). One recorded run; re-check on the final build. | met |
| Licence exclusions (Highcharts, Framer Marketplace) | Highcharts Standard License with an explicit AI-agent clause and Framer Marketplace with no outside-reuse terms are excluded from pasted code; only behaviour patterns are reimplemented in the repo's own SVG and CSS (`docs/23:344-360`; `00-orchestrator-state.md:168-171`). shadcn, Untitled UI React and Kibo UI are MIT but are not pasted because the artifact is a vanilla single-file PWA (`00-orchestrator-state.md:111-115`). This is a recorded decision, not a gate assertion. | met as a decision |
| Production deployment | No deployment performed or authorized (`docs/23:422-423`; `docs/26:315-316`; `docs/27:59`). Owner action with `VERCEL_TOKEN`; the Vercel build itself does nothing. | not run |

## 3. Known red or unverified items

Each item is a node with an owner and a next action. A red gate is not reported
as green.

| Item | Owner node | Next action | Evidence |
| --- | --- | --- | --- |
| `projdi` red: exit 1 at 191.1 s with 7 findings, including the 1.02:1 flat-night chip contrast defect; P2 reduced 7 to 4 findings, P3 verification still running | P3 verification with GATE; the contrast defect is a named request to COMP or DS, not a foreign edit | Fresh isolated build, then one `projdi` re-run under the `flock` with `ETALON_OUT`, read exit code directly. Hand the 1.02:1 defect to COMP or DS. Three `kpSeo` actions still report "Matching saved audit" and the final otisk helper edit is unmeasured. At most two full runs. | `docs/27:42-45,142-147`; `00-orchestrator-state.md:53-54,62-68` |
| `vzhled` has one green run only | V2 and GATE | Second green run on the same final build with isolated output, no threshold change. | `docs/27:29,34-36`; `00-orchestrator-state.md:126-135` |
| Four SQL gates unverified on this branch | GATE and ORCH | Run all four with the PGlite module path visible and record exact exit codes. | `docs/27:56`; `docs/23:104-109` |
| Six Apple component gates lack a final-build result | A11Y and GATE | Run on the final single-renderer build. | `docs/27:55`; `docs/25:20-21` |
| Separate 44x44 accessibility measurement is unwritten | A11Y | Add a new deterministic test for button, switch, checkbox, radio and segment families; do not raise the 28x28 gate. | `docs/23:235-238`; `docs/27:137` |
| Five inert React strings remain, including one live `data-public-seo-first-run` marker in an empty root div | NAV per the roster | Migrate the marker before deleting the root div; removal is an owner decision, not renderer cleanup. | `docs/23:129-135,374-377`; `00-orchestrator-state.md:79-85` |
| Waves 2 to 5 are unstarted: foundations, shared components, 41 views and 2 sheets, PWA shell and release candidate | DS, COMP, DATA, NAV, S1 to S4, SHELL | Execute the approved waves in order with one writer per file and the per-wave gate acceptance. | `docs/23:198-279`; `docs/27:57,123-127` |
| Three open owner decisions: appearance control, the `--sk-*` glass vocabulary on 19 screens, deployment credentials | Owner via ORCH | Record a written decision or declared exception; no gate is loosened. | `docs/23:58-70`; `docs/27:133-138` |
| Commit integrity and stale snapshots | ORCH | Commit file-specific changes only and never stage generated `.ua` artifacts. `docs/27:101-109,128-132` warned that the fresh graph and P2 fixes were uncommitted; revision 3 shows the graph committed as `5a62d00` and P2 as `32b718b`, so that warning is now stale. Current `git status --short` still shows dirty `.ua/intermediate/*` and a foreign `preview/knihovna.css` edit. | `00-orchestrator-state.md:54,87-89`; live `git status --short` |

## 4. Deployment boundary

- Credential: `VERCEL_TOKEN` is held by the owner. No agent pushes to production
  or claims a deployment it did not perform (`docs/23:69-70,377`;
  `docs/26:315-316`).
- Promotion: manual, by the owner, after the release candidate and its evidence
  are reviewed. No workflow runs `prime/brany.js`; `npm test` is one gate, not
  the manifest, and the Vercel build itself does nothing.
- Dry-run allowlist: only the reviewed static output may appear, namely
  `index.html`, `nahled/index.html`, `sw.js` and the manifest icons. No raw
  `seo.json`, source, scratchpad, secrets or generated `.ua` artifacts. Any such
  file in the deploy list blocks release (`docs/23:277-279`;
  `docs/26:253-256`).
- Rollback target: no prior release hash or rollback target is recorded in the
  cited evidence. This is an open item. The owner must name the last known-good
  commit and confirm promotion can return to it before approving. No target is
  assumed here.
- Fact: no deployment has happened (`docs/23:422-423`). This document does not
  authorize one.

## 5. Owner sign-off (left blank)

| Field | Value |
| --- | --- |
| Owner approval |  |
| Date |  |
| `VERCEL_TOKEN` confirmed by owner |  |
| Dry-run allowlist reviewed against section 4 |  |
| Rollback target recorded and verified |  |
| Two consecutive green full-manifest runs attached |  |
| Red gates resolved or declared exceptions with written reason |  |
| Three open owner decisions from section 3 closed |  |
