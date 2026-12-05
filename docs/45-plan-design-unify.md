# 45. Plán — DESIGN-UNIFY-02/04 + verifier (propojeno s task grafem)

> Stav je `tasks/full-app-graph.yaml`. ID nodů níže; **`docs/44` = souhrn**.
> Žádná nová soutěžní checklist/status source. Roadmap `docs/34`. Single writer.

Výchozí: `npm test` 1402/1402 + 18, `node build.mjs`, Playwright 1 tab konzole 0,
jedna bounded oprava po diagnóze, revert na regresi, commit per dávka.

## DESIGN-UNIFY-02 — inline→CSS (dávkování; in_progress)

**Pravidla:** `style={{}}`→třída; dynamika→CSS `--x` + třída / `className` toggle;
nikdy smazat; žádná změna výstupu; **nikdy** dup `className`; SVG→CSS třída
(token vars) ne když `url(#id)`/`stroke={v}`/`filter`; `AppearanceStudio`
paletové swatche + ring swatche **ne** konvertovat; progress `width:N%`/`background`
ponechat jako custom-prop nebo inline.

**Další dávky (ready):** zbytek 107 dynamických → custom-prop; `Insights` rest;
`TaxHub` rest; `PriceChart` rest (`barvaLinie`,`glowId`,`pozitivni`); `AppearanceStudio`
rest; `ExecutiveReportModal` rest; `Sparkline`/`TrendLine` dynamic `color`;
`Cash` `width`; `JobsKanban`; `Portfolio pnlToneColor`; … finální průchod +
re-measure. **Stop:** testy/build není zelené po opravě → revert + zápis.

## DESIGN-UNIFY-04 — kontrast (in_progress)

**Hotovo (měřeno, skeuo, 6×2):** `text-3`,`on-accent`,`on-danger` ≥4.5, `0/12`.
**AXE-01 (ready):** dostat axe-core (dev dep) + spustit (`npm test` nedotčeno;
`npx axe`/playwright-axe) na 16 views × 6 palet × dark/light; **opravit po
nálezích**; re-measure; nezjemňovat pravidla. **CONTRAST-SURFACES-01 (ready):**
měřit `on-positive`,`--accent-contrast`,accent-on-bg × `skeuo/glass/matte/oled`;
opravit per povrch/paleta. **CONTRAST-NON-CUPERTINO-01 (ready):** titanium/
ultraviolet/sunset/nordic/monochrome exhaustive; **bez přeměny širších bran.**
Moje probe ≠ certifikace. Stop: regrese testů/build nebo konflikt s paletou →
revert + zápis.

## DESIGN-UNIFY-03 — verifier (done, s mezemi) + DESIGN-UNIFY-03-PIXEL-01 (ready)
Doplnit pixel-diff napříč views × paletami × povrchy; reduced-motion/AA; jeden
tab; screenshot výstup; **model nevidí obrázky** → číselné metriky, ne „vypadá".
Chrome `--autoConnect` EPERM → Playwright + `npx http-server`, jeden tab, cleanup.

## APPLE-GATE-01 (blocked) + C2-APPROVE-LIVE-01 (blocked) + CPU-KILL-01 (waiting)
Jako docs/44 F5/F6/F7. **Apple-gate:** chybí zdroje; nespouštět, nezjemňovat
brány; serial. **C2-live:** potřeba staging Supabase + `supabase login` (403) +
živý worker + odpověď „hunting aktivně používaný?"; `docs/42`. **CPU:** jen
nižší priorita teď; kill-list vlastník + explicitní povolení; nikdy pkill/cizí.
