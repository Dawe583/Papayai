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

`nastavRezimy()` proto vzdy nasazuje jednu z kůží, `skin-den` nebo `skin-noc`. Hodnota `plochy` ve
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

## D34. Krok 6 probudil sest pravidel body:not(.plochy) (30. zari 2026)

Odebrani tridy `plochy` z tela (krok 6) zmenilo v sedmi pravidlech
`body:not(.plochy)` podminku z trvale nepravdive na trvale pravdivu, protoze
zadna z nich nema alternativu, ktera by zadala vypnuti. Zmenilo se to bez
zadani a bez mereni.

SEST Z NICH ZUSTALO LEZAT A JE CHYBNE PREVEDENO:

    etalon.css:7899  .q-krok:not(.ted):not(.hotovo) .q-krok-znak  color
    etalon.css:7958  .q-hvezda                                    color
    etalon.css:7959  .q-hvezda.plna                               color
    etalon.css:8331  .s-sliby .karta                              border-radius
    pohyb.css:2246   :is(.q-btn.plny,.q-btn.tichy,.q-fab,...)     transition
    pohyb.css:2254   :is(.q-btn.plny,.q-btn.tichy,.q-fab,...)     transition

Vsechna sest nema opravu, protoze brana `check` je na tomto stavu ZELENA
(`vad mereni kontrastu: 0`, `problemovych: 0`) a zadny snimek neukazal
regresi. To neni souhlas, ale zmereni: vzhled se neshoduje, jinak by to
bylo jine cislo.

SEDME Z NICH BYLO PREPSANO, PROTOZE BRANA TO VYMAHA:

    premium.css:135  html.ui-premium body:not(.plochy) :is(.dock,...)
        -> body.liquid

Rozostreni je sklo. Bez skla ho lista mit nesmi a brana
`preview/vzhled-test.js:691` to vyzaduje vyslovne. Toto pravidlo neslo
podminku na `plochy`, ktera znamenala SURFACE, ne sklo, takze dnes nema
vypnuti vubec; krok 6 to odhalil jako jedine z tech sedmi, protoze jako
jedine z nich ma vlastni branu.

MERENO 1. RIJNA 2026, PO PREPSOJENI KROKU 6. Reset
`body:is(.skin-den,.skin-noc) *` stoji v `preview/pohyb.css:1464`. Pod
kuzovym selektorem je v `preview/*.css` celkem 350 deklaraci s `!important`;
z nich je 137 pokryto zebrikem (`--sk-1` az `--sk-4`, `--sk-v` a `--sk-s`
v `preview/surface.css:66-71` a `:117-122`) a 213 stoji mimo nej, z nichz
100 je `box-shadow`. Mimo kuzovy selektor je jeste 217 deklaraci
`box-shadow` a Z NICH NEMA ANI JEDNA token ze zebriku.

KROK 7 SE NEPROVEDE. Dvě stě těch deklaraci mají vlastní recept, ne
vypocet ze zebriku, a reset je dnes jedina vec, ktera je potlacuje: po jeho
odstraneni by se vratilo 317 deklaraci `box-shadow` bez tokenu ze zebriku
(217 mimo kuzovy selektor a 100 pod nim). Zvednout vahu bez resetu nelze,
protoze ty recepty nepobiraji vahu ze zebriku, ktery by je nesl; musely by
se prepocitat jedna po druhe. Proto `preview/neu.css` oddil 4, ktery krok 7
planuje, je zablokovaný, dokud se nerozhodne, ktera z tech 213 ma v kuzi
plocby vubec chtit. Viz D37.

## D35. Brana pomiček selhava na apple-hig/SKILL.md (1. rijna 2026)

`python3 preview/_pomlcky.py` na `.agents/skills/apple-hig/SKILL.md` hlasi
22 nalezu U+2014 v 21 radcich a vraci kod 1. Rozhodnuto: nechat tak, protoze
oprava je vetsi diff nez vysvetleni a soubor ma tuto konvenci cely; zapsano
je to proto, aby to nebylo prekvapeni za mesic.

## D36. Sklo na skle resi CSS, ne jen brana (1. rijna 2026)

`preview/liquid-vrstva.css:234-241` dava `.q-nabidka` UVNITR sklenene plochy
plnou plochu misto skla: `background`, `border: 0`, `box-shadow: none` a
`backdrop-filter: none !important`. To je zamer, ne vedlejsi produkt.
Brana `sklo-na-skle` timhle zpusobom nizdy nenasla 37 prvků `q-ucet-nabidka`
u docku, protože uz sklo na skle neni mozne: vnitrni prvek nese plnou
plochu. HIG "Do not use Liquid Glass in the content layer" je tim splneno
pravidlem, ne prepinacem.

PROCO TO JE TREBA ZAPSAT. Toto pravidlo neni viditelne zadným jiným
pravidlem a nema vlastni branu, ktera by spadla, kdyby se smazalo. Kdyz
nekdo zmeni `!important` nebo selektor, sklo na skle se vrati a zadna
brana to neodhali, protoze brana hleda jine pary skla a uz je nenasla.
Zapsano, aby to slo zrusit ome domy, ne az nenasledujici nahoda.

Souvisejici: brana `sklo-na-skle` mela vzor `.q-nabidka` v `.dock`, coz
bylo tohle pravidlo, proto vzor prestal poznat a brana padla kodem 1.
Meneno na `.q-dialog`, ktery to pravidlo nechore (overeno merenim v
Chromiu na sestavenem index.html).

## D37. Krok 7 z preview/neu.css oddil 4 je zablokovan (1. rijna 2026)

`preview/neu.css` oddil 4 ma v kroku 6 napsane, ze az nej se zrusi
pridavani tridy, pak se zrusi reset `preview/pohyb.css:1464` a projde se
261 deklaraci, ktere kvuli nemu nesou `!important`. Tento krok se NEPROVEDE.

PROC. Pod kuzovym selektorem je dnes 350 deklaraci s `!important`, ale jen
137 z nich nese token ze zebriku (`--sk-1` az `--sk-4`, `--sk-v`, `--sk-s`
v `preview/surface.css`). Zbyvajici 213 stoji mimo zebrik, z nichz 100 je
`box-shadow`, a mimo kuzovy selektor je jeste 217 deklaraci `box-shadow`,
z nichz nema ani jedna token ze zebriku. Tyhle recepty nepobiraji vahu ze
zebriku, takze je nelze nechat prevazit vahou mimo reset; musely by se
prepcitat jedna po druhe. Po odstraneni resetu by se vratilo 317 deklaraci
`box-shadow` bez tokenu ze zebriku.

CO JE TREBA ROZHODNOUT, NEZ SE ZACNE. Z tech 213 (z toho 100 stin) kazda
potrebuje zodpovedet, zda jeji recept v kuzi plochy vubec ma byt. Teprve po
tom jde rici, ktera cast nese `!important` kvuli resetu a ktera kvuli
materialu, a teprve potom lze reset zhasnout. Mereno v Chromiu na sestavenem
index.html; cisla jsou z `preview/*.css`, ne z hotoveho `index.html`.
Souvisejici: D34, D36.

## D38. Sklenena stupnice pisma neni etalonova (1. rijna 2026)

`preview/design-system.css` nahradil sest literalu sklenene stupnice aliasy
na etalonovou. Tyhle dve stupnice nejsou tatka a rozdil je na peti z sesti
mistech: 11, 13, 15, 20, 28, 34 proti 12, 13, 17, 22, 28, 34 u `--t6` az
`--t1`. Alias na `--t` tu nejde.

MERENO. `--lg-font-size-md` se cte na `preview/screens/37-kalendar.html:310`
a jeste na `24-terminy.html:377`, `26-radar.html:743` a `:751`,
`33-pripojeni.html:195` a `:202`. Alias `md` se projevil hned na Kalendari:
`button.plan-radek` dostal 17 bodu misto 15, radek se rozrostl o 2,8 bodu a
brana `shoda` (prisne, 402 proti 1440) hlásila `výška 84.2 proti 73.6`.
Aliasy `sm`, `xl` a `hero` sedi a prošly, `xs`, `md` a `lg` ne.

Overeni, ze oprava neni kosmetika: po oprave je brana zelena, po navraceni
tokenu na `var(--t4)` je cervena na stejnem sestaveni.

Souvisejici: D16, D29.

## D39. Zaostreni neni vzdy obrys (1. rijna 2026)

Brana `projdi` tvrdila, ze kdo ma na zaostrenem prvku `outline: none`,
prijde o zaostreni uplne. To neplati pro pole v kuzi, ktera hlasi zaostreni
ramem, a neplati ani pro prvky, ktere kresli obrys jen na
`:focus-visible`, coz programove `focus()` nesplni.

TRI ZMENY, VSECHNY OVERENE.

