> **Stav k 28. září 2026:** Tento soubor zachycuje historickou plochou doktrínu MUI/HeroUI z 20. srpna 2026, nikoli výchozí vzhled dnešní aplikace. Přebíjí ji rozhodnutí [D12](rebuild/decisions.md#L94-L153) (`docs/rebuild/decisions.md:94-153`, 27. září 2026): základem je neumorfismus (`body.plochy`), Liquid Glass (`.liquid`) je volitelná vrstva pouze pro navigaci a ovladače, Surface bez `plochy` zůstává jen nevolitelným historickým fallbackem. Následující měření a důvody se zachovávají jako historie; pravidla povrchu označená níže se při nové práci nepoužívají.

# Design systém

Plochý minimalismus podle Material UI a HeroUI. Cílem je, aby appka
vypadala jako přesně odměřené rozhraní, ne jako napodobenina předmětu.
Plocha, jemná elevace, jedno zaoblení, jasná typografická hierarchie,
málo barev.

---

## ZMĚNA DOKTRÍNY, 20. SRPNA 2026

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): tabulka rušení skeuomorfismu a plochá náhrada popisují rozhodnutí z 20. srpna, nikoli současnou výchozí kůži.

Tenhle dokument byl 20. srpna 2026 přepsán na výslovné přání Davida.
Jeho slova, doslova:

> "Chci abys tam pridal co nejvice komponent z MUI a HeroUI, protoze mi
> prijde ze jsi vubec nic na tom designu neudelal ani nevylepsil. Dale
> chci aby na telefonu i pc vse vypadalo stejne, grafy a dalsi.
> Napriklad jako na githubu jak je tam ten graf prispevku, tak mit
> uplne stejny jako na pc. A myslim si ze uz se nemusis drzet toho
> skeumorphismu a klidne to predelat, tak aby tam ty komponenty z tech
> knihoven zapadali, chci vyuzit toho co nejvice jen co jde a klidne
> muzes ten cely design prekopat, hlavne chci dodrzet aby aplikace byla
> minimalisticka."

Do 20. srpna tenhle dokument nařizoval skeuomorfismus v čisté
černobílé, tedy měřicí přístroj z dílny. Tady je jmenovitě, co
**přestalo platit**, aby to za půl roku nikdo nevrátil omylem v dobré
víře, že to jenom opravuje regresi:

| Zrušené pravidlo | Kde v tomhle dokumentu stálo | Co platí místo něj |
| --- | --- | --- |
| Metafora měřicího přístroje, tělo z eloxovaného hliníku, smaltovaný panel | oddíl Metafora | Metafora žádná. Plocha je plocha, komponenta je komponenta. |
| Šest materiálů (smalt, ocel, sklo, guma, papír, tuš) | oddíl Materiály | Dva povrchy: podklad a plocha. Rozdíl mezi nimi nese elevace, ne materiál. |
| Jeden zdroj světla vlevo nahoře pod 145 stupni | oddíl Světlo | Světlo je shora, vodorovný posun stínu je vždy 0 (MUI shadows.js: všech 72 vrstev má x = 0). |
| Světlá hrana nahoře vlevo a stín dole vpravo u každého povrchu | oddíl Světlo | Stín má tři vrstvy, všechny čistě černé s krytím 0.2, 0.14, 0.12, a žádnou bílou hranu. |
| Pět úrovní hloubky E0 až E4 a EIN se stíny typu `-9 -9 20 bílá` | oddíl Světlo, tabulka | Pět úrovní elevace 0, 1, 4, 8, 24 z MUI tabulky stínů. Zapuštění (EIN) neexistuje. |
| Rozpočet vyvýšené plochy do 18 procent displeje | oddíl Vzduch, Rozpočet plochy | Zrušeno jako brána. Práci po něm dělí dvě nové: kázeň elevace (`preview/elevace.js`) a shoda telefonu a stolu (`preview/shoda.js`). Viz oddíl Brány. |
| Nejvýš jeden vystouplý předmět na obrazovku | oddíl Vzduch, věta 2 | Zrušeno. Karet smí být kolik potřeba, když všechny stojí na téže úrovni elevace. |
| Test, jestli smí něco vystoupit (tři otázky o zvednutí a mačkání) | oddíl Vzduch | Zrušeno. Plocha se sáhne, když skupina obsahu potřebuje vlastní hranici, ne když se dá fyzicky zvednout. |
| Rytina, tedy text se stínem 1 bod, jako vlastní efekt | oddíl Typografie | Zrušeno. Text nemá stín nikde a nikdy. |
| Vroubkování, drážky, zapuštěná lůžka, sklo nad ciferníkem | oddíly Materiály a Komponenty | Zrušeno. Zapuštěná drážka se překresluje na plochu nebo na obrys. |
| Medailon jako terč s vroubkovaným prstencem, přesahující přes lištu | oddíl Komponenty | Zůstává jako tlačítko se značkou, ale je to plocha na úrovni 4, bez prstence a bez přesahu. |
| Klapkové počítadlo, budík s ručičkou, sklopná krytka, šuplík s úchytem, knoflík, páčka jako předmět | oddíl Komponenty, tabulka | Nahrazují je MUI protějšky, viz oddíl Komponenty níž. |
| Nulová sytost, v appce žádná barva | oddíl Barva | Neutrální stupnice zůstává neutrální, ale přibývá jedna akcentní barva. |
| Odlesk podle náklonu telefonu (pohyblivé světlo) | oddíl Světlo, které se hýbe | Zrušeno. Gyroskop se nečte, `--tilt` se nikam nekreslí. |
| Zrnitost 3 až 5 procent přes velké přechody | oddíl Světlo | Zrušeno. Ploše bez přechodu není proti čemu pruhovat. |
| Přechod pod 145 stupni jako podklad obrazovky | oddíly Vzduch a Materiály | Zrušeno. Podklad je jedna plná barva. |
| Pružiny s odezvou 0.28 až 0.42 a tlumením 0.75 až 0.9 | oddíl Pohyb | Nahrazují je čtyři křivky a sedm dob z MUI transitions. |

**Co se nezrušilo:** rozvržení, mřížka, míry, přístupnost, zvuk a
haptika. Podrobně hned v následujícím oddíle. Mění se **povrch**, ne
kostra.

### Co z toho vzala zpátky kůže Surface, 3. září 2026

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): `body.plochy` dnes značí výchozí neumorfismus, nikoli volitelný Surface. Liquid Glass se přidává třídou `.liquid`; bez `plochy` je pouze historický fallback.

Appka má od vlny s druhým vzhledem DVĚ kůže. Tenhle dokument popisuje
**sklo**, tedy plochý minimalismus podle MUI a HeroUI, a všechno výš
i níž platí právě pro něj. Druhá kůže se jmenuje **Surface**, zapíná
ji třída `plochy` na `<body>` a její pravidla drží
[`docs/material.md`](material.md).

Není to zrušení téhle doktríny, je to druhý vzhled vedle ní. Ale je
poctivé napsat jmenovitě, které řádky z tabulky výš Surface v sobě
obrací, protože jinak by to za půl roku někdo "opravil" jako regresi:

| Řádek tabulky výš | Co dělá kůže Surface |
| --- | --- |
| Jeden zdroj světla, vodorovný posun stínu vždy 0 | Světlo je pod 145 stupni a vrh má posun 4 vodorovně, 5 svisle. `material.md` 2.1. Do 3. září měl Surface posun taky 0, a právě to byl důvod, proč vypadal plochý. |
| Světlá hrana nahoře vlevo a stín dole vpravo, zrušeno | Vrací se jako fazeta `inset 1px 1px 0` bílá a `inset -1px -1px 0` tmavá. `material.md` 2.2. |
| Zapuštění (EIN) neexistuje | Existuje, jmenuje se STUDNA a je to jeden z pěti stupňů hmoty. `material.md` 1. |
| Rytina, text se stínem 1 bod, zrušeno | Vrací se na role, které leží na plastu. Na běžnou sazbu v odstavci ne. `material.md` 5. |
| Zaoblení jedna hodnota 4 body | Sklo drží 8, 12 a 16; Surface 12, 18 a 26. `material.md` 4. |

Sklo se žádným z těch pěti řádků nehnulo. Kdo píše pravidlo bez
předpony `body.plochy`, píše pravidlo pro sklo a tabulka výš pro něj
platí beze změny.

---

## Co zůstává beze změny

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): tvrzení o neměnném plochém povrchu a níže uvedené hodnoty MUI nejsou současnou smlouvou kůže; jazyk rozhraní je v tabulce opraven samostatně.

Tohle není doporučení, je to výslovné vymezení hranice změny. Kdo bude
překreslovat povrch, na následující čísla nesahá.

| Věc | Hodnota | Kde je zapsaná |
| --- | --- | --- |
| Jednotka mřížky | 8 bodů | `--u` v `preview/etalon.css:103`, MUI `createSpacing.js` (spacing(n) = n krát 8) |
| Stupnice mezer | s1 8, s2 16, s3 24, s4 40, s5 48, s6 72 | `etalon.css:104` až `109` |
| Vodorovný okraj | 16 bodů, od 600 bodů šířky 24 | `--pad-x`, `etalon.css:127` a `265`, MUI Container gutters |
| Body zlomu | xs 0, sm 600, md 900, lg 1200, xl 1536 | MUI `createBreakpoints.js` (values), horní meze odečítají 0.05 |
| Dráhy plochy | ČELO 564, BOK 270, mezera 24, součet 858 | `--mera-deska` v `app.css:358`, MUI Grid pro N = 6, 3 a 9 |
| Míra prózy | 444 bodů, tedy zhruba 56 znaků | `--mera-text` v `app.css:357`, MUI Container maxWidth xs = Math.max(0, 444) |
| Šest velikostí písma | T1 60, T1s 48, T2 24, T3 20, T4 16, T5 14, T6 12 | `--t1` až `--t6` v `etalon.css:207` až `225` |
| Dotykový cíl | nejméně 44 bodů na 44 bodů | Přístupnost bod 9 níž, hlídá `preview/projdi.js` |
| Kontrast textu | nejméně 4.5:1 proti vykresleným pixelům | Přístupnost bod 1 níž, hlídá `preview/check.js` |
| Seznam modulů na stole | 240 bodů | `--bok-sirka` v `app.css:351` |
| Písmo | Space Grotesk, přibalený, osa vah 300 až 700 | `preview/pismo/README.md` |
| Jazyk rozhraní | angličtina pro texty viditelné v aplikaci včetně hlášek a chyb; české komentáře a dokumentace zůstávají | `docs/20-upgrade.md:21-22,144-154`, `preview/screens/13-nastaveni.html:723-725`, `preview/moduly/96b-automation-management.js:116-132` |
| Pořadí oddělování | nejdřív mezera, pak linka, teprve pak plocha | oddíl Dělicí linky níž |
| Prázdno je stav | prázdná obrazovka se nezaplňuje výplní | oddíl Stavba obrazovky níž |

Rozvržení se nemění. Mění se povrch.

