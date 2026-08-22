# Slovník: čeština do angličtiny

Appka jde celá do angličtiny (`docs/20-upgrade.md`, rozhodnutí 5).
Komentáře v kódu a dokumenty v `docs/` zůstávají česky, řídí je
`CLAUDE.md`.

Tenhle soubor je závazný pro každého, kdo překládá texty v appce.
**Bez něj přeloží čtyři agenti totéž slovo čtyřmi způsoby** a v appce
budou vedle sebe stát job, order, contract i commission pro jednu věc.

Kdo narazí na slovo, které tady není, ho sem dopíše. Kdo najde v appce
překlad, který se sem nehodí, opraví appku, ne slovník.

## Dvě slova, která mají v češtině dva významy

Tohle jsou jediné dvě pasti, na kterých se dá překlad rozbít tiše.

| České slovo | Kdy | Anglicky |
| --- | --- | --- |
| nabídka | obchodní dokument pro klienta | proposal |
| nabídka | rozcestník obrazovek pod medailonem | menu |
| záloha | platba předem, první část ceny | deposit |
| záloha | kopie dat pro případ ztráty | backup |

## Fáze zakázky

Pořadí je závazné, drží ho `FAZE` v `preview/data.js`, oddíl FÁZE ZAKÁZKY.

| Česky | Anglicky |
| --- | --- |
| poptávka | inquiry |
| hovor | call |
| nabídka | proposal |
| záloha | deposit |
| stavba | build |
| předání | handover |
| doplaceno | paid |
| péče | care |

**`FAZE` je od 21. srpna anglicky přímo v `data.js`.** Modul, který
kreslí fázi, bere `D.FAZE[z.faze]` a dostane rovnou anglické slovo.
Vlastní převodní tabulku si nikdo nepíše: `z.faze` je pořadové číslo,
ne slovo, takže druhá tabulka by byla jen druhá pravda o téže věci.

## Stav v rozdělovníku

Klíč leží v datech a nepřekládá se, popisek z `nazvyStavu()` ano.

| Klíč | Česky | Anglicky |
| --- | --- | --- |
| hori | hoří | urgent |
| dela | dělá se | in progress |
| ceka | čeká | waiting |

## Peníze

| Česky | Anglicky |
| --- | --- |
| zůstatek | balance |
| odtok | burn |
| runway | runway |
| doplatek | final payment |
| platba | payment |
| faktura | invoice |
| podklad k faktuře | invoice draft |
| ceník | price list |
| náklad, výdaj | expense |
| příjem | income |
| sjednaná cena | agreed price |
| jistý | committed |
| vážený | weighted |
| vážená pipeline | weighted pipeline |
| limit DPH | VAT threshold |
| plátcovství DPH | VAT registration |
| paušál (pravidelná platba) | retainer |
| druh nálezu: ztráta / posun / riziko / příležitost | loss / delay / risk / opportunity |
| měna Kč | Kč, nepřekládá se |

## Práce

| Česky | Anglicky |
| --- | --- |
| zakázka | job |
| klient | client |
| slib | promise |
| termín | deadline |
| úkon | action |
| zápis | note |
| revize | review |
| scénář | scenario |
| audit | audit |
| nález | finding |
| rozdělovník | roster |
| report | report |
| tým | team |
| vzorek | sample |
| stopa klienta | trace |
| pobyt ve fázi | stay |
| nevyfakturovaná práce | uninvoiced work |
| odložení nálezu | snooze |

## GitHub

| Česky | Anglicky |
| --- | --- |
| příspěvek | contribution |
| větev | branch |
| sloučený PR | merged PR |
| řádků přidáno | lines added |
| řádků ubráno | lines removed |
| série | streak |
| aktivních dnů | active days |
| nejsilnější den | best day |
| snímek | snapshot |
| běh | run |

## Rám a součástky

