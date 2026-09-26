# LinkedIn automatizace: ověření 19. září 2026

Papayai řídí cíle hledání, schránky, podpisy, schvalování, frontu a stopku.
Supabase uchovává společný stav. Přihlášený pomocník na počítači obsluhuje
pouze schránku přiřazenou jeho Papayai uživateli a svůj oddělený profil LinkedInu.

## Příčina původního pádu

Obrazovka volala neexistující `STOJI` místo `P_STOJI`. Místní načítání navíc
předávalo nesprávný obal dat a prázdnou databázi zaměňovalo za odpojení.
Veřejný Supabase klíč sám o sobě neuděluje přístup: přihlášený účet musí projít
`je_nas`. Povolení dalšího účtu bylo provedeno až po výslovném potvrzení uživatele.

## Dokončená datová cesta

- Formuláře v Papayai pro schránku, podpis, lead, ověřený profil, cíle,
  nastavení hledání a návrh zprávy podle schváleného balíčku.
- Serializace uchovává SQL sloupce i JSON payload, segmenty a kontext.
  Zápisy kontrolují verzi řádku; heartbeat nesmí blokovat uložení podpisu.
- Hledání používá společnou rezervaci běhu, rozpočty a kontrolu stopky;
  nové kontakty existujících firem se neztrácejí. HTTP audit blokuje privátní
  adresy, kontroluje DNS i přesměrování a omezuje velikost odpovědi.
- Pomocník rezervuje konkrétní úlohu, před akcí znovu ověří stopku, vlastníka,
  fázi a limity. Dokončení zapisuje až podle potvrzení prohlížeče.
  Nejasný pokus se automaticky neopakuje. Potvrzené lokální doklady lze
  dorovnat do databáze bez opakování akce.
- Přijaté pozvánky, odpovědi a následné zprávy navazují na konkrétní lead.
  Pozdní kontrola nesmí přepsat mezitím uzavřený či změněný záznam.
- Úloha Windows spouští přímo proces Node. Skutečný test zastavení
  zanechal nula pomocníků, opětovné spuštění právě jednoho. Zámek profilu
  brání souběžné práci s tokenem; dvě regresní zkoušky pokrývají odmítnutí
  druhého procesu i uvolnění po násilném ukončení prvního.
- Ruční úprava zprávy znovu ověřuje podpis. Změna odesílatele vyžaduje
  prázdnou aktivní frontu a zneplatní dřívější text i schválení.
- Migrace `20260919120000_li_worker_contract.sql` byla aplikována v používaném
  Supabase projektu. Sedm pracovních RPC neumožňuje anonymní spuštění.

## Ověřeno

- Sestavení aplikace a galerie, syntaktická kontrola a `git diff --check`.
- `preview/automation-ui-test.cjs`, `preview/stklad-nasucho.js`,
  `zpravy/render-test.cjs`, `lihunt/beh-test.cjs`.
- Celorepozitářové brány, které tuhle věc kryjí, jsou dvě a obě jsou
  v `prime/brany.js`: `lautomation` na řádku 80
  (`preview/lautomation-nasucho.js`, fail-closed čtení Automation ve
  source VM) a `lautomation-browser` na řádku 81
  (`preview/lautomation-browser-test.cjs`, retry a identity v reálném
  prohlížeči). Počet bran v manifestu se tím nemění; tyhle dvě
  nejsou jediné, co celorepozitář běží.
- Databázový kontrakt: 76 kontrol v izolovaném PostgreSQL/PGlite,
  včetně opakované migrace, souběhu, vlastnictví, limitů a nejistých pokusů.
- Pomocník: 45 kontrol nasucho, 10 regresí s místními stránkami v Edge
  a 9 regresí změn stavu a stránkování, plus 2 kontroly zámku profilu.
  Závěrečné `npm --prefix pomocnik test` prošlo 21/21. Nejde o živý LinkedIn.
- Sběr/audit: 48 kontrol nasucho; bezpečné HTTP: 58 kontrol bez sítě.
- Živý localhost: Automation, Leads, Sends, Accounts a Replies načítají
  skutečnou relaci a schránku Max. Accounts rozlišuje náhled a živý stav.
- `preview/check.js`, testy grafů, součástek, vzhledu a měření shody prošly.
  SEO nasucho: 140 kontrol prošlo.

## Meze ověření

Skutečné odeslání ani příjem odpovědi na LinkedInu dosud ověřeny nejsou.
Je potřeba přihlášení správného LinkedIn účtu v profilu pomocníka a domluvený
příjemce s přesně schválenou testovací zprávou. Automatizace odesílá v pracovní
dny mezi 9 a 17 hodinami; test nesmí tento provozní limit potichu obcházet.
Náhled nic neodesílá ani nespouští hledání. Placené hledání potřebuje vlastní
klíč u pomocníka a nastavené cíle a rozpočet v Papayai.

Celorepozitářové brány nejsou všechny zelené: průchod z `file://` na tomto
Windows hlásí `ERR_FILE_NOT_FOUND`, stolní/shodové měření rozdíly povrchu;
testy Lovce narážejí na `spawn EFTYPE` při spouštění testovací binárky a
kontrola obalu iOS na unixový příznak spustitelnosti. Tyto výsledky se
nesmějí vydávat za úspěšné ověření celé aplikace.

Cílená kontrola `pretek.js` všech pěti automatizačních obrazovek po opravě
rohů přístupových upozornění prošla na třech šířkách, ve výchozím i rozbaleném
stavu: nula nálezů a nula chyb konzole (Surface Den, běh 26 sekund).
Plný běh kompoziční brány byl přerušen; nedokončený běh není úspěšný test.
Rozsáhlý `skeu-test.js` prošel před závěrečnou úpravou logiky podpisů;
po této úpravě byly znovu spuštěny sestavení, regresní testy UI a synchronizace
a uvedená cílená kontrola přetečení.

Instalaci a přepnutí pomocníka popisuje
[README-HELPER-SETUP](../pomocnik/README-HELPER-SETUP.md), kontrolovaný
živý test [README pomocníka](../pomocnik/README.md).
