# Papayai na iPhonu a na MacBooku bez Xcode a bez placení

27. srpna 2026.

Otázka zněl doslova takhle: jak si tuhle appku stáhnout na iPhone a na
MacBook, aniž bych musel cokoli platit a aniž bych sahal na Xcode.

Odpověď má tři cesty a liší se v tom, co za ně zaplatíš časem. Dvě
z nich fungují dneska a nepotřebují od nikoho nic. Třetí je pro případ,
že chceš na telefonu doopravdy nativní balíček.

| | co dostaneš | co to stojí | jak dlouho vydrží |
| --- | --- | --- | --- |
| 1. Web app | ikona na ploše, appka přes celou obrazovku, offline | nula, dvě klepnutí | napořád |
| 2. Balíček pro Mac | .dmg s .app pro Aplikace | nula, jedno kliknutí v Actions | napořád |
| 3. Balíček pro telefon | .ipa vedle App Store | nula, ale Apple ID a podpis | 7 dní, pak obnovit |

Doporučení je cesta 1 na obojí a cesta 2 navrch, pokud chceš appku na
Macu mít i bez sítě a bez prohlížeče. Cesta 3 je poctivě popsaná níž,
ale nedostaneš z ní nic navíc a platíš za ni obnovováním každý týden.
Důvod je v oddílu 5.

## 1. Cesta první, web app. Nic se nestahuje a přesto to je appka

Papayai je jeden soubor a je to plnohodnotná web app. V kořeni repozitáře
leží `manifest.webmanifest`, `sw.js` a pět ikon, takže obě soustavy Applu
appku poznají a chovají se k ní jako k appce, ne jako ke stránce.

### iPhone

Otevři appku v **Safari**, ne v Chromu. Pak tlačítko sdílení, tedy ten
čtvereček se šipkou nahoru, a **Přidat na plochu**.

Co tím vznikne: ikona mezi ostatními appkami, spuštění na celou obrazovku
bez adresního řádku, vlastní okno v přepínači appek a offline provoz,
protože `sw.js` si appku uloží při první návštěvě. Od iOS 26 se takhle
přidaná stránka otevírá jako web app rovnou, i kdyby manifest neměla.

Musí to být Safari. Push a instalace na plochu jsou na iOS vyhrazené
Safari a stránkám přidaným tímhle způsobem, jiné prohlížeče tuhle cestu
nemají.

### MacBook

Otevři appku v **Safari** a v horní nabídce **Soubor a Přidat do Docku**.
Vyžaduje macOS 14 Sonoma nebo novější.

Co tím vznikne: appka s vlastní ikonou v Docku, vlastní okno, vlastní
historie a cookies oddělené od Safari a žádná stopa prohlížeče uvnitř.
Zkratky z manifestu, tedy Capture, Jobs, Cash a Runway, se objeví
v nabídce Soubor a v místní nabídce ikony v Docku. Odkaz na appku
kliknutý kdekoli jinde se otevře rovnou v ní.

### Co u téhle cesty vědět

Appka drží data v prohlížeči, hlavní úložiště je IndexedDB a záložní
`localStorage`, viz `preview/data.js` (`DB_JMENO`, `SKLAD`, `KLIC`).
Server v tom není žádný, takže data jsou jen tam, kde je appka spuštěná.
Dvě věci z toho plynou a obě platí pro všechny tři cesty stejně.

Za prvé, iOS umí úložiště webových appek uklidit, když v telefonu dochází
místo. Není to těch sedm dní jako u obyčejných stránek, appka přidaná na
plochu je proti tomu chráněná, ale jistota to není.

Za druhé, a to je důležitější, **appka na telefonu a appka na Macu jsou
dvě různé databáze.** Nic se mezi nimi nesynchronizuje. Přenáší se ručně
přes zálohu, System a zálohovat na jednom a načíst na druhém.

Neplatí to jen mezi zařízeními. Každá z těch tří cest má vlastní
úložiště, protože každá běží v jiném kontextu: web app na ploše má svoje,
web app v Docku má svoje oddělené i od Safari na témž Macu a nativní obal
má vlastní datové úložiště WKWebView. **Vybrat si jednu cestu na zařízení
a držet se jí** je proto lepší než mít appku dvakrát a divit se, že
zakázka zadaná v jedné není v druhé.

