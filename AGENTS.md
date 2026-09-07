# Pokyny pro Codex v tomhle repozitáři

## Autorství commitů

Všechny commity, pushe a pull requesty vytvořené Codexem nesou autora
Dawe583. Před prvním commitem v každé session nastav:

```
git config user.name "Dawe583"
git config user.email "62934141+Dawe583@users.noreply.github.com"
```

Platí to i pro GitHub Actions v tomhle repozitáři (tym.yml a lovec.yml
už to mají napevno). Nikdy nepoužívej adresy tvaru
`neco@users.noreply.github.com` s vymyšleným jménem: takové adresy
patří skutečným uživatelům GitHubu a commit se připíše cizímu člověku.

## Ostatní pravidla

Pravidla práce, povinné brány a pořadí úkolů drží `docs/16-backlog.md`.

## Trvalý kontext aplikace

- Papayai je osobní pracovní nástroj pro jednoho freelancera. Není to
  účetnictví, týmový systém ani produkt určený k prodeji. Spojuje zakázky,
  runway, cash, klienty, poznámky, sliby a termíny do jednoho dashboardu.
- Současný funkční produkt je statická webová PWA v `preview/`. Nativní iOS
  větev je zatím základ a budoucí směr, ne náhrada dnešní aplikace.
- Provozní data jsou od vlny 13 výhradně v Supabase. Bez sítě se zobrazí
  prázdná nebo nefunkční schránka; neobnovuj starý IndexedDB/offline-first
  model. `localStorage` je jen pro vzhled, session, lokální GitHub token a
  četnost příkazů. GitHub token se nesynchronizuje ani nezálohuje.
- Hlavní oblasti jsou Jobs, Runway, Cash, Capture/Inbox, Clients, Proposals,
  Promises, Deadlines a Settings. Aplikace záměrně nemá time tracking ani
  hodinovou sazbu.
- `/index.html` a `/nahled/index.html` jsou sestavené výstupy. Neupravuj je
  ručně; zdroje jsou v `preview/` a sestavení dělá
  `python3 preview/build.py`.
- Zdroj pravdy: `README.md` pro aktuální stav, `docs/16-backlog.md` pro pořadí
  práce, `docs/20-upgrade.md` pro povinné brány a `docs/03-design.md` pro
  vizuální doktrínu. Když se historický dokument rozchází s novějším
  rozhodnutím nebo aktuálním kódem, ověř datum a dej přednost novějšímu stavu.
- Vizuální jazyk je černobílý skeuomorfní pracovní nástroj: vzduch místo
  nahromaděných karet, zpravidla jeden zvednutý objekt a konzistentní světlo
  shora zleva. Komentáře mají vysvětlovat proč a uvádět naměřená čísla.

## Znalostní graf (graphify)

Repozitář má znalostní graf v `graphify-out/`. Skill leží v
`.agents/skills/graphify/`, takže je v repozitáři a jede i v nové session.
Nástroj sám ale v repozitáři není, je to balíček z PyPI. Když `graphify`
není po ruce:

```
pip install graphifyy      # nebo: uv tool install graphifyy
```

Graf zahrnuje kód přes tree-sitter a dokumenty, obrazovky i obrázky přes
model. Co se do grafu nezanáší, drží `.graphifyignore`:
vlastní skill, výstupy grafu, sestavené `index.html` a `nahled/index.html`
a licence písma.

### Kdy se graf používá

Hooky v `.codex/hooks.json` ho drží pod rukou pořád:

| Kdy | Co udělá |
| --- | --- |
| start session | řekne, kde graf je a jestli není starší než kód |
| před shellovým příkazem | připomene, že odpověď možná leží v grafu |
| po dokončení odpovědi | `graphify update .`, přejmenování komunit, `reflect` |

Obsluhuje je sdílený skript `.claude/graphify.sh`. Když graphify na stroji není, každý
hook skončí tiše nulou; hook, který rozbije čtení souborů kvůli chybějícímu
balíčku, je horší než žádný hook.

Graf nenahrazuje čtení souborů a nemá to dělat. Vrací mapu, tedy jména
uzlů, vztahy a `soubor:řádek`; vrací kde se to děje, ne co tam je napsáno.
Na úpravu kódu se soubor pořád musí přečíst. Šetří se hledání, ne čtení.

### Paměť mezi sezeními

Odpověď, která něco stála, patří zpátky do grafu:

```
graphify save-result --question "..." --answer "..." \
    --nodes "simulace()" "odtok()" --outcome useful
```

Zapíše se do `graphify-out/memory/`, `graphify reflect` z toho složí
`reflections/LESSONS.md` a překryv `.graphify_learning.json`, který se
pak sám objevuje v `graphify explain` jako řádek `Lesson:`. `reflect`
pouští hook, `save-result` ne: uložit odpověď je rozhodnutí, ne událost,
kterou by šlo odchytit. Když se nezavolá, paměť se neplní.

Do paměti nejde průběh rozhovoru. Graf drží kód, dokumenty a uložené
dotazy, ne přepis sezení.

### Povinný pracovní cyklus

- Na začátku práce s projektem spusť `graphify reflect --if-stale` a přečti
  `graphify-out/reflections/LESSONS.md`, pokud existuje.
- U dotazů na architekturu, tok dat, vztahy souborů nebo umístění logiky začni
  `graphify query`, `graphify path` nebo `graphify explain`. Potom otevři
  konkrétní zdrojové soubory, které graf ukázal; graf je mapa, ne důkaz obsahu.
- Po hodnotném zjištění použij `graphify save-result` s výsledkem
  `useful`, `dead_end` nebo `corrected`, aby se stejná práce neopakovala.
- Po změně kódu spusť `graphify update .`. U změn dokumentace ověř, zda
  aktualizace potřebuje sémantický průchod.

## Nástroje

Pro každou práci vyber nejpřesnější dostupný nástroj: Graphify pro orientaci,
LSP pro symboly, browser/Computer Use pro živé UI, Context7 pro aktuální
dokumentaci knihoven, Vercel pro deploy a logy a specializované skilly nebo
agenty pro jejich oblast. Nespouštěj všechny nástroje mechanicky; použij všechny
potřebné nástroje, které zvyšují přesnost nebo ověření konkrétního úkolu.

Kódová a dokumentová vrstva jsou skoro oddělené. Sémantický průchod si
pro symboly zmiňované v dokumentech vyrábí vlastní uzly místo toho, aby
ukázal na uzly z AST, takže mezi vrstvami nevznikla ani jedna hrana.
Spojuje je `graphify-out/most.py`, který se pouští po sémantickém
průchodu a před stavbou grafu; dneska drží 38 hran. Když graf stavíš
znovu od začátku, pusť ho taky, jinak budeš mít dvě samostatné hromady.

Pravidla, jak graf používat, drží následující oddíl. Ten píše
`graphify install`, takže se do něj neškrábej ručně, přepíše se.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
