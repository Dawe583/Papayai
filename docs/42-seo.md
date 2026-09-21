# SEO: řetěz, který jednou týdně přečte weby a zapíše /seo.json

Smlouva modulu `seo/` v roli, jakou má `hunter/README.md` pro Lovce. Vznikla
ve vlně 18 (`docs/41-vlna18.md`, oddíl 3.3, S1 až S7) jako dráha D6a; čtečku
v appce a kartu na obrazovce Klienta (S8, S9) staví dráha D6b a její
potřeby jsou v oddílu Předání níž.

Řetěz běží venku v GitHub Actions (`.github/workflows/seo.yml`), ne v appce.
Do appky vstupuje jedním souborem, `seo.json` v kořeni repozitáře, jedním
směrem dovnitř. Z telefonu neodejde ani bajt a do repozitáře nejde ani
jedna doména v čistém.

## Cíl

Jednou týdně projít nejvýš osm webů, na každém přečíst nejvýš padesát
stránek, spočítat nad nimi kontroly s pevnými kódy, skóre po kategoriích
a drift proti minulému běhu, a zapsat výsledek do `/seo.json`. Appka pak
u klienta ukáže číslo, tři nejvážnější nálezy a řádek driftu. Bez modelu,
bez závislostí, bez klíče: ve vlně 18 jede jen aritmetika a ta je od
prvního dne plnohodnotná, protože klíč v Actions dnes není (`nalezy.json`
bez návrhů, docs/41 oddíl 1.6).

Kdo čeká Lighthouse nebo Search Console, bude zklamaný. Kdo chce vědět,
že klientovi zmizel title nebo že mu canonical míří na cizí host, dozví se
to v pondělí ráno.

## Kde co je

| soubor | co dělá | síť | klíč | zápis |
| --- | --- | --- | --- | --- |
| `seo/spolecne.js` | cesty, `SOUBORY`, `CEKAM`, `MEZE`, `UA`, otisk domény, čtení `SEO_WEBY` | ne | ne | ne |
| `seo/sber.js` | přečte weby, uloží extrakt do `seo/data/extrakt.json` | ano | ne | ne |
| `seo/extrakt.js` | z HTML udělá strukturální extrakt, HTML zahodí | ne | ne | ne |
| `seo/kontroly/katalog.js` | jediný seznam kódů, závažností, kategorií, vah a vět | ne | ne | ne |
| `seo/kontroly/web.js`, `stranka.js`, `index.js` | kontroly nad webem, stránkou a dvojicemi | ne | ne | ne |
| `seo/hodnoceni.js` | skóre, drift, `seo/data/navrh.json` | ne | ne | ne |
| `seo/overit.js` | schéma a zámky na text | ne | ne | ne |
| `seo/zapis.js` | ověří znovu a zapíše `seo.json` do kořene | ne | ne | ano |
| `seo/schema.json` | tvar `/seo.json`, závazný | | | |
| `seo/nasucho.js`, `seo/vzorek/` | brána: celý řetěz bez sítě nad vzorkem | ne | ne | ne |

Holý Node 22, žádný `package.json`, žádná závislost. Proces, který čte cizí
web, má mít co nejmenší plochu k napadení; každá knihovna navíc je cizí kód
na nejcitlivějším místě řetězu.

## Jak to běží

Pět prací v `seo.yml`, každá s jiným oprávněním. To je na celém řetězu to
nejdůležitější a přebírá se z Lovce doslova: kdo sahá na síť, nemá zápis;
kdo zapisuje, nemá klíč ani síť.

| práce | soubor | co má v ruce | oprávnění |
| --- | --- | --- | --- |
| volba | `hunter/mapa.js` | jen zjistí, jestli je klíč | `contents: read` |
| sber | `seo/sber.js` | `SEO_WEBY` z Variables, síť | `contents: read`, bez tajemství |
| hodnoceni | `seo/hodnoceni.js` | artefakt extraktu, minulý `seo.json` | `contents: read`, bez sítě |
| posud | `seo/posud.js` (neexistuje) | klíč k modelu | `contents: read`; ve vlně 18 vždy přeskočená |
| zapis | `seo/overit.js`, `seo/zapis.js` | jen návrh z artefaktu | jediné právo zápisu |

