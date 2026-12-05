# 43. Design unification audit + upgrade (2026-12-05)

Zadání: kompletní sjednocení celého designu + pořádný vizuální upgrade. Stav:
**zdrojově ověřeno, opravy aplikovány, `npm test` 1402/1402 + 18 bran, build
OK. Živý vizuální review v prohlížeči v tomto prostředí neproběhl** (Chrome
profil/DevTools + Playwright MCP historicky blokované, docs/34; lokální
`preview/` Apple-gate appka není v task worktree, je v kořenovém checkoutu).

## Výchozí stav (co už JE sjednoceno)

Nesmí se přeceňovat práce, kterou repo už má:

- **Jediný zdroj tokenů** `src/styles/tokens.css` (D95 „Apple Titanium + Cobalt"):
  povrchy, text, akcenty, semantické stavy **bez zelené**, Apple Liquid Glass,
  stíny, `--u:8px` + škála `--s1…--s6`, radius škála (`--radius-*`),
  `--touch:44px`, `--content-max`, fonty, `color-scheme`, `--focus`,
  `:focus-visible` ring, kompatibilní aliasy.
- **Theme systém** `src/styles/themes.css` + `src/themeData.js` (D99):
  `data-theme=dark|light|system`, **6 palet** (`cupertino`, `titanium`,
  `ultraviolet`, `sunset`, `nordic`, `monochrome`), **4 povrchy**
  (`data-surface=skeuo|glass|matte|oled`), **3 rohy** (`apple|sharp|soft`),
  **2 hustoty** (`comfortable|compact`), **3 písma** (`apple|editorial|terminal`),
  default `cupertino`+`skeuo`; vše přes redefinici tokenů; Appearance Studio
  v Settings. (Docs/28 mluví o 6 palet; moje předchozí poznámka „5 palet"
  byla neúplná.)
- **Motion** `src/styles/animations.css` + `polish.css` + commit „motion vrstva":
  count-up, spring toast, route transitions, `prefers-reduced-motion` reduce.
- **Responsive** `responsive.css`, **komponentní** `ui.css`, `cards`, `forms`,
  `inspector`, `kanban`, `gauge`, `portal`, … (20 souborů, ~13,7k řádků).
- **„Unslop" průchody** (D-unslop treat + wave 2 + D87 kompletní přestavba
  inspirovaná Whoop/Fomo, docs/28): typografie, shadows, focus, inputy,
  skeuo/tear-down MUI (vlastní `ui` primitiva: Button, Dialog, TextField, Menu),
  `tabular-nums` na číselných polích, empty states, danger varianty.
- **C2 / portal** nové vrstvy (LiControlPanel, portal) bez inline stylu po
  této úpravě.

## Nálezy (evidence) a co bylo opraveno

### Porušení tokenů (opraveno)

| kde | co | na co |
|---|---|---|
| `forms.css` | `var(--warning, #b45309)` ×4 | `var(--warning)` |
| `forms.css` | `var(--surface-2, #1c1c22)` | `var(--surface-2)` |
| `kanban.css` | `var(--danger, #ff453a)` | `var(--danger)` |
| `app.css` | `var(--danger, #f45a3a)` | `var(--danger)` |
| `app.css` | `var(--accent, #0a84ff)` | `var(--accent)` |
| `Insights.jsx` | aging `#f97316` ×3 | `var(--warning)` |
| `Insights.jsx` | `var(--danger, #f45a3a)` | `var(--danger)` |
| `Insights.jsx` | `var(--accent-lime, #9be15d)` (zelená!) | `var(--accent)` |

- `#9be15d` byla **zelená** ve fallbacku, který docs/28 výslovně zakazuje;
  `--accent-lime` je alias na `--accent`, fallback se nikdy neprojevil, ale
  literální zelená ve zdroji je porušení smlouvy. Odstraněno.
- `var(--x, #hex)` fallbacky se shodnou hodnotou (`--on-danger #ffffff`,
  `--danger #ff453a`, `--on-positive`, `--surface-2`…) jsou většinou bezpečné;
  špatně sedící odstraněny.
- `#b45309`, `#e11d48`, `#4f46e5`, `#f59e0b`, `#fb7185`, `#09090b`, `#18181b`,
  `#10090c`, `#a1a1aa`, `#71717a`, `#52525b`, `#cbd5e1`, `#e4e4e8`, `#475569`…
  jsou **intenzionální definice palet v `themes.css`** (palety!) a **light
  mód** v `tokens.css`, ne porušení. `#000000`/`#ffffff` v `AppearanceStudio`
  je uživatelská volba barvy.
- Nové vlastní třídy `.li-*` nahrazují inline styly mé C2 vrstvy; `--error`
  jsme v app.css viděli (`--danger` je kanonický) → `.li-error` má fallback
  `var(--error, var(--danger))`.

