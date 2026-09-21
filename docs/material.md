# Materiál kůže Surface

Papayai má dva vzhledy. **Sklo** je plochý minimalismus podle Material UI
a HeroUI a jeho pravidla drží `docs/03-design.md`. **Surface** je druhá
kůže, zapíná ji třída `plochy` na `<body>`, a je to lisovaný plast.
Tenhle dokument drží její pravidla.

Kůže je kolmá na skin: `skin-den` a `skin-noc` platí v obou.

Na tenhle soubor odkazuje jedenáct komentářů v `preview/pohyb.css`,
`preview/pohyb.js` a `preview/etalon.css`. Do 3. září 2026 soubor
neexistoval a všech jedenáct odkazů viselo do prázdna; vznikl s vlnou 17,
která ta pravidla stejně přepisovala.

---

## 1. Rodina povrchů. Pět stupňů hmoty

Zavedla je vlna 15. Nejsou to elevace, jsou to MATERIÁLY: každý má
vlastní výplň, vlastní roli a vlastní odpověď na otázku "co na mně smí
ležet".

| Stupeň | Token | Co to je | Co na něm leží |
| --- | --- | --- | --- |
| ZEM | `--sk-zem`, `--sk-zem-lesk` | podklad obrazovky | všechno ostatní |
| PLÁT | `--sk-plocha`, vrh `--sk-1` | deska s obsahem | list, studna, klávesa |
| LIST | `--sk-list`, bez vrhu | lehká plocha ležící NA plátu | text, řádky |
| STUDNA | `--sk-studna`, vrh `--sk-v` | okno zapuštěné DO plátu | graf, dráha, pole |
| KLÁVESA | `--sk-klavesa`, vrh `--sk-2` | to, co se dá zmáčknout | nápis, ikona |

Pomocné třídy `.sk-plat`, `.sk-list`, `.sk-studna`, `.sk-klavesa` jsou
v `preview/etalon.css` pro dráhy, které nemají vlastní rodinu (grafy,
kokonut, obrazovky). Kdo má vlastní rodinu, sází si tokeny sám.

**PLOCHA V PLOŠE SE RUŠÍ.** Plát na plátu není hlubší plát, je to
jeden rozbitý. Kdo potřebuje uvnitř plátu odlišit kus, sáhne po LISTU
(leží na něm) nebo po STUDNĚ (je do něj zapuštěná), ne po druhém plátu.

**STUDNA SE KRESLÍ JEN V PLÁTU, NIKDY NA ZEMI.** Jas země je 0,714
a vršek studny 0,656, tedy studna na zemi drží 1,08:1, což oko nenajde.
Kdo chce zapustit graf, musí mu nejdřív dát plát pod ním.

---

## 2. Světlo a stín

**Jeden zdroj světla, vlevo nahoře, pod 145 stupni.** Je to totéž
světlo jako ve skle (`docs/03-design.md`, oddíl Světlo) a všechny
výplně jsou pod ním nakreslené: `linear-gradient(145deg, ...)`.

### 2.1 Vrh má směr. Od 3. září 2026

Do vlny 17 měly všechny recepty vodorovný posun NULA s odůvodněním
"posunutý stín by z jednoho zdroje světla udělal dva". Byl to omyl
o 55 stupňů: vrh světla ze 145 stupňů padne doprava dolů, ne svisle
dolů. Nulový posun není jeden zdroj světla, je to světlo přímo nad
předmětem, tedy JINÉ světlo než to, pod kterým jsou nakreslené výplně.
Plast proto vypadal jako nálepka.

Nově nese každý stupeň **dva vnější vrhy proti sobě**:

- tmavý doprava dolů, tedy stín předmětu,
- bílý doleva nahoru, tedy odraz světla na zemi těsně u předmětu.

Poměr posunu je **4 ku 5** (4 body vodorovně, 5 svisle), což je 145
stupňů na celý bod: `tan(145 - 90)` je 1,43, tedy na 4 body do strany
připadá 5,7 dolů a 5 je nejbližší celé číslo, které vrh neroztáhne
o víc než bod.

Převzato z klonu uiverse.io (`uiverse-io/galaxy`), kde tenhle pár nese
43 z 53 součástek se štítkem `skeuomorphism`.

### 2.2 Fazeta má směr taky

