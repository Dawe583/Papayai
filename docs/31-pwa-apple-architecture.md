# D95 - Apple UI, architektura PWA a plan dalsiho vyvoje (19. listopadu 2026)

Tento dokument shrnuje hloubkovy vyzkum a architektonicky navrh pro dalsi stavbu aplikace Papayai jako plnohodnotne, lokalne prvni (local-first) PWA s vizualnim a interakcnim standardem Apple Human Interface Guidelines (iOS 18, macOS Sequoia, Liquid Glass). Vsechny zavery vychazeji z primarni dokumentace Apple HIG, WebKit / Safari 18.4+ specifikaci a ze skutecneho stavu migraci v `supabase/migrations/`.

## 1. Diagnoza vychoziho stavu a co resi vlna D95

1. ** Jednostranne cteni dat:** Do D94 mela aplikace bohatou trzni cast (Markets, Portfolio, Screener, Compare, Trends), ale pracovni a financni jadro (Jobs, Clients, Cash, Invoices, Deadlines, Promises) bylo v prohlizeci pouze pro cteni. Jediny zapis byl `addNote`.
2. ** Vizualni nesoulad a mobilni navigace:** Puvodni neonove zelena (`#c8ff4d`, `#16ec06`, `#00f19f`) pusobila jako sportovni tracker misto klidneho nastroje v duchu Apple. Spodni lista mela uprostred tlacitko Capture a polozka More otevirala plochy seznam 12 tlacitek s malym pismem (`9.6 px` verzalky) bez hierarchie, hledani a kontextu.
3. ** Ztrata lokalnich zaznamu pri synchronizaci:** `refresh()` v `src/data/store.js` prepisoval cely stav odpovedi ze serveru a `load()` v `src/data/client.js` vracel pri chybe prazdne pole `[]`, nerozlisitelne od prazdne tabulky. Mapovani `notes` mirilo na neexistujici tabulku `zapisky` misto `public.zapisy`.

Ve vlne D95 je odstranen cely koncept Capture, cela barevna soustava je postavena na Apple Obsidian / Frost palete zcela bez zelene barvy (modra `#0a84ff` / `#0071e3`, nebeska `#38bdf8` / `#0284c7`, indigova `#a78bfa` / `#6d28d9`, jantarova `#fbbf24` / `#b45309`, koralova cervena `#ff453a` / `#dc2626`), spodni plovouci skleneny dock ma uprostred spoustec propracovaneho Apple menu panelu (`MenuSheet`) a vsechny pracovni i penezni kolekce maji plny lokalni CRUD vcetne CSV importu/exportu, JSON zalohy a 350+ automatizovanych testu.

## 2. Pravidla Apple HIG pro mobilni a desktopovou navigaci v PWA

Podle primarnich kapitol Apple HIG (`tab-bars.json` a `sheets.json`):

- **Tab bar slouzi k navigaci, ne k akcim:** Primarni akce (pridani zakazky, platby, terminu) patri do kontextu daneho pohledu nebo horni listy, nikoli jako akcni tlacitko v tab baru. Stredovy prvek plovouciho docku proto v D95 slouzi jako navigacni rozcestnik (App Library / Control Center sheet), ktery zpristupni vsech 16 obrazovek ve trech logickych skupinach (`Workspace`, `Finance & Markets`, `System`).
- **Sheet s uchopem (grabber), okamzitym filtrem a detenty:** Pri vetsim poctu sekci nema uzivatel bloudit v plochem seznamu. Mobilni menu panel kombinuje horni grabber, okamzite vyhledavani obrazovek, zivy prehled poctu polozek (aktivni zakazky, otevrene ukoly, sledovane mince), 2-sloupcove bento dlazdice s popisem a rychly prepinac vzhledu (`Dark` / `Light` / `System`).
- **Adaptace mezi kompaktni a sirokou sirkou:** Pod `900 px` nese navigaci plovouci skleneny dock s respektovanim `env(safe-area-inset-bottom)`. Od `900 px` vyse jej plynule nahrazuje seskupeny postranni panel ve stylu macOS Sequoia se zkratkou `Cmd+K` / `Ctrl+K` pro okamzite hledani.
- **Pristupnost a klidny pohyb:** Kazdy dialog a sheet zamyka posun pozadi, vraci fokus, reaguje na `Escape`, pouziva pruzinovou krivku `cubic-bezier(0.32, 0.72, 0, 1)` a plne respektuje `prefers-reduced-motion`, `prefers-reduced-transparency` i `forced-colors`.