Poslední tři řádky nejsou míra, jsou to pravidla, a přesto stojí v téhle
tabulce. Důvod je ten, že se nedají odvodit ze součástek: knihovna nemá
názor na jazyk, na to, jestli se má sáhnout po ploše, ani na to, jak
vypadá obrazovka bez dat. Kdo bere doktrínu z MUI, tyhle tři si musí
přinést.

---

## ZÁVAZNÉ PRAVIDLO: telefon a stůl vypadají stejně

Davidovo vlastní pravidlo, a je v tomhle dokumentu první, protože
přebíjí každé jiné.

**Táž komponenta má na telefonu a na stole tentýž povrch. Smí se jen
přeskládat.**

Rozděleno na měřitelné poloviny:

**Povrch se lišit NESMÍ.** Počet součástek na obrazovce, výška
součástky, zaoblení, barva podkladu a popředí, velikost buňky mřížky
a sloupce grafu, velikost písma, váha, prostrkání, proklad, verzálky,
stín a viditelný rám.

**Rozvržení se lišit SMÍ.** Šířka plochy, počet drah, odsazení okraje,
směr osy, pořadí prvků a zalomení textu. Přeskládání je celý povolený
rozsah rozdílu mezi telefonem a stolem.

Příklad, který David sám uvedl: graf příspěvků z GitHubu. Políčko má na
telefonu tutéž velikost, tentýž odstup a tutéž barvu jako na stole.
Když se nevejde padesát dva týdnů, ubere se týdnů, ne velikost políčka.
Nikdy nevznikne mobilní graf a stolní graf jako dvě různé komponenty.

Z toho plyne zákaz, který stojí za vyslovení zvlášť: **žádná komponenta
nesmí mít v CSS mediální dotaz, který mění některou z těch vlastností
povrchu.** Mediální dotaz smí měnit jenom rozvržení.

### Graf a mřížka příspěvků

Nejtěžší část pravidla, protože obojí dnes roste s plochou. Není to
domněnka, je to změřené na sestavené appce, na 402 a na 1440, v obou
skinech:

| Kresba | Na 402 | Na 1440 | Rozdíl |
| --- | --- | --- | --- |
| Mřížka příspěvků, buňka | 4,36 bodu, mezera 2,39 | 6,65 bodu, mezera 3,64 | buňka o 53 procent větší |
| Cash rok, sloupec | 26,25 bodu, mezera 5 | 39,67 bodu, mezera 8 | sloupec o 51 procent širší |
| Runway, sloupec | 27,17 bodu, mezera 4 | 64,17 bodu, mezera 8 | sloupec o 136 procent širší |
| Legenda mřížky, rozestup vzorků | 74,1 bodu | 122,6 bodu | rozestup o 65 procent větší |

Příčinou jsou dva řádky CSS a v obou případech táž chyba: drží se podíl
místo rozměru. Mřížka je SVG s `width: 100%`, takže se celý viewBox
natáhne na šířku obalu (`32-github.html:196`), a sloupec grafu je
`flex: 1`, takže si sloupce mezi sebou rozdělí, co je k dispozici
(`etalon.css`, `.bars .bar`). Ani jeden z těch zápisů nezná bod.

Co platí místo toho:

- **Buňka mřížky má na obou zařízeních tentýž rozměr v bodech**, včetně
  mezery mezi buňkami a včetně vzorků v legendě. Buňka se nikdy
  nepřepočítává z šířky obalu.
- **Sloupec grafu má na obou zařízeních tutéž šířku, tutéž mezeru
  a totéž měřítko svislé osy.** Když je na stole plochy víc, zbude
  vedle grafu volné místo. To je správně: graf není tapeta.
- **Když se kresba nevejde, ubírají se prvky, ne body.** U mřížky se
  ubírají týdny, u grafu měsíce. Alternativa, tedy rolování pásku uvnitř
  vlastního obalu, je také přípustná, protože nemění ani jeden bod
  kresby; nepřípustné je jedině zmenšení buňky.
- **Buňka mřížky není dotykový cíl.** Deset bodů se na 44 dotáhnout
  nedá a předstírat to je horší než to přiznat. Den se čte z popisku nad
  páskem a celý pásek je pro odečítač obrazovky jedna položka se
  shrnutím, ne tři sta šedesát devět buněk.

### Kdo to měří

Od 20. srpna `preview/shoda.js`, brána, která na tomhle místě nahradila
`preview/vyvysene.js`. Otevře sestavenou appku na 402 na 874 (telefon)
a na 1440 na 900 (stůl), v obou skinech, projde všechny obrazovky
a porovná tři věci: počet součástek každého druhu, tvar součástky
(výška, rádius, barva pozadí a popředí) a velikost buňky mřížky
a sloupce grafu. Třetí míra je nejtvrdší a sedět musí na bod.

Dvě šířky, ne pět: tahle brána se neptá, jak se appka chová v celém
rozsahu, na to je `preview/stul.js` s pěti stolními šířkami. Ptá se, zda
se telefon a stůl shodují, a na to stačí jeden zástupce od každého.

Druhou polovinu povrchu porovnává `preview/stul.js`, který od 20. srpna
otevře appku i na telefonu 390 na 844. Dělba je vědomá, aby dvě brány
nehlásily jeden nález pod dvěma jmény:

| Brána | Co měří | Kde |
| --- | --- | --- |
| `shoda.js` | počet součástek, výška, rádius, barva podkladu a popředí, velikost buňky mřížky a sloupce grafu | 402 proti 1440 |
| `stul.js` | velikost písma, váha, prostrkání, proklad, verzálky, stín, viditelný rám | 390 proti 1024, 1194, 1280, 1440 a 1920 |

Pět stolních šířek proti jedné telefonní není zbytečnost. Mediální
dotaz, který povrch rozejde, se nemusí chytit na bodu zlomu 900: kdo
napíše `@media (min-width: 1440px)`, projde proti 1024 a rozejde se
teprve na největším monitoru.

Naměřeno při zavedení, 20. srpna: **29 900 porovnání, rozdílů nula.**
Strop by byl 75 400 (26 obrazovek krát 29 součástek krát 10 vlastností
krát 5 šířek krát 2 skiny); porovná se jich 29 900, protože součástka
se měří jen na obrazovkách, kde doopravdy stojí, a žádná nestojí na
všech. Laťka není nastavená na dnešní stav, je nastavená na nulu
a appka ji náhodou už drží. Kdo ji poruší, poruší ji nově.

Do 20. srpna tohle neměřil nikdo. Sedm bran měřilo buď telefon
(`check.js`, `projdi.js`, `dev.js`), nebo stůl (`stul.js`), ale ani
jedna je neporovnala, takže šlo rozbít stůl a nechat všechny brány
zelené.

Jedna výjimka je vědomá a týká se dotyku, ne vzhledu: průhledný rám,
kterým si prvek bere cíl ťuknutí na 44 bodů, není povrch. Proto se rám
měří jen tehdy, když má nenulovou šířku a barvu, která není průhledná.
Prvek, který si na telefonu bere 44 bodů průhledným rámem a na stole
minimální výškou, je tatáž komponenta.

---

## Stavba obrazovky

> Zastaralé (D12, `docs/rebuild/decisions.md:129-138`): níže popsané plochy a stíny MUI nejsou receptem pro výchozí neumorfismus; volitelné sklo patří pouze na navigaci a ovladače.

Obrazovka se skládá ze čtyř věcí a z ničeho jiného.

- **Plocha** je obdélník s vlastním podkladem. Říká "tohle patří
  k sobě". Kterou úroveň dostane a jaký stín k ní patří, drží oddíl
  Elevace.
- **Linka** je jednobodová čára v barvě `divider`. Říká "tady jedna věc
  končí a druhá začíná". Je to nejlevnější oddělovač, který appka má,
  a proto první volba po mezeře.
- **Typografie** nese hierarchii. Jedno hlavní číslo na obrazovku, jeden
  nadpis, zbytek v jedné velikosti. Šest stupňů, nic mezi tím.
- **Akcent** označuje to, co je aktivní nebo co se dá zmáčknout, a nic
  jiného. Když je akcent na obrazovce potřetí, dvakrát lže.

### Kdy stín a kdy jen linka

Elevace odpovídá na otázku "jak vysoko", tenhle oddíl na otázku "vůbec".

**Stín má jen to, co v ose z doopravdy leží nad obsahem a co se dá
zavřít.** Čtyři případy: lišta (4), nabídka, vysunutá plocha a hláska
(8), dialog a zámek (24). Nic dalšího.

**Všechno ostatní má linku, obrys, nebo nic.** Karta na elevaci 1 je
hraniční případ a je to jediná úroveň, u které se má nejdřív zkusit
varianta `outlined`: když skupina obsahu potřebuje jen hranici, dostane
obrys 1 bod a nula stínu. Stín na elevaci 1 se sáhne teprve tehdy, když
karty leží nad rolujícím obsahem a musí být poznat, která vrstva se
hýbe.

Rozhodovací pořadí je pořád stejné a je starší než tahle doktrína:
**nejdřív mezera, pak linka, teprve pak plocha.** Rozdíl proti
skeuomorfní verzi je jediný: plocha už není poslední možnost z nouze,
je to běžná stavební jednotka. Pořadí ale zůstává, protože mezera nic
nestojí a nikdy nezastará.

**Proč není žebřík ploch čtyřmi pevnými šedými.** Smlouva o tokenech
navrhovala `--surface-1` až `--surface-4` z HeroUI content1 až content4,
tedy zinc 100, 200 a 300. Nevzalo se to a důvod je v oddílu Barva:
zinc má nenulovou sytost (odchylka kanálů 3 až 9 úrovní). Role těch
čtyř ploch přebírá žebřík elevace: content1 je elevace 1, content2 je
elevace 4, content3 je elevace 8 a content4 je elevace 24. Role se
zachovaly, hodnoty se vzaly odjinud.

### Rytmus mezer

Mezery se berou jen z téhle stupnice, nic mezi tím. Jednotka je osm,
každý krok je její násobek.

| Krok | Hodnota | Násobek | Kde |
| --- | --- | --- | --- |
| s1 | 8 | 1 | uvnitř dvojice, popisek k hodnotě |
| s2 | 16 | 2 | mezi řádky jedné skupiny |
| s3 | 24 | 3 | první prvek pod stavovým řádkem |
| s4 | 40 | 5 | mezi sekcemi |
| s5 | 48 | 6 | kolem hlavního čísla obrazovky |
| s6 | 72 | 9 | výjimečně, když má obrazovka dýchat úplně |

Zdroj je MUI `createSpacing(spacingInput = 8)`, jehož `transform(n)`
vrací osmkrát n (`_mui_system/package/createTheme/createSpacing.js:11`).

**Vodorovný okraj plochy je 16 bodů a od bodu zlomu sm (600) 24 bodů.**
Zdroj je MUI Container gutters: `paddingLeft` a `paddingRight` začínají
na `spacing(2)` a v `breakpoints.up('sm')` přecházejí na `spacing(3)`
(`_mui_system/package/Container/createContainer.js:67` až `72`). Svislý
okraj shora je 24, tedy tři krát jednotka.

