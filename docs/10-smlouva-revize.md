# Smlouva modulu Revize

Pracovní dokument. Drží rozhraní mezi datovou vrstvou a obrazovkou, aby se
na něm dalo pracovat z obou stran naráz. Až bude modul hotový, tenhle soubor
se sloučí do `02-moduly.md` a zmizí.

Návrh, ze kterého to vychází, je `09-agent.md`. Tabulka pravidel v něm je
staršího data a pořád jich má čtrnáct; závazný je stav popsaný tady.

**Po škrtu hodin zbylo osm pravidel ze čtrnácti.** R1, R2, R3, R8, R9 a R10
stály výhradně na zapsaných hodinách a odešly celé. R5 přišlo o hodinovou
větev, R11 o expozici počítanou z odpracovaného. Nepřečíslovalo se: název
pravidla nese id nálezu a odložené nálezy leží v datech uživatele.

---

## Co Revize je

Odpověď na otázku "proč je runway tak krátká". Dívá se dvanáct měsíců zpátky
a hledá vzorce, kterými utíkají peníze. Není to agent, je to aritmetika nad
daty, která appka už má. Žádný model, žádná síť, běží offline.

**Nikdy nezvoní.** Nález se člověk dozví tím, že obrazovku otevře.

---

## Rozhraní

Datová vrstva `preview/data.js` přidává tři funkce a exportuje je:

```js
nalezy()            // pole nálezů po filtrech a prazích, seřazené sestupně podle castka
nalez(id)           // jeden nález i s rozpadem, nebo null
odlozNalez(id)      // odloží nález na 90 dní, vrací true
souhrnNalezu()      // { ztrata, posun, riziko, prilezitost, pocet }
```

## Tvar nálezu

```js
{
  id: 'R5-z020',        // pravidlo a předmět. Musí být stabilní mezi běhy,
                        // jinak by odložení nálezu nepřežilo přepočet.
  pravidlo: 'R5',
  druh: 'posun',        // ztráta | posun | riziko | příležitost
  nadpis: 'Nevyfakturovaná práce',
  veta: 'Autoservis Topinka, předáno před 18 dny',
  castka: 7200,         // Kč, vždy kladné celé číslo
  zaRok: 0,             // Kč ročně u vzorcových nálezů, jinak 0
  vzorek: 0,            // n u vzorcových nálezů, jinak 0
  kam: 'zakazka',       // obrazovka, kam nález vede
  co: 'z020',           // id předmětu, nebo null
  akce: { text: 'Vystavit podklad', kam: 'faktura', co: 'z020' },  // nebo null
  odlozeno: null        // datum ve tvaru den(), nebo null
}
```

## Čtyři druhy peněz

Nesmí se sčítat dohromady. Hlavní číslo obrazovky sčítá **jen ztrátu**.

| Druh | Co to je | Do hlavního čísla |
| --- | --- | --- |
| ztráta | peníze, které nedorazí | ano |
| posun | peníze, které dorazí později | ne |
| riziko | expozice, může a nemusí | ne |
| příležitost | co není sjednané | ne |

## Prahy mlčení

- Vzorcový nález (R4, R7) potřebuje aspoň dva nezávislé případy a minimální
  vzorek uvedený u pravidla.
- Kusový nález (R5, R6, R11) potřebuje stáří aspoň 14 dní a částku aspoň
  10 000 Kč. Výjimka R5, kde je práh 5 000 Kč. Dnů je u R5 čtrnáct, ne
  jednadvacet, jak stálo tady dřív: kód drží čtrnáct a důvod pro jednadvacet
  se opíral o nejstarší zapsanou hodinu, tedy o věc, která už neexistuje.
  U R6 je práh jednadvacet dní, protože tři týdny ticha jsou teprve ticho.
- Nic pod 3 000 Kč ročně se nezobrazí vůbec.
- Odložený nález mlčí 90 dní. Vrátí se dřív jen tehdy, když částka vyroste
  o 30 procent proti stavu při odložení.
