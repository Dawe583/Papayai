# Backlog: co zbývá udělat

Zadání od Davida z 12. srpna, rozepsané na kusy, které se dají vzít
jeden po druhém. **Tenhle soubor je vstup pro dvanáctihodinovou smyčku**
(Routine `trig_01NSkGZbKmiPZn5aaSS9f6GU`, běží v 7:00 a v 19:00, Opus 5).

Priorita číslo jedna je Lovec, dokud nebude hotový. Teprve pak se bere
odsud, shora dolů.

## Pravidla, která platí u všeho

Žádné pomlčky, ani em dash ani en dash, nikde. Prázdná appka je hlavní
stav. Povinné brány: `build.py`, `check.js` (nula problémových),
`projdi.js` (nula k opravě, nula chyb, prázdná appka nula potíží),
`lovec/nasucho.js`, `tym/nasucho.js`. Vše rovnou na `main`.

## 1. Přejmenovat Etalon na QuantX. Hotovo

Jméno vybral David. Platí pro displej, dokumentaci i jméno v načítací
obrazovce.

**Stav: hotovo celé, 14. srpna.** Přejmenované je sestavení
(`preview/build.py`, konstanta `JMENO`), načítací obrazovka, `<title>`,
jméno na ploše telefonu, manifest PWA, první spuštění, řádek zálohy na
obrazovce Data, `preview/data.js`, docs a README. Dodělaná jsou i tři
místa, která zbývala: titulek při přepnutí obrazovky v `preview/app.js`,
jméno stahované zálohy a hláška po načtení cizího souboru
v `preview/moduly/50-system.js`. Všechna tři berou jméno
z `window.Etalon.jmeno`, které nastavuje `build.py` v hlavičce skriptů;
je to jediné místo, odkud se jméno pro člověka bere.
Identifikátory (`etalon-data`, `window.Etalon`, `jeEtalon()`, hlavičkové
komentáře) zůstaly schválně, viz `11-pojmenovani.md`.

**Past, na kterou se nesmí zapomenout:** klíč úložiště je `etalon-data`
(`var KLIC` v `preview/data.js`). Kdo ho přejmenuje bez migrace, osiří
všechna data, která lidem v prohlížeči leží, a pozná se to až u nich.
Buď klíč nechat a přejmenovat jen displej (stejná zásada jako
v `11-pojmenovani.md`: mění se, co je vidět, ne identifikátory), nebo
napsat migraci, která starý klíč přečte a přepíše. První je bezpečnější.

Přejmenovat je potřeba i `window.Etalon`, což je globální jmenná oblast
napříč všemi soubory. Buď to udělat celé naráz a změřit, nebo nechat
vnitřní jméno a měnit jen viditelné texty.

## 2. Nastavení má moc obrazovek. Otevřené, přestavba hotová jen zčásti

David: "aby appka nemela v settings 30 obrazovek, je to uplne zbytecne
moc". Settings před přestavbou nesly na desce dva oddíly, k tomu čtyři
šuplíky (v jednom z nich 18 páček modulů a pole Limit DPH a Týdenní
strop), a jsou jediná obrazovka appky s přiznanou výjimkou na rolování.

**Stav: přestavba ze 14. srpna je nasazená, ale položku nezavírá.**
Vůči původní stížnosti je změřený výsledek slabý (viz poctivá míra níž),
takže položka zůstává otevřená, dokud se Settings měřitelně nezkrátí
nebo se se stížností nevyrovná David sám. Co přestavba udělala: deska
má jediný oddíl Peníze a odtok a hodnoty pro runway zůstaly na desce
podle pravidla 4 v `50-system.js`. Podskupinu daně uvádí rytý
mikropopisek Daň; přestavba ho původně smazala, ale revize ho vrátila,
protože hranice podskupiny s pouhou mezerou s2 nedržela (s2 je podle
stupnice krok mezi řádky JEDNÉ skupiny a od rytmu řádků seznamu byla
k nerozeznání) a hierarchii má nést typografie.
Pole Limit DPH a Týdenní strop zůstala v zásuvce Sazby: limit se musí
podle návodu jednou za rok srovnat se zákonem a migrace to za člověka
udělat neumí, takže na to člověk musí mít nástroj po ruce, ne chirurgii
JSONu přes export v Data. Strop nově bere i nulu, která znamená, že se
přetažený týden nehlídá; osivo `tydenniStrop` je srovnané na 40 a migrace
5 opraví starou nedotčenou nulu (přes staré UI se zapsat nedala) uloženou
v prohlížečích. Osmnáct páček modulů ze Settings zmizelo, moduly přepíná
jedině nabídka podržením značky (420 ms, `prepniModul`, pojistka
posledního zapnutého modulu žije tam). Šuplík Moduly a lišta se zúžil na
Lištu se čtyřmi sloty a šuplíky jdou v pořadí podle četnosti nastavování:
Sazby a ceník, Lidé, Přístroj, Lišta.

