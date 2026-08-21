# Souběh agentů: jak se v tomhle repozitáři dělí práce

Plán upgradu (`docs/20-upgrade.md`) rozepsal práci na třináct agentů ve
čtyřech vlnách a ten souběh se osvědčil i rozbil. Tenhle soubor drží,
co z toho zbylo jako pravidlo, aby se příště nezačínalo od nuly.

## Dvě role, dvě definice

V `.claude/agents/` leží dvě definice a jsou to jediné dvě, které tenhle
repozitář potřebuje:

| role | soubor | co dělá | edituje |
| --- | --- | --- | --- |
| **obrazovka** | `obrazovka.md` | opraví jednu obrazovku, dokud na ní nesedí brána | ano, jen své soubory |
| **revizor** | `revizor.md` | zjistí, co v repozitáři doopravdy je proti tomu, co plán slibuje | ne |

Víc rolí není potřeba. Práce v Papayai je buď "sežeň pravdu", nebo
"srovnej jednu obrazovku", a obojí má vlastní kázeň.

**Definice se načítá při startu session.** Nová definice v běžící session
nefunguje: agent se pustí, ale hlásí, že takový typ neexistuje. Do té doby
se role vloží přímo do zadání. Není to obcházení, je to totéž zadání jen
napsané dvakrát.

## Výhradní vlastnictví souboru

Do jednoho souboru smí v jedné vlně psát právě jeden agent. Ne proto, že
by se git nepopral se dvěma změnami, ale proto, že se dva agenti nepoperou
s jedním komentářem: každý ho přepíše svým důvodem a zbude soubor, který
tvrdí dvě věci naráz.

Agent, který potřebuje změnu v cizím souboru, ji NEUDĚLÁ. Napíše ji do
hlášení jako žádost a vlastník ji provede.

Sdílené moduly jsou past a musí se říct nahlas. `moduly/70-terminy.js`
kreslí Deadlines i Radar, `moduly/50-system.js` kreslí Settings i Data
a zálohu. Kdo takový modul vlastní, měří po každé změně OBĚ obrazovky,
ne jenom tu svou.

## Zámek na sestavení

`python3 preview/build.py` přepisuje `/index.html` (2,4 MB) a brány ten
soubor čtou. Dva agenti bez domluvy si přečtou rozepsaný soubor a dostanou
nález, který v kódu není. Sestavení i brána proto jde pod zámek:

```
flock /tmp/papayai.lock sh -c 'cd /home/user/dsakapp && python3 preview/build.py && node preview/shoda.js vyhled --prisne'
```

Zámek drží celou dvojici, ne jen sestavení. Kdyby držel jen sestavení,
brána by četla soubor, který mezitím přepsal někdo jiný.

## Které brány pouští kdo

Brány jsou pomalé (check.js kolem tří minut, stul.js kolem tří a půl)
a pouštět je z pěti míst naráz je ztráta času i paměti.

- **Agent** pouští jen tu nejužší bránu, která na jeho otázku odpovídá.
  Na jednu obrazovku to je `shoda.js <obrazovka>`, kolem dvaceti vteřin.
- **Ten, kdo integruje**, pouští celou sadu, jednou, na konci.

Revizor nepouští žádnou: odpověď na "je tohle v repozitáři" leží v kódu,
ne v prohlížeči, a `grep -c` je o tři řády rychlejší.

## Měřicí skript se jmenuje s podtržítkem

Když se agent potřebuje zeptat prohlížeče na něco, na co žádná brána
neodpovídá, napíše si vlastní skript. Ten musí ležet v `preview/`, jinak
mu nesedí relativní `require` na `elevace.js`, a Playwright si musí vzít
plnou cestou z `/opt/node22/lib/node_modules/playwright`, protože
`node_modules` v repozitáři nejsou.

Takový skript se jmenuje **`preview/_neco.js` nebo
`preview/mereni-neco.js`** a `.gitignore` ho na oba vzory vyhazuje. Není
to úklid, je to tvrzení: takhle pojmenovaný skript je pomůcka JEDNOHO
doptání a nikdo se na něj nesmí spolehnout podruhé. Měření, na které se
spolehnout DÁ, se jmenuje jinak, umí vrátit návratový kód a v repozitáři
je (`check.js`, `projdi.js`, `stul.js`, `shoda.js`).

Vzory jsou dva schválně. Konvence napřed zněla jen na podtržítko a dva
agenti nezávisle na sobě pojmenovali svou měrku `mereni-neco.js`. Když
si dva lidé vyberou totéž jiné jméno, je vedle konvence, ne oni.

Agent po sobě skript maže sám. Ignorované jméno je pojistka pro případ,
že ho něco přeruší dřív, ne povolení nechávat po sobě nepořádek.