1. `preview/knihovna.css:1957`. Pole pri zaostreni ubere dva body vypne
   a ma je vratit ramem, ktery se zhusti na `--w-m`. Ram ale neprehraval:
   `preview/neu.css` vypisuje pro pole zkratku `border: 1px solid
   var(--mat-separator)` ve vaze (0,2,1) a `.q-pole-vstup:focus` mel jen
   (0,2,0). Bez `!important` na `border-width` se prvek posouval o 2,000
   bodu, co brana meri s latkou 0,001.
2. `preview/projdi.js`, mereni zaznamu si nese i `rame` a `rameKlid`,
   takze zaostreni ramem prochazi.
3. `preview/projdi.js`, obrys se zjisti i pres dvojce `.je-zaostreno`,
   kterou repozitar kresli vedle `:focus-visible` (knihovna.css, uvod
   oddilu o dvojicich stavu).

Predtym padaly ctyri prvky, po zmene zadny.

## D40. Tri brany padaji nepravidelne (1. rijna 2026)

Tyhle tri nejsou nase, ale jsou ve stavu, ktery se nesmi nechat lezet
ticho, protoze z nej se da kdykoliv padnout pri brani o neco jine.

1. `projdi`, kontrola "Pipeline skryva kartu". Padla petkrat po sobe a pak
   na stejnem sestaveni a stejnem kode prosela ctyrikrat po sobe, pak
   zase padla. Rozdil je v tom, v jake fazi zrovna lezi vygenerovana
   zakazka. Rozvrzeni na sirce pod 650 body skryva sloupce, ktere nejsou
   aktivni faze (crm-console.css, kontejnerovy dotaz na `crm`), a to je na
   HEAD stejne. Bez znalosti, ktery sloupec je v danem behu aktivni, tu
   kontrolu nelze zuzit a nesmi se zrusit. Zapis v `preview/projdi.js`
   u tvrzeni rika totez.
2. `vzhled`, mereni kontrastu na skle. Jednou vypadla na jednom glyfu
   pomerem 1,748 a pak dva bezpo sobek prosela na stejnem sestaveni.
   Zaznameno jako rozbit ciste mereni, ne jako vada.
3. `li-worker-contract`. Prochazi vzdy samostatne, padne pri behu
   spolecne s jinymi branami. `supabase/` dnes neni zmenene zadne, neni
   tedy cim vysvetlit jinak nez sdilenym zdrojem behu.

Souvisejici: D38, D39.

## D41. Plovouci popisek nejde bez skriptu, krok 5 se neprovede (1. rijna 2026)

`docs/apple-plans/07-inputs.md` krok 5 chce, aby plovouci popisek nezavise-
l na `:placeholder-shown`. NEPROVEDE SE.

DUKAZ, izolovane vykresleni `.q-pole.vypln` v Chromiu:

- pole BEZ `placeholder`, prazdne: `:placeholder-shown` je trvale false,
  tedy `:not(:placeholder-shown)` je trvale true a popisek vystoupi i
  nad prazdnym polem,
- pole S `placeholder=" "`: prazdne ma pseudotridu true a popisek dole,
  po `value = 'A'` false a nahoře, po vymazani true a dole, po odstraneni
  atributu `placeholder` zase false a nahoře.

Prostredek CSS tedy nerozlisi prazdne pole od vyplneneho. Tvrzeni v bodu
A7 planu, ze bez `placeholder` se popisek pres ten dotaz nezvedne nikdy,
je spravne a nesmi se opravovat. Trida `.plove` zustava druha cesta a je
nutna, ne nadbytecna. Krok 16, ktery prepisuje komentar o `placeholder`,
proto neprejde.

JEDNO POLE. Jedine `.q-pole.vypln` v repu je v `preview/knihovna.html`,
nema `placeholder` a drzi `.plove` rucne. `plovouci()` v
`preview/moduly/50-system.js:180-184` obsluhuje jen uvod pres `data-pole`
a `doPole`; `.plove` si drzi moduly `73-pripojeni.js` a `74-ucet.js`
vlastnimi posluchaci.

OTEVRENO. Nepocitej se na pocet poli pokrytych `plovouci()`, ten nebyl
overen. Overeno je, ze `plovouci()` nepokryva celou repovitar.

## D42. Brana undo ma jmenovity vycet a kryje Inbox (1. rijna 2026)

Krok 13 v `docs/apple-plans/09-patterns.md` je hotovy. Brana `undo` ma
jmenovity vycet peti kandidatu s verdiktem pro kazdy, v hlavicce
`preview/undo-test.cjs`, a kryje dva: smazani zakazky (bylo) a Inbox
(nove). Tvrzeni vzrostla ze 24 na 38.

CO JE V INBOXU OSTRE. `D.zaradVse` v `preview/data.js` prepise `w.vazba`
hodnotou `w.navrh`, takze zapis bez odhadu pri zarazeni ztrati vazbu, kterou
mel. Undo, ktere by vracelo jen priznak `zarazeno`, by zapis vratilo do
hromadky bez vazby, tedy jinam nez bylo, a nikdo by si toho nevsiml.
`vratHromadne()` proto vraci obe pole a brana ted hlida, ze to neni jen v
komentari. Zamerne zkoumano: po odebrani puvodni vazby brana padne kodem 1,
po vraceni je zelena.

TRI ODMITNUTI, ZAPSANA NE PREHLEDNUTA.

- VYDAJ (`preview/moduly/20-penize.js`) chybi a chybet by mel, ale
  tvrzeni "u vydaje Undo neni" by zavrelo dvere kroku 5, ktery ho ma
  doplnit. Chybejici Undo je vada, ne smlouva, a vadu nema trefit podlozka.
- SMAZANI KLIENTA (`preview/moduly/40-obchod.js`) je podle teze vety
  Apple nevratny ukon, protoze odvazuje zakazky i nabidky, tedy maze
  vedeme, ktere se neda dopocitat. Na takovy ukon patri alert, ktery tam
  je, ne Undo.
- REDO v repu neni a do vycetu znicitelnych ukonu nepatri. Veta Apple
  omezuje horni mez, kdyz uz dana vec existuje, nerika, ze ma existovat.

OTEVRENO A ZAPSANO. Inbox drzi jen posledni stav v promenne `vratit`
(`preview/moduly/30-zapis.js:1068`), ne hromadku jako zakazka. Overeno:
`Clear` zapisu, pak `Confirm all`, pak jedno Undo, a zapis z prvniho kroku
zustane smazany navzdy. To je tat vada jako u zakazky, jen opacne vyresena.
Soubor je mimo rozsah brany, takze oprava patri do `preview/moduly/30-zapis.js`
a ne do podlozky.

Souvisejici: D41.

## D43. Trida plochy je z tela stranky, kaskada stoji na kuzni (1. rijna 2026)

Trida `plochy` se dnes nenosi na tele stranky. `preview/app.js:2306`
pri startu smazi vsechny tridy kuzne a nasadi jen `skin-den` nebo
`skin-noc` (`:2307` a `:2308`), a `preview/build.py:1699` a `:1977`
skladaji `<body class="app skin-den">` a `<body class="skin-den">`,
kde drive bylo `plochy`. Kaskada stoji na selektoru
`body:is(.skin-den,.skin-noc)`.

POCET, KTERY SE DA PREPOCTAT Z POSLEDNIHO COMMITU (`fa91ca6`), ne
z pocitani pri praci: v `preview/*.css` a `preview/screens/*.html`
neslo `body.plochy` 860 pravidel, dalsich 22 pravidel zacinalo na
`.plochy` a prepojeno bylo 1131 radku selektoru v 26 souborech.

CO SE PREPOJILO:

- reset v `preview/pohyb.css:1464` az `:1466`,
- ctyri ctenari tridy: `preview/kokonut.js:1202` a `:1229`,
  `preview/pohyb.js:2101` a `preview/moduly/20-penize.js:1842`; kazdy
  z nich dnes ptal na `skin-den` nebo `skin-noc` misto na `plochy`,
- trinact pravidel ve stylu deviti fragmentu v
  `preview/screens/*.html` (18-klient, 30-report, 31-ukony,
  38-automation-leads, 39-automation-sends, 40-automation-accounts,
  42-automation, 44-cashflow a 49-ridic, ktery ma pet) po odpojeni
  tridy tise umrelo a vratilo se zivym.

SEST PRAVIDEL `body:not(.plochy)`, ktera tim vznikla, ma D34; tady se
neopakuji.

PROC. Klad na tele je vzdy prave jeden, takze kaskada neni schopna
zhasnout a neni na ni zapojeny prepinac. Trida, kterou nic nezapne,
je mrtvy vypinac, a mrtvy vypinac kazal lidem, ze dva vzhledy jsou
dva, kdyz je jeden. Tiche umreni trinacti pravidel je ta druha
strana: selektor, ktery uz nesedi, nespadne nikde, protoze v CSS
neni co by hlasilo, ze selektor neplati. Ticho je tady vada, ne
klid.