Appka musí být jednou dosažitelná po https, aby si ji Safari vzalo. To už
platí, repozitář má `vercel.json` a nasazuje se na Vercel.

## 2. Cesta druhá, balíček pro Mac postaví GitHub

Tady je ta část, kvůli které tenhle dokument vznikl.

Obal `ios/Papayai` postaví jenom Xcode a Xcode běží jenom na macOS.
Z toho se dá snadno usoudit, že bez patnácti giga staženého Xcode se
k appce v Aplikacích nedá dostat. Není to pravda: **macOS běžec v GitHub
Actions je Mac s předinstalovaným Xcode a na veřejném repozitáři je
zadarmo a bez stropu minut.** Stroj se nekupuje, půjčí se na deset minut.

V repozitáři je na to `.github/workflows/obal.yml`. Postup:

1. GitHub, záložka **Actions**, vlevo **Obal**.
2. **Run workflow**, větev `main`, potvrdit.
3. Počkat, je to zhruba deset minut.
4. Dole na stránce běhu jsou dva artefakty. Stáhnout **Papayai-mac**.
5. Rozbalit artefakt, otevřít `Papayai-mac.dmg` a `Papayai.app` přetáhnout na odkaz `Applications`.
6. **První spuštění pravým tlačítkem a Otevřít**, ne dvojklikem.

Artefakt z Actions ale vydrží **90 dní** a stáhne ho jen přihlášený.
Když chceš odkaz, který drží napořád a dá se otevřít rovnou v telefonu,
pusť to značkou:

```
git tag v1.0.0 && git push origin v1.0.0
```

Druhá práce v tomtéž souboru pak oba balíčky přiloží k vydání. Práce,
která staví, u toho zůstává jen se čtením a právo zápisu má ta, která
nestaví nic; je to týž postup, jaký v repozitáři drží `hunter.yml`
a `tym.yml`. Ze stejného důvodu se vydání zakládá přes `gh`, které je na
běžci od GitHubu, a ne přes rozšířenou cizí akci: **jediná práce se
zápisem si do sebe nemá pouštět cizí kód.**

Tahle druhá práce je jediná část souboru, která **ještě neběžela**.
První, ta stavějící, běžela dvakrát, viz čísla níž.

Ten šestý krok je jediné místo, kde to může zadrhnout, a je dobré vědět proč.
Balíček je podepsaný nastojato, tedy sám sebou, ne certifikátem od Applu.
Na tomhle Macu se spustí, ale protože přišel ze sítě, má na sobě značku
karantény a Gatekeeper na dvojklik odpoví, že appka je z neověřeného
zdroje. Otevření pravým tlačítkem je ta oficiální výjimka a je potřeba
jenom napoprvé. Kdo to má radši z řádky:

```
xattr -dr com.apple.quarantine /Applications/Papayai.app
```

Placený účet by tenhle krok odstranil, protože by se dal balíček
notarizovat. Nic jiného by nepřinesl.

### Změřeno, ne odhadnuto

Workflow běžel 27. srpna dvakrát a obojí prošlo napoprvé.

| | běh 33096294001 | běh 33096542228 |
| --- | --- | --- |
| stroj | macos-latest | macos-latest |
| kroků zelených | 11 z 11 | 11 z 11 |
| build pro Mac | 43 s | 48 s |
| build pro telefon | 19 s | 60 s |
| celý běh | 79 s | 125 s |
| tehdejší `Papayai-mac.zip` | 1 423 983 B | odevzdán |
| `Papayai-ios.ipa` | 1 439 705 B | odevzdán |

Druhý běh je ten, který něco dokazuje. V prvním se podpis jen VYPSAL
a krok měl na konci `|| true`, takže balíček bez podpisu by prošel
zelený a nespustil by se až na stole. Druhý běh podpis ověřuje tvrdě,
`codesign --verify --strict` a `grep -q 'Signature=adhoc'`, a k tomu
kontroluje, že `Contents/Resources/Web/index.html` v balíčku doopravdy
je. Krok "Zabalit Mac" prošel, takže obojí sedí.

