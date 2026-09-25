# Tři lidé v jednom přístroji

Zadavatel: appka má být týmová pro tři lidi, Max, David a Oliver. Na otázku,
jestli mají tři lidé na třech noteboocích vidět stejná data, padla odpověď
**profily a majitel úkolu, bez serveru**. Tenhle dokument je závazná
specifikace toho rozhodnutí.

## Co to znamená a co ne

**Znamená to:** appka ví o třech lidech, přepíná se mezi nimi, a každý kus
práce má majitele. Dá se filtrovat, kdo co dělá, a přiřadit práci někomu
jinému.

**Neznamená to:** synchronizaci. Data dál leží v IndexedDB na zařízení,
appka dál nic neodesílá a dál funguje v letadle. Tři lidé na třech
zařízeních uvidí tři různé databáze. Kdo tenhle dokument čte s tím, že
appka je od téhle chvíle sdílená, čte ho špatně.

Proč to tak je: appka nemá server a nemá ho záměrně. Přidat ho znamená
databázi, přihlašování, měsíční náklad a hlavně konec věty "data neopustí
zařízení", což je hlavní vlastnost celé věci. Rozhodnutí odložit server
padlo vědomě a dá se změnit, viz poslední oddíl.

## Datový model

### Lidé

Nová položka v `db.nastaveni`:

```
lide: [
  { id: 'max',    jm: 'Max' },
  { id: 'david',  jm: 'David' },
  { id: 'oliver', jm: 'Oliver' }
]
ja: 'david'
```

`id` je vnitřní a neměnné, `jm` je zobrazované a přejmenovatelné. Stejný
rozdíl jako u modulů v `docs/11-pojmenovani.md`: přejmenovat displej je
bezpečné, přejmenovat identifikátor rozbije odkazy v datech.

Seznam je v `nastaveni`, ne vedle něj, protože je to nastavení přístroje,
ne pracovní data. Tři lidé jsou výchozí stav, ne strop: seznam se dá
doplnit, a nic v kódu nesmí předpokládat, že jsou právě tři.

`ja` drží, kdo přístroj právě používá. Přepnutí profilu je změna téhle
jediné hodnoty, nic se nikam nekopíruje a nic se neskrývá.

### Majitel u záznamů

Nové pole `kdo` u těchto druhů:

| Druh | Co majitel znamená |
| --- | --- |
| `zakazky` | kdo tu zakázku vede |
| `sliby` | kdo to slíbil a komu to spadne |
| `zapisy` | kdo ten zápis pořídil |
| `nabidky` | kdo nabídku poslal |

V seznamu stávaly i `zaznamy`, tedy odpracované hodiny. Pole zaniklo
se škrtem hodin: obojí, evidence i majitel u ní, odešlo migrací 10.

Majitele **nedostanou**: `klienti` (klient patří firmě, ne člověku),
`platby` (platba patří zakázce, majitel se čte z ní), `rozhodnuti`,
`checklisty`, `cenik`, `naklady`. Kdo by je přidával, ať nejdřív napíše
sem, k čemu to je.

Hodnota je `id` z `nastaveni.lide`, nebo prázdný řetězec, což znamená
nepřiřazeno. Prázdno je platný stav, ne chyba: zápis z Inboxu ještě
nemusí mít majitele.

### Migrace

Do `MIGRACE` v `data.js` přibude krok, který:

1. doplní `nastaveni.lide` a `nastaveni.ja`, když chybí,
2. každému stávajícímu záznamu ve výše uvedených druzích dá `kdo: 'david'`.

Druhý bod je podstatný a nesmí se ošidit na prázdný řetězec. Data, která
v appce dnes leží, jsou Davidova, takže je Davidova mají i zůstat. Kdyby
se doplnilo prázdno, po zapnutí filtru by mu zmizela celá historie.

**OPRAVENO 25. ZÁŘÍ 2026, rozhodnutí je opačné.** Profil se už nepřepíná
a `nastaveni.ja` neexistuje. Identita je přihlášený Supabase účet
(`Etalon.ucet.kdo()`), takže bod 1 platí jen půlka: `nastaveni.lide` se
doplní, ale ne seznamem demo lidí, nýbrž jedním záznamem účtu, který při
čtení vždy přibývá do seznamu (`doplnMe()` v `preview/data.js`). Bod 2 se
teď nedoplňuje literálem `'david'`, ale hodnotou `ja()`, tedy `uid`
přihlášeného účtu. Důvod je v `docs/16-backlog.md`, položka 7: RLS
pustí do databáze jen vlastníka, takže přepínač identity neměl koho
počítat a jen dovoloval předstírat cizí práci. Text výše zůstává jako
záznam rozhodnutí té vlny.

## Co se mění na obrazovkách

### Přepnutí profilu

Patří do **Settings**, k ostatním věcem, které se nastavují jednou za čas.
Není to přepínač, na který se sahá denně, takže nepatří do lišty ani pod
medailon. Vedle jména stojí, kdo je kdo, a přepnutí cvakne kovem jako
každá jiná páčka.

### Filtr v seznamech

Jobs, Promises a Inbox dostanou filtr **Já a Všichni**. Výchozí je `Já`,
protože otázka, se kterou člověk seznam otevírá, zní "co mám dnes udělat",
ne "co dělá tým".

Filtr je rytina, ne předmět, a stojí nad seznamem. Když je v seznamu jen
jeden člověk, filtr se nekreslí: přepínač, který nic nepřepíná, je šum.

### Majitel u záznamu

Detail zakázky, slibu a zápisu ukáže majitele a dá ho přiřadit. Přiřazení
je stejné gesto jako změna cíle zápisu na Panelu, tedy ťuknutí na popisek,
ne formulář.

### Čísla

Hlavní čísla na Panelu, v Cash a v Runway zůstávají **za celý přístroj**,
tedy za všechna data, která v něm leží. Runway počítá peníze, a peníze
jsou společné, ne Maxovy nebo Oliverovy. Kdyby se runway počítala jen za
mě, ukazovala by číslo, které neodpovídá ničemu skutečnému.

Výjimkou bývaly hodiny: **Za týden** na Panelu a Timesheet ukazovaly
hodiny toho, kdo je přihlášený, protože týdenní strop byl osobní. Se
škrtem hodin výjimka zanikla a všechna čísla appky platí za celý
přístroj. Osobní zůstává jedině filtr nad seznamy a report jednoho
člověka, tedy pohled, ne výpočet.

## Co to nesmí rozbít

1. Appka bez profilů, tedy stará data před migrací, musí fungovat dál.
2. Prázdná appka po instalaci musí fungovat taky, viz odstranění osiva.
3. Rozpočty obrazovek platí dál. Filtr nad seznamem je řádek navíc, takže
   se musí změřit, ne odhadnout: `preview/dev.js` a `preview/check.js`.
4. Vypnuté moduly se v `nastaveni.vypnute` drží podle zobrazovaného jména,
   viz `docs/11-pojmenovani.md`. Lidé tuhle chybu opakovat nesmí, proto
   `kdo` drží `id`, ne jméno.

## Kdyby se jednou přidával server

Model je schválně navržený tak, aby to šlo bez přepsání appky. `kdo` je
identifikátor, ne jméno, každý záznam má vlastní `id` a `zmeneno`, takže
sloučení dvou databází je řešitelné. Co by se muselo dodělat:

- pořadí změn, aby šlo poznat, která verze záznamu je novější,
- pravidlo pro souběžnou úpravu téhož záznamu,
- přenos, a k němu poprvé v historii téhle appky přihlášení.

Do té doby platí, co je nahoře: tři profily v jednom přístroji.
