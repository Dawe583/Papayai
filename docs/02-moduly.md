# Moduly, obrazovku po obrazovce

Rozpis toho, co appka umí. U každého modulu je metafora (jak vypadá), co je na
obrazovce a co konkrétně dělá. Značka **MVP** znamená, že to patří do první
použitelné verze.

**Doplněno po škrtu hodin, 19. srpna, a po škrtu sazby, 20. srpna.** Tenhle
dokument je návrh, ne popis dneška, a evidence času se z appky celá
odstranila: David zadal, že nikdo z týmu nebude do faktury zapisovat hodiny
ani je účtovat. Neplatí proto nic, co v textu níž stojí o odpracovaných
hodinách, o stopkách a o čase jako veličině: modul **03 Stopky** nevznikl
a už nevznikne (proč, drží `08-cim-nahradit-cas.md`), pole `db.zaznamy` je
pryč i z uložených dat (migrace 10) a hodinový typ ceny zanikl (migrace 9).

**Neplatí ani hodinová sazba, kterou návrh jmenuje na dvou místech**, tedy
jako jedno číslo v Nastavení u modulu 03 a jako vstup kalkulačky ceny
u modulu 11. David ji škrtl 20. srpna celou: po škrtu hodin z ní v appce
nepočítalo nic a byl to poslední zbytek modelu, ve kterém se práce prodává
po hodinách. Odešla z nastavení, z prvního spuštění, ze synchronizace
i z uložených dat (migrace 11) a s ní páka Zdražení na Scenarios.
Kalkulačka ceny "hodiny krát sazba" tím ztratila oba vstupy naráz a nemá
z čeho vzniknout.

Jednotlivé věty se tu nepřepisují, aby zůstalo vidět, co se navrhovalo a co
se z toho neudělalo; místa, kde je rozdíl podstatný, mají vlastní odstavec.

---

## 01 Panel, domovská obrazovka

**MVP**

Přístrojová deska. Odpovídá na "jak na tom jsem" a na "co je dnes", nic víc.
Mřížka modulů tu není, ta patří do hlavní nabídky pod medailonem.

Obsah leží přímo na panelu, ne v kartách. Oddělují ho mezery a vlasové linky.
Na obrazovce nevystupuje žádný předmět, všechno je rytina, tedy typografie
a čáry.

Na obrazovce, shora dolů:

- **Datum**, rytý popisek. Žádná hlavička, žádný pruh.
- **Hlavní číslo měsíce**: kolik je za tenhle měsíc hotovo v korunách. Jedno
  velké číslo na obrazovku, nikdy dvě.
- **Tři statistiky** vedle sebe: nefakturováno, po splatnosti a co je
  na účtu. Číslo a pod ním rytý popisek. První z nich byly v návrhu
  odpracované hodiny tenhle týden a odešly se škrtem hodin.
- **Co hoří**: jeden řádek s kontrolkou. Termín do 24 hodin, faktura po
  splatnosti, spadlá služba. Když nic nehoří, kontrolka zhasne a na řádku je
  napsáno "čisto".
- **Dnešek**: dva až tři řádky pod vlasovou linkou. Nejbližší hovor, co dnes
  musím udělat, běžící stopky, pokud běží.
- **Lišta s medailonem** dole, popsaná níž. Je stejná na všech obrazovkách.

Chování:

- Při prvním otevření dne se panel probudí: čísla naskočí po číslicích, jako
  když se rozbíhá přístroj. Jednou denně, pak už ne.
- Panel se dal stáhnout dolů, pod ním byl týdenní pohled: sedm sloupečků
  hodin, peníze po dnech, splněné sliby. Obrazovka zanikla se škrtem
  hodin celá.
- Panel drží pevný tvar. Nic se na něm nepřeskládává, protože se má číst
  poslepu a vždycky stejně.

---

## Lišta a medailon, stálé ovládání

**MVP**

Není to modul, je to rám celé appky. Dole je lišta, uprostřed ní medailon
s logem. Vidím je vždycky, na každé obrazovce, ve stejné poloze.

```
   Zakázky   Čas      [ logo ]      Kasa      Zápis
```

**Medailon**

