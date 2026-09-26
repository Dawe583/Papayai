# Lead automatizace od Maxe: kde to má běžet

Zadání Davida z 31. srpna 2026, doslova:

> "Dale potom zkus nějakým způsobem připravit kod, nebo jen plan na ty
> leadakutomatization od max-hhruby, aby to mohlo bezet v te me aplikaci,
> nebo někde v cloudů, to pravé zkus nějak vymyslet, ale zatím
> neprogramovat."

Tenhle dokument je tedy plán, ne kód. Nesahá se v něm na `preview/`,
`hunter/`, `tym/` ani na sestavené soubory a nevzniká z něj ani jeden
spustitelný řádek. Tvary dat a pár řádků pseudokódu uvnitř jsou popis,
ne implementace.

Dokument má pořadí, ve kterém se rozhodovalo: nejdřív co se o nástroji
dá doložit, pak co o něm neví nikdo, pak tři cesty s cenou, pak
doporučení a nakonec otázky, na které si neodpovím sám.

---

## 1. Repozitář je nalezený a NENÍ přečtený

Tohle je první a nejdůležitější věta celého dokumentu, protože všechno
za ní má jinou váhu podle toho, jestli se čte, nebo odhaduje.

Jméno ze zadání, `max-hhruby`, na GitHubu neexistuje. Skutečný vlastník
se píše `MaxHruby` a repozitář `LAuotomation`, i s tím překlepem
uprostřed. Nenašel se hádáním: stojí od 24. srpna v našem vlastním
repozitáři na dvou místech, v hlavičce `preview/moduly/96-lautomation.js`
a v `tym/repa.txt`.

Co jsem zkusil a co to vrátilo, doslova:

| pokus | odpověď |
| --- | --- |
| `search_repositories`, dotaz `user:max-hhruby` | Validation Failed: uživatel neexistuje, nebo na něj nevidím |
| `search_users`, dotaz `max-hhruby` | 0 výsledků |
| hledání v našem repozitáři na řetězec `max-hhruby` | 0 výskytů |
| `search_repositories`, dotaz `LAuotomation` | 1 výsledek, `MaxHruby/LAuotomation` |
| `add_repo` na `MaxHruby/LAuotomation` | odmítnuto: "cross-tier adds are not supported in v1", sezení už drží repozitáře vlastníka `dawe583` |
| `get_file_contents` a `list_commits` na tentýž repozitář | Access denied: "repository is not configured for this session. Allowed repositories: dawe583/dsakapp" |
| `search_code` s `repo:MaxHruby/LAuotomation` | 0 položek a `incomplete_results: true`, tedy neveřejný obsah se do vyhledávání kódu nedostane |

Rozhodně se tedy neptalo `curlem` ani `git ls-remote`: u privátního
repozitáře vrací obojí 404 i tam, kde přístup je, a takové 404 by tenhle
dokument poslalo úplně jinam.

**Co z metadat prošlo** (měřeno 31. srpna 2026):

| údaj | hodnota |
| --- | --- |
| celé jméno | `MaxHruby/LAuotomation` |
| viditelnost | private |
| hlavní jazyk podle GitHubu | Python |
| velikost | 6 723 kB |
| vzniklo | 29. července 2026 |
| poslední push | 24. srpna 2026 |
| výchozí větev | `claude/linkedin-outreach-targeting-xm4clc` |
| naše práva | push, tedy David je spolupracovník |
| nasazení | v metadatech je veřejná adresa nasazení na Vercelu; sem se nepíše, viz pravidlo o adresách neveřejných služeb |

Tři věci z té tabulky mají důsledek dál a nejsou to drobnosti.

**Výchozí větev se jmenuje `claude/linkedin-outreach-targeting-xm4clc`.**
To není jméno větve, to je jméno agentské session. Repozitář, jehož
výchozí větev je agentská větev, nemá main, a to znamená, že se nedá
ukázat na "stav" nástroje: dá se ukázat jen na stav jednoho běhu. Kdo
si na ten repozitář bude cokoli napojovat, ať počítá s tím, že se
výchozí větev může přejmenovat kdykoliv, a napojení pak ukazuje do
prázdna.