Nahoře `permissions: {}`, `concurrency: seo`, cron pondělí 04:17 UTC
a `workflow_dispatch`. Týdenní kadence kvůli hluku commitů (`tym.yml:55 až
68`) a zátěži cizích serverů. Commit nese autora Dawe583 jako `hunter.yml`.
Zapisuje se jen při změně; prázdný seznam webů přes neprázdný se
nezapíše bez `SEO_PRAZDNO=ano`.

Práce posud je v souboru schválně už teď, aby měl `seo.yml` tvar, který
bude platit i s modelem: je podmíněná klíčem a existencí `seo/posud.js`,
a ten ve vlně 18 není. Instalace Prime Agenta je doslova z `hunter.yml`
(připnutá verze a otisk), aby se nová verze nasazovala na všech místech
naráz.

## Vstup: proměnná SEO_WEBY, žádný soubor

Seznam webů žije **výhradně v GitHub Variables `SEO_WEBY`**: adresy https
oddělené čárkou, nejvýš 8. Do repozitáře nejde ani jako soubor, protože
doména Davidova webu nebo webu klienta je záznam jeho businessu stejně jako
jméno klienta (CLAUDE.md, zákaz vymyšlených dat; docs/41 S3). `fikce.py`
hlídá tvar mailu, ne domény, takže by doména v souboru prošla hlídačem jen
proto, že ji nezná. Proto ji nikam nepíšeme.

`seo/sber.js` čte proměnnou jako `tym/sber.js` čte `TYM_REPA`. Prázdná nebo
chybějící proměnná ukončí běh kódem 1 dřív, než vznikne extrakt; kdyby
prošla, zapsal by se `seo.json` bez webů a smazal minulý běh. `seo.yml` to
hlásí anotací `::error`. `seo/nasucho.js` si `SEO_WEBY` nastaví sám na
domény `.test` (RFC 2606).

## Jak se čte cizí web

Čísla drží `MEZE` v `seo/spolecne.js`, tady jsou jejich důvody.

- `robots.txt` první a ctí se, i pro vlastního robota (`User-agent:
  PapayaiSEO`, jinak skupina `*`); nejdelší pravidlo vyhrává, Allow před
  Disallow. `Disallow: /` pro `*`, Googlebot nebo PapayaiSEO znamená stav
  `zakazano` a jediný dotaz.
- UA `PapayaiSEO/1 (+https://github.com/Dawe583/dsakapp)`: správce webu si
  má mít kde přečíst, kdo a proč ho čte.
- sitemapa z řádků `Sitemap:` v robots, jinak `/sitemap.xml`,
  `/sitemap_index.xml`, `/sitemap-index.xml`, `/sitemap/sitemap.xml`;
  z indexu nejvýš 5 dílčích.
- domov, pak `http://host/` jedním dotazem (T02), pak `llms.txt`, pak
  stránky ze sitemapy (hloubka 1) a z odkazů do hloubky 3.
- nejvýš 50 stránek na web, 1 dotaz za sekundu, 1 souběžně, timeout 30 s,
  nejvýš 3 skoky přesměrování (jen na stejný host), strop těla 2 MB, jen
  `text/html`. Přesměrovaná stránka se neextrahuje, cílová adresa se zařadí
  sama; jinak by web hlásil duplicitní title sám na sebe.
- ukládá se jen strukturální extrakt ve tvaru claude-seo
  `scripts/parse_html.py:87 až 105` (title, meta description a robots,
  canonical jako cesta plus příznak cizího hostu, h1 až h3 a posloupnost
  úrovní, obrázky s alt, rozměry, lazy a srcset, interní odkazy jako cesty
  a počet externích, JSON-LD jako platnost, `@context` a typy, klíče og
  a twitter, počet slov, hreflang s příznakem odkazu na sebe, lang,
  viewport, blokující skripty v head, http zdroje, otisky těla a schématu)
  plus viditelný text oříznutý na 4000 znaků. Surové HTML se zahodí hned po
  extrakci. Extrakt nenese hostname; artefakt žije 3 dny.
- TTFB domova se měří jen jako pole `ms` extraktu; jako nález se nehlásí,
  protože z runneru GitHubu je to hodnota sítě runneru, ne webu.

## Kontroly

