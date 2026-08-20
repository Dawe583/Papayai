# Koncept

**Doplněno po škrtu hodin, 19. srpna, a po škrtu sazby, 20. srpna.** Tenhle
dokument je koncept z doby před prvním řádkem kódu a zůstává, jak byl
napsaný. Neplatí z něj nic, co mluví o měření času: David rozhodl, že hodiny
nebude nikdo zapisovat ani účtovat, takže modul **03 Stopky** nevznikl a už
nevznikne a prstenec medailonu se otáčí při nahrávání zápisu a ne při
stopkách.

**Neplatí ani sazba 1 200 Kč za hodinu, kterou koncept jmenuje níž jako
vlastnost appky pro jednoho člověka.** Zůstala po škrtu hodin v Nastavení
jako pole, ze kterého se nic nepočítá, a 20. srpna ji David škrtl celou:
je k ničemu, ať zmizí odevšad. Odešla z nastavení, z prvního spuštění, ze
synchronizace i z uložených dat (migrace 11) a s ní páka Zdražení na
Scenarios. Appka od té chvíle nezná žádnou cenu za jednotku práce, jen
sjednanou cenu zakázky a ceník cen "od". Proč a co to stálo, drží
`08-cim-nahradit-cas.md`, co se doopravdy smazalo, `16-backlog.md`, bod 3.
Přepsaná je jediná věta, ta úvodní: appka čas nedrží.

## Jedna věta

Papayai je osobní přístroj pro člověka, který dělá zakázky sám: na jednom místě
drží peníze, zakázky, klienty, sliby, termíny a provoz nasazených věcí, a odpoví
na otázku "jak na tom jsem" dřív, než ji stihnu doformulovat.

## Jméno

**Papayai.** Jméno vybral David a je závazné. Skloňuje se tak, že se
neskloňuje: píše se "v Papayai", "rozsah Papayai", a kde to česky drhne,
přeformuluje se věta nebo se předřadí obecné slovo, tedy "appka Papayai".
Stejné pravidlo jako u názvů sekcí, viz `11-pojmenovani.md`.

### Dřív se to jmenovalo Etalon

Původní jméno bylo **Etalon**, tedy referenční míra: ten jeden kus uložený
v trezoru, podle kterého se poměřuje všechno ostatní. Sedělo k designu,
protože celá appka je měřicí přístroj. Zavržené varianty tehdy byly
**Ponk** (mimo dílnu nikomu nic neřekne), **Kalibr** (plete se s Calibre),
**Nonius** (nejpřesnější, ale obskurní) a **Strojek**, **Verk**, **Panel**
(měkké nebo bez obsahu).

Tenhle odstavec tu není z nostalgie. Je tu proto, že se změnil jen displej,
ne vnitřek: klíč úložiště je pořád `etalon-data`, databáze se jmenuje
`etalon`, jmenná oblast je `window.Etalon` a design systém je
`preview/etalon.css`. Kdo narazí na slovo Etalon v kódu, ať ví, že to není
opomenutí, ale úmysl, a proč. Důvod je rozepsaný v `11-pojmenovani.md`.

## Proč to má existovat

Šest konkrétních problémů, které dneska řeším rozházeně:

1. **Data jsou na pěti místech.** Hodiny v hlavě nebo v tabulce, faktury
   v účetním nástroji, leady v e-mailu, stav zakázky v paměti, poznámky
   z hovoru v Notes. Nikde není součet.
2. **"Jak na tom jsem tenhle měsíc" trvá dvacet minut.** Fakturováno,
   nefakturováno, zaplaceno, co ještě přijde, kolik zbývá do limitu pro
   plátcovství DPH. Odpověď se skládá ručně.
3. **Zápis má moc velké tření.** Po hovoru mám pět věcí v hlavě a než najdu,
   kam patří, mám je tři. Potřebuji jedno tlačítko a roztřídit až potom.
4. **Nikdo mi nepřipomíná sliby.** Sám sobě jsem projektový manažer. Nabídka
   odeslaná před deseti dny, nezaplacená záloha, termín, který jsem slíbil
   ústně na hovoru.