**Je privátní, a `tym/repa.txt` o něm tvrdí opak.** Poslední řádek
souboru nese komentář "LAutomation pipeline (Max), veřejné repo, čte se
jen činnost". Sběr Týmu si k němu bez tajemství `TYM_TOKEN` nesáhne, což
soubor sám o pár řádků výš správně popisuje: řádek skončí ve stavu
`chybi` a běh jde dál. Změřeno v `tym.json`: pole `repa` nese jediný
řádek, `Dawe583/dsakapp`, a snímek stojí od 15. srpna. Ta věta
o veřejném repozitáři je tedy nepravdivá a je to nejlevnější oprava
v celém tomhle dokumentu.

**Hlavní jazyk je Python, ale `docs/27-vlna8.md`, oddíl 5, o něm píše
"Next.js + Supabase".** Obojí může být pravda naráz a nejspíš je: Python
je robot, Next.js je ta strana, kterou modul otevírá jako
`spojeni.url + '/app'` (`preview/moduly/96-lautomation.js:346`). GitHub
počítá jazyk podle bajtů, takže "Python" znamená, že robot je větší část
repozitáře než ta obrazovková. Je to ale odvození, ne zjištění, a jako
odvození to tady stojí.

---

## 2. Co ten nástroj dělá, podle toho, co o něm ví náš vlastní kód

Nic z tohohle oddílu nepochází z jejich repozitáře. Všechno pochází
z našeho, protože Papayai si jejich schéma jednou opsala a od té doby ho
používá: `preview/moduly/96-lautomation.js` čte pět jejich tabulek přes
PostgREST a v hlavičce má vypsané sloupce, o kterých se z jejich migrací
(`supabase/VSE_NAJEDNOU.sql` a `KROK*.sql`) vědělo v srpnu.

### Tabulky, na které naše appka sahá

| tabulka | sloupce, na které se ptáme | kde v našem kódu |
| --- | --- | --- |
| `leads` | `id, full_name, title, linkedin_url, xray_url, stage, company_id, created_at, opener_status, reply_needs_review` | `:382` a `:1211` |
| `companies` | `name, segment, job_url, job_title` (vloženo přes cizí klíč) | `:382` |
| `actions` | `id, kind, day, dry_run, account, detail` | `:584` a `:894` |
| `settings` | `key, value`, z toho `daily_invite_limit` a `daily_message_limit` | `:584` a `:894` |
| `jobs` | `id, status`, čekající je `pending` | `:584` |
| `accounts` | `id, name, email, status, daily_limit, last_error, last_error_at`, a všechny na zkoušku | `:894` |

### Co z toho plyne o tom, co ten nástroj je

Tvar schématu je výmluvnější než README, které nemám. Čte se z něj tohle:

1. **Je to LinkedIn outreach, ne e-mailový cold outreach.** Říká to
   `linkedin_url`, `xray_url` (tedy vyhledávání profilů přes vnějšího
   vyhledávače), a `kind` s hodnotami `invite` a `message`
   (`:577`). Pozvánka do sítě není e-mailový pojem.
2. **Má stavovou cestu o osmi krocích**, opsanou v `STAVY` na `:360`:
   `NEW`, `INVITED`, `ACCEPTED`, `MSG1`, `MSG2`, `MSG3`, `REPLIED`,
   `CLOSED`. To je klasická sekvence pozvánka plus tři zprávy.
3. **Má denní stropy a hlídá je sám**, protože je drží v `settings`
   a naše výchozí hodnoty pro případ, že tam nejsou, jsou 15 pozvánek
   a 30 zpráv denně (`LIMITY_VYCHOZI`, `:582`). Strop na den je věc,
   kterou má jedině nástroj, který se bojí zablokování účtu.
4. **Má frontu úloh a tedy pomocníka, který ji bere**, tabulka `jobs`
   se stavem `pending` (`:591`). Fronta bez pomocníka nedává smysl.
5. **Má víc odesílacích schránek**, tabulka `accounts` se sloupci
   `status`, `daily_limit`, `last_error`, `last_error_at`. Rotace
   schránek je druhá věc, kterou dělá jedině nástroj, který se bojí
   zablokování.
6. **Má model v ruce.** Sloupec `opener_status` s hodnotami `draft`,
   `approved`, `sent` (`OPENERY`, `:1205`) znamená, že první zprávu
   někdo generuje a člověk ji odklepává. Generovat úvodní oslovení
   ručně by stav `draft` nepotřeboval.
7. **Má běh nasucho**, protože `actions.dry_run` je sloupec, na který se
   filtruje (`:588`).
