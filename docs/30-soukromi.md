# Zásady soukromí Papayai

27. srpna 2026. Plní položky B1 a B2 z `docs/29-appstore.md`, oddíl 4.
Bez nich se odeslání do App Store nedá dokončit: pole s adresou zásad je
v App Store Connect povinné a Guideline 5.1.1(i) chce k tomu ještě odkaz
UVNITŘ appky. V repozitáři do téhle chvíle nebylo ani jedno.

Dokument má dvě půlky. První je česky a je pro nás: co se změřilo, kde
to v kódu stojí a co zbývá na Davida. Druhá je anglický text zásad
navržený pro veřejný text i obrazovku v appce. Obojí se musí před vydáním
shodovat. Tato oprava se týká jen této stránky; obrazovka
`preview/screens/43-soukromi.html` stále obsahuje zastaralá tvrzení o GitHub
tokenu i Automation a potřebuje samostatnou aktualizaci.

## 1. Nic z toho není opsané ze vzoru

Vzorové zásady soukromí popisují analytiku, reklamní partnery a cookies
třetích stran. Papayai nemá ani jedno a text, který by to tvrdil, by byl
nepravdivý ve prospěch appky, tedy přesně ten druh nepřesnosti, který
recenzent hledá. Každá věta níž proto stojí na přečteném kódu a nese
soubor a řádek.

### Co přístroj OPOUŠTÍ

| co | kam | kde se to změřilo |
| --- | --- | --- |
| e-mailová adresa účtu | Supabase Auth | `preview/ucet.js:166`, `mail` z `odpoved.user.email` |
| id účtu (UUID) | Supabase Auth | `preview/ucet.js:167`, `uid` z `odpoved.user.id` |
| přístupový a obnovovací token | Supabase Auth | `preview/ucet.js:162` a `:163` |
| provozní data do jedenácti tabulek | Supabase REST | `preview/sklad.js`, hlavička, MAPOVÁNÍ KOLEKCÍ NA TABULKY |
| firemní nastavení, sedm klíčů plus `data` | tabulka `firma` | `firmaNahoru()`, `preview/sklad.js:547` |
| přezdívka, jméno a účet na GitHubu | tabulka `profily` | `profilNahoru()`, `preview/sklad.js:606` |
| osobní token GitHubu | Supabase Vault vlastníka a GitHub API pro autorizované požadavky | `preview/gh.js:109-114,217-235,296-316,497-516,606-633,678-815`; `supabase/migrations/20260927030000_gh_token_sync.sql:208-270` |

Jedenáct tabulek, do kterých sklad píše, je vyjmenovaných v hlavičce
`preview/sklad.js`: `klienti`, `zakazky`, `platby`, `sliby`, `zapisy`,
`nabidky`, `naklady`, `rozhodnuti`, `checklisty`, `firma` a `profily`.
Tabulky `tym` a `nalezy` se JEN ČTOU a vynucuje to RLS z migrace 0001
(`supabase/migrations/0001_zaklad.sql:326` a `:327`).

Heslo mezi tím není a nikde se neukládá. Drží se v argumentu po dobu
jednoho volání, odejde do těla dotazu a víc se ho nikdo nedotkne; říká
to hlavička `preview/ucet.js` a potvrzuje to trezor, do kterého se
zapisuje jen tvar `{ token, obnova, platnost, mail, uid, kdy }`.

Token GitHubu se ukládá zvlášť od pracovních dat. Po ověření přihlášené
relace jej `gh_token_uloz(token)` kopíruje do `vault.secrets` pod vlastníka
z `auth.uid()`; řádek `public.gh_tokeny` obsahuje jen UID a čas, ne token
(`supabase/migrations/20260927030000_gh_token_sync.sql:136-139`).
Token není součástí pracovních dat ani exportu, jak ověřuje
`preview/gh-session-nasucho.js:69-74`. GitHub požadavky s tokenem jdou jen
na API (`preview/gh.js:606-633,678-815`); připojení ověřuje token a import spouští
uživatel (`preview/moduly/73-pripojeni.js:99-110,149-188`).

**Data jsou týmová, ne osobní.** RLS z migrace 0001 dává přihlášenému
členovi týmu na provozní tabulky `for all using (public.je_nas())`, tedy
každý na seznamu povolených vidí a mění všechno. Sloupec, který by řekl
"tenhle řádek je Maxův", ve schématu není. Plyne z toho věta v zásadách
o tom, co se maže na požádání a co ne: účet ano, knihy firmy ne.

