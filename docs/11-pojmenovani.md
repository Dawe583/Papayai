# Pojmenování appky a sekcí

Zadavatel: názvy sekcí mají být srozumitelné, klidně anglické, a "Kasa" je
špatně. Appka se jmenuje **Papayai**. Tenhle dokument je závazná mapa. Platí
pro viditelné popisky, ne pro vnitřní identifikátory.

## Zásada

**Mění se jen to, co je vidět.** Vnitřní jména pohledů (`data-go="kasa"`),
jména souborů (`09-kasa.html`), funkce v `data.js` a složka `hunter/` zůstávají,
jak jsou. Přejmenovat displej je bezpečné, přejmenovat identifikátory znamená
riskovat rozbití odkazů a historie bez užitku pro uživatele.

Texty vět zůstávají české. Anglický je jen název sekce, což je v českých
technických nástrojích běžná kombinace. Název sekce se píše stejně v liště,
v nabídce, v mikropopisku obrazovky i v galerii.

## Mapa

| Dnes | Nově | Proč |
| --- | --- | --- |
| Panel | **Panel** | funguje v obou jazycích, je to deska přístroje |
| Zakázky | **Jobs** | Projects se do slotu v liště nevešel, viz níž |
| Výhled | **Runway** | hlavní číslo obrazovky je runway, tak ať se tak jmenuje |
| Kasa | **Cash** | krátké, přesné, žádná pokladna z večerky |
| Zápis | **Capture** | gesto rychlého sběru, přesnější než zápis |
| Nezařazené | **Inbox** | zavedený pojem přesně pro tuhle hromádku |
| Klienti | **Clients** | |
| Nabídky | **Proposals** | nabídka ve smyslu dokumentu s cenou |
| Sliby | **Promises** | drží osobitost, v angličtině je to stejně doslovné |
| Termíny | **Deadlines** | regulatorní termíny s datem |
| Revize | **Audit** | David audity prodává, symetrie se hodí |
| Hledání | **Search** | |
| Nastavení | **Settings** | |
| nová sekce | **Radar** | nálezy Lovce zvenku, kruhový přístroj sedí k metafoře |
| nová sekce | **Outreach** | návrhy oslovení z nálezu nebo z klienta |
| nová sekce | **Scenarios** | co se stane, když. Runway odpovídá za dnešek, tohle za "kdyby" |
| Data a záloha | **Data** | v nabídce je krátký tvar, uvnitř zůstal celý nadpis |

V mapě stával i řádek Výkaz na **Timesheet**. Obrazovka zanikla se
škrtem hodin (`16-backlog.md`, bod 3), takže jméno není co překládat.
Kdyby se sem někdy vracelo, ať se vrátí i s měřením: do slotu v liště se
TIMESHEET nevešel.

Appka se jmenuje **Papayai**. Složka `hunter/` a jména skriptů v ní
zůstávají česky, jsou vnitřní.

## Proč se jméno appky mění jen na displeji

Appka se dřív jmenovala Etalon a od té doby je to slovo na dvou různých
místech, která spolu nesouvisí. Na displeji je to jméno, které čte člověk.
V kódu je to identifikátor, tedy řetězec, podle kterého se něco najde.
**Přejmenovala se jen ta první skupina.** Tenhle oddíl je tu proto, aby to
za rok nikdo "nedodělal".

### Co se přejmenovalo

| Kde | Jak se to změnilo |
| --- | --- |
| `<title>` obou výstupů | Papayai |
| jméno na ploše telefonu (`apple-mobile-web-app-title`) | Papayai |
| manifest PWA, `name` a `short_name` | Papayai |
| načítací obrazovka, rytý nápis pod medailonem | Papayai |
| první spuštění, nadpis pod značkou | Papayai |
| řádek "Zálohu Papayai" na obrazovce Data | Papayai |
| hlavička galerie `/nahled` | Papayai |
| docs a README | Papayai |