Současný workflow místo tehdejšího ZIP vyrábí `Papayai-mac.dmg`. Obraz
po vytvoření ověří příkazem `hdiutil verify`, připojí jen ke čtení a znovu
zkontroluje appku, podpis i přibalený `Web/index.html`. Historická čísla
výš proto dokazují Xcode build a podpis, ne nový krok DMG; ten se definitivně
ověří prvním během workflow po nahrání změny na GitHub.

Deset minut z prvního odhadu tady nikdo nepotřeboval. Ani dvě.

## 3. Cesta třetí, balíček pro telefon

Tentýž běh vyrábí i druhý artefakt, **Papayai-ios**, a je to `.ipa`.
Je **nepodepsaný**, schválně. Podepsat ho na GitHubu by znamenalo dát do
repozitáře certifikát a Team ID Davidova účtu a repozitář je veřejný.

Nepodepsaný `.ipa` je přesně to, co chtějí nástroje na boční instalaci.
Podepíšou ho tvým Apple ID až v telefonu:

Po rozbalení artefaktu je instalační soubor přímo `Papayai-ios.ipa`.

- **SideStore**, fork AltStore, po jednorázovém spárování už nepotřebuje
  počítač a podepisuje si sám v telefonu. V roce 2026 je to ta cesta,
  která na iOS 26 funguje.
- **AltStore** nebo **Sideloadly**, obojí potřebuje počítač u každého
  obnovení.

**Cena je nula, ale ne v čase.** Apple ID zdarma dává certifikát na
**7 dní** a **3 aktivní appky**. Osmý den appka přestane jít spustit,
dokud se nepodepíše znovu. Placený účet za 99 dolarů ročně to posouvá na
rok a bez stropu.

## 4. Co žádná z těchhle cest nedá

App Store. Záznam v obchodě, odkaz, který jde poslat, instalace bez
vysvětlování, automatické aktualizace. To vyžaduje Apple Developer
Program, tedy 99 dolarů ročně, a projít review. Plán na to drží
`docs/29-appstore.md` a nic z toho se tímhle dokumentem neruší.

Tohle je odpověď na jinou otázku: **jak appku mít u sebe na obou
zařízeních hned a zadarmo.**

## 5. Proč je cesta 3 poslední, i když zní nejlíp

Protože nedává nic navíc.

Obal `ios/Papayai` nedělá nic než to, že podá `index.html` do `WKWebView`.
Žádná vlastní logika, žádné nativní obrazovky, viz `ios/Papayai/README.md`.
A `WKWebView` je totéž vykreslovací jádro, které pod appkou přidanou na
plochu běží tak jako tak, protože jiné jádro Apple na iOS nepouští.

Takže na telefonu je rozdíl mezi cestou 1 a cestou 3 tenhle: cesta 3 nese
`index.html` uvnitř balíčku místo v keši obsluhy. Za to se platí sedmi
dny platnosti a týdenním obnovováním. Cesta 1 se přidá dvěma klepnutími
a platí napořád.

Jeden rozdíl přece jenom je a je poctivé ho jmenovat. V obalu běží appka
pod protokolem `papayai:`, ne pod `http:`, a čtečky v `preview/app.js`
(`zvenkuNacti`, `tymNacti`) se mimo http vůbec nepřihlásí. Radar má
snímek nálezů zapečený rovnou v `index.html`, takže funguje, ale Team
zůstane v obalu prázdný. Na webové appce z cesty 1 se načte obojí.
Změřeno 26. srpna, viz komentář v `ios/Papayai/pripravit.sh`.

Nativní obal má smysl pro jedinou věc a tou je App Store. Pro appku
u sebe na ploše je to zajížďka.

## Zdroje

- iOS a web appky: https://tips.ojapp.app/en/pwa-ios-2026-complete-guide/
- macOS Přidat do Docku: https://support.apple.com/en-us/104996
- Instalace web appek: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Installing
- Actions zdarma na veřejných repozitářích: https://cicdcalculator.com/github-actions-free-tier
- SideStore: https://sidestore.org/
