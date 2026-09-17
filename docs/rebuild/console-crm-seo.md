# CRM and SEO console rebuild

Scope: preview/moduly/40-obchod.js, preview/moduly/41-seo.js,
preview/crm-console.css, screens 17-klienti, 19-nabidky, 20-sliby,
45-pipeline, 46-klient and new 50-seo. Targeted CRM/SEO assertions in
preview/projdi.js were updated with the integrator's explicit allocation.
No shared build, backend mapping, chart engine or generated file was edited.

## Delivered

- Relationships is a searchable directory with an actionable side rail.
  Client cards link to the full client workspace.
- Pipeline is a horizontal six-stage working board, with stage changes,
  follow-up planning, outcomes and a real proposal draft form.
- Proposals has a separate register, five state filters and decision context.
- Promises has its own commitment queue, today filter and due/completed context.
- The client workspace includes contact add/edit/remove, contact links,
  service agreement and rating editing, consent update, diary, jobs,
  next steps, relationship history, conversion trail and saved site audit.
- SEO is an independent root with six internal sections: performance,
  client audits, keywords, content, backlinks and AI visibility.
  Performance imports the existing Search Console CSV formats, retains
  independent daily/query tables, filters queries, and charts the selected
  metric and period. Gaps stay null.
- Keyword updates retain measurement history. Page inventory, manual
  editorial checklist, backlinks and AI observations use the existing API.
  Manual data is explicitly workspace-wide; saved audits match client sites.
- Layout uses a full-width console, raised Surface panels, inset data windows,
  working toolbars, accessible forms and responsive side rails.

All business content comes from existing data or user input. No seeded business
records were added. API mutations use the existing D.zmen or Etalon.seo paths;
the backend agent verified mappings and enabled diary persistence separately.
The integrator exposed existing ulozGsc/smazLink/smazAi functions from Radar.

## Verification

Node syntax checks for both modules and the modified projdi test passed.
git diff --check passed for owned sources.
The skill references preview/_pomlcky.py, but that helper is absent in this
checkout. Equivalent Unicode scan and the integrator's build guard apply.

Chromium smoke over the first integrated build: five roots at 1440 and 402,
all six SEO section switches, zero document horizontal overflow, zero page
errors. Screenshots: /tmp/papayai-{seo,klienti,pipeline,nabidky,sliby}-1440.png.

Chromium action checks used the existing preview/projdi.js vyrobData fixture in
an isolated browser with network blocked: search miss/reset, proposal draft,
proposal state filter, contact creation, consent toggle, keyword create/update
with history/remove and manual checklist passed; zero page errors.
This test found an agreement-save bug: synchronous D.zmen notification
restored the second field before it was read. Both values are now captured and
persisted atomically, and the repository test asserts that contract explicitly.

Latest-source retest passed all 12 logged checks, including RATING_SAVED true,
with zero page errors. The test loaded the latest 40-obchod.js and 41-seo.js
over the integrated build before entering those screens. Existing contact
records now also expose inline editing and confirmed removal. These final
contact edit/removal controls still need the integrator's full browser pass.

Full live-backend verification and the final complete gate run belong to the
integrator. No authenticated production business records were written by this
lane. Generated graph update is also assigned to integration to avoid races.

## Follow-up source audit

No browser was launched during the memory-constrained follow-up.
Fifteen Node VM checks passed against the real module source and the existing
projdi fixture: contact edit preserves id, draft markers clear only on success,
agreement uses one mutation, delete requires confirmation, cancellation keeps
the record, confirmed deletion removes only that contact, and missing/deleted
records and SEO mutation failures surface visible errors.

Lifecycle fixes: contact/agreement drafts are protected from unrelated data
refreshes; switching the client clears stale draft protection. Missing clients
clear their former heading. SEO checklist/removal failures now show an inline
error, unavailable APIs no longer silently return, filtered query emptiness
explains the filter, and open audit disclosures survive refreshed readings.

The four plain client cards had desktop height 246 versus mobile 170 because
CSS Grid stretched them to the height of the two retainer cards. Their grid
and cards now align to start and retain natural height, without clipping.
The final responsive gate must confirm the correction after the next build.

### Capability boundaries

| SEO section | Data and persistence | Current boundary |
| --- | --- | --- |
| Performance | Search Console Dates/Queries CSV, merged into seodata | Manual import, no Google OAuth/live fetch. Separate site-wide dates and partial query totals. |
| Client audits | Existing saved audit JSON matched to persisted client.web | Read-only saved crawl results; setting a site does not schedule a crawl. |
| Keywords | slova in seodata, dated position history | Manual measured position and target entry, no SERP provider polling. |
| Content | stranky and onpage in seodata | Workspace page inventory and manual checklist, not per-page automated scoring. |
| Backlinks | linky in seodata | Manual link register, no backlink index provider. |
| AI visibility | ai in seodata | Manual prompt observations, no automatic model querying. |

All six sections expose real existing data paths and explicit empty states.
Manual records and CSV data are workspace-wide, while saved audit findings
are client-specific. No automatic external capability is claimed.

## Final touch-target follow-up

The integrated gate found flat-mode client controls with 44px boxes but only
41/42px usable height due to neighbouring target edges. Client q-btn and
q-polozka controls now have 48px minimum height in both skins.
The required completion action is now the actual visible Promises checkbox,
and its test selects All promises and Everyone before measuring, so earlier
interaction tests cannot leave the measurement on the Today tab.

One focused Chromium instance, closed after testing, used the exact current
DOTYKOVE_MERENI function at 402px with the latest CSS over the integrated build.
Expanded Clients: three buttons and two rows measured 45 by 45px usable targets.
Promises: all six completion checkboxes measured 44 by 44px usable targets
despite their 20px visible square. Zero failures; the 44px requirement is intact.

SEO concentric-corner follow-up: the panel owning a direct crm-inset now derives
its radius from the actual panel padding plus the inset's preserved 18px radius.
Desktop: 46 minus 28 equals 18. Phone: 40 minus 22 equals 18. Padding remains
28/22px and nothing is clipped. Source arithmetic and diff checks passed;
the integrator runs the browser gate after rebuilding. The separate nested
chart-empty surface is owned by the chart lane.
