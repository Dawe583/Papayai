# Dva agenti, návrh nasazení

Zadání znělo: agent, který venku hledá skutečné problémy lidí, a agent, který
uvnitř hlásí, kde utíkají peníze. Podklady sebrali čtyři agenti 6. 8. 2026,
API si osahali živě, ne z paměti. Zdroje jsou u každého čísla.

> **Volání modelu popsané níž už neplatí doslova.** Hunter nemluví s modelem
> sám, veškeré uvažování i hledání dělá Prime Agent přes `hunter/mozek.js`.
> Rozdělení na Haiku a Opuse, kadence i řády cen zůstaly, způsob volání
> a záruka na tvar odpovědi ne. Aktuální stav je v
> [`13-prime-agent.md`](13-prime-agent.md), ten je nadřazený všude, kde se
> tady mluví o volání modelu. Provozní příručka je v `hunter/README.md`.

---

## Jediné rozhodnutí, ze kterého plyne všechno ostatní

**Nejsou to dva agenti, jsou to dvě různé věci, které se nesmí postavit stejně.**

| | Agent A, Hunter | Agent B, Revize |
| --- | --- | --- |
| Kouká na | cizí veřejná data | moje vlastní data |
| Potřebuje síť | ano | ne |
| Potřebuje model | ano | **ne** |
| Kde běží | mimo appku, GitHub Actions | v telefonu, offline |
| Do appky vstupuje | statickým souborem, jednosměrně | přímo, je to výpočet |
| Postavit jako první | ne | **ano** |

Kdyby oba běžely uvnitř appky, rozbily by první dvě zásady (data v telefonu,
funguje offline). Tímhle rozdělením se ten rozpor rozpouští, ne obchází.

---

# Agent B, Revize

## Proč to není agent

Otázka "kde mi utíkají peníze" je **aritmetika, ne jazyk**. Faktura po
splatnosti, nezaplacená záloha, ležící nabídka, klient, co platí pozdě: to je
pár desítek řádků výpočtu nad daty, která appka už má. (V původním výčtu tu
stála i efektivní hodinovka pod sazbou; to pravidlo je R2 a odešlo se škrtem
hodin, viz oddíl níž.)

Model by tu nepřidal nic než závislost na síti, cenu a nutnost poslat data ven.
Proto: **žádný model, žádná síť, běží to offline v telefonu.** Zásady zůstávají
nedotčené v silném čtení, ne jen formálně.

## Nálezy, které jde spočítat hned

Z pětadvaceti prověřených jich čtrnáct stálo za obrazovku. **Po škrtu hodin
jich zbylo osm**, protože šest stálo výhradně na zapsaných hodinách a s nimi
odešlo: R1 (zakázka přeplavala cenu), R2 (typ práce vydělává míň než
hodinovka), R3 (odhad se podstřeluje), R8 (péče bez paušálu), R9 (díry
v zápisu času) a R10 (hodiny na zakázce zdarma). Nepřečíslovalo se: id nálezu
nese název pravidla a odložené nálezy leží v datech uživatele, po přečíslování
by se probudily pod cizím jménem.

Tabulka níž je **stav kódu**, ne rešerše, a prahy v ní sedí s `PRAH`
v `preview/data.js`. Sloupec "na osivu" z původní tabulky odešel: osivo demo
data nevyrábí od commitu `a1eb281`, takže se nebylo s čím poměřovat.

| # | Nález | Podmínka | Práh | Druh |
| --- | --- | --- | --- | --- |
| R4 | Klient platí pozdě | medián zpoždění zaplacených faktur klienta za rok, a něco u něj právě visí | n >= 3, medián >= 7 dní | posun |
| R5 | Hotová práce leží nevyfakturovaná | `kFakturaci(z)` nad prahem a stáří ode dne předání | 5 000 Kč a 14 dní | posun |
| R6 | Nabídka leží a nafukuje výhled | odeslaná, bez odpovědi | 21 dní a 10 000 Kč | posun |
| R7 | Fáze, ve které se stojí | medián pobytu ve fázi, jen ukončené pobyty, proti mediánu ostatních fází | n >= 5, >= 21 dní a dvojnásobek | riziko |
| R11 | Přeskočená záloha | cena od 30 000 Kč, fáze 4 až 5, záloha i vystaveno na nule | 14 dní ve fázi, v sázce celá cena | riziko |
| R12 | Klient se odmlčel | poslední stopa u klienta, který už doplatil a nemá živou zakázku | 120 dní | příležitost |
| R13 | Sleva proti vlastnímu ceníku | cena pod ceníkovou "od", zakázka mladší roku | ceník vyplněný, jinak mlčí | ztráta |
| R14 | Trajektorie limitu DPH | obrat děleno uplynulou částí roku | 80 % limitu, nepočítá se do 15 % roku | riziko |

