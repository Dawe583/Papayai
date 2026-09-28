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
