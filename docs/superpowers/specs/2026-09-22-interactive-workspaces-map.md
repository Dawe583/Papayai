# Mapa schopností: interaktivní pracovní plochy

## Cíl

Papayai zůstane osobní pracovní nástroj se samostatnými obrazovkami. Každá plocha dostane stejný srozumitelný model práce: záznam otevřít, provést bezpečnou rychlou akci, zobrazit důvod priority a vrátit se do zdroje. Nevznikne druhý globální dashboard ani nový provozní datový model.

## Schválené moduly

| ID | Odpovědnost | Závisí na |
| --- | --- | --- |
| `interaction-foundation` | Společné kontrakty pro aktivní řádky, nástrojové lišty, detailní panely, klávesové zkratky, focus a reduced motion. | Nic |
| `proposals-cockpit` | Referenční obchodní dashboard s pipeline, prioritní frontou, detailním kontextem, follow-upy a grafy nad existujícími nabídkami. | `interaction-foundation` |
| `workflow-boards` | Jobs, Promises, Deadlines, Calendar, Capture a Board používají stejný shell a rychlé akce. | `interaction-foundation` |
| `insight-surfaces` | Overview, Cash, Runway, Scenarios, Radar a Report dostanou grafické čtení, filtry a cesty do zdrojového záznamu. | `interaction-foundation` |
| `relationship-surfaces` | Clients, Client plus, Outreach, Automation a SEO dostanou provázaný kontext, akční panely a další krok. | `interaction-foundation` |

## Sdílený kontrakt

1. Primární aktivace položky otevírá detail nebo současný výběr. Vedlejší akce jsou pojmenovaná tlačítka, ne skrytá gesta.
2. Akce mění data pouze současnou cestou `Etalon.data.zmen` nebo existujícím veřejným rozhraním modulu.
3. Drag and drop smí měnit jen již uložitelný vztah: vlastníka, datum nebo stav. Nevratné výsledky a odmítnutí s povinným důvodem pokračují přes potvrzovací dialog.
4. Klávesnice používá nativní prvky, smysluplné `aria-*` atributy, logické pořadí focusu a existující command paletu. Reduced motion vždy vede do stejného výsledného stavu.
5. Graf a vizualizace vždy ukazují aktuální data. Prázdný nebo neznámý stav nesmí dostat vyrobené číslo, trend ani doporučení.
6. Mobil a desktop mají shodnou informační hierarchii. Liší se pouze šířkou a tokem, ne jinou množinou ovládacích prvků.
7. Kůže Surface používá jen existující materiálové tokeny a stupně zem, plát, list, studna a klávesa. Plát v plátu je zakázaný.

## Pořadí dodávky

`interaction-foundation` -> `proposals-cockpit` -> souběžně `workflow-boards`, `insight-surfaces`, `relationship-surfaces` -> celoplošná integrace a brány.

Proposals je první, protože už má úplná data o stavu, ceně, tichu, follow-upu a výsledku. Každý další modul přebírá pouze ověřené kontrakty, ne kopii jeho obchodní logiky.

## Povinné brány

- `python3 preview/build.py`
- `node preview/check.js`
- `node preview/projdi.js`
- `node preview/stul.js`
- `node preview/shoda.js --prisne`
- `node preview/mezery.js`
- `node preview/kompozice.js`
- `node preview/pretek.js`
- živý browser průchod kritických akcí na 402 a 1440 bodech

## Hranice

- Vždy: existující datové kontrakty, bezpečné potvrzení, reálná data, přístupné ovládání a browser ověření.
- Zeptat se: nová databázová migrace, závislost, externí odeslání, automatické rozhodování nebo změna pravidel workflow.
- Nikdy: vymyšlený klient, cena, metrika nebo stav, ruční editace sestavených souborů, obcházení `D.zmen`, druhý paralelní systém boardů.
