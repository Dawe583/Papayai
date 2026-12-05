# 44. Roadmap — design unification, kontrast, C2, CPU (2026-12-05)

> **Autoritativní stav je `tasks/full-app-graph.yaml`.** Tento dokument je
> čitelný souhrn, ne druhý tracker. Když se liší, vyhrává task graf. Související:
> `docs/43-design-unification-audit.md`, `docs/42-c2-approve-live-checklist.md`,
> `docs/34-product-architecture-and-roadmap.md`, `docs/38-next-modules-analysis.md`.

Worktree `feature/sync-portal-next`, HEAD `a7753251`, `npm test` **1402/1402 +
18 bran**, `node build.mjs` OK. **Single-owner workspace** (docs/35); team mode
mimo scope. Žádné live Supabase změny, žádný push bez povolení.

## Cíl

Kompletní sjednocení designu na jediném token systému + poctivý vizuální upgrade
**bez** rozbití funkce, **plus** dávkový konec inline stylů, **plus** WCAG AA
kontrast napříč 6 paletami × dark/light × povrchy, **plus** dokončení C2 LI
control surface živě (doděláno lokálně, čeká na staging), **plus** udržitelné
CPU limity. Nic není vyhlášeno „kompletně" bez verifikace.

## Fáze

### F1 — Token sjednocení (✅ hotovo, důkaz)
`DESIGN-UNIFY-01`. `tokens.css` jediný zdroj; `themes.css` palety; `themeData`
D99; `--error` alias; opravené hardcoded/zelené/špatné fallbacky; `#f97316`→
`--warning`; PWA `mobile-web-app-capable`; prefers-reduced-motion; focus-visible;
tabular-nums; `color-scheme`. **1402/1402 + 18, build.**

### F2 — Dávkování inline stylů `DESIGN-UNIFY-02` (in_progress)
~283 `style={{` → **107**, **24+ verifikovaných dávek**. Viz detailní plán
`docs/45-plan-design-unify.md`. Pravidlo: statické→třída; dynamika→`style={{
"--x": v }}` + třída / `className` toggle; nikdy smazat; `npm test`+build+
konzole po každé; bounded revert. **Ne „hotovo" — zbývá 107 dynamických.**

### F3 — Kontrast WCAG AA `DESIGN-UNIFY-04` (in_progress)
Živě přeměřeno (WCAG luminance, Playwright). `text-3`, `on-accent`, `on-danger`
**≥4.5 ve všech 6 paletách × dark+light (`skeuo`); `combosFailingAA 0/12`.**
worst 4.7/4.7/4.6. `--on-danger` dark `#090b10`; per-palette `on-accent`.
**Ne:** `on-positive`,`--accent-contrast`,accent-on-bg,`glass/matte/oled`,jiné
palety vyčerpány; **axe-core není**; můj probe ≠ certifikace. **AXE-01** +
**CONTRAST-SURFACES-01** ready.

### F4 — Živý verifier `DESIGN-UNIFY-03` (✅, s mezemi)
Playwright **jeden** headless tab, npx http-server, **0 konzole chyb**, computed
styles + DOM; 6 palet × dark + 4 povrchy + light; OLED `#000`; reduced-motion;
kontrast; screenshot uložen (model nevidí obrázky). `chrome-devtools --autoConnect`
blokované (EPERM/user profil). **Pixel-diff + každý view není.** Cleanup po.

### F5 — Apple-gate `APPLE-GATE-01` (blocked)
`preview/apple-gate-material.cjs`,`apple-gate-layer.cjs`,`preview/build.py`,
`preview/pohyb.css`,`docs/apple-plans` v kořenovém checkoutu **neexistují**
(preview = jen `_pomlcky.py`); skill `papayai-apple-gate-measure`. **Nelze
spustit**; vyžaduje zdroje + serial (jedna brána, `PYTHONDONTWRITEBYTECODE=1`,
`python3 preview/build.py`, ne `&&`, ne pipe pro exit kód, ~135 s/brána).

### F6 — C2 LI control surface `C2-QUEUE-01`,`C2-APPROVE-01` (✅ lokální) + `C2-APPROVE-LIVE-01` (blocked)
LiControlPanel + `liControl.js`; C2-QUEUE + APPROVE životní cyklus; lokální
**PGlite 52 kontrol** + **1402/1402**. **C2 unfrozen; C3 frozen.** Původní
otázka C2 „je hunting aktivně používaný?" nezodpovězená. **Živě blocked:**
`supabase login` CLI **403**, `lovec-hunt` **410 stub**, `lihunt/` mimo repo,
`li-discovery` `worker.js` se staví mimo repo, žádný živý LI worker, migrace
nenasazeny, žádná produkční data. Checklist `docs/42`, `docs/43`. **Žádné killy
cizích procesů; žádné live odeslání.**

### F7 — CPU `scripts/limit-cpu.sh` (✅ nižší priorita) + `CPU-KILL-01` (blocked/waiting)
`renice +19`, `taskpolicy -c utility`, Spotlight renice, jeden headless tab,
`npx http-server`, vlastní server zastaven, `scripts/limit-cpu.sh`. **Nekillujeme.**
**Zbývá tvrdé snížení počtu procesů** vlastníkem: jeden harness; ostatní agenti
(`pi/omp/nomo/opencode/Devin`); duplicitní MCP; `nomo --test-concurrency=0`;
**AstroPhysics** `playwright test` respawnuje Chrome (kill rodičů); Spotlight
`mdutil`. Kill-list jen navrhovaný + `careful`, vyžaduje **výslovné povolení**.

## Co není splněno (nelžeme)

- „Kompletně sjednoceno a vizuálně upgradováno" pixel po pixelu **neověřeno**
  (model nevidí obrázky; chybí axe, Apple-gate zdroje, pixel-diff napříč views).
- 107 inline zbylých (dynamika); on-positive/accent-contrast/ostatní povrchy;
  proper WCAG nástroj; přístupnost (ARIA) kompletně; performance/CLS trace.
- C2 živě + hunting použití; C3; CPU kill (potřebuje vlastníka); Apple-gate;
  C1 klientská validace; P3/P4 produktová rozhodnutí.
