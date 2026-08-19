# Design systém

Skeuomorfismus v čisté černobílé. Cílem je, aby appka vypadala jako přesný
přístroj, ne jako appka s efekty. To je rozdíl mezi nadčasovým a rokem 2012.

---

## Metafora

QuantX je **měřicí přístroj z dílny**. Tělo z černě eloxovaného hliníku, čelní
panel z bílého smaltu, gravírované popisky, sklo nad ciferníky, vroubkované
knoflíky, kovové páčky. Někde mezi kalkulačkou od Brauna, magnetofonem Nagra
a mechanickými stopkami.

Referenční svět, ze kterého se čerpá: Dieter Rams, laboratorní a letecké
přístroje, tiskařský lis, psací stroj, hodinky bez data, klapková cedule na
nádraží. Referenční svět, ze kterého se **nečerpá**: iOS 6, kůže se stehy,
dřevěné poličky, plastový lesk, filc.

Pravidlo: napodobujeme **materiál a mechaniku**, ne dekoraci. Kůže na
kalendáři byla dekorace. Vroubkování na knoflíku má funkci: říká prstu, že se
tím dá otáčet.

---

## Vzduch

Nejdůležitější pravidlo rozvržení a zároveň to, co se v první verzi návrhu
nepovedlo. Když se skeuomorfismus dělá naivně, skončí to tak, že každá skupina
obsahu dostane vlastní vystouplou kartu. Výsledkem je hromada polštářů: nic
nemá přednost, oko nemá kde odpočívat a přístroj vypadá jako appka s efekty.

Náprava jsou tři věty.

**1. Displej JE čelní panel přístroje.** Není to prázdné plátno, na které se
kladou krabičky. Je to smaltovaná deska. Obsah leží přímo na ní, stejně jako
tisk leží na desce skutečného přístroje. Pozadí obrazovky proto má vlastní
přechod pod 145 stupni a tvoří jednu souvislou plochu odshora dolů.

**2. Na obrazovce je nejvýš jeden vystouplý předmět.** Ciferník, hlavní
tlačítko, počítadlo. Všechno ostatní je rytina, tedy typografie a vlasové
linky. Medailon v liště se do rozpočtu nepočítá, ten je součástí rámu appky.

**3. Oddělovat se má v tomhle pořadí:** nejdřív mezerou, pak vlasovou linkou,
a teprve když ani to nestačí, plochou. Plocha je poslední možnost, ne první.

### Test, jestli smí něco vystoupit

Než něco dostane pozadí a stín, musí projít všemi třemi otázkami:

1. **Je to věc, kterou bych mohl fyzicky zvednout?** Karta zakázky ano,
   skupina tří čísel ne.
2. **Dá se s tím hýbat, mačkat to nebo otáčet?** Tlačítko ano, nadpis ne.
3. **Je to na obrazovce jediné takové?** Když by vystouplé věci byly dvě,
   jedna z nich vystupovat nemá.

Když neprojde, je to text na panelu. To je výchozí stav, ne ochuzená varianta.

### Rytmus mezer

Mezery se berou jen z téhle stupnice, nic mezi tím:

| Krok | Hodnota | Kde |
| --- | --- | --- |
| s1 | 8 | uvnitř dvojice, popisek k hodnotě |
| s2 | 16 | mezi řádky jedné skupiny |
| s3 | 26 | první prvek pod stavovým řádkem |
| s4 | 38 | mezi sekcemi |
| s5 | 54 | kolem hlavního čísla obrazovky |
| s6 | 76 | výjimečně, když má obrazovka dýchat úplně |

Vodorovné okraje displeje jsou 28 bodů. Vlasové linky, které oddělují sekce,
se do okrajů nevejdou, ale jdou přes celou šířku (`.rule.bleed`), protože na
skutečném panelu je rytá čára vedená přes celou desku.

### Rozpočet plochy

