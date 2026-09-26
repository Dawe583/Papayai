# Vlna 48: vizuální soudržnost, čisté Menu a motion

## Mandát

Opravit tři opakované problémy celé PWA:

1. Tabulky a datové seznamy musí být jeden vizuální instrument včetně svého nadpisu.
2. Menu nesmí být mřížka samostatných boxů. Musí být čisté, rychlé a minimalistické.
3. Launcher má používat skutečnou značku z `dsak.tech`, ne generický znak čtyř polí.
4. Animace a efekty musí sdílet jeden rytmus, easing a lifecycle.
5. Každá fáze se samostatně ověří, commitne a pushne na `main`.

## Povrch

Papayai je primárně **Operate** povrch. Menu je **Command** povrch. Tabulky jsou
pracovní instrumenty, ne kolekce karet. Hierarchii proto nese souvislý obvod,
napojená hlava, řádky a mezery. Ne dekorativní box kolem každé položky.

### Materiálová hierarchie

Materiál plochy je řetězec čtyř kroků a každá plocha patří do jednoho z nich:

1. **Ground:** `body`, `.screen`, `.stage`; bez samostatného stínu.
2. **Instrument:** skutečné tabulky, ledgery, souhrnné a datové panely;
   neprůhledná vlastní face mírně odlišená od groundu, úplný obvod,
   sdílený střední radius a krátký kontaktní stín.
3. **Control:** tlačítka, vstupy, segmenty a přepínače; menší radius, horní
   highlight, spodní hrana a jasný press well.
4. **Floating:** dock, dialog, sheet a Command palette; nejsilnější, ale
   krátká elevace. Floating materiál se nesmí rozlézt na běžná data.

Vnořená karta bez informační nebo interakční role je chyba. Kruh nebo donut
leží přímo na rodičovské ploše: samotný graf ani jeho bezprostřední host
nesmí mít box, rám, pozadí, radius ani stín.

### Sedmibodová smlouva kontrastu tabulky

Kontrast tabulky nesmí stát jen na stínu. Každý vlastník tabulky musí mít:

- rozlišitelnou face proti okolí v obou skinech,
- kompletní vnější hranici,
- header oddělený tonalitou nebo jemným vnitřním well efektem,
- čitelné row separators,
- poslední řádek uzavřený vlastním obvodem,
- radius a overflow na témž elementu,
- minimálně 16 px vnitřního dechu bez změny kompoziční šířky.

## Zjištěný stav

- `preview/neu.css` rámuje tabulku nebo seznam, ale nadpis před ownerem často
  zůstává samostatně v prostoru. Test kontroluje interní `thead`, ne spojení
  vnějšího nadpisu s instrumentem.
- CRM panely už obsahují `.crm-section-head` uvnitř owneru. Legacy tabulky a
  seznamy mají často `.lbl`, `.head-line`, `.deska-hlava` nebo vlastní blok před
  ownerem. Potřebují jeden explicitní kontrakt, ne další globální kartu.
- `preview/console.css` dává každé položce Menu vlastní face a key shadow.
  Výsledkem je mřížka patnácti stejných boxů.
- Launcher kreslí `SPINAC_MENU`, čtyři generické obdélníky v `preview/app.js`.
- Veřejný web `dsak.tech` používá `/assets/logo-64.png`, PNG 64 na 64,
  SHA-256 `b57a8a251a58b4e3035e4a5b275e580affbd3a12ceb2801f34bd54cf287a38b8`.
- Motion.dev už je lokálně přibalený jako `preview/motion/motion.min.js`, verze
  13.1.1 s MIT licencí. Nová závislost není potřeba.

## Vlastnictví souborů podle kolejí

Soubory se mezi paralelní práce nesmí sdílet. Každá kolej má výhradní
vlastnictví; sdílený soubor se pouze nahlásí jeho vlastníkovi.

- **Kolej A, datové plochy, tabulky a panely:** `preview/neu.css`,
  `preview/tabulka.css`, `preview/crm-console.css`, `preview/neu-nasucho.js`.
- **Kolej B, interakce, motion, ikony a Command:** `preview/motion.js`,
  `preview/motion-nasucho.js`, `preview/ikony.js`, `preview/ikony-nasucho.js`,
  `preview/povel.css`, `preview/premium.css`.