Dvě věci, které se v tabulce změnily proti rešerši, a nejsou to překlepy.
**U R5 je práh 14 dní, ne 21**, a stáří se měří ode dne předání, ne od
nejstarší nevyfakturované hodiny: ta odešla se škrtem hodin. **U R11 je
v sázce celá sjednaná cena**, ne expozice dopočítaná z odpracovaného; číslo
tím povyrostlo a je hrubší.

Že jich většina na skutečných datech mlčí, **není chyba, je to důkaz, že prahy
fungují.** Nález, který svítí vždycky, není nález.

## Čtyři druhy peněz, které se nesmí sčítat

Tohle je nejdůležitější pravidlo celého modulu:

| Druh | Co to je | Do hlavního čísla |
| --- | --- | --- |
| **Ztráta** | peníze, které nedorazí (R13) | **ano** |
| **Posun** | peníze, které dorazí později (R4, R5, R6) | ne |
| **Riziko** | expozice, může a nemusí (R7, R11, R14) | ne |
| **Příležitost** | co není sjednané (R12) | ne |

Hlavní číslo sčítá **jen ztrátu**. Kdyby sčítalo všechno, lže si člověk sám
směrem nahoru, a to je přesně ta chyba, kterou má modul odhalovat.

Po škrtu hodin **počítá ztrátu jediné pravidlo, R13**, takže je hlavní číslo
častěji nula než dřív a rytý řádek na Runway se často obejde bez částky.
Obojí je nový normální stav, ne porucha, a obrazovka na to má vlastní větu.

## Kam to patří v appce

**Vlastní obrazovka Revize, ne přílepek k Výhledu.** Výhled odpovídá na "do kdy
mám z čeho žít" a dívá se dopředu. Revize odpovídá na "proč je to číslo tak
malé" a dívá se dvanáct měsíců zpátky. Dvě velká čísla na jedné obrazovce
porušují typografické pravidlo z `03-design.md`.

- Na Výhledu jeden rytý řádek pod pipeline: `Revize, 3 nálezy, 41 200 Kč ročně`,
  a bez částky, když ztráta vyjde nula.
  Je to typografie, ne karta, takže rozpočet vystouplé plochy zůstává netknutý.
- Seznam nálezů bez jediného vystouplého předmětu, řádky dělí vlasové linky.
- Jeden vystouplý předmět si nech na detail nálezu, kde je tlačítko akce.
- Hlavní číslo je **odometr, ne klapky.** Klapky patří Kase a ta je v appce jedna.
- **Nejvýš tři nálezy na obrazovce.** Čtvrtý znamená, že jsou špatně prahy.
  Pět jich bylo, dokud bylo pravidel čtrnáct: pět je zhruba třetina ze
  čtrnácti a tři jsou táž třetina z osmi.

## Kdy agent mlčí

- Vzorcový nález (R4, R7) potřebuje aspoň dva nezávislé případy a minimální
  vzorek.
- Kusový nález (R5, R6, R11) potřebuje stáří aspoň 14 dní a částku aspoň
  10 000 Kč. R5 má vlastní, nižší práh 5 000 Kč, protože vystavit podklad je
  práce na dvě minuty.
- Nic pod 3 000 Kč ročně se nezobrazí vůbec.
- Odložený nález mlčí 90 dní a vrátí se dřív jen tehdy, když částka vyroste
  o 30 procent.
- **Nikdy neposílá notifikaci.** Nález se dozvím tím, že obrazovku otevřu.

## Co to znamená v kódu

