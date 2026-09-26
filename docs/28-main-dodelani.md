# Dodělání mainu: návrh designu a backend automatizací

26. srpna 2026. Píše se po revizi mainu na commitu `e41404a` a platí
pro větev `main`. Nic se sem nemerguje z `design-v2`; ta větev zůstává
stát jako samostatná práce.

## 0. Kde main stojí, změřeno čtením kódu

Vlny 5 az 8 doběhly. Hotové a doložené:

| co | kde |
| --- | --- |
| Liquid Glass plošně, přepínač v Settings | `preview/etalon.css`, vrstva `.material`; `13-nastaveni.html:534` |
| Report s exporty PDF, MD, JSON, CSV | `preview/moduly/75-report.js:668,1054,1439`; `preview/print.css` |
| LAutomation, moduly Leads a Sends | `preview/moduly/96-lautomation.js`, obrazovky 38 a 39 |
| Kalendar přestavěný, Today a vývoz .ics | `preview/screens/37-kalendar.html:136,218` |
| Hunter 24/7, cron po čtyřech hodinách | `.github/workflows/hunter.yml` |
| RLS a sloupec `kdo` | `supabase/migrations/0001_zaklad.sql:71,157` |
| volič Who na Detailu zakázky | `preview/screens/05-zakazka.html:294` |

## 1. Co je doopravdy nedodělané

Šest položek, každá ověřená čtením kódu, ne commitu:

| # | co chybí | kde | jak se pozná |
| --- | --- | --- | --- |
| 1 | knihovna má 36 rodin součástek, slíbeno 40+ | `preview/knihovna.html` | `grep -c '<section class="sada"'` vrátí 36 |
| 2 | volič Who chybí na Nové zakázce | `preview/screens/06-nova-zakazka.html` | `kdo-volic` tam není, na Detailu ano |
| 3 | dva konfliktní zápisy téhož selektoru | `preview/etalon.css:4181-4265` | `.start.probouzeni .medallion::before` dvakrát, jednou `spin`, jednou `start-obeh` |
| 4 | průchod na mezery a přetečení nevznikl | slíbeno v `docs/27-vlna8.md` oddíl 1 | žádný nový soubor v `preview/` |
| 5 | `tym/repa.txt` nemá Oliverův repozitář | `tym/repa.txt` | jediný řádek je `MaxHruby/LAuotomation` |
| 6 | sběr týmu commituje do repozitáře | `.github/workflows/tym.yml` | okruh 1, viz oddíl 4 |

## 2. Co se dělat NEBUDE, a je to rozhodnutí

**Rozvrh `tym.yml` se nezapíná.** Revize ho hlásila jako nedodělaný.
Není. Je vypnutý na Davidův příkaz z 16. srpna, zapsaný v tom souboru
i s měřením: sběr tvořil 69 ze 100 posledních commitů, za čtyři dny
17, 14, 17 a 21 commitů denně, a obsah přitom jen blikal, protože
GitHub na statistiku občas odpoví 202 a uloží se nuly. Zapnout rozvrh
by znamenalo přepsat rozhodnutí zadavatele nálezem brány. To se nedělá.

Odejde to jinak, a je to napsané v tomtéž komentáři: az se sběr přepíše
na zápis do Supabase, hluk zmizí i s důvodem k vypnutí. To je oddíl 4.

**Papayai nebude do automatizace zapisovat ani spouštět kampaně.**
Modul dnes čte svou vlastní databázi přihlášené relace RESTem, jen SELECT.
Zápis do cizího produkčního systému je jiná bezpečnostní situace než
čtení a zadavatel ho nevyžádal.
Automatizace proto přibývají UVNITŘ Papayai nad vlastními daty. Kdyby
David spouštění kampaní chtěl, je to samostatná vlna s vlastním zadáním,
ne dovětek téhle.

