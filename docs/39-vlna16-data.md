# Vlna 16, dráha datové vrstvy

Co se změnilo v `preview/data.js` a v migracích. Šest mezer z analýzy
`mezery-business.md` (M1, M4, M5, M6, M21, M7), v pořadí důležitosti.
Každé číslo níž je naměřené, ne odhadnuté; lešení k měření stálo mimo
repozitář, protože zkušebná data do něj nepatří.

Datová vrstva jde na **VERZE 14**. Nová migrace dat je `14` v `MIGRACE`
a doplňuje jenom výchozí hodnoty: nic se nemaže a nic nepřepisuje, sahá
se výhradně na `undefined`, takže druhý průchod nenajde co dělat.

Nová serverová migrace je jediná: `supabase/migrations/0010_dph_a_vazby.sql`.
Stávající migrace se nezměnily ani o znak.

## M1. Sedm business kolekcí se ztrácelo při každém načtení stránky

`kontakty`, `smlouvy`, `majetek`, `ukoly`, `cesty`, `predplatne`
a `objednavky` jsou nově v `KOLEKCE_NAHORU`. Do vlny 16 tam nebyly,
a protože od vlny 13 nejde na disk nic než vzhled a příznak úvodu,
smlouva zapsaná v pondělí byla v úterý pryč.

Pořadí odeslání: `kontakty` až za `klienti` kvůli cizímu klíči
`kontakty.klient`, zbytek na ničem nevisí.

Tvar řádku drží nová tabulka `SLOUPCE_NAHORU` v `data.js`. Není to
převod, je to smlouva o tvaru: `data.js` nesmí umět síť a nesmí znát
PostgREST. Devět starých kolekcí má ve skladu převod rozepsaný ručně,
protože se každá v něčem liší; sedm nových se neliší v ničem, takže by
sedm ručních kusů bylo jen sedmero příležitostí splést se.

Porovnání tvaru záznamu proti sloupcům migrací 0007 a 0008, položku po
položce, našlo **jediný rozchod**: úkol má v appce `hotovo` jako ANO/NE
(`70-terminy.js`, `ukPridej` a `ukSpln`), kdežto migrace 0007 má sloupec
`hotovo` typu `date`, tedy den splnění. Sloupec se nemění: migrace 0010
přidává vedle něj `splneno boolean` a `hotovo` zůstává volné pro den
splnění, až ho appka začne zapisovat. Vše ostatní sedí (kontakty, cesty,
majetek, smlouvy, předplatné, objednávky).

### Co k tomu chybí ve `sklad.js` (cizí soubor, nesahal jsem na něj)

`sklad.js` má `PREVOD` jako mapu ručně psaných převodníků a pro sedm
nových kolekcí v ní zatím nic není. Dokud tam nepřibudou, přihlášený
přístroj na `PREVOD[kolekce].nahoru` spadne. Z `SLOUPCE_NAHORU` se
postaví jedním strojem, tohle je celé:

    var SLOUPCE = (D() && D().SLOUPCE_NAHORU) || {};
    Object.keys(SLOUPCE).forEach(function (kolekce) {
      var popis = SLOUPCE[kolekce];
      var klice = ['id'].concat(popis.map(function (s) { return s.p || s.s; }));
      function prevedNahoru(v, t) {
        if (t === 'cislo') return cislo(v);
        if (t === 'den') return den(v);
        if (t === 'odkaz') return odkaz(v);
        if (t === 'ano') return !!v;
        return retez(v);
      }
      PREVOD[kolekce] = {
        nahoru: function (z) {
          var r = { id: z.id, data: zbytek(z, klice), smazano: false };
          popis.forEach(function (s) {
            r[s.s.toLowerCase()] = prevedNahoru(z[s.p || s.s], s.t);
          });
          return r;
        },
        dolu: function (r) {
          var z = { id: r.id };
          popis.forEach(function (s) {
            var v = r[s.s.toLowerCase()];
            z[s.p || s.s] = (s.t === 'cislo') ? (Number(v) || 0)
              : (s.t === 'ano') ? !!v : (v === null || v === undefined ? '' : v);
          });
          return sData(z, r.data);
        }
      };
    });

