# Tým, sběr činnosti z GitHubu

Práce v GitHub Actions přečte, co se v repozitářích děje, a zapíše z toho
souhrn do `/tym.json` v kořeni. Appka ho jen čte, jedním směrem dovnitř,
bez tokenu a bez dotazu na GitHub. Návrh a zdůvodnění jsou v
`docs/15-rozdelovnik-reporty-github.md`, oddíl 3. Tenhle soubor popisuje,
**co v tym.json je, klíč po klíči**, protože podle něj se píše obrazovka
Report a nemá se co dohadovat.

## Kde co je

| soubor | co dělá |
| --- | --- |
| `github.js` | jediné místo, které sahá na síť, tenký klient nad REST API |
| `sber.js` | složí souhrn do `tym/data/navrh.json` |
| `overit.js` | ověří návrh proti `tym/schema.json` a proti pravidlům pod ním |
| `zapis.js` | ověří znovu a teprve pak zapíše `tym.json` do kořene |
| `nasucho.js` | projede celý řetěz na uloženém vzorku, bez sítě a bez tokenu |
| `spolecne.js` | cesty, čtení a zápis JSONu, dny |
| `repa.txt` | konfigurace: repozitáře navíc |
| `schema.json` | tvar souboru, závazný |

Bez jediné závislosti, holý Node. Práce a jejich oprávnění jsou
v `.github/workflows/tym.yml`: kdo čte cizí data, nemá právo zápisu,
a kdo zapisuje, nemá token.

## Na co to odpovídá

Zadání znělo: ať je vidět, kolik commitů, pull requestů a dalších věcí
každý má, kdo na čem dělá a dělal, **jak moc** na tom dělal, a ať se
z toho dá dělat report. Tomu odpovídají tři osy:

- **objem:** commity, přidané a ubrané řádky, změněné soubory, dny práce
- **čas:** rozpad po týdnech, tedy rozdíl mezi "dělá" a "dělal"
- **místo:** rozpad po repozitářích

## Tvar souboru, klíč po klíči

Kořen. Všechny klíče jsou povinné, pole klidně prázdná.

| klíč | typ | co to je |
| --- | --- | --- |
| `verze` | `1` | tvar souboru. Vyšší číslo znamená, že mu čtenář nemá rozumět |
| `vzniklo` | `YYYY-MM-DD` | den běhu. Appka soubor starší než týden zahodí |
| `od` | `YYYY-MM-DD` | první den okna, **vždycky neděle** |
| `dnu` | 1 až 182 | délka okna ve dnech včetně dneška, typicky 31 až 37 |
| `repa` | pole, max 8 | repozitáře, ze kterých se četlo, vlastní první |
| `lide` | pole, max 24 | řádek na účet |
| `tydny` | pole, max 26 | týdny za celý tým |
| `pr` | pole, max 20 | otevřené pull requesty |
| `sloucene` | pole, max 20 | pull requesty sloučené v okně |
| `issues` | pole, max 20 | otevřené a někomu přiřazené issues |

### `repa[]`

| klíč | typ | co to je |
| --- | --- | --- |
| `repo` | `vlastnik/jmeno` | repozitář |
| `stav` | `ok`, `bezStatistiky`, `chybi` | jak se povedl přečíst, viz níž |
| `commitu` | 0 až 99999 | commity v okně, ze všech větví |
| `pridano`, `ubrano` | 0 až 9999999 | řádky v okně, **jen z výchozí větve** |
| `pr` | 0 až 99999 | otevřené pull requesty, stav ke dni běhu |
| `prSloucenych`, `prZavrenych` | 0 až 99999 | sloučené a zavřené bez sloučení, v okně |
| `revizi` | 0 až 99999 | revize na cizích pull requestech, v okně |
| `issues`, `issuesZavrenych` | 0 až 99999 | otevřené (stav) a zavřené v okně |
| `lidi` | 0 až 999 | kolik lidí tu v okně commitlo |
| `kdy` | `YYYY-MM-DD` nebo prázdno | den poslední práce |

Čísla jsou za celý repozitář, tedy i za lidi, kteří se do tabulky
nevešli. Součet přes `lide` proto může být nižší, nikdy vyšší.

**Stav je důležitý.** Nula řádků může znamenat tři různé věci a obrazovka
je nesmí splést:

- `ok`: nula znamená, že se nic nedělo
- `bezStatistiky`: GitHub si statistiku řádků teprve počítá (odpovídá 202),
  takže `pridano` a `ubrano` jsou nuly, které nic neříkají. Commity,
  pull requesty a issues z toho repozitáře přitom platí. Příští běh to
  obvykle spraví
- `chybi`: na repozitář se nedosáhlo, všechna jeho čísla jsou nuly a `kdy`
  je prázdné. Tady se nedá říct nic

### `lide[]`

| klíč | typ | co to je |
| --- | --- | --- |
| `gh` | jméno účtu | spojuje se s člověkem přes `gh` v `nastaveni.lide` |
| `commitu` | 0 až 99999 | commity v okně, ze všech větví |
| `dnuPrace` | 0 až 182 | v kolika dnech okna vůbec něco commitnul |
| `pridano`, `ubrano` | 0 až 9999999 | řádky v okně, **jen z výchozí větve** |
| `souboru` | 0 až 99999 | změněné soubory ve **sloučených** pull requestech |
| `pr` | 0 až 99999 | kolik má právě teď otevřených, stav |
| `prSloucenych` | 0 až 99999 | kolik jeho pull requestů se v okně sloučilo |
| `prZavrenych` | 0 až 99999 | kolik se jich zavřelo bez sloučení |
| `revizi` | 0 až 99999 | kolik **cizích** pull requestů revidoval, jednou za kus |
| `issues` | 0 až 99999 | kolik otevřených má přiřazených, stav |
| `issuesZavrenych` | 0 až 99999 | kolik jeho přiřazených se v okně zavřelo |
| `vetev` | jméno větve nebo prázdno | poslední větev, na čem dělá |
| `repo` | `vlastnik/jmeno` nebo prázdno | repozitář poslední práce |
| `kdy` | `YYYY-MM-DD` nebo prázdno | den poslední práce |
| `tydny` | pole | rozpad po týdnech, vždycky všechny týdny okna |
| `repa` | pole | rozpad po repozitářích, jen ty, kde něco udělal |

`lide[].tydny[]`: `od` (neděle), `commitu`, `dnu` (0 až 7), `pridano`,
`ubrano`. Týdnů je vždycky tolik a ve stejném pořadí jako v kořenovém
`tydny`, takže se dají kreslit vedle sebe bez párování.

`lide[].repa[]`: `repo`, `commitu`, `pridano`, `ubrano`, `kdy`.

Řazení: nejvíc commitů nahoru, při shodě víc řádků, pak podle jména.

### `tydny[]`, za celý tým

`od` (neděle), `commitu`, `pridano`, `ubrano`, `lidi` (kolik lidí ten
týden aspoň jednou commitlo). Počítá se z lidí, kteří v souboru zůstali.

### `pr[]`, otevřené

`id` (`vlastnik/jmeno#cislo`), `nadpis` (`PR #412`, **skládá se z čísla,
neopisuje se z GitHubu**), `kdo`, `revize` (kdo má revidovat), `revizi`
(kolik revizí už dostal), `dnu` (stáří), `pridano`, `ubrano`, `souboru`,
`repo`, `url`. Od nejstaršího.

### `sloucene[]`

`id`, `nadpis`, `kdo`, `kdy` (den sloučení), `dnu` (jak dávno), `revizi`,
`pridano`, `ubrano`, `souboru`, `repo`, `url`. Od nejčerstvějšího.
Tohle je jediný seznam v souboru, který mluví o hotové práci.

### `issues[]`

`id`, `nadpis` (`Issue #7`), `kdo` (komu je přiřazené), `dnu`, `repo`,
`url`. Od nejstaršího. Zavřené issues se do seznamu nedávají, jen se
počítají u člověka a u repozitáře.

## Co musí obrazovka vědět, aby nelhala

1. **Řádky jsou jen z výchozí větve.** Dává je
   `/repos/{o}/{r}/stats/contributors` a jiný zdroj bez čtení diffů není.
   Kdo má práci na neslité větvi, má commity a nula řádků. U pull requestu
   (`pr[]`, `sloucene[]`) jsou řádky naopak z toho pull requestu, tedy
   i z větve. Jsou to dvě různá čísla pod stejným jménem, každé na svém
   objektu.
