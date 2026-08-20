# Dodělání, co doopravdy chybí

Tenhle dokument je záměrně nepříjemný. Návrh vypadá hotově, ale hotový není,
a je lepší to mít napsané černé na bílém než to zjistit až v půlce.

---

## Stav k dnešku

Tenhle dokument je zadání a zůstává, jak byl napsaný. Tohle je jediná
dopsaná část a říká, co z něj je hotové.

**Etapy 1 až 4 stojí a jsou průchozí ve web appce.** Datová vrstva je
v IndexedDB s rámcem migrací a s pádem na localStorage, devět entit
skutečně napsaných. Zakázka se založí, upraví a posune fází, Kasa se počítá
z plateb a ze sjednaných cen, podklad k faktuře vypadne z ceny za fázovou
branou předání a nese QR platbu spočítanou na zařízení, zápis se sebere
gestem a zařadí potvrzením, hledání hledá při psaní, klienti, nabídky
a sliby hlídají, co leží bez odpovědi. Nastavení se ukládá a projevuje.

**Etapa 1, tedy čas, je 19. srpna zrušená celá.** David rozhodl, že hodiny
nebude nikdo zapisovat ani účtovat. Stopky nikdy nevznikly, ruční zápis
hodin i výkaz stály a jsou smazané, entita `Zaznam` zanikla i z uložených
dat (migrace 10) a z deseti entit tím zbylo devět. Fakturace zůstala a je
odříznutá od hodin. Co se tím ztratilo, drží `08-cim-nahradit-cas.md`, co
se smazalo a co se změřilo, `16-backlog.md`, bod 3. Věty níž o stopkách,
o výkazu a o hodinové sazbě zakázky jsou původní zadání, ne popis stavu.

**Hodinová sazba skončila 20. srpna.** Byla to poslední hodina v appce:
pole v Nastavení a v Prvním spuštění, ze kterého po škrtu hodin nepočítalo
nic. David rozhodl, že má zmizet úplně. Odešla z nastavení, z prvního
spuštění, ze synchronizace i z uložených dat (migrace 11 v appce,
`supabase/migrations/0004_bez_sazby.sql` na serveru) a s ní páka Zdražení
na Scenarios. Řádky níž, které mluví o "nastavení sazby" jako o kusu práce
k dodělání, jsou tím vyřízené jinak, než zněly: nedodělalo se to, zrušilo.

Z oddílu "Co dodělat na designu" je hotové: stavy (prázdno, přeplnění,
načítání, chyba, offline, rozdělaný stav), pohyb (spuštěný, ne jen
nakreslený), odlesk podle náklonu, ikony na jednotné mřížce, zvuk skládaný
z oscilátoru a šumu a vektor značky.

Ze seznamu chybějících obrazovek jsou dodělané všechny až na jednu, která
se škrtem hodin pozbyla smyslu: editace zakázky, potvrzení zařazení zápisu,
klient i seznam, nabídky se sledováním stavu, záloha a export, první
spuštění a sklopná krytka před nevratnou akcí. První spuštění vzniklo
s polem na sazbu a 20. srpna o něj zase přišlo; bere dnes zůstatek
a osobní odběr a nepovinné jsou obě. Výběr zakázky při startu stopek
nevznikl, protože stopky nevznikly.

**Zbývá etapa 5, tedy nativní iOS, a etapa 6, tedy škrtnuté moduly.**
Zbývá taky to, co tenhle dokument říká o zkoušce: třicet dní používání.
To se nedá odškrtnout kódem.

Věcná oprava vynucená průzkumem je zanesená: limit pro plátcovství DPH
je 2 000 000 Kč za kalendářní rok, druhá hranice 2 536 500 Kč znamená
okamžité plátcovství, a Kasa počítá obojí.

---

## Kde to dneska je

Hotových je 13 obrazovek, návrhový systém, dvě podoby (Den a Noc), průchozí
web appka na Vercelu a základ balíčku ve SwiftUI, který nikdo nezkompiloval.

Co v tom **není**: ani jeden skutečný údaj. Všechna čísla jsou natvrdo v HTML.
Stopky neměří, zakázka se nedá založit, hledání nehledá, nastavení nic nenastaví.
Je to velmi propracovaný nákres, ne nástroj.

Poctivý odhad: **hotovo je tak deset až patnáct procent cesty.** Design je
nejviditelnější, ale nejmenší část práce. Zbytek jsou data a chování.

