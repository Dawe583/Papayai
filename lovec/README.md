# Lovec

Agent, který jednou týdně projde veřejné zdroje a najde zakázky, na které
by se dalo odpovědět. Běží venku v GitHub Actions, ne v appce. Do appky
vstupuje jedním souborem, `nalezy.json` v kořeni repozitáře, a to jen
jedním směrem dovnitř. Z telefonu neodejde ani bajt.

Návrh je v `docs/09-agent.md`, oddíl "Agent A, Lovec". V týhle etapě čte
Lovec čtyři zdroje: Hlídač státu na zakázky, RES ČSÚ na nové firmy, registr
smluv na ceny a pět RSS feedů na termíny.

## Co Lovec je a co není

Není to náhrada za obchod, je to jeho doplněk. Zakázky malého rozsahu na
služby do 2 000 000 Kč se nemusí zveřejňovat vůbec, a to je přesně pásmo,
ve kterém je David nejkonkurenceschopnější. Nejlepší zdroj na světě do něj
nevidí.

**Kdo čeká proud zakázek, bude zklamaný. Kdo čeká jeden dobrý tip měsíčně,
dostane ho.** Práh je proto nastavený brutálně vysoko: většina týdnů má
skončit prázdným seznamem a deset nálezů týdně je selhání, ne úspěch.

Nález nikdy nezvoní. Notifikace jsou v appce tři (peníze po splatnosti,
spadlá služba, slib do 24 hodin) a nález mezi ně nepatří. Člověk se o něm
dozví tím, že obrazovku otevře.

## Čtyři zdroje

| Zdroj | Co dá | Kam to jde | Kolik dotazů za běh |
| --- | --- | --- | --- |
| **Hlídač státu** | veřejné zakázky, CPV 72, od 25 000 do 2 000 000 Kč | nálezy do `nalezy.json` | nejvýš 4, jeden za dvě sekundy |
| **RES ČSÚ** | firmy, které v Plzeňském kraji vznikly za poslední měsíc | zatím jen surová data | 1, a jen když se soubor od minule změnil |
| **Registr smluv** | co stát za tuhle práci platí, medián podle kategorie | zatím jen surová data | 2, dump nejvýš jednou za měsíc |
| **RSS pěti webů** | nové povinnosti s datem | zatím jen surová data | 5, jeden za dvě sekundy |

**Do appky zatím vstupuje jen první z nich.** Zbylé tři nesou podklad, ne
poptávku: nová firma není zakázka, cena ve smlouvě není zakázka a článek
o povinnosti není zakázka. Jejich cesta na obrazovku vede přes `schema.json`,
tedy přes smlouvu s appkou, a to je vlastní krok, ne vedlejší účinek tohohle.
Do té doby leží jejich výsledek v `lovec/data/surove.json` a v artefaktu
běhu, kde se dá přečíst očima.

Nejblíž má RSS: obrazovka Termíny (`preview/moduly/70-terminy.js`) dnes
kreslí sedm řádků psaných v kódu a tenhle zdroj je přesně to, čím se dají
doplnit. Chybí k tomu druhý soubor vedle `nalezy.json` a jeho schéma.

### Co který zdroj nesmí

Tohle není kosmetika, tohle je důvod, proč jsou zdroje napsané tak, jak jsou.

- **RES vede i fyzické osoby podnikající** a jejich obchodní jméno je jméno
  člověka. Zahazují se hned při čtení řádku podle kódu právní formy, takže
  se do paměti nedostanou vůbec. Když sloupec s právní formou chybí, neuloží
  se jméno u nikoho a zůstane jen IČO: radši seznam čísel než seznam lidí.
- **Kdo si stáhne dump registru smluv, stává se podle GDPR správcem.** Dumpy
  nesou jména podepsaných a schvalujících osob, adresy i kontakty. Lovec
  proto dump nikdy neukládá na disk, streamuje ho a zahazuje, a ven z něj
  pouští jen agregát: kategorii práce, částku, datum, odkaz a IČO dodavatele.
  Text předmětu slouží jen k zařazení do kategorie a hned se zapomene.
  Dodavatel je číslo, ne jméno, protože IČO má i fyzická osoba podnikající.