Do vlny 17 byl vnitřní skos vodorovný: `inset 0 1px 0` bílá nahoře,
`inset 0 -1px 0` černá dole. Pod světlem ze 145 stupňů je osvětlená
hrana VLEVO NAHOŘE a zastíněná VPRAVO DOLE, tedy `inset 1px 1px 0`
a `inset -1px -1px 0`.

**Zapuštěné to má obráceně**, tedy tmavou fazetu vlevo nahoře. Je to
tentýž jeden zdroj světla: do díry dopadá světlo na PROTĚJŠÍ stěnu.
Právě tenhle obrat je to, čím oko pozná díru od hrbolu, a proto ho
nese žebřík a ne jednotlivá pravidla. Kdo staví něco zapuštěného, bere
`--sk-v`; složit to z `--sk-1` nejde.

### 2.3 Žebřík. Šest receptů, dvě sady

| Token | Role |
| --- | --- |
| `--sk-1` | plát, karta, deska |
| `--sk-2` | klávesa, tlačítko, dlaždice |
| `--sk-3` | plovoucí chrome, lišta |
| `--sk-4` | dialog, plachta |
| `--sk-v` | studna, zapuštěná dráha |
| `--sk-s` | stisk, tedy propadnutí DO plátu |

Sedmý zápis `--sk-hrana-skupina` není stupeň: je to `--sk-2` plus jedna
vrstva navíc pro vnitřní hranu mezi dvěma tlačítky ve skupině.

**Sady jsou dvě, Den a Noc, a je to změna doktríny z 3. září.** Do
vlny 17 nesl jeden žebřík oba skiny. S nulovým posunem to šlo: bílý
podíl receptu byl vnitřní skos vysoký jeden bod a na grafitu je to
hrana natočená ke světlu. Bílý VNĚJŠÍ vrh široký 9 až 20 bodů je ale
na zemi `#0f1114` zářící kruh, ne odraz: bílá 0,95 na noční zemi dá
jas 0,90 proti 0,0057 země, tedy poměr 158:1 na dvacet bodů od karty.
V Noci proto jde bílý vrh na 0,05 až 0,10 a tmavý vrh mění barvu
z břidlice `#111827` na čistou čerň, protože břidlice je světlejší než
noční zem a stín by zem rozsvítil.

---

## 3. Smlouva pro dráhy. Co se smí a co ne

1. **Stín se píše VÝHRADNĚ tokenem.** Nikdy v bodech.
   `preview/elevace.js` počítá recepty mimo žebřík a strop je 2
   (`STROP_MIMO_SKEU`). Rohatka: číslo smí klesat, ne růst.
2. **Každé pravidlo kůže začíná `body.plochy` a každý stín nese
   `!important`.** `preview/pohyb.css` nese
   `.plochy *, .plochy *::before, .plochy *::after { box-shadow: none
   !important; text-shadow: none !important }`. Bez `!important` stín
   nevznikne a nepozná se to jinak než snímkem. Platí i pro `::before`
   a `::after`, proto jsou v selektoru všechny tři.
3. **Platí to i pro `text-shadow`.** Táž hvězdička ho maže taky.
   Naměřeno 3. září: před opravou mělo v kůži Surface stín 0 z 1605
   textových prvků.
4. **Cizí dráha si nepíše vlastní box-shadow**, jen sáhne po tokenu
   nebo po pomocné třídě z `preview/etalon.css`.
5. **Stín se nepřechází** (vkus P2). Cílový i výchozí stav jsou obě
   deklarace s `!important`, takže by to technicky šlo, ale hloubka se
   v téhle kůži dělá posunem a krytím vrstvy, ne interpolací stínu.
   Změna stupně je skoková.

**Mez brány, zapsaná, ne obejitá.** `elevace.js` měří
`getComputedStyle` nad PRVKY, ne nad pseudoprvky. Stín napsaný na
`::before` nebo `::after` brána nevidí. Bod 2 to řeší z druhé strany:
i stín pseudoprvku se píše jen tokenem a s `!important`.

---

## 4. Rohy

V kůži Surface platí vlastní rádiusy, sklo si drží svoje:

| Token | Sklo | Surface |
| --- | --- | --- |
| `--r-s` | 8px | 12px |
| `--r-m` | 12px | 18px |
| `--r-l` | 16px | 26px |
| `--r-sklo` | 24px | 30px |

Davidovo zadání z 3. září: "delat neviditelne vizualne rohy vseho".

