# Které obrazovky chybí a je nová obrazovka vůbec odůvodněná

Čteno 26. září 2026, read-only. Nic nebylo měřeno buildem; `python3 preview/build.py` nebyl spuštěn.

## 1. Tři seznamy a jejich rozdíly

Souborů v `preview/screens/` je **43** (další položka adresáře je `tests/`):

```bash
ls -1 preview/screens/*.html | wc -l
```

`OBRAZOVKY` má **41** dvojic, `SEKCE` **42** položek ve 12 sekcích, `PLACHTY` **2**:

```bash
python3 -c "import re,ast;src=open('preview/build.py').read()
ob=src[src.index('OBRAZOVKY = ['):src.index('SEKCE = [')]
print('OBRAZOVKY',len(re.findall(r'\(\"[0-9]{2}-[a-z0-9-]+\",\s*\"[a-z0-9-]+\"',ob)))
sec=src[src.index('SEKCE = ['):];sec=sec[:sec.index('\n]\n')+3]
d=ast.literal_eval(sec[sec.index('['):]);print('SEKCE',len(d),'polozek',sum(len(s[2]) for s in d))
pl=src[src.index('PLACHTY = ['):];print('PLACHTY',len(re.findall(r'\(\"[0-9]{2}-[a-z0-9-]+\",',pl[:pl.index(']')])))"
```

Rozdíly v obou směrech, všechny tři:

```bash
ls -1 preview/screens/*.html | sed 's#.*/##; s#\.html##' | sort > /tmp/files.txt
sort /tmp/sekce.txt > /tmp/se.txt; sort /tmp/ob.txt > /tmp/ob2.txt
comm -23 /tmp/ob2.txt /tmp/se.txt   # OBRAZOVKY - SEKCE
comm -13 /tmp/ob2.txt /tmp/se.txt   # SEKCE - OBRAZOVKY
comm -23 /tmp/files.txt /tmp/ob2.txt  # soubory - OBRAZOVKY
```

| Rozdíl | Výsledek | Vysvětlení |
| --- | --- | --- |
| `OBRAZOVKY` − `SEKCE` | `50-seo` | záměr, zapsaný v `preview/build.py:245-255`: SEO studio se do rámu nevejde, výjimka se nepřidává |
| `SEKCE` − `OBRAZOVKY` | `14-kasa-rok`, `28-scenarios` | přesně `PLACHTY` z `preview/build.py:386-389`; galerie záměrně ukazuje i vysouvací plochy |
| soubory − `OBRAZOVKY` | `14-kasa-rok`, `28-scenarios` | totéž. **Žádný soubor bez záznamu, žádný záznam bez souboru.** |

`OBRAZOVKY` − soubory je prázdné, `SEKCE` − soubory je prázdné. Tři seznamy jsou konzistentní; 41 + 2 = 43. **Žádná obrazovka nechybí.**

## 2. Geometrie a dosažitelnost

`SNIMEK` i `ROHATKA` mají shodnou sadu **41** klíčů; chybí přesně `kasa-rok` a `scenarios`, tedy obě `PLACHTY`:

```bash
python3 -c "import re
def k(f,l):
 s=open(f).read().split('\n');g='\n'.join(s[l-1:l+400]);return re.findall(r'^  \"([a-z0-9-]+)\":',g[:g.index('\n};')],re.M)
sn,ro=k('preview/mezery.js',307),k('preview/kompozice.js',447)
print('SNIMEK',len(sn),'ROHATKA',len(ro),'rozdil',set(sn)^set(ro))"
```

`MODULY` v `preview/data.js:2154` má **19** položek, takže **22** z 41 obrazovek nemá dlaždici v hlavní nabídce. To ale není nedosažitelnost: `build.py:1366-1372` generuje pohled `rejstrik` (Index) s `data-go` na **každou** položku `OBRAZOVKY`, a na Index vede tlačítko v `preview/screens/13-nastaveni.html:1188`. Všech 41 je tedy dosažitelných.

