# Návod: co musíš doplnit sám, aby to jelo

Appka i oba agenti jsou hotoví, ale otevírají se prázdní a mlčky. Skoro nic
z toho, co chybí, nespadne a nikde se to nenahlásí: buď se to tiše nepočítá,
nebo se to počítá s nulou, což je horší, protože to vypadá jako odpověď.
Tenhle soubor je seznam všeho, co se musí přinést zvenku, a u každé položky
stojí hlavně poslední řádek, tedy **co se stane, když to chybí**.

Není to referenční příručka. Přesné tvary souborů a všechna proč jsou
v `hunter/README.md`, `tym/README.md`, `docs/13-prime-agent.md`
a `docs/15-rozdelovnik-reporty-github.md`. Tenhle soubor je postup.

## V jakém pořadí to udělat

Odshora dolů. Nahoře je to, co dá nejvíc za nejmíň času, dole to, co jde
odložit o měsíc a nic se nestane.

| | Co | Kde se to dělá | Čas | Povinné |
| --- | --- | --- | --- | --- |
| 1 | Zůstatek na účtu a osobní odběr | Settings v appce | 5 minut | ano, jinak Runway mlčí |
| 2 | Daňový režim a částka daně | Settings | 5 minut | ano |
| 3 | Provozní náklady | soubor a import v Data | půl hodiny | ano, jinak je odtok podstřelený |
| 4 | Ceník po typech práce | Settings | 10 minut | ano, jinak Audit mlčí o slevách |
| 5 | Jména na GitHubu u tří lidí | Settings, zásuvka Lidé | 5 minut | ne, ale bez nich je půlka Reportu mrtvá |
| 6 | Nasazení na Vercel | vercel.com | půl hodiny poprvé, pak nic | ano, jinak to není na telefonu |
| 7 | `HLIDAC_TOKEN` a `ANTHROPIC_API_KEY` | tajemství repozitáře | půl hodiny i s registrací | ano, jinak Hunter nikdy neběží |
| 8 | `SERPER_API_KEY` | tajemství repozitáře | 5 minut | ne |
| 9 | `TYM_TOKEN` a `tym/repa.txt` | tajemství a soubor | 10 minut | ne, jen pro cizí repozitáře |
| 10 | Kontrola nastavení Actions | GitHub, Settings | 5 minut | ano, jinak si Hunter nesmí commitnout |
| 11 | Nářadí na stole (Node, Python, Playwright) | vlastní notebook | půl hodiny | jen když chceš sestavovat sám |
| 12 | Úklid starých nálezů v `nalezy.json` | repozitář | hotovo 14. 8. | už ne, uklizeno |

Body 1 až 5 jsou appka a jdou udělat hned, i offline. Body 6 až 10 jsou
provoz venku. Bod 11 potřebuješ, jen když chceš sám měnit zdroje a pouštět
brány.

---

# Část A: nastavení v appce

Všechno v téhle části je v jedné obrazovce. Otevřeš ji stiskem medailonu
uprostřed lišty a v nabídce vybereš **Settings**. Nic z toho nikam neodchází,
zůstává to v telefonu nebo v prohlížeči, ve kterém to zapíšeš.

**Zapíšeš to na každém zařízení zvlášť.** Appka nemá účet ani synchronizaci,
takže telefon a notebook jsou dvě různé databáze. Když nechceš vyplňovat
dvakrát, vyplň to jednou, v Settings pod Data udělej export a na druhém
zařízení import.

## 1. Zůstatek na účtu a den, ke kterému platí

**Co to je.** Kolik máš teď doopravdy na účtu. Z toho a z odtoku se počítá
runway, tedy hlavní číslo celé appky.

**Kde to vezmeš.** Z internetového bankovnictví. Appka do banky nevidí a nikdy
vidět nebude, tohle je vědomé rozhodnutí, ne nedodělek.

**Kam to vložit.** Settings, hned první oddíl **Peníze a odtok**, pole
"Zůstatek na účtu, Kč". Pole "Platí ke dni" se vyplní samo dnešním datem,
jakmile zůstatek zapíšeš, přepsat ho jde ručně.

