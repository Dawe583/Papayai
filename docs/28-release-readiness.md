# Release readiness: D73 React/MUI PWA rebuild

Date: 17 November 2026. Branch `feature/apple-hig-legacy`, at least 180 commits
ahead of `main` (`git rev-list --count main..HEAD` measured 183 at `b2f04d1`
while this document was written; the assignment floor was `c78e1bf` at 180 and
the branch keeps moving as other agents commit). Active visual decision is D73,
the full React/MUI rebuild, at `docs/rebuild/decisions.md:402`; D74 retargets
the vzhled topbar pins (`:430`), D75 admits one obsolete legacy drawing
exception in projdi (`:469`) and D76 records the final prominence ratchet
rebaseline (`:506`). Earlier prose naming D67, HEAD `732b1e7` and 64 commits,
and the prior snapshot naming `a3bface` and 164 commits, is stale.

Snapshot caveat: the green results below were measured on isolated
`build-react-apple` artifacts at different times and sizes, not on one final
build, for example 4690978 B (`95-a11y-react.md:4-5`), 4701351 B
(`130-typo-pipeline-seo.md:4-6`), 4699779 B (`118-shoda-after-hooks.md:4-5`),
4701457 B (`138-apple-geometry.md:7`), sha256 `b9f4af9e...`
(`148-pipeline-family.md:70-72`) and sha256 `3f14212b...`
(`161-pipeline-hooks.md:73-75`). HEAD also moved during runs, once from
`f0391a0` to `7edfb93` mid measurement (`140-pretek-deadkeys.md:38-39`), and
from `c78e1bf` to `b2f04d1` during this documentation pass. Every green below
is on an older artifact and must be re-run on the final single build before
release. Agents are still active in the shared worktree; a graph is a map,
never evidence (`docs/26-agent-charters.md:10-12`). Every claim below carries
an exit code or a file:line citation to the cited evidence. Sign-off in
section 6 stays blank.

## 1. Verdict

NOT ready for a release candidate. The stated definition of done still fails:
the full 95-gate manifest has never returned zero twice in a row on one final
build with no `*_ZNOVU` and no hand-edited ratchet
(`00-orchestrator-state.md:215-217`, `:574-579`;
`145-swarm-contract.md:23-25,45-49`;
`docs/23-apple-hig-production-plan.md:393-394`). Four further items block it:
`projdi` still needs a final re-measure after its static repairs; `role` was
measured red with 132 real accessibility findings whose React Select fixes are
still being applied, with `Pipeline.jsx` pending
(`156-role-controls.md:50-82`; `160-select-a11y.md:32-56`);
`pipeline-navigation`, `pipeline-responsive` and `shoda-pipeline` are red on
the React board (`161-pipeline-hooks.md:9-15,84-130`); and the prominence
ratchet was rebaselined under D76 and passed twice on an older artifact, but
needs the final re-measure and integrator acceptance
(`158-prominence-rebaseline.md:23-64`). New green subsets since the last
update, all on older artifacts, are `layer` (145.2 s), `sklo-na-skle`
(143.8 s), `material` (0 fills outside the dictionary, 140.9 s), seven SEO
gates including `seo-public-browser` and `seo`, eight contract gates
(`runner`, `helper`, `helper-testy`, `lihunt`, `lihunt-testy`, `tym`, `ios`,
`store`), and `pipeline-zdroj` (16.9 s). No gate, threshold, negative control
or assertion was lowered to reach any green below; the D68, D69, D70 and D75
exceptions are narrow, printed with written reasons, and guarded by dead-key
checks (`135-d75-obsolete-draw.md:8-14`;
`136-desktop-tabbar.md:34-37`;
`140-pretek-deadkeys.md:19-21`). D76 is a documented end-of-wave ratchet
rebaseline, not a hand-written ceiling (`158-prominence-rebaseline.md:23-36`).

## 2. Criterion table

