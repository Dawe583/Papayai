# Vlna 8: uhlednost, tým tři lidi, LAutomation, live ready

Zadání od Davida z 24. srpna, celé:

1. **Rozmístit všechny boxy a komponenty**, nic nalepené na sobě,
   jednotné mezery mezi všemi boxy, texty, grafy.
2. **Text kompletně zarovnaný**, nic nepřechází přes box; většina textu
   zarovnaná do středu boxu; velikostně optimalizováno.
3. **Kalendar**, prázdný prostor pryč, přepínač měsíců "uprostřed
   ničeho" přestavět.
4. **Tým tři lidi (David, Max, Oliver)**, všichni vidí všechno: zakázky,
   jobs, faktury, klienty; práci jde přiřadit komukoli z týmu; GitHub
   graf pro každého z třech.
5. **LAutomation** (github.com/MaxHruby/LAuotomation), max 2 moduly
   a jedna nová sekce Automation.
6. **Loading page**, daleko hezčí, futuristické načítání s animacemi.
7. **Lovce hledá 24/7** z více portálů, OpenRouter klíč, ideálně
   Supabase Edge Function.
8. **Cíl**: live nasazení iOS + macOS + web.

## 0. Co už stojí a plán na něm staví

**OPRAVENO 26. srpna, ověřeno čtením kódu.** Tenhle oddíl psal premisy
jako fakt a dvě z nich v repozitáři neplatily ani v den, kdy se psaly.
Plán se nepřepisuje, opravuje se premisa: kdo staví na nepravdivém
základu, postaví nepravdu.

- **RLS je už týmové. PLATÍ.** Migrace 0001: `je_nas()` = přihlášený
  člen povolených adres čte a píše VŠECHNO
  (`supabase/migrations/0001_zaklad.sql`, funkce `public.je_nas()`).
  Žádné "moje data" v databázi nejsou; co David vidí, vidí Max i Oliver.
  Chybělo jen PŘIŘAZENÍ (kdo na zakázce dělá) a jeho filtr, a to přibylo,
  viz oddíl 3.
- **Lovce běží. PLATÍ, ale jinak, než tu stálo.** Tady stálo "v Actions
  týdně + ručně". Týdenní rozvrh skončil v téhle vlně:
  `.github/workflows/hunter.yml` má `cron: '7 */4 * * *'`, tedy šest běhů
  denně. Komentář nad tím cronem pořád mluví o pondělku 4:17 UTC a
  neplatí; opravit ho patří tomu, kdo ten soubor vlastní.
- **tym.json lide[]. NEPLATILO A NEPLATÍ.** Tady stálo "nese lide[]
  (David, Max, Oliver po běhu Actions)". V repozitáři nese `tym.json`
  tři lidi s přezdívkami **`Dawe583`, `claude` a `tym`**, ne David, Max
  a Oliver: jsou to autoři commitů, které sběr našel, ne členové týmu.
  Snímek je z 18. srpna a od té doby se nehnul, protože **Actions na to
  nemá spouštěč**: `.github/workflows/tym.yml` má v `on:` jedině
  `workflow_dispatch`. Rozvrh je zakomentovaný Davidovým příkazem
  ze 16. srpna a spouštění po push je zrušené taky. Věta "po běhu
  Actions" tedy popisovala běh, který se sám nikdy nespustí.
  Do `tym/repa.txt` navíc vede jediný řádek navíc, `MaxHruby/LAuotomation`;
  Oliverův repozitář v souboru není.
- **GitHub obrazovka má matici lidí a repozitářů. PLATÍ**
  (`preview/screens/32-github.html`, modul `preview/moduly/72-github.js`).

## 1. Jednotná kompoziční pravidla (JEDNO PRAVIDLO, ne výjimky)

Zákon mezer, který se píše JEDNOU do etalon.css a platí všude:

| Vztah | Mezera | Kde |
| --- | --- | --- |
| hlava obrazovky → obsah | 40 (s4) | existuje, ověřit všude |
| mezi bloky na desce | 24 (mt3) | existuje |
| uvnitř bloku: hlavička → obsah | 12 | NOVÉ: .deska-bok .head-line + .mt1 sjednotit |
| uvnitř bloku: řádky seznamu | 0 (hustota 44 nese) | existuje |
| karta → karta v boku | 16 | NOVÉ pravidlo .deska-bok .q-karta + .q-karta |
| sklo → obsah uvnitř | padding 16/20 | existuje z vlny 7 |

Zákon zarovnání textu:

- **Čísla a hodnoty vpravo, popisky vlevo** v řádcích (existuje).
- **Texty uvnitř dlaždic, tlačítek, chipů, štítků a záložek NA STŘED**
  (nové: .hp-cesta, .q-btn, .q-chip, .q-tab už střed mají; doplnit
  voliče a záložky, kde chybí).
- **Nic nepřetéká**: `min-width: 0` na každém flex dítěti s textem,
  `overflow-wrap: anywhere` na jménech a cestách; hlídá check.js
  (mačkání) a nový sken přetečení.

Ověření: nový skriptový průchod, který změří každou dvojici
sousedících bloků a každý text proti svému boxu; nález = oprava.

**STAV 26. srpna: ten průchod ve vlně 8 NEVZNIKL.** Nález je zapsaný
v `docs/28-main-dodelani.md`, oddíl 1, řádek 4. Objednává ho tentýž
dokument v oddílu 3.4 a vzniká jako `preview/mezery.js`, tedy devátá
brána repozitáře. Zákon mezer a zarovnání z tabulky výš se tedy ve
vlně 8 nasadil, ale nikdo ho neměřil; měřit ho začne až mezery.js.

## 2. Kalendar přestavba

- Hlavička: `‹ August 2026 ›` na jedné řádce s Today, vpravo Download
  .ics. Přepínače už neplavou uprostřed ničeho.
- Mřížka zaplní výšku: pole dni mají min-height 64 na desce, 48 na
  telefonu; prázdné dny dostanou jemnou tečku pozadí, ne díru.
- Boky (Upcoming, This week, Legend) zůstávají; na 1920 žádná díra.

## 3. Tým: přiřazení a filtr

- **Sloupec `kdo`. HOTOVO, ale NE jako migrace 0005.** Tenhle řádek
  slíbil samostatnou migraci; ve skutečnosti sloupec `kdo text not null
  default ''` leží rovnou v `supabase/migrations/0001_zaklad.sql`, a to
  na čtyřech tabulkách (řádky 157, 190, 205, 214). Číslo 0005 dostala
  o vlnu později úplně jiná věc, `0005_tym_snimek.sql`, tedy snímky
  týmu. Kdo by hledal přiřazení pod pětkou, nenajde nic.
- **sklad.js**: PREVOD kdo oběma směry.
- **UI**: Detail zakázky a Nová zakázka dostanou volič "Who": členové
  týmu z profily (čte ucet.js); Jobs filtr Já/Všichni čte kdo; Home
  "Jobs in progress" počítá všechny.
  **STAV 26. srpna:** volič je na Detailu zakázky
  (`preview/screens/05-zakazka.html`), filtr Mine/Everyone na Jobs je
  živý (`preview/moduly/10-cas.js:275` a `:276`). Na Novou zakázku se
  volič ve vlně 8 NEDOSTAL, chybí tam dodnes jako otevřená položka
  (`docs/28-main-dodelani.md`, oddíl 1 řádek 2 a oddíl 3.2), takže se
  přiřazení dá zadat jedině tak, že se zakázka nejdřív založí a pak
  upraví. Fragment `preview/screens/06-nova-zakazka.html` volič dostává
  až v téhle vlně.
- **Ověření sdílení**: sklad stahuje VŠECHNY řádky (RLS je_nas):
  doložit čtením kódu a testem dvou přihlášení není v této vlně
  potřeba, RLS to garantuje.