**Povinné.** Ano. Tohle je jediná položka, bez které je hlavní obrazovka
appky slepá.

**Když to chybí.** Runway neukáže žádné číslo. Místo něj je na obrazovce
výzva a tlačítko do Settings. Nic se nerozbije a nikde nesvítí chyba, jen
se ta obrazovka odmítne dohadovat. Zbytek appky (Jobs, Cash, Inbox,
Clients) funguje dál normálně.

**Kdy to zopakovat.** Jednou za měsíc, nebo když se něco velkého zaplatí.
Pod polem je vidět, jak je zapsané číslo staré. Měsíc starý zůstatek je
měsíc stará runway.

## 2. Osobní odběr

**Co to je.** Kolik si ze živnosti měsíčně vyplácíš na živobytí. Do odtoku
jde ta částka celá.

**Kde to vezmeš.** Z hlavy nebo z převodů na osobní účet za poslední tři
měsíce. Průměr stačí.

**Kam to vložit.** Settings, Peníze a odtok, pole "Osobní odběr, Kč".

**Povinné.** Ano.

**Když to chybí.** Zůstane tam nula a nikde se to neoznámí. Odtok pak
nezná tvůj největší měsíční výdaj, runway vyjde o měsíce delší, než jaká
doopravdy je, a vypadá to důvěryhodně. Tohle je nejnebezpečnější prázdné
pole v celé appce: chybějící zůstatek se pozná (Runway mlčí), chybějící
odběr se nepozná (Runway lže).

## 3. Daňový režim a částka daně

**Co to je.** Tvar daňového odtoku. Paušální daň je pevná částka měsíčně,
zálohy jsou procento z toho, co přišlo. Jsou to dva různé výpočty, ne dva
odhady téhož.

**Kde to vezmeš.** Z toho, co máš přihlášené u finanční správy. Paušální
daň má appka předvyplněnou na 9 984 Kč měsíčně, což je jen výchozí číslo:
zkontroluj si své pásmo a aktuální rok, částka se každý rok mění.

**Kam to vložit.** Settings, v témže oddílu **Peníze a odtok**. Páčka "Paušální daň" zapnutá
znamená pevnou částku a pod ní se objeví pole "Částka měsíčně, Kč". Páčka
vypnutá znamená zálohy a místo částky se ukáže pole "Rezerva na daně, %".

**Povinné.** Ano, aspoň jedno z těch dvou polí.

**Když to chybí.** V paušálním režimu jede appka s předvyplněnou částkou,
takže se mýlí o rozdíl mezi pásmy. Když přepneš na zálohy a nevyplníš
procento, je rezerva nula a **daň z odtoku zmizí úplně**, protože nula
procent z příjmu je nula. Runway je pak zase delší, než jaká je.

## 4. Provozní náklady

**Co to je.** Pevné měsíční výdaje firmy: nájem, telefon, hosting,
předplatné nástrojů, účetní. Sčítají se a jdou do odtoku vedle odběru
a daně.

**Kde to vezmeš.** Z výpisu z účtu, z trvalých plateb.

**Kam to vložit.** A tady je háček: **v appce na to zatím není obrazovka.**
Náklady jsou v datech (`naklady`), počítá se s nimi v odtoku, ale zapsat je
z ruky nejde. Jediná cesta je Settings, oddíl Data, export do souboru JSON,
dopsání položek do pole `naklady` a import zpátky. Každá položka potřebuje
částku, ostatní pole si opiš z tvaru, který export vypíše.

**Povinné.** Ano, pokud máš pevné výdaje víc než pár set korun měsíčně.

**Když to chybí.** Provoz se počítá jako nula. Odtok pak zná jen tvůj odběr
a daň, runway vyjde delší a chybu nepoznáš odnikud, protože nula je platná
odpověď na otázku, kolik stojí provoz.

**Zkratka, když se ti do souboru nechce.** Přičti provozní náklady k osobnímu
odběru a zapiš jedno číslo do pole Osobní odběr. Runway z toho vyjde správně,
rozpad odtoku bude nepřesný. Je to horší řešení, ale pořád nekonečněkrát
lepší než nula.