Kód, závažnost, kategorie a pevná věta jsou v `seo/kontroly/katalog.js`
a nikde jinde; `overit.js` odmítne kód, závažnost nebo kategorii, které
s katalogem nesedí. Závažnost podle claude-seo Priority Definitions:
kritická blokuje indexaci, vysoká výrazně sráží pořadí, střední je
příležitost, nízká do zásobníku, info na vědomí. Každý kód se na jedné
stránce hlásí nejvýš jednou, počet jde do věty jako číslo.

| kód | závažnost | kategorie | co |
| --- | --- | --- | --- |
| T01 | kritická | technika | domov nevrací 200 (nebo web bez odpovědi, stav `chybi`) |
| T02 | kritická | technika | http nepřesměruje na https |
| T03 | kritická | technika | robots.txt zakazuje celý web |
| T04 | kritická | technika | noindex na domově |
| T05 | kritická | technika | canonical na cizí host nebo smyčka přes jinou stránku |
| T06 | kritická | technika | přesměrování nad 2 skoky nebo smyčka |
| T07 | střední | technika | přesměrování o 2 skocích |
| S01, S02 | vysoká | stránka | title chybí, title stejný jako na jiné stránce |
| S03, S04 | vysoká | stránka | meta description chybí, stejná jako jinde |
| S05, S06 | vysoká | stránka | H1 chybí, víc než jeden H1 |
| S07 | střední | stránka | title nad 60 znaků |
| S08 | střední | stránka | meta nad 160 znaků |
| S09 | střední | obsah | přeskočená úroveň nadpisu |
| S10 | střední | stránka | og značky chybí |
| S11 | střední | stránka | lang na html chybí |
| S12 | nízká | stránka | title pod 30 znaků |
| S13 | nízká | stránka | meta pod 120 znaků |
| M01 | vysoká | technika | meta viewport chybí |
| M02 | info | technika | viewport zakazuje zvětšení |
| X01, X02, X03 | vysoká | schéma | JSON-LD neplatný, bez `@context`, zastaralý typ (HowTo a spol.) |
| X04 | střední, u prázdného kořene info | schéma | žádný JSON-LD |
| X05 | info | schéma | FAQPage (bez bohatého výsledku od května 2026) |
| I01 | vysoká | technika | interní odkaz vede na 4xx/5xx nebo bez odpovědi |
| L01 | vysoká | technika | hreflang bez odkazu na sebe |
| C01 | vysoká | rychlost | HTML nad 2 MB |
| P02 | vysoká | technika | smíšený obsah, http zdroj na https |
| G01, G02 | vysoká | technika | sitemapa chybí; nese adresu s chybou |
| G03 | střední | technika | sitemapa nese přesměrovanou adresu |
| G04 | nízká | technika | sitemapa není v robots.txt |
| G05 | info | technika | priority nebo changefreq, Google je ignoruje |
| O01, O02, O03 | střední | obrázky | bez alt, bez rozměrů, bez lazy (mimo první) |
| O04, O05 | nízká | obrázky | alt mimo 10 až 125, bez srcset |
| R02 | střední | rychlost | tři a víc blokujících skriptů v head |
| H01 až H04 | nízká | technika | HSTS, X-Content-Type-Options, X-Frame-Options, Referrer-Policy (nízká schválně: "don't over-weight security headers") |
| U01 | střední | technika | adresa nad 100 znaků nebo s velkými písmeny |
| A01 | info | ai | robots.txt blokuje roboty AI, jen výpis jmen ze seznamu |
| A02 | info | ai | llms.txt chybí |

Prahy sloučené z claude-seo a ECC (rozpor rozhodnut v docs/41 S5): title
50 až 60, pod 30 nízká, nad 60 střední; meta nad 160 střední, pod 120
nízká; přesměrování 2 skoky střední, nad 2 nebo smyčka kritická
(jednoskokový řetěz http na https je běžný stav a nehlásí se).

Chybějící canonical se nehlásí (Google si ho odvodí). Velikosti obrázků se
neměří (stahování z cizích serverů). Smyčka canonical je jen ta přes
druhou stránku, kterou sběr přečetl.

## Skóre

