# Backlog: co zbývá udělat

## Aktuální stav, 21. září 2026

Tento oddíl má přednost před historickými stavy níže.

### Dokončeno v repozitáři

- Papayai je statická PWA s kanonickými provozními daty v Supabase.
  Přihlášení je skutečné a neexistuje demo identita.
- Desktop používá postranní navigaci, telefon spodní dock. Grafy a mobilní
  chování používají upravenou vrstvu Motion.
- Hunter volá primárně přímo NVIDIA s výchozím modelem
  `nvidia/nemotron-3.5-lightning-30b-a3b`. Model i náhradní kandidáti se
  nastavují prostředím; výchozí seznam náhrad je prázdný a kandidát bez
  klíče se nespouští. OpenRouter ani Prime Agent runtime nejsou v cestě.
  Dne 28. září 2026 vrátily oba volné modely Token Harbor HTTP 429, proto
  Token Harbor není náhradou.
- Hunter workflow v GitHub Actions, kořenový `nalezy.json`, jeho Vercel
  hlavička a statický zapisovač byly odstraněny. Kanonický nález je lead
  v Supabase s původem v `li_leads.data.hunter`; z těchto leadů se plní
  projekty Radaru.
- RPi runtime a systemd jednotky jsou nainstalované bez spuštění.
  Instalace a `systemd-analyze verify` mají exit 0. Na Node 20 na RPi
  prošlo 8 modelových testů, `hunter/nasucho.js` a `hunter/outreach-nasucho.js`.
  Root-only záloha je `/var/backups/papayai-runtime-20260922-2205/before.tar.gz`.
  Služby i timery zůstaly inactive/disabled.
- `hunter/import-synx.js` je ve výchozím stavu dry-run. Zápis vyžaduje
  současně `SYNX_IMPORT_APPLY=1` a `PAPAYAI_RUNTIME_AUTHORIZED=1`.
- Migrace `0022_hunter_outreach.sql`, draft-only runtime a atomické RPC
  jsou připravené v repozitáři. Nic z toho neposílá zprávy.
- `20260922000000_povoleni_rls.sql` je připravená dopředná oprava RLS.
  `public.povoleni` ukazuje každému přihlášenému pouze vlastní řádek
  podle e-mailu v JWT. Produkce ji zatím neaplikovala.
- `20260922010000_li_search_usage_places.sql` je dopředná oprava rozpočtu
  Lovu. Povolený zdroj `places` odpovídá kódu sběru a zápisu. Produkce ji
  už aplikovala: `pg_constraint` ukazuje `CHECK (source = ANY
  (ARRAY['linkedin','serper','places']))` a v `li_search_usage` existuje
  9 řádků se `source = 'places'`.
- `lihunt/kontrola.js` posílá `Range: 0-0`, přijímá korektní odpověď 206
  a při chybějícím `Content-Range` zastaví běh. Rozpočet tak nespadne na
  velikost těla omezeného na jeden řádek.
- Živý SEO běh nad webem z `SEO_WEBY` prošel. Načetl 29 stránek
  (`seo.json`, `weby[0].stranek` a `stopy`; tehdy v běhu psáno 50), vyhodnotil
  skóre 70 a uložil 30 z 124 nálezů do `seo.json` (`weby[0].nalezy`, 30 položek).

### Externí stav a blokátory

- Historie: živý požadavek na původní
  `deepseek-ai/deepseek-v4-flash-0731` vrátil HTTP 410 Gone. Model dosáhl
  konce životnosti v `2026-09-21T08:00:00Z`.
- Uživatel výslovně schválil náhradu za
  `nvidia/nemotron-3.5-lightning-30b-a3b`. NVIDIA katalog vrátil HTTP 200
  a model obsahuje. Oficiální
  [stránka modelu](https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b)
  nabízí free API endpoint, nikoli záruku neomezeného provozu.
  Autentizované dotazy z RPi skončily timeoutem (120 s a 30 s),
  úspěšná inference nového modelu není potvrzená.
- Request používá `chat_template_kwargs.enable_thinking`: `true` pro
  `high`/`max`, `false` pro `none`. Nepodporovaný `reasoning_effort` se
  neposílá. NVIDIA endpoint zůstává bez fallbacku, OpenRouteru a Prime.
- Historie GitHub Actions: `HLIDAC_TOKEN` byl nastavený, ale živý běh
  skončil HTTP 401 kvůli vyčerpanému trial limitu 50 požadavků. Serper
  a SEO tehdy byly dostupné; nejde o ověření dnešního RPi.
- Aktuální živá kontrola RPi: databázový klíč je nepoužitelná hodnota délky 11,
  REST schema vrátilo HTTP 401, klíče Hlídače a Serperu jsou prázdné
  a autorizační příznaky jsou 0. Hlídač je povinný pro Hunter; Serper
  slouží pouze volitelnému briefingu a není tvrdý blokátor. Runtime je
  nainstalovaný, ale nebyl spuštěn. Instalace neznamená běh 24/7.
- Živý SEO běh proběhl lokálně a zapsal pouze lokální `seo.json`. Manuální
  běh Lovu `35659078712` skončil v rozpočtové kontrole, protože Supabase
  nevrátil čitelný součet `li_search_usage`. Do databáze se nezapsalo nic.
- Migrace 0022 nebyla aplikována v produkci a nebyly vygenerovány žádné
  outreach návrhy.
- Produkční nasazení Vercelu se ověřuje až po pushi proti přesnému commitu.
  Výsledek patří do release evidence a neodvozuje se ze zdrojů repozitáře.

## Dnes rozhodnuto, 1. rijna 2026

Zapsano do `docs/rebuild/decisions.md`, D43 az D46:

- trida `plochy` je z tela stranky a kaskada stoji na
  `body:is(.skin-den,.skin-noc)`; sest spravedlivych pravidel
  `body:not(.plochy)` ma D34,
- sklenena stupnice pisma neni etalonova a chyba v jednom tokenu
  nebyla kosmeticka, protoze se ten token cte na sesti mistech,
  D44 s D38,
- nova brana `prazdno` meri sestavenou appku a nalezla dva stavy, kde
  v repu cesta neexistuje, D45,
- k nepravidelnym branam z D40 pribyla `prazdno`, spadla na chybe
  nastroje a po oprave je zelena, D46.

Otevreno z D43: `preview/projdi.js:2633` stale meri v Surface pomoci
tridy, kterou kaskada uz necte, a `preview/neu-nasucho.js:37` tvrdi,
ze telo tridu nese, coz sestavena appka dnes neni pravda.

## Dokonceni neumorphism, 8. zari 2026

Aktualni vizualni vrstva a nasledne review navazuji na D10.
Rozsah, opravy a overeni jsou v `docs/rebuild/neumorphism-review.md`.
Pri hodnoceni teto prace ma tento dokument prednost pred starsimi
popisy dvou prepinatelnych materialu.

## Trida plochy je z tela stranky, 1. rijna 2026

Prevzalo se rozhodnuti D14 tak, az jde az do kroku. Trida `plochy` se
dnes **nenosi na tele stranky**. Kaskada stoji na selektoru kuzne
`body:is(.skin-den,.skin-noc)`, prepinac zustal v `nastaveni.plochy`,
ktery ma opacny vyznam: true znamena sklo vypnute.

Co se s tim udelalo, krok za krokem a s merenim:

1. devet deset devet set selektoru `body.plochy` a sest deset
   selektoru zacinajicich na `.plochy` prespojeno na selektor kuzne ve
   vsech `preview/*.css` a v `preview/screens/*.html`,
2. reset v `preview/pohyb.css:1464` presel ze `*` na `*` pod kuzni, jinak
   by po odpojeni tridy spadl a stiny by se vratily vsude,
3. trida se odpojila v `preview/app.js` a `preview/build.py`,
4. ctyri ctenari tridy v `preview/kokonut.js`, `preview/pohyb.js` a
   `preview/moduly/20-penize.js` se prepojili na kuzn, chovani zustalo
   stejne, protoze kuzn je na tele vzdy prave jedna,
5. `preview/premium.css:135`, ktery nesl rozostreni podminkou
   `body:not(.plochy)`, ted nese `body.liquid`, protoze rozostreni je
   sklo a bez skla ho lista mit nesmi,
6. trinact obrazovkove specifickych pravidel v `preview/screens/*.html`
   po odpojeni tridy tiše umrelo a vratilo se zivym.

Tri veci, ktere se pri tom nasly a stoji za zapsani:

- **Sklenena stupnice pisma neni etalonova.** Sest literalu 11, 13, 15,
  20, 28, 34 bylo nahrazeno aliasy na `--t6` az `--t1`, ktere dávaji 12,
  13, 17, 22, 28, 34. Vratilo se na literaly, D38.
- **Zaostreni neni vzdy obrys.** Pole v kuzi hlasi zaostreni ramem a
  ramec mu chybel, proto ho prebiralo pravidlo s vyssi vahou. D39.
- **Krok 7 z `preview/neu.css` oddil 4 se neprovede**, protoze z 350
  deklaraci s `!important` jen 137 nese token ze zebriku. D37.

Overeno 1. rijna 2026, kazda brana pustena samostatne: `check`, `vzhled`,
`elevace`, `material`, `layer`, `shoda`, `shoda-skeu`, `shoda-test`,
`shoda-pipeline`, `pipeline`, `pipeline-zdroj`, `pipeline-responsive`,
`store` a `li-worker-contract` vsechny kód 0. `projdi` je jedina cervena
a ma jednu nepravidelnou kontrolu skryte karty v kanbanu, D40.

Podrobnosti kazdeho rozhodnuti jsou v `docs/rebuild/decisions.md`, D34 az
D40.

## Aktuální UI, 6. září 2026

Přestavba grafů, CRM/SEO a výchozího skeuomorfního vzhledu je popsaná
v `docs/40-vlna17.md`; novější vizuální přestavbu a její ověření drží
`docs/41-design-quiet.md`. Pro stav této práce
platí tento novější dokument před historickými čísly níže. Aktuální
sestavení má **40 obrazovek, 2 vysunuté plochy a 20 modulů v nabídce**
(přeměřeno 4. října 2026: `OBRAZOVKY` v `preview/build.py` 40 položek,
`PLACHTY` 2, `MODULY` v `preview/data.js:2165` 20 položek). Trojice 40/3/24,
která tu stála do 26. září, už jako celek neplatí: 40 obrazovek sedí znovu,
ale ploch jsou dvě a modulů v nabídce dvacet.
Provozní data jsou výhradně v Supabase; místně se uchovává také volba
materiálu `plochy` spolu se skinem a příznakem úvodu.

Od vlny 20 hostí podklad k faktuře (plocha `faktura`) přímo detail
zakázky v `preview/screens/05-zakazka.html`; samostatný
`preview/screens/15-faktura.html` skončil. Způsob otevírání
`jdi('faktura', id)` se nemění, plochu skládá sestavení ze značky
za `.stage` obrazovky (build.py, `plochy_ze_vstricenych`).


## Kde přestavba stojí. Základ ze 16. srpna, přeměřeno 26. srpna

**ČTI TOHLE PRVNÍ.** Tenhle dokument byl do 26. srpna datovaný 16.
srpnem a od toho data proběhly vlny 6, 7 a 8 a rozjela se 9. Označoval
proto jako otevřené věci, které jsou dávno hotové, a jako "čeká na
Davidovo slovo" věci, o kterých David dávno rozhodl. Úklid z 26. srpna
nic nevyškrtl: hotová položka dostala **Stav: hotovo** a adresu v kódu,
rozhodnutá dostala **ROZHODNUTO** a jméno toho, kdo rozhodl. Historie
se nemaže, jen přestává lhát o dnešku.

Co se tím kolem dokumentu srovnalo, změřeno 26. srpna:

| údaj | naměřeno 16. az 20. srpna | naměřeno 26. srpna, sloupec dnes přeměřen 4. října 2026 |
| --- | --- | --- |
| obrazovek v sestavení | 30 | **42** (`OBRAZOVKY` 40 + `PLACHTY` 2 v `preview/build.py`, `preview/screens/*.html` 42, přeměřeno 4. října 2026; 34 a 3 plochy psáno 27. srpna ve vlně 9) |
| modulů v nabídce | 18 | **20** (přeměřeno 4. října 2026 přes `MODULY` v `preview/data.js:2165`; 19 už nesedí) |
| `index.html` | 1 468 116 B, po gzipu 471 580 B | **3 327 996 B, po gzipu 843 944 B** (přeměřeno 4. října 2026 na sestavení v kořeni repozitáře; velikost se mění s každým sestavením, proto je to údaj ke dnešnímu dni, ne stálá vlastnost) |
| `VERZE` datové vrstvy | 8, pak 10 | **`VERZE` je dnes 19** (`preview/data.js:88`) |
| povinných bran | 8 | **92** (přeměřeno 4. října 2026 přes `grep -c "^  { klic:" prime/brany.js`; 26. září 67, dřív 58, 27. srpna 11. Devět bran přibylo proto, že manifest při sloučení větve `automatizace-final` zůstal bajtově shodný, takže zelený běh nikdy nespustil kód z větve — viz `tasks/todo.md` `LI-13`) |
| migrací v `supabase/migrations/` | 4 | **53** (přeměřeno 4. října 2026 přes `ls supabase/migrations/*.sql`; 26. září 39, 27. srpna 6) |

Sestavení se ztrojnásobilo a není to regrese ze škrtu hodin: mezi
16. a 26. srpnem přibyly liquid glass plošně, Report s exporty, Kalendar,
knihovna součástek, LAutomation a loading v2. Kdo bude honit velikost,
ať měří proti tomuhle číslu, ne proti tomu ze 16. srpna.

Věta "Smyčky zase běží" tady stála do 26. srpna a odporovala tomu, co
tentýž dokument píše o kus níž: **smyčky jsou zrušené od 20. srpna**
Davidovým příkazem "tu rutine uplne smaz, tedy ten loop". Oddíl proto
neplatí pro smyčku, ale pro agenta a pro člověka, a závazný je pořád:
říká, co je hotové, v jakém pořadí se smí brát zbytek, a co čeká na
Davida.
**Pořadí není doporučení.** Schéma databáze postavené nad tabulkami,
které mají za týden zaniknout, je práce na vyhození, a stejně tak
design obrazovky, která se má sloučit.

### Davidovo zadání ze 16. srpna, celé

- pryč všechna vymyšlená data, žádné faktury zatím nemají
- pryč všichni klienti kromě jednoho, Sebastian Fencl
- pryč evidence hodin a fakturace podle hodin, celá
- z 32 obrazovek udělat nejvýš 15
- kompletní přihlašování, aby se přihlásil každý z týmu
- data ukládat do Supabase, ne do repozitáře
- vylepšit design všech obrazovek i na mobilu, cílem je iPhone Air
  (402 na 874), nikde zbytečné rozestupy a prázdná místa,
  skeuomorfismus zachovat
