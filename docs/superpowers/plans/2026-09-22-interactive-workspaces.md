# Interaktivní pracovní plochy: implementační plán

## Goal

Dodat přístupné a skutečně datové interakce do Papayai bez nové databáze, závislosti nebo globálního kokpitu. Proposals je první hotová referenční plocha. Potom se její ověřený kontrakt použije na pracovní, analytické a vztahové obrazovky.

## Design contract

- `data-go` zůstává navigace a `data-akce` zůstává vlastněná konkrétním modulem.
- Aktivní položka je nativní ovladač nebo obsahuje nativní ovladač. Detail, rychlý úkon, návrat a focus mají stejný význam na telefonu i stole.
- Jediná cesta k zápisu je současný datový nebo veřejný modulový kontrakt.
- Graf používá `Etalon.kresby`, doplňuje textovou legendu a nesmí vymýšlet hodnotu.
- Surface dodrží existující materiálové tokeny, bez plátu v plátu a bez nového systému stínů.
- Vygenerované `/index.html`, `/nahled/index.html` a `/sw.js` vzniknou jen přes `python3 preview/build.py`.

## Rollback boundary

Každý řez je omezený na vlastní fragment, modulový renderer, CSS rodinu a jeho regresi. Datový model, Supabase migrace a současné veřejné obchodní rozhraní se nemění. Revert řezu obnoví předchozí plochu bez migrace dat.

## Tasks

### 1. Připravit izolovanou větev a důkaz výchozího stavu

Files:
- Nový git worktree a větev po uživatelově svolení
- `preview/projdi.js`

Steps:
1. Vytvořit izolovaný worktree z aktuálního `main` a nastavit autora commitů podle `AGENTS.md`.
2. Spustit současný obchodní průchod a zaznamenat jeho výsledek jako výchozí důkaz.
3. Najít zkušební data Proposals ve `vyrobData()` a znovu použít je, bez nových pevně zapsaných záznamů.

Verify:
- Stávající `node preview/projdi.js` projde před prvním zásahem.

### 2. Nejdřív přidat pozorovatelnou regresi pro Proposals

Files:
- `preview/projdi.js`

Steps:
1. Rozšířit existující scénář nabídky o viditelnou frontu, filtr, detail, follow-up, přijetí a odmítnutí s povinným důvodem.
2. Testovat výsledek, který vidí uživatel: pořadí ticha, text termínu, stav rozhodnutí a návrat na zdroj.
3. Neasertovat vnitřní třídy, konkrétní HTML nebo přeposlané argumenty.

Verify:
- Nové kontroly selžou před implementací a selhání ukáže chybějící spotřebitelské chování.

### 3. Zavést minimální sdílený kontrakt bez nového event busu

Files:
- `preview/app.js`
- `preview/knihovna.css` nebo existující poslední sdílená CSS vrstva po zjištění vlastníka rodiny
- `preview/projdi.js`

Steps:
1. Zachovat současné globální `data-go`, `data-akce`, command paletu, `TAHATKA` a obnovu focusu.
2. Doplnit jen chybějící semantiku společnou aspoň třem novým povrchům: viditelný focus, `aria-pressed` pro filtry, Escape pro detailní panel a reduced motion bez změny výsledku.
3. Nevytvářet `interakce.js`, nový globální stav ani abstrahovaný renderer. Oborový modul zůstává vlastníkem akcí a dat.

Verify:
- Keyboard průchod stávající navigace a nový návrat z detailu fungují bez dvojité aktivace.
- `node preview/projdi.js` zůstane zelený.

### 4. Přestavět fragment Proposals na pracovní hierarchii

Files:
- `preview/screens/19-nabidky.html`
- `preview/crm-console.css`

Steps:
1. Nahradit současnou jednosloupou registraci sloty pro priority, filtry, pipeline, vybraný detail a grafické shrnutí.
2. Zachovat současné ukazatele `data-p` a přidat pouze prázdné hosty, které modul naplní skutečnými daty.
3. Na široké ploše zobrazit frontu a detail vedle sebe. Na telefonu udržet stejné informace v přirozeném toku bez horizontálního scrollu.
4. Ponechat jen jeden zvednutý hlavní objekt a stavět vnitřní části jako list nebo studnu.

Verify:
- Sestavený fragment neobsahuje provozní data.
- `python3 preview/build.py` vytvoří oba výstupy.

### 5. Sestavit datovou projekci proposal cockpit

Files:
- `preview/moduly/40-obchod.js`

Steps:
1. Vedle `poradiNabidek()` vytvořit malé čisté projekce pro pipeline, prioritní frontu a vybraný detail. Vycházejí jen z `D.db.nabidky`, klienta, `dnuTicha`, `crmDalsiKontakty` a existujících stavů.
2. V `O.nabidky.kresli` vykreslit pipeline, frontu, detail a graf přes existující hosty. Zachovat nynější filtry a idempotentní překreslení.
3. Vykreslit prázdný stav, když nejsou nabídky, a samostatný neznámý stav, kde není datum nebo cena. Nula není prázdný stav.
4. Použít existující `Etalon.kresby.trychtyr` nebo `prstence` pouze s textovou legendou a popisem přes `popis`, `jednotka`, `obdobi` a `cerstvost`.

Verify:
- První položka fronty odpovídá současnému `poradiNabidek()`.
- Součet pipeline odpovídá položkám ve sloupcích.
- Graf má textový popis, legendu a bezpečný prázdný stav.

### 6. Zapojit detail a bezpečné rychlé akce Proposals

Files:
- `preview/moduly/40-obchod.js`
- `preview/projdi.js`