Váhy z claude-seo `seo-audit/SKILL.md:107 až 117`: technika 22, obsah 23,
stránka 20, schéma 10, rychlost 10, AI 10, obrázky 5. Penalizace za nález:
kritická 40, vysoká 20, střední 8, nízká 3, info 0. Skóre kategorie je
max(0, 100 minus součet penalizací), celek je vážený průměr zaokrouhlený
na celé číslo. Počítá se ze všech nálezů, ne jen z třiceti, které se vejdou
do souboru; `overit.js` odmítne soubor, kde by celek nesedel s kategoriemi.

`nahrada: true` u rychlosti (bez Lighthouse a CWV se odhaduje z blokujících
skriptů a velikosti HTML), u obsahu (bez modelu jen struktura nadpisů)
a u AI (jen robots.txt a llms.txt). Technika, stránka, schéma a obrázky se
měří doopravdy. Je to přiznání, ne kosmetika: appka má u těch tří ukázat,
že číslo je odhad.

Na vzorku: dobrý web 100, špatný web 46 (rozpis v `seo/nasucho.js`, oddíl
Skóre), web s padlým domovem 91 (jen T01, technika 60).

## Drift

Proti minulému `/seo.json` z kořene, čteno jako `tym/sber.js` čte minulý
`tym.json`: chybějící nebo rozbitý soubor je první běh, ne pád. Pravidla
1 až 10 a 13 až 17 z claude-seo `seo-drift/references/comparison-rules.md`;
11 a 12 (CWV, Lighthouse) potřebují klíč k PageSpeed a nejsou.

Porovnávají se **stopy**, tedy otisky sha256 (12 hex) title, meta,
canonical, prvního H1, seznamu H2, JSON-LD a viditelného textu, plus stav,
počet og a noindex, po stránkách podle cesty. Text do souboru nejde: title
nebo H1 by na veřejné adrese prozradil, čí web to je. Pravidlo 6 (H1
změněný z víc než poloviny) se proto bez textu měří jako "první H1 se
změnil" a věta to říká.

## Tvar /seo.json, klíč po klíči

`seo/schema.json`, `additionalProperties: false` všude.

```
{ verze: 1,
  vzniklo: "YYYY-MM-DD",
  weby: [ nejvýš 8 x {
    otisk:    sha256(hostname malými písmeny, bez koncové tečky), 64 hex
    stav:     "ok" | "chybi" | "zakazano"
    stranek:  0 až 50, kolik HTML stránek se posuzovalo
    skore:    0 až 100
    kategorie: { technika, obsah, stranka, schema, rychlost, ai, obrazky:
                 { skore 0 až 100, vaha, nahrada: bool } }
    nalezy:   nejvýš 30 x { kod, zavaznost, kategorie, cesta, text, oprava }
    drift:    nejvýš 20 x { pravidlo 1..10 | 13..17, zavaznost, cesta, text }
    minule:   { vzniklo, skore } | null
    posudek:  nepovinný řetězec 10 až 600 (ve vlně 18 se nepíše)
    stopy:    nejvýš 50 x { cesta, stav, title, meta, canonical, h1, h2,
                            schema, telo (12 hex | null), og, noindex }
  } ] }
```

`zavaznost` je `kriticka | vysoka | stredni | nizka | info`. `cesta` začíná
lomítkem, nenese host (schéma i `overit.js`), nejvýš 200 znaků. `text`
nejvýš 160, `oprava` nejvýš 200, obojí pevné věty z katalogu plus číslo,
nikdy slovo ze stránky. Nálezy jsou seřazené od kritických.

**Pole `stopy` je nad rámec tvaru z docs/41 S2** a je tu proto, že drift
se bez otisků z minulého běhu spočítat nedá a jiný trvalý soubor mezi
běhy neexistuje (artefakty a cache vyprší). Nese jen otisky. Čtečka
v appce ho nečte a má ho ignorovat; do 256 kB se vejde i plných 8 webů
po 50 stránkách (na vzorku 8 webů 52 kB).

Otisk místo domény, protože `/seo.json` visí na veřejné adrese jako
`nalezy.json` a seznam webů klientů je seznam klientů (otázka 7 v docs/41
se tím zužuje na to, zda smí ven i otisky).

## Zámky

1. **Texty skládá kód**, z pevných vět katalogu a čísel. Cizí stránka
   nemá jak do věty dostat slovo, natož pokyn.