```bash
sed -n '1366,1373p' preview/build.py; grep -o 'data-go="[a-z0-9-]*"' preview/screens/13-nastaveni.html | sort -u | tr '\n' ' '
```

Tři obrazovky mají cestu **jen** přes Index, nikoli z nabídky, z karty ani z `data-go` ve fragmentu: `soukromi`, `ridic`, `knihovna`.

```bash
for v in soukromi ridic knihovna; do echo "[$v]"; grep -rn "jdi('$v'\|data-go=\"$v\"" preview/screens/*.html preview/moduly/*.js preview/app.js | head -2; done
```

Poznámka k `02-nabidka.html`: komentář v `build.py:220-227` slibuje řádek pod mřížkou, který vede na Zásady soukromí. V `02-nabidka.html` žádný takový řádek není; mřížka končí tlačítkem Settings a `data-go="soukromi"` se ve fragmentu nevyskytuje. To je nesoulad komentáře s kódem, ne chybějící obrazovka.

`data-go="faktura"` a `data-go="rejstrik"` míří na jména, která nejsou v `OBRAZOVKY` ani `PLACHTY`. `rejstrik` je platný (generovaný v `build.py:1372`), `faktura` je vysouvací plocha hostovaná v `05-zakazka.html:561` přes `<template data-plocha="faktura">` a jde o `window.Etalon.plochy`, ne o obrazovku. Ani jedno není chybějící soubor.

## 3. Backlog: co vyžaduje obrazovku, která neexistuje

`docs/16-backlog.md` štítky B1/B2/B3 **neobsahuje** (`grep -c "B1\|B2\|B3" docs/16-backlog.md` → `0`). ID z §10.5 žijí v `tasks/todo.md`. Citace:

**`LI-08`** (`tasks/todo.md:1458`): „**Lov běží pro jeden účet ze tří. Je to tichý limit:** rozdělení leadů mezi účty funguje jen tehdy, když mají zbylé účty správně nastavené segmenty, jinak nedostanou nic, a UI na to neupozorní, protože stav vypadá jako „běží“."

**`DAT-04`** (`tasks/todo.md:274`): „Inventarizovat nabídka->zakázka, Inbox->objekt, lead->CRM a související faktury. Použít transakční/idempotentní příkaz místo několika optimistických zápisů."

**`UI-06`** (`tasks/todo.md:852`): „Plochy 09/10/11: rychlý text nebo povolený mikrofon, jednotné zpracování inboxu a keyboard/IME search."

Jediná položka backlogu, která mluví o obrazovkách jako celku, je `docs/16-backlog.md:742`: „**4. Sloučení obrazovek na 11. OTEVŘENÉ, a mezitím jich přibylo.**" — ta žádá ubrání, ne přidání.

**Žádná položka backlogu nevyžaduje obrazovku, která by neexistovala.** `tasks/todo.md` neodkazuje ani na jeden neexistující `preview/screens/*.html`:

```bash
python3 -c "import re,os;s=open('tasks/todo.md').read()
f=set(re.findall(r'preview/screens/([0-9]{2}-[a-z0-9-]+)\.html',s))
h=set(x[:-5] for x in os.listdir('preview/screens') if x.endswith('.html'))
print(sorted(f-h))"
```

Posouzení jednotlivých kandidátů:

- **LI-08 (Lov pro jeden účet): nová obrazovka NE.** Je to změna databázové smlouvy (`li_hunt_state` z jednoho řádku na řádek na účet, `todo.md:1451-1456`). UI dnes `hunt_account` už čte a zapisuje na `42-automation.html:760` a v `96b-automation-management.js:318`. Nevyžaduje novou obrazovku, jen přiznatelné varování na existující obrazovce.
- **DAT-04 (lead → zakázka atomicky): nová obrazovka NE, ale chybí akce.** Vzor existuje (`preview/data.js:5119`, `preview/moduly/40-obchod.js:4427`) a deduplikace má být v RPC. Zásadní zjištění: `preview/screens/38-automation-leads.html` **neumí otevřít ani vytvořit zakázku** — `grep -c zakazk` na souboru i na `96-lautomation.js` vrací `0`. Chybí tedy cesta z leadu do zakázky, ne obrazovka. Buď akce na `38-automation-leads`, nebo předvyplnění existující `06-nova-zakazka`.
- **UI-06 (Capture včetně hlasu): nová obrazovka NE.** `10-zapis.html` už obsahuje 2 zmínky mikrofonu/MediaRecorder, `30-zapis.js` jich má 10. Způsob, kterým hlas dorazí, je volitelné rozšíření existující obrazovky.

```bash
grep -c "mikrofon\|MediaRecorder" preview/screens/10-zapis.html preview/moduly/30-zapis.js
```

## 4. Cena nové obrazovky v pojmech §10.6

Pokud by přesto byla přidána, dotkla by se minimálně: soubor v `preview/screens/`, řádek v `OBRAZOVKY` (`build.py:171`), případně řádek v `SEKCE` (`:256`), při potřebě dlaždice v `MODULY` (`data.js:2154`) **plus** `MENU_SKUPINY` v `preview/moduly/50-system.js:396-400` (ta menu seskupuje natvrdo a `MODULY` sama nestačí), záznam v `SNIMEK` (`mezery.js:307`) a v `ROHATKA` (`kompozice.js:447`), případně výjimka v `VYJIMKY` (`check.js`, dnes 48 klíčů) jménem obrazovky.

Chybějící geometrický záznam **nespadne**. `mezery.js:1126` a `kompozice.js:1799` dělají `if (!s) { if (zname.length) novych++; return; }`, tedy obrazovka se přeskočí, spočítá do `novych` a brána zůstane zelená s poznámkou v souhrnu. Záznamy navíc nelze přebaselineovat v běhu bran, `prime/brany.js:195` maže `MEZERY_ZNOVU`, `KOMPOZICE_ZNOVU` a `PRETEK_ZNOVU` z prostředí. Cena tedy není „přidat soubor", ale „přidat soubor a ručně opsat dva geometrické záznamy, které žádná bráha nepřegeneruje".

```bash
sed -n '1126p' preview/mezery.js; sed -n '1799p' preview/kompozice.js; sed -n '195,198p' prime/brany.js
```

## 5. Doporučení

1. **Žádnou novou obrazovku nepřidávat.** 43 souborů = 41 `OBRAZOVKY` + 2 `PLACHTY`, 41 záznamů v obou geometriích, 41/41 dosažitelných přes Index. Backlog žádnou nevyžaduje. Rozdíl `50-seo` je zapsaný záměr, ne mezera. **Rozhodnutí uživatele: potvrdit, že §10.4 položka 5 zůstává prázdná, a přepsat ji z „Nové obrazovky" na „Oprava neshody komentáře v `build.py:220-227` s `02-nabidka.html`".**
2. **Lead → zakázka je hotový, jen špatně umístěný.** `DAT-04` je v repu implementovaný (RPC `li_lead_to_job`, `96-lautomation.js:2749`), ale tlačítko „Make it a job" visí v postranním boku My leads, ne v hlavní frontě. Viz §6.4. **Rozhodnutí uživatele: potvrdit přesun tlačítka do `radekLeada` na `96-lautomation.js:720`, a ne nové pracoviště.**
3. **Nechat `mezery`/`kompozice` přeskakovat.** Přepnutí na pád by dnes dalo falešný červený výsledek pro `PLACHTY` a rohatky se v běhu bran mažou. **Rozhodnutí uživatele: potvrdit, že tichá mezera zůstává tichou mezerou**, nebo výslovně nařídit výjimku na `PLACHTY` a teprve pak pád.

## 6. Dočerpání 26. září: sliby v komentářích proti kódu

### 6.1 Zásady soukromí: komentář slibuje řádek, který v kódu není