### Co v přístroji ZŮSTÁVÁ

**Vlna 13 tenhle oddíl obrátila.** Do vlny 12 tu stálo osm klíčů
`localStorage` a k tomu IndexedDB s autoritativní místní kopií dat. Od
vlny 13 na disk provozní data NEJDOU VŮBEC: `uloz()` v `preview/data.js`
zapisuje jedině nastavení přístroje, IndexedDB se při startu jednou
vyprázdní a zálohy migrací leží na polici v paměti okna.

Zbyly čtyři klíče a ani jeden z nich není obsah:

| klíč | co v něm je | kde vzniká |
| --- | --- | --- |
| `etalon-data-zarizeni` | vzhled a příznak úvodu, nic víc | `preview/data.js`, `doZarizeni()` |
| `etalon-ucet` | relace, tedy oba tokeny a mail | `preview/ucet.js` |
| `etalon-gh` | tokeny GitHubu, jeden na člověka | `preview/gh.js` |
| `etalon-povel` | četnost povelů v paletě | `preview/povel.js` |

Seznam klíčů, které smějí přežít na disku, drží konstanta
`ZARIZENI_KLICE` v `preview/data.js`. Je to jediné místo, kde se to
rozhoduje, a je to schválně jmenný seznam a ne pravidlo: kdo do něj
přidá další jméno, ať nejdřív odpoví, jestli je to volba přístroje,
nebo zadaná data.

**Co se tím ztratilo, a stojí to za vyslovení.** Appka bez sítě
nefunguje a rozepsaná změna, která se nestihla odeslat, se zavřením
karty ztratí. Je to vědomá cena za zadání "nic z dat se nesmí ukládat
na pc", ne přehlédnutí, a obrazovka Privacy to říká vlastní větou.

Nahoru NEJDE přístrojová část nastavení a je to napsané v hlavičce
skladu jmenovitě: skin, zvuk, plochy, zámek, světlo, mikrofon, sloty,
vypnuté moduly, probuzeno, uvidel, naselUpravy a ja. Samostatná URL ani
klíč pro Automation se do nastavení neukládají. Obrazovky používají URL a
relaci z přihlášeného účtu Papayai; `D.nastaveni.lautomation` je mrtvé
pole. Čtou a zapisují vlastní `li_*` záznamy v databázi Papayai.
Schválení zprávy volá `li_approve_message`; odesílání řídí pomocník
LAutomation, kterého tyto obrazovky nespouštějí. Zdroje:
`preview/moduly/50-system.js:1127-1142`;
`preview/moduly/96-lautomation.js:11-21,83-100,263-299,3044-3045`.

### Kam appka vůbec může sáhnout

Dva hostitelé, žádný třetí. Ověřeno 26. září 2026 vypsáním všech
`https://` adres ze zdrojů, které jdou do sestavení:

1. `bsjsrzrdryrltjoobqdv.supabase.co`, účet a data (`preview/ucet.js:78`).
2. `api.github.com`, a jedině s tokenem, který někdo ručně vložil
   (`preview/gh.js`). Appka tam čte, nezapisuje.

Jiné `https://` řetězce ve zdrojích nejsou hostitelé požadavku:
`www.dsak.tech` je kanonická adresa webu v `preview/seo-public.js` a
`preview/projdi.js` (brána, ne sestavení) a `www.linkedin.com` je vzor,
podle kterého `preview/moduly/96b-automation-management.js:25` a `:188`
normalizují a validují profilovou adresu, než ji uloží.

**Žádný třetí hostitel neexistuje.** V `preview/moduly/96-lautomation.js`
není pevná adresa `supabase.co`, takže modul nevolá samostatný externí
projekt. `spojeni()` (`:263-271`) bere adresu Papayai projektu a token
přihlášené relace z `window.Etalon.ucet`; bez relace vrátí `null` a
obrazovky se před síťovým požadavkem zastaví. `dotaz()` (`:278-299`)
čte přes GET, ale ne všechny požadavky jsou GET: ověření přístupu jde
přes přihlášené POST volání `rpc/je_nas` (`:83-100`) a schválení zprávy
přes `rpc/li_approve_message` (`:3044-3045`).


