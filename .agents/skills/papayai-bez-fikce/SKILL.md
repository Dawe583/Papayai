---
name: papayai-bez-fikce
description: Absolutní zákaz vymyšlených dat v repozitáři Papayai. Použij vždycky, když se do repozitáře píše jakýkoli obsah, který by mohl vypadat jako záznam Davidova businessu: jméno klienta, dodavatele, osoby nebo města, číslo faktury nebo objednávky, e-mail, telefon, IČO. Platí i pro galerii, vzorník součástek, popisky aria-label, alt a title a pro příklady v komentářích. Vysvětluje, čím se záznamy nahrazují a jak se hledají pomocí preview/fikce.py.
---

# Žádná vymyšlená data

David, 3. září 2026: "vsechny vymyslena data, ktera jsem sam nezapsal
uplne odstran". Je to jeho druhé rozhodnutí téhož druhu; poprvé šlo
o vymyšlené faktury a klienty a tehdy se smazaly celé.

Do repozitáře ani do sestavení nepatří jediný záznam, který VYPADÁ jako
záznam Davidova businessu: jméno klienta, dodavatele, osoby nebo města,
číslo faktury nebo objednávky, e-mail, telefon, IČO. Platí to pro appku,
pro galerii, pro vzorník součástek, pro přístupnostní popisky
(`aria-label`, `alt`, `title`) i pro příklady v komentářích.

## Čím se nahrazují

1. **Prázdný stav obrazovky.** První volba, a zároveň poctivější
   návrhová pravda: prázdná obrazovka je to, co člověk uvidí první den.
2. **Zjevně strukturální obsah**, tedy slovo, které pojmenovává pole,
   nebo nula. Jen tehdy, když se bez vyplněného řádku nedá posoudit
   rozvržení.
3. Nikdy nová vymyšlená náhrada.

## Kde zkušební data smí být

Výhradně ve funkci `vyrobData()` v `preview/projdi.js`. Vyrábějí se za
běhu, zapisují se do úložiště prohlížeče, které brána po doběhnutí
zahodí, a do žádného sestavení se nedostanou.

## Jak se hledají

Zákaz vynucuje `python3 preview/build.py`: hlídá TVAR záznamu, ne seznam
jmen, a na nálezu tvrdě padá. Kde nález leží, řekne

```
python3 preview/fikce.py preview/screens/09-kasa.html
```

Vzory si čte z build.py, takže existuje jedna definice, ne dvě. Do
3. září tam byl seznam pěti jmen a obešlo ho každé nové vymyšlené jméno:
v appce leželo 30 vymyšlených záznamů a v galerii 110, a sestavení
u toho hlásilo, že žádná nejsou.