## 4. GitHub pro tři lidi

- **NEPLATÍ: "tym.yml běží po pushu i na schedule".** V
  `.github/workflows/tym.yml` je v `on:` jedině `workflow_dispatch`.
  Hodinový rozvrh je zakomentovaný a spouštění po push je smazané, obojí
  **Davidovým příkazem ze 16. srpna** a s měřením přímo v tom souboru:
  sběr tvořil 69 ze 100 posledních commitů, čtyři dny po sobě 17, 14, 17
  a 21 commitů denně, a obsah přitom jen blikal. **Je to ROZHODNUTÍ,
  ne nedodělek, a tahle vlna ho nesmí obejít.** Věta "po tomhle pushu se
  naplní David/Max/Oliver" tedy byla nesplnitelná už ve chvíli, kdy se
  psala: žádný push tenhle běh nespustí a `tym.json` stojí na snímku
  z 18. srpna. Cesta ven je zapsaná v `docs/28-main-dodelani.md`,
  oddíl 4.1: sběr přestane commitovat a začne psát do Supabase
  (`supabase/migrations/0005_tym_snimek.sql`, druhá cesta
  v `tym/zapis.js:141` pod `TYM_SUPABASE_URL`), a teprve pak dá rozvrh
  zapnout David sám.
- `tym/repa.txt` nese jediný repozitář navíc, `MaxHruby/LAuotomation`.
  Oliverův tam není a hádat jeho jméno je horší než ho nemít.
- GitHub obrazovka: pod maticí lidí přibude **pás objemu po lidech**
  (kdo kolik commitů v okně, vodorovné pruhy z tym.json lide[]),
  každý ze tří je vidět číslem i délkou pruhu.

## 5. LAutomation: sekce Automation, dva moduly

Papayai se nepřihlašuje do cizí databáze natvrdo a už si žádnou adresu
ani klíč nevyplňuje. Modul 96-lautomation.js čte RESTem (PostgREST) jen
pro čtení a hostitele si bere z přihlášené relace (`spojeni()`, dnes
`preview/moduly/96-lautomation.js:255`). Mrtvá funkce `ulozLau` s klíči
`lauUrl`, `lauKey` a `lauPodpis` byla z `preview/moduly/50-system.js`
vyhozena, takže adresa cizího projektu ani jeho klíč už se nikde
neukládá a v Nastavení se do tohohle vyplňovat nedá.

- **Sekce Automation** v nabídce a galerii.
- **Modul Leads**: fronta firem k oslovení (tabulka leads): název,
  segment, signál, stav; filtr podle stavu; prázdný stav = návod
  připojení + odkaz na README LAAutomation.
- **Modul Sends**: co se odeslalo (zprávy/pozvánky dle tabulek): dnešní
  strop, odesláno dnes, čeká na schválení; odkaz do LAutomation appky.
- **Nastavení**: oddíl Automation už není. Textová pole adresy a klíče
  i test spojení zmizely spolu s `ulozLau`; co tam zůstalo, je jen
  stav relace a jméno účtu, které si stejně načítá `spojeni()`.

## 6. Loading page v2: "pohled do budoucnosti"

- Papaja se **vykreslí tahem** (stroke-draw animace obrysu, pak
  nabarvení), kolem ní dvě oběžné dráhy s tečkami (modrá, tealová
  z auroy), jméno Papayai s prokladem, pod tím rotující status řádky
  (Preparing the device… Reading your data… Almost there…) a tenký
  progress pás. Vše čistě CSS/SVG, bez knihovny.

## 7. Lovce 24/7

- **cron z týdne na každé 4 hodiny** (`7 */4 * * *`), 6 běhů denně,
  dedupe otisky zvládne; OpenRouter klíč je v secretu.
