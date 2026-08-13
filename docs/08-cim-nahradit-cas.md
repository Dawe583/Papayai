# Čím nahradit modul Čas

Podklad k rozhodnutí, ne seznam přání. Vzniklo z pěti nezávislých rešerší
a jedné oponentury, 5. 8. 2026. Značky jistoty jsou stejné jako
v `05-vyzkum.md`: **ověřeno** (primární zdroj nebo dva nezávislé),
**pravděpodobné** (jeden zdroj), **odhad** (dopočet).

---

## Odpověď v jedné větě

Čas nevyhazovat, ale **zmenšit na jeden řádek**, a uvolněné místo v liště dát
**Výhledu**, tedy předvídatelnosti příjmů, protože to je podle vlastního
průzkumu hlavní bolest (63,20 %) a v appce je dnes jeden řádek na Kase.

Dvě věci, které se dají udělat dřív než cokoli z toho: **termínovník
povinností** (4 hodiny, jediná položka v celé rešerši s datem, dozorem
a fakturovatelným výstupem) a **paušál u zakázek ve fázi péče** (nula hodin
kódu, řádově 120 000 Kč ročně).

---

## Stav: co je z toho postavené

Doporučené jádro je hotové a projde kontrolou. Zbytek dokumentu je pořád
podklad k rozhodnutí, ne popis stavu, tak je tady rozdíl vypsaný natvrdo.

| Návrh | Stav | Kde to je |
| --- | --- | --- |
| A. Termínovník povinností | **hotovo**, 7 povinností, 5 z nich už platí | modul Termíny, `preview/moduly/70-terminy.js` |
| B. Oprava předpovědi | **hotovo**, vážená, jisté a vážené odděleně, 6 měsíců | `predpoved()` v `data.js` |
| C. Výhled místo Času | **hotovo**, druhý slot v liště | modul Výhled, `preview/moduly/60-vyhled.js` |
| Zmenšení Času na ruční zápis | **hotovo**, stopky z jádra pryč | Výkaz a rychlý zápis na Panelu |
| Zrychlení startu | **hotovo**, 1 284 ms na 91 až 98 ms | `data.js`, snímek v localStorage |
| Paušál u péče | **spočítaný v appce**, obchodní rozhodnutí zůstává na tobě | `pausalniPrijem()` |
| D. Registr smluv | nepostavené, čeká na rozhodnutí | zatím nikde |
| Radar přes Syften | nepostavené, chybí podmínka zabití | zatím nikde |
| Automatický čas | nepostavené, nedá se před etapou 5 | zatím nikde |

Tři věci, které si Výhled vyžádal a v datech nebyly: **zůstatek na účtu**
s datem, **osobní odběr** (45 000 Kč) a **daňový režim**. Všechny tři jsou
v Nastavení. Dokud zůstatek není vyplněný, Výhled runway nevymýšlí, řekne
to a pošle do Nastavení. Přepnutí režimu na paušální daň posune odtok
z 57 704 Kč na 55 640 Kč a runway ze 147 na 153 dní, takže je vidět,
že to pole opravdu něco dělá.

Co se cestou opravilo navíc: `konverze()` počítala úspěšnost fáze poptávka
přes sedmdesát procent, což je výběrové zkreslení, protože prohraná poptávka
se jako zakázka nikdy nezaloží. Poctivě se dá změřit jediná fáze, nabídka,
a jen ta se teď měří z vlastních dat; zbytek nese cizí odhad a Výhled to
u pipeline píše.

---

## Nejdřív námitka: Čas není samostatný modul

Tohle je nejdůležitější zjištění celé rešerše a je nepříjemné.

Hodiny nejsou jen obrazovka se stopkami. Visí na nich tohle, ověřeno čtením
kódu, ne odhadem:

| Co na hodinách visí | Náhrada, když Čas zmizí |
| --- | --- |
| `kFakturaci()` u hodinových zakázek | žádná, jen ruční přepis |
| `rozpracovano()`, tedy Nefakt. na Panelu a v Kase | u pevné ceny do předání nula, Panel skáče schodem |
| Hlavní číslo měsíce, `penize().hotovo` | žádná, obsahuje nefakturovanou práci |
| `zdravi()`, skutečná hodinová sazba u pevné ceny | **žádná**, a je to ta tichá ztráta z `06-penize.md` |
| Panel, hodiny za týden, `sedmDni()` | peníze po dnech: pět ze sedmi sloupců nula |
| `rok()`, měsíce bez plateb dopočítané z hodin | meziroční srovnání se rozbije |
| Sazebník, odhad z minulosti (`02-moduly.md`) | žádná, cena zase vzniká z pocitu |
| Prstenec medailonu, Live Activity, widget, Watch | Watch bez stopek nemá důvod existovat |
| Podmínka zabití z `06-penize.md` (20 hodin za 30 dní) | **žádná, a nová se nenapsala** |