## Co agent nedělá

**Necommituje.** Commit patří integraci, protože teprve tam se ví, jestli
změna prošla celou sadou bran. Agent, který si commitne vlastní práci,
zapíše do historie stav, který nikdo neověřil.

**Neopravuje násilím.** Když se ukáže, že se nález srovnat nedá bez ztráty
informace, správná odpověď je přiznaná výjimka s povinným zdůvodněním
(vzor drží `VYJIMKY` v `preview/check.js`), ne zkroucená obrazovka.
Poctivě přiznaný nález se dá přečíst a přehodnotit, zkroucená obrazovka
se dá jen najít o půl roku později.

**Nevydává domněnku za měření.** Věta "vejde se to" je bezcenná, věta
"na iPhonu SE přetéká o 87 bodů, na 14 a Air nula" se dá ověřit. Co se
neměřilo, se musí označit za neměřené.

## Co se tímhle souběhem naučilo

Souběh dvanácti agentů z 20. srpna nechal po sobě větev, na které
nesouhlasilo sestavení se zdroji a devět z osmatřiceti úkonů brány
selhávalo. Osm z těch devíti selhání nebyla vada appky, byla to
zastaralá zkouška: appka přešla do angličtiny a zkoušky zůstaly na
českých větách.

Z toho plyne pravidlo, které stojí za všechna ostatní: **kdo mění, co
appka říká, mění i to, co brána čeká.** Falešný nález, který vypadá jako
práce k udělání, stojí víc času než vada, kterou brána nechytí, protože
se na něj chytí každý další agent znovu.

## Nejdřív diagnóza, teprve pak dávka agentů

`shoda.js` hlásila 64 rozdílů počtu na jedenácti obrazovkách. Nabízelo
se pustit na to jedenáct agentů, po jednom na obrazovku. Místo toho šli
napřed dva, na Runway a na Deadlines, s jediným zadáním: zjistit, čím to
je.

Bylo to jednou příčinou pro všech jedenáct, a nebyla v obrazovkách. Brána
měřila viditelnost chůzí po předcích, která se u rolovací plochy
nezastavila a došla až na `.screen` a `body`; ty mají `overflow: hidden`,
takže brána škrtala všechno pod ohybem. Jedna oprava na jednom místě
srovnala všech 27 obrazovek na nulu.

Devět agentů, kteří by mezitím kroutili devět obrazovek, aby se čísla
potkala, by napáchalo přesně tu škodu, před kterou varuje oddíl "Co agent
nedělá": devět zkroucených obrazovek kvůli vadnému měřidlu. **Souběh se
vyplatí na práci, ne na hledání příčiny.** Dokud se neví, jestli je
příčina jedna nebo devět, jde napřed jeden agent nebo dva.

## Brána, která si sama odporuje

Tahle vada v `shoda.js` ležela pod hlavičkou, která doslova říkala:
"Ořezání proti rolovacímu předkovi se ZÁMĚRNĚ nepočítá." Záměr byl
zapsaný správně a kód pod ním dělal opak. Nikdo to nechytil, protože
hlavičku i kód četli lidé, kteří jednomu z nich věřili.

Když brána hlásí nález, který se opravit nedá bez zkroucení obrazovky,
je to podezření na vadu brány, ne pokyn kroutit. **Přečti hlavičku
a zkontroluj, jestli ji kód pod ní plní.** V tomhle repozitáři hlavičky
drží naměřená čísla a důvody, takže rozpor mezi hlavičkou a kódem je
měřitelný rozdíl, ne dojem.

Ověřuje se to kopií brány, ne úpravou té ostré: agent si udělal
`preview/_shoda_zkouska.js` s opravenou chůzí, změřil, že Runway padne
na nulu, a teprve pak oprava šla do `shoda.js`.

## Strop v bodech si pamatuje, odkud byl počítaný

Ohyb schovával jednu skutečnou vadu, která tím vyplavala, a stojí za
zapsání jako vzor. Cesty ven v Nastavení měly dráhu mřížky zastropovanou
na 177 bodů, což byla půlka obsahové šířky PLOCHY na telefonu. Bylo to
správně spočítané a doložené komentářem. Pak vlna 2 ten blok přesunula
do BOKu, a BOK je užší než plocha telefonu a mezi stolními šířkami se
sám mění, od 298,3 do 370 bodů.

**Číslo zůstalo, jeho odvození přestalo platit.** Když se strop píše
v bodech, patří do komentáře nejen výsledek, ale i z čeho se počítal,
protože jinak nikdo nepozná, že přesun bloku to číslo zneplatnil.
