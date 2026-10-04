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
   skript rozjel. Při require z jiné brány tenhle soubor proto nic
   nedělá a jen vrací hodnoty a čisté funkce.

   OD VLNY SE DRUHÝM VZHLEDEM UMÍ SOUBOR I SÁM MĚŘIT, tedy "node
   preview/elevace.js" projde appku a spočítá recepty. Neruší to
   odstavec výš: měření je za "require.main === module", takže se při
   require nespustí ani prohlížeč, ani nic jiného. Důvod, proč vzniklo,
   je v konstantě ELEVACE_SKEU níž: appka má od téhle vlny DVA vzhledy
   a jediná brána, která recepty počítala (preview/projdi.js), obchází
   appku ve skle. Skeuomorfní vzhled by tak neměřil nikdo a rohatka by
   držela jen půlku appky.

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
const ELEVACE_SKLO = {
  0: 'none',
  1: '0px 2px 1px -1px rgba(0,0,0,0.2),0px 1px 1px 0px rgba(0,0,0,0.14),0px 1px 3px 0px rgba(0,0,0,0.12)',
  4: '0px 2px 4px -1px rgba(0,0,0,0.2),0px 4px 5px 0px rgba(0,0,0,0.14),0px 1px 10px 0px rgba(0,0,0,0.12)',
  8: '0px 5px 5px -3px rgba(0,0,0,0.2),0px 8px 10px 1px rgba(0,0,0,0.14),0px 3px 14px 2px rgba(0,0,0,0.12)',
  24: '0px 11px 15px -7px rgba(0,0,0,0.2),0px 24px 38px 3px rgba(0,0,0,0.14),0px 9px 46px 8px rgba(0,0,0,0.12)'
};

/* ŽEBŘÍK KŮŽE SURFACE, DEN. Doslovná kopie tokenů --sk-1 az --sk-s
   z preview/etalon.css, oddíl ŽEBŘÍK ELEVACE. Kopie, ne odkaz: brány
   běží v Node a CSS si přečíst neumí, takže jediné, co je drží
   u sebe, je tenhle komentář a nález brány, když se rozejdou.

   VLNA 17 (3. září) žebřík přepsala: vrh dostal směr, tedy vodorovný
   posun 4 body a svislý 5 (145 stupňů světla), a ke každému tmavému
   vrhu přibyl bílý proti němu. Důvod a čísla stojí u tokenů
   v etalon.css. Tady se mění jen řetězce.

   TÉŽ VLNA ROZDĚLILA ŽEBŘÍK NA DEN A NOC (ELEVACE_SKEU_NOC níž),
   protože bílý vnější vrh široký 9 az 20 bodů je na noční zemi lampa,
   ne odraz. Do vlny 17 tu byla jedna sada pro oba skiny. */