Do 20. srpna tady stála jiná čísla: s3 26, s4 38, s5 54, s6 76 a okraj
28 na všech šířkách. Čtyři z šesti kroků ležely mimo osmičku, takže se
mezera nedala poskládat ze dvou menších a každé rozvržení si dopočítávalo
vlastní číslo. `preview/etalon.css` nese správné hodnoty od kompozičního
systému a doktrína je dohnala až tady. Kolik ta oprava stála, změřeno
grepem přes `preview/screens` a `preview/moduly`: v sazbě jsou doopravdy
dva kroky, s3 (121 užití, o 2 body dolů) a s4 (28 užití, o 2 body
nahoru), zbytek je úklid. Okraj z 28 na 16 vrátil obsahu na 390bodovém
telefonu 24 bodů, tedy z 14,4 procenta šířky displeje na 8,2.

### Anatomie obrazovky

Shora dolů vypadá skoro každá obrazovka takhle:

```
stavový řádek
   s3 (24)
popisek, tedy kde jsem
   s3 (24)
hlavní číslo nebo název
   s4 (40)
obsah: seznamy dělené linkami, karty, tabulka, graf
   volné místo
lišta
```

Hierarchii nese typografie, ne rámečky. Na obrazovce je nejvýš jedno
hlavní číslo (T1) a nejvýš jedna hlavní akce, tedy plné tlačítko. Druhá
akce je obrysová, třetí a další jsou holý text. Tohle pravidlo nahradilo
staré "na obrazovce je nejvýš jeden vystouplý předmět": omezuje se počet
důrazů, ne počet ploch.

### Prázdno je stav

Když nic nehoří, je pásek prázdný. Když nejsou nezařazené zápisy, je
hromádka prázdná a obrazovka je z devadesáti procent volná. To není
nedodělek, to je informace: je uklizeno.

**Appka to nesmí zaplňovat výplní.** Zástupný obdélník (Skeleton) je
povolený jedině tam, kde se na data doopravdy čeká, tedy dokud běží
dotaz. Jakmile je odpověď prázdná, jde pryč a zůstane věta. Prázdná
appka je hlavní stav a měří ji `preview/projdi.js` vlastním průchodem.

---

## Barva

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): paleta a barevné tokeny MUI/HeroUI níže patří k historické ploché kůži, ne k dnešnímu výchozímu povrchu.

**Patnáct hodnot. Dvanáct neutrálních a jedna akcentní ve dvou tónech.**
Nic víc. Kdyby měla přibýt druhá barva, zapíše se to sem, ne do CSS.

**Výjimka je jedna a je zapsaná:** tři stavové odstíny v oddílu Stavové
barvy níž, devět hodnot na skin. Bez ní je věta „nic víc" nepravdivá,
protože `preview/etalon.css` je od 20. srpna obsahuje.

### Neutrální stupnice: MUI grey

Přebírá se `_mui_material/package/colors/grey.js`, deset kroků, plus
černá a bílá z `colors/common.js`:

```
50 #fafafa   100 #f5f5f5   200 #eeeeee   300 #e0e0e0   400 #bdbdbd
500 #9e9e9e  600 #757575   700 #616161   800 #424242   900 #212121
black #000000   white #ffffff
```

**Proč MUI grey a ne HeroUI zinc.** Rozhodlo měření, ne vkus. MUI grey
má ve všech deseti krocích odchylku kanálů 0, tedy R = G = B, je to
opravdová šedá. HeroUI zinc
(`_heroui_theme/package/dist/colors.js`, `src/colors/zinc.ts`) je
modře posunutý: zinc 400 #a1a1aa má odchylku 9 úrovní, zinc 500 #71717a
také 9, zinc 300 #d4d4d8 čtyři, zinc 200 #e4e4e7 tři. Pixelový audit
náhledu (viz oddíl Druhé měření níž) přitom už jednou odstranil
odchylku 3 úrovní na zrnu s odůvodněním "nenulová sytost" a srazil ji
na 0. Vzít zinc by znamenalo vrátit tutéž vadu devítinásobně a schválně.
Nulová sytost neutrální stupnice je jediná věc, kterou si nová doktrína
z té staré vědomě nechává, protože je změřená.

Kontrast šedých proti bílé, spočtený podle WCAG:
grey 600 4.61:1, grey 700 6.19:1, grey 800 10.05:1, grey 900 16.10:1.
Pod grey 600 už žádná šedá nesmí nést text.

### Text

Z `_mui_material/package/styles/createPalette.js`, funkce `getLight`
a `getDark`. Text není nikdy plná černá, je to černá s krytím, takže
sedne na jakoukoliv plochu.

| Role | Den | Noc | Kontrast Den | Kontrast Noc |
| --- | --- | --- | --- | --- |
| hlavní | `rgba(0,0,0,0.87)` = #212121 | `#ffffff` | 16.10:1 | 21.00:1 |
| vedlejší | `rgba(0,0,0,0.6)` = #666666 | `rgba(255,255,255,0.7)` = #b2b2b2 | 5.74:1 | 9.90:1 |
| vypnutý | **#757575 (grey 600)** | **#8c8c8c** | 4.61:1 | 6.25:1 |

Vypnutý text je **vědomá odchylka od MUI**. MUI má
`text.disabled = rgba(0,0,0,0.38)`, což na bílé dá #9e9e9e a kontrast
2.68:1. WCAG 1.4.3 sice vypnuté prvky z laťky vyjímá, jenže
`preview/check.js` měří každé políčko textu, které v appce stojí, a
výjimku pro vypnutý stav nezná a znát nemá. Levnější je zvednout barvu
než učit bránu rozeznávat vypnutost. Proto grey 600.

### Akcentní barva

Jedna, z `createPalette.js`, funkce `getDefaultPrimary` plus
`colors/blue.js`:

| Tón | Hodnota | Kde |
| --- | --- | --- |
| main (Den) | `#1976d2` (blue 700) | vybraný stav, zaostření, aktivní záložka, hlavní tlačítko |
| dark (Den) | `#1565c0` (blue 800) | najetí na hlavní tlačítko |
| main (Noc) | `#90caf9` (blue 200) | totéž v Noci |
| text na akcentu | `#ffffff` v Den, `rgba(0,0,0,0.87)` v Noc | contrastText |

Kontrasty: #1976d2 na bílé 4.60:1 a bílá na #1976d2 také 4.60:1,
#1565c0 pod bílým textem 5.75:1, #90caf9 na černé 12.00:1.

**Proč MUI blue a ne HeroUI #006FEE.** Na světlém podkladu jsou skoro
totožné (4.60:1 proti 4.66:1) a rozhodnout se muselo podle Noci.
HeroUI drží v tmavém režimu tentýž #006FEE, což na černé dá 4.51:1,
tedy jednu setinu nad laťkou. MUI v tmavém režimu akcent zesvětlí na
#90caf9 a dá 12.00:1. Appka má skin Noc na plné černé, takže rezerva
jedné setiny je nepoužitelná.

### Stavové barvy

Výjimka z pravidla "jen jedna akcentní barva", psaná ručně a ne
odvozená. Tři stavy mají vlastní odstín, plnou i tichou podobu, tedy
devět hodnot na skin. Deklaruje je `preview/etalon.css` v bloku AKCENT
A STAVOVÉ BARVY, Dni na řádcích 566 až 574, Noc na 582 až 590, a tuš na
plné stavové ploše doplní `preview/knihovna.css` na 141 až 143.

| Stav | Plná (Den / Noc) | Tichý podklad (Den / Noc) | Text na něm (Den / Noc) |
| --- | --- | --- | --- |
| úspěch | `#17c964` / `#45d483` | `#e8faf0` / `#095028` | `#0e793c` / `#a2e9c1` |
| varování | `#f5a524` / `#f7b750` | `#fefce8` / `#62420e` | `#936316` / `#fbdba7` |
| pozor | `#f31260` / `#f54180` | `#fee7ef` / `#610726` | `#a2003c` / `#faa0bf` |

Tuš na plné stavové ploše je ve všech třech případech `#000000`. Je to
odchylka od HeroUI, který u pozoru bere natvrdo bílou: bílá na `#f31260`
dává 4.14:1 a padá pod laťku 4.5:1 z oddílu Přístupnost, černá na téže
ploše dává 5.07:1. Stejnou odchylku a stejné dvojici čísel má
`preview/knihovna.css` ve svém úvodu k těmto třem tokenům.

Kontrasty tichých párů, spočtené podle WCAG: Den 5.07:1, 5.03:1 a
6.88:1, Noc 6.83:1, 6.85:1 a 6.92:1. Všech šest nad laťkou, dvě z nich
bez rezervy.

**Tato výjimka platí, protože plní čtyři podmínky, které neutrální
stupnice i akcent nesplňují:**

1. **Nese stav, ne výzdobu.** Hodnota se objeví jen tam, kde element
   nese význam (hotovo, chyba, vypršelo), a ne jako pozadí. Není jí
   dovoleno zdobit.
2. **Nikdy nesoutěží s akcentem.** Nasazuje se výhradně pojmenovaným
   modifikátorem `.uspech`, `.varovani`, `.pozor` na součástce, kdežto
   akcent drží vybraný stav, zaostření a hlavní tlačítko. Obojí zároveň
   v jednom prvku nevystoupí, takže plocha má v každém okamžiku nejvýše
   jednu platnou hue.
3. **Stejný původ jako zbytek kůže.** Pocházejí z HeroUI, stejně jako
   rádius, dělicí linka a krytí stavů, tedy nepřibývají cizí systém.
4. **Jsou měřitelné stejnou latkou.** Každá dvojice podklad a text má
   spočtený kontrast, jak je tomu u všech ostatních hodnot.

**Co tím paleta ztrácí, a je to zapsané, ne odložené.** Nadpisek
tohle oddílu říká patnáct hodnot. To počítá neutrální stupnici a akcent
jednou; stavové hodnoty jsou jiné, protože oba skiny mají vlastní
odstín. Devět na každý, tedy osmnáct nových, a v paletě je jich
třicet tři. Hue se z jednoho zvedne na čtyři: modrá 210, oranžová 37,
zelená 146 a růžová 338, spočteno převodem rgb na hsl. To je vědomá
daň a daň se počítá zde, ne někde v CSS.

**Kůže Surface tuto výjimku ruší.** `body.plochy` v
`preview/surface.css` přepíše všech devět hodnot na čisté šedé
(řádky 117 až 119 ve Dni, 129 až 131 v Noci) a stav v této kůži čte
jen podklad a text, ne hue. Výjimka tedy platí pro sklo, pro Surface
neplatí, a je to jiná volba, ne chyba.

**Tato výjimka vyrovnává dluh, ne přidává jeden.** Oddíl níž volal
zápis stavové barvy jako podmínku, a to splnilo se v kódu a nikdy se
nesplnilo na papíře.

### Co se nepřebírá

MUI má šest sémantických barev (primary, secondary, error, warning,
info, success) a HeroUI také šesť. **Nepřebírá se ani jedna kromě
primary a tří stavových z odstínu výše.** Z šesti zbývá sekundární a
info. Minimalismus znamená málo barev a šest hue je pravý opak; tři
z šesti proti němu stojí, ale jen jako stav, viz výše.