Slib z `preview/build.py:220-227` doslova: **„Cesta do ní je proto řádek pod mřížkou v 02-nabidka.html, tedy táž cesta, jakou mají Data a Připojení ze Settings."**

Řádek tam není. `grep -rc "soukromi"` vrací nenulové jen pro `43-soukromi.html` (19, CSS třídy a text) a pro `preview/moduly/50-system.js` (2, obě v komentáři). Žádné `data-go="soukromi"`, žádné `jdi('soukromi')`, žádný `kam:`. Dosažitelný je přesto dvěma neviditelnými cestami: hash `#soukromi` (`preview/app.js:3397`, `:3519`) a generovaný Index (`preview/build.py:1366-1373`, na něj odkazuje `13-nastaveni.html:1188`).

```bash
grep -rc "soukromi" preview/screens/*.html preview/moduly/*.js preview/app.js | grep -v ":0$"
grep -rn "data-go=\"soukromi\"\|jdi('soukromi')" preview/screens/*.html preview/moduly/*.js preview/app.js
grep -n "odkaz na zásady uvnitř appky\|v appce je odkaz na zásady" docs/29-appstore.md
```

Řádek pod mřížkou měl být v `preview/screens/02-nabidka.html` na **řádku 49**, vedle `<aside class="deska-bok">` s `Quick actions`. **Je to skutečná díra, ne zastaralý komentář:** `docs/29-appstore.md:87` (B2) vyžaduje „odkaz na zásady uvnitř appky" a `:237` to opakuje jako podmínku. Z UI se k zásadám dnes nedostaneme.

### 6.2 Ostatní sliby v `build.py`

| Slib | Místo | Co kód ukazuje | Verdikt |
| --- | --- | --- | --- |
| „prázdný skeleton" registrace | `:189`, `:202` | `grep -c skeleton preview/build.py` = **2**, obě tyto komentáře, žádný kód | Zastaralý komentář, záznamy existují |
| „Dva moduly nad cizí pipeline" (LAutomation) | `:195` | Komentář úvodí přesně dva záznamy, `:199` a `:200` (Leads, Sends). `grep -c '"4[0-2]-automation' preview/build.py` = **6**, ale to jsou 3 záznamy v `OBRAZOVKY` + 3 v `SEKCE`, ne pět obrazovek. | Sedí, počítat je nesmíme po grupech. |
| „Board a Report jsou moduly a stojí v nabídce" | `:210` | `grep -c "kam: 'board'" preview/data.js` = **0**, `'report'` = **1**; Board jen `OBRAZOVKY:212` a `SEKCE:331` | **Neshoda**; Board jen přes Index, jediné `data-go="board"` je `33-pripojeni.html:495` |
| „Actions ne, tažením medailonu" | `:211` | `data-go="ukony"` v `app.js:322` (`PATA`) i `02-nabidka.html:49` | Zastaralý komentář |
| „50-seo … (řádek 192)" | `:246` | `sed -n '192p' preview/build.py` → `("50-seo", "seo", "SEO"),` | Sedí |
| „Podklad k faktuře stojí v 05-zakazka.html" | `:385` | `grep -n 'template data-plocha="faktura"'` → `05-zakazka.html:561` | Sedí |

```bash
grep -c "kam: 'board'" preview/data.js; grep -c "kam: 'report'" preview/data.js
grep -c "skeleton" preview/build.py; grep -c '"4[0-2]-automation' preview/build.py
```

### 6.3 Index jako jediná cesta: záměr, kde je zapsaný

`soukromi`: záměr výslovný, `build.py:222-225` — „Obrazovka schválně NENÍ v Etalon.data.MODULY: rozcestník vede na místa, kam se chodí pracovat." `knihovna`: záměr zapsaný jinak, `build.py:363-366` — „**Not an app screen**: a place where a component is seen before anyone uses it." `ridic`: záměr **zapsaný není**, chybí v `MODULY` bez vysvětlení, ačkoli sousední `cashflow`, `provoz`, `dokumenty` a `klient-plus` jsou mimo `MODULY` také a mají cestu z datových řádků (`data.js:2917`, `:2939`).