Součet vystouplých ploch (přístroje, tlačítka, počítadla) má zůstat **pod
18 procenty plochy displeje**. Není to estetický pocit, je to měřitelné číslo
a hlídá ho `preview/projdi.js` na appce ve skutečné velikosti telefonu, 390 na
844 bodů, proti obdélníku `.stage`. Rámečkové skripty `preview/dev.js`
a `preview/check.js` totéž číslo jen vypisují pod jménem `vyvysRamec`: jejich
rámeček měří 302 na 648 bodů, což není žádný telefon, a podíl v něm vychází
zhruba dvojnásobný. Když číslo roste, znamená to, že se do rozvržení vracejí
krabičky.

### Anatomie obrazovky

Shora dolů skoro každá obrazovka vypadá takhle:

```
stavový řádek
   s3
mikropopisek, tedy kde jsem
   s4
hlavní číslo nebo název
   s5
obsah, seznamy dělené vlasovými linkami
   volné místo
lišta s medailonem
```

Hierarchii nese typografie, ne rámečky: rytý mikropopisek nad hodnotou,
jedno velké číslo na obrazovku, zbytek v jedné velikosti.

### Prázdno je stav

Když nic nehoří, je pásek prázdný. Když nejsou nezařazené zápisy, je hromádka
prázdná a obrazovka je z devadesáti procent volná deska. To není nedodělek,
to je informace: je uklizeno. Appka to nesmí zaplňovat výplní.

---

## Barva

Nulová sytost. Všechno je černá, bílá a jejich směsi. Žádný modrý ani teplý
nádech, ani ve stínech. To je tvrdší zadání než neumorfismus na webu, kde stíny
mají modrý nádech, a je to schválně: bez barvy musí hloubku odvést jen světlo.

Tónová stupnice, deset kroků, používá se jich pět najednou:

```
K00 #000000   K10 #0A0A0A   K20 #141414   K30 #1E1E1E   K40 #2E2E2E
K50 #6B6B6B   K60 #A8A8A8   K70 #D6D6D6   K80 #EDEDED   K90 #F7F7F7   K100 #FFFFFF
```

Sytost je vždy 0. Když bude potřeba zvýraznit stav (chyba, běžící nahrávání),
řeší se to **kontrastem a pohybem**, ne barvou. Červená kontrolka je tady
černá kontrolka, která svítí, tedy tmavne a pulzuje.

---

## Světlo

Nejdůležitější pravidlo celého systému.

- **Jeden zdroj světla, vlevo nahoře, pod úhlem 145 stupňů.** Stejný ve všech
  obrazovkách, ve všech skinech, ve widgetech i v ikoně.
- Světlo se nikdy neotáčí podle prvku. Prvek se otáčí podle světla.
- Každý povrch má proto **světlou hranu nahoře vlevo** a **stín dole vpravo**.
- Zapuštěný prvek to má obráceně a je to jediný způsob, jak se v černobílé pozná
  díra od kopečku.

Stupnice hloubky, pět úrovní, převzatá z neumorfismu na webu a zbavená barvy:

| Úroveň | Použití | Vnější stín |
| --- | --- | --- |
| E0 | podklad panelu | žádný |
| E1 | drobná dlaždice, štítek | `-4 -4 10 bílá 0.9` a `5 6 12 černá 0.28` |
| E2 | karta, tlačítko | `-9 -9 20 bílá 0.95` a `11 13 27 černá 0.34` |
| E3 | vysunutý modul, knoflík | `-13 -13 27 bílá 1.0` a `16 19 38 černá 0.40` |
| E4 | dialog nad vším | `-16 -16 34 bílá 1.0` a `22 26 52 černá 0.48` |
| EIN | zapuštění, stisk, sklo | `inset 7 7 15 černá 0.34` a `inset -7 -7 15 bílá 0.95` |

V tmavém skinu se hodnoty nepřevrací. Bílá zůstává nahoře vlevo, jen je slabší
(0.10 až 0.18), a černý stín je hlubší. Kdyby se stíny prohodily, světlo by
přišlo zprava zdola a celý přístroj by se rozpadl.

**Zrnitost**: přes každý velký přechod jde šum 3 až 5 procent. Bez něj vzniknou
na velkých černobílých přechodech pruhy, zvlášť na OLED. Šum se generuje
shaderem, ne obrázkem, aby nebylo vidět opakování dlaždice.