**Věta "adresu si člověk vyplní sám v Settings" tady stála do 27. srpna
a od té chvíce není pravdivá.** Tehdejší vestavěná adresa
`vlwfmlrpsdpzkkuqxtex.supabase.co` a publikovatelný klíč jsou pryč. To,
co tam tehdy naměřili — průchod obrazovkami Automation v čerstvém
profilu prohlížeče bez jediného přihlášení vypustil 10 dotazů GET na
tabulky leads, actions, settings, accounts a jobs — se dnes nestane,
protože se bez přihlášené relace neposílá nic.

Do zálohy se z tohohle modulu ukládá jen to, co si Papayai zapsal sám:
provozní nastavení, fronta, záznam o běhu a stav přihlášení. Adresa
hostitele ani klíč se neukládají, protože se už nikde nevyplňují.

Analytika, reklamní SDK, hlásič pádů ani CDN v appce nejsou. Celý obsah
je v jednom souboru, který se s appkou nasazuje, takže žádná obrazovka
nepotřebuje k vykreslení nikoho třetího. Polohu, kontakty, fotky,
fotoaparát ani notifikace appka nežádá; notifikace se podle oddílu 5
zadání schválně nepřidávají.

### Mikrofon, a proč o něm zásady MUSÍ mluvit

Dvě různá volání, každé s jiným dosahem:

* `navigator.mediaDevices.getUserMedia({ audio: true })`
  (`preview/pohyb.js:806`) krmí ukazatel hlasitosti. Proud se zavírá
  hned po puštění medailonu (`zavri()` o pár řádků výš) a nikam nejde.
* `SpeechRecognition` nebo `webkitSpeechRecognition`
  (`preview/moduly/30-zapis.js:295`). Tohle je služba PROHLÍŽEČE, ne
  naše: v Safari a v Chrome se řeč rozpoznává mimo appku a řídí se
  pravidly Applu, respektive Googlu. Zamlčet to nejde a v anglickém
  textu níž to stojí větou.

Zvuk se do souboru nenahrává. V modulu není ani jedno volání
`MediaRecorder` a ani jeden `Blob`; ukládá se jen přepsaný text.

### Jak dlouho se to drží

* Přístupový token má strop jeden den (`STROP_PLATNOSTI` v
  `preview/ucet.js:104`) a obnovuje se pět minut před koncem
  (`PRED_KONCEM`, `:109`). Obnovovací token platí, dokud se člověk
  neodhlásí nebo dokud ho server neodmítne.
* Mazání záznamu v appce je MĚKKÉ. Řádek zůstane v Supabase s příznakem
  `smazano` (sloupec zakládá `supabase/migrations/0001_zaklad.sql`
  u osmi tabulek), protože jinak by se ostatní přístroje o smazání
  nedozvěděly. Sám od sebe nezmizí.
* Nic dalšího nevyprší samo. Žádná migrace nezakládá úlohu, která by
  data po čase promazávala.
* Odhlášení maže trezor z přístroje dřív, než se ptá serveru
  (`smaz()`, `preview/ucet.js:201`). Kopie v Supabase se tím nedotkne.

## 2. Co tenhle dokument NEŘEŠÍ

Položka B6 zadání, tedy mazání účtu z appky podle Guideline 5.1.1(v),
stojí na třech vrstvách a hotové jsou dvě: vrstva v `preview/ucet.js`
(`smazUcet()`, volá `/rest/v1/rpc/smaz_ucet`) a od téhle vlny i funkce
v databázi, `supabase/migrations/0006_smazani_uctu.sql`. Chybí třetí,
tedy řádek na obrazovce v `preview/moduly/74-ucet.js`. Naměřeno nad
sestavením: slovo `smazUcet` je v `index.html` dvakrát a obojí ve
vrstvě, v modulu ani jednou, takže se člověk k mazání v appce zatím
nedostane. Zásady proto dál říkají pravdu, jaká je: smazání se žádá
mailem. Až řádek přibude, patří sem věta o něm a text obrazovky se musí
opravit s ní, jinak bude appka slibovat cestu, kterou nenabízí, nebo
naopak nabízet cestu, o které zásady mlčí.

