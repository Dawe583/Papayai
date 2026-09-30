# Rozhodnutí k Liquid Glass rebuildu, 7. zari 2026

David schvalil vsechny hranice z `docs/rebuild/audit.md` a naridil praci
podle master promptu. Kazde rozhodnuti nize plati od tohoto data. Kdyz se
novejsi mereni nebo kod rozchazi se starsim dokumentem, plati novejsi stav.

## D1. Design: jeden jazyk Liquid Glass

Skeuomorfismus a Surface konci jako vychozi i jako prepinatelna kuze. Svetlo
a tma zustavaji, ale obe jsou Liquid Glass, ne dva systemy. Stary skin se
maze az ve chvili, kdy ekvivalentni Liquid Glass pokryti existuje a brany
jsou zelene. Do te doby zadna vizualni regrese.

## D2. Stack: skrticí migrace, vanilla zustava funkcni

Cilovy smer je React + TypeScript + Vite, ale vanilla appka zustava
funkcni a zelena, dokud nova vrstva neprojde branami. Poradi: design
system a tokeny nejdriv, pak novy shell, pak plochy jedna po druhe. Stara
plocha zustava dosazitelna, dokud neni nova overena. Zadny velky tresk.

## D3. Vetev

Rebuild bydli ve vetvi `feat/papayai-liquid-glass-rebuild`. Na `main`
jde jen overeny milnik. Spor `main` vs `version2` je timto uzavren pro
rozsah rebuildu: rebuild ma vlastni vetev.

## D4. Data a bezpecnost patri do samostatnych kroku

Oprava cteci politiky `povoleni`, stavovy stroj follow-upu, tagy v DB,
provenance a audit, importni ledger: kazde zvlast, kazde se zalohou a se
souhlasem pred spustenim. Migrace jen dopredne, zadny DROP bez zalohy.

## D5. Synx import je blokovany na zdroji

Bez citelneho zdroje zadne mapovani a zadny import. K odblokovani staci
read pristup k repu, nebo schema dump plus 2 az 3 anonymizovane vzorky.
Hranice zustava: pouze lead zaznamy, nikdy projekty, objednavky, faktury,
ukoly, samostatne kontakty, organizace, analytika, automatizace, chat.

## D6. Tym zustava solo, dokud neni novy bezpecnostni model

Multi-user RLS, role a vlastnictvi se navrhuji zvlast a mimo vizualni vlny.
`kdo` zustava filtrem na displeji, ne hranici. Serverove odesilani mailu
se nezavadi, CRM zustava u sablon plus mailto.

## D7. Obrazovky: mapa slouceni ke schvaleni

Cil je nejvyz 15 ploch v nove informacni architekture. Ktere z dnesnich
40 obrazovek zaniknou, se predklada ke schvaleni pred jejich rusenim.
Zadne ruseni naslepo.

## D8. Pohyb a pristupnost podle promptu

`prefers-reduced-motion` se respektuje, cil 44px, focus a klavesnice zustava
v branach. Starsí doktrina pohybu vsude je timto prepsana.

## D9. Brany se pridavaji, ne povoluji

Stavajici brany (`build.py`, `check.js`, `projdi.js`, `stul.js`, `shoda.js`,
`pretek.js`, `nasucho` skripty, `fikce.py`) musi byt zelene po kazdem kroku.
S Reactem pribudou typecheck, lint a format. Limity se jen zprisnuji.

## D10. Neumorphism je jediny jazyk, glass konci (7. zari 2026, druhy prikaz)

David naridil: pryc Liquid Glass, cela appka neumorphism, uplne jina
kompozice, nove logo, tlacitka a ikonky, minimalisticke, nesmi to
vypadat ani priblizne jako predtim. Cizi UI knihovny se do repozitare
nedavaji (staticky build, brany, doktrina): komponenty se pisou do
vanilly podle vyzkumu (shadcn/Radix/MUI vzory jako predloha, ne kod).

Vyjimka z rohatky stinu: neu hloubka zije v box-shadow (svetlo
shora zleva, tmavy stin dole vpravo), takze recepty `neu-*` v
`preview/neu.css` jsou vedome mimo zebrik ELEVACE_SKLO. Strop
STROP_MIMO se po dokonceni premeri a zapise podle skutecnosti, dolu
uz jen klesa. Vse ostatni (kontrast textu 4.5:1, zadna fikce, zadne
ruseni tras, zadne migrace bez souhlasu) plati dal. Tucny inkoustovy
text, viditelny focus ring, zamacknuti jako inset plus stav, primarni
akce plna cerna: stin nikdy nenese vyznam sam.

## D11: Pracovni plocha podle doplneneho zadani, 8. zari 2026

Uzivatel chce mensi stredove menu, rozlozeni inspirovane Whopem,
vice ikon a datovych grafu, vzdusne boxy a minimalisticky celek.
Neumorfni material z D10 zustava. Home ma dvojici prijmy a vyhled,
ctyri denni fronty, vizualni tyden a pracovni odkazy. Bocni navigace
ma dalsi prime cesty k businessu a znacku pro navrat na Home.
Mobilni menu ma zasah 44px a podstatne mensi vnitrni znak.

Grafy prebiraji skutecna data vlastniku Cash a Runway. Prazdne stavy
nevyrabeji aktivitu. Animace odpovidaji ukonu nebo vykresleni grafu,
nemaji nekonecnou smycku a respektuji reduced motion. Podrobnosti
zmen a overeni: [neumorphism-review.md](neumorphism-review.md).

