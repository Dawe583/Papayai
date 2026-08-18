# Backlog: co zbývá udělat

## Kde přestavba stojí. Platí od 16. srpna

Smyčky zase běží. Tenhle oddíl je pro ně a je závazný: říká, co je
hotové, v jakém pořadí se smí brát zbytek, a co čeká na Davida.
**Pořadí není doporučení.** Schéma databáze postavené nad tabulkami,
které mají za týden zaniknout, je práce na vyhození, a stejně tak
design obrazovky, která se má sloučit.

### Davidovo zadání ze 16. srpna, celé

- pryč všechna vymyšlená data, žádné faktury zatím nemají
- pryč všichni klienti kromě jednoho, Sebastian Fencl
- pryč evidence hodin a fakturace podle hodin, celá
- z 32 obrazovek udělat nejvýš 15
- kompletní přihlašování, aby se přihlásil každý z týmu
- data ukládat do Supabase, ne do repozitáře
- vylepšit design všech obrazovek i na mobilu, cílem je iPhone Air
  (402 na 874), nikde zbytečné rozestupy a prázdná místa,
  skeuomorfismus zachovat
- hodně vylepšit všechny grafy
- umět fakturovat a zakládat zakázky na tvorbu aplikací

### Rozhodnutí, která David potvrdil. Nediskutují se znovu.

1. **Supabase je zdroj pravdy, IndexedDB zůstává jako plnohodnotná
   místní kopie**, takže appka jede dál i bez signálu. Varianta
   "jen Supabase" byla zvážená a je neproveditelná: datová vrstva je
   celá synchronní, 115 vyvážených jmen, 391 volání a 99 přímých
   sáhnutí na `db`.
2. **Fakturace jako funkce zůstává**, jen se odřízne od hodin a
   vyprázdní se vymyšlená data.
3. **Obrazovky se slučují na 11** podle mapy v položce 12 níž.

### Co je hotové a nemá se dělat znovu

- **Kolize jmen slotů** (`5ea563f`). Runway a Scenarios měly prázdný
  stav bez tlačítka, protože `psane_sloty()` počítá množinu ze všech
  modulů naráz. Slot na obrazovce Připojení se jmenuje `pozdrav`.
- **Hodinový sběr přestal commitovat** (`626979d`). Rozvrh v `tym.yml`
  je vypnutý, ruční spuštění zůstalo. Tvořil 69 ze 100 posledních
  commitů. **Rozdělovník a společná část Reportu tím zamrzly** na
  posledním snímku, dokud nebude okruh 1 databáze.
- **Základ grafů** (`73f8940`). Nový modul `preview/moduly/05-graf.js`
  s `window.Etalon.graf`, komponenta `.bars` v `etalon.css` umí `--pas`,
  `--zaklad`, stopu prázdné pozice a useknutou hlavu. Sloupec je plná
  tuš, ne vystouplý předmět. Runway na tom stojí jako první.
- **Tvorba aplikací v ceníku**, migrace 7, `VERZE` je 7.
- **Mazání zakázky nechávalo faktury ležet**, opraveno v `10-cas.js`.

### Pořadí zbývající práce. NEPŘESKAKOVAT.

**1. Okruh 0. HOTOVO.** Blikání v `tym/sber.js` opraveno: repozitář,
kterému se statistika řádků nedopočítala (GitHub na ni odpoví 202 a počítá
si ji až na první zeptání), si nechá poslední známá čísla z `tym.json`
místo nuly. Stav `bezStatistiky` u něj zůstává, takže se nic nepředstírá,
appka podle něj řádky stejně zamlčí (`preview/moduly/72-github.js:590`).
Pojistka proti prázdným commitům v `tym/zapis.js:71` tím přestala být
obcházená: obsah se přestal střídat.

Pozor na dvě věci. Za prvé, `tym.json` je dnes zamrzlý na nulách, takže se
poslední známá čísla naplní až prvním během, kterému statistika dojde.
Za druhé, čtení minulého souboru je schválně tolerantní: chybějící nebo
rozbitý cíl je totéž jako prázdno, protože spadnout kvůli doplňku by
znamenalo zahodit celý sběr.