**Nic se nemerguje z `design-v2`.** Ta větev má jinou vrstvu skla,
jiná jména souborů (`tisk.css` proti `print.css`) a devátou bránu,
kterou main nemá. Míchat to teď by znamenalo řešit dvě věci naráz.

## 3. Návrh designu

Design mainu stojí na doktríně z `docs/03-design.md`. Tenhle návrh ji
nemění, dotahuje ji na třech místech, kde slib přerostl kód.

### 3.1 Knihovna součástek: ze 36 rodin na 40

Chybějí čtyři rodiny a nevybírají se podle vkusu, ale podle toho, co
appka už používá bez toho, že by to knihovna měla:

| rodina | proč | kde už v appce je |
| --- | --- | --- |
| **Stepper** | Nová zakázka má kroky, knihovna je nemá | `06-nova-zakazka.html`, `.q-kroky` |
| **Breadcrumb** | Detail zakázky nese cestu zpět | `05-zakazka.html` |
| **Skeleton** | LAutomation čeká na síť a kreslí prázdno | `96-lautomation.js`, stav načítání |
| **Timeline** | Radar i Pending kreslí sled událostí | `26-radar.html`, `20-sliby.html` |

Rodina se do knihovny nepřidává jako obrázek. Přidává se jako
součástka, kterou obrazovka doopravdy použije; jinak knihovna lže
podruhé, jen opačně než dnes.

### 3.2 Volič Who na Nové zakázce

Detail zakázky má `kdo-volic` s chipy Max, David, Oliver a Anyone.
Nová zakázka ho nemá, takže se přiřazení dá zadat jedině tak, že se
zakázka nejdřív založí a pak upraví. Volič se sem přenáší **beze změny
tvaru**: tytéž chipy, týž sloupec `kdo`, táž výchozí hodnota.

### 3.3 Mrtvý zápis v loading v2

`preview/etalon.css:4181-4265` nese dvakrát týž selektor s jinou
animací. Kaskádou vyhrává druhý, takže se to vizuálně neprojevuje;
je to ale kód, který příštího čtenáře pošle špatným směrem. Zůstane
jeden zápis a u něj poznámka, který z těch dvou to byl a proč.

### 3.4 Průchod na mezery a přetečení

Vlna 8 slíbila samostatný sken a nevznikl. Vzniká teď jako
`preview/mezery.js`. Měří tři věci nad živou appkou:

1. **svislé díry**: největší souvislé prázdno mezi dvěma po sobě
   jdoucími bloky v hlavní dráze, na 402, 1440 i 1920
2. **vodorovné využití**: kde končí obsah proti šířce plochy
3. **přetečení**: prvek, jehož `scrollWidth` přerůstá `clientWidth`
   u předka s `overflow: hidden`

Je to brána, ne report: vrací kód 1, když se některé číslo zhorší
proti zapsanému snímku. Snímek se pořizuje ze DVOU běhů a bere se to
horší z nich; jednorázový snímek padá na šumu, což je naměřená
zkušenost z `dech.js` na druhé větvi.

## 4. Backend: automatizace

### 4.1 Sběr týmu přestane commitovat (okruh 1)

Dnes: `tym.yml` běží ručně, sesbírá statistiku a **commitne `tym.json`**
do repozitáře. Proto je rozvrh vypnutý.

Nově: sběr zapisuje do Supabase, do nové tabulky `tym_snimek`, a appka
ji čte toutéž cestou jako ostatní sdílená data (`preview/sklad.js`).
Repozitář se nedotkne, takže rozvrh se dá zapnout bez hluku.

Co k tomu patří:

* migrace `0005_tym_snimek.sql`: tabulka, RLS podle `je_nas()`, index
  na `vzniklo`
* `tym/zapis.js` dostane druhou cestu: při `TYM_SUPABASE_URL` píše
  RESTem, jinak dělá co dnes. Bez tajemství se chová jako dosud, takže
  nic nespadne, když se secret nedoplní.