2. **Doména nikam.** Extrakt nese cesty, ne hostname; soubor nese otisk;
   `overit.js` odmítne cestu, která začíná `//` nebo vypadá jako doména.
3. **Zámky z Lovce na každý text**: titul (stopa jména člověka), e-mail,
   telefon, odkaz, ostrá závorka, řídicí znak, pomlčka U+2010 až U+2015
   a U+2212, mezera na kraji.
4. **Kód z uzavřeného výčtu**, závažnost a kategorie podle katalogu, skóre
   podle kategorií. Soubor, který lže obrazovce, neprojde.
5. **Ověření před zápisem**, dvakrát: krok v `seo.yml` a znovu v `zapis.js`.
   Když neprojde cokoli, nezapíše se nic a běh skončí nenulovým kódem.

## Brána: seo/nasucho.js

`node seo/nasucho.js`: 106 ověření, kód 0, bez sítě. Síť je podstrčená
funkce místo `fetch`, ne lokální server: vrací skutečné objekty `Response`,
takže čtení hlaviček, proudu těla a stropu bajtů jde stejnou cestou jako
naostro, a navíc předvede smyčku, tři skoky, http bez přesměrování, web
bez odpovědi a tělo nad 2 MB, což by server na localhostu nepředvedl bez
námahy. Z volání se přesně spočítá, kolik dotazů padlo a kam sběr nesměl.

Vzorek bez jediného jména: domény `.test`, slova Web, Služba, Stránka,
Přehled. `stranky/uvod.html` je dobrá (title 55, meta 155, jeden H1,
canonical na sebe, JSON-LD Organization, og, viewport, lang, obrázky s alt
a rozměry), `stranky/sluzby.html` špatná (bez title, dva H1, obrázek bez
alt, http skript, canonical na cizí host, HowTo, meta 190, noindex),
`stranky/spa.html` prázdný kořen, dlouhé tělo nad 2 MB a dvojník dobré
stránky se vyrábí za běhu. Osm zkušebních webů: dobrý (0 nálezů, 100),
špatný (45 nálezů, 30 v souboru, 46), padlý domov, zakázaný, bez sitemapy,
bez odpovědi, s 80 odkazy (strop 50), s řetězem do hloubky 4 (čte se 3).

Zkouší se: vstup (`SEO_WEBY`, strop 8, prázdná proměnná končí `sber.js`
kódem 1 bez extraktu), sběr (počty dotazů, UA, timeout, robots, strop,
hloubka, přesměrování, smíšený obsah, jen text/html, extrakt bez domény
a bez HTML), kontroly (každý ze 49 kódů právě jednou napříč špatnými weby,
nula na dobrém), skóre (46 nezávislým výpočtem i připnuté, dvakrát
stejné), drift (podstrčený minulý soubor dá právě pravidla 2, 5, 9 a 17),
útok (18 podob: mail, odkaz, doména v cestě, dvojité lomítko, pomlčka,
telefon, značka, neznámý kód, jiná závažnost, verze 2, pole navíc, špatné
skóre, devátý web, otisk dvakrát, text nad 160, doména ve stopě, datum
z budoucnosti; každá neprojde a `zapis.js` nic nezapíše), řetěz přes
skutečné podprocesy `hodnoceni.js`, `overit.js`, `zapis.js` (zapíše,
podruhé nemění, prázdno přes plné nezapíše, výstup bez domény, pod
256 kB), hygiena (bez pomlček, jen `.test`, `python3 preview/fikce.py seo/`
vrací 0).

Další brány dráhy: `python3 preview/fikce.py seo/ docs/42-seo.md` 0,
`python3 preview/_pomlcky.py seo/ docs/42-seo.md .github/workflows/seo.yml`
0, `node hunter/nasucho.js` beze změny (241 ověření, 0), `grep permissions
.github/workflows/seo.yml` jedno právo zápisu v zapis a žádné `secrets`
v sber, hodnoceni a zapis.

Naměřený stav po vlně 18 i s cestami k logům, včetně čísla
`hunter/nasucho.js` po dráze D7: `docs/41-vlna18.md`, oddíl 12.

## Co se přebírá z claude-seo a co ne

