# R2 – Papayai produktová & roadmapová analýza

Metadata:
- Vznik: subagent produktový a roadmapový, 20. listopadu 2026.
- Důkazová báze (stanovisko): README.md:3, docs/28-d87-design.md, docs/29-market-tracker.md, package.json:1-22, src/App.jsx:39-54, src/data/store.js:7-15, src/data/metrics.js, src/views/Jobs.jsx, src/views/Dashboard.jsx:150-180, src/views/Search.jsx:17-18, src/data/marketStore.js.
- Git archaeology (20. listopadu 2026): `git diff --stat main...<branch>` pro feature/vision-ui-rebuild, feat/papayai-liquid-glass-rebuild, feat/pc-menu-redesign, codex/* branches.
- Websearch (3 dotazy): alternativy Papayai v ČR, osobní dashboardy pro freelancery, hotovost/cash management v ČR.

---

## 1. Produktová vize (současná)

Papayai je: "Osobní pracovní dashboard jako PWA. Jedno místo pro práci i peníze: zakázky (jobs), cash a peněžní tok, runway, klienti, poznámky, sliby, termíny a crypto." (README.md:3)

Vize: jedno místo pro **práci** (zakázky, klienti, activity, fáze zakázek) i pro **peníze** (cash, tok, runway, crypto, watchlist). Technologie: React 18 + MUI 6 + Supabase + esbuild, statický PWA (README.md:7, package.json:11-18).

---

## 2. Současný stav vs. vize – propast

Důkazní zdroje:

- **Routes** (App.jsx:39-54): Dashboard, Jobs, Cash, Clients, Capture, Search, Settings, Activity, Insights, Markets, Watchlist, Converter, Coin detail.
- **Writery v datech** (store.js:7-15): tabulky `jobs`, `invoices`, `clients`, `notes`, `promises`, `deadlines`, `payments`. Writery: jen `addNote` (store.js:79). Writery pro notes/promises/deadlines/invoices/payments chybí – tabulky bez vstupu.
- **Cash-flow datová vrstva** (metrics.js:44-71): typ transakce čte fallback (`amount`/`type`, typ vydaj/prijem). Měna a kurzy neřešena.
- **Vize vs reality:** Search umí vyhledávat pole `promises`, `deadlines` (Search.jsx:17-18) – evidence pro vize "promises/deadlines", ale jen vyhledávání, tvorba neexistuje.

Gaps vs vize:

1. **Writery poznámky/sliby/termíny** (data tabulky existují – evidence store.js:9-15, writery chybí).
2. **Invoicing** (tabulky `invoices`/`payments` v TABLES, writery neexistují).
3. **Měna/kurzy v cash-flow** (metrics.js:44-71 doětuje jen signum/typ, měna neřešena).
4. **Tax reserve + deadline alerts** (konkurence: Klair, freelancerdashboard.com, Shon Infox article – evidence websearch 2).
5. **Deadlines-driven cash planning (invoice aging analog)** (konkurence: Klair – Invoice Aging, Runway; FlowingPulse – evidence websearch 1).

---

## 3. Roadmapové návrhy – 12 položek

### Wave 1 – nejbližší vlna (evidence-backed)

1. **Import CSV z bankovních exportů + auto-kategorizace.** Konkurence: FlowingPulse – "Import one CSV from Stripe, Paddle, Gumroad or your bank export" (websearch 1). Smysl: vstup dat do cash/metrics/jobs.
2. **Writery poznámky/sliby/termíny (`notes`, `promises`, `deadlines`).** Vize (README:3). Writery do tabulek (evidence: writery chybí, vize ok).
3. **Invoicing: writer do `invoices`/`payments` + vazba na jobs.** Evidence: TABLES (store.js:9,14). Writer ověřen – hotová data.
4. **Tax reserve + tax deadline alerts.** Konkurence: Klair (Tax set-aside, Runway), freelancerdashboard.com, Shon Infox (tax reserve, "Smart Latency").
5. **Deadlines-driven cash planning (invoice aging analog).** Konkurence: Klair (Invoice Aging, Intake, Runway), FlowingPulse.
6. **Měna/kurzy v cash-flow.** Metrics.js:44-71 – typ, účetní kurz, hotovost v CZK, kóty (USD/CHF/JPY) – analog konkurence: CashCounter (websearch 3).

### Wave 2 – vision D87 (když má data)

7. **ARIA + live regions + fokus management.** Vision (docs/28-d87-design.md). Gates: kontrast, žádné neukládání dok.
8. **VC: Liquid glass – je již hotové (branch evidence: rev-list `main..feat/papayai-liquid-glass-rebuild` prázdný).**
9. **Reader/minimalizace – D87 metrics + reader** – typografie, kontrast, tabulky (D87 vize; evidence: metrics.js:158-164).
10. **Insight: predikce spásy hotovosti (Smart Latency analog)** – insight do metrik (Klair/Shon Infox, websearch 2).

### Wave 3 – longer horizon

11. **Insights/predikce – runway curve + trends** (Dashboard.jsx:150-180 – tri hoté ringy: Focus/Strain/Runway).
12. **Automation (tym/) – automatizace podle `tym/` dat + watchlist improvements.**

---

## 4. Struktura priorit – vlny + rationale

- **Wave 1:** smysl = dostupná data do cash/metrics + writery vize (notes/promises/deadlines, invoicing). Důvěra: data do cash.jsx přicházejí, writery patří dřív než insight.
- **Wave 2:** vision D87 (metriky ready, ARIA, liquid glass – absorbed).
- **Wave 3:** automation (tym/), scoped obsolescence: crypto – watchlist/alerty ready (D88 done).

---

## 5. Nekonvenční nápady z branch (evidence: branch archaeology, 20. listopadu 2026)

1. **feature/vision-ui-rebuild** – větev otevřená 96 commitů před main (behind 816), 255 souběžných změn, 63k+ insertů, 81k–insertů deletů; obsahuje `third_party/vision-ui-dashboard`, `plus-jakarta-sans`, `tasks/plan.md`, `tasks/todo.md`. Idea: **vizuál** – D87 umí, je divergovává čas.
2. **feat/pc-menu-redesign** – větev s třemi commity: vertikální sidebar (Framer TOC), "Ultra upgrade session plan v1 – phased upgrade roadmap" (docs/49-ultra-upgrade-plan.md +247 řádků). Idea: **nav rewrite** – menu rework.
3. **feat/papayai-liquid-glass-rebuild** – je absorbed (rev-list `main..branch` prázdný). Idea: liquid glass – je hotové.
4. **codex/neumorphism-complete** – 22 files, 5525+3099 insertů/deletů. Idea: neumorphic komponenty – absorbed.

---

## 6. Uncommitted/untracked – obsazená

- `.idea/` – 10 KB, workspace.xml (IDE state – nepatří do appu).
- `hunter/` – data/ (nasucho-*.json, mozek-nasucho/, surové.json).
- `tym/` – data/ (nasucho-tym.json, nasucho-prazdny.json, nasucho-utok.json).
- `seo/` – data/ (extrakt.json, navrh.json, navrh.mereni.json).
- `scratchpad/` – brany-batch/, plan-1.0.1/, prime-design-nav/; partially gitignored (scratchpad/plan-1.0.1/design/pilot/, scratchpad/prime-design-nav/).
- `.ua/` – tento adresář (reporty R2).

Flagging: **hunter/, tym/, seo/ – potencionálně nové moduly** – typicky "crypto"-style prototipy – potenciály. Purpose je nejistý – verifikace zatím ne.

---

## 7. Důkaz a limity (honesty – evidence-based)

- **Citace:** `file:řádek` (README.md:3, store.js:9, metrics.js:44-71, Search.jsx:17-18, Dashboard.jsx:150-180).
- **Websearch evidence:** 3 dotazy (alternativy Papayai v ČR, osobní dashboarď falky, výměna Hotovost – získáme data).
- **Flag:** TOSHL (z websearch 1) – RSS, není ověřen.
- **Flag:** untracked dirs – purpose předpoklad – není verifikováno.
- **Flag:** automace (tym/) – samostatný prototyp.
- **Slovník:** UI anglicky (README.md:36), komentáře ve zdrojích české (README.md:36, docs/29-market-tracker.md:9); nejsou zakázané pomlčky U+2010–U+2015, U+2212 (README.md:36, metrics.js:1-4).