---

## Světlo, které se hýbe

Podpisová vlastnost. Telefon má gyroskop, takže **odlesk na kovu a na skle se
posouvá podle náklonu**. Nakloním telefon a po hraně knoflíku přejede světlo,
sklo nad ciferníkem chytne odlesk, gravírovaný text na okamžik vystoupí.

Detaily:

- Rozsah je malý, plus minus 12 stupňů náklonu odpovídá posunu odlesku o pár
  bodů. Musí to být na hranici vnímatelnosti, jinak je to atrakce.
- Reaguje jen sklo, leštěný kov a hrany. Papír a guma ne, protože ty se
  v realitě nelesknou.
- Vypnout se dá jedině páčkou Pohyblivé světlo v Nastavení, tedy volbou
  člověka přímo v appce. Na systémové snížení pohybu appka vědomě
  nereaguje, viz oddíl Přístupnost, bod 4.

Tohle je věc, kterou skeuomorfismus v roce 2013 neuměl, protože se kreslil do
obrázků. Dneska je z toho shader a je to přesně ten prvek, kvůli kterému bude
appka působit fyzicky a ne retro.

---

## Materiály

Každý povrch v appce je jeden z šesti materiálů. Nic mimo tenhle seznam.

**Smalt (papír)**
Světlý čelní panel. Přechod K90 do K70 pod úhlem 145 stupňů, jemné zrno, ostrá
hrana. Nese gravírovaný text. Nelesklý.

**Ocel**
Broušený kov. Podélné vlákno (anizotropní odlesk), přechod K30 do K10, odlesk
reaguje na náklon. Používá se na tělo přístroje a na knoflíky.

**Sklo**
Nad ciferníky a počítadly. Zapuštěná hrana, uvnitř slabý přechod bílé 0.06,
jeden diagonální odlesk, který se hýbe. Pod sklem je vidět tisk, ale nikdy ne
interaktivní prvek, protože přes sklo se nedá zmáčknout.

**Guma**
Tlačítka, která se mačkají často. Matná, K40, měkká hrana, při stisku se
opticky stlačí o 2 body. Nemá odlesk.

**Papír**
Seznamy a Kronika. Linkovaný, vlákno papíru jako velmi jemné zrno, tisk
černou, žádný stín pod textem.

**Tuš**
Samotný text a čáry. Plná černá nebo plná bílá, nikdy šedá kvůli efektu.
Šedá se používá jen na potlačený obsah a musí projít kontrastem.

---

## Komponenty

Katalog je schválně krátký. **Většina obsahu v appce není komponenta**, je to
text ležící na panelu. Komponenta se sáhne, až když jde o ovládací prvek nebo
o skutečný předmět.

| Komponenta | Vypadá jako | Chování |
| --- | --- | --- |
| **Lišta** | rytá čára přes desku a pod ní ovládání | Dole, na všech obrazovkách. Není to plocha, je to linka se čtyřmi sloty a medailonem |
| **Medailon** | terč s vroubkovaným prstencem | Hlavní tlačítko s logem. Stisk nabídka, podržení zápis, otočení skok |
| **Tlačítko** | gumové tlačítko v panelu | Stisk zapustí o 2 body, stín se změní na EIN, krátká haptika |
| **Páčka** | kovová přepínací páčka | Táhne se, cvakne, drží v poloze. Nahradí systémový přepínač |
| **Knoflík** | vroubkovaný otočný knoflík | Otáčí se prstem, po zubech haptika, na nastavování hodnot |
| **Šoupátko** | posuvník s rýhovanou hlavou | Pro rozsahy, s hmatnou stupnicí |
| **Klapkové počítadlo** | cedule na nádraží | Peníze a velká čísla, překlápí se po číslicích |
| **Budík** | ciferník s ručičkou pod sklem | Tři na panelu, ručička má setrvačnost a mírně přejede |
| **Štítek** | vylisovaný štítek z pásky | Popisky sekcí, vytlačený text |
| **Karta** | tuhý karton | Zakázka, klient. Má tloušťku, hranu a stín |
| **Šuplík** | zásuvka s úchytem | Vysouvací obsah, tahá se za úchyt |
| **Kontrolka** | doutnavka za sklem | Stav. Nesvítí barvou, ale jasem a pulzem |
| **Modul v nabídce** | rytá značka na desce | Ikona a popisek ve dvou sloupcích, bez plochy a bez rámečku |
| **Sklopná krytka** | krytka nad spínačem | Před nevratnou akcí, musí se odklopit |

