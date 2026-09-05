# CRM podle Odoo, 5. září 2026

Implementace v `preview/moduly/40-obchod.js`, `42-denik.js` a obrazovkách
Clients, Client a Pipeline. Navazuje na existující data Papayai; nepřidává
server, migraci ani další cestu zápisu.

## Přečtené oficiální zdroje

Repozitář [odoo/odoo](https://github.com/odoo/odoo), větev 19.0.
Při ověření GitHub API vracelo revizi
`1a13ceeaee12fe5cc50f287c31f217d4be2a2eaf`.

- [crm_lead.py](https://github.com/odoo/odoo/blob/19.0/addons/crm/models/crm_lead.py):
  `_compute_prorated_revenue`, `_compute_probabilities`, `action_set_lost`.
- [crm_stage.py](https://github.com/odoo/odoo/blob/19.0/addons/crm/models/crm_stage.py):
  uspořádané fáze a značka vyhrané fáze.
- [mail_activity.py](https://github.com/odoo/odoo/blob/19.0/addons/mail/models/mail_activity.py):
  `_compute_state_from_date`, termín aktivity a stavy overdue, today, planned.

Jde o vlastní implementaci chování ve vanilla JS. Kód, šablony ani grafika
Odoo nebyly kopírovány; žádný balíček Odoo se nepřidává. Odkazy výše uvádějí
zdroj inspirace, nikoli tvrzení, že Papayai provozuje Odoo.

## Přenesené chování a místní pravidla

Pipeline ukazuje skutečné zakázky seskupené podle fází 0 až 5, včetně
předání. Každá má klienta, nevyfakturovaný zbytek, váženou částku, odkaz do
detailu a ovladatelný výběr fáze. Změna používá `D.posunFazi`, takže zapisuje
stejnou historii jako Jobs. Fáze paid a care zůstávají mimo tento přehled.

Vážená částka je `round(max(0, cena - D.vystaveno(id)) * vaha)`. Váhy se
čtou z `D.konverze()`, stejně jako v Runway. Rozhraní rozlišuje výchozí
odhad, konverzi z vlastních odpovědí a nasmlouvanou práci od zálohy. Pět
odpovězených nabídek je stávající minimální vzorek pro vlastní konverzi.
Součet zahrnuje jen nevyfakturovanou práci; faktury a opakovaná péče patří
do celého výhledu Runway. Není to odhad zisku ani datum inkasa.

Fronta Next contacts obsahuje odeslané nabídky bez odpovědi. Řadí prošlé
termíny, dnešek, chybějící plán a budoucí termíny, uvnitř podle data.
Uživatelský `followup` má přednost. Bez něj se použije sedm kalendářních
dnů od odeslání, včetně přechodu letního času. Vymazání data vrací toto
automatické pravidlo. Neplatné datum se nezapíše. Vedle zůstávají původní
koše stáří 7, 14 a 30 dní z `D.followup()`: měří ticho, nikoli plánovaný
termín, a zůstávají shodné s Home.

U každé čekající nabídky lze zapsat přijetí nebo odmítnutí. Odmítnutí
vyžaduje skutečný důvod; po odpovědi se vyplní datum a vyčistí follow-up.
Uzavřená nabídka z fronty zmizí, ale zůstane ve výsledcích a důvodech.
Operace odmítne chybějící nebo již uzavřený záznam. Důvody se bezpečně
agregují i pro text shodný s názvem vlastnosti objektu, například
`__proto__`.

Formulář šablony nyní vytváří skutečný draft přes existující
`crmNabidkaZeSablony` a `D.zmen`. Vyžaduje existujícího klienta a kladnou
cenu. Odeslání a návazné založení zakázky dál obsluhuje Pending.
Klientská kartotéka i detail mají odkaz na Pipeline. Detail nově obsahuje
stejný deník jako rozbalená karta, takže z fronty lze přejít k zápisu
kontaktu. Deník ukazuje stav termínu dalšího kroku a zachovává původní
platný vstup poznámka plus datum bez samostatného textu dalšího kroku.

## Uložení, prázdno a chyby

**Otevřený blokátor:** aktivity ve zdrojích stále nejsou v
`D.KOLEKCE_NAHORU`. Dokud nebude potvrzena migrace 0012 a zapnuto
odesílání této kolekce, deník není trvale uložený. Formulář i hláška po
zápisu na to výslovně upozorňují. Funkční test formuláře není test
trvalého uložení. Tato relace nemá dostupné administrační připojení
k Supabase; schéma živé databáze nebylo ověřeno ani změněno.

Zápisy zůstávají přes `D.zmen`, `D.posunFazi` a `D.novaAktivita`.
`preview/sklad.js` již ukládá doplňková pole nabídek do existujícího JSON
`data`; `followup`, `duvod`, `sablona` ani položky nepotřebují nové sloupce.
Změna v paměti není potvrzením serveru. Pipeline z `Etalon.sklad` ukazuje
nepřipojený účet, běžící synchronizaci, čekající frontu a chybu spojení.
Zachování otevřené karty je nutné pro neodeslané změny současné architektury.

Prázdná pipeline a fronta mají vlastní text a navigaci. Statické ukázkové
částky a nefunkční tlačítka šablon byly z Pipeline odstraněny. Ošetřené
chyby zápisu zůstanou v textovém alertu, vstupy se při neúspěchu nemažou.
Deník po úspěchu vyčistí pole i v detailu klienta, který chrání rozepsaný
formulář před překreslením.

## Co se nepřenáší

Žádné Odoo ORM, samostatný server, obchodní týmy, automatické e-maily,
prediktivní Bayesovo skórování, vlastní konfigurace fází, ruční přepis
pravděpodobnosti ani nové aktivity s vlastním cyklem dokončení. Záznam
deníku je historie a naplánovaný krok; není přidáno neexistující pole
hotovo. Odmítnutí nabídky automaticky nemaže ani neuzavírá její zakázku.
Historické odkazy na Systems z dřívější vlny nejsou původem této úpravy.

## Ověření a předání

49 cílených kontrol proběhlo v Node VM nad skutečnými `data.js`,
`40-obchod.js` a `42-denik.js`, bez sítě a bez zápisu dat na disk.
Pokryly prázdné stavy, validaci draftu a termínu, ruční prioritu termínu,
výsledky a důvody, konverzi z pěti odpovědí, odečet faktur, konečné fáze,
historii změny fáze, escapování textu, navigaci a chybu změny fáze.

Izolovaný Chromium test nad zdrojovými fragmenty bez buildu prošel:
výběr fáze a historie, formulář draftu, změna termínu, odmítnutí bez
důvodu zablokované a s důvodem uložené, vyřazení nabídky z fronty,
deník s poznámkou a datem bez textu dalšího kroku a vyčištění polí po
zápisu. Síť byla blokovaná, chyby stránky 0. Sandbox původně zablokoval
start Chromia; ověřovací běh mimo sandbox pak prošel.

Kontrola vymyšlených dat nad šesti zdroji a tímto dokumentem vrátila
0 nálezů. Pipeline a Client plus přecházejí na tři dráhy až od okna
1240 px: po odečtu navigace zbývá 912 px proti minimu 858 px.

CRM část `preview/projdi.js` nyní místo starých souhrnných `.row`
kontroluje přesný počet skutečných zakázek, hodnoty jejich voličů fází,
vážený součet a oba formuláře pro každou čekající nabídku. Původní
kontroly tří košů stáří, výsledků i deníku zůstávají zachované.

Syntaxe a `git diff --check` se ověřují nad vlastněnými soubory. Plný build
a společné prohlížečové brány patří hlavní dráze po konsolidaci. Tato dráha
neprovádí commit, migraci ani zápis do živé databáze. Graphify query a
počáteční reflect proběhly; aktualizace grafu a sémantické zanesení tohoto
dokumentu jsou ponechány konsolidaci kvůli výslovnému zákazu generovaných
výstupů v přidělené dráze.