OTEVRENO, TRI VECI:

1. `preview/projdi.js:2633` a `:2690` tridu `plochy` stale nasazuji
   a sundaji, a mereni, ktere obaluji, ma ve zprave napsano "v
   Surface" (`:2634`). Kdyz kaskada na tride nestoji, meri to dnesni
   kuzi, ne Surface. Je to brana z D40, takze to nepribylo dnes.
2. `preview/neu-nasucho.js:37` tvrdi, ze telo nese tridu `plochy`.
   Dnes ji nese jen vzornik `preview/knihovna.html:224`, ne sestavena
   appka, takze toto tvrzeni je nepravdive. Soubor neni v manifestu
   `prime/brany.js`, takze uplny beh bran ho neodhali.
3. Cislo 159, ktere stoji v `docs/16-backlog.md` pri popisu tohoto
   kroku, se nepovodilo. Prepocet nahoje dava 860, 22 a 1131; ktery
   z tech spoctu byl pouzity pri praci, neni v repu zapsany.

Klic ve ulozenem nastaveni zustal (`preview/data.js:630`), ale dnes
uz jen krmi migraci na `liquid` (`:6311` az `:6318`) a pak se sam
vynuluje. Prepnic materialu v appce zadny neni, coz overuje
`preview/neu-nasucho.js:38`.

Souvisejici: D14, D34, D37, D40.

## D44. Alias sklenene stupnice neni stejny alias jako etalonovy (1. rijna 2026)

`preview/design-system.css:185` az `:190` nese sklenenou stupnici
literaly 11, 13, 15, 20, 28, 34 pod jmeny `--lg-font-size-xs` az
`--lg-font-size-hero`. Dnes byly nahrazeny aliasy na etalonovou
stupnici `--t6` az `--t1` z `preview/etalon.css:305` az `:318`, ktera
dava 12, 13, 17, 22, 28, 34. Alias `md` se projevil hned:
`preview/screens/37-kalendar.html:310` dal `button.plan-radek` 17 bodu
misto 15, radek se rozrostl o 2,8 bodu a brana `shoda` (prisne, 402
proti 1440) hlasila `vyska 84.2 proti 73.6`. Vratilo se na literaly.
Cisla a mereni ma uz D38; tady je, co z toho vyplnulo navic.

TYCH SEST ALIASU NEMAZELI VSECHNY. Rozdil je videt jen u tri z sesti:
`xs` 11 proti 12, `md` 15 proti 17, `lg` 20 proti 22. `sm` 13, `xl` 28
a `hero` 34 sedi, takze tyhle tri dve stupnice vypadaji stejne. Zapis
v D38 rika "peti z sesti" a s tema dvema seznamy nesouhlasi; spravne
jsou tri.

A CHYBA NEBYLA KOSMETICKA. `--lg-font-size-md` se dnes cte na sesti
mistech v repu: `preview/screens/33-pripojeni.html:195` a `:202`,
`preview/screens/24-terminy.html:377`,
`preview/screens/26-radar.html:743` a `:751` a
`preview/screens/37-kalendar.html:310`. Jeden prepis jednoho tokenu tak
zmenil vysku radku na jedne obrazovce a nadpis na peti dalsich, a
zmeril to az prikaz `shoda` nad jednim z nich.

PROC. Alias je kratka forma, ktera plati jen tehdy, kdyz obe strany
ukazuji na stejne cislo. Tady to neplatilo na polovine schodovani,
takze prepis literalu aliasem byl premena jine veliciny, ne
prejmenovani. Ty tri shodne aliasy (`sm`, `xl`, `hero`) jsou horci
nez ty tri nesouhlasici: vypadaji, ze podminka plati, takze pri dalsi
zmene hodnoty tokenu se rozpadne znovu a bez varovani.

OTEVRENO. Sklenena stupnice potrebuje vlastni tokeny, nebo vyhlaseni,
ze je etalonova, a pak zmiznou literaly. Dnes je v repu treti stav,
tedy sklenena stupnice z literalu, ktera se tvari, ze je aliasova.
Overeni, ze oprava neni kosmetika, ma D38: po oprave je brana zelena,
po navraceni tokenu na `var(--t4)` cervena na stejnem sestaveni.

Souvisejici: D16, D29, D38.

## D45. Brana prazdno meri sestavenou appku a nalezla dva stavy bez cesty (1. rijna 2026)

`preview/prazdno.cjs` je nova brana podle kroku 8 z
`docs/apple-plans/09-patterns.md:812` az `:816`: "Tlacitko tam, kde
prazdno znamena jeste nezacalo, zadne tam, kde znamena je ciste, tedy
`49-ridic.html:253`. Nova brana `prazdno`." Je v manifestu
`prime/brany.js:148`.

MERI SESTAVENOU APPKU, NE FRAGMENTY. Hlavicka na `:3` az `:4` rika
proc: `preview/build.py` nektore ukazky vyprazdnuje a automatizace
meni tlacitko az za behu. Bez toho by brana merila kousek kodu, ktery
nikdo neuvidi.

DVE SMLOVY. `.prazdno` nese `<b>` a vlastni text, `.q-prazdno` nese
`.nadpis` a `.telo` (`:6` az `:7`); sber je na `:108` az `:112` a
neuplnou smlouvu brana hlasi na `:196`. Akce se pocita jen uvnitr
stavu: sousedni tlacitko ve stejnem panelu skryta veta nese a nemuze
byt jeji cestou dal (`:8` az `:9`).

CO BRANA NASLA A CO SE OPRAVILO. Stavy, ktere znamenaji "jeste
nezacalo" a nemely akci, dostaly dve:

- `No jobs yet`, `preview/screens/04-zakazky.html:460`; proti
  `fa91ca6` pribyl uvnitr stavu tichy `New job` s `data-go="nova"`,
- `Nothing to search yet`, `preview/moduly/30-zapis.js:1867` az
  `:1870`; cetvrtym argumentem volani `prazdno()` pribyl stejny
  tlacitko.

Zbyle tri z peti stavu "jeste nezacalo" uz akci mely pred tim: Radar
(`preview/moduly/90-radar.js:1197`), GitHub
(`preview/screens/32-github.html:635`) a Leads
(`preview/screens/38-automation-leads.html:158`).

DVA STAVY, KDE V REPU CESTA NEEXISTUJE. Oba jsou v seznamu OTEVRENE
na `:96` a `:97` a zadnou opravu nedostaly, protoze by byla
vymyslena:

- DOKUMENTY. `preview/screens/48-dokumenty.html:105` hlasi "No orders
  yet" a vyzyva k prvni objednavce. Tlacitko `New order` na `:114`
  nema `data-akce` ani `data-go`, takze se nestiskne, a stoji jeste
  mimo prazdny stav, ve druhem boku. Tlacitko, ktere nestiskne nic,
  je horsi nez chybejici tlacitko: slibuje cestu ven a nedava ji,
  takze vypada jako chyba clovika, ne chyba obrazovky.
- PROVOZ. `preview/moduly/98-bydleni.js:396` az `:397` hlasi "No
  contracts yet" a vyzyva "Add the first supplier to start the
  register." Obrazovka pridavaci ovladac nema: jedina `data-akce` v
  modulu je `smaz` (`:360`, `:393`, `:407`, `:446`).

NAVRH, KTERY PADL PRI PRACI. Nahradit tu vetu tlacitkem. Neprijeto,
protoze stav, ktery vyzyva k pridani dodavatele na obrazovce bez
pridavaciho ovladace, slibuje praci, kterou clovek neumi. Neutralni
stav mluvi jen to, co je, a to se da kdykoliv zmenit; slib prace,
ktery nelze vykonat, zustava viset na obrazovce naprazo.

PROC. Prazdny stav ma dva druhy: "jeste nezacalo" cestu ven potrebuje,
"je ciste" ji nesmi mit. Tvar je u obou stejny, takze brana nedokaze
rozlisit jedno od druheho a nedela to; rozhodnuti je v repu zapsane
po jmennech (`:68` az `:98`) a mereni drzi na krestu. Kontrast se meri
primo pod glyfem akce v obou kuzich (`:37` az `:44`), takze prijde
nova plocha a brana ji nepromecha.

OTEVRENO. Jedenact stavu brana vypise jako nerozhodnute (`:86` az
`:98`) a nepadne na ne: nikdo nerozhodl, zda znamenaji "jeste
nezacalo", nebo "je ciste". Zapis je u kazdeho z nich s adresou, at
to neni prace na hadanku.

Souvisejici: D40, D42.

## D46. K nepravidelnym branam pribyla prazdno, spadla na chybe nastroje (1. rijna 2026)