## D12. Neumorphismus je vychozi, Liquid Glass je druha kuzi (27. zari 2026)

Vlastník znovu otevrel design po D1 i D10 a rozhodl takto:

1. VYCHOZI KUZE JE NEUMORPHISMUS. A JE TO PRAVE TRIDA `plochy` - pozor na
   pojmenovani, ktere lze obrat v opak. `preview/neu.css:47` ma
   `body.plochy .screen { background: var(--neu-bg) }`, takze `plochy` JE
   skeuo. `plochy` znamena "plocha bez skla", tedy vycvakla plocha.
   Surface je opak: `preview/etalon.css:1165` rika u `body.plochy
   .material`, ze tam sklo rusi a stavi plnou plochu. Do 27. zari 2026 se
   trida pridavala v `app.js:2293` bezpodminecne, takze prepinac v UI
   neexistoval a jedina z dostupnych kuzi byla Surface.
2. DRUHA KUZE JE LIQUID GLASS, udelana presne podle Apple HIG ze
   https://developer.apple.com/design/ . HIG je jediny zdroj, nikdo jiny.

DVOUJAZYCNOST JE ZAMYSLENA. D1 rikal "jeden jazyk" a D10 "glass konci";
D12 rika, ze oboji plati narove.

| Kuzi | Soubor | Trida na body | Stav |
| --- | --- | --- | --- |
| Neumorphismus | `preview/neu.css` | `plochy` | VYCHOZI |
| Liquid Glass | `preview/liquid-vrstva.css` + `preview/design-system.css` | `plochy liquid` | PREPINATELNA |
| Surface | `preview/etalon.css` | bez `plochy` | legacy fallback, v UI nevybiratelny |

CO SE TIM ZMENI TECHNICKY:
- Puodni implementacni zapis pouzival `if (n.plochy !== false)`; jeho
  opravu a duvod zachycuje oprava D12 nize. Vzhled prepina samostatne `liquid`.
- Prepinač v UI nesmi byt mrtevý radek. Dnes `13-nastaveni.html:718-721`
  byl text bez ovladace a `data-klic="plochy"` v UI nebylo nikde (0 vysledku).
  Dnes uz je to skutecny `<button class="q-vypinac" data-klic="liquid">`
  vedle pesti existujicich pack.
- Klic `liquid` je v `data.js` ZARIZENI_KLICE. Bez jmena v tomhle seznamu
  se hodnota NEulozi - `doZarizeni()` prepisuje jen tyhle klice, takze by
  volba po restartu zmizela.

SKLO PLATI POUZE PRO VRSTVU OVLADANI A NAVIGACE (dock, lista, toolbar, tab
bar, prepinac, plovuci tlacitko, prekryvne menu). Obsah karty, radky,
tabulky a texty zustavaji bez skla. HIG, doslovne:
"Don't use Liquid Glass in the content layer." Sklo je bezbarve, protoze
HIG rika "By default, Liquid Glass has no inherent color". Jev 1.13 dne
27. zari to potvrdil: 0.38 pro variantu "HIG dovoluje sklo na obsahovych
kartach" - tedy ne.

Kazde sklenene pravidlo ma `prefers-reduced-transparency: reduce` a
`prefers-contrast: more` vetev. To neni volitelne.

## Oprava implementace D12: plochy je pevny zaklad

V testu na 3008 CSS px se prokazalo, ze stara lokalni hodnota
`plochy=false` vypne tridu zakladni kuze. `.console-layout` se tim zmensil
z 2664px na 564px a hlavni sloupec z 1938px na 196px; zaroven neplatily
selektory `body.plochy.liquid`, takze prepinac skla vypadal mrtvy.

`nastavRezimy()` proto vzdy nasazuje `body.plochy`. Hodnota `plochy` ve
starem ulozisti zustava kvuli kompatibilite, ale uz neurcuje kuzi; pouze
`liquid` prepina nepovinny material ovladani a navigace. Jde o opravu D12,
ne o treti uzivatelsky vzhled.

D10 ZUSTAVA V PLATNOSTI TAM, KDE D12 NEROZHODNE: zadna cizi UI knihovna,
zadna fikce, zadna ruseni tras, stin je vzdy token, kontrast textu 4.5:1.

STAV LG PRIMITIV, ZMERENO 27. ZARI 2026 (po D12):
`preview/design-system.css` ma 12,8 kB a 8 LG trid. ZMERENA pouzitelnost
v markupu (screens/ + moduly/):

| Trida | V CSS | V markupu |
| --- | --- | --- |
| `.lg-chip` | 3 | 12 |
| `.lg-card` | 3 | 0 |
| `.lg-btn` | 8 | 0 |
| `.lg-input` | 4 | 0 |
| `.lg-empty` | 3 | 0 |
| `.lg-error` | 4 | 0 |
| `.lg-loading` | 3 | 0 |
| `.lg-safe` | 3 | 0 |

Takze z osmi LG trid je ZIVA JEDNA. Zbytek je ve slovniku od 7. zari a
nikdy nebyl pouzity. POZOR NA POJMENOVANI: `lg-akce`, `lg-jmeno`,
`lg-radek`, `lg-vedle`, `lg-popis`, `lg-projekt`, `lg-sub` NEJSOU LG
primitiva, jsou to ceske tridy pro text, v design-system.css maji nulu
shod. Prefix lg- nestaci k identifikaci, takze odhad "LG se pouziva 27x"
byl chybny.