- `nalezy()` vrací **nejvýš tři** nálezy. Čtvrtý znamená, že jsou špatně prahy,
  ne že je potřeba další řádek. Bylo jich pět, dokud bylo pravidel čtrnáct;
  pět je zhruba třetina ze čtrnácti a tři jsou táž třetina z osmi.

## Pravidla

Podmínky jsou v `09-agent.md`, tabulka v oddílu "Nálezy, které jde spočítat
hned". Závazných je osm pravidel:

| Pravidlo | Co hlídá | Druh peněz |
| --- | --- | --- |
| R4 | klient platí soustavně po splatnosti | posun |
| R5 | předaná práce bez podkladu k faktuře | posun |
| R6 | odeslaná nabídka bez odpovědi | posun |
| R7 | fáze, ve které se stojí | riziko |
| R11 | sjednaná cena od 30 000 Kč běží bez zálohy | riziko |
| R12 | klient s doplacenou prací se odmlčel | příležitost |
| R13 | sleva proti vlastnímu ceníku | ztráta |
| R14 | trajektorie limitu DPH | riziko |

**Ztrátu počítá jediné pravidlo, R13.** Hlavní číslo obrazovky sčítá jen
ztrátu, takže je po škrtu hodin častěji nula než dřív a rytý řádek na Runway
se často obejde bez částky. Obojí je stav, ne porucha, a obrazovka na to má
vlastní větu ("Bez ztráty, nálezy jsou pod čarou.").

R13 (sleva proti vlastnímu ceníku) potřebuje nové pole `nastaveni.cenik`.

---

## Změna modelu

Přidání pole znamená **VERZE 2 v `data.js` a krok v `MIGRACE`**, jinak se při
upgradu IndexedDB přijde o data.

```js
var VERZE = 2;

MIGRACE[2] = function (x) {
  x.odlozeneNalezy = x.odlozeneNalezy || {};   // { 'R5-z020': { kdy: '2026-08-06', castka: 7200 } }
  x.nastaveni.cenik = x.nastaveni.cenik || {   // ceny "od", podle dsak.tech
    'Web': 12000, 'Automatizace': 25000, 'Agent': 25000,
    'Audit': 0, 'Školení': 12000, 'Reklamy': 15000
  };
  return x;
};
```

Nastavení se doplňuje, ne přepisuje. Ceník patří do nastavení, ne do kódu,
protože se hýbe rychleji než appka.

---

## Obrazovka

Soubor `preview/screens/25-revize.html`, chování `preview/moduly/80-revize.js`.
Modul jen kreslí, nepočítá. Vzor je `60-vyhled.js`.

Pravidla vzhledu, závazná (`03-design.md`):

- Hlavní číslo je **odometr, ne klapky.** Klapky patří Kase a ta je v appce jedna.
- Seznam nálezů **bez jediného vystouplého předmětu**, řádky dělí vlasové linky.
- Jeden vystouplý předmět si nech na detail nálezu, kde je tlačítko akce.
- Prázdno je stav, ne chyba. Když nálezy nejsou, je uklizeno a obrazovka to
  napíše. Nesmí se to zaplňovat výplní.
- Na Výhledu jeden rytý řádek pod pipeline, který vede sem:
  `Audit, 3 nálezy, 41 200 Kč ročně`. Je to typografie, ne karta. Bez ztráty
  se částka nepíše vůbec a řádek nese samotný počet: `Audit, 3 nálezy`.

## Do `hori()` nesmí přibýt nic

Naopak se z něj vyndá řádek s tichem u nabídky. Vlastní komentář slibuje tři
důvody, kvůli kterým smí appka zazvonit, a dnes jich vrací čtyři. Ticho
u nabídky je pravidlo R6 a patří do Revize, ne mezi notifikace.