## 3. Technicke limity a schopnosti WebKit / iOS PWA (podklad pro architekturu)

Pri vyvoji PWA pro iPhone, iPad a Mac rozhoduji realna pravidla enginu WebKit (overeno vuci dokumentaci WebKit Safari 16.4 az 18.4+ a OpenPWA):

| Oblast | Skutecne chovani na iOS / iPadOS | Architektonicky dusledek pro Papayai |
|---|---|---|
| Izolace uloziste | Safari karta a nainstalovana Home Screen PWA NESDILEJI `localStorage` ani `IndexedDB`. | Aplikace musi mit primo v Settings export a import cele pracovni zalohy (`.json`), aby uzivatel po pridani na plochu jednim souborem prenesl stav ze Safari karty. |
| Expirace dat (ITP) | V bezne karte Safari muze WebKit po 7 dnech bez interakce smazat skriptem zapsana data, pokud neni udeleno `navigator.storage.persist()`. Nainstalovana PWA dostava od iOS 17 kvotu ~60 % disku. | Pri prvnim zapisu volat `navigator.storage?.persist?.()` (progresivne, bez blokovani UI) a v Settings zobrazovat stav trvaleho uloziste. |
| Kapacita `localStorage` | Synchronni strop ~5 MB (cca 2,5 milionu znaku UTF-16) a blokovani hlavniho vlakna pri velkem JSONu. | Do ~2 000 zaznamu staci `papayai-cache-v2`. Jakmile pribudou prilohy (PDF faktury, uctenky) nebo tisice bankovnich polozek, datova vrstva prejde na `IndexedDB` (nebo OPFS) se stejnym rozhranim `records.js`. |
| Background Sync | WebKit NEPODPORUJE `SyncManager` (`Background Sync`), `Periodic Background Sync` ani `Background Fetch`. | Offline synchronizace se nikdy nesmi spolehat na Service Worker `sync` udalost. Odchozi fronta (outbox) se musi vyprazdnovat v aplikaci pri online zapisu, pri udalosti `window.ononline` a pri `visibilitychange` po navratu do popredi. |
| Web Push a Declarative Push | Funguje pouze v Home Screen PWA (od iOS 16.4; od Safari 18.4 take Declarative Web Push pres `window.pushManager` bez nutnosti budit SW), zadost o opravneni vyzaduje prime gesto uzivatele. | Cenove alerty a upominky splatnosti faktur / terminu spoustet pres explicitni tlacitko v UI; pro serverove buzeni pouzit VAPID Web Push z Edge Function. |
| Badging API | `navigator.setAppBadge(n)` a `clearAppBadge()` funguji v nainstalovane PWA od iOS 16.4. | Pocet proslych terminu, nezaplacenych faktur po splatnosti a spustenych cenovych alertu lze promichat primo do odznaku na ikone aplikace. |

## 4. Plan finalniho napojeni na Supabase (az prijde na radu)

Uzivatelske zadani stanovilo nechat napojeni na Supabase az na posledni krok. Datove tvary v `src/data/records.js` jsou uz nyni navrzeny tak, aby odpovidaly realnym tabulkam v `supabase/migrations/`:

| Kolekce v aplikaci | Skutecna tabulka v DB | Stav a presny postup pri zapnuti synchronizace |
|---|---|---|
| `jobs` | `public.zakazky` | Shodne sloupce (`id`, `nazev`, `klient`, `faze`, `cena`, `termin`, `data`, `smazano`, `zmeneno`). Pri zapnuti staci upsert podle `id`. |
| `clients` | `public.klienti` | Shodne sloupce (`id`, `jmeno`, `kontakt`, `mesto`, `poznamka`, `prvni`, `data`, `smazano`, `zmeneno`). Web je ulozen v `data.web`. |
| `payments` | `public.platby` | Shodne sloupce (`id`, `zakazka`, `cislo`, `castka`, `druh`, `vystaveno`, `splatnost`, `zaplaceno`, `data`, `smazano`, `zmeneno`). |
| `invoices` | `public.platby` (nebo nova `public.faktury`) | Dulezite zjisteni z migraci `0001` a `0003`: tabulka `public.faktury` v migracich neexistuje; puvodni schema ukladalo vydane faktury do `public.platby` (sloupce `cislo`, `vystaveno`, `splatnost`, `zaplaceno` + RPC `dalsi_cislo_faktury()`) a prijate objednavky do `public.objednavky` (`0008`). Pred zapnutim Supabase bud vytvorit lehkou migraci `public.faktury` s RLS `public.je_nas()`, nebo mapovat faktury jako radky `public.platby` se stavem v `data.stav`. |
| `deadlines` | `public.ukoly` | Tabulka existuje a migrace `0011` pridala cizi klice `zakazka` a `klient`. Overit sjednoceni nazvu sloupce data (`termin` vs `deadline`) v `0001`/`0007` pri upsertu. |
| `promises` | `public.sliby` | Shodne sloupce (`id`, `text`, `komu`, `termin`, `splneno`, `data`, `smazano`, `zmeneno`). |
| `notes` | `public.zapisy` | Opraveno z chybneho `zapisky` na `zapisy` v `src/data/store.js`. |

