/* BRÁNA VSTUPŮ. docs/apple-plans/07-inputs.md, krok 15:

     "Nová brána `vstupy` nad `preview/screens/*.html` a sestaveným
     `index.html`, která vyžaduje popisek u každého pole a `inputmode`
     u peněz a data"

  Dvě pravidla a dvě citace z Appleho vlastního JSONu:

    Text fields, Best practices: "Because placeholder text disappears
    when people start typing, it can also be useful to include a
    separate label describing the field to remind people of its
    purpose."

    Text fields, iOS/iPadOS: "In iOS, iPadOS, tvOS, and visionOS apps,
    show the appropriate keyboard type. Several different keyboard
    types are available, each designed to facilitate a different type
    of input, such as numbers or URLs. To streamline data entry,
    display the keyboard that's appropriate for the type of content
    people are entering."

  KROK 15 JE BRÁNA, KTERÁ OSTATNÍ KROKY HLAÍDÁ

    Krok 8 (inputmode="decimal" na penězích) měří soucastky,
    krok 6 (viditelné popisky na přihlášení) měří shoda a accessibility,
    krok 13 (M/D/YYYY do popisku) měří shoda. Tenhle krok žádnou z nich
    nemá: on JE ta brána. Kdyby se tu nic netestovalo, nebyl by popisek
    ani inputmode nikde hlídaný, jen přepsaný do souboru a zapomenutý za
    měsíc.

  PROČ SE MĚŘÍ DVAKRÁT A PROČ SESTAVENÁ APPKA

    První průchod čte zdroje: preview/screens/*.html a šablony, které
    kreslí moduly. Tam se dá říct, co je napsané, a na řádku v souboru.

    Druhý průchod měří SESTAVENÝ index.html v prohlížeči přes
    preview/apple-gate-journey.cjs, stejně jako brány prázdno, role, hit
    a prominence. Důvod je stejný jako u brány prázdno: build.py některé
    ukázky vyprazdňuje, plachta() a moduly kreslí pole až za běhu a
    automatizace je přepisuje. Pole, které existuje jen v kódu modulu,
    se ve zdroji fragmentu neobjeví vůbec, a pole, které fragment
    vyprazdní, se v appce neobjeví. Kdyby brála jen zdroje, hlídala by
    něco jiného, než co běží.

    Zdrojový průchod navíc není nadbytečný: on říká, jestli text popisku
    v kódu vůbec je. V prohlížeči by se stejná chyba projevila stejně,
    ale zdrojový průchod ji ukáže na řádku v souboru, ne jako nález bez
    adresy.

  DVĚ VĚCI, KTERÉ SE NESMÍ ZAMĚNIT

    Popisek a placeholder. "placeholder text disappears when people
    start typing", tedy placeholder je nápověda, ne popisek. Pole, které
    má jen placeholder, popisek nemá. To jsou nálezy A3 a A4
    v 07-inputs.md, oddíl 3.1.

    Popisek a aria-label. aria-label je jméno pro čtečku a je dobré.
    Není ale vidět. 07-inputs.md oddíl 2.2 počítá 21 polí, která mají
    jen aria-label a žádný viditelný text, a oddíl 3.1 to označuje za
    rozpor s citací 1.1. Tahle brána proto vyžaduje VIDITELNÝ popisek;
    aria-label jako doplněk přijímá, ale nestačí.

  JAK SE POZNÁ, KTERÉ POLE JE PENÍZ A KTERÉ DATUM

    Peníze: type="number", nebo inputmode="numeric", nebo
    inputmode="decimal". To je rozlišení, které dává prohlížeč a které
    appka už používá; nejde o slovo v názvu.

    Datum: type="date", month, week nebo datetime-local. Takové pole si
    prohlížeč kreslí sám, kalendář se otevře a klávesnice se nad
    ním nikdy neobjeví. inputmode na proto takovém poli NENÍ požadován
    a vyžadovat ho by byla laťka, která nemá nic měřit. Počet takových
    polí se vypíše jménovitě, aby nebylo vidět, že chybějí.

    Datum psané ručně do pole type="text" je jiný případ: tam klávesnice
    přijde a musí nabídnout číslice. Takové pole se v tomhle typu
    nerozpozná z atributu žádného a hledá se podle jména, které mu
    dává jeho vlastní id, name, data-pole nebo aria-label. Jméno je
    slabý důkaz a je to vypsáno; pole, které se jmenuje "poznamka" a
    je datum, tato brána nechytí.

  KDO SE MĚŘÍ A KDO NE

    Měří se pole, která jsou v okamžiku měření viditelná. Skrytý
    type=file za tlačítkem a input v nevyužité plachtě se do počtu
    nedostanou, protože je člověk nevidí. Počet se vypíše, aby nebylo
    možné pole schovat před měřením a nechat bránu zelenou.

    inputmode se nepožaduje tam, kde klávesnice není: type=file otevírá
    systémový dialog, checkbox a radio jsou volitelné tlačítko.
    Appleho citace o klávesnici se na ně nevztahuje a výjimka je
    vypsaná, ne tichá.

  ROHATKA: CO DNES CHYBÍ A PROČ TO BRÁNA PŘEPUSTÍ

    Repozitář má dnes pole bez viditelného popisku, a je to zapsané
    v 07-inputs.md jako nálezy A1 až A7. Brána je neopravuje, to je
    práce kroků 6, 7 a 13. Co dělá je, že KAŽDÝ dnešní nález má v
    ROHATKA zapsanou adresu a důvod, a:

      - nález, který v rohatce není, bránu shazuje. To je záměrná
        zkouška: schovat popisek u dnešně dobrého pole znamená nový
        nález, kterému v rohatce nic neodpovídá;
      - řádek v rohatce, který už se na nález netrefí, se hlásí jako
        potíž, protože mrtvý řádek kryje i to, co vznikne potom.
        Stejně jako VYJIMKY_KONTRAST v preview/check.js.

    D36, docs/rebuild/decisions.md: pravidlo, které se přestalo měřit,
    musí říct nahlas a brána musí spadnout. Proto je tu nula polí
    nález, ne úspěch, stejně jako nepopsaná obrazovka a stejně jako
    prázdná rohatka.

  JAK BRÁNA UMÍ SPADNOUT, KROMĚ ROHATKY

    Negativní kontrola při každém běhu: bráda si vloží do sestavené
    stránky čtyři vzorová pole, jedno s viditelným popiskem, jedno jen
    s aria-label, jedno peněžní bez inputmode a jedno datové psané
    ručně bez inputmode, a vyžaduje, aby prošlo jen to první. Kdyby
    kontrola nepoznala vzor, brána spadne dřív, než by přestala
    měřit a začala psát "všechna pole mají popisek".

  A CO TU NEJEN

    Laťka 44 bodů na poli. Drží ji preview/kompozice.js, pravidlo 6, a
    preview/apple-gate-hit.cjs; 07-inputs.md oddíl 5 sám píše, že se
    input, select a textarea laťky netýkají.

    Validace hodnot při vstupu. To je krok 8 a krok 9 plánu, měří je
    soucastky a storage-privacy. Zadáním kroku 15 není.


  TŘI VADY, KTERÉ V BRÁNĚ BYLY, NEŽ SE NAPOPRVÉ SPUSTILA

  Zapsané, aby se neopakovaly. Každá z nich je přesně ten druh
  chyby, pro který tahle brána existuje: vypadá dobře, měří něco jiného,
  než si myslí, a nikdo se toho nedozví.

    1. NEGATIVNÍ KONTROLA SI PSALA VLASTNÍ LOGIKU. Měřila vzorová
       pole svým vlastním výpočtem místo ZMER, takže kdyby ZMER přestala
       hledat popisek, kontrola by si toho nevšimla a prohlásila by
       bránu za zdravou. Bylo to přesně "kód, který vypadá hezky a nic
       nechytá". Opraveno: kontrola volá ZMER na vloženém kontejneru
       se stejným vstupem, viz KONTROLA níž.

    2. PROMĚNNOU, KTERÁ NEEXISTOVALA. Řádek `+ (!ROHATKA_EMPTY ? 0 : 1)`
       odkazoval na ROHATKA_EMPTY, ale definovaná byla
       ROHATKA_PRAZDNA. Node by na to neřekl nic, prostě by to bylo
       undefined a kontrola prázdné rohatky by nikdy nesplnila svůj
       účel: prázdno by se vypsalo jako shoda. To je D36 přesně.

    3. MRTVÝ ŘÁDEK ROHATKY SE POČÍTAL OBRÁCENĚ. Původně se "mrtvým"
       volal nález, který přišel z obou průchodů, tedy ten, který
       ROHATKA obsahovala a který se zároveň potkal ve zdroji i
       v appce. Přitom právě tohle je zdravý případ: jedna vada,
       jedno potvrzení. Za mrtvý se pak považovalo jen to, co v
       žádném průchodu nebylo, a ten případ se nekontroloval vůbec,
       tedy mlčel. Opraveno: mrtvé řádky se počítají proti ROHATCE
       samotné, ne proti průchodu nálezů.

    4. ZMER ODKAZOVAL NA KONSTANTY, KE KTERÝM V PROHLÍŽEČI NEMÁ
       PŘÍSTUP. Brána spadla za 1,6 sekundy na
       "ReferenceError: BEZ_KLAVESNICE is not defined" a nezměřila
       vůbec nic, ani jedno pole. ZMER se do stránky posílá jako
       funkce přes p.evaluate, takže Node-scope konstanty v ní nejsou;
       ve ZMER byly čtyři, BEZ_KLAVESNICE, JE_PENIZE_TYPEM,
       JE_DATUM_TYPEM a JMENO_DATUMU, a všechny čtyři by spadly.
       Node to nepozná: undefined v proměnné je pro něj prostě
       hodnota, a ReferenceError přichází až uvnitř prohlížeče.
       Opraveno: slovník je SLOVNIK, data poslaná vstupem, a RegExp se
       posílá jako zdrojový řetězec, protože živý objekt přes evaluate
       neprojde. NEGATIVNÍ KONTROLA TOTIŽ CHYTILA PŘESNĚ TUTO
       CHYBU, protože volá ZMER, ne její kopii; kdyby měla vlastní
       logiku, přesně tohle by přehlédla a prohlásila by bránu za
       zdravou. To je důkaz, že opravená kontrola má smysl.

  DALŠÍ DVĚ VADY, KTERÉ NAŠLA ZÁMĚRNÁ ZKOUŠKA 2. ŘÍJNA 2026
  (brána poprvé spuštěná, popisek záměrně schovaný):

    5. SCHOVANÝ POPISEK SE PROHLÁSIL ZA CHYBĚJÍCÍ, A BRÁNA ZŮSTALA
       ZELENÁ. Funkce videt() na popisku s display:none vrátila false,
       brána řekla "pole nemá popisek" a přitom pole popisek MÁ, jen se
       nekreslí. To jsou dvě různé vady a ta druhá je horší: popisek je
       napsaný v kódu a zakopat ho umí každý jedním stylem. Opraveno:
       kandidáti na popisek se vracejí jednou pro TEXT a jednou pro
       VIDITELNOST, a obě odpovědi jdou do výsledku zvlášť, takže se dá
       říct, který z těch dvou případů nastal.

    6. NÁPOVĚDA SE POČÍTALA JAKO POPISEK. .q-pole-napoveda leží pod
       polem jako volný sourozenec a říká, co se do pole smí napsat.
       Když jsem popisek schoval, nápověda zůstala vidět a zakryla
       chybějící popisek, takže brána znovu zůstala zelená. První pokus
       byl opačný: nápovědu jsem vyřadil úplně a brána shodila na 42
       polích, která opravdu mají popisek v obalovém labelu
       (preview/moduly/96b-automation-management.js:16), protože tam je
       nápověda popiskem legitimně, viz 07-inputs.md oddíl 2.2.
       Pravidlo, které obě potřeby plní: nÁPOVĚDA JE POPISEK JEN UVNITŘ
       OBALOVÉHO LABELU, který pole obepíná. Venku je to nápověda.

    7. MĚŘENÍ ČTE VLASTNOST, KTEROU TEN REŽIM NEMĚNÍ, A MLČÍ O TOM.
       Nejzhorší ze všech, protože nepadá a neuvádí se. Měření
       kontrastu v preview/check.js si bralo barvu písma z
       -webkit-text-fill-color, protože v běžném režimu je to správně
       a je to zapracované. Jenže forced-colors přepisuje `color` na
       systémovou a -webkit-text-fill-color NEchává být, jak je
       napsaný v CSS. Brána tedy tvrdila "barva písma se nezměnila ani
       u jednoho políčka, režim na písmo nedorazil", a to byla NEPRAVDA.

       Pravdivost té věty ověřeno pixelově, ne odhadem: na input.rucne
       v Nastavení, Noc, se glyfy přepnuly z rgb(243, 246, 249) na
       rgb(0, 0, 0) a hodnoty ve výřezu spadly z 41/207 na 9/255.
       Nejpřímější důkaz: nastavit -webkit-text-fill-color na
       průhlednou změnilo NULU pixelů, tedy glyfy se nebyly kresleny
       touhle vlastností vůbec. Krok 6 z 05-accessibility.md tedy
       NEPOTŘEBUJE opravovat v CSS, barva písma se do forced colors
       propírá sama.

       PRAVIDLO, PLATÍ NA KAŽDÉ MĚŘENÍ V TOMTO REPOZITÁŘI, NE JEN
       NA TOTO: KDYŽ MĚŘÍŠ PODLE VLASTNOSTI, KTERÁ LEŽÍ MIMO
       getComputedStyle, NEBO MIMO to, co prohlížeč v režimu přepisuje,
       MUSÍŠ PŘEDEM OVĚŘIT, ŽE TEN REŽIM TU VLASTNOST MĚNÍ. Čtení
       -webkit-text-fill-color samo o sobě nebylo chybné, chybný byl
       předpoklad, že tato vlastnost říká to, co je na displeji, v
       každém režimu. Kdyby se to neprověřilo, měření mluví s jistotou
       a lže, a to je horší než kdyby neměřilo nic: ticho vypadá jako
       shoda.

       Opraveno v preview/check.js dvěma věcmi, oběma dohromady:
       barva písma se pro poměr bere Z GLYFU na vykresleném snímku,
       nikoli ze zadání, a kontrola "dorazil režim na písmo" porovnává
       tuš naměřenou z obrazu v běžném režimu s tuší naměřenou z obrazu
       v režimu. Kdyby hledání tuše z obrazu selhalo, je na to kanár
       ("tuš se nepodařilo odečíst z obrazu ani u jednoho políčka"),
       který padá a neplave dál.

  UČENÍ Z PRVNICH SEDMI: dvě z nich (1 a 4) by nepoznala žádná
  kontrola kromě spuštění, dvě (2 a 3) by nepoznala kontrola, která
  nepočítá mrtvé řádky a nezná prázdnou rohatku, a dvě (5 a 6) by
  nepoznalo nic jiného než ZÁMĚRNÁ ZKOUŠKA, tedy člověk, který schová
  popisek a spustí bránu. Proto je zkouška součástí zadání, ne
  volitelná, a proto je i tady zapsaná, k čemu byla.

  Souvisí s tím i pravidlo na dvou místech pod rohatkou: klíč
  nikdy není řádek, protože řádek se posune, když někdo přidá
  komentář, a rohatka by pak mlčela.
 */