Kovový terč s vroubkovaným prstencem, zapuštěný do kruhového lůžka v liště
a vystupující nad ni. Uprostřed vyryté logo. Průměr 60 bodů, lůžko 72, přesah
nad rytou linku 30 bodů. Cíl pro palec je pohodlný i naslepo.

- **Stisk**: hlavní nabídka. Vysune se přes displej, medailon nahoře a pod ním
  mřížka všech modulů. Tažením dolů zajede zpátky.
- **Podržení**: zápis. Diktafon nahrává, dokud držím, puštění uloží.
- **Otočení**: skok mezi moduly bez otevírání nabídky, po zubech, s haptikou.
  Nahrazuje otočný knoflík z první verze návrhu.
- **Prstenec se pomalu otáčí, dokud běží stopky.** Tichý ukazatel, který je
  vidět i přes celý stůl. Když stopky neběží, medailon stojí.
- Dvojité ťuknutí přepne mezi posledními dvěma moduly, jako alt tab.

**Sloty po stranách**

Čtyři zkratky, dvě vlevo a dvě vpravo, výchozí obsazení Zakázky, Čas, Kasa,
Zápis. Dají se přeobsadit v nastavení, ale vždycky jsou čtyři, aby lišta
zůstala symetrická. Aktivní modul má pod ikonou drobnou tečku, nic jiného
se v liště nemění.

**Detaily**

- Lišta je z oceli, medailon také, ale medailon je o stupeň výš, takže na něj
  padá víc světla. Při náklonu telefonu po prstenci přejede odlesk.
- Lišta se nikdy neskrývá, ani při psaní. Jediná výjimka je fotka na celý
  displej.
- Logo je vektor obarvený podle skinu, tedy černé rytí na světlé, bílé rytí
  na tmavé. Není to obrázek dvakrát.

---

## Hlavní nabídka

**MVP**

Rozcestník. Otevře ji stisk medailonu, zavře ji tažení dolů. Tady bydlí mřížka
modulů, aby Panel zůstal přístrojem a ne rozcestníkem.

Na obrazovce:

- **Medailon nahoře**, velký a mimo lištu. Stejná součástka, jen vytažená
  z lůžka.
- **Dva sloupce modulů** pod ním: rytá ikona a popisek, na modulu počet věcí, které
  čekají. Ťuknutím se modul vysune přes celý displej.
- V mřížce jsou **všechny obrazovky**, které vlastní modul mají, tedy i ty,
  které nejsou v liště: Audit, Radar, Outreach, Scenarios, Search a Data.
  Skrytý je jen vypnutý modul. Seznam je `Etalon.data.MODULY` a je jich
  šestnáct.
- Nadpis nad mřížkou není. Rozcestník se nemá čím představovat, přišel
  zpod medailonu a jeho obsah je jeho popisek.

Chování:

- Podržení modulu přepne nabídku do režimu úpravy. Teprve tam je hlavička:
  název stavu a Hotovo vedle něj. Pod ní stojí jeden řádek, buď nápověda,
  nebo věta o tom, že je vypnuté všechno. Nikdy obě.
- Mřížka si bere zbytek plochy a stojí v něm na středu, takže čtyři moduly
  nevisí u horního okraje a šestnáct se vejde i na krátký displej.

Změřeno: šestnáct modulů se vejde bez rolování na každý displej od
375 na 667 bodů výš, v nabídce i v úpravě. Na displejích do 740 bodů
výšky ustoupí v úpravě nápověda, aby se vešla spodní řada značek.

---

## 02 Zakázky

**MVP**

Rozdělaná práce na pracovním stole. Každá zakázka je karta, karty leží ve
sloupcích podle fáze, dají se listovat palcem.

Fáze zakázky jsou přesně moje: **poptávka → hovor → nabídka → záloha →
stavba → předání → doplaceno → péče**. Fáze se přepíná tažením karty nebo
páčkou v detailu.

Karta zakázky obsahuje:

- klient, název, jednou větou rozsah
- sjednaná cena, zaplacená záloha, zbývá doplatit
- termín a kolik dní zbývá
- odpracované hodiny a jestli se vejdu do odhadu
- **další krok**, jedna věta, nejdůležitější pole na kartě
- odkazy: repozitář, náhled, dokumenty, složka