- **Z feedů se ukládá nadpis, odkaz a dvě data.** Jméno autora nikdy, perex
  nikdy. Perex se čte jen proto, aby se v něm našlo datum účinnosti.
- **Pomlčka se z cizího textu vyhazuje** už při čtení. Nadpis z feedu se na
  obrazovce čte jako můj a zásada zadavatele platí i na něj.

## Jak to běží

Čtyři procesy, čtyři různá oprávnění. To je na celém Lovci to nejdůležitější.
Ověření je pátý krok, ale běží ve stejné práci jako zápis.

| Krok | Soubor | Co dělá | Co má v ruce | Smí do repozitáře |
| --- | --- | --- | --- | --- |
| 1 | `sber.js` a `zdroje/` | čte čtyři veřejné zdroje | token k Hlídači | ne |
| 2 | `posud.js` | Haiku protřídí, Opus posoudí | klíč k modelu | ne |
| 3 | `pisar.js` | dopíše návrhy oslovení | klíč k modelu | ne |
| 4 | `overit.js` | ověří návrh proti schématu | nic | ne |
| 5 | `zapis.js` | zapíše `nalezy.json` | nic | ano |

Agent čte stránky, které psal někdo cizí. Kdyby ten samý proces měl token
se zápisem do repozitáře, stačilo by do popisu zakázky napsat pokyn pro
agenta a on by si ho sám odnesl do commitu. Rozdělení to rozpojuje:
do poslední práce se nedostane ani řádek cizího textu, jen návrh, který
prošel schématem.

Pět zámků, každý drží sám o sobě:

1. **Model přispívá jen textem**, nadpisem, větou a návrhy oslovení. Id,
   částka, odkaz i lhůta se berou ze zdrojového záznamu. Co model nevymýšlí,
   to nemůže vymyslet špatně.
2. **Nález s neznámým id se zahodí.** Křížová kontrola proti staženým datům
   znamená, že model nemá jak vyrobit nález z ničeho.
3. **Odkaz skládá kód** z id zakázky a musí vést na `hlidacstatu.cz`.
   Je to zároveň povinné uvedení zdroje podle licence a zámek proti tomu,
   aby odkaz vedl kamkoli jinam. Stejně tak odkaz na firmu skládá kód z IČO
   a odkaz na smlouvu z id smlouvy.
4. **Pisař nevidí surová data.** Běží jako vlastní práce a stahuje si jen
   návrh, který už prošel ověřením. Kontaktní osoby zakázek ani celý cizí
   text u sebe nemá, takže se k jeho modelu nemá co vstříknout.
5. **Validace před zápisem.** Když neprojde cokoli, nezapíše se nic
   a skript skončí nenulovým kódem. Návrhy oslovení projdou stejnou baterií
   jako nadpis a věta: žádné jméno člověka, žádná adresa, žádný odkaz.

### Jak se zdroje řetězí

`sber.js` je jen řetěz. Čtení samo je ve čtyřech souborech v `lovec/zdroje/`
a všechny vypadají stejně, aby je šlo volat v cyklu:

```
jmeno            klíč do výstupu
nazev            jak se zdroj jmenuje česky
licence          pod čím jsou data
uvedeniZdroje    věta, která musí jít s daty dál
povinny          viz níž
limit            { strop, dotazuZaBeh, prodlevaMs }
seber(prostredi) vrátí { polozky, dotazu, ...vlastní pole }

prostredi = { dnes, den, posun(dnu), stahni, pamet, token }
```