```bash
grep -c "kam: 'ridic'" preview/data.js
grep -n "kam: 'cashflow'\|kam: 'dokumenty'" preview/data.js
```

Index je záchrana, i když se nikde neřekne: `build.py:1366-1369` generuje `data-go` pro každou položku `OBRAZOVKY`. Verdikt: `soukromi` a `knihovna` záměr mají — u `soukromi` ovšem nešlo o to být v `MODULY`, ale být dosažitelné, a to nesplněno. `ridic` je nezdokumentovaný případ.

### 6.4 Lead → zakázka: akce už existuje, §3 tohoto dokumentu bylo chybné

V oddílu 3 jsem napsal, že z leadu nejde do zakázky vůbec. **Je to chyba, kterou opravuji.** `grep -c zakazk` na `38-automation-leads.html` vrací 0 jen proto, že akce se v textu nejmenuje „zakázka"; je vykreslovaná modulem do slotu `data-p="mujSeznam"`, který ta obrazovka má na `:251`.

Řetězec je kompletní dnes: `96-lautomation.js:826` volá `kresliMujSeznam`, `:2817` mapuje `radekMistniho`, `:2749` vkládá `cipAkce('mujZakazka', x.id, 'Make it a job', false)`, `:3200` ji obsluhuje přes `udelejZakazku` (`:3093`) a `leadToJob` (`:3058`) volá RPC `/rest/v1/rpc/li_lead_to_job`. Obsluha je sdílená, `O['automation-leads'].sestav` ji volá na `:893`.

```bash
grep -n 'data-p="mujSeznam"' preview/screens/38-automation-leads.html
grep -n "kresliMujSeznam(el);\|function radekMistniho\|cipAkce('mujZakazka'\|akce === 'mujZakazka'" preview/moduly/96-lautomation.js
sed -n '691,693p;709,713p' preview/moduly/96-lautomation.js
```

Co tedy na `38-automation-leads.html` je: filtrování (`filtr`, tři chipy, `:211`-`:213`), odkaz na cizí appku (`app`, `:261`), převzetí fronty (`prevezmi`, `:267`) a bok **My leads** (`:251`). Nejde tedy o chybějící akci, ale o **akci schovanou v postranním boku místo v hlavní frontě**: hlavní seznam (`data-p="seznam"`, `:221`) kreslí `radekLeada` (`:691`), který je obalem `<a>` nebo `<div>` (`:709-713`), `x.id` v sobě nenese a žádné tlačítko nemá.

Radarový vzor z `40-obchod.js:4427` a `data.js:5119` sem nepatří: `prevedLeada` mění stav leadu v našem CRM, zatímco tady jde o cizí `li_leads` a o RPC, které zakázku založí. Vzor leží v tom samém souboru na `:2749`.

Odpověď na otázku, zda stačí jeden řádek: **ne, ale ne kvůli chybějící logice — kvůli tomu, kam tlačítko patří.** Patří do `radekLeada` na `preview/moduly/96-lautomation.js:720`, do `<span class="akce">` před `zavrit`, stejně jako na `:2749`; `x.id` je tam k dispozici. Je to jeden řádek v jednom souboru, bez změny `38-automation-leads.html` a bez změny `build.py`. Komplikace k rozhodnutí, ne k odhadnutí: u řádku s adresou je obalem `<a>`, a tlačítko uvnitř odkazu je v rozporu s tím, že ten řádek je odkaz.

Mezitím je jediná skutečná díra §10.5 ta z §6.1: chybějící řádek na Zásady soukromí. `DAT-04` jako takový je v repu hotový, jen špatně umístěný.

## 7. Doplněný řádek na Zásady soukromí + dvě neshody, které nechávám jiným

### 7.1 Co bylo slíbeno a co bylo doplněno