5. **O výpadku se dozvím náhodou.** Provozuji svůj web i klientské weby.
   Kontrola je dneska ruční a nepravidelná.
6. **Rozhodnutí se ztrácí.** Proč jsme u téhle zakázky zvolili middleware
   a ne migraci, se za rok nedohledá. Přesně to, co u firem řeší Cortexia,
   potřebuji sám pro sebe v malém.

## Zásady, podle kterých se to celé staví

Stejná logika jako zásady mojí práce, jen obrácená dovnitř.

1. **Jeden pohled odpoví na "jak na tom jsem".** Panel na první obrazovce,
   klíčové číslo i na zamykací obrazovce. Nemusím appku ani otevřít.
2. **Zápis do dvou vteřin, roztřídění potom.** Podržím medailon uprostřed
   lišty, mluvím, pustím. Zařadit ke klientovi umí appka sama, moje potvrzení
   stačí jedním ťuknutím.
3. **Moje data zůstávají moje.** Offline first, úložiště na zařízení, sync přes
   privátní iCloud. Žádná cizí služba v jádru, žádná analytika, žádné SDK
   třetích stran. Kdyby zítra spadl internet, appka funguje dál.
4. **Nic mi nepíše, dokud to není důležité.** Notifikace jen tři druhy: peníze
   po splatnosti, spadlá služba, termín slibu do 24 hodin. Nic jiného.
5. **Nenahrazuje účetnictví ani Xcode.** Drží přehled a záznam, faktury
   připravuje jako podklad, ne jako daňový doklad.
6. **Ovládá se palcem jedné ruky.** Všechno podstatné v dolní třetině displeje,
   v tramvaji, bez druhé ruky.
7. **Žádná barva.** Ne jako omezení, ale jako závazek: hloubka musí vzniknout
   ze světla a materiálu, jinak to není poctivé.
8. **Obsah leží na panelu, ne v krabičkách.** Displej je čelní deska přístroje.
   Věci na něm odděluje mezera, pak vlasová linka, teprve nakonec plocha.
   Vystupuje jen to, co je opravdu předmět, a na obrazovce je takový nejvýš
   jeden.

## Mapa modulů

Dvanáct modulů, každý je v metafoře fyzická věc na dílně. Sloupec "kdy"
říká, do jaké fáze modul patří (rozpis fází je v `04-plan.md`).

| # | Modul | Fyzická věc | Co dělá | Kdy |
| --- | --- | --- | --- | --- |
| 01 | **Panel** | přístrojová deska | Dnešek, čísla měsíce, co hoří, co běží | MVP |
| 02 | **Zakázky** | rozdělaná práce na stole | Zakázky, fáze, termíny, další krok | MVP |
| 03 | **Stopky** | mechanické stopky | Měření času na zakázku, sazba, hodiny | MVP |
| 04 | **Kasa** | pokladna a šuplík na peníze | Fakturováno, nefakturováno, zálohy, rezerva na daně, limit DPH | MVP |
| 05 | **Diktafon** | kapesní záznamník | Rychlý zápis hlasem i textem, automatické zařazení | MVP |
| 06 | **Kartotéka** | krabice s kartami | Klienti a leady, poslední kontakt, další krok | 2 |
| 07 | **Sazebník** | cedule s cenami a blok nabídek | Ceník, stavba nabídky, odeslání, sledování stavu | 2 |
| 08 | **Monitor** | řada budíků | Weby nahoře, deploye, návštěvnost, leady z formuláře | 3 |
| 09 | **Mozek** | archiv se šanony | Rozhodnutí s důvodem, checklisty, prompty, hotové odpovědi | 3 |
| 10 | **Kronika** | linkovaná kniha | Automatický deník: co se dnes stalo, týdenní souhrn | 3 |
| 11 | **Nástroje** | nářadí | Kalkulačky, ARES, QR platba, převodníky | 3 |
| 12 | **Osobní** | děrovací karta | Osobní část: návyky, spánek, čtení, sport, osobní peníze | 4 |

