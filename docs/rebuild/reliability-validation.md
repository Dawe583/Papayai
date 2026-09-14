# Reliability implementation validation

Implementation baseline: `1eaefff902315906ec117fc1339eb6c2ec375995`.
Runtime implementation: `6a6798af843eb66ff8d93508f4a04b15d7010387`.
Review: [draft PR #4](https://github.com/Dawe583/dsakapp/pull/4).

## Focused acceptance checks

`npm test` passes locally and on both Windows and Ubuntu in
[CI run 34906965538](https://github.com/Dawe583/dsakapp/actions/runs/34906965538).
This checks deterministic generated outputs; persistence and late-response races;
loading, failure and sign-out states; the actual Jobs migration in PGlite with
authorization roles and two client instances; GSC site isolation and legacy
assignment; and browser flows at 402px and 1440px.

Browser assertions cover signed-out totals being withheld, sign-in returning to
the selected view, loaded empty totals, retry after an initial download failure,
pending save status, keep/discard sign-out, server-version conflict resolution,
separate file imports and no horizontal overflow or browser exceptions. A DOM
mutation check prevents the status poll from needlessly rewriting unchanged UI.

Jobs checks cover stale updates/deletes, idempotent retries after lost responses,
new edits during an in-flight request, delete during creation, legacy write
rejection, and denied anonymous/non-member access. PGlite serializes requests;
hosted simultaneous connections and PostgREST remain release checks.

## Broader gates

Gallery, component and collector groups pass in the immutable CI run above.
The local desktop layout gate covers 41 screens, five widths and two skins:
410 measurements, zero problems and zero phone/desktop surface differences.
Both strict geometry modes also pass locally.
The CI desktop layout gate likewise passes all 410 measurements. However, both
CI strict geometry modes report Calendar row heights of 81.4px on phone versus
68px on desktop (two rows in each skin). This cross-environment discrepancy is
unresolved; it is not counted as a passing gate or proven to be inherited.

The CI walkthrough passes all 65 actions, 27 screen checks and its empty-app
checks. Its first batch of 30 out of 1,000 clients takes 542 ms, exceeding the
existing 500 ms limit. The limit is unchanged and the job correctly stays red.
An unchanged-main local walkthrough reproduces this failure at 686.2 ms, with
all 65 actions passing. These measurements establish the inherited failure;
they are not a controlled performance comparison between operating systems.
The local overflow gate also passes with zero problems.

Existing surface ratchets also report failures. An unchanged-main comparison
reproduces the spacing-utilization failures in Deadlines, SEO, Leads, Sends,
Accounts, Replies, Automation, Pipeline and Client plus. A new empty SEO metadata
paragraph initially added a 28px gap; hiding the empty paragraph corrected that
regression without changing any stored thresholds.
The unchanged-main composition comparison reproduces the other local failures.
It also exposed a new line-height in the optional SEO period disclosure; the
follow-up reuses the existing 28px panel rhythm. `node preview/kompozice.js seo`
then passes all three widths with no ratchet regressions. Final `npm test`
passes again after this CSS change and rebuild.

The completed CI surface group passes overflow but fails spacing and composition.
Its failure list differs from Windows, including Component library spacing and
several density measurements. Those additional Linux differences have not been
baseline-proven and remain unresolved. The earlier CI run predates the final SEO
line-height correction; the pushed follow-up triggers a fresh run.

Local collector failures are platform-specific: a Unix fake executable in the
lead collector and an executable-bit assertion in the native packaging check.
The tracked script mode is 100755 and the whole collector group passes on Linux
CI. A local material audit run crossed a rebuild and was invalidated by its SHA
guard; the immutable CI component run passes.

The chart test now waits for opacity to reach the value its assertion requires
and reads SVG dimensions atomically while ResizeObserver may replace the node.
The targeted chart test passes with the same opacity and geometry assertions.

## Release boundary

No hosted database migration, production deployment or merge has been performed.
Follow the coordinated migration, authenticated two-device verification and
rollback guidance in [reliability.md](reliability.md). Keep this PR in draft while
the broader failing gates are unresolved. No thresholds or branch protection
settings were weakened.