`neu.css:48` drive obsahoval `.lg-card` v seznamu neskeu ploch, coz by pri
jednom pridani tridy hodilo skleneny material do content layeru v rozporu
s HIG. Dnes tam neni, s komentarem proc.

ZIVA LG VRSTVA JE `preview/liquid-vrstva.css` (269 radek, 16
backdrop-filter pravidel) na prepinaci liquid. Zmereno v prohlizeci: 40
sklenenych ploch po zapnuti, 0 pred zapnutim.

Faze A planu podle Apple HIG, 29. zari 2026. Dvanact otazek pro vlastnika
z `docs/apple-plans/README.md:341-403` dostalo cislo. Sest je rozhodnuto,
sest zustava otevrenych a kazde otevrene ma v zapisu varianty, co stoji
proti cemu a co by je rozhodlo. Nic rozhodnuteho neni vymyslena
preference: je to bud vykaz vlastnika, nebo vec, ktera uz lezi v kodu.

Cisla `soubor:radek` jsou overena 29. zari 2026 proti pracovnimu stromu
commitu `0e30b29` plus necommitnute zmeny v `preview/` a `prime/`.

## D13. Faze A je zapsana, sest z dvanacti rozhodnuto, sest otevreno

Krok 1 v `08-principles.md:567-569` znel "zapsat rozhodnuti, nove cislo v
`docs/rebuild/decisions.md`". Toto jsou ta cisla. K mape porovnej blok
"Faze A. Z 12 rozhodnuti vlastnika neni zapsane ani jedno"
(`docs/apple-plans/README.md:230-234`), ktery plati do dneska.

| Bod faze A | Co je | Zapis | Stav |
| --- | --- | --- | --- |
| 1 | zapsat rozhodnuti | D13 | ROZHODNUTO |
| 2 | ktera vetev se zavira | D14 | ROZHODNUTO |
| 3 | zustane prepinac Liquid Glass v UI | D15 | OTEVRENO |
| 4 | `user-scalable=no` | D16 | ROZHODNUTO |
| 5 | obsah pod listou | D17 | OTEVRENO |
| 6 | kam systemove barvy | D18 | ROZHODNUTO |
| 7 | co s plochou kuzi | D19 | OTEVRENO |
| 8 | zebrik mezer s pulkroky, nebo bez | D20 | ROZHODNUTO |
| 9 | dve sirky listy, nebo jedna | D21 | ROZHODNUTO |
| 10 | tri veci, ktere musi byt zamerne | D22 | OTEVRENO |
| 11 | kolik obrazovek v Indexu | D23 | OTEVRENO |
| 12 | ikona vrstvena, nebo raster | D24 | OTEVRENO |

ROZHODNUTO JE TO, CO NEMENI, CO CHCE VLASTNIK VIDET ANI UDELAT, NEBO CO
UZ LEZI V KODU. OTEVRENO JE TO, CO MENI, CO CHCE VLASTNIK VIDET NEBO
UDELAT. Rozhodnuto ma byt resitelne bez preference; otevrena otazka musi
mit aspon dve reale varianty a svedek, ktery by ji rozhodl.

## D14. Liquid Glass z main pryc, neumorfismus do vetve `neumorphism` (29. zari 2026)

OPRAVA ZDROJE: prvni cast nadpisu a jeji vyklad jsou chybne. Puvodni
zprava vlastnika chce main idealne v Liquid Glass, ne Liquid Glass z main
odstranit. Viz D26 nize. Tento oddil zustava jako zaznam chyby predani,
neni souhlas s odstranenim Liquid Glass z main.

Vlastnik rozhodl: Liquid Glass z `main` odchazi, neumorfismus se umistuje
na vlastni vetev, ktera uz existuje. V repu to nebylo zapsane nikde.

FAKTY, KTERE ROZHODNUTI DOSOUDUJE:
- Vetev `neumorphism` existuje lokalne na commitu `f0569a9` a v seznamu
  dalkovych vetvi neni, tedy neni pushnuta. Obsahuje `preview/neu.css`,
  `preview/skeu-test.js`, `preview/neu-nasucho.js`, `docs/material.md`
  a take `preview/liquid-vrstva.css`.
- `main` tyhle ctyri soubory stale: `preview/neu.css`,
  `preview/skeu-test.js`, `preview/neu-nasucho.js`, `docs/material.md`.
  Presun z nich popisuje `08-principles.md:581-583` (krok 4) a
  `08-principles.md:601-602` (krok 8).
- Vetev `feat/papayai-liquid-glass-rebuild` existuje taky, ma dalkoveho
  protejsku a je o 8 commitu pred svym dalkovym protejskem. D12 ji od 27.
  zari 2026 neguje.
- Zmena neni provedena. V pracovnim strome lezi sedm necommitnutych
  souboru `preview/apple-gate-*.cjs`, z nichz sest je bran registrovanych
  na `prime/brany.js:161-171`; cesta, kterou sdileji, je
  `preview/apple-gate-journey.cjs` (`prime/brany.js:159`). Prepnuti
  vetve je zahodi, dokud nejsou zapsane.

TOTO NEROZHODUJE A NESMI SE Z TOHO NIC VYVOZOVAT: D12 delala vychozi kuzi
neumorfismus s tridou `plochy` (D12, `:98-105`). Toto rozhodnuti rika, ze
neumorfismus z `main` odchazi. Co na `main` po tom zustane jako vychozi
kuze, v tomhle zapisu rozhodnuto neni. D12 plati tam, kde ho tohle nemeni,
a zmeni ho az jine, dosud neexistujici rozhodnuti.

