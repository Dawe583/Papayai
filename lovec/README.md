# Lovec

Agent, který jednou týdně projde veřejné zdroje a najde zakázky, na které
by se dalo odpovědět. Běží venku v GitHub Actions, ne v appce. Do appky
vstupuje jedním souborem, `nalezy.json` v kořeni repozitáře, a to jen
jedním směrem dovnitř. Z telefonu neodejde ani bajt.

Návrh je v `docs/09-agent.md`, oddíl "Agent A, Lovec". V týhle etapě stojí
jediný zdroj: Hlídač státu, CPV 72, cena od 25 000 do 2 000 000 Kč.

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

## Jak to běží

Čtyři procesy, čtyři různá oprávnění. To je na celém Lovci to nejdůležitější.

| Krok | Soubor | Co dělá | Co má v ruce | Smí do repozitáře |
| --- | --- | --- | --- | --- |
| 1 | `sber.js` | čte API Hlídače státu | token k Hlídači | ne |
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
   aby odkaz vedl kamkoli jinam.
4. **Pisař nevidí surová data.** Běží jako vlastní práce a stahuje si jen
   návrh, který už prošel ověřením. Kontaktní osoby zakázek ani celý cizí
   text u sebe nemá, takže se k jeho modelu nemá co vstříknout.
5. **Validace před zápisem.** Když neprojde cokoli, nezapíše se nic
   a skript skončí nenulovým kódem. Návrhy oslovení projdou stejnou baterií
   jako nadpis a věta: žádné jméno člověka, žádná adresa, žádný odkaz.

## Jak to zapnout

