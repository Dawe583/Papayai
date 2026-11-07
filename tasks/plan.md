# Papayai 1.0.1: kompletní plán dokončení a vizuální přestavby

**Stav: plán připravený k realizaci. Uživatel následně výslovně zadal začít po dokončení plánu, dokončit práci a pushnout na GitHub main. Nic není implementováno nebo ověřeno jen tím, že je to zde napsané.**

Audit proběhl 22. září 2026 UTC, v Praze na přelomu 22. a 23. září. Výchozí větev je `prime/design-ux-nemotron`, commit `c435bc50de91b86b66ba2c0987de86786f59d7a4`. Obecné oprávnění k realizaci a main push bylo následným zadáním uděleno. Použijí se níže uvedené doporučené varianty; chybějící credentials, signing a bezpečnost produkčních migrací zůstávají skutečné podmínky, nikoli domněle splněné kroky. Cílová produktová verze je **1.0.1**; číslo verze není důkaz připravenosti.

## 0. Jak tento plán číst

Toto je jeden nadřazený plán. Detailní audity jsou jeho přílohy, ne čtyři konkurenční plány.

| Dokument | Obsah |
| --- | --- |
| [tasks/plan.md](plan.md) | Cíl, rozhodnutí, architektura, Pipeline, veřejné SEO, design, pořadí, brány a vydání. |
| [tasks/todo.md](todo.md) | Implementovatelné úkoly s ID, závislostmi, soubory, akceptací, ověřením a návratem. Každý úkol rozlišuje implementaci, ověření a případnou aktivaci; bez důkazu se neodškrtává. |
| [Vizuální audit](../docs/rebuild/1.0.1-design-audit.md) | Individuální zadání všech 41 obrazovek a 2 sheets, 3 alternativy Pipeline, grafy, ikony a interakce pro každou plochu. |
| [Funkční audit](../docs/rebuild/1.0.1-function-audit.md) | Datové toky, 12 nálezů F01 až F12, auth, veřejná SEO projekce, soukromí a tenantizace. |
| [Provozní audit](../docs/rebuild/1.0.1-operations-audit.md) | RPi, model, producenti, timery, 72h protokol, rollback, iOS, App Store a legacy služby. |
| [Společný audit a důkazy](../docs/rebuild/1.0.1-review.md) | Pokrytí, vlastní zjištění integrátora, měření, použití nástrojů a omezení. |
| [Předchozí dokončená varianta](../docs/rebuild/prime-design-review.md) | Co skutečně prošlo před tímto novým plánem; nezaměňovat s budoucími výsledky 1.0.1. |

Pro vykonávání platí ID a závislosti v `todo.md`. ID FN/O/S/I v přílohách jsou lokální auditní návrhy; jejich obsah je převzat do nadřazeného seznamu. Nový nález nejprve aktualizuje tento plán, pak úkol, teprve potom kód. Historické backlogy se nemažou.

## 1. Co má uživatel ve verzi 1.0.1 získat

Papayai má být pohledný a spolehlivý pracovní nástroj pro samostatného tvůrce. Při otevření musí být jasné: co mám udělat teď, co mám rozpracované, co je skutečně uložené, jak vypadají peníze a co se právě děje s webem dsak.tech.

Výsledkem není největší počet funkcí. Výsledkem je méně ručního přepisování, méně hledání, méně nejistoty a vizuál, který pomáhá při každodenní práci. Každá nová funkce musí mít vlastníka dat, reálný vstup, užitečnou akci a měřitelný výsledek. Graf bez dat, tlačítko bez výsledku nebo automatizace bez důkazu běhu nejsou dokončené funkce.

### 1.1 Překlad zadání do ověřitelných výsledků

| Přání | Konkrétní výsledek |
| --- | --- |
| Obří vizuální upgrade | Každá z 43 ploch dostane individuální hierarchii, schválený snímek Den/Noc, mobil/desktop a ověřené stavy. Nestačí přidat globální shadow CSS. |
| Hluboký 3D neumorphism | Jednotný směr světla, fasety, kontaktní stín, tělo ovladače a zapuštění podle role. Výrazná hloubka na správných místech, ne karta uvnitř karty uvnitř karty. |
| Hodně grafiky a ikon | Grafy a ikony vysvětlují data, stav nebo akci. Každý graf má zdroj, jednotku, období, popis a dostupnou tabulku. Neexistující trend zůstane neexistujícím trendem. |
| Lepší Pipeline | První obrazovka nabídne další krok a skutečnou práci. Prodej, dodávka a finanční výhled už nebudou v jedné nepojmenované statistice. |
| Žádné překrývání | Nula nechtěných kolizí textu, ikon, grafů, focusu, klávesnice, docku a ovládání v definované matici. Dialog je záměrná vrstva s uzamčeným pozadím, nikoli výjimka pro skrytá tlačítka. |
| SEO pro všechny hned | Viditelný veřejný dsak.tech blok v prvním renderu bez session, klienta nebo kliknutí. Přihlášený dostane stejná veřejná data. Soukromé CRM/GSC údaje se neotevřou. |
| Všechny funkce fungují | Každá vydaná funkce projde akcí, serverovým potvrzením, reloadem a druhým zařízením. Nedostupná integrace je jasně vypnutá nebo označená, ne prezentovaná jako hotová. |
| App Store | Samostatně ověřený podepsaný build, TestFlight, privacy a account lifecycle, přístupnost a nativní užitek. Zelený Python lint není iOS build. |
| Virální a pro všechny | Čitelná hodnota, kvalitní první zkušenost a dobrovolné sdílení veřejného reportu. Viralitu, univerzální vkus ani schválení Apple nelze garantovat. |

### 1.2 Co se záměrně nepřidává

Žádný time tracking ani hodinová sazba, účetnictví, payroll, univerzální týmový ERP, chat mezi uživateli, sociální feed, marketplace, placený fallback modelu ani automatické rozesílání. Nepřidáváme novou frameworkovou vrstvu jen pro efekty. WebGL, React rewrite a balík deseti UI knihoven nejsou podmínkou 3D vzhledu. PWA zůstává online-only pro provozní data; žádný návrat IndexedDB/offline-first.

## 2. Co výchozí audit skutečně prokázal