'use strict';

const fs = require('fs');
const path = require('path');
const J = require('./apple-gate-journey.cjs');

/* ROHATKA: dnešní nálezy, ke kterým je zapsaný důvod.

   Klíč je soubor nebo jméno obrazovky plus identita pole, NIKOLI
   řádek. Řádek se posune, když někdo přidá komentář, a rohatka by
   pak mlčela, přestože vada je ta samá. Klíč s 'appka|' na začátku
   patří nálezu ze sestavené appky, ostatní zdrojovému.

   Změřeno 2. října 2026 na zdrojích, 114 polí, z toho 28 bez
   viditelného popisku a 4 peněz nebo datum bez inputmode. Každý řádek
   níž má odkaz na nález v plánu, aby další člověk věděl, kdo to má
   opravit a proč brána připouští, že to dnes není v pořádku.

   Řádek bez důvodu se sem nesmí zapsat. Řádek, který se už na nález
   netrefí, se hlásí jako potíž a bránu shazuje: mrtvý řádek kryje i
   to, co vznikne potom. Stejná kázeň jako VYJIMKY_KONTRAST
   v preview/check.js. */
const ROHATKA = {
  /* D73: nálezy ze sestavené React appky, přeměřené na shellu. Legacy
     řádky níže by se na React DOM netrefily a byly by mrtvým krytím, proto
     jsou nahrazeny osmi skutečnými Reactími poli s aria-label bez viditelného
     popisku. Každý řádek má adresu komponenty, ne řádek, aby posunutí kódu
     nevyvolalo mrtvý řádek. Žádný práh ani pravidlo se nemění.

     D82: sedm z těch osmi polí dostalo v React zdrojích viditelný popisek,
     takže se jejich řádky přestaly trefit a brána je vykázala k smazání.
     Mrtvé krytí by mlčelo o nové vadě, proto je pryč. Zůstává Radar a
     přibývá Pipeline, pole téže třídy A6. */
  'Radar|radarFiltr': 'workspaces/Radar.jsx:54, filtr nálezů jen aria-label (nález A6)',
  /* D82: nativní Select fáze zakázky na kartě Pipeline nese jen aria-label
     "Phase for ...", viditelný popisek nemá. Zdroj je preview/ui/workspaces/Pipeline.jsx
     řádky 332 az 337, inputProps na řádku 335. Stejná třída A6 jako React
     řádky výše, přiznává se s adresou komponenty, žádný práh se nemění. */
  'Pipeline|Phase for Zakázka': 'workspaces/Pipeline.jsx:335, Select fáze zakázky jen aria-label (nález A6)',
  'preview/screens/05-zakazka.html|cena': 'cena v boku, jen aria-label; skutecnou hodnotu popisku nese radek nad ni (nález A6)',
  'preview/screens/05-zakazka.html|termin': 'pole s kalendarem, jen aria-label (nález A6)',
  'preview/screens/05-zakazka.html|odhad': 'rozsah prace, jen aria-label (nález A6)',
  'preview/screens/10-zapis.html|textarea.q-psaci-pole-vstup[textarea]#1': 'poznamka do zapisu, jen aria-label (nález A6)',
  'preview/screens/12-hledani.html|dotaz': 'hledani, jen aria-label (nález A6)',
  'preview/screens/13-nastaveni.html|zustatekKdy': 'rucni datum, placeholder M/D/YYYY misto popisku (nález A5)',
  'preview/screens/13-nastaveni.html|zustatekKdyKalendar': 'pole s kalendarem, jen aria-label (nález A6)',
  'preview/screens/13-nastaveni.html|osobniOdber': 'osobni odber, jen aria-label (nález A6)',
  'preview/screens/13-nastaveni.html|rezerva': 'danova rezerva, jen aria-label (nález A6)',
  'preview/screens/13-nastaveni.html|cenik:Web': 'cenik, stitek je spolecny pro celou radu radku (nález A6)',
  'preview/screens/13-nastaveni.html|cenik:Automatizace': 'cenik, stitek je spolecny pro celou radu radku (nález A6)',
  'preview/screens/13-nastaveni.html|cenik:Agent': 'cenik, stitek je spolecny pro celou radu radku (nález A6)',
  'preview/screens/13-nastaveni.html|cenik:Reklamy': 'cenik, stitek je spolecny pro celou radu radku (nález A6)',
  'preview/screens/13-nastaveni.html|cenik:Školení': 'cenik, stitek je spolecny pro celou radu radku (nález A6)',
  'preview/screens/13-nastaveni.html|cenik:Audit': 'cenik, stitek je spolecny pro celou radu radku (nález A6)',
  'preview/screens/13-nastaveni.html|input.psaci[text]#12': 'jmena uctu GitHub, aria-label se sklada az za behu (nález A6)',
  'preview/screens/13-nastaveni.html|input.psaci[text]#13': 'jmena uctu GitHub, aria-label se sklada az za behu (nález A6)',
  'preview/screens/13-nastaveni.html|input.psaci[text]#14': 'jmena uctu GitHub, aria-label se sklada az za behu (nález A6)',
  'preview/screens/45-pipeline.html|cena': 'cena v Pipeline, type=number bez inputmode (nález B2)',
  'preview/screens/50-seo.html|pozice': 'pozice klicoveho slova, type=number bez inputmode (nález B2)',
  'preview/screens/50-seo.html|cil': 'cilova pozice, type=number bez inputmode (nález B2)',
  'preview/moduly/40-obchod.js|input.q-pole-vstup[date]#1': 'dialog, popisek se sklada az za behu a brana ho v kodu neprevede',
  'preview/moduly/40-obchod.js|select.q-pole-vstup[select]#1': 'dialog, popisek se sklada az za behu a brana ho v kodu neprevede',
  'preview/moduly/40-obchod.js|input.q-pole-vstup[text]#1': 'dialog, popisek se sklada az za behu a brana ho v kodu neprevede',
  'preview/moduly/40-obchod.js|select.q-pole-vstup[select]#2': 'dialog, popisek se sklada az za behu a brana ho v kodu neprevede',
  'preview/moduly/41-seo.js|kpSeoWeb': 'web klienta, jen aria-label (nález A6)',
  'preview/moduly/50-system.js|jmeno': 'dialog zalohy, jen aria-label (nález A6)',
  'preview/moduly/70-terminy.js|datum': 'datum slibu psane rucne, inputmode chybi (nález B2)',
  'preview/moduly/96-lautomation.js|textarea.psaci[textarea]#1': 'koncept zpravy, popisek se sklada az za behu',
  'preview/moduly/96b-automation-management.js|serviceIds': 'skryte pole filtru sluzeb, videt neni',
};