Steps:
1. Primární aktivace řádku nastaví vybranou nabídku pouze jako stav obrazovky a promítne detail.
2. Detail nabídne pouze akce dovolené stavem: rozepsaná -> odeslaná, odeslaná -> follow-up nebo rozhodnutí, přijatá -> současné založení zakázky, odmítnutá -> vysvětlení výsledku.
3. Follow-up vede přes `crmNastavFollowup`. Přijetí a odmítnutí vede přes `tukniNaNabidku` nebo `crmUkonciNabidku`; odmítnutí bez důvodu neprojde.
4. Drag je přípustný jen pro přechod, který současná logika dovolí. Drop do odmítnutí otevře současný dialog s důvodem, nikdy nezapíše tichou ztrátu.
5. Po úspěchu zaznít krátké existující hlášení a vrátit focus na změněný řádek nebo detail.

Verify:
- Všechny nové scénáře z kroku 2 projdou.
- Přijatá a odmítnutá nabídka zachová integritu dat pro Runway a Client plus.

### 7. Ověřit Proposals jako referenční plochu

Files:
- Beze změny zdrojů, případně cílená oprava z kroků 4 až 6

Steps:
1. Sestavit aplikaci a projít Proposals v reálném Chromium na 402 a 1440 bodech, se zkušebními daty i prázdným stavem.
2. Ověřit myš, dotyk, Tab, Enter, mezerník a Escape. Zvlášť zkontrolovat stav bez reduced motion i s ním.
3. Spustit focused průchody a vizuální brány. Opravovat pouze naměřený problém.

Verify:
- `node preview/projdi.js`, `node preview/check.js`, `node preview/stul.js`, `node preview/shoda.js --prisne`, `node preview/pretek.js` projdou.
- Screenshoty neukazují přetečení, skrytý focus ani rozdílnou funkci telefonu a stolu.

### 8. Rozšířit pracovní obrazovky po ověřeném vzoru

Files:
- `preview/moduly/10-cas.js`
- `preview/moduly/30-zapis.js`
- `preview/moduly/65-kalendar.js`
- `preview/moduly/70-board.js`
- `preview/moduly/70-terminy.js`
- `preview/moduly/78-ukony.js`
- Jejich vlastní fragmenty a CSS pouze pokud jejich současný povrch nestačí
- `preview/projdi.js`

Steps:
1. Přidávat po jedné obrazovce: aktivní řádek, akční panel, filtr nebo seřazení jen pokud už data dovolují, a návrat do zdroje.
2. Zachovat současný Board drag pro vlastníka a současný Calendar drag pro termín. Přidat keyboard fallback, ne nový druh přesunu.
3. Každá obrazovka dostane jednu spotřebitelskou regresi před úpravou a browser průchod po ní.

Verify:
- Každý renderer zůstává idempotentní.
- Žádný drag nezapisuje neexistující vlastnost nebo neobchází validaci.

### 9. Rozšířit analytické obrazovky po ověřeném vzoru

Files:
- `preview/moduly/08-prehled.js`
- `preview/moduly/20-penize.js`
- `preview/moduly/60-vyhled.js`
- `preview/moduly/75-report.js`
- `preview/moduly/80-revize.js`
- `preview/moduly/85-scenarios.js`
- `preview/moduly/90-radar.js`
- `preview/grafy-test.js`
- `preview/projdi.js`

Steps:
1. Vybrat jen grafy, kde bod nebo filtr vede na stávající fakt nebo obrazovku.
2. Kreslit přes existující `Etalon.kresby` a přidat textový ekvivalent.
3. Každý filtr nebo legenda zobrazí aktivní stav mimo barvu a nepřepíše uložená data.

Verify:
- `node preview/grafy-test.js` a `node preview/projdi.js` projdou.
- Chybějící, nulová a odvozená data mají rozlišené textové stavy.

### 10. Rozšířit vztahové a externí obrazovky po ověřeném vzoru

Files:
- `preview/moduly/40-obchod.js`
- `preview/moduly/41-seo.js`
- `preview/moduly/95-outreach.js`
- `preview/moduly/96-lautomation.js`
- Odpovídající fragmenty a `preview/projdi.js`

Steps:
1. Propojit existující klienta, nabídky, zakázky a další krok jen přes současné identifikátory.
2. Ošetřit prázdný nebo externě nedostupný zdroj bez falešné metriky a bez nefunkčního tlačítka.
3. Externí čtení zůstane read-only. Žádná nová odesílací nebo synchronizační akce nevznikne bez nového schválení.

Verify:
- `node preview/projdi.js` a `node seo/nasucho.js` projdou.
- Cizí text je sanitovaný a chybějící zdroj je uživateli srozumitelný.

### 11. Dokončit, změřit a připravit integraci

Files:
- `docs/` pouze pokud změna rozšíří veřejný pracovní kontrakt
- `preview/` zdroje z předchozích kroků

Steps:
1. Spustit plné povinné brány dle `docs/16-backlog.md` a `papayai-brany` až na konci celé vlny.
2. Spustit `python3 preview/_pomlcky.py .`, `preview/fikce.py`, `python3 preview/build.py` a `graphify update .`.
3. Nechat provést code review před návrhem merge. Reagovat na naměřené nálezy bez rozšiřování scope.
4. Commit a push pouze po uživatelově výslovném pokynu.

Verify:
- Každá brána vrátí úspěch.
- Žádný generovaný výstup nebyl ručně upraven.
- Browser evidence pokrývá Proposals a kritické varianty ostatních změněných ploch.