| Česky | Anglicky |
| --- | --- |
| obrazovka | screen |
| modul | module |
| lišta | dock |
| medailon | medallion |
| plachta | sheet |
| zásuvka | drawer |
| hláška | toast |
| prázdný stav | empty state |
| nastavení | settings |
| přihlášení | sign in |
| odhlášení | sign out |
| heslo | password |
| účet | account |
| obnova dat | restore |
| práh | threshold |
| skin Den | Day |
| skin Noc | Night |
| první spuštění | first run |
| rejstřík | index |
| náhled, galerie | preview, gallery |
| součástka | component |
| knihovna součástek | component library |
| zámek, odemknout | lock, unlock |
| ťuknutí | tap |
| podržení | hold |
| tažení | drag |
| popisek | label |
| nahrávání | recording |
| připojení | connection |

## Jak se jmenují obrazovky

Jména vidí člověk v rejstříku náhledu a pod telefonem v galerii. Drží je
`OBRAZOVKY` a `PLACHTY` v `preview/build.py`. Modul, který na obrazovku
odkazuje větou, ať mluví stejně.

| Česky | Anglicky |
| --- | --- |
| První spuštění | First run |
| Hlavní nabídka | Main menu |
| Detail zakázky | Job detail |
| Nová zakázka | New job |
| Detail klienta | Client detail |
| Capture, nahrávání | Capture, recording |
| Připojení k GitHubu | GitHub connection |
| Přihlášení | Sign in |
| Data a záloha | Data and backup |
| Knihovna součástek | Component library |
| Cash, rok a předpověď | Cash, year and forecast |
| Podklad k faktuře | Invoice draft |

Home, Jobs, Runway, Cash, Inbox, Search, Clients, Proposals, Promises,
Deadlines, Radar, Outreach, Board, Report, Actions, GitHub, Settings
a Scenarios se nepřekládají, anglicky už byly.

## Rám je hotový, tohle jsou jeho slova

Přeložil je agent A3 v `preview/app.js` a `preview/build.py`. Kdo píše
o téže věci v modulu, ať to napíše stejně: přístroj, který o jedné věci
mluví na dvou místech dvakrát jinak, vypadá jako dva přístroje.

| Kde | Anglicky |
| --- | --- |
| obrazovka neexistuje | No such screen |
| obrazovka se nevykreslila | This screen failed to draw |
| síť je zpátky | Back online |
| síť spadla | No signal, your data is in the phone |
| skin pod systém | Skin follows the system |
| skin už je pod systémem | Skin already follows the system |
| skin ručně | Skin set by hand, hold to put it back |
| plachta, tlačítka | Save, Back |
| plachta, prázdný výběr | Nothing to choose from. |
| Capture, výzva | What should I remember |
| Capture, uloženo | Saved, 12 s |
| zámek | Tap the medallion, popisek pro odečítač Unlock |
| medailon v liště | Main menu, arrow up for actions |
| Record v patě boku | Record a note, hold |
| Skin v patě boku | Day, system / Night, manual |

Hlášky o skinu má podruhé Settings (`50-system.js`), protože se skin
přehazuje na dvou místech. První dvě musí znít slovo od slova stejně.
Třetí se liší koncem, a to je v pořádku: v liště se drží prst, v Settings
se ťuká na popisek, takže věta musí říct pokaždé jinou cestu zpátky.

## Věty, na které sahá rám

Na stole medailon není, takže rám v textu obrazovky vymění jméno gesta
(`STUL_SLOVA` v `preview/app.js`). Hledá slovo `medallion` a pak celou
větu, slovo od slova. Kdo ji ve fragmentu nebo v modulu napíše jinak,
tenhle přepis tiše vypne a na stole zůstane návod na knoflík, který tam
není.

| Ve fragmentu a v modulu se píše | Rám z toho na stole udělá |
| --- | --- |
| Hold the medallion in the dock | Hold Record in the list |
| Hold the medallion | Hold Record |