Appka se takhle jmenuje podruhé. Nejdřív byla Etalon, 14. srpna z ní byl
QuantX, 20. srpna Papayai. Pokaždé se měnila jen ta první skupina, tedy
jméno pro člověka, a pokaždé z jednoho místa. Kdyby se někdy měnilo
potřetí, ať se to dělá zase tak: identifikátory zůstávají.

Jedno místo, odkud se to bere: konstanta `JMENO` v `preview/build.py`.
Za běhu je totéž ve `window.Etalon.jmeno`, které `build.py` nastaví dřív,
než se načte `data.js` a moduly. Kdo píše text pro člověka, ať sáhne tam,
ne aby si jméno psal do řetězce znovu.

### Kde jméno QuantX v repozitáři pořád stojí

Tři místa, a všechna schválně. Kdo je bude "dodělávat", ať si přečte
tenhle odstavec dřív.

| Kde | Proč |
| --- | --- |
| `supabase/migrations/0001` az `0003` | Skripty běží na produkci. Přepsaný spuštěný skript je horší než zastaralý komentář, viz hlavičku migrace 0004. |
| `docs/16-backlog.md`, nadpis položky 1 | Záznam o hotovém úkolu ze 14. srpna, tedy historie. |
| Routine v účtu, mimo repozitář | Spouštěč se ruší celý, viz `16-backlog.md`. Dokud ho někdo nesmaže v claude.ai, nese staré jméno; z repozitáře na něj nedosáhne nikdo. |

### Co zůstalo a proč přesně

| Identifikátor | Kde | Co se stane, když se přejmenuje |
| --- | --- | --- |
| `etalon-data` | `var KLIC` v `preview/data.js` | Záloha na localStorage se hledá pod novým klíčem, starý zůstane ležet. Appka se otevře prázdná. |
| `etalon` | `var DB_JMENO` v `preview/data.js` | Hlavní úložiště. `indexedDB.open()` na neznámé jméno **nespadne**, tiše založí prázdnou databázi. Appka se otevře prázdná. |
| `window.Etalon` | všechny soubory | Jmenná oblast. Rozpadne se, jakmile se jeden soubor přejmenuje a druhý ne. |
| `preview/etalon.css` | design systém | Jméno souboru. Odkazy v `build.py`, `dev.js`, `check.js` a `icons.js`. |
| `etalon-v3` | `const KES` v `sw.js` | Jméno keše. Přejmenování jen zahodí uloženou keš, škoda je malá, ale užitek žádný. |
| `EtalonUI` | `ios/` | Jméno Swift Package. Mění se až s prvním překladem, ne dřív. |

Dvě věci, které z tabulky plynou a které nejsou samozřejmé.

**Za prvé, prázdná appka je tady nejhorší možná vada, ne ta nejmírnější.**
Prázdný stav je hlavní stav, takže appka po přejmenování klíče vypadá úplně
správně: otevře se čistá, nabídne první spuštění, nic nehlásí. Chyba se
neprojeví jako chyba. Projeví se jako ztracená data u člověka, který je
tam měl, a ten si toho všimne dřív než kdokoli, kdo appku staví.

**Za druhé, `DB_JMENO` je horší past než `KLIC`.** Backlog v `16-backlog.md`
varoval jen před klíčem `etalon-data`, což je ale jen záchrana pro případ,
že IndexedDB není. Skutečné úložiště je databáze `etalon`. Kdyby se někdo
řídil jen backlogem, přejmenoval by to nebezpečnější z obou jmen.

Kdyby se identifikátory jednou opravdu měnit měly, není to práce na
přepsání řetězce. Je to migrace: přečíst staré jméno, zapsat pod nové,
staré uklidit až potom, a to celé jedním krokem v `MIGRACE` v `data.js`,
společně se zvednutím `VERZE`. Do té doby platí, že slovo Etalon v kódu
je úmysl, ne opomenutí.

## Proč Jobs a ne Projects

Změřeno na obrazovce s lištou, tedy na panelu 302 bodů, což je šířka, se
kterou pracuje `dev.js` i galerie. Slot v liště je 45 bodů široký a popisek
je verzálkami s prostrkáním 0,14 em:

| Popisek | Šířka textu | Mezera k sousedovi |
| --- | --- | --- |
| ZAKÁZKY | 44,3 | 3,5 |
| PROJECTS | 51,6 | **minus 1,4** |
| JOBS | 25,4 | 11,3 |

PROJECTS vylezl ze slotu o 1,6 bodu a na snímku se slil se sousedním
RUNWAY do jednoho slova, tedy "PROJECTSRUNWAY". Náhradní jméno ze zadání
je proto Jobs a platí. Runway, Cash a Capture, tedy zbytek výchozí čtveřice,
se vejdou s rezervou.

Jméno sekce se tím neztratilo: Jobs je krátké, českému uchu srozumitelné
a v liště čitelné. Kdyby se lišta jednou nechala dýchat, tedy kdyby slot
dostal víc místa nebo popisek menší prostrkání, dá se Projects vrátit.
Do té doby ho sem nikdo nepiš zpátky bez nového měření.

Do slotu se nevejdou ani PROPOSALS (59,4) a DEADLINES (55,4), a nevešel
se ani TIMESHEET (55,9), než obrazovka zanikla. Ve výchozí liště nejsou,
do slotu se dostanou jen tak, že si je tam člověk dá sám, a přesně to samé
dělaly předtím KARTOTÉKA (58,3) a NASTAVENÍ (54,2). Není to tedy nová vada, ale je to vada: až se bude lišta upravovat,
opraví se to tam, ne dalším zkracováním jmen.

## Co zůstalo česky

Anglicky je jméno sekce, ne jméno věci uvnitř ní. Řádek "Zakázka 023",
počty na obrazovce Data a záloha a seznam zakázek na kartě klienta
zůstávají české: počítají kusy práce, nepojmenovávají sekci. Patřil sem
i přepínač Zakázka nebo Režie ve výkazu, ten odešel s hodinami.

Skupina Rozhodnutí v Search zůstává česky, protože vlastní sekci nemá.

## Kontroly při přejmenování

1. Popisky v liště (`.slot .nm`) se nesmí zalomit ani přetéct. Nad zhruba
   46 bodů šířky se dva sousední popisky dotknou, viz měření výš. Ověřuje
   se přes `dev.js` a očima na snímku, ne odhadem podle počtu znaků.
2. Název sekce se skloňuje jen tam, kde to čeština unese ("v Inboxu"), jinak
   přeformulovat větu, ne komolit slovo.
3. Galerie (`build.py`, `POPISKY` a `SEKCE`) používá stejná jména.
4. Dokumentace používá nové názvy, u první zmínky s českým vysvětlením.
5. `check.js` drží přiznané výjimky pod jménem obrazovky z `POPISKY`,
   takže se s ním musí přejmenovat, jinak výjimka tiše přestane platit.
6. Jméno appky se po přejmenování počítá ve složeném výstupu, ne ve
   zdrojích. Zbylé výskyty se roztřídí na identifikátory (`etalon.css`,
   `window.Etalon`, `etalon-data`, `EtalonUI`) a na ostatní, a ty ostatní
   musí být nula, nebo sepsané i s tím, proč tam ještě jsou. Titulek
   v prohlížeči se kontroluje po přepnutí obrazovky, ne po načtení:
   `app.js` ho přepisuje a `<title>` ze sestavení vydrží jen do prvního
   vykreslení.

## Co se přejmenováním rozbilo a ví se o tom

Vypnuté moduly se v `db.nastaveni.vypnute` drží pod zobrazovaným jménem.
Kdo měl před přejmenováním vypnuté Sliby, najde po něm zapnuté Promises
a v poli mu zůstane mrtvý řetězec "Sliby". Data se tím neztratí a jednou
vypnutím se to spraví. Opravit to pořádně znamená klíčovat `vypnute` podle
`kam` a dopsat krok do MIGRACE, což patří k nejbližší změně verze dat,
ne k přejmenování displeje.
