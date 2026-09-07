# Strategie skrtici migrace, 7. zari 2026

Vychazi z `docs/rebuild/decisions.md` (D1 az D9) a z `docs/rebuild/mapa-obrazovek.md`. Cil: React, TypeScript a Vite bez velkeho tresku. Vanilla zustava funkcni a zelena, dokud nova vrstva neprojde branami.

## Princip v jedne vete

Design system nejdriv, pak novy shell, pak plochy jedna po druhe. Stara plocha zustava dosazitelna, dokud neni nova overena. Maze se az ekvivalentni Liquid Glass pokryti se zelenymi branami.

## Poradi vln

| Vlna | Obsah | Hotovo kdy | Dosazitelne behem prechodu |
|---|---|---|---|
| V0 | Priprava: mapa schvalena, Etalon kontrakt zamrazen | mapa a redirect tabulka schvaleny | vsech 40 obrazovek a 3 plochy beze zmeny |
| V1 | Design system a tokeny: svetlo a tma v Liquid Glass, 44px, focus, klavesnice, reduced motion | tokeny a zakladni soucastky prochazi branami | vanilla vzhled beze zmeny, zadna vizualni regrese |
| V2 | Novy shell: navigace, dock, medailon, gesta, klavesy, rejstrik, frame uvod, prihlaseni, soukromi | shell nese stare obrazovky bez zmeny obsahu | #prehled, #nabidka, #ukony, #hledani, #uvod, #prihlaseni, #soukromi puvodni |
| V3 | Settings/Connections: nastaveni, data a pripojeni jako zasuvky | zasuvky umi vse co dnes | #nastaveni, #data, #pripojeni, #prihlaseni puvodni do prepnuti |
| V4 | Inbox/Capture: zapis, hromadka, hledani | tri hash cile overeny | stare tri dosazitelne, #zapis vcetne gesta |
| V5 | Work: zakazky, zakazka, nova, board a ukony presah | hash zakazek a detailu overeny | #zakazky, #zakazka, #nova, #board, #ukony puvodni |
| V6 | CRM: klienti, klient-plus, sliby, nabidky, pipeline | duplicita detailu vyresena aliasem | #klienti, #klient, #klient-plus, #sliby, #nabidky, #pipeline puvodni |
| V7 | Calendar/Schedule: kalendar a terminy | kalendar vcetne exportu overen | #kalendar a #terminy puvodni |
| V8 | Insights: kasa vcetne ploch rok a faktura, vyhled vcetne scenarios, cashflow | ciselne rady a grafy overeny | #kasa, #vyhled, #cashflow a 3 plochy puvodni |
| V9 | Command Center: prehled a ridic | domov a alerty overeny | #prehled a #ridic puvodni |
| V10 | Growth/SEO: radar, outreach, automation a 4 dilci | read-only kontrakt overen | vsech 6 hash puvodnich |
| V11 | Team: github a report | mrizka a exporty overeny | #github a #report puvodni |
| V12 | Uklid: knihovna ven, aliasy pryc, duplicity pryc | jen po schvaleni kazdeho ruseni | viz pravidla mazani nize |

Poradi V4 az V11 je navrh: frame nejdriv, pak denne pouzivane, pak penize, pak rust a tym. Zmena poradi je mozna, ale vzdy po jedne plose. KE SCHVALENI.

Provoz a dokumenty (47, 48) jdou do vlny podle rozhodnuti o jejich cile. Do te doby zustavaji ve vanilla a mimo novou IA. KE SCHVALENI.

## Co zustava dosazitelne behem prechodu

- Cela vanilla appka: `preview/build.py` sklada `index.html` i `nahled/index.html` dal. Zadny krok je nerozbije.
- Kazda stara plocha: dosazitelna na puvodnim hashi, dokud nova neprojde branami. Prepnuti je az po overeni.
- Generator a brany: `build.py`, `check.js`, `projdi.js`, `stul.js`, `shoda.js`, `pretek.js`, `nasucho` skripty a `fikce.py` musi byt zelene po kazdem kroku.
- Data: provozni data jen v Supabase. Bez site prazdna schranka, zadny navrat lokalni kopie. `localStorage` jen vzhled, session, token a cetnost.

## Kdy se maze stary kod