- hodně vylepšit všechny grafy
- umět fakturovat a zakládat zakázky na tvorbu aplikací

### Rozhodnutí, která David potvrdil. Nediskutují se znovu.

1. **Supabase je zdroj pravdy, IndexedDB zůstává jako plnohodnotná
   místní kopie**, takže appka jede dál i bez signálu. Varianta
   "jen Supabase" byla zvážená a je neproveditelná: datová vrstva je
   celá synchronní, 115 vyvážených jmen, 391 volání a 99 přímých
   sáhnutí na `db`.

   **Druhou půlku tohohle rozhodnutí ruší vlna 13.** Místní kopie
   není: od 31. srpna nejdou provozní data na disk vůbec, ani do
   IndexedDB, ani do localStorage. Rozhodl to David větou *"všechna
   data která zadat do aplikace ja, nebo někde jiny byly uložene stale
   v databázi a každý uživatel je videl, nic z dat se nesmí ukládat na
   pc"*. První půlka platí dál a platí silněji: Supabase je zdroj
   pravdy, a od téhle vlny jediný. Cena je zapsaná nahlas, appka bez sítě
   nefunguje a neodeslaná změna se zavřením karty ztrácí. Text výš se
   nepřepisuje, protože platil, a jak k tomu došlo, drží
   `docs/35-vlna13.md`, oddíl 4, a `preview/data.js`, oddíl DATA NA
   DISK UŽ NEJDOU.
2. **Fakturace jako funkce zůstává**, jen se odřízne od hodin a
   vyprázdní se vymyšlená data. Obojí je hotové, viz body 2 a 3 níž:
   fakturuje se ze sjednané ceny za fázovou branou předání.
3. **Obrazovky se slučují na 11** podle mapy v položce 12 níž.

### Co je hotové a nemá se dělat znovu

- **Kolize jmen slotů** (`5ea563f`). Runway a Scenarios měly prázdný
  stav bez tlačítka, protože `psane_sloty()` počítá množinu ze všech
  modulů naráz. Slot na obrazovce Připojení se jmenuje `pozdrav`.
- **Táž past v opačném směru**, našla se při škrtu hodin. Modul si host
  slotu běžně drží v proměnné (`var host = q(el, 'rozpis')`) a vzory nad
  zdrojem takový zápis neviděly, takže `rozpis` byl v množině jen díky
  stejnému jménu slotu na Timesheetu. Se zánikem Timesheetu z ní vypadl,
  `bez_ukazky()` přestala ukázku v `15-faktura.html` vyprazdňovat a do
  `/index.html` se dostal vymyšlený řádek faktury. `psane_sloty()` teď
  vazbu přes proměnnou pozná, ale jen tehdy, když se do proměnné
  doopravdy píše obsah: pouhá vazba zápis není, slot se do proměnné bere
  i kvůli schování a takový si text nechat musí. Tím se zavřelo i pět
  starších úniků, které tam ležely od začátku: `sloupce` na Runway,
  Cash rok a GitHubu, `strop` na Cash rok, `tecky` na Radaru a `repa`
  na GitHubu, tedy i vymyšlené repozitáře `acme/web`. Změřeno v obou
  sestaveních: žádný z těch slotů nezůstal na displeji prázdný, protože
  je modul kreslí, a kde data nejsou, je celý oddíl schovaný.
- **Hodinový sběr přestal commitovat** (`626979d`). Rozvrh v `tym.yml`
  je vypnutý, ruční spuštění zůstalo. Tvořil 69 ze 100 posledních
  commitů. **Rozdělovník a společná část Reportu tím zamrzly** na
  posledním snímku, dokud nebude okruh 1 databáze.
- **Základ grafů** (`73f8940`). Nový modul `preview/moduly/05-graf.js`
  s `window.Etalon.graf`, komponenta `.bars` v `etalon.css` umí `--pas`,
  `--zaklad`, stopu prázdné pozice a useknutou hlavu. Sloupec je plná
  tuš, ne vystouplý předmět. Runway na tom stojí jako první.
- **Tvorba aplikací v ceníku**, migrace 7, `VERZE` je 7.
- **Mazání zakázky nechávalo faktury ležet**, opraveno v `10-cas.js`.

### Pořadí zbývající práce. NEPŘESKAKOVAT.

**1. Okruh 0. HOTOVO.** Blikání v `tym/sber.js` opraveno: repozitář,
kterému se statistika řádků nedopočítala (GitHub na ni odpoví 202 a počítá
si ji až na první zeptání), si nechá poslední známá čísla z `tym.json`
místo nuly. Stav `bezStatistiky` u něj zůstává, takže se nic nepředstírá,
appka podle něj řádky stejně zamlčí (`preview/moduly/72-github.js:590`).
Pojistka proti prázdným commitům v `tym/zapis.js:71` tím přestala být
obcházená: obsah se přestal střídat.

Pozor na dvě věci. Za prvé, `tym.json` je dnes zamrzlý na nulách, takže se
poslední známá čísla naplní až prvním během, kterému statistika dojde.
Za druhé, čtení minulého souboru je schválně tolerantní: chybějící nebo
rozbitý cíl je totéž jako prázdno, protože spadnout kvůli doplňku by
znamenalo zahodit celý sběr.

**2. Úklid Davidových dat. HOTOVO.** Mazání karty klienta `bb09b82`,
migrace 8 `5c8bdbf`, `VERZE` je 8. Změřeno na podstrčené databázi z doby
před `a1eb281`, přes skutečnou cestu: smazáno 13 záznamů v devíti polích,
ceník i checklisty nedotčené, záloha v localStorage pod klíčem
`etalon-osivo-zaloha`, druhý průchod nemění nic.

Podklad, na kterém to stálo, a hlavně obě pasti si nechávám níž, protože
seznam id v původním znění neseděl a jedna past brala ceník.

Vymyšlená data NEJSOU v repozitáři, ten je
čistý. Leží v jeho prohlížeči, protože osivo se nasadí jedině do
prázdného úložiště a migrace záznamy nikdy nemažou.

Mazání klienta je HOTOVO (`bb09b82`), zbývá migrace. Seznam id, který
tady stál dřív, byl nepřesný a migrace postavená na něm by buď minula
polovinu vymyšlených dat, nebo smazala data živá. Následující seznam je
ověřený proti skutečnému osivu z doby před `a1eb281`, tedy před
commitem, který demo data z osiva vyhodil:

| pole | vymyšlená id |
| --- | --- |
| klienti | k1 az k5 |
| zakazky | z019 z020 z023 z024 z025 z026 |
| platby | p1 az p4 |
| nabidky | n1 az n4 |
| zapisy | w1 az w4 |
| sliby | s1 az s4 |
| rozhodnuti | r1 az r3 |
| naklady | x1 az x5 |
| zaznamy | c1, c2, ... generované v cyklu, viz past níž |

DVĚ PASTI, obě by sáhly na živá data.

Za prvé, `checklisty` (web, agent, audit) a `cenik` (c1 az c7) vyrábí
i DNEŠNÍ osivo. Ta se nemažou, jsou to živá data. Ceník navíc nese
položku Tvorba aplikací pod id `c7`, kterou si David výslovně přál.

Za druhé, a je to ta horší: vymyšlené záznamy hodin dostávaly v osivu
id `'c' + (++poradi)`, tedy `c1`, `c2`, `c3`. Je to TÁŽ podoba id, jakou
má ceník, jen v jiném poli. Migrace, která by mazala podle id bez ohledu
na pole, smaže Davidovi ceník. V poli `zaznamy` se proto smí mazat jen
podle tvaru `/^c\d{1,3}$/`, a jedině tam.

Proč je mazání podle přesného id bezpečné: nová id vznikají jako
`prefix + Date.now().toString(36) + tři číslice` (`data.js:3377`), tedy
třeba `kmf3x9k2h451`. Base36 z dnešního času vždycky obsahuje písmena,
takže skutečný záznam nemůže mít id `k1` ani `z019` ani `c2`.

Pořád platí: **zálohu předem**. Migrace je jediné místo v appce, které
umí sníst uživateli data, a exportu se odsud vynutit nedá.

**3. Škrt hodin. HOTOVO, uzavřeno 19. srpna.** Hodiny nejsou v appce
nikde: ani na obrazovce, ani v modulu, ani v pravidle Auditu, ani v poli
`z.cenaTyp`, ani v datové vrstvě, ani v uložených datech. Dělalo se to
odshora dolů v šesti krocích a v tomhle pořadí to stojí i níž: obrazovky,
moduly, pravidla Auditu, typ ceny a migrace 9, datová vrstva a migrace 10,
dokumenty.

Co z toho vyšlo v číslech, všechno změřené, ne odhadnuté:

| Co | Před | Po |
| --- | --- | --- |
| obrazovek (`build.py`) | 32 | 30 |
| modulů v nabídce | 19 | 18 (historické měření vlny ze srpna, tehdy sedělo; dnes 20, viz výše) |
| pravidel Auditu | 14 | 8 |
| strop nálezů na obrazovce | 5 | 3 |
| úkonů v šuplíku Actions | 6 | 5 |
| `preview/data.js` | 3 751 řádků | 3 464 |
| `preview/moduly/10-cas.js` | 1 178 řádků | 701 |
| `preview/moduly/75-report.js` | 1 071 řádků | 935 |
| `preview/moduly/78-ukony.js` | 471 řádků | 361 |
| `index.html` | 1 529 698 B, po gzipu 486 102 B | 1 468 116 B, po gzipu 471 580 B |
| `VERZE` | 8 | 10 |

Ve zdrojích v `preview/` to je 988 přidaných a 2 189 smazaných řádků ve 35
souborech, k tomu 199 řádků dvou smazaných obrazovek, tedy **o 1 400 řádků
míň**. Sestavená appka se zmenšila o 61 582 bajtů, po gzipu o 14 522, tedy
o 4 %, respektive o 3 %. Kdo bude počítat úsporu, ať počítá tahle dvě
čísla, ne počet obrazovek. Čísla jsou o 125 bajtů vyšší, než stála
v prvním zápisu: poslední kontrola před pushem opravila pět komentářů,
které o zrušených věcech mluvily v přítomném čase, a komentáře jdou do
sestavení taky.

**Měřitelné kritérium ze zadání drží: runway se škrtem hodin nezměnila ani
o korunu.** Změřeno v obou daňových režimech a dvakrát, nad podstrčenou
databází i skutečnou cestou přes `migruj()`, viz tabulka v odstavci
o datové vrstvě. Runway se pohnula jedině migrací 9, tedy tím, že bývalá
hodinovka dostala sjednanou cenu, a i to je vypsané do koruny.

**Brány jsou zelené:** `build.py` hlásí 30 obrazovek a 18 modulů a žádná
vymyšlená data, `check.js` 30 obrazovek a 0 problémových, `projdi.js`
31 pohledů, 33 úkonů, 0 selhalo, 0 chyb v konzoli a 0 potíží v prázdné
appce. Použitelná je za 142 až 146 ms ve třech bězích; s údajem 91 až 98 ms v
`08-cim-nahradit-cas.md` to srovnatelné není, měřilo se na jiném stroji.
Poslední kontrola před pushem pustila všech pět bran znovu a dostala
tatáž čísla, k tomu `hunter/nasucho.js` i `tym/nasucho.js` bez jediného
selhání; použitelná vyšla na 130 ms.

**Co poslední kontrola před pushem ještě našla a opravila.** Nic
z toho nepočítá, všechno to jsou komentáře, které o zrušených věcech
mluvily v přítomném čase, tedy přesně to, co za půl roku svede někoho
hodinovou větev napsat znovu. V `30-zapis.js` stálo, že kdo do Search
napíše "hodiny", dostane úkon Zapsat hodiny, a to je úkon, který
zanikl; příklad u `sediPrikaz()` na něm stál taky. V hlavičce
`data.js` se Výkaz jmenoval mezi obrazovkami, které se počítají ze
záznamů, a záznamy ani Výkaz už nejsou. V `etalon.css` čekal Timesheet
na nasazení sdílené drážky pro datum. Pět míst, tři soubory.

Podrobnosti a naměřená čísla drží odstavce níž, v tomtéž pořadí, v jakém
se to dělalo.

**PAST BYLA POPSANÁ ŠPATNĚ, a to v obou směrech.** Původně tu stálo, že
`odtok()` volá `penize()`, které sčítá `rozpracovano()`, které čte
hodiny, a že naivní smazání to shodí. Průzkum to rozkreslil celé a je to
jinak.

*Mělčí, než jak to znělo.* `odtok()` z `penize()` čte jedinou hodnotu,
`zaplaceno` (`data.js:1456`), a ta se skládá výhradně z `db.platby`.
Číslo, které z hodin přiteče, tedy `nefakturovano`, se v `odtok()`
zahodí. **Runway se po škrtu hodin nezmění ani o korunu.**

*Horší, než jak to znělo.* Větev s `penize()` se v `odtok()` spustí jen
tehdy, když `danovyRezim !== 'pausalni'`. Výchozí hodnota je
`'pausalni'` (`data.js:176`), takže na většině přístrojů se `penize()`
z `odtok()` dnes nezavolá vůbec. Kdo `rozpracovano()` smaže a vyzkouší
to na výchozím nastavení, nezjistí nic. Rozbije se to až člověku se
zálohovým daňovým režimem, a naráz na Runway, na Panelu i v Settings.

**Prázdné pole hodin nic neshodí, chybějící pole ano.** S
`db.zaznamy = []` vracelo všechno nulu a appka jela. Když ale pole zmizí
úplně a funkce zůstanou, spadne čtení na `undefined.reduce`. Míst bylo
devět; po škrtu obrazovek, modulů a pravidel Auditu zbyla tři, všechna
v `data.js` (`minuty()`, `nevyfakturovaneMinuty()`, `report()`), a krok
s datovou vrstvou smazal i je. Škrt se proto dělal odshora dolů
(obrazovky, moduly, pravidla, pak datová vrstva), ne naopak. Dnes je
těch míst nula, protože není ani pole, ani jediná funkce nad ním.

**Pravidla Auditu. HOTOVO.** Ze čtrnácti zbylo osm: R4, R5, R6, R7,
R11, R12, R13, R14. R1, R2, R3, R8, R9 a R10 jsou smazané celé i s větami
v `80-revize.js` a s nářadím, které je obsluhovalo (`minutyPodleZakazek()`,
`hotoveZakazky()`, `pracovniDen()`). R5 měří stáří jedině ode dne předání
a hodinovou zakázku do nálezu nepustí, `stariKFakturaci()` tím přišlo
o větev, která četla `db.zaznamy`. R11 má v sázce celou sjednanou cenu,
ne odpracované; číslo tím povyrostlo a je hrubší. Ze stopy klienta v R12
odešla zapsaná hodina, takže ticho se počítá od starší události a R12
zazvoní o něco dřív. Audit tím přestal číst `db.zaznamy` úplně.

