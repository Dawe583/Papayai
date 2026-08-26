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
* **pro:** funguje celá offline, 32 obrazovek, ne stránka s odkazy.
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

## 7. Kompozice a zarovnání

Druhá půlka zadání. Řídí se samostatným průzkumem a jeho deseti měřitelnými
pravidly; ta se zapíšou jako brána, ne jako doporučení. Vlna dostane tvar
až podle nich, aby se čísla nevymýšlela od stolu.

Jedno pravidlo platí bez ohledu na průzkum, protože ho David řekl přímo:
**mezi plochami musí být vidět mezera.** Nalepené karty jsou vada.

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