---

## Co znamená "hotovo"

U osobního nástroje neplatí seznam funkcí, ale jediná zkouška:

> **Třicet dní po sobě appku otevřu každý den a ani jednou nesáhnu po tom,
> co jsem používal předtím.**

Když se po dvou týdnech přistihnu, že hodiny zase píšu do poznámek, appka není
hotová, i kdyby měla všech dvanáct modulů. Podle toho se má měřit každá etapa.

Z toho plyne nepříjemný závěr: **nejdůležitější funkce není žádný modul, ale
vkládání dat.** Osobní nástroje neumírají na chybějící funkce, umírají na to,
že do nich něco dostat je otrava.

---

## Co chybí, po vrstvách

### 1. Data, tedy celé jádro

Dneska neexistuje. Potřebuje:

- **Model**: zakázka, klient, záznam času, platba, nabídka, zápis, slib,
  rozhodnutí. Deset entit z `04-plan.md`, ale skutečně napsaných.
- **Úložiště**: ve webu IndexedDB, v iOS SwiftData. Musí přežít zavření
  prohlížeče, restart telefonu a přechod do letadla.
- **Export a záloha**: jeden soubor JSON ven a zpátky, na jedno ťuknutí.
  Bez toho jsou data rukojmím jedné appky, což je proti zásadě číslo tři.
- **Migrace**: až se model změní (a změní se), musí se stará data převést,
  ne zahodit.

### 2. Chování místo obrázků

U každé obrazovky je rozdíl mezi "vypadá to tak" a "dělá to to":

| Obrazovka | Dneska | Musí umět |
| --- | --- | --- |
| Stopky | statický čas 02:14:07 | měřit, přežít zavření appky, běžet na pozadí, zapsat se |
| Zakázky | pět vymyšlených řádků | založit, upravit, posunout fázi, archivovat |
| Detail zakázky | pevná čísla | ~~počítat hodiny a reálnou sazbu z dat~~, zrušeno se škrtem hodin |
| Kasa | pevná čísla | sečíst to z plateb (hodiny odešly 19. srpna) |
| Zápis | obrázek vlny | nahrát zvuk, přepsat, uložit |
| Hromádka | tři vymyšlené položky | zařadit záznam, potvrdit návrh |
| Hledání | tři vymyšlené výsledky | opravdu hledat přes všechno |
| Nastavení | páčky, které nic nedělají | uložit se a projevit se |
| Panel a Týden | pevná čísla | počítat se z toho ostatního |

### 3. Stavy, které nejsou nakreslené

Tohle je ta část, kvůli které to působí nedotaženě. Každá obrazovka dnes ukazuje
jen ideální případ s dokonalými daty. Chybí:

- **Prázdno**: žádná zakázka, žádný záznam, první spuštění. Podle doktríny má
  být prázdno stav, ne chyba, ale musí být nakreslené.
- **Přeplnění**: čtyřicet zakázek, dlouhý název klienta, částka přes milion,
  zápis na deset řádků.
- **Načítání**: než se něco spočítá nebo stáhne. Ručička se má rozkmitat.
- **Chyba**: nepovedlo se uložit, není místo, sync selhal.
- **Offline**: co se dá dělat bez signálu a co ne.
- **Rozdělaný stav**: rozepsaná zakázka, nedokončený zápis, běžící stopky
  s jinou zakázkou, než na kterou koukám.

Nakreslených stavů má být zhruba dvakrát tolik co obrazovek. Dneska je poměr
jedna ku jedné.

### 4. Obrazovky, které v MVP chybí

Třináct hotových obrazovek nestačí ani na to, aby se dala založit zakázka
a vyfakturovat. Chybí minimálně:

- editace zakázky (dnes jde jen založit)
- výběr zakázky při startu stopek
- potvrzení zařazení zápisu (jádro Hromádky)
- klient, detail a seznam
- nabídka: stavba, odeslání, stav
- záloha a export dat
- první spuštění a nastavení sazby *(vzniklo; pole na sazbu z něj
  20. srpna zase odešlo, viz poznámka nahoře)*
- potvrzení nevratných akcí (sklopná krytka je popsaná, ale nenakreslená)

### 5. Vkládání dat, největší riziko

Appka bude mít cenu jen tehdy, když do ní data tečou sama nebo skoro sama.
Bez toho ji po měsíci přestanu otevírat.