Závažnost se kreslí barvou, ale jen jako stav, ne jako výzdoba: jen tam,
kde element nese význam, a to pojmenovaným modifikátorem na součástce.
**Nepřebírá se sekundární, info a žádná dekorativní použití.** Kdo
bude chtít červenou u nevratné akce, ať použije `pozor`, ne novou
barvu; kdo bude chtít stavovou barvu jako pozadí stránky, ať si to
zapíše sem, ne ať to udělá.

### Rozpor s tím, co je 20. srpna v CSS, a jak se řeší

Tenhle oddíl vznikl souběžně s přepisem `preview/etalon.css` a obojí
psal někdo jiný. Rozešly se a je poctivější to napsat než to nechat
najít za půl roku. Naměřeno v `etalon.css` k 20. srpnu večer:

| Token | V CSS | Odkud | Doktrína výš žádá |
| --- | --- | --- | --- |
| `--surf-a` Den | `#f4f4f5` | HeroUI zinc 100 | MUI grey 100 `#f5f5f5` |
| `--surf-a` Noc | `#18181b` | HeroUI zinc 900 | MUI grey 900 `#212121` nebo překryv |
| `--ink` Noc | `#ecedee` | HeroUI foreground | `#ffffff` |
| `--akcent` Den | `#006fee` | HeroUI blue 500 | MUI `#1976d2` |
| `--akcent` Noc | `#338ef7` | HeroUI blue 400 | MUI `#90caf9` |

**Rozdíl je malý a měřitelný, ne věcí vkusu.** Odchylka kanálů u zinc
100 je 1 úroveň, u zinc 900 tři a u `#ecedee` dvě, tedy o řád míň než
u zinc 400 a 500, které nesou text a v CSS použité nejsou. Akcent
`#006fee` dává na bílé 4.66:1 proti 4.60:1 u MUI, tedy o chlup víc,
a noční `#338ef7` dává na černé 6.35:1, takže námitka proti HeroUI
z předchozího oddílu (držet `#006fee` i v Noci a skončit na 4.51:1)
na tenhle přepis nesedí: implementace ji vyřešila zesvětlením, tedy
právě tím, co dělá MUI.

**Rozhodnutí se tímhle odstavcem nedělá.** Kdo bude palety sjednocovat,
má na výběr ze dvou cest a obě jsou obhajitelné: buď se dotáhne CSS na
MUI grey a MUI blue, nebo se přepíše tenhle oddíl na HeroUI a uvede se
odchylka kanálů 1 až 3 jako přijatelná. Co se nesmí stát je, že to
zůstane takhle, tedy že doktrína tvrdí jedno a CSS dělá druhé. Kritérium
je v obou případech totéž a je změřitelné: **odchylka kanálů neutrální
stupnice a kontrast akcentu v obou skinech.**

**ROZHODNUTO, 22. srpna 2026: CSS se dotáhlo na MUI.** Výše uvedená
tabulka tím zanikla jako popis stavu; stojí tady jako důkaz sporu.
`preview/etalon.css` teď nese MUI grey ve všech neutrálních rolích
(plochy ve Dni grey 100 až 300, v Noci bílý překryv podle elevace,
tuš v Noci čistě bílou) a akcent #1976d2 ve Dni a #90caf9 v Noci.
Zároveň s tím došlo na zbývající rozpory, které tenhle přepis znaly:

| Věc | Do 22. srpna | Od 22. srpna |
| --- | --- | --- |
| Zaoblení | tři rádiusy 8, 12, 14 z HeroUI | jedna hodnota 4 body, jména tokenů `--r-s/m/l` zůstávají |
| Dělicí linka | HeroUI divider 0.15 | MUI divider 0.12 |
| Podklad ve Dni | zinc 100 `#f4f4f5` | bílá, plochu od podkladu odlišuje jedině stín |
| Poslední krytka | Detail zakázky | dialog s potvrzením na elevaci 24, kresba i pohyb krytky vymazány |
| Pružiny | `--spring cubic-bezier(0.34,1.56,0.64,1)` a další vlastní bezier křivky | čtyři křivky a sedm dob z createTransitions.js; jména tokenů `--spring`, `--snap`, `--ease` zůstávají, mění se hodnoty |
| Doby mimo sedmici | 0.24, 0.28, 0.32, 0.34, 0.36, 0.42 s | nejbližší doba ze sedmice; časovač dlouhého stisku (0.42 s) a roztříd lamel zůstávají, protože nejsou animační doby |

Brány po téhle práci běžely: build, check, projdi, stul i shoda
projdly s nulou problémů.

### Plochy a linky

| Token | Den | Noc | Zdroj |
| --- | --- | --- | --- |
| podklad obrazovky | `#ffffff` | `#000000` | MUI `background.default`, Noc z dnešního OLED podkladu |
| plocha | `#ffffff` plus překryv podle elevace | `#000000` plus bílý překryv | MUI `getOverlayAlpha.js` |
| dělicí linka | `rgba(0,0,0,0.12)` | `rgba(255,255,255,0.12)` | MUI `divider` |
| linka v tabulce | `#e0e0e0` (grey 300) | `#525252` | MUI `TableCell.js`, plná barva, aby se nesčítala na překryvech |

Ve Dni je podklad i plocha bílá a odlišuje je jedině stín. To není
opomenutí, je to MUI: `background.paper` i `background.default` jsou
obojí `#fff` (`createPalette.js`, `getLight`).

V Noci se plocha nezvedá jinou barvou, ale bílým překryvem podle
elevace, spočteným vzorcem `getOverlayAlpha.js`
(alfa = round((4.5 krát ln(e+1) + 2) krát 10) / 1000). Na plné černé
z toho vychází:

```
e0  #000000    e1  #0d0d0d (0.051)   e4  #171717 (0.092)
e8  #1e1e1e (0.119)                  e24 #2a2a2a (0.165)
```

---

## Elevace

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): žebřík plochých MUI stínů nezakazuje zapuštění a světlo výchozí neumorfní kůže.

**Pět úrovní. Nula, jedna, čtyři, osm, dvacet čtyři.** MUI jich má
pětadvacet (`_mui_material/package/styles/shadows.js`), appka jich
používá pět a víc jich mít nesmí.

Recept je vždy stejný: tři vrstvy čistě černé s pevným krytím
0.2 (umbra), 0.14 (penumbra), 0.12 (ambient), vodorovný posun 0.
Mění se jen svislý posun, rozostření a rozsah. Konstanty jsou
`shadowKeyUmbraOpacity`, `shadowKeyPenumbraOpacity`
a `shadowAmbientShadowOpacity` v `shadows.js`.

| Úroveň | Stín, doslova ze `shadows.js` | Co na ní stojí |
| --- | --- | --- |
| 0 | `none` | podklad obrazovky, Alert, obrysové plochy, tlačítka |
| 1 | `0px 2px 1px -1px rgba(0,0,0,0.2), 0px 1px 1px 0px rgba(0,0,0,0.14), 0px 1px 3px 0px rgba(0,0,0,0.12)` | karta, plocha seznamu, tabulka, rozbalovací blok |
| 4 | `0px 2px 4px -1px rgba(0,0,0,0.2), 0px 4px 5px 0px rgba(0,0,0,0.14), 0px 1px 10px 0px rgba(0,0,0,0.12)` | lišta dole, značka v liště, přibitá hlavička |
| 8 | `0px 5px 5px -3px rgba(0,0,0,0.2), 0px 8px 10px 1px rgba(0,0,0,0.14), 0px 3px 14px 2px rgba(0,0,0,0.12)` | nabídka, vysunutá plocha, zásuvka, hláska |
| 24 | `0px 11px 15px -7px rgba(0,0,0,0.2), 0px 24px 38px 3px rgba(0,0,0,0.14), 0px 9px 46px 8px rgba(0,0,0,0.12)` | dialog, zámek, cokoliv přes celou obrazovku |

Odkud těch pět: Paper má výchozí 1, Card dědí Paper, AppBar dědí 4,
Menu a Popover 8, Dialog 24 (`Paper/Paper.js`, `Card/Card.js`,
`AppBar/AppBar.js`, `Popover/Popover.js:110`, `Dialog/Dialog.js:306`).

**Vynechané úrovně a proč.** MUI dává SnackbarContent 6
(`SnackbarContent.js:86`) a Fab 6 a 12 (`Fab/Fab.js`). Hláska se
skládá na 8, protože rozdíl mezi 6 a 8 nikdo nepozná a šestá hodnota
v žebříku ano. Fab v appce není.

**Tlačítko nemá elevaci vůbec.** MUI dává contained tlačítku žebřík
2, 4, 6, 8 podle stavu (klid, najetí, zaostření, stisk), tedy čtyři
další hodnoty. Appka bere `disableElevation`, které MUI samo nabízí
(`Button/Button.js:32` a `500`), a stavy nese barvou a krytím. Ušetří to
polovinu žebříku a je to ta plošší varianta z těch dvou, které knihovna
sama má.

**Zapuštění neexistuje.** Stará doktrína měla úroveň EIN, tedy
`inset` stín, a byl to jediný způsob, jak se v černobílé poznala díra
od kopečku. V plochém systému díra není. Zapuštěná drážka, studna
a lůžko se překreslují na plochu grey 100 nebo na obrys 1 bod
`rgba(0,0,0,0.23)`, což je klidový rám MUI OutlinedInputu.

**Změna stínu je animovaná** 300 ms křivkou `cubic-bezier(0.4, 0, 0.2, 1)`
(MUI Paper, doba `standard`).

---

## Zaobleni, ohraničení, dělicí linky

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): jediný rádius 4 body a pravidlo stín NEBO obrys nepopisují dnešní výchozí kůži.

### Zaobleni: jedna hodnota, 4 body

`_mui_system/package/createTheme/shape.js` má `borderRadius: 4` a je to
jediná hodnota v celém systému. Bere se doslova. HeroUI má tři hodnoty
8, 12 a 14 (`dist/default-layout.js`, radius) a nejmenší z nich je
dvojnásobek celého MUI; nepřebírá se, protože dvě soustavy zaoblení
vedle sebe jsou přesně ta nekázeň, kterou má minimalismus vyloučit.

Výjimky jsou dvě a obě jsou v MUI také výjimkou, ne volbou:

- **Pilulka**, tedy polovina výšky: Chip 32/2 = 16 bodů
  (`Chip/Chip.js`), stránkovací položka 32/2 = 16
  (`PaginationItem.js`), dráha přepínače 14/2 = 7 (`Switch/Switch.js`).
- **Kruh**, tedy 50 procent: značka, kruhové tlačítko, zaškrtávátko,
  přepínač, palec šoupátka.

Nic mezi tím. Žádné 6, žádné 10, žádné 12.

### Ohraničení

Jedna tloušťka: **1 bod**. HeroUI používá u obrysových variant 2 body
(`border-medium`), nepřebírá se: dvě tloušťky by se v tabulce
a v seznamu sešly vedle sebe a bylo by to vidět.

| Kde | Hodnota |
| --- | --- |
| obrysová plocha (Paper outlined) | `1px solid rgba(0,0,0,0.12)` |
| pole v klidu (OutlinedInput) | `1px solid rgba(0,0,0,0.23)`, v Noci `rgba(255,255,255,0.23)` |
| pole při najetí | `1px solid` barva hlavního textu |
| pole při zaostření | `2px solid` akcent, a to je jediné místo v appce, kde je rám dvoubodový |
| vypnuté pole | `1px solid rgba(0,0,0,0.26)` |