Strop seznamu klesl z pěti nálezů na tři, v datech (`PRAH.strop`),
v modulu (`STROP`) i ve fragmentu. Pět bylo počítáno na čtrnáct pravidel,
tedy zhruba třetinu z nich, a táž třetina z osmi jsou tři. `souhrnNalezu()`
sčítá přes `nalezy()`, takže `pocet` je nově nejvýš tři a rytý řádek
na Runway se s ním srovnal sám.

**Ztrátu počítá jediné zbylé pravidlo, R13.** Hlavní číslo Auditu je proto
častěji nula a rytý řádek na Runway se často obejde bez částky. Obrazovka
to umí říct větou ("Bez ztráty, nálezy jsou pod čarou.") a řádek nese
samotný počet, ale je to nový normální stav, ne porucha. Prázdný stav
Auditu vyjmenovává, co osm zbylých pravidel hledá, aby "uklizeno" nebylo
tvrzení bez důkazu.

Změřeno v obou daňových režimech nad podstrčenými daty se šesti nálezy:
seznam i `souhrnNalezu().pocet` drží tři, souhrn sedí s tím, co je vidět,
Audit vychází v obou režimech totožný a runway se liší jen tím, čím se
lišila vždycky (216 dní na paušálu, 278 na zálohách). Hodinová zakázka
s dvaceti nevyfakturovanými hodinami staršími dvou měsíců nález R5
nevyrobí, což je právě ta odstraněná větev.

Průchod `preview/projdi.js` na to musel dostat jiná data: stál na tom,
že ze čtrnácti pravidel sedne jediné, R9 na díry v zápisu času. Nález
teď dělá nabídka `n1`, která leží odeslaná dvacet pět dní bez odpovědi,
tedy R6, a s ní se posunula i historie zakázky `z002`, aby nabídka nebyla
odeslaná dřív, než se zakázka do fáze nabídka dostala.

**Mrtvé věci, které odešly s hodinami zadarmo, HOTOVO:** `trvani()`
nevolal nikdo, `sedmDni()` se volalo jen uvnitř `data.js` a `zacatek`
u záznamu byl zbytek stopek, který po škrtu modulů nečetl nikdo. Všechny
tři jsou smazané, `zacatek` odešel i s celým polem `zaznamy`.

**Co NENÍ hodina, i když tak vypadá,** a nesmí se škrtnout: ceny "od"
v ceníku, paušál a `z.odhad`. Patřil sem i `z.cenaTyp`, dokud nebylo
rozhodnuto, čím se nahradí. Rozhodnuto je, viz oddíl níž, a otevřená
otázka to být přestalo. Hodinová sazba v Nastavení sem naopak NEPATŘILA
a 20. srpna odešla taky, viz oddíl "Hodinová sazba skončila" níž.

**HODINOVÁ SAZBA SKONČILA, 20. srpna, a je to HOTOVO.** Zadání znělo
doslova: dej hodinovou sazbu úplně pryč, kde všude je, protože je
k ničemu. Navazuje na škrt hodin z 19. srpna a uzavírá otevřenou otázku,
která do té doby stála v oddílu "Co čeká na Davida": pole v Nastavení
nemělo po škrtu hodin jediného čtenáře, a přesto se nesmělo škrtnout.
Co odešlo:

- `nastaveni.sazba` z osiva v `data.js` a z uložených dat. Maže ho
  **migrace 11**, která zvedla `VERZE` z 10 na 11. Záloha do
  `localStorage` se u ní NEDĚLÁ, na rozdíl od kroků 8, 9 a 10: ty mazaly
  záznamy, ze kterých se počítalo, tady odchází jedno číslo z nastavení,
  které nikdo nečte a člověk si ho pamatuje. Idempotence stojí na
  `delete`, druhý průchod nemá co smazat.
- Klíč `sazba` ze seznamu `FIREMNI` v `data.js` a obě jeho místa
  v `sklad.js` (`firmaNahoru`, `firmaDolu`), takže nechodí nahoru ani
  dolů. Sloupec `public.firma.sazba` ruší nová migrace
  `supabase/migrations/0004_bez_sazby.sql`; `0001` se nesahá, běží na
  produkci.
- Pole v Settings i jeho meze v `POLE` (`50-system.js`). Zásuvka
  **Sazby** se tím jmenuje **Ceník**, protože ceník je jediné, co v ní
  zbylo; limit DPH v ní zůstal pod vlastním mikropopiskem.
- Pole v Prvním spuštění, a **s ním jediné povinné pole v celé appce**.
  Úvod bere dvě čísla, zůstatek a osobní odběr, a obě jdou přeskočit.
  Komentář, který povinnost zdůvodňoval větou "bez sazby appka
  nespočítá cenu času, tedy ani Panel, ani Kasu, ani podklad k faktuře",
  odešel s ní: po škrtu hodin neplatil ani u jednoho ze tří jmenovaných.
- **Páka Zdražení na Scenarios** i změna `{ co: 'sazba', procent }`
  v `scenar()`. Pák je čtvero místo pěti. Padla s ní funkce
  `dotceniZdrazenim()` v `data.js` a varování o klientech, se kterými se
  dělá dlouho. Náplň dráhy se od té chvíle táhne vždycky od levého kraje,
  takže odešla i proměnná `--a` a funkce `nula()`: nulu uprostřed dráhy
  potřebovalo jedině zdražení, které umělo do minusu.

**Jediný čtenář, který zůstal, je migrace 9** a nečte `db`. Bere sazbu
z migrovaných dat a od téhle chvíle má náhradní hodnotu **napevno
1 200 Kč** místo odkazu do osiva: osivo klíč nemá a náhrada v historickém
kroku se nesmí hýbat, jinak by tatáž záloha z ruky vyšla za rok s jinou
cenou. Migrace 9 se tím nezměnila v chování ani o korunu.

**Typ ceny zanikl a je to HOTOVO.** Pole `z.cenaTyp` je pryč celé, ne
jen jeho hodnota `hodinová`: jednohodnotový přepínač je pozvánka, aby
někdo hodinovou větev za půl roku napsal znovu. Ke sjednané částce vede
jediná cesta, `z.cena`. `kFakturaci()` (`data.js:1219`) je od téhle
chvíle `Math.max(0, z.cena - vystaveno(z.id))` za fázovou branou
předání, `rozpracovano()` je zrušené celé i s vývozem a `zdravi()`
přestalo číst typ ceny. Z obrazovek zmizela páčka druhu ceny na Nové
zakázce, řádek Sazba na detailu zakázky a třetí stav podkladu k faktuře;
pole Cena zůstává živé, je to jediná cesta, jak číslo po migraci ručně
opravit.

**Migrace 9** zvedla `VERZE` z 8 na 9 a bývalé hodinovce dopočítá cenu
jedině z peněz, které v datech už leží:

    cena = součet castka u vystavených plateb té zakázky
         + Math.round(nevyfakturované fakturovatelné minuty / 60 * sazba)

Čtyři případy jsou v kódu vidět každý zvlášť. **A)** Zakázka, která
hodinová nebyla, se nedotkne ani o korunu, přijde jen o klíč.
**B)** Hodinová s nulovou cenou, ke které jsou platby nebo
nevyfakturované hodiny, dostane cenu podle vzorce. **C)** Hodinová, ke
které není z čeho počítat, zůstane na nule: `z.odhad * sazba` je odhad,
ne sjednaná cena, a takové číslo by šlo rovnou do Runway. **D)**
Hodinová, které někdo cenu napsal rukou, se NEPŘEPISUJE. Pole Cena bylo
živé pro každý typ, appka ho u hodinovky pro fakturaci ignorovala, ale
napsané číslo je tvrzení člověka a vyhrává nad dopočteným.

Tři věci, které se u toho kroku nesmí zkazit, a proto stojí i v komentáři
nad ním. Za prvé, **migrace 9 musí mít nižší číslo než jakákoli budoucí
migrace, která z uložených dat smaže pole `zaznamy`**, a obě musí odejít
v jednom vydání: je to poslední místo v appce, které `x.zaznamy` ještě
potřebuje. Za druhé, **nesmí zavolat `kFakturaci()`, `vystaveno()` ani
`nevyfakturovaneMinuty()` a nesmí sáhnout na `db`**: `migruj()` se volá
na startu (`data.js:3550`) v okamžiku, kdy je `db` ještě `null`, takže by
to shodilo start, a na `import_()` je `db` sice vyplněné, jenže je to
stará databáze, takže by se cena importované zálohy počítala z cizích
dat. To je horší než pád, protože si toho nikdo nevšimne. Za třetí,
**sazba se čte jako `Number(x.nastaveni && x.nastaveni.sazba)`** a když
to není konečné kladné číslo, dosadí se **1 200 Kč napevno**:
doplňování výchozích hodnot nastavení běží v `migruj()` až PO smyčce
migrací, takže by z dat z ruky vypadla nula, tedy tiché snědení hodnoty
neodfakturované práce, nebo NaN v ceně. Do 20. srpna tu stálo
`osivo().nastaveni.sazba`; osivo ten klíč od škrtu sazby nemá a náhrada
v historickém kroku se nesmí hýbat, viz oddíl o škrtu výš.

Idempotence stojí na tom, že se hodinová zakázka pozná jedině podle
`cenaTyp === 'hodinová'` a klíč se maže hned. Rozlišovat podle "cena je
nula" by při druhém běhu sáhlo i na případ C. Záloha jde do
`localStorage` pod VLASTNÍ klíč `etalon-cenatyp-zaloha`, ne pod ten po
migraci 8: při jednom průchodu z verze 7 na 9 by druhá záloha přemazala
první. Ukládá se rozklad (`cenaPred`, `cenaPo`, `vystaveno`, `minuty`),
ne jen výsledek, aby šlo dohledat, jak částka vznikla.

**Změřeno 19. srpna** na podstrčené databázi s `verze: 8`, která nesla
všechny čtyři případy naráz, sazbu 1 200 Kč a zakázku bez klíče
`cenaTyp` (záloha z ruky). Měřeno v OBOU daňových režimech, protože
větev s `penize()` se v `odtok()` spustí jen při `danovyRezim !==
'pausalni'`.

| zakázka | fáze | cena před | cena po | případ |
| --- | --- | --- | --- | --- |
| pevná 60 000 | předání | 60 000 | 60 000 | A, jen klíč pryč |
| hodinová, platba 30 000 a 300 min | předání | 0 | 36 000 | B |
| hodinová, 600 min | stavba | 0 | 12 000 | B |
| hodinová, 300 min | nabídka | 0 | 6 000 | B |
| hodinová bez všeho | poptávka | 0 | 0 | C |
| hodinová s napsanou cenou | předání | 50 000 | 50 000 | D |
| bez klíče `cenaTyp` | předání | 25 000 | 25 000 | data z ruky |

- **Idempotence.** `JSON.stringify(db)` po prvním a po druhém průchodu je
  znak po znaku týž. Druhý průchod nezapíše ani zálohu, protože seznam
  dotčených zakázek je prázdný. Zkoušeno i tak, že se hotová data
  podstrčila znovu s `verze: 8`, tedy jako ruční `MIGRACE[9]` podruhé.
- **`kFakturaci()` do koruny stejné** u zakázek ve fázi předání a dál:
  40 000, 6 000 a 25 000 před i po (staré sestavení proti novému nad
  týmiž daty). **Jediná výjimka je případ D**, 12 000 před a 50 000 po,
  a je vyjmenovaná v záloze v `localStorage`.
- **Runway se migrací prodloužila**, a to je ta změna, kterou nesmíme
  zamlčet: **180 na 188 dní na paušálu, 214 na 225 dní na zálohách.**
  Přírůstek do pipeline je 20 400 Kč a přesně sedí s váženým součtem nově
  zapsaných cen: 6 000 krát 1,00 (fáze předání) + 12 000 krát 1,00 (fáze
  stavba) + 6 000 krát 0,40 (fáze nabídka). Jisté 135 000 na 153 000,
  vážené 0 na 2 400. Nic se nezapočítalo dvakrát: u případu B se cena
  skládá z vystavených plateb a hodin, a `pipeline()` z ní odečítá
  `vystaveno(z.id)`, takže vystavená faktura je ve výhledu jednou.
- **Žádná zakázka, která měla `cena > 0`, nemá po migraci jinou cenu.**
- **Bývalá hodinovka jde vyfakturovat.** `fakturuj()` nad migrovanou
  zakázkou vystavil 6 000 Kč, tedy přesně `kFakturaci()`, číslo faktury
  navázalo na řadu a po vystavení klesne `kFakturaci()` na nulu.
  Zakázka bez ceny (případ C) vrátí `null` a podklad nevznikne.
- Start s prázdným úložištěm proletí bez výjimky v konzoli, průchod
  `preview/projdi.js` je zelený a zkouška "fakturace vytvoří platbu"
  vrací 12 000 Kč, ne "přeskočeno".

**Co se tím ztratilo, a je to ztráta schopnosti, ne chyba.** Fakturace
před předáním u bývalé hodinovky končí: stará hodinová větev
`kFakturaci()` fázovou bránu neměla vůbec, takže se dalo vystavit
i ze stavby. Na téže podstrčené databázi to je vidět, zakázka ve stavbě
šla dřív vyfakturovat na 12 000 Kč a dnes na nulu. Kdo vystavoval
průběžně, musí posunout fázi na předání, což je jedno ťuknutí do pásku
na obrazovce Zakázka. Kdyby David chtěl fakturovat i ze stavby, je to
jedna změna brány v `kFakturaci()`, ale platila by pak pro každou
zakázku, a to je jiné rozhodnutí, které má padnout na něm.

**Panel a Kasa se hnou v obou směrech a záleží na datech.** Hlavní číslo
`penize().hotovo` a řádek Nefakt. přišly o rozpracovanost počítanou
z hodin (dolů, i u pevných cen ve stavbě, kde `kFakturaci()` nově vrací
za fázovou branou nulu) a dostaly celou sjednanou cenu bývalých
hodinovek (nahoru). Na podstrčené databázi vyšlo `nefakturovano`
101 000 Kč na starém sestavení, 115 000 Kč na novém nad týmiž,
nemigrovanými daty, a 121 000 Kč po migraci. Nahoru to tam šlo proto,
že ta data nesla případ D, tedy hodinovku s napsanou cenou 50 000 Kč,
kterou appka dřív pro fakturaci ignorovala. Na Davidových datech to může
vyjít opačně a nesmí ho to překvapit.

**Pět věcí, které si po tomhle kroku zaslouží pozornost:**

1. **R13 může nově sednout** na migrovanou zakázku, jejíž dopočtená cena
   spadne pod ceníkovou "od". Dnes je to neškodné, `cenikOd()`
   (`data.js:111`) vrací samé nuly a pravidlo se vrací na `if (!od)
   return`. Až si David ceník vyplní, nález se objeví u zakázek, kde
   žádná sleva sjednaná nebyla.