## 5. Ceník po typech práce

**Co to je.** Ceny "od" pro Web, Automatizaci, Agenta, Audit, Školení
a Reklamy. Jsou schválně prázdné, na nulách: cena, kterou by si appka
vymyslela, by ti prošla do odhadu zakázky a odtud do nabídky klientovi.

**Hodinová sazba tady stávala vedle a od 20. srpna v appce není.** Po
škrtu hodin z 19. srpna z ní nepočítalo nic: nevyfakturovaná práce,
podklad k faktuře i nálezy Auditu stojí na sjednané ceně zakázky. David
proto rozhodl, že má zmizet úplně, a odešla ze Settings, z Prvního
spuštění i z uložených dat. Nemusíš dělat nic, appka si klíč smaže sama
při prvním otevření nové verze. Jestli sis hodinovku pamatoval odsud,
teď si ji musíš pamatovat sám: appka žádnou cenu za hodinu nezná.

**Kde to vezmeš.** Ceny "od" z dsak.tech, ať appka počítá s tím samým, co
je na webu.

**Kam to vložit.** Settings, zásuvka **Ceník** (táhne se za drážku pod
popiskem). Šest polí ceníku, pod nimi mikropopisek Plátcovství DPH
a v něm "Limit DPH". Zásuvka se do 20. srpna jmenovala Sazby a přejmenovala
se proto, že sazba z ní odešla a ceník je jediné, co v ní zbylo.

**Povinné.** Skoro. Povinné pole nemá dnes appka jediné, ani v Prvním
spuštění.

**Když to chybí.** Prázdný ceník znamená, že se nikdy neozve nález Auditu
"Sleva proti vlastnímu ceníku": appka nemá s čím porovnat, takže mlčí
i u zakázky za polovinu.

**Ještě jedna drobnost v téže zásuvce.** Limit DPH je předvyplněný na
2 000 000 Kč a appka počítá i s hranicí 2 536 500 Kč pro okamžité
plátcovství (ta jediná pole nemá a mění se cestou z bodu 4). Vedle něj
stávalo pole Týdenní strop; odešlo se škrtem hodin i s varováním kapacity
ve Scenarios, takže scénář dnes odpovídá jen penězi, ne tím, jestli se
práce do týdne vejde.

**Limit DPH si jednou za rok zkontroluj proti zákonu.** Změna hranice
v kódu se projeví jen v čerstvé instalaci: tvoje data si nesou hodnotu
uloženou a appka nemá jak poznat, jestli je zastaralá, nebo ponechaná
schválně, takže ji žádná budoucí migrace opravit nesmí. Musíš to udělat
ty, a právě proto má limit vlastní pole: když se hranice pohne, přepiš
si ji přímo v zásuvce Ceník, jinak varování o plátcovství v Cash zabere
pozdě.

## 6. Jména na GitHubu u tří lidí

**Co to je.** Spojka mezi člověkem v přístroji (Max, David, Oliver) a účtem
na GitHubu. Bez ní se čísla z GitHubu nemají k čemu přiřadit.

**Kde to vezmeš.** Přihlašovací jméno účtu, tedy to z adresy
`github.com/neco`. Na velikosti písmen nezáleží, appka porovnává malými.

**Kam to vložit.** Settings, zásuvka **Lidé**. U každého jména je textové
pole s nápovědou "GitHub" a páčka, kterou se přepíná, kdo u přístroje sedí.
Zapiš jméno a klikni jinam, pod polem se ozve, co se uložilo.

**Povinné.** Ne. Prázdno je platná odpověď a znamená "tenhle člověk na
GitHubu nefiguruje".

**Když to chybí.** Board u společné části ukáže holé přihlašovací jméno
místo jména člověka, a Report vůbec nenakreslí oddíl s commity, protože
nemá komu je přiřadit. Nic nespadne, ta část obrazovky prostě není.

**Pozor na jednu věc.** Přejmenovat Maxe, Davida a Olivera na jiná jména
v appce zatím nejde, jde jen přepnout, kdo u přístroje sedí, a doplnit
GitHub. Kdyby na tom záleželo, jde to přes export a import v Data.

