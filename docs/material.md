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

---

## 6. Kde jsou zdroje

- Tokeny a pravidla: `preview/etalon.css`, oddíly RODINA POVRCHŮ,
  ŽEBŘÍK ELEVACE a RYTÉ PÍSMO NA PLASTU.
- Kopie žebříku pro brány: `preview/elevace.js`, `ELEVACE_SKEU`
  a `ELEVACE_SKEU_NOC`. Kopie, ne odkaz: brány běží v Node a CSS si
  přečíst neumí. Drží je u sebe jenom nález brány, když se rozejdou.
- Pohyb kůže: `preview/pohyb.css`, oddíl PROPADNUTÍ KLÁVESY DO PLÁTU.
- Vzorník: `preview/knihovna.css` a `preview/knihovna.html`.