Tri brany, co padaji nepravidelne, jsou v D40 a nejsou z dnesni
prace. Zapisana je jedina novina: pri uplnem behu bran spadla i nova
brana `prazdno`, a to na chybe volani bez argumentu. Je to chyba
nastroje, ne logiky brany: logika brany je jmenovity seznam stavu
(`preview/prazdno.cjs:68` az `:98`) a mereni kontrastu pod akci
(`:126` az `:152`), a ty zlomky se behem nemenily. Po oprave je brana
zelena.

Zapsano, aby to nezustalo jen vzpominkou na padlou branu. Text chyby
v repu neni, takze kdo na ni narazi, musi ji hledat znova.

Souvisejici: D40, D45.

## D47. Tri nalezy brany `kompozice` nejsou z 30. zari ani z dneska (2. rijna 2026)

Tvrzeni, ktere bylo v repu napsane, znelo, ze tri zbyle nalez brany
`kompozice` jsou z 30. zari a ne z dnesni prace. **To bylo nepresne, ne
jen spatne formulovane, a proto se to opravuje tady.** Neprecnost byla
ve jmenne pripise data, ne v smeru: puvodni veta jmenovala den, ktery se
neprokazal v zadnem smeru, a tim znela jisteji, nez je mereni. Takova
veta se pak citala dal jako zapisany stav.

CO JE PROKAZANE. Ty tri nalez NEJSOU z 30. zari. Zeleny beh z 30. zari
byl spusten proti tez rohatce, jaka je v repu dnes, a v jeho tabulkach
presne ty tri hodnoty jsou zapsane jako pravdive. Kdyby byly z 30. zari,
musel by je on beh vypsat jako nalez; nevypsal, protoze v te chvili
proti te rohatce drzely.

CO NENI PROKAZANE. Ze jsou z dneska, se z gitu rici neda. V pracovnim
strome lezi 118 zmenenych souboru bez data, takze ktery z tech tri
namalu vznikl a kdy, se z evidence nerekonstruuje.

CO Z TOHO PLYNE. Rohatka je stara a ty tri jsou vuci ni starsi nez
dnesek, ne dnesnivyklad. Proto se nechavaji a zapisuji se BEZ DATA.
Datum, ktere by nebylo zamerene, by porovnalo dva ruzne predmety,
rozsah mereni a okamzik, kdy nalez vznikl. To je presne ta chyba,
kterou zapisuje D49 na konci sveho oddilu.

PROC SE TO ZAPISUJE. Rozsah mereni je znamy, okamzik vzniku ne. Kdyz
zapis mluvi o rozsahu, smi dat ne udat; kdyz mluvi o okamziku, nema
prohozeni obou. Dnes je v repu plne dolozen jen prvni, takze stoji
sam.

OTEVRENO. Nic. Nalez neni opraveny, protoze neni prokazano, ze je
chybny, a rohatka se rucne neprepise, viz D20. Sleduje to AP-08 v
`tasks/todo.md`.

Souvisejici: D20, D34.

## D48. Vyska radku je v rem, ne v bodech (2. rijna 2026)

Brana `kompozice` meri cely radkovy ramecek v bodech proti ctyrbodovemu
rastru, takze pomer 1,45 nesedi ani jednou: 1,45 ze 22 dava 31,9, tedy
31,9 misto 32, a 1,45 ze 17 dava 24,65, tedy o pul bodu vic nez 24.
Proto dve pravidla v `preview/etalon.css:8284` az `:8285` nesou 2rem a
1,5rem.

BODY NEJSOU SPRAVNE ANI ONY. Hlavicka toho souboru rika, ze sazba je v
rem zamerne (`preview/etalon.css:246` az `:253`, PROC REM A NE BODY),
aby se komukoli, kdo si v prohlizeci zvedne vychodni pismo, zvedla cela
sazba s nim. Pri koreni 20 bodu vzroste `var(--t4)` ze 17 na 21,25 a
`var(--t3)` ze 22 na 27,5, zatimco `line-height: 24px` a `32px` by zustaly
ty same a rastr by se nepohno. Rozhodujici cisla jsou merena, ne
odhadnuta: pri koreni 20 bodu bodova hodnota da pomer 1,16 a 1,13, tedy
pod latku mackani textu 1,35 z `preview/check.js`, zatimco rem drzi
1,45 a 1,41, oboji nad latkou. Pri koreni 16 bodu jsou 1,5rem a 2rem
bitove stejne jako 24px a 32px, takze rastr se nepohne.

PROC. Dve podminky jsou nezavisle a px vyhrava jen tu prvni. Body nesplni
druhou, takze hodnota musi byt v rem: rastr drzi 1,5rem a 2rem primo a
skalovani drzi pomer. Tokeny `--t3-lh` a `--t4-lh` se nemeni, protoze
plati i na jinych obrazovkach.

OTEVRENO. Nic. Dve pravidla lezi v repu s odvodnenim a merenim.

Souvisejici: D20, D44.

## D49. `esc()` je jeden kus, osm souboru si ho musi natahnout (2. rijna 2026)

V repu bylo 29 definici `esc()`, kazda ve svem souboru. Dnes je jedna,
v `preview/esc.js:52`, a ven ji nese `window.Etalon.esc` na `:69`. V
sestaveni stoji `esc.js` uplne prvni (`preview/build.py:1546`), aby
`window.Etalon.esc` existoval driv, nez si ho vezme kterykoli dalsi
soubor na vrcholu sveho obalu, napriklad `preview/moduly/41-seo.js:79`.
Zbylich 28 si ho jen pujcuje.

OSM SOUBORU SI TO MUSI NATAHNOUT SAMO. Brany, ktere tahaji moduly do
izolovaneho kontextu, at uz ve vm, nebo v prohlizeci blokovane na
network, si `esc.js` musi natahnout samy, protoze jinak je `esc`
nedefinovana a brana spadne; seznam je
`preview/apple-inputs-regression-test.cjs:34`,
`preview/automation-profile-ui-test.cjs:9`,
`preview/automation-ui-test.cjs:12`, `preview/undo-test.cjs:185`,
`preview/gh-session-nasucho.js:42`,
`preview/gsc-scope-nasucho.js:10`,
`preview/lautomation-nasucho.js:24` a `preview/gsc-ui-nasucho.js:26`.
Vsechny to ted delaji a kazdy si to rika ve komentaru, aby to nikdo
nesundal jako zbytecne.

PROC TO STOJI ZA TO, ABY TO BYLO ZAPSANE. Dva z tech osmi byly
prehlednuty a oba selily jinak. Jeden, `gsc-ui`, spadl na sestnacti
testech, protoze `esc` v `90-radar.js:180` a `41-seo.js:79` neexistovala
a prvni kresleni skoncilo na `esc is not a function`. Druhy,
`preview/session-nasucho.js:70`, byl zeleny jen proto, ze jeho scenar
nedosazne na volani `esc()`: naha po `app.js` ukrojene pred radkem 52,
kde je `var esc = window.Etalon.esc;` na radku 129, takze ten usek
volani `esc()` vubec neobsahuje. Treti, `preview/odkaz-guard-test.cjs`,
naha jen jednotlive funkce pres `cast()`, takze se na esc nikdy
nedostane.

Tyhle dve posledni veci jsou dulezitejsi polovina tohoto zapisu. Pad
brany je videt, zluta prace bez brany ne. Brana, ktera je zelena proto,
ze jeji scenar nevede k mistu, kde by chyba byla, neni mereni, je
stejne zadna brana. Je to presne ta trida chyby, kterou si nikdo
nevsimne, a proto se zapisuje.

PROC. `esc()` se na vrcholu obalu bere jednou pri nacteni, ne pri
pouziti. Kdyby se v izolovanem kontextu nedostala, vzala by si prazdnou
hodnotu jeste drive, nez by se zkusila volat, a `esc()` by pak
neescapoval vubec: brana by zelila na neescapovanym textu. Toho se
da zbavit jednim radkem v kazdem souboru, ale jen kdyz je znamo, ktery
soubor to je, a to se zjisti spustenim brany, ne cetenim kodu.

OTEVRENO. Nic. Vsech osm to ma a kazdy to rika v komentaru.

Souvisejici: D40, D46.

## D50. Brana projdi si nesla vlastni rozvrzeni misto sloupce (2. rijna 2026)

Kontrola `Pipeline skryva kartu` v `preview/projdi.js` padala trikrat po
sobe na klidnem repu, v kazdem behu jine id, a brana jeste 1. rijna nesla
poznamku, ze je nepravidelna a ze se bez mereni nesmi nic menit. Mereni
2. rijna ukazalo, ze nepravidelna nebyla. Padala vzdycky, kdyz bylo
videt vic nez jedna otevrena zakazka, a hlasila rozvrzeni, ktere je
zamerne.