/* Prázdná rohatka je nález, ne úspěch: bez ní by brána přestávala
   hlídat cokoliv a psala by "žádný nepřiznaný nález" o pravidle, které
   už nikdo nesleduje. D36. */
const ROHATKA_PRAZDNA = !Object.keys(ROHATKA).length;

/* Kde se zdroje polí čtou. Moduly se čtou celé: pole kreslí dvacet
   sedm souborů a vybrat z nich kousky znamená bránu, která hlídá jen
   to, co autor výběru znal. */
const ZDROJE = [
  ['preview/screens', '.html'],
  ['preview/moduly', '.js']
];

/* Značka pole v textu zdroje. Text v modulu je řetězec, ne DOM, takže
   se hledá znakově a závorka za značkou nemusí být ta, co má
   směrnice. */
const ZNAckaPole = /<(input|select|textarea)\b([^>]*)>/gi;

/* KOMENTÁŘE NEJSOU ZDROJ. Když se hledá značka pole v textu, nesmí
   brána najít značku v komentáři: 9. října 2026 ji našla
   v `preview/moduly/20-penize.js:3755`, kde dokumentace píše
   `<input type="file">` o tom, jak se soubor načítá, a žádné pole tam
   není. Stejně tak HTML komentář: `preview/screens/05-zakazka.html:157`
   mluví o `<input>` v komentáři ve stylu a žádné pole tam není.
   Komentáře se proto vymazají, ale řádky se zachovávají, jinak by adresa
   v každém nálezu ukazovala na jiný řádek. */