**Co ta funkce smaže, až ji David spustí.** Řádek účtu v `auth.users`,
tedy e-mail a heslo; profil s přezdívkou kaskádou (`profily.uid` má
`on delete cascade`, `0001_zaklad.sql:87`); relace, tedy přihlášení na
všech přístrojích; a řádek se stejnou adresou v `public.povoleni`.
Ten poslední se maže schválně a je to jediné místo, kde funkce jde nad
seznam z obrazovky: appka slibuje smazání e-mailu ze serveru, a adresa
ležící dál v seznamu povolených by ten slib rušila, jen o tabulku
vedle. Firemní knihy (klienti, zakázky, platby, zápisy) odchodem
jednoho člověka NEMIZÍ. Nemají sloupec s vlastníkem, patří týmu a čte
je každý ze seznamu povolených; anglický text to v oddílu 5 říká
stejně a nemění se.

## 3. Kde je odkaz v appce

Obrazovka je `preview/screens/43-soukromi.html`, v sestavení pod jménem
pohledu `soukromi`. Zaregistrovaná je na dvou místech v
`preview/build.py`: v seznamu `OBRAZOVKY` a v sekci galerie `Frame`
vedle Prvního spuštění, Dat a Settings.

Cesta do ní vede z hlavní nabídky, řádkem pod mřížkou modulů
(`preview/screens/02-nabidka.html`). **Není to modul** a jsou pro to
tři měřené důvody:

1. Mřížku modulů appka překresluje z `Etalon.data.MODULY`
   (`kresliNabidku()` v `preview/moduly/50-system.js`), takže cokoliv
   uvnitř `.mods` se při prvním vykreslení přepíše.
2. Modul jde v úpravě nabídky vypnout a vypnutý z rozcestníku zmizí.
   Odkaz na zásady, který jde vypnout, u recenze nemusí být.
3. Rozcestník vede na místa, kam se chodí pracovat. Zásady jsou totéž
   co Data a Připojení, tedy věc za jedním ťuknutím z rámu.

Obrazovka nemá modul v `preview/moduly/` a mít ho nemá: je to jediný
text v appce, který se nemění podle dat. `vykresli()` v
`preview/app.js:870` obrazovku bez modulu nakreslí rovnou ze značek.

Brána `ios/Papayai/store.py`, oddíl 9, tohle hlídá. Před touhle prací
hlásila `sestavená appka zmiňuje zásady soukromí na 0 řádcích` a
`žádný soubor v preview/ zásady nezmiňuje`. Po ní hlásí 6 řádků
v `index.html` a celý běh brány spadl z 2 nálezů z 21 ověření na 1.

**Co ten jeden řádek v nabídce stál, změřeno.** Rozcestník je jediná
obrazovka, na kterou tahle práce sáhla mimo vlastní soubor, a odkaz
tam není zadarmo. Pravidlo 3 zadání počítá svislé osy, tedy hodnoty x,
na kterých stojí aspoň dva kusy inkoustu. Text odkazu stojí na témže x
jako text tlačítka Upravit nabídku (obojí `.q-btn.holy`, výplň 8 bodů),
takže z osamělé hodnoty se stala dvojice a brána kompozice napočítá na
1920 sedm os proti šesti. Na 402 a 1440 se číslo nemění. Zkoušené jiné
polohy stály přesně jednu osu taky, jen na jiné šířce: odkaz v řádku
vedle tlačítka úpravy posunul 1440 z osmi na devět, odkaz zarovnaný na
osu obsahu (bez levé výplně) posunul obojí. Osa se tedy neušetří, dá se
jen vybrat, kde se zaplatí, a nejlevnější je 1920. Rozcestník laťku pěti
os nesplňuje ani bez odkazu (osm na 1440, šest na 1920); srovnat to je
práce na celé obrazovce, ne na jednom tlačítku.

Pozor na jednu věc, která se stala během téhle vlny: rohatka v
`preview/kompozice.js` se mezitím přepsala (`KOMPOZICE_ZNOVU=1`) a
zapekla si mezistav, ve kterém odkaz stál v řádku vedle tlačítka úpravy.
Nese proto u rozcestníku na 1440 devět os, kdežto sestavená appka jich
má osm. Rohatka je o jednu volnější, než má být, a patří přeměřit.

## 4. Co zbývá na Davida

**Adresa do App Store Connect.** Pole Privacy Policy URL chce veřejnou
stránku, na kterou se dá kliknout bez přihlášení.