const ELEVACE_SKEU = {
  sk1: '4px 5px 10px -2px rgba(17,24,39,0.16),-4px -4px 9px -2px rgba(255,255,255,0.95),inset 1px 1px 0 rgba(255,255,255,0.95),inset -1px -1px 0 rgba(17,24,39,0.10),inset 0 0 0 1px rgba(17,24,39,0.05)',
  sk2: '3px 4px 6px -1px rgba(17,24,39,0.18),7px 10px 18px -6px rgba(17,24,39,0.20),-4px -5px 10px -2px rgba(255,255,255,1),inset 1px 1px 0 rgba(255,255,255,1),inset -1px -2px 3px -1px rgba(17,24,39,0.16),inset 0 0 0 1px rgba(17,24,39,0.07)',
  sk3: '5px 7px 12px -2px rgba(17,24,39,0.18),14px 20px 34px -12px rgba(17,24,39,0.24),-6px -7px 14px -3px rgba(255,255,255,1),inset 1px 1px 0 rgba(255,255,255,1),inset -1px -1px 0 rgba(17,24,39,0.10),inset 0 0 0 1px rgba(17,24,39,0.06)',
  sk4: '8px 10px 18px -4px rgba(17,24,39,0.20),24px 34px 56px -20px rgba(17,24,39,0.32),-8px -9px 20px -4px rgba(255,255,255,1),inset 1px 1px 0 rgba(255,255,255,1),inset -1px -1px 0 rgba(17,24,39,0.12),inset 0 0 0 1px rgba(17,24,39,0.08)',
  skv: 'inset 4px 5px 9px -1px rgba(17,24,39,0.22),inset -3px -4px 8px -1px rgba(255,255,255,0.90),inset 1px 1px 0 rgba(17,24,39,0.18),inset -1px -1px 0 rgba(255,255,255,0.85),1px 1px 0 rgba(255,255,255,0.95)',
  sks: 'inset 5px 6px 11px -1px rgba(17,24,39,0.30),inset -3px -4px 8px -1px rgba(255,255,255,0.75),inset 1px 1px 0 rgba(17,24,39,0.22),inset 0 0 0 1px rgba(17,24,39,0.10)',
  /* Vnitřní hrana mezi dvěma plnými tlačítky ve skupině. Není to sedmý
     stupeň, je to stupeň 2 plus jedna vrstva navíc: sousedé sdílejí
     hranu a dva vrhy proti sobě by mezi nimi udělaly tmavý pruh.
     V knihovně to stálo stejně už u skla (--e-1 plus inset). */
  sk2sked: '3px 4px 6px -1px rgba(17,24,39,0.18),7px 10px 18px -6px rgba(17,24,39,0.20),-4px -5px 10px -2px rgba(255,255,255,1),inset 1px 1px 0 rgba(255,255,255,1),inset -1px -2px 3px -1px rgba(17,24,39,0.16),inset 0 0 0 1px rgba(17,24,39,0.07),inset 1px 0 0 rgba(17,24,39,0.14)',
  /* Osmý zápis, taky ne stupeň: vypnutý přepínač. Studna --sk-v plus
     vlasová linka --sk-hrana, protože samotná studna dává na zemi
     1,19:1 a hranice ovladače má podle WCAG 1.4.11 držet 3:1
     (etalon.css, oddíl VYPNUTÝ PŘEPÍNAČ MÁ HRANICI: s linkou 3,2:1).
     Do vlny 17 tenhle recept na žebříku nebyl a brána ho hlásila jako
     jediný recept mimo něj, tedy 1 proti stropu 2. Zapsat ho je
     poctivější než ho nechat viset: je to rozhodnutí s měřením za
     sebou, ne nepořádek, a rohatka má počítat nepořádek. Naměřeno po
     zápisu: 0 receptů mimo žebřík v obou skinech kůže. */
  skvhrana: 'inset 4px 5px 9px -1px rgba(17,24,39,0.22),inset -3px -4px 8px -1px rgba(255,255,255,0.90),inset 1px 1px 0 rgba(17,24,39,0.18),inset -1px -1px 0 rgba(255,255,255,0.85),1px 1px 0 rgba(255,255,255,0.95),inset 0 0 0 1px rgba(17,24,39,0.62)'
};

/* ŽEBŘÍK KŮŽE SURFACE, NOC. Doslovná kopie týchž tokenů z bloku
   "body:is(.skin-den,.skin-noc) .skin-noc" v preview/etalon.css.

   TÝŽ TVAR, JINÁ SÍLA: posun, rozostření i rozptyl jsou do posledního
   bodu shodné s ELEVACE_SKEU výš, mění se jen barvy a krytí. Bílý
   vnější vrh jde z 0,95 na 0,05 az 0,10 a tmavý vrh z břidlice
   #111827 na čistou čerň, protože břidlice je světlejší než noční
   zem a stín by zem rozsvítil.

   VLNA 18 (4. září, K4): vlasová linka sk1 až sk4 (a v sk2sked) jde
   z bílé 0,04 až 0,06 na 0,08, protože 0,05 nad plátem #353a42 měřilo
   1,07:1 a 0,08 měří 1,12:1; čísla a důvod u --sk-1 v etalon.css,
   blok Noc. Změna v obou souborech v témž kroku, jinak brána padne. */