- **Import z fakturačního nástroje.** Fakturoid má API. Když z něj Papayai
  natáhne faktury a platby, Kasa se plní sama a nemusím nic přepisovat.
- **Kalendář.** Hovory a schůzky se mají objevit v dnešku samy.
- **Sdílení z jiných appek.** Odkaz, PDF, e-mail padne do hromádky.
- **Hlas.** Nejrychlejší vstup vůbec, ale musí fungovat spolehlivě.

### 6. Provoz

Zálohy, verzování dat, co se stane při ztrátě telefonu, jak se to obnoví.
U nástroje, ve kterém je evidence peněz, to není volitelné.

### 7. Nativní iOS

Balíček `EtalonUI` (dnes v `ios/`) je kostra sedmi souborů, nikdo ho nepřeložil.
Do skutečné appky chybí obrazovky, data, widgety, Live Activity, App Intents
a Watch. Je to samostatná etapa, ne dokončení té současné.

### 8. Přístupnost

Známá díra z auditu: **dynamický typ**. Při dvojnásobném písmu se z rozvržení
uřízne 48 až 518 bodů podle obrazovky. Ve webové verzi to částečně řeší rolování,
v nativní to musí být od začátku `@ScaledMetric` a `ViewThatFits`.
Podrobně v `03-design.md`.

---

## Co dodělat na designu

Vizuál je nejdál ze všeho, ale i tam zbývá práce. Seřazeno podle dopadu:

1. **Stavy** z bodu 3 výš. Bez nich to nevypadá jako appka, ale jako snímek.
2. **Pohyb.** Dnes je nakreslený, ale nespuštěný. Chybí probuzení panelu,
   překlápění počítadla, dojezd ručičky, vysunutí modulu, přechod mezi
   obrazovkami s hmotou.
3. **Odlesk podle náklonu.** Podpisová vlastnost celého návrhu a jediná věc,
   kvůli které to bude působit fyzicky a ne retro. Ve webu jde přes
   `DeviceOrientationEvent` (na iOS vyžaduje souhlas uživatele), v nativní
   verzi přes CoreMotion.
4. **Ikony.** Dnes je jich osm a jsou nakreslené narychlo. Potřebují jednotnou
   mřížku, stejnou tloušťku tahu a stejný optický objem.
5. **Zvuk.** Popsaný v `03-design.md`, nenahraný. Cvaknutí páčky a klapnutí
   počítadla jsou levné a hodně přidají.
6. **Vektor loga.** Značka existuje jen jako PNG. Na ikonu a na velký terč
   je potřeba SVG.

---

## Pořadí prací

Každá etapa má jediný výstup, který se dá vyzkoušet. Když etapa neprojde
zkouškou, další nezačíná.

**Etapa 1: web appka, která opravdu měří čas.**
Datová vrstva v IndexedDB, funkční stopky, seznam a detail zakázky, ruční zápis
hodin, výkaz, export dat do JSON. Nic víc.
*Zkouška: čtrnáct dní měřím veškerou práci jen v Papayai.*

**Etapa 2: peníze.**
Platby, splatnosti, výpočet Kasy z dat, limit DPH, podklad k faktuře,
import z Fakturoidu (jednosměrně, jen čtení).
*Zkouška: na konci měsíce nesestavuji přehled ručně.*

**Etapa 3: zápis.**
Nahrávání, přepis, hromádka, zařazení, hledání přes všechno.
*Zkouška: po hovoru nesahám po poznámkách v telefonu.*

**Etapa 4: obchod.**
Klienti, nabídky, hlídání nabídek bez odpovědi, sliby s termínem.
*Zkouška: žádná nabídka neleží bez odpovědi déle než týden, aniž bych o tom věděl.*

**Etapa 5: nativní iOS.**
Až když etapy 1 až 4 běží a používám je. Port hotového a ověřeného modelu,
plus to, co web neumí: widgety, Live Activity, Siri, Watch, hlídání na pozadí.

**Etapa 6: zbytek modulů.**
Monitor, Mozek, Kronika, Nástroje, Osobní. Ty čekají, dokud jádro nefunguje.

---

## Rozhodnutí, která to blokují

Bez těchhle odpovědí se nedá začít etapa 1.