Status vocabulary: met, unmet, not run. "Not run" is not a pass. Every green
in section 3 belongs to an isolated artifact and is conditional on a re-run.

| Criterion | Evidence (exit code or file:line) | Status |
| --- | --- | --- |
| React/MUI renderer active, single visual source (D73) | D73 at `docs/rebuild/decisions.md:402`; React shell renders 43 routes (`00-orchestrator-state.md:540-544`). Wave 0 co-paint risk was declared and later resolved by hiding legacy `.view.on` under the React shell (`85-wave0.md:18-30`; `133-pipeline-react.md:9-27`). The five inert React strings with one `data-public-seo-first-run` marker remain an open item (`00-orchestrator-state.md:79-85`). | met, with the marker tracked as an open item |
| All 95 gates green twice on one build, no `*_ZNOVU`, no hand-edited ratchet | Manifest is 95 gates (worktree `AGENTS.md`; `00-orchestrator-state.md:574`). No such run recorded; section 3 is isolated single gates and small subsets on several artifacts, including the seven SEO gates (`155-seo-react.md:64-82`), eight contract gates (`152-contract-gates.md:36-49`) and `pipeline-zdroj` (`148-pipeline-family.md:76`). Completion node still open (`145-swarm-contract.md:45-49`). | not run, therefore unmet |
| Gate batch green on isolated React artifacts | `build` 0 (2.8 s), `fikce` 0 (2.6 s), `vstupy` 0 (57.4 s), `prazdno` 0 (57.1 s), `search-clear` 0 (1.9 s), `ui02-ack` 0 twice (14.5 s), `ui02-vazby` 0 (16.8 s), `shoda` 0 (131.2 s), `vzhled` 0 (23.6 s), `stul` 0 (340.2 s), `pipeline` 0 (17.1 s), `pretek` 0 (263.9 s); newer subsets: `layer` 0 (145.2 s), `sklo-na-skle` 0 (143.8 s), `material` 0 (140.9 s), `prominence` 0 twice (143 s, 142 s), seven SEO gates 0 (`seo-public-browser` 9.1 s, `seo` 1.3 s), eight contract gates 0, `pipeline-zdroj` 0 (16.9 s). Exact sources in section 3. All predate the final build. | met on older artifacts, must be re-run |
| Public SEO family on the React surface | `seo-public-bootstrap`, `seo-public`, `seo-public-feed`, `seo-public-view`, `seo-public-artifact`, `seo-public-browser` and `seo` all exit 0 in one locked subset (`155-seo-react.md:64-82`); `seo-public-browser` was reached for the first time, 16 pass / 0 fail at 9.1 s (`:86-87`). | met on older artifact, must be re-run |
| Non-UI contract families | `runner`, `helper`, `helper-testy`, `lihunt`, `lihunt-testy`, `tym`, `ios` and `store` all exit 0 in one locked batch, BATCH_EXIT=0, contracts only and not a clean full build (`152-contract-gates.md:36-58`). | met on older artifact, must be re-run |
| `shoda` on the React DOM | exit 0, 131.2 s, strict mode, 41 screens, 0 differences, no D69 exceptions left (`shoda-shapes-gate.log:5-10`; `00-orchestrator-state.md:583-584`). Earlier 1 at 131.4 s on 38 real differences plus 4 pipeline console errors (`118-shoda-after-hooks.md:14-20,84-87`). | met on older artifact |
| `vzhled` on the React surface | exit 0, 23.6 s, light and dark streams OK after the dark topbar pin retarget (`127-vzhled-topbar-pin.md:41-49`, D74 at `docs/rebuild/decisions.md:430`). Earlier 1 on document focus return (`124-order-focus.md:32-52`). A content assertion at `vzhled-test.js:711` still expects a legacy sentence absent from React Settings (`00-orchestrator-state.md:561`). | met on older artifact, content note open |
| `stul` on the React surface | exit 0, 340.2 s: 0 of 410 measurements problematic, stage/obsah 680/680 at 1024, both D70 exceptions matched, no 1920 emptiness finding (`136-desktop-tabbar.md:22-37`). Earlier 1 at 342.2 s with 150 overflow findings (`134-stul-react.md:24-42`) and 1 at 345.8 s on dead D70 keys (`129-stul-after-css.md:10-29`). | met on older artifact |
| `pipeline` on the React board | exit 0, 17.1 s, 8 cases, `failures: []` after the compact layout repair (`139-pipeline-layout.md:30-49`). Earlier 1 at 17.7 s with 16 geometry findings (`133-pipeline-react.md:54-78`). | met on older artifact |
| `pretek` on the React DOM | exit 0, 263.9 s: 0 findings in classes A to F, 30 views, 2 combinations, 3 widths, no console errors; `klient` and `klient-plus` skipped by the gate itself (`140-pretek-deadkeys.md:23-35`). Earlier 1 on five dead exceptions (`138-apple-geometry.md:14-29`). | met on older artifact |
| `projdi` on the React DOM | Last measured exit 1, 200.7 s, seven to three failures (`137-projdi-seven.md:58-88`). Three later static repairs are not gate confirmed: the D75 drawing exception (8 to 7, `135-d75-obsolete-draw.md:25-41`), the Promises `3 overdue` label (`141-promises-overdue.md:26-46`) and Deadlines people from contacts (`142-deadlines-people.md:21-48`). Projected down to 1 to 2 findings, mostly the `druhy vzhled` hard-border contrast at 1.00:1 (`137-projdi-seven.md:82-87`). Final re-measure on the single final build is still pending. | unmet, blocking |
| Apple/geometry gates sharing the journey helper or geometry harness | `layer` 0 (145.2 s) and `sklo-na-skle` 0 (143.8 s) in subset 144 (`144-gates.log:4-5,10-11`); `material` 0 (140.9 s, 0 fills outside the dictionary, was 132) in 157 (`157-material-fills.md:53-62`); `prominence` 0 twice after the D76 rebaseline (`158-prominence-rebaseline.md:52-64`). `role` 1 at 164.1 s with 132 real accessibility findings being fixed, `Pipeline.jsx` still pending (`156-role-controls.md:50-82`; `160-select-a11y.md:32-56`); `d61` 1 on a 264 px sidebar against a 240 px ceiling (`158-prominence-rebaseline.md:66-82`); `hit`, `mezery` and `kompozice` were not reached (`144-gates.log:13-18`). Batch 138 originally stopped on `pretek` (`138-apple-geometry.md:8-16`). | met on older artifacts for four gates, unmet for role and d61, not run for three |
| PWA shell: installability, icons, start URL, offline shell, service-worker stamp | Wave 5 planned, not executed (`docs/23:265-279`; `docs/27:57,59`). Build gate green. Stamp is `sha256(built app)[:12]`, never hand-written; `index.html`, `nahled/index.html` and `sw.js` are build output. Vercel dry-run pending. | not run, except the build gate |
| Accessibility, including a separate 44x44 target measurement | `accessibility` exit 0, 11.6 s on an older legacy artifact (`00-orchestrator-state.md:306-308`); `search-clear` exit 0 on a DOM independent fixture (`95-a11y-react.md:29-36`). projdi measured 337 touch targets on 12 kinds at React (`00-orchestrator-state.md:585-587`). A distinct 44x44 gate for button, switch, checkbox, radio and segment is still unwritten. | gate met on older artifact, 44x44 unmet |
| No invented business data and no local business storage | `fikce` exit 0, 0 invented records (`react-first-gates.log:7-8`), earlier 0 on the legacy artifact (`37-cheap-gates.md:42`). One in-memory `db`, all writes through `zmen()` into the Supabase queue, no business data on disk (`docs/27:75-77`). Re-check on the final build. | met on older artifact |
| Licence exclusions (Highcharts, Framer Marketplace) | Highcharts Standard License with an explicit AI-agent clause and Framer Marketplace with no outside-reuse terms are excluded from pasted code; only behaviour patterns are reimplemented in SVG and CSS (`docs/23:344-360`; `00-orchestrator-state.md:478-481`). MUI Dashboard is a structural blueprint, not pasted code (`docs/31-template-adoption.md:294-334`). This is a recorded decision, not a gate assertion. | met as a decision |
| Merge policy preserves separate contributions | Merge PR 36 with `gh pr merge --merge` (merge commit), never squash; all 180 plus commits then remain separate contributions (`00-orchestrator-state.md:565-579`; `145-swarm-contract.md:23-25`). No artificial PRs, issues or empty commits. Private contributions visibility is the owner's account setting. Attach the final commit count before merge and the contribution evidence after merge. | policy recorded, not executed |
| Production deployment | No deployment performed or authorized (`docs/23:422-423`; `docs/27:59`). Owner action with `VERCEL_TOKEN`; the Vercel build itself does nothing. | not run |

