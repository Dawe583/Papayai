# Peníze, co to reálně ušetří a vydělá

Tenhle dokument počítá, ne přesvědčuje. Kde nemám tvrdý zdroj, je to napsané.
Kde je číslo můj odhad, je označené jako odhad. Všechny přepočty jsou přes
sazbu 1 200 Kč za hodinu a kurz ČNB k 5. 8. 2026 (1 USD je 20,937 Kč).

**Doplněno po škrtu sazby, 20. srpna.** Hodinová sazba 1 200 Kč se v tomhle
dokumentu vyskytuje ve dvou různých rolích a jen jedna z nich skončila.
Jako **alternativní náklad Davidova času** platí dál: je to cena, za kterou
prodává hodinu na trhu, a všechny přepočty návratnosti níž na ní stojí
právem. Jako **vlastnost appky**, tedy pole v Nastavení, skončila:
20. srpna David rozhodl, že hodinová sazba má z appky zmizet úplně, protože
po škrtu hodin z ní stejně nepočítalo nic. Appka tedy dnes s žádnou cenou
hodiny nepracuje a věty níž o "nastavitelných sazbách" nebo o tom, že
"sazba je 1 200 Kč za hodinu", popisují stav, který skončil.

**Doplněno po škrtu hodin, 19. srpna, a rozvaha tím zůstala nedopočítaná.**
Rozpočet níž stojí z velké části na tom, že appka měří čas. Neměří: David
rozhodl, že hodiny nebude nikdo zapisovat ani účtovat, a evidence času
z appky odešla celá. Co z toho plyne pro čísla v tomhle dokumentu:

- **Položka neevidovaného času, 43 200 Kč ročně, padá celá**, a s ní zhruba
  10 000 Kč z ušetřené administrativy. Z odhadovaných 75 000 až 85 000 Kč
  ročního přínosu zbývá **22 000 až 32 000 Kč**. Návratnost proti 150 až
  250 hodinám vývoje se tím prodlužuje zhruba trojnásobně a nikdo ji znovu
  nespočítal.
- **Podmínka zabití přestala být měřitelná.** Zněla "míň než dvacet hodin
  ve výkazu za třicet dní" a výkaz neexistuje. Nová se nenapsala, takže je
  appka od 19. srpna bez podmínky zabití. Je to jediná zásada odsud, kterou
  škrt zrušil a nic nedal místo ní.
- **Co appka umí místo hodin, se v korunách nespočítalo.** Předvídatelnost
  příjmu z Runway varuje dřív než tabulka, ale o kolik peněz to ročně je,
  z ničeho, co v repozitáři leží, spočítat nejde. Přepisovat kvůli tomu
  součty níž by znamenalo dosadit číslo, které nikdo nezměřil.

Zbytek dokumentu se nepřepisuje: je to rozvaha z 5. srpna a přepsat ji
zpětně podle pozdějšího rozhodnutí by z ní udělalo padělek. Podrobnosti
drží `08-cim-nahradit-cas.md` a `16-backlog.md`, bod 3.

---

## 1. Shrnutí

Jako osobní nástroj umí Papayai konzervativně **75 000 až 85 000 Kč ročně**,
z toho většina není ušetřená administrativa, ale čas, který se dnes neeviduje
a tím pádem ani nefakturuje. Přímý provozní náklad je 2 073 Kč ročně za Apple
Developer Program, takže poměr je dobrý, ale zaplatit se musí 150 až 250 hodin
vývoje (můj odhad, ne Davidův), což při plné sazbě znamená návratnost 2,3 až
3,8 roku, a u večerního projektu bez termínu prakticky okamžitou. Jako produkt
na prodej má Papayai očekávanou hodnotu kolem 31 000 Kč ročně proti 200 až 300
hodinám práce navíc a trvalé podpoře za 72 000 až 144 000 Kč ročně, tedy
ekonomicky záporný výsledek. Jako ukázka schopností se vyrovná při jedné
zakázce za 25 000 Kč ročně, což je práh, který stačí trefit jednou. Doporučení
je proto varianta 1 a 3 dohromady, varianta 2 se nechává jako opce, která se
otevře, až o ni někdo sám požádá.