Popisek, pod kterým na Prvním spuštění visí tabulka gest, musí dál nést
slovo `medallion` (dneska `Medailon na liště`, tedy `Medallion in the
dock`). Rám podle něj tabulku najde a na stole ji schová.

## Klíče v datech, které se nepřekládají

Vypadají jako český text a nejsou to slova, jsou to klíče. Leží
v uživatelově databázi, takže by je překlad osiřel a appka by po něm
neuměla přečíst vlastní data.

| Klíč | Kde |
| --- | --- |
| `hlas`, `psaní` | zdroj zápisu (`novyZapis`) |
| `záloha`, `doplatek` | druh platby (`platby[].druh`) |
| `Web`, `Automatizace`, `Agent`, `Audit`, `Školení`, `Reklamy` | typ práce a klíče ceníku |
| `hori`, `dela`, `ceka` | stav v rozdělovníku |
| `skin-den`, `skin-noc` | nastavení skinu |
| `zakazky`, `kasa`, `vyhled`, ... | jména pohledů a cesty v odkazech |

Kde se takový klíč dostane na displej, patří k němu popisek, ne
přejmenování. Vzor je `nazvyStavu()` v `data.js`.

## Texty, které zůstávají česky záměrně

| Co | Proč |
| --- | --- |
| `ČTÚ`, `ČOI`, `NÚKIB` | vlastní jména českých úřadů, překlad by je zmát |
| texty prvního oslovení (`sablony.js`, `SLUZBA` v `data.js`) | odchozí zpráva klientovi je česky; na displej appky nejdou |
| položky ceníku v osivu (`db.cenik`) | obsahová data, žádný modul je dnes nekreslí a migrace 7 hledá přesný název |

## Kde čeština ještě je

Stav po vlně 0,5, aby se nehledalo dvakrát.

| Kde | Co s tím |
| --- | --- |
| `preview/moduly/*.js` | vlna 2, agenti C1 az C4 |
| `preview/screens/*.html` | vlna 2, agenti C1 az C4 |
| `preview/data.js`, tělo mimo formáty | soubor vlastní A3, C se do něj nepíše, posílá požadavek |
| komentáře v kódu a `docs/` | zůstávají česky, řídí `CLAUDE.md` |

Věty o nálezech, pravidlech Auditu, Radaru a reportu bydlí v `data.js`,
ne v modulu, který je kreslí. Kdo na takovou větu při překladu narazí,
nepřepisuje ji u sebe: napíše, která to je.

## Brány, které se chytají českého textu

Dvě brány neměří tvar, ale porovnávají řetězec, takže je překlad shodí
i tehdy, když je appka v pořádku. Ani jedna nepatří žádnému agentovi
z vlny 0,5, tak ať se u nich neopravuje appka místo brány.

| Brána | Co drží | Co se s tím musí udělat |
| --- | --- | --- |
| `preview/check.js`, `VYJIMKY` | přiznané výjimky klíčované jménem obrazovky | přejmenovat klíč podle `OBRAZOVKY` v `build.py` |
| `preview/projdi.js` | zkoušky porovnávají hlášky a čísla slovo od slova | přepsat očekávaný text, u čísel čárku místo tvrdé mezery |

## Slova, která se v appce nepřekládají, protože se nepíšou

Deska, dráha, čelo, bok, laťka, rytina, elevace, brána. Jsou to termíny
z dokumentace a z komentářů, člověk je v appce nikdy neuvidí. Kdyby se
někde na displeji objevily, je to vada k opravě, ne slovo k přeložení.

## Formáty

Potvrzeno Davidem 21. srpna: anglický formát, **měna zůstává Kč.**
Fakturuje se v korunách a CZK na faktuře pro českého klienta vypadá
jako cizí měna.