## D15. Prepinac Liquid Glass v UI: OTEVRENO

Promysleno, nerozhodnuto. Nikdo to dosud nerozhodl.

Dnes je to skutecny ovladac, ne mrtvy radek:
`preview/screens/13-nastaveni.html:725` ma
`data-akce="packa" data-klic="liquid"`, brana `liquid-zapnuti` ho hleda na
`preview/liquid-zapnuti.cjs:86` a `:185` a co si koupi popisuje na
`preview/liquid-zapnuti.cjs:10`. D12 ho oznacuje za druhou kuzi
(D12, `:106`).

- A, nechat. Prepinac zustava, brana `liquid-zapnuti` bezi dal, kdo chce
  sklo, si ho zapne.
- B, zrusit. `01-materials.md:1230-1237` (krok 11) rika, ze po kroku 10
  druha kuze neexistuje, takze prepinac zmizi, brana se prepise a
  `preview/vzhled-test.js:338` a `:435` se prepisou.

Rozdil: A drzi v UI treti uzivatelsky vzhled, coz D12 jednou odmitla a
oznacila za opravu, ne za treti vzhled (D12, `:148-150`). B to odstrani,
ale zavre cestu ukazat sklo bez zmeny kodu.
Co by rozhodlo: D14. Dokud neni rozhodnuto, kam sklo z `main` odchazi, neni
co prepinat, a tato otazka je predcasna.

## D16. `user-scalable=no` uvolneno, priblizeni jde (29. zari 2026)

Rozhodnuti vlastnika: uvolnit, priblizeni ma fungovat. Duvod neni vkus,
ale to, co z kodu da vypocitat.

1. `preview/app.css:28-37` pise doslova, ze `touch-action: pan-x pan-y` na
   `html` (`:29`) a dvouprstovy `touchmove` s trojici gesturestart byly
   ctvrta a pata vrstva a blokovaly jedine stipnuti a dvojite tuknuti,
   nic jineho. Podle Pointer Events se povolene chovani pocita jako prunik
   hodnot od zasazeneho prvku k dokumentu, takze ten prikaz zhasinal zoom
   napric celym dokumentem a nenesl nic dalsiho.
2. Posouvani stranky brani `touch-action` vubec, ve trech nezavislych
   vrstvach: `preview/app.css:46-48` je `html { overflow: hidden }`,
   `preview/app.css:49-52` je `body.app { position: fixed; inset: 0 }` a
   `preview/app.css:53-56` je `overscroll-behavior: none`. Zadna z nich neni
   o zoomu.
3. JavaScriptova vrstva existovala jen jako pojistka pro blok zoomu.
   `preview/app.js:2177-2193` to pise doslova a jmenuje obe odstranene
   casti, vetev `if (e.touches.length > 1) { e.preventDefault(); return; }`
   a posluchace na `gesturestart`, `gesturechange` a `gestureend`. Zbyva
   jedno pravidlo na `preview/app.js:2213-2216`: dva prsty nebo vic vraci
   bez `preventDefault` a zbytek zahazuje jen tah, ktery nezacal v zadne
   rolovaci schrance.

CO Z TOHO PLYNE V REPO:
- Viewport se sklada bez zamezu: `preview/build.py:1579` je
  `width=device-width, initial-scale=1, viewport-fit=cover`, sestavene na
  `index.html:22`. Neni tam `maximum-scale` ani `user-scalable`.
- Brana `accessibility` ted tvrdi opak.
  `preview/accessibility-nasucho.cjs:51` a `:52` zakazuji
  `user-scalable=no` a `minimum-scale`, `:53` a `:54` nechaji
  `maximum-scale` jen kdyz je 2 nebo vic, `:59` vyzaduje na koreni a na
  tele `pinch-zoom` nebo `auto`. Druhy test na `:62` ponechava stit desky.
- Popis brany v manifestu je zastaraly a musi se prepsat:
  `prime/brany.js:75` stale stoji "built: reduced motion and mobile zoom
  lock". Plan to nazval na `prime/brany.js:76`, dnes je to o pet radek jine.

OVERENO, ZMERENO 29. ZARI 2026:
- Brana `accessibility` prochazi devet tvrzeni z deviti, drive sedm z deviti
  (`tasks/todo.md:2117` je posledni zapsane mereni stareho stavu). Devet
  mist, ktera se spousti, je `preview/accessibility-nasucho.cjs:49`, `:50`,
  `:51`, `:52`, `:59` nad kazdym z korene a tela, tedy dvakrat, a `:72`,
  `:73` a `:77` ve druhem testu. Podminkove tvrzeni na `:53` a `:54` se
  nespousti, protoze viewport `maximum-scale` vubec nema.
- Vnitrni rolovani `.stage` (`preview/app.css:216-217`,
  `overflow-y: auto`) overeno skutecnym jednoprstym CDP tahem: `scrollTop`
  sel z 0 na 135.
- Pripnuta deska overena: jeden prst na `document.body` vraci
  `defaultPrevented` true a `scrollX` i `scrollY` zustaly 0; dva prsty
  vraci `defaultPrevented` false, takze gesto zvetseni prochazi. To je
  presne to, co brana drzi na `:72` a `:77`.

ZBYTEK, KTERY OVERENY NENI: zda se na skutecnem dotykovem displeji
opravdu zvetsuje. Bezhlavy Chromium z syntetickeho dotykoveho vstupu CDP
stipnuti neprovede, sonda byla overena a vratila null, a ten null meri
stroj, ne aplikaci. Odebrani `touch-action` tedy stoji na argumentu
specifikace, ktery je ve vlastnim komentaru souboru, a je to zduvodneni,
ne mereni.