Sklopná krytka je hezký příklad, jak metafora řeší reálný problém: smazání
zakázky se nepotvrzuje dialogem, ale odklopením krytky a stiskem spínače pod
ní. Rychlejší než dialog a omylem se to nestane.

**Medailon** je pohledově nejdůležitější prvek celé appky, takže má vlastní
pravidla:

- Průměr 60 bodů, prstenec 9 bodů, logo 21 bodů. Sedí v kruhovém lůžku
  o průměru 72 bodů, vyfrézovaném přímo do panelu (EIN).
- Přesahuje 30 bodů nad rytou linku lišty a linku v tom místě přeruší. Je to
  jediný prvek v appce, který přesahuje přes jiný prvek, a proto působí jako
  skutečná součástka zasazená do desky.
- Prstenec je jediné místo s vroubkováním jemnějším než 3 stupně. Při
  zmenšení pod 48 bodů (widget, Watch) se vroubkování vypouští, jinak
  se slije do šedé.
- Logo je vždy plná černá nebo plná bílá podle skinu, nikdy šedá, nikdy
  s vlastním stínem. Rytina se dělá lůžkem kolem loga, ne stínem pod ním.
- Otáčení prstence při nahrávání zápisu je pomalé, jedna otáčka za zhruba
  půl minuty. Rychlejší už je atrakce. Dřív tu stály běžící stopky; ty
  v appce nejsou od škrtu hodin a prstenec zůstal jedinému ději, který
  doopravdy běží na pozadí.

---

## Typografie

Od položky 7 backlogu (Davidovo zadání ze 14. srpna) nese celou appku
jedno přibalené písmo: **Space Grotesk**, proměnná osa vah 300 až 700,
subset s původem a otiskem v `preview/pismo/README.md`. Appka běží
offline a pro písmo nesmí sahat na síť, proto je vložené jako base64
v `preview/etalon.css`.

- **Váha 500** na velká čísla, nadpisy a gravírované popisky, tedy na
  všechno vyryté. Dřívější dvojici Instrument Serif a Google Sans Flex
  nahradila jedna rodina, hierarchii drží váha a velikost.
- **Váha 400** na rozhraní, seznamy, text. Jiné váhy se nepoužívají.
- **Všechna čísla tabulková.** V přístroji se číslice nesmí kývat.
- Popisky na panelu **verzálkami s prostrkáním 0.08 em**, jako ražba do kovu.
- Velikosti: číslo na panelu 64 bodů, nadpis modulu 28, řádek seznamu 17,
  popisek 12.

**Rytina** je vlastní efekt textu: na světlém skinu tmavý text plus 1 bod bílého
stínu dolů, na tmavém skinu světlý text plus 1 bod černého stínu nahoru. Vypadá
to, jako by byl text vyrytý do materiálu. Používá se jen na popisky a štítky,
nikdy na běžný text, protože zhoršuje čitelnost při malé velikosti.

---

## Pohyb

Všechno má hmotu. Nic nemizí prolnutím.

- Pružiny místo křivek. Odezva 0.28 až 0.42, tlumení 0.75 až 0.9.
- Stisk je okamžitý (do 80 ms), návrat pomalejší. Tak se chová guma.
- Modul se vysouvá z panelu jako karta ze slotu, tedy zespodu, s krátkým
  dojezdem.
- Ručička budíku dojede k hodnotě, o kousek přejede a vrátí se.
- Klapkové počítadlo překlápí číslice postupně zprava, ne všechny naráz.
- Seznamy mají setrvačnost a odraz na konci.
- Nic neproblikává. Když se něco načítá, ručička se rozkmitá, jako když
  přístroj hledá signál.

