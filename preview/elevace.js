/* Žebřík elevace a soustava povrchu. Jediná kopie v celém repozitáři.

   ODKUD SE TENHLE SOUBOR VZAL. Nahradil preview/vyvysene.js, který do
   20. srpna 2026 držel seznam sedmi selektorů vyvýšených prvků
   ('.obj, .instrument, .well, .pill, .flap, .groove, .medallion') pro
   čtyři brány naráz. Ty brány z něj počítaly ROZPOČET VYVÝŠENÉ PLOCHY,
   tedy podíl plochy, kterou na obrazovce zabírají předměty, se stropem
   18 procent. To bylo měřítko skeuomorfismu: doktrína tehdy říkala
   "na obrazovce je nejvýš jeden vystouplý předmět" a rozpočet hlídal,
   aby se do rozvržení nevracely krabičky.

   Doktrína se 20. srpna změnila na Davidovo výslovné přání
   (docs/03-design.md, oddíl ZMĚNA DOKTRÍNY). Skeuomorfismus skončil,
   plochý minimalismus podle MUI a HeroUI začal. V plochém systému je
   karta běžná stavební jednotka, ne výjimka, a otázka "kolik procent
   displeje je vyvýšeno" ztratila význam: MUI staví celé rozhraní
   z Paperů na elevaci 1 a nikde nic takového nepočítá.

   Rozpočet plochy proto jako brána KONČÍ. Naměřená čísla, aby bylo
   jasné, o co appka přišla: na 390 na 844 hlásil projdi.js nejvýš
   Přihlášení 13,2 procenta, Radar 10,0 a Hledání 6,4; jedenáct
   obrazovek mělo nulu. Ani jedna obrazovka se stropu 18 nikdy
   nepřiblížila natolik, aby ho brána zachytila, tedy ta brána za celý
   svůj život nechytila jediný nález. Smazat ji není ztráta měření,
   je to úklid po měřítku, které přestalo měřit něco, co existuje.

   CO MĚŘÍ MÍSTO TOHO. Nová doktrína dala branám dvě otázky, které
   v plochém rozhraní odpověď mají.

   1. KÁZEŇ ELEVACE, tedy tenhle soubor. Doktrína dovoluje pět úrovní
      stínu (0, 1, 4, 8, 24) a nic mimo ně. Brány spočítají, kolik
      RŮZNÝCH receptů stínu v appce doopravdy stojí a kolik z nich není
      na žebříku. Je to rohatka: číslo smí klesat, ne růst. Dokud se
      povrch nepřekreslí, stojí strop na dnešním stavu, ne na nule,
      protože přepis povrchu je práce, která teprve probíhá, a brána,
      která spadne hned na prvním běhu, se přestane pouštět.

   2. SHODA TELEFONU A STOLU. Davidovo vlastní pravidlo, doslova:
      "chci aby na telefonu i pc vse vypadalo stejne, grafy a dalsi."
      Táž součástka má na obou zařízeních tentýž povrch a smí se jen
      přeskládat.

      Měří se ve dvou branách a rozdělené tak, aby se nepřekrývaly,
      protože dvě brány hlásící jeden nález pod dvěma jmény jsou přesně
      ta vada, kterou v srpnu opravovalo sjednocení seznamů:

        preview/shoda.js   402 na 874 proti 1440 na 900. Počet
                           součástek každého druhu, výška, rádius,
                           barva pozadí a popředí, a velikost buňky
                           mřížky a sloupce grafu na celý bod.
        preview/stul.js    telefon 390 proti pěti stolním šířkám.
                           Typografie (velikost písma, váha,
                           prostrkání, proklad, verzálky), stín
                           a viditelný rám. Konstanty POVRCH
                           a KOMPONENTY níž.

      Dohromady pokrývají povrch beze zbytku. Rádius a barvy jsou
      v prvním seznamu a v druhém vědomě chybí, typografie a stín
      naopak.

   PROČ SAMOSTATNÝ SOUBOR. Tentýž důvod jako u vyvysene.js: brány jsou
   spustitelné skripty, které si na konci samy otevřou prohlížeč, takže
   si nemůžou brát konstanty jedna od druhé; require by ten druhý
   skript rozjel. Tenhle soubor proto nic nedělá a jen vrací hodnoty
   a čisté funkce.

   FUNKCE V TOMHLE SOUBORU BĚŽÍ V PROHLÍŽEČI, ne v Node. Playwright je
   posílá do stránky jako zdroj, takže si nesmí sáhnout na nic mimo
   svůj argument: žádné require, žádné konstanty z tohohle modulu. Co
   potřebují, dostanou ve vstupu. Proto se posílají prvním argumentem
   p.evaluate, ne uvnitř dat: funkce se přes argument poslat nedá. */