## 3. Measured gate results on isolated artifacts

All runs used one `flock /tmp/papayai.lock` and isolated `PAPAYAI_OUT`,
`ETALON_OUT`, `SKEU_OUT` and `PRETEK_OUT`; exit codes were read directly, never
through a pipe. The artifact changed repeatedly during this work, so these are
different artifacts at different HEADs, not one final build. Re-run every row
on the final artifact.

| Gate | Exit | Duration / detail | Artifact HEAD | Evidence |
| --- | --- | --- | --- | --- |
| build | 0 | 2.8 s, no invented data; earlier 2.1 s and 2.4 s | React artifact | `react-first-gates.log:5-12`; `00-orchestrator-state.md:136` |
| fikce | 0 | 2.6 s, 0 invented records; earlier 2.3 s and 2.5 s | React artifact | `react-first-gates.log:5-12`; `30-gate-sequence.md:102` |
| vstupy | 0 | 57.4 s; negative control finds all six patterns after restoring `el.id` priority; earlier 1 with a failed negative control | 854511b | `00-orchestrator-state.md:555`; `95-a11y-react.md:58-78` |
| prazdno | 0 | 57.1 s; 22 states, 10 pixel contrasts; earlier 1 with three 1.34:1 action findings | 31be716; earlier artifact at 95 | `00-orchestrator-state.md:557-559`; `95-a11y-react.md:38-56` |
| search-clear | 0 | 1.9 s final, 1.1 s baseline; 9 checks on a DOM independent fixture, not retargeted | React artifact | `95-a11y-react.md:10,22-36` |
| ui02-ack | 0 | twice in a row, second run 14.5 s, no console errors | legacy targets, earlier artifact | `00-orchestrator-state.md:412-418` |
| ui02-vazby | 0 | 16.8 s, 33 assertions, no console errors | legacy targets, earlier artifact | `00-orchestrator-state.md:405-411` |
| shoda | 0 | 131.2 s, strict mode, 41 screens, 0 differences, no D69 exceptions | money parity artifact, 35a73ba | `shoda-shapes-gate.log:5-10`; `00-orchestrator-state.md:583-584` |
| vzhled | 0 | 23.6 s, light and dark OK; D74 dark topbar pin retargeted | React artifact | `127-vzhled-topbar-pin.md:41-49` |
| stul | 0 | 340.2 s, 410 measurements, 0 problematic, 0 surface differences, both D70 exceptions matched | AppShell tabbar fix artifact | `136-desktop-tabbar.md:22-37` |
| pipeline | 0 | 17.1 s, 8 cases, `failures: []`, hash `b9f4af9e...` | React artifact | `139-pipeline-layout.md:30-49` |
| pretek | 0 | 263.9 s, 0 findings classes A to F, 30 views, 2 combinations, 3 widths, no console errors | HEAD moved f0391a0 to 7edfb93 mid run | `140-pretek-deadkeys.md:23-38` |
| layer | 0 | 145.2 s, glass only in the functional layer, content layer without glass; subset 144 stopped at material | build-react-apple, subset 144 | `144-gates.log:4,10` |
| sklo-na-skle | 0 | 143.8 s, no glass element has a glass ancestor, 12 measurements without glass | build-react-apple, subset 144 | `144-gates.log:5,11` |
| material | 0 | 140.9 s, 0 fills outside the dictionary (was 132), checks A and C 0, 164 measurement cells, negative control passed | build-react-apple, 157 | `157-material-fills.md:53-62`; `154-material-react.md:30,44` |
| prominence | 0 | two runs after the D76 rebaseline: 143 s (runner 143.4 s) and 142 s (runner 141.6 s), 82 keys, 0 pairs over the ceiling; the rebaseline write run itself was exit 1 by design | build-react-apple, 158 | `158-prominence-rebaseline.md:42-64`; D76 at `docs/rebuild/decisions.md:506` |
| seo-public-bootstrap seo-public seo-public-feed seo-public-view seo-public-artifact seo-public-browser seo | 0 | 823 ms, 138 ms, 73 ms, 47 ms, 1.2 s, 9.1 s, 1.3 s (142 checks); `seo-public-browser` reached for the first time, 16 pass / 0 fail across 320/390/768/1440, both skins and both auth modes | build-react-apple, 155 | `155-seo-react.md:64-87` |
| runner helper helper-testy lihunt lihunt-testy tym ios store | 0 | 60 ms, 79 ms, 7.1 s, 51 ms, 16.0 s, 532 ms, 114 ms, 6.3 s; BATCH_EXIT=0, all eight green | build-react-apple, 152 | `152-contract-gates.md:36-49` |
| pipeline-zdroj | 0 | 16.9 s, geometric branch, the only green member of the pipeline family; sha256 `b9f4af9e...` | build-react-apple, 148 | `148-pipeline-family.md:70-76` |
| projdi | 1 | 200.7 s, 7 to 3 failures, no console errors; three unmeasured static repairs and a final re-measure still pending | React artifact at 137 | `137-projdi-seven.md:58-88`; `135-d75-obsolete-draw.md:25-41`; `141-promises-overdue.md:41-46`; `142-deadlines-people.md:36-48` |

