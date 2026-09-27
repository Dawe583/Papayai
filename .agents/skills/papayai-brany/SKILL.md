---
name: papayai-brany
description: Povinné brány repozitáře Papayai a co která tvrdí. Použij před dokončením jakékoli změny v appce, v Lovci, v Týmu nebo v obalu pro macOS, a vždycky, když se má posoudit, jestli je práce hotová. Jmenuje jedenáct bran z docs/16-backlog.md plus preview/pretek.js a seo/nasucho.js, říká, že rohatky MEZERY_ZNOVU, KOMPOZICE_ZNOVU a PRETEK_ZNOVU se přepisují jen na konci vlny, a jak se čtou nálezy pretek.js podle tříd A az F.
---

# Brány Papayai

Všechny do nuly. Spouštějí se do souboru a kód se čte z `echo $?`
(proč, viz `papayai-stavba`).

| Brána | Co tvrdí |
| --- | --- |
| `python3 preview/build.py` | appka a galerie se složí, žádné vymyšlené jméno klienta neprojde |
| `node preview/check.js` | nula problémových obrazovek, nula textu pod kontrastní laťkou |
| `node preview/projdi.js` | nula k opravě, nula chyb v konzoli, prázdná appka bez potíží |
| `node preview/stul.js` | nula vodorovných přetečení a nula rozdílů povrchu telefon proti stolu |
| `node preview/shoda.js` | shoda kresby na 402 a na 1440; tvrdou laťku zapne `--prisne` |
| `node hunter/nasucho.js` | Lovec nasucho, celý řetěz proti falešné binárce |
| `node tym/nasucho.js` | Tým nasucho |
| `python3 ios/Papayai/nasucho.py` | obal pro macOS je celý a nic v projektu neodkazuje do prázdna |
| `node preview/mezery.js` | svislé díry, vodorovné využití a přetečení proti zapsanému snímku |
| `node preview/kompozice.js` | deset pravidel kompozice z docs/29-appstore.md, oddíl 7.2, proti rohatce |
| `python3 ios/Papayai/store.py` | blokátory odeslání do App Store: ikona bez alfy, platformy, PrivacyInfo.xcprivacy, verze z proměnných, odkaz na zásady soukromí, nula tajemství |

Nad rámec těch jedenácti:

| Brána | Co tvrdí |
| --- | --- |
| `node preview/pretek.js` | nic nepřetéká: šest tříd nálezu na třech šířkách, ve dvou stavech a ve čtyřech kombinacích kůže a vzhledu |
| `node seo/nasucho.js` | SEO řetěz nasucho, bez modelu a bez sítě (vznikl ve vlně 18) |

## Rohatky se nepřepisují uprostřed práce

`MEZERY_ZNOVU=1`, `KOMPOZICE_ZNOVU=1` a `PRETEK_ZNOVU=1` přeměří zapsaný
snímek nebo rohatku. Kdo je pustí uprostřed vlny, zapíše vlastní rozbití
jako novou normu a brána od té chvíle mlčí. Pouští je jeden agent na
konci vlny, když jsou nálezy vysvětlené.

## Jak se čtou nálezy pretek.js

Šest tříd (`preview/pretek.js`, hlavička souboru):

- **A** částečně oříznuto: text ukázaný z 0 az 98 procent, bez výpustky
  a bez line-clamp. Reel počítadla `.odo .d .col` je strukturální
  výjimka podle selektoru.
- **B** vytekl z desky: inkoust přes border box nejbližší desky o víc
  než 1 bod.
- **C** v oblouku rohu: inkoust uvnitř čtvrtkruhu rohu, tolerance
  2 body.
- **D** mimo okno vodorovně, bez roleru nad sebou.
- **E** kontejner širší než okno nebo než nadřazená deska.
- **F** nesoustředný pár: rodič se stínem, dítě s jiným rádiusem než
  vnější mínus odsazení, odchylka nad 2 body.

Nález se čte s jménem pohledu, šířkou, kůží a stavem; stavy (výchozí
a rozbaleno) se hlásí zvlášť, takže se nesmí sčítat. Počet unikátních
klíčů drží `preview/pretek-rohatka.json` a brána padá při růstu i při
klíči, který v rohatce není.