8. **Má vlastní obrazovku na `/app`** (`:346`), tedy stranu, kde se
   odklepávají dávky.

### Co potřebuje k běhu, a tady začínají předpoklady

Tohle už z našeho kódu nevyčtu, jen z tvaru té úlohy. Označuju to jako
předpoklady, protože jsou to předpoklady:

* **Přihlášení do LinkedInu na každou schránku.** Buď sušenka, nebo
  uložená relace, nebo heslo plus druhý faktor. Naše hlavička k tomu
  píše rovnou, proč se na `accounts` nikdy neptáme přes `select=*`
  (`:746` az `:777`): "cizí odesílací pipeline v sobě skoro jistě nese
  přihlášení do LinkedInu". To je odhad, ale je to odhad, podle kterého
  se v našem kódu už jedná.
* **Prohlížeč, nebo něco, co se za něj vydává.** LinkedIn nemá veřejné
  API na posílání pozvánek. Python plus prohlížeč je nejpravděpodobnější
  tvar a je to i nejdražší tvar na provoz.
* **Klíč k modelu** na generování openerů.
* **Klíč k vyhledávání** na `xray_url`.
* **Supabase projekt** jako databáze i jako to, co appce podává data
  RESTem.
* **Rozvrh.** Denní stropy nedávají smysl u nástroje, který běží jednou
  za týden. Kadence je tedy denní nebo hustší, a fronta `jobs` naznačuje
  pomocníka, který běží pořád nebo skoro pořád.

### Čeho se náš kód o jejich schématu bojí, a co to stojí

To je měřitelná část a stojí za vypsání, protože je to cena vazby na
cizí projekt, kterou už dneska platíme.

`ctiTabulku()` na `:799` je dvě stě řádků, které existují jen proto, že
neznáme jejich schéma: PostgREST na chybějící sloupec vrátí 400 s kódem
42703 na CELÝ dotaz, takže funkce vytáhne jméno sloupce z chybové hlášky
(`chybejiciSloupec()`, `:782`), vyhodí ho z výběru a zeptá se znovu.
Naměřeno v Chromiu nad sestavenou appkou a zapsané tamtéž: na úplném
schématu sáhne Accounts na síť třikrát a Replies dvakrát, na schématu
bez sedmi sloupců je to deset a pět. Platí se to nejvýš jednou za minutu
(`CTENI_STOJI`, `:242`).

Jinými slovy: **appka dnes umí číst cizí databázi, jejíž tvar nezná,
a stojí ji to až trojnásobek dotazů.** Není to vada, je to obrana. Ale
je to obrana, kterou by nikdo nepsal, kdyby na druhé straně stála
smlouva o tvaru dat.

---

## 3. Co Papayai s tou pipeline umí dnes

Aby bylo poznat, co je nového a co už stojí:

| kus | kde | stav |
| --- | --- | --- |
| čtyři moduly Automation | `preview/moduly/96-lautomation.js`, 1 391 řádků | hotovo |
| obrazovky Leads, Sends, Accounts, Replies | `preview/screens/38-automation-leads.html` az `41-automation-replies.html` | hotovo |
| rozcestník Automation se čtyřmi čísly | `preview/screens/42-automation.html` | hotovo |
| připojení v Nastavení, dvě pole a test | mrtvá funkce `ulozLau` s `lauUrl`/`lauKey`/`lauPodpis` je z `preview/moduly/50-system.js` vyhozena; hostitel se bere z přihlášené relace v `spojeni()` (`preview/moduly/96-lautomation.js:255`) | zrušeno |
| pravidla nad vlastními daty | `preview/moduly/97-pravidla.js` | hotovo, čtyři pravidla, žádné o automatizaci |

A tři pravidla, která u toho platí a nejsou návrh, ale zapsaný stav:

1. **Jen pro čtení.** Posílá se jedině GET (`dotaz()`, `:192`), zapisovat
   se nesmí nic a spouštět nic. Stojí to v hlavičce modulu, v
   `docs/28-main-dodelani.md`, oddíle 2, i v zásadách soukromí
   (`docs/30-soukromi.md`, oddíl "Kam appka vůbec může sáhnout", bod 3).
2. **Bez vyplněného Nastavení je modul po síti úplně tichý.**
   `spojeni()` (`:179`) vrací `null` a každá ze čtyř kreslicích funkcí se
   při `null` vrátí dřív, než odešle dotaz. Naměřeno při opravě z 30.
   srpna: čtyři obrazovky krát deset překreslení dávaly 9 dotazů ven,
   po opravě 0.