Tvar položky si určuje zdroj sám, protože každý nese jinou věc. Společné je
jedno pravidlo a platí tvrdě: **u každé položky je zdrojová URL a datum.**
Jediná výjimka je Hlídač, jehož záznamy jdou dál syrové a odkaz k nim skládá
až `posud.js` z id zakázky. Není to nedodělek, je to zámek: model tak nemá
jak odkaz změnit.

Výstup je jeden soubor, ve kterém má každý zdroj svůj oddíl, a nahoře jsou
navíc vyzvednuté zakázky z Hlídače, protože přesně to čte `posud.js`:

```json
{
  "verze": 2,
  "stazeno": "2026-08-10T04:19:00.000Z",
  "uvedeniZdroju": ["Data: Hlídač státu, https://www.hlidacstatu.cz", "..."],
  "chybejici": [{ "jmeno": "res", "nazev": "RES ČSÚ", "duvod": "ČSÚ vrátil 503" }],
  "zdroje": { "hlidac": {}, "res": {}, "smlouvy": {}, "rss": {} },
  "zaznamy": []
}
```

### Když zdroj spadne

**Spadlý zdroj nesmí položit celý běh.** Když se RES nepodaří stáhnout,
Lovec doběhne s tím, co má, napíše do logu i do `chybejici`, který zdroj
chyběl, a řetěz jde dál až na zápis.

**Jeden zdroj je jiný.** Zakázky vede jenom Hlídač, takže běh bez něj by
došel na konec s prázdným seznamem, a prázdný seznam se zapisuje: smazal by
nálezy, které minulý týden platily. Proto je Hlídač označený jako povinný
a jeho výpadek běh ukončí dřív, než se cokoli přepíše. Starý `nalezy.json`
zůstane ležet.

Uvnitř RSS platí to samé o patro níž: jeden rozbitý feed z pěti se
poznamená a zbylé čtyři se přečtou. Teprve když spadnou všechny, spadne
celý zdroj.

### Paměť mezi běhy

Dva zdroje se počítají na stovky megabajtů a mění se dvakrát měsíčně, takže
by polovina týdenních běhů stahovala to samé. Pamatují si proto `Last-Modified`
a otisk dumpu v `lovec/data/zdroje-stav.json`:

- RES posílá `If-Modified-Since` a na 304 nestáhne ani bajt. Kdyby server
  podmíněný dotaz ignoroval a poslal tělo, zdroj to pozná z hlavičky
  a proud zruší dřív, než začne téct.
- Registr smluv si pamatuje měsíc a otisk sha1. Uzavřený měsíc se stejným
  otiskem se podruhé nestahuje, rozdělaný ano, protože se doplňuje.
- Feedy si pamatují `ETag`, takže nezměněný feed odpoví 304.

**Bez paměti se nic nerozbije, jen se stahuje zbytečně.** V GitHub Actions
je každý běh čistý stroj, takže aby paměť přežila, musí ji držet keš, viz
níž.

### Co ještě chybí ve workflow

`.github/workflows/lovec.yml` je z etapy s jedním zdrojem a tahle změna na
něj nesahá. Než se čtyři zdroje pustí naostro, patří do něj dvě věci:

1. **Keš na `lovec/data/zdroje-stav.json`** v práci `sber` (`actions/cache`,
   klíč třeba `lovec-stav`). Bez ní si Lovec nemá kde pamatovat, co už četl,
   a stahuje 541 MB každý týden místo dvakrát za měsíc.
2. **Vyšší `timeout-minutes` u práce `sber`.** Deset minut stačilo na jedno
   API, ne na 541 MB z ČSÚ a 125 MB z registru smluv. Třicet je bezpečné.

Do té doby se dá běh omezit proměnnou `LOVEC_ZDROJE`, třeba
`LOVEC_ZDROJE=rss`. Povinný zdroj z výběru vypadnout nemůže.

## Jak to zapnout