### Doporuceny synchronizacni protokol (Outbox + LWW nad `zmeneno`)

1. **Fronta zmen (`papayai-outbox-v1`):** Kazdy lokalni `addRecord`, `updateRecord` a `removeRecord` ulozi krom aktualizace `papayai-cache-v2` take idempotentni polozku `{ collection, id, op: "upsert", row, queuedAt }`.
2. **Odeslani davky:** Kdyz je `configured && user && navigator.onLine`, klient odesle frontu v poradi cizich klicu (`klienti` -> `zakazky` -> `platby` / `ukoly` / `sliby` / `zapisy`), aby nikdy neselhal FK constraint `zakazky.klient` nebo `platby.zakazka`.
3. **Vyrovnani casu serveru:** Trigger `public.dotkni_se()` v Postgresu prepise `zmeneno` na `now()` serveru. Odpoved z `.upsert(rows).select()` proto ihned nahradi lokalni kopii radku pres `mergeCollection`, cimz klient prevezme autoritativni serverove `zmeneno`.

## 5. Navrh dalsich vyvojovych vln (Roadmapa po D95)

### Vlna D96 - IndexedDB uloziste, Storage Persistence a App Badging
- Prevest uloziste z `localStorage` na lehkou obalku nad `IndexedDB` s automatickou jednorazovou migraci klice `papayai-cache-v2`, aby aplikace zvladla desitky tisic polozek a prilohy bez 5MB limitu.
- Pridat volani `navigator.storage.persist()` a `navigator.setAppBadge(overdueCount)` pro nainstalovanou iOS/macOS PWA.
- Doplnit verzovani statickych assetu v `build.mjs` (hash v nazvu nebo revize v `sw.js` ze souctu buildu) a strategii `stale-while-revalidate` pro fonty/ikony, aby po nasazeni nove verze klient nikdy nezustal na starem `CACHE = "papayai-v1"`.

### Vlna D97 - Danova rezerva, Cashflow projekce a Multi-mena (CZK / EUR / USD)
- Vyuzit jiz existujici modul `src/data/fiat.js` (Frankfurter kurzy CZK, EUR, GBP, USD) primo v `Cash` a `Invoices`: kazda faktura a platba muze nest menu v `data.currency`, pricemz `Balance`, `Strain` a `Runway` prepocitaji soucty do hlavni meny uzivatele.
- Pridat kartu **Tax & VAT Reserve** (odhad odvodu z prijmu aktualniho roku) a **Invoice Aging** (rozpad nezaplacenych faktur na 1-14, 15-30 a 30+ dni po splatnosti) do obrazovky `Insights`.

### Vlna D98 - Detail zakazky a klienta (Master-Detail Inspector)
- Rozsirit kliknuti na zakazku nebo klienta o detailni Apple Inspector panel (vpravo na desktopu, sheet na mobilu): prime zobrazeni vsech prirazenych terminu (`ukoly`), faktur, plateb, slibu a checklistu (`zakazky.checklist` jsonb uz v DB schematu existuje) na jednom miste.

### Vlna D99 - Finalni zapojeni Supabase Sync, Auth Passkeys a Web Push
- Aktivovat popsany Outbox upsert protokol proti zivemu projektu Supabase s overenim RLS politik `public.je_nas()` v PGlite testech.
- Napojit Supabase Edge Function s VAPID Web Push pro notifikace splatnosti a cenovych alertu v nainstalovane iOS/macOS PWA.