**2. Úklid Davidových dat. HOTOVO.** Mazání karty klienta `bb09b82`,
migrace 8 `5c8bdbf`, `VERZE` je 8. Změřeno na podstrčené databázi z doby
před `a1eb281`, přes skutečnou cestu: smazáno 13 záznamů v devíti polích,
ceník i checklisty nedotčené, záloha v localStorage pod klíčem
`etalon-osivo-zaloha`, druhý průchod nemění nic.

Podklad, na kterém to stálo, a hlavně obě pasti si nechávám níž, protože
seznam id v původním znění neseděl a jedna past brala ceník.

Vymyšlená data NEJSOU v repozitáři, ten je
čistý. Leží v jeho prohlížeči, protože osivo se nasadí jedině do
prázdného úložiště a migrace záznamy nikdy nemažou.

Mazání klienta je HOTOVO (`bb09b82`), zbývá migrace. Seznam id, který
tady stál dřív, byl nepřesný a migrace postavená na něm by buď minula
polovinu vymyšlených dat, nebo smazala data živá. Následující seznam je
ověřený proti skutečnému osivu z doby před `a1eb281`, tedy před
commitem, který demo data z osiva vyhodil:

| pole | vymyšlená id |
| --- | --- |
| klienti | k1 az k5 |
| zakazky | z019 z020 z023 z024 z025 z026 |
| platby | p1 az p4 |
| nabidky | n1 az n4 |
| zapisy | w1 az w4 |
| sliby | s1 az s4 |
| rozhodnuti | r1 az r3 |
| naklady | x1 az x5 |
| zaznamy | c1, c2, ... generované v cyklu, viz past níž |

DVĚ PASTI, obě by sáhly na živá data.

Za prvé, `checklisty` (web, agent, audit) a `cenik` (c1 az c7) vyrábí
i DNEŠNÍ osivo. Ta se nemažou, jsou to živá data. Ceník navíc nese
položku Tvorba aplikací pod id `c7`, kterou si David výslovně přál.

Za druhé, a je to ta horší: vymyšlené záznamy hodin dostávaly v osivu
id `'c' + (++poradi)`, tedy `c1`, `c2`, `c3`. Je to TÁŽ podoba id, jakou
má ceník, jen v jiném poli. Migrace, která by mazala podle id bez ohledu
na pole, smaže Davidovi ceník. V poli `zaznamy` se proto smí mazat jen
podle tvaru `/^c\d{1,3}$/`, a jedině tam.

Proč je mazání podle přesného id bezpečné: nová id vznikají jako
`prefix + Date.now().toString(36) + tři číslice` (`data.js:3377`), tedy
třeba `kmf3x9k2h451`. Base36 z dnešního času vždycky obsahuje písmena,
takže skutečný záznam nemůže mít id `k1` ani `z019` ani `c2`.

Pořád platí: **zálohu předem**. Migrace je jediné místo v appce, které
umí sníst uživateli data, a exportu se odsud vynutit nedá.

**3. Škrt hodin.** Dvě obrazovky zanikají celé (Timesheet, Týdenní
pohled), sedm se oseká, dokumenty se přepíšou.
`docs/08-cim-nahradit-cas.md` se musí přepsat, ne nechat lhát.

**PAST BYLA POPSANÁ ŠPATNĚ, a to v obou směrech.** Původně tu stálo, že
`odtok()` volá `penize()`, které sčítá `rozpracovano()`, které čte
hodiny, a že naivní smazání to shodí. Průzkum to rozkreslil celé a je to
jinak.

*Mělčí, než jak to znělo.* `odtok()` z `penize()` čte jedinou hodnotu,
`zaplaceno` (`data.js:1456`), a ta se skládá výhradně z `db.platby`.
Číslo, které z hodin přiteče, tedy `nefakturovano`, se v `odtok()`
zahodí. **Runway se po škrtu hodin nezmění ani o korunu.**