function bezKomentarov(zdroj) {
  const mezery = t => t.replace(/[^\n]/g, ' ');
  return zdroj
    .replace(/\/\*[\s\S]*?\*\//g, mezery)
    .replace(/<!--[\s\S]*?-->/g, mezery)
    .replace(/(^|[^:"'`\\])\/\/[^\n]*/g, (m, z) => z + mezery(m.slice(z.length)));
}

/* Značka, která nese viditelný text popisku. `<label>` je první,
   protože v papayi obalový label sám popisek je; `.q-pole-popisek` je
   plovoucí popisek nad polem; `.q-pole-napoveda` je nápověda uvnitř
   labelu a v 07-inputs.md oddíl 2.2 se počítá jako viditelný popisek;
   `.crm-search` obálkuje selekt v SEO studiu a jeho text je popisek;
   `.lbl` je štítek řádku, podle kterého se pole do řádku čte. */
const ZNAckaPopisku = /<label\b|<span[^>]*class="[^"]*\bq-pole-popisek\b|<span[^>]*class="[^"]*\bq-pole-napoveda\b|<label[^>]*class="[^"]*\bcrm-search\b|<span[^>]*class="[^"]*\blbl\b/i;

/* Peníze, viz hlavička. */
const JE_PENIZE_TYPEM = /\btype\s*=\s*"number"/i;
const JE_DATUM_TYPEM = /\btype\s*=\s*"(date|month|week|datetime-local)"/i;

/* Datum psané ručně. Jméno, ne atribut. Slabý důkaz, vypsaný v
   hlavičce, a jediný, který v DOM existuje. */
const JMENO_DATUMU = /datum|kdy|termin|splatnost|due|deadline|date|day|month|year/i;

/* Typy, u kterých klávesnice není a inputmode tedy nemá co dělat. */
const BEZ_KLAVESNICE = ['file', 'checkbox', 'radio', 'hidden', 'submit', 'button', 'reset', 'image'];

/* Zapomenutá kopie modulu, stejné pravidlo jako zaloha_kopie() v
   preview/build.py:847. Správce souborů dělá kopii tak, že za jméno
   přilepí mezeru a číslo: z 75-report.js vznikne "75-report 2.js".
   Kopie nedostává do sestavení, takže by jedno pole jinak mělo v bráně
   dvě jména a nález by se zdvojnásobil. */
function jeKopie(jmeno, soubory) {
  const m = /^(.+) \d+$/.exec(jmeno.replace(/\.js$/, ''));
  return !!m && soubory.includes(m[1] + '.js');
}

function attr(atributy, jmeno) {
  const m = atributy.match(new RegExp('\\b' + jmeno + '\\s*=\\s*"([^"]*)"', 'i'));
  return m ? m[1] : '';
}

/** Jedno nalezené pole v kódu, s adresou a s tím, co mu chybí. */
function poleVKodu(soubor, radek, značka, atributy) {
  const id = attr(atributy, 'id') || attr(atributy, 'name') || attr(atributy, 'data-pole');
  const typ = (attr(atributy, 'type') || (značka === 'input' ? 'text' : značka)).toLowerCase();
  const trida = (atributy.match(/\bclass\s*=\s*"([^"]*)"/) || [])[1] || '';
  /* PODPIS POLA, NE ŘÁDEK. Klíč rohatky nesmí být řádek, to je pravidlo
     zapsané v hlavičce ROHATKY, ale fallback `značka@radek` ho porušoval:
     9. října 2026 posunul vlna D60 řádky v 40-obchod.js o sedm, pět
     přiznaných nálezů zemřelo a stejných pět se vrátilo jako
     nepřiznané, aniž by se v repě změnil jediný popisek. Podpis je
     značka, první třída a typ, a pořadí v souboru; to přežije komentář
     nad polem i posunutí celého bloku. */
  const podpis = značka.toLowerCase() + (trida ? '.' + trida.trim().split(/\s+/)[0] : '')
    + '[' + typ + ']';
  return {
    soubor, radek, značka, id, typ, podpis, poradi: 0,
    inputmode: attr(atributy, 'inputmode'),
    aria: attr(atributy, 'aria-label') || attr(atributy, 'aria-labelledby'),
    skryte: /\bhidden\b/i.test(atributy),
    beziKlavesnice: !BEZ_KLAVESNICE.includes(typ),
    adresa: soubor + ':' + radek + (id ? ' ' + id : '')
  };
}

/** Čte jeden soubor a najde v něm všechna pole.

    POPISEK SE HLEDÁ PODLE `for`, NE PODLE OKNA ZNAČEK. Papayai má
    dva způsoby, jak popisek k poli připojit, a oba se dají přesně
    ověřit:

      - `<label class="q-pole-popisek" for="ID">Text</label>` leží
        vedle pole, ne kolem něj. To je vzor v preview/moduly/42-denik.js:155
        a v preview/screens/34-prihlaseni.html:325 a je ho v repu
        nejvíc.
      - `<label class="q-pole">…<input>…</label>` obal pole. To je
        vzor v preview/moduly/20-penize.js:3175 a
        preview/moduly/96b-automation-management.js:16.

    Okno znaků před polem by našlo popisek i tam, kde žádný není,
    protože nějaký sousední pole má popisek vlastní. Proto se popisek
    nepozná podle sousedství, ale podle vazby: `for` musí ukazovat na
    tohle pole, nebo obal musí tohle pole obsahovat, být před ním
    otevřený a za ním zavřený, a nesmí v něm být jiné pole.

    Třetí způsob je štítek řádku: `.row` má `<span class="lbl">` a pak
    pole. Ten se počítá, jen když mezi štítkem a polem není jiné pole,
    protože jinak patří sousednímu. */