Plocha má buď stín, nebo obrys, nikdy obojí. To je celá varianta
`elevation` proti `outlined` z `Paper/Paper.js`.

### Dělicí linky

Linka je **blok**, ne border: `height: 1px; width: 100%; border: 0;`
plus barva `divider`. Důvod je měrný a je už zapsaný v kompozičním
systému: border se při zlomkovém měřítku zaokrouhlí a vlasová linka
buď zmizí, nebo se zdvojí.

Pořadí oddělování zůstává z minula, protože to není skeuomorfismus,
je to hospodárnost: **nejdřív mezerou, pak linkou, a teprve když ani to
nestačí, plochou.** Rozdíl proti staré doktríně je, že plocha už není
poslední možnost z nouze. Když skupina obsahu má vlastní hranici,
dostane kartu na elevaci 1 a je to v pořádku.

Rytá čára přes celou desku (`.rule.bleed`) zůstává, včetně záporných
okrajů. Je to dělicí linka přes celou šířku plochy a v plochém systému
dává stejný smysl jako v rytém.

---

## Typografie

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): zákaz rytiny a typografické recepty MUI níže nejsou pravidlem pro současný neumorfní povrch.

**Šest velikostí. Nemění se.** Jsou zavedené kompozičním systémem
a stojí v `preview/etalon.css:207` až `225`. Písmo je Space Grotesk,
přibalený, nepřebírá se Roboto.

| Stupeň | Velikost | Proklad | Prostrkání | Váha | Kde | Zdroj čísla |
| --- | --- | --- | --- | --- | --- | --- |
| T1 | 3.75rem (60) | 1 | -0.00833em | 500 | hlavní číslo obrazovky | MUI h2 |
| T1s | 3rem (48) | 1 | 0 | 500 | hlavní číslo na úzkém | MUI h3 |
| T2 | 1.5rem (24) | 1.334 | 0 | 500 | nadpis modulu | MUI h5 |
| T3 | 1.25rem (20) | 1.6 | 0.0075em | 500 | vedlejší číslo | MUI h6 |
| T4 | 1rem (16) | 1.5 | 0 | 400 | text, próza | MUI body1 |
| T5 | 0.875rem (14) | 1.25rem (20) | 0 | 400 | řádek seznamu | HeroUI small |
| T6 | 0.75rem (12) | 1rem (16) | 0.08333em | 500 | popisek, verzálky | HeroUI tiny |

Prostrkání se u T4 a T5 nepřebírá vůbec a je to záměr: MUI ho počítá
výhradně pro Roboto a u cizího písma ho sám vynechává.

**Všechna čísla tabulková.** Zůstává z minula. V tabulce a v seznamu
se číslice nesmí kývat, ať je systém jakkoliv plochý.

**Verzálky.** T6 je jediný stupeň s verzálkami a s prostrkáním. MUI
dává verzálky ještě tlačítku (variant `button`, `text-transform:
uppercase`, prostrkání 0.02857em); **to se nepřebírá**, tlačítko
v appce je psané normálně, jako v HeroUI (`dist/components/button.js`,
váha 400, bez `uppercase`). Dvě sady verzálek by z minimalismu udělaly
plakát.

**Rytina se ruší.** Text nemá stín. Nikde, v žádném stupni, v žádném
skinu.

---

## Stavy

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): krytí a vykreslení stavů podle MUI níže nejsou závazným receptem pro současnou kůži.

Šest stavů a jedna soustava krytí, doslova z
`createPalette.js` (`getLight` a `getDark`, klíč `action`):

| Stav | Den | Noc | Zdroj |
| --- | --- | --- | --- |
| klid | bez podkladu | bez podkladu | |
| najetí | `rgba(0,0,0,0.04)` | `rgba(255,255,255,0.08)` | `hoverOpacity` |
| stisk | tentýž podklad jako najetí | tentýž | vlna se nepřebírá, viz níž |
| zaostření | `rgba(0,0,0,0.12)` | `rgba(255,255,255,0.12)` | `focusOpacity` |
| vypnuto | krytí 0.38 na prvku, text grey 600 | totéž | `disabledOpacity` |
| vybráno | akcent s krytím 0.08 | akcent s krytím 0.16 | `selectedOpacity` |

**Krytí se sčítá, nevrství.** MUI to dělá funkcí `parseAddition`
(`createThemeNoVars.js`) a je to podstatné, protože jinak by se dva
stavy na sobě chovaly nepředvídatelně:

```
vybráno plus najetí     = 0.08 + 0.04 = 0.12   (v Noci 0.16 + 0.08 = 0.24)
vybráno plus zaostření  = 0.08 + 0.12 = 0.20   (v Noci 0.16 + 0.12 = 0.28)
```

**Stav se kreslí POD obsah**, ne na pozadí řádku: pseudoprvek
`::before` s `position: absolute; inset: 0; z-index: 0`, obsah dostane
`position: relative; z-index: 1`. Zůstává z kompozičního systému a
důvod je měrný: `check.js` měří kontrast na vykreslených pixelech,
takže kontrast změřený jednou pak platí ve všech stavech.

**Najetí jen tam, kde je ukazatel.** Celé pravidlo najetí se obaluje do
`@media (hover: hover) and (pointer: fine)`. MUI to dělá také
(`@media (hover: none)` ruší podklad u IconButtonu, MenuItemu,
ListItemButtonu i tlačítka), a na dotyku by jinak zvýraznění zůstalo
přilepené po ťuknutí. Hlídá to `preview/projdi.js`, úkon
"po ťuknutí nezůstane přilepené zvýraznění".

**Zaostření z klávesnice** nese každý ovladatelný prvek pořád, v klidu
průhledné: `outline: 2px solid transparent; outline-offset: 2px`, při
`:focus-visible` se obarví. Je to HeroUI vzor
(`dist/utils/classes.js`, `focusVisibleClasses`) a jeho smysl je, že
zaostření nikdy neposune rozvržení ani o bod. Barva obrysu je akcent,
ne HeroUI modrá, protože akcent je v appce jenom jeden.

**Dotyková vlna se nepřebírá.** MUI ji má
(`ButtonBase/TouchRipple.js`, 550 ms, prodleva 80 ms) a byla by to
jediná věc z celého MUI, kterou by bylo potřeba dopsat ručně ve
vanilla JS. Stisk se kreslí podkladem a hotovo.

---

## Pohyb

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): časování MUI níže není současná vizuální doktrína; tvrzení o ignorování systémového snížení pohybu navíc neodpovídá dnešní implementaci.

Čtyři křivky a sedm dob, doslova
z `_mui_material/package/styles/createTransitions.js`:

```
easeInOut  cubic-bezier(0.4, 0, 0.2, 1)     výchozí, skoro všechno
easeOut    cubic-bezier(0.0, 0, 0.2, 1)     věc přijíždí na plochu
easeIn     cubic-bezier(0.4, 0, 1, 1)       věc odjíždí
sharp      cubic-bezier(0.4, 0, 0.6, 1)     věc se může kdykoliv vrátit

shortest 150   shorter 200   short 250   standard 300   complex 375
enteringScreen 225   leavingScreen 195
```

Co jakou dobu bere:

| Doba | Kde |
| --- | --- |
| 150 shortest | podklad při najetí, položka nabídky, řádek seznamu, rozbalovací blok |
| 200 shorter | popisek pole, otočení značky řazení, ikona |
| 250 short | tlačítko, jezdec voliče, stránkování |
| 300 standard | stín plochy, indikátor záložek |
| 225 enteringScreen | příchod dialogu, hlášky a vysunuté plochy |
| 195 leavingScreen | jejich odchod; přechod mezi hlavními obrazovkami běží souběžně 195 ms |

**Dialog přichází pomaleji než odchází** (225 proti 195). Navigace mezi
hlavními obrazovkami používá 195 ms v obou směrech: stará a nová plocha
jedou současně a první snímek nesmí čekat na synchronní přepočet layoutu.
Obsah dosedá v kroku 20 ms s dojezdem 200 ms, nejvýš čtyři kroky, tedy
celkem 280 ms. To zachovává hmotu bez prodlevy po stisku.

Strop 0.45 s zůstává z minula a MUI ho neporušuje ani v nejdelší době
(375 ms).

**Systémové snížení pohybu se NErespektuje** a vypínač pohybu
v Nastavení žádný není. Doby a křivky výš tedy platí na všech
zařízeních bez výjimky. Není to opomenutí, je to dvakrát zapsané
rozhodnutí majitele appky, naposledy 20. srpna; celé znění, včetně
přiznaného důsledku pro prohlášení o shodě s WCAG, drží Přístupnost
bod 4.

Tenhle odstavec tu do 20. srpna stál obráceně a byl to rozpor uvnitř
jednoho dokumentu: oddíl Pohyb tvrdil, že se snížení pohybu respektuje,
a Přístupnost bod 4 na téže stránce tvrdil, že ne. Doktrína je
normativní, takže rozpor v ní není nepřesnost, je to dvojí zadání.

---

## Komponenty

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): katalog anatomie a povinné přebírání vzhledu komponent MUI/HeroUI nejsou receptem pro nynější neumorfismus.

Katalog přestává být katalogem předmětů a stává se katalogem MUI
komponent. Anatomie se přebírá doslova, v bodech, ze zdrojů uvedených
u každého řádku.

### Odkud se komponenty berou

**MUI 9.3.1 je výchozí zdroj.** Nese 135 adresářů komponent, tedy
prakticky všechno, co appka potřebuje, a k tomu vrstvu chování: fokus,
klávesnici, stavy a role pro odečítač obrazovky. HeroUI 2.4.26 nese
v balíčku `@heroui/theme` 45 receptů a bere se tam, kde MUI protějšek
nemá nebo kde je HeroUI verze plošší (vysunutá plocha, psaní tlačítka
bez verzálek, vzor zaostření).

**Nová komponenta se nekreslí ručně, když ji některá z knihoven má.**
Pořadí kroků: najít ji v MUI, když tam není, najít ji v HeroUI, a teprve
když není ani tam, psát vlastní. Vlastní komponenta musí mít v kódu
napsaný důvod, proč nejde vzít předloha. Není to formalita: appka si do
20. srpna nakreslila sama počítadlo, budík, knoflík, páčku, šuplík
a kontrolku, tedy šest komponent, a pro všech šest předloha existovala.

Co appka tímhle pravidlem získává, tedy komponenty, které si kreslila
sama nebo neměla vůbec: Tabs, Table, Select, Autocomplete, Tooltip,
Snackbar, Skeleton, Pagination, Breadcrumbs, Badge, Divider,
LinearProgress, DatePicker.

### Jak se komponenty jmenují

Každá komponenta appky má třídu s předponou `q-`, tedy `q-btn`,
`q-card`, `q-list`, `q-chip`, `q-switch`, `q-slider`, `q-field`,
`q-tabs`, `q-dialog`, `q-drawer`, `q-alert`, `q-graf`, `q-mrizka`.