Moduly se zapínají a vypínají přímo v hlavní nabídce, podržením značky;
v nastavení se přeobsazují jen sloty lišty. Vypnutý modul zmizí z hlavní
nabídky i z lišty, takže appka může začít jako čtyři obrazovky a růst.

## Jak se to ovládá

Dole je **lišta** a uprostřed ní **medailon s logem**. Lišta je vidět v celé
appce a nikdy se nemění, takže palec ví, kam sáhne, ještě než se podívá.

Rozvržení je symetrické, čtyři moduly a medailon uprostřed:

```
   Zakázky   Čas      [ logo ]      Kasa      Zápis
```

- **Medailon** je hlavní tlačítko. Kovový terč s vroubkovaným prstencem,
  zapuštěný do lůžka v liště a vystupující nad ni, uprostřed vyryté logo.
  Je to jediný prvek, který v celé appce nikdy nezmizí.
  - **Stisk**: hlavní nabídka. Vysune se přes displej, medailon nahoře a pod
    ním mřížka všech modulů, i těch, které nemám v liště.
  - **Podržení**: zápis. Diktafon běží, dokud držím, puštěním se uloží.
  - **Otočení**: skok mezi moduly bez otevírání nabídky, po zubech, s haptikou.
  - **Prstenec se pomalu otáčí, dokud běží stopky.** Poznám to koutkem oka
    z druhé strany stolu.
- **Čtyři sloty po stranách** jsou zkratky na nejpoužívanější moduly, výchozí
  jsou Zakázky, Čas, Kasa a Zápis. Dají se v nastavení přeobsadit, ale vždycky
  jsou čtyři, dva a dva. Symetrie je součástí designu, ne náhoda.
- **Aktivní modul** má pod ikonou drobnou tečku. Jediné, co se v liště mění.

Zbytek navigace je **hlavní nabídka**: dva sloupce modulů pod medailonem.
Každý modul je rytá ikona a pod ní popisek, žádná dlaždice a žádný rámeček,
jen vzduch mezi nimi. Ťuknutím se modul vysune přes celý displej, gestem dolů
zajede zpátky. Panel nabídku nemá, ten drží čísla a dnešek.

Logo na medailonu je stejná značka jako na dsak.tech. Je vertikálně
symetrická, takže na kruhový terč sedí bez úprav.

## Co je na tom nové

Většina těchhle funkcí existuje v deseti aplikacích zvlášť. Rozdíl je v tom, že
tohle je jedna appka pro jednoho člověka, takže si může dovolit věci, které
produkt pro veřejnost nemůže:

- žádné nastavení pro cizí případy, sazba je 1 200 Kč za hodinu a fáze zakázky
  jsou přesně ty moje
- žádná registrace, žádné účty, žádné role
- rozhraní může být výtvarně vyhraněné, protože se nemusí líbit trhu
- data můžou být tvrdě propojená, protože je vlastní jeden člověk

## Otevřené otázky

Na tyhle se potřebuji rozhodnout, než začne kód.

1. **Jádro:** má být appka primárně pracovní kokpit (zakázky, čas, peníze),
   nebo osobní panel na celý život (práce jen jako jeden modul)? Návrh počítá
   s prvním, osobní část je modul 12.
2. **Fakturace:** má Papayai umět vystavit fakturu, nebo jen připravit podklad
   a předat ho do nástroje, kde fakturuji dneska?
3. **Sync:** stačí jedno zařízení a záloha, nebo chci iPhone, iPad i Mac?
   To rozhoduje, jestli je potřeba placený Apple Developer účet hned.
4. **AI:** má appka roztřiďovat záznamy sama (přepis, návrh zakázky, návrh
   dalšího kroku), nebo má být v první verzi hloupá a rychlá?
5. **Napojení:** které tři systémy má Monitor číst jako první? Vercel,
   Plausible, GitHub, e-mail, kalendář?
6. **Zvuk:** mají mít ovládací prvky mechanické cvakání, nebo jen haptiku?