function poleVSouboru(soubor, zdroj) {
  /* Bez komentářů, jinak by adresa v nálezu ukazovala na řádek, který
     v originále začíná něčím jiným. Počet řádků zůstává stejný. */
  zdroj = bezKomentarov(zdroj);
  const nasekano = [];
  ZNAckaPole.lastIndex = 0;
  let shoda;
  while ((shoda = ZNAckaPole.exec(zdroj)) !== null) {
    nasekano.push({
      p: poleVKodu(soubor, zdroj.slice(0, shoda.index).split('\n').length,
        shoda[1].toLowerCase(), shoda[2] || ''),
      od: shoda.index,
      konec: shoda.index + shoda[0].length
    });
  }
  /* Pořadí výskytu stejného podpisu v souboru, aby klíč bez id nebyl
     řádek a přitom se dvě pole se stejným podpisem nespojily. */
  const pocetPodpisu = new Map();
  for (const pol of nasekano) {
    const dalsi = (pocetPodpisu.get(pol.p.podpis) || 0) + 1;
    pocetPodpisu.set(pol.p.podpis, dalsi);
    pol.p.poradi = dalsi;
  }

  /* Všechny labely jednou, s polohou začátku i konce. Konec se hledá
     až za začátkem, takže vnořený label bere svůj vlastní konec a
     vnější až ten, který patří jemu. */
  const labely = [];
  const vzorLabel = /<label\b([^>]*)>/gi;
  let lm;
  while ((lm = vzorLabel.exec(zdroj)) !== null) {
    const od = lm.index;
    const za = zdroj.indexOf('</label>', od);
    const konec = za < 0 ? zdroj.length : za + 8;
    const vnitrek = zdroj.slice(od + lm[0].length, konec);
    labely.push({
      od, konec,
      forId: (lm[1].match(/\bfor\s*=\s*"([^"]*)"/) || [])[1] || '',
      trida: (lm[1].match(/\bclass\s*=\s*"([^"]*)"/) || [])[1] || '',
      /* Text popisku je to, co je v obalu PŘED polem, ne všechno za
         ním: za polem bývá nápověda, která popisek nenese. */
      pred: vnitrek.split('<input')[0].split('<select')[0].split('<textarea')[0]
        .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
    });
    vzorLabel.lastIndex = od + lm[0].length;
  }

  /* Štítky řádku. */
  const stitky = [];
  const vzorStitku = /<span[^>]*class="[^"]*\blbl\b[^"]*"[^>]*>([\s\S]*?)<\/span>/gi;
  let sm;
  while ((sm = vzorStitku.exec(zdroj)) !== null) {
    stitky.push({ od: sm.index, text: sm[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() });
  }

  nasekano.forEach((pol, i) => {
    const p = pol.p;
    let popisek = '';
    /* První cesta: label svázaný přes for na id tohoto pole. */
    if (p.id) {
      const vazany = labely.filter(l => l.forId === p.id && l.pred);
      if (vazany.length) popisek = vazany[0].pred;
    }
    /* Druhá cesta: obalový label, který tohle pole obepíná a má text
       před ním. Třída obalu podmínkou není: `<label>Keyword<input
       name="slovo">` je ve studiu SEO vzor bez třídy a popisek v něm
       je. Podmínkou je, že v obalu je jen tohle pole a text je PŘED
       ním, ne za ním. */
    if (!popisek) {
      const obal = labely.find(l => l.od < pol.od && l.konec > pol.konec && l.pred
        && !nasekano.some((q, j) => j !== i && q.od > l.od && q.konec < l.konec));
      if (obal) popisek = obal.pred;
    }
    /* Třetí cesta: štítek řádku těsně před polem. */
    if (!popisek) {
      const blizke = stitky.filter(s => s.text && s.od < pol.od
        && !nasekano.some((q, j) => j !== i && q.od > s.od && q.od < pol.od));
      if (blizke.length) popisek = blizke[blizke.length - 1].text;
    }
    p.popisek = popisek;
    p.maPopisek = !!popisek;
    p.maAria = !!p.aria;
    p.jePenize = p.typ === 'number'
      || p.inputmode === 'numeric' || p.inputmode === 'decimal';
    p.jeDatumKalendarem = JE_DATUM_TYPEM.test('type="' + p.typ + '"');
    p.jeDatumRucne = !p.jeDatumKalendarem && !p.jePenize
      && (JMENO_DATUMU.test(p.id) || JMENO_DATUMU.test(p.aria));
    p.potrebujeInputmode = p.beziKlavesnice && (p.jePenize || p.jeDatumRucne);
  });
  return nasekano.map(x => x.p);
}


/** Soubory ke čtení: všechny HTML fragmenty a všechny moduly. */
function zdrojePoli() {
  const vysledek = [];
  for (const [slozka, pripona] of ZDROJE) {
    const adresar = path.join(__dirname, slozka.replace('preview/', ''));
    if (!fs.existsSync(adresar)) continue;
    const soubory = fs.readdirSync(adresar).filter(n => n.endsWith(pripona)).sort();
    for (const jmeno of soubory) {
      if (slozka.endsWith('moduly') && jeKopie(jmeno, soubory)) continue;
      vysledek.push(...poleVSouboru(slozka + '/' + jmeno,
        fs.readFileSync(path.join(adresar, jmeno), 'utf8')));
    }
  }
  return vysledek;
}

/** Měření nad SESTAVENÝM index.html.

    Běží v prohlížeči, takže si nesmí sáhnout na nic z Node. Vrací pole
    jedné obrazovky, ne celé appky: jedna chyba nesmí zamaskovat to,
    že se ostatní obrazovky neměřily vůbec. */
const ZMER = (vstup) => {
  /* D73: korenem je React shell, ne skryty legacy .view.on. KONTROLA si
     posila vlastni koren vzoroveho kontejneru, takze cesta zustava stejna. */
  const view = document.querySelector(vstup && vstup.koren ? vstup.koren : '.view.on');
  if (!view) return null;
  const videt = el => {
    if (el.closest('[hidden], [inert]')) return false;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return s.display !== 'none' && s.visibility !== 'hidden'
      && Number(s.opacity) > 0 && r.width > 0 && r.height > 0;
  };
  /* Viditelný popisek je ten, kdo je vidět. Prohlížeč počítá
     přístupné jméno z label[for], z obalového label a z
     aria-labelledby; to je jen půl věci. Druhá půl je, že ten text
     někde leží a má plochu, a tady se ptáme právě na to. */
  /* Kandidáti na popisek, jednou pro text a jednou pro viditelnost.
     Jedna a tatáž místa, dvě otázky, dvě odpovědi. */
  const kandidatiPopisku = el => {
    const kandidati = [];
    if (el.id) kandidati.push(...view.querySelectorAll('label[for="' + el.id + '"]'));
    const obal = el.closest('label');
    if (obal) kandidati.push(obal);
    /* NÁPOVĚDA JE POPISEK JEN UVNITŘ OBALOVÉHO LABELU. Tady je rozdíl,
       který stál za dva pokusy a oba selhaly:
         - preview/moduly/96b-automation-management.js:16 je
           <label class="q-pole"><span class="q-pole-napoveda">Mailbox
           ID</span><input></label>. Nápověda tu POPISEK JE, protože
           obalový label ji svým textem jmenuje. 07-inputs.md oddíl 2.2
           ji počítá mezi viditelné popisky.
         - .q-pole v knihovně má nápovědu POD polem jako volnou
           sibling, mimo label. Tam je to nápověda, ne popisek, a kdyby
           se počítala, schoval by se popisek a nápověda by ho zakryla.
           Zkouška 2. října 2026: popisek display:none, nápověda vidět,
           brána zelená.
       Proto se nápověda bere jen tehdy, když leží UVNITŘ obalu, který
       tohle pole obepíná. */
    const q = el.parentElement;
    if (q) kandidati.push(...q.querySelectorAll('.q-pole-popisek, .crm-search, .lbl'));
    /* D73: MUI TextField nese popisek ve [data-ui="text-field-label"] a
       vstup ve [data-ui="text-field-input"]; obal [data-ui="text-field"]
       je jejich spolecny rodic. Bez toho by se Reacti popisky nenasly,
       i kdyz label[for] vetsinou funguje. */
    if (el.getAttribute('data-ui') === 'text-field-input') {
      const obalTextField = el.closest('[data-ui="text-field"]');
      if (obalTextField) kandidati.push(...obalTextField.querySelectorAll('[data-ui="text-field-label"], label'));
    }
    const radek = el.closest('.row, .item, .crm-search, .q-pole, .q-pole-auto');
    if (radek && radek !== el) kandidati.push(...radek.querySelectorAll('.lbl, .crm-search, .q-pole-popisek'));
    /* Nápověda uvnitř obalového labelu. */
    if (obal) kandidati.push(...obal.querySelectorAll('.q-pole-napoveda'));
    const aria = el.getAttribute('aria-labelledby');
    if (aria) aria.split(/\s+/).forEach(id => {
      const n = document.getElementById(id);
      if (n) kandidati.push(n);
    });
    return kandidati;
  };
  /* Obálkový label má text ve svém vlastním textovém uzlu, ne v sobě
     samém; kdyby se počítal celý, popisek by našel sám sebe a každé
     pole v labelu by prošlo. Proto se text hledá jen v uzlech. */
  const maText = (n, el) => {
    const vlastni = [...n.childNodes].some(t => t.nodeType === 3 && t.textContent.trim());
    if (!vlastni && !(n.textContent || '').trim()) return false;
    if (n.tagName.toLowerCase() === 'label' && !vlastni && n.contains(el)) return false;
    return true;
  };
  const popisekVTextu = el => kandidatiPopisku(el).some(n => maText(n, el));
  const viditelnyPopisek = el => {
    const kandidati = kandidatiPopisku(el).filter(n => maText(n, el));
    return kandidati.some(videt);
  };
  const pole = [];
  let skryte = 0;
  view.querySelectorAll('input, select, textarea').forEach(el => {
    const vid = videt(el);
    if (!vid) skryte++;
    const typ = (el.getAttribute('type') || el.tagName.toLowerCase()).toLowerCase();
    const im = el.getAttribute('inputmode') || '';
    const aria = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || '';
    /* D73: React generuje id z useId (:r0:, :r3:), coz neni stabilni adresa.
       Prednost ma data-pole, pak aria-label, az pak skutecne id. */
    const id = (el.id && !/^:?r\d+:?$/.test(el.id) ? el.id : '')
      || el.getAttribute('data-pole') || el.getAttribute('aria-label')
      || el.getAttribute('name') || '';
    const z = {
      znacka: el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className.trim()
        ? '.' + el.className.trim().split(/\s+/)[0] : ''),
      id, typ, inputmode: im, viditelne: vid, aria,
      maPopisek: viditelnyPopisek(el),
      popisekJe: popisekVTextu(el),
      maInputmode: !!im,
      /* Vzorci musí přijít vstupem, ne z Node. ZMER se do stránky
         posílá jako funkce, takže Node-scope konstanty v ní nejsou a
         dřívější verze tu spadla na ReferenceError hned, než začala
         měřit. Viz čtvrtá vada v hlavičce. */
      beziKlavesnice: !(vstup.bezKlavesnice || []).includes(typ),
      jePenize: (vstup.penize || []).includes(typ) || im === 'numeric' || im === 'decimal',
      jeDatumKalendarem: (vstup.datumKalendarem || []).includes(typ)
    };
    const jmena = (vstup.jmenoDatumu || []).map(s => new RegExp(s, 'i'));
    z.jeDatumRucne = !z.jeDatumKalendarem && !z.jePenize
      && jmena.some(v => v.test(id) || v.test(aria));
    z.potrebujeInputmode = z.beziKlavesnice && (z.jePenize || z.jeDatumRucne);
    pole.push(z);
  });
  return { pole, skryte };
};