Slib z `preview/build.py:226-227` doslova: **„Cesta do ní je proto řádek pod mřížkou v 02-nabidka.html, tedy táž cesta, jakou mají Data a Připojení ze Settings."**

Doplněno v `preview/screens/02-nabidka.html:57` — třetí tlačítko v `.pr-quicklinks`, stejná třída `q-btn` a stejný mechanismus `data-go` jako sousední `Search` a `Actions`. Cíl `soukromi` je jméno pohledu z `OBRAZOVKY` (`build.py:228`) a stejný cíl vystavuje Index (`build.py:1366-1369`). Obsluhuje ho globální delegace `preview/app.js:2003-2007`. Mřížka se nezměnila: 20 tlačítek `.mod`, 3 skupiny, beze změny.

```bash
grep -o 'class="q-btn" data-go="[a-z-]*">[A-Za-z ]*' preview/screens/02-nabidka.html
grep -c 'class="mod"[^>]*data-go=' preview/screens/02-nabidka.html   # 20, nezměněno
grep -n '"43-soukromi", "soukromi"' preview/build.py                # :228
```

### 7.2 Board v `build.py:210` — slib, který kód nesplňuje

Komentář `preview/build.py:209-211` tvrdí: **„Board a Report jsou moduly a stojí v nabídce, Actions ne: ty se otevírají tažením medailonu nahoru, protože rozcestník vede na místa, ne na úkony."**

`grep -c "kam: 'board'" preview/data.js` = **0**, `kam: 'report'` = **1**. Board je v `OBRAZOVKY` (`:212`) a v `SEKCE` (`:331`), ale v `MODULY` není, takže `znackaModulu` ho nikdy nekreslí. V `MENU_SKUPINY` (`preview/moduly/50-system.js:394-398`) také není. Jediné `data-go="board"` v repu je `preview/screens/33-pripojeni.html:495`.

```bash
grep -c "kam: 'board'" preview/data.js; grep -c "kam: 'report'" preview/data.js
grep -rn "data-go=\"board\"" preview/screens/*.html
```

**Je to skutečná neshoda kódu a komentáře, ne jen zastaralý text:** Board je funkčně dosažitelný (z Připojení a přes Index), ale nesplňuje to, co komentář slibuje, a v `MENU_SKUPINY` chybí, takže přidat ho do `MODULY` bez zásahu do `MENU_SKUPINY` by ho v menu neukázalo — stejná past jako u čtyř automation obrazovek, které v `MODULY` jsou a v `MENU_SKUPINY` ne. **Nerozhoduji, neopravuji:** zda má být Board v nabídce, je věc uživatele, a `build.py` má jiný vlastník.

### 7.3 `ridic` — chybí záměr

`grep -c "kam: 'ridic'" preview/data.js` = **0**. Obrazovka je v `OBRAZOVKY` (`:238`) a `SEKCE` (`:353`) a má geometrii v obou snímcích, ale není v `MODULY` ani v `MENU_SKUPINY`, takže je v menu jen přes Index (`build.py:1366-1369`, odkaz `13-nastaveni.html:1188`).

Sousední business obrazovky jsou mimo `MODULY` také, ale každá má cestu z datových řádků: `preview/data.js:2917` `kam: 'cashflow'` a `:2939` `kam: 'dokumenty'`. `ridic` nemá žádnou. Na rozdíl od `soukromi` (`build.py:222-225`, výslovně „schválně NENÍ v Etalon.data.MODULY") a `knihovna` (`build.py:363-366`, výslovně „Not an app screen") **nemá o svém vypnutí z menu žádný zapsaný důvod.**

```bash
grep -c "kam: 'ridic'" preview/data.js
grep -n "kam: 'cashflow'\|kam: 'dokumenty'" preview/data.js
```

**Je to chybějící záměr, ne zastaralý komentář:** kód není v rozporu s ničím, jen nikdo nevysvětlil, proč. Doplnit řádek do `build.py` patří jinému vlastníkovi a je to text, který musí napsat člověk.