**Poctivá míra zkrácení, a proč položka zůstává otevřená.** Přetečení
se zavřenými šuplíky bylo před přestavbou změřených 266 bodů a po ní
240, tedy úspora ~10 %: zkrátil se hlavně obsah otevřených šuplíků,
který se do zavřené výšky nepočítá. Obrazovka se roluje dál, výjimka
v `check.js` trvá s pravdivým textem a srovnávací číslo v návodu zůstává
4. Počet šuplíků se nezměnil (4 → 4, jen přeskládané a přejmenované).
Zbytek je přesun, ne smazání: 18 páček se přestěhovalo do nabídky za
gesto podržení, které si vyžádalo ~120 nových řádků v `50-system.js`
(klávesová emulace podržení, obnova fokusu po překreslení, skryté
tlačítko pro čtečky), nový perzistentní stav `naselUpravy`, migraci dat
č. 5 a nový CSS aparát v `02-nabidka.html`; celý diff přestavby je
+831/−358 řádků. Systém jako celek je tedy měřitelně SLOŽITĚJŠÍ, ne
jednodušší, a tvrdit opak by bylo klamání sebe sama. Věta "Dají se
přeobsadit v nastavení" v `docs/02-moduly.md` platí dál; kdyby se sloty
někdy stěhovaly, musí se přepsat i ona.

**Objevitelnost a dostupnost přepínání modulů.** Přepínání je za
podržením značky v nabídce. Prvním lékem je řádek nápovědy v nabídce
(`napoveda` v `50-system.js`): svítí na rozcestníku, kde říká, že
podržení značky moduly zapíná a vypíná, a zhasne až po prvním
skutečném přepnutí modulu (`naselUpravy`, zapisuje `prepniModul`),
aby na desce nesvítil tutoriál navěky; samotný vstup do úpravy
nestačí, protože se dá vyvolat i omylem (dlouhý dotyk při rolování
mřížky) a věta by zhasla dřív, než co řekla. V úpravě nápověda říká,
že ťuknutí přepíná. Druhá stopa je věta v šuplíku Lišta v Settings.
Podržení má klávesovou obdobu, držený Enter nebo mezerník na značce,
a pro čtečky a spínačové ovládání, které žádné podržení nesvedou,
je na rozcestníku vizuálně schované tlačítko Upravit nabídku, tedy
cesta čistým klikem; při zaostření z klávesnice se odkrývá jako
skip-link, aby indikátor fokusu nemizel z displeje (WCAG 2.4.7).
Záložním hotovým plánem zůstává mřížka rytých značek přes
`znackaModulu(m, true)` v Settings, se změřenými omezeními: dva sloupce
pod 360 body a písmeno stavu O/I na značce kvůli kontrastu. Nasadí se,
jakmile se objevitelnost prokazatelně nepovede: měřitelný signál je,
že se někdo zeptá, jak zapnout vypnutý modul, nebo že vypnutý modul
zůstane vypnutý, ačkoli ho člověk chtěl zpátky. Návrat 18 páček
není cesta v žádném případě.

## 3. PC verze: celá obrazovka a pryč s medailonem

David: appka má být na PC vidět přes celou obrazovku a **medailon
uprostřed tam nemá být, je zbytečný**.

