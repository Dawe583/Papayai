# Rozdělovník, reporty, GitHub a všechno na jedno ťuknutí

Tenhle dokument byl návrh. Teď popisuje, co v appce **je**. Zadání znělo:
tabulka, kdo co má dělat, reporty co kdo udělal na projektu, napojení na
GitHub, ať každý vidí, na čem se dělá, a všechny funkce na jedno kliknutí.
Všechny čtyři věci stojí, a poslední oddíl poctivě říká, co z nich zatím
nejde ovládat z appky.

Navazuje na `14-tym.md`, který určil, že tým jsou tři profily v jednom
přístroji a žádný server. Nic z toho se nezměnilo. Odpovídá se tu na
otázku, kterou to rozhodnutí nechalo otevřenou: **jak uvidí Max, David
a Oliver jeden na druhého, když každý má svoji databázi.**

## Klíčová myšlenka: GitHub už tím serverem je

Sdílená viditelnost potřebuje sdílené místo. Postavit ho znamená backend,
databázi, přihlašování a měsíční náklad, a hlavně by tím padla věta, že
data neopustí zařízení.

Jenže jedno sdílené místo tým už má a platí ho někdo jiný: **repozitář na
GitHubu.** Kdo na čem dělá, je tam napsané přesněji než v jakémkoli
ručně vyplňovaném poli: větve, commity, pull requesty, issues. Nikdo to
nemusí zadávat, protože to vzniká samo z práce.

Použil se přesně ten postup, který v tomhle repozitáři už rok funguje
u Lovce: **práce v GitHub Actions sbírá, appka jen čte, jedním směrem
dovnitř.**

```
GitHub Actions (tym.yml)          appka na zařízení
  čte commity, PR, issues   ->    /tym.json   ->   Board a Report
  žádný klíč v appce              statický soubor   čte, nikdy nezapisuje
```

Co se tím získalo: nula nákladů, nula účtů navíc, appka dál nic
neodesílá a dál funguje offline. Co se tím neztratilo: nic z toho, co
appka uměla dřív.

**Doplněk z 15. srpna.** Věta "appka dál nic neodesílá" platí pro tuhle
cestu a pro appku, ve které se nikdo nepřipojil. Kdo se na obrazovce
Připojení přihlásí vlastním tokenem, ten odesílá: dotazy na GitHub API
z vlastního prohlížeče. Offline appka funguje dál, jen se do ní nová
data nestáhnou. Podrobně v hlavičce `preview/gh.js`.

Co to naopak neumí: sdílet zakázky a peníze. Ty zůstávají u každého
svoje, přesně jak určuje `14-tym.md`. GitHub ukáže **práci na kódu**,
ne obchodní data.

## 1. Rozdělovník, obrazovka Board

Modul `preview/moduly/70-board.js`, obrazovka `preview/screens/29-board.html`,
výpočet `rozdelovnik()` v `preview/data.js`. V nabídce stojí jako Board,
za prací a před rámem.

Není to nová entita v datech: skládá se ze **zakázek** (`zive()`) a
**nesplněných slibů**, které už majitele mají podle `14-tym.md`. Ručně se
do rozdělovníku nezapisuje a obrazovka to říká i v prázdném stavu.

### Tvar

Tabulka, ne dlaždice. Řádek je kus práce, sloupec je člověk, v průsečíku
stojí stav. Rytina do desky, žádné rámečky, mřížku dělá vzduch.

```
                 MAX        DAVID      OLIVER     NIKDO
Galochrom web    .          dělá se    .          .
Audit Ippa       .          .          .          .
Nabídka 027      .          .          hoří       .
```

Sloupec **Nikdo** je natvrdo poslední a kreslí se vždycky, i prázdný.
Bez něj by nešlo práci odebrat zpátky a nepřiřazená práce by nebyla
vidět. Spadne do něj i práce člověka, který už v seznamu není, a na
řádku se to přizná větou "zbylo po Karlovi": mrtvý odkaz musí být vidět,
ne se tvářit jako nepřiřazeno.

Stavy jsou tři a počítá je `stavZakazky()` a `stavSlibu()` v `data.js`:
**hoří** (termín dnes nebo v minulosti, přebíjí fázi), **dělá se** (fáze
od zálohy dál) a **čeká**. Řádky se řadí podle stavu, pak podle termínu,
pak podle názvu.

Na telefonu se tabulka o třech sloupcích nevejde, popisky by se dotkly
(změřeno u nabídky: nejširší popisek měří 77 bodů a na tři sloupce zbývá
82). Proto:

- **telefon:** jeden člověk naráz, přepíná se nahoře, výchozí je ten, kdo
  u přístroje sedí
- **monitor nad 900 bodů:** celá tabulka najednou

Strop je pět sloupců, tedy 120 + 5 * (77 + 14) = 575 bodů. Kdo má lidí
víc, dostane jeden sloupec naráz i na desce. Nic v kódu nepředpokládá, že
jsou lidi tři.

### Co se z toho dá dělat

Dvě gesta, žádný formulář:

| gesto | co udělá |
| --- | --- |
| ťuknutí do prázdného průsečíku | práce spadne tomu sloupci |
| ťuknutí do obsazeného průsečíku | výběr, kdo to dělá, i s volbou nikomu |
| podržení obsazeného průsečíku | práce se posune dál |

Posun je u každého druhu něco jiného, protože stav je odvozený, ne
uložený: zakázka se posune o fázi (`posunFazi`), slib se odškrtne
(`splnSlib`) a z rozdělovníku tím odejde. Prázdný průsečík se držet nedá
schválně: držení posouvá práci a práce je vlastnost řádku, ne sloupce.

Práh držení je 420 ms, stejně jako u medailonu a u nabídky. Klávesnicí se
posouvá v detailu zakázky, ne odsud, proto je jméno práce tlačítko, které
tam vede.

### Společná část

Pod tabulkou stojí pod vlastní linkou a vlastním popiskem **Společné,
z GitHubu**: jeden řádek na člověka, jméno, poslední větev a počet
commitů. Je to jediná část obrazovky, která je pro celý tým stejná, a
stojí to na displeji větou, ne jen v komentáři.

## 2. Reporty, obrazovka Report

Modul `preview/moduly/75-report.js`, obrazovka `preview/screens/30-report.html`,
výpočet `report(od, do, kdo)` a `obdobi(jake)` v `preview/data.js`.

### Z čeho se skládá

| Zdroj | Co dá | Odkud |
| --- | --- | --- |
| `zakazky[].historie` | posuny fází, tedy co se pohnulo | přístroj |
| `sliby` | co bylo slíbeno a splněno | přístroj |
| `platby` | vystavené faktury za období | přístroj |
| `tym.json` | commity a otevřené pull requesty | GitHub |

**Řádek `zaznamy`, tedy odpracované hodiny, v tabulce stával první
a odešel se škrtem hodin.** Původní myšlenka byla, že hodiny a commity
vedle sebe jsou ta zajímavá dvojice: hodiny říkají, kolik to stálo,
commity co z toho vzniklo. David hodiny neúčtuje a nikdo je nezapisuje,
takže by ten sloupec byl nula vedle čísla, a nula, která znamená "nikdo
nic nezapsal", se od nuly "nic se nedělo" na displeji nepozná. Hlavní
číslo Reportu jsou proto commity samotné a `report()` minuty ani
nepočítá.

**Commity jsou za jiné období než zbytek reportu** a nedá se to sesadit:
soubor zvenku nese součet za člověka za posledních zhruba třicet dní,
kdežto report je za týden nebo za měsíc. Proto to stojí napsané u čísla
i v nadpisu oddílu ("COMMITY ZA 30 DNÍ"). Tvrdit, že je to za totéž
období, by byla lež o cizí práci.

### Výstup

Text, který se dá poslat klientovi nebo přiložit k faktuře. Ne obrázek,
ne PDF: text se dá opravit, než se odešle. Kopíruje se jedním ťuknutím a
do schránky jde přesně to, co je vidět na displeji, protože se bere
z displeje, ne že by se skládal podruhé. Appka ho nikdy neodesílá sama,
to je zámek ze `sablony.js` a platí dál. Hláška po zkopírování to říká
nahlas: "Report ve schránce, odesíláš ty."

### Období a člověk

Období jsou tři a jsou to ťuknutí, ne kalendář: **minulý týden**, **minulý
měsíc**, **od poslední faktury**. Bez jediné vystavené faktury se třetí
volba jmenuje "Od začátku" a počítá se od založení přístroje, protože
tvrdit "od poslední faktury" tam, kde žádná není, by byla lež.

Člověk jsou dvě volby, **já** a **všichni**, výchozí je já. U jednoho
člověka v přístroji se přepínač nekreslí. Ani jedna volba se neukládá: je
to otázka, na kterou se člověk ptá teď, ne nastavení přístroje.

### Prázdno

