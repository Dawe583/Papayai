# Dva agenti, návrh nasazení

Zadání znělo: agent, který venku hledá skutečné problémy lidí, a agent, který
uvnitř hlásí, kde utíkají peníze. Podklady sebrali čtyři agenti 6. 8. 2026,
API si osahali živě, ne z paměti. Zdroje jsou u každého čísla.

> **Volání modelu popsané níž už neplatí doslova.** Lovec nemluví s modelem
> sám, veškeré uvažování i hledání dělá Prime Agent přes `lovec/mozek.js`.
> Rozdělení na Haiku a Opuse, kadence i řády cen zůstaly, způsob volání
> a záruka na tvar odpovědi ne. Aktuální stav je v
> [`13-prime-agent.md`](13-prime-agent.md), ten je nadřazený všude, kde se
> tady mluví o volání modelu. Provozní příručka je v `lovec/README.md`.

---

## Jediné rozhodnutí, ze kterého plyne všechno ostatní

**Nejsou to dva agenti, jsou to dvě různé věci, které se nesmí postavit stejně.**

| | Agent A, Lovec | Agent B, Revize |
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
splatnosti, efektivní hodinovka pod sazbou, ležící nabídka, klient, co platí
pozdě: to je pár desítek řádků výpočtu nad daty, která appka už má.

Model by tu nepřidal nic než závislost na síti, cenu a nutnost poslat data ven.
Proto: **žádný model, žádná síť, běží to offline v telefonu.** Zásady zůstávají
nedotčené v silném čtení, ne jen formálně.

## Nálezy, které jde spočítat hned

Z pětadvaceti prověřených jich čtrnáct stojí za obrazovku. U každého je
podmínka nad daty a cena v korunách. Zkoušené proti ukázkovým datům v `data.js`,
sloupec "na osivu" říká, jestli se nález chytí, nebo správně mlčí.

| # | Nález | Podmínka | Práh | Na osivu |
| --- | --- | --- | --- | --- |
| R1 | Zakázka přeplavala cenu | pevná cena, fáze 4 až 5, hodin >= 8, `cena / hodin < sazba` | 960 Kč/h | mlčí |
| R2 | Typ práce vydělává míň než hodinovka | medián `cena / hodin` podle typu, n >= 3 | pod 0,85 sazby | mlčí, mediány 1 198 až 1 206 Kč |
| R3 | Odhad se soustavně podstřeluje | medián `hodin / odhad`, n >= 5 | >= 1,15 | mlčí, koef 1,00 |
| R4 | Klient platí pozdě | medián zpoždění plateb na klienta, n >= 3 | >= 7 dní | mlčí, medián minus 6 dní |
| R5 | Hotová práce leží nevyfakturovaná | `kFakturaci(z) > 0` a stáří nejstarší hodiny | 5 000 Kč a 21 dní | **chytá**, Topinka 7 200 Kč, 18 dní |
| R6 | Nabídka leží a nafukuje výhled | odeslaná, bez odpovědi | 21 dní | mlčí, MedicalStore 7 dní |
| R7 | Fáze, ve které zakázky umírají | medián pobytu ve fázi, jen ukončené pobyty | n >= 5 | slabý vzorek |
| R8 | Péče bez paušálu, hodiny zdarma | fáze 7 bez paušálu, hodiny na doplacené zakázce | 120 000 Kč/rok odhad | mlčí |
| R9 | Díry v zápisu času | pracovní dny za 28 dní bez zápisu | >= 3 dny | **chytá**, 15 z 20 dnů |
| R10 | Hodiny označené jako neplacené | `fakturovatelne === false` za rok | >= 4 h | mlčí |
| R11 | Přeskočená záloha | pevná cena >= 30 000, fáze 4 až 5, záloha 0 | expozice v Kč | mlčí |
| R12 | Klient se odmlčel | poslední stopa u doplaceného klienta | 120 dní | mlčí, max 5 dní |
| R13 | Sleva proti vlastnímu ceníku | cena pod ceníkovou cenou "od" | za 365 dní | chybí pole, viz níž |
| R14 | Trajektorie limitu DPH | obrat děleno podílem roku | 80 % z 2 000 000 Kč | mlčí, 60 % |

