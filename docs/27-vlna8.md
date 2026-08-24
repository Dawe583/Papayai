# Vlna 8: uhlednost, tým tři lidi, LAutomation, live ready

Zadání od Davida z 24. srpna, celé:

1. **Rozmístit všechny boxy a komponenty** — nic nalepené na sobě,
   jednotné mezery mezi všemi boxy, texty, grafy.
2. **Text kompletně zarovnaný** — nic nepřechází přes box; většina textu
   zarovnaná do středu boxu; velikostně optimalizováno.
3. **Kalendar** — prázdný prostor pryč, přepínač měsíců "uprostřed
   ničeho" přestavět.
4. **Tým tři lidi (David, Max, Oliver)** — všichni vidí všechno: zakázky,
   jobs, faktury, klienty; práci jde přiřadit komukoli z týmu; GitHub
   graf pro každého z třech.
5. **LAutomation** (github.com/MaxHruby/LAuotomation) — max 2 moduly
   a jedna nová sekce Automation.
6. **Loading page** — daleko hezčí, futuristické načítání s animacemi.
7. **Lovce hledá 24/7** z více portálů, OpenRouter klíč, ideálně
   Supabase Edge Function.
8. **Cíl**: live nasazení iOS + macOS + web.

## 0. Co už stojí a plán na něm staví

- **RLS je už týmové.** Migrace 0001: `je_nas()` = přihlášený člen
  povolených adres čte a píše VŠECHNO. Žádné "moje data" v databázi
  nejsou; co David vidí, vidí Max i Oliver. Chybí jen PŘIŘAZENÍ
  (kdo na zakázce dělá) a jeho filtr.
- **Lovce běží** v Actions týdně + ručně; dedupe otisky zvládne častěji.
- **tym.json** nese lide[] (David, Max, Oliver po běhu Actions); GitHub
  obrazovka má matici lidí a repozitářů.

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

## 2. Kalendar přestavba

- Hlavička: `‹ August 2026 ›` na jedné řádce s Today, vpravo Download
  .ics. Přepínače už neplavou uprostřed ničeho.
- Mřížka zaplní výšku: pole dni mají min-height 64 na desce, 48 na
  telefonu; prázdné dny dostanou jemnou tečku pozadí, ne díru.
- Boky (Upcoming, This week, Legend) zůstávají; na 1920 žádná díra.

## 3. Tým: přiřazení a filtr

- **Migrace 0005**: sloupec `kdo` na zakazky (text, přezdívka
  z profily.clovek; NULL = nepřiřazeno).
- **sklad.js**: PREVOD kdo oběma směry.
- **UI**: Detail zakázky a Nová zakázka dostanou volič "Who" — členové
  týmu z profily (čte ucet.js); Jobs filtr Já/Všichni čte kdo; Home
  "Jobs in progress" počítá všechny.
- **Ověření sdílení**: sklad stahuje VŠECHNY řádky (RLS je_nas) —
  doložit čtením kódu a testem dvou přihlášení není v této vlně
  potřeba, RLS to garantuje.

## 4. GitHub pro tři lidi

- tym.yml běží po pushu i na schedule; po tomhle pushu se naplní
  David/Max/Oliver dle repa.txt (doplnit repozitáře Maxe a Olivera,
  pokud existují a jsou veřejné; soukromé potřebují TYM_TOKEN, návod
  je v tym/README.md — zapsat do hlášení Davidovi).
- GitHub obrazovka: pod maticí lidí přibude **pás objemu po lidech**
  (kdo kolik commitů v okně, vodorovné pruhy z tym.json lide[]) —
  každý ze tří je vidět číslem i délkou pruhu.

## 5. LAutomation: sekce Automation, dva moduly

Repo je Next.js + Supabase (tabulky accounts, leads, fronta zpráv).
Papayai se nepřihlašuje do cizí databáze natvrdo: připojení si David
vyplní v Nastavení (URL + anon key LAutomation Supabase), moduly čtou
RESTem (PostgREST) jen pro čtení.

- **Sekce Automation** v nabídce a galerii.
- **Modul Leads**: fronta firem k oslovení (tabulka leads): název,
  segment, signál, stav; filtr podle stavu; prázdný stav = návod
  připojení + odkaz na README LAAutomation.
- **Modul Sends**: co se odeslalo (zprávy/pozvánky dle tabulek): dnešní
  strop, odesláno dnes, čeká na schválení; odkaz do LAutomation appky.
- **Nastavení**: oddíl Automation (URL, anon key, test spojení).

## 6. Loading page v2: "pohled do budoucnosti"

- Papaja se **vykreslí tahem** (stroke-draw animace obrysu, pak
  nabarvení), kolem ní dvě oběžné dráhy s tečkami (modrá, tealová
  z auroy), jméno Papayai s prokladem, pod tím rotující status řádky
  (Preparing the device… Reading your data… Almost there…) a tenký
  progress pás. Vše čistě CSS/SVG, bez knihovny.

## 7. Lovce 24/7

- **cron z týdne na každé 4 hodiny** (`7 */4 * * *`) — 6 běhů denně,
  dedupe otisky zvládne; OpenRouter klíč je v secretu.
- **Supabase Edge Function** `lovec-hunt`: skeleton, který umí zavolat
  Serper přes 6 portálů a posudek OpenRouterem (stejná logika jako
  portaly.js v Deno); nasazení a secrets nechávám Davidovi, návod
  v supabase/functions/lovec-hunt/README.md. Actions zůstávají
  výchozí cestou (fungují dnes), Edge Function je cesta, kdyby chtěl
  běh častěji bez čekání na frontu Actions.

## 8. Grafy: doladění

- cara: poslední bod s hodnotou (popisek u konce čáry), plocha s
  jemnějším přechodem; sloupce: hodnota na nejvyšším sloupci.

## Pořadí exekuce

1. T1 tým (migrace, sklad, UI přiřazení) — já
2. T2 kompozice + zarovnání + Kalendar — agent
3. T3 LAutomation — agent
4. T4 loading page + grafy doladění — agent
5. Lovce cron + Edge Function skeleton — já
6. GitHub pás lidí — já
7. Brány, snímky, review proti zadání, push