DUKAZ, mereno na sestavenem `index.html` ve stejnem okne, jakym brana meri
(390x844, isMobile, `preview/projdi.js:145`), fixture vyrobData() dva zkusene
zakazky v kazde ze sesti fazi:

- kontejner `crm` ma 350 bodu obsahu, takze plati `@container crm
  (max-width: 650px)` z `preview/crm-console.css:176-179`,
- z sesti sloupcu je videt jen sloupec faze 0 (318x532 bodu), ostatni pet
  ma `display:none` a obdelynik 0x0,
- deset ze dvanacti karet ma obdelynik 0x0, ale ma `visibility: visible` a
  zadneho predka `[hidden]`; dve karty faze 0 maji 294x204,
- hranice lezi presne na 650 bodech obsahu kontejneru: 648 bodu jeste
  schova sloupce a podminka padne na deset kart, 652 uz neschova a pada
  nula,
- ta zamerne skryta sloupce vypnuta, v tomtez oknu pada nula a vsechny
  dvanacti karet ma 294x204.

NEPRAVIDELNOST BYLA V DATECH, NE V REP. Hlaseni ukazuje prvni kartu
prvniho sloupce, ktery neni aktivni faze, takze se jeho id mezi behy
meni s fixture a pada jine. Dvakrat padalo i po sobe na 900 az 963
bodech viewportu, kde postranni lista zuzije obsah kontejneru na 588 az
648 bodu; brana tam dnes nedosahu, ale porucha tam je stejna. Drivejsi
pruchody, ktere prosly, spadaly na repozitori, ktery mezitim nekdo
prepisoval: brana meri sestaveny `index.html`, ne zdroje v `preview/`.

PROC. `preview/crm-console.css:178` schova sloupce, ktere nejsou aktivni
faze, a `preview/moduly/40-obchod.js:3869` na `.sloupec` ridi tridu
`pipeline-active-stage`. To je zamerne a na HEAD se nemenilo. Vada tedy
byla v podmince, ne v appce: ptala se jen na kartu a nezeptala se, jestli
je videt sloupec, v nemz karta je. Podminka nyni rika, ze karta se smi
schovat jen se svym sloupcem, a navic se pta, ktery sloupec je na rade:
viditelny prepinac faz znamena, ze je ukazan sloupec aktivni faze, skryty
prepznac, ze jsou ukazany vsechny sloupce rozsu.

ZUBY, merene na zivem stavu sesti rozvrzeni, vzdy na textu opravy vyrezanem
z `preview/projdi.js`, ne na jeho kopii. Cisty stav pri 390 mlci. Vsechny
sloupce schovane padaji pri 390 i pri 1024 se zpravou `Pipeline neukazuje
zadny sloupec`. Jeden sloupec schovany pri 1024 pada se zpravou `Pipeline
schoval sloupec rozsu`. Jedna karta schovana ve viditelnem sloupci pada
pri 390 i pri 1024 se zpravou `Pipeline skryva kartu z1`. Karta ve
schovanem sloupci nespadne, protoze to je dovolena podoba rozvrzeni.
Predchozi poznamka tvrdila, ze zkouska zuby nebyla prukazna, protoze
schovani vsech karet v kanbanu promenilo kaskadu pozdeji; mereni to
popirlo, promena padne okamzite.

OTEVRENO. Mereno v kuzi Den s tekutym povrchem, ktera brana pouziva ve
vlakne podle sveho argumentu; v kuzi Noc to neni mereno. Druha podoba
rozvrzeni, seznam, ma vlastni mereni: v seznamu pri 390 i pri 1024 pada
starou podminku nula a je videt vsechnych dvanact karet.

Souvisejici: D40, D41, D46.

## D51. Brana projdi si nesla dalsi nepravidelnost na zive siti (2. rijna 2026)

Kontrola `seo-cteni` v `preview/projdi.js` je ctvrta nepravidelna brana
tohoto repa a v zadnych starsich rozhodnutich o ni nebylo zminky. Padla
jednou ze tri po sobe spustenych behu na klidnem repu, v tom prostrednim.
Zbylé dvě kontroly z D50 v těch samych třech behu prošly, takže nejde o
totéž.

DUKAZ. Tři běhy `node prime/brany.js projdi` 2. října 2026 na sestaveném
`index.html`, kódy 0, 1, 0. Prostřední běh skončil tímto řádkem, doslova:

  SELHALO seo-cteni: návrat sítě obnoví veřejný feed bez soukromých cest a nálezových textů -> veřejný model po online: {"webu":1,"skore":70,"stranek":29,...,"stav":"loading"}, raw 0

Souhrn běhu: `úkonů 64, z toho selhalo 1, chyb 0`. Padlá kontrola je
`seo-cteni: návrat sítě obnoví veřejný feed bez soukromých cest a
nálezových textů`.

PROC. Podminka v `preview/projdi.js:1105` po vyvolání události `online`
ceká na `seo.verejnych > pred`, tedy na to, aby narostl počet dotazů, a
pak hned čte model a jeho stav. Počet dotazů se zvedne při odeslání
dotazu, ne při příchodu odpovědi, takže čekání vůbec neplatí na to, co
podminka o chvíli později tvrdí. Padá tedy na čekání na stav, který nemusí
přijít včas. V prostředním běhu model dorazil celý a správný (jeden web,
skóre 70, 29 stránek, `raw 0`, žádná soukromá cesta ani nálezový text), ale
`window.Etalon.seoPublicFeed.get().status` tam byl ještě `loading`, kdežto
podminka chce `ready`.

OTEVRENO. Nespravuje se. Merení D6b v `scratchpad/wf/D6b/seo-cteni5.log`
platí pro jinou podmínku, tam se na tento stav neptalo, takže je pad
nový, ne opakovaný.

POUCENKA. Sestavený výstup musí být mladší než poslední zápis do zdrojů,
jinak se commitne lež. Brány čtou `/index.html`, ne `preview/`, takže
2. října se to stalo dvakrát za jeden den a pokaždé byl na vině vlastník;
oba dny jsou zapsané v D52. `python3 preview/build.py` je proto poslední krok
před každým commitem, ne krok mezi dvěma věcmi.

OTEVREENA VEC O UCIKU, NEOPRAVUJE SE. Volba haptickeho prepínace se neuklada
na server a neprezije studeny start. `preview/data.js:630` drzi
`ZARIZENI_KLICE = ['skin', 'plochy', 'liquid', 'uvidel']`, takze na disk
pouzduje prave to, co je v tomhle seznamu, a `haptika` mezi to nema.
Nahoru se zase neposila nic jineho nez `cenik`, `odlozeneNalezy`, `radar` a
`lide`, viz mapu v `preview/sklad.js:66-79`. `nastaveni.haptika` se tedy
neuklada nikam a po restartu se vraci vychozi stav. Stejne to maji `zvuk`,
`svetlo`, `mikrofon` a `zamek`, takze to neni chyba haptickeho prepínace,
ale vlastnost plna pro vsechna nastaveni pristroje: `preview/data.js:1724-1729`
to rika zamerne, takova nastaveni nahoru nesmi, aby si jeden clovek
prekladal vzhled druhemu. Rozhodnout je potreba, zda se `haptika` prida do
`ZARIZENI_KLICE`, nebo to tak zustane. Zapsano tu schvalne, protoze na to
pristej az po mesici pouzivani, a to je prilis pozde.

Souvisejici: D50.

## D52. Dvakrat za jeden den se merilo, zatimco nekdo psal, a ani jedno mereni nevylo tak, jak se zapisuje (2. rijna 2026)

Tohle je zaznam, ne poucka. Dvě události, obě z 2. října, obě o tom, že
brána běžela nad repozitářem, který mezitím někdo měnil.

PRVNI UDALOST. Kontrola `Pipeline skryva kartu` v `preview/projdi.js` padala
třikrát po sobě na klidném repu, pokaždé s jiným id, a jiné průchody téhož
dne prošly. Příčina se měřila až 2. října a je v D50: brána nečte zdroje v
`preview/`, ale sestavený `/index.html`. Dřívější průchody padaly na
repozitáři, který mezitím někdo přepisoval, takže se měřilo sestavení, které
už neodpovídalo tomu, co je v repu. Z toho vyšlo, že podmínka je vadná,
protože hlásí rozvržení, které je záměrné, a ne že je rozvržení rozbitné.
Záznam o opravě je v D50, zde je jen to, proč byla nepravidelná.

DRUHA UDALOST. Téhož dne v 16:28:01 proběhlo `python3 preview/build.py`
a vzniklo `index.html`, `nahled/index.html` a `sw.js`. V 16:37 vznikl
`preview/screens/13-nastaveni.html` a v 16:38 `preview/moduly/50-system.js`,
oba v rámci haptického přepínače jiného agenta. Od 16:39 do 17:0x pak běželo
sedm bran (`check`, `shoda`, `vstupy`, `prazdno`, `undo`, `soucastky`,
`storage-privacy`) a `projdi` třikrát, všechny zelené kromě jednoho běhu,
který padl na `seo-cteni` z D51.