1. **Token k Hlídači státu.** Registrace na
   [hlidacstatu.cz](https://www.hlidacstatu.cz), token je zdarma. Přihlášený
   uživatel ho najde ve svém profilu.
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

Nepotřebuje síť, token ani klíč. Podstrčí uloženou ukázkovou odpověď
(`lovec/vzorek/hlidac.json`) a podstrčený model, projde celý řetěz včetně
validace a zápisu a vypíše tabulku kontrol. Píše jen do `lovec/data/`,
`nalezy.json` v kořeni nechá být.

Zkouší dvě věci. Poctivý běh ověří, že řetěz projde až na konec a že se
do promptu nedostala zakázka po lhůtě, zakázka pod cenou ani jméno
kontaktní osoby. Útok nasadí model, který poslechl pokyn vstřikovaný do
popisu zakázky, a ověří, že vymyšlené id spadne pod stůl a otrávený text
zastaví validace dřív, než se cokoli zapíše. Poslední část zkouší jednotlivá
pravidla zámku po jednom, protože zámek, u kterého se neví, která západka
drží, je jen kus plechu.

Pisař je v obou půlkách. V poctivé se ověří, že ke každému nálezu přibudou
tři kanály, že do jeho promptu nešel ani řádek surových dat a že nález, u
kterého se návrhy nepovedly, projde bez nich místo aby shodil celý běh.
V útoku se ověří obojí ústí: otrávený text od Pisaře zastaví validace,
a otrávený nález se k Pisařovu modelu vůbec nedostane, protože si Pisař
ověřuje i vstup. Klíč k modelu se přitom nepředává ani omylem, takže se
běh nasucho nemá jak dostat na síť.

Datumy ve vzorku jsou zapsané jako `{den:+40}` a přepočítávají se proti
dnešku, stejně jako osivo v `preview/data.js`. Vzorek proto nezestárne.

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
s obrazovkou, která soubor čte.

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
| Haiku, protřídění všeho | asi 1 Kč |
| Opus, posudek deseti kandidátů | asi 2 Kč |
| Opus, návrhy oslovení | asi 1 Kč za nález, většina týdnů 0 Kč |
| GitHub Actions | 4 minuty, ve free tieru zdarma |
| **Měsíčně** | **asi 17 Kč** |
| **Ročně** | **asi 200 Kč** |

Pisař platí za nález, ne za běh, takže ho drží stejný práh jako všechno
ostatní: týden bez nálezů nestojí nic a týden s pěti je strop.

Návrh v `docs/09-agent.md` počítá s 53 Kč měsíčně, ale to je se všemi
čtyřmi zdroji. Tady běží jeden. Jedna zakázka za 25 000 Kč zaplatí zhruba
125 let provozu v tomhle rozsahu.

Skutečná čísla vypisuje `posud.js` na konci běhu (tokeny vstup, výstup, keš).
Po prvním běhu se dají dosadit místo odhadu.

## Když to najde nesmysl

1. **Jednorázový nesmysl.** Smazat nález z `nalezy.json` a commitnout ručně.
   Příští běh ho může najít znovu, takže když je to opakovaný nesmysl,
   pokračovat bodem 2.
2. **Opakovaný nesmysl.** Zvednout práh v `SYSTEM_POSUDKU` v `posud.js`,
   zúžit filtr (`CENA_OD`, `CPV` v `sber.js`), nebo snížit `POSLEDNICH`.
   Prompt je od toho, aby se v něm hýbalo, schéma ne.
3. **Nesmysl, který by neměl projít vůbec** (jméno člověka, odkaz jinam,
   částka mimo meze). Tohle už zastaví `overit.js` a nic se nezapíše.
   Když se to přesto objeví, chybí pravidlo a patří do `overit.js`, ne do
   promptu. Pravidlo v promptu je prosba, pravidlo v kódu je zámek.
4. **Vypnout.** Actions, Lovec, tři tečky, Disable workflow. Nebo smazat
   tajné klíče. `nalezy.json` zůstane ležet, dokud ho někdo nesmaže ručně.
5. **Kde hledat.** Actions, konkrétní běh, jednotlivé práce. Surová data
   z Hlídače leží v artefaktu tři dny, návrh sedm.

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
`zdroj` a `url`, obojí je ve schématu povinné.

**Limit dotazů.** Strop Hlídače jsou 4 dotazy za sekundu. Lovec dělá jeden
za dvě sekundy, tedy osmkrát pod stropem, a nejvýš čtyři stránky za běh.
Sběr je týdenní a nikam nespěchá, na rozdíl od Hlídače, který obsluhuje
i lidi.

**Agent nesmí skórovat lidi, jen firmy a problémy.** Skórování osob podle
chování otevírá povinnost DPIA podle článku 35 GDPR i debatu o sociálním
skórování podle článku 5 AI Actu. Do modelu proto jde jen vyjmenovaný výčet
polí a kontaktní osoba v něm není.

**Až přibude druhý zdroj:** `robots.txt` a strojově čitelná výhrada podle
§ 39c autorského zákona jsou příkaz, ne doporučení. A argument "beru
z každého webu jen pár záznamů" neobstojí, protože § 90 odst. 4 zakazuje
opakované a systematické užití i nepodstatných částí databáze. Týdně běžící
agent je definičně systematický.

Stojí za to zveřejnit na dsak.tech krátké oznámení o zpracování se seznamem
domén, ze kterých agent čte, s účelem a s kontaktem pro námitku. Přesně to
čeká EDPB v návrhu pokynů 03/2026 jako náhradu za individuální informování
podle článku 14.

## Po prvním ostrém běhu

Bez tokenu se API nedá vyzkoušet, takže tohle je seznam věcí, které se
ověřují až naostro. Všechny jsou na jednom místě, aby se daly opravit
během deseti minut.

- **Názvy polí v odpovědi.** `normalizuj()` v `posud.js` zkouší několik
  variant zápisu (`KonecnaHodnotaBezDPH` i `konecnaHodnotaBezDph`). Když
  API vrací něco jiného, projde filtrem nula zakázek a v logu bude
  "prošlo filtrem 0 z N". Oprava je jeden řádek ve výčtu.
- **Řazení.** `RAZENI = 1` je podle dokumentace nejnovější podle zveřejnění.
- **Odkaz na detail.** `ODKAZ_ZDROJE` v `posud.js` skládá adresu jako
  `hlidacstatu.cz/verejnezakazky/detail/{id}`. Stačí kliknout na první nález.
- **Keš promptu.** Cachování na Haiku potřebuje sdílenou předponu aspoň
  4 096 tokenů. Pod ní se mlčky neprovede a `keš zápis` v logu zůstane nula.
  Systémový prompt je kratší, takže nula je očekávaná odpověď, ne chyba,
  a je to důvod na cache u třídění nespoléhat.
- **Velikost stránky.** `STRAN_NEJVIC = 4`. Když je v logu pořád stejný
  počet zakázek jako strop, filtr propouští moc.

## Co s tím sousedí

- `docs/09-agent.md`, návrh obou agentů a právní rozbor.
- `sw.js` a `vercel.json`, obsluha offline provozu. `/nalezy.json` musí jít
  mimo keš, jinak by se po prvním stažení zamrazil navždy a tvářilo by se
  to, že to funguje.
- `preview/data.js`, datová vrstva appky. Lovec do ní nesahá, appka si
  soubor čte sama.
