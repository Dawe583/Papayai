---
name: papayai-pomlcky
description: Zákaz pomlček U+2010 až U+2015 a U+2212 v repozitáři Papayai. Použij při psaní jakéhokoli textu, kódu, komentáře, dokumentu nebo commit message. Vysvětluje, které znaky jsou zakázané, čím se nahrazují, že python3 preview/build.py na nich v appce a galerii tvrdě padá a že celý strom projde nástroj python3 preview/_pomlcky.py se seznamem souborů.
---

# Žádné pomlčky

Zakázané znaky: U+2010 až U+2015 (hyphen, non breaking hyphen, figure
dash, en dash, em dash, horizontal bar) a U+2212 (minus). Nikde: v kódu,
v komentářích, v dokumentech, v textech obrazovek, v commit message.

Píše se místo nich obyčejný spojovník U+002D, nebo se věta přepíše.
Rozsah se píše slovem: "řádky 283 az 294", "U+2010 az U+2015".

## Čím se to vynucuje

`python3 preview/build.py` na pomlčce v appce nebo v galerii tvrdě padá
(build.py, oddíl kolem řádku 1890). Zbytek stromu, tedy dokumenty
a nástroje, hlídá pomocník:

```
python3 preview/_pomlcky.py docs/13-prime-agent.md preview/etalon.css
```

Vypíše `POMLCKA soubor:radek U+XXXX` a končí jedničkou, když něco našel.

Pozor na jednu vlastnost: bere jen SOUBORY. Adresář v argumentu tiše
přeskočí a vypíše nulu, takže adresář se musí rozepsat, například
`$(find .agents/skills -name '*.md')`.