### Jak je to postavené

Doktrína výš je zadání, `preview/pohyb.css` a `preview/pohyb.js` jsou její
překlad. CSS umí přechody a klíčové snímky, JavaScript to, co CSS neumí:
protočit číslici na hodnotu, otočit ručičku o vypočítaný úhel, rozložit
zpoždění po řádcích a přečíst náklon telefonu.

Odlesk podle náklonu jde do jediné proměnné `--tilt`, kterou už drží
`etalon.css` jako registrovanou vlastnost. Kov si podle ní kreslí odlesk
sám, pohyb do něj jen tlumeně zapisuje. Bez tlumení by odlesk kmital
s chvěním ruky.

Vypínač pohybu žádný není, animace a efekty běží všude, na PC i na
mobilu, bez omezení a výjimek. Je to vědomé rozhodnutí Davida ze
14. srpna (`16-backlog.md`, položka 7): dřívější vypínání přes systémové
snížení pohybu a přes plochý režim je zrušené. Plochý režim zůstal jako
čistě vzhledový přepínač (zahodí přechody, stíny a zrno), pohyb nechává
běžet v plné době. Stavové animace, tedy pulz kontrolky, otáčení
prstence a hledající ručička, tím přestaly být výjimkou a jsou prostě
součástí jednoho pravidla.

---

## Zvuk a haptika

Haptika je zapnutá vždycky, zvuk je volitelný a defaultně vypnutý.

| Akce | Haptika | Zvuk |
| --- | --- | --- |
| Stisk tlačítka | lehká | tiché cvaknutí gumy |
| Přehození páčky | tvrdá | kovové cvaknutí |
| Otáčení knoflíku | jemná po krocích | tikot |
| Stisk medailonu | střední, s dozvukem | dutší cvak kovu |
| Překlopení počítadla | žádná | klapnutí cedule |
| Start stopek | dvojitá | cvak mechaniky |
| Chyba | dvojitá tvrdá | žádný |

---

## Dva skiny

**Den**: bílý smaltovaný panel, černá rytina, ocelové ovládání. Čitelný na
slunci.

**Noc**: černě eloxované tělo, bílá rytina, ovládání tmavší než panel. Na OLED
je podklad plná černá, takže tělo přístroje splyne s displejem a zůstanou jen
plovoucí prvky.

Není to inverze. Světlo zůstává vlevo nahoře, mění se materiál. Přepínání je
buď podle systému, nebo ručně páčkou v nastavení, a ta páčka je fyzicky nejhezčí
věc v celé appce, takže stojí za to ji tam mít.

---

## Přístupnost

Skeuomorfismus umí být nepřístupný, když se hloubka plete s informací. Pravidla,
která to hlídají. Web má prohlášení podle WCAG 2.2 AA, appka by neměla být horší,
s jednou vědomou a přiznanou výjimkou: zastavení pohybu, viz bod 4.

1. **Kontrast textu minimálně 4.5:1** vůči skutečnému podkladu v místě textu,
   ne vůči průměru přechodu. Měří se na nejsvětlejším i nejtmavším místě
   přechodu pod textem.
2. **Hloubka nikdy nenese informaci sama.** Zapnutá páčka má i popisek nebo
   polohu, kontrolka má i text stavu.
3. **Dynamický typ** až do největší velikosti. Panely rostou, text se nikdy
   neořezává. Klapkové počítadlo se při velkém písmu mění na obyčejné číslo.