Co modul umí:

- **Zdraví zakázky** jedním pohledem: odhad hodin proti skutečnosti. Když
  přeskočím odhad, karta se vizuálně prohne, jako přetížená police.
  Neplatí od škrtu hodin: skutečnost se neměří, funkce `zdravi()` je
  smazaná a police se neprohýbá. Pole Odhad u zakázky zůstává jako holé
  číslo, které si člověk vede sám.
- **Jedna cena u zakázky.** Typ ceny zanikl se škrtem hodin: hodinová
  zakázka nemá z čeho vzniknout, když se hodiny nezapisují ani neúčtují.
  K částce vede jediná cesta, pole Cena, a fakturuje se z ní od fáze
  předání. Reálná hodinová sazba, tedy kolik zakázka vydělává za hodinu,
  odešla s hodinami a náhradu nemá; byl to tvrdý ukazatel a je to
  přiznaná ztráta, ne opomenutí. Sjednaná hodinovka odešla o den později,
  20. srpna, takže appka dnes nezná cenu hodiny ani sjednanou, ani
  spočítanou zpětně.
- **Kontrolní seznamy z Mozku**: zakázka si vezme checklist podle typu (web,
  agent, školení, audit) a odškrtává se v ní.
- **Zápisy k zakázce**: všechno, co jsem do Diktafonu nadiktoval a co appka
  zařadila sem.
- **Historie fází** s datem, takže vidím, jak dlouho zakázka ležela ve které
  fázi. Po roce z toho vznikne užitečné číslo: kolik dní obvykle trvá cesta
  od nabídky k záloze.
- **Archiv**: doplacené zakázky mizí ze stolu a jdou do zásuvky, ale zůstávají
  v hledání a ve statistikách.

---

## 03 Stopky, měření času

**ZRUŠENO.** Modul nikdy nevznikl a se škrtem hodin vzniknout nemůže:
appka čas neměří ani nezapisuje. Rozbor, proč se z něj místo stopek stal
ruční Timesheet a proč nakonec odešel i ten, drží
`08-cim-nahradit-cas.md`. Odstavce níž jsou původní návrh, nechávají se
kvůli historii.

**MVP, nerealizováno**

Mechanické stopky s velkou ručičkou, knoflíkem nahoře a bočním tlačítkem.
Přes celý displej, čitelné na metr.

Co umí:

- **Start jedním gestem** z panelu, z widgetu, z ovládacího centra, ze
  zamykací obrazovky, hlasem přes Siri ("začni měřit čas na Galochromu").
- **Live Activity a Dynamic Island**: běžící čas s názvem zakázky je vidět bez
  odemčení telefonu.
- **Zapomenuté stopky**: když běží přes tři hodiny bez pohybu telefonu, appka
  se zeptá, jestli má čas zkrátit na poslední aktivitu.
- **Zpětný zápis**: hodiny se dají dopsat ručně, včetně "včera odpoledne dvě
  a půl hodiny".
- **Kategorie času**: práce na zakázce, obchod (hovory, nabídky), vlastní
  produkty, režie, školení. Bez kategorií nevím, kolik času sežere neplacená
  část, a to je u sólo práce ta nejdůležitější informace.
- **Sazba**: jedno číslo v Nastavení, ne pole u zakázky. Zakázka má cenu,
  ne hodinovku, takže se čas počítá jen pro sebe a nefakturuje se z něj
  nikdy. *(Pole v Nastavení opravdu vzniklo a 20. srpna zase zaniklo, viz
  odstavec nahoře. Zbytek odrážky je návrh, ne popis stavu.)*
- **Denní a týdenní součet** s jednoduchým pravidlem: kolik hodin bylo placených
  a kolik ne.
- **Export** měsíce jako podklad k faktuře (rozpis po dnech a činnostech).

---

## 04 Kasa, peníze

**MVP** v základu, zbytek fáze 2

Kovová pokladna se zásuvkou. Čísla jsou klapková, zásuvka se otevírá gestem.

Co je uvnitř:

- **Tento měsíc**: fakturováno, zaplaceno, nefakturováno, po splatnosti.
- **Zálohy**: u kterých zakázek je 50 % zaplaceno a u kterých se čeká.
- **Splatnosti**: seznam podle data, po splatnosti se řádek propadne dolů
  a zčerná.
- **Rezerva na daně**: nastavím procento z každé zaplacené faktury, appka drží
  virtuální sklenici, kolik má ležet stranou. Ukazatel hladiny, ne graf.
- **Limit pro plátcovství DPH**: obrat za posledních dvanáct měsíců proti
  limitu, jako tlakoměr. U nepláce je to číslo, které se musí hlídat, a nikdo
  ho nepočítá průběžně.
- **Roční přehled**: dvanáct sloupečků, meziroční srovnání, průměrná zakázka,
  nejlepší a nejhorší měsíc.
- **Předpověď**: co je nasmlouvané a ještě nevyfakturované, takže vidím, jak
  vypadají příští dva měsíce, i když nic nového nepřijde.
- **Podklad k faktuře**: z fáze zakázky se složí položkový rozpis,
  vygeneruje QR kód pro platbu a pošle se do nástroje, kde fakturuji.
  Druhá cesta, tedy rozpis z odpracovaných hodin, odešla se škrtem hodin.
- **Náklady**: pravidelné platby za nástroje a služby, měsíční součet, aby bylo
  vidět, kolik stojí samotný provoz.

---

## 05 Diktafon, rychlý zápis

**MVP**

Kapesní záznamník s mřížkou mikrofonu a jedním velkým červeným tlačítkem, které
je tady ale černé. Nejpoužívanější věc v celé appce.

Jak to funguje:

- Podržím tlačítko, mluvím, pustím. Nahrávka se přepíše na text na zařízení.
- Krátký stisk otevře řádek na text.
- Fotka nebo screenshot se dá přiložit ke stejnému záznamu.
- **Appka navrhne, kam to patří**: zakázka, klient, nápad na článek, úkol,
  rozhodnutí do Mozku. Návrh potvrdím jedním ťuknutím, nebo přetáhnu jinam.
- **Nezařazené záznamy** mají vlastní hromádku a panel ukazuje, kolik jich čeká.
  Hromádka je vidět, takže se nezvětšuje nepozorovaně.
- Ze záznamu se dá jedním gestem udělat úkol s termínem, tedy slib, který pak
  appka hlídá.
- Sdílení z jiných aplikací (odkaz, e-mail, PDF) padá do stejné hromádky.

---

## 06 Kartotéka, klienti a leady

**Fáze 2**

Krabice s kartami. Karty se listují do stran, každá je vytlačená do papíru.

Na kartě:

- kdo to je, firma, IČO, kontakt, odkud přišel
- historie: všechny zakázky, kolik u mě utratil, jak platí
- poslední kontakt a kolik dní od něj uběhlo
- další krok a kdy
- poznámky z hovorů, chronologicky
- co jsem slíbil a jestli jsem to splnil

Co modul umí:

- **Teploměr vztahu**: dny od posledního kontaktu jako ukazatel, který postupně
  chladne. U klienta, který mi vydělal nejvíc, chladne rychleji.
- **Úvodní hovor**: šablona na třicetiminutový hovor zdarma, otázky, které se
  ptám vždycky, a rovnou pole na odpovědi. Po hovoru z toho vypadne podklad na
  nabídku.
- **Kvalifikace**: rychlý filtr podle mých vlastních pravidel, tedy jestli má
  smysl to brát (frekvence procesu, existuje dokumentace, rozhoduje o penězích
  nebo o lidech člověk). Když projde, appka nabídne poslat nabídku, když ne,
  nabídne slušné odmítnutí.
- **Došlé leady** z formuláře na webu padají rovnou sem, jako nové karty
  nahoře v krabici.
- **ARES**: podle IČO doplní název, sídlo a zápis v rejstříku.

---

## 07 Sazebník a nabídky

**Fáze 2**

Smaltovaná cedule s cenami zavěšená nad přístrojem, pod ní blok nabídek.

- **Ceník** je uložený jako data, ne jako text: konzultace za hodinu, web od,
  automatizace a agenti od, reklamy od, školení od. Ceník se mění na jednom
  místě a promítne se do všech nabídek.