---

# Část B: nasazení na Vercel

## 7. První nasazení

**Co to je.** Adresa, na které appka běží. Bez ní si ji nedáš na plochu
telefonu, nepoběží offline a hlavně: **nedostanou se do ní výstupy obou
agentů**, protože appka si `/nalezy.json` a `/tym.json` bere ze stejné
adresy, na které sama běží. Z otevřeného souboru na disku si je nevezme
nikdy, to je schválně.

**Kde to vezmeš.** vercel.com, účet zdarma, propojený s GitHubem.

**Jak na to.** Add New, Project, vybrat repozitář `dsakapp`. Framework
Preset nechat na **Other**, Build Command prázdný, Output Directory prázdný,
Root Directory `./`. Deploy. Konfigurace je hotová ve `vercel.json`
a `.vercelignore`, sahat do nich nemusíš.

Potom na telefonu: otevřít adresu v Safari, Sdílet, Přidat na plochu.

**Povinné.** Ano, pokud to má být na telefonu nebo pokud mají fungovat
agenti.

**Když to chybí.** Appka jde otevřít z disku a všechno v ní počítá, ale
Radar zůstane navždy na větě "Hunter se zatím neozval." a Report bez oddílu
s commity. Není to porucha, jen tam ta data nemají kudy přijít.

## 8. Po každé změně zdrojů spustit sestavení

`index.html` v kořeni je složený soubor a je to on, co se nasazuje. Když
změníš cokoli v `preview/`, musíš spustit `python3 preview/build.py`
a commitnout výsledek, jinak Vercel nasadí starou verzi a bude to vypadat,
že se změna neprojevila.

## 9. Kdo uvidí, co agenti napíšou

Tohle je rozhodnutí, ne krok, a je potřeba ho udělat vědomě.

Soubory `/nalezy.json` a `/tym.json` leží na té adrese veřejně, protože si
je appka musí umět stáhnout. Kdo zná adresu, uvidí, které zakázky Hunter
našel, a taky souhrn činnosti z GitHubu: počty commitů, pull requestů,
issues a jména větví. Obsah commitů, texty issues ani e-maily v tom nejsou,
to se schválně nesbírá.

U veřejného repozitáře je to jedno, na GitHubu je to vidět stejně.
**U privátního repozitáře je to únik**: jména větví a poměry aktivity říkají
o neveřejné práci dost. Když je repozitář privátní, buď zapni na Vercelu
ochranu nasazení (Deployment Protection, tedy heslo nebo přihlášení), nebo
sběr z GitHubu nepouštěj.

---

# Část C: tajemství repozitáře pro agenty

Všechna tajemství se zakládají na jednom místě: GitHub, repozitář `dsakapp`,
**Settings, Secrets and variables, Actions, New repository secret**. Jméno
se musí trefit přesně, hodnota se vloží a už se nedá přečíst, jen přepsat.

**Do souborů v repozitáři nepatří ani jeden klíč, a to ani do privátního.**

## 10. `HLIDAC_TOKEN`, bez něj Hunter neběží

**Co to je.** Token k API Hlídače státu. Z něj bere Hunter veřejné zakázky,
tedy jediný zdroj, ze kterého se dnes dělají nálezy.

**Kde to vezmeš.** Registrace na hlidacstatu.cz, token je zdarma a najdeš
ho v profilu přihlášeného uživatele.

**Kam to vložit.** Tajemství jménem `HLIDAC_TOKEN`.

**Povinné.** Ano, pro Lovce. Appka bez něj funguje dál, jen bez nálezů.

**Když to chybí.** Běh Lovce spadne hned v první práci, hláškou
"chybí HLIDAC_TOKEN, viz hunter/README.md". V Actions to bude červené,
další práce se nespustí a `nalezy.json` zůstane ležet tak, jak byl. Appka
si toho nevšimne: ukazuje to, co v souboru je, dokud to není starší než
třicet dní, pak Radar řekne "Hunter se zatím neozval."

## 11. `ANTHROPIC_API_KEY`, klíč k modelu

