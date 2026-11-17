# Release readiness: D67 PWA rebuild

Date: 17 November 2026. Branch `feature/apple-hig-legacy`, HEAD `732b1e7`, 64
commits ahead of `origin/main` (`git log --oneline origin/main..HEAD`,
`git rev-list --count origin/main..HEAD`).

Snapshot caveat: this document previously recorded HEAD `7cfaa6c` and 40
commits, and `docs/27-current-state.md:3-4` recorded `00e4749` and 41 commits.
Both are stale. All gate results below were measured on isolated artifacts at
the HEADs named in section 3, not on one final build, and every one of them
must be re-run on the final single-renderer artifact before release. Agents are
still active in this shared worktree; a graph is a map, never evidence
(`docs/26-agent-charters.md:10-12`). Every claim below carries an exit code or a
file:line citation to the cited evidence.

## 1. Verdict

NOT ready for a release candidate. Two conditions of the stated definition of
done fail: `stul` is still red on overflow and 1920 centring, and the full 95
gate manifest has never returned zero twice in a row on one final build with no
`*_ZNOVU` and no hand-edited ratchet (`docs/23-apple-hig-production-plan.md:393-394`).
No gate, threshold, ratchet or negative control was lowered to reach any green
below; the three D68 projections and six D69 count exceptions are narrow and
printed with written reasons (`57-projdi-exceptions.md:15-34`,
`67-d69-narrow.md:16-28`).

## 2. Criterion table

Status vocabulary: met, unmet, not run. "Not run" is not a pass. Every green
in section 3 belongs to an older artifact and is conditional on a re-run.

| Criterion | Evidence (exit code or file:line) | Status |
| --- | --- | --- |
| One renderer in the shipped artifact, React sources preserved on disk | Isolated build exit 0, 3414666 chars in the earlier artifact, 41 views, 2 sheets, zero React bundle markers, `node --check` clean (`docs/27:24,67-72`; `00-orchestrator-state.md:204-206`). React append removed in commit `03fb5a6`. Caveat: five inert React strings remain, one carrying the live `data-public-seo-first-run` marker (`docs/23:129-135`; `00-orchestrator-state.md:79-85`). Zero refers to the removed bundle, not every string in the artifact. | met, with the marker tracked as an open item |
| All 95 gates green twice on one build, no `*_ZNOVU`, no hand-edited ratchet | Manifest is 95 gates (`docs/27:73-74`; worktree `AGENTS.md`). Definition of done at `docs/23:275-284,369-370,393-394`. No such run recorded; section 3 is a set of isolated single gates on several artifacts. | not run, therefore unmet |
| Gate batch measured green on isolated artifacts | runner 0, build 0, fikce 0, session 0, storage-privacy 0, accessibility 0, gh-session 0, odkaz-guard 0, undo 0, vzhled 0, typo 0, pipeline 0, projdi 0 with three D68 exceptions, shoda 0 with six D69 exceptions, elevace 0, grafy 0, soucastky 0, dat-cas 0, li-backend-discovery 0, li-backend-secrets 0, li-worker-contract 0 five times. Exact codes, durations, HEADs and sources in section 3. All predate the final build. | met on older artifacts, must be re-run |
| `stul` on the single renderer | exit 1, 351.8 s: horizontal overflow 22 px at 1024, `|Actions#1` surface measurement mismatch, and 1920 centring gaps of 556 and 51 px (`65-stul-safe-fixes.md:44-100`). Two targeted fixes still need owner approval and a second verification cycle. | unmet, blocking |
| Six Apple component gates sharing `apple-gate-journey.cjs` | No React coupling found in the shared helper, but no final-build result recorded (`docs/25:20-21`; `docs/27:55`). | not run |
| PWA shell: installability, icons, start URL, offline shell, service-worker stamp | Wave 5 planned, not executed (`docs/23:265-279`; `docs/27:57,59`). Build gate green. Stamp is `sha256(built app)[:12]`, never hand-written; `index.html`, `nahled/index.html` and `sw.js` are build output. Vercel dry-run pending. | not run, except the build gate |
| Accessibility, including a separate 44x44 target measurement | `accessibility` exit 0, 11.6 s after the sheet focus fix (`00-orchestrator-state.md:191-193`), earlier exit 1 at 10.6 s (`37-cheap-gates.md:45,57-59`). C1 added a 44x44 close button, but the `hit` gate still measures 28x28 and a distinct 44x44 measurement is unwritten (`docs/23:235-238`; `docs/27:137`). | gate met on older artifact, 44x44 unmet |
| No invented business data and no local business storage | `fikce` exit 0, 0 invented records (`37-cheap-gates.md:42`). One in-memory `db`, all writes through `zmen()` into the Supabase queue, no business data on disk (`docs/27:75-77`). One recorded run; re-check on the final build. | met on older artifact |
| Licence exclusions (Highcharts, Framer Marketplace) | Highcharts Standard License with an explicit AI-agent clause and Framer Marketplace with no outside-reuse terms are excluded from pasted code; only behaviour patterns are reimplemented in SVG and CSS (`docs/23:344-360`; `00-orchestrator-state.md:168-171`). MUI Dashboard is a structural blueprint, not pasted code (`docs/31-template-adoption.md:294-334`). This is a recorded decision, not a gate assertion. | met as a decision |
| Production deployment | No deployment performed or authorized (`docs/23:422-423`; `docs/27:59`). Owner action with `VERCEL_TOKEN`; the Vercel build itself does nothing. | not run |