---

## 2. Úspora, když si ji David nechá pro sebe

Základ je Davidův vlastní údaj z `01-koncept.md`, že otázka "jak na tom jsem"
dnes trvá dvacet minut a odpověď se skládá ručně. Zbytek řádků je odhad
odvozený od stejné logiky: data jsou na pěti místech a nikde není součet.

| Činnost | Dnes, hodin za měsíc | S Papayai | Úspora |
| --- | --- | --- | --- |
| Přehled o penězích ("jak na tom jsem") | 0,7 | 0,1 | 0,6 |
| Evidence a dopočítávání hodin | 1,0 | 0,3 | 0,7 |
| Podklady k fakturám | 1,0 | 0,3 | 0,7 |
| Hlídání splatností a upomínání | 0,5 | 0,1 | 0,4 |
| Dohledávání starých rozhodnutí | 0,8 | 0,2 | 0,6 |
| **Celkem** | **4,0** | **1,0** | **3,0** |

Tři hodiny měsíčně krát 1 200 Kč je 3 600 Kč měsíčně, tedy **43 200 Kč ročně
v hrubé hodnotě času**. To číslo ale není příjem. Ušetřená hodina se změní
v peníze jen tehdy, když se na její místo vejde placená práce, což se u
freelancera stane zhruba v polovině případů (zbytek spolkne den sám).

**Konzervativní hodnota: 21 600 Kč ročně.** Jistota: odhad. Vstupní hodiny
jsou moje čísla nad Davidovým údajem o dvaceti minutách, ne měření.

---

## 3. Peníze, které dnes utíkají

### 3.1 Neevidovaný čas, největší položka

Průzkum přes 500 firem v profesních službách (Accelo, tehdy AffinityLive,
whitepaper *Time Is Money*) měřil přesnost výkazu času podle toho, jak často
se zapisuje:

| Frekvence zápisu | Přesnost výkazu |
| --- | --- |
| Aspoň jednou denně | 66 až 67 % |
| Jednou týdně | 47 až 48 % |
| Méně než jednou týdně | 35 až 36 % |

Přechod z týdenního zápisu na denní vrátil 18 procent fakturovatelného týdne.
Autoři to opírají o Ebbinghausovu křivku zapomínání: po šesti dnech si člověk
pamatuje 23 procent. Při sazbě 150 USD za hodinu a čtyřicetihodinovém týdnu
to vyčíslili na 1 080 USD týdně, tedy skoro 52 000 USD ročně na osobu.

Dvě poctivé výhrady k tomuhle zdroji: je z roku 2014 a měřil americké firmy,
ne české živnostníky. Beru z něj jen ten procentní podíl, ne dolarové částky.

David dnes neměří vůbec, takže je pod nejhorším měřeným pásmem. Aplikuji těch
18 procent schválně jen na hodinovou práci, ne na fixní zakázky, abych číslo
podstřelil:

- předpoklad 60 fakturovatelných hodin měsíčně, z toho 20 za hodinovou sazbu,
- 18 procent z 20 hodin je 3,6 hodiny, zaokrouhluji dolů na 3,
- 3 hodiny krát 1 200 Kč je 3 600 Kč měsíčně, tedy **43 200 Kč ročně**.

Zbylých 40 hodin ve fixních zakázkách ztrácí dalších zhruba 7 hodin měsíčně.
Ty se zpětně přefakturovat nedají, takže je do úspory nepočítám. Mají ale jiný
následek: David si o 18 procent podceňuje pracnost a příště nasadí cenu níž,
než by měl. To je tichá ztráta, kterou tenhle dokument nevyčísluje, protože
by to byl odhad postavený na odhadu.

Jistota: odhad postavený na ověřeném procentu. Vstup 60 a 20 hodin je můj
předpoklad, ne Davidův údaj. Když jsou skutečné hodinovky poloviční, půlí se
i tahle položka.

### 3.2 Zapomenutý follow up na nabídku