Dnes je nad 900 body přístroj na desce s maximální šířkou 620 bodů
a lištou svisle po straně, medailon v ní zůstal. Na myši je ale medailon
zbytečný: nabídka i úkony se dají dát do svislé lišty rovnou, protože na
desce je místo.

Pozor: medailon je jediná cesta na `nabidka` a na `ukony`. Než zmizí,
musí obojí vést odjinud, jinak se dvě obrazovky stanou nedosažitelnými.
Změřit tabulátorem, ne odhadnout.

## 4. Zvláštní sekce na GitHub. Hotovo

Vlastní obrazovka, ne jen pruh pod rozdělovníkem. Má ukázat, co sběr
posbírá: kolik commitů, PR, revizí a issues kdo má, kolik toho přidal
a ubral, jak to jde v čase po týdnech a na kterých repozitářích.

**Stav: hotovo, 14. srpna.** Nová obrazovka `github` (fragment
`preview/screens/32-github.html`, modul `preview/moduly/72-github.js`),
celá rytina nad `window.Etalon.zvenku.tym()`: hlava s oknem souboru,
hero s commity za okno (jedině součet kořenových `tydny[].commitu`),
čtyři tichá čísla z `repa[]` s rytou větou o původu, týdenní sloupce
za tým s přepínačem Commity/Řádky (materiály z Runway, různé stupnice
se nikdy nekreslí do jednoho grafu), matice pruhů po lidech nad
společnou stupnicí, řádky po repozitářích se třemi významy nuly
(bezStatistiky říká větu místo nul, chybi má čárkovaný rám), dvě
fronty za ťuknutím (sloučené PR první, nadpisy skládané z čísla)
a pata s původem dat. Prázdný stav je hlavní stav. Vstup je dvojí:
položka GitHub v hlavní nabídce (`D.MODULY` v `preview/data.js`
a opis v `02-nabidka.html`, značka commitu z 30-report.html) a pruh
Společné na Boardu (`data-go="github"`). Obrazovka se roluje, výjimka
s důvodem je v `check.js`: matice lidí a repozitářů se na jednu desku
poctivě nevejde, hlava s oknem souboru zůstává nahoře.

**Navazující připravená položka:** akordeonový detail člověka na
obrazovce GitHub, tedy jeho `repa[]` a objem (přidáno, ubráno,
`souboru` s větou, že to není počet různých souborů). Čtečka ta data
už čte, kreslit se zatím nekreslí; přidat až po ověření, že se
galerijní ukázka dál vejde.

## 5. Přihlášení do GitHubu z appky a import všech repozitářů

David chce tlačítko, kde se každý přihlásí, a aby se natáhla data ze
všech repozitářů.

**Tohle je architektonická změna a musí se rozhodnout vědomě.** Dnes
platí, že appka nikdy nic neodesílá a nedrží žádný token. Přihlášení
znamená opak: token na zařízení a dotazy na GitHub API přímo z prohlížeče.

Cesty, které existují bez serveru:
1. **Osobní token vložený do Settings.** Funguje hned, GitHub API pouští
   dotazy z prohlížeče. Token leží v úložišti zařízení, takže se musí
   napsat, co to znamená, a musí jít jedním ťuknutím smazat.
2. **Zůstat u sběru v Actions** a přihlášení vůbec nedělat. Uvidí se jen
   repozitáře, na které dosáhne token v Actions.
GitHub OAuth device flow se z čistého prohlížeče nedá dokončit, jeho
tokenový koncový bod nepouští dotazy z jiného původu.

Doporučení: udělat 1, ale s tokenem jen pro čtení, s viditelným seznamem
toho, co se stahuje, a s tlačítkem Odhlásit, které token opravdu smaže.

## 6. Reporty do PDF

Dnes je výstup text do schránky. PDF se v prohlížeči bez knihovny dá
udělat jedině přes tisk do PDF, tedy vlastním stylem pro `@media print`
a `window.print()`. To je poctivé řešení: žádná knihovna, funguje offline
a vypadá to jako dokument, ne jako snímek obrazovky.

Text do schránky musí zůstat. PDF je pro klienta, text je pro rychlou
zprávu.