Adresa `https://<doména appky>/#soukromi` se na první pohled nabízí a
NEFUNGUJE. Stojí to v `preview/app.js:2578`: `prvniPohled()` se na
fragment adresy podívá teprve tehdy, když nejde o první spuštění.
Změřeno nad sestavenou appkou, ne jen přečteno: v čerstvém profilu
prohlížeče vede `index.html#soukromi` na pohled `uvod`, ve druhém
otevření téhož profilu už na `soukromi`. Recenzent, který appku otevře
poprvé, by tedy skončil na Prvním spuštění a zásady by nikdy neuviděl. Do pole proto patří obyčejná veřejná stránka.
Nejlevnější je tenhle soubor v repozitáři: repozitář je veřejný, GitHub
markdown vykreslí a adresa se nemění. Kdo chce hezčí, vystaví anglický
text z oddílu 5 jako statickou stránku na doméně appky.

Ať se vybere cokoliv, adresa musí být na obou místech stejná: v poli
v obchodě a v tomhle dokumentu.

**Spustit migraci 0006.** `supabase/migrations/0006_smazani_uctu.sql`
zakládá funkci `public.smaz_ucet()`, kterou appka volá už dnes. Naměřeno
27. srpna: dokud funkce v databázi není, vrací volání 404 s kódem
PGRST202 a appka poctivě odpoví slovem `zadost` místo `smazano`. Spustí
se stejně jako 0001 az 0005, tedy vložením celého souboru do SQL
Editoru; na živý projekt ji agent pustit nemůže, DDL chce osobní token
`sbp_` a ten do veřejného repozitáře nepatří. Sama funkce ale změřená
je: 27. srpna proběhla nad dočasným clusterem PostgreSQL 16.13
s náhradním schématem `auth` a bez přihlášení vyhodila výjimku,
s přihlášením smazala čtyři řádky (účet, profil, relaci a adresu ze
seznamu povolených) a zakázku firmy nechala stát. Čísla jsou v patě té
migrace. Po spuštění patří k ověření čtyři dotazy
vypsané na konci té migrace, a hlavně poslední z nich: `select count(*)
from public.zakazky` se smazáním jednoho účtu NESMÍ změnit.

**Kontaktní adresa.** V textu stojí `david@dsak.tech`, tedy adresa
účtu, který v projektu už existuje (`docs/16-backlog.md:684`). Když se
má žádost o smazání chodit jinam, mění se to na dvou místech naráz:
tady a v `preview/screens/43-soukromi.html`.

**Jeden řádek v cizí bráně.** `preview/check.js` drží mapu `VYJIMKY`,
tedy seznam obrazovek, které se v rámečku galerie schválně rolují,
s důvodem u každé. Zásady v ní zatím nejsou, takže je brána hlásí jako
jedinou problémovou obrazovku z sedmatřiceti: v rámečku 874 bodů jim
přetéká 3724 bodů. Není to vada, právní text je dlouhý z podstaty a
v appce se plocha roluje jako všude jinde (brána vrací nulu a chyby
v konzoli hlásí žádné). Patří tam řádek s tímhle důvodem a napsat ho
má ten, kdo `check.js` vlastní; sahat do cizího souboru kvůli vlastní
obrazovce se v téhle vlně nesmí.

**AUTOMATION POUŽÍVÁ PŘIHLÁŠENOU RELACI PAPAYAI.** Aktuální obrazovky
berou adresu projektu a token z přihlášeného účtu, ne ze samostatně
nastavené URL nebo klíče. Čtou a zapisují vlastní `li_*` záznamy v
Papayai databázi; schválení zprávy volá `li_approve_message` a pomocníka
pro odesílání tato appka nespouští (`preview/moduly/50-system.js:1127-1142`;
`preview/moduly/96-lautomation.js:11-21,83-100,263-299,3044-3045`).
Zastaralé veřejné věty o cizím projektu, ukládání URL/klíče v Settings
a režimu jen pro čtení jsou opravené níže. Obrazovka
`preview/screens/43-soukromi.html` stále obsahuje starý text a potřebuje
samostatnou aktualizaci před vydáním.

