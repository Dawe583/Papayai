# Neumorphism a review, 8. zari 2026

Navazuje na D10 a rozpracovany commit 9aae1c5. Pri priprave byla do
pracovni vetve zahrnuta aktualni oprava prihlasovani z origin/main
6d2111d; konflikt v prihlaseni zachovava nove logo i prihlaseni e-mailem.
Databazova migrace z tohoto commitu se v teto praci nespoustela.

## Zmena vzhledu

`preview/neu.css` se sklada za styly obrazovek, Surface a grafu v appce
i galerii. Adaptuje sdilene tokeny a komponenty vsech 40 obrazovek a
tri vysunutych ploch. Den ma podklad #e2e6ec, noc #2b3038, jeden smer
svetla, vystouple ovladace, zapustena pole a plnou cernou hlavni akci.
Povrch uz nema prepinac; stara ulozena volba skla zachova skin a otevre
neumorphism. Provozni data a jejich ukladani zustavaji beze zmeny.

Po doplneni zadani Home sklada prijmovy graf a vyhled vedle sebe,
pod nimi ctyri vizualni fronty a tydenni agendu s pracovnimi odkazy.
Telefon sklada tyto casti pod sebe. Velikost ovladacu se mezi zarizenimi nemeni. Ridici panely
Jobs, Inbox, Clients a Pending stoji nad obema drahami; vysoky bocni
obsah uz pod nimi nevyrabi prazdne mezery.

## Nalezy review a opravy

- Stare styly prebijely neumorfni stiny. Opraveno poradi obou sestaveni
  a specificita sdileneho materialu.
- `display: block` na nove karte prebijel `hidden`. Vyslovna ochrana
  atributu zabranuje prazdnemu bloku Contributions i uniku jinych stavu.
- Rucni termin follow-upu se nepromital do Calls na Home a Pending.
  `dnesObvolat()` respektuje platny rucni termin, nevypisuje budouci
  kontakty a zaradi dnesni kontakt i pred sedmym dnem od odeslani.
  Kose stari nabidek se dal pocitaji samostatne. Uzavrene nabidky jsou
  vynechane, neplatny termin pouzije automaticke pravidlo. Regrese je
  soucasti `preview/projdi.js` a pouziva jeho existujici docasna data.
- First run obcas pretekal behem stridani slov. Ma stabilni wordmark.
  Sign in usetril misto nad logem pri zachovani cilu tlacitek 44px.
- Nove stiny zviditelnily nesoustredne rohy vnoreneho ovladani. Rohy
  docku, segmentu, nabidek a karet odpovidaji odsazeni rodice.

## Rozsah review

Overuje se webova PWA, jeji prazdne stavy a existujici testovaci data.
Zive leady nebyly hromadne zmeneny ani osloveny. Puvodni zadani uprednostnilo review pred neurcitym pridavanim funkci.
Nasledujici zadani doplnilo novou kompozici, mensi menu, ikony a grafy. Nevznikl novy
backend, import ani zmena pristupu k uzivatelskym datum.

Pouzite skilly: frontend-design, graphify a projektova pravidla Surface,
stavby, bran, autorstvi a obsahu bez fikce. Taste-skill a awesome-design
nebyly mezi dostupnymi ani dohledanymi mistnimi skilly; jejich pouziti
se netvrdi. Prace probehla bez subagentu.

## Kompozicni snimek noveho materialu

Stary snimek kompozice popisoval predchozi material. Zamerne zmeny jsou:
tri sdilene recepty hloubky, ovladace 13/20 a rohy odvozene od odsazeni,
Home se souhrnem a ctyrmi cestami, plnosirkove ridici panely seznamu.
Proto se na konci vizualni vlny kompozicni snimek premeri dodanym
`KOMPOZICE_ZNOVU=1`. Nemeni se tvrde prahy kontrastu, geometrie, shody,
preteceni ani dotykovych cilu. Snimek rozestupu se neuvolnuje: proti
puvodnimu stavu prosel bez zhorseni. Rohatka preteceni se neuvolnuje.

Toto premereni netvrdi splneni vsech idealnich kompozicnich hodnot.
Pocet prokladu a hustota zustavaji v nekterych starsich rozsahlych
pohledech mimo ideal popisovany branou. Tyto diagnostiky jsou v logu;
nejde o chybu vypoctu, ztratu dat ani prekryti ovladani.


## Doplneni podle reference Whop

- Bocni navigace ma klikaci znacku pro navrat na Overview a samostatne
  cesty Clients, Pipeline, Pending a Calendar. Respektuje vypnute moduly
  a neopakuje je, pokud uz jsou ve ctyrech osobnich slotech.
- Menu na mobilu a v galerii ma cil 44 x 44px. Jeho vnitrni znacka
  ma schranku 20px, zobrazenou v meritku 0.7. Gesta a popisek zustavaji.
- Home ma sestimesicni sloupce zaplacenych prijmu z D.rok() a vyhled
  zustatku z D.vyhled(). Nepridava vlastni obchodni vypocet. Nulovy
  prijem nema falesnou vysku; zaporny sloupec je srafovany a vysvetleny.
  Neznamy zustatek neni nula a nenese vymyslenou predpoved.