Tvrdý zdroj neexistuje. Veřejná čísla o follow upu vydávají skoro výhradně
prodejci nabídkového softwaru a nedají se ověřit, takže je nepoužívám.
Počítám mechanicky:

- 3 nabídky měsíčně, tedy 36 ročně,
- z toho zhruba 8 bez odpovědi,
- u poloviny se David sám neozve, zbývají 4 ležící nabídky,
- follow up z těch 4 vrátí jednu,
- průměrná zakázka konzervativně 20 000 Kč (weby od 12 000 Kč, automatizace
  od 25 000 Kč).

Vychází 20 000 Kč ročně. Při ještě opatrnějším počtu (jedna získaná zakázka
za dva roky) 10 000 Kč ročně.

**Hodnota: 10 000 až 20 000 Kč ročně. Tohle je nejslabší číslo v celém
dokumentu.** Je to čistá konstrukce bez opory ve zdroji a kdyby se ukázalo
jako nulové, závěry se nemění.

### 3.3 Pozdě zaslaná faktura

Tuhle položku vědomě počítám jako **nulu**, i když byla v zadání.

Pozdě odeslaná faktura nezvyšuje tržbu, jen posouvá peníze v čase. Na částce
20 000 Kč a zpoždění čtrnácti dnů je časová hodnota peněz v řádu desetikorun,
což je proti ostatním položkám šum. Skutečný náklad je jinde: riziko, že se
na fakturu zapomene úplně, a čas strávený dohledáváním a upomínáním. To první
neumím vyčíslit (nemám údaj, jak často se to Davidovi stalo), to druhé už je
započítané v tabulce v části 2 jako "podklady k fakturám" a "hlídání
splatností". Připočítat to znovu by bylo dvojí počítání.

Co Papayai reálně zlepší, je předvídatelnost cash flow, ne jeho objem. To má
hodnotu, ale nemá cenu ji vydávat za korunovou úsporu.

### 3.4 Hlídání limitu DPH, pojistka bez čísla

David není plátce DPH. Limity jsou od roku 2025 dva, 2 000 000 Kč a
2 536 500 Kč, počítají se za kalendářní rok (ne klouzavě) a po překročení
běží lhůta 10 pracovních dnů. Překročení dvoumilionového limitu navíc ruší
paušální daň.

Pro Davida to dnes není blízko: dvou milionů by se samotnou hodinovou prací
dosáhl při zhruba 1 670 hodinách ročně, což je násobek předpokládaných 720
fakturovatelných hodin. Přesto to má v appce být, protože následek překročení
je nepříjemný a nesymetrický: cena hlídání je nulová, cena přehlédnutí ne.
Hodnotu tady neuvádím, protože pravděpodobnost neznám.

Praktická poznámka pro kód: daňové sazby i limity patří do konfigurace, ne
natvrdo do kódu. Legislativa se hýbe rychle a nepředvídatelně, viz skok minimálních
záloh v roce 2026 a jejich částečné vrácení od 1. 7. 2026. Cokoli zadrátovaného
zastará do roka.

### 3.5 Součet

| Položka | Ročně | Jistota |
| --- | --- | --- |
| Ušetřená administrativa (polovina času se prodá) | 21 600 Kč | odhad |
| Neevidovaný čas (18 % jen na hodinovky) | 43 200 Kč | odhad nad ověřeným podílem |
| Zapomenutý follow up | 10 000 až 20 000 Kč | slabý odhad |
| Pozdě zaslaná faktura | 0 Kč | vědomě nulováno |
| **Celkem konzervativně** | **75 000 až 85 000 Kč** | |
| Optimisticky (prodá se veškerý ušetřený čas) | 106 000 Kč | |
| Provozní náklad (Apple Developer, 99 USD) | mínus 2 073 Kč | ověřeno |

---

## 4. Tři varianty, co s tím dál

### Varianta 1: osobní nástroj