**Proč o polovinu.** Obloukem o poloměru r prochází světlo pod 145
stupni po délce r krát pí lomeno dvěma. Při r 8 je to 12,6 bodu, tedy
přechod z boku na vršek proběhne na dvanácti bodech a hrana je vidět
jako lom. Při r 12 je to 18,8 bodu a při r 26 už 40,8, tedy roh se
stane plochou, na které se stihne vykreslit spád výplně, a lom zmizí.
Je to týž důvod, proč uiverse.io sází na tlačítku vysokém 44 bodů
rádius 14 až 35, ne 8.

Kdo si rádius počítá sám (soustředné rádiusy, vkus V2: vnitřní kus
bere vnější mínus odsazení), dostane větší čísla automaticky, protože
počítá z těchhle tokenů.

---

## 5. Písmo na plastu

Text je v téhle kůži TŘETÍ vrstva hmoty, po vrhu a po fazetě. Na
plastovém ovládacím panelu není nápis natištěný, je vyrytý nebo
vylisovaný, a pozná se to podle toho, že má vlastní hranu.

| Token | Co to je | Den | Noc |
| --- | --- | --- | --- |
| `--sk-ryt-barva` | rytina, světlo v drážce pod písmenem | bílá 0,85 | černá 0,55 |
| `--sk-lis` | lisování, velké číslo vrhá stín | dva stíny | dva stíny |

**Směr je zase 145 stupňů**, tedy `1px 1px`, ne `0 1px`. Tři různé
směry na jedné obrazovce jsou přesně to, čemu David říká chaoticky.

**Rytina je opak tuše.** Pod tmavou tuší světlá, pod světlou tmavá.
Plné a stavové tlačítko nese bílou tuš na sytém akcentu, takže tam jde
rytina na černou; bílá by pod bílým písmenem jen ztloustla tah.

**Na běžné sazbě v odstavci NE.** Rytina na dlouhém textu snižuje
rychlost čtení tím, že každé písmeno dostane druhý obrys, a odstavec
není ovládací prvek. Stojí jen na rolích, které leží na plastu.

**Kontrastu se to nedotýká.** Stín leží pod písmenem, ne v něm, takže
poměr, který měří `preview/check.js`, zůstává na bod stejný.

### 5.1 Rytina popisku statistiky. Rozhodnutí vlny 18 (K6)

Do 4. září 2026 stála v `preview/etalon.css` dvě pravidla o téže roli
s opačným `!important`: škrt z 1. září
(`body.plochy .stats .stat .lbl { text-shadow: none !important }`,
váha 0,4,1) a rytina z 3. září v oddílu RYTÉ PÍSMO NA PLASTU (váha
0,2,1). Vyhrával škrt, takže deset popisků statistiky (Sliby 3,
Termíny 4, Nastavení 3) stálo bez rytiny a všechny ostatní popisky
ji měly. **Škrt odešel, platí RYTÉ PÍSMO**: novější rozhodnutí je to
Davidovo z 3. září ("daleko více 3d") a dvě pravidla o jedné roli
nesmí říkat opak. Naměřeno po opravě: 183 popisků na 8 pohledech,
183 s rytinou, 0 bez (sonda ve scratchpadu, kopie počítání
`kuze2/sonda.js`).

**Laťka platí pro horší ze dvou poměrů, s rytinou a bez ní.**
`preview/check.js` při měření text-shadow maže (`check.js:1537`),
takže rytinu nikdy nevidí; proto se změřilo zvlášť, týmž postupem
(tuš složená na nejtmavší a nejsvětlejší pixel políčka, platí horší),
jen se stínem ponechaným. Telefon 402, Surface, 4. září:

| Popisek | Den s rytinou | Den bez | Noc s rytinou | Noc bez |
| --- | --- | --- | --- | --- |
| Sliby, Overdue | 7,19 | 7,21 | 5,05 | 5,05 |
| Sliby, Due today | 7,17 | 7,17 | 5,16 | 5,16 |
| Sliby, This week | 7,11 | 7,11 | 5,34 | 5,34 |
| Termíny, Past due | 7,21 | 7,21 | 5,05 | 5,05 |
| Termíny, This week | 7,14 | 7,14 | 5,22 | 5,22 |
| Termíny, Promised | 5,90 | 5,90 | 4,87 | 4,78 |
| Termíny, Far off | 5,64 | 5,64 | 5,33 | 5,33 |
| Nastavení, Jobs | 7,07 | 7,09 | 5,22 | 5,11 |
| Nastavení, Payments | 7,09 | 7,09 | 5,11 | 5,11 |
| Nastavení, Clients | 7,09 | 7,09 | 5,11 | 5,11 |

