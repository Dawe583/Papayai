# Pojmenování sekcí

Zadavatel: názvy sekcí mají být srozumitelné, klidně anglické, a "Kasa" je
špatně. Tenhle dokument je závazná mapa. Platí pro viditelné popisky, ne pro
vnitřní identifikátory.

## Zásada

**Mění se jen to, co je vidět.** Vnitřní jména pohledů (`data-go="kasa"`),
jména souborů (`09-kasa.html`), funkce v `data.js` a složka `lovec/` zůstávají,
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
| Výkaz | **Timesheet** | |
| Revize | **Audit** | David audity prodává, symetrie se hodí |
| Hledání | **Search** | |
| Nastavení | **Settings** | |
| nová sekce | **Radar** | nálezy Lovce zvenku, kruhový přístroj sedí k metafoře |
| nová sekce | **Outreach** | návrhy oslovení z nálezu nebo z klienta |
| nová sekce | **Scenarios** | co se stane, když. Runway odpovídá za dnešek, tohle za "kdyby" |
| Data a záloha | **Data** | v nabídce je krátký tvar, uvnitř zůstal celý nadpis |

Appka se dál jmenuje **Etalon**. Složka `lovec/` a jména skriptů v ní
zůstávají česky, jsou vnitřní.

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

Do slotu se nevejdou ani PROPOSALS (59,4), TIMESHEET (55,9) a DEADLINES
(55,4). Ve výchozí liště nejsou, do slotu se dostanou jen tak, že si je tam
člověk dá sám, a přesně to samé dělaly předtím KARTOTÉKA (58,3) a NASTAVENÍ
(54,2). Není to tedy nová vada, ale je to vada: až se bude lišta upravovat,
opraví se to tam, ne dalším zkracováním jmen.

## Co zůstalo česky

Anglicky je jméno sekce, ne jméno věci uvnitř ní. Řádek "Zakázka 023",
počty záznamů na obrazovce Data a záloha, seznam zakázek na kartě klienta
a přepínač Zakázka nebo Režie ve výkazu zůstávají české: počítají kusy
práce, nepojmenovávají sekci.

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

## Co se přejmenováním rozbilo a ví se o tom

Vypnuté moduly se v `db.nastaveni.vypnute` drží pod zobrazovaným jménem.
Kdo měl před přejmenováním vypnuté Sliby, najde po něm zapnuté Promises
a v poli mu zůstane mrtvý řetězec "Sliby". Data se tím neztratí a jednou
vypnutím se to spraví. Opravit to pořádně znamená klíčovat `vypnute` podle
`kam` a dopsat krok do MIGRACE, což patří k nejbližší změně verze dat,
ne k přejmenování displeje.