ZMENA TVARU V JAVASCRIPTU, KTEROU JE TREBA ZAPSAT: prvni pokus vetev
`e.touches.length > 1` smazal cely, a tim ji pohlta pojistka tahu desky,
protoze chod `schrankaPod()` zastavuje na `document.body`
(`preview/app.js:2062-2069`) a prst na tele tedy neni v zadne rolovaci
schrance. Konecny stav je propust, `preview/app.js:2214` je
`if (e.touches && e.touches.length > 1) return;`, tedy ta podminka se
stejnym znamenkem, opacnym.

## D17. Obsah pod listou, nebo ne: OTEVRENO

Promysleno, nerozhodnuto. Je to jedine misto, kde Papayai dela neco, co
Apple vyslovne nedela.

Dnes prosvita jen pozadi. `preview/console.css:307` dela listu plovouci,
fixovanou a s vlastnim rolovanim, takze obsah pod ni neni vodorovne
rolovatelny.

- A, vodorovne rolovani pod listou. Vyjde z `sidebars` ostrejsi vetu, ktera
  mluvi o obsahu, ne jen o pozadi. Cena: nova trida G v brane `pretek` a
  brana `stul` meri `pretec` 0, takze rolovani pod listou nesmi udelat
  vodorovne rolovani dokumentu. Je to nejvetsi prace z deseti kroku
  (`02-layout.md:1275-1283`).
- B, efekt prodlouzeni pozadi. Levnejsi a neporusi dnesni geometrii,
  ale neplni tu ostrejsi vetu.

Co by rozhodlo: mereni, kolikrat se na stole mrizka a graf opravdu
oriznou o hranu listy. Bez nej je to preference.

## D18. Kam systemove barvy: varianta A, jen semanticke nazvy (29. zari 2026)

Rozhodnuto, protoze jde o pojmenovani a organizaci tokenu, ne o to, co
chce vlastnik videt. Hodnoty v repu se tim nemeni.

`04-color.md:696-698` popisuje variantu A, vlastni hodnoty a semanticke
nazvy jako `text/primary`, a doporucuje ji. B (`:699-700`) by kopirovala
cisla z Appleho tabulky, ktera je obrazky, a porusila by "Avoid
hard-coding system color values in your app". C (`:701-703`) by pouzila
`light-dark()` na systemovych barvach CSS, coz neni `systemColor()`, neni
to zdokumentovane Applem a bude se to menit. Web nema `UIColor.label`
(`04-color.md:690-695`).

Zapis: tokeny nesou semanticke jmeno a vlastni hodnotu. Zadne systemove
cislo, zadna shoda na `CanvasText` a `Canvas`, zadna tabulka opsana z
obrazku.

## D19. Co s plochou kuzi: OTEVRENO

Promysleno, nerozhodnuto. Meni, co vlastnik vidi, takze to neni
autorska volba.

Plocha kuze dela stav monochromaticky: `preview/surface.css:117` az `:119`
prepisuje `--uspech`, `--varovani` a `--pozor` na `#303030`, `#ededed` a
`#181818`, `preview/surface.css:129` az `:131` v noci na `#e5e5e5`,
`#303030` a `#ffffff`. Blok `body.plochy` je `preview/surface.css:110-124`
a `body.plochy.skin-noc` `preview/surface.css:125-132`.

