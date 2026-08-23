# Vlna 6: liquid glass na celé appce, ruční faktury a výdaje, překopaná kompozice

Zadání od Davida z 23. srpna večer, celé:

1. **Ruční faktura** pro jakéhokoli klienta, bez procházení procesem Jobs.
2. **Ruční výdaje** v Cash — zápis vlastních nákladů.
3. **Daleko víc animací a efektů** v Radar, Cash, Jobs, Runway a dalších;
   nevyužité místo a divná kompozice (Pending zvlášť) se mají překopat.
4. **Daleko lepší grafy**, které měly být od začátku.
5. **Liquid glass místo flat mode** — na CELOU appku, precizně; dosavadní
   změny jsou podle Davida na oko skoro neviditelné, Home se skoro
   nezměnila. Změna musí být vidět na první pohled.
6. **Report** má být vymakaný dokument, ne textové pole ke zkopírování.
7. **Animované ikony** — radar má mít pohybující se paprsek, totéž
   ostatní sekce; smí se využít hotová řešení z webu (framer/motion).
8. **Research zakázek**: najít aspoň 10 reálných a zapsat je do Radaru.
9. Stáhnout si nástroje/skills pro frontend a backend práci.

Předloha pohybu je stažená: motion 13.1.1 (vanilla Framer Motion, MIT)
ve scratchpadi; chování (pružiny, stagger, layout animace) se přepisuje
do vanilly stejnou kázní jako dosud. Do repozitáře nejde ani jeden cizí
soubor.

## G1: Liquid glass všude (etalon.css, app.css, pohyb.css)

- **Pozadí appky**: jemný aurora/mesh gradient pomalu se pohybující
  (animace 40 až 60 s, krytí do 0.06 ve Dni, do 0.10 v Noci), aby mělo
  sklo co lámat. Bez obrázků, čistě CSS (radiální přechody + transform).
- **Všechny karty, panely, sidebar, dock, plachty, dialogy** = sklo:
  tint + backdrop-filter + speculární rám + lesk. Recept už je v
  `.material` (etalon.css), rozšíří se na q-karta, q-panel, desku-bok,
  stats bloky.
- **Flat mode končí jako přepínač vzhledu.** Třída body.plochy zůstává
  jako zkušební hák bran (projdi.js ji měří), ale v Nastavení ji nahrazuje
  přepínač **Liquid glass** (zap/vyp, výchozí zap). Vyp = dnešní plochý
  vzhled (plné barvy, žádné sklo), pohyb běží dál.
- Kontrastní brána musí zůstat na nule: text nese plnou tuš, tint skla
  se ladí podle měření check.js.

## G2: Cash — výdaje a ruční faktura (20-penize.js, data.js, 09-kasa.html, 15-faktura.html)

- **Výdaje**: tlačítko Add expense na Cash (blok nákladů) → dialog
  (částka, co, kategorie chipem, datum, opakuje se měsíčně?) → db.naklady
  {id, datum, castka, popis, druh, mesicne}. Řádek s smazáním; součet
  už jde do provozu (2032). Migrace NENÍ potřeba (naklady existují),
  jen nová pole volitelně.
- **Ruční faktura**: New invoice v hlavě Cash i v plachtě Invoice draft:
  výběr JAKÉHOKOLI klienta (bez zakázky), částka, popis, splatnost →
  platby {zakazka: null, klient, castka, vystaveno, splatnost, cislo,
  druh: 'doplatek', nazev}. Číslo faktury pokračuje v řadě. V Cash
  i Pending se ukáže jako položka; zaplacení odškrtnutím jako u ostatních.

## G3: Radar a Pending překopány (90-radar.js, 95-outreach.js, 26-radar.html, 20-sliby.html)

- **Radar**: animovaná značka — paprsek se otáčí (conic-gradient maska,
  rotace 4 s lineárně, běží pořád), nálezy blikají tečkou při příchodu.
  Kompozice: velký paprskový kotouč jako hlavní čtení vlevo, nálezy
  vpravo, boky do třetí dráhy; žádné prázdné sloupce.
- **Pending**: celá nová kompozice — hlavní číslo, dvě polohy voliče
  jako dvě karty vedle sebe (Promises | Proposals), Dnešek jako pás
  úkolů s odškrtáváním, žádné divné mezery.
- Animace: řádky přijíždějí po lamelách, čísla count-up, karty zvednutí
  pod ukazovátkem — vše ze systému, žádné nové doby.

## G4: Jobs, Runway a Home (10-cas.js, 60-vyhled.js, 08-prehled.js, fragmenty)

- **Home**: hero sklo s aurorou za ním, tři hlavní čísla jako skleněné
  karty s count-up, rychlé cesty; kompozice přes celou desku.
- **Runway**: graf předpovědi jako čára s plochou (kresba.cara), osa
  času; scénáře jako boky.
- **Jobs**: pipeline po fázích jako vodorovný pruh s počty, seznam
  s jiskrami objemu.
- Vyplnit prázdné dráhy, srovnat kompozici na 1440 i 1920.

## G5: Report v3 (75-report.js, 30-report.html, print.css)

- Dokument má vypadat jako tiskovina: obálka (značka REPORT, období,
  vygenerováno), oddíly s mini-grafy (jiskry commitů po týdnech,
  prstenec podílu lidí), tabulka lidí přes tabulka.js se řazením,
  zvýrazněné hlavní číslo období. Copy text zůstává sekce, ne jediný
  obsah. Exporty PDF/MD/JSON/CSV zůstávají.

## G6: Research zakázek (dělá koordinátor sám, web search)

Minimálně 10 reálných aktuálních zakázek (CZ + remote EN), tvar podle
`nalezy.json` verze 2 (id 32 hex, nadpis, veta, castka, zdroj, url, do,
navrhy{formular,linkedin,telefon}), zapsané do `nalezy.json`. Radar je
hned ukáže.

## Brány a pořadí

Pět agentů souběžně (G1 až G5), G6 koordinátor. Vlastnictví souborů
podle vln; data.js patří G2, etalon/app/pohyb G1, kresba.js G4.
Po vlnách: všechny brány, snímky před/po, commit a push (workflow
soubor podle toho, jestli mezitím proběhne autorizace scope).