Nejhorší číslo je Termíny "Promised" v Noci, 4,78:1 bez rytiny, nad
laťkou 4,5:1. Rytina poměr nikde nesráží o víc než 0,02 a v Noci ho
o setiny zvedá, protože tmavý vrh pod světlou tuší ztmaví nejsvětlejší
pixel políčka. Obava z 1. září (obtah 0,5 černé dělá dvojitou kresbu)
se týkala rytiny `0 1px` s krytím 0,5; dnešní je `1px 1px` s krytím
0,55 v Noci a 0,85 bílé ve Dni, a na kontrast nesahá.

---

## 6. Kde jsou zdroje

- Tokeny a pravidla: `preview/etalon.css`, oddíly RODINA POVRCHŮ,
  ŽEBŘÍK ELEVACE a RYTÉ PÍSMO NA PLASTU.
- Kopie žebříku pro brány: `preview/elevace.js`, `ELEVACE_SKEU`
  a `ELEVACE_SKEU_NOC`. Kopie, ne odkaz: brány běží v Node a CSS si
  přečíst neumí. Drží je u sebe jenom nález brány, když se rozejdou.
- Pohyb kůže: `preview/pohyb.css`, oddíl PROPADNUTÍ KLÁVESY DO PLÁTU.
- Vzorník: `preview/knihovna.css` a `preview/knihovna.html`.
- Tokeny rámu a líce (`--sk-ram`, `--sk-ram-v`, `--sk-ram-w`,
  `--sk-ram-plat`, `--sk-ram-plat-w`, `--sk-lic`, `--sk-lic-plat`) a
  soustřednosti (`--r-vnitrni`, `--r-vnitrni-m`): `preview/etalon.css`,
  blok tokenů kůže Den a Noc, oddíl RÁM A LÍC; seznam s řádky pro
  vlnu 18 v `scratchpad/tokeny-d0.md`.

---

## 7. Rohy a obsah

Vlna 18, 4. září 2026. Navazuje na oddíl 4: rádius sám o sobě nestačí,
protože oblouk ukusuje z rohu a obsah, který sedí u hrany, se do něj
dostane. Měří to `preview/pretek.js`, třída C (zaoblený roh ukusuje
inkoust) a třída F (nesoustředný pár).

### 7.1 Odsazení obsahu od hrany je funkce rádiusu

Kruhový oblouk o poloměru r se od rohu čtverce vzdálí nejvíc na
úhlopříčce, a to o r krát (1 mínus 1 lomeno odmocninou ze 2), tedy
**0,293 r**. To je hloubka, do které oblouk zasahuje, když obsah stojí
v rohu bez odsazení.

| Rádius | Hloubka oblouku | Odsazení na mřížce | Kde |
| --- | --- | --- | --- |
| 12 (`--r-s`) | 3,5 | 4 | drobný kus, čip, segment |
| 18 (`--r-m`) | 5,3 | 8 | studna, klávesa |
| 26 (`--r-l`) | 7,6 | 8 | plát, seznam, karta |

Odsazení platí pro obě osy: když má obsah vodorovně 12 (DVANÁCT, NE
ŠESTNÁCT, `etalon.css`), potřebuje druhá osa při r 26 nejméně 4,1, tedy
8 na mřížce. **První a poslední řádek plátu bere svisle 12**, ne 8:
řádek `.list.tight` nese 8 a text u pravé hrany (procento, hodnota)
ležel pod obloukem; brána měřila Termíny procento s rezervou mínus 2,6
bodu a Kalendář hodnotu mínus 2,2 (základ 4. září, `pretek-base.txt`).
Pravidlo K5 v `etalon.css` (oddíl PRVNÍ A POSLEDNÍ ŘÁDEK ZAOBLENÉHO
SEZNAMU) dává prvnímu řádku nahoře 12 a poslednímu dole 12; po zápisu
jsou oba nálezy pryč. Statistika o čtyřech políčkách na Termínech bere
svisle 8 z téhož důvodu (rezerva mínus 2,7 na 402, 768 i 1440).

### 7.2 Studna kresby

Kresba (`svg.kresba`) je studna a číslo v ní je obsah studny: **žádný
em-box čísla nevyjde z border boxu studny.** Okap nahoře a dole 12; v
rozích studny s r 18 je vodorovné odsazení prvního a posledního
segmentu 6. Kdo potřebuje číslo mimo studnu (osa, popisek nad
sloupcem), nekreslí je do svg, ale sází je vedle jako text plátu.
Opravu kreseb drží dráha kreseb (`grafy.css`, `kresba.js`,
`kresby.js`), tady stojí jen pravidlo.

