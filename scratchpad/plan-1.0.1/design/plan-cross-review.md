# Cross-review tasks/plan.md: vizuální dráha

Stav review: konkrétní opravy před implementací. App kód nezměněn. Kontrolován aktuální tasks/plan.md, task manifest v okamžiku čtení ještě nebyl dostupný. Nové uživatelské oprávnění zahájit práci a pushnout main beru jako aktuální instrukci; nepřidávám obecný schvalovací blokátor.

## Blokátory a opravy

1. **P1, sekce 6.4 a 6.6: stage history již existuje.** `data.js` při založení plní `historie: [{faze: 0, kdy: ...}]` a `posunFazi` přidává další událost. `40-obchod.js:crmKanban` čte poslední vstup do dané fáze a počítá `dnu`. Plán nesmí podmínit In stage zavedením nového datového systému. Oprava: použít existující historii, chybějící/nevalidní datum unknown; kvalitu staré historie a měření průchodů auditovat samostatně. Last activity nemůže být jen přejmenované In stage, je to jiná veličina.
2. **P1, sekce 8 řádek provoz: chybná role celé obrazovky.** `47-provoz.html`, `98-bydleni.js`, `99-provoz.js` jsou smlouvy, majetek, cesty a úkoly. Ne zdraví backendových producentů. Opravit UI-11 na tyto registry. Runtime health přidat do Automation/Settings nebo explicitní nové oblasti, nesmazat stávající Operations obsah a neoznačit jej za redesign.
3. **P1, 6.1 a 6.2: přesné kódy a populace.** `z.faze` je číselný index, `FAZE` jsou anglické labely. Formulace o neměnných textových klíčích může vést ke špatné implementaci. Zachovat indexy 0..7 a historii. Paid/care nejsou ve stávajícím crmKanban a mají jinou finanční interpretaci; v pilotu jen odkazy na Jobs/Cash, ne přidání do aktivních součtů. Sales/Delivery jsou view filtry, nikoli migrace. Doplnit All jako jasný návrat k původnímu rozsahu.
4. **P1, 6.5 Next contacts: neřadit neurčitě podle posledního kontaktu.** Dnešní `crmDalsiKontakty` bere manuální followup, jinak 7 dní od odeslání, stavy Overdue/Today/Unscheduled/Upcoming. Zachovat tento kontrakt. 7/14/30 koše ticha jsou jiná analýza. Ruční activity log nesmí nevědomky odložit follow-up nabídky.
5. **P1, 13.2 vlastnictví je zásada, ale ne konkrétní rozpis.** `40-obchod.js` vlastní Clients, Client detail, Proposals, Promises, Pipeline, Client plus. `crm-console.css` navíc zasáhne SEO a všechny CRM plochy. Nelze rozdělit PIP a UI-03/UI-07 dvěma agentům při souběžné editaci těchto souborů. Potřebný časový handoff nebo jeden vlastník celého souboru. Zásahy data dráhy do CRM ack/conflict API musí být předány, nikoli psány paralelně.
6. **P1, mobilní kritéria musejí rozlišit baseline a stress.** y<=420 na 390x844 platí pro 100% měřítko a běžný záznam. Na 200% zoomu či při otevřené klávesnici nelze současně garantovat celé dvě karty v prvním viewportu; správně je zachovat dostupnost bez horizontálního page scrollu, focus a všechny akce. Doplnit první celou běžnou kartu včetně hlavní akce nad aktivní dock, nikoli jen horní hranu karty. Dvě další karty dosažitelné vertikálně není totéž co současně viditelné.
7. **P1, 7.6 zoom/motion: stanovit konkrétní implementační výchozí stav.** Nový požadavek realizovat plán dává oprávnění začít, ale text plánu stále střídá doporučení a historický explicitní zákaz. Doporučuji rootem explicitně zaznamenat implementační rozhodnutí povolit zoom a respektovat reduced-motion jako součást současného cíle přístupnosti. Pokud starší preference není tímto přepsána, označit skutečný konflikt, nikoli tvrdit plnou accessibility. Scope pilotu nesmí sám měnit viewport meta nebo globální pohyb. CSS zoom a deviceScaleFactor nejsou důkaz browser/text zoomu; emulovaný touch není důkaz otevřené OS klávesnice.
8. **P2, 4.1: neexistující `grafy.js`.** Správně `preview/kresba.js`, `preview/kresby.js`, `preview/moduly/05-graf.js` a `preview/grafy.css`. Předej taskům přesné existující cesty.
9. **P2, 7.3 mřížka 4/8 mění starou 8px smlouvu.** Buď ji výslovně povolit jako novou dílčí jemnou mřížku, nebo zachovat 8px spacing tokeny. Zamezit stovce lokálních 4/12/20px oprav bez aktualizace tokenů.
10. **P1, shoda.js a mobile stage selection.** Porovnávat stejné view režimy a explicitní scope. Zároveň přidat test dosažitelnosti všech šesti fází na mobilu. Nestačí upravit count assertion, aby schování pěti fází prošlo. Desktop/mobil nemusí ukazovat stejný počet simultánních karet, ale musí mít stejná data a ovládání.
11. **P1, ack a undo sequencing.** Pilot nesmí vytvořit lokální Saved/Undo mechanismus před DAT verzovanými příkazy. Ponechat stávající sync status a neprohlašovat jeho nápravu. Skutečné Move ack/conflict/undo jsou PIP úkol až po stabilním DAT kontraktu. UI shell lze ověřit dříve nezávisle.
12. **P2, reference snímků není automatická dokonalost.** 43 ploch krát šířky/skin/stavy potřebují coverage ledger s relevantností, nikoli obří galerii bez review. Do first pilot zahrnout empty, populated a long-content, nejprve 390/1440 Den/Noc; potom rozšířit matici. Neoznačit zachycený screenshot automaticky jako schválený.