- Az kdyz ekvivalentni Liquid Glass pokryti existuje a brany jsou zelene (D1).
- Zadna obrazovka se nerusi naslepo (D7). Kazde ruseni ma radek v mape a schvaleni predem.
- Alias hashe zustava minimalne jeden milnik po prepnuti, pak se maze zvlast a se schvalenim.
- Knihovna se maze az po nahrazeni design systemem mimo appku.
- Mrtve nazvy a duplicitni vypocty (audit kap. 8) se mazou az po slouceni, ne behem nej.

## Deep linky a plochy

- Hash kontrakt zustava: `#jmeno` a `#jmeno:id`. Nova vrstva ho prejima beze zmeny.
- Slouceni znamena alias, ne tiche zruseni. Priklad smeru: `#klient` na `#klient-plus`, `#terminy` na `#kalendar`, `#outreach` na `#radar`, `#board` na `#zakazky`, `#nova` na rezim vytvoreni, `#data` na nastaveni, `#ridic` na `#prehled`.
- Kazdy alias schvaluje David pred zavedenim a termin jeho smazani zvlast.
- Plochy zustavaji plochami: `kasa-rok`, `faktura`, `scenarios` pres `Etalon.plochy`. Volani `jdi('faktura')` a `data-go="scenarios"` funguje i v nove vrstve.
- Neznamy hash pada na `prehled`. To se nemeni.

## Data a migrace

- Migrace jen dopredne, zadny DROP bez zalohy (D4).
- Kazda zmena skladu jde ruku v ruce s `preview/sklad.js` a prevodnimi mapami. Nove pole bez zaznamu v mape tise spadne do jsonb. Proto zadna migrace bez soucasne upravy skladu.
- Zname pasti z auditu: stav a zdroj jako volny text, stitky jen v jsonb bez sloupce a indexu, aktivity bez FK a mimo sync kolekce, follow-up bez stavoveho stroje, `kdo` jako text bez FK, chybejici provenance a audit, chybejici importni ledger, case-fold pasti, mapovaci mezery u plateb a nakladu.
- Poradi datovych kroku (kazdy zvlast, se zalohou a souhlasem): ciselnik stavu, tagy jako sloupec s indexem, stavovy stroj follow-upu, provenance a audit, importni ledger. Zadny z nich nepatri do vizualni vlny.
- Ciselne rady zustavaji pres server. Offline fakturace se nezavadi.

## Schvalovaci hranice

Stop pred kazdym krokem, vzdy ukazat presny rozsah a ocekavane pocty.

| Oblast | Stop pred | Zdroj |
|---|---|---|
| Smer designu a zmena Surface | vizualni vlna | D1, D8 |
| React zavislost a bundler | pridanim zavislosti | D2, D9 |
| Jakakoli DB migrace | spustenim migrace | D4 |
| Zmena RLS a oprava povoleni | nasazenim politiky | D4, audit kap. 9 |
| Klice a sekvence | spustenim | D4, audit kap. 9 |
| Jakykoli import cizich dat | importem | D4, D5 |
| Mazani obrazovky nebo aliasu | smazanim | D7 |
| Mazani stareho kodu | smazanim | D1, D7 |
| Smazani uctu | spustenim `smaz_ucet` | audit kap. 4 |
| Multi-user RLS a role | navrhem | D6 |
| Serverove odesilani mailu | zavedenim | D6 |
| Zapnuti rozvrhu sberu | zapnutim | audit kap. 9 |
| Verejna registrace | otevrenim | audit kap. 9 |
| Vetev a milnik na main | prechodem vetve | D3 |

Synx zustava blokovany na zdroji: bez citelneho zdroje zadne mapovani a zadny import. Hranice plati dal: pouze lead zaznamy, nikdy projekty, objednavky, faktury, ukoly, samostatne kontakty, organizace, analytika, automatizace a chat. K odblokovani staci read pristup k repu, nebo schema a 2 az 3 anonymizovane vzorky. Do te doby se tato faze neplanuje.

## Brany po kazdem kroku

- Stavajici brany musi byt zelene: `build.py`, `check.js`, `projdi.js`, `stul.js`, `shoda.js`, `pretek.js`, `nasucho` skripty, `fikce.py`.
- S novou vrstvou pribudou typecheck, lint a format (D9). Limity se jen zprisnuji.
- Pohyb respektuje `prefers-reduced-motion`, cil 44px, focus a klavesnice zustavaji v branach (D8).
