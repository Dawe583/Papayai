# Pokyny pro Claude v tomhle repozitáři

## Autorství commitů

Všechny commity, pushe a pull requesty vytvořené Claudem nesou autora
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

## Znalostní graf (graphify)

Repozitář má znalostní graf v `graphify-out/`. Skill leží v
`.claude/skills/graphify/`, takže je v repozitáři a jede i v nové session.
Nástroj sám ale v repozitáři není, je to balíček z PyPI. Když `graphify`
není po ruce:

```
pip install graphifyy      # nebo: uv tool install graphifyy
```

V grafu je 138 souborů: kód přes tree-sitter a dokumenty, obrazovky
i obrázky přes model. Chybí `index.html` a `nahled/index.html`, což jsou
výstupy `preview/build.py`, jejichž zdroje v grafu jsou, a
`preview/pismo/OFL.txt`. Manifest je drží označené jako nezpracované,
takže je příští běh nabídne znovu.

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