Předpona není ozdoba, je to hranice měření. Brána `preview/shoda.js`
porovnává telefon se stolem po druzích komponent a druh pozná
selektorem. Komponenta, kterou selektor nechytí, pro bránu neexistuje
a nikdo se nedozví, že se na stole rozpadla. **Plocha bez `q-` proto
nesmí vzniknout.**

Předpona nenahrazuje jméno z knihovny, stojí vedle něj: prvek nese
`q-btn` i to, co si k němu přinese MUI. Kdo přejmenovává, ať přejmenuje
i seznam druhů v `preview/shoda.js`, jinak brána ztichne místo toho, aby
spadla.

### Katalog

| Komponenta | Anatomie | Zdroj |
| --- | --- | --- |
| **Plocha (Paper)** | zaoblení 4, podklad plochy, buď stín podle elevace, nebo obrys 1 bod `divider`, nikdy obojí | `Paper/Paper.js` |
| **Karta (Card)** | Plocha na elevaci 1 s `overflow: hidden`; hlavička odsazení 16, tělo 16, poslední dítě dole 24, pata 8 s mezerou 8 | `Card/Card.js`, `CardHeader.js`, `CardContent.js`, `CardActions.js` |
| **Tlačítko** | výška z rastru, odsazení 6 nahoru a dolu a 16 do stran, minimální šířka 64, zaoblení 4, bez elevace, bez verzálek | `Button/Button.js` plus `disableElevation` |
| **Kruhové tlačítko** | odsazení 8, ikona 24, tedy 40 na 40; malé 5 a 18, velké 12 a 28 | `IconButton/IconButton.js` |
| **Značka v liště** | kruhové tlačítko na elevaci 4, průměr 52 na telefonu, uvnitř čtyřpolová značka pracovního prostoru; **bez plusu, bez prstence, bez vroubkování, bez přesahu**. Ťuknutí, Enter i mezerník pouze otevřou celý rozcestník. Hlasový zápis je samostatný modul v rozcestníku a nahrávání spouští až jeho vlastní ovladač. | nahrazuje Medailon |
| **Štítek (Chip)** | výška 32, zaoblení 16, písmo 13, popisek odsazený 12 do stran, podklad `rgba(0,0,0,0.08)`; malý 24 s odsazením 8 | `Chip/Chip.js` |
| **Seznam** | odsazení 8 nahoře a dole, řádek 8 a 16, ikona minimálně 36, hlavní řádek T4, podřádek T5 v barvě vedlejšího textu | `List/List.js`, `ListItemButton.js`, `ListItemText.js` |
| **Tabulka** | `border-collapse: collapse`, buňka 16, spodní linka 1 bod `#e0e0e0`, hlavička váha 500 s prokladem 24, hustá varianta 6 a 16 | `Table/Table.js`, `TableCell/TableCell.js` |
| **Záložky (Tabs)** | lišta minimálně 48, záložka minimálně 90 široká a 48 vysoká s odsazením 12 a 16, indikátor 2 body dole, prodleva 300 | `Tabs/Tabs.js`, `Tab/Tab.js` |
| **Rozbalovací blok (Accordion)** | hlavička minimálně 48, po rozevření 64, odsazení 0 a 16, tělo 8, 16, 16, značka se otáčí o 180 stupňů za 150 ms | `Accordion/Accordion.js`, `AccordionSummary.js` |
| **Hláška (Alert)** | Plocha na elevaci **0**, odsazení 6 a 16, ikona 22 s odstupem 12, zpráva odsazená 8 nahoře a dole | `Alert/Alert.js:196` |
| **Dialog** | Plocha na elevaci 24, vnější okraj 32, maximální výška `calc(100% - 64px)`, titulek T3 s odsazením 16 a 24, tělo 20 a 24, pata 8 s mezerou 8 | `Dialog/Dialog.js`, `DialogTitle.js`, `DialogContent.js` |
| **Nabídka (Menu)** | Plocha na elevaci 8, seznam 8 nahoře a dole, položka minimálně 48 s odsazením 6 a 16, na stole minimálně auto | `Menu/Menu.js`, `MenuItem/MenuItem.js` |
| **Pole (TextField outlined)** | vstup 16.5 a 14, obrys jako `fieldset` se zářezem pro popisek, popisek posun `translate(14px, -9px) scale(0.75)`, nápověda T6 s okrajem 3 a 14 | `OutlinedInput/OutlinedInput.js`, `InputLabel.js` |
| **Přepínač (Switch)** | dráha 34 na 14 se zaoblením 7, palec 20 kruhový, celý terč 58 na 38 s odsazením 12, posun 20 bodů | `Switch/Switch.js` |
| **Zaškrtávátko** | kruhový terč odsazení 9 kolem ikony 24, tedy 42 na 42 | `Checkbox/Checkbox.js`, `internal/SwitchBase.js` |
| **Šoupátko (Slider)** | kolejnice 4 s krytím 0.38, palec 20 kruhový, neviditelný terč 42 na 42, při najetí prstenec 8 bodů akcentu s krytím 0.16 | `Slider/Slider.js` |
| **Ukazatel postupu** | pruh 4 body, podklad zesvětlený akcent, plnění akcent | `LinearProgress/LinearProgress.js` |
| **Kostra (Skeleton)** | podklad `rgba(0,0,0,0.11)` v Den a `rgba(255,255,255,0.13)` v Noc, pulz 2 s | `Skeleton/Skeleton.js` |
| **Lišta dole (AppBar)** | Plocha na elevaci 4, výška 56, na šířce od 600 bodů 64, odsazení 16 a od 600 bodů 24 | `AppBar/AppBar.js`, `createMixins.js` |
| **Popisek (Tooltip)** | podklad `rgba(97,97,97,0.92)`, zaoblení 4, písmo 11 váha 500, odsazení 4 a 8, odstup od terče 14 | `Tooltip/Tooltip.js` |
| **Vysunutá plocha (Drawer)** | Plocha na elevaci 8, přilne k hraně, na té hraně bez zaoblení | HeroUI `dist/components/drawer.js` |

Vrstvení se bere hotové z `_mui_material/package/styles/zIndex.js`,
protože v repozitáři je dnes jedenáct různých hodnot:
lišta 1100, vysunutá plocha a zásuvka 1200, dialog a zámek 1300,
hláska 1400, popisek 1500, lepivý nadpis uvnitř seznamu 1.

### Co se stalo se starými předměty

Aby to nikdo nemusel dohledávat:

| Starý předmět | Co je z něj teď |
| --- | --- |
| Medailon | Značka v liště, kruhové tlačítko na elevaci 4 |
| Klapkové počítadlo | Obyčejné číslo v T1 s tabulkovými číslicemi |
| Budík s ručičkou | Kruhový ukazatel postupu, nebo prostě číslo |
| Páčka | Přepínač (Switch) |
| Knoflík | Šoupátko (Slider) nebo pole |
| Šoupátko s rýhovanou hlavou | Šoupátko (Slider) |
| Sklopná krytka nad spínačem | Dialog s potvrzením, elevace 24 |
| Šuplík s úchytem | Vysunutá plocha (Drawer) na elevaci 8 |
| Kontrolka jako doutnavka | Štítek (Chip) se slovem, nebo tečka 8 bodů plus slovo |
| Štítek z vytlačené pásky | Popisek T6 verzálkami, bez plochy |
| Karta z tuhého kartonu | Karta (Card) na elevaci 1 |
| Modul v nabídce jako rytá značka | Řádek seznamu s ikonou 24 |
| Drážka pole | Pole (TextField outlined) |
| Studna, lůžko, sklo | Plocha grey 100, nebo obrys 1 bod |

---

## Dva skiny

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): barvy, elevace a geometrie Den/Noc níže popisují historický plochý vzhled, ne výchozí neumorfní kůži.

**Den**: podklad #ffffff, text černá s krytím, plochy bílé odlišené
stínem, akcent #1976d2.

**Noc**: podklad #000000, text bílý s krytím, plochy zvednuté bílým
překryvem podle elevace, akcent #90caf9.

Není to inverze a není to jiná geometrie. Naměřeno: `preview/stul.js`
projde 26 obrazovek krát 5 šířek krát 2 skiny, tedy 260 měření, a Den
se od Noci neliší v jediném rozměru. Skin mění barvu, ne rozvržení,
a to platí dál.

Přepínání je podle systému, nebo ručně přepínačem v Nastavení.

---

## Přístupnost

Číslování bodů 1, 3, 7 a 9 se nemění, protože se na ně odkazuje kód
(`preview/check.js:945`, `preview/etalon.css:140`, `preview/etalon.css:495`,
`preview/projdi.js:1924` a další). Kdo bude body přečíslovávat, ať
současně opraví ty odkazy.

> Zastaralé (D12, `docs/rebuild/decisions.md:137-138`): pro body o pohybu, průhlednosti a přepínači bez elevace níže platí novější implementace a rozhodnutí D12, ne popsaný plochý režim.

1. **Kontrast textu minimálně 4.5:1** vůči skutečnému podkladu v místě
   textu, měřený na vykreslených pixelech, ne proti tokenu. Viz oddíl
   Druhé měření.
2. **Elevace nikdy nenese informaci sama.** Zapnutý přepínač má
   i popisek nebo polohu, vybraný řádek má i značku, ne jenom podbarvení.
3. **Dynamický typ** až do největší velikosti. Plochy rostou, text se
   nikdy neořezává.
4. **Snížení pohybu**, tedy `prefers-reduced-motion: reduce`,
   se NErespektuje. Doby zůstávají, přechody běží, obsah přijíždí.

   Je to zapsané rozhodnutí majitele appky, ne opomenutí, a padlo dvakrát.
   Poprvé 14. srpna (`16-backlog.md`, položka 7), podruhé 20. srpna
   a šířeji: "nastavil aby vsechny animace a efekty bezeli uplne na vsech
   zarizenich bez vyjimek. A ty animace a efekty tam opravdu byly vsude
   nastavene a udelane, aby aplikaci nebyla jen uplne staticka."

   Prakticky to znamená, že knihovna plynulého rolování jede
   s `respectReducedMotion: false` (`preview/app.js`, Lenis má ve výchozím
   stavu `true`) a že plochý režim přestal být vypínačem pohybu.

   **DO 3. ZÁŘÍ TU STÁLO, ŽE V REPOZITÁŘI NENÍ JEDINÝ DOTAZ
   `@media (prefers-reduced-motion)`. Nebyla to pravda a přeměřeno je
   to takhle** (grep na skutečné dotazy, ne na zmínky v komentářích):

   | soubor | co dotaz dělá | odkdy |
   | --- | --- | --- |
   | `preview/etalon.css` | zastaví odlesk obíhající po hraně skla | před vlnou 16 |
   | `preview/knihovna.css` | pružina jezdce jede jen `no-preference`, jinak skokem | před vlnou 16 |
   | `preview/povel.css` | příchod palety povelů | před vlnou 16 |
   | `preview/motion.js` | čtyři značky `data-motion` mlčí | před vlnou 16 |
   | `preview/soucastky.js` | mapa dlouhého textu roluje skokem, ne plynule | vlna 16 |

   Čtyři z pěti tedy stály v repozitáři dřív, než je někdo spočítal.
   Věta o nulovém počtu byla zapsaná jako fakt a byla nepravdivá,
   takže se opravuje; PRAVIDLO SE TÍM NEMĚNÍ a rozhodnutí zůstává
   Davidovo.

   Pátý dotaz přidala vlna 16 a má napsaný důvod u sebe: mapa oddílů
   na Soukromí a v Reportu posune sloupec pod okem o víc než 2 600
   bodů, což na citlivém vestibulárním aparátu dělá nevolnost. Není to
   přechod ani příjezd obsahu, je to navigační skok, takže se jím
   appka statickou nestává. Kdo to vidí jinak, ať to zruší; je to
   pět řádků v `obsah()`.

   **Co z toho plyne pro dráhu, která tohle čte.** Nová práce se řídí
   pravidlem, tedy pohyb se nevypíná. Výjimka se smí napsat jedině
   s důvodem u sebe a s řádkem v téhle tabulce, aby se počet nedal
   znovu ztratit z dohledu.

   **PŘIZNANÝ DŮSLEDEK.** Je to vědomá odchylka od WCAG 2.3.3 (Animation
   from Interactions). Kdyby appku měl používat někdo jiný než dva lidé,
   kteří si ji zadali, tohle je první pravidlo k přehodnocení. Do té doby
   platí, jak je zapsané, a kdo ho chce změnit, musí se zeptat Davida,
   ne dokumentu.