**Kdy text zestárne.** Zásady mluví o tom, co appka DĚLÁ. Každá změna,
po které z přístroje odchází něco nového, je změna téhle stránky, a to
platí i pro věci, které se tváří jako drobnost: nový sloupec v tabulce,
nová tabulka, nový hostitel v `fetch`, nová systémová služba. Nejlevnější
kontrola je ta z oddílu 1: vypsat všechny `https://` adresy ze zdrojů
sestavení a projít `firmaNahoru()`.

## 5. Aktualizovaný anglický text zásad

Anglicky proto, že appka je anglicky (`docs/21-slovnik.md`). Text níž
je opravený návrh zásad. Obrazovka `preview/screens/43-soukromi.html`
stále obsahuje předchozí tvrzení o GitHub tokenu i Automation; obrazovku
je nutné aktualizovat samostatně před vydáním.

---

### Privacy Policy

Last updated October 12, 2026.

Papayai is a workbench for one small team. The team's records live in
one Supabase project and nowhere else: the app draws them, it does not
keep them. This page says what leaves the device, what stays behind,
how long it is kept and how to have it deleted.

**In short.** To Supabase: the account, the team's records, and the
owner-bound GitHub token in Supabase Vault. On this device: the skin and
local tokens. Tracking: none. Deletion: david@dsak.tech.

#### What leaves this device

Signing in sends account data and session tokens to Supabase. The GitHub
token follows a separate authenticated path: the app copies an
owner-bound version to the signed-in person's Supabase Vault. The app
sends the token to GitHub only for API requests that person authorizes.
Signing in takes an e-mail address (or a nickname) and a password. There
is no sign-up inside the app.

Your e-mail address and your account id, both handed back by Supabase
when you sign in, and the two tokens of that session. The password
itself is held for the length of one request and is never stored, never
written to a log and never carried into a backup.

The team's working records, written into eleven tables: clients, jobs,
payments, promises, notes, proposals, costs, decisions, checklists,
company settings and your own profile row, which holds your nickname,
your display name and your GitHub handle. Whatever you type into a
client, a note or a proposal goes up with it, including names,
addresses and free text about people outside the team.

The GitHub token follows a separate path from working records. An
authenticated RPC copies it to the signed-in person's Vault. It is never
included in business data or exports. The Automation views use the signed-in
Papayai Supabase session to read and write Papayai's own `li_*` records.
The Papayai session token accompanies those authenticated requests. No
separate Automation URL or key is stored in Settings. The skin stays on
this device.

Everything you type goes up. There is no draft that waits on the device
for a better moment: the app holds a change in memory for a few seconds,
sends it, and forgets it. Close the tab in those few seconds and the
change is gone, because there is nowhere on the device it could have
waited.

#### What stays on this device

No client, no job, no note and no amount. The records are not copied to
the disk of this device at all: they are read from the database when the
app starts and they are written back to it as you work. Clear the site
data and you lose nothing, because there was nothing to lose.

Four things stay behind, and none of them is your work: the sign in
session, the GitHub token, how often each command is used, and the skin
together with the flag that says you have seen the tour.

The GitHub token is stored per person in a local vault and copied through
an authenticated request to that person's Supabase Vault, bound to the
signed-in account. The token is not part of business data or exports. It
is sent to GitHub only for authorized API requests, and is never written
back out to the screen, not even shortened. The Automation views use the signed-in
Papayai Supabase session. Its session token accompanies requests to the
Papayai project; it is not the GitHub token described above. There is no
separate Automation URL or key stored in Settings. The skin stays on this
device.

Signing out deletes the session from this device before it even asks
the server, so the promise holds with a dead network. It does not touch
the records in Supabase.

#### The two servers this app can reach

Supabase holds the account and the team's records. It is the only place
the app writes to, and it only lets in an address that is on the team's
list. The Automation views use this same Papayai project and signed-in
session to read and write the app's own `li_*` records. They do not use a
separate project URL or key in Settings.

The GitHub API receives the personal token only for API requests the
signed-in person authorizes. The app reads GitHub data and writes nothing
there.

That is the whole list. There is no analytics, no advertising, no crash
reporter and no content delivery network. The app is one file that
ships inside the app, so no screen needs a third party to draw itself.
Location, contacts, camera, photos and push notifications are not used
at all and the app asks for none of them.

#### Microphone and dictation

Holding the medallion records a note. The microphone is used for two
things while you hold it: the level meter that shows the app is
listening, and, where the browser offers it, turning speech into text.
The stream is closed the moment you let go.