'use strict';

/* ŽEBŘÍK ELEVACE. Pět úrovní, doslova z
   _mui_material/package/styles/shadows.js. Recept je vždy tři vrstvy
   čisté černé s pevným krytím 0.2 (umbra), 0.14 (penumbra) a 0.12
   (ambient); mění se jen svislý posun, rozostření a rozsah, vodorovný
   posun je ve všech 72 vrstvách nula.

   Proč zrovna těchhle pět: Paper má výchozí 1, AppBar dědí 4, Menu
   a Popover 8, Dialog 24, a nula je podklad a Alert. Vynechané úrovně
   a důvod jsou v docs/03-design.md, oddíl Elevace. */
const ELEVACE = {
  0: 'none',
  1: '0px 2px 1px -1px rgba(0,0,0,0.2),0px 1px 1px 0px rgba(0,0,0,0.14),0px 1px 3px 0px rgba(0,0,0,0.12)',
  4: '0px 2px 4px -1px rgba(0,0,0,0.2),0px 4px 5px 0px rgba(0,0,0,0.14),0px 1px 10px 0px rgba(0,0,0,0.12)',
  8: '0px 5px 5px -3px rgba(0,0,0,0.2),0px 8px 10px 1px rgba(0,0,0,0.14),0px 3px 14px 2px rgba(0,0,0,0.12)',
  24: '0px 11px 15px -7px rgba(0,0,0,0.2),0px 24px 38px 3px rgba(0,0,0,0.14),0px 9px 46px 8px rgba(0,0,0,0.12)'
};

/* STROP RECEPTŮ MIMO ŽEBŘÍK. Rohatka, ne cíl. Cíl je nula.

   Číslo je naměřené, ne odhadnuté, a měří se přes celou appku, ne po
   obrazovkách: tentýž recept stojí na dvaceti obrazovkách a dvacetkrát
   ohlásit jedno rozhodnutí by jenom zašumělo výpis.

   NAMĚŘENO 20. SRPNA, projdi.js na 390 na 844, 26 obrazovek:

     před přestavbou povrchu   23 receptů, všech 23 mimo žebřík
     po prvním kroku           10 receptů mimo žebřík
     po škrtu skeuomorfismu     4 az 5 receptů mimo žebřík

   Prvních třináct odešlo tím, že se tokeny --hi a --sh nastavily na
   transparent: neviditelný stín se nepočítá (viz neviditelny() v
   ZMER_ELEVACE). Dalších šest odešlo tím, že se z etalonu vyškrtly
   deklarace, které ty tokeny četly, a s nimi poslední kus hmoty: bílá
   hrana zkosení, rytina, zrno, vroubkování, ocel a vnitřní stín, kterým
   si kontrolka dělala kuličku. Odešel s nimi i barevný stín tlačítka
   a žebřík elevace, který si plné tlačítko bralo podle stavu.

   CO ZBYLO, UŽ NENÍ HLOUBKA. Všechny čtyři zbylé recepty jsou
   jednobodové obrysy, tedy hranice kreslená stínem místo rámu, aby se
   nepočítala do obdélníku:
     rgba(17, 17, 17, 0.15) 0 0 0 1px inset   na 4 obrazovkách
     rgba(0, 0, 0, 0.6)     0 0 0 1px         na 3
     rgba(0, 0, 0, 0.6)     0 0 0 1px inset   na 3
     tentýž obrys plus dva prstence doteku    na 1
   Nula je pořád cíl a dosáhne se jí tím, že se obrys přepíše na
   outline nebo na plochu, ne tím, že se zamlčí.

   STROP JE 7, TEDY O DVĚ VÍC, NEŽ CO JE NAMĚŘENO. Rezerva je táž jako
   u předchozí hodnoty a ze stejného důvodu: přestavba obrazovek běží
   a pracuje na nich víc lidí naráz, takže strop nastavený přesně na
   naměřenou hodnotu spadne každému, kdo zrovna něco překresluje. Do
   20. srpna tu stálo 12 při naměřených 10.

   Proč "4 az 5" a ne jedno číslo: dvě měření během jedné hodiny dala
   4 a 5, protože obrazovky se zrovna přepisují a obrys, který na jedné
   z nich chvíli stojí, recept přidá. Bere se ta vyšší, tedy 5.

   Číslo se smí jenom snižovat. Kdo přidá recept navíc dřív, než ostatní
   zmizí, spadne na bráně. Kdo jich pár překreslí, ať strop sníží na to,
   co naměřil, aby se nedaly vrátit, a ať opraví i tenhle odstavec. */