## 7. Design a pohyb: víc než text

David: "aby to nebyl vsude jen text" a chce appku, která působí prémiově
a profesionálně a je snadná na ovládání.

Konkrétně, ať to není mlha:
- čísla, která nesou vývoj, mají mít průběh, ne jen hodnotu (týdenní
  sloupce u reportů, commity v čase, runway v čase)
- prázdné stavy mají mít kresbu, ne jen dvě věty
- rozdělovník a report snesou víc přístroje a míň tabulky
- animace i na obrazovky, které je dostaly naposled

**Nové zadání od Davida ze 14. srpna v noci, rozšiřuje tuhle položku:**
- víc ikonek napříč appkou
- hezčí a futurističtější písmo; musí být přibalené v repozitáři,
  appka běží offline a pro font nesmí sahat na síť
- lépe rozložit některé sekce aplikace
- animace a efekty všude, na PC i na mobilu, bez omezení a výjimek.
  David tím vědomě ruší dosavadní vypínání pohybu přes snížení pohybu
  v systému a přes plochý režim; doktrína v `03-design.md` a README se
  při té práci srovná se skutečností
- na PC plynulé rolování knihovnou Lenis; licence MIT dovoluje přibalit
  ji do repozitáře jako zdroj, žádné CDN a žádná závislost na síti

**Stav ze 14. srpna odpoledne, šestihodinová smyčka na prvním účtu:**
- HOTOVO písmo: Space Grotesk, jednomyslná volba poroty tří pohledů
  (rytá doktrína, futuristický charakter, tabulkové číslice). Subset
  s češtinou leží v `preview/pismo/` (WOFF2, 33 kB) i s licencí OFL
  a receptem, do sestavení jde jako base64 v `etalon.css`. Kandidáti
  Exo 2 a Chakra Petch prohráli, Orbitron byl vyřazený bez hlasování,
  chybí mu ěčřůďťň
- HOTOVO Lenis: zapojený do sestavení appky, zapíná se jen nad 900
  body, respektuje přepínání obrazovek, viz `preview/lenis/README.md`
- HOTOVO animace bez výjimek: vypínání přes snížení pohybu a plochý
  režim je pryč, nájezdy dostaly i obrazovky, které je neměly,
  `03-design.md` a README mluví pravdu a nesou Davidovo rozhodnutí
- HOTOVO první dávka rytých ikonek (šuplíky Settings, odkazy Data
  a rejstřík, prázdné stavy se značkou modulu)
- ZBÝVÁ z téhle položky: průběhy čísel (týdenní sloupce, commity
  v čase, runway v čase), lépe rozložit některé sekce (Davidovo
  zadání, zatím nekonkretizované, chce to návrh s porotou),
  rozdělovník a report víc přístroje a míň tabulky, další dávky
  ikonek

**Nové zadání od Davida ze 14. srpna večer, rozšiřuje tuhle položku:**
- vylepšit design celé aplikace
- viditelný přepínač světlého a tmavého vzhledu (skiny Den a Noc už
  existují, ale přepínají se jen v Settings; David chce přepínač po
  ruce, k tomu se nabízí výchozí vzhled podle systému s ručním
  přebitím)
- využít komponenty z uiverse.io: knihovna je MIT (ověřeno v LICENCE
  jejich repozitáře uiverse-io/galaxy, kopie leží v
  /workspace/uiverse-io/galaxy: 260 přepínačů, tlačítka, karty,
  loadery, checkboxy, tooltips), komponenty se ale nepřebírají
  doslova, adaptují se do rytého černobílého jazyka přístroje,
  u převzatých kusů se do komentáře zapíše autor a zdroj

Z původní doktríny `03-design.md` dál platí: hmota, dojezdy, nic přes
0,45 s, nejvýš jeden vystouplý předmět a rozpočet vystouplých ploch do
18 procent.

## 8. Hluk v historii od sběru

`tym.yml` běží po každém push do `main`, takže po každé změně přibude
commit "Tým: činnost". Za jeden den jich bylo 13. Návrh: nechat jen
hodinový rozvrh a spouštění po push zrušit, protože otázka, na čem se
dělá, se za hodinu nezmění. Čeká na Davidovo slovo.