Speech to text is the browser's own service, not ours. In Safari and in
Chrome that means what you say is handled by Apple's or Google's
recognition service under their own terms. Papayai gets back the text,
saves the text, and never records the audio to a file.

#### How long it is kept

The session lasts until you sign out or until the server refuses it.
The short-lived half of it is capped at one day and is renewed five
minutes before it runs out.

Deleting a record inside the app is a soft delete: the row stays in
Supabase with a deleted flag, so that the other devices learn the
record is gone. It is not erased on its own and it stays until someone
erases it in the database.

Nothing else expires by itself. The records stay for as long as the
workspace does. Clearing the site data, or deleting the app, takes the
session and the skin with it and leaves the records in Supabase
untouched.

#### How to have it deleted

Write to david@dsak.tech from the address the account uses and ask for
it. Deleted are the account itself, that is the e-mail address and the
id behind it, the profile row that carries your name, and the session.

The working records are the firm's books and belong to the team, not to
one person, so they are not deleted with one account. They go when the
whole workspace goes, and that can be asked for at the same address.

Papayai is run by David and david@dsak.tech is the address to write to
about anything on this page.

---

## 6. Kompozice obrazovky, naměřeno

Brána `preview/kompozice.js` nad sestavenou appkou, obě skiny, tři
šířky. Pořadí čísel je 402, 1440, 1920.

| pravidlo | laťka | naměřeno |
| --- | --- | --- |
| 1 proximita | poměr >= 1,0 se hranicí | neměří se, plocha je na obrazovce jediná |
| 2 žebřík | nula mezer mimo žebřík | 0, 0, 0 |
| 3 osy | <= 5 os, nula téměř-os | 3, 3, 3 osy a 0, 0, 0 téměř-os |
| 4 číslice | 100 procent tabulkových | 100, 100, 100 |
| 5 rastr | <= 6 velikostí a prokladů | 3 velikosti, 5 prokladů |
| 5 rastr 4 | nula prokladů mimo násobek 4 | 1, 1, 1 |
| 6 dotyk | nula cílů pod 44 bodů | 0, 0, 0 |
| 7 hustota | 12 az 55 procent okna | 28,9, 17,1 a 12,8 |
| 8 rádius | <= 3 rádiusy | 1, 1, 1 |
| 9 stín | <= 5 receptů | 1, 1, 1 |
| 10 okraje | rozdíl <= 1 bod | 0, 20, 20 |
| 10 díra | <= 72 bodů | 40, 40, 40 |

Dvanáct ze čtrnácti měření je pod laťkou. Zbylá dvě nese appka všude,
ne tahle obrazovka:

* **proklad mimo rastr 4** je `.lbl` z knihovny, `1.45` na písmu 12
  bodů, tedy 17,4 (`preview/etalon.css:1337`). Opravit se to smí jedině
  v knihovně, protože `.lbl` stojí na každé obrazovce v appce: v rohatce
  brány má aspoň jeden proklad mimo rastr 4 všech 33 obrazovek.
* **rozdíl okrajů 20 bodů na stole** stojí v rohatce brány přesně
  u jedenadvaceti obrazovek z třiatřiceti na šířce 1440, tedy je to
  vlastnost plochy na stole, ne tahle stránka.

Tři čísla, která si zaslouží zápis, protože je změnila práce na téhle
obrazovce a byla by škoda je hledat znovu:

1. Bez `.deska-bok` se plocha na stole vůbec nemění v mřížku
   (`preview/app.css:847`), obrazovka zůstane ve sloupci `--celo`
   a rozdíl okrajů na 1920 je **1148 bodů**, tedy nejhorší číslo
   pravidla 10 v celé appce. S bokem je z toho **20**.
2. Bok bez `grid-row: span` sedne do prvního řádku mřížky a nafoukne
   ho na svou výšku: díra mezi hlavičkou a nadpisem je pak **229,2
   bodu** proti stropu 72. Se `span 4` je **40**.
3. `span 3` místo `span 4` opraví díru jen na 59,1 a rozbije žebřík
   na dvě hodnoty mimo (59,0 a 51,0). Čtyřka je počet řádků, které bok
   opravdu překrývá, tedy hlavička, nadpis, datum a úvod.