Peněžně: z 75 000 až 85 000 Kč ročního přínosu odhadovaného v `06-penize.md`
padá položka neevidovaného času (43 200 Kč) a zhruba 10 000 Kč z administrativy.
**Zbude 22 000 až 32 000 Kč ročně** proti 150 až 250 hodinám vývoje (odhad,
dopočet z rozvahy). Vyhozením Času se ruší víc než polovina důvodu, proč
appka existuje.

To neznamená, že se stopky musí nechat. Znamená to, že se **nemají vyhodit
mlčky**, a že rozhodnutí zní "vzdávám se čísla o skutečné sazbě", ne
"mažu jednu obrazovku".

### Střední cesta, kterou nikdo nenavrhl

Smazat stopky, Live Activity a kategorie času. Nechat **ruční dopsání hodin
na Panelu**, s předvyplněnou poslední zakázkou. Dvě hodiny mazání místo
32 až 52 hodin automatiky (viz níž) a zůstane skoro všechno z tabulky výš.
Zápis se posune z "měřím průběžně" na "večer dopíšu číslo", což je pořád
levnější než tabulka a pořád to živí Kasu.

---

## Tvoje tři nápady, prověřené

### 1. Y Combinator Requests for Startups: ne

Aktuální vydání je **Fall 2026, třináct položek** (ověřeno, staženo
z [ycombinator.com/rfs](https://www.ycombinator.com/rfs)): The Primer,
The Future of American Defense, A Cloud for Small Software, Multiplayer AI,
Compute at Sea, AI-Powered Consumer Products for 1 Billion People, AI for the
Aging Population, New Operating Systems for the Physical World, The Best Time
to Build in Crypto, Data for the Real World, Proving You're Human, AI-Native
Compliance Infrastructure, Self-Maintaining APIs.

Technicky je to snadné: statické HTML, položky jsou `h3`, žádný JavaScript.
Ale:

- **Mění se třikrát až čtyřikrát ročně**, jedno vydání na batch (ověřeno,
  přepínač s osmi ročníky na stránce). Denní radar by 364 dní v roce hlásil
  "beze změny".
- **RFS není poptávka, je to nabídka kapitálu.** Adresátem je zakladatel,
  který chce 500 000 dolarů a jde do batche. Není tam strana, která shání
  dodavatele. Cesta "přečtu položku, napíšu někomu, mám zakázku" nikam
  nevede, protože není komu psát.
- YC firmy mají seed a najímají inženýry k sobě, nekupují hodiny konzultanta
  z Brna.
- Zadání jsou venture-scale. "AI pro miliardu lidí" a "výpočty na moři"
  nejsou problémy za 25 000 Kč pro českou firmu o osmi lidech.

**Doporučení:** záložka a připomínka v kalendáři čtyřikrát ročně. Jako téma
na článek na dsak.tech to smysl dává, jako modul ne. Odhad práce na scraper
s upozorněním: 6 až 10 hodin plus trvalá údržba selektorů, očekávaný přínos
v zakázkách nula.

### 2. Agenti 24/7, kteří hledají problémy reálných lidí: skoro ne

Nápad je dobrý, provedení naráží na čtyři věci naráz.

**Zdroje se rozpadly** (vše ověřeno):

| Zdroj | Stav |
| --- | --- |
| Hacker News (Firebase API) | zdarma, bez limitu, MIT |
| Reddit | zdarma jen nekomerčně, komerční tarif **od 12 000 dolarů měsíčně** |
| LinkedIn | podmínky výslovně zakazují boty i kopírování dat |
| G2, Capterra | podmínky výslovně zakazují strojové čtení recenzí |
| X | free tier zrušen 2/2026, 0,005 dolaru za přečtený post |
| Facebook skupiny | bez instalace adminem to nejde |
| GummySearch | **zavřeno 30. 11. 2025** |

**Češtiny je tam řádově nula.** Anglický Reddit ti klienta nesežene, nikdo
z r/smallbusiness si nenajme člověka z Brna. Použitelný je jako katalog typů
problémů, ne jako zdroj leadů.

**Filtr je vnitřně rozporný.** Aby položka stála za oslovení, musí být autor
dosažitelný, tedy psát česky nebo být firma z ČR a SK. Jenže zdroje jsou
anglické. Buď se ta podmínka drží a modul je prázdný (**přestaneš ho otevírat
do tří týdnů**, protože prázdná obrazovka se čte jednou), nebo se změkčí
a chodí Američané, na které nedosáhneš (**přestaneš to číst do šesti až osmi
týdnů**). Tenhle rozpor nemá řešení uvnitř nápadu.

**Porušuje to dvě zásady.** Potřebuje cizí službu běžící nepřetržitě
(Syften Standard, zhruba 1 050 Kč měsíčně, ověřeno) a produkuje objem tam,
kde má být signál. Navíc seznam klíčových slov je tvoje obchodní strategie
a ležel by u třetí strany.

Odhad práce 33 až 43 hodin, provoz 1 050 Kč měsíčně plus pár desetikorun
za model.

**Doporučení: ne.** Když to přesto budeš chtít zkusit, tak takhle:
- první měsíc **nic neposílat**, jen sbírat a ručně označovat, které bys
  opravdu vzal, jinak je práh hádaný,
- **tvrdá kvóta tři položky týdně**, i kdyby prošlo patnáct; kvóta to chrání,
  ne práh,
- sběrač venku (GitHub Actions cron, zdarma), jádro offline, výstup je jeden
  JSON stažený při otevření appky,
- **podmínka zabití napsaná dopředu**: když za osm týdnů nevznikne ani jedno
  oslovení, ruší se předplatné i modul.

### 3. Radar obrácený dovnitř: ano, a je zadarmo

Tohle z rešerše vypadlo jako oprava obou předchozích. Lidé, kteří ti už jednou
zaplatili, leží v `db.klienti`. Kartotéka na ně má teploměr vztahu, který
dnes jen chladne a nikam nevede. Konverze u existujícího klienta je řádově
vyšší než u cizince z Redditu a nestojí to ani korunu měsíčně.

Konkrétně: zakázky ve fázi **péče** (`vPeci()`) existují v datech a nedělají
nic. Dva klienti na paušálu po 5 000 Kč měsíčně je **120 000 Kč jistého
ročně** (odhad), tedy víc než celá úspora, kterou má QuantX přinést. A řeší
to přímo těch 63,20 % výkyvů příjmů, místo aby je Výhled jen měřil.

**Nula hodin kódu.** Je to obchodní rozhodnutí, ne funkce. Appka na něm může
pomoct jedním řádkem: u zakázky ve fázi péče ukázat, kdy byl poslední kontakt
a jestli má paušál.

---

## Co navrhuju místo Času

Seřazeno podle poměru přínos ku námaze, ne podle atraktivity.

### A. Termínovník povinností, 4 hodiny

Patnáct řádků ručně psané tabulky: datum, povinnost, jedna věta "co z toho
prodám". Žádná infrastruktura, plně offline, spadne pod stávající notifikaci
"termín do 24 hodin". Vyšlo nezávisle ze dvou front jako jediná položka
s datem, dozorem i fakturovatelným výstupem.

Co do něj patří (ověřeno):

- **AI Act, článek 50, od 2. 8. 2026.** Od minulého týdne běží dozor
  a vymáhání národními orgány, v ČR je dozorem ČTÚ. Povinnost AI gramotnosti
  podle článku 4 platí už od 2. 2. 2025 a dopadá na provozovatele bez ohledu
  na velikost. Poptávka po školeních a auditech je **teď**, ne za rok.
- Vysoce rizikové systémy se naopak odsunuly na 2. 12. 2027 a 2. 8. 2028
  (AI Omnibus, účinný od 27. 7. 2026). To je dobré vědět, ať neprodáváš
  naléhavost, která není.
- **Přístupnost** podle zákona 424/2023 Sb. a European Accessibility Act,
  dozor ČOI. Týká se e-shopů, tedy tvých klientů.
- **NIS2**, nový zákon o kybernetické bezpečnosti.
- Účetní novela (zákon 316/2025 Sb.) od roku 2026.

Co ověřit dřív, než na tom postavíš nabídku: kolik českých firem o povinnosti
podle článku 4 vůbec ví. To se z veřejných zdrojů zjistit nedá, jen deseti
telefonáty.

### B. Oprava předpovědi, 9 hodin

`predpoved()` dělá dnes tři věci špatně: je **nevážená**, účtuje celý doplatek
**k termínu místo ke dni platby**, a dívá se jen tři měsíce dopředu.

Oprava potřebuje jen data, která už v appce leží:

| Co spočítat | Z čeho |
| --- | --- |
| Vlastní konverze fáze do doplaceno | `zakazky[].historie[{faze, kdy}]` |
| Délka obchodního cyklu | tamtéž, `historieFazi()` už existuje |
| Skutečná doba do zaplacení | `platby[].zaplaceno` minus `vystaveno` |
| Očekávaný den platby | `splatnost` plus naměřená doba do zaplacení |
| Úspěšnost nabídek a důvody odmítnutí | `nabidky[].stav`, `.duvod` |

Výchozí pravděpodobnosti, než nasbíráš vlastní: poptávka 10 %, hovor 25 %,
nabídka 40 %, záloha 100 %. Zdroje pro to jsou slabé (blogy dodavatelů CRM),
jediné tvrdší číslo je 34 % uzavřených nabídek na vzorku 742 137 nabídek
(Proposify, State of Proposals 2026, ověřeno, ale pro jejich uživatele,
ne pro české konzultanty). **Za rok je stejně nahradí tvoje vlastní
`historie[]`.**

### C. Výhled místo Času v liště, 20 až 30 hodin

Hlavní návrh. Celý offline, žádná cizí služba, jediný ze všech návrhů
bez výjimky ze zásad.

Obrazovka shora dolů:

1. **Hlavní číslo: runway v týdnech**, pod ním datum. "14 týdnů, do 12. ledna."
   Datum se čte rychleji než poměr.
2. **Tři statistiky:** jisté (vystaveno plus zaplacené zálohy), vážená
   pipeline, odtok za měsíc.
3. **Dvanáct sloupců dopředu**, každý dvoudílný: nasmlouvané dole, vážená
   pipeline nad ním. Vodorovná linka je odtok. **Sloupec, který poprvé klesne
   pod linku, je celý smysl obrazovky.**
4. **Jeden řádek: nejbližší díra.** "Od 41. týdne chybí 62 000 Kč."
5. Pipeline po fázích, vážené částky, seřazené podle očekávaného dne platby.

Runway se nepočítá jako hotovost děleno odtokem, protože příjem není nula.
Počítá se simulací po měsících: zůstatek(m) = zůstatek(m-1) + příjem(m)
minus odtok(m), a runway je první měsíc, kdy zůstatek klesne pod nulu.

**Chybí tři pole**, bez kterých runway nedává smysl:

1. **Zůstatek na účtu.** Nikde v datech není. Bez počátečního stavu se runway
   spočítat nedá. Nejlevnější poctivá verze je jedno pole "stav účtu k datu",
   přepisované ručně jednou za čas.
2. **Osobní odběr.** `naklady` obsahují jen nástroje, 2 720 Kč měsíčně.
   Runway z toho vyjde třicet měsíců, což je fikce.
3. **Daňový režim.** Tady je věcná chyba v současných datech: nastavení má
   `rezerva: 30 %`, ale pokud jsi na **paušální dani, je odtok pevných
   9 984 Kč měsíčně** (I. pásmo 2026, Finanční správa, ověřeno), ne procento.

**Sezónnost nedělat.** Rozklad na sezónu potřebuje aspoň dva úplné cykly,
spolehlivě spíš tři roky. Při zhruba dvanácti zakázkách ročně nese jeden
měsíc jednu až dvě faktury, šum je větší než sezónní složka a vyjde
z toho ukazatel, který se tváří chytře a je náhodný. Co varuje dřív a nic
nestojí: **první týden dopředu, na který není nasmlouvaná ani jedna hodina.**

### D. Registr smluv, 12 až 20 hodin, podmíněně

Veřejné zakázky jako zdroj leadů **nefungují** a je to matematika, ne dojem:
nadlimitní zakázka na služby je od 1. 1. 2026 **3 491 000 Kč**, zakázka
malého rozsahu do 2 000 000 Kč se uveřejňovat nemusí (ověřeno). Průměrná
uveřejněná zakázka vyšla na zhruba 44 milionů (odhad, dopočet z výroční
zprávy MMR). Co je v NEN vidět, je pro agentury. Co je tvoje velikost,
tam ze zákona být nemusí.

**Registr smluv je něco jiného.** Povinnost zveřejnit má všechno nad
50 000 Kč bez DPH, do 30 dnů, metadata jsou otevřená data, Hlídač státu
to indexuje a API má token zdarma (ověřeno). Není to zdroj leadů, smlouva
je už podepsaná. Je to **cílový seznam**: které úřady na jižní Moravě
reálně kupují weby, školení a audity za 50 tisíc až 2 miliony, od koho
a kdy jim to končí.

Přiznané porušení zásady: potřebuje síť. Obhajoba: dotaz při otevření appky
jednou týdně, ne server 24/7. Výstup tvrdě omezit na pět položek týdně.

Poctivější varianta za nula hodin: vytáhni si ten seznam **jednou ručně**
a hotovo. Oponentura na to upozornila správně, podepsaná smlouva je
informace, se kterou dnes stejně nic neuděláš.

### E. Co ignorovat

| Věc | Proč |
| --- | --- |
| NEN a profily zadavatelů | 20+ hodin, velikosti mimo tvůj dosah |
| Poptávkové portály | Poptávej.cz 5 990 až 9 990 Kč ročně, ePoptávka uvádí 288 581 dodavatelů, což je definice soutěže o nejnižší cenu |
| ARES hlídání změn u klientů | konverze v promile, objem přebije signál |
| Scraping inzerátů a cizích webů | 30+ hodin, podmínky a pověst proti |
| Dotace (OP TAK) | newsletter stačí, appka ne |

---

## Automatický záznam času: rekonstruovat ano, sbírat ne

Prověřeno zvlášť, protože je to jediná cesta, jak si nechat čísla bez ťukání.

**Verdikt: čas se sám sbírat nedá, rekonstruovat se dá.** Kalendář dá délku
a účastníky, commity stopu práce na projektu, deploye značku, že se na tom
dělalo. Z toho se dá po otevření appky složit **návrh dne**, tedy hotové
bloky, které se jedním průchodem potvrdí. Ruční zápis zůstane jako oprava
a jako jediný podklad pro hodinovou fakturu.

Dvě věci, které to zabíjejí:

1. **Odhad práce 32 až 52 hodin**, a to nad kódem, který neexistuje.
   Kalendář přes EventKit je iOS, tedy etapa 5. Ve webové verzi jde git jen
   přes GitHub API, tedy token a síť, takže tvrzení "žádný cizí server"
   ve webu neplatí.
2. **Automat sám o sobě nezachrání položku 43 200 Kč.** Ta stojí na tom, že
   se potvrzení dělá denně. Když se potvrzovat nebude, je automat stejná
   nula jako stopky, jen s padesáti hodinami práce navíc.

Proto: **podmínku zabití z `06-penize.md` neměnit.** Když je za třicet dní
ve výkazu míň než dvacet hodin, nemá smysl stavět ani stopky, ani automat,
ani Výhled postavený na datech, která nevznikají.

---

## Rychlost appky

Změřeno na složeném `index.html`, procesor zpomalený čtyřikrát, aby to
odpovídalo telefonu.

| Co | Bylo | Je |
| --- | --- | --- |
| Velikost | 433 kB, po gzipu 119 kB | 528 kB, po gzipu 147 kB |
| Appka použitelná | 1 284 ms | **91 až 98 ms** |
| Přepnutí obrazovky | 32 až 158 ms | 32 až 158 ms |
| Datová vrstva, nejdražší dotaz | 2 ms (`archiv()`) | 2 ms |

Výpočty nikdy nebyly problém, všechno pod dvěma milisekundami. Zdržení bylo
jinde a je opravené:

1. **Appka čekala na IndexedDB, než vůbec něco nakreslila.** Odsud ta vteřina.
   Teď se kreslí ze synchronního snímku v localStorage hned a IndexedDB
   se dorovná potom. Odsud těch necelých sto milisekund. Appka mezitím
   povyrostla o dva moduly, takže je větší a přesto třináctkrát rychlejší.
2. **Seznam zakázek je nejpomalejší obrazovka** (158 ms), protože se překresluje
   celý naráz. Při dnešních sedmnácti zakázkách to nevadí, při dvou stech ano.
   Odhad 2 hodiny, až to bude potřeba. Neuděláno.
3. Velikost je v pořádku a servisní pracovník ji drží v keši. Dělit soubor
   nemá smysl.

---

## Součet, ať je vidět rozsah

| Návrh | Hodin | Provoz měsíčně | Stav |
| --- | --- | --- | --- |
| A. Termínovník povinností | 4 | 0 | hotovo |
| B. Oprava předpovědi | 9 | 0 | hotovo |
| C. Výhled místo Času | 20 až 30 | 0 | hotovo |
| Zmenšení Času na ruční zápis | 2 | 0 | hotovo |
| Zrychlení startu | 3 | 0 | hotovo |
| **Doporučené jádro** | **38 až 48** | **0** | **hotovo** |
| D. Registr smluv | 12 až 20 | 0 | čeká |
| Radar přes Syften | 33 až 43 | 1 050 Kč | čeká |
| Automatický čas | 32 až 52 | 0, ale až po etapě 5 | čeká |

Kdyby se stavělo všechno, je to **107 až 161 hodin**, tedy jedenapůlkrát
tolik, co bylo v `07-dodelani.md` odhadnuto na celé dosavadní jádro
(65 až 115 hodin). Doporučené jádro je zhruba třetina.

---

## Co rozhodnout

Tři z pěti jsou rozhodnuté tím, co je postavené. Zbývají dvě.

1. ~~**Vyhodit stopky, nebo je zmenšit na ruční řádek?**~~ Rozhodnuto:
   zmenšeno. Stopky jsou z jádra pryč, hodiny se zapisují ručně na Panelu
   a ve Výkazu, takže všechno, co na nich viselo (fakturace, rozpracované,
   skutečná sazba), počítá dál.
2. ~~**Přijmout, že Výhled potřebuje tři nová ruční pole?**~~ Rozhodnuto:
   přijato. Zůstatek, osobní odběr a daňový režim jsou v Nastavení a bez
   zůstatku Výhled runway neukáže.
3. **Paušál u péče: zavést, nebo ne?** Pořád otevřené, a je to jediné
   rozhodnutí za nula hodin kódu s největším číslem v celém dokumentu.
   Appka ho už umí spočítat, čeká jen na to, jestli ho začneš prodávat.
4. **Radar: ano s podmínkou zabití, nebo ne?** Otevřené. Bez předem napsané
   podmínky ne, a ta se pořád nenapsala.
5. ~~**Je daňový režim paušální daň?**~~ Rozhodnuto v datech: výchozí je
   paušální daň, I. pásmo, 9 984 Kč měsíčně. Procentní rezerva zůstala jako
   druhá možnost pro případ, že se režim změní.

---

## Zdroje

Y Combinator: [RFS](https://www.ycombinator.com/rfs) ·
AI Act: [ČTÚ, 2. 8. 2026](https://ctu.gov.cz/tiskova-zprava-2.-srpna-2026-jako-klicove-datum-pro-pravidla-transparentnosti-podle-aktu-o-umele),
[Komise, AI gramotnost](https://digital-strategy.ec.europa.eu/en/faqs/ai-literacy-questions-answers),
[Komise, rámec](https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai) ·
Přístupnost: [ČOI](https://coi.gov.cz/pro-podnikatele/pristupnost-vyrobku-a-sluzeb-pro-podnikatele/) ·
Veřejné zakázky: [portal-vz.cz, limity 2026](https://portal-vz.cz/info-forum-vzdelavani/aktuality/nadlimitni-verejne-zakazky-v-letech-2026-a-2027/),
[MMR, výroční zpráva](https://mmr.gov.cz/cs/microsites/nsvz/clanky/vyrocni-zprava-o-elektronizaci-a-stavu-verejnych-z) ·
Registr smluv: [otevřená data](https://smlouvy.gov.cz/stranka/otevrena-data),
[Hlídač státu API](https://www.hlidacstatu.cz/api/v1/doc) ·
Zdroje pro radar: [Hacker News API](https://github.com/HackerNews/API),
[Syften ceník](https://syften.com/pricing), [F5Bot](https://f5bot.com/),
[GummySearch, zavřeno](https://gummysearch.com/) ·
Pipeline: [Proposify, State of Proposals 2026](https://www.proposify.com/state-of-proposals-2026) ·
Daně: [Finanční správa, paušální daň 2026](https://financnisprava.gov.cz/cs/financni-sprava/media-a-verejnost/tiskove-zpravy-gfr/tiskove-zpravy-2025/pausalni-dan-2026-novinky-terminy) ·
Poptávkové portály: [Poptávej.cz ceník](https://www.poptavej.cz/cenik) ·
[ARES pro vývojáře](https://ares.gov.cz/stranky/vyvojar-info)
