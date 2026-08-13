# Backlog: co zbývá udělat

Zadání od Davida z 12. srpna, rozepsané na kusy, které se dají vzít
jeden po druhém. **Tenhle soubor je vstup pro dvanáctihodinovou smyčku**
(Routine `trig_01NSkGZbKmiPZn5aaSS9f6GU`, běží v 7:00 a v 19:00, Opus 5).

Priorita číslo jedna je Lovec, dokud nebude hotový. Teprve pak se bere
odsud, shora dolů.

## Pravidla, která platí u všeho

Žádné pomlčky, ani em dash ani en dash, nikde. Prázdná appka je hlavní
stav. Povinné brány: `build.py`, `check.js` (nula problémových),
`projdi.js` (nula k opravě, nula chyb, prázdná appka nula potíží),
`lovec/nasucho.js`, `tym/nasucho.js`. Vše rovnou na `main`.

## 1. Přejmenovat Etalon na QuantX. Hotovo na displeji, zbytek dole

Jméno vybral David. Platí pro displej, dokumentaci i jméno v načítací
obrazovce.

**Stav:** přejmenováno je sestavení (`preview/build.py`, konstanta `JMENO`),
načítací obrazovka, `<title>`, jméno na ploše telefonu, manifest PWA, první
spuštění, řádek zálohy na obrazovce Data, `preview/data.js`, docs a README.
Identifikátory zůstaly schválně, viz `11-pojmenovani.md`.

**Zbývá**, protože to leží v souborech, na které tahle práce nesměla sáhnout:

Řádky se hýbou, jak na těch souborech pracuje někdo jiný, tak se hledá podle
kódu, ne podle čísla. Čísla platí k 13. srpnu.

| Soubor | Co hledat | Co je vidět | Čím nahradit |
| --- | --- | --- | --- |
| `preview/app.js` (r. 588) | `document.title = 'Etalon, '` | Přepíše titulek při každém přepnutí obrazovky. Změřeno v prohlížeči: `<title>` ze sestavení říká QuantX, ale hned po náběhu je v záložce "Etalon, První spuštění" a po přepnutí "Etalon, Panel". Titulek ze sestavení tedy nevydrží ani do prvního vykreslení. | `window.Etalon.jmeno` |
| `preview/moduly/50-system.js` (r. 971) | `'etalon-' + D.den(` | Jméno stahované zálohy. Změřeno: soubor se stáhne jako `etalon-2026-08-13.json` a hláška na obrazovce zní "Uloženo do etalon-2026-08-13.json". Jeden řádek, dvě viditelná místa. | `window.Etalon.jmeno` malými písmeny |
| `preview/moduly/50-system.js` (r. 1011 a 1018) | `není z Etalonu` | Hláška po načtení cizího souboru. | "Tenhle soubor není z QuantX" |

Funkce `jeEtalon()` ve stejném souboru se nepřejmenovává, je to identifikátor
a vidět není. Stejně tak hlavičkové komentáře "Etalon, peníze" a podobné:
můžou se srovnat, až se ty soubory beztak upravují, ale nikomu nevadí.

`window.Etalon.jmeno` nastavuje `build.py` v hlavičce skriptů, tedy dřív, než
se `data.js` a moduly vůbec načtou. Je to jediné místo, odkud se má jméno pro
člověka brát, aby se příště neměnilo na sedmi místech.

**Past, na kterou se nesmí zapomenout:** klíč úložiště je `etalon-data`
(`var KLIC` v `preview/data.js`). Kdo ho přejmenuje bez migrace, osiří
všechna data, která lidem v prohlížeči leží, a pozná se to až u nich.
Buď klíč nechat a přejmenovat jen displej (stejná zásada jako
v `11-pojmenovani.md`: mění se, co je vidět, ne identifikátory), nebo
napsat migraci, která starý klíč přečte a přepíše. První je bezpečnější.

Přejmenovat je potřeba i `window.Etalon`, což je globální jmenná oblast
napříč všemi soubory. Buď to udělat celé naráz a změřit, nebo nechat
vnitřní jméno a měnit jen viditelné texty.

## 2. Nastavení má moc obrazovek

David: "aby appka nemela v settings 30 obrazovek, je to uplne zbytecne
moc". Settings dnes nesou devět hodnot, tři šuplíky a seznam všech
modulů, a jsou jediná obrazovka s přiznanou výjimkou na rolování.

Úkol: zkrátit je na to, co se opravdu nastavuje. Vodítko: co se nastaví
jednou za rok, patří do šuplíku, co se nenastaví nikdy, patří pryč.
Hodnoty, na kterých stojí runway (zůstatek, odběr, daňový režim), musí
zůstat na desce, ne v šuplíku, viz pravidlo 4 v `50-system.js`.

## 3. PC verze: celá obrazovka a pryč s medailonem

David: appka má být na PC vidět přes celou obrazovku a **medailon
uprostřed tam nemá být, je zbytečný**.

Dnes je nad 900 body přístroj na desce s maximální šířkou 620 bodů
a lištou svisle po straně, medailon v ní zůstal. Na myši je ale medailon
zbytečný: nabídka i úkony se dají dát do svislé lišty rovnou, protože na
desce je místo.