*Horší, než jak to znělo.* Větev s `penize()` se v `odtok()` spustí jen
tehdy, když `danovyRezim !== 'pausalni'`. Výchozí hodnota je
`'pausalni'` (`data.js:176`), takže na většině přístrojů se `penize()`
z `odtok()` dnes nezavolá vůbec. Kdo `rozpracovano()` smaže a vyzkouší
to na výchozím nastavení, nezjistí nic. Rozbije se to až člověku se
zálohovým daňovým režimem, a naráz na Runway, na Panelu i v Settings.

**Prázdné pole hodin nic neshodí, chybějící pole ano.** S
`db.zaznamy = []` vrací všechno nulu a appka jede. Když ale pole zmizí
úplně a funkce zůstanou, spadne `data.js:1019`, `1077`, `2013`, `2280`,
`2391`, `2431`, `2475`, `2586` a `3315` na `undefined.reduce`. Škrt se
proto dělá odshora dolů (obrazovky, moduly, pak datová vrstva), ne
naopak.

**Pravidla Auditu.** Ze čtrnácti umřou úplně R1, R2, R3, R8, R9, R10
a polovina R11, R5 přijde o hodinovou větev. Přežijí R4, R6, R7, R12,
R13, R14. Klesne tím `souhrnNalezu()` (`data.js:2741`) a s ním rytý
řádek Revize na Runway.

**Mrtvé věci, které odejdou s hodinami zadarmo:** `trvani()`
(`data.js:942`) nikdo nevolá, `sedmDni()` (`data.js:1203`) se volá jen
uvnitř `data.js`, `zacatek` u záznamu (`data.js:3466`) je zbytek stopek
a čte ho jediné místo, `preview/moduly/10-cas.js:1171`.

**Co NENÍ hodina, i když tak vypadá,** a nesmí se škrtnout: sazba
v ceníku, paušál, `z.odhad`, a `z.cenaTyp === 'hodinová'`. To poslední
je typ ceny, jehož jediný zdroj čísla jsou hodiny, takže se musí
rozhodnout, čím se nahradí, ne jestli zmizí. Dnes na něm stojí
`kFakturaci()` (`data.js:1086`) a bez náhrady by hodinová zakázka
přestala jít vyfakturovat úplně (`fakturuj()` vrátí `null`,
`data.js:3607`).

**4. Sloučení obrazovek na 11**, viz mapa v položce 12.

**5. Design a mobil.** Až po sloučení. Designovat obrazovku, která má
zaniknout, je práce na vyhození.

**6. Okruh 1 databáze, data týmu.** Nejlevnější vítězství. Appka
`tym.json` a `nalezy.json` jen čte, nikdy do nich nezapisuje, takže
žádný konflikt a žádná migrace uživatelských dat. Dvě tabulky, čtení
jen pro přihlášené, Action píše vlastním klíčem. Tím se sběr vrátí
k životu bez commitů.

**7. Přihlášení. HOTOVO** (`4855586` a `fb96098`). E-mail a heslo přes
Supabase Auth. Proti magic linku i GitHub OAuth mluví totéž: appka je
nainstalovaná PWA a přesměrování skončí v systémovém prohlížeči mimo ni.
Účet `david@dsak.tech` existuje, id `008cf553-2b95-4299-a9b0-a9a9f2dd4171`.

Čtyři kusy: `preview/screens/34-prihlaseni.html`, `preview/ucet.js`
(síť a trezor, sourozenec `gh.js`), `preview/moduly/74-ucet.js`
a cesta z Nastavení vedle Připojení.

**Brána zatím není povinná, a je to rozhodnutí, ne nedodělek.**
Přihlášení dnes nic neodemyká, protože synchronizace dat je položka 8
a neexistuje: appka po přihlášení ukazuje přesně totéž co před ním.
Zamknout přístroj by znamenalo vzít člověku vlastní data výměnou za nic,
a appka je navíc offline first. V `app.js` je na to jediný přepínač
`BRANA`. Přehodí se na `true` teprve tehdy, až data v databázi
doopravdy poběží; první pohled, odhlášení a šipka zpátky jsou tři
místa a žádné jiné o bráně neví.