const STROP_MIMO = 7;

/** Recepty stínu. BĚŽÍ V PROHLÍŽEČI.

    Vrací pole, jeden záznam na každý kořen, který selektor najde:
    kolik různých receptů stínu pod ním stojí a které z nich nejsou na
    žebříku. Pole, ne jediný objekt, aby si tuhle funkci mohly vzít
    všechny brány, i ty, které měří víc kořenů naráz. Galerie
    (check.js) má na stránce osmadvacet rámečků, appka (projdi.js
    a stul.js) jednu obrazovku, fragment (dev.js) taky jednu. Bez toho
    pole by si každá brána opsala normalizaci žebříku znovu a byly by
    v repozitáři čtyři kopie jedné úvahy, tedy přesně to, co v srpnu
    opravovalo sjednocení seznamů do vyvysene.js.

    Žebřík se normalizuje na zkušebním prvku, protože prohlížeč si
    box-shadow přepisuje do vlastního tvaru (barvu dává dopředu,
    doplňuje nuly). Porovnávat řetězec ze shadows.js přímo proti
    getComputedStyle by neselhalo jednou, ale pokaždé.

    Vstup: { koren, zebrik }. Kořen je selektor, ne prvek: funkce jede
    ve stránce, takže si prvky musí najít sama. */
const ZMER_ELEVACE = (vstup) => {
  const koreny = [...document.querySelectorAll(vstup.koren)];
  if (!koreny.length) return [];

  const zkusebni = document.createElement('div');
  zkusebni.style.position = 'absolute';
  zkusebni.style.left = '-9999px';
  document.body.appendChild(zkusebni);
  const zebrik = {};
  Object.keys(vstup.zebrik).forEach(uroven => {
    zkusebni.style.boxShadow = '';
    zkusebni.style.boxShadow = vstup.zebrik[uroven];
    zebrik[getComputedStyle(zkusebni).boxShadow] = uroven;
  });
  zkusebni.remove();

  /* Stín, jehož všechny vrstvy mají krytí nula, je úroveň 0, ne recept
     mimo žebřík. Není to shovívavost, je to přesnost: neviditelný stín
     není elevace a počítat ho jako vlastní recept by z rohatky udělalo
     počítadlo mrtvých pravidel. V appce to není hypotéza: povrch se
     při přestavbě vypíná tak, že se tokeny --hi a --sh nastaví na
     transparent, a všechny stíny v etalon.css se tím promění
     v rgba(0, 0, 0, 0) se zachovanou geometrií. */
  const neviditelny = t => {
    const barvy = String(t).match(/rgba?\([^)]*\)/g) || [];
    return barvy.length > 0 && barvy.every(c => {
      const m = c.match(/[\d.]+/g);
      return m && m.length > 3 && Number(m[3]) === 0;
    });
  };

  return koreny.map(koren => {
    const nalezene = {};
    const mimo = {};
    [...koren.querySelectorAll('*')].forEach(el => {
      const s = getComputedStyle(el).boxShadow;
      if (!s || s === 'none' || neviditelny(s)) return;
      nalezene[s] = (nalezene[s] || 0) + 1;
      if (!(s in zebrik)) mimo[s] = (mimo[s] || 0) + 1;
    });
    return {
      receptu: Object.keys(nalezene).length,
      mimoZebrik: Object.keys(mimo).length,
      kusuMimo: Object.values(mimo).reduce((a, c) => a + c, 0),
      seznamMimo: Object.keys(mimo)
    };
  });
};