Naměřeno v D1: účaří je přetažené pod horní hranou, dotah je nad
dolní hranou, osa je 13 bodů nad stupnicí a krajní popisky trychtýře
jsou 8 bodů od rohu (`scratchpad/wf/D1/sonda3.log`,
`scratchpad/predani-D1.md`).

### 7.3 Soustřednost

**Vnitřní rádius = vnější mínus odsazení.** Studna v plátu s r 26 a
výplní 12 má 14, ne 18 (`--r-m`) ani 12 (`--r-s`). Tokeny pod
`body.plochy` v `etalon.css`:

| Token | Hodnota | Kde |
| --- | --- | --- |
| `--r-vnitrni` | `calc(var(--r-l) - 12px)`, tedy 14 | kus v plátu s odsazením 12: list, políčko statistiky, studna vstupu, kresba, seznam v harmonice |
| `--r-vnitrni-m` | `calc(var(--r-m) - 4px)`, tedy 14 | segment a záložka v drážce s odsazením 4 |

Pilulky (r 9999) se vyjímají, kruh v kruhu je soustředný sám. Sonda
vlny 17 napočítala 124 nesoustředných párů ze 182; brána `pretek.js`
z toho drží třídu F jako rohatku, která smí jen klesat. Ve vlně 18
odešly čtyři klíče "stat r26 pad11 > r26" (políčko statistiky mělo
rádius plátu), ostatní patří knihovně, kokonutu a kresbám.

### 7.4 Politika výpustky