Změřeno: třináct cest chyby proti skutečným tvarům odpovědí Supabase
a sedm stavů relace. Podstatné je, že nedosažitelná síť není důkaz
o ničem: kdo jednou přihlášený byl, zůstane přihlášený i bez signálu,
a ven ho pustí jedině to, že server obnovovací token výslovně odmítne.

**Čeká na Davida:** potvrzovací mail. `mailer_autoconfirm` je vypnuté,
takže do té doby vrací server `email_not_confirmed` a přihlásit se
nepůjde. Obrazovka to řekne česky, ale dovnitř nepustí.

**8. Okruh 2 databáze, sdílená provozní data.** Až po bodech 2 az 4,
schéma se staví nad tvarem, který zůstane. Pět podmínek: migrace doplní
každému řádku čas změny a příznak smazání; čísla faktur přejdou na
sekvenci v databázi (dnes se počítají jako maximum plus jedna
v prohlížeči, takže dva lidé vyrobí totéž číslo); doplnit vlastníka do
tabulek, které ho nemají (dnes ho nese pět z jedenácti); první běh je
jednosměrný push s ručním potvrzením.

**9. Okruh 3 databáze, rozdělit nastavení** na firemní (sdílené) a
přístrojové (jen v telefonu). Zabrání to tomu, že si Max přepnutím
vzhledu přepíše Davidovi lištu.

### Co čeká na Davida, agent to neudělá

- **`HLIDAC_TOKEN`.** Bez něj Lovec nemá odkud vzít zakázky. Agent to
  nesmí obcházet ani hádat.
- **Potvrzovací mail** na `david@dsak.tech` a změna hesla.
- **Vypnout veřejnou registraci** v Supabase. Dnes si účet může založit
  kdokoli, kdo najde veřejný klíč v appce, a ten je v commitnutém
  `index.html` z principu.
- **Dashboard Vercelu.** Sběr commity nasazení neblokovaly, měřením se
  v repozitáři žádná brzda nenašla. Zbývají dvě příčiny, které
  z repozitáře ověřit nejde: pozastavený účet Hobby kvůli komerčnímu
  použití (`docs/09-agent.md:330`), nebo push změn v `preview/` bez
  spuštění sestavení.

### Poctivá poznámka, která se nesmí smazat

Sloučení obrazovek **není úspora kódu**. Sedm az čtrnáct obrazovek
přestane být obrazovkou, ale nezmizí ani o řádek kódu, jen se mění
velikost okna, kterým se na ně člověk dívá. Skutečně zaniká obsah jen
u Timesheetu (130 řádků), Týdenního pohledu, Rejstříku a Prvního
spuštění, a to hlavně díky škrtu hodin. Kdo bude počítat úspory,
ať počítá tyhle.

## Původní zadání, po přestavbě se k němu vrátí

Zadání od Davida z 12. srpna, rozepsané na kusy, které se dají vzít
jeden po druhém, a průběžně doplňované o novější zadání.

**Tenhle soubor je vstup pro dvě smyčky, které jedou proti sobě
proložené a domlouvají se jedině přes tenhle repozitář:**

| Smyčka | Kdy běží (náš čas) | Model |
| --- | --- | --- |
| první účet, `trig_018zC64icggbQ3bKMerbGBE6` | 6:17, 12:17, 18:17, 0:17 | Opus 5 |
| druhý účet | 2:38, 8:38, 14:38, 20:38 | Opus 5 |

Obě startují v čerstvé session bez paměti předchozích běhů, takže
**stav se zapisuje sem**: rozpracovanou položku označ, hotovou uzavři
poznámkou Stav a jednou větou co se udělalo. Zapsat hotovou práci je
součást práce: bez toho druhá smyčka spálí běh na něčem, co už stojí,
nebo si obě sáhnou na tytéž soubory.

Priorita číslo jedna je Lovec, dokud nebude hotový. Teprve pak se bere
odsud, shora dolů, s přeskočením položek označených Stav: hotovo
a položek, které čekají na Davidovo rozhodnutí.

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

## 3. PC verze: celá obrazovka a pryč s medailonem. Hotovo

