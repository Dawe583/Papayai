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
