# Vizuální přestavba, 6. září 2026

## Zadání a rozsah

David požádal o výraznější, prémiovější a minimalistický skeuomorfní
vzhled celé aplikace. Dosavadní integrace byla nejprve odeslána na main
v commitu 6c5abfd. Tato změna upravuje prezentaci existující aplikace.

## Kompozice a materiál

Home má finanční čelo, dvě doplňující hodnoty, kompaktní akce a souvislý
seznam čekajících věcí. Na desktopu stojí termíny a další kontext vpravo,
na telefonu následují pod hlavním obsahem. Odstraněné duplicitní hpKpi,
hpGraf a hpReport neměly ve skutečném rendereru žádný zápis; jejich nuly
nebyly provozní údaj. Původní plněné sloty a navigace zůstávají.

Cash má vlastní hlavičku a finanční souhrn. Další obsah tvoří dva
samostatné toky, takže vysoký blok vpravo nevytváří prázdnou řadu vlevo.
Čísla používají souvislou sazbu, kterou nepřerušují černé klapky.

Sdílená vrstva surface.css sjednocuje navigaci, seznamy, tabulky, pole,
segmenty, upozornění a dialogové ovladače. Čtecí plocha je neutrální,
zvednuté jsou především ovladače. Sekce odděluje mezera a jemná linka.
Stolní navigace má grafitový povrch široký 224 px, mobilní dock zůstává
samostatným hmatovým objektem.

Paleta: Paper #FAFAFA, Porcelain #F2F2F2, Graphite #181818,
Stone #686868, Hairline #DDDDDD a Chalk #FFFFFF. Noční motiv používá
obrácenou neutrální hierarchii. Systémové písmo patří ovládání a textu,
bundled Space Grotesk nadpisům a hlavním číslům.

Grafová vrstva chart-design.css odstraňuje dekorativní studny kolem SVG,
sjednocuje legendy a zachovává skutečné řady i jejich rozměry. Sekundární
křivky mají čárkování respektující pathLength=1. Trychtýř už nekreslí dvě
vnitřní dekorativní kopie téže hodnoty. Tooltip má jemný stín; významové
šrafy, osy, interakce a klávesnice zůstávají.

Obě finální CSS vrstvy se skládají za styly obrazovek. Galerie používá
totéž pořadí, takže její vložené fragmenty nepřebíjejí dokončený vzhled.
Sestavené výstupy stále vznikají pouze přes preview/build.py.

## Referenční principy

[Things](https://culturedcode.com/things/) poskytlo vzor pro klidnou
čtecí plochu a členění úkolů mezerami. [Linear Insights](https://linear.app/insights)
pro hierarchii analytiky a os. [Raycast](https://www.raycast.com/blog/a-fresh-look-and-feel)
pro kompaktní ovládací plochu. Převzaté jsou principy kompozice,
nikoli jejich značky, obrázky nebo cizí komponentový kód.

## Ověření

Sestavení 4947a96352d8 prošlo úplným skeu auditem: 40 obrazovek,
340 variant, nula selhání a chyb konzole. Zahrnuje 375, 402, 1440
a 1920 px, oba skiny, rozbalené Settings, Radar Web a dlouhý obsah.
Desktopová brána provedla 400 měření na pěti šířkách, nula přetečení
a rozdílů povrchů. Projdi provedlo všech 63 úkonů bez selhání.

Galerie má 43 pohledů včetně vysunutých ploch: nula problémových,
nula textů pod kontrastní laťkou, nula vad měření a nula případů
mačkání textu. Dlouhé obrazovky dál používají své stávající posouvání;
počty dekorativních stínů jsou diagnostika, nikoli tvrzení o funkci.

Poslední změna pouze legendy Cash a zarovnání paty Actions vytvořila
sestavení 85488ae76f24. Obě obrazovky prošly cíleně všemi čtyřmi šířkami
a oběma skiny, navíc Home s dlouhým obsahem: 20 měření, nula selhání
a chyb konzole. Finální úplná přísná shoda se skeu vzhledem prošla nad všemi 40
obrazovkami: 3 164 porovnaných vzorků, nula rozdílů počtu, tvaru
nebo velikosti buněk a sloupců, žádné chyby konzole.

Shoda-test: 15 tvrzení prošlo. Lovec, Tým s TZ=UTC a iOS nasucho prošly.
Poslední kontrola je kontrola webové PWA a jejího vzhledu; iOS nasucho
nenahrazuje sestavení v Xcode. Provozní data ani nové funkce se touto
vizuální přestavbou nepřidávají.