Prázdný report je platný výsledek, ne chyba, a má vlastní větu.
Commity ho ale ruší: když se v přístroji za období nepohnula fáze,
nesplnil slib ani nevystavila faktura, a na GitHubu přitom něco je, tak
se něco stalo, a je to zrovna ten případ, kvůli kterému ta dvě čísla
stojí vedle sebe.

## 3. Napojení na GitHub

### Řetěz venku

Práce `.github/workflows/tym.yml` běží v `23` minut každou hodinu a po
každém push do `main`. Má **tři úlohy a troje různé oprávnění**, a to je
celý smysl toho rozdělení:

| úloha | co dělá | token | právo zápisu |
| --- | --- | --- | --- |
| `sber` | čte GitHub API | drží `GITHUB_TOKEN` | ne |
| `nasucho` | projede řetěz na uložených odpovědích | žádný | ne |
| `zapis` | ověří a commitne | žádný | ano |

Proces, který čte cizí data, není proces, který commituje. Do repozitáře
přispívá kdokoli pull requestem a jméno větve i nadpis issue píše člověk
zvenku. Kdyby ta práce měla zároveň token se zápisem, stačilo by
pojmenovat větev jako pokyn.

Skripty jsou v `tym/` a nemají jedinou závislost:

| soubor | co dělá |
| --- | --- |
| `github.js` | jediné místo, které sahá na síť, tenký klient nad REST API |
| `sber.js` | složí souhrn do `tym/data/navrh.json` |
| `overit.js` | ověří návrh proti `tym/schema.json` |
| `zapis.js` | ověří znovu a teprve pak zapíše `tym.json` do kořene |
| `nasucho.js` | projede celý řetěz na uloženém vzorku, bez sítě a bez tokenu |
| `spolecne.js` | cesty, čtení a zápis JSONu |

### Co sbírá a co ne

Sbírá se: commity za posledních 30 dní (autor, počet), otevřené pull
requesty (autor, kdo má revidovat, stáří), otevřené issues (komu jsou
přiřazené) a poslední větev každého člověka, tedy odpověď na otázku "na
čem dělá".

Nesbírá se: obsah commitů, diffy, texty issues ani e-maily. Do `tym.json`
jde jen souhrn a odkaz. Je to stejné pravidlo jako u registru smluv
v Lovci: ukládá se agregát, ne cizí text. Důvod je dvojí, soukromí i to,
že cizí text je vstupní brána pro pokyn, který tam nemá co dělat.

`tym/schema.json` to drží zámkem, ne úklidem: každé pole je buď číslo,
nebo řetězec, který se dá složit z čísla a ze jména repozitáře. Jediná
výjimka je jméno větve.

### Čtenář v appce

`preview/app.js`, oddíl Činnost z GitHubu. Tenhle čtenář žádný token
nedostane a na GitHub API nesahá. Čte statický `/tym.json` ze stejného
původu, tedy stejnou cestou jako `nalezy.json`, jednou za spuštění, na
volnoběhu a potichu. Chybějící soubor není chyba, jen se ta část
obrazovky nekreslí.

**Od 15. srpna to ale není jediná cesta k datům z GitHubu.** Vedle
tohohle čtenáře stojí druhá, docela jiná: obrazovka Připojení
(`preview/screens/33-pripojeni.html`, klient `preview/gh.js`), kde se
člověk přihlásí vlastním tokenem a stáhne si svoje čísla přímo z GitHub
API. Zadal to David, oddíl 5 v `16-backlog.md`. Rozdíl je podstatný a
nesmí se slít dohromady:

| | soubor z Actions | Připojení |
| --- | --- | --- |
| co ukazuje | práci **týmu** | práci **jednoho člověka** |
| období | okno souboru, zhruba pět týdnů | rok po dnech |
| kdo to stáhl | práce v Actions, jednou denně | člověk sám, ručně |
| token v appce | žádný | vlastní, na zařízení |
| kde bydlí | `/tym.json` | `db.github` plus trezor mimo db |

Obrazovka GitHub proto kreslí obojí pod sebou a každé s vlastním
popiskem období. Míchat ta čísla do jednoho součtu se nesmí: jsou to
dvě různá období a dva různé rozsahy.

Zámky na čtení:

| zámek | hodnota | proč |
| --- | --- | --- |
| `TYM_STARI` | 7 dní | starší soubor není zásoba, je to důkaz, že se venku něco zaseklo |
| `TYM_LIDI` | 24 | víc sloupců se stejně nevejde |
| `TYM_STROP` | 20 | pull requestů a issues do seznamu |
| `TYM_TEXT` | 120 znaků | nadpis je řádek, ne článek |
| `TYM_POCET` | 99999 | počty (commity, PR, revize, issues, soubory, stáří), pokažený běh venku nesmí psát miliony |
| `TYM_RADKY` | 9999999 | přidané a ubrané řádky, těch je poctivě víc než počtů |
| `TYM_LIDI_MAX` | 999 | lidí v týdnu a v repozitáři |
| `TYM_REPA` | 8 | repozitářů v rozpadu |
| `TYM_TYDNU` | 26 | týdnů v rozpadu |
| `TYM_DNU` | 182 | okno a období jsou popis, ne počet: mimo rozsah se neví, neusekává se |
| `ZVENKU_BAJTU` | 256 kB | co je větší, nemá telefon co parsovat |

Text zvenku projde myčkou (`zvenkuText`), ze které vypadnou řídicí znaky
a `< > "`, jméno účtu jen `[A-Za-z0-9-]`, repozitář jen `vlastnik/jmeno`,
odkaz jen `https:`. Na obrazovku pak jde přes `esc()`. Zkoušeno útočným
souborem: `<script>`, `javascript:` v odkazu i obří čísla projdou jako
neškodný text nebo neprojdou vůbec.

Obrazovky si to berou přes `window.Etalon.zvenku.tym()`, což je vždycky
objekt se všemi klíči, klidně prázdný, takže se nikdo nemusí ptát, jestli
se to stihlo načíst.

### Propojení člověka s účtem

V `nastaveni.lide` je nepovinné pole `gh`:

```
{ id: 'david', jm: 'David', gh: 'Dawe583' }
```

Kdo `gh` nemá, v GitHubové části nefiguruje. V datech to obsluhuje
`clovekPodleGh()` (porovnává malými písmeny, protože Dawe583 i dawe583 je
tentýž člověk) a `nastavGh()`. **Do appky se to zatím nedá zadat**, viz
poslední oddíl.

### Propojení zakázky s repozitářem

V zakázce je nepovinné `repo` ve tvaru `vlastnik/jmeno`. `report()` ho
vrací u každé zakázky. **Zatím se nikde nevyplňuje ani nekreslí**, viz
poslední oddíl.

### Kolik to stojí

Nula. GitHub Actions na veřejném repozitáři jsou zdarma, na privátním se
to vejde do bezplatné kvóty: hodinový běh, který přečte pár set commitů,
trvá vteřiny.

## 4. Všechno na jedno ťuknutí

Nabídka pod medailonem je rozcestník na **místa**. Druhá polovina, tedy
**úkony**, přibyla na dvou místech.

### Deska Actions

`preview/moduly/78-ukony.js` a `preview/screens/31-ukony.html`. Medailon
má dvě tváře: **ťuknutí** otevře nabídku míst, **tažení nahoru** vytáhne
desku úkonů. Zpátky se jede tažením dolů, takže deska přijde zdola a
zmizí dolů, a úkony, které vedou jinam, se hlásí jako návrat, ne jako
cesta dál.

Pět úkonů, ne šestnáct: **nový zápis, zařadit Inbox, podklad k faktuře,
report za týden, nová zakázka.** Šestý, zapsat hodiny, odešel se škrtem
hodin. Návrh měl místo zařazení Inboxu "přiřadit práci", a to jediné se
změnilo proti němu. Důvod je
trojí: přiřazení potřebuje dvě rozhodnutí (co a komu), takže z něj jedno
ťuknutí neudělá nikdo, u druhého člověka se tím stejně nic nepohne,
protože data jsou podle `14-tym.md` u každého svoje, a rozdělovník na to
má celou obrazovku. Inbox se naproti tomu vysypává každý den a je to
jeden ťuk bez jediné otázky.

Jedno ťuknutí se myslí vážně. Tři úkony se udělají celé (Inbox se zařadí
na místě, podklad i report se otevřou hotové) a dva se bez psaní
neobejdou, takže otevřou rovnou pole s kurzorem v něm.

Úkon, který teď nejde udělat, se neztrácí: ztlumí se na tón potlačeného
textu a místo údaje řekne důvod. Stav se počítá při každém kreslení a
znovu při ťuknutí, protože se mezi vykreslením a prstem mohla změnit
data. V prázdném přístroji jdou dva úkony z pěti udělat hned.

### Příkazy v Search