- **Supabase Edge Function** `hunter-hunt`: ve vlně 8 vznikl skeleton,
  který umí zavolat
  Serper přes 6 portálů a posudek OpenRouterem (stejná logika jako
  portaly.js v Deno); nasazení a secrets nechávám Davidovi, návod
  v supabase/functions/hunter-hunt/README.md. Actions zůstávají
  výchozí cestou (fungují dnes), Edge Function je cesta, kdyby chtěl
  běh častěji bez čekání na frontu Actions.
  **STAV 26. srpna: skeleton už to není.** `supabase/functions/hunter-hunt/index.ts`
  má 38 450 bajtů a nese šest portálů i posudek; dotáhla ho vlna 9 podle
  `docs/28-main-dodelani.md`, oddíl 4.4. Nasazení a secrets zůstávají
  Davidovi, na ty agent nesahá.

## 8. Grafy: doladění

- cara: poslední bod s hodnotou (popisek u konce čáry), plocha s
  jemnějším přechodem; sloupce: hodnota na nejvyšším sloupci.

## Pořadí exekuce

1. T1 tým (migrace, sklad, UI přiřazení), já
2. T2 kompozice + zarovnání + Kalendar, dělá agent
3. T3 LAutomation, dělá agent
4. T4 loading page + grafy doladění, dělá agent
5. Lovce cron + Edge Function skeleton, já
6. GitHub pás lidí, já
7. Brány, snímky, review proti zadání, push

## 9. Co z tohohle plánu doopravdy platí

Dopsáno 26. srpna. Oddíly 0 az 8 výš jsou PLÁN z 24. srpna a zůstávají,
jak byly napsané, aby šlo poznat, co se slíbilo. Tenhle oddíl je proti
nim STAV, a každý řádek je ověřený čtením souboru, ne commitu ani
zprávy o commitu.

| slib | stav | čím je to doloženo |
| --- | --- | --- |
| 1 zákon mezer a zarovnání | nasazený, ale NEMĚŘENÝ | slíbený průchod ve vlně 8 nevznikl, dělá se teď jako `preview/mezery.js` |
| 2 Kalendar přestavěný | hotovo | `preview/screens/37-kalendar.html:136` Today, `:218` Download .ics |
| 3 sloupec `kdo` a filtr | hotovo, kromě Nové zakázky | `supabase/migrations/0001_zaklad.sql:157,190,205,214`; filtr `preview/moduly/10-cas.js:275,276`; volič je na `05-zakazka.html`, na `06-nova-zakazka.html` chyběl |
| 4 GitHub pro tři lidi | matice a pruhy po lidech hotové, DATA NE | `preview/moduly/72-github.js:890,923,930`; `tym.json` ale nese `Dawe583`, `claude`, `tym` a stojí od 18. srpna, protože `tym.yml` nemá spouštěč |
| 5 LAutomation, sekce a dva moduly | hotovo | `preview/moduly/96-lautomation.js`, obrazovky `38-automation-leads.html` a `39-automation-sends.html`, připojení `preview/moduly/50-system.js:1070` |
| 6 Loading page v2 | hotovo | `preview/build.py:625`, značka `.start probouzeni`, styl v `preview/etalon.css:4200` |
| 7 Lovce 24/7 | hotovo | `.github/workflows/hunter.yml`, `cron: '7 */4 * * *'`; Edge Function `supabase/functions/hunter-hunt/index.ts` dotažená ve vlně 9 |
| 8 grafy doladění | neověřeno | v `preview/moduly/05-graf.js` se popisek koncového bodu čtením nenašel; kdo to bude zavírat, ať to změří, ne odhadne |

**Jediná věc, kterou tenhle oddíl otevírá znovu, je bod 4.** Tým tří
lidí je v UI hotový, ale data pod ním jsou stará a nikdy se sama
neobnoví. Není to vada kódu sběru: je to důsledek Davidova rozhodnutí
ze 16. srpna a odejde to teprve zápisem do Supabase, viz
`docs/28-main-dodelani.md`, oddíl 4.1. Do té doby platí, že matice
lidí na obrazovce GitHub ukazuje autory commitů, ne členy týmu, a že
jména `claude` a `tym` nejsou lidé.