- **Kolej C, celoplošný audit obrazovek a produktová soudržnost:**
  `preview/screens/`, `preview/moduly/` a případné cílené screen CSS mimo
  soubory kolejí A a B.

## Pevné hranice převzaté z plánu 47

Tato vlna přebírá ze staršího, zrušeného plánu 47 body, které jsou platné
dál; ostatní překryl tento plán nebo odpadly spolu s ním.

1. Mobilní centrální launcher otevírá pouze Menu a nikdy Voice capture.
2. Anti-slop brána má číselný cíl: nula ze deseti signálů pro kompoziční
   nápovídky a nejvýš jedna ze deseti celkově. Šest automatických blokátorů
   je uvedeno u Anti-slop kontraktu.
3. Plánovaná vizuální matice je 42 ploch krát čtyři viewporty krát dvě
   kůže, tedy 360 snímků. Tento plán se zastavil na 336 unikátních
   zachyceních; plánovaných 360 zůstává měřítkem, ne tvrzením o vykonaném
   počtu.

Starší dokument 47 navrhoval v `.console-emblem` desktopové ovocné logo;
tento plán jej nahrazuje skutečnou značkou `dsak.tech`.

## Fáze 1: tabulky a seznamy

- Zavést jediný attachment kontrakt pro nadpis a bezprostředně navazující owner.
- CRM zachovat jako jeden panel s hlavou uvnitř.
- Legacy `.q-tabulka`, `.tb-okno`, `.list` a `.q-seznam` spojit s nadpisem bez
  dvojitého borderu a bez dalšího stínu.
- Donut a jeho host musí zůstat bez boxu.
- Rozšířit `preview/neu-nasucho.js` o měření napojení vnější hlavy na ownera.
- Ověřit 402, 1024, 1440 a 1920 v obou skinech.
- Commit a push na `main`.

## Fáze 2: Menu a launcher

- Odstranit key face, stín a kartu z jednotlivých menu destinací.
- Menu složit jako jednu klidnou plochu se skupinami, typografickou hierarchií,
  ikonou a jemným hover nebo selected pruhem.
- Zachovat 15 destinací, Voice capture jako samostatný utility cíl, klávesnici,
  44bodové cíle a mobilní dock.
- Přidat lokální kopii skutečného loga `dsak.tech` s původem a otiskem.
- Launcher musí logo zobrazit, mít 52 na 52 bodů a otevřít jen Menu.
- Ověřit den, noc, telefon, tablet a desktop.
- Commit a push na `main`.

## Fáze 3: motion a efekty

- Reuse lokální Motion.dev. Nepřidávat React ani druhý runtime.
- Jeden tokenový rytmus pro instant, fast, standard a enter.
- Jeden easing pro běžný přesun, jeden spring profil pro fyzický návrat.
- Odstranit konfliktní nebo duplicitní transitions u stejného prvku.
- Press musí přežít pointerout do pointerup nebo pointercancel a po interakci
  nesmí zůstat inline transform.
- Klávesnice, focus-visible a reduced motion musí zůstat plně funkční.
- Menu entrance nesmí blokovat kliknutí ani skrýt obsah bez JavaScriptu.
- Ověřit motion test, rychlost prvního frame a cleanup animací.
- Commit a push na `main`.

## Fáze 4: release

- Build a syntax kontroly.
- Table, Menu, launcher, Motion.dev a touch target regrese.
- `check`, `projdi`, `stul`, `shoda --prisne`, `pretek`, `mezery`, `kompozice`.
- Lovec, Tým, SEO a iOS statické brány.
- Vizuální screenshot matrix pro 402 na 874, 1024 na 768, 1440 na 900 a
  1920 na 1080 v denním i nočním skinu.
- Nezávislé code review bez security concern a logic error.
- `graphify update .`, finální commit a push na `main`.
- Lokální HEAD se musí rovnat `origin/main` a working tree musí být čistý.

## Anti-slop kontrakt

Číselný cíl brány proti sloupu, převzatý z plánu 47: nula ze deseti signálů
pro kompoziční nápovídky a nejvýš jedna ze deseti celkově. Automaticky
blokují tyto signály:

- feature-tile grid stejně silných karet,
- nezasloužený blur,
- dekorativní box kolem grafu,
- monumentální číslo bez rozhodovací hodnoty,
- rounded rectangle použitý jako náhrada hierarchie,
- Monitor/Operate obrazovka přestavěná na marketingový hero.

Zároveň blokují tyto regrese:

- box kolem každé položky Menu,
- nadpis plovoucí mimo tabulku bez vizuálního napojení,
- dvojitý rám,
- box kolem donutu,
- generická čtyřpolová ikona launcheru,
- plošný blur,
- animace delší než 420 ms pro běžný úkon,
- ztráta obsahu bez Motion.dev nebo při reduced motion,
- touch target pod 44 na 44 bodů.

## Převzatý integrační postup

Integrační krok 3 z plánu 47, který zůstává platný: plán a soupis acceptance
criteria se píší před spuštěním kolejí, ne až podle jejich výsledku. Subagenti
necommitují a nepushují; integrátor čte všechny diffy, řeší žádosti mezi
dráhami a odstraňuje konfliktní lokální výjimky.

Dvanáctistupňový postup push do `origin/main`:

1. Zmrazit rozsah a zaznamenat výchozí git stav.
2. Spustit Graphify `reflect --if-stale`; pro architekturu použít query nebo
   explain a poté číst konkrétní zdroje.
3. Vytvořit plán a soupis acceptance criteria.
4. Spustit koleje s výhradním vlastnictvím souborů. Subagenti necommitují
   a nepushují.
5. Každá změna chování projde RED -> GREEN regresí.
6. Integrátor přečte všechny diffy, vyřeší žádosti mezi drahami a odstraní
   konfliktní lokální výjimky.
7. Sestavit aplikaci pouze `python3 preview/build.py`.
8. Spustit úzké regrese a poté celý release matrix.
9. Udělat screenshot audit plánované matice a cílené hover, press a Command
   interakce.
10. Nechat výsledný diff zkontrolovat nezávislým reviewerem; blocking findings
    opravit a znovu ověřit.
11. Spustit `git diff --check`, Graphify update a uložit hodnotná rozhodnutí.
12. Ověřit `main == origin/main`, nastavit autora, commitnout nový commit,
    pushnout na `origin/main`, po pushi načíst vzdálený SHA a ověřit čistý
    pracovní strom.

## Upřesnění po uživatelově screenshotu

Priorita je kompaktní použitelné UI s čitelnými ikonami, ne další dekorace.
Původní návrh samostatných pushů se mění na jeden společný ověřený celek.
Výměna značky byla volitelná inspirace, nikoli podmínka této vizuální opravy;
bod o čtyřpolovém launcheru výše se proto pro tento release nepoužije.
Launcher zůstává oddělený od Voice capture. Nová motion knihovna se nepřidává.

- Menu používá 48px řádky a 24px obrysové ikony místo vysokých dlaždic.
  SVG explicitně nese `fill=none` a `stroke=currentColor`; CSS chrání stejný
  kontrakt i v nočním skinu a statické knihovně.
- Desktopová navigace má kompaktní 44/52px ovladače. Pod 1280px se rozloží do
  dvou řad bez zvětšování písma. Mobilní dotykové cíle zůstávají alespoň 44px.
- Čtecí texty už nemají duplicitní emboss stín. Stíny ploch jsou mělčí,
  medium radius je 18px a large 28px. Donut zůstává bez boxu.
- `preview/menu-coherence-nasucho.js` kontroluje 360/402/1024/1440/1920px,
  oba skiny, outline SVG, výšku řádků, absenci boxů, dosažitelnost nad dockem
  a skutečné prokliknutí 15 navigačních položek i samostatného Voice capture.
- Reports mělo přetečení zachovaných mezer na 375px. `white-space:break-spaces`
  zachovává obsah kopírovaného reportu i jeho obvod.
- Testy používají izolovaný prohlížeč a blokovanou síť. Neověřují přihlášení
  ani zápis do živého Supabase účtu. Výsledky jsou v `48-verification.json`.

## Ověření vizuálního kontraktu