`preview/moduly/30-zapis.js`, oddíl Příkazy. Search hledal v datech a
nově nabízí i úkony: kdo napíše "faktura", dostane kromě nálezů řádek
**Podklad k faktuře**. Tím je úkon na dvě ťuknutí odkudkoli. Původní
příklad v tomhle odstavci byl "hodiny" a **Zapsat hodiny**; ten úkon
zanikl se škrtem hodin, takže by se podle něj příkazy zkoušely na
řádku, který se nikdy nerozsvítí.

Jak to je postavené:

- **Seznam se nikde neopisuje.** Čte se z desky Actions, tedy z jediného
  místa, kde stojí, i s řádkem a s místem pro údaj pod názvem. Druhý
  seznam by se s tím prvním rozešel v den, kdy někdo úkon přidá nebo
  přejmenuje, a nikdo by si toho nevšiml, protože obě obrazovky by dál
  vypadaly správně.
- **Pouští je modul úkonů**, ne Search. Ten obslouží ťuknutí na libovolný
  řádek s `data-ukon` uvnitř plochy, kterou dostane, takže se mu podá
  i plocha nálezů. Do Search se tím nedostane ani kus toho, co úkon dělá,
  ani kus toho, kdy se dá udělat: údaj pod názvem i ztlumení dopisuje
  tentýž `kresli()` co na desce, a zavrtění hlavou u nemožného úkonu
  dostane ten řádek, na který prst opravdu sáhl.
- **Příkazy jsou poznat od nálezů.** Vlastní skupina s popiskem Příkazy a
  stojí nad nálezy, protože nález někam vede, kdežto příkaz něco udělá.
  Pod stovkou nálezů by se k nim nikdo nedostal.
- **Srovnávají se začátky slov**, bez háčků a bez velkých písmen, na pěti
  písmenech kořene. Čeština skloňuje a název úkonu je věta: na desce
  stojí "Podklad k faktuře", ale člověk píše "faktura". Kratší dotaz než
  dvě písmena se za příkaz nepovažuje a bez dotazu se příkazy nenabízejí,
  jinak by z prázdné drážky bylo druhé Actions.

Nálezy se takhle nesrovnávají, ty srovnává `hledej()` v `data.js`. Cizí
text se ohýbat nemá, kdežto šest názvů úkonů je pevný slovník.

### Proč ne dlouhý seznam tlačítek

Protože "všechno na jedno kliknutí" a "šestnáct tlačítek na obrazovce"
jsou dvě různé věci a jen jedna z nich se dá používat. Rychlé je to, co
je pod prstem bez hledání, ne to, co je vidět.

## Co z toho zatím nejde ovládat z appky

Poctivý seznam. Všechno níž je hotové v datech nebo venku, ale chybí mu
poslední kus, tedy místo, kde se to zadá nebo kde se to projeví.

1. **Přihlašovací jméno na GitHubu se nedá nastavit.** `nastavGh()`
   v `data.js` existuje a je vystavené, ale nevolá ho žádná obrazovka a
   výchozí seznam lidí `gh` nemá. Dokud tam nikdo nic nedostane, Board
   ukáže místo jména holé přihlašovací jméno z GitHubu a Report celý
   oddíl s commity vůbec nenakreslí. Patří to do Settings vedle přepnutí
   profilu, tedy do `preview/moduly/50-system.js`.
2. **Repozitář u zakázky se nedá vyplnit ani nikde nestojí.** `report()`
   `repo` vrací, ale nikdo si o něj neřekne a formulář nové zakázky ho
   nemá.
3. **Obsluha offline zamrazí `tym.json`.** V `sw.js` je výjimka na cestu
   jen pro `/nalezy.json`, takže `/tym.json` spadne do obecné větve
   "nejdřív keš", zamrzne po prvním načtení a po sedmi dnech se přestane
   kreslit úplně. Změřeno: server se po druhém otevření na soubor už
   nikdy nezeptá.
4. **Board a Report chybí v opisu nabídky** v `preview/screens/02-nabidka.html`.
   Appka je v pořádku, mřížku si kreslí z `MODULY`, ale galerie zaostává
   a `build.py` to při každém sestavení hlásí.

## Co bylo nejisté a jak se to rozhodlo

Tenhle oddíl v návrhu stál jako otázky před stavbou. Otázky zůstávají
napsané, protože bez nich se nedá pochopit, proč to dopadlo takhle, a
pod každou stojí, jak se rozhodlo a co z toho plyne.

### 1. Sdílí se rozdělovník?