Tento oddíl je historický snapshot před implementací. Následné opravy a jejich přesný rozsah uvádí §2.1 a [aktuální task evidence](todo.md#stav-integrace-po-full55); původní nálezy se nemažou.

- Inventura zachytila 277 verzovaných kódových, testovacích a platformních souborů v definovaném rozsahu, včetně 6 generovaných artefaktů. Inventura není tvrzení o ruční revizi každého řádku cizího minifikovaného bundlu.
- Vizuální dráha zmapovala 41 routes a 2 sheets, pořídila 94 snímků. Všechny mobilní plochy prošla přes contact sheets, prioritní desktopové plochy detailně. Záchyt screenshotu sám nepotvrzuje kontrast ani všechny interakce.
- Pipeline na 390px viewportu začíná boardem až na y=780px. Board má 304px dostupné šířky proti 1408px obsahu. Na desktopu 1440 je to y=486.84px a 1070px proti 1408px. Souhrny vítězí nad prací.
- Čistý anonymní browser skončí na `#prihlaseni`. `/seo.json` se skutečně načte s 200, ale viditelný SEO blok chybí. Nejde tedy pouze o nefungující fetch.
- Crawler snapshot pro `www.dsak.tech` existuje, ale apex `dsak.tech` má jiný hash. Je nutné sjednotit identitu, ne vyrobit nový fiktivní web.
- UI může potvrdit změnu před serverovým ack; globální sync watermark může přeskočit změnu jiné tabulky; některé chyby automatizace vypadají jako prázdná fronta.
- Přístup chrání allowlist, ale povolení uživatelé sdílejí data jednoho workspace. Není to izolace veřejných zákaznických účtů.
- Hunter a Outreach jsou nainstalované, ale vypnuté. NVIDIA sondy timeoutovaly, DB klíč vracel 401, Hlídač token chybí. Úspěšný běh 24/7 není doložen.
- iOS je WKWebView obal. `papayai://` se střetává s http(s)-only auth/data guardem. Xcode MCP našlo projekt a `xcodebuild` na tomto stroji **je dostupný** (přeměřeno 26. září 2026: `xcodebuild -version` vrací `Xcode 27.0`, `Build version 27A266a`, exit 0). Tvrzení, že nástroj chybí, už neplatí; `NAT-01` je blokovaný kvůli **podepsání a vlastnictvu distribuční identity** (Apple team, bundle ID, provisioning profil, podepsaný archiv a TestFlight), ne kvůli chybějícímu nástroji.
- Aktuální lokální Lighthouse anonymního shellu: Accessibility 93, Best Practices 100, SEO 60. SEO skóre aplikace není skóre webu dsak.tech. Metriky z localhost nejsou produkční Core Web Vitals.
- Vercel read-only API uvádí pro auditovaný commit deployment READY v produkci. Přímá anonymní kontrola deployment URL vrátila 302; redirect/protection se neobcházela. Není to důkaz funkční produkční session. V tomto auditu nebyl deploy spuštěn.

### 2.1 Následná implementace a aktuální release důkaz

Aktualizace 26. září 2026: [ledger](todo.md#stav-integrace-po-full55) měl před sloučením větve `automatizace-final` 83 úkolů a dnes má **104** (přibylo jedenáct položek `LI-01` až `LI-11` a potom deset `LI-12` až `LI-21`). Rozlišuje 21 planned, 37 in-progress, 20 implemented, 5 verified, 21 blocked a 0 activated (součet 104; předchozí součet byl 10 implemented a 94 celkem, rozdíl je `LI-09` přesunutý z `blocked` na `implemented` plus deset nových položek, z nichž devět je `implemented` a `LI-14` je `blocked`). Žádné blanket dokončení ani produkční aktivace se nepřebírají z lokálních testů. **Zelený běh manifestu před sloučením větve není zelený běh po sloučení:** registrace bran v `prime/brany.js` zůstala při sloučení bajtově shodná, takže zelený běh nikdy nespustil kód z větve. Dnes má manifest **67 bran**, o devět víc, a tři SQL testy pořád čekají na `@electric-sql/pglite` mimo manifest. Viz [oddíl na konci ledgeru](todo.md#zelený-beh-pred-sloucenim-neni-zeleny-beh-po-slouceni) a položky `LI-12` až `LI-14`.

- [Full53](/tmp/papayai-v101-release-full.log) skončil exit 0 na starším buildu `90b0a486ee045ba43341fcc169abac237d7ddfa8760a80837afd4c8b3d9a9971`.
- Novější [full55](/tmp/papayai-v101-release55-full.log) skončil exit 1 na `1788e007359db31926f071554efaa0ebd2ab14ebc82fe1c1dfa65ff0beba1485`: 54 PASS, pouze kompozice Runway 1920 FAIL (`zebr` 4 na 6). Kandidát není celý GREEN. Design diagnostikuje příčinu, root vlastní opravu/integraci; tolerance se nesnižují.
- Integrované storage/session testy 36/36 a accessibility 9/9 prošly. Reduced motion respektuje initial/live preference, dokončení a focus; storage privacy neukazuje raw response body a ztracenou write odpověď drží jako unknown_commit bez blind retry. Další motion/menu/artifact testy jsou cílené důkazy, nikoli nový full PASS. Přesné logy jsou v [DAT](todo.md#evidence-dat), [ZOOM](todo.md#evidence-zoom) a [PUBLIC](todo.md#evidence-public).
- Následný [runner20/20](/tmp/papayai-v101-runner-pin-green.log) a [scoped preflight](/tmp/papayai-v101-runner-pin-preflight.log) proběhly po full55, který ještě použil 18-test kontrakt. Pozdější test edit se nevydává za zpětnou součást stejného běhu.
- [Opravený Vercel dry upload](/tmp/papayai-v101-integrated-upload-dry.json) obsahuje 23 povolených běžných souborů. Tři odhalené privátní soubory jsou vyloučené. Push, deploy ani promote dosud neproběhly; produkční public-only smoke zbývá.

Po full55 byl rozšířen manifest na56 bran a integrovaná normalizace M.scroll pouze v měřicí bráně, včetně nové negativní kontroly. App hash zůstává `1788e007359db31926f071554efaa0ebd2ab14ebc82fe1c1dfa65ff0beba1485`. [Cílený subset runner/kompozice-test/kompozice-motion/kompozice](/tmp/papayai-v101-composition-close.log) zatím nemá v tomto předání finální výsledek. Není to nový full56 PASS a úkolové stavy se tím neuzavírají.

Lokální PG solo isolation zůstává RED. CAS/atomic workflow/restore, reálné DB/RPC/Realtime/Storage identity, fyzický WebKit/VoiceOver/OS klávesnice, desktop zoom, Pi inference a 48/72h soak, native signing a App Store nejsou uzavřené. Mobilní zákaz zoomu je novější výslovné rozhodnutí, nikoli neopravená accessibility chyba. Reduced motion již není označovaný za vypnutý; zbývající rozsah přístupnosti zůstává otevřený.

## 3. Výchozí implementační rozhodnutí a hranice oprávnění

### D1. Komu bude patřit soukromý prostor

Doporučený cílový rozsah pro veřejnou 1.0.1 je **jeden soukromý solo workspace na nového uživatele**, bez nového týmového produktu. Stávající povolení lidé a jejich data se zachovají ve stávajícím sdíleném prostoru. Údaje se nesmí kopírovat novým registracím ani rozdělit odhadem podle pole `kdo`.

Levnější alternativa je veřejný SEO read-only režim plus současné uzavřené pracoviště. Tato alternativa může vyjít dříve, ale není splněním cíle veřejné pracovní aplikace pro nové uživatele. Dokud není zvolena a ověřena tenant varianta, signup zůstává vypnutý. App Store stažení samo nedává oprávnění k Davidovým datům.

### D2. Co přesně zveřejnit ze SEO

Doporučený výchozí veřejný rozsah: crawler skóre, kategorie, počty problémů, počet pokrytých stránek, metoda a pravdivé datum. Pouze dsak.tech a schválený www alias. GSC clicks/impressions lze přidat jako samostatně schválené agregáty; dotazy, seznam klientů, tokeny a interní poznámky nikdy automaticky.

### D3. Nová vizuální smlouva a přístupnost

Nové zadání na hluboký neumorphism má přednost před historickým plochým MUI popisem. Zachováme Space Grotesk, hlavní mřížku a rodinu Surface Den/Noc, pokud vizuální pilot neukáže konkrétní důvod změny. Novější výslovné zadání nahrazuje původní doporučení odstranit mobilní zákaz zoomu: **mobilní aplikace se NESMÍ zoomovat**. Zachovat viewport/pinch/gesture restrikce. Desktop 200% browser zoom/text je samostatná akceptace. Reduced motion zůstává povinný a nyní je implementovaný s cílenými testy; desktop/device ověření tím není splněné. Zákaz mobilního zoomu omezuje magnifikaci, proto nelze tvrdit univerzální zoom dostupnost ani bezvýhradnou a11y shodu.

Na mobilu může být Pipeline zaměřená na jednu etapu, ale obsah se neztrácí a povrch komponent zůstává stejný. Pokud nové schválené IA pravidlo změní počet současně zobrazených komponent, nejprve aktualizovat produktovou smlouvu a testovací scénáře stejného režimu. Nikdy nezvýšit toleranci rozbitého layoutu jen proto, aby prošel.

### D4. Kanál vydání a externí účty

Webové vydání, App Store kandidát a spuštění automatizací jsou tři samostatná schválení. Potřebujeme vlastníka Apple Developer účtu, signing přístup, platné provozní klíče doplněné bezpečně mimo chat a přesnou licenci/kvóty providerů. Žádná změna placeného tarifu, modelu nebo cizích Pi služeb bez samostatného souhlasu.

Po následném uživatelském zadání volím doporučené varianty: bezpečný public SEO read model, legacy sdílení zachované a nové solo workspaces až po izolaci, action-first Pipeline a hluboký neumorphism. Reduced motion a desktop zoom mají samostatnou akceptaci; pozdější uživatelské mobile NO ZOOM má přednost před starším mobile zoom doporučením. Začíná datová spolehlivost, vizuální pilot a oprava bran souběžně. Veřejný signup, produkční migrace, skutečný runtime canary a App Store submission potřebují ověřené přístupy a bezpečnostní předpoklady; obecný pokyn k práci je nenahrazuje.

Uživatel následně výslovně povolil rootovi skutečný Vercel deploy po verifikaci konkrétního kandidáta. Toto oprávnění není důkaz provedení; aktuálně se čeká na vyřešení kompozice a uzavření kandidáta. Nezahrnuje automaticky produkční DB migraci, Pi activation ani Apple submission.

## 4. Architektura: zachovat jednoduchost, opravit hranice

### 4.1 Co zůstává

- `preview/screens/` obsahuje fragmenty obrazovek, `preview/moduly/` jejich chování. `preview/data.js` počítá odvozená data; `preview/sklad.js` zajišťuje synchronizaci; `preview/ucet.js` autentizaci.
- `python3 preview/build.py` je jediný autor `index.html` a `nahled/index.html`. Uživatelův kanonický Supabase zůstává zdrojem provozní pravdy. Žádné demo seedování a žádné obchodní záznamy v gitu.
- Existující `ikony.js`, `kresba.js`, `kresby.js`, `moduly/05-graf.js`, `grafy.css`, knihovna, Surface a testovací harnessy se rozšíří. Nevznikne druhý paralelní komponentový systém.
- Runtime RPi zůstává oddělený od frontendového buildu. Model je pouze `nvidia/nemotron-3.5-lightning-30b-a3b`. Hunter a Outreach nepřesouváme do browseru.
- SEO crawler běží bez LLM. Veřejný report nepotřebuje live inference, přihlášení ani dotaz do klientských tabulek.

### 4.2 Nové logické hranice, ne automaticky nové služby

```text
Anonymní návštěvník
  -> veřejný shell + bezpečný bootstrap SEO
  -> veřejný verzovaný SEO snapshot

Přihlášený uživatel
  -> stejný veřejný SEO report
  -> auth -> aktivní workspace -> RLS -> soukromé záznamy
  -> potvrzené příkazy -> výpočty -> konzistentní synchronizace

dsak.tech crawler -> ověření + public allowlist -> atomická publikace snapshotu
RPi Hunter/Outreach -> omezený writer -> konkrétní autorizovaný workspace
```

Vrstva `data.js` nesmí slibovat trvalé uložení dřív než storage. UI může změnu ukázat optimisticky, ale označí ji `Saving`, potvrdí až po serverovém ack a umí chybu vrátit nebo nabídnout bezpečný retry. Opakované kliknutí nesmí vytvořit dva záznamy. Chyba serveru není nula položek.

### 4.3 Konzistence před vizuálním leskem

**P0 session/workspace bariéra:** každý request, fronta, retry a auth refresh zachytí generaci identity. Logout/switch zvýší epoch, abortne práci, vyčistí soukromou RAM/frontu/stín/cursory/profilové cache a odmítne i pozdní odpověď, kterou abort nezastavil. Starý payload A se nikdy neopakuje s tokenem B. Pozdní auth refresh nesmí obnovit A nebo smazat novou session B. Obnova tokenu stejné identity není sama důvodem zahodit práci. Testovat i jiné browser taby. Existující tiché `vycisti()` zachovává část skladové vazby, proto není bez úpravy logout reset.

1. **Regresní test synchronizace:** čtení tabulky A, souběžná změna A, čtení tabulky B s vyšším časem, další sync. Žádná změna nesmí zmizet pod globálním watermarkem. Samotný per-table timestamp ani serverové now() nejsou lossless kontrakt: pozdě commitující transakce může mít starší timestamp. První schema-free oprava použije pravidelný úplný read se stabilním immutable-PK keysetem a staged apply, nebo cursor s povinnou úplnou reconciliací. To je eventual reread, ne atomický snapshot. Vyřešit shodné časy, nižší serverový page limit, tombstones, pending lokální změny a přerušení. Neaplikovat částečný scan ani neposunout značku po chybě. Testovací REST mock musí skutečně respektovat použité filtry a order.
2. **Serverové potvrzení:** první zápis, editace, smazání, autorizace, expiry session, timeout po přijetí zápisu. Každý stav má odlišné UI. HTTP 2xx samo není ack: nulový affected-row PATCH/204 nebo neodpovídající ID není uložený záznam. Při ztracené odpovědi označit výsledek unknown a ověřit identitu operace, ne blind upsert nebo znovu vytvořit objekt. Exactly-once se netvrdí bez serverového kontraktu.
3. **Konflikty:** změny ze dvou zařízení používají verzi/CAS. Cizí novější úprava se tiše nepřepíše. Nabídnout znovunačtení a vědomé nové použití vlastní změny; složité automatické merge není podmínkou.
4. **Atomické akce:** převod nabídky na zakázku, propojení faktury, archivace a související úpravy proběhnou v jedné transakci nebo přes idempotentní serverový příkaz. Částečný úspěch se nesmí vydávat za dokončení.
5. **Výpočty:** faktura, hotovost, očekávaný příjem a vážená příležitost jsou jiné veličiny. Měsíční care interval se zpřesní kalendářně; dnešní 30denní aproximace se nesmí přejmenovat na přesný kalendář bez změny algoritmu. Testovat konec měsíce, přestupný rok, zóny, DPH a zaokrouhlení bez účetních slibů.
6. **Obnova:** export má verzi schématu a explicitní seznam zahrnutých dat. Import nejprve validuje a ukáže dopad, poté se testuje obnova do izolovaného prostoru. Lokální GitHub token není součást exportu ani serverové synchronizace.

### 4.4 Workspace a bezpečnost veřejných účtů

Nejprve rozhodnutí D1, pak inventář všech tabulek, RPC, Edge Functions, views, storage objektů, realtime kanálů a producentů. Nestačí přidat `workspace_id` do pěti viditelných tabulek.

Doporučený expand/contract postup:

1. Read-only inventář existujícího schématu a restore test zálohy v izolaci; prod přístup není v tomto auditu ověřen.
2. Přidat workspace a členství s jednoznačným vlastníkem. Staré řádky backfillnout do jednoho legacy workspace bez změny jejich ID a vztahů.
3. Složené vazby/validace nesmí dovolit odkaz na klienta nebo zakázku cizího workspace. RLS musí izolovat SELECT/INSERT/UPDATE/DELETE, RPC i realtime, ne pouze SELECT.
4. Frontend neposílá autoritativní oprávnění. Změna workspace ID v requestu se odmítne. Všechna URL a deep links znovu kontrolují přístup.
5. Producenti dostanou pevně povolený workspace. Stávající service-role key obchází RLS; klientský allowlist není náhrada DB oprávnění. Před veřejným spuštěním zvolit omezený writer/RPC nebo ponechat pouze uzavřený legacy režim. Dokumentace rizika sama neopravňuje veřejný cross-tenant writer.
6. Teprve po testech dvěma účty otevřít registraci. Nový účet dostane prázdný solo prostor, nikoli kopii Davidových dat. Účet B nesmí číst účet A ani přes odhadnuté UUID.
7. Mazání účtu musí pokrýt auth, osobní provozní údaje, členství, soubory a retention záloh. U legacy sdíleného prostoru nesmí odchod člena smazat ostatním firmu. Pravidlo vlastnictví se určí před implementací.

Minimální schéma zahrnuje workspace i membership, protože legacy prostor má více členů; není to ownership-only model. Prověřit i singletony `firma.id=1`, `seodata.id=hlavni`, sekvence a uniqueness. Nový klient ověří serverové schema/capability metadata. Bez nich zachová bezpečný uzavřený režim nebo blokuje mutaci, nikdy nespadne z CAS na nechráněný upsert. Repo-ready a production-enabled jsou různé stavy.

Novým účtům se automaticky nespouští Davidův Hunter, NVIDIA, Hlídač ani placená integrace. Veřejná dostupnost UI není souhlas se spotřebou cizí kvóty. Zamčené integrace vysvětlí důvod, nebudou dekorativně tvrdit `Active`.

## 5. Veřejné SEO dsak.tech hned po otevření

### 5.1 Čtyři věci, které se nesmí zaměnit

1. **Auditovaný web:** dsak.tech a schválený www alias. V tomto plánu neupravujeme jeho cizí zdrojový projekt.
2. **Papayai:** aplikace, která report ukazuje. Její `noindex`, auth shell a Lighthouse SEO skóre nejsou skórem dsak.tech.
3. **Veřejný crawler snapshot:** povolený read-only obsah pro kohokoli.
4. **Soukromé SEO Studio:** GSC CSV, dotazy, klienti, poznámky, keyword/AI evidence. Zůstává za oprávněním.

Nové měření dsak.tech může proběhnout bez nového releasu Papayai. Rutinní publikace reportu nesmí vyžadovat přestavbu celé aplikace. Vydání veřejného UI naopak nesmí čekat na zprovoznění NVIDIA.

### 5.2 Doporučený datový kontrakt

Veřejný dokument má verzi schématu a allowlist, ne automatické zveřejnění libovolného JSONB:

| Pole | Pravidlo |
| --- | --- |
| `schema_version` | Pevná verze; neznámá verze se bezpečně odmítne. |
| `site_id` | Konstanta `dsak-tech`, ne klientské UUID. |
| `canonical_url`, `aliases` | Pouze schválený HTTPS host a explicitní apex/www mapování. Žádné obecné stripování www na cizích doménách. |
| `measured_at`, `last_success_at`, `last_changed_at` | Oddělené UTC hodnoty, null tam, kde starší data důkaz nemají. `vzniklo` se nezneužije jako nový čas měření. |
| `run_id`, `method_version`, `source_commit` | Dohledatelnost producenta, ne tajemství nebo interní path. |
| `coverage` | Objevené/povolené/změřené/chybové stránky a dosažené limity. Částečný crawl není plná kontrola webu. |
| `score`, `categories`, `issue_counts` | Jen validované crawler metriky, rozsah a definice. Není to Google ranking. |
| `public_findings` | Jen schválená agregace nebo konkrétně povolené veřejné cesty. Hash domény sám není anonymizace. |
| `history` | Pouze skutečně uložená měření s časem a metodou; minimálně dva body pro trend. |

Zakázané položky: klientská ID a jména, kontakty, leady, cenotvorba, faktury, session, secret, service key, privátní URL, GSC dotazy a libovolný text z importu. Test publikačního allowlistu má záměrně otrávený vstup v paměti a prokáže, že navíc přidané pole neprojde.

### 5.3 První render a navigace

- Anonymní start ukáže kompaktní veřejný blok `dsak.tech / Website health`, stav dat a odkaz na detail. Přihlášení je sekundární samostatná akce, ne modal přes report.
- Přihlášený Overview má stejný veřejný zdroj a datum v první obrazovce. Auth obnova, soukromý sync a selhání CRM tento blok neblokují.
- Pro okamžité čitelné vykreslení je v shellu poslední **validovaný public-only bootstrap**. Aktuální JSON se načte odděleně s deadline, validací a conditional request. Novější validní výsledek atomicky nahradí starší; chybný nepřepíše poslední dobrý. HTTP 304 ponechá stávající obsah bez JSON parsování prázdného těla. Feed, bootstrap i share export používají stejnou allowlist/sanitizer cestu.
- Stará bootstrap kopie nese svůj skutečný čas. Pokud neexistuje validní snapshot, blok přesto hned ukáže `No measurement available`, nikoli vymyšlenou nulu nebo nekonečný skeleton.
- Doporučený veřejný deep link je stabilní route pro report s vlastním titulkem a sdílitelnou URL. Hostování subpath, hash routing a nativní deep link mají jednotný fallback.
- Soukromé SEO záložky přicházejí až po auth. Přepnutí z veřejného reportu nesmí záviset na tom, zda je dsak.tech založen jako CRM klient.
- Po přihlášení se report nesmí na chvíli ztratit nebo změnit na jiná klientská data. Logout odstraní pouze soukromý stav, veřejný report může zůstat.

### 5.4 Vizuální struktura reportu

1. Identita webu, přesný stav a čas posledního doloženého úspěchu.
2. Jeden výrazný fyzický přístroj se skóre a stručným významem, ne pět konkurenčních donutů.
3. Kategorie jako srovnatelné vodorovné ukazatele s číslem a jednotkou.
4. Nejvýše tři hlavní ověřené problémy s popisem dopadu, ne AI vymyšleným doporučením.
5. Coverage a metoda v rozbalitelném vysvětlení. Je vidět rozdíl mezi `healthy`, `partial`, `stale`, `unavailable` a neznámým časem.
6. Historie až po nashromáždění měření. Když chybí, ukázat informaci, kdy může vzniknout, bez pseudo sparkline.

### 5.5 Producent, cache a akceptace

- Oddělit data publikace od app deploye. Nejdříve doložit konkrétní existující statický publikační kanál s atomickou výměnou, ETag a bezpečnou cache. Dnešní git commit `seo.json` může spouštět app deploy a tuto nezávislost sám nesplňuje. Je-li oddělený kanál zatím nedostupný, první repo-only verze to přizná a úkol delivery zůstane otevřený; nová běžící API služba není výchozí řešení.
- Zachovat last-known-good při timeoutu/rozbitém JSON. Metadata posledního pokusu nesmí přepsat poslední úspěch.
- Návrh freshness pro týdenní crawl: po 8 dnech varování, po 14 kritický stale. Změna kadence mění i prahy po schválení, ne zpětně kvůli červenému statusu.
- Aktualizace service workeru nepřepisuje soukromé API odpovědi do veřejné cache. Papayai nečerpá business data z cache LINET.
- Testy: čistý profil, auth profil, expired session, pomalý CRM, 401 CRM, 404/500/timeout public feed, starší/novější/rozbitý snapshot, www alias, jiný host, prázdná historie, redirect, logout a přepnutí uživatele.
- Akceptace: blok je v prvním renderu a na běžném mobilu v prvním viewportu, ne až po kliknutí. Pozitivní public UI network trace prokáže nula requestů do soukromých tabulek a nula inference volání při otevření. Negativní security testy je naopak záměrně zkusí a musí dostat denial. Veřejné SEO nepoužije Supabase anonymous sign-in, který má jiný auth význam.

## 6. Pipeline: kompletní změna pracovní logiky obrazovky

### 6.1 Datová pravda

Současné `crmKanban` ukazuje zakázky v etapách 0 až 5. `D.pipeline()` skládá nezaplacené faktury, vážené dosud nevyfakturované zakázky a care výhled. `crmWinLoss` počítá rozhodnutí nabídek. Tyto populace se nesmějí spojit pod jediný neupřesněný nápis `Pipeline`.

Datové `z.faze` zůstává číselný index 0 až 7; `FAZE` nese labely `inquiry`, `call`, `proposal`, `deposit`, `build`, `handover`, `paid`, `care`. UI nabídne pracovní pohled, ale nepřevede uložené indexy na string enum, neobrátí pořadí a nepřepíše historii. LinkedIn leady nejsou zakázky. Lead se změní na CRM příležitost pouze explicitní, deduplikovanou a atomickou konverzí.

### 6.2 Doporučená varianta A: pracovní board/list

Alternativy B a C i jejich nevýhody jsou ve vizuálním auditu. Doporučuji A, protože zachovává čitelné fáze a současná data, ale přesune těžiště od souhrnu k akci.

```text
Pipeline                    [Add opportunity]
[All] [Sales] [Delivery]     [Board / List] [Filter]
Compact scope summary: count, scoped value, waiting actions
---------------------------------------------------------
Stage navigation / working lanes
Real work rows: identity, value, next action, last activity
---------------------------------------------------------
[Next contacts] [Insights]   Secondary sections, not first-page barriers
```

**All:** původních šest aktivních fází 0 až 5. **Sales:** inquiry, call, proposal, deposit. **Delivery:** build, handover. Paid/care jsou dohledatelné odkazy do Jobs/Cash, ne nové součásti součtu aktivního boardu. Budoucí samostatný pohled vyžaduje jasně jiné označení a metriku. Board a list mají stejné výsledky i součty, jen jinou geometrii.

### 6.3 Priorita na desktopu a mobilu

- Desktop: nad prací pouze titul, jedna primární akce, přepínače a kompaktní souhrn. Počet drah se přizpůsobí šířce. Při nedostatku místa je explicitní scroller nebo list, nikdy ne nečitelných šest zúžených sloupců.
- Mobil: jedna zvolená etapa a její plnohodnotné pracovní řádky; stage navigator ukazuje počty a zvolenou etapu. Přepnutí nemění globální page scroll nečekaně. List všech odpovídajících položek je jeden krok vedle.
- Návrhový cíl na 390x844 při 100% měřítku a běžném záznamu: první pracovní položka nebo empty state začíná do y=420px a první celá položka včetně hlavní akce je nad viditelným dockem. Další položky jsou dosažitelné vertikálně bez horizontálního page scrollu. Na 1440x1000 začne pracovní část do y=320px. Při desktopovém 200% zoomu nebo otevřené OS klávesnici platí dostupnost/reflow/focus, ne současné vměstnání dvou karet; emulovaný touch není důkaz OS klávesnice. Toto jsou budoucí cíle, ne naměřené výsledky.
- Mobile dock, klávesnice a sticky stage bar si rezervují místo. Vertikální drag nesmí zabrat běžné posouvání stránky.

### 6.4 Smlouva pracovní položky

| Oblast | Obsah a pravidlo |
| --- | --- |
| Identita | Zakázka, klient a jeden typový symbol. Dlouhé jméno se čitelně zalomí, plná identita je dostupná bez hoveru. |
| Hodnota | Částka s měnou; štítek actual/estimated/weighted podle konkrétní metriky. Chybějící cena není 0 Kč. |
| Další akce | Konkrétní uložený krok a datum. Když chybí, akce `Set next step`, ne vymyšlený AI úkol. |
| Stáří | `Last activity` ze skutečné události. `In stage` z existujícího `z.historie` a posledního platného vstupu do aktuální fáze. Chybné/chybějící datum je unknown; původní denní přesnost není měření v hodinách. |
| Stav | Overdue, awaiting response, saving, conflict a blocked se rozliší textem a ikonou, ne pouze barvou. |
| Akce | Otevřít detail, zapsat kontakt, nastavit termín, přesunout fázi. Nejčastější akce je viditelná, zbytek má přístupné menu. |
| Výběr | Hromadný režim až po explicitním výběru. Počty a scope jsou vidět před potvrzením. |

Karta může mít jasné tělo a kontaktní stín, ale sloupec není další těžká karta a karta neobsahuje další panel na každou metriku. Active stage je zapuštěný přepínač. Detail je na dostatečné šířce vedle pracovní plochy v gridu, na mobilu samostatná route nebo řízený sheet; nikdy nepřekrývá stálé akce bez focus managementu.

### 6.5 Přesuny, filtry a časová úspora

- Přesun přes menu a klávesnici je plnohodnotný. Drag je volitelné zrychlení pro pointer; není jedinou cestou a má zřetelný cíl i cancel.
- Po přesunu čeká stav na ack. Při konfliktu se vrátí aktuální serverová fáze. Undo je další verzovaný příkaz, ne lokální přepsání cizí práce.
- Otevřený filtr ukazuje scope: klient, fáze, termín, bez dalšího kroku a čekající kontakt. Aktivní filtry jsou pojmenované a mají `Clear`.
- Uložené pohledy řešit existujícími preferencemi tam, kde stačí. Nepřidávat nový obecný query builder.
- `Next contacts` zachová současné pravidlo: manuální followup, jinak 7 dní od sent, a stavy Overdue/Today/Unscheduled/Upcoming. Last activity ani koše ticha 7/14/30 toto datum potichu nemění. Jedna akce otevře kontakt a druhá uloží výsledek i další krok. Žádné automatické rozeslání.
- Jednoduché `Add opportunity` přijme minimum platných údajů, zbytek lze doplnit v detailu. Nezaměnit vytvoření leadu, zakázky a klienta.

### 6.6 Grafy Pipeline

- Základní užitečný graf: hodnota nebo počet podle aktuální fáze, jasná jednotka a zvolený scope. Kliknutí filtruje tentýž seznam a lze ho vrátit.
- Financial outlook: časově rozdělené a popsané složky z `D.pipeline()`, bez dvojího započtení invoice a stejné job value. Je to výhled, ne zůstatek banky.
- Win/loss: výslovně nabídky a konkrétní období, včetně počtu rozhodnutých případů. Není to konverze všech zakázek.
- Stagnace: z již existující `z.historie` zapisované v `novaZakazka` a `posunFazi`, po validaci její kvality. Neodvozovat dobu ve fázi z obecného `updated_at`.
- Funnel a průměrná doba přechodu pouze po ověření úplnosti existující historie průchodů a definice kohorty; nevyrábět druhý event systém bez prokázané mezery. Aktuální stav šesti sloupců není funnel konverze.
- Každý graf má tabulku, tooltip klávesnicí i dotykem a bezbarvovou interpretaci. Datum, měna a rounding jsou stejné jako v seznamu.

### 6.7 Akceptační scénář Pipeline

Otevřít správný workspace -> najít čekající položku -> zaznamenat kontakt -> nastavit další krok -> přesunout fázi -> reload -> otevřít druhé zařízení. Vše odpovídá serveru, součty a graf sedí, konflikt nepoškodí druhou úpravu. Totéž prázdné, filtrované, read-only, offline, 401 a při dlouhých textech. Uživatel dokončí hlavní tok bez drag, myši nebo hledání pod třemi obrazovkami KPI.


## 7. Jednotný hluboký 3D design systém

### 7.1 Materiálová gramatika

| Role | Fyzický význam | Použití | Co zakázat |
| --- | --- | --- | --- |
| Zem | Tichý podklad se společným světlem | Celá pracovní plocha a mezery | Rámeček kolem všeho a náhodné gradientové pozadí |
| Tělo nástroje | Silueta, tělo, horní levá fazeta, kontaktní a okolní stín | Jeden dominantní celek na rozhodovací oblast | Stejná vysoká elevace všech KPI a každého řádku |
| Studna | Zapuštění s opačným světlem | Input, zvolený segment, skutečná kresba přístroje | Studna v další studni bez funkčního důvodu |
| Klávesa | Samostatný hmatový ovladač | Primární akce, transport a přepínače | Textové odkazy tvářící se jako tlačítka bez focusu |
| Pracovní řádek | Obsah na materiálu s jemnou hranou | Seznamy, tabulky, inbox, board | 50 stejně těžkých karet v jednom seznamu |
| Přechodná vrstva | Jasně oddělený dočasný úkol | Dialog, sheet, menu | Dlouhodobý dashboard schovaný pod modalem |

V Den i Noc zůstává jedno světlo shora zleva. Hloubka se skládá z těla, odlesku, vnitřní hrany a stínu; nepřidává se jen další blur. V Noci je důležitá luminance těla a fazeta, protože černý stín na černé ploše nic nevysvětlí. Čitelnost má přednost před leskem. Jeden dominantní objekt neznamená zákaz jemné hloubky ovladačů.

### 7.2 Konsolidace CSS místo nové vrstvy oprav

Dnes build skládá `design-system.css`, styly fragmentů, `surface.css`, `neu.css`, `console.css`, `chart-design.css`, `crm-console.css` a `premium.css`. Nejprve vytvořit mapu token -> role -> poslední definice -> spotřebitel. Změna má konsolidovat duplicity u zdroje, ne vytvořit `v101-final-fixes.css` na konec.

Rozšířit existující tokeny `--neu-out`, `--neu-in`, `--neu-key`, `--neu-float`, textové role, rádiusy, mezery a focus. Každý token má schválený vzorek Den/Noc, stavy a vysvětlení. Konkrétní hodnoty stínů se určí z pilotních snímků a měření, ne předem falešnou přesností bez renderu. Lokální výjimka potřebuje měřený důvod a test, ne další `!important` pro obejití původního pravidla.

Pilot obsahuje Pipeline, SEO, finance, běžný seznam, formulář a sheet. Schválit jejich materiál dříve, než se přestyluje 43 ploch. Schválené snímky budou návrhová reference, nikoli náhrada funkčních testů. Imagegen/Figma dnes nejsou dostupné; plán na nich nesmí viset. Lze použít skutečný browser render komponent a ověřené ruční směrování.

### 7.3 Typografie, geometrie a hustota

- Anglické UI podle aktuálního produktového glosáře; česká implementační dokumentace. Terminologie se nesmí rozcházet mezi Menu, detailem a chybou.
- Zachovat jednu dobře čitelnou rodinu a tabulární čísla. Běžný obsah nejméně 14px; popisek není omluva pro nečitelný 9px text. Hierarchie přes váhu, rozestup a polohu, ne deset velikostí nad sebou.
- Nadpis, kontext a jedna primární akce tvoří jednu hlavu. Pomocné KPI se vejdou do kompaktního pásu a neodsunou práci o celou obrazovku.
- Zachovat existující 8px spacing tokeny pro vnitřní rozestupy, vědomě větší mezery mezi různými úkoly. Dvě sousední oblasti mohou být oddělené prostorem místo další karty.
- Částka a jednotka drží spolu; dlouhý text se zalamuje podle obsahu. Žádné zmenšení celého UI transformem, aby test přetečení vyšel zeleně.
- Na desktopu využít širší prostor souběžnou prací, ne gigantickým zvětšením telefonu. Na mobilu nepřesouvat úkoly za horizontální panorama šesti karet.

### 7.4 Ovladače a kompletní stavy

Každá společná komponenta pokrývá `idle`, `hover` jen pro vhodný pointer, `focus-visible`, `pressed`, `selected`, `disabled`, `loading`, `success`, `error` a podle potřeby `read-only`/`conflict`. Disabled není jen bledší barva: událost ani klávesnice nesmí změnu provést. Čekající operace blokuje duplicitu, ale dovolí bezpečný cancel tam, kde je skutečně podporován.

Formuláře mají viditelný label, chybu u pole, souhrn při více chybách, neztracený rozepsaný text a návrat focusu. Placeholder není label. Hledání respektuje IME, hlásí počet nebo žádný výsledek a má předvídatelný Escape. Toast není jediný záznam neúspěšného uložení.

Dialog/sheet: pojmenování, focus trap, inert pozadí, Escape, dosažitelné Close, bezpečný návrat focusu a správné chování klávesnice. Na mobilu nepřekrývat potvrzení ani text pod klávesnicí. Dvě otevřená dialogová patra nejsou výchozí návrh.

### 7.5 Ikony a grafy jako pracovní jazyk

Ikony z jednoho zdroje `preview/ikony.js`, konzistentní 24px geometrie a tah. Typ záznamu, akce a stav nesmí používat stejný nejasný symbol. V obchodních akcích ikona doprovází sloveso; tooltip není dostupný název. Dekorativní SVG je skryté asistivním technologiím.

Každý graf má smlouvu: otázka -> zdroj -> populace -> období -> agregace -> jednotka -> interakce -> textová alternativa. Osa nevytváří optický růst ořezáním bez vysvětlení. Nula, unknown a missing mají různou podobu. Žádný automaticky náhodný dataset, počet hvězdiček, falešný benchmark nebo neexistující growth šipka.

Znovu použít společné SVG kreslení a měření. Přidat graf jen tehdy, když zjednoduší srovnání nebo rozhodnutí: cashflow křivka s intervaly, runway se scénáři, stárnutí faktur, fáze Pipeline, skutečné SEO kategorie, termínová zátěž. Seznam dokumentů nepotřebuje donut rozdělení PDF/DOC jen kvůli grafice.

### 7.6 Pohyb a přístupnost

Návrh: okamžitý stisk, návrat přibližně 180 až 240ms, přechod řádku 240 až 320ms. Animate pouze transform/opacity, pokud to stačí; ne těžký blur na celé obrazovce. Animace neblokuje vstup, nepronásleduje scroll a neoznamuje falešný úspěch před uložením.

Platná smlouva D3: respektovat `prefers-reduced-motion`, odstranit volitelné prostorové přesuny a zachovat finální hodnoty, callbacky, focus a okamžité změny stavu. To je nyní implementované a cíleně ověřené. Desktop zoom se ověřuje samostatně. Novější explicitní mobile NO ZOOM zachovává mobilní pinch/gesture lock; jeho odstranění by bylo porušením zadání, ne opravou. V `forced-colors` mohou stíny zmizet, takže ovladatelnost drží viditelná hrana, systémové barvy a focus, nikoli pouze neumorfní reliéf.

Cílově: text 4.5:1, důležité velké texty podle odpovídající normy, významové netextové prvky a focus 3:1; ovladače nejméně 44x44px. Současné brány ještě evidují malé cíle, takže tvrzení o plné 44px shodě by dnes bylo nepravdivé. Projektový 44px cíl je přísnější než pouhé minimum některých WCAG výjimek.

### 7.7 Matice responsive a anti-collision

Povinné šířky: 320, 360, 375, 390, 402, 768, 1024, 1440, 1920. Den/Noc a zachované alternativní skiny se ověří podle jejich skutečně podporovaného rozsahu. Testy: dlouhý název, devítimístná částka, prázdný a velký seznam, dlouhá chyba, desktop 200% zoom/text, negativní test zákazu mobilního pinch/gesture zoomu, touch, keyboard, otevřená klávesnice a safe area.

Stránka nemá horizontální overflow. Úmyslně posuvný graf/tabulka má vlastní scroller, jasný okraj a keyboard ovládání; není to výjimka pro odříznuté popisky. Kontroluje se skutečný inkoust SVG, rohy, tooltip, focus ring, poslední položka nad dockem a obsah při scrollu, ne jen `scrollWidth === clientWidth`.

## 8. Individuální přestavba všech 43 ploch

Každý řádek odkazuje na úplný popis ve vizuálním auditu: skutečný stav, zdroje, struktura, ikony/grafy, interakce, mobile/desktop a minimální akceptace. Následující mapa zajišťuje, že při realizaci nic nevypadne. Obecná komponentová oprava není důkaz hotové jednotlivé obrazovky.

| # | Route / plocha | Hlavní změna | Implementační balík |
| --- | --- | --- | --- |
| 01 | `uvod` | Prázdný skutečný workspace, jasný první krok, žádný seed ani povinná nepřipojená integrace | UI-12, SEC-05 |
| 02 | `prehled` | Další práce nahoře, veřejné SEO hned, čísla jako kontext | UI-01, SEO-04 |
| 03 | `nabidka` | Čitelné oblasti podle úkolu, stavy zdrojů a navigace bez skladiště karet | UI-01, VIS-09 |
| 04 | `zakazky` | Pracovní seznam, uložený filtr, další krok a skutečný stav | UI-02 |
| 05 | `zakazka` | Detail kolem práce, financí a historie; serverově potvrzené akce | UI-02, DAT-04 |
| 06 | `nova` | Krátké založení, inline validace a pokračování bez duplicit | UI-02 |
| 07 | `vyhled` | Jasná runway a předpoklady, poctivé scénáře bez jistoty z prognózy | UI-05 |
| 08 | `kasa` | Skutečné peníze oddělit od očekávaných, čitelné faktury | UI-04 |
| 09 | `zapis` | Rychlý záznam, stav mikrofonu, ruční cesta a neztracený text | UI-06 |
| 10 | `hromadka` | Zpracovat jeden záznam, bezpečně převést na konkrétní typ | UI-06, DAT-04 |
| 11 | `hledani` | Jednotné výsledky a filtry, IME, klávesnice, empty/error | UI-06 |
| 12 | `klienti` | Přehled kontaktů podle potřeby práce, ne dekorativní karty | UI-03 |
| 13 | `klient` | Vztahy, kontakt a navazující úkoly v jednom čitelném detailu | UI-03 |
| 14 | `nabidky` | Další krok a skutečné rozhodnutí, auditovatelná konverze | UI-07 |
| 15 | `sliby` | Kdo/co/kdy, splnění a změna termínu bez skrytých side effects | UI-07 |
| 16 | `terminy` | Priorita a blízkost termínu, ne jen kalendářní dekorace | UI-07 |
| 17 | `kalendar` | Agenda i kalendář, DST a dlouhé události, dotyk i klávesnice | UI-07 |
| 18 | `seo` | Public audit jako první poloha, soukromé Studio oddělené | SEO-05, SEO-06 |
| 19 | `radar` | Nálezy, ruční SEO a Search Console jsou oddělené; viditelný scope batch/property/period/type a freshness, bez falešného ready stavu | UI-09, DAT-07 |
| 20 | `outreach` | Draft, provenience a lidské schválení; žádné samovolné odeslání | UI-08 |
| 21 | `automation-leads` | Deduplikace, exclusion/opt-out, práce s dalším krokem | UI-08 |
| 22 | `automation-sends` | Potvrzený audit odděleně od pending/uncertain/failed fronty; read-only, nedostupný transport se netváří jako odeslaný | UI-09 |
| 23 | `automation-accounts` | Active příznak účtu, authorization, heartbeat helperu a discovery mají oddělené důkazy; surový helper status se nezobrazuje | UI-09 |
| 24 | `automation-replies` | Skutečné odpovědi, thread a ruční návazná akce | UI-08 |
| 25 | `automation` | Enabled, authorized a healthy zůstávají oddělené; policy/evidence pouze read-only, bez ovládání aktivace | UI-09 |
| 26 | `board` | Osobní pracovní závazky, čitelný stav, ne nový týmový produkt | UI-10 |
| 27 | `report` | Populace, období a zdroj metrik; export bez tajemství | UI-10 |
| 28 | `ukony` | Skutečná Inbox fronta, výslovné potvrzení, doložený výsledek a vrácení poslední změny | UI-10 |
| 29 | `github` | Osobní příspěvky a repozitáře, GitHub API pouze pro čtení | UI-10 |
| 30 | `pripojeni` | Lokální GitHub token, žádná synchronizace ani export tokenu | UI-10 |
| 31 | `prihlaseni` | Auth bez překrytí veřejného SEO, předvídatelné chyby/callback | UI-12, SEO-04 |
| 32 | `data` | Verze exportu, validace importu, prokazatelná obnova | UI-12, DAT-06 |
| 33 | `nastaveni` | Přehledné skupiny, soukromí a účty, žádné mrtvé přepínače | UI-12 |
| 34 | `soukromi` | Pravdivé Supabase/cloud toky, retention a mazání | UI-12, NAT-05 |
| 35 | `cashflow` | Skutečnost/prognóza/interval a vazba na konkrétní položky | UI-04 |
| 36 | `pipeline` | Action-first Sales/Delivery, board/list a scoping grafů | PIP-01 až PIP-07 |
| 37 | `klient-plus` | Silný pracovní kontext bez druhého konkurenčního detailu | UI-03 |
| 38 | `provoz` | Skutečné Operations registry: smlouvy, majetek, cesty a úkoly; zachovat jejich účel | UI-11 |
| 39 | `dokumenty` | Najít, zobrazit a připojit dokument; prázdná data jsou prázdná | UI-11 |
| 40 | `ridic` | Tři nejdůležitější další kroky a skutečný stav celku | UI-01 |
| 41 | `knihovna` | Pravdivý živý katalog schválených komponent a stavů | VIS-10 |
| 42 | `kasa-rok` sheet | Roční výhled, zdroje a bezkolizní ovládání/safe area | UI-04, VIS-06 |
| 43 | `scenarios` sheet | Viditelné předpoklady, porovnání a bezpečný reset | UI-05, VIS-06 |

Každá plocha má samostatné schválení screenshotů a toků. Starší `klient` a `klient-plus`, Overview/Driver i více finančních ploch se nejprve odliší účelem. Slučovat route lze jen po inventáři odkazů a zachování deep-link kompatibility, ne plošným přejmenováním souborů.

## 9. Funkce, které mají šetřit čas

Priorita je dokončit existující smyčky, ne přidat deset nových modulů. Každá smyčka má malý počet jasných akcí a trvalý serverový výsledek:

1. **Capture -> Inbox -> práce:** zapsat, rychle zařadit, doplnit povinné minimum, převést přes atomickou akci a otevřít vzniklý záznam. Zachovat původ a zabránit dvojímu převodu.
2. **Lead -> kontakt -> příležitost:** filtrovat skutečné leady, zaznamenat kontakt/opt-out, explicitně převést. Nezakládat stejného klienta z každého kliknutí.
3. **Nabídka -> zakázka -> faktura:** jednotná identita, stav a součet, bez dvojího započtení ve forecastu. Odmítnutá nabídka nevytvoří zakázku.
4. **Příští krok:** dostupný přímo v Pipeline, detailu a dnešním přehledu. Jedno datum a stav, ne tři odlišné kopie téhož slibu.
5. **Peníze -> vysvětlení:** kliknutí z metriky ukáže položky, které ji tvoří. Uživatel může dohledat, proč je výhled takový.
6. **Search/command palette:** otevřít správný objekt i akci klávesnicí, s jasným scopem a bez kolize s IME/inputem. Frekvence příkazů může být lokální preference.
7. **Bulk jen tam, kde šetří opakování:** bezpečný termín/tag/archivace pro vybrané položky, preview dopadu, potvrzení a výsledek každé položky. Ne hromadné automatické zprávy.
8. **SEO -> konkrétní nález:** vidět prioritu, coverage a odkaz na skutečnou veřejnou stránku. Copy/share pouze veřejného reportu, ne soukromých dat.
9. **Draft -> lidské použití:** číst zdroj, upravit, uložit verzi, zkopírovat nebo předat schválenému kanálu. Vytvoření draftu není odeslání.
10. **Chyba -> oprava:** vysvětlení co se nepovedlo, zachovaný vstup, bezpečný retry a cesta k diagnostice bez tokenů. Uživateli nesmí zůstat prázdný seznam místo serverové 500.

První test úspory času použije stejné dobrovolníky a stejné anonymizované úkoly před/po změně. Zaznamenat počet kroků, medián času a chyby; nepředstírat statistickou jistotu z pěti lidí. Cíl: hlavní toky zvládnou nejméně 4 z 5 pilotních uživatelů bez navigační pomoci, a žádný neztratí data. Jsou to návrhové cíle, nikoli dnešní výsledky.


## 10. Hunter, Outreach a reálný provoz 24/7

Podrobný postup je v provozním auditu. Zde jsou nepřekročitelné podmínky nadřazeného plánu.

### 10.1 Pořadí zprovoznění

1. Schválit rozsah **draft-only**, kanál alertů, vlastníka, nulový placený budget, velikost canary a vypnutí. Read-only inventář Pi nesmí měnit ScalpFX nebo jiné služby.
2. Doplnit/obnovit tajemství bezpečným kanálem přímo na hostu. Ne do chatu, argumentů procesu, screenshotu nebo gitu. Současný DB klíč vracel 401; NVIDIA key nebyl úspěšnou inferencí ověřen; Hlídač token chybí. Licenci a kvótu Hlídače ověřit čerstvě, historický trial není licence pro produkci.
3. Prokázat jednu omezenou autentizovanou odpověď pevného Nemotron modelu a jednu read-only odpověď kanonické DB. Rozlišit DNS/TLS/connect/read timeout, 401/403, 429 a 5xx. Po dosažení limitu sond zastavit, ne prodlužovat timeout donekonečna.
4. Ověřit produkční migraci `0022_hunter_outreach.sql`, signaturu a grants `hunter_save_draft`, konflikty verzí, opt-out a workspace scope. Případnou migraci schválit samostatně s backup/restore plánem; nepovažovat existenci souboru za aplikovanou migraci.
5. Nahradit EOL Node 20 pouze v izolovaném prefixu Papayai podporovaným pinned LTS, doporučeně Node 24 ARM64. Ověřit checksum, OS/glibc a kompatibilitu. Explicitní `ExecStart` a `process.execPath` pro child procesy, žádné globální Node/npm/PATH změny.
6. Připravit deterministicky omezený workset, idempotenci, denní stropy a souběh provider požadavků. Dva vlastní flock zámky dnes neznamenají jeden společný inference limit. Vybrat nejmenší bezpečný koordinátor, který respektuje oddělené identity služeb a nesdílí jejich secrets.
7. Spustit jeden výslovně schválený canary, zkontrolovat uložený draft, původ, verzi a nulové odeslání. Po canary vrátit autorizaci na 0, vyhodnotit výsledek a teprve potom schválit timery.
8. Aktivovat postupně, kontrolovat 48h minimum a 72h doporučený soak včetně restartu pouze Papayai služby a izolovaného simulovaného výpadku. Host reboot nebo síťový zásah vyžaduje zvláštní maintenance souhlas všech dotčených služeb; ScalpFX se testem nerestartuje. Počet úspěchů, chyb a prázdných výsledků musí být dohledatelný.

Free endpoint není SLA ani neomezená kvóta. Návrh zahajuje souběhem nejvýše jedné modelové operace a malou schválenou dávkou, typicky nejvýše pěti způsobilými položkami canary, pokud to dovoluje skutečný free limit. Neurčujeme smyšlené denní provider kvóty. Paid/OpenRouter/alternativní model zůstává nepovolený i při výpadku.

### 10.2 Co přesně znamená zdravý runtime

- Stav instalace, autorizace, posledního pokusu, posledního úspěchu, délky právě běžící práce a stáří dat jsou samostatné položky.
- Outcome rozlišuje `blocked_config`, `dependency_failed`, `rate_limited`, `completed_empty`, `completed_partial`, `completed`, `cancelled`. Prázdný úspěch vyžaduje úspěšné načtení zdroje.
- Logy obsahují run ID, commit/model, časy, bezpečnou třídu chyby, počty a retry. Nikdy prompt, draft text, kontakt, email, token ani raw provider response.
- Hunter timer přibližně 6x denně podle aktuální 4h konfigurace; Outreach se spouští 5 minut po skončení jednotky, ne přesně 288 generací denně. Zónu timeru nastavit vědomě, `TZ` procesu ji automaticky nemění.
- Alert 401/403 a neoprávněného zápisu je okamžitý. Opakované dependency chyby a překročená deadline mají deduplikovaný incident. Heartbeat zvenku Pi je nutný, protože vypnutý Pi sám neohlásí výpadek.
- Soak dokládá konkrétní pozorovaný interval, ne slib nekonečné dostupnosti. Selhání reálné inference drží provozní větev červenou, i když všechny mocky projdou.

### 10.3 Legacy se neaktivuje jako zkratka

`supabase/functions/lovec-hunt` má historickou placenou cestu; skutečné nasazení je neověřené. Inventarizovat, autorizovat/omezit nebo bezpečně vyřadit podle vlastníka. `zpravy/opener.js` není aktivní fallback Hunteru: runtime přebírá validační funkci, ne tento generátor.

`pomocnik` má záměrné live blokace a zároveň chybu lazy loaderu. Opravit testovatelné lokální chyby neznamená povolení rozesílání. `lihunt` má pouze manual dispatch, zakomentovaný schedule se nesmí zapnout omylem. LINET je jiný sestavený workspace, ne prokázaný sender; jeho SW může na sdíleném originu mazat cizí cache. Nejprve najít pravý zdroj a oddělit origin nebo opravit vlastní cache namespace. Minifikovaný bundle se ručně nepřepisuje.

Pokud Sends/Replies vyžadují nedostupný externí backend, musí být výslovně rozhodnuto: bezpečný ruční tok v rozsahu 1.0.1, nebo samostatný integrační projekt. Pouhé skrytí problému nesplňuje slib dokončení všech funkcí. Veřejné copy smí tvrdit jen ověřené možnosti.

## 11. iOS a App Store jako samostatná ověřovací větev

### 11.1 Doporučený rozsah

Zachovat společnou webovou business logiku v kvalitním nativním obalu, ne začít paralelně přepis všech 41 obrazovek do SwiftUI. Nativní obal musí mít reálnou hodnotu: spolehlivý Capture shortcut/deep link, bezpečnou práci se soubory/exportem a sdílení veřejného reportu. Inbound Share Extension není stávající funkce; případná volba znamená samostatný target, App Group, privacy a testy. Každý tok musí přinést užitek proti pouhému bookmarku. Ani tato hodnota negarantuje splnění Apple guideline 4.2.

### 11.2 Technické podmínky

- Ověřit a opravit kontrakt `papayai://` obalu s auth a storage. Současné `preview/ucet.js:318` a `preview/sklad.js:869` dovolují pouze HTTP(S). Nestačí slepě přidat libovolné schema: je třeba allowlist vlastního originu, návrat auth, CORS, session lifecycle a pravidla externích linků.
- Native bridge přijímá jen povolené operace a validované argumenty z důvěryhodného top-level obsahu. Externí stránka ani iframe nesmí získat token nebo spustit systémovou akci. Žádný service-role key v app bundle.
- Citlivé nativní session údaje patří do odpovídajícího bezpečného úložiště/Keychain kontraktu. Logout a smazání účtu musí odstranit jejich nativní i webovou kopii. Nezavádět druhou nekoordinovanou auth pravdu.
- Ztráta sítě ukáže poctivý online-required stav. Shell může existovat offline, business data se nepředstírají jako lokálně uložená.
- Ověřit čerstvě dostupný Xcode 26+ a iOS 26 SDK pro submission podle pravidla platného od 28. dubna 2026, signing, provisioning, bundle ID, entitlements, version/build a reprodukovatelný archive.
- CI unsigned IPA nebo ad-hoc DMG není App Store pipeline. Statické `nasucho.py`/`store.py` zůstávají užitečné, ale nenahrazují compile, signing a TestFlight processing.

### 11.3 Soukromí, účet a distribuce

Privacy manifest, public policy a App Store Connect labels vycházejí z reálných toků: Supabase, inference, crawler, mikrofon, soubory, diagnostika a retenční doby. Staré tvrzení o business datech pouze na zařízení se odstraní. Povolení mikrofonu se žádá až při akci a odmítnutí má funkční textovou cestu.

Podpora account creation vyžaduje dostupné smazání účtu v aplikaci a prokazatelný backend účinek. Reviewer dostane dokumentovaný omezený review přístup bez Davidových dat a bez fikčních záznamů zapečených do produktu. O způsobu dočasných testovacích účtů/data retention rozhodne vlastník; nezakládají se během tohoto auditu.

Povinný fyzický test: menší iPhone, běžný iPhone, podporovaný iPad režim, VoiceOver, Dynamic Type dle smlouvy, potvrzení zákazu mobilního pinch/gesture zoomu, keyboard, rotace, background/foreground, memory pressure, auth callback, logout, deletion, offline, sdílení a export. Potom interní TestFlight, externí pilot a teprve samostatné schválení submission. Metadata, screenshoty, support/privacy URL a review notes nesmí slibovat neexistující offline provoz ani automatické odesílání.

## 12. Ověření a ochrana kvality

### 12.1 Pět odlišných vrstev důkazu

1. **Zdrojové jednotkové/regresní testy:** levné a deterministické. Každý bug nejprve reprodukovat červeným testem.
2. **Sestavený artefakt:** stejné source změny se musí skutečně dostat do `index.html`/galerie. Source-injected test sám nestačí.
3. **Izolovaný browser:** všechny routes, stavy, klávesnice, geometrie, konzole a network. Existující fixtures jen v paměti testu; nikdy nová obchodní data v produktu nebo gitu.
4. **Staging a zařízení:** skutečný auth, dvě session, RLS, realtime, serverové konflikty, Safari/WebKit a nativní build. Nesmí používat produkční service key v klientovi.
5. **Produkce po schválení:** read-only smoke plus úzce schválené canary zápisy, provozní okno, monitoring a rollback. Instalace nebo READY deployment není dokončení této vrstvy.

### 12.2 Zachované projektové brány

Spouštět do samostatného logu a číst skutečný exit code, nepipovat do `tail`. Stávající ratchets se nesnižují. `MEZERY_ZNOVU`, `KOMPOZICE_ZNOVU`, `PRETEK_ZNOVU` jen na konci schválené vlny podle pravidel projektu, ne jako léčba selhání.

- `python3 preview/build.py`; `node preview/check.js`; `node preview/projdi.js`; `node preview/stul.js`.
- `node preview/shoda.js --prisne` a `node preview/shoda.js --prisne --skeu`; `node preview/skeu-test.js`.
- `node preview/grafy-test.js`, `node preview/soucastky-test.js`, `node preview/vzhled-test.js`, `node preview/shoda-test.js`, `node preview/kompozice-test.js`.
- `node preview/mezery.js`, `node preview/kompozice.js`, plný `node preview/pretek.js`.
- `node preview/control-states-test.js`, `node preview/console-design-test.js`, `node preview/ux-states-test.js --built`.
- `node hunter/mozek-nasucho.js`, `node hunter/nasucho.js`, `node hunter/outreach-nasucho.js`, `node hunter/systemd/install-nasucho.js`, `node tym/nasucho.js`, `node seo/nasucho.js`.
- `python3 ios/Papayai/nasucho.py`, `python3 ios/Papayai/store.py`, navíc skutečný iOS build/TestFlight podle platformní větve.

`prime/brany.js` je dnes jediná autorita pro webový kandidát: manifest má **71 bran** a poslední běh 27. září 2026 je 71 bran, 71 exit 0, žádná červená, proto `QAL-01` je `verified`. Co `brany.js` ověřuje, je sestavený artefakt, geometrie, materiál, text zdrojů, datové migrace nad skutečným PostgreSQL (`migrace-pg`) a smlouvy UI. **Co neověřuje a nikdy nemůže:** stav produkční databáze, protože `service_role` klíč nesmí do repa ani do logu, takže nasazení migrace zůstává lidský krok; fyzická zařízení, hlas, VoiceOver a OS keyboard; a lidskou akceptanci plochy. CI navíc nesmí vykázat úspěch jen proto, že po testu prošlo `echo $?`.

### 12.3 Nové scénářové brány

- Dva uživatelé a dvě zařízení, workspace isolation, podvržené FK/UUID/RPC/realtime, anonymous read denial a veřejný SEO allowlist.
- Server ack, timeout po commit, dvojklik, idempotence, CAS konflikt, sync watermark race, stejné timestampy, partial page a reconnect.
- Všech 43 ploch: baseline, empty, loading, loaded, stale, disconnected, server error, read-only, saving, conflict podle relevantnosti; každý nerelevantní stav zdůvodnit.
- Veřejné SEO first render před auth, pomalý provider, žádná privátní data ve výstupu/cache/bootstrapu.
- Import/export round trip v izolaci, validace špatné verze, deduplikace a deletion/restore policy.
- Pipeline společný scope seznamu/grafu, dostupný přesun bez drag, správné součty a kalendářní care.
- Native auth/Keychain/bridge, mikrofon odmítnut, nativní share/export a lifecycle.
- Runtime auth failure, 429, model mismatch, opt-out race, duplicitní běh, write conflict, restart, stale alert a nulové outbound odeslání.

### 12.4 Výkonové rozpočty

Nejdříve zafixovat měření stejného zařízení/sítě a zátěže. Lokální HTML má dnes **3 284 923 bytů** (přeměřeno 26. září 2026 přes `stat -f%z index.html`; hodnota 3 151 982 B je před sloučením větve `automatizace-final` a už neplatí) a lokální FCP přibližně 680ms; ani jedno ani druhé není mobilní produkční p75. První závazek: žádná nevysvětlená regrese velikosti, požadavků nebo hlavního threadu proti podepsanému baseline.

Cíle po měření: LCP do 2.5s a CLS nejvýše 0.1 v reprezentativním profilu, lab interaction latency do 200ms. Field INP do 200ms a ostatní field p75 se vyhodnotí až při dostatku skutečných dat; jediný syntetický trace není field INP. Klíčový input a kliknutí nesmí čekat na model, crawl nebo animaci. Žádný nový externí font/icon CDN, polling pro pouhou dekoraci nebo library jen na jeden shadow efekt.

Pokud je bottleneck celý monolit, nejprve měřit překryv CSS, nepoužívané vzorky knihovny, opakované DOM rendery a konkrétní velké seznamy. Teprve naměřená potřeba ospravedlní lazy loading, virtualizaci nebo změnu build pipeline. Galerie musí dál prokazovat stejný komponentový zdroj.

## 13. Pořadí, paralelní práce a vydání

### 13.1 Vlny

| Vlna | Výstup | Smí běžet souběžně | Podmínka ukončení |
| --- | --- | --- | --- |
| 0 | Schválení D1 až D4, přesná baseline, manifest úkolů | Read-only příprava toolchainu a skutečných přístupů | Podepsaný scope, žádná otevřená bezpečnostní domněnka |
| 1 | Ukládání, sync, CAS, atomické toky; návrh izolace | Vizuální pilot a public SEO kontrakt | Regrese RED/GREEN, bezpečná migrační specifikace |
| 2 | Workspace izolace, public SEO producent/bootstrap | Schválené tokeny a komponenty | Anonymous SEO a cross-user testy, source/build shoda |
| 3 | Nový Pipeline | Méně sdílené screen moduly po stabilizaci komponent | Kompletní hlavní tok a cílová mobilní geometrie |
| 4 | Všech 43 ploch a dokončené pracovní smyčky | Runtime hardening a nativní auth/privacy | Individuální akceptace, žádné chybové stavy jako prázdno |
| 5 | Plné brány, pilot, performance, restore a security | 72h runtime soak a fyzické device testy | Auditovatelný release candidate, žádný otevřený P0 |
| 6 | Schválený web release a pozorování | App Store/TestFlight větev podle readiness | Produkční smoke a rollback připraven; submission zvlášť |

Odhad je řádově několik týdnů práce, ne jednodenní kosmetický patch. Datové/bezpečnostní opravy a izolace mohou zabrat 1 až 3 pracovní týdny, design a všechny obrazovky 2 až 4, native a provoz 1 až 3 plus vnější čekání; části běží souběžně. Přesnější odhad vznikne po rozhodnutí D1 a ověření přístupů. Soak 48 až 72 hodin ani Apple review nelze nahradit větším počtem agentů.

### 13.2 Vlastnictví a merge

Historický plánovací audit měl tři odborné dráhy: design/Pipeline, funkce/data a provoz/App Store. Novější provozní limit je nejvýše dva současně aktivní subagenti, bez dalších potomků. Review může pokrýt všechny tři odbornosti postupně; nevyžaduje tři souběžné agenty. Aktuálně root vlastní kód/build/git/release, design diagnostiku kompozice a provozní dráha pouze tasks/plan.md a tasks/todo.md do předání.

Při pozdější realizaci: jeden vlastník souboru. Zvlášť hlídat `data.js`, `sklad.js`, `40-obchod.js`, společné CSS a build výstupy. Frontendové screen úkoly, které sdílejí modul, nesmí editovat souběžně různí vlastníci. Sestavení pod jedním integračním zámkem; testy měří neměnný build hash. Po startu bran nepřestavovat pod jejich browsery.

Práce zůstává ve variantě Prime. Před integrací zkontrolovat drift proti aktuálnímu `main`/Hermes bez přepsání cizího rozpracovaného stromu. Merge/push/produkční přepnutí až po schválení konkrétního kandidáta. Commity autora Dawe583 s předepsaným emailem; žádný cizí token v artefaktu. Následné Graphify AST update a vědomé rozhodnutí o sémantické aktualizaci dokumentů.

### 13.3 Rollout a návrat

- Web: neměnný build a SHA, produkční preview, schválená propagace, smoke anonym/přihlášený, kontrola auth/SEO/cache. Předem známý předchozí deployment a postup návratu.
- DB: expand-only přechod, aplikace kompatibilní se starým i novým schématem po určené okno. Při rollbacku neprovést DROP ani smazat nová uživatelská data. Restore se nacvičí mimo produkci, není univerzální tlačítko pro každou regresi.
- Runtime: nejprve vypnout/zastavit Papayai timery, zastavit služby přes bounded cancel a ověřit prázdné child cgroups, teprve pak uložit autorizaci 0 a obnovit pouze Papayai runtime/unit. Env změna nerevokuje běžící proces; při incidentu s credential rozhodne vlastník o jeho revokaci. Žádný návrat databázových dat přes novější lidské editace.
- Native: zastavit rollout a distribuovat opravený build. Apple release nejde brát jako okamžitý web rollback; potřeba podpory a kompatibilního backendu zůstává.
- SEO: nevalidní publish ponechá poslední validní snapshot se skutečným stářím. Žádná nula/skryté datum jen pro zelený widget.

## 14. Kdy lze prohlásit 1.0.1 za hotovou

- [ ] Schválený rozsah a rozhodnutí, zejména veřejný solo workspace, public SEO pole, zoom/pohyb a distribuční kanály.
- [ ] Všech 41 obrazovek a 2 sheets mají individuální vizuální i funkční akceptaci, ne jen společný stylesheet.
- [ ] Hlavní pracovní toky jsou potvrzené serverem, reloadem a druhou session. Žádná ztracená sync změna nebo tichý overwrite.
- [ ] Anonym i přihlášený vidí dsak.tech report při startu, pravdivý čas a stav. Žádná soukromá data v public feedu.
- [ ] Veřejný signup až po izolaci dat. Mazání účtu, export a obnova odpovídají schválené smlouvě.
- [ ] Pipeline začne prací, ne stěnou KPI; obsah/grafy mají shodný explicitní scope a ověřené částky.
- [ ] Plné projektové brány prošly na konečném hash, bez zvednutí tolerancí. Nové testy prokážou opravené chyby.
- [ ] Klíčové šířky, Safari/WebKit, skutečná zařízení, klávesnice a přístupnost jsou ověřené. Neprovedené scénáře jsou blocker nebo schváleně mimo vydávaný scope, ne tichý odškrt.
- [ ] Runtime označený jako 24/7 má skutečnou inferenci, kanonický zápis, sledovaný interval, alert a rollback. Není-li to splněno, nesmí se 24/7 tvrdit.
- [ ] App Store kandidát má signed archive, TestFlight, pravdivé privacy, nativní přínos a review podklady. Web 1.0.1 sám o sobě tuto položku nesplňuje.
- [ ] Veřejně nabízené integrace mají ověřený end-to-end účinek. Nevydaná funkce je výslovně rozhodnutý scope, nikoli schovaná chyba.
- [ ] Předané runbooky, zdroje, důkazy, provozní vlastník, náklady/kvóty a rollback. Žádné tajemství ani testovací business záznamy v distribuci.

**Aktuální oprávnění:** uživatel následně zadal po plánu rovnou začít, dokončit práci a pushnout na main. Realizace pokračuje podle doporučených variant a výslovně uvedených rozhodnutí bez dalšího obecného čekání. P0 bezpečnost, chybějící keys/signing, kompatibilita produkční DB a skutečná elapsed monitorovací okna nelze nahradit tímto souhlasem. Stav se vykazuje zvlášť web/repository, produkční data, runtime a native; celkové hotovo až po splnění všech požadovaných větví.

---

## 10. Pracovní pořadí a vlastnictví souborů, zapsáno 26. září 2026

Tato část existuje proto, aby se nestalo to, co se stalo 26. září: **dva agenti v jednom pracovním stromě si rozbili bránu navzájem a ten, který to zjistil, to svedl na starou regresi**, protože revertoval jen své dva soubory. Oba pak psali do výsledku jinou věc, než byla pravda. `kompozice-motion` padla dvakrát po sobě a jednou se prokázalo, že je čistá.

### 10.1 Pravidlo, které to znemožňuje

1. **Jeden pracovní strom, jeden zapisující agent.** Souběžně smí běžet jen agenti, jejichž množiny souborů se **nepřekrývají**. Pokud se překrývají, čekají.
2. **Každý agent dostane výslovný seznam cest, do kterých smí zapisovat, a zbytek je mu jen ke čtení.** Ne „můžeš upravit, kde to dává smysl“.
3. **Před každým během bran se spustí `git status --porcelain` a výsledek se zapíše.** Bez toho nelze potvrdit, co bylo v repě před změnou.
4. **Když agent najde červenou bránu, revertoval VŠECHNY soubory běžících agentů, ne jen své.** Jinak dojde k tomu, co se stalo.
5. **Žádný agent nesnižuje latku, nepřidává výjimku a nebáselineuje**, aby jeho změna prošla. Když je potřeba změna smlouvy, jde to na věc člověka.

### 10.2 Vrstvy a jejich pořadí, protože v tomhle repu záleží

Změřeno bajtovými offsety v sestaveném `<style>`, ne odhadem podle jména souboru:

`etalon` → `knihovna` → `tabulka` → `povel` → `grafy` → `neu` → `console` → `chart-design` → `crm-console`

**Pravidlo vrstev: oprava musí být ve vrstvě, která je nad všemi, co ji umí přepsat.** `grafy` je nad `tabulkou`, takže oprava v `tabulka.css` se při nejbližší změně v `chart-design.css` tiše ztratí. `tabulka` je navíc vrstva, která v nasazené appce bez dat nic nekreslí: má jediného živého hosta na `preview/screens/30-report.html:739`, který plní `preview/moduly/75-report.js:328-331` jen když má report lidi, a brány běží offline přes `bezSite`. Soubor se nemaže; je mrtvý pro měřenou plochu, a to je jiná věc než mrtvý soubor.

### 10.3 Uzavřené práce, 26. září

| práce | soubory | stav |
| --- | --- | --- |
| Oddělení dat podle přihlášeného | `supabase/migrations/20260926180000_vlastnictvi_dat.sql`, `supabase/tests/vlastnictvi-dat.cjs`, `prime/brany.js`, `tasks/todo.md` | `289cc2c` na main, 104 kontrol zelených, **neaplikovaná** |
| Tichý prázdný fragment obrazovky | `preview/build.py` | `1e53472` na main, build na chybějící soubor padá, ověřeno mutací |

### 10.4 Zbývající práce, v pořadí, s vlastnictvím

| # | práce | výhradně tyto soubory | stav 26. září večer | ověření |
| --- | --- | --- | --- | --- |
| 1 | Oddělení řádků v `graf-tabulka` a `contribution-days` | `preview/chart-design.css`, `preview/moduly/05-graf.js` | **hotovo**, §10.8 | `kompozice-motion`, `control-states`, `console-design`, `grafy`, `mezery`, `kompozice`, `stul` |
| 2 | Hover: asimetrie Surface proti sklu, hover na hover, dvě doby přechodu | `preview/knihovna.css`, `preview/neu.css` | **změřeno, oprava nebyla potřeba**, §10.9 | `control-states`, `kompozice-motion`, `console-design` |
| 3 | Lov pro všechny tři účty (B2) | `20260926190000_li_hunt_po_uctetech.sql`, `lihunt/beh.js`, `supabase/functions/li-discovery/index.ts` | **hotovo, migrace nasazena 27. září 2026, viz §10.12 a oddíl o nasazení**, `LI-08` | `li-discovery-auth`, `lihunt`, `lihunt-testy`, `li-hunt-uctaty` |
| 4 | Lead na zakázku, atomicky a deduplikovaně (B1) | `preview/moduly/96-lautomation.js`, `20260926200000_lead_na_zakazku.sql` | **hotovo, migrace nasazena 27. září 2026, viz §10.12 a oddíl o nasazení**, `DAT-04` | `automation-ui`, `automation-profile-ui`, `lautomation`, `lead-na-zakazku` |
| 5 | Nové obrazovky | — | **nepřidává se**, §10.10 | 43 souborů = 41 `OBRAZOVKY` + 2 `PLACHTY`, 41/41 v geometrii i rohatce, 41/41 dosažitelných přes Index |
| 6 | Zápis do ledgeru a souhrn stavů | `tasks/todo.md`, `tasks/plan.md` | **hotovo**, §10.10 | 109 úkolů: 21 planned, 38 in-progress, 25 implemented, 20 blocked, 5 verified |

**Jediný soubor, který smí být ve dvou řádcích, je `index.html` a jeho odvozené výstupy, a proto je v každém kroku přebudovány až po tom, co je hotovo, ne během.**

### 10.5 Kandidáti na features, s oporou v backlogu

Vybráno z `docs/16-backlog.md` a `tasks/todo.md`, ne vymyšleno. Kandidát bez opory v backlogu je v repu odmítnut a je zde uveden, aby ho nikdo nepřehlédl a nešelimplementovat:

- **B2, Lov pro všechny tři účty** — `LI-08` (`tasks/todo.md:1613`). Rezervace běhu a rozpočet Lovu jsou dnes jednou pro celou firmu, takže druhý a třetí účet se fakticky nikdy nespustí, aniž to UI přizná. **Nejlepší kandidát, který s oddělením dat nerovná, naopak ho odstraňuje.** Vyžaduje změnu schématu, ne konfiguraci.
- **B1, lead na zakázku atomicky** — `DAT-04` (`tasks/todo.md:429`). Vzor už existuje pro Radar leady (`preview/data.js:5119`, `preview/moduly/40-obchod.js:4427`), takže mechanismus je hotový a jde ho znovu použít. Deduplikace musí být v RPC, ne v UI, jinak je to optimistický zápis, co `DAT-04` výslovně zakazuje.
- **B3, Capture jedním tlakem včetně hlasu** — `UI-06` (`tasks/todo.md:1013`). Zhruba 30 % hotovo, textová cesta funguje.

**Zamítnuto jako vymyšlené:** ranní briefing s AI shrnutím dne (nikde v backlogu, `tasks/plan.md:27` říká, že výsledkem není největší počet funkcí) a klientský self-service report (`tasks/plan.md:87` odmítá veřejné CRM, `docs/20-upgrade.md:437` zakazuje přidávat, co není zadáno).

### 10.6 Cena jedné nové obrazovky, ověřeno 26. září

- `preview/build.py:171` `OBRAZOVKY` a `:274` `SEKCE` jsou **dva různé seznamy**. Obrazovka může být v aplikaci a v galerii chybět bez jakékoli hlášky; přesně tak to bylo s `50-seo`.
- Navigace je v `MODULY` v `preview/data.js:2154`, ne v `build.py`.
- `build.py` **neporovnává** počet souborů na disku proti `OBRAZOVKY`.
- `mezery` i `kompozice` obrazovku bez geometrického záznamu **přeskočí**, místo aby spadly (`preview/mezery.js:1121`, `preview/kompozice.js:1799`). Dnes je stav v pořádku, 41 z 43 pohledů má záznam v obou a chybějí jen vysouvací plochy. Přepnout to na pád by bylo bezpečné, ale mohlo by dát falešný červený výsledek, když se plocha otevře jako `.view[data-view]`. Zatím tichá mezera.

### 10.7 Co se nesmí dělat, a je to zapsané kvůli tomu, aby se to nevymyslelo podruhé

- **`preview/pohyb.css:1455`, což maže každý `box-shadow` uvnitř `.plochy`, není chyba.** `preview/neu.css:84-108` výslovně říká, že vnější panel je jediný vlastník obvodu a vnitřní desky mají být ploché. Kdo na to narazí, nechá to být.
- **`--rule` není nedefinovaný token.** Je v `preview/chart-design.css:31` jako `--rule: var(--chart-grid)`, ale ten překryt je vymezený selektorem na grafové hosty, takže mimo ně je nedefinovaný. Příčina „chybí proměnná“ a příčina „mimo rozsah“ nejsou totéž a vedou jinam.
- `preview/tabulka.css` se nemaže, jen je bez plochy.
- **Klidový stav sedící na hodnotě, která patří hoveru, není chybějící recept, ale chyba klidu.** Nejete nemá kam jít a přidáním `:hover` se to neopraví. Ověřeno na popisku značky v Menu: `preview/console.css:176` dává `body.app.plochy .s-nabidka .mod .lbl` `color: inherit !important` a `preview/console.css:171` dává `.mod` `color: var(--neu-ink)`, takže v kůži Surface popisek trvale sedí na `rgb(29, 40, 52)` ve dni a `rgb(243, 246, 249)` v Noci, což jsou přesně ty hodnoty, kam `preview/etalon.css:3145` posílá `:hover`; v kůži sklo tentýž popisek sedí na `--ink-3`, tedy `rgb(76, 93, 112)` a `rgb(173, 189, 204)`, a hover se v obou případech projeví. Kdo hledá „chybí hover“, musí nejdřív změřit, zda se klidová hodnota od cílové hoverové liší; pokud ne, chybí oprava klidu, ne receptu. A recept v `preview/etalon.css:3145` proto v kůži Surface není mrtvý, je **inertní**: počítá do stejné hodnoty, kterou prvek už má, takže i když vyhrá, není to vidět. Rozdíl je zásadní, mrtvý recept se opraví přidáním, inertní se opraví změnou klidu.
- Žádná výjimka v `VYJIMKY` kvůli kosmetice, žádná tolerance zvýšená, žádný ratchet zvýšený.
- **Nástroj má časový limit 250 vteřin a `kompozice` běží 257.** Dnes potřebovala tři pokusy: dvakrát ji zabil právě ten limit, dřív než brána zapsala výstup, a potřetí spadla na `page.waitForTimeout: Target page, context or browser has been closed` v `preview/kompozice.js:1402`, protože nástroj ukončí celou skupinu procesů. Výstup, který by se k tomu vymyslel, by byl přesně ta chyba, která je nahoře. Řešení je buď delší limit, nebo kratší běh brány, nebo spuštění mimo limit, a je to rozhodnutí větší než dnešní opravy. `setsid` na macOS není; co zabere, je dvojitý fork v Pythonu s `os.setsid`.
- **Varianta B sjednotila hover na dlaždici nabídky na jeden kanál, výplň, silou podle materiálu.** Současně ubrala druhý signál v kůži sklo, kde se dřív rozsvítila deska i text, a v kůži Surface ho nikdy neměla, protože klidový popisek zdědí hotovou barvu rodiče z `preview/console.css:176`. Výsledek je jedno místo, které odpovídá, ve všech čtyřech kombinacích. **Ta ztráta nebyla změřena, jen usouzena:** oba kanály se hýbaly stejným směrem, takže její velikost je pravděpodobně menší, než vypadá. **Nepovažovat ji za prokázanou výhodu.** Kdyby se to někdy ukázalo jako chyba, vratné jsou obě změny dohromady, protože jsou jedna volba: oživit popisek v kůži Surface je jeden řádek v `preview/console.css:176`, ale pak se musí vzít zpět vyloučení v `preview/etalon.css:3162`, jinak se vrátí dvojí odpověď.
- **Nástroj, který vrací 68 chybných nálezů, je horší než žádný nástroj, protože jeho výstup vypadá stejně jako správný.** Dnes se to stalo dvakrát: výpočet z `document.styleSheets` zkrátil `X:hover::before` na `X::before`, a prohlížečová `border-spacing` se v `mimoZebrik` započítala jako materiálová úroveň. Kdo takový výpočet píše, musí ho napopřed ověřit na jednom známém případu, kde recept nebo úroveň **je**, a teprve pak mu věřit tam, kde hlásí, že chybí. To je opak toho, co člověk čeká, protože chybějící recept vypadá jako nález, ne jako chyba nástroje.

### 10.8 Oddělení řádků grafové tabulky, co se opravilo a co zůstalo otevřené, 26. září 2026

**Opraveno a změřeno.** `details.graf-tabulka > table` stavěl `preview/moduly/05-graf.js:695` jako úplně holý `<table>` bez třídy, takže ho nepoznal žádný vlastník v repu. Dnes má `class="q-tabulka"` a oddělení řádků nese `preview/chart-design.css`, na konci souboru:
```
body .graf-tabulka table { border-spacing: 0; }
body .graf-tabulka tbody tr:not([hidden]) ~ tr:not([hidden]) > :is(th,td) {
  border-top: var(--w-s) solid var(--rule-d);
}
```
`:is(th,td)`, protože modul píše popisek do `th[scope=row]` a hodnotu do `td`. Změřeno nad sestaveným `index.html`, Chromium, 402, 1440 i 1920, oba skiny: `borderTopWidth` druhého řádku 0px → 1px, výška řádku 21,0 → 44,3 bodu (po přidání třídy), **přetečení nula ve všech šesti kombinacích**. Dřívější mezera 2 px mezi řádky byla prohlížečová hodnota `border-spacing`, tedy mezera mimo žebřík, a proto byla zapsána do `mimoZebrik` v `preview/kompozice.js` jako kbelík `2.0`; po sjednocení na nulu odpadl a pin v `preview/kompozice-motion-test.cjs` byl posunut z 4 na 3 spolu s komentářem, proč.

Druhá oprava, stejný princip: `preview/chart-design.css:182` psalo `border-bottom: 1px solid var(--rule)`. `--rule` existuje jen uvnitř překrytu na grafové hosty, `.contribution-days` v tom výčtu není, takže zkratka byla neplatná při výpočtu a `border-bottom-style` spadl na `none`. Nahrazeno `var(--rule-d)`. Změřeno ve všech šesti kombinacích: šířka 0px → 1px, styl `none` → `solid`, výška řádku 39,5 → 40,5 bodu, **šířka tabulky a posuvník `max-height: 320px` beze změny**, takže viditelný box nemůže narůst.

**OPRAVENO 26. zari 2026 V `preview/premium.css`.** Pravidlo, ktere barvu oddeleni
  zhasišelo, melo `:is(thead,th)`. `border-color` se nedi, takze ted nese `thead th`,
  tedy jen bunky hlavicky, a `tbody th` i `tbody td` si barvu delitka ponechaji.
  `th[scope="row"]` zustava `th`, protoze `scope` nese vyznam pro odecitac, a v komentaru
  v tom pravidle je to napsane. Zmereno na druhem radku tabulky pod grafem, 402, 1440 i
  1920, oba skiny: `th` i `td` maji `1px solid` a **STEJNOU** barvu, Den
  `color(srgb 0.113725 0.156863 0.203922 / 0.2)`, Noc
  `color(srgb 0.952941 0.964706 0.976471 / 0.24)`.

**TATO VADA SPALA AZ DO DNESKA A PROBUZILA JI TEPRVE TATO TABULKA**, protoze do te doby
  v repu nebyla tabulka, ktera by mela soucasne `q-tabulka` a `th` v tele. Zadna brana
  to nemohla chytit, protoze se to nevyskytlo. Nize zapsany nalez zustava jako zaznam,
  jak to vypadalo pred opravou.

**NÁLEZ, KTERÝ SE NESMÍ ZAMALOVAT: `preview/premium.css:162` ubíjí barvu oddělení na buňce popisku.** Měřeno, 1440, Den, druhý řádek tabulky pod grafem:
```
th:  1px solid rgba(0, 0, 0, 0)                                <- barva průsvitná, linka se nekreslí
td:  1px solid color(srgb 0.113725 0.156863 0.203922 / 0.2)   <- linka se kreslí
```
Příčina je `preview/premium.css:162-163`:
`body.app.plochy.plochy :is(table.q-tabulka,table.crm-table) :is(thead,th) { border-color: transparent !important; ... }`.
Výřez `/tmp/po-trida.png` to ukazuje: linka je nakreslená jen pod sloupcem hodnoty a pod popisky (`Sep`, `Oct`, …) chybí. Pravidlo je staré, ale **do dneška bylo spící**, protože v appce nebyla žádná tabulka, která by měla `th` v těle a zároveň `q-tabulka`; třídě `q-tabulka` dostala právě tato grafová tabulka. Dvě místa v appce staví `th[scope=row]` v těle: `preview/moduly/05-graf.js:724` a `preview/moduly/72-github.js:637`. `th` zůstává `th`, protože `scope="row"` nese význam pro odečítač, takže oprava patří do `preview/premium.css`: v tomto výčtu má být `tbody td` a hlavička, ne každé `th`. **Nepravováno, čeká na rozhodnutí vlastníka `premium.css`.** Neopravil jsem to `!important` zespodu, protože `premium.css` je podle `preview/build.py` poslední vrstva schválně a bit s ním zápasit je to samé.

**NÁLEZ, KTERÝ JE VĚTŠÍ NEŽ PŘEDEŠLÉ A NEPROVENÝ: v kůži `plochy` nemá v appce žádná `.q-tabulka` viditelný obvod, rádius, plochu ani stín.** Změřeno nad sestaveným `index.html`, Chromium, 1440, Den, porovnáním tabulky pod grafem po přidání třídy s `table.q-tabulka` na Data. Výsledek je **bit stejný u obou**:
```
hrany 0px/0px/0px/0px none   radius 0px 0px 0px 0px
pozadi zadne   stin none   overflow hidden   vyskaRadku 44.3
```
Pravidlo, které to má napsané, je `preview/neu.css:226-233` (`border: 1px solid var(--neu-table-border)`, `border-radius: var(--neu-radius-m)`, `background: var(--sk-list)`, `box-shadow: var(--neu-out) !important`), ale žádná z těch čtyř hodnot v kůži `plochy` na výstupu neplatí. Týká se **každé tabulky v aplikaci**, tedy i těch, které tam jsou dnes (Data, Settings, Knihovna, Report). Oprava znamená posun geometrie na desítkách obrazovek a přebaseline rohatky, takže je to vlastní práce s vlastním měřením, ne vedlejší produkt jednoho dne. **Nepravováno.**

Vedlejší poznámka ke smlouvě kontrastu tabulky (`docs/48-visual-coherence-menu-motion.md:36-47`): bod 7, „nejméně 16 px vnitřního prostoru", plní `.q-tabulka` v `preview/knihovna.css:1246-1247` jen napůl, protože dává `padding: 12px 16px`, tedy 16 px vodorovně a 12 px svisle. **Neměřeno jako oprava, jen zapsáno.**

**Třetí výtěžek k `preview/tabulka.css`, která se nemaže.** Každý výskyt `.tb`, `.tb-okno`, `.tb-mrizka` a `.tb-seznam` v aplikaci mimo `<style>` je **řetězcový literál uvnitř `preview/tabulka.js`** (ve `postav()`, `kresliTabulku()` a ve staviteli režimu seznamu). V `index.html` není jediná značka modelu. Jediné místo, kde se model kreslí, je `preview/screens/30-report.html:739` uvnitř `<div class="tabulka lide-tabulka" data-p="lide">` na řádku 738, a plní ho `preview/moduly/75-report.js:328-331` přes `T.sestav`.

**Tato kostra SE KRESLÍ a není opuštěná.** Model se skládá, jakmile okno reportu má aspoň jednoho člověka: `preview/moduly/75-report.js:322-325` je `if (!dv.length) return;` a `dvojice()` na `:388` vrací `[]`, když `t.lide` je prázdné. Brány to nevidí ze dvou důvodů a **oba jsou záměr, ne chyba**:
- `preview/build.py:810` `bez_ukazky()` záměrně vyprázdní slot `data-p="lide"` v aplikaci, protože appka je ostrá a otevírá se prázdná, než se moduly vykreslí. Ověřeno: `index.html` má `<div class="tabulka lide-tabulka" data-p="lide"></div>`, zatímco `nahled/index.html` si celou kostru `.tb → .tb-okno → .tb-seznam` ponechává, protože galerie je referenční snímek.
- Běh bez sítě nemá commity (`preview/sit.js` je zavírá), takže `dvojice()` vrátí `[]` a `T.sestav` se ani nezkusí.

Navíc `preview/print.css:327,331` má pravidla pro `.s-report .tb-mrizka`, tedy i tisková cesta čeká, že tam model bude. Závěr: `preview/tabulka.css` má jediného živého hosta a v nasazené appce bez dat se nekreslí. **Nesaženo na to.**

**TRIDA q-tabulka PRINASI I TYPOGRAFI, A TA PATRI DO VRSTVY GRAFU.** Trida prinesla z
  `preview/knihovna.css:1245` a `:1248` sazbu datove tabulky (`var(--t5)`, `var(--t5-lh)`,
  tedy 20,3 bodu na td a 17,4 na th) a tim pribyly na obrazovku dve nove hodnoty prokladu.
  Sazba se vraci v `preview/chart-design.css`, ne v `grafy.css` a ne shora `!important`.
  **VZADNOST, KTEROU JE NUTNO ZNAT: `preview/surface.css:284` dava bunkam datove tabulky
  v kuzi plochy `line-height: 1.45` se vzadnosti (0,4,1), a bezne
  `body .graf-tabulka table :is(th,td)` ma jen (0,1,3), takze PROHRAJE a pravidlo se
  neprojevi, aniz by to bylo na prvni pohled videt.** Proto je zapis
  `body.plochy.plochy .graf-tabulka table.q-tabulka :is(caption, th, td)`, tedy (0,4,3).
  Po navratu sazby je `prkl` zpet 11 na Runway a 9 na Cash a `r4` zpet 8 a 3, ve vsech
  trech sirkach a obou kuzich, tedy presne hodnoty pred tridou.

**CO SE NEPODARILO A JE TO K ROZHODNUTI, NE K DOPOCITANI: vyska radku neni 44,3, ale
  46 bodu.** Sazba datove tabulky davala `line-height` 20,3 bodu a pri vnitrnim odstupu
  12 bodu radek 44,3. Grafova sazba, tedy zděděnych 21 bodu, se stejnym odstupem dava
  **46,0 bodu**, o 1,7 bodu vic. Drzet presne 44,3 by slo jedine se svislym odstupem
  11,65 bodu, coz je hodnota mimo kazdy zebrik a nevymyslim ji. Volba mezi „vyska radku
  44,3“ a „grafova sazba 21“ je zadani, ne dopočet; **zapsano, nerozhodnuto.**

**Posun rohatky po přidání třídy, zapsán, nepřebaselineován.** `preview/kompozice.js` hlásí proti rohatce posun na **dvou obrazovkách, přesně těch dvou, kde `details.graf-tabulka` je**, ve všech třech šířkách:
```
Runway  402/1440/1920  prkl 11.0 → 13.0   r4 8.0 → 9.0
Cash    402/1440/1920  prkl  9.0 → 11.0   r4 3.0 → 4.0
(stav po přidání třídy; po navrácení sazby výše jsou obě hodnoty zpět, viz blok o typografii)
```
`prkl` je počet různých prokladů na obrazovce a `r4` počet těch, co neleží na násobku 4. Příčina: třída `q-tabulka` přinesla z `preview/knihovna.css:1245` `font-size: var(--t5)` a `line-height: var(--t5-lh)` do tabulky pod grafem, a tím došla na obrazovku jedna nová hodnota prokladu, která není násobek 4. **Žádná jiná obrazovka se nepohnula**, `mezery` proti snímku je zelená a `stul` má 410 měření bez jediného problému. Rohatka ani snímek nebyly přepsány a nesmí být přepsány bez rozhodnutí vlastníka; `prime/brany.js:195` v běhu navíc vyhazuje `MEZERY_ZNOVU`, `KOMPOZICE_ZNOVU` a `PRETEK_ZNOVU` z prostředí, takže se přebaselineovat ani nedalo.

### 10.9 Měření práce 2 (hover, klid, doby) a co z toho zůstalo otevřené, 26. září 2026

**CO TATO SEKCE JE A CO NE.** Toto je záznam měření, ne další oprava. **V této
session nebyl změněn jediný řádek kódu.** Změny z obou prací, které tu už byly
zapsané v §10.8, byly ověřeny a zelené; nic se nepřidávalo, protože měření
žádnou novou vadu nepotvrdilo. Níže je přesně to, co bylo změřeno, a přesně to,
co zůstalo nezavřené.

**BRÁNY, JEDEN BĚH, JEDEN STROM.** Dvě dávky, obě přes `prime/brany.js`, obě
zapsané s `git status --porcelain` před a po:

| dávka | brány | kód | výstup |
| --- | --- | --- | --- |
| 1 | build, fikce, kompozice-test, kompozice-motion, control-states, console-design, grafy, soucastky, skeu, shoda-skeu | všech 10 × **0** | `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-sVaZrR` |
| 2 | stul, mezery, pretek, check, projdi, shoda, ux-states, pipeline, pipeline-navigation, pipeline-responsive | všech 10 × **0** | `/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/prime-brany-CLmER4` |

Krátká rozhodující řádka, ne celý log: `stul 0 obrazovek: 41, šířek: 5, skinů: 2,
měření: 410, problémových: 0`; `pretek 0 nálezů celkem 12 … potíží 0`; `check 0
obrazovek: 42, problémových: 0 … textu pod laťkou: 0`; `kompozice-motion 0 PASS: 4
JS-reveal cases and 4 real 1px negative controls`. **Dvacet bran, dvacet nul.**
`kompozice` v této sessioně nebyla spuštěna, viz dole.

**STROM SE ZA BĚHU HYBAL A JE TO ZAPSÁNO.** Mezi první a druhou dávkou přibyly
cizí soubory: `lihunt/beh.js`, `preview/moduly/96-lautomation.js`,
`preview/screens/02-nabidka.html`, `supabase/functions/li-discovery/index.ts`.
Sestavený `index.html` byl přitom zapsán v 19:33:36 a už se nepřepsal, takže
**všechny dvě dávky měřily stejný neměnný artefakt**; to je ta vlastnost, na
které záleží, a proto je výsledek platný pro práci 1 i práci 2. Změna
`02-nabidka.html` sice přibyla do Menu, ale jen jako tlačítko Privacy policy do
`.deska-bok`, který `preview/console.css:161` v kůži Surface skrývá, a řádky
`.mods .mod` ani `.lbl` se jí nedotýká. **Srovnání `git status --porcelain` mezi
dávkami:** `/tmp/status-before-batch1.txt` proti `/tmp/status-after-batch2.txt`.

**MĚŘENO, KLID PROTI UKAZATELI, NAD SESTAVENÝM `index.html`, BEZ SÍTĚ.**
Nástroj: `/tmp/mereni-rychle.cjs`, výstup `/tmp/mereni-rychle.log`, Chromium
přes `bezSite`, 1440 a 1920, všechny čtyři kombinace kůže a vzhledu, ukazatel
přes `page.mouse.move` do středu boxu a `matches(':hover')` ověřeno při každém
čtení. Nejete se čekalo 500 ms po a 360 ms před, tedy víc než nejdelší doba
přechodu na těchto prvcích.

| prvek | kůže | klid | za ukazatelem | viditelné? |
| --- | --- | --- | --- | --- |
| `q-btn.obrys` (Provoz) | Surface/Den | `filter: none` | `brightness(1.06)` | **ano** |
| `q-btn.obrys` (Provoz) | Surface/Noc | `filter: none` | `brightness(1.06)` | **ano** |
| `q-btn` bez varianty | Surface/Den i Noc | `filter: none` | `brightness(1.06)` | **ano** |
| `q-btn.obrys` (Provoz) | sklo/Den | `rgba(0,0,0,0)` | `rgba(0,0,0,0.04)` | ano |
| `q-btn.obrys` (Provoz) | sklo/Noc | `rgba(0,0,0,0)` | `rgba(255,255,255,0.08)` | ano |
| `pipeline-switch button` | Surface/Den | `rgba(0,0,0,0)` | `rgba(0,0,0,0.04)` | **ano** |
| `pipeline-switch button` | Surface/Noc | `rgba(0,0,0,0)` | `rgba(0,0,0,0.18)` | **ano** |
| `pipeline-switch button` | sklo/Den i Noc | kurzor `default`, 19 bodů | beze změny | záměr, viz níže |
| `pipeline-stages button` | sklo/Den i Noc | kurzor `default`, 19 bodů | beze změny | záměr, viz níže |
| `s-nabidka .mod .lbl` | všechny čtyři | beze změny | beze změny | barva mrtvá, viz níže |

**Tři věci z tabulky, které je třeba číst správně.**

1. **Hover na tlačítkách v kůži Surface existuje a je viditelný, a to je
   výsledek práce 2, ne zázrak.** Před zápisem do `preview/neu.css:224-228`
   byl v kůži Surface `q-btn.obrys` a `q-btn` bez varianty bez odpovědi; dnes
   oba mění `filter` z `none` na `brightness(1.06)`, tedy přesně tou hodnotou,
   jakou už používaly plné tlačítko (`preview/etalon.css:8383`) a jakou má
   i `preview/etalon.css:8367` pro filtr. Hodnota 1,06 je tedy převzatá, ne
   vymyšlená. **Klid tedy nesedí na hodnotě svého hoveru**: klid je `none`,
   hover je `1.06`, rozdíl je viditelný ve všech čtyřech kombinacích.
2. **`pipeline-switch` a `pipeline-stages` mají ve skle kurzor `default` a rozměr
   19 bodů, a to je vědomá volba, ne chyba.** Pravidlo v
   `preview/crm-console.css:110-140` je záměrně omezené na `body.plochy`, tedy
   na kůži Surface, kde je cíl 44×44. Ve skle jde o malý ovladač v liště, a
   `preview/console.css:176` už ve skle dává jiný kanál. Změna kurzu ve skle by
   slíbovala kliknutí na ploše, která ho v té velikosti nechce.
3. **Popisek značky v Menu už není druhý kanál, protože se jeden odebral.**
   `.mod .lbl` dává ve všech čtyřech kombinacích `ZADNA ZMENA`, tedy barva se
   při najetí na dlaždici nemění nikde. Kanál je jeden a je to výplň
   `preview/console.css:176` na `.q-polozka`. To je přesně ten závěr, který
   §10.7 zapsal a který je potvrzen proti sestavené appce, ne odhadem.

**CO SE NEPOHNULO, A TO JE VÝSLEDEK, NE VÝJIMKA.** U všech devíti měřených
prvků ve všech osmi kombinacích (`2 šířky × 4 kůže a vzhled`) platí:
**posun boxu žádný, přetečení dokumentu žádné, výška prvku stejná před i po
najetí.** Konkrétně: `pipeline-switch button` 44 body před i po,
`q-btn.obrys` 40 bodů před i po, `s-nabidka .mod` 52 body v kůži Surface před i
po. `stul` (410 měření, 0 problémových), `mezery` (197 s, 0) a `pretek`
(282 s, 0 potíží) potvrzují totéž na celé ploše. **Žádná výjimka v `VYJIMKY`
nebyla přidána, žádná tolerance nebyla zvednuta, rohatka ani snímek nebyly
přepsány, `MEZERY_ZNOVU`, `KOMPOZICE_ZNOVU` ani `PRETEK_ZNOVU` nebyly nikdy
nastaveny.**

**POŘADÍ VRSTV, ZMĚŘENO ZNOVU NA TOMTO STROMU, ABY BYLO JASNÉ, ŽE OPRAVY
PRÁCE 1 A 2 SOUDRŽÍ V JEJÍCH SOUSTAVEJÍCÍCH SOUBORECH.** Bajtové offsety prvního
výskytu v sestaveném `<style>`: `etalon` 55 812, `knihovna` 111 183,
`tabulka` 264 295, `kokonut` 335 187, `pohyb` 373 680, `design-system` 449 514,
`surface` 574 921, `neu` 590 055, `console` 592 027, `chart-design` 626 305,
`crm-console` 651 246, `seo-public` 656 569, `premium` 661 618. Tedy
`chart-design` i `crm-console` leží nad `neu` i `console`, a oprava, která by
šla do `tabulka.css` nebo `knihovna.css`, by se při nejbližší změně vyšší vrstvy
ztratila. Nově zjištěno a zapsáno: `kokonut.css` (offset 335 187) leží **pod**
`pohyb.css` a hluboko pod `neu.css`, takže jeho vlastní `:hover` recepty
(`.q-ucet-spoust`, `.q-nastroje-kus`, `.q-reflektor-dlazdice`) jsou v kůži
Surface přepisovatelné a je třeba je posuzovat vzhledem k `neu`.

**CO ZŮSTÁVÁ ČERVENÉ NEBO NEZAVŘENÉ, A PROČ.**

- **`kompozice` nebyla v této sessioně spuštěna.** Její běh trvá 257 s a
  nástroj má strop 250 s (§10.7). Běžela by se spuštěním mimo limit, dvojatým
  forkem s `os.setsid`; na to už v této sessioně nezbylo místo. **Je to
  jediná brána z plánované sady, která chybí, a její výsledek v §10.9 není.**
- **`console.css:76` nese třetí dobu přechodu a je to vada, která se neopravila,
  protože se nezměřila.** Stojí tam `transition:scale 180ms var(--ease-out)`.
  Zkratka přepisuje celý `transition`, tedy i `transition-property` i
  `transition-duration`, a `console.css` leží v sestaveném stylu **nad
  `pohyb.css`**, takže v kůži Surface zabíjí to, co `preview/pohyb.css:3197-3204`
  na medailon píše: pružinový návrat `--t-pruzina-karta` 270 ms a stisk
  `--t-stisk` 0,08 s (`preview/pohyb.css:3202`, `preview/etalon.css:4361`, obě
  mají nižší váhu než to pravidlo, 0,2,1 proti 0,3,1). **Proč to nebylo opraveno:
  medailon se v této sessioně nepodařilo změřit.** Selektor
  `.view.on .dock .medallion` na obrazovce Přehled vrátil ve všech osmi
  kombinacích `PRVEK NENALEZEN`, takže nemám číslo klidu a číslo za nejete a
  nesmím zapsat změnu, kterou by nebylo čím ověřit. Opatrný kandidát na opravu,
  kdyby ho někdo změřil správně, je zrušit v `console.css:76` ten přechod
  úplně a nechat vlastníka přechodu být `pohyb.css`, což je vrstva pod
  `console.css` a má pro to psaný důvod.
- **`console.css:130`, `transition:transform 150ms` na šipce `.pr-values`.** Je
  to rozbalovací prvek, tedy pohyb obsahu, ne stav ovladače, a patří do rodiny
  `--t-plocha-in/out`, ne mezi dvě doby stavu. **Nezměřeno a neopraveno**,
  protože jeho hodnota je číslo z cizí rodiny a změnit ji bez měření
  `kompozice` by byl zásah do pohybu, který nikdo v této sessioně nezměřil.
- **Tři doby stavu, ne dvě, a to je vědomá odchylka od zadání, která se
  nezavřela.** Na `q-btn` v kůži Surface se dnes měří `background-color`, `color`
  a `border-color` za 0,25 s, `filter` za 0,15 s, `box-shadow` a `transform`
  za 0,08 s. Zadání práce 2 chtělo přesně dvě: stisk 0,08 s a dosednutí
  0,25 s. **Proč ta třetí zůstala:** filtr 0,15 s má už napsaný a změřený
  důvod v `preview/pohyb.css:2911-2916` („doba stavu, který se rozsvítí, ne
  dojíždí"), a je to chování, které dnes nesou i plná tlačítka
  `preview/etalon.css:8383`. Přepsat to na 0,25 s by znamenalo změnit cizí
  změřené rozhodnutí v `pohyb.css` a `etalon.css`, což je větší zásah než
  tato práce. **Zapsáno, nerozhodnuto, je to volba vlastníka.**
- **`.q-plotna` a řad etap Pipeline se v této sessioně nezměřily.** Obě
  opravy jsou v repu zapsané (`preview/knihovna.css:6104-6117`,
  `preview/crm-console.css:110-140`) a obě brány, které je mohou chytit,
  jsou zelené, ale **moje vlastní měření je nepotvrdilo** a nesmí se tvářit,
  že potvrdilo.
- **`preview/tabulka.css` má v kůži Surface jednoho živého hosta, který se při
  běhu bez sítě nekreslí.** Z §10.8 to je zapsané a nic se nezměnilo: soubor se
  nemaže.

**SOUHRN PRO VLASTNÍKA DVOU ŘÁDKŮ.** Práce 1 je zelená na deseti branách
včetně `stul`, `mezery`, `pretek` a `shoda-skeu`; práce 2 je zelená na
`control-states`, `console-design` a `kompozice-motion` a hover je změřen
viditelný ve všech čtyřech kombinacích kůže a vzhledu, bez posunu a bez
přetečení. Chybí jedna brána, `kompozice`, a leží tu dvě nepopsané doby
přechodu na medailonu a na šipce rozbalovacího prvku, obě zapsané výše s
důvodem, proč nebyly opraveny.

### 10.10 Závěr dne: dvě datové smlouvy, dvě vizuální neshody a jeden otevřený nález, 26. září 2026 večer

**Plný manifest bran 70/70 exit 0**, poprvé za celou tuto práci, na artefaktu
`12d15e40d3908c7b12e2d32c403819c5ff7c279db1d2a128d03ceaa277cfd1e6`. `kompozice`
běžela poprvé od doby, co se změřilo, že má 261 s proti stropu 250 s nástroje, a
prošla; běh šel dvojatým forkem s `os.setsid` a logy jsou mimo repo, aby se
běh nepřerušil se selháním nástroje. `git status --porcelain` byl před během i
po něm stejný. **Od té doby se změnily obě nové migrace a jejich testy, takže
zelený běh je výsledek běhu, ne dnešní stav kódu.** Znovu ho je nutné pustit
před jakýmkoli vydáním, a je to 34 minut CPU, takže se pouští na výslovný
požadavek.

**Co dnes přibylo do kódu, všechno změřené:**

- `supabase/migrations/20260926190000_li_hunt_po_uctatech.sql`: stav Lovu je
  na účet, ne jeden řádek pro celou firmu. Klíčem je `account`, povolením
  `hunt_enabled` a záznamem rozhodnutí `hunt_decided`. Přepisuje šest funkcí,
  `lihunt/beh.js` čte stav podle účtu, `li-discovery/index.ts` loví jen povolené
  účty a plánovac může požádat o více, každý s vlastní rezervací.
- `supabase/migrations/20260926200000_lead_na_zakazku.sql`:
  `public.li_lead_to_job(lead_key, request_key)` založí zakázku a její vazbu na
  lead v jedné transakci, po kontrole `auth.uid()`, `je_nas()` a vlastnictví
  schránky, firmy i cíle. UI už nepíše optimisticky: `preview/moduly/96-lautomation.js`
  posílá `sklad.srovnej`, RPC, `sklad.stahni`, a hlásí to, co řekl server.
- Dvě nové brány `li-hunt-uctaty` a `lead-na-zakazku`, opravený stavový dotaz
  Lovu v UI, upřímněné fixture obou Lovových testů a tři dokumenty srovnané s
  kódem.
- Jeden řádek na zásady soukromí v `preview/screens/02-nabidka.html`, který
  `preview/build.py:226` slíbil a který v repu chyběl.

**Recenze našla tři chyby, které by člověk objevil až při aplikaci migrace, a
všechny tři jsou opravené s vlastní mutací, která test rozsvítí červeně:**

1. Server vydával číslo zakázky ve tvaru `ZAK 2026/001`, které
   `preview/data.js:5784` neparseuje, takže klient by začal znovu od `001`.
2. Manuální spuštění Lovu se týkalo prvního vlastněného účtu, zatímco databáze
   označila první účet **s povolením Lovu**. U dvou účtů se tedy pustil jiný,
   `li_claim_hunt` vrátil `null` a UI hlásilo úspěch.
3. Opakované spuštění migrace znovu zapnulo Lov, který člověk vypnul, protože
   `hunt_enabled = false` znamená „nikdy nebyl rozhodnut" i „vypnul to".

**Žádná obrazovka nechybí.** V `preview/screens/` je 43 souborů, `OBRAZOVKY` má
41 záznamů, `PLACHTY` 2, obojí mají záznam v geometrii i v rohatce, a všech 41 je
dosažitelných přes generovaný Index. Položka 5 v §10.4 tedy nemá co přidávat;
úplný výčet s příkazy je v `scratchpad/plan-1.0.1/root/seznam-obrazovek.md`.

**Odkaz na zásady soukromí v kůži Surface nevidí `.pr-quicklinks`, protože
`preview/console.css:159` celý ten aside v této kůži skrývá, a to je záměr.**
Zásady jsou v té kůži dostupné za dva kliky přes Settings -> Index, změřeno v
Chromium nad sestaveným artefaktem na 402 i 1440 v obou kůžích. Zda Index
stačí, je rozhodnutí vlastníka, ne chyba.

**Co zůstalo otevřené 26. září večer, a je to tři věci, ne „vše hotovo“:** všechny tři dnes zavřené. `VIS-11` a `VIS-12` 26. září (§10.11), obě migrace 27. září (§10.12 a oddíl „NASAZENÍ DO PRODUKCE“ v `tasks/todo.md`). Předsunuto je to proto, aby záznam o tom večeru nezmizel.

- `VIS-11` v `tasks/todo.md`: `preview/console.css:76` píše
  `transition:scale 180ms`, což je zkrácený zápis, a tím v kůži Surface zabíjí
  pružinový návrat i přechod stínu medailonu doku. Změřeno: Surface
  `scale` 0,18 s, sklo `box-shadow, transform, scale` 0,2 s, 0,2 s, 0,23 s.
  **Nepraveno:** práce byla přerušena žádostí o úlevu CPU. `VIS-12` má stejnou
  formu, ale je to rozhodnutí vlastníka, jestli Board patří do hlavní nabídky.
  **Opraveno 26. září 2026, viz §10.11:** obě položky této věty jsou hotové,
  `VIS-12` opravenou a změřenou.
- Obě nové migrace jsou v repu otestované a **neaplikované**. `setval`,
  `on conflict (account) where account is not null` a nové sloupce jsou
  ověřené čtením textu, ne cistem PostgreSQL, protože v tomto prostředí není
  žádná databáze ani `@electric-sql/pglite`. **Tato věta neplatí od 27. září
  2026, viz §10.12:** `migrace-pg` běží na skutečném PostgreSQL 17.11 a obě
  migrace jsou odpoledne v produkční databázi.
- **Stav pushnutí, opravené 26. září 2026 večer:** §10.10 psalo „žádný push,
  deploy ani promote neproběhl" a to už neplatí. První část dne byla
  commitnuta a pushnuta na `main` (`289cc2c..8d77fef`, osm commitů, autor
  Dawe583, včetně obou nových migrací a jejich bran). Deploy z toho pushnutí
  spustil Vercel sám, `promote` ani jiný ruční zásah neproběhl. **Obě
  migrace přesto v produkční databázi nejsou**, takže tlačítko „Make it a
  job" na Leads vrátí hlášku serveru, dokud je neaplikuješ.
  **Opraveno 27. září 2026:** obě migrace jsou v produkční databázi a tlačítko
  už pracuje. Popis zůstává, protože popisuje večer 26. září; dnešní stav je
  §10.12 a oddíl „NASAZENÍ DO PRODUKCE, 27. září 2026“ v `tasks/todo.md`.

### 10.11 Druhá polovina dne: medailon, Board a to, co se při tom ukázalo, 26. září 2026

**`VIS-11` opraveno podle smlouvy materiálu, ne podle intuice.** Zkrácený zápis
`transition:scale 180ms` v `preview/console.css:76` mazal seznam vlastností,
ale prosté smazání by bylo chybné: medailon je zároveň `.neu-btn`, takže by
vyhrál seznam z `preview/neu.css` a **vrátil `box-shadow`, který smlouva v této
kůži zakazuje**. Smlouva je napsaná v `preview/pohyb.css:3179-3188` (vlna
HLOUBKA, 2. září): v kůži Surface se stín nepřechází vůbec, úroveň se přepne
skokem v témže snímku, kdy začne posun. Seznam tedy přepisuje `console.css`,
tedy vrstva nad vším, co by ho mohl zkratit, a to doslova tou smlouvou.

Změřeno v Chromiu nad sestaveným `index.html`, 402, oba vzhledy, pohyb
povolený, před a po:

| kůže | před | po |
| --- | --- | --- |
| Surface (dodávaná) | `scale` 0,18 s, nic jiného | `transform, translate, scale, background-color` při `0,27 s, 0,27 s, 0,23 s, 0,15 s`, `box-shadow` v seznamu není |
| sklo (laboratoř) | `box-shadow, transform, scale` `0,2 s, 0,2 s, 0,23 s` | beze změny |

Stisk zůstává 0,08 s a pružina běží (odečet `scale` 0,964 je snímek uprostřed
animace). Záměrně zůstalo: `transform:none !important` a `translate:0 0
!important` v `console.css:210`, protože medailon je v této kůži centrovaný
`left:calc(50% - 26px)` a bez toho by se posunul o půl šířky.

**`VIS-12` nebylo jen o Board, ale o čtyřech obrazovkách, které appka skrývala.**
Board slíbily dvě místa (`preview/build.py:209-211` a
`docs/15-rozdelovnik-reporty-github.md:52`), ale nebyl ani v `MODULY`, ani v
`MENU_SKUPINY`, takže se v nabídce nikdy neukázal. Když se to opravilo,
vyšlo najevo, že v `MENU_SKUPINY` chybí i `automation-leads`,
`automation-sends`, `automation-accounts` a `automation-replies`, které v
`MODULY` i ve statickém opisu v `02-nabidka.html` **jsou**. Appka je tedy
skrývala a galerie je ukazovala, tedy referenční snímek nabídky, kterou appka
nemá. `preview/build.py:579` je na to zelený, protože porovnává `MODULY`
proti fragmentu; **třetí seznam nikdo neporovnával** a to je díra v kontrole,
ne jen ve kódu.

Značka Boardu je z Lucide 1.48.0, `icons/layout-dashboard.svg` (ISC, staženo z
unpkg), stejně jako ostatní značky `MODULY`, protože vymyšlená geometrie je v
repu zakázaná. `python3 preview/build.py` vypíše `moduly v nabídce: 20` proti
19 před opravou. Změřeno: dlaždice 338x52 na 402, 456x52 na 874, 333x52 na
1440, přetečení 0 ve všech osmi kombinacích kůže a vzhledu, Tools vzrostla z 6
na 10 dlaždic, klik na Board otevře `data-view="board"` všude.

**Třetí nález, který se neopravil, protože je to psaný záměr vlastníka:**
`VIS-13`. Medailon v kůži Surface nemá pod ukazatelem žádnou odpověď:
`preview/console.css:74` přepisuje `box-shadow` svým `!important` a
`preview/console.css:210` totéž na `translate`. Změna *úrovně* stínu smlouvu
materiálu neporuší (ta zakazuje stín přecházet, ne se měnit), ale jestli má
medailon na telefonu s myší reagovat vůbec, je to volba, která se musí
napsat. U obrazovky `ridic` je to stejné: není v `MODULY` a **nikde není
napsáno proč**, na rozdíl od `soukromi` a `knihovna`, kde záměr výslovný.
Záměr nevymýšlím, protože je to tvé slovo, ne odhad.

**Všechno zelené na cílených branách:** `build`, `fikce`, `check`, `elevace`,
`grafy`, `soucastky`, `kompozice-test`, `kompozice-motion`, `control-states`,
`console-design` (11/11), `kompozice` 276 s, `stul` 410 měření bez problému,
`mezery` 199 s, `pretek` 285 s. Vyšší nabídka tedy nerozbila geometrii, snímek
ani přetečení. Závěrečný celý manifest běží na finálním artefaktu; jeho výsledek
je v `tasks/todo.md` §Stav integrace.

### 10.12 Migrace ověřené na skutečném PostgreSQL, 27. září 2026

Nejstarší omezení tohoto plánu bylo „v tomto prostředí není žádná databáze, takže
`setval` a `on conflict` jsou ověřené jen čtením textu". **To už neplatí.**
Na stroji je PostgreSQL 17.11, takže se to dalo udělat opravdu, a je to udělané
jako brána `migrace-pg` (`supabase/tests/migrace-pg.cjs`): vlastní cluster v
dočasném adresáři, všech 44 migrací v pořadí, data odpovídající běžícímu
datovci, **a teprve potom** dvě nové migrace. Měřeno 44/44 a 25/25 za 1,8 s.

Tím je ověřeno to, co text nikdy neověří: plpgsql se zkompiluje, `setval` a
`on conflict (account) where account is not null` platí, `revoke` a `grant`
drží (`li_claim_hunt` nemá `execute` pro nikoho, `li_backend_hunt` jen pro
`service_role`), přesun stavu Lovu na správný účet nenechá ztratit `run_number`
ani `status`, **opakování migrace nezapne Lov, který vlastník vypnul**, dvě
rezervace jsou nezávislé, klíč poctatosti drží jednu zakázku a číslo `001` jde
přečíst stejně jako v `preview/data.js:5784`. Oba nálezy recenze z 26. září
jsou potvrzené na serveru a oba byly ověřené mutací, která bránu otočila do
červena.

Vlastní chyba, která se v téhle bráně objevila a je zapsaná, protože by jinak
zůstala tichá: brána nejdřív při opakování pustila *kopii* migrace uloženou
vedle sebe. Ta se od repa odpojila, takže smazání stráže v repu neudělalo nic
a brána zůstala zelená. Důkaz, že je ta past nebezpečná, je ten, že první
negativní kontrola prošla. Dnes `pg-dukaz.sql` pustí přímo soubor z
`supabase/migrations/`, takže se shoduje nadpis s tím, co je v repu.

**Lidský krok, který už proběhl:** nasazení do Supabase. `service_role` klíč
nesmí do chatu ani do repa, takže ho musel použít vlastník, a to je přesně to,
co brána `migrace-pg` ověřit nemůže. **Obě migrace jsou odpoledne 27. září 2026
v produkční databázi** a tlačítko „Make it a job“ na Leads už pracuje; záznam je
v `tasks/todo.md`, oddíl „NASAZENÍ DO PRODUKCE, 27. září 2026“. Otevřené
zůstává jen `20260926180000` a `prirad_vlastnika('<mail>')`, protože komu patří
řádek, je lidské rozhodnutí, ne dotaz.

> **Oprava 28. 9. 2026:** „Otevřené zůstává jen `20260926180000` a
> `prirad_vlastnika('<mail>')`“ podhodnocuje rozsah lidského kroku. Funkce
> (`supabase/migrations/20260926180000_vlastnictvi_dat.sql:497-531`) doplňuje
> `owner_user_id` jen tam, kde je sloupec prázdný, a to na 19 osobních
> tabulkách, `li_accounts` a `li_targets` (`:524-531`). `li_leads` ani
> `li_companies` vlastníka na řádku nemají: filtr vede přes účet
> (`:612-626`) a přes cíl (`:634-647`). Po migraci proto zůstanou nevidět
> 490 z 502 leadů (490 mají `account is null`,
> `scratchpad/plan-1.0.2/produkcni-audit.md:20`) a všech 515 firem (všech
> 515 má `target = null` a `li_targets` má 0 řádků, `produkcni-audit.md:22`
> a `:43`), protože funkce `li_leads.account` ani `li_companies.target`
> nezapisuje. Počty jsou zaznamenaný snímek auditu, ne živý dotaz. Vedle
> migrace a `prirad_vlastnika` je tedy třetí lidský krok: rozhodnout, jestli
> se těm řádkům účet a cíl doplní, nebo se záměrně vyřadí. Viz
> `tasks/plan-1.0.2.md`, Vlna 2 bod 2.5.