```
preview/data.js        nalezy(), nalez(id), odlozNalez(id)   výpočty
preview/moduly/80-revize.js                                  jen kreslí
```

Stejný vzor jako `60-vyhled.js`: modul nepočítá, jen kreslí. Pole `odlozeno`
znamená **VERZE 2 v `data.js` a krok v MIGRACE**, jinak se při upgradu IndexedDB
přijde o data.

Odhad práce: **8 až 14 hodin.** Žádná registrace, žádné API, žádné podmínky
užití.

---

# Agent A, Hunter

## Co musí David nastavit rukama

Tenhle oddíl je jediné místo v repozitáři, kde se dá Hunter zapnout. Nic
z toho nejde udělat kódem: tajemství nastavuje majitel repozitáře a klíč do
repozitáře nepatří. **Do dokumentace patří jméno tajemství, nikdy jeho
hodnota.**

**Stav k 31. 8. 2026, změřeno přes GitHub API.** Posledních 27 běhů Lovce
skončilo stavem `failure`, poslední 21:27:20 UTC. Všechny na téže práci,
"Který poskytovatel modelu", která končila za dvě vteřiny, protože
v repozitáři není nastavené ani `OPENROUTER_API_KEY`, ani
`ANTHROPIC_API_KEY`. Nálezy v appce proto zůstaly z 23. 8.

Od téhle změny **chybějící klíč běh neshodí**: sběr a zápis proběhnou
i bez modelu a nálezy do appky dojdou čerstvé, jen bez posudku, briefingu
a návrhů oslovení (`hunter/bezmodelu.js`). Zapnout model je pořád lepší,
protože bez něj se nálezy netřídí, a "dodávka serverového hardwaru" tak
propluje až na obrazovku.

Kde se to nastavuje: **Settings, Secrets and variables, Actions.** Tajemství
jsou na kartě *Secrets*, proměnné na kartě *Variables*. Jsou to dvě různé
karty a plete se to.

### Tajemství

| Jméno | Karta | Povinné | Co zapne |
| --- | --- | --- | --- |
| `HLIDAC_TOKEN` | Secrets | **ano** | Zakázky. Bez něj běh nemá co sbírat a práce sběr skončí chybou s hláškou. Token je zdarma na hlidacstatu.cz. |
| `OPENROUTER_API_KEY` | Secrets | ne | Posudek, briefing a návrhy oslovení přes OpenRouter. Když je nastavené, má přednost před Anthropicem. |
| `ANTHROPIC_API_KEY` | Secrets | ne | Totéž přes Anthropic. Stačí jedno z těch dvou. |
| `SERPER_API_KEY` | Secrets | ne | Dohledání veřejných faktů v briefingu a hledání na soukromých portálech. Bez něj se obojí přeskočí a nic nespadne. |

### Proměnná PRIME_MODEL_MAPA, dvě cesty

Klíč sám nestačí. Hunter si říká o modely jmény z ceníku Anthropicu
(`claude-haiku-4-5-20251001` na třídění, `claude-opus-5` na posudek,
briefing a psaní) a OpenRouteru se ta jména musí přeložit. Překlad drží
proměnná `PRIME_MODEL_MAPA` na kartě *Variables*. Zkontrolovat se dá
kdykoli a bez sítě: `node hunter/mapa.js`.

**Cesta první, placená.** Potřebuje kredit na účtu OpenRouteru. Do
`PRIME_MODEL_MAPA` patří doslova tohle:

```
claude-haiku-4-5-20251001=anthropic/claude-haiku-4.5,claude-opus-5=anthropic/claude-opus-5
```

Ověřeno 31. 8. 2026: `node hunter/mapa.js` s touhle hodnotou vypíše
"Překlad jmen modelů je v pořádku" a obě jména na OpenRouteru existují.

**Cesta druhá, bezplatná.** Bez kreditu na placené modely nedosáhneš:
klíč sice platí (`GET /api/v1/key` vrátil 200), ale má `is_free_tier:
true` a nulový kredit, takže by běh spadl na chybě poskytovatele, i kdyby
se jména přeložila. Modelů zdarma je na OpenRouteru 21. Z otestovaných
tří vyšel nejlíp `minimax/minimax-m3:free`: vrátil čistý JSON, kontext
1 048 576. `nvidia/nemotron-3-super-120b-a12b:free` odpověděl taky, ale
do obsahu si pustil vlastní úvahu, takže se z něj strojově čtený JSON
tahá hůř. `google/gemma-4-31b-it:free` odmítl s HTTP 429.