2. **R5 ztichne na bývalých hodinovkách**, které nemají v `z.historie`
   záznam s fází 5 a vyšší: `stariKFakturaci()` měří jen ode dne předání.
   Migrace to opravit nemůže, doplnit datum, které v datech není, je
   vymýšlení.
3. **Zakázky případu C zůstanou bez ceny** a appka na ně sama
   neupozorní. Do poznámek k vydání patří věta: otevřít Zakázky
   a doplnit prázdné ceny. Pravidlo Auditu "zakázka bez ceny" je nová
   funkce, do škrtu nepatří.
4. **Cena dopočtená z hodin závisí na sazbě v okamžiku běhu migrace.**
   Zakázka odpracovaná při staré sazbě dostane cenu podle nové. Appka
   sazbu nikdy neukládala k zakázce, lepší číslo v datech není.
5. **`VERZE` je zároveň verzí IndexedDB** (`data.js:505`). Zvednutí
   spustí `onupgradeneeded`, ten jen zakládá chybějící sklad, takže je
   neškodný. Když má ale databázi otevřenou druhá karta na staré verzi,
   přijde `onblocked` a appka spadne do localStorage. Platí to o každé
   migraci, jen to dosud nikde nestálo napsané. A sešup na starší
   sestavení je vadný: `migruj()` na datech s vyšší verzí neprovede žádný
   krok a na konci zapíše `x.verze = VERZE`, tedy nižší číslo. Stará
   appka data přijme a chybějící `cenaTyp` čte jako "není pevná".
   Po migraci 10 už tichý není, viz odstavec o datové vrstvě níž: pole
   `zaznamy` chybí a stará appka na něm spadne. Je to stará díra, ne
   nová, ale tenhle škrt je první, kdy na ní záleží.

**Migrace 7 je opravena.**
`preview/data.js` při chybějícím nebo neplatném `cenik` založí prázdné
pole, potom bezpečně ověří položky přes `.some()` a případně doplní
službu Tvorba aplikací. Tím se neopakuje starý pád `some is not a
function` při načtení dat z ruky. Ověření patří do povinné brány
`node preview/projdi.js`.

**Zbylo po hodinách v podkladu k faktuře:** appka nemá čím měřit
odvedenou práci, umí měřit jen sjednanou a vystavenou. Třetí stav
obrazovky Faktura, tedy rozdělaná práce, je smazaný, ne schovaný, a
předstírat rozpracovanost podílem z ceny by bylo vymýšlení čísla. Je to
skutečná ztráta stavu obrazovky a stojí to tady natvrdo, aby ji nikdo
nehledal jako chybu.

**Moduly jsou hotové.** Žádný modul už nesahá na
`db.zaznamy` ani nic nepočítá z minut. Zaniklo `O.tyden` a `O.vykaz`
celé, zápis hodin ze všech čtyř míst (Panel, Timesheet, detail zakázky,
šuplík Actions), rozpad hodin v Reportu i rytá věta o rozejití hodin
a commitů, statistika Hodin u klienta, počet Záznamy v Data, pole
Týdenní strop v Settings a řádek "Naposledy zapsáno na" v Inboxu.
`10-cas.js` klesl z 1 178 řádků na 701, `75-report.js` z 1 071 na 935,
`78-ukony.js` ze 471 na 361; úkonů v šuplíku je pět místo šesti. Čísla
sedí se stavem po všech šesti krocích, ne jen po tomhle: pozdější kroky
z týchž souborů ubraly ještě pár řádků.

Věty pravidel Auditu v `80-revize.js` tehdy úmyslně zůstaly, protože
smazat větu dřív než pravidlo by nechalo na displeji nález bez
vysvětlení; odešly ve stejném kroku jako pravidla, viz odstavec
o Auditu výš.

**Datová vrstva je HOTOVÁ a pole `db.zaznamy` neexistuje.** Ani v kódu,
ani v uložených datech. Zaniklo:

| co | kde stálo |
| --- | --- |
| `db.zaznamy` v osivu a ve `vycisti()` | `data.js` |
| `minuty()` a s ní `minutyZakazky()`, `minutyDne()`, `minutyTydne()`, `minutyMesice()`, `minutyPlacene()` | součty přes záznamy |
| `nevyfakturovaneMinuty()` | poslední čtenář hodin ve fakturaci |
| `zdravi()` | odhad proti skutečnosti a reálná hodinovka |
| `sedmDni()` | sloupce dnů pro Panel |
| `tydenniZatez()` a varování kapacity ve `scenar()` | jediný čtenář `nastaveni.tydenniStrop` |
| `pridejZaznam()` | jediný zapisovatel hodin |
| `hodiny()`, `trvani()` | formátovače minut a stopek |
| `KATEGORIE` | zakázka proti režii, dělení jen pro hodiny |
| rozpad minut v `report()` | pole `minut`, `minutPlacenych`, `minutRezie`, `zaznamu`, `zakazky` |
| náhradní částka v `rok()` | měsíc bez faktury dopočtený z minut |
| `'zaznamy'` v `S_MAJITELEM` | majitel u záznamu hodin |
| označování záznamů ve `fakturuj()` a záložní návrh v `novyZapis()` | dvě poslední sáhnutí na pole |

Osiřelé volání nezůstalo žádné: `db.zaznamy` se v `data.js` vyskytuje
jedině uvnitř migrací 8, 9 a 10, a ty čtou `x`, tedy uložená data, ne
`db`. Průchod `preview/projdi.js` přestal hodiny podstrkovat i zkoušet;
úkonů je 33, selhalo 0.

**Migrace 10** zvedla `VERZE` z 9 na 10 a z uložených dat maže pole
`zaznamy` a `nastaveni.tydenniStrop`. Musí běžet AŽ PO devítce a v jednom
vydání s ní, protože devítka je poslední, kdo zapsané minuty ještě
potřebuje; smyčka v `migruj()` jde od nejnižšího čísla nahoru, takže
z verze 8 doběhne nejdřív 9 a teprve pak 10. Ověřeno na podstrčené
databázi s `verze: 8`: bývalá hodinovka dostala cenu 48 000 Kč
(30 000 Kč vystaveno plus 900 minut krát 1 200 Kč za hodinu) a teprve
pak pole zmizelo. Záloha jde do `localStorage` pod vlastní klíč
`etalon-hodiny-zaloha`, ne pod ten po migraci 8 nebo 9: při jednom
průchodu z verze 7 na 10 by se tři zálohy přemazaly. Ukládají se celé
záznamy i hodnota stropu, ne jejich počet. Idempotence stojí na `delete`:
druhý průchod, podstrčený jednou s `verze: 9` a jednou s `verze: 10`,
vrátil `JSON.stringify(db)` znak po znaku týž a zálohu nezapsal.

**MĚŘENÍ, RUNWAY SE NEZMĚNILA ANI O KORUNU.** Měřeno v obou daňových
režimech, protože větev s `penize()` se v `odtok()` spustí jen při
`danovyRezim !== 'pausalni'`. Podstrčená databáze nesla čtyřicet záznamů
hodin, tři zakázky, paušál z péče, tři platby z toho jednu zaplacenou
v běžném měsíci (aby daň ze záloh nevyšla nula), nabídku a náklad.

| | staré sestavení | nové sestavení |
| --- | --- | --- |
| runway na paušálu | 249 dní, 36 týdnů | 249 dní, 36 týdnů |
| runway na zálohách | 267 dní, 38 týdnů | 267 dní, 38 týdnů |
| `odtok()` na paušálu | 54 516 Kč | 54 516 Kč |
| `odtok()` na zálohách | 51 200 Kč | 51 200 Kč |
| `penize()` | celý objekt shodný | celý objekt shodný |
| `kFakturaci()` u tří zakázek | 30 000 / 0 / 0 | 30 000 / 0 / 0 |
| `pipeline()` | shodná položku po položce | shodná |
| prvních šest měsíců simulace | shodných | shodných |

Totéž změřeno ještě jednou přes SKUTEČNOU cestu, tedy z `localStorage`
přes `migruj()`, na databázi s hodinami a `verze: 8`: staré sestavení
skončí na verzi 9 s polem `zaznamy` v datech, nové na verzi 10 bez něj,
a runway vyjde 191 dní na paušálu a 178 dní na zálohách v obou. Všech
31 pohledů se v obou režimech vykreslilo bez jediné chyby v konzoli.

**Co se změnilo a je to ztráta, ne chyba.** Cash rok u měsíce bez
zaplacené faktury dopočítával částku z minut krát sazba. Změřeno: měsíc
s osmdesáti zapsanými hodinami a bez faktury ukazoval 96 000 Kč, dnes
ukazuje nulu. Cash rok napříště ukazuje zaplacené peníze a nic jiného.
Je to poctivější číslo, protože dopočet z hodin byl odhad tržby, ne
tržba, a stál vedle skutečných částek bez varování. Runway ani jedno
z těch čísel nečte.

Dál: varování kapacity ve `scenar()` zaniklo celé, takže scénář odpovídá
jen penězi, ne tím, jestli se práce do týdne vejde. `novyZapis()` přišel
o záložní návrh zařazení ze zakázky posledního zápisu hodin a nic ho
nenahradilo: zápis bez jména klienta nebo zakázky v textu zůstane
nezařazený a zařadí ho člověk. `report()` ztratil rozpad po zakázkách,
takže `r.prazdny` je nově čistě "nepohnula se fáze, nesplnil slib,
nevystavila faktura", což je přesně to, co obrazovka v prázdné větě
odjakživa psala.

**Sešup na starší sestavení přestal být tichý a začal být hlučný.**
Bod 5 níž říká, že `migruj()` na datech s vyšší verzí neprovede žádný
krok a na konci verzi srazí dolů, takže stará appka data přijme. Po
migraci 10 je ale pole `zaznamy` pryč a stará appka na něm spadne:
změřeno, Cash rok hodí `undefined.reduce` a Report `undefined.forEach`.
Je to táž stará díra, jen se jinak projevuje, a je to lepší konec než
tiché počítání nad chybějícím polem. Nová appka se starými daty problém
nemá, to je běžný směr migrace.

**Dokumenty jsou přepsané a to je poslední krok.** Žádný dokument
v repozitáři už nemluví o hodinách jako o živé věci. Dělilo se to na dvě
hromádky.

Živé dokumenty, tedy ty, které popisují dnešek, mají opravené věty:
`08-cim-nahradit-cas.md` (z podkladu k rozhodnutí je záznam o tom, jak to
dopadlo, tabulka následků má nově třetí sloupec se změřeným stavem a oddíly
o střední cestě i o automatickém sběru času nesou v nadpisu, že platnost
pozbyly), `README.md`, `17-navod.md`, `11-pojmenovani.md` (řádek Výkaz na
Timesheet z mapy jmen zmizel), `03-design.md` (prstenec se otáčí při
nahrávání zápisu, ne při stopkách), `09-agent.md`, `10-smlouva-revize.md`,
`02-moduly.md`, `14-tym.md`, `15-rozdelovnik-reporty-github.md` a tenhle
soubor. Poslední čtyři byly srovnané už v dřívějších krocích.

Dokumenty, které jsou samy o sobě historické (`01-koncept.md`,
`04-plan.md`, `05-vyzkum.md`, `06-penize.md`, `07-dodelani.md`), se
nepřepisují zpětně: dostaly nahoře odstavec, co z nich po škrtu neplatí.
Přepsat rešerši podle pozdějšího rozhodnutí by z ní udělalo padělek.
Výjimka je jediná věta v `01-koncept.md`, ta úvodní o tom, co appka drží;
je to definice appky a nesmí lhát.

`19-smycka.md` byl zvláštní případ, doslovný opis textu, který spouštěč
posílal smyčce. Zanikl 20. srpna spolu se smyčkou samotnou, viz oddíl
o zrušení smyček níž.

Tři věci, které se v dokumentech přiznaly a nikde jinde nestojí. Za prvé,
**podmínka zabití z `06-penize.md` přestala být měřitelná a nová se
nenapsala**: zněla "míň než dvacet hodin ve výkazu za třicet dní" a výkaz
neexistuje, takže appka je od 19. srpna bez jediné podmínky zabití.
Za druhé, **položka 43 200 Kč ročně za neevidovaný čas padá celá** a s ní
zhruba 10 000 Kč z administrativy, takže z odhadovaného přínosu 75 000 až
85 000 Kč ročně zbývá 22 000 až 32 000 Kč. Za třetí, **kolik je v korunách
předvídatelnost příjmu**, kterou appka umí místo hodin, **nikdo
nespočítal** a z ničeho v repozitáři to spočítat nejde; rozvaha
v `06-penize.md` proto zůstává nedopočítaná.

**4. Sloučení obrazovek na 11. OTEVŘENÉ, a mezitím jich přibylo.**
Mapa v položce 12 platí jako záměr, ale skutečnost se od ní vzdálila
a musí to tady stát natvrdo. Změřeno 26. srpna: `python3 preview/build.py`
hlásí **33 obrazovek**, ne 30 a ne 11. Z mapy se doopravdy provedl
jediný krok, a ten zafungoval: **Panel zanikl** a domovskou obrazovkou
se stala Cash (`preview/screens/` už žádný `01-panel.html` nemá,
`preview/moduly/10-cas.js:221` to o sobě píše v komentáři). Timesheet
zanikl už dřív se škrtem hodin. Proti tomu vlny 5 az 8 přidaly Knihovnu
(`35-knihovna.html`), Přehled (`36-prehled.html`), Kalendar
(`37-kalendar.html`) a pět obrazovek Automation (`38` az `42`).

Davidovo zadání "z 32 obrazovek udělat nejvýš 15" tedy dnes NEDRŽÍ
a vzdálenost k němu se zvětšila, ne zmenšila. Kdo bude položku zavírat,
ať nejdřív předloží Davidovi tenhle rozpor, protože sloučit 33 obrazovek
na 15 je jiná práce než sloučit 30 na 11, a rozhodnutí, které obrazovky
z vln 5 az 8 mají zaniknout, není agentovo.

Přeměřeno 5. září 2026, vlna 18: `python3 preview/build.py` hlásí
**40 obrazovek** a 3 vysunuté plochy (řádek `obrazovek: 40, vysunutých
ploch: 3` v každém sestavení, například `scratchpad/wf/faze-2-build.log`)
a `preview/screens/` má **43 fragmentů** (galerie, `check.js` hlásí
`obrazovek: 43`, `scratchpad/DBfin/check-2.log`; `docs/41-vlna18.md`,
oddíl 1.1). Proti 33 z 26. srpna je to o sedm obrazovek víc, tedy
vzdálenost k Davidovu "nejvýš 15" dál rostla; mapa v položce 12 platí
dál jen jako záměr a rozhodnutí, co má zaniknout, je Davidovo.