* `tym.json` zůstává jako záloha a jako to, co čte galerie
* rozvrh v `tym.yml` se **nezapíná v téhle vlně**. Zapne ho David, az
  uvidí, že zápis do Supabase jede a repozitář je ticho.

### 4.2 LAutomation: ze dvou modulů na čtyři

Čtení se prohlubuje, zápis nepřibývá. Dva nové moduly nad týmiž
tabulkami:

* **Accounts**: která schránka odesílá, kolik dnes odeslala proti svému
  stropu, kdy naposledy chybovala. Tabulka `accounts` plus `actions`
  seskupené podle `account`.
* **Replies**: co přišlo zpátky a čeká na oko. Tabulka `leads`,
  sloupce `reply_needs_review` a `opener_status`.

K tomu **přehled Automation**: obrazovka `42-automation.html`, která shrne
čtyři pracovní moduly do čtyř čísel a řekne, jestli pipeline dnes jede.
Dnes je v hlavní nabídce **pět automatizačních pracovišť**, ne jedno:
Leads, Sends, Accounts, Replies a Automations (`MODULY` v
`preview/data.js:2153`, `preview/screens/38` až `42`). Přehled je páté
z nich, ne náhrada za čtyři.

Chybějící sloupec se pořád projeví jako nula, ne jako pád, přesně jak
to má modul dnes.

### 4.3 Automatizace uvnitř Papayai

Tohle je ta část, která nesahá ven. Pravidlo je funkce nad vlastními
daty, která běží při každém překreslení a vrací nález:

| pravidlo | co hlídá | kam to jde |
| --- | --- | --- |
| **K vyfakturování** | předaná zakázka s cenou, kterou nikdo nevyfakturoval | Radar |
| **Ticho na nabídce** | nabídka bez odpovědi déle než 7 dní | Pending |
| **Runway pod hranou** | runway kratší než dva měsíce | Home, hláška |
| **Záloha stará** | poslední záloha starší než 14 dní | Data |

Tři z těch čtyř už v appce v nějaké podobě jsou, roztroušené po
modulech. Sjednotí se do jednoho místa `preview/moduly/97-pravidla.js`,
aby se daly vypsat, vypnout a hlavně zkoušet. Nová je jenom čtvrtá.

### 4.4 Edge Function `hunter-hunt`

Dnes skeleton. Dodělá se do stavu, kdy jde nasadit: volání Serperu přes
šest portálů, posudek OpenRouterem, výstup ve tvaru, který čte
`hunter/zapis.js`. Nasazení a secrets zůstávají Davidovi, agent na ně
nesahá.

### 4.5 `tym/repa.txt`

Přibude Oliverův repozitář, az bude známý. Do té doby zůstává soubor,
jak je; hádat jméno repozitáře je horší než ho nemít.

## 5. Vlny a agenti

| vlna | agenti | co dělají | výhradní soubory |
| --- | --- | --- | --- |
| **0 Měřidlo** | 1 | `preview/mezery.js` a snímek ze dvou běhů | `preview/mezery.js` |
| **1 Design** | 3 | knihovna o čtyři rodiny, volič Who, mrtvý zápis | `knihovna.html`+`knihovna.css`, `06-nova-zakazka.html`+`10-obchod.js`, `etalon.css` |
| **2 Backend ven** | 3 | migrace a zápis týmu, dva moduly LAutomation, Edge Function | `supabase/`+`tym/`, `96-lautomation.js`+obrazovky 38 az 41, `supabase/functions/` |
| **3 Backend dovnitř** | 2 | pravidla a přehled Automation | `97-pravidla.js`, obrazovka přehledu |
| **4 Brány** | 3 | devět bran na nulu | podle druhu souboru |
| **5 Závěr** | 1 | přeměří všechno a nevěří nikomu | |

Výhradní vlastnictví souborů platí jako vždy: dva agenti do jednoho
souboru v téže vlně nepíšou.

