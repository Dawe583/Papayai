# Grafy jako přístrojová plocha - 6. září 2026

Tato iterace nahrazuje zdrženlivou grafovou vrstvu z dokumentu 41.
Primární časové grafy mají grafitovou plochu, výšku kresby alespoň
256 px, kontrastní řady, skutečné vzorky a jemnou výplň pod křivkou.
Stín používá společnou stupnici povrchů; další recept nepřibývá.

Home nyní zobrazuje dvanáct měsíců uhrazených příjmů z D.rok().
Volba vyplnit přepočítává šířku po změně hostitele včetně místa osy Y.
Prázdný stav používá malé SVG os bez vymyšlené datové křivky.

Pipeline vykresluje jednotlivé fáze jako vodorovné pruhy. Každá má
jméno, částku a vlastní řádek pro dotyk. Měřítko vychází z maxima všech
fází: pozdější fáze vyšší než první se proto nezkreslí ořezem.
Klávesnice a ukazatel zpřístupňují i nulové fáze. Plná jména zůstávají
v popisku, když je nutné viditelný název zkrátit.

Prstence mají 50 dílků kalibrace a vnitřní plochu. Cash zvětšuje průměr
z 96 na 148 px a na úzkém telefonu skládá legendu pod prstenec.
Sloupce, histogramy, bodové grafy a ukazatele sdílejí sjednocené tahy,
zaoblení a popisky. Hodnoty a provozní data se nemění.

## Ověření

Plný audit mezilehlého sestavení e48727e9441b: 40 obrazovek,
340 variant, nula selhání a chyb konzole. Přísná shoda: 40 obrazovek,
oba motivy, nula rozdílů. Po opravě stupnice stínů a doplnění prázdných
stavů má finální sestavení f5568680be00 cílený audit 20 variant bez
selhání a chyb konzole. Samostatné testy ověřují skutečné hodnoty,
nulové fáze, změnu šířky, výměnu grafu za prázdný stav a ovládání.

Finální Projdi: 63 úkonů, nula selhání, chyb konzole a problémů
v prázdné aplikaci. Galerie prošla včetně kontrastu a mačkání textu.
Stolní brána dokončila 400 měření na pěti šířkách bez selhání.
Samostatná grafová sada prošla včetně čekání na překreslení SVG
po změně viewportu.

Starší záznam `docs/45-surface-upgrade.md` ze 5. září 2026 uvádí dva sousední
fakty, které se nesmějí stlačit dohromady: opravené zalamování legendy
kalendáře odstraňuje přetečení na 1194 px, ale oprava byla ověřena jen
cíleně na 1194 a sousedních šířkách, takže celý běh 400 měření po opravě
znovu opakován nebyl. Tvrzení výše o 400 měřeních bez selhání se tím neruší
ani se starší záznam neoznačuje za nepravdivý: jde o dva různé běhy.

Snímky testovacího běhu používají data z testovacího generátoru.
Do otevřené aplikace ani do Supabase se testovací data nezapisují.
Galerie je statický přehled komponent; nové dynamické uspořádání
pipeline a roční historie se ověřuje v sestavené aplikaci.