Tři firemní klíče (`dphPlatce`, `dphSazba`, `dphObdobi`) přibyly do
`FIREMNI`, ale `firmaNahoru()` a `firmaDolu()` ve skladu je zatím
nepřenášejí. Sloupec `dphplatce` přitom stojí ve firmě od migrace 0009
a nikdo ho nikdy nevyplnil.

## M4. Runway nepočítala předplatné ani smlouvy

`odtok()` sčítal jen `db.naklady`, osobní odběr a daň. Předplatné
(`db.predplatne`) a měsíční díl smluv se do něj nedostaly, přestože je
Cashflow ukazuje jako opakovaný výdaj a `smMesicne()` je počítá taky.

Nově je `provoz` součet nákladů, předplatného a měsíčního dílu smluv.
Cena ve smlouvě je roční, dělí se dvanácti, stejně jako to dělá
`smMesicne()` v `98-bydleni.js`; dvě čísla nad týmž registrem by se
rozešla první změnou pravidla. Náklad s příznakem `predplatne === true`
se přeskakuje, aby se předplatné nepočítalo dvakrát. Je to jediné místo,
kde se ten příznak z migrace 13 na něco ptá.

Naměřeno nad zkušebními daty (200 000 na účtu, odběr 35 000, paušální
daň 9 984, náklady 15 000, předplatné 2 300, měsíční díl smluv 6 000):

| | odtok | runway dnů | runway týdnů | den nuly |
| --- | --- | --- | --- | --- |
| před | 59 984 | 158 | 23 | 2027-02-08 |
| po | 68 284 | 135 | 19 | 2027-01-16 |

Runway byla optimistická o **23 dnů, tedy o čtyři týdny**.

`odtok()` vrací rozpad celý: `provoz`, a vedle něj `naklady`,
`predplatne`, `smlouvy`, `odber`, `dan`, `dph` a `celkem`. Runway kreslí
tři řádky (`rwProvoz`, `rwOdber`, `rwDan`); ty dál sedí, protože
předplatné i smlouvy jsou uvnitř `provoz`. Řádek pro `dph` na obrazovce
ještě není, viz níž.

## M5. Přepínač DPH poprvé něco počítá

Do vlny 16 byl `dphPlatce` přepínač bez následku: sazba nebyla nikde,
platba neměla základ ani daň a `odtok()` o DPH nevěděl. Cashflow si
kreslilo vlastní odhad 21 procent ze zaplaceného za měsíc, runway
počítala pořád stejně, takže dvě obrazovky nad týmiž penězi měly každá
jiné číslo.

Nově:

- `nastaveni.dphSazba` (21) a `nastaveni.dphObdobi` (`ctvrtleti` nebo
  `mesic`), obojí firemní, obojí do migrace 0010,
- `DPH_SAZBY` = 21 a 12 (dvě sazby platí od 1. 1. 2024),
- `dphRozpis(zaklad, sazba)` vrací základ, sazbu, daň a celkem,
- `fakturuj()` a `rucnaFaktura()` rozpis zapisují: sjednaná cena je BEZ
  daně (ceník je bez DPH a fakturuje se firmám), plátce ji přičte,
  `castka` je celkem k úhradě,
- `vystaveno()` proto sčítá ZÁKLAD, ne částku. Kdyby sčítal částku,
  ukázala by `kFakturaci()` u plátce zbytek menší o daň a druhá faktura
  by na zakázce chyběla. U neplátce je základ roven částce, takže se
  nemění nic; migrace 14 základ dopočetla i starým platbám,