Do `PRIME_MODEL_MAPA` pak patří doslova tohle:

```
claude-haiku-4-5-20251001=minimax/minimax-m3:free,claude-opus-5=minimax/minimax-m3:free
```

a do `PRIME_MODEL` na téže kartě doslova tohle:

```
minimax/minimax-m3:free
```

**Poctivé varování k bezplatné cestě, ne poznámka pod čarou.** Modely
zdarma mají strop dotazů na minutu i na den a Hunter jich v jednom běhu
dělá desítky: posudek jede po dávkách po dvaceti zakázkách a k tomu
přidává briefing a psaní jeden dotaz na nález. **Odmítnutí HTTP 429 je
u nich běžný stav, ne výjimka.** `hunter/mozek.js` na ně od 31. 8. 2026
čeká 20 sekund a zkusí to nejvýš pětkrát, což pokryje minutové okno;
denní strop nepokryje nic a běh pak skončí bez posudku. Bezmodelová
větev to zachytí a nálezy stejně zapíše. Druhá věc: posudek od modelu
zdarma bude horší než od Opuse, a posudek je přesně to, co má držet práh
"deset nálezů týdně je selhání".

**Ani jedno není potřeba k tomu, aby Radar žil.** Bez klíče jde běh
druhou větví (`volba`, `sber`, `bezmodelu`, `zapis`) a nálezy jsou
čerstvé, jen nesetříděné. Věta u každého takového nálezu to říká rovnou.

### Jak se pozná, že to zabralo

1. V Actions doběhne běh Hunter zeleně a v jeho grafu je vidět práce
   `Posudek modelem` místo `Návrh bez modelu`.
2. V repozitáři přibude commit "Hunter: nálezy z ...", který mění
   `nalezy.json`.
3. Na Radaru zmizí věta o stáří a nálezy nemají štítek *stale*.

---

## Kde běží a proč tam

**GitHub Actions se `schedule`, ne Vercel Cron.** Vercel Hobby má strop
300 sekund na jedno spuštění a nedá se zvednout. Agent, který udělá dvacet
hledání a stáhne stovky kilobajtů, se do pěti minut nevejde. Actions navíc sedí
přímo u repozitáře, do kterého má zapisovat, takže odpadá jeden token.

**Týdně, ne denně.** Skutečné problémy firem nevznikají přes noc. Denní kadence
vyrobí stejné nálezy dokola a zdraží provoz z 53 na 368 Kč měsíčně bez užitku.

## Zdroje, které prošly

Všechny čtyři agent zavolal živě 6. 8. 2026.

| Zdroj | Co dá | Ověřeno | Limit |
| --- | --- | --- | --- |
| **Hlídač státu API** | zakázky včetně malých, insolvence, smlouvy, firmy | 59 endpointů, viděné zakázky za 37 450 a 56 673 Kč, 45 941 IT zakázek | 4 dotazy/s, token zdarma, CC BY 3.0 |
| **RES ČSÚ, otevřená data** | nové firmy s datem vzniku | 541 MB CSV, 2 266 325 řádků, 11 728 nových subjektů za červen, z toho 460 v Plzeňském kraji | zdarma, aktualizace 2x měsíčně |
| **Registr smluv, dumpy** | co stát reálně zaplatil, tedy podklad k ceně | dump za červenec 125 MB, index se sha1 | zdarma, povinnost nad 50 000 Kč |
| **RSS odborné scény** | palivo pro obrazovku Termíny | Podnikatel, Měšec, Root, Lupa, Živě, všech pět HTTP 200 | zdarma, formát určený ke strojovému čtení |

**ARES** funguje na doplnění detailu k jednomu IČO (ověřeno), ale na hromadné
hledání podle data vzniku ne, vrací chybu prázdného vstupu. Proto RES, ne ARES.

**TED** funguje bez klíče (ověřeno, 1 097 českých IT oznámení za 90 dní), ale
nese jen nadlimitní zakázky, tedy většinou moc velké. Volitelný pátý zdroj.