Tři tečky smí jen na **jméno nebo identifikátor** v řádku s pevnou
výškou. **Hodnota, číslo, částka, datum a věta se nikdy nezkracují**
(dembrandt modular-scale-typography, řádky 245 až 251: "nezkracovat
vysvětlení, jméno přežije oříznutí"). `line-clamp` jen na náhledu,
který má celé znění jinde (detail, dialog). Text, který se nevejde,
je nález třídy A v `pretek.js`, ne důvod pro výpustku.

### 7.5 Laťka kontrastu

4,5:1 do 24 bodů, 3:1 nad 24 bodů a pro hrany ovládacích prvků, obojí
na vykreslených pixelech, ne na tokenech (`preview/check.js`). U rytého
písma platí laťka pro horší ze dvou naměřených poměrů, s rytinou a bez
ní, Den i Noc (tabulka v oddílu 5.1). Písmo nikdy pod 12 bodů.

---

## 8. Rám a líc

Vlna 18, 4. září 2026, K1. Hranová sonda (scratchpad, postavená z
`preview/_desky.js`) měřila po vlně 17 desky appky s jedinou vrstvou
výplně: plát se od země lišil jen vrhem a bílým skosem, tloušťku neměl.

**Rám je výplň, ne stín.** Kreslí se jako druhá vrstva
`background-image` pod průhledným borderem:

```
border: var(--sk-ram-plat-w) solid transparent;
background-image: var(--sk-plocha), var(--sk-ram-plat);
background-origin: border-box;
background-clip: padding-box, border-box;
```

Výplň se ořízne na padding-box, rám na border-box, takže z průhledného
proužku kouká rám a nic jiného. Do receptu stínu nepřibývá nic a
`elevace.js` zůstává na nule mimo žebřík, strop 2.

**Rám má dva směry, jako vrh.** Rám předmětu, který leží nad zemí, je
nahoře světlý a dole tmavý (světlo 145 stupňů); rám dráhy, která je
zapuštěná, je obrácený. Je to týž pár jako `--sk-2` proti `--sk-v`,
jen kreslený výplní.

| Token | Den | Noc | Kde |
| --- | --- | --- | --- |
| `--sk-ram` | břidlice 0,10 nahoře do 0,45 dole | bílá 0,16 do čerň 0,62 | rám ovladače (klávesa, tlačítko) |
| `--sk-ram-v` | břidlice 0,38 nahoře do bílá 0,85 dole | čerň 0,75 do bílá 0,10 | rám dráhy a studny (vstup, přepínač) |
| `--sk-ram-w` | 2px | 2px | tloušťka rámu ovladače a studny |
| `--sk-ram-plat` | břidlice 0,06 nahoře do 0,22 dole | bílá 0,10 do čerň 0,55 | rám plátu (seznam, statistika, .sk-plat, prázdno na zemi) |
| `--sk-ram-plat-w` | 1px | 1px | tloušťka rámu plátu |
| `--sk-lic` | `to top, #f2f5f9, #ffffff` | `to top, #2e333b, #454b56` | líc ovladače, deska pod nápisem |
| `--sk-lic-plat` | `to top, #f7f9fc, #ffffff` | `to top, #2f343b, #3a3f48` | líc plátu |

**Rám plátu je slabší a tenčí než rám ovladače**: plát je deska, ne
klávesa. Tloušťka 1 bod, protože `* { box-sizing: border-box }` rám
odečítá z obsahu a 2 body by na seznamu širokém 370 bodů sežraly 4
body obsahu a hnuly kresbami na 100 procent šířky. Obsah proto bere
`padding: calc(12px - var(--plat-ram))`, kde `--plat-ram` je lokální
kopie `--sk-ram-plat-w`, kterou plát v plátu a prázdný seznam nulují
(plocha v ploše se ruší, rám s ní). Naměřeno: `shoda.js` 0 nových
rozdílů v kresbě dat proti základu (334 před i po).

**Naměřeno hranovou sondou** (8 pohledů, 402 a 1440, Den i Noc, 66
desek na zemi na skin, 4. září, před K1 a po K1):

| Sonda | Den před | Den po | Noc před | Noc po |
| --- | --- | --- | --- | --- |
| pásmo (nejvyšší poměr z bodů 0, 1, 2 a 4 uvnitř proti bodu 5 vně; táž sonda, ze které vzešel cíl 1,40) | 1,397, pod 1,25: 5 | 1,403, pod 1,25: 3 | 1,897, pod 1,25: 0 | 1,898, pod 1,25: 0 |
| doslovně (první celý bod uvnitř proti prvnímu celému bodu vně) | 1,187 | 1,176 | 1,578 | 1,521 |

Doslovná sonda tloušťku neumí ocenit a po K1 klesá: první bod vně
plátu je ve Dni bílý odraz `--sk-1` a dole jeho kontaktní stín, takže
tmavá spodní linka rámu (0,22 nad bílou dá zhruba #c4c8ce) leží vedle
stínu skoro téže tmavosti. Oko vidí rám a stín jako jednu tlustou
hranu, sonda dvou sousedních bodů vidí dva podobné body. Kdo chce
tloušťku měřit, měří pásmo, ne dva body; cíl vlny (medián nad 1,40)
je v pásmové sondě splněn ve Dni 1,403 a v Noci 1,898, tři desky
Dne pod 1,25 jsou seznamy na stole s rolovaným obsahem přes hranu
(Přehled, Nastavení, Zakázky 1440), ne chybějící rám.

**Kdo rám bere.** Etalon: `.sk-plat`, `.stats` (jen jako plát, ne
jako list v desce), `.list`, `.q-seznam`, `.q-harmonika`, `.mods`,
`.prazdno` na zemi. Knihovna (`.q-karta`, `.q-papir`, `.q-vizitka`,
`.q-alert`), kokonut (dlaždice) a kostra (`app.css`, hlava skupiny)
berou tokeny odsud ve fázi 2 (K7, K8).

**Datová tabulka má celý obvod a jediného vlastníka rámu.** Samostatná
`.q-tabulka` rámuje sama sebe; tabulka sestavená přes `tabulka.js` ho
předává `.tb-okno` a CRM tabulka `.crm-table-wrap`. Vnitřní sloupce
zůstávají bez svislých čar. Hrana používá `--neu-table-border` a hloubka
existující `--neu-out`, takže je tabulka proti pozadí čitelná, ale do
žebříku nepřidává šestý recept stínu.

**Vybraný stav je stisknutý, ne začerněný.** V Dni i Noci používá
`--neu-selected` nad lícem, zapuštění `--neu-in` a vnitřní obrys
`--neu-selected-border`. Text a ikona nesou `--neu-focus`; samotná barva
není jediným znamením stavu. Tmavá klávesa zůstává vyhrazena skutečné
primární akci, a i ta má ve světlém skinu čistý světlý líc s plným rámem.

---

## 9. Textura

Odloženo do odpovědi Davida (docs/41, otázka o zrnu plátu: `--sk-zrno`
má dnes tři definice a čtyři použití a `check.js` měří nejtmavší pixel
podkladu, takže šum přidaný před opravou měření by míchal dvě příčiny
v jedné bráně).