**5. Design a mobil. POŘADÍ BYLO PŘEBITO SKUTEČNOSTÍ.** Tady stálo
"až po sloučení, designovat obrazovku, která má zaniknout, je práce na
vyhození". Ve vlnách 4 az 8 se designovalo bez slučování, protože si to
David vyžádal přímo: liquid glass plošně, přepsaný graf předpovědi,
opravené přesahy, kompoziční zákon, loading v2. Pravidlo tím nezaniklo,
jen se ukázalo, že David dává designu přednost před slučováním. Kdo
bude slučovat, ať počítá s tím, že vyhazuje i práci z vln 4 az 8; je
to cena rozhodnutí, které padlo, ne opomenutí.

**6. Okruh 1 databáze, data týmu. REPOZITÁŘOVÁ ČÁST HOTOVÁ,
čeká na Davida.** Nejlevnější vítězství. Appka `tym.json` a
`nalezy.json` jen čte, nikdy do nich nezapisuje, takže žádný konflikt
a žádná migrace uživatelských dat. Tabulka, čtení jen pro přihlášené,
Action píše vlastním klíčem. Tím se sběr vrátí k životu bez commitů.

**Stav 26. srpna, ověřeno čtením souborů:** schéma leží v
`supabase/migrations/0005_tym_snimek.sql` (tabulka `tym_snimek`, RLS
podle `je_nas()`, idempotentní jako 0001 az 0004) a `tym/zapis.js:141`
má druhou cestu: když jsou v prostředí `TYM_SUPABASE_URL` a
`TYM_SUPABASE_KLIC`, píše RESTem, jinak dělá přesně to co dřív. Bez
tajemství se tedy nic nerozbije. **Agent to dokončit nemůže**, chybějí
dva kroky, které jsou jen Davidovy: spustit migraci 0005 (DDL chce
osobní token `sbp_`) a doplnit ta dvě tajemství do Actions. Teprve
potom má smysl zapínat rozvrh, a zapíná ho David, ne agent, viz
položka 8 níž.

**7. Přihlášení. HOTOVO** (`4855586` a `fb96098`). E-mail a heslo přes
Supabase Auth. Proti magic linku i GitHub OAuth mluví totéž: appka je
nainstalovaná PWA a přesměrování skončí v systémovém prohlížeči mimo ni.
Účet `david@dsak.tech` existuje, id `008cf553-2b95-4299-a9b0-a9a9f2dd4171`.

Čtyři kusy: `preview/screens/34-prihlaseni.html`, `preview/ucet.js`
(síť a trezor, sourozenec `gh.js`), `preview/moduly/74-ucet.js`
a cesta z Nastavení vedle Připojení.

**Brána zatím není povinná, a je to rozhodnutí, ne nedodělek.**
Přihlášení dnes nic neodemyká, protože synchronizace dat je položka 8
a neexistuje: appka po přihlášení ukazuje přesně totéž co před ním.
Zamknout přístroj by znamenalo vzít člověku vlastní data výměnou za nic,
a appka je navíc offline first. V `app.js` je na to jediný přepínač
`BRANA`. Přehodí se na `true` teprve tehdy, až data v databázi
doopravdy poběží; první pohled, odhlášení a šipka zpátky jsou tři
místa a žádné jiné o bráně neví.

Změřeno: třináct cest chyby proti skutečným tvarům odpovědí Supabase
a sedm stavů relace. Podstatné je, že nedosažitelná síť není důkaz
o ničem: kdo jednou přihlášený byl, zůstane přihlášený i bez signálu,
a ven ho pustí jedině to, že server obnovovací token výslovně odmítne.

**Čeká na Davida:** potvrzovací mail. `mailer_autoconfirm` je vypnuté,
takže do té doby vrací server `email_not_confirmed` a přihlásit se
nepůjde. Obrazovka to řekne česky, ale dovnitř nepustí.

**VLNA 25. ZÁŘÍ 2026: DEMO IDENTITA PRYČ, OBAL NA iOS ŽIVÝ.**
Dvě věci, které spolu visely dohromady.

**Identita je účet, ne přepínač.** `nastaveni.ja` je pryč, stejně jako
seznam `vychoziLide()` s Davidem, Maxem a Oliverem. `ja()` i
`vychoziLide()` v `preview/data.js` čtou `Etalon.ucet.kdo()`, tedy
`uid` přihlášeného účtu, a `lide()` ho vždy doplní do seznamu
(`doplnMe()`), aby starší data s vlastníkem z dob přepínače neukázala
vedle sebe holé uuid. Důvod je větší, než je hezká: RLS pustí do téhle
databáze jen vlastníka, takže přepínač identity neměl koho počítat a
jen dovoloval předstírat cizí práci.

**Obal na iOS se nikdy neptal.** `poSiti()` v `preview/ucet.js` a
`preview/sklad.js` vracelo false mimo `http` a `https`, a obal podává
stránku přes `papayai://`. V obalu se tedy nehralo přihlášení, obnova
relace, poslání mailu ani sync dat, a `BRANA = true` appku na iOS
zamkla. Záměta je teď jen `file:`. Změřeno 25. září 2026 na simulátoru
iPad Pro 11, iOS 27.0: stránka z `papayai://local` načetla veřejný
report z `https://dsak.tech` a auth server odpověděl na
`GET /auth/v1/settings`. Tvrzení v `docs/rebuild/ios-readiness.md` a
`docs/rebuild/1.0.1-*.md` o http(s)-only je opravené; zůstává jen CORS
pro vlastní Supabase projekt v CORS konfiguraci, ne už cizích Supabase
projektů pro LAutomation: `96-lautomation.js` bere hostitele z přihlášené
relace a na cizí adresu neodchází.

Na přihlašovací obrazovku přibylo oko v poli hesla (`74-ucet.js`,
`prehodHeslo()`): chybné heslo se bez přečtení nepozná a jediná odpověď
serveru je "špatné údaje". Stojí uvnitř pole, protože plocha dráhy na
téhle obrazovce je 17,9 % proti stropu 18.

**ZNAMENÍ JSOU TOTÉŽ CO UKÁZKA, NE DATA.** Zadání znělo „odstranit stav
ukazující přihlásit se jako David, Max, Oliver ze všech větví a
buildů". Mechanismus je pryč (viz výše) a vyprázdnily se i soubory
`preview/screens/` a `preview/knihovna.html`, které jsou součástí
buildu: voliče kdo, seznam lidí v Nastavení, sloupce Boardu, vizitky a
řádky Reportu a GitHubu nesou `First`, `Second`, `Third`, tedy
zástupné texty stejného tvaru jako ostatní ukázkový obsah. Zbývající
výskyty jmen v repu jsou dvě věci a ani jedna není demo identita:
komentáře v kódu, které vyprávějí, proč se ta volba zrušila, a
podpis v outreachi (`KDO`, `PODPIS` v `preview/moduly/78-ukony.js`),
který patří Davidovi a je to obsah, ne záznam cizí osoby.

Seznam lidí v `preview/screens/` je vždy jen tvar pro galerii: v appce
píše `kresliLidi` z `D.lide()`, `naplnKdo` přepisuje voliče a Board
volič skrývá, dokud v seznamu nejsou aspoň tři lidé. Měřeno po této
změně: `check` 42 obrazovek bez problémů, `projdi` 65/65, `kompozice`
beze zhoršení proti rohatce z 25. září, `stul`, `shoda`, `skeu`,
`pretek`, `mezery`, `elevace`, `soucastky` a `vzhled` zelené.

**8. Okruh 2 databáze, sdílená provozní data.** Až po bodech 2 az 4,
schéma se staví nad tvarem, který zůstane. Pět podmínek: migrace doplní
každému řádku čas změny a příznak smazání; čísla faktur přejdou na
sekvenci v databázi (dnes se počítají jako maximum plus jedna
v prohlížeči, takže dva lidé vyrobí totéž číslo); doplnit vlastníka do
tabulek, které ho nemají (dnes ho nese pět z jedenácti); první běh je
jednosměrný push s ručním potvrzením.

**9. Okruh 3 databáze, rozdělit nastavení** na firemní (sdílené) a
přístrojové (jen v telefonu). Zabrání to tomu, že si Max přepnutím
vzhledu přepíše Davidovi lištu.

### Co čeká na Davida, agent to neudělá

- **`HLIDAC_TOKEN`.** Bez něj Hunter nemá odkud vzít zakázky. Agent to
  nesmí obcházet ani hádat.
- **Potvrzovací mail** na `david@dsak.tech` a změna hesla.
- **Export dat před vydáním migrací 9 a 10.** Obě odejdou v jednom
  vydání a obě sahají na uložená data. Jeho data leží v jeho prohlížeči,
  takže z repozitáře nejde zjistit, kolik zakázek spadá do případů B, C
  a D. Migrace se na kopii pustí toutéž cestou přes `import_()`
  a spočítá se případ D. Když je nula, riziko z prodloužení runway i ze
  změny `kFakturaci()` je nulové. Zálohu udělat i tak: desítka pole
  `zaznamy` maže a zpátky ho nedá nic.
- **Spustit `supabase/migrations/0004_bez_sazby.sql`** v SQL editoru
  Supabase, a AŽ PO nasazení sestavené appky, ne před ním. Skript ruší
  sloupec `public.firma.sazba`, a PostgREST odmítá celý zápis, když
  v těle přijde sloupec, který tabulka nemá (`PGRST204`): přístroj se
  starou appkou z mezipaměti by po smazání sloupce neuložil firemní
  řádek vůbec, ne jenom sazbu. Opačné pořadí je bezpečné, nová appka
  sazbu neposílá. Agent to spustit nemůže, DDL chce osobní token `sbp_`.
  Zálohu tenhle krok nepotřebuje: jde o jedno číslo z nastavení, ne
  o záznamy.
- **Spustit `supabase/migrations/0005_tym_snimek.sql`** a doplnit do
  Actions tajemství `TYM_SUPABASE_URL` a `TYM_SUPABASE_KLIC`. Bez obojího
  sběr týmu píše dál do repozitáře a hodinový rozvrh musí zůstat vypnutý.
  DDL chce osobní token `sbp_`, agent ho mít nesmí a mít nebude. Pořadí
  je volné, skript ani zápis na sobě nezávisí; teprve po obojím má smysl
  rozvrh zapnout, a zapíná ho David.
- **Vypnout veřejnou registraci** v Supabase. Dnes si účet může založit
  kdokoli, kdo najde veřejný klíč v appce, a ten je v commitnutém
  `index.html` z principu.
- **Dashboard Vercelu.** Sběr commity nasazení neblokovaly, měřením se
  v repozitáři žádná brzda nenašla. Zbývají dvě příčiny, které
  z repozitáře ověřit nejde: pozastavený účet Hobby kvůli komerčnímu
  použití (`docs/09-agent.md:330`), nebo push změn v `preview/` bez
  spuštění sestavení.

### Poctivá poznámka, která se nesmí smazat

Sloučení obrazovek **není úspora kódu**. Sedm az čtrnáct obrazovek
přestane být obrazovkou, ale nezmizí ani o řádek kódu, jen se mění
velikost okna, kterým se na ně člověk dívá. Poznámka vznikla, když ještě
stál Timesheet, a mířila na něj: obsah doopravdy zaniká jen tam, kde
zanikne důvod obrazovky, ne tam, kde se dvě obrazovky spojí do jedné.
Škrt hodin to potvrdil, Timesheet (130 řádků) i týdenní pohled (69 řádků)
zmizely celé právě proto, že jim odešel důvod. Ze sloučení zbývají takové
dvě, Rejstřík a První spuštění. Kdo bude počítat úspory, ať počítá tyhle,
a ne obrazovky, které se jen přestěhují do voliče.

## Původní zadání, po přestavbě se k němu vrátí

Zadání od Davida z 12. srpna, rozepsané na kusy, které se dají vzít
jeden po druhém, a průběžně doplňované o novější zadání.

**SMYČKY JSOU ZRUŠENÉ, 20. srpna.** David: "tu rutine uplne smaz, tedy
ten loop". Tenhle soubor byl do té chvíle vstup pro dvě automatické
smyčky, které jedou proti sobě proložené každých šest hodin a domlouvají
se jedině přes tenhle repozitář; s jejich zrušením zanikl i
`docs/19-smycka.md`, tedy doslovný opis textu, který jim spouštěč posílal.

Zvyk zapisovat stav sem platí dál a není to zbytek po smyčkách. Session
agenta startuje bez paměti té předchozí, ať ji pustí spouštěč, nebo
člověk, takže **rozpracovanou položku označ a hotovou uzavři poznámkou
Stav a jednou větou co se udělalo**. Bez toho spálí příští běh čas na
něčem, co už stojí.

**Hunter už prioritou číslo jedna není, protože je hotový.** Tahle věta
tu stála od 12. srpna a platila do vlny 8. Změřeno 26. srpna:
`.github/workflows/hunter.yml` má `cron: '7 */4 * * *'`, tedy šest běhů
denně místo týdenního, hledá přes šest portálů a posudek dělá
OpenRouter; k tomu je hotová Edge Function
`supabase/functions/hunter-hunt/index.ts`. Jediné, co Lovci schází,
je `HLIDAC_TOKEN`, a ten je Davidův, viz seznam "Co čeká na Davida" výš.

Bere se tedy odsud, shora dolů, s přeskočením položek označených
Stav: hotovo a položek, které čekají na Davidovo rozhodnutí. Kde je
otevřená vlna, má přednost její vlastní zadání: dnes je to
`docs/28-main-dodelani.md`.

## Pravidla, která platí u všeho

Žádné pomlčky, ani em dash ani en dash, nikde. Prázdná appka je hlavní
stav. Vše rovnou na větev `version2`: commit jen tam, push nikam jinam,
autor commitů Dawe583 (brief vlny 18 a `docs/41-vlna18.md`, oddíl 4;
CLAUDE.md, Autorství commitů). Do 5. září 2026 tady stálo "Vše rovnou
na `main`"; od vlny 18 to neplatí.

**Povinné brány**, všechny do nuly:

| Brána | Co tvrdí |
| --- | --- |
| `python3 preview/build.py` | appka a galerie se složí, žádné vymyšlené jméno klienta neprojde |
| `node preview/check.js` | nula problémových obrazovek, nula textu pod kontrastní laťkou |
| `node preview/projdi.js` | nula k opravě, nula chyb v konzoli, prázdná appka bez potíží |
| `node preview/stul.js` | nula vodorovných přetečení a nula rozdílů povrchu telefon proti stolu |
| `node preview/shoda.js --prisne` a `node preview/shoda.js --prisne --skeu` | přísná shoda kresby na 402 a 1440 pro sklo i výchozí skeuomorfismus |
| `node preview/skeu-test.js` | všechny pohledy na 375/402/1440/1920 v Den/Noc, dlouhý obsah, přetečení a chyby konzole |
| `node preview/grafy-test.js`, `soucastky-test.js`, `vzhled-test.js`, `shoda-test.js` ve složce preview | regrese kresby, klávesnice, součástek, uložené preference a přesnosti měření |
| `node hunter/nasucho.js` | Hunter nasucho |
| `node tym/nasucho.js` | Tým nasucho |
| `python3 ios/Papayai/nasucho.py` | obal pro macOS je celý a nic v projektu neodkazuje do prázdna |
| `node preview/mezery.js` | devátá brána, přidaná 26. srpna: svislé díry, vodorovné využití a přetečení proti zapsanému snímku |
| `node preview/kompozice.js` | desátá brána, přidaná ve vlně 9: deset pravidel kompozice ze zadání `docs/29-appstore.md`, oddíl 7.2, proti zapsané rohatce |
| `python3 ios/Papayai/store.py` | jedenáctá brána, přidaná ve vlně 9: blokátory odeslání do App Store, tedy ikona bez alfy, platformy a rodina zařízení, `PrivacyInfo.xcprivacy`, verze z proměnných, odkaz na zásady soukromí a nula tajemství v repozitáři |
| `node preview/pretek.js` | dvanáctá brána, přidaná ve vlně 18: přetékání v šesti třídách A až F (A text částečně oříznutý rámem nerolujícího předka, B inkoust kresby ven z desky, tedy z viewBoxu, C inkoust v oblouku rohu, D mimo okno, E deska přes desku jen na stole, F nesoustředný pár rádiusů) na třech šířkách 402, 768 a 1440, 30 pohledů ve dvou stavech (výchozí a rozbaleno) a čtyři kombinace kůže (Surface Den a Noc, sklo Den a Noc); B, C a E pod Surface mají laťku nula, ostatní drží rohatka `preview/pretek-rohatka.json`, kterou přepisuje jen `PRETEK_ZNOVU=1` jednou na konci vlny; `PRETEK_KUZE=plochy` měří v dráze jen Surface Den (145 s místo 557 s, `scratchpad/wf/D3/pretek-6.log:27` a `scratchpad/h-pretek.log:213`) |
| `node seo/nasucho.js` | třináctá brána, přidaná ve vlně 18: celý řetěz SEO nasucho bez sítě (`fetch` podstrčený funkcí, která vrací skutečné `Response`), 106 ověření (`scratchpad/D6a/nasucho.log`), kód 0; `zapis.js` nikdy nezapíše, co neprošlo ověřením |

Naměřený stav bran po vlně 18, s cestami k logům a s tím, co zůstalo
nezměřeno, drží `docs/41-vlna18.md`, oddíl 12.

**Naměřený stav všech devíti z 26. srpna** (jedno sestavení, devět běhů
nad ním) leží v `docs/28-main-dodelani.md`, oddíl 6.1, i s kódy a čísly.
Uprostřed vlny vrátilo nulu sedm bran, `check.js` a `mezery.js` ne, a
ani v jednom případě to nebyl nález na obrazovce: `check.js` chybějí
tři řádky v tabulce `VYJIMKY` a `mezery.js` měřil proti snímku staršímu
než obrazovky, které hlásil. **Závěrečná vlna obojí srovnala a devět
z devíti dnes vrací nulu**, viz oddíl 6.2 téhož dokumentu; snímek
`mezery.js` se přitom na dvou obrazovkách zpřísnil, ne povolil.
Doktrína tenhle seznam do 26. srpna nesla o dvě brány kratší, viz
`03-design.md`, oddíl Brány.

Devátá, `preview/mezery.js`, vznikla 26. srpna a zavírá slib z vlny 8,
který se tehdy nesplnil (`docs/27-vlna8.md`, oddíl 1). Vrací kód 1, když
se některé číslo zhorší proti zapsanému snímku; snímek se pořizuje ze
dvou běhů a bere se to horší z nich, protože jednorázový snímek padá na
šumu. Zadání je v `docs/28-main-dodelani.md`, oddíl 3.4.

**Naměřený stav všech jedenácti z 27. srpna, uprostřed vlny 9** (jedno
sestavení, jedenáct běhů nad ním). Nulu vrací pět: `build.py`,
`projdi.js`, `hunter/nasucho.js`, `tym/nasucho.js` a obě brány obalu,
`ios/Papayai/nasucho.py` a `ios/Papayai/store.py` (27 ověření, všechna
prošla). Kód 1 vrací šest a dělí se na dvě příčiny, ani jedna z nich
není vada obalu:

* **rohatky měří rozdělanou práci osmnácti agentů.** `check.js` hlásí
  jedinou problémovou obrazovku ze sedmatřiceti (zásady soukromí,
  v rámečku galerie 874 bodů jim přetéká 3724 bodů právního textu
  a chybí jim řádek v mapě `VYJIMKY`), `mezery.js` šest řádků proti
  snímku a `kompozice.js` 28 řádků proti rohatce. Přeměří se jedním
  během na konci vlny, `MEZERY_ZNOVU=1 node preview/mezery.js`
  a `KOMPOZICE_ZNOVU=1 node preview/kompozice.js`, a nesmí to udělat
  agent, který zrovna mění obrazovky: zapsal by si vlastní mezistav.
* **odchozí síť — HISTORICKÉ, už opravené.** Tento záznam popisuje stav
  ze 27. srpna, kdy `preview/moduly/96-lautomation.js` dostal vestavěnou
  adresu cizího projektu a publikovatelný klíč a `spojeni()` na ně padal
  při prázdném nastavení. Tehdy `stul.js`, `shoda.js` a `mezery.js`
  počítaly desítky chyb v konzoli, protože obrazovky Automation sahaly
  na cizí projekt samy od sebe (čerstvý profil bez jediného přihlášení,
  10 dotazů GET).
  **Tohle už neplatí.** V `preview/moduly/96-lautomation.js` dnes není
  jediný výskyt `supabase.co` a `spojeni()` (`:255`) čte přihlášenou
  relaci; bez ní vrátí `null` a neodejde nic. Tvrzení o `ERR_CONNECTION_RESET`
  z konzole je tedy už nepozorovatelný stav, ne současný nález. Podrobně
  to má rozepsané `docs/30-soukromi.md`, oddíl "Kam appka vůbec může sáhnout".

`ios/Papayai/nasucho.py` netvrdí, že build v Xcode projde. Xcode na Linuxu není
a tvrdit se dá jen to, co se dá změřit: že projekt je celý, že soubory,
na které ukazuje, existují, a že v nastavení stojí ta čtveřice hodnot,
na které stojí slib "otevřít a zmáčknout Cmd R".

## 1. Přejmenovat Etalon na QuantX. Hotovo

Jméno vybral David. Platí pro displej, dokumentaci i jméno v načítací
obrazovce.

**Stav: hotovo celé, 14. srpna.** Přejmenované je sestavení
(`preview/build.py`, konstanta `JMENO`), načítací obrazovka, `<title>`,
jméno na ploše telefonu, manifest PWA, první spuštění, řádek zálohy na
obrazovce Data, `preview/data.js`, docs a README. Dodělaná jsou i tři
místa, která zbývala: titulek při přepnutí obrazovky v `preview/app.js`,
jméno stahované zálohy a hláška po načtení cizího souboru
v `preview/moduly/50-system.js`. Všechna tři berou jméno
z `window.Etalon.jmeno`, které nastavuje `build.py` v hlavičce skriptů;
je to jediné místo, odkud se jméno pro člověka bere.
Identifikátory (`etalon-data`, `window.Etalon`, `jeEtalon()`, hlavičkové
komentáře) zůstaly schválně, viz `11-pojmenovani.md`.

**Past, na kterou se nesmí zapomenout:** klíč úložiště je `etalon-data`
(`var KLIC` v `preview/data.js`). Kdo ho přejmenuje bez migrace, osiří
všechna data, která lidem v prohlížeči leží, a pozná se to až u nich.
Buď klíč nechat a přejmenovat jen displej (stejná zásada jako
v `11-pojmenovani.md`: mění se, co je vidět, ne identifikátory), nebo
napsat migraci, která starý klíč přečte a přepíše. První je bezpečnější.

Přejmenovat je potřeba i `window.Etalon`, což je globální jmenná oblast
napříč všemi soubory. Buď to udělat celé naráz a změřit, nebo nechat
vnitřní jméno a měnit jen viditelné texty.

### Podruhé, QuantX na Papayai. Hotovo

**Stav: hotovo celé, 20. srpna.** David: "aplikaci prejmenuj na Papayai".
Nadpis o QuantX výš se schválně nepřepisuje: je to záznam o hotovém
úkolu ze 14. srpna a přepsaná historie je horší než historie, které je
rozumět. Druhé přejmenování stálo 224 výskytů ve 34 souborech a šlo
mechanicky, protože jméno pro člověka drží jediná konstanta `JMENO`
v `preview/build.py` a za běhu `window.Etalon.jmeno`.

Kromě textu se přejmenoval obal pro iOS: složka `ios/QuantX` je
`ios/Papayai`, projekt `Papayai.xcodeproj`, zdroj `PapayaiApp.swift`
a vlastní schéma URL `quantx://` je `papayai://`. Identifikátor balíčku
je od téhle chvíle `tech.dsak.papayai`; systém proto bere obal jako jinou
appku a nainstaluje se vedle staré, ne přes ni. Data to neohrozí, ta leží
v IndexedDB uvnitř každého obalu zvlášť, ale starou verzi je potřeba
smazat ručně.

**Kde jméno QuantX zůstalo, a je to schválně:**

| Kde | Proč |
| --- | --- |
| `supabase/migrations/0001` az `0003`, hlavičkové komentáře | Skripty běží na produkci. Je to vlastní doktrína z hlavičky migrace 0004: přepsaný spuštěný skript je horší než zastaralý komentář. Migrace 0004 spuštěná není, ta přejmenovaná je. |
| nadpis "Přejmenovat Etalon na QuantX. Hotovo" výš | Záznam o hotovém úkolu. Historie se nepřepisuje. |
| `etalon-data`, `etalon`, `window.Etalon`, `preview/etalon.css` | Identifikátory, ne jména. Platí zásada z `11-pojmenovani.md` beze změny. |

**Co zůstalo mimo repozitář a musí udělat člověk:** Routine
`trig_01NSkGZbKmiPZn5aaSS9f6GU` se pořád jmenuje "QuantX, upgrade každých
6 hodin" a její text začíná "Jsi na projektu QuantX". Text v
`docs/19-smycka.md` přejmenovaný je; postup je podle téhož dokumentu
upravit text tam a teprve pak ho přenést do spouštěče, takže spouštěč
čeká na ruku.

## 2. Nastavení má moc obrazovek. Otevřené, přestavba hotová jen zčásti

David: "aby appka nemela v settings 30 obrazovek, je to uplne zbytecne
moc". Settings před přestavbou nesly na desce dva oddíly, k tomu čtyři
šuplíky (v jednom z nich 18 páček modulů a pole Limit DPH a Týdenní
strop), a jsou jediná obrazovka appky s přiznanou výjimkou na rolování.

**Stav: přestavba ze 14. srpna je nasazená, ale položku nezavírá.**
Vůči původní stížnosti je změřený výsledek slabý (viz poctivá míra níž),
takže položka zůstává otevřená, dokud se Settings měřitelně nezkrátí
nebo se se stížností nevyrovná David sám. Co přestavba udělala: deska
má jediný oddíl Peníze a odtok a hodnoty pro runway zůstaly na desce
podle pravidla 4 v `50-system.js`. Podskupinu daně uvádí rytý
mikropopisek Daň; přestavba ho původně smazala, ale revize ho vrátila,
protože hranice podskupiny s pouhou mezerou s2 nedržela (s2 je podle
stupnice krok mezi řádky JEDNÉ skupiny a od rytmu řádků seznamu byla
k nerozeznání) a hierarchii má nést typografie.
Pole Limit DPH zůstalo v zásuvce Sazby: limit se musí podle návodu
jednou za rok srovnat se zákonem a migrace to za člověka udělat neumí,
takže na to člověk musí mít nástroj po ruce, ne chirurgii JSONu přes
export v Data. Vedle něj tehdy stálo pole Týdenní strop, které bralo
i nulu, tedy "přetažený týden nehlídej", a migrace 5 mu opravovala starou
nedotčenou nulu. **Se škrtem hodin obojí odešlo:** pole zmizelo ze
Settings, jediný čtenář `tydenniZatez()` je smazaný a migrace 10 maže
`nastaveni.tydenniStrop` i z uložených dat. Migrace 5 zůstává, opravuje
klíč, který po ní desítka stejně smaže, a přepisovat starou migraci
zpětně je horší než ji nechat doběhnout naprázdno. Osmnáct páček modulů ze Settings zmizelo, moduly přepíná
jedině nabídka podržením značky (420 ms, `prepniModul`, pojistka
posledního zapnutého modulu žije tam). Šuplík Moduly a lišta se zúžil na
Lištu se čtyřmi sloty a šuplíky jdou v pořadí podle četnosti nastavování:
Sazby a ceník, Lidé, Přístroj, Lišta.

**Poctivá míra zkrácení, a proč položka zůstává otevřená.** Přetečení
se zavřenými šuplíky bylo před přestavbou změřených 266 bodů a po ní
240, tedy úspora ~10 %: zkrátil se hlavně obsah otevřených šuplíků,
který se do zavřené výšky nepočítá. Obrazovka se roluje dál, výjimka
v `check.js` trvá s pravdivým textem a srovnávací číslo v návodu zůstává
4. Počet šuplíků se nezměnil (4 → 4, jen přeskládané a přejmenované).
Zbytek je přesun, ne smazání: 18 páček se přestěhovalo do nabídky za
gesto podržení, které si vyžádalo ~120 nových řádků v `50-system.js`
(klávesová emulace podržení, obnova fokusu po překreslení, skryté
tlačítko pro čtečky), nový perzistentní stav `naselUpravy`, migraci dat
č. 5 a nový CSS aparát v `02-nabidka.html`; celý diff přestavby je
+831 a 358 smazaných řádků. Systém jako celek je tedy měřitelně SLOŽITĚJŠÍ, ne
jednodušší, a tvrdit opak by bylo klamání sebe sama. Věta "Dají se
přeobsadit v nastavení" v `docs/02-moduly.md` platí dál; kdyby se sloty
někdy stěhovaly, musí se přepsat i ona.