/* Slovník, který musí dojet do prohlížeče. Je to DATA, ne vzorce:
   ZMER se posílá do stránky jako funkce a Node-scope konstanty v ní
   nejsou, takže co se v ní potřebuje, musí přijít vstupem. Vzor RegExp
   se přes evaluate nepošle živý, proto se posílá jeho zdrojový řetězec
   a v prohlížeči se z něj RegExp složí znovu. */
const SLOVNIK = {
  bezKlavesnice: BEZ_KLAVESNICE,
  penize: ['number'],
  datumKalendarem: ['date', 'month', 'week', 'datetime-local'],
  jmenoDatumu: [JMENO_DATUMU.source]
};

/** Negativní kontrola, viz hlavička.

    Vzorová pole se vloží do živé stránky a projdou PRODUKČNÍ funkcí
    ZMER, ne její kopií. Kopie by neprokázala nic: kdyby ZMER přestala
    hledat popisek, kontrola s vlastní logikou by si toho nevšimla a
    brána by dál psala "všechna pole mají popisek". Proto se tady volá
    tatáž funkce, stejným vstupem a stejnými pravidly, a porovnává
    její výstup na očekávání. Šest vzorů, ne čtyři: vedle tří
    spadajících je i pole s inputmode a pole s kalendářem, které mají
    projít, aby kontrola nebyla jen "chyba se pozná". */
async function KONTROLA(p) {
  await p.evaluate(() => {
    const host = document.createElement('div');
    host.id = 'brana-vstupy-vzor';
    host.style.cssText = 'position:fixed;left:-99999px;top:0;width:600px';
    host.innerHTML =
      '<div><label for="vz-dobry">Amount of the work</label>' +
      '<input id="vz-dobry" type="text" aria-label="Amount of the work"></div>' +
      '<div><input id="vz-aria" type="text" aria-label="Only for a reader"></div>' +
      '<div><label for="vz-penize">Amount</label><input id="vz-penize" type="number"></div>' +
      '<div><label for="vz-datum">Day it is due</label><input id="vz-datum" type="text"></div>' +
      '<div><label for="vz-kalendar">Deadline</label><input id="vz-kalendar" type="date"></div>' +
      '<div><label for="vz-ok">Sum</label>' +
      '<input id="vz-ok" type="number" inputmode="decimal"></div>';
    document.body.appendChild(host);
  });
  try {
    const m = await p.evaluate(ZMER, Object.assign({ koren: '#brana-vstupy-vzor' }, SLOVNIK));
    if (!m) return false;
    const stav = {};
    m.pole.forEach(x => { stav[x.id] = x; });
    const bezPopisku = id => !!(stav[id] && !stav[id].maPopisek);
    const bezInputmode = id => !!(stav[id] && stav[id].potrebujeInputmode && !stav[id].maInputmode);
    return Object.keys(stav).length === 6
      && !bezPopisku('vz-dobry') && !bezInputmode('vz-dobry')
      && bezPopisku('vz-aria')
      && !bezPopisku('vz-penize') && bezInputmode('vz-penize')
      && !bezPopisku('vz-datum') && bezInputmode('vz-datum')
      && !bezPopisku('vz-kalendar') && !bezInputmode('vz-kalendar')
      && !bezPopisku('vz-ok') && !bezInputmode('vz-ok');
  } finally {
    await p.evaluate(() => document.getElementById('brana-vstupy-vzor')?.remove());
  }
}

/** Záměrná zkouška: schovat popisek u prvního skutečného pole.

    Slouží k ověření, že brána umí spadnout, ne k ničemu jinému. Bere
    popisek prvního pole, které na obrazovce nějaký je, a schová ho;
    zbytek brány běží dál a má vypsat nález, kterému v ROHATKA nic
    neodpovídá, tedy bránu shodit. */
async function ZKOUSKA(p) {
  await p.evaluate(() => {
    const view = document.querySelector('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"]');
    if (!view) return;
    for (const popisek of view.querySelectorAll('.q-pole-popisek, .q-pole-napoveda, label')) {
      if (!popisek.textContent.trim()) continue;
      popisek.dataset.branaVstupySkryto = '1';
      popisek.style.display = 'none';
      return;
    }
  });
}


/* D73: J.nacti() prepisuje cely body.className a Reactu by sejmul
   papayai-vision-active. Kuzi meni jen pridanim tridy, jinak stejne
   nacteni, usazeni a vypnuti pohybu jako sdilena cesta. */