David: appka má být na PC vidět přes celou obrazovku a **medailon
uprostřed tam nemá být, je zbytečný**.

**Stav: hotovo, 13. srpna, commit `fb4610f` "PC verze od základu: přes
celou obrazovku a bez medailonu".** Nad 900 body je svislá lišta vlevo
se všemi moduly i s rytými značkami, obsah přes celou obrazovku
a medailon je pryč. Past, která tu byla popsaná, je vyřešená: nabídka
a úkony vedou ze samostatných řádků v patě lišty (`bokPata` v
`preview/app.js`), takže se ani jedna obrazovka nestala nedosažitelnou.

**Tenhle odstavec ležel v backlogu jako otevřený ještě 15. srpna,
i když byl hotový od 13.** Zapsat hotovou práci je součást práce:
smyčka bere položky odshora a na tuhle by spálila celý běh, než by
zjistila, že není co dělat.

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

## 5. Přihlášení do GitHubu z appky a import všech repozitářů. Hotovo

David chce tlačítko, kde se každý přihlásí, a aby se natáhla data ze
všech repozitářů.

**Byla to architektonická změna a je udělaná vědomě.** Do 14. srpna
platilo, že appka nikdy nic neodesílá a nedrží žádný token. Od 15. srpna
to platí jen do chvíle, než se člověk sám připojí. Rozhodnutí je
Davidovo, vyžádal si ho dvakrát, a je zapsané v hlavičce
`preview/gh.js`, v `docs/15-rozdelovnik-reporty-github.md` a v README.

Zvolila se cesta 1 z původního rozboru, tedy osobní token na zařízení.
Cesta 2 (zůstat jen u Actions) neodpovídala na zadání a OAuth device
flow se z čistého prohlížeče dokončit nedá, jeho tokenový koncový bod
nepouští dotazy z jiného původu.

**Stav: hotovo, 15. srpna.** Nová obrazovka Připojení
(`preview/screens/33-pripojeni.html`, modul `73-pripojeni.js`), klient
a trezor v `preview/gh.js`, vstup z obrazovky GitHub i ze Settings.
Přihlašuje se **člověk, ne přístroj**: trezor drží token pod id člověka
z `nastaveni.lide`, takže se přístroj dá podat dál a dva lidé si token
nepřepíšou. Seznam lidí i s tím, kdo už se připojil, je na obrazovce
vidět, protože zadání znělo "pro každého z nás".

**Čtyři věci, které se u toho nesmí rozbít, a hlídá je průchod:**

1. **Token nepatří do zálohy.** Trezor má vlastní klíč v localStorage
   (`etalon-gh`), do `db` se nikdy nesahá, takže ho export nemá jak
   vidět. Průchod to zkouší z obou stran: že token v záloze není a že
   ho podvržená záloha nedokáže do trezoru podstrčit.
2. **Odhlášení maže doopravdy.** Token i stažený snímek, a když
   v trezoru nikdo nezbyde, i celý klíč. Nechat po odhlášení ležet čísla
   z cizího účtu by znamenalo, že odhlášení nic neudělalo.
3. **Token se nikdy nevypisuje zpátky**, ani zkrácený, ani do popisku.
   Pole je password a po uložení se maže.
4. **Doporučuje se jemný token jen ke čtení.** Klasický token se scope
   `repo` umí i zapisovat. Appka to nemá jak vynutit, umí to jen napsat,
   a sama neposílá jiný dotaz než GET a POST na `/graphql`.

**Co se stahuje:** kalendář příspěvků za rok po dnech, seznam všech
repozitářů, na které token dosáhne (až 300), a statistika u těch, na
kterých se v roce pracovalo (až 30). Jeden import je do čtyřiceti
dotazů, strop je 5000 za hodinu.

**Dvě cesty k denním číslům a proč se musí rozlišit.** Kalendář
příspěvků umí jedině GraphQL a je to přesně to číslo, co ukazuje profil,
tedy commity, issues, pull requesty i revize včetně soukromých
repozitářů. Když na GraphQL token nedosáhne, mřížka se složí z výpisu
commitů po repozitářích. To **není totéž číslo** a obrazovka to musí
říct: zdroj se ukládá do dat a věta pod mřížkou ho vždycky jmenuje.
Tvářit se, že spočítané commity jsou příspěvky z profilu, je táž lež
jako splést tři významy nuly.