CO Z TOHO VYPALO. Zelená zde neměla znamenat nic, protože všechny tyhle brány
četly sestavení z 16:28, ve kterém haptický přepínač nebyl. Žádná z nich
ho neměřila a žádná to neodhalila. Otevřené zůstaly `skeu`, `mezery` a
`kompozice`: spoluautor přepínače je nepustil, protože nebyly v jeho zadání,
a `preview/skeu-test.js:227-242` v pohledu `nastaveni` rozklikává všechny
harmoniky pro variantu `expanded`, takže nový řádek Haptics v harmonice
Přístroj se objeví ve snímcích, které se porovnávají, a baseline se tím mohl
posunout. Zda se posunul, nebylo měřeno; je to odhad z kódu.

TIMING BYL NEDETERMINOVANY. Brány nepoznají, že zdroj čtecí soubor mezitím
změnil, a build si nedrží, z jakého stavu byl složen. Ochrana je
jedinoduchá: před každým během brány zjistit, že je sestavení mladší než
poslední zápis do zdrojů, což jde zjistit z časovek, a držet slot, tak aby
nikdo jinej v té době do `preview/` nezapisoval. Zaznamenáno jako fakt,
protože se to stane znovu a za měsíc to bude dělat někdo jiný.

Souvisejici: D50, D51.

## D53. Trojúhelník šipky byl třikrát jiný zápis téže lomené čáry, ne jiná ikona (2. rijna 2026)

Tvrzení, které stálo v `preview/build.py` jako zdůvodnění geometrické
kontroly nabídky, bylo chybné. Stálo tam doslova: "geometrie se přitom liší
i mezi různými Lucide cestami, třeba chevron vpravo je v Lucide
`m9 18 6-6-6-6` a v ruční kresbě `m9 6 6 6-6 6`. Rozdíl není kosmetický, je
to jiná ikona."

**DUKAZ.** Pět různých zápisů šipky ve všech zdrojích `preview/`, 2. října
2026: `m6 9 6 6 6-6` 36x, `m9 6 6 6-6 6` 21x, `m15 6-6 6 6 6` 8x,
`m9 18 6-6-6-6` 1x, `m15 18-6-6 6-6` 1x. Poslední dvě jsou jen v
`preview/ikony.js`. Body, které každý z nich kreslí:

| zápis | body |
| --- | --- |
| `m6 9 6 6 6-6` | (6,9) (12,15) (18,9) |
| `m9 6 6 6-6 6` a `m9 18 6-6-6-6` | (9,6) (15,12) (9,18), oba od opacneho konce |
| `m15 6-6 6 6 6` a `m15 18-6-6 6-6` | (15,6) (9,12) (15,18), oba od opacneho konce |

Jsou to tri lomene cary, ne pet ikon. Chyba byla v tom, ze se porovnal
**zápis** misto **vysledku**.

PRAKTICKY DUSLEZEK, KTERY Z TOHO VYPLYNUL. `normalizuj_ikonu()` v
`preview/build.py:615` nepozna, ze dve cesty vedou pres stejne body, takze
kontrola v `zkontroluj_nabidku()` by hlásila rozdíl, kdyby se šipka
jednou ocitla v `data.js` a podruhe v `02-nabidka.html`, a rozdil by tam
nebyl. Proto se zapis na kanonicky tvar **neprepisuje**: sjednoceni
zápisu je kosmetika, ktera by sama o sobe nic nezarucila, a pravidlo, ktere
jednou selhalo, je horsi nez zadne. Upraveny text je v `preview/build.py`
oddíl `zkontroluj_nabidku()`.

## D54. Slovník značek v `ikony.js` nedelal nic a nehlídal ho nikdo (2. rijna 2026)

`preview/ikony-nasucho.js` existoval od 27. zari 2026 a nebyl v
`prime/brany.js`. Bezel a nebezel: soubor ma 0,4 s, takze nikdo nezaznamenal,
ze nebezi. **ZAPSANO DO MANIFESTU** vedle `role`, klíc `ikony`.

Co ukazal prvnim behem: slovnik `CESTY` v `preview/ikony.js` mel 30 položek
a vykreslovalo se pet. Zbytek nemel ani render (`jmeno()` zna jen pet
selektoru z `VYBER`), ani popisek v markupu. Zmereno pres cely repo:
`data-ikona="...""` se objevuje jen v `preview/screens/18-klient.html`,
14x, a jmenuje 14 ruznych ikon; mimo tenhle fragment neni nikde, ani v
`preview/moduly/*.js`. Trinact jmen se proto smazalo: `arrow-right`, `bell`,
`calendar`, `check`, `chevron-down`, `chevron-left`, `chevron-right`,
`command`, `download`, `info`, `search`, `settings`, `sliders-horizontal`.
Zbylo 17, z toho pet kresli `VYBER` a dvanact jmenuje markup.

TY SAME CESTY JSOU DVAKRAT. Kresba detailu klienta si cestu pise primo do
markupu a je s `CESTY` shodna bajt po bajtu. To je zamer, ne vada: kresba
nesmi zavislet na tom, jestli JavaScript bezi. Dvakrat je to proto, ze
slovnik neni jediny spisovatel, coz je stav, ktery brana nyni hlida.

**NEGATIVNI KONTROLA, PROTOZE O TO TU JDE.** Uklid slovniku se 2. rijna
2026 nejdriv rozsypal tak, ze zmazal i `clock` a `arrow-left`, ktere
markup v `18-klient.html` jmenuje. Puvodni brana to nevidela, protoze
bhala nad strankou, ktera si svg rucne napsala, takze vada byla ticha.
Proto ma brana od ted dvě tvrzení nad zdroji repa, ne nad vygenerovanou
strankou:

1. **kazde `data-ikona="X"` ma zapis v `CESTY`**, jinak se ikona nedala
   vykreslit;
2. **vnitrni markup je shodny bajt po bajtu**, jinak lezi dve pravdy na
   jednom miste.

Odebrani jednoho jmena z `CESTY` brana padne, kodu 1. Po vraceni je
zelena. Bez tehle negativni kontroly by vada zustala stejne ticha jako
predtim.

Souvisejici: D53.

## D55. Kůže už není monochromatická, ale tyrkysová a limetková (2. rijna 2026)

Rozhodnutí vlastníka, které **ruší D28**. D28 zavřelo otázku "barva jako
zdroj stavu" tím, že kůže zůstala monochromatická a jediným akcentem byl
inkoust. Ten inkoust je pryč a místo něj je v Dni tyrkysová a v Noci
limetková.

| | Den | Noc |
| --- | --- | --- |
| plocha stránky | `#eef2f3` | `#0e1a1f` |
| plocha panelu | `#f7fafb` | `#1b2b32` |
| studna (vpadlá) | `#dce5e8` | `#0a1418` |
| ink / ink-2 / ink-3 | `#16232b` / `#2e4450` / `#456070` | `#e6f0f2` / `#c2d3da` / `#a2b8c2` |
| akcent jako výplň | `#0e7c86`, text bílý | `#6fd08c`, text `#0e1a1f` |
| akcent jako text | `#0b6a74` | `#6fd08c` |
| zaostření | `#0b6a74` | `#6fd08c` |

**PROČ DVA TONY AKCENTU A NE JEDEN.** Tyrkysová výplň `#0e7c86` proti
denní ploše dává 4,39:1, tedy pod laťkou 4,5:1. Jeden odstín by tedy
nesloužil současně jako výplň vystoupeného tlačítka a jako barva pisma,
a barva pisma je ta, kterou hlídá `preview/check.js`. Proto `--akcent`
znamená výplň a `--akcent-ink` text, a to je rozdíl, který se nesmí
přepsat zpět.

KAŽDÁ HODNOTA JE NAMĚŘENÁ, ne odhadnutá. Poměry počítány proti všem
plochám, na kterých se ink potkává, tedy plocha, panel a studna:

* Den: ink 14,23:1 / 12,93:1 / 12,54:1; ink-2 9,05 / 8,22 / 7,97; ink-3 5,90 / 5,36 / 5,19.
* Noc: ink 15,27:1 / 13,41:1 / 16,08:1; ink-2 11,49 / 10,09 / 12,10; ink-3 8,57 / 7,53 / 9,03.
* Bílý text na `#0e7c86` 4,95:1; `#0e1a1f` na `#6fd08c` 9,34:1.
* Zaostření proti nejslabší ploše: 5,60:1 v Dni, 8,20:1 v Noci, tedy nad 3:1.