- Menu: pět šířek, oba skiny, 160 skutečných navigačních kliknutí.
- Celá aplikace: 41 pracovních obrazovek a pomocný rejstřík na čtyřech
  šířkách v obou skinech, tedy 336 unikátních zachycení.
  Každé čeká na viditelný aktivní pohled;
  žádná chybná navigace, přetečení dokumentu/stage ani console error.
  Soubory jsou v `/tmp/papayai-finish/screens/`, data v `measurements.json`.
- Hloubka: `elevace.js` přebírá přesné nové recepty, nikoli větší toleranci
  pro nahodilé stíny. Strop zůstává beze změny.
- Rozložení: měření `mezery.js` nově zachycuje úmyslně užší Menu do 960px.
  Původní 99procentní šířka patřila velkým dlaždicím, které uživatel odmítl.
  Limity přetečení se nezvyšují. Snapshot se generuje a znovu ověřuje.
- Regrese `neu-nasucho.js` místo starého svisle vycentrovaného pole dlaždic
  kontroluje horní umístění, kompaktní výšku a volný prostor nad dockem.
  Vodorovné centrování, 44px touch targety i oddělení Voice zůstávají povinné.

## Dokončení integrace

- Boční panel už přidává 24px odsazení. Jeho vnořené řádky proto nedostávají
  dalších 16px. Nadpis a hodnoty mají společnou osu. Stejný vlastník ruší
  druhý povrch vložených stats a callout; Radar a Runway prošly třídou F
  kontroly přetečení bez nových výjimek.
- `.lbl.deska-bok` je zároveň celý boční panel, ne pouhý textový label.
  Výjimka z nulového inline paddingu chrání osu patičky Actions.
- Stejné 24px odsazení platí i pro panely vložené do gridu Documents, nejen
  pro přímé děti `console-aside`. Nová regrese zachytila jejich skutečný
  nulový inset. Dynamický renderer Orders už dodává prázdný stav, takže
  duplicitní statická hláška byla odstraněna. Test hlídá oba panely, společnou
  osu nadpisu a řádku a jedinou prázdnou hlášku.
- Kompozice počítá poloměry, nikoli pořadí rohů v CSS shorthandu.
  `0px 0px 18px 18px` připojeného těla tabulky patří do stejné 18px rodiny
  jako `18px` samostatné tabulky. Dvě různé nenulové velikosti se počítají
  odděleně; limit počtu poloměrů se nemění.
- Pět případů `kompozice-test.js` chrání samostatné, připojené, smíšené,
  hranaté a kapslové rohy. Geometrické kontroly jejich pozice zůstávají zvlášť.
- Kompozice měří klidový layout bez CSS entrance animací. Čekající `.ceka`
  má statický 9px posun i bez běžící animace; dřívější sjednocení obdélníků
  před a po reveal vyrábělo Radar gap 33px místo skutečných 24px.
  Skutečný motion test nepřidává žádný takový override.
- Finální reference kompozice a mezer se obnovují až po vizuální kontrole
  skutečného výsledku. Staré reference popisovaly jiné Menu a chybné insets;
  cílové limity, kontroly přetečení a klikací cíle se neoslabují.

## Uzavření ověření

- 26 ověřovacích příkazů prošlo, včetně celé kompozice, mezer, přetečení,
  funkčního průchodu, obou větví neu testu a samostatného motion testu.
- Finální sestavení prošlo 336 unikátními screenshot případy bez nesprávné
  navigace, přetečení dokumentu/stage nebo chyby konzole.
- Clients nad 1 000 záznamy: pět samostatných běhů první dávky 30 karet
  za 331,3 až 334,8 ms. Load more pokaždé vedlo přesně na 60 karet.
  Zachovaný limit je 500 ms; dřívější hraniční měření 506,5 ms i opakovaný
  celý funkční průchod jsou v reportu přiznané, nikoli vymazané.
- Nezávislé review prošlo bez security concern a logic error. Byly ověřeny
  zdroje, skutečný screenshot Documents a nové regresní testy.
- iOS brány jsou statické kontroly projektu a balíčků, nikoli sestavení
  pro zařízení v Xcode. Toto vydání dodává současnou webovou PWA.
- `48-verification.json` obsahuje příkazy, předchozí neúspěšné pokusy,
  rozsah testů a SHA-256 skutečně ověřených sestavených souborů.