1. **Token k Hlídači státu.** Registrace na
   [hlidacstatu.cz](https://www.hlidacstatu.cz), token je zdarma. Přihlášený
   uživatel ho najde ve svém profilu. Ostatní tři zdroje token nepotřebují.
2. **Klíč k modelu.** [console.anthropic.com](https://console.anthropic.com),
   API keys.
3. **Uložit obojí jako tajné klíče repozitáře.** Settings, Secrets and
   variables, Actions, New repository secret:
   - `HLIDAC_TOKEN`
   - `ANTHROPIC_API_KEY`

   Do souborů v repozitáři nepatří ani jeden, a to ani do soukromého.
4. **Zapnout workflow.** Soubor `.github/workflows/lovec.yml` běží sám každé
   pondělí ráno. Ručně jde spustit v Actions, Lovec, Run workflow.
5. **Zkontrolovat první ostrý běh.** Co hledat, je v oddílu "Po prvním
   ostrém běhu" níž.

Bez tajných klíčů se nic nestane, jen sběr skončí hláškou, že chybí token,
a další kroky se nespustí. Starý `nalezy.json` zůstane ležet a appka se
chová dál stejně.

## Běh nasucho

```
node lovec/nasucho.js
```

Nepotřebuje síť, token ani klíč. Podstrčené je jen to, co je za hranicí
procesu: síť, model a paměť mezi běhy. Všechno ostatní je ten samý kód,
který poběží naostro, včetně čtení CSV po kusech a rozbalení gzipu.

Ukázkové odpovědi jsou v `lovec/vzorek/`:

| Soubor | Co je uvnitř |
| --- | --- |
| `hlidac.json` | odpověď API se sedmi zakázkami, jedna z nich nese vstřikovaný pokyn |
| `res.csv` | osm řádků RES, projít mají čtyři |
| `smlouvy-index.xml` | tři dumpy, vyhrát má nejnovější, který není z budoucnosti |
| `smlouvy-dump.xml` | sedm smluv i s osobními údaji, zařadit se má pět |
| `rss-clanky.xml` | šest článků ve tvaru RSS, projít mají tři |
| `rss-atom.xml` | dva články ve tvaru Atom, projít má jeden |

Zkouší se čtyři věci. **Sběr** ověří, že všechny čtyři zdroje přečtou svoje
data, že drží limit dotazů, že u každé položky je URL a datum, a hlavně že
do výstupu neprošlo nic, co tam nesmí: fyzická osoba z RES, jméno a e-mail
z dumpu smluv, autor a perex z feedu, pomlčka odkudkoli. Zvlášť se zkouší,
že spadlý zdroj běh nepoloží a povinný zdroj naopak ano, že se soubor
podruhé nestahuje a že server, který podmíněný dotaz ignoruje, stejně
541 MB nepošle.

**Poctivý běh** ověří, že řetěz projde až na konec a že se do promptu
nedostala zakázka po lhůtě, zakázka pod cenou, jméno kontaktní osoby ani
položka z ostatních tří zdrojů. **Útok** nasadí model, který poslechl pokyn
vstřikovaný do popisu zakázky, a ověří, že vymyšlené id spadne pod stůl
a otrávený text zastaví validace dřív, než se cokoli zapíše. Poslední část
zkouší jednotlivá pravidla zámku po jednom, protože zámek, u kterého se neví,
která západka drží, je jen kus plechu.

Pisař je v obou půlkách. V poctivé se ověří, že ke každému nálezu přibudou
tři kanály, že do jeho promptu nešel ani řádek surových dat a že nález, u
kterého se návrhy nepovedly, projde bez nich místo aby shodil celý běh.
V útoku se ověří obojí ústí: otrávený text od Pisaře zastaví validace,
a otrávený nález se k Pisařovu modelu vůbec nedostane, protože si Pisař
ověřuje i vstup. Klíč k modelu se přitom nepředává ani omylem, takže se
běh nasucho nemá jak dostat na síť.

Datumy ve vzorcích jsou zapsané jako `{den:+40}`, `{denCesky:+40}`
a `{denSlovy:+40}` a přepočítávají se proti dnešku, stejně jako osivo
v `preview/data.js`. Vzorky proto nezestárnou. Pomlčka je ve vzorku
zapsaná jako `{pomlcka}`, aby ji soubor sám nenesl a přesto šlo ověřit,
že ji zdroj z cizího textu vyhodí.

Píše jen do `lovec/data/`, `nalezy.json` v kořeni nechá být.

## Co Lovec zapisuje

```json
{
  "verze": 2,
  "vzniklo": "2026-08-06",
  "nalezy": [
    {
      "id": "z-2026-0001",
      "nadpis": "Web knihovny v Rokycanech",
      "veta": "Rozsah na šest týdnů sedí na jednoho člověka, pozor na přístupnost podle vyhlášky.",
      "castka": 180000,
      "zdroj": "Hlídač státu",
      "url": "https://www.hlidacstatu.cz/verejnezakazky/detail/z-2026-0001",
      "do": "2026-09-15",
      "navrhy": {
        "formular": { "text": "Dobrý den, ..." },
        "linkedin": { "text": "Dobrý den, ..." },
        "telefon": { "text": "Kdo volá a odkud o zakázce vím ..." }
      }
    }
  ]
}
```

Závazný tvar je v `lovec/schema.json`. Kdo ho mění, mění smlouvu
s obrazovkou, která soubor čte. **Přibytí tří zdrojů na něm nezměnilo nic**,
protože nálezy dál plynou z jediného z nich: pole `zdroj` má v seznamu jen
Hlídač a `url` musí vést na `hlidacstatu.cz`.

**Návrhy jsou volitelné.** Nález bez nich je v pořádku a appka místo nich
nabídne šablonu ze zařízení. Verzi na dvojku zvedá `pisar.js`, appka umí
číst i starou jedničku bez návrhů.

**Kanály jsou tři a e-mail mezi nimi není.** Kontaktní formulář, zpráva na
LinkedIn, osnova telefonátu. Proč zrovna tyhle a proč ne e-mail, je níž
v oddílu Právo. Odesílá vždycky člověk, Lovec ani appka nikdy nic neposílají.

**Do souboru nikdy nepatří jméno konkrétního člověka, jen firma a popis.**
Soubor visí na veřejné adrese a kdokoli s odkazem uvidí, které firmy David
sleduje. Nezuhodnutelné jméno souboru je zatemnění, ne bezpečnost. Validace
proto odmítne text, ve kterém je akademický titul, e-mail, telefon nebo
odkaz. Firma pojmenovaná po člověku je firma a projde správně.

Když soubor není, je rozbitý nebo je appka offline, obrazovka se chová,
jako by nálezy nebyly. Prázdno je stav, ne chyba.

Prázdný výsledek se zapisuje, aby staré nálezy zmizely. Neúspěšný běh se
nezapisuje vůbec, aby zůstalo ležet to, co platilo minule. Když jsou nálezy
stejné jako minule, `zapis.js` soubor nechá být a nevznikne commit.

## Kolik to stojí

Odhad na jeden týdenní běh, ne účet:

| Položka | Odhad |
| --- | --- |
| Hlídač státu | 0 Kč, token je zdarma |
| RES ČSÚ, registr smluv, feedy | 0 Kč, otevřená data |
| Haiku, protřídění všeho | asi 1 Kč |
| Opus, posudek deseti kandidátů | asi 2 Kč |
| Opus, návrhy oslovení | asi 1 Kč za nález, většina týdnů 0 Kč |
| GitHub Actions | 4 minuty, ve free tieru zdarma |
| **Měsíčně** | **asi 17 Kč** |
| **Ročně** | **asi 200 Kč** |

Tři nové zdroje nestojí korunu, stojí čas a data: 541 MB z ČSÚ dvakrát
měsíčně a 125 MB z registru smluv jednou měsíčně. Proto ta paměť mezi běhy
a proto vyšší časový strop u práce `sber`. Peníze zůstávají skoro celé
u modelu.

Pisař platí za nález, ne za běh, takže ho drží stejný práh jako všechno
ostatní: týden bez nálezů nestojí nic a týden s pěti je strop.

Návrh v `docs/09-agent.md` počítá s 53 Kč měsíčně se všemi čtyřmi zdroji.
Cena vyšla níž, protože tři z nich se modelu vůbec neukazují. Jedna zakázka
za 25 000 Kč zaplatí zhruba 125 let provozu v tomhle rozsahu.

Skutečná čísla vypisuje `posud.js` na konci běhu (tokeny vstup, výstup, keš).
Po prvním běhu se dají dosadit místo odhadu.

## Když to najde nesmysl

1. **Jednorázový nesmysl.** Smazat nález z `nalezy.json` a commitnout ručně.
   Příští běh ho může najít znovu, takže když je to opakovaný nesmysl,
   pokračovat bodem 2.
2. **Opakovaný nesmysl.** Zvednout práh v `SYSTEM_POSUDKU` v `posud.js`,
   zúžit filtr (`CENA_OD`, `CPV` v `zdroje/hlidac.js`), nebo snížit
   `POSLEDNICH`. Prompt je od toho, aby se v něm hýbalo, schéma ne.
3. **Nesmysl, který by neměl projít vůbec** (jméno člověka, odkaz jinam,
   částka mimo meze). Tohle už zastaví `overit.js` a nic se nezapíše.
   Když se to přesto objeví, chybí pravidlo a patří do `overit.js`, ne do
   promptu. Pravidlo v promptu je prosba, pravidlo v kódu je zámek.
4. **Nesmysl v podkladu** (firma, cena, termín). Filtry jsou v tom zdroji,
   kterého se to týká, a každý má svoje meze nahoře v souboru: `KRAJ`
   a `OKNO_DNU` v `res.js`, `KATEGORIE` a cenové pásmo v `smlouvy.js`,
   `SLOVA` v `rss.js`.
5. **Vypnout.** Actions, Lovec, tři tečky, Disable workflow. Nebo smazat
   tajné klíče. `nalezy.json` zůstane ležet, dokud ho někdo nesmaže ručně.
6. **Kde hledat.** Actions, konkrétní běh, jednotlivé práce. Surová data
   leží v artefaktu tři dny, návrh sedm.

## Právo

Tohle není doporučení, tohle je hranice.

**Cold e-mail z nálezu je protiprávní.** § 7 odst. 2 zákona 480/2004 Sb.
vyžaduje předchozí souhlas a § 2 téhož zákona zahrnuje pod pojem uživatel
i právnické osoby. Ani `info@firma.cz` není volná adresa. Legální varianta
prvního oslovení e-mailem bez souhlasu neexistuje. Pokuta až 10 000 000 Kč,
precedent 6 000 000 Kč, důkazní břemeno celé na odesílateli.

**Agent proto končí u návrhu a odeslat ho musí člověk.** Účastí ve
veřejné zakázce, přes kontaktní formulář na webu firmy, nebo veřejnou
odpovědí ve vlákně, kde se problém řeší. Telefon na číslo zveřejněné na
webu je podle metodiky ČTÚ měkčí než e-mail, ale ČTÚ za to i tak pokutoval,
takže druhá volba.

Pisař na tomhle nic nemění, jen ušetří psaní. Ke každému nálezu dopíše text
do kontaktního formuláře, zprávu na LinkedIn a osnovu hovoru, tedy přesně
ty tři cesty a žádnou čtvrtou. E-mail mezi kanály není, schéma pro něj nemá
místo a validace nepustí e-mailovou adresu ani doprostřed věty. Odeslání
dělá vždycky člověk: Lovec ani appka nikdy nic neodesílají a nemají čím.

**Uvedení zdroje.** Data z Hlídače státu jsou pod licencí CC BY 3.0, tedy
s povinným uvedením zdroje a funkčním odkazem. Každý nález proto nese
`zdroj` a `url`, obojí je ve schématu povinné. Ostatní tři zdroje nesou
uvedení zdroje v `uvedeniZdroju` v surových datech a půjde s nimi dál,
až se z nich něco dostane na obrazovku.

**Osobní údaje v dumpu registru smluv.** Kdo si dump stáhne, stává se podle
GDPR správcem se všemi povinnostmi. Lovec ho proto neukládá na disk, drží
jen agregáty a nikdy ne jméno ani kontakt. Podrobně je to v oddílu
"Co který zdroj nesmí" výš a v hlavičce `zdroje/smlouvy.js`.

**Limit dotazů.** Strop Hlídače jsou 4 dotazy za sekundu. Lovec dělá jeden
za dvě sekundy, tedy osmkrát pod stropem, a nejvýš čtyři stránky za běh.
U ostatních zdrojů žádný strop vypsaný není, a prodleva tam přesto je: RES
jeden dotaz za běh, registr smluv dva, feedy pět po dvou sekundách. Sběr
je týdenní a nikam nespěchá, na rozdíl od serverů, které obsluhují i lidi.

**Robots a strojově čitelná výhrada.** `robots.txt` a výhrada podle § 39c
autorského zákona jsou příkaz, ne doporučení. A argument "beru z každého
webu jen pár záznamů" neobstojí, protože § 90 odst. 4 zakazuje opakované
a systematické užití i nepodstatných částí databáze. Týdně běžící agent je
definičně systematický. Proto Lovec čte jen to, co je publikované ke
strojovému čtení: API s tokenem, otevřená data ve dvou případech a RSS
feedy, které vydavatel zveřejňuje právě proto, aby je četl stroj. Na
stránky článků nechodí a představuje se jménem a doménou.

**Agent nesmí skórovat lidi, jen firmy a problémy.** Skórování osob podle
chování otevírá povinnost DPIA podle článku 35 GDPR i debatu o sociálním
skórování podle článku 5 AI Actu. Do modelu proto jde jen vyjmenovaný výčet
polí a kontaktní osoba v něm není. Ze stejného důvodu vypadávají fyzické
osoby z RES a jména z registru smluv.

**Oznámení o zpracování.** Stojí za to zveřejnit na dsak.tech krátké
oznámení se seznamem domén, ze kterých agent čte, s účelem a s kontaktem pro
námitku. Domény jsou teď čtyři plus pět feedů, tedy: `api.hlidacstatu.cz`,
`opendata.czso.cz`, `data.smlouvy.gov.cz`, `podnikatel.cz`, `mesec.cz`,
`root.cz`, `lupa.cz`, `zive.cz`. Přesně tohle čeká EDPB v návrhu pokynů
03/2026 jako náhradu za individuální informování podle článku 14.

## Po prvním ostrém běhu

Bez tokenu a bez sítě se API nedá vyzkoušet, takže tohle je seznam věcí,
které se ověřují až naostro. Všechny jsou na jednom místě, aby se daly
opravit během deseti minut. Vzorky v `lovec/vzorek/` jsou postavené podle
dokumentace, ne podle živé odpovědi, takže se tvar může lišit.

**Hlídač státu**

- **Názvy polí v odpovědi.** `normalizuj()` v `posud.js` zkouší několik
  variant zápisu (`KonecnaHodnotaBezDPH` i `konecnaHodnotaBezDph`). Když
  API vrací něco jiného, projde filtrem nula zakázek a v logu bude
  "prošlo filtrem 0 z N". Oprava je jeden řádek ve výčtu.
- **Řazení.** `RAZENI = 1` je podle dokumentace nejnovější podle zveřejnění.
- **Odkaz na detail.** `ODKAZ_ZDROJE` v `posud.js` skládá adresu jako
  `hlidacstatu.cz/verejnezakazky/detail/{id}`. Stačí kliknout na první nález.
- **Velikost stránky.** `STRAN_NEJVIC = 4`. Když je v logu pořád stejný
  počet zakázek jako strop, filtr propouští moc.

**RES ČSÚ**

- **Názvy sloupců v hlavičce.** `SLOUPCE` v `zdroje/res.js` zkouší varianty
  (`DDATVZN`, `OKRESLAU` a pár dalších). Když sloupec s datem vzniku nebo
  s okresem chybí, zdroj skončí hláškou a běh jde dál bez něj, takže se to
  pozná z `chybejici`.
- **Tvar data a kódu okresu.** Čeká se ISO nebo `D. M. RRRR` a okres jako
  `CZ032x`. Když projde nula firem a řádků byly dva miliony, je chyba tady.
- **`Last-Modified`.** Když ho ČSÚ neposílá, paměť nemá o co se opřít
  a soubor se stáhne každý týden. Pozná se podle `zmeneno: null` ve výstupu.
- **Odkaz na subjekt.** `ODKAZ_SUBJEKTU` skládá adresu jako
  `ares.gov.cz/ekonomicke-subjekty/res/{ico}`. Stačí kliknout na první firmu.

**Registr smluv**

- **Jména prvků v dumpu.** `agregatZeZaznamu()` čte `predmet`,
  `hodnotaBezDph`, `datumUzavreni` a `odkaz`. Když se tvar liší, zařadí se
  nula smluv a v souhrnu bude prázdno.
- **Který subjekt je dodavatel.** Bere se první IČO ze smluvní strany,
  a když dump smluvní stranu takhle pojmenovanou nemá, druhé IČO v pořadí.
  Je to odhad tvaru, ne jistota. Stačí porovnat pár IČO s detailem smlouvy.
- **Přípona dumpu.** Kód zvládne `.xml` i `.xml.gz`. Když index nabízí něco
  třetího, pozná se to z hlášky "dump vrátil".
- **Kategorie.** `KATEGORIE` je hrubé síto podle slov v předmětu. Když je
  v souhrnu pod jednou kategorií půlka státu, patří slovo pryč.

**Feedy**

- **Podmíněný dotaz.** Když feed neposílá `ETag` ani `Last-Modified`, čte se
  celý každý týden. Nevadí to, je to pár kilobajtů.
- **Kolik toho projde.** Filtr je úzký schválně: povinnost a datum, které
  teprve přijde. Nula termínů za týden je očekávaná odpověď, ne chyba.
  Podezřelé je, až jich bude pět z každého feedu.

**Actions**

- **Čas práce `sber`.** S 541 MB a 125 MB se deset minut nemusí stihnout,
  viz "Co ještě chybí ve workflow".
- **Keš promptu.** Cachování na Haiku potřebuje sdílenou předponu aspoň
  4 096 tokenů. Pod ní se mlčky neprovede a `keš zápis` v logu zůstane nula.
  Systémový prompt je kratší, takže nula je očekávaná odpověď, ne chyba,
  a je to důvod na cache u třídění nespoléhat.

## Co s tím sousedí

- `docs/09-agent.md`, návrh obou agentů, právní rozbor a tabulka zdrojů,
  které prošly.
- `lovec/zdroje/`, čtení jednotlivých zdrojů. Kdo přidává pátý, přidává
  soubor sem a jeden řádek do `ZDROJE` v `sber.js`.
- `sw.js` a `vercel.json`, obsluha offline provozu. `/nalezy.json` musí jít
  mimo keš, jinak by se po prvním stažení zamrazil navždy a tvářilo by se
  to, že to funguje.
- `preview/data.js`, datová vrstva appky. Lovec do ní nesahá, appka si
  soubor čte sama.
- `preview/moduly/70-terminy.js`, obrazovka Termíny. Zdroj `rss.js` je pro
  ni palivo, ale cesta k ní zatím nevede, viz "Čtyři zdroje".