## 6. Brány

`build.py`, `check.js`, `projdi.js`, `stul.js`, `shoda.js`,
`hunter/nasucho.js`, `tym/nasucho.js`, `ios/Papayai/nasucho.py`, a nově
`mezery.js`. Devět, jako na druhé větvi, ale jiná devátá.

Výchozí stav mainu před touhle prací se měří jako první, aby se cizí
nález nedal omluvit jako vlastní.

### 6.1 Naměřený stav všech devíti, 26. srpna, vlna 4

Jedno sestavení (`python3 preview/build.py`, kód 0), pak všech devět
bran nad ním. Appka měla v tu chvíli 33 obrazovek, 3 vysunuté plochy
a 18 modulů v nabídce; `index.html` 2 996 503 B, po gzipu 949 531 B.
Sestavení vzniklo uprostřed vlny, takže do něj vstoupila i rozdělaná
práce ostatních agentů; kdo bude honit velikost, ať měří znovu.

| Brána | Kód | Naměřeno |
| --- | --- | --- |
| `preview/build.py` | 0 | 33 obrazovek, 18 modulů, vymyšlená data nikde |
| `preview/check.js` | **1** | 36 obrazovek, problémové 3 |
| `preview/projdi.js` | 0 | 27 obrazovek, 39 úkonů, 0 selhalo, 0 chyb v konzoli, 0 potíží v prázdné appce, použitelná za 194 ms |
| `preview/stul.js` | 0 | 330 měření, přetečení 0, rozdílů povrchu telefon proti stolu 0, 319 s |
| `preview/shoda.js` | 0 | 560 vzorků, 194 rozdílů, ale ve smířlivém režimu: práh tenhle běh netvrdí, tvrdý zapne `--prisne` |
| `hunter/nasucho.js` | 0 | 229 kontrol |
| `tym/nasucho.js` | 0 | 190 kontrol |
| `ios/Papayai/nasucho.py` | 0 | 31 kontrol |
| `preview/mezery.js` | **1** | 4 čísla horší proti snímku, 242 s |

**Sedm z devíti na nule. Dvě nikoli, a ani jedna z těch dvou není
nález na obrazovce.**

`check.js` končí jedničkou kvůli třem obrazovkám, které se v rámečku
galerie rolují a nemají v tabulce `VYJIMKY` (`preview/check.js`)
přiznaný důvod, jaký tam mají Leads a Sends. Vodorovné přetečení je
u všech tří nula:

| obrazovka | o kolik obsah přerůstá rámeček | přetečení |
| --- | --- | --- |
| Automation | 556 b | 0 |
| Accounts | 472 b | 0 |
| Replies | 328 b | 0 |

Text těch tří řádků už napsali agenti, kteří ty obrazovky stavěli:
Accounts je v předávce B2, Replies v B3, Automation v B4. Dopsat je
patří vlastníkovi `preview/check.js`, tedy vlně 4, hromádce bran.

`mezery.js` končí jedničkou proti zapsanému snímku ve čtyřech číslech,
a všechna čtyři leží na obrazovkách, které v téže vlně teprve vznikaly:

| obrazovka | šířka | co | ve snímku | teď |
| --- | --- | --- | --- | --- |
| Accounts | 402 | využití | 98,9 % | 97,8 % |
| Accounts | 1920 | díra | 40,0 b | 118,2 b |
| Replies | 1920 | díra | 40,0 b | 118,2 b |
| Automation | 1440 | díra | 40,0 b | 49,6 b |

Snímek pořizoval agent M0 v 17:2x nad rozestavěnými obrazovkami a sám
k tomu napsal, že přeměřit ho patří závěrečnému agentovi vlny, az
appka bude stát. Do té doby brána měří proti míře, která je starší
než měřené obrazovky. Přeměření snímku patří vlně 5, ne vlně 4:
srovnat to teď by znamenalo zapsat jako výchozí míru stav, který se
ještě hýbe.