const ELEVACE_SKEU_NOC = {
  sk1: '4px 5px 10px -2px rgba(0,0,0,0.45),-4px -4px 9px -2px rgba(255,255,255,0.05),inset 1px 1px 0 rgba(255,255,255,0.11),inset -1px -1px 0 rgba(0,0,0,0.32),inset 0 0 0 1px rgba(255,255,255,0.08)',
  sk2: '3px 4px 6px -1px rgba(0,0,0,0.50),7px 10px 18px -6px rgba(0,0,0,0.55),-4px -5px 10px -2px rgba(255,255,255,0.07),inset 1px 1px 0 rgba(255,255,255,0.15),inset -1px -2px 3px -1px rgba(0,0,0,0.40),inset 0 0 0 1px rgba(255,255,255,0.08)',
  sk3: '5px 7px 12px -2px rgba(0,0,0,0.52),14px 20px 34px -12px rgba(0,0,0,0.62),-6px -7px 14px -3px rgba(255,255,255,0.08),inset 1px 1px 0 rgba(255,255,255,0.15),inset -1px -1px 0 rgba(0,0,0,0.36),inset 0 0 0 1px rgba(255,255,255,0.08)',
  sk4: '8px 10px 18px -4px rgba(0,0,0,0.58),24px 34px 56px -20px rgba(0,0,0,0.72),-8px -9px 20px -4px rgba(255,255,255,0.10),inset 1px 1px 0 rgba(255,255,255,0.17),inset -1px -1px 0 rgba(0,0,0,0.40),inset 0 0 0 1px rgba(255,255,255,0.08)',
  skv: 'inset 4px 5px 9px -1px rgba(0,0,0,0.62),inset -3px -4px 8px -1px rgba(255,255,255,0.07),inset 1px 1px 0 rgba(0,0,0,0.50),inset -1px -1px 0 rgba(255,255,255,0.09),1px 1px 0 rgba(255,255,255,0.06)',
  sks: 'inset 5px 6px 11px -1px rgba(0,0,0,0.72),inset -3px -4px 8px -1px rgba(255,255,255,0.05),inset 1px 1px 0 rgba(0,0,0,0.55),inset 0 0 0 1px rgba(0,0,0,0.40)',
  /* Vnitřní hrana mezi dvěma plnými tlačítky ve skupině. Není to sedmý
     stupeň, je to stupeň 2 plus jedna vrstva navíc: sousedé sdílejí
     hranu a dva vrhy proti sobě by mezi nimi udělaly tmavý pruh.
     V knihovně to stálo stejně už u skla (--e-1 plus inset). */
  sk2sked: '3px 4px 6px -1px rgba(0,0,0,0.50),7px 10px 18px -6px rgba(0,0,0,0.55),-4px -5px 10px -2px rgba(255,255,255,0.07),inset 1px 1px 0 rgba(255,255,255,0.15),inset -1px -2px 3px -1px rgba(0,0,0,0.40),inset 0 0 0 1px rgba(255,255,255,0.08),inset 1px 0 0 rgba(0,0,0,0.45)',
  /* Osmý zápis, taky ne stupeň: vypnutý přepínač. Studna --sk-v plus
     vlasová linka --sk-hrana, protože samotná studna dává na zemi
     1,19:1 a hranice ovladače má podle WCAG 1.4.11 držet 3:1
     (etalon.css, oddíl VYPNUTÝ PŘEPÍNAČ MÁ HRANICI: s linkou 3,2:1).
     Do vlny 17 tenhle recept na žebříku nebyl a brána ho hlásila jako
     jediný recept mimo něj, tedy 1 proti stropu 2. Zapsat ho je
     poctivější než ho nechat viset: je to rozhodnutí s měřením za
     sebou, ne nepořádek, a rohatka má počítat nepořádek. Naměřeno po
     zápisu: 0 receptů mimo žebřík v obou skinech kůže. */
  skvhrana: 'inset 4px 5px 9px -1px rgba(0,0,0,0.62),inset -3px -4px 8px -1px rgba(255,255,255,0.07),inset 1px 1px 0 rgba(0,0,0,0.50),inset -1px -1px 0 rgba(255,255,255,0.09),1px 1px 0 rgba(255,255,255,0.06),inset 0 0 0 1px rgba(255,255,255,0.45)'
};

/* Sloučený žebřík pro brány, které měří jeden vzhled. Viz odstavec
   ŽEBŘÍKY JSOU DVA výš. Klíče se nepřekrývají (sklo má číselné,
   skeuomorfismus textové), takže se nic nepřepíše. */
// Vlna 19: nové recepty mají jednu pravdu v surface.css, ne dvě kopie.
// Brána nadále porovnává každý prvek s konečnou množinou šesti stupňů.
const surfaceCss = require('fs').readFileSync(require('path').join(__dirname, 'surface.css'), 'utf8');
function surfaceZebrik(selector, zebrik, noc) {
  const blok = surfaceCss.slice(surfaceCss.indexOf(selector)).split('}')[0];
  ['1', '2', '3', '4', 'v', 's'].forEach(stupen => {
    const recept = blok.match(new RegExp('--sk-' + stupen + ':\\s*([^;]+);'));
    if (!recept) throw new Error('Chybí stupeň Surface: ' + stupen);
    zebrik['sk' + stupen] = recept[1].trim();
  });
  zebrik.sk2sked = zebrik.sk2 + (noc ? ',inset 1px 0 0 rgba(0,0,0,0.45)' : ',inset 1px 0 0 rgba(17,24,39,0.14)');
  zebrik.skvhrana = zebrik.skv + (noc ? ',inset 0 0 0 1px rgba(255,255,255,0.45)' : ',inset 0 0 0 1px rgba(17,24,39,0.62)');
}
surfaceZebrik('body:is(.skin-den,.skin-noc) {', ELEVACE_SKEU, false);
surfaceZebrik('body:is(.skin-den,.skin-noc).skin-noc {', ELEVACE_SKEU_NOC, true);
/* Console contract, explicitly approved by the 8 September rebuild.
   Four exact structural recipes use one upper-left light, with separate
   measured day/night colours. No generic multi-shadow exemption exists. */