## 3. Measured gate results on isolated artifacts

All runs used one `flock /tmp/papayai.lock` and isolated `PAPAYAI_OUT`,
`ETALON_OUT`, `SKEU_OUT` and `PRETEK_OUT`; exit codes were read directly, never
through a pipe. The artifact changed repeatedly during this work:
3444176 B (`37-cheap-gates.md:17`), 3444276 B (`41-skipped-gates.md:18`,
`46-visual-gates.md:13`), 3420762 chars after a later build
(`65-stul-safe-fixes.md:41-43`). These are different artifacts at different
HEADs, not one final build. Re-run every row on the final artifact.

| Gate | Exit | Duration / detail | Artifact HEAD | Evidence |
| --- | --- | --- | --- | --- |
| runner | 0 | 63 ms | 15fd266 | `37-cheap-gates.md:40` |
| build | 0 | 2.1 s; BUILD_EXIT 0 again later | 15fd266, later 5c02ecd | `37-cheap-gates.md:41`; `64-d69-shoda.md:28`; `65-stul-safe-fixes.md:41` |
| fikce | 0 | 2.3 s, 0 invented records | 15fd266 | `37-cheap-gates.md:42` |
| session | 0 | 102 ms | 15fd266 | `37-cheap-gates.md:43` |
| storage-privacy | 0 | 120 ms | 15fd266 | `37-cheap-gates.md:44` |
| accessibility | 0 | 11.6 s; earlier 1 at 10.6 s, focus id empty | 68df1c3 after fix, earlier 15fd266 | `00-orchestrator-state.md:191-193`; `37-cheap-gates.md:45,57-59` |
| gh-session | 0 | 91 ms | 68df1c3 | `41-skipped-gates.md:35` |
| odkaz-guard | 0 | 33 ms | 68df1c3 | `41-skipped-gates.md:36` |
| undo | 0 | 38 ms | 68df1c3 | `41-skipped-gates.md:37` |
| vzhled | 0 | 50.1 s (V2), 49.5 s (A11Yfix), 46.9 s earlier; both skins OK | 8d2cbae, 68df1c3, c98a3f2 | `docs/27:32`; `00-orchestrator-state.md:192,230,322` |
| typo | 0 | 6.3 s, 60 measurements, 0 failures; empty stage now fails | f64496a | `52-typo-retarget.md:22-23` |
| pipeline | 0 | 17.3 s; earlier 1 at 17.4 s, four 390 px findings | 6561b86 after fix, earlier 6a2e366 | `00-orchestrator-state.md:156,159-171`; `47-pipeline-gates.md:28-39` |
| projdi | 0 | 194.4 s, three D68 exceptions printed, no dead key | 9d18567, ce545a3 | `57-projdi-exceptions.md:22,25-34`; `00-orchestrator-state.md:79-84` |
| shoda | 0 | 116.8 s, six D69 exceptions printed; 41 of 41 screens, 0 differences | 1e40d8f, 732b1e7 | `67-d69-narrow.md:23-28`; `64-d69-shoda.md:32-36` |
| elevace | 0 | 10.6 s | 5c02ecd | `46-visual-gates.md:37` |
| grafy | 0 | 5.7 s | 5c02ecd | `46-visual-gates.md:38` |
| soucastky | 0 | 914 ms | 5c02ecd | `46-visual-gates.md:39` |
| dat-cas | 0 | 932 ms | 68df1c3 | `42-sql-gates.md:34` |
| li-backend-discovery | 0 | 922 ms, 52 checks | 68df1c3 | `42-sql-gates.md:36` |
| li-backend-secrets | 0 | 822 ms | 68df1c3 | `42-sql-gates.md:37` |
| li-worker-contract | 0 | five consecutive runs: 921, 921, 959, 904, 941 ms, 99 checks each; earlier 1 at 953 ms was a fixture timing flake | 6a2e366 | `45-sql-flake-fix.md:41-47`; `42-sql-gates.md:35` |
| stul | 1 | 351.8 s; 41 screens, 5 widths, 2 skins, 410 measurements, 52 problematic, 30 surface differences | at or after 5c02ecd | `65-stul-safe-fixes.md:44-47` |

