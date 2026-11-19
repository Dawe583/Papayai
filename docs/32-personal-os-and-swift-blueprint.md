# D96-D98 - Masterplan: Crazy Personal OS v PWA a prechod do nativniho Swiftu (19. listopadu 2026)

Tento dokument navazuje na `docs/31-pwa-apple-architecture.md`. Shrnuje jednak technicke dodavky vln D96 az D98 (IndexedDB motor, SW cache revize, danova rezerva, starnuti faktur, Master-Detail inspektory pro zakazky a klienty, Spotlight Command Palette `Cmd+K`) a zaroven predklada ucelenou vizi, jak z Papayai vybudovat ultimatni osobni operacni system pro praci, penize i trhy, ktery bude v posledni fazi sdilet datovou vrstvu s plne nativni aplikaci ve Swiftu 6.2 / SwiftUI pro iPhone.

## 1. Co prinasi vlna D96 az D98 primo v PWA

1. **Odolny offline motor (`src/data/idb.js` + `src/data/store.js`):**
   - Dvojvrstve ukladani: synchronni `localStorage` (`papayai-cache-v2`) zajistuje okamzite vykresleni prvniho snimku bez bliknuti, zatimco `IndexedDB` (`papayai-db-v1`) drzi trvala data bez 5MB limitu a automaticky migruje i slucuje zaznamy pres `reconcileWorkspace`.
   - Pri prvnim zapisu se zada `navigator.storage.persist()` a pocet naléhavych polozek (prosle terminy + nezaplacene faktury po splatnosti) se propisuje primo do ikony aplikace pres `navigator.setAppBadge()`.
   - `build.mjs` pri sestaveni pocita SHA-256 otisk z `app.js` a `app.css` a vklada jej do `dist/sw.js` (`papayai-<hash>`), takze kazde nasazeni ciste obmeni offline cache.
2. **Financni inteligence (`src/data/finance.js` + `src/views/Insights.jsx`):**
   - **Tax & Spendable Cash Reserve:** z realnych letosnich prijmu a vydaju pocita cisty zisk YTD, volitelnou sazbu rezervy (`15 %`, `20 %`, `25 %`, `30 %`) a skutecne volnou hotovost k utrate (`Spendable cash = Balance - Reserve`).
   - **Invoice Aging:** rozpad nezaplacenych faktur na pasma `Not due`, `1-14d overdue`, `15-30d overdue` a `30d+ overdue`.
3. **Apple Master-Detail inspektory a `Cmd+K` Spotlight (`JobInspector`, `ClientInspector`, `CommandPalette`):**
   - Kliknuti na zakazku otevre postranni skleneny panel (na mobilu spodni sheet) s 8-krokovym prepinacem faze jednim klepnutim, zivym checklistem (`zakazky.checklist`), polem `dalsiKrok`, ukazatelem vyfakturovano vs zaplaceno a primo navazanymi terminy, fakturami a platbami.
   - Kliknuti na klienta zobrazi okamzite kontakty (`mailto:`, web), celkovou hodnotu zakazek, uhrazene i neuhrazene castky a seznam vsech jeho projektu a terminu.
   - Globalni `Cmd+K` / `Ctrl+K` (nebo klik na vyhledavaci pilulku v TopBaru) otevre bleskove rozcestnik pres obrazovky, rychle akce i zive zaznamy.

## 2. Konkretni napady pro dalsi rozvoj PWA ("Crazy Personal OS")

Aby se Papayai stalo nastrojem, ktery nahradi pet ruznych aplikaci (CRM, fakturaci, ukolovnik, cashflow model i trzni terminal), dava nejvetsi smysl stavet tyto moduly v poradi od nejvyssi prakticke hodnoty:

### A. Time-Boxing, Deep Work Focus Timer a hodinova efektivita zakazek
- Pridat primo do `JobInspector` a horni listy tichy **Focus Session casovac** (25 / 50 / 90 min nebo volny beh) navazany na konkretni zakazku.
- Ukladat odpracovane bloky do `zakazky.data.sessions` a automaticky pocitat **skutecnou hodinovou sazbu zakazky** (`zaplaceno / odpracovane_hodiny`). Uzivatel okamzite uvidi, ktery klient a typ zakazky vydelava nejvic na hodinu prace.

### B. Okamzity generator PDF faktur, QR Platba (SPD) a cenove nabidky
- V ceskem prostredi je killer-feature generovani **QR Platby (format Short Payment Descriptor `SPD*1.0*ACC:...*AM:...*CC:CZK*X-VS:...`)** primo na karte faktury a jeji export do cisteho, tiskoveho Apple-styloveho PDF jednim tlacitkem (bez externich serveru, ciste pres tiskovou sablonu nebo lehke SVG/Canvas vykresleni).
- Stavovy prechod `Proposal (faze 2) -> Deposit (faze 3) -> Invoice`: z zakazky na jedno klepnuti vygenerovat zalohovou fakturu a po doplaceni konecnou fakturu se sekvencnim cislem `ROK/NNN`.

### C. Predplatne, fixni naklady a 12mesicni Monte-Carlo / scenarova Runway
- Tabulka `public.predplatne` a `public.smlouvy` uz v `supabase/migrations/0008_business_provoz.sql` existuje!
- Pridat obrazovku **Recurring & Subscriptions** (mesicni/rocni nastroje, servery, licence, pojisteni, zalohy OSVC).
- Z kombinace fixnich predplatnych, otevrenych zakazek (vazenych pravdepodobnosti podle faze: `Proposal 30 %`, `In build 80 %`, `In delivery 95 %`) a hotovosti vykreslit **interaktivni krivku Runway na 12 mesicu** se tremi scenary: *Pesimisticky (0 novych plateb)*, *Realisticky (rozpracovane zakazky)* a * Cilovy*.

### D. Sjednoceny Net Worth Engine (Hotovost + Pohledavky + Krypto Portfolio + Multi-mena)
- Propojit existujici moduly `Cash`, `Portfolio` (drzba krypta v `src/data/portfolio.js`) a `FiatRates` (`src/data/fiat.js` - kurzy CZK, EUR, USD, GBP z Frankfurter API) do jednoho ukazatele **Total Net Worth & Liquidity** (volitelne prepinatelneho v CZK / USD / EUR, s maskovanim castek klavesou `P` - Privacy Mode pro praci v kavarne nebo sdileni obrazovky).

### E. Propojeni existujicich prototypu `hunter/`, `seo/` a `tym/` jako "Growth Studio"
- V repozitari uz lezi datove struktury a migrace pro `hunter` (vyhledavani a oslovovani novych leadu - `0022_hunter_outreach.sql`) a `seo` audit.
- Zabalit je do volitelne sekce **Growth / Leads**, kde jednim klikem prevedes osloveny lead z Hunteru primo na noveho klienta (`klienti`) a poptavku (`zakazky` ve fazi `0 - Inquiry`). Tim vznikne uzavreny okruh od prvniho osloveni az po zaplacenou fakturu a danovou rezervu.

### F. Lokalni prilohy a uctenky pres OPFS / IndexedDB Blob Store
- Ukladat smlouvy, PDF faktury a fotky uctenek jako binarni bloby v `IndexedDB` / `Origin Private File System (OPFS)` s pozdejsim automatickym nahravanim do Supabase Storage bucketu.

## 3. Architektura pro budouci nativni iPhone aplikaci ve Swiftu

Protoze nativni iOS aplikace prijde na radu az po uplnem dokonceni funkcionality v PWA a zapojeni Supabase, klicove pravidlo zni: **PWA dnes buduje presny datovy a domenovy kontrakt, ktery nativni Swift klient pozdeji prevezme 1:1 bez jedine migrace databaze.**

