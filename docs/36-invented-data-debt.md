# Invented data debt: standalone finder versus the `fikce` gate

Status: evidence record only. This document makes no decision for the owner and changed nothing outside itself. The two example strings were left untouched.

## 1. Exact commands, outputs and exit codes

### Standalone finder, measured in this worktree on 17 November 2026

Command:

```
python3 preview/fikce.py
```

Output:

```
/Users/dawe/Developer/Claude-Projects/Papayai/.worktrees/feature-apple-hig-legacy/docs/09-agent.md:413  mail  'info@firma.cz'
/Users/dawe/Developer/Claude-Projects/Papayai/.worktrees/feature-apple-hig-legacy/tym/vzorek/odpovedi.js:34  mail  'david.sak@priklad.cz'
prohledano souboru: 362
vymyslenych zaznamu celkem: 2
```

Exit code: **1**.

The no-argument form walks `preview`, `docs`, `hunter`, `tym`, `seo` and `.github`, takes `.js`, `.jsx`, `.html`, `.py`, `.md` and `.json`, skips names starting with an underscore and any path containing `lenis` or `motion` (`preview/fikce.py:92-99`), and exits 1 when it counts at least one finding (`preview/fikce.py:100-103`). Both addresses match the `mail` shape at `preview/build.py:85`. Neither is in `POVOLENE` (`preview/build.py:104-117`), so both are reported. No other shape fired.

### The `fikce` gate, recorded evidence and scope computation, not re-run here

Gate definition: `{ klic: 'fikce', prikaz: 'python3', argumenty: ['preview/fikce.py'], rozsah: souboryFikce }` (`prime/brany.js:71`). The runner appends the paths returned by `souboryFikce()` as arguments, so the script receives an explicit file list instead of no arguments.

Recorded gate run in the tracked `scratchpad/brany-batch/stav.json`, timestamp 2026-10-01 22:40: field `kod` is `0`, the last stdout line is `vymyslenych zaznamu celkem: 0`, duration 2.1 s. The matching gate output file kept in the main worktree scratchpad, `scratchpad/brany-batch/fikce.txt` (an untracked artifact), holds:

```
prohledano souboru: 152
vymyslenych zaznamu celkem: 0
```

Exit code: **0**.

`souboryFikce()` (`prime/brany.js:235-256`) passes only `index.html` and `nahled/index.html` when present, plus `.js`, `.html` and `.css` files directly inside `preview`, `preview/screens` and `preview/moduly`. Recomputing that function's logic against this worktree without running any gate gives 158 files in scope, with no `docs/` path and no `tym/` path. That is the entire discrepancy: both strings live in `docs/` and `tym/`, which the gate never opens. The count 152 belongs to the recorded 1 October 2026 run; the current scope of 158 files is computed, not measured by a fresh gate run, because this task was explicitly told not to run gates.

## 2. Why these strings are example data, yet still forbidden as invented records

`docs/09-agent.md:413` sits in a legal research section about cold e-mail law: "Ani `info@firma.cz` není volná adresa." The address is a generic illustration of a company mailbox, not a record of any client of the owner.

`tym/vzorek/odpovedi.js:34` defines `const MAIL = 'david.sak@priklad.cz';`. The file header says foreign text in the fixture is deliberately nasty, a prompt, a script tag, a mail, a dash, quotes and a branch name with diacritics, so that a chain which starts copying headings is caught (`tym/vzorek/odpovedi.js:1-18`). `priklad.cz` is Czech for "example.cz". The value is a sentinel that must never reach `tym.json`, not a business record.

The repo rule still forbids invented records in committed text. The guard was written after the owner's instruction of 3 September 2026, quoted verbatim at `preview/build.py:36-39`: "vsechny vymyslena data, ktera jsem sam nezapsal uplne odstran (...) Nechci tam mit zadna fiktivni data co jsi pridal nebo vytvoril a uz nikdy tam nic takoveho nedavej absolutne." The guard watches the shape of a business record, not particular names (`preview/build.py:51-55`): a name, invoice number, order number, mail, phone or ICO in committed text counts as an invented record, because real data only comes from Supabase and fragments are designs rather than content (`preview/build.py:54-55`). Both strings have the mail shape, so the full finder reports them. Deciding whether a legal illustration or a test sentinel is a business record is a scope judgement, not a pattern error, and that is why the two commands disagree.

## 3. Options and trade-offs, owner decides

### Option A: leave as historic with a declared exception

Record here that both strings are demo data, then leave the code, the gate and both files unchanged. Trade-offs: no code churn and no gate change, but the full scan stays red at exit 1. The exception lives in prose only, so a later reader running the standalone scan still sees two findings and must read this document to understand them. A precedent for a written reason beside an allowed string exists in `POVOLENE` (`preview/build.py:102-117`).

### Option B: replace with clearly non-address placeholders

Change `info@firma.cz` and `david.sak@priklad.cz` into text that cannot match the mail pattern, for example a bracketed note instead of an address. Trade-offs: the standalone scan then exits 0 and the full-repo rule becomes literally true. This touches `docs/09-agent.md` and `tym/vzorek/odpovedi.js`, both outside this document. The tym value is also embedded in `TEXT_ISSUE` (`tym/vzorek/odpovedi.js:36`) and exported as `MAIL` (`tym/vzorek/odpovedi.js:34`, `:485`), so a change must keep the fixture adversarial while dropping the mail shape. The legal text loses a realistic example address.

### Option C: extend the gate scope

Add `docs/` and `tym/`, and any other text directories the owner wants covered, to `souboryFikce()` so the gate sees the same surface as the no-argument finder. Trade-offs: widening coverage matches the rule that gates are added rather than loosened, but the current build goes red until the two strings are replaced or allowed. Pulling whole directories into a scanner invites prose false positives and slows the gate. It also edits a gate definition, which this task was told not to touch.

## 4. Recommendation and what scope extension would require

Smallest honest action: take Option A for now. Record the discrepancy and its reason here, change nothing else, and state plainly that the full-repo finder is red at two findings while the shipping app and gallery scope is green at zero. Nothing is hidden and no gate is altered to erase a finding. If the owner later wants the no-argument scan green, Option B is the smaller code change and Option C is the larger one.

If the gate scope is extended, all of the following must change together:

- `souboryFikce()` must add the chosen directories while keeping the underscore-prefix skip, the `lenis` and `motion` skips and the extension filter (`prime/brany.js:241-254`).
- The two strings must first become non-matching placeholders or be entered into `POVOLENE` with a written reason each (`preview/build.py:104-117`), otherwise the gate fails on its next run.
- The gate description at `prime/brany.js:72`, currently "kde leží vymyšlené záznamy v appce a v galerii", must be updated to describe the wider scope, since descriptions are part of what the runner records (`prime/brany.js:71-72`).
- The full manifest must then return zero twice in a row on one build, with no `*_ZNOVU` and no hand-changed ratchet, per the repository definition of done.