## 5b. Mřížka příspěvků a Můj rok na obrazovce GitHub. Hotovo

Davidovo zadání z 15. srpna: "ten github chci udelat lepe tu celou
sekci, aby tam byl graf a dalsi dulezite veci", s obrázkem mřížky
příspěvků z profilu GitHubu.

**Stav: hotovo, 15. srpna.** Obrazovka GitHub má nahoře nový blok Můj
rok nad `db.github`: hero s počtem příspěvků za rok, mřížka 53 na 7
(sloupec je týden, řádek den, neděle nahoře, stejně jako `tym.json`),
legenda, věta o zdroji, tři odvozená čísla (nejdelší série, aktivní dny,
nejsilnější den), rozpad po jazycích a po vlastních repozitářích se
třemi významy nuly. Pod tím zůstává beze změny tým ze souboru v Actions.

Mřížka je rytina, ne barva: prázdný den je obrys vlasovou linkou, čtyři
stupně nad ním jsou táž tuš v houstnoucí sytosti. Zelená z GitHubu by
z černobílého přístroje udělala web a sytost nese hodnotu stejně dobře.
Kreslí se v soustavě viewBoxu, takže se zmenší na každý displej: při
šířce 346 bodů vyjde buňka na 4,9 bodu.

Hierarchii drží jedno pravidlo: **hlavní číslo smí být na desce jedno.**
Jakmile je Můj rok vidět, hero týmu se zmenší na `.hero.sm`. Dvě stejně
velká čísla vedle sebe se hádají o to, které je hlavní, a obě prohrají.

Odvozená čísla se **neukládají** a počítají se z pole `pocty` při
každém kreslení. Dvě uložená čísla o téže věci si dřív nebo později
začnou protiřečit.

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
- HOTOVO průběhy čísel, a byla to chyba v zápisu, ne v práci:
  odstavec je níž vedl jako zbývající ještě 15. srpna, ačkoli
  sloupce má Týdenní pohled, Cash za měsíc i za rok, Runway
  s linkou odtoku, Report i GitHub. Runway v čase je v
  `60-vyhled.js`, commity v čase v `72-github.js` a v `75-report.js`
- HOTOVO mřížka příspěvků za rok po dnech, viz položka 5b
- ZBÝVÁ z téhle položky: lépe rozložit některé sekce (Davidovo
  zadání, zatím nekonkretizované, chce to návrh s porotou),
  rozdělovník a report víc přístroje a míň tabulky, další dávky
  ikonek

**Poctivá míra prázdna, změřená 15. srpna.** Nad prázdnou appkou
zůstane na 22 obrazovkách v průměru 39 % desky nad lištou nevyužitých.
Nejhůř GitHub 75 %, Audit a Outreach 69 %, Board 54 %. Na 14 z 23
obrazovek je v těle jediná ikonka, ta u prázdného stavu, a Scenarios
nemá ani tu. Mřížka příspěvků z položky 5b GitHub spravila, zbytek
seznamu platí dál a tohle jsou čísla, proti kterým se to má měřit.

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

**Stav večerního zadání k 15. srpnu ráno, šestihodinová smyčka:**
- HOTOVO přepínač Den a Noc jako páčka přístroje, k tomu výchozí
  vzhled podle systému s ručním přebitím a živým posluchačem
  `prefers-color-scheme`, takže appka jde s telefonem, dokud si
  člověk vzhled nevybere sám
- HOTOVO adaptace šesti komponent z uiverse do rytého černobílého
  jazyka; leží v `preview/etalon.css`, aby na ně dosáhla appka,
  galerie i vývojová smyčka, a každá nese v komentáři autora
  a zdrojový soubor knihovny