**Objevitelnost a dostupnost přepínání modulů.** Přepínání je za
podržením značky v nabídce. Prvním lékem je řádek nápovědy v nabídce
(`napoveda` v `50-system.js`): svítí na rozcestníku, kde říká, že
podržení značky moduly zapíná a vypíná, a zhasne až po prvním
skutečném přepnutí modulu (`naselUpravy`, zapisuje `prepniModul`),
aby na desce nesvítil tutoriál navěky; samotný vstup do úpravy
nestačí, protože se dá vyvolat i omylem (dlouhý dotyk při rolování
mřížky) a věta by zhasla dřív, než co řekla. V úpravě nápověda říká,
že ťuknutí přepíná. Druhá stopa je věta v šuplíku Lišta v Settings.
Podržení má klávesovou obdobu, držený Enter nebo mezerník na značce,
a pro čtečky a spínačové ovládání, které žádné podržení nesvedou,
je na rozcestníku vizuálně schované tlačítko Upravit nabídku, tedy
cesta čistým klikem; při zaostření z klávesnice se odkrývá jako
skip-link, aby indikátor fokusu nemizel z displeje (WCAG 2.4.7).
Záložním hotovým plánem zůstává mřížka rytých značek přes
`znackaModulu(m, true)` v Settings, se změřenými omezeními: dva sloupce
pod 360 body a písmeno stavu O/I na značce kvůli kontrastu. Nasadí se,
jakmile se objevitelnost prokazatelně nepovede: měřitelný signál je,
že se někdo zeptá, jak zapnout vypnutý modul, nebo že vypnutý modul
zůstane vypnutý, ačkoli ho člověk chtěl zpátky. Návrat 18 páček
není cesta v žádném případě.

## 3. PC verze: celá obrazovka a pryč s medailonem. Hotovo

David: appka má být na PC vidět přes celou obrazovku a **medailon
uprostřed tam nemá být, je zbytečný**.

**Stav: hotovo, 13. srpna, commit `fb4610f` "PC verze od základu: přes
celou obrazovku a bez medailonu".** Nad 900 body je svislá lišta vlevo
se všemi moduly i s rytými značkami, obsah přes celou obrazovku
a medailon je pryč. Past, která tu byla popsaná, je vyřešená: nabídka
a úkony vedou ze samostatných řádků v patě lišty (`bokPata` v
`preview/app.js`), takže se ani jedna obrazovka nestala nedosažitelnou.

**Tenhle odstavec ležel v backlogu jako otevřený ještě 15. srpna,
i když byl hotový od 13.** Zapsat hotovou práci je součást práce:
smyčka bere položky odshora a na tuhle by spálila celý běh, než by
zjistila, že není co dělat.

## 4. Zvláštní sekce na GitHub. Hotovo

Vlastní obrazovka, ne jen pruh pod rozdělovníkem. Má ukázat, co sběr
posbírá: kolik commitů, PR, revizí a issues kdo má, kolik toho přidal
a ubral, jak to jde v čase po týdnech a na kterých repozitářích.

**Stav: hotovo, 14. srpna.** Nová obrazovka `github` (fragment
`preview/screens/32-github.html`, modul `preview/moduly/72-github.js`),
celá rytina nad `window.Etalon.zvenku.tym()`: hlava s oknem souboru,
hero s commity za okno (jedině součet kořenových `tydny[].commitu`),
čtyři tichá čísla z `repa[]` s rytou větou o původu, týdenní sloupce
za tým s přepínačem Commity/Řádky (materiály z Runway, různé stupnice
se nikdy nekreslí do jednoho grafu), matice pruhů po lidech nad
společnou stupnicí, řádky po repozitářích se třemi významy nuly
(bezStatistiky říká větu místo nul, chybi má čárkovaný rám), dvě
fronty za ťuknutím (sloučené PR první, nadpisy skládané z čísla)
a pata s původem dat. Prázdný stav je hlavní stav. Vstup je dvojí:
položka GitHub v hlavní nabídce (`D.MODULY` v `preview/data.js`
a opis v `02-nabidka.html`, značka commitu z 30-report.html) a pruh
Společné na Boardu (`data-go="github"`). Obrazovka se roluje, výjimka
s důvodem je v `check.js`: matice lidí a repozitářů se na jednu desku
poctivě nevejde, hlava s oknem souboru zůstává nahoře.

**Navazující připravená položka:** akordeonový detail člověka na
obrazovce GitHub, tedy jeho `repa[]` a objem (přidáno, ubráno,
`souboru` s větou, že to není počet různých souborů). Čtečka ta data
už čte, kreslit se zatím nekreslí; přidat až po ověření, že se
galerijní ukázka dál vejde.

## 5. Přihlášení do GitHubu z appky a import všech repozitářů. Hotovo

David chce tlačítko, kde se každý přihlásí, a aby se natáhla data ze
všech repozitářů.

**Byla to architektonická změna a je udělaná vědomě.** Do 14. srpna
platilo, že appka nikdy nic neodesílá a nedrží žádný token. Od 15. srpna
to platí jen do chvíle, než se člověk sám připojí. Rozhodnutí je
Davidovo, vyžádal si ho dvakrát, a je zapsané v hlavičce
`preview/gh.js`, v `docs/15-rozdelovnik-reporty-github.md` a v README.

Zvolila se cesta 1 z původního rozboru, tedy osobní token na zařízení.
Cesta 2 (zůstat jen u Actions) neodpovídala na zadání a OAuth device
flow se z čistého prohlížeče dokončit nedá, jeho tokenový koncový bod
nepouští dotazy z jiného původu.

**Stav: hotovo, 15. srpna.** Nová obrazovka Připojení
(`preview/screens/33-pripojeni.html`, modul `73-pripojeni.js`), klient
a trezor v `preview/gh.js`, vstup z obrazovky GitHub i ze Settings.
Přihlašuje se **člověk, ne přístroj**: trezor drží token pod id člověka
z `nastaveni.lide`, takže se přístroj dá podat dál a dva lidé si token
nepřepíšou. Seznam lidí i s tím, kdo už se připojil, je na obrazovce
vidět, protože zadání znělo "pro každého z nás".

**Čtyři věci, které se u toho nesmí rozbít, a hlídá je průchod:**

1. **Token nepatří do zálohy.** Trezor má vlastní klíč v localStorage
   (`etalon-gh`), do `db` se nikdy nesahá, takže ho export nemá jak
   vidět. Průchod to zkouší z obou stran: že token v záloze není a že
   ho podvržená záloha nedokáže do trezoru podstrčit.
2. **Odhlášení maže doopravdy.** Token i stažený snímek, a když
   v trezoru nikdo nezbyde, i celý klíč. Nechat po odhlášení ležet čísla
   z cizího účtu by znamenalo, že odhlášení nic neudělalo.
3. **Token se nikdy nevypisuje zpátky**, ani zkrácený, ani do popisku.
   Pole je password a po uložení se maže.
4. **Doporučuje se jemný token jen ke čtení.** Klasický token se scope
   `repo` umí i zapisovat. Appka to nemá jak vynutit, umí to jen napsat,
   a sama neposílá jiný dotaz než GET a POST na `/graphql`.

**Co se stahuje:** kalendář příspěvků za rok po dnech, seznam všech
repozitářů, na které token dosáhne (až 300), a statistika u těch, na
kterých se v roce pracovalo (až 30). Jeden import je do čtyřiceti
dotazů, strop je 5000 za hodinu.

**Dvě cesty k denním číslům a proč se musí rozlišit.** Kalendář
příspěvků umí jedině GraphQL a je to přesně to číslo, co ukazuje profil,
tedy commity, issues, pull requesty i revize včetně soukromých
repozitářů. Když na GraphQL token nedosáhne, mřížka se složí z výpisu
commitů po repozitářích. To **není totéž číslo** a obrazovka to musí
říct: zdroj se ukládá do dat a věta pod mřížkou ho vždycky jmenuje.
Tvářit se, že spočítané commity jsou příspěvky z profilu, je táž lež
jako splést tři významy nuly.

## 5b. Mřížka příspěvků a Můj rok na obrazovce GitHub. Hotovo

Davidovo zadání z 15. srpna: "ten github chci udelat lepe tu celou
sekci, aby tam byl graf a dalsi dulezite veci", s obrázkem mřížky
příspěvků z profilu GitHubu.

**Stav: hotovo, 15. srpna.** Obrazovka GitHub má nahoře nový blok Můj
rok nad `db.github`: hero s počtem příspěvků za rok, mřížka 53 na 7
(sloupec je týden, řádek den, neděle nahoře, stejně jako `tym.json`),
legenda, věta o zdroji, tři odvozená čísla (nejdelší série, aktivní dny,
nejsilnější den), rozpad po jazycích a po vlastních repozitářích se
třemi významy nuly. Pod tím zůstává beze změny tým ze souboru v Actions.

Mřížka je rytina, ne barva: prázdný den je obrys vlasovou linkou, čtyři
stupně nad ním jsou táž tuš v houstnoucí sytosti. Zelená z GitHubu by
z černobílého přístroje udělala web a sytost nese hodnotu stejně dobře.
Kreslí se v soustavě viewBoxu, takže se zmenší na každý displej: při
šířce 346 bodů vyjde buňka na 4,9 bodu.

Hierarchii drží jedno pravidlo: **hlavní číslo smí být na desce jedno.**
Jakmile je Můj rok vidět, hero týmu se zmenší na `.hero.sm`. Dvě stejně
velká čísla vedle sebe se hádají o to, které je hlavní, a obě prohrají.

Odvozená čísla se **neukládají** a počítají se z pole `pocty` při
každém kreslení. Dvě uložená čísla o téže věci si dřív nebo později
začnou protiřečit.

## 6. Reporty do PDF. Hotovo

Dnes je výstup text do schránky. PDF se v prohlížeči bez knihovny dá
udělat jedině přes tisk do PDF, tedy vlastním stylem pro `@media print`
a `window.print()`. To je poctivé řešení: žádná knihovna, funguje offline
a vypadá to jako dokument, ne jako snímek obrazovky.

Text do schránky musí zůstat. PDF je pro klienta, text je pro rychlou
zprávu.

**Stav: hotovo ve vlně 5, ověřeno čtením kódu 26. srpna.** A je toho
víc, než se tady slíbilo: Report nabízí čtyři vývozy, ne jeden.
`preview/moduly/75-report.js:1443` volá `window.print()` a styl pro
`@media print` leží v `preview/print.css` (17 008 B), takže PDF vzniklo
přesně tou cestou, kterou tenhle odstavec předepsal, bez knihovny
a offline. Vedle PDF přibyly Markdown, JSON a CSV jako soubory přes
Blob (`preview/moduly/75-report.js:937`). **Text do schránky zůstal**,
tedy podmínka z odstavce výš drží.

## 7. Design a pohyb: víc než text

David: "aby to nebyl vsude jen text" a chce appku, která působí prémiově
a profesionálně a je snadná na ovládání.

Konkrétně, ať to není mlha:
- čísla, která nesou vývoj, mají mít průběh, ne jen hodnotu (týdenní
  sloupce u reportů, commity v čase, runway v čase)
- prázdné stavy mají mít kresbu, ne jen dvě věty
- rozdělovník a report snesou víc přístroje a míň tabulky
- animace i na obrazovky, které je dostaly naposled

**Nové zadání od Davida ze 14. srpna v noci, rozšiřuje tuhle položku:**
- víc ikonek napříč appkou
- hezčí a futurističtější písmo; musí být přibalené v repozitáři,
  appka běží offline a pro font nesmí sahat na síť
- lépe rozložit některé sekce aplikace
- animace a efekty všude, na PC i na mobilu, bez omezení a výjimek.
  David tím vědomě ruší dosavadní vypínání pohybu přes snížení pohybu
  v systému a přes plochý režim; doktrína v `03-design.md` a README se
  při té práci srovná se skutečností
- na PC plynulé rolování knihovnou Lenis; licence MIT dovoluje přibalit
  ji do repozitáře jako zdroj, žádné CDN a žádná závislost na síti

**Stav ze 14. srpna odpoledne, šestihodinová smyčka na prvním účtu:**
- HOTOVO písmo: Space Grotesk, jednomyslná volba poroty tří pohledů
  (rytá doktrína, futuristický charakter, tabulkové číslice). Subset
  s češtinou leží v `preview/pismo/` (WOFF2, 33 kB) i s licencí OFL
  a receptem, do sestavení jde jako base64 v `etalon.css`. Kandidáti
  Exo 2 a Chakra Petch prohráli, Orbitron byl vyřazený bez hlasování,
  chybí mu ěčřůďťň
- HOTOVO Lenis: zapojený do sestavení appky, zapíná se jen nad 900
  body, respektuje přepínání obrazovek, viz `preview/lenis/README.md`
- HOTOVO animace bez výjimek: vypínání přes snížení pohybu a plochý
  režim je pryč, nájezdy dostaly i obrazovky, které je neměly,
  `03-design.md` a README mluví pravdu a nesou Davidovo rozhodnutí
- HOTOVO první dávka rytých ikonek (šuplíky Settings, odkazy Data
  a rejstřík, prázdné stavy se značkou modulu)
- HOTOVO průběhy čísel, a byla to chyba v zápisu, ne v práci:
  odstavec je níž vedl jako zbývající ještě 15. srpna, ačkoli
  sloupce má Týdenní pohled, Cash za měsíc i za rok, Runway
  s linkou odtoku, Report i GitHub. Runway v čase je v
  `60-vyhled.js`, commity v čase v `72-github.js` a v `75-report.js`
- HOTOVO mřížka příspěvků za rok po dnech, viz položka 5b
- ZBÝVÁ z téhle položky: lépe rozložit některé sekce (Davidovo
  zadání, zatím nekonkretizované, chce to návrh s porotou),
  rozdělovník a report víc přístroje a míň tabulky, další dávky
  ikonek

**Poctivá míra prázdna, změřená 15. srpna.** Nad prázdnou appkou
zůstane na 22 obrazovkách v průměru 39 % desky nad lištou nevyužitých.
Nejhůř GitHub 75 %, Audit a Outreach 69 %, Board 54 %. Na 14 z 23
obrazovek je v těle jediná ikonka, ta u prázdného stavu, a Scenarios
nemá ani tu. Mřížka příspěvků z položky 5b GitHub spravila, zbytek
seznamu platí dál a tohle jsou čísla, proti kterým se to má měřit.

**Nové zadání od Davida ze 14. srpna večer, rozšiřuje tuhle položku:**
- vylepšit design celé aplikace
- viditelný přepínač světlého a tmavého vzhledu (skiny Den a Noc už
  existují, ale přepínají se jen v Settings; David chce přepínač po
  ruce, k tomu se nabízí výchozí vzhled podle systému s ručním
  přebitím)
- využít komponenty z uiverse.io: knihovna je MIT (ověřeno v LICENCE
  jejich repozitáře uiverse-io/galaxy, kopie leží v
  /workspace/uiverse-io/galaxy: 260 přepínačů, tlačítka, karty,
  loadery, checkboxy, tooltips), komponenty se ale nepřebírají
  doslova, adaptují se do rytého černobílého jazyka přístroje,
  u převzatých kusů se do komentáře zapíše autor a zdroj

**Stav večerního zadání k 15. srpnu ráno, šestihodinová smyčka:**
- HOTOVO přepínač Den a Noc jako páčka přístroje, k tomu výchozí
  vzhled podle systému s ručním přebitím a živým posluchačem
  `prefers-color-scheme`, takže appka jde s telefonem, dokud si
  člověk vzhled nevybere sám