### Inline styly (neodstraněny kompletně — vědomě)

- `style={{` v JSX: ~283 výskytů. Jsou kompatibilní, ale **proti
  sjednocení**. Opraveno **moje vlastní** doplnění (C2 LiControlPanel,
  portalShares vrstva); **existující originální inline styly ponechány**,
  aby se nezvětšil diff a nic se nerozbilo. Postupné vytažení do tříd =
  samostatné nody; jeden průchod bez vizuální kontroly by riskoval regrese.

### CPU / harness (mimo design, nesaha se destruktivně)

- `scripts/limit-cpu.sh` (viz předchozí krok): renice + `taskpolicy`, nic
  nekilluje; **ne samostatným „nižší priorita stačí"**. Reálné snížení
  **počtu** procesů: zavřít souběžné agent harnessy (`pi`, `omp`, `nomo`,
  `opencode`, `Devin`…), omezit `node --test --test-concurrency=N` (ne `0`),
  jeden headless tab, macOS Spotlight vyjmout adresáře, `nice`. Vypnutí
  cizího harnessu/kill **neděláme** bez povolení vlastníka.

## Co je ověřeno vs. co ne

**Ověřeno:** `npm test` **1402/1402** + **18 bran** (`node scripts/run-gates.cjs`);
`node build.mjs` build OK; token violace odstraněny; **žádná zelená** ve zdroji
mimo `AppearanceStudio` uživatelskou volbu; `prefers-reduced-motion`,
`focus-visible`, `tabular-nums`, `color-scheme` přítomné; nové `.li-*` třídy
kompilují.

**Živě v prohlížeči ověřeno** (Playwright, jeden headless tab, npx http-server,
0 chyb v konzoli po PWA meta fixu):
- `node build.mjs` + lokální server; stránka Papayai načte; konzole **0 errors**
  (1 benigní `apple-mobile-web-app-capable` deprecation warning; přidán
  standardní `mobile-web-app-capable` v `build.mjs`, apple zachován pro iOS);
- computed `--accent #0a84ff`, `--bg #090b10`, `--success #38bdf8`,
  `--danger #ff453a`, `--warning #fbbf24`, `color-scheme dark`, SF/system font;
- **6 palet × dark + 4 surfaces + light** přepínání přes `data-*`; **žádná
  zelená** `--accent`/`--success`; OLED `--bg #000`; `glass-bg` se mění;
  light `--bg #f5f6fa` + `color-scheme light`;
- renderovaných `[style]` prvků na Dashboardu: **13** z 751 (zdrojových
  `style={{` ~283);
- **kontrast (dark/cupertino/skeuo, výpočet WCAG luminance):**
  `text` 18.3, `text-2` 7.9, `text-3` **4.33**, accent 5.4, danger 5.8,
  text-on-surface 17.0, text-2-on-surface 7.3, `on-accent` white-on-accent
  **3.65**, `on-danger` white-on-danger **3.41**. → `text-3` a
  on-accent/on-danger nezaručují WCAG AA 4.5; Apple system blue + bílé
  ~3.5 je známý kompromis. **Jen změřeno, nepřepsáno.**
- screenshot `papayai-dark.png` vygenerován (nelze ho zobrazit - model
  nevidí obrázky; ověřeno přes computed styles a DOM, ne okem).

**Neověřeno:** skutečné vykreslení/screenshot v reálném prohlížeči, kontrast
AA každé palety v obou módech, Playwright/Chrome-DevTools projekty v tomto
prostředí, **Apple gate** `preview/apple-gate-*` (jiný `preview/` prototyp,
kořenový checkout, `papayai-apple-gate-measure`, ~135 s/brána, vyžaduje
`python3 preview/build.py` + `PYTHONDONTWRITEBYTECODE`, žádná jiná brána
souběžně), `npm run build` s reálnými `VITE_SUPABASE_*`, vizuální srovnání
před/po.

## Co zůstává / další nody

1. **`DESIGN-UNIFY-02`:** vytáhnout 283 inline stylů do tříd (po malých
   dávkách s build + testy, nepokládat najednou).
2. **`DESIGN-UNIFY-03`:** živý browser verifier — jeden headless tab,
   screenshoty všech 16 views × dark/light × 5 palet, kontrast AA, reduced
   motion; pak případné drobné optické korekce (radius/spacing/typografie).
3. **Apple-gate** v kořenovém checkoutu pro `preview/` (samostatná appka),
   spustit zvlášť se skillem `papayai-apple-gate-measure`.
4. **„rozšířování aplikace"** (C2-APPROVE-LIVE-01, další Tier C po C2…) je
   samostatný proud; designové nody výše s tím nesouvisejí.

Pravidlo zůstává: **funkce nerozbíjet, žádné nové zelené, žádné nové hardcoded
barvy, jen tokeny, testy zelené po každé změně.**