3. **Připojení k LAutomation nejde nahoru do naší databáze.**
   `firmaNahoru()` v `preview/sklad.js` posílá jmenovaný seznam klíčů a
   `lautomation` mezi nimi není.

---

## 4. Tři cesty

Každá cesta se popisuje stejně: co by to znamenalo, co to stojí, čím to
může skončit špatně a co pro ni v Papayai chybí.

### Cesta 1: v GitHub Actions vedle Lovce

**Co by to znamenalo.** Robot by se přestěhoval do `dsakapp` jako další
workflow, řekněme `.github/workflows/leady.yml`, postavený podle
`hunter.yml`: rozdělení na práce podle oprávnění, artefakt mezi nimi,
právo zápisu jedině v poslední práci. Přihlášení do LinkedInu by leželo
v tajemstvích repozitáře, výsledek by se buď commitoval jako
`nalezy.json`, nebo zapisoval do Supabase jako `tym_snimek`.

**Cena.** Actions na privátním repozitáři mají zdarma 2 000 minut
měsíčně a nad ně stojí linuxový běžec 0,008 USD za minutu. Hunter dnes
běží šestkrát denně (`cron: '7 */4 * * *'`) a má šest prací. Robot
s prohlížečem, který obslouží denní dávku, je řádově deset minut na běh;
při šesti bězích denně je to zhruba 1 800 minut měsíčně, tedy přesně na
hraně bezplatného pásma, do kterého se Hunter musí vejít taky. Nad hranou
je to zhruba 330 Kč měsíčně jen za minuty, k tomu model na openery.
Přesnější číslo z tohohle dokumentu nedostanete, protože jsem běh
LAutomation nikdy neviděl.

**Čím to skončí špatně.**

1. **Naše vlastní pravidla to zakazují.** `docs/09-agent.md`, oddíl
   Právní hranice, má tři pásma zadrátovaná do kódu a v červeném stojí
   doslova: "Cokoli za přihlášením, cokoli s anti-bot ochranou,
   LinkedIn, Facebook." Postavit LinkedIn robota do téhož repozitáře,
   který tohle pravidlo nese, není kompromis, je to jeho zrušení.
2. **IP datového centra.** Běžec Actions má adresu, kterou LinkedIn zná.
   Automatizace z datového centra je první věc, na kterou se u zákazu
   účtu ukazuje. Riziko nenese repozitář, nese ho Maxův osobní účet.
3. **Tajemství se stěhují na špatné místo.** Přihlášení do cizí sociální
   sítě v tajemstvích repozitáře, do kterého píše agent, je přesně ta
   kombinace, kterou `hunter.yml` v hlavičce popisuje jako důvod pro
   rozdělení prací. Rozdělení práce chrání repozitář před vstřikovaným
   promptem; nechrání účet, jehož sušenku držíme.
4. **Nedá se to odsud odladit.** Prohlížečová automatizace padá na
   věcech, které se poznají jedině na obrazovce. Actions nemají
   obrazovku a šestiminutový běh na cizí síti se ladí hůř než cokoli
   jiného v tomhle repozitáři.

**Co pro ni v Papayai chybí.** Prakticky všechno, co je specifické:
samotný kód robota (ten je v jejich repozitáři a nemám ho), tajemství,
schéma. Co naopak nechybí, je forma: `hunter.yml` je hotová šablona,
`hunter/overit.js` a `hunter/schema.json` hotový vzor ověření před
zápisem a `tym/zapis.js` hotový vzor zápisu do Supabase místo do
repozitáře.

### Cesta 2: služba v cloudu, do které appka jen kouká

**Co by to znamenalo.** Přesně to, co je dneska, jenom dotažené: robot
běží u sebe, ve svém projektu, na Maxovu odpovědnost. Papayai z něj
čte a nic nespouští. Rozdíl proti dnešku je v tom, ČÍM se čte.

Dnes se čte přímo z jejich Postgresu přes PostgREST cizím anon klíčem,
který si člověk vloží v Nastavení. To má tři vlastnosti, které se
nedají opravit na naší straně:

* **Vazba na cizí schéma.** Kdykoliv Max přejmenuje sloupec, naše
  obrazovka zhubne o číslo. Modul to přežije, ale za cenu popsanou
  v oddílu 2.
