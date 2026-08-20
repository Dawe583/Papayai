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

Pořadí je závazné, drží ho `FAZE` v `preview/data.js:93`.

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

## Slova, která se v appce nepřekládají, protože se nepíšou

Deska, dráha, čelo, bok, laťka, rytina, elevace, brána. Jsou to termíny
z dokumentace a z komentářů, člověk je v appce nikdy neuvidí. Kdyby se
někde na displeji objevily, je to vada k opravě, ne slovo k přeložení.

## Formáty

Potvrzeno Davidem 21. srpna: anglický formát, **měna zůstává Kč.**
Fakturuje se v korunách a CZK na faktuře pro českého klienta vypadá
jako cizí měna.

| Co | Dneska | Nově |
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

## Množné číslo

České množné číslo má tři tvary (1, 2 az 4, 5 a víc), anglické dva
(1 a ostatní). **Nepiš si vlastní pravidlo v modulu.** Sdílenou funkci
drží `preview/data.js` a moduly ji jen volají. Kdo si napíše vlastní,
vyrobí dvacáté první pravidlo pro jednu věc.

Nula se anglicky píše množným tvarem: `0 jobs`, ne `0 job`.

## Věta, která se nepřekládá, ale maže

Zadání ze 21. srpna: "ten text o kazdem branchi, commitu a pushi je
uplne zbytecne, chci to mit co nejvice smysluplne vsude a hlavne
jednoduche."

Věta, která opakuje to, co je vidět z čísla vedle ní, se nepřekládá.
Maže se. Přeložit zbytečnou větu znamená mít ji zbytečnou ve dvou
jazycích.