Project gates below were measured on older legacy or single renderer artifacts
and must be re-measured on the final React build. They are history, not release
evidence.

| Gate | Exit | Duration / detail | Artifact HEAD | Evidence |
| --- | --- | --- | --- | --- |
| runner | 0 | 63 ms | 15fd266 | `37-cheap-gates.md:40` |
| session | 0 | 102 ms | 15fd266 | `37-cheap-gates.md:43` |
| storage-privacy | 0 | 120 ms | 15fd266 | `37-cheap-gates.md:44` |
| accessibility | 0 | 11.6 s after sheet focus fix; earlier 1 at 10.6 s | 68df1c3, earlier 15fd266 | `00-orchestrator-state.md:306-308`; `37-cheap-gates.md:45,57-59` |
| gh-session | 0 | 91 ms | 68df1c3 | `41-skipped-gates.md:35` |
| odkaz-guard | 0 | 33 ms | 68df1c3 | `41-skipped-gates.md:36` |
| undo | 0 | 38 ms | 68df1c3 | `41-skipped-gates.md:37` |
| typo | 0 | 6.3 s, 60 measurements, 0 failures; empty stage now fails | f64496a | `52-typo-retarget.md:22-23` |
| elevace | 0 | 10.6 s | 5c02ecd | `46-visual-gates.md:37` |
| grafy | 0 | 5.7 s | 5c02ecd | `46-visual-gates.md:38` |
| soucastky | 0 | 914 ms | 5c02ecd | `46-visual-gates.md:39` |
| dat-cas | 0 | 932 ms | 68df1c3 | `42-sql-gates.md:34` |
| li-backend-discovery | 0 | 922 ms, 52 checks | 68df1c3 | `42-sql-gates.md:36` |
| li-backend-secrets | 0 | 822 ms | 68df1c3 | `42-sql-gates.md:37` |
| li-worker-contract | 0 | five consecutive runs: 921, 921, 959, 904, 941 ms, 99 checks each; earlier 1 was a fixture timing flake | 6a2e366 | `45-sql-flake-fix.md:41-47`; `42-sql-gates.md:35` |