2. **Nula může být stav, ne výsledek.** Viz `repa[].stav`.
3. **Týden začíná nedělí**, protože tak ho dává GitHub. Proto se i začátek
   okna posouvá na neděli a `dnu` vyjde 31 až 37, ne 30.
4. **Součty sedí.** Součet `tydny` u člověka se rovná jeho součtu za okno,
   totéž `repa`. Kdyby se některé číslo useklo o strop, rovná se přesně
   stropu a součet sedět nemusí.
5. **Období souboru není období reportu.** Soubor je za posledních zhruba
   pět týdnů, report za týden nebo za měsíc. Musí to být napsané u čísla,
   a `od` s `dnu` jsou přesně na to.
6. **Stropy hlídej po polích.** Čtenář v `preview/app.js` na to má
   pojmenované stropy zrcadlící tohle schéma: `TYM_POCET` (99999) na
   počty, `TYM_RADKY` (9999999) na přidané a ubrané řádky, `TYM_LIDI_MAX`
   (999) na lidi, `TYM_DNU` (182) na okno a období. Jedno společné číslo
   by obojí pokazilo: řádky useklo a nesmyslný počet dní pustilo.
7. **`souboru` není počet různých souborů.** Kdo sáhne na týž soubor ve
   dvou pull requestech, má ho dvakrát.

## Víc repozitářů

`GITHUB_TOKEN`, který Actions dává samo, platí **jen na repozitář, ve
kterém běh běží** (a na veřejné čtení). Na další repozitáře jsou dvě
cesty a obě jsou připravené:

1. **Vlastní token jen ke čtení v tajemství `TYM_TOKEN`.** Jemný token
   s právy metadata, contents, pull requests a issues, všechno jen ke
   čtení. Práce `sber` si ho vezme přednostně. Když tajemství není, je
   prázdné a použije se `GITHUB_TOKEN`, takže nic nerozbije. Token se
   zapisovacím právem sem nepatří: přesně tenhle proces čte cizí text.
2. **Pustit tuhle práci v tom druhém repozitáři zvlášť.** Pak má každý
   svůj `tym.json`.

Seznam je konfigurace, ne kód: `tym/repa.txt`, jeden repozitář na řádek,
za mřížkou komentář. Vlastní repozitář se tam nepíše, bere se z prostředí,
je vždycky první a je povinný. Pro jeden běh z ruky se dá seznam přebít
proměnnou `TYM_REPA=a/b,c/d`.

Co se stane, když token nedosáhne: běh **nespadne**. Do logu jde věta,
která říká proč a co s tím, a ten repozitář má v souboru `stav: "chybi"`
a samé nuly. Nedosažitelný repozitář nesmí vypadat jako repozitář, kde se
nic neděje.

Nedosažitelný **vlastní** repozitář běh naopak ukončí a nic se nepřepíše:
prázdný soubor by smazal včerejší pravdu o tom, kdo na čem dělá.

## Co se nesbírá

Obsah commitů, diffy, texty a komentáře issues, texty revizí, jména
a e-maily z gitu. Do souboru jde jen souhrn a odkaz. Nadpis i adresa se
**skládají z čísla a ze jména repozitáře**, neopisují se, a ověření to
vynucuje vzorem. Jediný cizí řetězec v celém souboru je jméno větve,
protože je to celá odpověď na otázku, na čem kdo dělá.

Důvod je dvojí: soukromí a to, že cizí text je vstupní brána pro pokyn.
Nadpis pull requestu i jméno větve píše člověk zvenku.

## Jak to pustit

```
node tym/nasucho.js                       # celý řetěz na vzorku, bez sítě
GITHUB_REPOSITORY=vlastnik/jmeno GITHUB_TOKEN=xxx node tym/sber.js
node tym/overit.js tym/data/navrh.json
node tym/zapis.js tym/data/navrh.json     # zapíše tym.json do kořene
TYM_DNU=90 node tym/sber.js               # delší okno, strop je 175 dní
```

Zkouška nasucho musí projít celá. Kdo přidá pole, přidá k němu strop ve
schématu, pravidlo do `overit.js` a kontrolu do `nasucho.js`, jinak to
pole nikdo nehlídá.