- Presne castky a mesice jsou pristupne v rozbalovaci tabulce hodnot
  na telefonu, mysi i klavesnici. Graf ma slovni pristupny popis.
- Sedm dni agendy ma dnesni den a tecky pouze u skutecnych udalosti.
  Ikony oznacuji prijmy, vyhled, fronty, kalendar a pracovni odkazy.
- Animace grafu, rozbaleni hodnot a odezva ikon doplnuji existujici
  prechody pohledu a ovladacu. Zadne nove nekonecne animace ani zavislosti.
  Reduced motion vypina pohyb i prechody.
- Inspiraci je uzivatelem zadana organizace pracovniho prostoru Whop.
  Verejny web byl otevren jako reference; soukromy Whop dashboard
  nebyl prihlasen ani kopirovan. Papayai zachovava vlastni typografii,
  monochromaticky neumorphism a oblasti osobniho businessu.

Regresni zkouska navic overuje shodu obou grafu s datovymi vlastniky,
sedm dni agendy, konecne souradnice grafu pri zadanem zustatku a skryti krivky bez nej.
Zachovava dosavadni konvenci datove vrstvy: nezadany nebo nulovy
zustatek nema predpoved. Pouziva dosavadni data brany projdi.
Prohlizec overuje i velikost a vystredeni menu, jeho otevreni a
rozbalovani presnych hodnot.


## Reference kompozice a naklady overeni

Po celem dvouprchodovem mereni materialu se zmenila jen kompozice
Home. Finalni reference Home se proto meri dvakrat samostatne.
Zapisovac kompozice pri vyberu jedne obrazovky zachovava ostatnich
39 referenci; chybejici mereni je chyba, nikoli duvod vynechat zaznam.
Zadny prah kontroly se nezvysuje. Hustota noveho prehledu je mensi
zamerne, podle pozadavku na vzdusnost. Mezera 24px i sirka grafu jsou
zamerna nova kompozice, nikoli skryte preteceni. Typografie Home ma
sest velikosti; prispevkovy graf muze pridat vlastni proklad.

Plny beh preteceni z materialove vlny doplnila oprava dvou rohu
Driver a Pending a jejich uspesne cilené premereni. Nova Home
kompozice je znovu merena ve vsech ctyrech kombinacich a trech
sirkach. Puvodni rohatky preteceni a rozestupu se neuvolnuji.

## Vysledky overeni

Finalni aplikace: SHA-256
`c2725b4d905a3c918542e4e1c679ef67059f3df5a4632ee7fd64b3badceafc91`.

| Overeni | Vysledek | Log v mistnim /tmp |
| --- | --- | --- |
| Build | proslo, obe sestaveni | papayai-workspace-build.log |
| Funkce a prazdne stavy | 65 ukonu, 0 selhani, 0 chyb konzole | papayai-workspace-projdi-final.log |
| Galerie | 43 obrazovek, 0 problemu, 0 kontrastnich vad | papayai-workspace-check.log |
| Stolni rozlozeni | 400 mereni, 0 problemu, 0 rozdilu povrchu | papayai-workspace-stul.log |
| Prisna shoda | vsechny obrazovky, 0 rozdilu; po uprave sazby znovu Home, 0 rozdilu | papayai-workspace-shoda-all.log, papayai-workspace-shoda-home-final.log |
| Neumorfni kontrakt | 160 variant, menu, hidden, focus, reduced motion a presne hodnoty prosly | papayai-workspace-contract-final.log |
| Preteceni Home | 4 kombinace, 3 sirky, oba stavy, 0 nalezu | papayai-workspace-pretek-home-final.log |
| Rozestupy | cely material bez zhorseni; nova Home bez zhorseni | papayai-neu-mezery-final.log, papayai-workspace-mezery-home.log |
| Kompozice | cele dvouprchodove mereni materialu, finalni Home dvakrat a kontrola bez zhorseni | papayai-neu-kompozice-baseline.log, papayai-workspace-kompozice-final.log |
| Hunter, Tym, SEO | vse proslo v materialove vlne, tyto casti se potom nemenily | papayai-neu-hunter.log, papayai-neu-tym.log, papayai-neu-seo.log |
| iOS obal a Store | obe kontroly prosly, obal se potom nemenil | papayai-neu-ios.log, papayai-neu-store.log |

Cela matice geometrie byla zmerena pred poslednim sjednocenim sazby
Home; po nem se znovu meri prave Home, jeho preteceni, shoda a
neumorfni kontrakt. Nejde o tvrzeni, ze kazdy log nese stejny hash.
Finalni prohlizecovy kontrakt overuje take cestu Set balance do Settings.
Posledni uprava galerie jen opravuje historicke poznamky o offline
datech a materialu. Nove JS zavislosti ani subagenti nebyli potreba.

AST graf byl aktualizovan bez API. D11 a odkaz na review byly ulozeny
do pameti grafu; placeny semanticky pruchod dokumentu se nespoustel.