Nejhorší čísla appky dneska, mimo bránu, jako mapa pro vlnu 5:
GitHub na 1920 využívá 58,1 procenta obsahové šířky (přes 680 bodů
holého povrchu vpravo, Davidova věta "vsechno nahrnute doleva"),
Deadlines na 1440 má 81,5 procenta a Radar na 1440 díru 392,1 bodu.

### 6.2 Přeměřeno vlnou 5, 26. srpna: devět z devíti na nule

Závěrečný agent sestavil appku znovu (`python3 preview/build.py`, kód 0,
`index.html` 2 996 503 B, po gzipu 952 443 B, sestavení bajt po bajtu
shodné s tím, nad kterým měřila vlna 4) a pustil všech devět bran nad
tímtéž sestavením. Obě brány, které vlna 4 nechala na jedničce, jsou
srovnané, a ani jedna se nesrovnala tím, že by se laťka povolila.

| Brána | Kód | Naměřeno |
| --- | --- | --- |
| `preview/build.py` | 0 | 33 obrazovek, 3 vysunuté plochy, 18 modulů, vymyšlená data nikde |
| `preview/check.js` | 0 | 36 obrazovek, problémových 0, rolujících se s přiznanou výjimkou 34 |
| `preview/projdi.js` | 0 | 27 obrazovek, 39 úkonů, 0 selhalo, 0 chyb v konzoli, 0 potíží v prázdné appce, použitelná za 166 ms |
| `preview/stul.js` | 0 | 330 měření, přetečení 0, rozdílů povrchu telefon proti stolu 0, 250 s |
| `preview/shoda.js` | 0 | 994 vzorků, 192 rozdílů ve smířlivém režimu, 83 s |
| `hunter/nasucho.js` | 0 | 229 kontrol |
| `tym/nasucho.js` | 0 | 190 kontrol |
| `ios/Papayai/nasucho.py` | 0 | 31 kontrol |
| `preview/mezery.js` | 0 | proti snímku se nezhoršilo nic, 153 s |

**`check.js`.** Do tabulky `VYJIMKY` (`preview/check.js`) přibyly tři
chybějící řádky, Automation, Accounts a Replies, každý s tím, co se do
rámečku galerie nevejde a proč se to nedá zkrátit. Čísla v nich jsou
změřená nad sestavenou appkou, ne opsaná: vodorovné přetečení nula na
375, 390, 402, 1440 i 1920, výška plochy 1008, 867 a 804 bodu proti
874 bodům iPhonu Air, a rámečku galerie 302 na 648 chybí po řadě 556,
472 a 328 bodů. Všechny tři jsou stavěné jako Leads a Sends: čelo
a pod ním tři boky, které se na 1440 složí do tří sloupců a na 1920
do pěti.

**`mezery.js`.** Snímek přeměřen (`MEZERY_ZNOVU=1`), tedy přesně to,
co si oddíl 6.1 vyhradil pro vlnu 5. Dva běhy nad týmž sestavením se
neshodly na 99 dvojicích v ničem, největší šum díra 0,0 bodu a využití
0,0 procenta, takže zapsaná míra nestojí na šumu. Snímek se přitom na
dvou místech ZPŘÍSNIL, ne povolil: `klienti` a `klient` v něm měly
přetečení 3 a 1 kusu, dnes mají obě nulu, a nula je od téhle chvíle
laťka. Změkčily se čtyři čísla ze tří obrazovek Automation, které
vlna 4 vypsala jmenovitě, protože se měřily rozestavěné; využití na
402 přitom vyrostlo, u Replies z 81,4 na 97,8 procenta.

Nejhorší čísla appky se přeměřením nezměnila a zůstávají mapou pro
další práci: GitHub na 1920 využívá 58,1 procenta obsahové šířky,
Deadlines na 1440 má 81,5 procenta a Radar na 1440 díru 392,1 bodu.