**Otázka byla:** tabulka se plní z dat, která má každý u sebe. Max ve
svém přístroji uvidí svoje zakázky, ne Davidovy. Buď se rozdělovník omezí
na to, co jde z GitHubu, nebo se přijme, že tabulka je osobní pohled na
společnou práci.

**Rozhodlo se:** tabulka je osobní pohled a **říká to na sobě**. Hned pod
nadpisem Boardu stojí věta "Tabulka se plní z toho, co leží v tomhle
přístroji: Max u sebe uvidí svoje zakázky, ne tvoje." Jediná opravdu
společná část, tedy činnost z GitHubu, je oddělená linkou, má vlastní
popisek a pod ním druhou větu, že tahle část je pro celý tým stejná.

**Co z toho plyne:** rozdělovník je nástroj na **rozdělení vlastní práce
mezi jména**, ne obraz toho, co tým dělá. Přiřazení zakázky Oliverovi je
poznámka pro mě, ne zpráva pro Olivera, a jeho přístroj se o ní nedozví.
Kdo od Boardu čeká synchronizaci, čte ho špatně, a proto to na něm musí
zůstat napsané i po každé další úpravě.

### 2. Kolik z toho má smysl bez serveru

**Otázka byla:** reporty a úkony dávají smysl i pro jednoho, rozdělovník
napříč lidmi je bez sdílených dat poloviční.

**Rozhodlo se:** postavilo se všechno, ale v tomhle pořadí užitku:
**úkony a příkazy** (dávají smysl vždycky a používají se denně),
**report** (dává smysl pro jednoho i pro tým), **rozdělovník** (pro
jednoho je to seznam podle naléhavosti, pro tým poloviční) a **GitHub**
(jediná část, která je opravdu společná).

**Co z toho plyne:** ta polovina rozdělovníku, která chybí, se nedá
dostavět jinak než serverem, viz poslední oddíl `14-tym.md`. Do té doby
je nejcennější částí celé téhle etapy ta nejmenší: pět úkonů na tažení
medailonu a příkazy v Search.

### 3. Privátní repozitář a zveřejnění tym.json

**Otázka byla:** když je repozitář privátní, `tym.json` v něm leží taky,
což je v pořádku. Kdyby se appka nasazovala na veřejný web, je potřeba
ověřit, že se s ní `tym.json` nezveřejní.

**Rozhodlo se:** ověřilo se to a odpověď je, že **`tym.json` na webu
být musí**. Appka ho čte přes `fetch('/tym.json')` ze stejného původu,
takže na adrese, kde appka běží, veřejně leží. Zveřejní se tím součet
commitů, počty PR a issues a jména větví.

**Co z toho plyne, a co je potřeba dodělat:**

- Je to **souhrn, ne obsah**: žádný text commitu, žádný text issue, žádný
  e-mail. Kdo soubor najde, dozví se, že Dawe583 měl 12 commitů a dělá na
  větvi `feat/board`. U veřejného repozitáře je to informace, která je
  stejně vidět na GitHubu.
- U **privátního repozitáře je to únik**, protože jména větví a poměry
  aktivity o soukromé práci vypovídají. Kdo appku nasadí veřejně nad
  privátním repozitářem, musí buď `/tym.json` zavřít za přihlášení, nebo
  GitHubovou část vypnout.
- `.vercelignore` vylučuje `hunter/`, ale **nevylučuje `tym/`**, takže se
  na web nasazují i sběrné skripty. U Lovce se to schválně nedělá.
- `vercel.json` má `Cache-Control: no-store` pro `/nalezy.json`, ale
  **pro `/tym.json` ne**, takže mezi appku a hodinový soubor může vlézt
  keš.

## Kde co je

| Věc | Soubor |
| --- | --- |
| Board, obrazovka | `preview/moduly/70-board.js`, `preview/screens/29-board.html` |
| Report, obrazovka | `preview/moduly/75-report.js`, `preview/screens/30-report.html` |
| Actions, deska úkonů | `preview/moduly/78-ukony.js`, `preview/screens/31-ukony.html` |
| Příkazy v Search | `preview/moduly/30-zapis.js`, oddíl Příkazy |
| Výpočty | `rozdelovnik()`, `obdobi()`, `report()` v `preview/data.js` |
| Lidé a majitel | `lide()`, `ja()`, `clovek()`, `clovekPodleGh()`, `prirad()` tamtéž |
| Čtenář zvenku | `preview/app.js`, oddíl Činnost z GitHubu |
| Sběr venku | `.github/workflows/tym.yml`, `tym/` |
| Tvar souboru | `tym/schema.json` |
