# Pokyny pro Claude v tomhle repozitáři

## Autorství commitů

Všechny commity, pushe a pull requesty vytvořené Claudem nesou autora
Dawe583. Před prvním commitem v každé session nastav:

```
git config user.name "Dawe583"
git config user.email "62934141+Dawe583@users.noreply.github.com"
```

Platí to i pro GitHub Actions v tomhle repozitáři (tym.yml a lovec.yml
už to mají napevno). Nikdy nepoužívej adresu s doménou
`users.noreply.github.com` a vymyšleným jménem před zavináčem: takové
adresy patří skutečným uživatelům GitHubu a commit se připíše cizímu
člověku. Hlídač v `preview/build.py` zná jen Davidovu adresu a každou
jinou s touhle doménou hlásí.

## Vymyšlená data. Absolutní zákaz.

David, 3. září 2026, doslova:

> "vsechny vymyslena data, ktera jsem sam nezapsal uplne odstran uplne
> stejne jako s temi invoices dej take uplne pryc. Nechci tam mit zadna
> fiktivni data co jsi pridal nebo vytvoril a uz nikdy tam nic takoveho
> nedavej absolutne"

Je to jeho druhé rozhodnutí téhož druhu; poprvé to bylo o vymyšlených
fakturách a klientech a tehdy se smazaly celé.

**Do repozitáře ani do sestavení nepatří jediný záznam, který vypadá
jako záznam Davidova businessu.** Tedy jméno klienta, dodavatele, osoby
nebo města, číslo faktury nebo objednávky, mail, telefon a IČO. Neplatí
to jen pro appku: platí to i pro galerii, pro vzorník součástek, pro
přístupnostní popisky (`aria-label`, `alt`, `title`) a pro příklady
v komentářích.

**Vynucuje to stroj, ne slib.** `python3 preview/build.py` hlídá TVAR
záznamu, ne seznam jmen, a na nálezu tvrdě padá; oddíl HLIDAC
VYMYSLENYCH DAT tamtéž drží vzory i jmenovitě povolené výjimky. Do
3. září tam byl seznam pěti jmen a obešlo ho každé nové vymyšlené
jméno: v appce leželo 30 vymyšlených záznamů a v galerii 110, a
sestavení u toho hlásilo, že žádná nejsou.

Kde ty záznamy jsou, řekne `python3 preview/fikce.py [soubory]`. Vzory
si čte z `build.py`, takže existuje jedna definice, ne dvě.

**Čím se nahrazují.** První volbou je prázdný stav obrazovky; je to
zároveň poctivější návrhová pravda, protože prázdná obrazovka je to,
co člověk uvidí první den. Druhou volbou, jen když se bez vyplněného
řádku nedá posoudit rozvržení, je zjevně strukturální obsah (slovo,
které pojmenovává pole, nebo nula). Nikdy nová vymyšlená náhrada.

**Kde zkušební data smí být.** Výhradně ve `vyrobData()`
v `preview/projdi.js`. Vyrábějí se za běhu, zapisují se do úložiště
prohlížeče, který brána po doběhnutí zahodí, a do žádného sestavení se
nedostanou. Je to místo, kam je David sám poslal, když se mazaly
faktury.

## Ostatní pravidla

Pravidla práce, povinné brány a pořadí úkolů drží `docs/16-backlog.md`.

Tělo `sw.js` je zdroj psaný rukou: `preview/build.py` v něm mění jen
řádek `KES` (razítko keše), takže cesta, kterou má appka číst zvenku
a která v seznamu `ZVENKU` chybí, je vada zdroje, ne sestavení (vlna
18, `/seo.json`; `docs/41-vlna18.md`, oddíl 12).

Delegační smlouva: poslední zpráva dráhy je její výstup a čte se ona,
ne průběh; tah se neukončuje, dokud běží potomci; práce se dělí do
drah jen tehdy, když se nevejde do jednoho agenta.

## Znalostní graf (graphify)

Repozitář má znalostní graf v `graphify-out/`. Skill leží v
`.claude/skills/graphify/`, takže je v repozitáři a jede i v nové session.
Nástroj sám ale v repozitáři není, je to balíček z PyPI. Když `graphify`
není po ruce:

```
pip install graphifyy      # nebo: uv tool install graphifyy
```

V grafu je 138 souborů: kód přes tree-sitter a dokumenty, obrazovky
i obrázky přes model. Co se do grafu nezanáší, drží `.graphifyignore`:
vlastní skill, výstupy grafu, sestavené `index.html` a `nahled/index.html`
a licence písma.

### Kdy se graf používá

Hooky v `.claude/settings.json` ho drží pod rukou pořád:

| Kdy | Co udělá |
| --- | --- |
| start session | řekne, kde graf je a jestli není starší než kód |
| před grepem | připomene, že odpověď možná leží v grafu |
| před čtením souboru | totéž, a poprvé za session i zablokuje |
| po dokončení odpovědi | `graphify update .`, přejmenování komunit, `reflect` |

Obsluhuje je `.claude/graphify.sh`. Když graphify na stroji není, každý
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