**Co to je.** Přihlášení k modelu. Používají ho tři práce Lovce: posudek,
briefing a psaní návrhů oslovení. Sběr ani zápis ho nemají, a je to zámek,
ne opomenutí.

**Kde to vezmeš.** console.anthropic.com, sekce API keys. Je to placené,
odhad provozu je asi 20 Kč měsíčně, viz tabulka v `hunter/README.md`.

**Kam to vložit.** Tajemství jménem `ANTHROPIC_API_KEY`.

**Povinné.** Ano, pro Lovce.

**Když to chybí.** Sběr proběhne a uloží artefakt, ale hned další práce
skončí větou "Nastav ANTHROPIC_API_KEY, nebo spusť prime-agent a přihlas se
přes /login". Nic se nezapíše, `nalezy.json` zůstane ležet.

**Na vlastním notebooku je i druhá cesta.** Spustíš `prime-agent`, napíšeš
`/login` a přihlásíš se předplatným Claude Pro nebo Max. Pozor na účtování:
takové běhy jdou přes extra usage a platí se po tokenech, ne proti limitům
předplatného. Přihlášení přes `/login` má navíc přednost před proměnnou
prostředí, takže když se na stole diví, proč to jede z jiného účtu, tak
proto. Podrobně v `docs/13-prime-agent.md`.

## 12. `SERPER_API_KEY`, hledání pro briefing

**Co to je.** Klíč k vyhledávání. Briefing s ním dohledá veřejná fakta
o organizaci, která zakázku vypsala, a Pisař z nich píše lepší oslovení.

**Kde to vezmeš.** serper.dev, bezplatná hladina stačí.

**Kam to vložit.** Tajemství jménem `SERPER_API_KEY`.

**Povinné.** Ne.

**Když to chybí.** Briefing napíše jednu větu do logu, skončí nulou a soubor
s fakty nezaloží. Řetěz jde dál a nálezy vzniknou i tak, jen budou návrhy
oslovení obecnější. **Není to překážka spuštění a běh kvůli tomu nezčervená.**

## 13. `TYM_TOKEN` a `tym/repa.txt`, sběr z cizích repozitářů

**Co to je.** Sběr činnosti z GitHubu čte ve výchozím stavu jen ten
repozitář, ve kterém běží, a na to má token, který mu Actions dává samy.
Nic zakládat nemusíš. `TYM_TOKEN` je potřeba, teprve když chceš čísla
i z jiných repozitářů.

**Kde to vezmeš.** GitHub, nastavení účtu, Developer settings, jemný token
(fine-grained). Práva **metadata, contents, pull requests a issues, všechno
jen ke čtení**. Token s právem zápisu sem nepatří, protože přesně tenhle
proces čte cizí text.

**Kam to vložit.** Tajemství jménem `TYM_TOKEN`. A k tomu seznam repozitářů
do souboru `tym/repa.txt`, jeden na řádek ve tvaru `vlastnik/jmeno`. Vlastní
repozitář se tam nepíše, ten je vždycky první a povinný. Soubor je teď jen
komentář, tedy prázdný seznam.

**Povinné.** Ne.

**Když to chybí.** Když do `repa.txt` nic nedopíšeš, nestane se vůbec nic,
sbírá se vlastní repozitář. Když tam repozitář dopíšeš a token nezaložíš,
běh **nespadne**: ten řádek bude mít v `tym.json` stav `chybi` a samé nuly,
což appka umí odlišit od "nic se tam nedělo".

## 14. Kontrola nastavení Actions

Pět minut, ale bez nich může všechno ostatní stát nadarmo.

- **Actions musí být zapnuté.** GitHub, Settings, Actions, General.
- **Workflow permissions.** Tamtéž dole. Poslední práce obou agentů
  commituje výsledek, takže potřebuje právo zápisu. Když je tam nastavené
  jen čtení, práce projde až na `git push` a tam spadne.