* **Cizí RLS.** Co uvidíme, rozhoduje jejich politika, ne naše.
  Kdyby jejich anon role viděla na `accounts` všechno, viděla by naše
  stránka jejich přihlašovací sušenky. Náš kód si na to dává pozor
  (`:746`), ale ta opatrnost je naše, ne jejich, a jednou ji někdo při
  úpravě smaže.
* **Nula historie.** Odpověď je vždycky "teď". Otázka "jede pipeline
  líp než minulý týden" se z ní zodpovědět nedá.

Navrhovaná úprava cesty 2 je **zrcadlo**: malá úloha, která si jednou za
hodinu přečte jejich stav a zapíše SOUHRN do naší databáze, do tabulky
psané přesně podle vzoru `public.tym_snimek`
(`supabase/migrations/0005_tym_snimek.sql`). Appka pak čte z vlastního
projektu, vlastním klíčem, pod vlastní RLS, a jejich anon klíč nemusí
v Nastavení být vůbec.

**Cena.** Nula korun navíc, pokud zrcadlo běží u Maxe jako další úloha
jeho pipeline. Když poběží u nás v Actions, je to zhruba jedna minuta
na běh; při hodinové kadenci 720 minut měsíčně, tedy pořád uvnitř
bezplatného pásma, ale spolu s Lovcem už na jeho hraně. Supabase to
nestojí nic navíc: snímek je jeden řádek, jednotky kilobajtů, a
`tym/zapis.js` má hotový vzor "shodný obsah se znovu nevkládá", díky
kterému hodinový běh nevyrobí 8 760 řádků ročně.

**Čím to skončí špatně.**

1. **Osobní údaje.** Tohle je nejvážnější bod celého dokumentu a nikde
   jinde v repozitáři zatím nestojí. Jejich `leads` nese `full_name`,
   `title` a `linkedin_url`, tedy jméno, pozici a profil FYZICKÉ OSOBY.
   Dnes je Papayai jenom ukazuje a nikam neukládá; od vlny 13 neukládá
   na disk vůbec nic (`docs/35-vlna13.md`, oddíl 4) a modul si drží stav
   v paměti, ne v datech. Jakmile ta jména zrcadlíme do NAŠÍ databáze,
   začne je Papayai zpracovávat, a `docs/09-agent.md` má na to vlastní
   pravidlo: ve žlutém pásmu se smí uložit "jen popis problému vlastními
   slovy, název firmy a URL. Nikdy jméno, e-mail, profil člověka".
   **Zrcadlo proto smí nést jedině čísla, ne řádky se jmény.**
2. **Zrcadlo zastará tiše.** Snímek starý dva dny vypadá stejně jako
   čerstvý, pokud u něj nestojí datum. Vzor je hotový: `TYM_STARI`
   v `preview/app.js` zahodí snímek starší týdne.
3. **Klíč, který zapisuje, obchází RLS.** Tajný klíč Supabase patří jen
   do prostředí běhu, nikdy do repozitáře; brána `ios/Papayai/store.py`
   ho hlídá vzorem `sb_secret_`.

**Co pro ni v Papayai chybí.** Migrace s jednou tabulkou, smlouva o tvaru
snímku, ověřovátko toho tvaru, samotné zrcadlo a jedna větev v modulu.
Nic z toho není velké a všechno má v repozitáři předlohu.

### Cesta 3: uvnitř appky samotné

**Co by to znamenalo.** Že by prohlížeč, ve kterém běží Papayai, sám
posílal pozvánky a zprávy.

**Nejde to, a nejde to ze čtyř nezávislých důvodů.** Každý z nich sám
o sobě stačí.

1. **Appka je jeden statický soubor bez serveru.** `index.html` se
   sestaví `preview/build.py` a nasadí na Vercel. Není tam proces, který
   by běžel, když je karta zavřená. Automatizace, která běží jen tehdy,
   když má David otevřenou appku, není automatizace, je to tlačítko.