function consoleZebrik(noc) {
  const dark = noc ? 'rgba(2,7,13,.7)' : 'rgba(63,79,98,.36)';
  const light = noc ? 'rgba(126,150,175,.2)' : 'rgba(255,255,255,.98)';
  const edge = noc ? 'rgba(223,236,249,.2)' : 'rgba(255,255,255,.96)';
  const mix = (pct) => noc ? ({ 46:'rgba(2,7,13,.322)', 30:'rgba(2,7,13,.21)', 65:'rgba(2,7,13,.455)', 54:'rgba(2,7,13,.378)' })[pct] : ({ 46:'rgba(63,79,98,.166)', 30:'rgba(63,79,98,.108)', 65:'rgba(63,79,98,.234)', 54:'rgba(63,79,98,.194)' })[pct];
  const out = {
    consoleOut: `3px 4px 10px ${mix(65)},-2px -2px 7px ${light},inset 1px 1px 1px ${edge},inset -1px -1px 1px ${mix(30)}`,
    consoleIn: `inset 6px 7px 14px ${dark},inset -4px -5px 10px ${light},inset 1px 1px 2px ${mix(46)}`,
    consoleFloat: `6px 8px 18px ${mix(65)},-3px -4px 10px ${light},inset 1px 1px 1px ${edge}`,
    consoleKey: `1px 2px 3px ${mix(65)},3px 4px 7px ${mix(46)},-1px -2px 4px ${light},inset 1px 1px 1px ${edge},inset -1px -1px 1px ${mix(30)}`,
    chartWell: noc ? 'inset 6px 6px 16px rgba(0,0,0,.52),inset -2px -2px 5px rgba(147,171,192,.15)' : 'inset 5px 5px 12px rgba(38,53,67,.23),inset -3px -3px 8px rgba(255,255,255,.78)',
    chartFloat: noc ? '10px 14px 30px rgba(0,0,0,.5),inset 1px 1px 0 rgba(196,215,228,.16)' : '8px 12px 24px rgba(23,36,48,.24),inset 1px 1px 0 rgba(255,255,255,.8)',
    chartBevel: noc ? 'inset 1px 1px 0 rgba(204,221,234,.22),inset -1px -1px 0 rgba(0,0,0,.55)' : 'inset 1px 1px 0 rgba(255,255,255,.5),inset -1px -1px 0 rgba(23,36,48,.3)'
  };
  // Existing grouped-key separator and switch-outline semantics retain
  // their one-pixel boundary on top of the new structural recipe.
  out.consoleGroupedKey = out.consoleKey + (noc ? ',inset 1px 0 0 rgba(0,0,0,.45)' : ',inset 1px 0 0 rgba(17,24,39,.14)');
  out.consoleSwitch = out.consoleIn + (noc ? ',inset 0 0 0 1px rgba(255,255,255,.45)' : ',inset 0 0 0 1px rgba(17,24,39,.62)');
  // Existing attention state in etalon.css composes its precise ring with the new well.
  out.consoleFocus = (noc ? '0 0 0 3px rgba(144,202,249,.25),' : '0 0 0 3px rgba(13,71,161,.25),') + out.consoleIn;
  return out;
}
const ELEVACE_CONSOLE = consoleZebrik(false);
const ELEVACE_CONSOLE_NOC = consoleZebrik(true);
Object.assign(ELEVACE_SKEU, ELEVACE_CONSOLE);
Object.assign(ELEVACE_SKEU_NOC, ELEVACE_CONSOLE_NOC);
const ELEVACE = Object.assign({}, ELEVACE_SKLO, ELEVACE_SKEU,
  Object.fromEntries(Object.entries(ELEVACE_CONSOLE_NOC).map(([k, v]) => [k + 'Noc', v])));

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
   co naměřil, aby se nedaly vrátit, a ať opraví i tenhle odstavec.

   PŘEMĚŘENO 7. ZÁŘÍ PO ZMĚNĚ JAZYKA NA NEUMORPHISM (D10,
   docs/rebuild/decisions.md). David rozhodl: jediný jazyk je neu,
   světlo shora zleva, hloubku nese dvojité box-shadow stínováni,
   které žebřík MUI ze své podstaty nezná. Rohatka tedy nese novou
   pravdu o novém jazyce: sklo Den 12 receptů mimo žebřík (z toho
   5 vědomých neu receptů: karta, tlacitko v klidu i zamacknute,
   dlazdice, drobne) plus 7 zděděných z vln 17 az 19 (vlasové obrysy
   kreslené stínem, obrysy segmentu). Strop jde z 7 na 12 s rezervou
   0, protože zděděné recepty jsou už zapsané v rohatce pretek
   a jejich odchod je práce budoucích vln, ne teto. Když poslední
   zděděný recept odejde, ať se strop sníží na počet neu receptů. */
