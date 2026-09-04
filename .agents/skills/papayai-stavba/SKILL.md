---
name: papayai-stavba
description: Jak se v repozitáři Papayai skládá appka a galerie. Použij, když se má změnit index.html, nahled/index.html nebo řádek KES v sw.js, nebo když se spouští brány. Vysvětluje, že sestavené soubory píše výhradně python3 preview/build.py z preview/screens a preview/moduly, ruční editace se při prvním sestavení ztratí, a že se každá brána pouští do souboru a čte se echo $?, nikdy se nepipuje do tail.
---

# Stavba appky Papayai

## Sestavené soubory se needitují

`index.html` v kořeni a `nahled/index.html` jsou VÝSTUP, ne zdroj.
Skládá je `python3 preview/build.py` z obrazovek v `preview/screens/`,
z modulů v `preview/moduly/` a ze stylů v `preview/`. Řádek s KES
v `sw.js` (seznam souborů, které si servisní vrstva ukládá) píše taky
build.py. Ruční změna v těchhle třech místech vydrží do prvního
sestavení a pak zmizí, aniž by se to komukoli ohlásilo.

Mění se tedy zdroj: obrazovka, modul, styl. Pak se pustí build.

```
python3 preview/build.py > /tmp/brana-build.txt 2>&1; echo $?
```

## Brány do souboru, ne do tail

Výstup brány se píše do souboru a čte se z něj; návratový kód se čte
z `echo $?` hned po běhu. Roura do `tail` nebo `head` nahradí kód
posledního článku roury, takže spadlá brána vypadá jako prošlá. Totéž
platí pro `| grep`.

```
node preview/projdi.js > /tmp/brana-projdi.txt 2>&1; echo $?
tail -30 /tmp/brana-projdi.txt
```

## Co build.py kromě skládání ještě dělá

Padá na vymyšlených datech (oddíl HLIDAC VYMYSLENYCH DAT, viz skill
`papayai-bez-fikce`) a na pomlčkách U+2010 až U+2015 a U+2212 v appce
a v galerii (viz `papayai-pomlcky`). Obě kontroly jsou tvrdé: sestavení
skončí nenulovým kódem a nic se nezapíše.