**Kolik práce.** Fáze 1 podle `04-plan.md` (13 obrazovek, SwiftUI, SwiftData,
balíček EtalonUI) odhaduji na 150 až 250 hodin. David odhady v hodinách vědomě
nepíše, tohle je můj odhad, ne jeho. Plus 2 073 Kč ročně za Apple Developer.

**Co to vydělá.** 75 000 až 85 000 Kč ročně podle části 3.5.

**Návratnost.** Při plné sazbě je 150 až 250 hodin alternativní náklad
180 000 až 300 000 Kč, tedy návratnost 2,3 až 3,8 roku. Pokud jsou večery
mimo prodejnou kapacitu (což u večerního projektu bez termínu platí), je
jediný skutečný náklad těch 2 073 Kč a návratnost je otázka prvního měsíce.
Rozdíl mezi těmi dvěma pohledy je celý spor o tuhle variantu.

**Hlavní riziko.** Appka se nedostane do denního používání a úspora je nula.
Není to teoretické: podle `07-dodelani.md` je dnes hotovo deset až patnáct
procent cesty a osobní nástroje neumírají na chybějící funkce, ale na to, že
do nich něco dostat je otrava.

**Kdy se pozná, že to nefunguje.** Tři měřítka z `04-plan.md`: appka se
neotevírá denně bez připomínání, otázka o penězích netrvá pod pět vteřin, a po
měsíci v ní není zapsaný čas, který by se jinak neevidoval. To riziko je tedy
řízené, ne otevřené, měřítka si David napsal sám a předem.

### Varianta 2: produkt na prodej

**Kolik práce.** MVP plus dalších 200 až 300 hodin na produktizaci (účty,
onboarding, nastavitelný ceník a fáze, GDPR, App Review, marketingový web,
fakturace) a k tomu 5 až 10 hodin podpory měsíčně navždy. V původním znění
tu stály "nastavitelné sazby"; hodinovou sazbu appka od 20. srpna nezná
vůbec, takže produkt by ji musel nejdřív postavit, ne jen zpřístupnit.

**Co to vydělá.** Trh je nemilosrdný a data jsou tvrdá:

| Ukazatel | Hodnota | Zdroj |
| --- | --- | --- |
| Medián nové předplatitelské appky po 12 měsících | 72 USD měsíčně (cca 18 000 Kč ročně) | RevenueCat 2026 |
| Podíl appek, které do 2 let dosáhnou 1 000 USD MRR | 17,3 % | RevenueCat 2026 |
| Podíl appek, které dosáhnou 10 000 USD MRR | 4,6 % | RevenueCat 2026 |
| Realizovaná hodnota zákazníka za rok, kategorie Productivity | 24,95 USD (cca 522 Kč) | RevenueCat 2026 |
| Konverze ze stažení na platícího (D35), medián | 2,0 % | RevenueCat 2026 |
| Ztráta zákazníků u ročního předplatného za první rok | cca 72 % | RevenueCat 2026 |

Sto platících po 199 Kč měsíčně je zhruba 950 USD MRR, takže otázka "jak
dlouho trvá dostat prvních sto platících" má přímou odpověď: šance je zhruba
jedna ku šesti a v případě úspěchu to trvá do dvou let. Pro česky lokalizovaný
nástroj bude šance nižší, protože benchmark je globální.

Cena 199 Kč měsíčně je odvozená od české hladiny: Fakturoid stojí 151 až
393 Kč měsíčně, iDoklad 187 až 625 Kč. Nad tuhle hladinu se Papayai dostat
nemůže, protože nefakturuje a nenahrazuje účetnictví.

Očekávaná hodnota: 0,17 krát 93 500 Kč (sto platících čistého po Apple Small
Business Programu) plus 0,83 krát 18 000 Kč (medián) je **zhruba 31 000 Kč
ročně**. To nepokryje ani samotnou podporu, která při 5 až 10 hodinách měsíčně
stojí 72 000 až 144 000 Kč ročně v alternativním nákladu. Ekonomicky je to
záporné ještě předtím, než se započítá 200 až 300 hodin vývoje.