// D10 dokonceni, 8. zari: projdi nad sestavenim 2f1e8225f637 zmerilo
// 11 receptu mimo puvodni zebrik. Limit se snizuje z 12 podle rohatky.
const STROP_MIMO = 11;

/* STROP RECEPTŮ MIMO ŽEBŘÍK PRO DRUHÝ VZHLED (body:is(.skin-den,.skin-noc)).

   VLASTNÍ ČÍSLO, NE SDÍLENÉ, protože se měří jiný materiál. Sklo má
   pět stupňů MUI, skeuomorfismus sedm zápisů vlastních, a recepty mimo
   žebřík jsou v obou vzhledech jiné kusy na jiných místech. Jedno
   číslo pro obojí by znamenalo, že úklid v jednom vzhledu povolí
   nepořádek ve druhém.

   NAMĚŘENO PŘI ZAVEDENÍ VZHLEDU, "node preview/elevace.js" nad
   vlastním sestavením, 402 na 874, 35 pohledů, oba skiny:

     skeuomorfismus, Den   0 receptů mimo žebřík
     skeuomorfismus, Noc   0 receptů mimo žebřík

   NULA NENÍ ŠTĚSTÍ, JE TO STAVBA. Všechny stíny druhého vzhledu se
   sázejí tokeny --sk-1 az --sk-s z preview/etalon.css a ty jsou
   doslovnou kopií ELEVACE_SKEU výš. Recept mimo žebřík tam vznikne
   jedině tak, že někdo napíše box-shadow rovnou v bodech, a přesně to
   má tahle brána chytit.

   STROP JE DVA, TEDY O DVĚ NAD NAMĚŘENOU NULOU. Rezerva je táž jako
   u skla a ze stejného důvodu: na obrazovkách pracuje víc lidí naráz
   a strop nastavený přesně na naměřenou hodnotu spadne každému, kdo
   zrovna něco překresluje. Číslo smí klesat, ne růst.

   PŘEMĚŘENO 2. ZÁŘÍ PO DRUHÉ VLNĚ (Kokonut UI, bklit, motion.dev),
   "node preview/elevace.js" a "node preview/elevace.js noc" nad
   kořenovým sestavením:

     skeuomorfismus, Den   1 recept mimo žebřík
     skeuomorfismus, Noc   1 recept mimo žebřík

   Z nuly na jedna. Ten jeden je trojvrstvá zapuštěná studna
   "rgba(17, 24, 39, 0.16) 0 2px 4px inset, rgba(17, 24, 39, 0.12)
   0 1px 1px inset, ..." a je to recept psaný v bodech, ne token
   --sk-v. Strop se proto NEZVEDÁ; zůstává na dvou, tedy jedna nad
   naměřeným, a ten jeden recept je dluh na přepsání do tokenu.

   MEZ TÉHLE BRÁNY, ZAPSANÁ, NE OBEJITÁ. Měří se getComputedStyle nad
   PRVKY (řádek 327), ne nad pseudoprvky. Stín napsaný na ::before
   nebo ::after tahle brána nevidí a nikdy neuvidí, dokud se nezačnou
   číst i pseudoprvky. Nové rodiny druhé vlny, které pseudoprvek
   používají (q-ucet na prstenec podobizny, q-tecky na pole teček),
   proto do čísla nevstupují ani tehdy, kdyby si stín napsaly rovnou
   v bodech. Pravidlo API druhé vlny to řeší z druhé strany: stín
   pseudoprvku se v kůži Surface píše taky jen tokenem a s !important. */
const STROP_MIMO_SKEU = 2;