- `dphOdvod()` počítá měsíční odvod z dvanácti měsíců zpět, ne z jednoho
  měsíce: odtok je stálá veličina a simulace ho odečítá dvanáctkrát,
  takže by měsíc bez plateb runway nafoukl a příští srazil,
- `dphDopad()` vrací runway před a po, spočítanou toutéž `simulace()`
  jako Runway.

Odpočet DPH na vstupu se neodečítá: appka u nákladu neví, jestli doklad
daň nesl. Odvod je horní odhad, tedy chyba na stranu KRATŠÍ runway.
Poctivě k tomu patří i druhá strana: `pipeline()` bere u zakázek
sjednanou cenu, tedy bez daně, takže budoucí příjem plátce je o DPH
podhodnocený. Obě odchylky jdou proti sobě a obě jsou konzervativní.

Naměřeno nad týmiž daty: přepnutí `dphPlatce` zvedne odtok z 68 284 na
68 718 (odvod 434 Kč měsíčně) a runway spadne ze 135 na 134 dnů. Číslo
je malé proto, že zkušební data mají za rok zaplacenou jedinou fakturu
za 30 000; u plné dvanáctiměsíční historie je odvod 21/121 obratu.

## M6. Davidovy vlastní termíny

`POVINNOSTI` je tabulka toho, co se dá klientům PRODAT (AI Act, EAA,
NIS2). Nová `mojeTerminy(dnu)` je opak: termíny, u kterých přijde pokuta
Davidovi. Je to zdroj událostí, ne kolekce: datumy plynou ze zákona
a z daňového režimu, takže je nemá kdo zapisovat a uložený termín by byl
jen kopie, která se rozejde s pravidlem.

Tvar události je týž jako u `sesberUdalosti()` (`den`, `druh`, `nadpis`,
`pod`, `kam`, `id`), navíc `klic` a `castka`. Do `sesberUdalosti()` se to
schválně NEVLÉVÁ: klientské události a moje povinnosti jsou dvě různé
otázky a mřížka kalendáře k tomu potřebuje vlastní tečku (`DRUH`,
`PORADI` a `VYZNAM` v `65-kalendar.js` plus třída `t-moje` v CSS).

Odkud jsou datumy:

| termín | den | zdroj |
| --- | --- | --- |
| paušální daň | 20. dne měsíce, NA KTERÝ se platí | § 38lk odst. 1 zákona 586/1992 Sb., od 2023 |
| záloha na sociální | poslední den měsíce, za který se platí | § 14a odst. 1 zákona 589/1992 Sb., od 1. 1. 2019 |
| záloha na zdravotní | 8. den měsíce následujícího | § 7 odst. 2 zákona 592/1992 Sb. |
| přiznání k dani z příjmů | 1. 5. | § 136 odst. 1 a 2 daňového řádu, elektronicky (OSVČ má datovku ze zákona od 2023) |
| přehled OSSZ | 1. 6. | § 15 odst. 1 zákona 589/1992 Sb., měsíc po lhůtě přiznání |
| přehled zdravotní pojišťovně | 1. 6. | § 24 odst. 2 zákona 592/1992 Sb., táž lhůta |
| přiznání k DPH a kontrolní hlášení | 25 dnů po konci období | § 101 odst. 1 a § 101c zákona 235/2004 Sb. |

Co se kdy ukazuje: paušální daň jen v paušálním režimu, zálohy a roční
přiznání i přehledy jen v režimu záloh (v paušálním se nepodávají, dokud
jeho podmínky trvají), DPH jedině při `dphPlatce`, a podle `dphObdobi`
buď čtvrtletně, nebo měsíčně. Kontrolní hlášení má u fyzické osoby tutéž
lhůtu jako přiznání, takže je to jeden řádek, ne dva na týž den.

Posun na pracovní den se nepočítá. Padne-li lhůta na víkend nebo svátek,
posouvá ji § 33 odst. 4 daňového řádu na nejbližší pracovní den; appka
by k tomu potřebovala tabulku svátků včetně pohyblivých Velikonoc,
takže ukazuje lhůtu zákonnou, tedy nikdy pozdější, než jaká doopravdy
je. Chyba jde na stranu "radši o den dřív".