Poznámka k tomu číslu 93 500 Kč: počítá s realizovanou hodnotou 1 100 Kč na
zákazníka za rok, což je optimističtější než globální benchmark kategorie
Productivity (522 Kč). Při benchmarkové hodnotě by sto platících dalo jen
44 400 Kč čistého a očekávaná hodnota by spadla ke 22 000 Kč ročně.

**Velikost trhu.** V ČR je přes 1,17 milionu OSVČ, z toho 688 824 na hlavní
činnost. Cílovka Papayai (lidé, kteří prodávají čas a píší nabídky, ne řemeslo
a maloobchod) je odhadem 5 až 8 procent hlavních OSVČ, tedy 35 000 až 55 000
lidí. Po odečtu neiOS zařízení (iOS má v ČR 31,01 procenta) zbývá 11 000 až
17 000. Při jednoprocentní penetraci to je 110 až 170 platících. To je strop,
ne cíl. Užší cílovka "lidé přesně jako David" má horní hranici kolem 31 tisíc
OSVČ mezi ICT specialisty a jen část z nich řeší zakázkový provoz pro víc
klientů najednou. Tohle číslo se mi nepodařilo potvrdit ve dvou nezávislých
zdrojích, mělo by se ověřit přímo v datové sadě ČSÚ nebo ČSSZ.

**Hlavní riziko není technické ani tržní, ale vnitřní rozpor.**
`01-koncept.md` výslovně říká, že appka je dobrá právě proto, že má "žádné
nastavení pro cizí případy, sazba je 1 200 Kč za hodinu a fáze zakázky jsou
přesně ty moje" a že "rozhraní může být výtvarně vyhraněné, protože se nemusí
líbit trhu". Citace je doslovná a koncept sám ji dnes uvádí poznámkou, že
sazba z appky 20. srpna odešla; argument to nemění, spíš přitvrzuje, protože
appka je od té chvíle ještě víc šitá na jeden provoz. `04-plan.md` k tomu dodává "appka jde jen na moje zařízení, nikdy
do App Store". Produktizace vyžaduje pravý opak. Vlastnost, kvůli které je
Papayai dobrý, je přesně ta, kterou by produkt musel zahodit.

Druhá věc, kterou stojí za to slyšet: freelanceři jako svůj největší problém
neuvádějí papírování, ale výkyvy příjmů (63,20 procenta) a hledání klientů
(42,12 procenta). Fakturační trh je obsazený a levný. Kdyby se do varianty 2
někdy šlo, musel by to být nástroj na předvídatelnost (co je rozpracované, co
je slíbené, kdy dorazí peníze), ne další fakturační appka, a musel by
s Fakturoidem koexistovat, ne s ním soupeřit.

**Kdy se pozná, že to nefunguje.** Když po šesti měsících od vydání není
aspoň 30 platících. Sto platících do dvou let je při lineárním náběhu zhruba
tohle tempo, a pod ním se očekávaná hodnota vrací k mediánu 18 000 Kč ročně,
což je proti nákladu podpory nesmysl.

### Varianta 3: výkladní skříň, která přivádí zakázky

**Kolik práce.** Stejné MVP jako varianta 1 plus 20 až 40 hodin na prezentaci:
případovka na dsak.tech, video, screenshoty, popis rozhodnutí a proč byla
udělaná tak, jak byla.

**Co to vydělá.** Práh vyrovnání je zhruba 30 hodin navíc, tedy 36 000 Kč
alternativního nákladu. Jedna zakázka na automatizaci od 25 000 Kč to skoro
pokryje, dvě (50 000 Kč) s rezervou. Důležité je, že se to **sčítá s variantou
1**: úspora 75 000 až 85 000 Kč ročně zůstává, protože appka se používá dál.

**Hlavní riziko.** Atribuce se nedá změřit. Nikdy se nezjistí, jestli zakázka
přišla kvůli Papayai, nebo by přišla stejně. Druhé riziko je konkrétnější:
nedodělaná ukázka škodí víc, než pomáhá. Dnes jsou to prázdné obrazovky bez
jediného skutečného údaje a pustit tohle ven jako ukázku vlastní práce by byl
záporný obchodní krok.