**CO SE NEMĚNÍ.** Hierarchie ploch, reliéf, čtyři standardní materiály
`--mat-*` a zaoblení zůstávají stejné, protože je drží brány `material`,
`layer` a `sklo-na-skle` a ty se nemění jménem. Mění se barva pod nimi.

**CO TOTIŽ ZŘÍDILO PALETU.** Tokeny, ne zápisy. `preview/neu.css` a
`preview/design-system.css` nesou celou paletu, ale mimo ně leželo přes
740 tvrdých hex hodnot v jedenácti souborech, takže přepis tokenů samotný
by přebarvil jen část aplikace. Ty zápisy se přepisují na tokeny, kde to
dává smysl, a kde ne, na hodnotu z tabulky výše.

Souvisejici: D28 (zrušeno), D53, D12.

## D56. Papaja zmizí z aplikace úplně (2. rijna 2026)

Rozhodnutí vlastníka: značku odstranit ze všech obrazovek. Ne nahradit
ani jinou značkou. V hlavičce konzole zůstane jen slovo.

Co to znamená pro soubory: tokeny `--logo-svg` a `--logo`
(`preview/etalon.css`), pravidlo `.console-emblem`
(`preview/console.css`), značka `<span class="console-emblem">` v hlavičce
(`preview/app.js`), značka na úvodní obrazovce
(`preview/screens/21-uvod.html`), vstřikování značky do sestavení
(`preview/build.py`) a zdrojový soubor `preview/logo.svg`.

**Zkouška `preview/neu-nasucho.js` se neprovede tiše.** Dvě tvrzení o
`.console-emblem` nepopisovala, že značka existuje, ale jak vypadá, takže
by po smazání značky neměly čím selhat. Nyní tvrdí, že značka **není**,
tedy po návratu se brána ozve.

D24 (ikona jako plochý raster) zůstává v platnosti, protože jde o jinou
otázku: launcher a manifest nejsou obrazovka aplikace. To, že papaja
zmizí z rozhraní, neznamená, že zmizí z ikony na ploše. Pokud má zmizet
i tam, je to jiné rozhodnutí a je třeba ho zapsat.

Souvisejici: D24, D55.

## D57. Pět CSS bloků nikdy neplatilo, protože třída kůže nikdy nebyla dvakrát (2. rijna 2026)

**DUKAZ.** Pět pravidel v repu má selektor, který požaduje stejnou třídu
dvakrát na `<body>`:

* `preview/neu.css:85` `body.skin-den.skin-den, body.skin-noc.skin-noc`
* `preview/etalon.css:1491` `body:is(.skin-den,.skin-noc).skin-den.skin-den`
* `preview/etalon.css:1526` `body:is(.skin-den,.skin-noc).skin-noc.skin-noc`

Naměřeno 2. října 2026 na sestavení: `grep -c 'skin-den skin-den'
index.html` vrací **0**, a tatáž hodnota vyšla ve všech dvaceti
zdrojových souborech. Třída se nikdy dvakrát nenapodala. `build.py`
psal `'app ' + s` a `nastavRezimy()` v `preview/app.js` třídu jen
odebírala a přidávala jednou.

**CO TO ZNEMILO.** Blok v `preview/neu.css` nese `--neu-face`,
`--sk-1` až `--sk-4`, `--sk-zem`, `--sk-plat`, `--sk-ovladac`,
`--sk-list`, `--akcent` a spolu s ním i nově `--akcent-ink`. Každý zápis,
který tyto tokeny četl, dostal neplatnou hodnotu a **tiše** spadl na
dědictví. To je ta nejhorší forma: CSS chyba, která nic nevypadne.

