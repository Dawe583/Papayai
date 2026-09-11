# Vlna 9: první ostrý build na App Store, iPhone i MacBook, a web zůstává

26. srpna 2026. Zadání Davida: "aby všechno bylo perfektně zarovnané
a perfektní kompozici, aby cela aplikace splňovala úplně všechny podmínky
pro deploy na App Store a byl hotovy úplně první ostrý build teto aplikace
a ja si ji mohl stáhnout na iPhone a MacBook zároveň. Dale ale musí zůstat
i web-app aby jsem si ji mohl otevřít i v prohlížeči."

## 0. Co tenhle dokument ruší

`docs/04-plan.md` má řádek **"Appka jde jen na moje zařízení, nikdy do App
Store."** Tenhle plán ho ruší. Nechává se v dokumentu jako přeškrtnuté
rozhodnutí s datem, ne se maže: rozhodnutí, které se otočilo, se má dát
dohledat i s důvodem.

`ios/Papayai/README.md` má oddíl "Až přijde řada na iPhone" se čtyřmi
změnami v projektu. Ta řada přišla.

## 1. Co já udělat NEMŮŽU a co zbude na Davida

Tohle stojí na začátku schválně, aby to nebylo překvapení na konci.

| co | proč to nejde odsud |
| --- | --- |
| odeslat build | chce Apple Developer účet, 99 USD ročně |
| podepsat appku | chce certifikát a Team ID z toho účtu |
| přeložit v Xcode | Xcode 26 běží jen na macOS, tady je Linux |
| screenshoty do obchodu | vyrobit jde, nahrát ne |
| demo účet pro recenzenta | chce zásah v Supabase |
| ověřit CORS pro papayai:// | chce zásah v Supabase |

Cíl vlny je tedy: **repozitář ve stavu, kdy Davidovi zbude otevřít Xcode,
vybrat tým a stisknout Archive.** Všechno ostatní musí být hotové.

## 2. Rozhodnutí, které tahle vlna dělá za Davida

**PRVNÍ BUILD JDE JEN JAKO iOS APPKA a na Macu poběží přes zaškrtávátko
"iPhone and iPad Apps on Apple Silicon Mac".**

Cesty byly tři a rozhodlo tohle:

| cesta | jeden záznam | co to stojí |
| --- | --- | --- |
| dva nativní cíle | ne, dva | dvojí review, dvojí screenshoty, sandbox |
| Mac Catalyst | ano | Mac dostane rozvržení iPadu, ne nativní okno |
| iOS appka na Apple silicon | ano | jedno odeslání, žádné Mac screenshoty |

Třetí cesta dá Davidovi appku na obou zařízeních z jednoho odeslání a bez
druhé sady artefaktů. Má dvě podmínky, obě splněné: MacBook musí být Apple
silicon a macOS 11 nebo novější.

**DAŇ, KTEROU TA VOLBA MÁ, A JAK SE PLATÍ.** Appka dnes v `Info.plist`
povoluje jen portrét a nese `UIRequiresFullScreen`. V téhle cestě by se na
Macu otevřela v pevném okně velikosti telefonu a **dvě dráhy stolu by se
nikdy neukázaly**. Proto k té volbě patří tři změny, které bez sebe nedávají
smysl:

1. `TARGETED_DEVICE_FAMILY = "1,2"`, tedy iPhone i iPad
2. všechny čtyři orientace, ne jen portrét
3. `UIRequiresFullScreen` pryč (od iPadOS 26 je stejně zastaralý, TN3192)

Po nich se okno na Macu dá roztáhnout přes práh stolu 900 bodů a příchozí
je široké rozvržení, které appka umí. Cena je jedna: **iPad screenshoty
budou povinné**, protože rodina 2 je v seznamu.

Nativní macOS cíl, který v repozitáři už je, se NERUŠÍ. Zůstane pro druhou
vlnu. Pozor na past: až se macOS platforma přidá k témuž záznamu, **nahradí
iOS appku na Mac App Store** a stávající uživatele Apple sám převede. Zpět
to nejde a rozdělené záznamy už nikdy nespojíš.