**Kdy se pozná, že to nefunguje.** Když po roce od zveřejnění případovky
nepřijde ani jedna poptávka, ve které se o Papayai nebo o tom typu práce
mluví. Nulová atribuce se poznat nedá, ale nulová zmínka ano.

### Ověření úvahy "jedna zakázka je víc než sto předplatných"

Doslova to neplatí. Sto platících při realizované hodnotě 1 100 Kč na
zákazníka za rok dá 110 000 Kč hrubého, po Apple Small Business Programu
93 500 Kč, což je 3,7 zakázky po 25 000 Kč. Obráceně: jedna zakázka za
25 000 Kč se rovná 27 platícím zákazníkům za rok. Sto předplatných je tedy
skoro čtyřikrát víc peněz než jedna zakázka.

V přepočtu na vloženou hodinu má ale ta úvaha pravdu, a to s velkou rezervou:

| | Práce navíc | Výnos ročně | Na hodinu |
| --- | --- | --- | --- |
| Varianta 2 | 250 hodin | cca 31 000 Kč | 124 Kč |
| Varianta 3 | 30 hodin | 37 500 Kč (1,5 zakázky) | 1 250 Kč |

Desetinásobný rozdíl, a varianta 3 je zároveň mírně nad Davidovou vlastní
sazbou. Přesná formulace tedy zní jinak, než jak se obvykle říká: nejde o to,
že sto předplatných je málo peněz. Jde o to, že sto předplatných je 250 hodin
práce navíc, trvalá podpora a šance jedna ku šesti, zatímco jedna zakázka je
30 hodin a kanál, který David už má.

---

## 5. Doporučení

**Varianta 1 a 3 dohromady. Varianta 2 se nedělá, ale ani nezavírá.**

Obhajoba čísly:

- Varianta 1 dá 75 000 až 85 000 Kč ročně proti provoznímu nákladu 2 073 Kč.
  Ani při nejpřísnějším pohledu (plná sazba za všech 250 hodin) není
  návratnost delší než 3,8 roku, a appka se používá déle než čtyři roky.
- Varianta 3 stojí 20 až 40 hodin navíc a vyrovná se při jedné zakázce ročně.
  Výnos na vloženou hodinu je 1 250 Kč, tedy nad Davidovou sazbou.
- Varianta 2 dá 124 Kč na vloženou hodinu, a to ještě před odečtem podpory,
  po kterém je záporná. Navíc by musela zahodit přesně to, co Papayai dělá
  dobrým nástrojem.

**Co se musí stát nejdřív, v tomhle pořadí:**

1. Rozhodnout Apple Developer Program (2 073 Kč) a dokončit fázi 0, tedy
   pustit návrh na skutečném displeji v ruce. Bez toho nemá smysl psát
   obrazovky, jak správně říká `04-plan.md`.
2. Postavit data a vkládání, ne další obrazovky. Největší položka celé téhle
   analýzy (43 200 Kč za neevidovaný čas) závisí výhradně na tom, jestli je
   zápis času tak levný, že se dělá denně. Pokud stojí víc než pár vteřin,
   nebude se dělat a ta položka je nula.
3. Používat to třicet dní na skutečných datech a měřit tři měřítka
   z `04-plan.md`.
4. **Teprve potom** psát případovku. Ukázka s prázdnými obrazovkami škodí víc,
   než pomáhá, a případovka o nástroji, který sám autor po měsíci nepoužívá,
   je horší než žádná.

K variantě 2 jedna praktická poznámka pro případ, že by se poptávka někdy
ozvala sama: zůstat na App Store se Small Business Programem (15 procent).
Externí platební odkazy bez provize platí od dubna 2025 jen v USA, v EU stojí
zhruba 20 procent (5 procent CTC plus 13 procent Tier 2 plus 2 procenta IAF),
tedy hůř než Apple. Vlastní billing přes Stripe (1,5 procenta plus 6,50 Kč,
na částce 199 Kč tedy 4,8 procenta) ušetří 10,2 procentního bodu, což je na
sto platících asi 24 000 Kč ročně, tedy 20 hodin Davidovy sazby. Postavit
a udržovat vlastní billing, faktury, vrácení peněz a správu účtů zabere víc
než 20 hodin ročně, takže hranice, kdy se to vyplatí, leží spíš kolem 300 až
400 platících.