## Zdroje, které neprošly

| Zdroj | Proč ne |
| --- | --- |
| **Reddit** | Responsible Builder Policy (11/2025) vyžaduje předschválení i pro osobní projekty, free tier zakazuje komerční užití, a hledání zakázek komerční užití je. Navíc neautentizovaný dotaz už vrací HTML místo JSON. |
| **Facebook, LinkedIn** | Podmínky obou to výslovně zakazují. LinkedIn User Agreement 8.2, Meta Automated Data Collection Terms. Obcházení anti-bot ochrany otevírá i § 230 trestního zákoníku. |
| **NEN** | Server odmítá spojení, a v katalogu otevřených dat je vedený jako podnět na data k otevření, ne jako publikovaná sada. Stejná data jsou v Hlídači státu. |
| **Pracovní portály** | Žádné veřejné API. A signál "firma nabírá vývojáře" stejně neznamená "firma koupí hotové řešení". |

## Jak nález doputuje do appky

```
GitHub Actions (týdně)
   |  čte čtyři zdroje, Haiku protřídí, Opus posoudí posledních deset
   v
nalezy.json  ->  commit do repa  ->  Vercel nasadí  ->  appka si stáhne, když je online
```

Tok je **jednosměrný dovnitř**. Z appky neodejde ani bajt, takže zásada
"data zůstávají v telefonu" platí dál. Tři věci se ale musí ošetřit:

1. **`sw.js` to dnes rozbije.** Nenavigační požadavky jdou cache first bez
   revalidace, takže by se `nalezy.json` po prvním stažení zamrazil navždy.
   Opravit výjimkou na cestu, verzovaným jménem, nebo `cache: 'no-store'`.
   Bez téhle opravy celý návrh nefunguje, a bude se tvářit, že funguje.
2. **Soubor visí na veřejné URL.** Kdokoli s odkazem uvidí, které firmy sleduji.
   Nezuhodnutelné jméno je zatemnění, ne bezpečnost. Dovnitř patří jen firma
   a popis problému, nikdy jméno konkrétního člověka.
3. **Nález nikdy nezvoní.** Notifikace jsou tři a nález mezi ně nepatří.
   Když soubor není nebo je appka offline, obrazovka se chová, jako by nálezy
   nebyly.

### Stáří souboru, změna z 31. 8. 2026

Appka měla na stáří jednu mez, třicet dní, a starší soubor mlčky
zahodila. Prázdný Radar pak tvrdil "nic se neblíží" i tehdy, když se
venku měsíc neběželo, a to jsou dva úplně jiné stavy. Meze jsou nově dvě,
obě v `preview/app.js`:

| Stáří | Co appka udělá |
| --- | --- |
| do 30 dní (`ZVENKU_STARI`) | kreslí nálezy jako dosud |
| 30 až 90 dní | kreslí je dál, nad seznamem hlásí, kdy Hunter naposledy běžel, a každá karta nese štítek *stale* |
| nad 90 dní (`ZVENKU_ARCHIV`) | nálezy nekreslí, ale **datum souboru drží** a obrazovka řekne, jak je starý |

Třicítka se schválně nezvedla. Hunter běží každé čtyři hodiny, tedy
šestkrát denně, takže třicet dní je asi sto osmdesát vynechaných běhů za
sebou a to je pořád správná hranice důvěry. Zvednout ji by jen posunulo
okamžik, kdy obrazovka začne lhát. Změnilo se chování, ne číslo.

Prázdný Radar navíc říká, KTERÝ ze čtyř důvodů to je (Hunter neběžel,
telefon je offline, soubor je za archivem, Hunter doběhl a nic nenašel),
a když je co dělat, i co s tím. Kreslí to `vetaPrazdna()`
v `preview/moduly/90-radar.js`.

## Bezpečnost, ta nejvážnější věc

Agent čte stránky, které psal někdo cizí, a zároveň má v prostředí token se
zápisem do repozitáře. To je učebnicová kombinace pro vstřikování promptu.

Obrana, tři pravidla, všechna povinná:

1. **Proces, který čte web, nesmí být proces, který commituje.** Dva kroky,
   dvě oprávnění.