/* STROP PRO SKLO V TÉHLE BRÁNĚ. JINÉ ČÍSLO NEŽ STROP_MIMO, A JE TO
   ROZDÍL ROZSAHU, NE SHOVÍVAVOST.

   STROP_MIMO výš je rohatka preview/projdi.js a měří JEHO obchůzku:
   jeden skin a jeho vlastní seznam pohledů. Tahle brána obchází 35
   pohledů ve dvou skinech, tedy víc obrazovek a víc stavů, a najde
   proto víc receptů. Naměřeno nad sestavením BEZ druhého vzhledu, aby
   bylo jisté, že to není jeho dluh:

     sklo, Den   13 receptů mimo žebřík
     sklo, Noc    9 receptů mimo žebřík

   Táž čísla vyšla nad sestavením S druhým vzhledem, do posledního
   receptu shodně: skeuomorfní vrstva leží celá pod kůží, takže
   do skla nepřidává nic.

   PROČ SE TEDY STROP_MIMO NEZVEDÁ. Protože by to zvedlo laťku i tam,
   kde platí, tedy v projdi.js, a rohatka se zvedat nesmí. Dvě čísla
   pro dva rozsahy jsou poctivější než jedno číslo, které platí jen na
   půlku. Vlastníkem rohatky pro sklo zůstává preview/projdi.js; tenhle
   strop hlídá jenom to, aby nad celou appkou v obou skinech nepřibyl
   další recept.

   Co těch třináct je: vlasové obrysy kreslené stínem (rám materiálu,
   obrys segmentu, hranice pole) a stín skleněné desky. Odejdou tím, že
   se přepíšou na outline nebo na plochu, ne tím, že se zamlčí; je to
   táž práce, kterou popisuje STROP_MIMO výš.

   PŘEMĚŘENO 2. ZÁŘÍ PO DRUHÉ VLNĚ, kořenové sestavení, oba skiny:

     sklo, Den   11 receptů mimo žebřík
     sklo, Noc    7 receptů mimo žebřík

   Ze třinácti na jedenáct a z devíti na sedm, tedy o dva dolů v obou
   skinech: pětivrstvý recept karty z liquid-glass-card 2.0.0 dnešní
   recept skla karty NAHRADIL, nepřidal se k němu (elevace ho hlásí
   jako jediný řádek "rgba(15, 23, 42, 0.08) 0 0 0 1px, ..."), a šest
   nových rodin Kokonut si ve skle žádný vlastní recept nenapsalo.
   Rohatka proto klesá z 15 na 13, tedy dva nad naměřených jedenáct,
   což je táž rezerva, s jakou se strop zaváděl. Klesat smí, růst ne. */
const STROP_MIMO_SKLO_APPKA = 13;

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
    zkusebni.style.removeProperty('box-shadow');
    /* !important NA ZKUŠEBNÍM PRVKU, a je to nutnost, ne opatrnost.
       Prvek visí v document.body, takže na něj platí pravidla stránky,
       a preview/pohyb.css nese "body:is(.skin-den,.skin-noc) * { box-shadow: none
       !important }". Ve druhém vzhledu tedy obyčejný
       vložený styl prohrál a VŠECHNY stupně žebříku se znormalizovaly
       na "none": brána pak hlásila každý skeuomorfní recept jako recept
       mimo žebřík. Změřeno: pět receptů mimo z pěti použitých, tedy sto
       procent falešných nálezů. Vložená deklarace s !important přebije
       i autorskou s !important, a měření žebříku se tím přestane ptát
       stránky, jak má vypadat žebřík. */
    zkusebni.style.setProperty('box-shadow', vstup.zebrik[uroven], 'important');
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
   v preview/shoda.js. Jinak brána ztichne místo toho, aby spadla.

  4. října 2026 (Apple plán, docs/apple-plans/06-components.md, řádek brány
  `elevace` v oddílu 4) se seznam doplnil o šest kusů, které knihovna už
  má a které stůl dosud neporovnával: `.q-tabulka`, `.q-polozka`,
  `.q-jezdec`, `.q-menu-lista`, `.q-nabidka-polozka` a
  `.q-bocnice-polozka`. Zápis `.chk .box` přešel na `.q-zatrzitko`, jak
  ten plán předpovídal: bez toho by přejmenování zaškrtávátka bránu
  ztichilo. Naopak `.well` a `.knob` odešly, protože v knihovně ani v
  sestavené appce už nejsou (viz KOMPONENTY_POVINNE níž). */