4. **Snížení pohybu** appka vědomě ignoruje a pohyb nechává běžet.
   Je to rozhodnutí Davida ze 14. srpna (`16-backlog.md`, položka 7):
   animace a efekty všude, bez omezení a výjimek. Kdo chce klidnější
   přístroj, má v Nastavení páčku Pohyblivé světlo a plochý režim.
   Tenhle bod je zároveň jediné místo, kde appka vědomě nesplňuje
   úroveň AA: kritérium 2.2.2 (Pause, Stop, Hide) žádá u samospouštěného
   pohybu delšího než pět vteřin mechanismus zastavení, a ten v appce
   není. Nekonečné animace (pulz kontrolky, otáčení prstence, hledající
   ručička, dýchání značky) ani setrvačnost plynulého rolování se
   vypnout nedají: páčka Pohyblivé světlo řídí jen odlesk podle náklonu
   a plochý režim pohyb nezastavuje. Prohlášení o shodě proto platí
   jen s touhle výjimkou.
5. **Snížení průhlednosti** zploští sklo na plnou plochu.
6. **Zvýšení kontrastu** přidá prvkům jednobodovou obrysovou linku.
7. **Plochý režim** jako vlastní přepínač: zachová geometrii a rozvržení,
   zahodí přechody, stíny a zrno. Užitečné i na starším zařízení. Pohyb
   nezastavuje, od 14. srpna je to čistě vzhledový přepínač.
8. **VoiceOver** popisuje prvky funkčně, tedy "páčka stopek, vypnuto", ne
   "obrázek".
9. **Cíle dotyku minimálně 44 bodů**, i když je knoflík vizuálně menší.

### Co ukázalo měření náhledu

Náhled prošel auditem, kde se kontrast neměřil proti tokenům, ale proti
skutečně vykresleným pixelům pod každým políčkem písmen. Nálezy a stav:

| Nález | Naměřeno | Stav |
| --- | --- | --- |
| Rytý mikropopisek proti tmavšímu konci panelu | 2.60:1 (Den), 3.33:1 (Noc) | opraveno, tuš 3 je teď `#606060` a `#878787` |
| Sloupečky grafu proti panelu | 1.02:1 | opraveno, sloupec má rytý obrys, 4.92:1 |
| Nesplněná část fázového pásku | 1.35:1 (Den), 1.09:1 (Noc) | opraveno, dráha má vlastní token `--track`, 3.01:1 |
| Knoflík páčky proti dráze | 1.19:1 | opraveno, knoflík má obrys a nese značku O a I |
| Tlačítko bez plochy (`.pill.ghost`) | 1.03:1 | opraveno, má rytou hranici |
| Drážka hledání proti panelu | 1.68:1 | opraveno, má vnitřní rytou hranu |
| Stav páčky pro odečítač obrazovky | chybí role i hodnota | v appce `Toggle` s vlastním stylem, tedy `role="switch"` a `aria-checked` |

### Druhé měření, po zavedení materiálů

Tokenový výpočet výše říká, jaký je poměr tuše proti tokenu panelu. Neříká,
co je pod písmenem doopravdy, protože přes panel jde ještě zrno a ztmavení
smaltu k okrajům. Druhé kolo se proto měřilo na vykreslených pixelech: u
každého políčka textu se skryje barva písma, stránka se vyfotí a v jeho
obsahovém poli se najde nejsvětlejší a nejtmavší pixel podkladu.

Co to ukázalo a jak to dopadlo:

| Nález | Naměřeno na pixelech | Stav |
| --- | --- | --- |
| Mikropopisek v Noci, nejhorší místo panelu | 4.40:1, tedy pod laťkou, ačkoliv token hlásil 4.54:1 | opraveno, tuš 3 v Noci je `#878787`, teď 4.74:1 |
| Mikropopisek v Dni, pravý dolní roh u lišty | 4.57:1, po přidání smaltu 4.48:1 | opraveno, tuš 3 v Dni je `#606060`, teď 4.67:1 |
| Zrno přes panel | odchylka kanálů až 3 úrovně, tedy nenulová sytost | opraveno, zrno se skládá z pevně šedé barvy a šumu jen v kanálu alfa, odchylka 0 |

Rozdíl mezi tokenem a pixelem je poučení, které platí i do appky: **laťka
4.5:1 se musí měřit proti vykreslenému podkladu, ne proti tokenu.** Jakmile
přes panel jde jakákoliv další vrstva, token lže ve prospěch návrhu.

