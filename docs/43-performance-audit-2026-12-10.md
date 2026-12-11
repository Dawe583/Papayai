# 43 — Performance audit (2026-12-10)

Změřeno na produkčním buildu (`dist/`, WebKit headless, localhost).

## Zjištění — architektura je zdravá

- **DCL 221 ms** — first paint je rychlý.
- Main bundle: 114 KB raw / **32 KB gzip** — štíhlý entry.
- Route-level lazy chunks fungují; preload streamuje po mountu přes
  `requestIdleCallback` jeden po druhém, `saveData`/`2g` ho vypíná.
- pdfjs (486 KB + 1.27 MB worker) je lazy — načte se až při scanu PDF.

## Zjištění — jedna skutečná vada (defernuto, careful refactor)

**`@supabase/supabase-js` (226 KB raw / ~60 KB gzip) je ve statickém import
chainu pro každého uživatele včetně offline guestů:**

```
main.jsx → App → store.js → data/client.js → import { createClient } from "@supabase/supabase-js"
```

Modul `client.js` navíc volá `createActiveClient()` eager při loadu, takže
ani bundler nemá šanci chunk oddálit. Pro offline-first PWA, kde většina
sessionů běží guest/local-only, je to zbytečných 60 KB gzip v critical path.

### Stav po opravě (2026-12-11, commit 61910b9e28)

**Odstraněno z critical path i z guest bootu kompletně.** `client.js`:
lazy `import()` memoized, klient cached per url+key; `configured` zůstává
sync live binding (je funkce url+klíče, knihovnu nepotřebuje). Session
evidence gate — persistovaný auth-token nebo auth redirect hash — bez něj
je `currentUser` definitoricky null a knihovna se nestahuje. Auth
subscriptions pending+drain při konstrukci klienta, sign-in event nemůže
uniknout. Migrace 15 souborů na `await getSupabaseAsync()` (všechny cally
byly v async kontextech). Browser smoke: guest boot bez dist chunku;
on-demand konstrukce ověřena unit testy. 1763/1763 zelených.

### Proč zatím neopraveno (2026-12-10)

Blast radius lazy refactoru:

- `getSupabase()` sync getter: **43 call sites v 15 souborech**
- `configured` sync export: **33 usages**
- Auth + sync je data-loss teritorium (LWW merge, offline queue)

Sync API nemůže čekat na async import — refactor znamená async/await
migraci napříč store.js, supabaseSync.js a komponentami. Binární cutover,
ne inkrementální.

### Navržený postup — realizován 2026-12-11 (viz výše)

1. `client.js`: `import()` supabase-js memoized do promise; interní funkce
   (`currentUser`, `signInWith*`, `signOut`) jsou už async — interně await.
2. `onAuthStateChange`: defer subscription dokud import nedorazí, unsubscribe
   handlí oba stavy.
3. `getSupabase()` sync → deprecate; zavést `getSupabaseAsync()` a migrovat
   call sites po clusterech (supabaseSync první — všechny cesty jsou už async).
4. `configured` — nahradit async `isConfigured()` nebo sync cached flag
   platný až po bootu; auditovat každý usage zvlášť.
5. Krokovat po testech: auth flow, sync merge, offline queue, edge invoke.
   Každý cluster samostatný commit + WebKit verify.

## Menší nález (won't fix / accepted)

- 30+ drobných modulů v kritickém grafu — esbuild splitting produkuje
  fragmentaci, ale HTTP/2 multiplexing na Vercelu to neutralizuje.
- Preload po mountu stáhne celou aplikaci (927 KB raw) — záměrné pro
  instantní navigaci; idle-scheduled, na pomalých sítích vypnuto.