Že jich většina na ukázkových datech mlčí, **není chyba, je to důkaz, že prahy
fungují.** Nález, který svítí vždycky, není nález.

## Čtyři druhy peněz, které se nesmí sčítat

Tohle je nejdůležitější pravidlo celého modulu:

| Druh | Co to je | Do hlavního čísla |
| --- | --- | --- |
| **Ztráta** | peníze, které nedorazí (R10, R13) | **ano** |
| **Posun** | peníze, které dorazí později (R5, R6) | ne |
| **Riziko** | expozice, může a nemusí (R11) | ne |
| **Příležitost** | co není sjednané (R8) | ne |

Hlavní číslo sčítá **jen ztrátu**. Kdyby sčítalo všechno, lže si člověk sám
směrem nahoru, a to je přesně ta chyba, kterou má modul odhalovat.

## Kam to patří v appce

**Vlastní obrazovka Revize, ne přílepek k Výhledu.** Výhled odpovídá na "do kdy
mám z čeho žít" a dívá se dopředu. Revize odpovídá na "proč je to číslo tak
malé" a dívá se dvanáct měsíců zpátky. Dvě velká čísla na jedné obrazovce
porušují typografické pravidlo z `03-design.md`.

- Na Výhledu jeden rytý řádek pod pipeline: `Revize, 3 nálezy, 41 200 Kč ročně`.
  Je to typografie, ne karta, takže rozpočet vystouplé plochy zůstává netknutý.
- Seznam nálezů bez jediného vystouplého předmětu, řádky dělí vlasové linky.
- Jeden vystouplý předmět si nech na detail nálezu, kde je tlačítko akce.
- Hlavní číslo je **odometr, ne klapky.** Klapky patří Kase a ta je v appce jedna.
- **Nejvýš pět nálezů na obrazovce.** Šestý znamená, že jsou špatně prahy.

## Kdy agent mlčí

- Vzorcový nález (R2, R3, R4, R7, R9) potřebuje aspoň dva nezávislé případy
  a minimální vzorek.
- Kusový nález (R1, R5, R6, R11) potřebuje stáří aspoň 14 dní a částku
  aspoň 10 000 Kč.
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

# Agent A, Lovec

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

## Bezpečnost, ta nejvážnější věc

Agent čte stránky, které psal někdo cizí, a zároveň má v prostředí token se
zápisem do repozitáře. To je učebnicová kombinace pro vstřikování promptu.

Obrana, tři pravidla, všechna povinná:

1. **Proces, který čte web, nesmí být proces, který commituje.** Dva kroky,
   dvě oprávnění.
2. Model vrací **strukturovaný JSON proti pevnému schématu**, nic jiného.
   Schéma už ale nevynucuje poskytovatel: přes Prime Agenta jde do promptu
   a tvar odpovědi ověřuje `lovec/mozek.js` sám, s opravnými pokusy. Záruka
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
Agent, a to z jednoho místa, `lovec/mozek.js`. Přibyly dva kroky, které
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

Z toho plyne, že Lovec není náhrada za obchod, je to jeho doplněk. Kdo od něj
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

**3. Agent A, Lovec, jeden zdroj.** Jen Hlídač státu, CPV 72, cena od 25 000
do 2 000 000 Kč, týdně. 10 až 16 hodin. Zkouška: za dva měsíce aspoň jeden
nález, na který bych opravdu odpověděl.

**4. Další zdroje** jen tehdy, když zkouška v bodě 3 projde. RES na nové firmy,
Registr smluv na ceny, RSS do Termínů.

---

## Tři věci k rozhodnutí

1. **Vercel Hobby je podle vlastní dokumentace jen pro nekomerční osobní
   použití**, ale QuantX řídí zakázky s.r.o. Riziko je na úrovni účtu, projeví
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