1. **Web, nebo rovnou nativní?** Doporučení je web. Běží to na telefonu už
   dneska, nasazení je okamžité, nepotřebuje účet u Applu ani schvalování,
   a hlavně: model dat se ověří používáním dřív, než se do něj zabetonuje
   Swift. Nativní verze je pak port ověřené věci, ne experiment.
2. **Kde jsou data?** Doporučení: jen v telefonu, plus export. Žádný server,
   žádný účet. Sync mezi zařízeními až v nativní verzi přes iCloud.
3. **Fakturace: import, nebo přepisování?** Doporučení: import z Fakturoidu.
   Ruční přepisování faktur je přesně ta otrava, na které osobní nástroje umírají.
4. **AI hned, nebo potom?** Doporučení: přepis hlasu hned (bez něj nemá Zápis
   smysl), automatické zařazování až ve druhém kole, kdy bude na čem trénovat.
5. **Kolik času tomu dát?** Bez odpovědi na tohle je celý plán jen seznam přání.

---

## Co škrtnout, aby se to vůbec dokončilo

Sólo projekt po večerech umře na rozsah, ne na složitost. Doporučené škrty:

- **Modul Osobní a Nástroje** ven z plánu úplně. Nemají s jádrem nic společného.
- **Monitor** ven. Uptime hlídá levnější a lepší hotová služba.
- **Kronika** ven. Vznikne sama z dat, až data budou, a do té doby je to výplň.
- **Watch a widgety** až po etapě 5.
- **Nabídky** zjednodušit na sledování stavu, ne na generátor dokumentů.

Zbude jádro: zakázky, čas, peníze, zápis, klienti. Pět věcí místo dvanácti.
To je rozsah, který jeden člověk po večerech dokončí.

---

## Odhad práce

Vědomě v rozsazích, protože přesnější odhad by byl vymyšlený.

| Etapa | Odhad | Poznámka |
| --- | --- | --- |
| 1, čas | 20 až 35 hodin | datová vrstva je většina, stopky samotné jsou málo |
| 2, peníze | 15 až 25 hodin | z toho import z Fakturoidu 5 až 8 |
| 3, zápis | 15 až 30 hodin | rozptyl podle toho, jak dobrý má být přepis |
| 4, obchod | 15 až 25 hodin | |
| 5, nativní iOS | 60 až 120 hodin | port plus to, co web neumí |
| Stavy a dotažení designu | 10 až 20 hodin | průběžně ke každé etapě |

Etapy 1 až 4 vyjdou zhruba na **65 až 115 hodin**. Při sazbě 1 200 Kč za hodinu
je to 78 000 až 138 000 Kč nevyfakturovaného času, což je nejtvrdší číslo
v celém tomhle dokumentu.

---

## Co k tomu řekl průzkum

Rozvaha je v `06-penize.md`, podklady o trhu v `05-vyzkum.md`. Tři věci z nich
mění tenhle plán:

1. **Produkt na prodej se nevyplatí, ale výkladní skříň ano.** Doporučená cesta
   je osobní nástroj plus případovka, která přivádí zakázky. Jedna zakázka za
   25 000 Kč pokryje víc než sto předplatných. Z toho plyne, že se nemá stavět
   nic kvůli hypotetickým cizím uživatelům: žádné účty, žádné role, žádné
   nastavení pro cizí případy.
2. **Největší položka úspory závisí na jediné věci.** Neevidovaný čas je v
   rozvaze nejtučnější řádek, ale spočítá se jen tehdy, když je zápis času tak
   levný, že se dělá denně. To potvrzuje pořadí etap: čas jde první a stojí
   a padá s tím, jak rychle se spustí měření.
3. **Freelanceři jako hlavní bolest neuvádějí papírování, ale výkyvy příjmů.**
   Kdyby se z toho jednou dělal produkt, těžiště nepatří k fakturaci, ale
   k předvídatelnosti peněz, tedy k předpovědi a k tomu, co je nasmlouvané.
   V Papayai to dnes je jeden řádek na Kase. Je to ten nejpodceněnější kus
   celého návrhu.

Jedna věcná oprava, kterou průzkum vynutil hned: limit pro plátcovství DPH je
**2 000 000 Kč za kalendářní rok** (od 1. 1. 2025, dřív klouzavých dvanáct
měsíců). Druhá hranice 2 536 500 Kč znamená okamžité plátcovství. Kasa měla
špatné číslo, je opravené.