### 3.1 Proc soucasny navrh D95-D98 pasuje primo do Swiftu
1. **Shodne nazvy a typy sloupcu s Postgres/Supabase:** Vsechny zaznamy (`zakazky`, `klienti`, `platby`, `ukoly`, `sliby`, `zapisy`) drzi stejne klice (`id` text/UUID, `zmeneno` ISO-8601 `timestamptz`, `smazano` Bool, `data` JSON slovnik). V Swiftu jim odpovidaji ciste `Codable & Sendable` struktury.
2. **Mekke mazani (`smazano = true`) a LWW nad `zmeneno`:** Stejny algoritmus `mergeCollection`, ktery dnes bezi v `src/data/records.js`, pobezi v nativnim klientovi mezi lokalnim `SwiftData` / `GRDB (SQLite)` ulozistem a `supabase-swift` SDK. Webova PWA na Macu/PC a nativni Swift aplikace na iPhonu se tak budou synchronizovat v realnem case pres Supabase Realtime bez konfliktu.

### 3.2 Doporuceny nativni stack (az prijde cas na iOS klient)
- **Jazyk a UI:** Swift 6.2 (strict concurrency, `@Observable` modely, zadny stary `ObservableObject`) + ciste SwiftUI pro iOS 26 (nativni `.glassEffect()`, `NavigationSplitView` pro iPad/Mac, `TabView` s `.tabViewStyle(.sidebarAdaptable)`, `.searchable`, nativni `presentationDetents([.medium, .large])`).
- **Lokalni persistence na iPhonu:** `GRDB.swift` (nebo `SQLiteData` / `SwiftData`) sdilene v **App Group kontejneru**, aby do stejnych offline dat videla hlavni aplikace, widgety i Siri zkratky bez nutnosti budit sit.
- **Synchronizace a Auth:** oficialni `supabase-swift` (Auth s **Passkeys / Sign in with Apple** ulozenymi v Keychainu, Realtime kanaly nad zmenami tabulek, Outbox fronta spoustena pres `NWPathMonitor` a `BGAppRefreshTask`).
- **Exkluzivni nativni schopnosti iPhonu (duvod, proc ma nativni Swift smysl nad ramec PWA):**
  1. **WidgetKit (Plocha a Zamykaci obrazovka):** tri krouzky (`Focus`, `Strain`, `Runway`), dnesni nejblizsi termin a ziva hodnota `Spendable Cash` primo na zamykaci obrazovce a v StandBy rezimu.
  2. **Live Activities & Dynamic Island:** bezici Focus Session casovac na zakazce primo v Dynamic Islandu s poctem odpracovanych minut a vydelanou castkou v realnem case.
  3. **App Intents, Action Button a Siri / Spotlight:** hlasove nebo jednim stiskem akcniho tlacitka iPhonu *"Pridat vydaj 450 Kc za domenu"*, *"Novy termin zitra pro Studio North"* nebo indexace vsech klientu a zakazek primo v systemovem iOS Spotlightu (`CoreSpotlight`).
  4. **VisionKit Document Scanner:** nativni skenovani uctenek a smluv fotoaparatem s okamzitym OCR vyctenim castky, data a ICO na zarizeni (`DataScannerViewController`) pred ulozenim platby.
  5. **Apple Watch komplikace:** krouzky Focus/Runway a rychly diktat poznamky ci ukolu ze zapesti.

### 3.3 Doporucene poradi kroku az do finale
1. **Dokoncit PWA jadro (D96-D98 - tato vlna + pripadne PDF/QR faktury, Recurring predplatne a Focus Timer).**
2. **Zapojit Supabase Outbox Sync + RLS (vlna D99):** propojit `store.js` s ostrym Supabase projektem, dotahnout migraci pro `faktury` (nebo sjednoceni do `platby`) a Web Push upozorneni.
3. **Spustit nativni `ios/Papayai` Xcode projekt:** vygenerovat Swift modely primo ze schematu Supabase, postavit offline SQLite + `supabase-swift` sync vrstvu a prenest obrazovky do nativniho SwiftUI + WidgetKit + Live Activities.