- HOTOVO polish tří obrazovek z auditu: Report, Rozdělovník, Settings
- OPRAVENO, co našla adversariální revize, protože to brány tiše
  pustily: zápis data v Settings z číselné klávesnice (bez opravy by
  člověk s iPhonem nedatoval zůstatek vůbec, a na tom stojí runway),
  plochý režim novým komponentám bral obrysy, cíle dotyku
  segmentových voličů byly pod 44 body, popisky nevybraných segmentů
  a drobný text na skle nedržely 4.5:1 měřeno na pixelech, a Report
  měl dva vystouplé předměty proti doktríně
- ZPŘÍSNĚNÉ ZKOUŠKY, ať tyhle vady příště spadnou samy: `projdi.js`
  měří plochý režim i na nových komponentách a cíle dotyku napříč
  appkou (úkonů je 29 místo 26), `check.js` nově měří drobný text
  na skle a v drážce na vykreslených pixelech, ne proti tokenu
- ZBÝVÁ: další dávky ikonek a průběhů čísel, viz seznam výš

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

## 12. Mapa sloučení obrazovek, z 32 na 11

Vybrala ji porota ze tří nezávislých návrhů, každý z jiného hlediska.
Vyhrál ten, který jako jediný pojmenoval nejlépe doloženou duplicitu
v celé appce: **hlavní číslo Panelu a hlavní číslo Cash je tatáž
hodnota z téže funkce** (`10-cas.js:457` a `20-penize.js:327`, obě nad
`D.penize()`), a hlavička Panelu to o sobě sama píše
(`01-panel.html:5`). Panel proto zaniká a Cash se stává domovskou
obrazovkou appky.

| Zůstane | Pohltí | Jak |
| --- | --- | --- |
| Cash | Cash měsíc, Cash rok, Podklad k faktuře, Panel | domovská obrazovka místo Panelu, klapkové počítadlo zůstává jediný vystouplý předmět |
| Runway | Runway, Scenarios, Audit | deska beze změny, Scenarios jako vysunutá plocha z ryté řádky pod grafem |
| Jobs | Jobs, Nová zakázka, Board | seznam beze změny i se zásuvkou doplacených |
| Zakázka | Detail zakázky | jediný detail, který zůstává obrazovkou: má pět polí k psaní, sklopnou krytku na mazání a dvě vlastní plachty |
| Inbox | Inbox, Capture, Search | deska beze změny |
| Clients | Clients, Detail klienta | karta se rozbalí na místě, rozbalená je vždy nejvýš jedna |
| Pending | Promises, Proposals, Dnešek z Panelu | volič o dvou polohách, jedno tlačítko dole |
| Radar | Radar, Deadlines, Outreach | volič Zvenku a Termíny |
| Report | Report, GitHub | papír s textem roluje sám, jak už dnes roluje |
| Settings | Settings, Data a záloha, Připojení, První spuštění | jeden oddíl a šest zavřených zásuvek |
| Nabídka | Hlavní nabídka | z devatenácti značek zbyde deset |

**Detail zakázky se do plachty dát nedá**, a není to riziko, je to
známá vlastnost kódu: v `index.html` je právě jeden uzel `id="plocha"`
a `plachta()` přepisuje `plocha.innerHTML` (`app.js:953 az 961`).
Detail si přitom dnes otevírá dvě další plachty ze sebe
(`10-cas.js:750` a `:794`). V plachtě by se fázový pásek ani kontrolní
seznam neotevřely vůbec.

**Nerolování není v appce absolutní** a kdo bude slučovat, ať s tím
počítá: `.app .stage` se rolovat smí (`app.css:37 az 42`) a `VYJIMKY`
v `check.js:55 az 88` nese šest přiznaných obrazovek. Platí slabší, ale
měřitelné pravidlo: hlava obrazovky (popisek, hlavní číslo, přístroj,
volič) drží nad ohybem, pod ohyb smí jen seznam.

**Dvě vady, na které se přišlo cestou** a se sloučením nesouvisí:
hlavička `27-outreach.html:557` tvrdí cestu z karty klienta, která
v kódu neexistuje, a prázdný stav Deadlines (`70-terminy.js:196`) je
mrtvý kód, protože `terminovnik()` vrací vždycky sedm řádků.