---

## 6. Kdy to zabít

Podmínka je jedna a je měřitelná, převzatá z `04-plan.md` a doplněná o peníze:

> **Po třiceti dnech denního používání fáze 1 se otevře výkaz času. Když v něm
> není aspoň 20 hodin, které by se jinak nikam nezapsaly, projekt končí a fáze
> 2 nezačíná.**

Proč zrovna tohle: těch 20 hodin je zhruba půl roku úspory podle části 3.1.
Neevidovaný čas je 43 200 Kč z celkových 75 000 až 85 000 Kč, tedy víc než
polovina celé hodnoty. Když tahle položka nevyjde, zbývá 21 600 Kč ročně za
ušetřenou administrativu plus slabý odhad follow upu, a to nezaplatí 150 až
250 hodin vývoje ani při nejvelkorysejším počítání.

Dvě doplňkové podmínky:

- **Varianta 3 se ruší**, pokud po třiceti dnech nejsou v appce skutečná data,
  která by šla ukázat. Případovka o nedodělku je horší než mlčení.
- **Varianta 2 se neotevírá**, dokud o ni nepožádají aspoň tři lidé zvenčí,
  kteří Papayai viděli a sami se zeptali, jestli si ho můžou koupit. Do té doby
  je to opce, ne plán. Kdyby se otevřela, platí práh z části 4: 30 platících
  do šesti měsíců, jinak konec.

---

## Zdroje

- Accelo (dříve AffinityLive), whitepaper *Time Is Money*, průzkum 2014:
  https://help.accelo.com/assets/Uploads/WhitePaper-TimeIsMoney.pdf
- RevenueCat, State of Subscription Apps 2026:
  https://www.revenuecat.com/state-of-subscription-apps
- RevenueCat, kategorie Productivity 2026:
  https://www.revenuecat.com/state-of-subscription-apps-2026-productivity/
- RevenueCat, benchmarky a trendy 2026:
  https://www.revenuecat.com/blog/growth/subscription-app-trends-benchmarks-2026/
- RevenueCat, State of Subscription Apps 2025 (starší, tvrdší obrázek spodku
  trhu: horních 5 procent 8 880 USD za rok, spodní čtvrtina nejvýš 19 USD):
  https://www.revenuecat.com/blog/company/the-state-of-subscription-apps-2025-launch/
- Fakturoid, ceník: https://www.fakturoid.cz/cenik
- iDoklad, ceník 2026 přes recenzi FLOWii: https://www.flowii.com/cz/blog/idoklad-cz/
- Apple, App Store Small Business Program:
  https://developer.apple.com/app-store/small-business-program/
- Foresight Mobile, App Store Fees 2026:
  https://foresightmobile.com/blog/app-store-fees-2026-web-to-app-billing
- Stripe, ceník pro ČR: https://stripe.com/cz/pricing
- ČNB, kurzy devizového trhu (USD k 5. 8. 2026 je 20,937 Kč):
  https://www.cnb.cz/cs/financni-trhy/devizovy-trh/kurzy-devizoveho-trhu/kurzy-devizoveho-trhu/vybrane.html
- ČSSZ, počet OSVČ:
  https://www.cssz.gov.cz/web/cz/uvod/-/asset_publisher/GQ48v1KeNe0J/content/id/3335375
- StatCounter, podíl mobilních OS v ČR, červenec 2026:
  https://gs.statcounter.com/os-market-share/mobile/czech-republic
- Interní: `docs/01-koncept.md`, `docs/04-plan.md`, `docs/07-dodelani.md`

Nepoužité: MicroConf, State of Independent SaaS. Stránka nemá veřejná čísla,
report je jen ke stažení, takže z něj v tomhle dokumentu není nic.
