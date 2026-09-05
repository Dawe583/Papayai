# Surface, grafy a CRM/SEO, 5. září 2026

Navazuje na `origin/version2` v revizi `b22244a`, nikoli na starší main.
Práce probíhá odděleně od uživatelových rozpracovaných změn. Nejde o
potvrzení dokončení všech otevřených položek `docs/41-vlna18.md`.

## Implementace

- `preview/surface.css` sjednocuje neutrální materiály dne a noci,
  krátké kontaktní stíny, tenčí rám, tuš bez dvojitého obrysu,
  čitelné popisky a společný finanční panel Home.
- Kresby sdílejí paletu, čitelnější osy, popisky, legendy a tooltip.
  Resize uchovává argumenty pouze v paměti a znovu kreslí geometrii.
  Rozptyl zvládá záporné a shodné hodnoty X, nepřijímá neplatné body.
  Klávesnice čte body, oznamuje výběr a otevírá vybraný záznam.
- Motion používá `ease` a uklízí styly v `frame.postRender`, ne před
  posledním zápisem knihovny. Pružina čeká na krytí i posun.
- Operations používá počet sloupců podle prostoru. Cashflow, Driver
  overview, Pipeline a Client plus nepřepínají na tři dráhy příliš brzy.
  Galerie Operations zůstává v jedné dráze, i když je okno široké.
- Opravené zalamování legendy kalendáře odstraňuje přetečení na 1194 px.
- Konkrétní CRM funkce a jejich hranice: `docs/44-crm-odoo.md`.
- Konkrétní SEO funkce a jejich hranice: `docs/43-seo-openseo.md`.

## Nástroje a designové zdroje

Graphify posloužil k orientaci a paměti; AST aktualizace nevolá model.
Frontend-design, Taste redesign-existing-projects a Awesome Design
vedly k úpravě stávajícího produktu bez změny frameworku. Awesome Design
je katalog postupů, nikoli komponentová knihovna vložená do aplikace.

Přibalený Motion je skutečně použitý runtime. Bklit je předloha chování
grafů, OpenSEO a Odoo jsou předlohy vybraných funkcí. Jejich servery ani
React komponenty se do statické PWA nevkládají. Spline nebyl přidán:
chybí konkrétní 3D scéna a pro pracovní dashboard nebyl doložen přínos.
Samostatná integrace editoru Framer rovněž nevznikla.

## Důležité meze před nasazením

Deník není trvale synchronizovaný, dokud není potvrzena databázová
migrace 0012 a kolekce aktivity zapnuta v odesílání. Formulář i hláška
upozorňují, že současný zápis žije jen v otevřené kartě. Tato relace nemá
administrační připojení k Supabase, takže živé schéma nebylo ověřeno.
Web klienta se zatím ukládá do existujícího JSON pole, jak stanovila
vlna 18. Samotné svolení uživatele není databázová autentizace.

Odoo server ani placené datové služby OpenSEO nejsou připojené.
Přenesené funkce nejsou obousměrná synchronizace s Odoo a heuristické
SEO skóre není Lighthouse, měřená návštěvnost nebo rank tracking.
Žádný crawl, produkční zápis, migrace, commit, push ani deploy nebyl
součástí dosavadního ověření.

## Ověření

Nové opakovatelné testy:

- `node preview/motion-nasucho.js`: skutečný přibalený Motion,
  dokončení, pružina, řada, snížený pohyb a absence knihovny.
- `node preview/graf-nasucho.js`: resize 900/402/1440/402, uchování dat,
  záporné hodnoty, shodné X, neplatné body, klávesnice a zavření tooltipu.
- `node seo/nasucho.js`: řetěz bez sítě i UI testy.
- `node preview/surface-nasucho.js`: kontrast plného tlačítka
  v prázdné živé appce, Den i Noc, oba konce neprůhledné výplně.
- `PRETEK_KUZE=surface node preview/pretek.js`: obě varianty Surface;
  výchozí běh bez přepínače stále ověřuje všechny čtyři kombinace.

Pro prohlížečové brány lze nastavit `PLAYWRIGHT_PATH` na dostupný
balíček Playwright. Živé služby jsou v testech blokované. Zkušební data
jsou pouze strukturální a vznikají za běhu; nevkládají se do produktu.

Průběžně ověřeno: pixelový kontrast galerie 43 obrazovek, nula textu
pod laťkou a nula vad měření; Surface Den v pretek.js na třech šířkách
prošel uloženými mezemi. Tato čísla nejsou tvrzení o všech skutečných
datech ani o všech kombinacích vzhledu. Shoda v nepřísném režimu nehlídá
nulu rozdílů. Starší rohatky mezery a kompozice je nutné porovnat s
výchozí revizí; nebyly povolené jen proto, aby test zezelenal.

### Závěrečné měření, 6. září 2026

| Brána | Výsledek |
| --- | --- |
| Build | Syntaxe, generování a kontrola vymyšlených dat prošly |
| check.js | 43 obrazovek, 0 problémových, 0 textu pod laťkou, 0 vad měření |
| projdi.js | 63 scénářů, 0 selhání, 0 chyb, prázdná appka bez potíží |
| pretek.js, Surface Den a Noc | 30 pohledů, 3 šířky, 2 kombinace, 0 potíží proti mezím; 72 evidovaných nálezů v rámci rohatky není nula všech geometrických odchylek |
| SEO | 140 ze 140 kontrol prošlo |
| Motion, graf, Surface nasucho | Všechny tři cílené prohlížečové testy prošly |
| Lovec, Tým | Obě brány nasucho prošly |
| iOS nasucho, Store | Prošly, Store 27 ověření; není to sestavení ani podpis v Xcode |
| mezery.js cíleně | Úvod, Clients, Client detail a Radar prošly nad závěrečným sestavením |
| stul.js | První plný běh měl dvě přetečení kalendáře o 1 px; oprava ověřena cíleně na 1194 a sousedních šířkách, celý běh 400 měření se potom neopakoval |
| shoda.js | Nepřísný režim prošel, eviduje 344 rozdílů; přísná nula není splněná |
| kompozice.js | Není zelená. Čistý výchozí commit vykázal 276 odchylek od staré rohatky, průběžný upgrade 286. Nové velké mezery byly následně opraveny a cíleně ověřeny; kompletní kompozice po posledních opravách nebyla opakována |
| mezery.js celé | Výchozí commit již porušuje využití Search na 1920 (97,2 proti 98,5). Clients 48 proti 32 byl také výchozí nález a v upgradu je opraven |

Rohatky zůstaly beze změn. Všechny povinné brány do nuly tedy nejsou
splněné a tato revize se neoznačuje za dokončenou celou vlnu 18.
Provozní ověření synchronizace aktivit a napojení externích služeb
zůstává otevřené vedle starších kompozičních dluhů.

Graphify má aktualizovaný AST graf a uložené zjištění v paměti.
Nové dokumenty mají shrnutí a odkazy v paměti; jejich plný sémantický
průchod a přejmenování změněných komunit nebyly provedeny. Nejde tedy
o tvrzení, že každý nový odstavec má vlastní sémantický uzel.