- HOTOVO adaptace šesti komponent z uiverse do rytého černobílého
  jazyka; leží v `preview/etalon.css`, aby na ně dosáhla appka,
  galerie i vývojová smyčka, a každá nese v komentáři autora
  a zdrojový soubor knihovny
- HOTOVO polish tří obrazovek z auditu: Report, Rozdělovník, Settings
- OPRAVENO, co našla adversariální revize, protože to brány tiše
  pustily: zápis data v Settings z číselné klávesnice (bez opravy by
  člověk s iPhonem nedatoval zůstatek vůbec, a na tom stojí runway),
  plochý režim novým komponentám bral obrysy, cíle dotyku
  segmentových voličů byly pod 44 body, popisky nevybraných segmentů
  a drobný text na skle nedržely 4.5:1 měřeno na pixelech, a Report
  měl dva vystouplé předměty proti doktríně
- ZPŘÍSNĚNÉ ZKOUŠKY, ať tyhle vady příště spadnou samy: `projdi.js`
  měří plochý režim i na nových komponentách a cíle dotyku napříč
  appkou (úkonů je 29 místo 26), `check.js` nově měří drobný text
  na skle a v drážce na vykreslených pixelech, ne proti tokenu
- ZBÝVÁ: další dávky ikonek a průběhů čísel, viz seznam výš

Z původní doktríny `03-design.md` dál platí: hmota, dojezdy, nic přes
0,45 s, nejvýš jeden vystouplý předmět a rozpočet vystouplých ploch do
18 procent.

## 8. Hluk v historii od sběru. ROZHODNUTO Davidem 16. srpna

Tenhle oddíl do 26. srpna končil větou "Čeká na Davidovo slovo".
To slovo padlo už 16. srpna a je to **rozhodnutí, ne nedodělek**.
Ponechává se tady celý původní text, aby bylo vidět, na co se
odpovídalo, a hned pod ním odpověď.

*Původní zápis:* `tym.yml` běží po každém push do `main`, takže po každé
změně přibude commit "Tým: činnost". Za jeden den jich bylo 13. Návrh:
nechat jen hodinový rozvrh a spouštění po push zrušit, protože otázka,
na čem se dělá, se za hodinu nezmění.

**ROZHODNUTÍ Davida ze 16. srpna, doslova:** "odteď už nedělej žádné
commity, nic co se potom zobrazuje na Vercelu jako tym: činnost
a datum". Šlo dál než návrh: **zrušilo se obojí**, spouštění po push
i hodinový rozvrh. Změřeno a zapsané přímo v
`.github/workflows/tym.yml`: sběr tvořil 69 ze 100 posledních commitů,
čtyři dny po sobě 17, 14, 17 a 21 commitů denně, a obsah přitom jen
blikal, protože GitHub na statistiku občas odpoví 202 a uloží se nuly.
Ověřeno 26. srpna čtením souboru: v `on:` je jedině `workflow_dispatch`,
rozvrh je zakomentovaný i s důvodem a spouštění po push tam není.

**KDO TENHLE ODDÍL ČTE JAKO ÚKOL, ČTE HO ŠPATNĚ.** Rozvrh se nezapíná.
Zapnout ho zpátky nálezem brány nebo revize by znamenalo přepsat
rozhodnutí zadavatele, a to se nedělá. Odejde to jinak, a je to napsané
v témže komentáři: až sběr začne psát do Supabase místo do repozitáře,
zmizí hluk i důvod k vypnutí, a rozvrh zapne David. Zápis je hotový,
viz položka 6 v pořadí prací výš.

**Co to zatím stojí:** `tym.json` stojí na snímku z 18. srpna a sám se
nepohne, takže rozdělovník i společná část Reportu ukazují ta stará
čísla. Matice na obrazovce GitHub proto nese `Dawe583`, `claude` a `tym`,
tedy autory commitů, ne členy týmu. Ruční spuštění přes
`workflow_dispatch` zůstalo jako nouzový ventil, ale commit z něj pořád
bude, takže to není náhrada.

## 9. Fiktivní data v galerii. Hotovo, otázka zanikla

*Původní zápis:* David zadal smazat všechna fiktivní data. V appce
žádná nejsou od commitu `a1eb281`, zbývají jen v galerii `/nahled/`
a ve zkouškách, kde drží měření rozpočtů 29 obrazovek a 18 úkonů
průchodu. Smazat je znamená přijít o ně. Čeká na Davidovo rozhodnutí.

**Stav: hotovo, ověřeno čtením kódu 26. srpna, a rozhodovat se nemělo
o čem.** Soubor `preview/ukazka.js`, tedy ta vymyšlená databáze, kterou
galerie brala, v repozitáři NENÍ. Není to náhoda ani ztráta: `build.py`
na jeho návrat tvrdě padá (`preview/build.py:1383` az `:1385`, hláška
"POZOR, preview/ukazka.js je zpátky, vymyšlená databáze do repozitáře
nepatří"). Sloty se v obou sestaveních vyprazdňují funkcí `bez_ukazky()`
(`preview/build.py:529`), takže galerie ukazuje tvar obrazovky, ne
vymyšlená čísla. Poslední běh sestavení hlásí doslova "vymyšlená data:
ani v appce, ani v galerii".

**Co se tím doopravdy ztratilo:** ukázka v galerii je prázdná, takže
`/nahled/` dnes ukazuje prázdný stav, ne zaplněnou obrazovku. Prázdná
appka je hlavní stav (viz pravidla níž), takže je to v souladu
s doktrínou, ale kdo galerii otevře kvůli tomu, jak vypadá plná
obrazovka, ať neztrácí čas: takový pohled v repozitáři není a nebude,
dokud David neřekne jinak.

## 10. Stropy ve čtenáři tym.json přestaly sedět se schématem. Hotovo

Sběr nově vrací víc druhů čísel a každé má ve schématu vlastní strop,
ale `preview/app.js` je pouštěl jedním společným `TYM_CISLO` (99999).
Dvě chyby naráz: `pridano` smí být až 9999999, takže ho společný strop
usekl, a `dnu` smí být nejvýš 182, takže ho naopak pustil příliš vysoko.
Stropy patří po polích. Celá tabulka je v `tym/README.md`.

**Stav: hotovo, 14. srpna.** Čtečka má stropy po polích zrcadlící
`tym/schema.json`: `TYM_POCET` 99999, `TYM_RADKY` 9999999,
`TYM_LIDI_MAX` 999, `TYM_REPA` 8, `TYM_TYDNU` 26; `tymCislo()` dostává
strop parametrem, období jdou přes `tymDnu()` (mimo rozsah nula, tedy
"neví se": okno 1 až 182, `dnuPrace` nejvýš okno, `tydny[].dnu` 0 až 7)
a `repa[].stav` čte nová myčka `tymStav` (řádek s jiným stavem se celý
zahodí). Vědomá změna chování: `TYM_DNU` spadl z 365 na 182, takže
pokažený soubor se `dnu` 183 a víc nově dává 0 = "období se neví",
dřív se kreslil. `tymZpracuj` zároveň čte celý nový tvar souboru
(`od`, `repa`, `tydny`, `sloucene`, objem a počty u lidí i u PR),
`tymKopie` je hluboká a prázdný objekt se všemi klíči je na třech
místech naráz (`app.js`, `75-report.js`, `78-ukony.js`).

## 11. Report má ukázat, co sběr nově umí. Hotovo

Nový tvar `tym.json` je popsaný klíč po klíči v `tym/README.md`. Report
z něj dnes čte jen commity a otevřené pull requesty. Nově je k dispozici
objem (přidané a ubrané řádky, soubory, aktivní dny), rozpad po týdnech,
rozpad po repozitářích, sloučené a zavřené pull requesty, revize
a zavřené issues.

Čtyři věci, které Report nesmí splést, jsou vypsané v `tym/README.md`.
Nejdůležitější: řádky u člověka jsou jen z výchozí větve, kdežto řádky
u pull requestu jsou i z větve. Stejné jméno, dva rozsahy. A nula má tři
významy: nedělo se nic, statistika se teprve počítá, nebo se na
repozitář nedosáhlo. Tvářit se, že jsou to tytéž nuly, je lež o cizí práci.

**Stav: hotovo, 14. srpna.** Report kreslí pod dvojicí týdny okna
souboru: sloupce jsou commity za celé okno (kořenové `tydny` pro
Všechny, `lide[].tydny` vybraného člověka pro Já) a plnou tuš mají jen
týdny protnuté obdobím reportu, takže rozdíl dvou období je viditelná
mechanika přístroje; když se období s oknem nepotkává, řekne to rytá
věta. Sub pod commity nese okno a objem (řádky jen z výchozí větve, při
bezStatistiky větu místo čísel) a `oknoCommitu()` bere přednostně
kořenové `od`. Text do schránky má nový oddíl SLOUČENÉ PULL REQUESTY
protnutý dnem sloučení s obdobím reportu (hotová práce první, stojí
před zmínkou otevřených PR), na řádcích lidí revize a zavřené issues,
pododdíl Objem s povinnou větou o výchozí větvi, věty jmenující
repozitáře ve stavech bezStatistiky a chybi a okno souboru u snímku.

## 12. Mapa sloučení obrazovek, z 30 na 11. Provedený je z ní jeden krok

Vybrala ji porota ze tří nezávislých návrhů, každý z jiného hlediska.
Vyhrál ten, který jako jediný pojmenoval nejlépe doloženou duplicitu
v celé appce: **hlavní číslo Panelu a hlavní číslo Cash byla tatáž
hodnota z téže funkce**, obě nad `D.penize()`, a hlavička Panelu to
o sobě sama psala. Panel proto zaniká a Cash se stává domovskou
obrazovkou appky.

**Ten jediný krok je hotový, ověřeno 26. srpna.** Panel v repozitáři
není: `preview/screens/` už žádný `01-panel.html` nemá a
`preview/moduly/10-cas.js:221` v komentáři píše, že domovskou obrazovkou
je Cash. Hlavní číslo dnes kreslí `hlavniCislo()` v
`preview/moduly/20-penize.js:415` a volá se na `:798` nad `D.penize()`
z `:781`. **Adresy, které tu stály dřív, tedy `10-cas.js:457`,
`20-penize.js:327` a `01-panel.html:5`, dnes neukazují nikam** a jsou to
ty poslední tři odkazy v tomhle dokumentu, které mířily do smazaného
souboru; zůstávají tady vypsané schválně, aby si je nikdo nezkoušel
dohledávat znovu.

**Zbytek mapy provedený NENÍ a vzdálil se.** Obrazovek je 33, ne 11,
viz položka 4 v pořadí prací výš. Tabulka níž proto platí jako záměr,
ne jako popis appky.

| Zůstane | Pohltí | Jak |
| --- | --- | --- |
| Cash | Cash měsíc, Cash rok, Podklad k faktuře, Panel | domovská obrazovka místo Panelu, klapkové počítadlo zůstává jediný vystouplý předmět |
| Runway | Runway, Scenarios, Audit | deska beze změny, Scenarios jako vysunutá plocha z ryté řádky pod grafem |
| Jobs | Jobs, Nová zakázka, Board | seznam beze změny i se zásuvkou doplacených |
| Zakázka | Detail zakázky | jediný detail, který zůstává obrazovkou: má pět polí k psaní, sklopnou krytku na mazání a dvě vlastní plachty |
| Inbox | Inbox, Capture, Search | deska beze změny |
| Clients | Clients, Detail klienta | karta se rozbalí na místě, rozbalená je vždy nejvýš jedna |
| Pending | Promises, Proposals, Dnešek z Panelu | volič o dvou polohách, jedno tlačítko dole |
| Radar | Radar, Deadlines, Outreach | volič Zvenku a Termíny |
| Report | Report, GitHub | papír s textem roluje sám, jak už dnes roluje |
| Settings | Settings, Data a záloha, Připojení, První spuštění | jeden oddíl a šest zavřených zásuvek |
| Nabídka | Hlavní nabídka | z osmnácti značek zbyde deset |

**Detail zakázky se do plachty dát nedá**, a není to riziko, je to
známá vlastnost kódu: v `index.html` je právě jeden uzel `id="plocha"`
a `plachta()` přepisuje `plocha.innerHTML`. Přeměřeno 26. srpna:
`preview/app.js:1002` je hlavička `plachta()` a `:1009` je ten přepis;
dřív tady stálo `app.js:953 az 961`. Detail si přitom dnes otevírá dvě
další plachty ze sebe (`preview/moduly/10-cas.js:507` a `:551`, dřív
zapsané jako `:750` a `:794`). V plachtě by se fázový pásek ani kontrolní
seznam neotevřely vůbec.

**Nerolování není v appce absolutní** a kdo bude slučovat, ať s tím
počítá: `.app .stage` se rolovat smí (`preview/app.css:117` az `:126`,
dřív zapsané jako `app.css:37 az 42`).

**A tohle je nález úklidu, ne opis: výjimek už není šest.** Do 26. srpna
tady stálo "`VYJIMKY` v `check.js:55 az 88` nese šest přiznaných
obrazovek". Změřeno čtením souboru: `VYJIMKY` leží v
`preview/check.js:123` az `:478` a nese **31 obrazovek**, tedy 31 z 33,
které sestavení hlásí. Jmenovitě Home, Settings, Data and backup,
Scenarios, GitHub connection, Client detail, Clients, Promises,
Deadlines, First run, Capture, Invoice draft, Calendar, Cash, Runway,
Jobs, Job detail, New job, Inbox, Search, Report, GitHub, Main menu,
Cash year and forecast, Proposals, Radar, Outreach, Board, Actions,
Leads a Sends.

Znamená to, že **pravidlo "obrazovka se neroluje" v appce fakticky
neplatí** a drží ho jen ta slabší, měřitelná půlka: hlava obrazovky
(popisek, hlavní číslo, přístroj, volič) nad ohybem, pod ohyb jen
seznam. Kdo bude výjimky honit zpátky k šestce, ať to bere jako
samostatnou práci s vlastním zadáním a hlavně jako rozhodnutí, které
patří Davidovi: každá z těch 31 výjimek má v `check.js` napsaný důvod
a odebrat výjimku znamená obrazovku přestavět, ne přepsat řádek.

**Dvě vady, na které se přišlo cestou** a se sloučením nesouvisely:
hlavička Outreach tvrdila cestu z karty klienta, která v kódu není,
a prázdný stav Deadlines byl mrtvý kód, protože `terminovnik()` vrací
vždycky sedm řádků. **Obě jsou HOTOVÉ, ověřeno čtením kódu 26. srpna.**
Hlavička `preview/screens/27-outreach.html` dnes v komentáři sama píše,
že z karty klienta cesta nevede a kudy se tam klient dostane místo toho
(rozcestím přes `kontextOsloveni()`), a v `preview/moduly/70-terminy.js:81`
stojí, že funkce `prazdno()` je smazaná právě proto, že se seznam
vyprázdnit nedá. Odstavec zůstává jako záznam, ne jako úkol.