/* VLASTNOSTI POVRCHU, KTERÉ SE MEZI TELEFONEM A STOLEM LIŠIT NESMÍ.
   Měří je preview/stul.js na telefonu proti pěti stolním šířkám.

   DĚLBA SE SHODA.JS, ABY DVĚ BRÁNY NEMĚŘILY JEDNU VĚC POD DVĚMA
   JMÉNY. preview/shoda.js porovnává 402 na 874 proti 1440 na 900
   a ptá se na TVAR A BARVU: kolik součástek každého druhu na obrazovce
   je, jakou mají výšku, rádius, barvu pozadí a popředí, a jak velká je
   buňka mřížky a sloupec grafu. Na typografii a na stín se neptá.
   Právě ty jsou tady, a nic jiného:

     velikost písma, váha, prostrkání, proklad, verzálky   typografie
     stín                                                  elevace
     rám na čtyřech stranách                               hranice

   Rádius a barvy v seznamu VĚDOMĚ CHYBÍ, ačkoliv povrch nesou: měří
   je shoda.js a opsat je sem podruhé by znamenalo, že dvě brány hlásí
   jeden nález dvakrát a při opravě se na jednu z nich zapomene.
   Dohromady ty dva seznamy pokrývají povrch beze zbytku a nikde se
   nepřekrývají.

   Rám se čte přes ram() v ZMER_POVRCH, ne přímo: průhledný rám
   o šířce 9 bodů, kterým si segment voliče bere cíl ťuknutí na 44 bodů
   (etalon.css a 30-report.html), NENÍ povrch, je to dotyková plocha.
   Bez toho rozlišení by brána hlásila nález a byl by falešný: segment
   má na telefonu rám 9 bodů průhledné a na stole 0 bodů plus
   min-height 44, což je tatáž součástka jinak postavená.

   Rozvržení v seznamu VĚDOMĚ CHYBÍ TAKY. Šířka, výška, odsazení,
   vnější okraje, směr osy, počet sloupců a pořadí prvků se lišit smí
   a musí, jinak by se appka na telefon nevešla. Přeskládání je celý
   povolený rozsah rozdílu. */
const POVRCH = ['velikost písma', 'váha', 'prostrkání', 'proklad',
  'verzálky', 'stín', 'rám nahoře', 'rám vlevo', 'rám dole', 'rám vpravo'];

/* SOUČÁSTKY, U KTERÝCH SE SHODA MĚŘÍ. Selektor a jméno.

   Seznam je vybraný podle sčítání tříd v preview/screens a
   preview/moduly, ne citem: bere součástky s vlastním povrchem
   (plochy, ovládací prvky) a k tomu textové role, na kterých by se
   rozdíl velikosti písma mezi telefonem a stolem projevil nejdřív
   (.lbl 183 užití, .txt 97, .row 83, .k 83, .v 72, .sub 56).

   DVOJÍ JMÉNO A PROČ. Přestavba povrchu zavádí předponu q-
   (docs/03-design.md, oddíl Jak se komponenty jmenují), takže se
   .pill přejmenuje na .q-btn, .lever na .q-switch a tak dál.
   Selektor proto uvádí obě jména oddělená čárkou, kde je nové jméno
   z doktríny jednoznačné, a querySelector vezme to, které v appce
   zrovna je. Bez toho by brána během přejmenování hlásila, že
   součástku nepotkala, ačkoliv by na obrazovce stála pod novým
   jménem, a spadla by na vlastní přestavbě.

   Až staré jméno z appky doopravdy zmizí, patří z tohohle seznamu
   pryč, ne aby v něm zůstalo jako mrtvý selektor. Kdo přejmenovává,
   ať to udělá tady i v seznamu druhů v preview/shoda.js, jinak jedna
   z těch dvou bran ztichne místo toho, aby spadla. */