- **Rozvrh běží jen z hlavní větve.** Dokud jsou soubory workflow jinde
  než v hlavní větvi, žádný rozvrh nejede. Co která práce má za rozvrh,
  přečtené 26. srpna přímo ze souborů, ne z komentářů nad nimi:
  - **Hunter jede šestkrát denně**, `cron: '7 */4 * * *'`
    (`.github/workflows/hunter.yml:33`), tedy 0:07, 4:07, 8:07, 12:07,
    16:07 a 20:07 UTC; letního času o dvě hodiny víc. Komentář o tři
    řádky výš pořád mluví o pondělku 4:17 UTC, tedy o týdnu. **Ten
    komentář lže, platí cron.** Návod do 26. srpna opisoval komentář.
  - **Tým nejede vůbec.** Rozvrh `'23 * * * *'` je v `tym.yml`
    zakomentovaný (řádky 60 a 61) od 16. srpna Davidovým rozhodnutím
    s naměřeným důvodem přímo v tom souboru: sběr tvořil 69 ze 100
    posledních commitů. Spustit se dá ručně přes Run workflow, ale
    commit z něj pořád bude. Zapne ho zpátky David, az bude sběr
    zapisovat do Supabase (`docs/28-main-dodelani.md`, oddíl 4.1).
- **Nečinnost repozitář uspí.** Když se do repozitáře dva měsíce nic
  nepushne, GitHub rozvržené běhy vypne a napíše o tom mail. Zapnout se
  dají zpátky jedním kliknutím v Actions.
- **První běh si pusť ručně.** Actions, Hunter, Run workflow. Nečekej
  ani ty čtyři hodiny na to, jestli sedí jméno tajemství.

Co hledat v prvním ostrém běhu, je vypsané v `hunter/README.md`, oddíl
"Po prvním ostrém běhu". Je toho hodně a je to tam schválně na jednom místě.

---

# Část D: nářadí na stole

Tohle potřebuješ, jen když chceš sám měnit zdroje appky a pouštět brány.
Na to, aby appka běžela na telefonu, nepotřebuješ nic z toho.

## 15. Node 22 a Python 3

Sestavení je `python3 preview/build.py`, agenti jsou holý Node bez jediné
závislosti. Žádný `package.json`, žádné `npm install`. Ověřeno na Node 22
a Pythonu 3.11.

## 16. Playwright na pevné cestě

**Co to je.** Prohlížeč, kterým se pouští obě kontrolní brány,
`preview/check.js` a `preview/projdi.js` (a k tomu `dev.js` a `icons.js`).

**Kde to vezmeš.** `npm install -g playwright` a k tomu stažení prohlížeče
podle jeho návodu.

**Háček.** Všechny čtyři skripty si Playwright berou z natvrdo napsané
cesty `/opt/node22/lib/node_modules/playwright`. Na tvém notebooku ta cesta
skoro jistě nebude a globální instalace jinam nepomůže. Buď nainstaluj Node
s předponou `/opt/node22`, nebo tam udělej symbolický odkaz na to, kam ti
Playwright doopravdy spadl.

**Když to chybí.** Brány skončí hláškou, že modul nejde najít
(`Cannot find module`). Sestavení `build.py` běží dál, to Playwright
nepotřebuje.

## 17. `prime-agent` na notebooku

Jen když chceš pouštět Lovce z ruky: `npm install -g prime-agent` a k tomu
`ANTHROPIC_API_KEY` v prostředí nebo `/login`, viz bod 11. Workflow si ho
v Actions instaluje samo, včetně kontroly otisku balíku, takže tam není co
řešit.

Zkouška nasucho `node hunter/nasucho.js` a `node tym/nasucho.js` **nepotřebuje
síť, klíč ani účet** a projede celý řetěz na uložených vzorcích. Když něco
měníš v agentech, pouštěj ji.

---

# Část E: co si zatím nepořizovat

## 18. `NAIVE_API_KEY`

V `hunter/zdroje/recenze.js` leží pátý zdroj, který by hledal místní firmy
podle stížností v recenzích, a čte klíč `NAIVE_API_KEY`. **Není zapojený:**
řetěz v `hunter/sber.js` má čtyři zdroje a tenhle mezi nimi není, workflow
mu klíč nepředává. Klíč si teď pořizovat nemusíš, nic by nezměnil.

## 19. Export z Fakturoidu