- **Stavba nabídky na telefonu**: vyberu služby, doplním rozsah, appka spočítá
  cenu a termín, doplní platební podmínky (50 % záloha a 50 % po předání)
  a vygeneruje dokument.
- **Odhad z minulosti**: u nové zakázky měl ukázat, kolik hodin reálně
  zabraly podobné zakázky, takže by cena nevznikala z pocitu. Se škrtem
  hodin nemá z čeho vzniknout a nevznikl; cena je dnes jediné číslo,
  které člověk zapíše sám.
- **Stav nabídky**: rozepsaná, odeslaná, otevřená, přijatá, odmítnutá.
  U odmítnuté se ptá na jeden důvod, protože po dvaceti nabídkách je z toho
  cenný přehled.
- **Hlídání ticha**: nabídka bez odpovědi sedm dní se objeví na panelu jako
  slib, který mám dotáhnout.
- **Text nabídky** vychází ze stejných formulací jako web, takže je konzistentní
  a nemusím ji psát znovu.

---

## 08 Monitor, provoz

**Fáze 3**

Řada budíků za sklem, jako v rozvodně. Čte data, nic nespouští.

- **Weby nahoře nebo dole**: můj web i klientské weby, doba odezvy, poslední
  kontrola. Výpadek je jedna ze tří věcí, kvůli kterým smí appka zazvonit.
- **Deploye**: poslední nasazení, jestli prošlo, jak dlouho trvalo.
- **Návštěvnost** z Plausible, jen dvě čísla: dnes a tento týden proti minulému.
- **Leady z formuláře** jako počítadlo za dnešek.
- **Certifikáty a domény**: kdy vyprší. Tichá věc, která bolí, když se zapomene.
- **Stav vlastních produktů** (Cortexia, Leadora), jedno číslo za každý.
- Všechno jen ke čtení. Restartovat nic z telefonu nechci.

---

## 09 Mozek, znalosti a rozhodnutí

**Fáze 3**

Archiv se šanony. Vysouvací šuplíky, na každém gravírovaný štítek.

- **Rozhodnutí s důvodem**: krátký zápis ve tvaru "u téhle zakázky jsme zvolili
  X, protože Y, a zavrhli Z". Vázané na zakázku a klienta. Za rok je to jediná
  věc, kterou opravdu potřebuji dohledat.
- **Checklisty**: předání zakázky, spuštění webu, technický audit, školení podle
  AI Actu, nástup nového klienta. Z checklistu se v Zakázkách udělá živý seznam.
- **Knihovna promptů** a kusů kódu, které používám opakovaně.
- **Hotové odpovědi**: co odpovídám na "kolik to bude stát", "proč nepotřebujete
  agenta", "co je RAG". Kopírovatelné jedním ťuknutím.
- **Co nedělám**: seznam věcí, které odmítám, aby odmítnutí bylo rychlé a stejné
  pokaždé.
- **Hledání přes všechno**, včetně přepisů z Diktafonu.

---

## 10 Kronika, deník

**Fáze 3**

Linkovaná kniha se šitou vazbou. Píše se sama.

- **Den**: co se stalo. Změny fází, odeslané nabídky, přijaté platby,
  zápisy. Bez psaní, appka to složí z toho, co se stalo. Odpracované
  hodiny v tom seznamu stály první a odešly se škrtem hodin.
- **Týdenní souhrn** v neděli večer: peníze, co se posunulo, co stojí
  na místě od minulého týdne. Jedna obrazovka.
- **Ruční řádek**: k automatickému zápisu se dá dopsat věta, jak to bylo.
- **Zpětný pohled**: co jsem dělal přesně před rokem. U sólo práce je to
  překvapivě motivační.

---

## 11 Nástroje

**Fáze 3**

Šuplík s nářadím, každý nástroj má svoje lůžko v pěně.

- ~~Kalkulačka ceny: hodiny krát sazba, s koeficientem na režii.~~ Bez
  vstupů. Hodiny odešly 19. srpna, hodinová sazba 20. srpna, takže by ten
  součin neměl ani jednoho činitele.