Rozpor je mezi dvema vetami Apple a je zapsany v `04-color.md:524-536`:
`materials#Standard-materials` ("Avoid selecting a material or effect
based on the apparent color it imparts") tomu vyhovuje,
`accessibility#Vision` ("Offer visual indicators, like distinct shapes or
icons, in addition to color") ne. Krok, ktery nesmi jit pres branu bez
odpovedi vlastnika, je `04-color.md:685-686`.

- A, nechat monochromaticky a pridat druhy signal, ktery neni barva.
  Splni Vision, ale meni kazdy prvek, ktery v ploche kuzi stav kresli.
- B, nechat ciste monochromaticky a zapsat to jako vedomou vyjimku s
  citaci na materials. Nic se nemeni a v repu zustane vyjimka, kterou
  dnes nema zmerit nikdo.

Co by rozhodlo: pocet prvku, ktere v ploche kuzi stav skutecne kresli.
Bez nej je cena varianty A jen odhad.

## D20. Zebrik mezer: sest hodnot, bez pulkroku (29. zari 2026)

Rozhodnuto. Je to organizace tokenu a jeji brany, ne preference o tom,
jak ma appka vypadat.

Dnes je zebrik sest hodnot, `preview/etalon.css:207-212`: 8, 16, 24, 40,
48 a 72, kazda s poznamkou, kolikrat je `--u`, tedy jednotky 8.
`docs/03-design.md:279-292` to vyhlasuje za doktrinu: kazdy krok je
nasobek osmi.

Brana nese stejna cisla doslova: `preview/kompozice.js:386` je pravidlo 2
s latkou "nula mezer mimo 8/16/24/40/48/72" a s nulovou toleranci.

PROC NE DESETISTUPNOVY ZEBRIK Z `02-layout.md:1259-1265` (krok 7):
- Mereni v `02-layout.md:124-140` na 1440 pres 41 pohledu nese 43 ruznych
  hodnot, na zebriku lezi 6, mimo je 37. Nejpouzivanejsi mimo: 10 (2 187
  uziti), 12 (1 407), 18 (500), 14 (399), 28 (226), 20 (27), 22 (27).
- Deset hodnot by legalizovalo 12 a 28. 10 s 2 187 uzitimi, 14 se 399 a 18
  s 500 by porad zustaly mimo zebrik, takze brana by stejne hlasila.
- Deset hodnot zrusi nasobek osmi, ktery drzi jednotka mrizky, a stoji
  2 687 uziti ze dvou zapisu.

Zapis: zustava sest hodnot a nasobek osmi. Pulkroky se neprijimaji.
Hodnoty mimo zebrik se premapuji na nejblizsi hodnotu zebriku, nejvetsi
pocet uziti prvni, a to je jina prace, nez kterou tento zapis resi. Brana
`kompozice` pravidlo 2 nemeni zadnou svou cast. Nic, co vlastnik uvidi,
se tim nemeni.

## D21. Lista ma jednu sirku, 264 bodu (29. zari 2026)

Rozhodnuto a uz to lezi v kodu, bez zapisu. V pracovnim strome a
necommitnute (git status 29. zari 2026), takze tu neni tvrzeni, ze je to
zelene.

`preview/app.css:812` je `--lis: 264px` a komentar na
`preview/app.css:802-811` rika proc: driv to byly dve hodnoty, 240 bodu do
1279 a 264 od 1280, takze okno o jeden bod sirsi posunulo cely obsah o 40
bodu doprava; bere se 264, protoze to je sirka, na kterou je dnes
postavena lista na 1280 a vys, a z uzsi hodnoty se zadny popisek nevejde
ven.

Ctyricet zustava v jinem tokenu a nesmi se s listou plest: token
`--bok-sirka` na `preview/app.css:794` je seznam modulu a ma 240 bodu.
`docs/03-design.md:104` ukazuje na `app.css:351`, coz je zastarale. Totez
`docs/03-design.md:96` ukazuje na `etalon.css:104` az `:109`, kde dnes
nebyva; zebrik je na `preview/etalon.css:207-212`.

Brana, ktera to pustila, je taky zapsana: `preview/stul.js:339` meri pet
sirek `[1024, 1194, 1280, 1440, 1920]`, takze hranice 1279 a 1280 v ni
neni a skok o 24 bodu nemohl videt. To je mezera v mereni, ne chyba
mereni (`02-layout.md:756-777`).

## D22. Tri veci, ktere musi byt rozhodnuty zamerne: OTEVRENO

Promysleno, nerozhodnuto. Vsechny tri meni, co vlastnik uvidi nebo muze
udelat.

1. ODZNAK. Dnes `.q-odznak` (`preview/knihovna.css:741`) visi na polozce
   menu (`preview/screens/02-nabidka.html:20`) a v nadpisu hromadky
   (`preview/screens/11-hromadka.html:206`), nese akcent
   (`preview/knihovna.css:763`) a `preview/shoda.js:322` ho pocita mezi
   stitky. Apple odznak definuje na zalozce a pise "Reserve badges for
   critical information". Varianty: omezit `.q-odznak` na zalozku
   (`06-components.md:882-887`), nebo nechat a zapsat vyjimku. Rozhodnout
   musi i barva: Papayai je cernobily, takze odznak neni cerveny, coz je
   jednoznacna veta Apple (`06-components.md:1003`).
2. `.q-bocnice`. Dnes existuje jako kod bez uzivatele
   (`preview/knihovna.css:3275`). Varianty: do konzole vedle
   `.console-aside` (`preview/console.css:33`) jako skutecna navigace
   (`06-components.md:896-900`), nebo z knihovny ven
   (`06-components.md:981`).
3. TAH OD HORNI HRANY. Dnes otevira hledani (`preview/app.js:2032`) a
   hledani ma jeste dve cesty, lomitko `/` (`preview/app.js:2250`) a
   tlacitko v boku rozcestniku. Plan to nazyva nejvetsim a nejmene
   jistym zasahem (`09-patterns.md:832-838`). Varianty: horni hrana
   obnovuje data, nebo se tah zrusi a necha ho systemu.

## D23. Kolik obrazovek ma byt videt v Indexu: OTEVRENO

Promysleno, nerozhodnuto.

Dnes stoji v `preview/screens/13-nastaveni.html:1196` doslova `22 screens`
a tentyz uzel prepisuje `preview/moduly/50-system.js:1385` z
`D.pocetObrazovek()`. Registrace `OBRAZOVKY` na `preview/build.py:180` ma 41
polozek. `22 screens` je tedy jedine prokazatelne nepravdive tvrzeni
v repu (`docs/apple-plans/README.md:203-205`).

- A, 41. Cislo je pocet, ktery umi rict registrace, a zapis ho nepise.
- B, cislo zamerne mensi, treba 22. Pak to neni pocet, ale tvrzeni, a musi
  existovat pravidlo, ktere obrazovky do nej zahrne. Takove pravidlo
  v repu neni.

Co by rozhodlo: co ma Index slouzit, katalog vsech ploch, nebo seznam toho,
co ma vlastnik pred sebou. To je vec obsahu, ne rozvrzeni.

## D24. Ikona vrstvena, nebo plochy raster: OTEVRENO

Promysleno, nerozhodnuto. Meni, co vlastnik vidi na plose pristroje.

Dnes je to plochy raster:
`ios/Papayai/Papayai/Assets.xcassets/AppIcon.appiconset/Contents.json:4` az
`:8` ma jednu univerzalni polozku ios 1024 a `:11` az `:65` deset mac, a vedle
jsou `icons/icon-512.png` a dalsi v `manifest.webmanifest:20-22`.

- A, vrstvena v Icon Composer. Prace v Icon Composer, jiny dodavatel pro mac
  vrstvy, a system pak umi udelat Liquid Glass efekty.
- B, plochy raster, jak je. V pohode, bez tech efektu.

DUVOD, KTERY SE ZMENIL S D14: duvod, ktery plan dava pro A, jsou prave
ty systemove Liquid Glass efekty (`11-remaining-sections.md:509-512`). D14
odvadi Liquid Glass z `main`, takze ten duvod uz v teze sile neplati. To
je zpusob, jakym si dve vety navzajem odporuji, ne preference. Vedle toho
zustava otevrena druha otazka, ma cerna plocha ikony zustat cerna
(`11-remaining-sections.md:513-515`).

## D25. `docs/apple-plans/` se smaze, az budou plany splneny (29. zari 2026)

Adresar se po dobehnani faze C smaze. NENI smazan a nesmi se tvrdit, ze
je. Plany jsou specifikace pro nedokoncenou fazi C, ktera je zapsana
slovy "Faze C. Rozpracovana, nedokoncena, nic nepotvrzeno"
(`docs/apple-plans/README.md:313-325`), a v tomhle okamziku je v pracovnim
stromu necommitnuta.

Smazani neni jen smazani adresare. V `preview/` a `prime/` na plany
odkazuje patnact souboru a po smazani by ty citace visely ve vzduchu.
Overene ukazky:
`preview/build.py:1578` (komentar hned u viewportu), `prime/brany.js:151`
(blok komentare sesti novych bran), `preview/vzhled-test.js:64` a `:280`,
a komentare v `preview/app.css`, `preview/etalon.css`, `preview/neu.css`,
`preview/design-system.css` a `preview/app.js`.

Zapis: smazani je jeden commit, ktery smaze adresar a prepise vsechny
tyhle citace na `docs/rebuild/decisions.md`. Do te doby plany zustavaji
specifikaci, i kdyz je vetsina faze B hotova (`docs/apple-plans/README.md:236-255`).

## D26. Oprava D14 podle puvodni zpravy vlastnika (29. zari 2026)

Pri overeni OMP predani se dohledala puvodni uzivatelska zprava, ne
interpretace agenta. Zdroj je OMP relace
`2026-09-28T14-01-13-638Z_01a0e851-daa6-70a6-ab10-4ea7159f67a5`,
udalost `5573c80d`, radek 1616 jejiho JSONL v lokalnim archivu.

Doslovna relevantni cast:
"hlavne by jsem chtel, aby cela aplikace byla idealne v liquid glass
delana, ten neumorphism muzes dat pryc nebo ho presunout spise na novy
branch neumorphism prosimte."

D14 tedy otocilo vyznam prvni poloviny pokynu. Neumorfismus ma opustit
main a zustat na vetvi `neumorphism`; cil main je Apple design s Liquid
Glass. Podle Materials HIG je sklo funkcni vrstva ovladani a navigace,
nikoli obsah karet a tabulek. Obsah ma standardni materialy.

Tento zapis opravuje zdroj rozhodnuti. Netvrdi, ze je presun kuze hotovy,
ze prosly brany, ani ze vlastnik uz urcil vsechny detaily D15, D17, D19,
D22, D23, D24 a rohatku prominence. Ani tyto detaily se nesmi vydavat za
doslovne schvalene jen z obecneho cile Liquid Glass.

## D27. Knihovna soucastek se jako obrazovka rusi (30. zari 2026)

Rozhodnuto. Katalog soucastek prestava byt obrazovkou.

FAKTY Z MERENI. 30. zari 2026, brana `material`
(`preview/apple-gate-material.cjs`) na sestavenem index.html, ve ctyrech
stavach, Den a Noc, 402 a 1440: obrazovka Component library ma 303 ploch,
z toho 225 s výplní mimo materialový slovník a 109 s reliéfem. Zbyle
obrazovky mají 13 až 23 ploch. Katalog je nejvetsi jediny blok, ale neni
jediny: brana je cervena i na dalsich obrazovkach, takze jeho smazani
ubere 4 mereni ze 152 a nestavi cely problem.

DVĚ VĚCI, KTERÉ SE NESMÍ SMÍCHAT S ODŮVODNĚNÍM. Katalog neni obrazovka,
ktera by kreslila starou kůži jednou barvou: jeho vzorky jsou kresleny
z dnešních tokenu a část z nich z `--sk-*`. A katalog neni ani náhledový
pult: `preview/knihovna.html:41-45` rika, že ten do appky nepatri, a
zapsaný je v `preview/build.py:266` jako obrazovka, takze do appky patri.
Důvod vlastníka je prostý a stoji mimo mereni: katalog zkoumal věc, ktera
z `main` odchazi.

CO Z TOHO PLYNE, aby to nebylo jen slovo: smazat fragment obrazovky, jeho
zapis v `preview/build.py:266` a v galerii, branu `soucastky`
(`prime/brany.js:147`) a vsechny odkazy na ni. Dokud to neni hotove a
nesestavene, neni D27 provedeno.

## D28. Plochá kúže zůstává monochromatická (30. zari 2026)

Rozhodnuto, zavří D19. `preview/surface.css:117` az `:131` zůstává beze
změny: plochá kůže je monochromatická a stav nese poloha, tvar a značka
vedle barvy.

Podle `materials#Standard-materials` je to správné, protože materiál je
výplň, která barvou propouští, a monochromatická výplň je v tom modelu
nejjednodušší. Podle `accessibility#Vision` chybí druhý signál. Vlastník
zvolil větu o materiálu. `docs/apple-plans/04-color.md` krok 8 se tím
neplní a nesmí se tvrdit jako hotový; zůstává věc k přezkoumání, až bude
rohatka prominence (viz D22) rozhodnuta.

## D29. Prepínač Liquid Glass zůstává, sklo je výchozí (30. zari 2026)

Rozhodnuto, zavří D15. Přepínač v Nastavení zůstává na místě
(`preview/screens/13-nastaveni.html:725`, brána `liquid-zapnuti`), ale
výchozí stav je sklo, ne neumorfismus.

Tím se zavírá i pořadí, které D14 nechalo otevřené: `data.js` čte starou
uloženou hodnotu klíče, takže klient, který má v úložišti `plochy`,
nemá dostat výchozí kůži bez jednoho kroku migrace. Ten krok je práce
agenta a je zapsán v `preview/neu.css`, oddíl 4, pořadí přepnutí, body 3
az 6.

## D30. Obsah prosakuje pod skleněnou lištou (30. zari 2026)

Rozhodnuto, zavří D17. Obsah jede pod skleněnou lištou, jak Apple píše
o Sidebars. Dnes prosvítí jen pozadí.

Je to největší práce z `docs/apple-plans/02-layout.md`, krok 9, a je to
jediný krok v této vlně, který dělá něco, co Apple píše výslovně a dnes v
repu není. Mění geometrii 31 obrazovek a rozbija `shoda`, `mezery`,
`kompozice`, `grafy`, `console-design` a možná `ux-states`, takže nesmí
klouznout pred kroky 1 az 4 téhož planu. Zapsáno jako rozhodnutí, ne jako
provedená práce.

## D31. Brana `vzhled` slozi pruhledne tokeny nad podkladem (30. zari 2026)

Rozhodnuto. `--mat-*` zustava pruhledny, protoze material, ktery
nepropousti, neni material. Meni se brana, ne system.

CO BYLO SPATNE. `preview/vzhled-test.js` si bral hodnotu `--ink-3` a
hodnoty `--neu-well` a `--neu-top` jako retezec z vypocetniho stylu a
posilal ji do `contrastRatio`, ktery umi jen hex (`preview/vzhled-test.js:13`).
`luminance()` na `rgba(69, 88, 108, 0.11)` nevraci chybu, ale nesmysl:
`[\da-f]{2}` vytahne z retezce dvojice, ktere v barve nejsou, a latka pak
vyjde proti nesmyslnemu podkladu. Pro nepruhledne barvy to fungovalo, pro
material to fungovat nema. "By allowing color to pass through from
background to foreground, a material establishes visual hierarchy"
(HIG, materials).

ROZHODNUTI. `slozNadPodkladem()` necha slozit podklad a vrstvu
prohlizeč na canvasu o jednom bodu a precte vysledny pixel. Podklad ma
dvě vrstvy, ne jednu: `--page` je pruhledny material a lezi na barve
dokumentu, ktera je jedina nepruhledna vrstva v celem retezci. Kdyby se
slozila jen jedna, do vysledku by se dostal pruhledny zaklad canvasu a
pomer by byl porovnan s barvou, ktera na displeji neni. **Latka 4,5:1 se
nemeni.**

DUSLEDEK. Hlidka B brany `material` jde ze 124 na 38 mereni, viz
`tasks/todo.md`, oddil "Treti zamek".

## D32. Odznak na dlazdici, ne na zalozce (30. zari 2026)

Rozhodnuto, zavira bod 1 z D22. Odznak, ktery nese pocet nebo stav,
sedi na dlazdici. Zalozka ma vyssi hierarchickou vazu a odznak na ni se
schova pod popisek.

Papayai je monochromaticka kuze (D28), takze odznak musi mit tvar nebo
znacku vedle barvy: "Avoid relying solely on color to differentiate between
objects, indicate interactivity, or communicate essential information."
(HIG, color)

## D33. Index vypisuje odvozene pocet obrazovek (30. zari 2026)

Rozhodnuto, zavira D23. Je pravda 41, protoze 41 je to, co uzivatel muze
otevrit. V `preview/screens/13-nastaveni.html:1196` ale bylo `22 screens`,
zbytek cisla doplnuje `D.kusy(a.pocetObrazovek(), 'screen')` v
`preview/moduly/50-system.js:1385`.

**Proto cislo ze znacely ven.** Odvozene cislo patri do kodu, ne do
znacky: tvrda hodnota ve znacce lhala jeste pred tim, nez se appka
nacela, a po smazani katalogu podle D27 by lhala znovu a jine cislo.

## D24. Ikona zustava plochy raster (30. zari 2026)

Rozhodnuto, zavira D24. Duvod pro vrstvenou ikonu v Icon Composer byl
podle sameho zapisu v tomhle souboru systemove Liquid Glass efekty, a
D14 s D26 Liquid Glass z `main` odvadi. Tym duvod zeslabnul a vyhodu,
ktera by zbyla, je prace v jinem dodavateli.

FAKTA, KTERA TIM NENI POTREBA MERIT ZNOVU: SHA-256 vsech jedenacti
polozek v `Contents.json` dava jen osm ruznych hodnot, tedy rucne
zmensena sada misto jednoho vektoru, a deset mac souboru je predem
vymaskovanych, pruhlednych je 35,42 procenta platna
(`docs/apple-plans/11-remaining-sections.md`).