| zdroj | přebírá se | nepřebírá se |
| --- | --- | --- |
| seo-audit | váhy 22/23/20/10/10/10/5, Priority Definitions | výpočet skóre (nedefinuje ho, doplněna penalizace 40/20/8/3/0), subagenti, DataForSEO, Google API |
| seo-technical | kontroly robots, canonical, hreflang, viewport, hlavičky s nízkou vahou, řetězy | Playwright, CWV, JS rendering |
| seo-schema | zastaralé typy, FAQPage jako info | validace proti schema.org |
| seo-sitemap | nález sitemapy z robots a obvyklých cest, adresy s chybou a přesměrované, priority/changefreq | limity 50 000 adres a 50 MB (sběr čte nejvýš 50 stránek) |
| seo-images | alt 10 až 125, rozměry, lazy, srcset | velikosti souborů, formáty (stahování z cizích serverů) |
| seo-drift | pravidla 1 až 10 a 13 až 17 nad otisky | 11 a 12 (CWV, Lighthouse), text H1 pro poměr podobnosti |
| seo-geo | seznam robotů AI, llms.txt jako info | citovatelnost, E-E-A-T (model, vlna 19) |
| scripts/parse_html.py | pole extraktu jako specifikace | Python a BeautifulSoup (holý Node) |
| ECC seo | dolní mez meta 120, tvar nálezu SEVERITY, Location, Issue, Fix jako kod, zavaznost, cesta, text, oprava | nástroje u modelu |
| coreyhaines seo-audit | curl nevidí JSON-LD z JavaScriptu, proto X04 u prázdného kořene jen info | |

## Co David nastaví rukama

1. **GitHub Variables `SEO_WEBY`**: adresy https oddělené čárkou, nejvýš 8;
   nejdřív jen vlastní web, weby klientů po odpovědi na otázku 7 v docs/41.
   Žádný soubor v repozitáři.
2. Jeden běh `seo.yml` přes `workflow_dispatch`. Jeho skóre a snímek karty
   jsou ostrý výsledek vlny 18 (docs/41 oddíl 2).
3. Volitelně později `OPENROUTER_API_KEY` nebo `ANTHROPIC_API_KEY` a
   `PRIME_MODEL_MAPA` pro posudek; bez `seo/posud.js` to dnes nic nespustí.

## Předání pro D6b (čtečka a karta v appce)

- `SEO_KDE = '/seo.json'`, verze `1`; jiná verze se zahodí celá.
- Párování: `sha256(hostname klient.web malými písmeny, bez koncové tečky)`
  proti `weby[].otisk`; stejný vzorec jako `otisk()` v `seo/spolecne.js`.
- Čtečka musí umět: `stav` (`ok`, `chybi`, `zakazano`; u dvou posledních
  je `stranek` 0 a skóre jen z T01 nebo T03), `skore` 0 až 100 a
  `kategorie[k].nahrada` (ukázat, že je to odhad), `nalezy` seřazené od
  kritických (tři nejvážnější), `drift` (řádek), `minule` (null při prvním
  běhu, jinak `{ vzniklo, skore }` pro šipku nahoru nebo dolů), `posudek`
  nepovinný, `stopy` ignorovat.
- Umýt: `text`, `oprava` přes `zvenkuText`; `cesta` pustit jen jako `/…`
  bez hostu; čísla oříznout 0 až 100; nálezů nejvýš 30, driftu 20.
- `vercel.json`: `/seo.json` s `Cache-Control: no-store`; `sw.js:74`
  `ZVENKU` dostane `'/seo.json'` rukou; `build.py` `osivo_seo()` jako
  protějšek `osivo_nalezy()`.
- Prázdný stav: bez souboru `zvenku.seo()` vrací `{ kdy: '', weby: [] }`.

## Co zbývá

- `seo/posud.js` a `seo/plan.js` (model přes `hunter/mozek.js`
  s `--no-tools`; plan s nástroji až po rozhodnutí v docs/13): vlna 19.
- PageSpeed Insights, Search Console, IndexNow, Playwright: dva řádky
  tady a nic v kódu, dokud nebude klíč a důvod.
- Přehled webů a drift v Reportu: vlna 19, až budou data z ostrého běhu.
- Pravidlo driftu 6 s poměrem podobnosti: jen kdyby se rozhodlo, že text
  H1 smí na veřejnou adresu; dnes nesmí.