Vynecháno schválně: doplatek pojistného po podání přehledu (lhůta běží
ode dne podání, který appka nezná), souhrnné hlášení (jen při obchodu do
EU) a silniční daň (jen vozidla nad 12 tun).

## M21. Marže zakázky

`naklad.zakazka` je nové nepovinné pole (`null` znamená režie, ne
"neví se"). `novyNaklad()` ho přijímá a id neexistující zakázky odmítne,
aby v datech nevznikl odkaz nikam. Migrace 14 dopisuje `null` starým
nákladům, migrace 0010 přidává sloupec s cizím klíčem
`on delete set null` a index.

`nakladyZakazky(id)` vrací položky, `ziskZakazky(id)` vrací `cena`,
`naklady`, `zisk`, `marze` (podíl, u zakázky za nulu `null`, protože
dělení nulou by se někde vypsalo jako číslo) a `polozky`. Cena je
sjednaná, ne vystavená: marže se rozhoduje při nacenění, ne při
fakturaci, a rozdělaná zakázka má marži taky.

## M7. Šest business obrazovek v MODULY

Driver overview, Cashflow, Pipeline, Client plus, Operations a Documents
jsou v `MODULY`. Do vlny 16 visely mimo seznam a do appky se dalo dostat
jedině řádkem holých tlačítek pod mřížkou nabídky, tedy stejnou cestou
jako Zásady soukromí; nešly ani vypnout, ani posadit do slotu lišty.

**Modulů je od téhle chvíle 24, ne 18.** Brána sestavení to číslo hlásí
a osmnáctku hlásit přestane.

Jména jsou tatáž, jaká nese obrazovka v `preview/build.py`; druhé jméno
pro totéž místo je přesně ta chyba, před kterou stojí
`docs/11-pojmenovani.md`. Značky drží geometrii Lucide (tah 1,5 bodu,
mřížka 24) a žádná se neopakuje.

## Co zbývá mimo datovou vrstvu

1. `preview/sklad.js`: sedm převodníků a tři firemní klíče, viz M1 výš.
   Bez toho se sedm kolekcí sice zapíše do fronty, ale neodešle.
2. `preview/moduly/20-penize.js`, `cfDphDopad()`: počítá si odvod sám
   a vrací `odtokBez: o.celkem`, `odtokSDph: o.celkem + odvod`. `odtok()`
   teď DPH už obsahuje, takže je to dvakrát. Oprava jsou dva řádky:
   `odtokBez: o.celkem - o.dph`, `odtokSDph: o.celkem`, nebo rovnou
   `D.dphDopad()`.
3. `preview/moduly/60-vyhled.js`: rozpad odtoku kreslí tři řádky
   (`rwProvoz`, `rwOdber`, `rwDan`). Když je David plátce, chybí čtvrtý
   na `o.dph`, jinak se součet nerovná celku.
4. `preview/moduly/98-bydleni.js`, `smMesicne()`: komentář nad ní tvrdí,
   že měsíční díl smluv "jde do odtoku bokem, ne do něj". Od téhle vlny
   jde do něj.
5. `preview/screens/02-nabidka.html`: řádek šesti holých tlačítek pod
   mřížkou je teď zdvojený, mřížka ty obrazovky kreslí sama.
6. `preview/moduly/65-kalendar.js`: `mojeTerminy()` čeká na tečku,
   překlad druhu a legendu.
7. `preview/projdi.js`, `vyrobData()`: zkušební data potřebují nové klíče
   (`nastaveni.dphSazba`, `nastaveni.dphObdobi`, `naklad.zakazka`,
   `platba.zaklad` a `platba.sazba`), jinak porovnání tvaru proti osivu
   ohlásí chybějící klíč.
