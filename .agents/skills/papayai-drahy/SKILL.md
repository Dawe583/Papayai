---
name: papayai-drahy
description: Jak se v repozitáři Papayai dělí práce mezi souběžné dráhy. Použij, když pracuje víc agentů naráz, když je potřeba změna v cizím souboru, když se předává výsledek jiné dráze nebo když se má commitovat a pushovat. Popisuje výhradní vlastnictví souboru, zámek nad sestavením, měření snímkem místo dojmu, předávání přes scratchpad a povinné autorství commitů.
---

# Dráhy a výhradní vlastnictví

## Do jednoho souboru píše jeden agent

Do jednoho souboru smí v jedné vlně psát právě jeden agent. Ne proto, že
by se git nepopral se dvěma změnami, ale proto, že se dva agenti
nepoperou s jedním komentářem: každý ho přepíše svým důvodem a zbude
soubor, který tvrdí dvě věci naráz.

**Agent, který potřebuje změnu v cizím souboru, ji NEUDĚLÁ.** Napíše ji
do hlášení jako žádost a vlastník ji provede.

Sdílené moduly jsou past a musí se říct nahlas: `moduly/70-terminy.js`
kreslí Deadlines i Radar, `moduly/50-system.js` kreslí Settings i Data
a zálohu. Kdo takový modul vlastní, měří po každé změně OBĚ obrazovky,
ne jenom tu svou.

## Zámek nad sestavením

`python3 preview/build.py` přepisuje `/index.html` (2,4 MB) a brány ten
soubor čtou. Dva agenti bez domluvy si přečtou rozepsaný soubor
a dostanou nález, který v kódu není. Sestavení i brána proto jdou pod
zámek, a to jako dvojice:

```
flock /tmp/papayai.lock sh -c 'cd <repo> && python3 preview/build.py && node preview/shoda.js vyhled --prisne'
```

Agent pouští jen tu nejužší bránu, která na jeho otázku odpovídá; celou
sadu pouští jednou ten, kdo integruje.

## Měří se snímkem, ne dojmem

Tvrzení o vzhledu platí, když je pod ním číslo z brány nebo snímek před
a po. "Vypadá to líp" není měření. Každé číslo v hlášení má mít log,
ze kterého pochází.

## Předávání přes scratchpad

Výsledek dráhy jde do souboru ve scratchpadu (seznam změněných souborů,
výstupy bran s čísly, co zůstalo neověřené a proč) a hlavní agent ho
čte. Žádost o změnu v cizím souboru se píše tamtéž, jmenovitě, s číslem
řádku.

## Autorství commitů

Commituje a pushuje hlavní agent. Před prvním commitem v session:

```
git config user.name "Dawe583"
git config user.email <adresa z CLAUDE.md, oddíl Autorství commitů>
```

Adresa se sem neopisuje schválně: byla by to jediná e-mailová adresa
v `.agents/` a hlídač vymyšlených dat (`preview/build.py`, oddíl
HLIDAC VYMYSLENYCH DAT) hlásí každý tvar se zavináčem jako nález,
takže by tenhle skill neprošel bránou `python3 preview/fikce.py`.
Bere se z `CLAUDE.md`, řádek 10. Nikdy se nevymýšlí noreply adresa
GitHubu s jiným jménem: takové adresy patří skutečným uživatelům
a commit by se připsal cizímu člověku.

**Push na main.** Změna 27. září 2026 na výslovné přání vlastníka. Dřívější
zákaz tady odkazoval na větev `version2`, která v repu není a remote
`Dawe583/dsakapp` na ni necílí; pravidlo se nechalo zestarat jako to
`lovec/`. Před každým pushem ale zkontroluj `git status`, jestli v repu nejsou
cizí necommitnuté změny, a ty necommituj.