- Kolik musím vyfakturovat, abych měl na ruku X.
- QR kód pro platbu podle českého standardu.
- ARES podle IČO.
- Převod měn, když fakturuji do zahraničí.
- Časovač na soustředěnou práci, mechanický, s ciferníkem.
- Kalkulačka návratnosti automatizace pro klienta: počet případů denně, minuty
  na případ, cena práce. Přesně ten výpočet, který dělám na úvodních hovorech,
  jen ho můžu udělat rovnou při hovoru.

---

## 12 Osobní

**Fáze 4**

Děrovací karta a pár mechanických počítadel. Jediný modul, který není o práci.

- Návyky jako karta, kterou proděravím: sport, čtení, žádná práce po deváté.
- Spánek a kroky z Health, jen jako dvě čísla, ne jako graf.
- Osobní peníze odděleně od firemních: kolik jsem si vzal, kolik zbývá.
- Čtení: co čtu teď, co je ve frontě.
- Jeden ukazatel "kolik hodin práce za tenhle týden" s hranicí, kterou jsem si
  sám nastavil, a s klidným upozorněním, když ji přejedu.

---

## Systémové věci na iOS

Tohle je půlka hodnoty osobní aplikace. Bez toho je to jen databáze.

**Widgety**

- Zamykací obrazovka: běžící stopky, nebo hodiny za dnešek.
- Domovská obrazovka, malý: hlavní číslo měsíce.
- Domovská obrazovka, střední: tři statistiky z panelu.
- Domovská obrazovka, velký: dnešek plus co hoří.

**Live Activity a Dynamic Island**: běžící stopky se jménem zakázky, zastavení
přímo z ostrůvku.

**Ovládací centrum**: vlastní tlačítko na spuštění stopek (iOS 18 a novější).

**Zkratky a Siri**: začni měřit čas, zapiš poznámku, kolik mám tenhle měsíc,
vytvoř zakázku. Zkratky se dají navěsit na akční tlačítko iPhonu.

**Apple Watch**: jen stopky a rychlý zápis hlasem. Nic víc.

**Režim soustředění**: v režimu "práce" panel skryje osobní modul, v režimu
"volno" schová peníze.

**Face ID**: appka se zamyká, protože je v ní kompletní finanční přehled.

**Sdílení**: sdílecí rozšíření pro odkazy, PDF a text do hromádky nezařazených.

**Haptika**: každé ovládání má odezvu odpovídající materiálu. Páčka cvakne
tvrdě, knoflík jemně po zubech, tlačítko krátce.

---

## Seznam obrazovek

Kompletní inventář pro odhad práce.

| Obrazovka | Modul | Fáze |
| --- | --- | --- |
| Panel | 01 | MVP |
| Týdenní pohled | 01 | MVP |
| Seznam zakázek | 02 | MVP |
| Detail zakázky | 02 | MVP |
| Nová zakázka | 02 | MVP |
| Stopky | 03 | MVP |
| Výkaz hodin | 03 | MVP |
| Kasa, měsíc | 04 | MVP |
| Kasa, rok a předpověď | 04 | 2 |
| Zápis, text i hlas | 05 | MVP |
| Hromádka nezařazených | 05 | MVP |
| Hlavní nabídka, mřížka modulů a hledání | vše | MVP |
| Nastavení, skiny a moduly | vše | MVP |
| Seznam klientů | 06 | 2 |
| Detail klienta | 06 | 2 |
| Úvodní hovor | 06 | 2 |
| Ceník | 07 | 2 |
| Stavba nabídky | 07 | 2 |
| Seznam nabídek | 07 | 2 |
| Monitor | 08 | 3 |
| Mozek, hledání a šuplíky | 09 | 3 |
| Detail zápisu v Mozku | 09 | 3 |
| Kronika, den | 10 | 3 |
| Kronika, týden | 10 | 3 |
| Šuplík s nástroji | 11 | 3 |
| Osobní karta | 12 | 4 |

Celkem 26 obrazovek, z toho 12 v MVP.

Postavená je zatím jedna, Panel v `preview/screens/01-panel.html`. Náhled je
zdroj pravdy pro to, jak obrazovka vypadá, tenhle seznam pro to, kolik jich
ještě chybí.