## 3. Blokátory uploadu. Bez nich se build ani nenahraje

| # | kde | co |
| --- | --- | --- |
| A1 | `AppIcon.appiconset` | iOS ikona 1024x1024 **bez alfa kanálu**, art přes celé plátno. Dnešní `papayai-512x512@2x.png` je RGBA a má 35,4 procenta plátna průhledného. Ověřeno hlavičkou PNG: typ barvy 6. Upload spadne na `ITMS-90717`. |
| A2 | `Contents.json` | položka `idiom universal, platform ios, size 1024x1024`. Dnes je tam deset položek a všech deset je `idiom mac`. |
| A3 | `project.pbxproj` | `SDKROOT` na `auto`, `SUPPORTED_PLATFORMS` na `"iphoneos iphonesimulator macosx"` v projektu i v cíli, přidat `TARGETED_DEVICE_FAMILY = "1,2"` |
| A4 | `project.pbxproj` | `CODE_SIGN_STYLE` na `Automatic`, `CODE_SIGN_IDENTITY = "-"` pryč, `DEVELOPMENT_TEAM` **doplní David** |
| A5 | `Info.plist` | `ITSAppUsesNonExemptEncryption = false`. Appka šifruje jen systémovým HTTPS, to je osvobozené. Bez klíče se dotazník otevírá při každém uploadu. |
| A6 | stroj Davida | **Xcode 26 nebo novější.** Od 28. dubna 2026 se nic staršího nenahraje. |

## 4. Blokátory review. Nahraje se, ale zamítnou

| # | kde | co |
| --- | --- | --- |
| B1 | nová obrazovka a `docs/` | **zásady soukromí.** Musí říct, co jde do Supabase (mail, tokeny), co zůstává v přístroji (localStorage, IndexedDB) a jak požádat o smazání. V repozitáři dnes nejsou vůbec. |
| B2 | Settings | **odkaz na zásady uvnitř appky.** Guideline 5.1.1(i) chce obojí, pole v obchodě i odkaz v appce. |
| B3 | Supabase | **demo účet s předem nastaveným heslem.** Registrace je vypnutá (`disable_signup: true`) a obnova hesla mailem se do obalu nedostane, protože odkaz míří mimo schéma `papayai://`. Recenzent se dnes nemá jak přihlásit. **Dělá David.** |
| B4 | `preview/app.js` | **Team zůstane v obalu prázdný**, README obalu to sám přiznává. Prázdná obrazovka je nález 2.1. Buď se snímek `tym.json` upeče do appky jako u Radaru, nebo se obrazovka v obalu skryje. |
| B5 | Report | `window.print()` ve WKWebView nejspíš nedělá nic. Ověřit; když ne, tlačítko nahradit sdílením. |
| B6 | `preview/ucet.js` | **mazání účtu.** Dnešní `smaz()` maže jen přihlášení z přístroje, ne účet. Guideline 5.1.1(v) chce smazání celého záznamu. |
| B7 | Supabase | **CORS pro původ `papayai://`.** Když neprojde, moduly Automation budou v obalu mrtvé, zatímco v prohlížeči pojedou. **Ověří David.** |
| B8 | `index.html` | proklikat 22 odkazů ven (nen.nipez.cz 14x, join.titans.eu 4x, cz.linkedin.com 4x). 2.1(a) chce funkční adresy. |

## 5. Guideline 4.2, a proč je to největší riziko

Zamítací text, který Apple u obalů nad webem posílá, zní: *"Your app
provides a limited user experience as it is not sufficiently different from
a mobile browsing experience."* A pokračuje větou, kterou je nutné znát:
*"Including iOS features such as push notifications, Core Location, and
sharing do not provide a robust enough experience."*

Apple na tohle nemá kontrolní seznam, rozhoduje recenzent. **Záruku nedá
nikdo.** Papayai má dva silné argumenty a jednu slabinu:

* **pro:** celý obsah je v balíčku, nic se netahá ze sítě. Není to
  přebalený web, recenzent nemá adresu, kterou by otevřel v Safari se
  stejným výsledkem. Splňuje 2.5.2 nadprůměrně.
* **pro:** funguje celá offline, 37 pohledů, ne stránka s odkazy.
  Číslo je naměřené nad sestavením 27. srpna, ne odhadnuté: `build.py`
  hlásí 34 obrazovek a 3 vysunuté plochy, galerie kreslí 37 rámečků
  telefonu a v `index.html` je 35 bloků `class="screen"` (34 obrazovek
  a rejstřík; vysunuté plochy blok `screen` nemají, otevírají se nad
  obrazovkou). V zadání stálo 32 a podstřelené číslo tenhle argument
  proti 4.2 zbytečně oslabovalo.
* **proti:** jediné `WKWebView` přes celou obrazovku, ani jeden nativní
  prvek. Obal sám v komentáři říká, že nedělá nic víc.

Slabinu zavírají čtyři nativní věci. Nejsou to ozdoby, každá řeší i jinou
vadu:

| # | co | co tím spraví navíc |
| --- | --- | --- |
| C1 | sdílení přes systémový panel místo tichého zápisu do Documents | vývozy na iPhonu dnes padnou tam, kam uživatel nevidí, tedy mrtvé tlačítko |
| C2 | nativní menu a klávesové zkratky na macOS | appka bez menu vypadá na Macu jako cizí těleso |
| C3 | rychlé akce na dlouhý stisk ikony | manifest webu je má, obal ne. Zrcadlí se, nevymýšlí. |
| C4 | Handoff mezi iPhonem a Macem | appka je na obou, věcně to sedí |

Notifikace se **nepřidávají**. Apple jimi v zamítacím textu sám
argumentuje jako nedostatečnými a přinesly by APNs, entitlement a další
štítek v soukromí.

## 6. Info.plist a privacy manifest

| # | co |
| --- | --- |
| D1 | `CFBundleShortVersionString` na `$(MARKETING_VERSION)`, `CFBundleVersion` na `$(CURRENT_PROJECT_VERSION)`. Dnes jsou natvrdo vedle týchž hodnot v projektu, tedy dvě pravdy o jedné věci. |
| D2 | `UIRequiresFullScreen` pryč, viz oddíl 2 |
| D3 | orientace: všechny čtyři |
| D4 | `NSHumanReadableCopyright` je prázdný, vyplnit |
| D5 | **nepřidávat** `NSAppTransportSecurity` (všechno je https), `UIBackgroundModes` (nic neběží na pozadí), `CFBundleURLTypes` (schéma se registruje v kódu) |
| E1 | nový `PrivacyInfo.xcprivacy`: `NSPrivacyTracking false`, prázdné `NSPrivacyTrackingDomains`, prázdné `NSPrivacyAccessedAPITypes` (nativní kód žádné API s povinným důvodem nevolá), `NSPrivacyCollectedDataTypes` mail a ID uživatele, vázané na uživatele, účel chod appky |

**Co se do štítků soukromí NEHLÁSÍ:** localStorage a IndexedDB. Apple
"collect" definuje jako odeslání dat z přístroje; data, která ho neopustí,
se nevykazují. Hlásí se jen to, co jde do Supabase.

## 7. Kompozice a zarovnání. Deset pravidel, devět z nich dnes padá

Průzkum osm předních rozhraní ZMĚŘIL v prohlížeči (Linear, Stripe, Vercel,
Notion, Radix, Tailwind, MUI, shadcn) a proti nim změřil Papayai. Čísla níž
jsou naměřená, ne opsaná z článků.

### 7.1 Proč věci vypadají nalepené, a je na to zákon