Pozor: medailon je jediná cesta na `nabidka` a na `ukony`. Než zmizí,
musí obojí vést odjinud, jinak se dvě obrazovky stanou nedosažitelnými.
Změřit tabulátorem, ne odhadnout.

## 4. Zvláštní sekce na GitHub

Vlastní obrazovka, ne jen pruh pod rozdělovníkem. Má ukázat, co sběr
posbírá: kolik commitů, PR, revizí a issues kdo má, kolik toho přidal
a ubral, jak to jde v čase po týdnech a na kterých repozitářích.

## 5. Přihlášení do GitHubu z appky a import všech repozitářů

David chce tlačítko, kde se každý přihlásí, a aby se natáhla data ze
všech repozitářů.

**Tohle je architektonická změna a musí se rozhodnout vědomě.** Dnes
platí, že appka nikdy nic neodesílá a nedrží žádný token. Přihlášení
znamená opak: token na zařízení a dotazy na GitHub API přímo z prohlížeče.

Cesty, které existují bez serveru:
1. **Osobní token vložený do Settings.** Funguje hned, GitHub API pouští
   dotazy z prohlížeče. Token leží v úložišti zařízení, takže se musí
   napsat, co to znamená, a musí jít jedním ťuknutím smazat.
2. **Zůstat u sběru v Actions** a přihlášení vůbec nedělat. Uvidí se jen
   repozitáře, na které dosáhne token v Actions.
GitHub OAuth device flow se z čistého prohlížeče nedá dokončit, jeho
tokenový koncový bod nepouští dotazy z jiného původu.

Doporučení: udělat 1, ale s tokenem jen pro čtení, s viditelným seznamem
toho, co se stahuje, a s tlačítkem Odhlásit, které token opravdu smaže.

## 6. Reporty do PDF

Dnes je výstup text do schránky. PDF se v prohlížeči bez knihovny dá
udělat jedině přes tisk do PDF, tedy vlastním stylem pro `@media print`
a `window.print()`. To je poctivé řešení: žádná knihovna, funguje offline
a vypadá to jako dokument, ne jako snímek obrazovky.

Text do schránky musí zůstat. PDF je pro klienta, text je pro rychlou
zprávu.

## 7. Design a pohyb: víc než text

David: "aby to nebyl vsude jen text" a chce appku, která působí prémiově
a profesionálně a je snadná na ovládání.

Konkrétně, ať to není mlha:
- čísla, která nesou vývoj, mají mít průběh, ne jen hodnotu (týdenní
  sloupce u reportů, commity v čase, runway v čase)
- prázdné stavy mají mít kresbu, ne jen dvě věty
- rozdělovník a report snesou víc přístroje a míň tabulky
- animace i na obrazovky, které je dostaly naposled

Pořád platí doktrína z `03-design.md`: hmota, dojezdy, nic přes 0,45 s,
nejvýš jeden vystouplý předmět, rozpočet vystouplých ploch do 18 procent
a snížený pohyb končí ve stejném stavu.

## 8. Hluk v historii od sběru

`tym.yml` běží po každém push do `main`, takže po každé změně přibude
commit "Tým: činnost". Za jeden den jich bylo 13. Návrh: nechat jen
hodinový rozvrh a spouštění po push zrušit, protože otázka, na čem se
dělá, se za hodinu nezmění. Čeká na Davidovo slovo.

## 9. Fiktivní data v galerii

David zadal smazat všechna fiktivní data. V appce žádná nejsou od
commitu `a1eb281`, zbývají jen v galerii `/nahled/` a ve zkouškách, kde
drží měření rozpočtů 29 obrazovek a 18 úkonů průchodu. Smazat je znamená
přijít o ně. Čeká na Davidovo rozhodnutí, ptát se až nad hotovou appkou.

## 10. Stropy ve čtenáři tym.json přestaly sedět se schématem

Sběr nově vrací víc druhů čísel a každé má ve schématu vlastní strop,
ale `preview/app.js` je pouští jedním společným `TYM_CISLO` (99999).
Dvě chyby naráz: `pridano` smí být až 9999999, takže ho společný strop
usekne, a `dnu` smí být nejvýš 182, takže ho naopak pustí příliš vysoko.
Stropy patří po polích. Celá tabulka je v `tym/README.md`.

Projeví se to, teprve až Report ta nová čísla začne kreslit, takže to
patří k té práci, ne před ni.

## 11. Report má ukázat, co sběr nově umí

Nový tvar `tym.json` je popsaný klíč po klíči v `tym/README.md`. Report
z něj dnes čte jen commity a otevřené pull requesty. Nově je k dispozici
objem (přidané a ubrané řádky, soubory, aktivní dny), rozpad po týdnech,
rozpad po repozitářích, sloučené a zavřené pull requesty, revize
a zavřené issues.

Čtyři věci, které Report nesmí splést, jsou vypsané v `tym/README.md`.
Nejdůležitější: řádky u člověka jsou jen z výchozí větve, kdežto řádky
u pull requestu jsou i z větve. Stejné jméno, dva rozsahy. A nula má tři
významy: nedělo se nic, statistika se teprve počítá, nebo se na
repozitář nedosáhlo. Tvářit se, že jsou to tytéž nuly, je lež o cizí práci.