/* JMÉNA SOUČÁSTEK SE MUSÍ SHODOVAT S preview/knihovna.css.

   Do 20. srpna tady stálo pět jmen, která v knihovně nikdy neexistovala:
   .q-card, .q-field, .q-switch, .q-list a .q-drawer. Knihovna je pojmenovala
   česky, tedy .q-karta, .q-pole, .q-vypinac, .q-seznam a .q-vysuv, a brána
   se o tom nedozvěděla. Následek není planý poplach, je to opak: selektor,
   který nic nenajde, bránu neshodí, jenom ji umlčí. Změřeno na 20. srpna,
   grepem přes preview/screens a preview/moduly: .q-pole nese 55 značek,
   .q-karta 40, .q-seznam 21, .q-vypinac 2 a .q-vysuv 1, a ani jednu z nich
   brána neviděla.

   Chytlo se to samo a je to jediný důvod, proč tenhle odstavec vzniká:
   preview/stul.js hlásil "obchůzka vůbec nepotkala: pole", protože se
   .groove z obrazovek vytrácí a .q-pole, které ho nahrazuje, brána neznala.

   Kdo přejmenuje součástku v knihovně, přejmenuje ji i tady a v DRUHY
   v preview/shoda.js. Jinak brána ztichne místo toho, aby spadla. */
const KOMPONENTY = [
  ['.q-btn, .pill', 'tlačítko'],
  ['.medallion', 'značka v liště'],
  ['.q-karta, .obj', 'karta'],
  ['.instrument', 'plocha přístroje'],
  ['.well', 'zapuštěná plocha'],
  ['.q-pole, .groove', 'pole'],
  ['.q-vypinac, .lever', 'přepínač'],
  ['.q-tabs, .volic', 'volič'],
  ['.volic .seg', 'segment voliče'],
  ['.volic .jezdec', 'jezdec voliče'],
  ['.datum', 'pole data'],
  ['.chk .box', 'zaškrtávátko'],
  ['.knob', 'knoflík'],
  ['.krytka', 'krytka'],
  ['.q-vysuv, .drawer', 'vysunutá plocha'],
  ['.q-seznam, .list', 'seznam'],
  ['.list .row', 'řádek seznamu'],
  ['.item', 'položka'],
  ['.stat', 'statistika'],
  ['.tab', 'sloupec tabulky'],
  ['.rule', 'dělicí linka'],
  ['.lbl', 'popisek'],
  ['.txt', 'text'],
  ['.sub', 'podřádek'],
  ['.title', 'nadpis'],
  ['.hero', 'hlavní číslo'],
  ['.k', 'klíč řádku'],
  ['.v', 'hodnota řádku'],
  ['.q-graf .bar, .bar', 'sloupec grafu'],
  ['.lamp', 'kontrolka'],
  ['.dock', 'lišta'],
  ['.head-line', 'stavový řádek'],
  ['.muted', 'potlačený text'],
  ['.side', 'postranní údaj']
];

/* SOUČÁSTKY, KTERÉ OBCHŮZKA MUSÍ POTKAT. Bez tohohle seznamu by brána
   prošla i tehdy, kdyby součástka z appky zmizela: nic by nenašla
   a nic by nespadlo. Přesně takhle tiše propouštějí brány změny,
   o kterých si myslí, že je hlídají.

   Pět jmen v seznamu vědomě není: karta, zapuštěná plocha,
   zaškrtávátko, knoflík a krytka leží za zavřenou zásuvkou nebo
   v katalogu etalon.css a průchod je nepotká. Až se objeví, začnou se
   měřit samy; do povinných se doplní, až je průchod potká.

   Šesté jméno přibylo 22. srpna: podřádek. Do toho dne ho obchůzka
   potkávala na Zakázkách, `preview/moduly/10-cas.js`, funkce
   polozkaZakazky(), .item .sub pod jménem klienta. Ten den zakázky
   přešly na model z preview/tabulka.js a sekundární řádek dostal
   třídu .tb-kus uvnitř .druhy, ne .sub. Podřádek v appce dál JE,
   Radar (preview/moduly/90-radar.js) a stránkování PR na GitHubu
   (preview/moduly/72-github.js) ho pořád kreslí, jenže obojí čte data
   z Huntera nebo z připojeného GitHubu, ne ze zkušebních dat, která si
   preview/stul.js a preview/projdi.js vyrábějí samy (vyrobData() sype
   zakázky a klienty, ne běh Huntera ani snímek GitHubu). Se seznamem
   zakázek zmizelo poslední místo, které obchůzka bez zvláštní
   přípravy potká, takže bez týhle výjimky brána hlásí nález, který
   není o appce, je o tom, že testovací data neumí nasadit Huntera.
   Až vyrobData() naučí sypat i nález Huntera nebo snímek GitHubu,
   patří podřádek z týhle výjimky zpátky mezi povinné. */