**Pure Distance Law** (Kubovy a Wagemans 1995): seskupování podle blízkosti
nezávisí na absolutní vzdálenosti, ale na POMĚRU vzdáleností. Správná
měřená veličina tedy není "kolik bodů je mezi kartami", ale **poměr vnější
mezery k největšímu vnitřnímu odsazení**. Když klesne k jedné, oko přestane
vědět, co k čemu patří.

Apple to má v HIG jako jediné číslo o odstupech v celém dokumentu: **12
bodů kolem prvku s rámečkem, 24 bodů kolem prvku bez rámečku.** Nakreslená
hranice nahradí polovinu potřebné mezery.

Naměřeno: Vercel 2,2. Linear 1,25 az 1,33. Notion 0,7 az 0,9 (spodní hrana,
drží to jen dvoubodovým rámem). Papayai medián 1,5, ale **nejhůř 0,5** na
Clients na 402: karty jsou 8 bodů od sebe a 15 bodů od obsahu uvnitř. Přesně
to David popisuje jako nalepené.

**Vnitřní odsazení se musí měřit k INKOUSTU, ne z padding.** Naměřeno, že
u Vercelu, Notionu i Stripu je padding na kartě nula a odsazení nese vnořený
obal. Měřit padding proto vrátí nulu tam, kde je opticky 26 bodů.

### 7.2 Deset pravidel

| # | jméno | laťka | čím doloženo |
| --- | --- | --- | --- |
| 1 | **proximita** | poměr vnější mezery k vnitřnímu odsazení **≥ 1,0** u plochy s hranicí, **≥ 1,5** bez hranice | Apple 12/24, Pure Distance Law, Vercel 2,2, Linear 1,3 |
| 2 | **žebřík** | každá svislá mezera ze sady 8, 16, 24, 40, 48, 72 ± 0,5 | MUI 8n, M3 8 dp, Radix 4 az 64 |
| 3 | **osy** | **≤ 5** svislých os mimo mřížky a tabulky, a **nula** téměř-os v pásmu 0,5 az 4,0 bodu | medián osmi rozhraní 4,5 osy |
| 4 | **číslice** | 100 procent číselných políček tabulkových | Space Grotesk má jedničku o 3 body užší, čtyřmístné číslo se posune až o 12 |
| 5 | **rastr řádky** | proklad je násobek 4, velikostí písma ≤ 6, prokladů ≤ 6 | doktrína má šest stupňů |
| 6 | **dotyk** | ≥ 44x44, nebo ≥ 24x24 se středy ≥ 24 od sebe a zapsanou výjimkou | Apple 44, Material 48, WCAG 2.2 AA 24 |
| 7 | **hustota** | pokrytí inkoustem **12 az 55 procent** prvního okna | Radix 10,6, Tailwind 18,2, MUI 22,8, shadcn 26, Notion 32,8, Vercel 37,8, Linear 50,9 |
| 8 | **rádius** | ≤ 3 různé hodnoty na obrazovku | doktrína povoluje jednu plus pilulku a kruh |
| 9 | **stín** | ≤ 5 receptů, každý ze žebříku elevace | dnes prochází, je to rohatka proti rozjetí |
| 10 | **okraj a díra** | levý a pravý okraj se liší ≤ 1 bod, největší díra ≤ 72 bodů | největší krok žebříku |

Číslo v pravidle 4 se opravilo z 9 na 12. Přeměřeno 27. srpna nad
sestavenou appkou v písmu appky (Space Grotesk, proporcionální číslice,
`font-variant-numeric: normal`): nejužší číslice je jednička, nejširší
je NULA, ne sedmička, a rozdíl mezi nimi je 3 body na 12, 13, 14 i 16 px,
tedy ve všech velikostech, kde v appce stojí čísla. Čtyřmístné číslo se
tím posune o čtyřnásobek, tedy o 12 bodů (naměřeno: 12 px dává 12,0,
15 px 16,0 a 32 px 32,0). Laťka pravidla se tím nemění, jen jeho doklad.

### 7.3 Co appka dnes NEPLNÍ, naměřeno

Devět z deseti. Prochází jedině pravidlo 9.