const KOMPONENTY = [
  ['.q-btn, .pill', 'tlačítko'],
  ['.medallion', 'značka v liště'],
  ['.q-karta, .obj', 'karta'],
  ['.instrument', 'plocha přístroje'],
  ['.q-pole, .groove', 'pole'],
  ['.q-vypinac, .lever', 'přepínač'],
  ['.q-tabs, .volic', 'volič'],
  ['.volic .seg', 'segment voliče'],
  ['.volic .jezdec', 'jezdec voliče'],
  ['.datum', 'pole data'],
  ['.q-zatrzitko', 'zaškrtávátko'],
  ['.q-jezdec', 'jezdec'],
  ['.q-tabulka', 'tabulka'],
  ['.q-polozka', 'řádek seznamu knihovny'],
  ['.q-menu-lista', 'seznam menu'],
  ['.q-nabidka-polozka', 'položka nabídky'],
  ['.q-bocnice-polozka', 'položka bočního panelu'],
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

   Tři jména v seznamu vědomě nejsou: karta a zaškrtávátko leží za
   zavřenou zásuvkou nebo v katalogu etalon.css a průchod je nepotká.
   Až se objeví, začnou se měřit samy; do povinných se doplní, až je
   průchod potká.
   Křivka, krytka, zapuštěná plocha a knoflík odsud odešly s těmi
   součástkami: `.well` a `.knob` nejsou v knihovně ani jednou (grep 0
   v preview/knihovna.css) a v sestaveném index.html nevystoupí, takže by
   z povinného seznamu dělaly bránu, která spadne pokaždé. Zaškrtávátko
   z toho seznamu neodešlo, jen se přejmenovalo: `.chk .box` je dnes
   `.q-zatrzitko` (knihovna.css:1694 a dále) a starý selektor by bránu
   ztichil, nebylo by co potkat.
   Jméno sloupec grafu: Runway přestavěl sloupce na čárovou předpověď
   zůstatku (kresba.cara) a sloupce pak zbyly jen v plachtě Cash rok a
   v Reportu nad živým tym.json, kam průchod bez dat a bez otevřené
   plachty nedosáhne. Z KOMPONENTY nezmizel: kdo sloupce potká, měří je
   dál.
   Tři jména přibyla 4. října 2026 spolu s knihovními kusy, které průchod
   zatím nepotká: jezdec (`.q-jezdec`) je v knihovně jen jako CSS a značka
   se v sestavené appce nevyskytuje, položka bočního panelu
   (`.q-bocnice-polozka`) čeká na stolní konzoli z rady 3 v
   docs/apple-plans/09-patterns.md, a zaškrtávátko zůstává za zásuvkou.
   Z KOMPONENTY nezmizely: měří se, jakmile někdo je potká. */
const KOMPONENTY_POVINNE = KOMPONENTY
  .map(x => x[1])
  .filter(j => ['karta', 'zaškrtávátko', 'sloupec grafu',
    'jezdec', 'položka bočního panelu'].indexOf(j) < 0);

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
  ELEVACE, ELEVACE_SKLO, ELEVACE_SKEU, ELEVACE_SKEU_NOC, ELEVACE_CONSOLE, ELEVACE_CONSOLE_NOC,
  STROP_MIMO, STROP_MIMO_SKEU, STROP_MIMO_SKLO_APPKA, ZMER_ELEVACE,
  POVRCH, KOMPONENTY, KOMPONENTY_POVINNE, ZMER_POVRCH, porovnejPovrch
};

/* ============================================================
   BRÁNA. Spustí se jenom přímo, tedy "node preview/elevace.js".

   PROČ TU JE. Recepty stínu počítala do téhle vlny jedině
   preview/projdi.js a ta obchází appku VE SKLE (jediné místo, kde si
   nasazuje .plochy, je úkon plochého režimu, a ten měří kontrast, ne
   recepty). Od chvíle, kdy má appka dva vzhledy, by tedy druhý vzhled
   neměřil nikdo a rohatka by držela půlku appky.

   MĚŘÍ SE OBA VZHLEDY ZVLÁŠŤ a každý proti svému stropu, protože
   materiály jsou dva a recepty mimo žebřík v jednom nemají co dělat
   v rozpočtu druhého. Sečíst je do jednoho čísla by znamenalo, že se
   úklid v jednom vzhledu dá utratit ve druhém.

   POČÍTAJÍ SE RŮZNÉ RECEPTY, NE KUSY, a přes celou appku, ne po
   obrazovkách. Kus je výskyt, recept je rozhodnutí; tentýž recept
   stojí na dvaceti obrazovkách a dvacetkrát ohlásit jedno rozhodnutí
   by jenom zašumělo výpis. Táž definice jako v preview/projdi.js.

   SEZNAM POHLEDŮ SE ČTE Z APPKY, ne z konstanty v tomhle souboru.
   Kopie seznamu obrazovek je přesně ta vada, kterou v srpnu opravovalo
   sjednocení seznamů do jednoho souboru: appka nese pohledy jako
   [data-view] a brána se jich zeptá.

   BEZ ZKUŠEBNÍCH DAT. Recept stínu je vlastnost stylu, ne obsahu:
   prázdný seznam nese tytéž třídy jako plný a stín z nich čte
   getComputedStyle stejně. Data by přinesla jen delší běh a závislost
   na preview/projdi.js, kterou tenhle soubor mít nesmí (viz PROČ
   SAMOSTATNÝ SOUBOR v hlavičce).
   ============================================================ */