The runner stops at the first non-zero (`prime/brany.js:397-405`). `kompozice`
was not reached because `typo` failed in that batch (`46-visual-gates.md:40-48`);
`pipeline-zdroj`, `pipeline-navigation`, `pipeline-responsive` and
`shoda-pipeline` were not reached because `pipeline` failed
(`47-pipeline-gates.md:28-32`). Those gates are unrun, not green.

## 4. Known red or unverified items

Each item is a node with an owner and a next action. A red gate is not reported
as green.

| Item | Owner node | Next action | Evidence |
| --- | --- | --- | --- |
| `stul` red: exit 1 at 351.8 s, overflow 22 px at 1024 and 1920 centring gaps of 556 and 51 px | STUL overflow and STUL measure | Two targeted fixes await owner approval and a second verification cycle: add `width:100%;max-width:100%` to `.mod .lbl` (or `overflow:hidden` on `.telo`), then decide whether to change the bar at `stul.js:849` or the centring design. A third request is the `|Actions#1` measurement fix at `stul.js:276-302`, which skips invisible elements before pairing. | `65-stul-safe-fixes.md:27-38,49-100` |
| Full 95 gate manifest never green twice on one build | GATE and integrator | After `stul` is green, build once and run the full manifest twice in a row under the lock with isolated outputs; read exit codes directly, allow no `*_ZNOVU` and no hand-rewritten ratchet. | `docs/23:275-284,369-370,393-394`; `docs/27:56` |
| Every green in section 3 is on an older artifact | GATE | Re-run the whole batch on the final single-renderer build; single results are not release evidence. | `37-cheap-gates.md:13,17`; `41-skipped-gates.md:18`; `46-visual-gates.md:13` |
| Six Apple component gates lack a final-build result | A11Y and GATE | Run on the final single-renderer build. | `docs/27:55`; `docs/25:20-21` |
| Separate 44x44 accessibility measurement is unwritten | A11Y | Add a deterministic test for button, switch, checkbox, radio and segment families; do not raise the 28x28 gate. | `docs/23:235-238`; `docs/27:137` |
| Five inert React strings remain, including one live `data-public-seo-first-run` marker in an empty root div | NAV per the roster | Migrate the marker before deleting the root div; removal is an owner decision, not renderer cleanup. | `docs/23:129-135,374-377`; `00-orchestrator-state.md:79-85` |
| Template adoption is a plan, not an executed screen wave | DS, COMP and the screen owners | Apply the MUI Dashboard blueprint only through `preview/screens/` and existing CSS layers, one writer per file, re-measuring the gates each step. | `docs/31-template-adoption.md:336-368` |
| Open owner decisions from the earlier plan | Owner via ORCH | Record a written decision or declared exception for appearance control, the `--sk-*` glass vocabulary on 19 screens and deployment credentials; no gate is loosened. | `docs/23:58-70`; `docs/27:133-138` |
| Commit integrity and stale snapshots | ORCH | Commit file-specific changes only, never stage generated `.ua` artifacts. `docs/27` now names a stale HEAD; section 1 records the current one. | `00-orchestrator-state.md:54,87-89`; live `git log` |

## 5. Deployment boundary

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

## 6. Owner sign-off (left blank)

| Field | Value |
| --- | --- |
| Owner approval |  |
| Date |  |
| `VERCEL_TOKEN` confirmed by owner |  |
| Dry-run allowlist reviewed against section 5 |  |
| Rollback target recorded and verified |  |
| Two consecutive green full-manifest runs attached |  |
| Red gates resolved or declared exceptions with written reason |  |
| Open owner decisions from section 4 closed |  |