Nepovinné a kdykoli. V Settings, oddíl Data, je čtečka exportu z Fakturoidu,
která doplní platby, aby se nepřepisovaly ručně. Celé to běží v prohlížeči,
nic se nikam neodesílá, žádný klíč k tomu není potřeba. Stačí soubor
z Fakturoidu.

---

# Úklid, který čeká hned

## 20. Vymyšlené nálezy v `nalezy.json`

**Stav: uklizeno 14. srpna.** Pole `nalezy` je prázdné a soubor má verzi 2
podle aktuálního schématu. Radar po nasazení neukazuje nic vymyšleného,
jen čeká na první ostrý běh Lovce, který soubor přepíše skutečnými nálezy.

Při úklidu se našla a opravila i vada čtečky: appka odmítala soubory
s verzí vyšší než 1, takže by nálezy z ostrého Lovce, který píše verzi 2,
tiše zahodila a Radar by lhal, že se Hunter neozval. Čtečka v `preview/app.js`
teď bere verzi 1 i 2; návrhy oslovení z dvojky zatím nekreslí, jen je nezahazuje.

---

# Jak si ověřím, že jsem nic nerozbil

Tři brány, pouštějí se po sobě a musí projít všechny:

```
python3 preview/build.py
node preview/check.js
node preview/projdi.js
```

Čísla, která teď vycházejí, aby bylo s čím porovnávat:

- `build.py`: 29 obrazovek, 18 modulů v nabídce, vymyšlená data ani
  v appce, ani v galerii
- `check.js`: obrazovek 29, **problémových 0**, rolujících se s výjimkou 4
- `projdi.js`: obrazovek 30, **k opravě 0**, úkonů 18, **z toho selhalo 0**,
  chyb 0, v prázdné appce potíží 0, použitelná zhruba za 110 až 125 ms
  (tohle jedno číslo kolísá podle stroje, ostatní ne)

Agenti mají vlastní zkoušky, které nepotřebují síť ani klíče:

```
node hunter/nasucho.js
node tym/nasucho.js
```

---

# Rychlá tabulka: co chybí a jak se to pozná

| Chybí | Jak se to projeví | Spadne to? |
| --- | --- | --- |
| Zůstatek na účtu | Runway neukáže číslo, jen výzvu do Settings | ne |
| Osobní odběr | runway vyjde delší, než je, a tváří se správně | ne |
| Provozní náklady | totéž, provoz se počítá jako nula | ne |
| Rezerva na daně (v režimu záloh) | daň z odtoku zmizí úplně | ne |
| Ceník po typech | Audit nikdy neohlásí slevu proti ceníku | ne |
| Jména na GitHubu | Report bez commitů, Board ukáže holé přihlašovací jméno | ne |
| Nasazení na Vercel | Radar i Report zůstanou prázdné napořád | ne |
| `HLIDAC_TOKEN` | běh Lovce červený hned v prvním kroku | ano |
| `ANTHROPIC_API_KEY` | běh Lovce červený v posudku | ano |
| `SERPER_API_KEY` | jedna věta v logu, oslovení obecnější | ne |
| `TYM_TOKEN` | cizí repozitář má v `tym.json` stav `chybi` | ne |
| Právo zápisu v Actions | běh projde a spadne až na `git push` | ano |
| Playwright na pevné cestě | brány nejdou spustit | ano |

---

# Kde je co napsané podrobně

| Věc | Soubor |
| --- | --- |
| Hunter: zdroje, zámky, ceny, první ostrý běh | `hunter/README.md` |
| Klíče k modelu, hledání, přihlášení předplatným | `docs/13-prime-agent.md` |
| Sběr z GitHubu: tvar `tym.json` klíč po klíči | `tym/README.md` |
| Proč se čísla z GitHubu počítají takhle | `docs/15-rozdelovnik-reporty-github.md` |
| Tři lidé v jednom přístroji | `docs/14-tym.md` |
| Runway, odtok a proč se počítá simulací | `docs/08-cim-nahradit-cas.md` |
| Nasazení, sestavení, co je kde ve zdrojích | `README.md` |