5. **Snížení průhlednosti**, tedy `prefers-reduced-transparency: reduce`,
   se respektuje: volitelná vrstva Liquid Glass při této preferenci
   nahrazuje sklo plnou plochou (`preview/liquid-vrstva.css:227-237`);
   stejně ji zpracovává základní materiál
   (`preview/etalon.css:1415-1425`). D12 vyžaduje tuto větev pro každé
   skleněné pravidlo (`docs/rebuild/decisions.md:137-138`).
6. **Zvýšení kontrastu** přidá plochám obrys 1 bod.
7. **Režim bez elevace** jako vlastní přepínač (v kódu se pořád jmenuje
   plochý režim): zachová geometrii a rozvržení, zahodí stíny.
   Co neslo hranici stínem, musí ji po zahození stínů nést obrysem
   s netextovým kontrastem aspoň 3:1. Pohyb nezastavuje, na to je bod 4.
8. **VoiceOver** popisuje prvky funkčně, tedy "přepínač stopek,
   vypnuto", ne "obrázek". Mřížka příspěvků je jedna položka se
   shrnutím, ne tři sta šedesát devět buněk.
9. **Cíle dotyku minimálně 44 bodů**, i když je prvek vizuálně menší.
   Měří se, kudy se dá prstem trefit, ne velikost rámečku.
10. **Zaostření je vidět vždy.** Každý ovladatelný prvek nese obrys
   i v klidu, jen průhledný (`outline: 2px solid transparent;
   outline-offset: 2px`), a při `:focus-visible` se obarví akcentem.
   Smysl toho vzoru je měrný: zaostření nikdy neposune rozvržení ani
   o bod. Obrys se nesmí rušit přes `outline: none` a netextový kontrast
   akcentu proti ploše musí být aspoň 3:1. Podrobnosti v oddílu Stavy,
   měří to `preview/projdi.js` porovnáním obdélníků před zaostřením
   a po něm.

### Druhé měření

Tenhle oddíl zůstává celý, protože je to poučení o měření, ne
o skeuomorfismu, a kód se na něj odkazuje jménem
(`check.js:425`, `check.js:586`, `check.js:935`, `etalon.css:1028`).

Tokenový výpočet říká, jaký je poměr textu proti tokenu podkladu.
Neříká, co je pod písmenem doopravdy, protože přes podklad může jít
další vrstva. Měřilo se proto na vykreslených pixelech: u každého
políčka textu se skryje barva písma, stránka se vyfotí a v jeho
obsahovém poli se najde nejsvětlejší a nejtmavší pixel podkladu.

| Nález | Naměřeno na pixelech | Stav |
| --- | --- | --- |
| Popisek v Noci, nejhorší místo podkladu | 4.40:1, ačkoliv token hlásil 4.54:1 | opraveno |
| Popisek v Dni, pravý dolní roh u lišty | 4.57:1, po přidání vrstvy 4.48:1 | opraveno |
| Zrno přes podklad | odchylka kanálů až 3 úrovně, tedy nenulová sytost | opraveno, odchylka 0 |

**Laťka 4.5:1 se měří proti vykreslenému podkladu, ne proti tokenu.**
Jakmile přes plochu jde jakákoliv další vrstva, token lže ve prospěch
návrhu. V plochém systému je vrstev míň, ale nejsou nulové: stav se
kreslí krytím pod obsahem a v Noci jde přes plochu bílý překryv podle
elevace. Obojí je vrstva a obojí token nevidí.

**Zbývá dynamický typ.** Náhled staví na pevných pixelech a pevné výšce
displeje, takže při dvojnásobné velikosti písma se z rozvržení uřízne
48 až 518 bodů podle obrazovky. V appce se to řeší přes `@ScaledMetric`
a `ScrollView`, laťka je kategorie AX3. Prohlížeč to neověří.

---

## Zvuk a haptika

Zvuk není povrch, takže ho pád skeuomorfismu nezasáhl. Oscilátory
v `preview/zvuk.js` se nemění a nemění se ani jejich jména (`guma`,
`kov`, `medailon`, `cedule`, `tik`, `mechanika`): jsou to identifikátory
a platí na ně totéž pravidlo jako v `docs/11-pojmenovani.md`, tedy mění
se to, co je vidět, ne to, čím se to v kódu volá.

Co se změnit muselo, je levý sloupec. Popisoval akce na komponentách,
které zanikly, a věta o zaniklé věci v přítomném čase je přesně to, co
za půl roku svede někoho vrátit ji zpátky v dobré víře.

Haptika je zapnutá vždycky, zvuk je volitelný a defaultně vypnutý.

| Akce | Haptika | Zvuk (jméno v `zvuk.js`) |
| --- | --- | --- |
| Stisk tlačítka | lehká | tiché cvaknutí (`guma`) |
| Přehození přepínače | tvrdá | ostré cvaknutí (`kov`) |
| Krok šoupátka | jemná po krocích | tikot (`tik`) |
| Stisk značky v liště | střední, s dozvukem | dutý cvak s ozvěnou (`medailon`) |
| Potvrzení v dialogu | žádná | klapnutí (`cedule`) |
| Dokončení dlouhé akce | dvojitá | cvak (`mechanika`) |
| Chyba | dvojitá tvrdá | žádný |

Haptika se řídí týmž pravidlem jako pohyb: potvrzuje, že se akce stala,
takže je to zpětná vazba, ne ozdoba. Proto se nevypíná se sníženým
pohybem.

---

## Čeho se vyvarovat

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): níže uvedené zákazy bílých hran, zapuštění, rádiusů a světla vlevo nahoře náležely pouze plochému vzhledu.

Seznam je nový, stará verze se rušila celá.

- **Druhá barva.** Šest sémantických barev z MUI ani HeroUI se nebere.
- **Šestá úroveň elevace.** Pět stačilo MUI na Dialog i na Menu.
- **Druhé zaoblení.** Čtyři body, pilulka, kruh. Nic mezi tím.
- **Stín a obrys na téže ploše.** MUI má `elevation` nebo `outlined`,
  ne obojí.
- **Barevný stín.** Tři vrstvy čisté černé, krytí 0.2, 0.14, 0.12.
- **Vodorovný posun stínu.** V celé MUI tabulce je x = 0. Světlo je shora.
- **Bílá hrana nahoře.** To byl neumorfismus a skončil.
- **Přechod pod ploškou.** Podklad je jedna barva. Opakovaný gradient
  s ostrými zlomy je kresba (šrafa, linkování) a ten se nepočítá.
- **Stín pod textem.** Nikdy, v žádném stupni.
- **Mediální dotaz, který mění povrch.** Smí měnit jenom rozvržení.
- **Vlastní rozvržení uvnitř fragmentu obrazovky.** Kompoziční systém
  zavádí role drah a obrazovka si je nesmí přepsat ani výjimkou.
- **Verzálky na tlačítku.** T6 je jediný stupeň s verzálkami.
- **Animace delší než 0.45 s.** Nejdelší doba MUI je 375 ms.
- **Ikona s vlastní hloubkou.** Ikona je jednobodová linka nebo plocha,
  velikost 20, 24 nebo 35 (MUI `SvgIcon.js`).
- **Vlastní komponenta, kterou už některá z knihoven má.** MUI nese 135
  adresářů, HeroUI 45 receptů. Šance, že to tam není, je malá.
- **Komponenta bez předpony `q-`.** Brána shody ji neuvidí a její rozpad
  na stole se nikdo nedozví.
- **Kresba dat, která se počítá z šířky obalu.** `width: 100%` na SVG
  mřížky a `flex: 1` na sloupci grafu jsou dva zápisy, kvůli kterým
  vypadá graf na stole jinak než na telefonu. Buňka se zapisuje v bodech.
- **Mezera mimo 8, 16, 24, 40, 48 a 72.**
- **Statická obrazovka.** Součástka, která na sáhnutí neodpoví, na
  příchod nenajede a při změně čísla se nehne, je nedodělaná. Pohyb je
  v téhle appce vyžádaná vlastnost, ne ozdoba, viz Přístupnost bod 4.
- **Prázdná obrazovka zaplněná výplní.** Prázdno je stav a je to
  informace.

---

## Logo a ikona aplikace

Značka z dsak.tech, `preview/logo.png`. Vertikálně symetrická, takže na
kruh sedí bez optického dorovnávání.

- Vždy jako **maska**, ne jako obrázek. Plocha se obarví aktuální barvou
  textu, takže jedna značka funguje v obou skinech.
- Nikdy se nedeformuje, nerotuje, nedostává vlastní stín ani obrys.
- Kolem loga je volné pole minimálně poloviny jeho šířky.

Ikona aplikace: plná plocha v barvě podkladu skinu, na ní značka
v barvě hlavního textu. Žádný odlesk, žádný přechod, žádný text.
Zaoblení řeší systém, appka do něj nekreslí.

**Značka pořád existuje jen jako PNG.** Na ikonu aplikace je potřeba
vektor. Nezměněný dluh z minulé verze doktríny.

---

## Brány

> Zastaralé (D12, `docs/rebuild/decisions.md:94-153`): historická tabulka měření ploché doktríny není aktuální seznam bran; platí manifest `prime/brany.js --list`.

Doktrína je normativní jen potud, pokud ji něco měří.

Povinných bran bylo od 20. srpna sedm. **Od 26. srpna je jich devět**
a tenhle oddíl je do toho dne o dvou z nich mlčel, i když obě už v
repozitáři ležely a obě se daly pustit: `ios/Papayai/nasucho.py`
a `preview/mezery.js`. Rozpor byl v repozitáři vidět, protože
`16-backlog.md` (řádek 21 a tabulka na 805) i `28-main-dodelani.md`
(oddíl 6) devítku psaly a doktrína u toho stála se sedmičkou.
Doplněno po měření, ne po čtení: obě chybějící brány byly 26. srpna
puštěné a čísla z toho běhu jsou v posledním sloupci níž. Vlna 18
(5. září 2026) přidala dvě další, `preview/pretek.js` a `seo/nasucho.js`;
jejich řádky stojí na konci tabulky s během z toho dne, ne z 26. srpna.