async function nactiReact(p, trida) {
  await p.goto(J.ADRESA);
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 20000 });
  await p.evaluate(s => {
    document.body.classList.remove('skin-den', 'skin-noc');
    document.body.classList.add(s);
  }, trida);
  await p.addStyleTag({ content: '* { animation:none !important; transition:none !important; }' });
}

/* D73: jmeno obrazovky z React trasy, ne z datasetu skryteho legacy view.
   Hodnoty jsou z AppShell.jsx TITLES, aby klic rohatky zustal anglicky. */
const NAZEV_REACT = {
  prehled: 'Today', ridic: 'Weekly review', zakazky: 'Jobs', zakazka: 'Job detail',
  nova: 'New job', pipeline: 'Pipeline', nabidky: 'Proposals', sliby: 'Promises',
  terminy: 'Deadlines', kalendar: 'Calendar', dokumenty: 'Documents',
  kasa: 'Cash', vyhled: 'Runway', cashflow: 'Cashflow', klienti: 'Clients',
  zapis: 'Quick capture', hromadka: 'Inbox', hledani: 'Search', knihovna: 'Library',
  seo: 'SEO', radar: 'Radar', outreach: 'Outreach',
  'automation-leads': 'Leads', 'automation-sends': 'Sends',
  'automation-accounts': 'Accounts', 'automation-replies': 'Replies',
  automation: 'Automation', ukony: 'Actions', provoz: 'Operations', board: 'Board',
  report: 'Report', github: 'GitHub', nastaveni: 'Settings',
  data: 'Data and backup', pripojeni: 'Connection', soukromi: 'Privacy policy',
  prihlaseni: 'Sign in', uvod: 'First run'
};
const KOREN_REACT = '[data-ui="vision-app-shell"][data-route] [data-ui="app-content"]';