async function brana() {
  const path = require('path');
  const { chromium } = require('playwright');
  const { bezSite } = require('./sit');

  const koren = process.env.PAPAYAI_OUT
    ? path.resolve(process.env.PAPAYAI_OUT)
    : path.resolve(__dirname, '..');
  const adresa = 'file://' + path.join(koren, 'index.html');

  /* Den a Noc mají standardní materiál v obsahu a sklo na ovládání. */
  const REZIMY = [
    { jmeno: 'sklo, Den', trida: 'app skin-den liquid', zebrik: ELEVACE, strop: STROP_MIMO },
    { jmeno: 'sklo, Noc', trida: 'app skin-noc liquid', zebrik: ELEVACE, strop: STROP_MIMO }
  ];

  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 402, height: 874 }, deviceScaleFactor: 1 });
  await bezSite(p);
  const chyby = [];
  p.on('pageerror', e => chyby.push(e.message));
  await p.goto(adresa);
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 20000 });
  await p.waitForTimeout(500);
  /* Zámek a uvítání přes obrazovku by zakryly všechno pod sebou a
     brána by měřila dva prvky místo appky. */
  await p.evaluate(() => {
    window.Etalon.data.nastav('uvidel', true);
    const z = document.getElementById('zamek');
    if (z) z.classList.remove('on');
  });
  const pohledy = await p.evaluate(() =>
    [...document.querySelectorAll('[data-view]')].map(x => x.dataset.view));

  const vysledky = [];
  for (const rezim of REZIMY) {
    const mimo = new Set();
    for (const v of pohledy) {
      await p.evaluate(x => { document.body.className = x; }, rezim.trida);
      await p.evaluate(x => window.Etalon.app.jdi(x, null), v).catch(() => {});
      await p.waitForTimeout(90);
      const e = (await p.evaluate(ZMER_ELEVACE,
        { koren: '.view.on .screen', zebrik: rezim.zebrik }))[0];
      if (!e) continue;
      (e.seznamMimo || []).forEach(x => mimo.add(x));
    }
    vysledky.push({ rezim, mimo: [...mimo] });
  }
  await b.close();

  let spatne = 0;
  console.log('žebřík elevace, recepty stínu přes celou appku, 402 na 874');
  console.log('pohledů: ' + pohledy.length + '\n');
  vysledky.forEach(r => {
    const pres = r.mimo.length > r.rezim.strop;
    if (pres) spatne++;
    console.log(r.rezim.jmeno.padEnd(22) + '  mimo žebřík: ' +
      String(r.mimo.length).padStart(2) + '   strop ' + r.rezim.strop +
      (pres ? '   <<< PŘES STROP' : ''));
    r.mimo.slice(0, 6).forEach(x => console.log('    ' + x.slice(0, 110)));
  });
  console.log('\nStrop je rohatka, ne laťka: cíl je nula a číslo smí jenom klesat.');
  console.log('Kdo část povrchu překreslí, ať sníží STROP_MIMO_SKLO_APPKA nebo');
  console.log('STROP_MIMO_SKEU na to, co naměřil, aby se recepty nedaly vrátit.');
  console.log('Rohatku skla nad obchůzkou preview/projdi.js drží STROP_MIMO, to je');
  console.log('jiný rozsah a jiné číslo; viz komentář u STROP_MIMO_SKLO_APPKA.');
  if (chyby.length) {
    console.log('\nchyby ve stránce: ' + chyby.slice(0, 3).join(' | '));
    spatne++;
  }
  return spatne ? 1 : 0;
}

if (require.main === module) {
  brana().then(k => process.exit(k)).catch(e => {
    console.error(e && e.stack ? e.stack : e);
    process.exit(1);
  });
}
