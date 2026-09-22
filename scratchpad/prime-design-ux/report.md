# Prime design: shared UX changes

Integration note: the parent rebuilt the app and confirmed 3/3 tests with
`--built`. See docs/rebuild/prime-design-review.md for final integration evidence.
Logs and screenshots named below remain local evidence, not committed artifacts.

Owned and changed:
- preview/povel.js
- preview/app.js
- preview/ux-states-test.js (new)

Changes:
1. IME composition does not consume palette navigation or execute a command. Includes the legacy keyCode 229 fallback.
2. A persistent visually hidden status outside the listbox announces No matches. It clears when results return. Existing visible empty state stays unchanged.
3. Shared dialog textarea uses aria-labelledby pointing to the existing visible sheet title. Entered values no longer remove the field name.

Evidence:
- red.log: exit 1, 3 tests failed for the intended missing behavior before implementation.
- green.log: exit 0, 3 passed, 0 failed, no browser page errors, 2409.7 ms test runner duration.
- source-checks.log: fresh syntax checks for all 3 files and git diff --check exited 0. The documented _pomlcky.py helper is absent (original check exited 2); a direct Python scan of the 3 files found zero forbidden code points.
- Tests load current povel.js/app.js into the existing bundle in memory. Network is blocked with sit.js before navigation. No built file is written and no production data is created.

Command:
PLAYWRIGHT_PATH=/Users/dawe/Developer/Claude-Projects/Papayai/node_modules/playwright node --test preview/ux-states-test.js

No build, full suite, commit or deployment. Actual screen-reader audio is not tested; the live region and accessible name are verified in Chromium. Focus timer and form validation were deliberately left unchanged. Integrator should run graphify update once after merging concurrent source edits; this child did not modify shared graph outputs.

Final artifact mode: `node preview/ux-states-test.js --built` skips source replacement entirely. The integrator runs it after the build. Source mode rechecked after adding this option: green-with-built-option.log, exit 0, 3/3 passed.