**Zbývá nejtěžší věc: dynamický typ.** Při dvojnásobné velikosti písma by se
z dnešního rozvržení uřízlo 48 až 518 bodů podle obrazovky, protože náhled
staví na pevných pixelech a pevné výšce displeje. V appce se to řeší jinak
a musí se to udělat hned na začátku, ne dodatečně:

- každá velikost přes `@ScaledMetric` nebo `Font.custom(...).relativeTo(...)`,
  nikdy pevný bod,
- obsah obrazovky v `ScrollView`, aby přetečení odrolovalo místo useknutí,
- dvojice hodnot vedle sebe a mřížka nabídky přes `ViewThatFits`, nad
  velikostí xxxLarge do jednoho sloupce,
- klapkové počítadlo se nad velkou velikostí mění na obyčejné číslo,
- laťka je kategorie AX3, ne jen xxxLarge.

Náhled v prohlížeči tohle neověří. Ověří to až první běh na zařízení
s nastaveným velkým písmem, a je to jeden z důvodů, proč fáze 0 nekončí
u obrázků.

---

## Čeho se vyvarovat

Seznam věcí, které z toho udělají laciný retro efekt.

- Víc než jeden zdroj světla.
- Stín, který má jinou barvu než černou nebo bílou.
- Lesk přes celé tlačítko, ta bublina z roku 2010.
- Zkosení na malých prvcích. Pod 24 bodů se hloubka nepozná a jen to zašpiní.
- Textura s viditelně opakující se dlaždicí.
- Kůže, stehy, dřevo, filc, papír s ohnutým rohem.
- Stín pod běžným textem.
- Ikony s vlastní hloubkou. Ikony jsou rytina, tedy jednobodová linka.
- Animace delší než 0.45 sekundy.
- Efekt, který nemá fyzický protějšek. Když se to nedá vysvětlit větou "chová
  se to jako X", ven s tím.

Nadčasovost tady znamená zdrženlivost. Přístroj je působivý tím, že je přesný,
ne tím, že je bohatě zdobený.

---

## Logo

Značka z dsak.tech, tedy `assets/logo.png` na webu a `preview/logo.png`
v tomhle repozitáři. Je vertikálně symetrická, takže na kruhový medailon sedí
bez úprav a bez optického dorovnávání.

Jak se používá:

- Vždy jako **maska**, ne jako obrázek. Plocha se obarví aktuální barvou tuše,
  takže jedna značka funguje ve světlém i tmavém skinu.
- Nikdy se nedeformuje, nerotuje, nedostává vlastní stín ani obrys.
- Kolem loga je volné pole minimálně poloviny jeho šířky. V medailonu to
  vychází přesně na zapuštěnou plochu terče.

Jedna praktická věc: **značka existuje jen jako PNG.** Na medailon v 3x
rozlišení to stačí, ale na ikonu aplikace a na velký terč je potřeba vektor.
Buď překreslit do SVG, nebo vytáhnout z původního zdroje, jestli existuje.
Je to malá práce, ale musí být hotová dřív, než vznikne ikona.

---

## Ikona aplikace

Černá eloxovaná destička, na ní bílá rytina loga. Jeden odlesk zleva nahoře,
ve světlé variantě obráceně. Žádný text, žádný přechod přes celou plochu.
Ikona je vlastně medailon z lišty, jen bez vroubkovaného prstence.

---

## Co se přebírá z webu dsak.tech

- Logo, jako maska na medailonu a na ikoně.
- Systém stínů z neumorfismu, zbavený modrého nádechu (viz `--neu-out`,
  `--neu-in` v `style.css`).
- Úhel přechodu 145 stupňů.
- Písma se od položky 7 backlogu nepřebírají: appka nese vlastní
  přibalený Space Grotesk pod OFL, viz `preview/pismo/README.md`.
- Křivka pohybu `cubic-bezier(0.16, 1, 0.3, 1)` jako výchozí pro dojezdy.
- Zdrženlivý tón textů: krátké věty, žádné superlativy, žádné pomlčky.

Nepřebírá se modrá `#3455fa`. V appce žádná barva není.