The runner stops at the first non-zero (`prime/brany.js:397-405`). In batch 138
the nine Apple/geometry gates were not reached after `pretek` failed
(`138-apple-geometry.md:14-16`); in batch 130 only `pipeline` ran before the
stop, leaving `pipeline-zdroj`, `pipeline-navigation`, `pipeline-responsive`,
`shoda-pipeline`, the seven `seo-public*` gates, `typo` and `seo` unrun
(`130-typo-pipeline-seo.md:27-33`). Since then the seven SEO gates plus `seo`
were measured green in 155 (`155-seo-react.md:64-82`) and `pipeline-zdroj`
green in 148 (`148-pipeline-family.md:76`); `pipeline-navigation`,
`pipeline-responsive` and `shoda-pipeline` remain red
(`161-pipeline-hooks.md:9-15,84-130`), and `typo` was measured green on an older
legacy artifact (`52-typo-retarget.md:22-23`) but was not part of the newer
React subsets. An unrun gate is not a green gate.

## 4. Known red or unverified items

Each item is a node with an owner and a next action. A red gate is not reported
as green.

| Item | Owner node | Next action | Evidence |
| --- | --- | --- | --- |
| `projdi` last measured red, exit 1 at 200.7 s, three findings; three static repairs since are unmeasured, final re-measure still pending; one real `druhy vzhled` hard-border contrast at 1.00:1 remains | projdi owners and integrator | Build once, then measure `projdi` on the final artifact; close the hromadka MUI Tab hard edge in CSS without adding `VYJIMKY_PLOCHA`, keeping the 3:1 bar. | `137-projdi-seven.md:58-88`; `141-promises-overdue.md:41-46`; `142-deadlines-people.md:36-48` |
| Apple/geometry gates have no final build result; `layer`, `sklo-na-skle`, `material` and `prominence` are green only on older artifacts, `role` red with 132 real findings and `Pipeline.jsx` pending, `d61` red on the 264 px sidebar, `hit`, `mezery` and `kompozice` not reached | Apple gate owners, React workspace owners and GATE | Finish the React Select fixes, then run `layer sklo-na-skle material prominence hit role d61 mezery kompozice` on the final single artifact, with unchanged thresholds, no dead keys and no hand-written ratchet. | `144-gates.log:4-18`; `157-material-fills.md:53-62`; `158-prominence-rebaseline.md:23-82`; `156-role-controls.md:50-82`; `160-select-a11y.md:32-56`; `161-pipeline-hooks.md:9-15` |
| `role` measured red, 132 real accessibility findings on MUI Select controls; static fixes proposed across eight React workspaces, `Pipeline.jsx` still pending | React workspace owners and integrator | Complete the native Select fixes including `Pipeline.jsx`, then measure `role` on the final build with the same roles, names, AX assertions, thresholds and negative control; do not treat the static fix list as a green. | `156-role-controls.md:50-82`; `160-select-a11y.md:32-56` |
| Prominence rebaseline D76 recorded and passed twice on an older artifact, but no final re-measure | Prominence owner and integrator | On the final single build run `prominence` twice without `PROMINENCE_ZNOVU`, keep 82 keys and zero pairs over the ceiling, and attach both exit codes; no hand-edited ratchet. | D76 at `docs/rebuild/decisions.md:506`; `158-prominence-rebaseline.md:23-64` |
| Pipeline family `pipeline-navigation`, `pipeline-responsive` and `shoda-pipeline` red; `pipeline-zdroj` green only on an older artifact | Pipeline and renderer owners | Resolve the 12 remaining scoped-total and numeric-phase failures in `Pipeline.jsx`, then re-run all three gates on the final build without removing assertions. | `148-pipeline-family.md:70-81`; `161-pipeline-hooks.md:9-15,84-130` |
| Full 95 gate manifest never green twice on one build | GATE and integrator | After all single gates are green, build once and run the full manifest twice in a row under the lock with isolated outputs; read exit codes directly, allow no `*_ZNOVU` and no hand-rewritten ratchet. | `00-orchestrator-state.md:215-217,574-579`; `145-swarm-contract.md:45-49` |
| Every green in section 3 is on an older artifact | GATE and integrator | Re-run the whole batch on the final React build; single results and small subsets are not release evidence. | `95-a11y-react.md:4-5`; `130-typo-pipeline-seo.md:4-6`; `138-apple-geometry.md:7`; `144-gates.log:1-5`; `155-seo-react.md:64-82`; `157-material-fills.md:51-62` |
| Batch 130 gates unrun after the first non-zero; the SEO family and `pipeline-zdroj` have since passed on older artifacts | GATE | Re-run `pipeline-navigation`, `pipeline-responsive`, `shoda-pipeline`, `typo` and the whole SEO family on the final build; an older green does not clear a gate. | `130-typo-pipeline-seo.md:27-33`; `148-pipeline-family.md:76`; `155-seo-react.md:64-82`; `52-typo-retarget.md:22-23` |
| Separate 44x44 accessibility measurement is unwritten | A11Y | Add a deterministic test for button, switch, checkbox, radio and segment families; do not raise the 28x28 gate. | `docs/23:235-238`; `docs/27:137` |
| `vzhled` content assertion expects a legacy sentence absent from React Settings | VZHLED owner | Confirm the measured React sentence and retarget the pin without lowering the assertion, then re-run. | `00-orchestrator-state.md:561` |
| Five inert React strings remain, including one live `data-public-seo-first-run` marker in a root div | NAV per the roster | Migrate the marker before deleting the root div; removal is an owner decision, not renderer cleanup. | `docs/23:129-135,374-377`; `00-orchestrator-state.md:79-85` |
| Template adoption is a plan, not an executed screen wave | DS, COMP and the screen owners | Apply the MUI Dashboard blueprint through `preview/ui/` with one writer per file, re-measuring the gates each step. | `docs/31-template-adoption.md:336-368`; `145-swarm-contract.md:33-43` |
| Open owner decisions from the earlier plan | Owner via ORCH | Record a written decision or declared exception for appearance control, the `--sk-*` glass vocabulary and deployment credentials; no gate is loosened. | `docs/23:58-70`; `docs/27:133-138` |
| Commit integrity and stale snapshots | ORCH | Commit file-specific changes only, never stage generated `.ua` artifacts. Snapshot figures naming D67, HEAD `732b1e7` and 64 commits, and HEAD `a3bface` with 164 commits, are stale; this document records at least 180. HEAD moved from `c78e1bf` to `b2f04d1` during this pass, so attach the final count before merge. | `00-orchestrator-state.md:54,87-89`; live `git log` |
| Merge policy not yet executed | Integrator | Merge PR 36 with `gh pr merge --merge` only after two full green manifest runs on one build; a squash would collapse all 180 plus commits into one contribution. Record the final count and later contribution evidence. | `00-orchestrator-state.md:565-579`; `145-swarm-contract.md:23-25,45-49` |

## 5. Deployment boundary

- Credential: `VERCEL_TOKEN` is held by the owner. No agent pushes to production
  or claims a deployment it did not perform (`docs/23:69-70,377`;
  `docs/26:315-316`).
- Promotion: manual, by the owner, after the release candidate and its evidence
  are reviewed. No workflow runs `prime/brany.js`; `npm test` is one gate, not
  the manifest, and the Vercel build itself does nothing. Merge only as a merge
  commit, never squash (`00-orchestrator-state.md:565-579`).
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
| Merge as merge commit confirmed, never squash |  |