2. **Nemá kam schovat klíč.** Cokoli, co se dostane do `index.html`, je
   veřejné: hlavička migrace 0001 to říká rovnou ("Veřejný klíč appky
   leží v commitnutém index.html, protože appka je jeden statický
   soubor"). Anon klíč tam být smí, protože ho hlídá RLS. Sušenka
   LinkedInu, klíč k modelu ani tajný klíč Supabase ne. To není otázka
   opatrnosti, to je vlastnost jednosouborové appky.
3. **Od vlny 13 nedrží data na disku.** V `localStorage` zbyly čtyři
   klíče a ani jeden z nich není obsah (`docs/35-vlna13.md`, oddíl 4).
   Fronta, ve které se přes noc drží, komu se ještě nenapsalo, nemá kam
   ležet. Doplnit ji do `ZARIZENI_KLICE` by znamenalo obrátit rozhodnutí,
   které David zadal doslova jednou větou: "nic z dat se nesmí ukládat
   na pc".
4. **Prohlížeč na cizí doménu nedosáhne.** LinkedIn neposílá CORS
   hlavičky, které by cizí stránce dovolily posílat za přihlášeného
   člověka požadavky, a kdyby to obcházel doplněk, je to obcházení
   ochrany, tedy červené pásmo z `docs/09-agent.md`, plus § 230
   trestního zákoníku, na který tentýž oddíl ukazuje.

**Co uvnitř appky naopak dává smysl a už tam je.** Automatizace nad
VLASTNÍMI daty: `preview/moduly/97-pravidla.js`, čtyři pravidla, čistá
funkce nad daty, žádná síť. Tam patří i případné páté pravidlo
"automatizace stojí", pokud se do naší databáze dostane snímek z cesty 2.
Pravidlo bez sítě je zadarmo a nikdy nespadne.

### Cesty vedle sebe

| | 1 Actions | 2 Cloud plus zrcadlo | 3 V appce |
| --- | --- | --- | --- |
| kde běží robot | u nás | u Maxe | nikde, nejde to |
| kdo nese riziko zákazu účtu | Max, ale naší vinou | Max, svou vinou | neřeší se |
| peníze navíc měsíčně | 0 az 330 Kč za minuty plus model | 0 Kč | neřeší se |
| práce na naší straně | velká, cizí kód se stěhuje | malá, jedna tabulka a jedna větev | nesmyslná |
| co se rozbije, když druhá strana mlčí | nic, běží to u nás | obrazovka ukáže starý snímek | neřeší se |
| proti kterému zapsanému pravidlu to jde | červené pásmo `09-agent.md` | žádnému, pokud zrcadlo nenese jména | zásadám 1 a 2 a zadání vlny 13 |
| kdy to jde zapnout | až bude kód a tajemství | do týdne | nikdy |

---

## 5. Doporučení

**Cesta 2, se zrcadlem, které nese jenom čísla.** Robot zůstává tam, kde
je, Papayai z něj čte souhrn přes vlastní databázi a nikdy nespouští nic.

Tři důvody, v tomhle pořadí:

1. **Riziko zůstane tam, kde vzniklo.** Zákaz LinkedIn účtu je Maxovo
   riziko, protože je to Maxův účet a Maxův nástroj. Cesta 1 to riziko
   nepřesune, jen k němu přidá naše tajemství a naše minuty. Nic za to
   nekoupíme.
2. **Většina práce je hotová.** Čtyři moduly, pět obrazovek a připojení
   v Nastavení stojí od 24. srpna. Cesta 2 k nim přidává jednu tabulku
   a jednu větev v jedné funkci. Cesta 1 by k nim nepřidala nic a
   zároveň by si vyžádala přestěhování cizího kódu, který nemám ani
   přečtený.
3. **Jde proti nejmenšímu počtu vlastních pravidel, a při dobrém
   provedení proti žádnému.** Cesta 1 boří červené pásmo. Cesta 3 boří
   obě zásady appky. Cesta 2 nemá s čím být v rozporu, dokud zrcadlo
   nenese jména lidí.

**Podmínky, bez kterých to doporučení neplatí:**

* **Max s tím musí souhlasit a musí říct tvar dat.** Bez smlouvy
  o schématu se jenom prodlužuje to, co dnes dělá `ctiTabulku()`, tedy
  hádání sloupců z chybových hlášek.
* **Zrcadlo nese agregáty, ne řádky.** Žádné `full_name`, žádné
  `linkedin_url`, žádný název firmy. Kdo bude chtít vidět jména,
  otevře si jejich `/app`, kde ta data patří.
* **Zrcadlo píše tajným klíčem a appka na tu tabulku nemá politiku
  zápisu.** Přesně jako `tym_snimek`: chybějící politika není díra, bez
  ní RLS zápis odmítne mlčky a vždycky.
* **Nikdy zápis do jejich pipeline z appky.** Ani "schválit opener", ani
  "spustit dávku". To by z Papayai udělalo ovladač odesílacího robota,
  a tím i spoluodpovědného za to, co odejde.

**Co se tím ztrácí, a je to potřeba říct nahlas.** Obrazovky Leads
a Replies dnes ukazují SEZNAM: jméno člověka, firmu a signál. Ze snímku
s agregáty se takový seznam nakreslit nedá. Buď u těch dvou obrazovek
zůstane dnešní přímé připojení (a s ním všechno, co je na něm napsané
v oddílu 4), nebo se z nich stanou čísla a seznam se přesune do jejich
appky. Tohle je Davidovo rozhodnutí, ne moje: je to výměna "vidím jména
v Papayai" za "Papayai nezpracovává osobní údaje cizích lidí".

---

## 6. Co by se muselo doplnit

### 6.1 V databázi

Jedna migrace, `supabase/migrations/0007_automatizace_snimek.sql`,
postavená jako 0005. Tvar, ne kód:

| sloupec | typ | proč |
| --- | --- | --- |
| `id` | `bigint generated always as identity primary key` | řádek za běh |
| `vzniklo` | `timestamptz not null default now()` | čas SERVERU, ne běhu, řadí se podle něj |
| `snimek` | `jsonb not null default '{}'` | tvar drží smlouva, ne sloupce |

K tomu:

* index `automatizace_snimek_vzniklo` na `(vzniklo desc)`, protože jediný
  dotaz zní `?select=snimek&order=vzniklo.desc&limit=1`,
* `enable row level security`,
* politika NA ČTENÍ `using (public.je_nas())`,
* **žádná politika na zápis**, a to je ta bezpečnostní část celé
  migrace.

Tvar snímku, který navrhuju (a je to návrh, ne hotová smlouva):

```
{
  "vzniklo": "2026-08-31",
  "fronta":   { "celkem": 137, "podleStavu": { "NEW": 61, "INVITED": 44, ... } },
  "dnes":     { "pozvanky": 12, "stropPozvanky": 15,
                "zpravy": 8,    "stropZpravy": 30 },
  "schranky": [ { "klic": "prvni", "dnes": 9, "strop": 45,
                  "chyby": 0, "posledniChyba": null } ],
  "kOku":     { "ceka": 4, "koncepty": 6 },
  "ulohy":    { "ceka": 3 }
}
```

Ani jeden klíč nenese jméno člověka, adresu profilu ani název firmy.
`schranky[].klic` je přezdívka schránky, ne e-mail; klíč se dá vyrobit
stejně, jak to dnes dělá `klicUctu()` na `:890`.

Smlouva o tvaru patří do `automatizace/schema.json` s ověřovátkem podle
`tym/overit.js`, a ověřuje se PŘED zápisem, ne po něm. Vzor je hotový
a je i důvod, proč: `tym_snimek` má tvar mimo sloupce právě proto, aby
neexistovaly dvě definice téhož.

### 6.2 V appce

| kus | soubor | rozsah |
| --- | --- | --- |
| třetí stav připojení: živě, ze snímku, nepřipojeno | `96-lautomation.js:179`, `spojeni()` | malý, ale dotkne se všech čtyř kreslení |
| větev "ze snímku" ve čtyřech načítáních | `96-lautomation.js:382`, `:584`, `:894`, `:1211` | největší kus celé práce |
| přepínač zdroje v Nastavení | `50-system.js:1096` az `:1210` | malý, pole už tam jsou |
| stáří snímku na obrazovce | `42-automation.html` | jedna věta a jedno číslo |
| páté pravidlo "automatizace stojí" | `97-pravidla.js` | malý, ale až po zrcadle |

Dvě věci, které se v appce dělat NEMAJÍ a stojí za vypsání, aby je
příští session nezkoušela znovu: obrazovka na spouštění dávky a
schvalování openerů. Obojí je zápis do cizí pipeline.

---

## 7. Co se dá udělat hned a co až potom

**Hned, bez jediného řádku kódu a bez jediného klíče:**

1. **Opravit `tym/repa.txt`.** Buď dopsat tajemství `TYM_TOKEN` a nechat
   řádek, nebo řádek smazat. Dnes ten soubor tvrdí "veřejné repo"
   o repozitáři, který je privátní, a nepravdivý komentář je horší než
   žádný.
2. **Dát agentovi přístup k repozitáři.** Dokud `add_repo` odmítá
   cross-tier a sezení vidí jen `dawe583/dsakapp`, je každé tvrzení
   o tom nástroji z druhé ruky. Cesta, kterou nabídl sám nástroj, je
   založit sezení, které má `MaxHruby/LAuotomation` jako výchozí zdroj.
3. **Poslat Maxovi tři otázky** z oddílu 8, konkrétně 2, 3 a 4.
4. **Sepsat smlouvu o snímku.** Je to jeden JSON a jedna stránka textu,
   a je to ta část, po které je zbytek mechanický.

**Potom, v tomhle pořadí:**

5. Migrace 0007 a její spuštění Davidem (DDL potřebuje osobní token,
   který agent nemá a mít nemá).
6. Zrcadlo, nejlépe u Maxe jako další úloha jeho pipeline; když to
   nepůjde, jako workflow u nás, které umí jenom číst jejich REST
   a psát náš snímek.
7. Větev "ze snímku" v modulu a přepínač v Nastavení.
8. Rozhodnutí o Leads a Replies: zůstávají seznamy, nebo se z nich
   stanou čísla.
9. Páté pravidlo v `97-pravidla.js`.

**Nikdy:** LinkedIn přihlášení v tajemstvích `dsakapp`, zápis z appky do
jejich databáze, mirror se jmény lidí.

---

## 8. Otevřené otázky pro Davida

1. **Má agent dostat čtecí přístup k `MaxHruby/LAuotomation`?** Bez něj
   je oddíl 2 rekonstrukce z našeho vlastního kódu a oddíl "co potřebuje
   k běhu" jsou předpoklady. S ním se dá tenhle dokument do dne
   přepsat na měřený.
2. **Čí je ten Supabase projekt a kdo ho platí?** Zrcadlo se staví jinak,
   když je to Maxův projekt (potřebujeme od něj klíč jen na čtení), a
   jinak, když je to Davidův (můžeme si číst sami).
3. **Posílá ta pipeline i e-maily, nebo jenom LinkedIn?** Když e-maily,
   je ve hře § 7 odst. 2 zákona 480/2004 Sb. a celý oddíl "Cold e-mail:
   nikdy" z `docs/09-agent.md`, včetně precedentu 6 000 000 Kč. To je
   otázka na Maxe, ne na kód.
4. **Ví Max, co je v `accounts`?** Jestli tam leží přihlášení do
   LinkedInu, měla by ta tabulka mít vlastní RLS, která ji anon roli
   neukáže vůbec. Náš modul se jí dnes vyhýbá dobrovolně.
5. **Jména lidí v Papayai: ano, nebo ne?** Tohle rozhodnutí určuje, jestli
   Leads a Replies zůstanou seznamy, nebo se z nich stanou čtyři čísla.
   Viz konec oddílu 5.
6. **Je `dsakapp` veřejný, nebo privátní?** Stará otázka z
   `docs/09-agent.md`, která se tímhle dokumentem otevírá znovu: rozhoduje
   o tom, jestli se minuty v Actions platí, a tedy o ceně u cesty 1
   i u zrcadla běžícího u nás.
7. **Má appka někdy umět spustit dávku?** Dnes to zakazuje
   `docs/28-main-dodelani.md`, oddíl 2, a tenhle dokument to doporučení
   potvrzuje. Kdyby to David chtěl, není to úprava modulu: je to
   rozhodnutí, které mění, za co Papayai odpovídá.
8. **Jaká je vlastně kadence?** Denní stropy 15 a 30 nedávají smysl
   u týdenního běhu. Kadence rozhoduje o tom, jak často má chodit
   zrcadlo, a hodina v oddílu 6 je odhad, ne zjištění.

---

## Co tenhle dokument netvrdí

Že jsem viděl jediný řádek z `MaxHruby/LAuotomation`. Neviděl.
Přístup odmítl `add_repo` i `get_file_contents`, doslovné odpovědi jsou
v oddílu 1. Všechno o tabulkách, sloupcích a stavech pochází z hlavičky
a z dotazů `preview/moduly/96-lautomation.js`, tedy z toho, co si o
jejich schématu opsala naše appka v srpnu 2026. Co z toho platí dnes,
ví jedině Max.