2. Model vrací **strukturovaný JSON proti pevnému schématu**, nic jiného.
   Schéma už ale nevynucuje poskytovatel: přes Prime Agenta jde do promptu
   a tvar odpovědi ověřuje `hunter/mozek.js` sám, s opravnými pokusy. Záruka
   se tím posunula z API do našeho kódu, viz `13-prime-agent.md`.
3. **Validace před commitem.** Když neprojde, necommituje se nic.

Čtvrté pravidlo přibylo s Prime Agentem a je stejně povinné jako ty tři:
**agent, který čte cizí neověřený text, běží bez nástrojů.** Prime Agent má
IPython i shell, takže pustit ho s nástroji na cizí text znamená dát autorovi
toho textu stroj. Nástroje má zapnuté jediný krok, briefing, a ten nemá právo
zápisu do repozitáře ani surová data.

## Model a cena

| Co | Model | Proč |
| --- | --- | --- |
| Protřídění všeho nasbíraného | Haiku 4.5 | levné, je toho hodně |
| Posouzení posledních deseti kandidátů | Opus 5 | tam, kde záleží na úsudku |

Dvoumodelové rozdělení je o 36 procent levnější než jeden model na všechno.

Rozdělení platí dál, cesta k modelu ne. Nevolá se API přímo, volá se Prime
Agent, a to z jednoho místa, `hunter/mozek.js`. Přibyly dva kroky, které
v téhle tabulce nejsou: briefing a návrhy oslovení, obojí Opus a obojí za
nález, ne za běh. Celý rozpis je v `13-prime-agent.md`.

| Položka | Měsíčně |
| --- | --- |
| Agent A, týdně | 53 Kč |
| Agent B | 0 Kč, je to výpočet |
| Provoz dohromady | **66 Kč** |
| Ročně | **787 Kč** |

Jedna zakázka za 25 000 Kč zaplatí zhruba **32 let provozu**. I nejdražší
smysluplná varianta (denní běh, drahý model všude) stojí 704 Kč měsíčně,
což je pořád třetina jedné zakázky.

Past, na kterou pozor a která se přechodem na Prime Agenta vyřešila po svém:
cachování promptu na Haiku vyžaduje sdílenou předponu aspoň 4 096 tokenů, pod
ní se mlčky neprovede. Přes CLI se `cache_control` nastavit nedá, takže se
s keší nepočítá vůbec. Systémový prompt je stejně kratší než ta hranice, tedy
by se nechytila ani přes API.

---

## Právní hranice

Rozdělené na tři pásma, **zadrátovaná do kódu, ne do promptu.**

**Zelené, ano.** Registry právnických osob a veřejné zakázky: ARES, otevřená
data justice, insolvenční rejstřík, profily zadavatelů, věstník. Právnická
osoba není subjekt údajů a data jsou zveřejněná jako otevřená.

**Žluté, opatrně.** Veřejná fóra a inzeráty. Agent smí číst, ale uložit si smí
jen popis problému vlastními slovy, název firmy a URL. Nikdy jméno, e-mail,
profil člověka ani celý cizí text.

**Červené, nikdy.** Cokoli za přihlášením, cokoli s anti-bot ochranou,
LinkedIn, Facebook.

Další tvrdá pravidla:

- **`robots.txt` a strojově čitelná výhrada podle § 39c autorského zákona jsou
  příkaz, ne doporučení.** Jejich ignorování ruší autorskoprávní výjimku a
  zhoršuje pozici v testu oprávněného zájmu.
- **Argument "beru z každého webu jen pár záznamů" neobstojí.** § 90 odst. 4
  autorského zákona zakazuje opakované a systematické užití i nepodstatných
  částí databáze. Týdně běžící agent je definičně systematický.
- **Agent nesmí skórovat lidi, jen firmy a problémy.** Skórování osob podle
  chování otevírá povinnost DPIA podle článku 35 GDPR i debatu o sociálním
  skórování podle článku 5 AI Actu.
- Limit dotazů nastavit hluboko pod povolený strop. U ARESu jeden za sekundu
  proti povoleným pěti stům za minutu.
- Ke každému nálezu ukládat zdrojovou URL a datum.

### Cold e-mail: nikdy