const KOMPONENTY_POVINNE = KOMPONENTY
  .map(x => x[1])
  .filter(j => ['karta', 'zapuštěná plocha', 'zaškrtávátko',
    'knoflík', 'krytka', 'podřádek'].indexOf(j) < 0);

/** Povrch součástek v jednom kořeni. BĚŽÍ V PROHLÍŽEČI.

    Bere z každé součástky PRVNÍ výskyt. Není to zjednodušení: druhý
    a další výskyt téže třídy má tytéž vlastnosti, protože jsou to
    tytéž selektory, a porovnávají se zařízení, ne sourozenci. Kdyby se
    braly všechny, závisel by výsledek na tom, kolik jich zrovna který
    průchod vyrobil, a to je vlastnost dat, ne povrchu. Kolik jich na
    obrazovce je, měří preview/shoda.js.

    Vstup: { koren, komponenty }. */
const ZMER_POVRCH = (vstup) => {
  const koren = document.querySelector(vstup.koren);
  if (!koren) return null;
  /* Rám se počítá jen tehdy, když je vidět. Průhledný rám je dotyková
     plocha, ne povrch, viz komentář u POVRCH výš. */
  const pruhledna = c => c === 'transparent' ||
    /rgba\([^)]*,\s*0\s*\)$/.test(String(c).trim());
  const ram = (s, strana) => {
    const w = parseFloat(s.getPropertyValue('border-' + strana + '-width')) || 0;
    const styl = s.getPropertyValue('border-' + strana + '-style');
    const barva = s.getPropertyValue('border-' + strana + '-color');
    return (!w || styl === 'none' || pruhledna(barva))
      ? 'žádný' : (w + 'px ' + styl + ' ' + barva);
  };
  const out = {};
  vstup.komponenty.forEach(dvojice => {
    const el = koren.querySelector(dvojice[0]);
    if (!el) return;
    const s = getComputedStyle(el);
    out[dvojice[1]] = {
      'velikost písma': s.fontSize,
      'váha': s.fontWeight,
      'prostrkání': s.letterSpacing,
      'proklad': s.lineHeight,
      'verzálky': s.textTransform,
      'stín': s.boxShadow,
      'rám nahoře': ram(s, 'top'),
      'rám vlevo': ram(s, 'left'),
      'rám dole': ram(s, 'bottom'),
      'rám vpravo': ram(s, 'right')
    };
  });
  return out;
};

/** Porovná dva sběry povrchu. Běží v Node, ne ve stránce.

    Vrací pole nálezů, každý s obrazovkou, součástkou, vlastností
    a oběma hodnotami. Prázdné pole znamená shodu. */
function porovnejPovrch(telefon, stul) {
  const nalezy = [];
  Object.keys(telefon).forEach(pohled => {
    const a = telefon[pohled], b = stul[pohled];
    if (!a || !b) return;
    Object.keys(a).forEach(jmeno => {
      if (!b[jmeno]) return;
      Object.keys(a[jmeno]).forEach(vlastnost => {
        if (a[jmeno][vlastnost] === b[jmeno][vlastnost]) return;
        nalezy.push({
          pohled, jmeno, vlastnost,
          telefon: a[jmeno][vlastnost],
          stul: b[jmeno][vlastnost]
        });
      });
    });
  });
  return nalezy;
}

module.exports = {
  ELEVACE, STROP_MIMO, ZMER_ELEVACE,
  POVRCH, KOMPONENTY, KOMPONENTY_POVINNE, ZMER_POVRCH, porovnejPovrch
};