async function main() {
  const zacatek = Date.now();
  const jenPohled = process.argv.slice(2).filter(a => a.slice(0, 2) !== '--')[0] || null;
  const chyby = [];

  /* ZDROJOVÝ PRŮCHOD, JEŠTĚ PŘED PROHLÍŽEČEM. Kdyby tu vyšla nula,
     je to chyba a ne výsledek: bráda by jinak psala "žádné nálezy" o
     souboru, který neexistuje, nebo o zdroji, kde se už pole nekreslí
     znakově. */
  const zdrojovaPole = zdrojePoli();
  if (!zdrojovaPole.length) {
    console.log('BRÁNA VSTUPŮ: ve zdrojích se nenašlo ani jedno pole, zdrojový průchod nezměřil nic');
    J.ukonci(1, 'vstupy: zdrojový průchod nenašel žádné pole, takže nic nehlídal');
  }

  const { b, p, pohledy, chyby: chybyOtevreni } = await J.otevri();
  chyby.push(...chybyOtevreni);
  /* D73: legacy .view jsou skryte, takze seznam tras cte z React navigace.
     Promenna pohledy se jmenuje podle puvodniho vystupu otevri(), ale
     mereni uz probiha na React shellu. */
  const reaktPohledy = await p.evaluate(() =>
    [...document.querySelectorAll('[data-ui="app-nav-link"][data-route]')]
      .map(el => ({ v: el.getAttribute('data-route') })));
  const cile = J.vyber(reaktPohledy.length ? reaktPohledy : pohledy, jenPohled);
  let namereno = {};
  let celkemSkryte = 0;
  let nevykreslene = 0;
  try {
    const kontrolaOk = await KONTROLA(p);
    if (!kontrolaOk) {
      J.ukonci(1, 'vstupy: negativní kontrola nepoznala vzor, takže by přestala měřit '
        + 'a hlásila by prázdno jako shodu');
    }
    for (const [trida] of J.SKINY) {
      for (const { v } of cile) {
        await nactiReact(p, trida);
        await p.evaluate(x => window.Etalon.app.jdi(x, null), v);
        await p.waitForTimeout(J.USAZENI);
        const m = await p.evaluate(ZMER, Object.assign({ koren: KOREN_REACT }, SLOVNIK));
        if (!m) {
          chyby.push('CHYBA: obrazovka ' + v + ' se nevykreslila');
          nevykreslene++;
          continue;
        }
        celkemSkryte += m.skryte;
        /* Jméno obrazovky, ne číslo slotu: sloty se v sestavení
           přesouvají, jména ne. */
        const nazev = await p.evaluate(() => {
          const shell = document.querySelector('[data-ui="vision-app-shell"][data-route]');
          return shell ? shell.getAttribute('data-route') : '?';
        });
        const jmenoObrazovky = NAZEV_REACT[nazev] || nazev;
        namereno[jmenoObrazovky] = (namereno[jmenoObrazovky] || [])
          .concat(m.pole.map(x => ({ ...x, obrazovka: jmenoObrazovky })));
        if (process.argv.includes('--zkouska=popisek')) await ZKOUSKA(p);
      }
    }
  } finally {
    await b.close();
  }

  const namerenaPole = Object.values(namereno).flat();
  if (!namerenaPole.length) {
    chyby.push('CHYBA: v sestavené appce se nenašlo ani jedno pole, průchod nezměřil nic');
  }

  /* SPOJENÍ NÁLEZŮ Z OBOU PRŮCHODŮ. Klíč je druh průchodu, jméno
     obrazovky nebo souboru a identita pole, nikoli řádek: řádek se
     posune, když někdo přidá komentář, a rohatka by pak mlčela. */
  const nalezy = [];
  for (const p of zdrojovaPole) {
    if (p.skryte) continue;
    if (!p.maPopisek) {
      nalezy.push({ pruchod: 'zdroj', klic: 'zdroj|' + p.soubor + '|' + (p.id || p.podpis + '#' + p.poradi),
        kde: p.adresa, co: 'bez viditelného popisku', maAria: p.maAria });
    }
    if (p.potrebujeInputmode && !p.inputmode) {
      nalezy.push({ pruchod: 'zdroj', klic: 'zdroj|' + p.soubor + '|' + (p.id || p.podpis + '#' + p.poradi),
        kde: p.adresa, co: p.jePenize ? 'peníze bez inputmode' : 'datum bez inputmode' });
    }
  }
  for (const p of namerenaPole) {
    if (!p.viditelne) continue;
    if (!p.maPopisek) {
      /* SCHOVANÝ POPISEK JE HORŠÍ NEŽ CHYBĚJÍCÍ. Je napsaný v kódu,
         zakopat ho umí kdokoli jedním stylem, a rohatka na něj dnes
         není: dnešní nálezy jsou o chybějícím popisku. Proto má
         vlastní řádek a nesmí splynout s tím, co v kódu není. */
      nalezy.push({ pruchod: 'appka', klic: 'appka|' + p.obrazovka + '|' + (p.id || p.znacka),
        kde: p.obrazovka + ' ' + p.znacka + (p.id ? ' ' + p.id : ''),
        co: p.popisekJe ? 'popisek je v kodu, ale neni vidiet' : 'bez viditelného popisku',
        maAria: !!p.aria });
    }
    if (p.potrebujeInputmode && !p.maInputmode) {
      nalezy.push({ pruchod: 'appka', klic: 'appka|' + p.obrazovka + '|' + (p.id || p.znacka),
        kde: p.obrazovka + ' ' + p.znacka + (p.id ? ' ' + p.id : ''),
        co: p.jePenize ? 'peníze bez inputmode' : 'datum bez inputmode' });
    }
  }
  /* Dva průchody vidí trochu jinou množinu polí a pole v jedné kůži
     je v druhé totéž, takže stejný nedostatek vyjde dvakrát i víkrát.
     Je to jedna vada, ne dvě: na Pipeline je šest stavů jednoho pole
     datum a všech šest má tentýž nedostatek. Adresy se proto slučují
     do jedné, jinak by jeden nález měl v tisku šest jmen a rohatka
     by musela mít šest řádků pro jednu věc. */
  const unikatni = new Map();
  for (const n of nalezy) {
    const k = n.klic.replace(/^(zdroj|appka)\|/, '');
    if (!unikatni.has(k)) unikatni.set(k, []);
    unikatni.get(k).push(n);
  }

  console.log('BRÁNA VSTUPŮ: viditelný popisek u každého pole, inputmode u peněz a data');
  console.log('citace: Apple text-fields, Best practices, "Because placeholder text disappears when ' +
    'people start typing, it can also be useful to include a separate label";');
  console.log('citace: Apple text-fields, iOS/iPadOS, "show the appropriate keyboard type ... display ' +
    'the keyboard that is appropriate for the type of content people are entering";');
  console.log('https://developer.apple.com/design/human-interface-guidelines/text-fields');
  console.log('brána kroku 15 z docs/apple-plans/07-inputs.md, prázdno je nález (D36)');

  console.log('\n===== CO SE ZMĚŘILO =====');
  console.log('  zdrojů: ' + zdrojovaPole.length + ' polí v preview/screens/*.html a preview/moduly/*.js');
  console.log('  appka: ' + namerenaPole.filter(x => x.viditelne).length + ' viditelných polí na ' +
    Object.keys(namereno).length + ' obrazovkách' +
    ', skrytých a neměřených ' + celkemSkryte);
  console.log('  kůže: ' + J.SKINY.map(x => x[1]).join(' a ') + ', polí se počítá jednou, ne dvakrát');

  const kalendare = namerenaPole.filter(x => x.viditelne && x.jeDatumKalendarem);
  console.log('  polí s kalendářem, kde inputmode nepožaduji, protože klávesnice se nad ním neotevře: '
    + kalendare.length);
  kalendare.slice(0, 6).forEach(x => console.log('    ' + x.obrazovka + ' ' + x.znacka +
    (x.id ? ' ' + x.id : '')));
  if (kalendare.length > 6) console.log('    a ' + (kalendare.length - 6) + ' dalších');

  console.log('\n===== NÁLEZY =====');
  const nepriznane = [];
  const priznane = [];
  for (const [k, duplikaty] of unikatni) {
    const n = duplikaty[0];
    if (ROHATKA[k]) {
      /* Přiznaný nález, ať přišel z jednoho průchodu, nebo z obou:
         stejná vada na fragmentu i v sestavené appce je jedna vada,
         ne dvě. Zdroj a appka vidí trochu jinou množinu polí, takže
         tenhle nález nemusí vyjít v obou, a to není důvod ho volat
         mrtvý. */
      priznane.push(n);
    } else {
      nepriznane.push({ ...n, kde: [...new Set(duplikaty.map(x => x.kde))].join('  |  ') });
    }
  }
  /* Mrtvý řádek rohatky se počítá proti ROHATCE, ne proti průchodu
     nálezů: řádek je mrtvý, když se na žádný dnešní nález netrefí.
     Bez toho by mrtvý řádek tiše kryl to, co vznikne potom. */
  const mrtve = Object.keys(ROHATKA).filter(k => !unikatni.has(k));
  if (!nepriznane.length) {
    console.log('  žádný nepřiznaný: každý nález je v ROHATKA s adresou a důvodem');
  } else {
    console.log('  nepřiznaných nálezů: ' + nepriznane.length + ' (každý z nich bránu shazuje)');
    /* Klíč se vypíše vedle adresy, protože rohatka se píše ručně a dnes
       by se musel hledat řádek, který se příště posune. */
    nepriznane.forEach(n => console.log('    ' + n.kde + '  ' + n.co +
      '  [' + n.klic.replace(/^zdroj\|/, '') + ']' +
      (n.maAria ? '  má aria-label, ten nestačí' : '')));
  }
  console.log('  přiznaných dnešních nálezů: ' + priznane.length);
  Object.entries(ROHATKA).forEach(([k, duvod]) => {
    const n = unikatni.get(k);
    console.log('    ' + (n ? n[0].kde : '(dnešní nález se už neopakuje)') + '  ' + duvod);
  });
  if (mrtve.length) {
    console.log('  POTÍŽ: řádek rohatky, který se už netrefí, k smazání: ' + mrtve.join(' / '));
  }
  if (nevykreslene) {
    console.log('  POTÍŽ: ' + nevykreslene + ' obrazovek se nevykreslilo, jejich pole se neměřila');
  }

  console.log('\nco se neměří a proč:');
  console.log('  laťka dotyku na input, select a textarea: preview/kompozice.js pravidlo 6 a');
  console.log('    preview/apple-gate-hit.cjs; 07-inputs.md oddíl 5 je z toho vyjímá výslovně');
  console.log('  validace při vstupu: krok 8 a 9 plánu, měří soucastky a storage-privacy');
  console.log('  zaostření a pořadí tabulátorem: krok 11 plánu, měří accessibility');
  console.log('  inputmode u type=date a month: prohlížeč kreslí kalendář, klávesnice se neotevře,');
  console.log('    Appleho citace o klávesnici se na to nevztahuje; počet se vypíše výše');
  console.log('  inputmode u file, checkbox a radio: klávesnice pro ně neexistuje');
  console.log('  datum psané do pole type=text: hledá se podle jména (id, name, data-pole,');
  console.log('    aria-label), protože jiný důkaz v DOM není; pole bez takového jména tato');
  console.log('    brána nechytí, a je to slabina, ne vada měření');
  console.log('  placeholder jako popisek: není popisek, mizí při psaní (citace výše)');
  console.log('  aria-label jako popisek: je jméno pro čtečku, ne viditelný text; oddíl 2.2');
  console.log('    planu počítá 21 polí jen s aria-label a oddíl 3.1 je označuje za rozpor');
  console.log('negativní kontrola: pole s viditelným popiskem prošlo, pole jen s aria-label spadlo,');
  console.log('  peněžní pole bez inputmode spadlo, ručně psané datum bez inputmode spadlo,');
  console.log('  pole s kalendářem prošlo');
  console.log('prázdno je nález: nula polí ve zdroji, nula polí v appce, nevykreslená obrazovka,');
  console.log('  mrtvý řádek rohatky i prázdná rohatka, to všechno padá (D36)');
  console.log('chyby v konzoli a na stránce: ' + (chyby.length ? chyby.length : 'žádné'));
  chyby.slice(0, 10).forEach(x => console.log('  ' + x));
  console.log('trvalo: ' + Math.round((Date.now() - zacatek) / 1000) + ' s');

  /* Prázdná rohatka je nález: bez ní by brána přestávala hlídat
     cokoliv a psala by "žádný nepřiznaný nález" o pravidle, které už
     nikdo nesleduje. D36. */
  const nalezCelkem = nepriznane.length + mrtve.length + chyby.length
    + (ROHATKA_PRAZDNA ? 1 : 0);
  J.ukonci(nalezCelkem, nalezCelkem
    ? 'nepřiznaných nálezů: ' + nepriznane.length + ', mrtvých řádků rohatky: ' + mrtve.length +
      ', chyb: ' + chyby.length
    : 'každé pole má viditelný popisek a každé peněžní a ručně psané datové pole má inputmode');
}

module.exports = { ZMER, KONTROLA, ZKOUSKA, zdrojePoli, poleVSouboru, jeKopie };
if (require.main === module) main().catch(e => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
