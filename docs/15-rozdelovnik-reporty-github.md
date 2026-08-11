# Rozdělovník, reporty, GitHub a všechno na jedno ťuknutí

Návrh, ne hotová věc. Zadání: tabulka, kdo co má dělat, reporty co kdo
udělal na projektu, napojení na GitHub, ať každý vidí, na čem se dělá,
a všechny funkce na jedno kliknutí.

Tenhle dokument navazuje na `14-tym.md`, který určil, že tým jsou tři
profily v jednom přístroji a žádný server. Návrh níž to nemění, ale
odpovídá na otázku, kterou to rozhodnutí nechalo otevřenou: **jak uvidí
Max, David a Oliver jeden na druhého, když každý má svoji databázi.**

## Klíčová myšlenka: GitHub už tím serverem je

Sdílená viditelnost potřebuje sdílené místo. Postavit ho znamená backend,
databázi, přihlašování a měsíční náklad, a hlavně by tím padla věta, že
data neopustí zařízení.

Jenže jedno sdílené místo tým už má a platí ho někdo jiný: **repozitář na
GitHubu.** Kdo na čem dělá, je tam napsané přesněji než v jakémkoli
ručně vyplňovaném poli: větve, commity, pull requesty, issues. Nikdo to
nemusí zadávat, protože to vzniká samo z práce.

Použije se přesně ten postup, který v tomhle repozitáři už rok funguje
u Lovce a je prověřený: **práce v GitHub Actions sbírá, appka jen čte,
jedním směrem dovnitř.**

```
GitHub Actions (tym.yml)          appka na zařízení
  čte commity, PR, issues   ->    /tym.json   ->   Board a Reporty
  žádný klíč v appce              statický soubor   čte, nikdy nezapisuje
```

Co se tím získá: nula nákladů, nula účtů navíc, appka dál nic neodesílá,
a funguje offline, protože poslední snímek drží service worker. Co se tím
neztratí: nic z toho, co appka umí dnes.

Co to naopak neumí: sdílet zakázky, hodiny a peníze. Ty zůstávají u každého
svoje, přesně jak určuje `14-tym.md`. GitHub ukáže **práci na kódu**, ne
obchodní data.

## 1. Rozdělovník, tedy tabulka kdo co dělá

Nová obrazovka **Board**. Není to nová entita v datech: skládá se ze
zakázek a slibů, které už majitele mají podle `14-tym.md`.

### Tvar

Tabulka, ne dlaždice. Řádek je kus práce, sloupec je člověk, v průsečíku
stojí stav. Rytina do desky, žádné rámečky, mřížku dělá vzduch.

```
                 MAX        DAVID      OLIVER
Galochrom web    dělá se    .          .
Audit Ippa       .          čeká       .
Nabídka 027      .          .          dělá se
```

Na telefonu se tabulka o třech sloupcích nevejde, popisky by se dotkly
(změřeno u nabídky: nejširší popisek měří 77 bodů a na tři sloupce zbývá
82). Proto:

- **telefon:** jeden člověk naráz, přepíná se nahoře, výchozí jsem já
- **monitor nad 900 bodů:** celá tabulka najednou

Tohle je první místo, kde se desktopové rozvržení opravdu vyplatí, ne
jen že se něco nerozpadne.

### Co se z toho dá dělat

Ťuknutí do průsečíku přiřadí práci člověku. Podržení ji posune stavem.
Žádný formulář, stejné gesto jako změna cíle zápisu na Panelu.

### Odhad

Střední kus práce. Nová obrazovka, nový modul, dvě rozvržení. Žádná
změna datového modelu, takže nic nerozbije.

## 2. Reporty, co kdo udělal na projektu

Nová obrazovka **Report**, a hlavně **jeden úkon**: vyrob report za
období a dej mi ho ven.

### Z čeho se skládá

| Zdroj | Co dá | Odkud |
| --- | --- | --- |
| `zaznamy` | odpracované hodiny podle zakázky a člověka | přístroj |
| `historieFazi` | posuny fází, tedy co se pohnulo | přístroj |
| `sliby` | co bylo slíbeno a splněno | přístroj |
| `tym.json` | commity, pull requesty, revize | GitHub |

Hodiny a commity vedle sebe jsou ta zajímavá dvojice. Hodiny říkají, kolik
to stálo, commity říkají, co z toho vzniklo. Ani jedno samo o sobě
nestačí, protože hodina bez výstupu i commit bez hodiny jsou obojí
podezřelé.

### Výstup

Text, který se dá poslat klientovi nebo přiložit k faktuře. Ne obrázek,
ne PDF: text se dá opravit, než se odešle. Kopíruje se jedním ťuknutím,
appka ho nikdy neodesílá sama, to je zámek z `sablony.js` a platí dál.

### Období

Minulý týden, minulý měsíc, od poslední faktury. Tři možnosti, ne
kalendář: kalendář znamená dvě obrazovky a rozhodování, tohle je jedno
ťuknutí.

### Odhad

Menší kus práce, protože výpočty nad `zaznamy` a `historieFazi` už v
`data.js` existují. Přibude jen skládání textu a jedna obrazovka.

## 3. Napojení na GitHub

### Co sbírá

Nová práce `.github/workflows/tym.yml`, jednou za hodinu a po každém push:

- commity za posledních 30 dní: autor, den, repozitář, počet
- otevřené pull requesty: kdo je autor, kdo má revidovat, jak jsou staré
- otevřené issues: komu jsou přiřazené
- poslední větev každého člověka, tedy odpověď na otázku "na čem dělá"

### Co NEsbírá

Obsah commitů, diffy, texty issues ani e-maily. Do `tym.json` jde jen
souhrn a odkaz. Je to stejné pravidlo jako u registru smluv v Lovci:
ukládá se agregát, ne cizí text. Důvod je dvojí, soukromí i to, že cizí
text je vstupní brána pro pokyn, který tam nemá co dělat.

### Propojení člověka s účtem

Do `nastaveni.lide` přibude `gh`:

```
{ id: 'david', jm: 'David', gh: 'Dawe583' }
```

Kdo `gh` nemá, prostě v GitHubové části nefiguruje. Není to povinné pole.

### Propojení zakázky s repozitářem

Do zakázky přibude nepovinné `repo` ve tvaru `vlastnik/jmeno`. Bez něj
report ukáže hodiny, s ním i commity. Zase nepovinné: většina zakázek
repozitář mít nebude.

### Bezpečnost

Appka nedostane žádný token a nesahá na GitHub API. Čte statický
`/tym.json` ze stejného původu, tedy stejnou cestou jako `nalezy.json`,
a ta cesta má hotové zámky: strop na velikost, stáří, počet položek
a délku textu (`ZVENKU_STROP`, `ZVENKU_STARI`, `ZVENKU_BAJTU` v `app.js`).

Práce v Actions čte veřejné informace vlastního repozitáře přes
`GITHUB_TOKEN`, který GitHub dává sám a který nikam neodchází.

### Kolik to stojí

Nula. GitHub Actions na veřejném repozitáři jsou zdarma, na privátním se
to vejde do bezplatné kvóty: hodinový běh, který přečte pár set commitů,
trvá vteřiny.

### Odhad

Střední kus práce, ale bez rizika, protože je to opsaný postup od Lovce.
Nejvíc práce je v mapování GitHubových přihlašovacích jmen na lidi
a v tom, aby chybějící `tym.json` nic nerozbil.

## 4. Všechno na jedno ťuknutí

Dnes je nabídka pod medailonem rozcestník: šestnáct **míst**, kam se dá
jít. Chybí druhá polovina, tedy **úkony**, které se dají udělat.

Návrh: medailon dostane dvě tváře.

- **ťuknutí** otevře nabídku míst, jako dnes
- **tažení nahoru** otevře nabídku úkonů

Úkony jsou ty, které se dělají denně: zapsat hodiny, nový zápis do
Inboxu, nová zakázka, podklad k faktuře, report za týden, přiřadit práci.
Šest, ne šestnáct. Seznam úkonů, který se musí louskat, není zkratka.

Druhá cesta ke stejnému: **Search se naučí příkazy.** Dnes hledá
v datech. Když se do něj napíše "hodiny", nabídne kromě nálezů i úkon
"zapsat hodiny". Tím je každý úkon na dvě ťuknutí odkudkoli, i ty, které
se do šestice nevešly.

### Proč ne dlouhý seznam tlačítek

Protože "všechno na jedno kliknutí" a "šestnáct tlačítek na obrazovce"
jsou dvě různé věci a jen jedna z nich se dá používat. Rychlé je to, co
je pod prstem bez hledání, ne to, co je vidět.

### Odhad

Menší kus práce u tažení, střední u příkazů v Search.

## Pořadí, v jakém to dělat

Seřazeno podle poměru užitku k riziku, ne podle velikosti.

1. **Úkony na tažení medailonu.** Nejrychlejší a je z toho užitek každý
   den. Nic nerozbije, protože nic nemění v datech.
2. **Rozdělovník.** Bez něj nemá týmový režim kde být vidět.
3. **Reporty bez GitHubu.** Hodiny a fáze už v přístroji jsou, takže
   report půjde vyrobit hned. GitHub se přidá až jako druhý sloupec.
4. **Napojení na GitHub.** Nejvíc pohyblivých částí, a jediné, co závisí
   na něčem venku. Až bude zbytek stát.
5. **Příkazy v Search.** Nejlepší se dělá na konci, protože má nabízet
   úkony, které do té doby vzniknou.

## Co je na tom nejisté a mělo by se rozhodnout dřív než se začne

1. **Sdílí se rozdělovník?** Tabulka se plní z dat, která má každý u sebe.
   Max ve svém přístroji uvidí svoje zakázky, ne Davidovy. Buď se
   rozdělovník omezí na to, co jde z GitHubu (tedy práce na kódu), nebo
   se přijme, že tabulka je osobní pohled na společnou práci. Tohle je
   ta samá otázka jako minule a nejde ji obejít technicky.
2. **Kolik z toho má smysl bez serveru.** Reporty a úkony dávají smysl
   i pro jednoho. Rozdělovník napříč lidmi je bez sdílených dat poloviční.
   Stojí za to to říct nahlas dřív, než se postaví.
3. **Privátní repozitář.** Když je repozitář privátní, `tym.json` v něm
   leží taky, což je v pořádku. Kdyby se appka nasazovala na veřejný web,
   je potřeba ověřit, že se s ní `tym.json` nezveřejní.