| Co | Česky | Anglicky |
| --- | --- | --- |
| Datum dlouhé | 15. srpna | August 15 |
| Datum krátké | 15. 8. | Aug 15 |
| Měsíc na osu grafu | srp | Aug |
| Měsíc plný | Srpen | August |
| Den v týdnu | Pondělí | Monday |
| Den zkratka | Po | Mon |
| Číslo | 43 773 | 43,773 |
| Částka | 43 773 Kč | 43,773 Kč |
| Dnes, včera | dnes, včera | today, yesterday |
| Relativní čas | před 3 dny | 3 days ago |
| Za jak dlouho | za 3 dny | in 3 days |

Vrstva je hotová a leží v `preview/data.js`, oddíl FORMÁTY. Modul nemá
důvod skládat datum ani číslo sám, jenom volá:

| Volání | Vrátí |
| --- | --- |
| `D.cislo(43773)` | `43,773` |
| `D.datum('2026-08-15')` | `August 15` |
| `D.datumKratce('2026-08-15')` | `Aug 15` |
| `D.MESICE[7]`, `D.MESICE_1[7]` | `August` |
| `D.MESICE_3[7]` | `Aug` |
| `D.DNY[1]`, `D.DNY_2[1]` | `Monday`, `Mon` |
| `D.dnu(1)`, `D.dnu(3)` | `1 day`, `3 days` |
| `D.predDny(0)`, `(1)`, `(3)` | `today`, `yesterday`, `3 days ago` |
| `D.zbyva(den)` | `today`, `tomorrow`, `in 3 days`, `3 days ago` |
| `D.pred(cas)` | `20 min ago`, `3 h ago`, `5 days ago` |

**Datum se neskládá ručně.** Česky se psalo číslo a pak měsíc, anglicky
je to obráceně, takže `D.MESICE[m] + ' ' + den` vypadá správně a není:
z `getDate() + '. ' + D.MESICE[m]` vyjde `15. August`. Kdo potřebuje
datum, volá `D.datum()` nebo `D.datumKratce()`.

**Měsíc se nepřevádí na malá písmena.** Anglicky se měsíc píše velkým
vždycky, takže `.toLowerCase()` nad `D.MESICE_1[...]` je vada.

Částka se pořád skládá jako `cislo(n) + ' Kč'`. Anglicky je tvar čísla,
ne peníze samotné.

## Množné číslo

České množné číslo má tři tvary (1, 2 az 4, 5 a víc), anglické dva
(1 a ostatní). **Nepiš si vlastní pravidlo v modulu.** Sdílenou funkci
drží `preview/data.js` a moduly ji jen volají. Kdo si napíše vlastní,
vyrobí dvacáté první pravidlo pro jednu věc.

Nula se anglicky píše množným tvarem: `0 jobs`, ne `0 job`.

Jmenuje se `kusy` a volá se přes `D`, tedy přes tu proměnnou, kterou už
každý modul má na prvních řádcích (`var D = window.Etalon.data;`).
Žádné `window.Etalon.D` neexistuje, `D` je jméno v modulu.

```
D.kusy(3, 'job')              // 3 jobs
D.kusy(1, 'job')              // 1 job
D.kusy(0, 'job')              // 0 jobs
D.kusy(4, 'person', 'people') // 4 people
D.kusy(1, 'person', 'people') // 1 person
```

Druhý tvar se píše jen tam, kde nestačí přidat `s`.

Vlastní `kusy(n, jedna, dve, pet)` v modulu se maže celý i s voláními.
Čtyři argumenty jsou české pravidlo a anglicky nemá třetí tvar co dělat.

## Věta, která se nepřekládá, ale maže

Zadání ze 21. srpna: "ten text o kazdem branchi, commitu a pushi je
uplne zbytecne, chci to mit co nejvice smysluplne vsude a hlavne
jednoduche."

Věta, která opakuje to, co je vidět z čísla vedle ní, se nepřekládá.
Maže se. Přeložit zbytečnou větu znamená mít ji zbytečnou ve dvou
jazycích.