| Brána | Kde měří | Laťka | Naměřeno 26. srpna |
| --- | --- | --- | --- |
| `preview/build.py` | složí `/index.html` a `/nahled/index.html` z `etalon.css` a fragmentů | sestavení projde, sedí počet obrazovek a modulů, nula vymyšlených dat | kód 0; 33 obrazovek, 3 vysunuté plochy, 18 modulů, vymyšlená data nikde |
| `preview/check.js` | galerie `nahled/index.html`, rámečky telefonu | nula problémových | **kód 1**; 36 obrazovek, problémové 3 (Automation, Accounts, Replies) |
| `preview/projdi.js` | živá appka na 390 na 844 a 375 na 667, tři průchody (zkušební data, data z GitHubu, prázdná appka) | nula k opravě, nula chyb v konzoli, nula potíží v prázdné appce | kód 0; 27 obrazovek, 39 úkonů, 0 selhalo, 0 chyb, použitelná za 194 ms |
| `preview/stul.js` | sestavená appka na 1024, 1194, 1280, 1440 a 1920 při výšce 900 a k tomu telefon 390 na 844, oba skiny | vodorovné přetečení nula, rozdílů povrchu proti telefonu nula | kód 0; 330 měření, přetečení 0, rozdílů povrchu 0, 319 s |
| `preview/shoda.js` | sestavená appka na 402 na 874 a 1440 na 900, oba skiny | nula rozdílů v počtu, tvaru a v kresbě dat | kód 0, ale ve smířlivém režimu: 560 vzorků, 194 rozdílů se vypisuje jako výchozí míra. Tvrdou laťku zapne `--prisne` |
| `hunter/nasucho.js` | celý řetěz Lovce nasucho, bez sítě | nula selhání | kód 0; 229 kontrol |
| `tym/nasucho.js` | celý řetěz Týmu nasucho, bez sítě | nula selhání | kód 0; 190 kontrol |
| `ios/Papayai/nasucho.py` | obal pro macOS: projekt, schéma, ikona, `Info.plist` a to, na co appka obal žádá | nula selhání; že projekt zkompiluje, netvrdí, Xcode na stroji není | kód 0; 31 kontrol |
| `preview/mezery.js` | sestavená appka na 402, 1440 a 1920, oba skiny: svislé díry, vodorovné využití a přetečení proti zapsanému snímku | žádné číslo horší než ve snímku | **kód 1**; 4 čísla horší (Accounts 402 a 1920, Replies 1920, Automation 1440), 242 s |
| `preview/pretek.js` | sestavená appka na 402, 768 a 1440, 30 pohledů ve dvou stavech (výchozí a rozbaleno), čtyři kombinace kůže (Surface Den a Noc, sklo Den a Noc); šest tříd A až F, viz `16-backlog.md`, tabulka bran | třídy B, C a E pod Surface nula; A, D a F proti rohatce `preview/pretek-rohatka.json`, která smí jen klesat a přepisuje se jen `PRETEK_ZNOVU=1` | 5. září 2026 (vlna 18), plný běh před fází 2: **kód 1**; 1062 nálezů, potíží 10, 557 s (`scratchpad/h-pretek.log:213`), Surface Den A 0, B 5, C 4, D 0, E 2, F 46 (`:5 až 10`); po fázi 2 s `PRETEK_KUZE=plochy`: kód 0, 36 nálezů, potíží 0, A až E 0, F 8, 139 s (`scratchpad/wf/D6b/pretek3.log:27`) |
| `seo/nasucho.js` | celý řetěz SEO nasucho, bez sítě: `fetch` podstrčený funkcí, která vrací skutečné `Response` | nula selhání | 5. září 2026 (vlna 18): kód 0; 106 ověření (`scratchpad/D6a/nasucho.log`) |

`hunter/nasucho.js`, `tym/nasucho.js` a `ios/Papayai/nasucho.py`
s designem nesouvisí a přesto tady stojí: běží nad týmiž soubory,
takže překreslení povrchu je umí položit, a položí je tiše. U obalu
to platí dvojnásob, protože ten se z Linuxu nedá zkompilovat, takže
zkouška nasucho je jediné, co o něm vůbec něco tvrdí.

**Nula na dvou z devíti bran 26. srpna nejdřív neplatila a je to
zapsané jménem, ne zameteno.** `check.js` hlásil tři obrazovky bez
přiznaného důvodu v tabulce `VYJIMKY` (`preview/check.js`), `mezery.js`
čtyři čísla horší proti snímku na obrazovkách, které v téže vlně
vznikaly pod rukama jiných agentů. Obojí leželo mimo doktrínu,
v souborech vlny 4 a v snímku brány.

**Téhož dne to vlna 5 srovnala a devět z devíti vrací nulu.** Řádky
do `VYJIMKY` se dopsaly s měřením, snímek `mezery.js` se přeměřil ze
dvou běhů nad hotovou appkou a na dvou obrazovkách se přitom zpřísnil
(`klienti` a `klient` měly ve snímku přetečení 3 a 1 kusu, dnes nulu).
Čísla ze všech devíti běhů, i to, co se změkčilo a proč, má
`28-main-dodelani.md`, oddíl 6.2. Sloupec Naměřeno v tabulce výš je
z běhu vlny 4, tedy před tím srovnáním; kdo chce dnešní čísla, ať čte
oddíl 6.2, kdo chce vidět, na čem brány stály uprostřed vlny, ať čte
tabulku tady.

A tady je, co která věta doktríny má za měření:

| Věta doktríny | Brána | Co dělá |
| --- | --- | --- |
| Telefon a stůl vypadají stejně | `preview/shoda.js` | Porovná 402 proti 1440: počet komponent každého druhu, tvar (výška, rádius, barva pozadí a popředí) a velikost buňky mřížky a sloupce grafu. Třetí míra sedí na bod. |
| Povrch téže komponenty se neliší | `preview/stul.js` | Projde appku na 390 a na pěti stolních šířkách, porovná typografii, stín a viditelný rám u 29 součástek. Laťka nula rozdílů, jde do návratového kódu. |
| Graf a mřížka mají všude tutéž buňku | `preview/shoda.js` | Měří buňku a sloupec zvlášť od ostatních druhů, protože buňka je role, ne druh. |
| Pět úrovní elevace | `preview/projdi.js`, `preview/check.js`, `preview/stul.js` | Spočítá recepty stínu, které nejsou na žebříku, a hlásí je jménem. Laťka se smí jen snižovat, viz `preview/elevace.js`. |
| Kontrast textu 4.5:1 | `preview/check.js` | Měří na vykreslených pixelech, v obou skinech, v klidu i ve zvýrazněném stavu. |
| Netextový kontrast 3:1 bez elevace | `preview/projdi.js` | Vypne elevaci a měří, jestli je hranice pořád vidět. |
| Cíle dotyku 44 bodů | `preview/projdi.js` | Měří dosah prstem od středu ven, ne velikost rámečku. |
| Zaostření neposune rozvržení | `preview/projdi.js` | Porovná obdélníky před zaostřením a po něm. |
| Po ťuknutí nezůstane zvýraznění | `preview/projdi.js` | Ťukne a změří podklad. |
| Vodorovné přetečení | `preview/stul.js` | Na dokumentu i uvnitř plochy. Laťka nula. |
| Míra prózy 444 | `preview/stul.js` | Vypisuje nejdelší řádku v bodech i ve znacích. Zatím měření, ne laťka. |
| Prázdno je stav | `preview/projdi.js` | Vlastní průchod nad appkou bez jediného řádku dat. |
| Rytmus mezer, největší krok je 72 | `preview/mezery.js` | Měří největší souvislé prázdno mezi dvěma bloky hlavní dráhy. Není to laťka na stupnici s1 az s6, protože díra mezi bloky není mezera z rozvržení: rohatka drží číslo proti zapsanému snímku, takže smí klesat, ne růst. Naměřeno 26. srpna: na telefonu 402 nejvýš 48,0 bodu (Job detail), na 1440 nejvýš 392,1 (Radar), na 1920 nejvýš 302,0 (Job detail). |
| Obsah nenechá plochu ležet ladem | `preview/mezery.js` | Druhé měření téže brány, a je to jediné, které odpovídá na Davidovu větu "vsechno nahrnute doleva" číslem: kde končí inkoust proti obsahové šířce. Naměřeno 26. srpna nejhůř GitHub na 1920 s 58,1 procenta, tedy 41,9 procenta plochy holé. |

**Co brána nehlídá a hlídat neumí:** jazyk rozhraní, pořadí oddělování
(mezera, linka, plocha) a pravidlo, že se komponenta nekreslí ručně,
když ji knihovna má. Všechny tři jsou rozhodnutí při psaní, ne vlastnost
vykreslené stránky, takže je drží revize. Kdo si je splete s měřenými
větami, bude si myslet, že zelené brány znamenají hotový design.

**Co branou od 20. srpna NENÍ:** rozpočet vyvýšené plochy a počet
vyvýšených předmětů na obrazovku. Obojí bylo měřítko skeuomorfismu
a s ním končí.

Zrušil se tím `preview/vyvysene.js`, sdílený seznam sedmi selektorů
(`.obj`, `.instrument`, `.well`, `.pill`, `.flap`, `.groove`,
`.medallion`), ze kterého čtyři brány naráz počítaly podíl plochy proti
obdélníku `.stage` se stropem 18 procent. Nahradily ho dva soubory,
každý s jednou polovinou té práce:

- `preview/elevace.js` drží žebřík elevace, tedy otázku "kolik různých
  receptů stínu v appce doopravdy stojí" (rohatka: číslo smí klesat, ne
  růst), a k tomu seznam součástek a vlastností, na kterých `stul.js`
  měří shodu povrchu.
- `preview/shoda.js` drží shodu telefonu a stolu, tedy otázku, na kterou
  do 20. srpna neodpovídala žádná brána.

**Že rozpočet odchází, je úklid, ne ztráta měření, a je to spočítané.**
Na 390 na 844 hlásil `projdi.js` nejvýš Přihlášení 13,2 procenta, Radar
10,0 a Hledání 6,4, a jedenáct obrazovek mělo nulu. Ani jedna obrazovka
se stropu 18 nikdy nepřiblížila natolik, aby brána spadla, takže ta
brána za celý svůj život nechytila jediný nález. Naopak měření, které
chybělo, chytlo hned napoprvé: buňka mřížky o 53 procent větší na stole
a sloupec Runwaye o 136 procent širší.

Přiznaná ztráta je jiná a stojí za vyslovení: **s rozpočtem odchází
jediné číslo, které hlídalo, aby se obsah nerozpadl na krabičky.**
Nahrazuje ho pravidlo o druhu ploch a pořadí mezera, linka, plocha,
a pravidlo o druhu se hlídá hůř než podíl. Až se ukáže, že se karty
množí, správná odpověď je zavést rozpočet znovu, tentokrát nad
`.q-card`, ne se dohadovat o vkusu.