Tohle je nejtvrdší zjištění celé rešerše. **§ 7 odst. 2 zákona 480/2004 Sb.
vyžaduje předchozí souhlas a § 2 téhož zákona zahrnuje pod pojem uživatel
i právnické osoby.** Ani `info@firma.cz` není volná adresa. Legální varianta
prvního oslovení e-mailem bez souhlasu prostě neexistuje.

Pokuta až 10 000 000 Kč, precedent 6 000 000 Kč (sp. zn. UOOU-03916/19-42).
V tom případě firma doložila právní titul u zhruba 256 adres z 459 779
a zbytek byl posouzen jako protiprávní. **Důkazní břemeno je celé na
odesílateli.**

Co místo toho: agent skončí u nálezu a **první kontakt udělá člověk.** Veřejnou
odpovědí ve vlákně, kde se problém řeší, přes kontaktní formulář na webu firmy,
nebo účastí ve veřejné zakázce. Telefon na číslo zveřejněné na webu je podle
metodiky ČTÚ měkčí než e-mail, ale ČTÚ za to i tak pokutoval, takže druhá volba.

Jedna praktická věc navíc: zveřejnit na dsak.tech krátké oznámení o zpracování
se seznamem domén, ze kterých agent čte, s účelem a s kontaktem pro námitku.
Přesně tohle čeká EDPB v návrhu pokynů 03/2026 jako náhradu za individuální
informování podle článku 14.

---

## Slepá skvrna, kterou žádný zdroj nezaplní

**Zakázky malého rozsahu na služby do 2 000 000 Kč se nemusí zveřejňovat
vůbec.** To je přesně pásmo, ve kterém je David nejkonkurenceschopnější.
Nejlepší zdroj na světě do něj nevidí.

Z toho plyne, že Hunter není náhrada za obchod, je to jeho doplněk. Kdo od něj
čeká proud zakázek, bude zklamaný. Kdo od něj čeká jeden dobrý tip měsíčně,
dostane ho.

**Práh nastavit brutálně vysoko.** Deset nálezů týdně je selhání, ne úspěch.

---

## Pořadí prací

**1. Agent B, Revize.** 8 až 14 hodin. Žádná registrace, žádné API, žádné
podmínky užití, žádná cena. Postavit první, protože je hotový sám o sobě
a nezávisí na ničem.

**2. Oprava `sw.js`.** Půl hodiny. Bez ní by se druhá etapa tvářila, že funguje,
a nefungovala by.

**3. Agent A, Hunter, jeden zdroj.** Jen Hlídač státu, CPV 72, cena od 25 000
do 2 000 000 Kč, týdně. 10 až 16 hodin. Zkouška: za dva měsíce aspoň jeden
nález, na který bych opravdu odpověděl.

**4. Další zdroje** jen tehdy, když zkouška v bodě 3 projde. RES na nové firmy,
Registr smluv na ceny, RSS do Termínů.

---

## Tři věci k rozhodnutí

1. **Vercel Hobby je podle vlastní dokumentace jen pro nekomerční osobní
   použití**, ale Papayai řídí zakázky s.r.o. Riziko je na úrovni účtu, projeví
   se bez varování. Pro stojí 20 USD za člena a měsíc, tedy asi 455 Kč.
2. **Je repozitář `dsakapp` veřejný, nebo privátní?** Mění to, jestli se platí
   minuty v Actions.
3. **`hori()` dnes vrací čtyři druhy upozornění, ne tři.** Vlastní komentář
   slibuje tři důvody, kvůli kterým smí appka zazvonit, a ticho u nabídky je
   čtvrtý. Buď se vyndá, nebo se zásada přepíše. Nechat to rozporné je horší
   než obojí.

## Co ještě chybí v datech

Nález R13 (sleva proti vlastnímu ceníku) se nedá spočítat, protože **appka
nezná ceník**. Rozdíly jsou přitom velké: web 12 000 proti 24 000 Kč,
agenti 25 000 proti 48 000 Kč, školení 12 000 proti 18 000 Kč, konzultace
1 200 proti 1 800 Kč. Dvě různé ceny na dvou místech je samo o sobě nález.
Ceník patří do nastavení, ne do kódu.