## 9. Fiktivní data v galerii

David zadal smazat všechna fiktivní data. V appce žádná nejsou od
commitu `a1eb281`, zbývají jen v galerii `/nahled/` a ve zkouškách, kde
drží měření rozpočtů 29 obrazovek a 18 úkonů průchodu. Smazat je znamená
přijít o ně. Čeká na Davidovo rozhodnutí, ptát se až nad hotovou appkou.

## 10. Stropy ve čtenáři tym.json přestaly sedět se schématem. Hotovo

Sběr nově vrací víc druhů čísel a každé má ve schématu vlastní strop,
ale `preview/app.js` je pouštěl jedním společným `TYM_CISLO` (99999).
Dvě chyby naráz: `pridano` smí být až 9999999, takže ho společný strop
usekl, a `dnu` smí být nejvýš 182, takže ho naopak pustil příliš vysoko.
Stropy patří po polích. Celá tabulka je v `tym/README.md`.

**Stav: hotovo, 14. srpna.** Čtečka má stropy po polích zrcadlící
`tym/schema.json`: `TYM_POCET` 99999, `TYM_RADKY` 9999999,
`TYM_LIDI_MAX` 999, `TYM_REPA` 8, `TYM_TYDNU` 26; `tymCislo()` dostává
strop parametrem, období jdou přes `tymDnu()` (mimo rozsah nula, tedy
"neví se": okno 1 až 182, `dnuPrace` nejvýš okno, `tydny[].dnu` 0 až 7)
a `repa[].stav` čte nová myčka `tymStav` (řádek s jiným stavem se celý
zahodí). Vědomá změna chování: `TYM_DNU` spadl z 365 na 182, takže
pokažený soubor se `dnu` 183 a víc nově dává 0 = "období se neví",
dřív se kreslil. `tymZpracuj` zároveň čte celý nový tvar souboru
(`od`, `repa`, `tydny`, `sloucene`, objem a počty u lidí i u PR),
`tymKopie` je hluboká a prázdný objekt se všemi klíči je na třech
místech naráz (`app.js`, `75-report.js`, `78-ukony.js`).

## 11. Report má ukázat, co sběr nově umí. Hotovo

Nový tvar `tym.json` je popsaný klíč po klíči v `tym/README.md`. Report
z něj dnes čte jen commity a otevřené pull requesty. Nově je k dispozici
objem (přidané a ubrané řádky, soubory, aktivní dny), rozpad po týdnech,
rozpad po repozitářích, sloučené a zavřené pull requesty, revize
a zavřené issues.

Čtyři věci, které Report nesmí splést, jsou vypsané v `tym/README.md`.
Nejdůležitější: řádky u člověka jsou jen z výchozí větve, kdežto řádky
u pull requestu jsou i z větve. Stejné jméno, dva rozsahy. A nula má tři
významy: nedělo se nic, statistika se teprve počítá, nebo se na
repozitář nedosáhlo. Tvářit se, že jsou to tytéž nuly, je lež o cizí práci.

**Stav: hotovo, 14. srpna.** Report kreslí pod dvojicí týdny okna
souboru: sloupce jsou commity za celé okno (kořenové `tydny` pro
Všechny, `lide[].tydny` vybraného člověka pro Já) a plnou tuš mají jen
týdny protnuté obdobím reportu, takže rozdíl dvou období je viditelná
mechanika přístroje; když se období s oknem nepotkává, řekne to rytá
věta. Sub pod commity nese okno a objem (řádky jen z výchozí větve, při
bezStatistiky větu místo čísel) a `oknoCommitu()` bere přednostně
kořenové `od`. Text do schránky má nový oddíl SLOUČENÉ PULL REQUESTY
protnutý dnem sloučení s obdobím reportu (hotová práce první, stojí
před zmínkou otevřených PR), na řádcích lidí revize a zavřené issues,
pododdíl Objem s povinnou větou o výchozí větvi, věty jmenující
repozitáře ve stavech bezStatistiky a chybi a okno souboru u snímku.