## První malý TDD balík pro tuto dráhu: Pipeline viewport hierarchy

### Výhradní vlastnictví navržené pro první balík

- `preview/screens/45-pipeline.html`: pouze struktura čela/sekcí, zachovat data-p, formulářové názvy a všechny akce.
- `preview/crm-console.css`: pouze úzce scoped `.s-pipeline` pravidla, konsolidace původního Pipeline bloku místo další final-fixes vrstvy. Dočasně nikdo další tento soubor neupravuje.
- `preview/pipeline-design-test.cjs`: nový úzký regresní browser test s existujícím `sit.js` a runtime vyrobData; žádné persistentní business fixtures.
- `scratchpad/plan-1.0.1/design/`: RED/GREEN logy, geometry, snímky.

První balík NEVLASTNÍ `40-obchod.js`, `data.js`, `sklad.js`, auth, root `app.js`/`app.css`, build.py, společné tokeny ani generované HTML. Pokud stage navigation nebo kompaktní karta vyžadují renderer, jde o druhý balík s výslovným handoff celého `40-obchod.js`.

### RED

- Izolovaný browser nad fixním built HEAD, bezSite před goto, SW block.
- Pipeline populated a empty při 390x844 a 1440x1000, Den/Noc.
- Prokázat současné selhání: první karta nedosahuje do y<=420 a desktop board je níž než 320. Nepoužít skrytý `.dock`; vybrat skutečně viditelný app dock podle computed visibility a nenulového bbox.
- Baseline uloží součty, 6 etap a počty karet jako kontrakt: změna layoutu nesmí změnit populace ani peníze. Žádné tokeny nebo textové fixture dumpy do artefaktů.

### GREEN

- Zmenšit prostor titul/subtitle/status/KPI; board před analytikou a draft formulářem. KPI přehled kompaktní bez zmenšení čitelného písma.
- Původní akce zůstanou dosažitelné; upravit lokální mezery a záhlaví etap tak, aby první běžná karta včetně akce byla vidět nad dockem.
- Žádný nový graf, model, phase enum nebo zápis. První balík není prohlášen za finální Pipeline redesign.
- Součty a počty totožné, page neoverflowuje, focus neodříznutý, screenshots a geometry RED/GREEN.
- Source-injected test je průběžný důkaz. Root sestaví pod jediným zámkem, předá build hash; finální test `--built` musí běžet nad tímto hash bez zdrojové injekce. Agent bez povolení nesestavuje.
- Smoke Clients/Proposals/Promises/SEO na stejném buildu ověří, že scoped CSS neuniklo, i když nebyly měněny jejich fragmenty.

### Druhý balík až po handoff

Výhradní `40-obchod.js` pro stage navigator, Board/List, explicitní All/Sales/Delivery, kompaktní kartu a next-step z existujících dat. Funkční dráha dodá stabilní ack/conflict API. PIP finance a proposal decisions zůstanou oddělené. Společné tokeny nechávám rootovi, dokud se neurčí jejich jediný vlastník.