| pravidlo | dnešní stav |
| --- | --- |
| 1 proximita | nejhůř **0,5** proti laťce 1,0 (Clients na 402) |
| 2 žebřík | **12 mezer mimo žebřík** na jediné obrazovce (Home na 1440) |
| 3 osy | **11 os a šest téměř-os po 3,5 bodu** na Kalendáři |
| 4 číslice | tabulkových je **5 z 11** čísel na Home |
| 5 rastr | **9 velikostí písma** místo 6, čtyři proklady mimo rastr 4 |
| 6 dotyk | **osm cílů pod 44 bodů**, z toho čtyři na Kalendáři |
| 7 hustota | **2,8 az 10,2 procenta** na stole, pod dolní mezí celého pole |
| 8 rádius | až **sedm rádiusů** na obrazovku proti třem |
| 10 díra | **392 bodů** na Radaru proti stropu 72 |

Pravidla 1, 3 a 7 odpovídají přímo na Davidovy dvě věty: 1 měří nalepenost,
3 měří zarovnání a 7 měří, jestli obrazovka na stole nezůstává prázdná.
**Ani jedno z nich dnes žádná z devíti bran nepočítá.**

### 7.4 Jedno číslo, kterému se v téhle vlně vyhneme

Věta "bílé místo zvyšuje porozumění o 20 procent (Lin, 2004)" koluje po
designové literatuře a je to CHYBNÁ CITACE: Lin ve své studii o bílém místě
ani o okrajích nezjistil nic. Doložitelná je Chaparro: čtenáři rozumí textu
s okraji lépe a 80 procent dává přednost více bílého místa. Kdo bude tuhle
vlnu obhajovat čísly, ať cituje Chaparra, ne Lina.

## 8. Brána, která to udrží

Nová brána `ios/Papayai/store.py` (nebo rozšíření `nasucho.py`) hlídá to,
co dnes nehlídá nikdo:

* iOS ikona existuje, je 1024x1024 a **nemá alfa kanál**
* `Contents.json` má položku pro iOS, ne jen deset položek pro mac
* `SUPPORTED_PLATFORMS` obsahuje iphoneos, `TARGETED_DEVICE_FAMILY` je "1,2"
* `ITSAppUsesNonExemptEncryption` je v plistu
* `PrivacyInfo.xcprivacy` existuje a je platný plist
* verze se čte z proměnných, ne natvrdo
* v appce je odkaz na zásady soukromí
* v repozitáři není žádný klíč ani token

Brána, která hlásí číslo a neumí ukázat, z čeho ho spočítala, se ověřuje
draho. Tahle proto u každého nálezu vypíše soubor a řádek.

## 9. Co se nesmí rozbít

Web-app zůstává. Je to týž `index.html`, obal ho jen obaluje. Po celé vlně
musí `python3 preview/build.py` projít, appka se musí otevřít v prohlížeči
a service worker musí dál kešovat. **Nic z App Store příprav nesmí sáhnout
na to, jak appka běží na webu.**

## 10. Balíčky před cloudovým odesláním

Repozitář umí z jednoho sdíleného schématu postavit oba instalační soubory
ve workflow `.github/workflows/obal.yml`:

- `Papayai-mac.dmg` obsahuje ad hoc podepsanou `Papayai.app`, odkaz do
  `/Applications` a přibalený `Contents/Resources/Web/index.html`.
- `Papayai-ios.ipa` obsahuje `Payload/Papayai.app/Web/index.html` a zůstává
  nepodepsaná. Certifikát, provisioning profil ani Team ID se do veřejného
  repozitáře ani do tohoto buildu nepřidávají.

Workflow DMG po vytvoření ověří, připojí jen ke čtení a znovu zkontroluje
podpis i obsah. IPA se sestaví s `CODE_SIGNING_ALLOWED=NO` a podepíše se až
lokálně přes Xcode, SideStore, AltStore nebo Sideloadly. Cloudové odeslání
do App Store Connect zůstává samostatný pozdější krok s účtem vlastníka.