Druhý blok je vážnější. `preview/etalon.css:1491` a `:1526` jsou práce
na zvýšeném kontrastu z 2. září 2026 (commit `145b8a0`), která posílila
`--sk-hrana` z 0,62 na 0,70 a `--rule-d` na 0,29. **Ani ta nikdy
nesvítila.** Brána `check` přitom měří text i pod `prefers-contrast:`
more` a byla zelená, protože měřila hodnoty výchozí, ne ty zamýšlené.

**PRVNÍ POKUS BYL ŠPATNÝ A BYL ZAPSÁNÝ DŘÍV, NEŽ BYL ZAMĚŘENÝ.**
Nejdřív jsem napsal, že oprava je v tom, kdo třídu píše, a nechal
`skript_skinu`, `nastavRezimy` i všech 28 bran zapisovat třídu dvakrát.
**To nefunguje a fungovat nemůže.** Třída je SADA, ne řetězec: parser
`class="skin-den skin-den"` nechá jen jednu `skin-den`, takže požadavek na
dvě stejné třídy nesedí v žádném prohlížeči.

**JAK SE TO NEPOZOROVALO.** Měřeno 2. října 2026 v Chromiu na sestavené
appce: `document.body.getAttribute('class')` vrací
`app skin-den liquid`, tedy jednu třídu, a
`document.body.matches('body.skin-den.skin-den')` přesto vrací `true`.
Chromium takový selektor z laskavosti vyhoví. Safari a Firefox by nesedly.
To je přesně ta vada, kterou D9 a D46 v tomhle ledgeru zapisují: zelená
brána, která popisuje dokument, jaký se nepostaví. Než jsem to zjistil,
byl text "opraveno" už v repu.

**OPRAVA, KTERÁ FUNGUJE V KAŽDÉM PROHLÍŽEČI.** Váha se zvedne zdvojením
**TAGU**, ne třídy:

| soubor | před | po |
| --- | --- | --- |
| `preview/neu.css:89` | `body.skin-den.skin-den, body.skin-noc.skin-noc` | `html body.skin-den, html body.skin-noc` |
| `preview/etalon.css:1499` | `body:is(.skin-den,.skin-noc).skin-den.skin-den` | `html body.skin-den` |
| `preview/etalon.css:1534` | `body:is(.skin-den,.skin-noc).skin-noc.skin-noc` | `html body.skin-noc` |

`html body.skin-den` má váhu (0,1,2), `body:is(.skin-den,.skin-noc)` v
`preview/surface.css` má (0,1,1). Selektor tedy sedí všude a má vyšší
váhu než jediný zápis, kterému směl přehrát.

**KDE VÁHA OPRAVDU BÍT MUSÍ A KDE JE JEN POJIŠŤOVNA.** Pořadí souborů
zjistíme v `preview/build.py:1608-1624`:
`design-system.css` → VRSTVY (`etalon.css` a spol.) → `surface.css` →
`neu.css` → zbytek. Tedy **`surface.css` je PŘED `neu.css`, ne po něm.**

* Dva bloky v `preview/etalon.css` jsou uvnitř VRSTVY, tedy před
  `surface.css`. Při váze (0,1,1) by prohrály stejnou váhu na pořadí a
  `surface.css` by je přepsal. **Zvýšení váhy je tam nutné.**
* Blok v `preview/neu.css` jde až po `surface.css`, takže by vyhrál
  i bez zvýšení, jen na pořadí. Tam je (0,1,2) pojišťovna na to, kdyby
  pořadí někdo jednou otočil.

Zvýšený kontrast z 2. září (`--sk-hrana` 0,62 na 0,70 a `--rule-d` na
0,29) tím začne platit poprvé.

Pozor na `classList` pro každého, kdo to zkusí znovu:
`classList.add('skin-den skin-den')` zdvojené tokeny **nepřijme**, protože
`DOMTokenList.add()` token, který už tam je, přeskočí.

**KDY BY SE TO POZNALO, KDYBY NEBYLY BRÁNY.** WebKit tu v repu není
nainstalovaný, takže to změřeno není. Změřit to jde jedině
`npx playwright install webkit` a pak pustit `preview/check.js` proti
WebKitu. Zapsáno jako otevřené, ne jako hotové.

**CO SE ZMĚNILO VZHLEDEM.** Všechny tyto bloky začnou platit, takže
výška lišty, reliéf ploch a barva zaostření se změní, i když se v CSS
nepíšelo nic nového. Proto se to musí měřit branami, ne jen pustit
sestavení.

Souvisejici: D43, D55, D52, D9.

## D58. Tri radky `hust` jsou pod rohatkou uz ve stavbe 8f3a9a1 (2. rijna 2026)

D47 zapsalo, že tři zbylé nálezy brány `kompozice` nejsou z 30. září ani
z dneška, ale bez data a bez porovnání. Tady je to změřeno.

Metrika `hust` je krytí textových ohraničujících obdélníků v okně, v
procentech. Brána má na `hust` tři červené řádky:

| obrazovka | rohatka | stavba `8f3a9a1` | dnesní stavba |
| --- | --- | --- | --- |
| Jobs 1440 | 8,2 | 7,6 | 7,6 |
| Report 1920 | 9,5 | 8,9 | 8,9 |
| Cashflow 1440 | 8,2 | 8,1 | 7,6 |

**JAK TO BYLO ZMĚŘENO.** Funkce `hustota()` byla vytažena doslova z
`preview/kompozice.js`, spolu s helperem `videt` téže brány a s testovacím
fixture `vyrobData()` téže brány z `preview/projdi.js`, a pustila se
v jednorázovém skriptu Playwright `/tmp/papayai-hust-probe.cjs` proti dvěma
zmrazeným kopiím sestavené aplikace: `git show 8f3a9a1:index.html` a kopie
dnešního `index.html`. Měřily se obě kůže; den i noc daly ve všech šesti
případech shodné hodnoty, takže maximum obou je rovno hodnotě jedné kůže a
porovnání s rohatkou platí stejně. Brána nebere prosté maximum, ale hustotu,
která je dále od svého pásma 12 až 55 %; všechny hodnoty tady jsou pod
12 %, takže výsledek platí pod oběma pravidly.

**CO TO ZNEMILO.** Jobs 1440 a Report 1920 mají dnes stejnou hodnotu jako
ve stavbě `8f3a9a1`, 7,6 proti 7,6 a 8,9 proti 8,9. Cashflow klesl z 8,1
na 7,6. Rohatku zavedl commit `be34bb5` ze 30. září 2026.

**PROČ SE ROHATKA NEPŘEPISUJE.** Přepis by zapsal nevysvětlenou regresi jako
novou normu, a to D9 zakazuje. Příčina poklesu Cashflow nebyla izolována na
jednu změnu, takže se zapisuje jako nevysvětlená, ne odhadovaná. Dva ze tří
řádků mají dnes stejnou hodnotu jako ve stavbě `8f3a9a1`, takže dnešní
práce není příčinou tohoto nálezu.

**OTEVŘENO, MIMO TUTO ZMĚNU.** Co posunulo tyto tři řádky mezi 30. zářím a
2. říjnem, zůstává otevřené na pozdější vlnu a není součástí této změny.

Doplňuje D47: totéž tvrzení, tenkrát bez data a bez porovnání, teď datované
a změřené.

Souvisejici: D47, D9, D20, D52.

## D59. Migrace `li_hunt_hranice_pozadovku` byla zvrácena, jeji puvodni tvrzeni se nepodarilo overit (2. rijna 2026)

Brana `li-worker-contract` padala na `fresh explicit request bypasses failure
backoff` a nepadala vzdy. Agent, kteremu byla zadana, vyrobil migraci
`supabase/migrations/20261002090000_li_hunt_hranice_pozadovku.sql`, ktera
prevedla podminku v `li_claim_hunt` z `requested_at > last_finished_at` na
`>=`, a pridal do zkousky `supabase/tests/li-worker-contract.cjs` hranicni
pripad, ktery rovnost casovych razek vynucuje.

**TVRDENI V MIGRACI NEPROSAVLO.** Migrace argumentuje takto: "Dve hodnoty
now() v jednom prikazu UPDATE jsou stejne, takze requested_at =
last_finished_at presne ... Rozhoduje tedy, zda se dva prikazy vejdou do
jedne milisekundy, a ne logika."

Cteni kodu to vyvraci, a tak to neni opsane jako predpoklad, ale jako zmereni.
V `li-worker-contract.cjs` je `admin()` (`db.exec`) a `scalar()`
(`db.query`) dve ruzne cesty na dve ruzne transakce: radek
`last_finished_at=now()` se nastavuje v jedne, `li_request_hunt()` pak bezi
v dalsi. `now()` je `transaction_timestamp()`, tedy zacalek transakce, a
rozdve oddelene transakce nedavaji stejnou hodnotu.

Dalsi tri veci, ktere migrace porusovala:

1. **Opak `>` je idiomat peti migrací**, kterymi ta podminka prosela
   (20260919190000, 20260919200000, 20260919250000, 20260926190000 a dnesni
   `li_claim_hunt`). `>=` by byl prvni v repu, ktery by pravidlo zmenil.
2. **Nebyla zapsana do `NOVE`** v `supabase/tests/migrace-pg.cjs:87`, takze
   by se pustila ve smyce, ktera prochazi vsechny migrace, misto aby se
   pustila v zadane poradi. Jejich casove razky jsou vetsi nez u tech
   v `NOVE`, takze by se ocitla pred `20260927150000`, ktery patri do `NOVE`.
3. **Neprosla zadnou branu.** Prepis i hranicni pripad byly v repu, ale
   `li-worker-contract` ani `migrace-pg` nebyly s vysledkem po uprave
   spusteny, protoze agent hlasi, ze nic nespustil.

**PROC VRACENO, A NEOPRAVENO JINAK.** Migrace meni produkcni funkci a opira
se o tvrzeni, ktere se nepodarilo overit; to je presne ta vada, kterou D9
popisuje jako "zapsat si vlastni rozbiti jako normu", jen obracena: tady by
se zapsala vlastni oprava, ktera nic neopravuje. Vratila se, hranicni pripad
z zkousky zmizel, a prycina nepravidelneho padu zustala nezjistena.

**CO ZBILO VYZKUMOVAT.** Vypadatnuti je porad nepopsana pricina, ne
prokazana chyba. Rozhodne mereni: brana pusena opakovane, aby se vedelo,
zda vubec a s jakou cetnosti pada, a s cim ve stavu se lisi.

Souvisejici: D9, D58, D47.


## D60. Graphite & Marigold a Precision outline jsou novy vizualni smer Papayai (4. rijna 2026)

Rozhodnuti vlastnika po schvaleni smeru A, cele palety a ikonove varianty A. Nahrazuje barevne hodnoty D55, ale nerusi jeho materialovou hierarchii, reliéf, zaobleni ani ctyri standardni `--mat-*` role. Tyto vrstvy zustavaji; meni se jejich barevny zaklad. D55 se neupravuje a zustava historii.

| Role | Den | Noc |
| --- | --- | --- |
| Stranka | `#F5F3EC` | `#171713` |
| Panel | `#FFFDF6` | `#25241D` |
| Ink / ink-2 | `#22211A` / `#555349` | `#F5F2E8` / `#D0CCB8` |
| Akcentovy text / akcentova vypln / text na vyplni | `#624400` / `#6C4E00` / `#FFFFFF` | `#F1CC59` / `#F1CC59` / `#231E0C` |
| Fokusovy obrys | `#6C4E00` | `#F1CC59` |
| Ohraniceni / vybrana plocha | `#D5D1C3` / `#EEE8D8` | `#514E42` / `#37321E` |

Role `--akcent` (vypln), `--akcent-ink` (text na plose) a `--akcent-tuz` (text na vyplni) zustavaji oddelene. Denni akcentovy text `#624400` ma 8,06:1 na strance `#F5F3EC`, 8,79:1 na panelu `#FFFDF6` a 7,32:1 na vybrane plose `#EEE8D8`. Nocni akcentovy text `#F1CC59` ma 11,57:1 na strance, 10,03:1 na panelu a 8,26:1 na vybrane plose. Fokusovy obrys `#6C4E00` v Dni a `#F1CC59` v Noci ma na plose stranky 6,93:1 a 11,57:1. Hlavni text na strance a panelu meri 13,90 az 16,05:1, sekundarni text 7,59 a 9,65:1, text primarniho tlacitka 7,70:1 ve dne a 10,71:1 v noci. Jde o pary jadra palety, ne o mereni vsech vykreslenych kombinaci. HIG ma minimum 4,5:1 pro text a doporucuje mirit na 7:1, zejmena u maleho textu. Kazdy skutecny stav, material, graf a fokus se musi zmerit po implementaci.

Ikonovy jazyk je Precision outline: jedna licencne vhodna SVG rodina na mrizce 24, s jednotnym tahem a optickym zarovnanim. Aktivni stav je viditelny, ale popisky zustavaji. Do sdilene PWA se nekopiruji soubory Apple SF Symbols; soucasny `preview/ikony.js` uz vymezuje Lucide ISC jako povolenou licenci a SF Symbols jako zakazane (`preview/ikony.js:1-22`).

Smer A znamena adaptivni pracoviste pro uzke a siroke obrazovky, ne novy router. Vlastni SVG grafy zustavaji; nativni Swift Charts se do sdilene PWA neprebira (`preview/build.py:144-231`, `:368-371`, `preview/kresba.js:1-11`). Datovy kontrakt a cesta zapisu zustavaji beze zmeny (`preview/data.js:610-651`, `:1509`). Ikona aplikace ani znacka se timto rozhodnutim nemeni.

D55 zaznamenalo pres 740 pevnych hex hodnot v jedenacti souborech; samotna zmena tokenu proto nestaci (`docs/rebuild/decisions.md:1472-1476`). Implementace musi zmapovat celou aplikaci a overit den, noc, zvyseny kontrast a skutecne slozene povrchy. Souvisejici: D12, D29, D53, D55.