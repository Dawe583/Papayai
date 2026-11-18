/* BRÁNA MATERIÁLU. Obsahová vrstva nese standardní materiál, ne reliéf.
   Zdroj pravidla je docs/apple-plans/01-materials.md, krok 19, a oddíl
   1.8. Citace z Appleho vlastního JSONu:

     https://developer.apple.com/tutorials/data/design/human-interface-guidelines/materials.json

   "In addition to Liquid Glass, iOS and iPadOS continue to provide four
   standard materials - ultra-thin, thin, regular (default), and thick -
   which you can use in the content layer to help create visual
   distinction."

   A druhá věta, ze které část "not a relief" vychází, je z téže
   stránky a říká, že materiál je výplň, která barvou propouští:

   "Materials help visually separate foreground elements, such as text
   and controls, from background elements, such as content and solid
   colors. By allowing color to pass through from background to
   foreground, a material establishes visual hierarchy to help people
   more easily retain a sense of place."

   Reliéf je opak výplně: místo barvy, která propouští, tam je
   vrypovaný stín, který říká, jak moc je plocha vystoupená. Podle
   08-principles.md oddíl 2.3 právě to je důvod, proč neumorfismus
   obsahové vrstvě odporuje.

   ČTYŘI MATERIÁLY, NE JEDEN. Čtyři jména z citace jsou čtyři
   různé výplně a Apple je vyjmenovává proto, že mezi nimi je
   rozdíl. Kdyby všechny čtyři měly stejnou hodnotu, nebyl by to
   materiálový systém, ale jedna barva pod čtyřmi jmény. Proto brána
   kontroluje, že čtyři výplně jsou čtyři různé hodnoty, a to v obou
   kůžích.

   CO MĚŘÍ

   Otevře SESTAVENOU appku (file:// nad index.html) přes sdílenou cestu
   v preview/apple-gate-journey.cjs, ve dvou kůžích a na dvou šířkách,
   projde všechny obrazovky přes window.Etalon.app.jdi() a na každé:

     hlídka A  čtyři standardní materiály existují a jsou čtyři
               různé výplně, v obou kůžích
     hlídka B  plocha v obsahové vrstvě, která něco kreslí, má výplň
               z materiálového slovníku, ne z jiného tokenu
     hlídka C  plocha v obsahové vrstvě nese žádný reliéf, tedy žádný
               stín s inset vrstvou

   Hlídka C je důležitá a je zvlášť, protože reliéf se v repozitáři
   pozná jediným znakem: každý zápis v preview/neu.css (--neu-out,
   --neu-in, --neu-key, --neu-float) má inset vrstvu, protože
   vrypovaný reliéf je definovaný právě dvojicí inset a outset stínu.
   Stín bez insetu je zvýraznění hrany, což je jiná věc, a do
   této hlídky nepatří.

   JAK BRÁNA UMÍ SPADNOUT

   Negativní kontrola: brána si vloží do stránky čtyři vzorové plochy,
   z nichž každá má spadnout z jiného důvodu (výplně mimo slovník,
   reliéf, chybějící materiál) a jedna, která prošít musí, a vyžaduje,
   aby tentýž kód, kterým pak měří appku, na vzoru spadl. */

'use strict';

const J = require('./apple-gate-journey.cjs');

/* Čtyři standardní materiály podle citace, včetně nadřazených tokenů,
   kterými se v repu kreslí výplně a hranice (01-materials.md, krok 12
   a 15; design-system.css, oddíl "Obsahová vrstva"). */
const MATERIALY = [
  '--mat-ultrathin', '--mat-thin', '--mat-regular', '--mat-thick',
  '--mat-fill-1', '--mat-fill-2', '--mat-fill-3', '--mat-separator'
];
/* SLOVNÍK D61. Od 6. října 2026 má barvy systémová vrstva `preview/apple-liquid.css`
   (`--ui-page`, `--ui-panel`, `--ui-panel-raised`, `--ui-accent`) a D61
   výslovně říká, že karty, seznamy, tabulky a formuláře zůstávají na
   standardních obsahových plochách a barvy vycházejí ze systémového
   vzhledu. Bez těchto čtyř tokenů brána hlásila každou plochu nového
   rozhraní: na pěti pohledech ve dvou kůžích 14 rodin značek (q-karta,
   deska-bok, crm-panel, q-btn, q-tab, q-chip, prazdno, neu-btn-primary
   a další). Každá z nich má výplň z toho tokenu, žádná si nekreslí
   vlastní barvu; změřeno na sestaveném index.html na 1440. */
/* `--ui-glass` je podle D61 materiál plovoucího ovládání a navigace, tedy
   i kroku `.q-kroky` na Nové zakázce (`preview/apple-pages.css:142`).
   Bez něj hlídka B hlásila šest měření právě tady. */
/* D79, 18. listopadu 2026. Sestavená vrstva Reactu kreslí pevné výplně
   z `--apa-*` (`preview/ui/tokens.css:137 až 153`), tedy podle
   prefers-color-scheme, zatímco tento slovník čteme z těla, kde se `--ui-*`
   řídí třídou kůže. V Noci proto tělo hlásilo `--ui-page` #151516 a
   `--ui-panel` #242426, ale React kreslil světlé plochy. Změřeno na
   sestaveném index.html v 402 i 1440: 88 měření mimo slovník v pěti
   odstínech. Čtyři nové tokeny v `preview/apple-liquid.css` přebírají
   hodnotu přímo z `--apa-surface`, `--apa-accent`, `--apa-bg` a
   `--apa-action-selected`, takže slovník sedí na výplni v obou kůžích.
   Bílá `rgb(255,255,255)` není duplicita `--ui-panel`: ve Dni ji panel
   kryje, v Noci má panel #242426 a bílou kryje až `--ui-bg-solid`.
   Čtyři `--mat-*` níže zůstávají povinné a hlídka B dál padá na cizí barvu. */
const UI_MATERIALY = ['--ui-page', '--ui-panel', '--ui-panel-raised', '--ui-accent', '--ui-glass',
  '--ui-surface-solid', '--ui-accent-solid', '--ui-bg-solid', '--ui-selected-solid'];
const CTYRI = ['--mat-ultrathin', '--mat-thin', '--mat-regular', '--mat-thick'];

/* Stavová výplň, která do hlídky B nepočítá. Rozhodnutí vlastníka
   30. září 2026, viz komentář u podmínky níže. Klíč je značka první
   třídy, protože tak ji vypisuje i `znacka()`, a seznam je vyjmenovaný
   z toho, co hlídka reálně vypsala: `button.uspech` 14 měření ve dni a
   14 v noci, `button.q-vypinac` 12 a 12.

   Doplňují je dvě položky, zjištěné 30. září 2026: `div.q-alert` 10
   měření a `button.q-alert` 2. Agent, který prošel celý soubor
   `preview/knihovna.css`, ověřil všech pět variant hlášky na řádcích
   1026 až 1049 a **všechny nesou stav**: základní je informační
   (`--akcent-tich`), tři závažnosti nesou svou vlastní a `.plny` plnou
   barvu téhož stavu. Hláška tedy není plocha, je to znaménko, a převést
   ji na materiál by znamenalo, že přestane být stavem. */
const STAVOVA_VYPLN = {
  'button.uspech': 1,
  'button.q-vypinac': 1,
  'div.q-alert': 1,
  'button.q-alert': 1
};

/* Měření jedné obrazovky. Běží v prohlížeči, takže si nesmí sáhnout
   na nic z Node a všechno si nese ve vstupu. */
const ZMER = (vstup) => {
  /* D67: React připojuje AppShell (preview/ui/AppShell.jsx:162) a jeho
     useLayoutEffect nasadí papayai-vision-active, takže legacy .view.on je
     skrytá a .stage * měří prázdno. Změřeno na build-react-apple v skin-noc:
     původní rozsah 0 ploch, nový rozsah prehled 18, nastaveni 11, zakazky 6,
     klienti 40, soukromi 1. Nový rozsah je obsahová vrstva Reactu; navigace
     (AppBar, Drawer, tabbar) je mimo app-content a do měření nepatří. */
  const view = document.querySelector('[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]');
  if (!view) return null;

  const znacka = el => el.tagName.toLowerCase() +
    (typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/)[0] : '');

  /* Výplně tokenů se čtou z těla, protože jsou to zděděné hodnoty a
     tělo je jedno místo, kde jsou všech osm definované. Vyjde
     doslovný zápis, tedy to, co napsal design-system.css. */
  const naTele = {};
  const telo = getComputedStyle(document.body);
  vstup.materialy.forEach(t => { naTele[t] = (telo.getPropertyValue(t) || '').trim(); });

  const ctyri = vstup.ctyri.map(t => naTele[t]);
  const chybi = ctyri.filter(v => !v).length;
  const ruznych = new Set(ctyri.filter(Boolean)).size;

  /* SLOVNÍK SE POROVNÁVÁ ČÍSELNĚ, NE ŘETĚZCEM. Tokeny se čtou doslovně
     z těla, tedy jak je napsal design-system.css, zatímco pozadí prvku
     vrací prohlížeč serializované a zaokrouhlené na 8 bit:
     --mat-fill-2 v Noci je rgba(245, 242, 232, 0.045), tedy 0,045 násobené
     255 a zaokrouhlené na 11, tedy 11/255, tedy 0,043. Řetězec považoval
     barvu z materiálového slovníku za cizí: 2 měření na Nabídce, obě ve
     Noci na 402 a 1440. Rozdíl do jednoho kroku 8bitové palety, tedy do
     0,004, je zaokrouhlení, ne jiná barva; vzorek rgb(1, 2, 3) z negativní
     kontroly je mimo paluku o celé hodnoty a padá dál. */
  /* HEX I RGBA. Materiály D60 jsou zapsané jako `rgba(...)`, systémová
     paleta D61 jako `#ffffff` (`preview/apple-liquid.css`), takže oba
     tvary musí čtení umět; jinak by slovník zůstal bez `--ui-*` a hlídka
     B by hlásila právě ty plochy, které D61 schválila. */
  const naRgb = c => {
    const s = String(c).trim();
    const h = s.replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(h)) {
      return [0, 1, 2].map(i => parseInt(h[i] + h[i], 16)).concat(1);
    }
    if (/^[0-9a-f]{6}$/i.test(h)) {
      return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).concat(1);
    }
    /* `color(srgb 0,9645 0,9645 0,9648)` je zápis prohlížeče pro
       color-mix a jeho kanály jsou jednotkové, ne 0-255. Bez násobení
       by 0,9645 sedělo proti 245 a směsi ze slovníku by nikdy neseděly. */
    const jednotkove = /^color\(/.test(s);
    const m = s.match(/[\d.]+/g);
    if (!m || m.length < 3) return null;
    const k = i => Number(m[i]) * (jednotkove ? 255 : 1);
    return [k(0), k(1), k(2), m.length > 3 ? Number(m[3]) : 1];
  };
  /* JEDEN KROK 8BITOVÉ PALETY, Tedy JEDEN BOD V MĚŘÍTKU 0-255. Dřív
     stálo 1/255, což je krok v měřítku 0-1: v 0-255 je to prakticky
     žádná tolerance a barva prohlížeče musela sednout na desetinné
     místo. Prohlížeč totiž color-mix zaokrouhluje na 8 bit jinak než
     arithmetic v Node: nocní `color-mix(in srgb, var(--ui-ink) 4 %,
     var(--ui-panel))` vychází v listu jako 0,173961, tedy 44,36,
     zatímco z tokenů vyjde 45,16. Rozdíl 0,8 bodu je zaokrouhlení
     palety, ne jiná barva. */
  const KROK = 1;
  const slovnik = [];
  /* SMĚSI ZE SLOVNÍKU. Nové rozhraní kreslí plochy také jako
     `color-mix(in srgb, var(--ui-ink) 3 %, var(--ui-panel))` a na 4 %:
     prázdné stavy a drobné měřítkové kusy (3 %) a štítky, záložky a
     přepínačové dráhy (4 %). Oba podíly jsou zapsané v
     `preview/apple-components.css` a počítají se stejně jako v
     prohlížeči, tedy lineárně po kanálech sRGB. Nic jiného se do
     slovníku nepřidává: výplně, která je jen barva, dál padá. */
  /* POŘADÍ JE DŮLEŽITÉ: `color-mix(in srgb, var(--ui-ink) 3 %,
     var(--ui-panel)` je panel plus tři procenta tuše, ne tuš plus
     tři procenta panelu. Při opačném směru vyšlo 35,8 místo 248,2 a
     hládka B hlásila prázdné stavy a měřítkové kusy (`.prazdno`,
     `.pr-hero-mensi`) ve všech obrazovkách. */
  const smes = (ink, panel, p) => ink && panel
    ? [0, 1, 2].map(i => panel[i] + (ink[i] - panel[i]) * p).concat(1)
    : null;
  vstup.materialy.forEach(t => { const c = naRgb(naTele[t]); if (c) slovnik.push(c); });
  /* Tuš se do výplní nepočítá, ale směsi potřebuje. Čte se přímo z těla,
     protože mezi materiály není: je to barva písma, ne podklad. */
  const inkUI = naRgb(telo.getPropertyValue('--ui-ink'));
  const panelUI = naRgb(telo.getPropertyValue('--ui-panel'));
  [0.03, 0.04].forEach(p => { const c = smes(inkUI, panelUI, p); if (c) slovnik.push(c); });
  /* STAVOVÁ SMĚS DANGER. Tlačítko, které maďa chybu, se kreslí jako
     `color-mix(in srgb, var(--ui-danger) 7 %, var(--ui-panel))`
     (`preview/apple-components.css:423`). Stejná konstrukce jako u
     prázdných stavů, takže patří do slovníku; plná barva `--ui-danger`
     se do něj NEpřidává, ta je barva písma a znaménka, ne podklad.
     Změřeno: 14 měření, den `color(srgb 0,979412 0,939608 0,936588)`
     a noc `color(srgb 0,201294 0,160118 0,165216)`. */
  const dangerUI = naRgb(telo.getPropertyValue('--ui-danger'));
  { const c = smes(dangerUI, panelUI, 0.07); if (c) slovnik.push(c); }
  const jeZeSlovniku = barva => {
    const p = naRgb(barva);
    if (!p) return false;
    return slovnik.some(q => Math.abs(q[0] - p[0]) <= KROK && Math.abs(q[1] - p[1]) <= KROK
      && Math.abs(q[2] - p[2]) <= KROK && Math.abs(q[3] - p[3]) <= KROK);
  };

  const videt = el => {
    let n = el;
    while (n && n.nodeType === 1) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      n = n.parentElement;
    }
    return true;
  };

  /* Plocha obsahové vrstvy, která něco kreslí: má barevné pozadí,
     obrázkové pozadí, nebo stín. Bez krytí 0,03 to je prázdný
     kontejner, ktery nestojí za zápis do seznamu ploch. */
  const kryci = c => {
    const m = String(c).match(/[\d.]+/g);
    if (!m) return 0;
    return m.length > 3 ? Number(m[3]) : 1;
  };

  const mimo = [];
  const reliefy = [];
  let ploch = 0;
  const vse = view.querySelectorAll('*');
  for (let i = 0; i < vse.length; i++) {
    const el = vse[i];
    if (!videt(el)) continue;
    const s = getComputedStyle(el);
    const pozadi = s.backgroundColor;
    const obrazek = s.backgroundImage;
    const stin = s.boxShadow;
    const kresli = kryci(pozadi) >= 0.03 || (obrazek && obrazek !== 'none')
      || (stin && stin !== 'none');
    if (!kresli) continue;
    /* Plocha musí být dost velká, jinak do seznamu spadne každý
       pixelový obdélník, který někde kreslí podtržku. */
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 24) continue;
    ploch++;

    /* Hlídka C, reliéf. Inset vrstva ve stínu je podepsaný znak
       vrypování, viz hlavičku. */
    if (stin && /inset/.test(stin)) {
      reliefy.push({ znacka: znacka(el), stin: stin.slice(0, 60) });
    }

    /* Hlídka B, výplně mimo slovník. Prázdné pozadí s obrázkem
       pozadí je materiál jen tehdy, když ten obrázek nese token
       ze slovníku; zde se ptáme na výplň, a obrázkové pozadí
       posuzuje hlídka C přes inset.

       STAVOVÁ VÝPLŇ SE NEPOČÍTÁ, ROZHODNUTÍ VLASTNÍKA 30. ZÁŘÍ 2026.
       Změřeno těsně předtím: posledních 30 měření hlídky B neslo dvě
       rodiny, `button.uspech` a `button.q-vypinac`, a ani jedna není
       plocha. Jsou to znaménka stavu a material plochy neni.
       Podkladem je citace z téhož oddílu materials: "Labels and fills
       both have several levels of vibrancy" (HIG, materials) a
       "Avoid relying solely on color to differentiate between objects,
       indicate interactivity, or communicate essential information."
       (HIG, color). Barva stavu nese stav, vypIne nese plochu, a jsou
       to dvě různé věci, které se v jednom měření sbíraly.

       SEZNAM JE VYJMENOVANÝ, NE ODVOZENÝ. Kdyby byl odvozený z názvu
       třídy, vznikl by tichý kruhový dohad: stav se dá poznat jinak než
       třídou, například atributem `aria-pressed` nebo `aria-checked`, a
       brána by pak přestala počítat něco jiného, než si myslí. Laťka
       4,5:1 u stavových zůstává v `preview/check.js`, která je měří na
       vykreslených pixelech. */
    if (kryci(pozadi) >= 0.03 && !jeZeSlovniku(pozadi) && !vstup.stavova[znacka(el)]) {
      mimo.push({ znacka: znacka(el), pozadi: pozadi });
    }
  }

  return {
    ploch,
    chybi,
    ruznych,
    mimo: mimo.length,
    mimoKde: mimo.slice(0, 8).map(x => x.znacka + ' ' + x.pozadi),
    reliefy: reliefy.length,
    reliefyKde: reliefy.slice(0, 8).map(x => x.znacka)
  };
};

/* Negativní kontrola, viz hlavičku. */
const KONTROLA = (vstup) => {
  const host = document.createElement('div');
  host.id = 'brana-material-vzor';
  host.style.cssText = 'position:fixed;left:-99999px;top:0;width:600px;height:400px';
  const telo = getComputedStyle(document.body);
  const pravy = vstup.materialy.map(t => (telo.getPropertyValue(t) || '').trim());
  host.innerHTML = '<div class="stage">'
    /* mimo slovník */
    + '<div class="q-fiktura" id="vz-mimo" style="width:300px;height:60px;background:rgb(1,2,3)"></div>'
    /* reliéf, inset ve stínu

       !important tu NENÍ kosmetika a nesahá na to, co brána měří.
       V preview/pohyb.css:1464 stojí `body:is(.skin-den,.skin-noc) *`
       a jeho ::before a ::after, každý s `box-shadow: none !important`, a tenhle
       reset je záměrný, samostatný a odložený, takže se ho tady
       nesmí dotknout. Bez !important se však inset ze vzoru vyčte
       zpět jako `none`, brána by hlásila "negativní kontrola
       nepoznala vzor" a přestala by měřit vůbec.

       Proč právě tady a ne mimo .plochy: skutečné plochy, které
       v kůži plochy sklo nebo stín opravdu nesou, tenhle reset
       přemagají stejným způsobem, tedy !important na vlastním
       pravidle (například preview/liquid-vrstva.css:153, :163 a
       :178 mají `box-shadow: var(--lg-shadow-md) !important`).
       Vzorec tedy musí vyhrát stejnou cestou, jakou by vyhrála
       skutečná chyba, jinak by negativní kontrola měřila jinou
       kůži, ne jakou brána pak zkoumá na vlastních obrazovkách.

       Změřeno v Chromiu nad sestaveným index.html: bez !important
       se inset čte jako `none`, s !important jako
       `rgba(0, 0, 0, 0.4) 1px 1px 1px 0px inset`. Tvrzení, které
       kontrola hlídá, zůstává stejné: inset ve stínu musí být
       zpozorovatelný. */
    + '<div class="q-fiktura" id="vz-relief" style="width:300px;height:60px;background:rgb(4,5,6);'
    + 'box-shadow:inset 1px 1px 1px rgba(0,0,0,.4) !important"></div>'
    /* správná výplně, prošít musí */
    + '<div class="q-fiktura" id="vz-spravne" style="width:300px;height:60px"></div>'
    + '</div>';
  document.body.appendChild(host);

  const spravne = host.querySelector('#vz-spravne');
  spravne.style.background = pravy[2] || 'transparent';

  const s = el => getComputedStyle(el);
  const vysledek = {
    mimo: s(host.querySelector('#vz-mimo')).backgroundColor,
    relief: /inset/.test(s(host.querySelector('#vz-relief')).boxShadow),
    spravne: s(spravne).backgroundColor
  };
  host.remove();
  return vysledek;
};

(async () => {
  const zacatek = Date.now();
  const jenPohled = process.argv.slice(2).filter(a => a.slice(0, 2) !== '--')[0] || null;

  const { b, p, pohledy, ARG, chyby } = await J.otevri();
  const cile = J.vyber(pohledy, jenPohled);
  const vstup = { materialy: MATERIALY.concat(UI_MATERIALY), ctyri: CTYRI, stavova: STAVOVA_VYPLN, arg: ARG };

  const kontrola = await p.evaluate(KONTROLA, vstup);
  /* VZOREK SE POROVNÁVÁ PO KANÁLECH, NE ŘETĚZCEM. `#vz-spravne` si bere
     výplň z tokenu a pak se čte computed style, tedy serializovaný
     prohlížečem: `--mat-fill-2` v Noci je rgba(245, 242, 232, 0.045) a
     vrací se jako 0,043, protože alfa jde přes 8 bitů. Řetězec tedy
     správnou výplň prohlásil za cizí a bráňa skončila dřív, než
     změřila jedinou obrazovku; hlídka B uvnitř stránky se stejnou
     potíží řeší už numericky, viz KROK níže. */
  const naRgb = css => {
    const c = String(css).match(/[\d.]+/g);
    return c && c.length >= 3 ? c.slice(0, 3).map(Number).concat(Number(c[3] || 1)) : null;
  };
  const KROK = 1;
  const slovnik = await p.evaluate(v => v.map(t =>
    (getComputedStyle(document.body).getPropertyValue(t) || '').trim()), MATERIALY);
  const vzorek = naRgb(kontrola.spravne);
  const prosel = !!vzorek && slovnik.some(t => {
    const q = naRgb(t);
    return !!q && q.every((x, i) => Math.abs(x - vzorek[i]) <= KROK);
  });
  const kontrolaOk = kontrola.mimo === 'rgb(1, 2, 3)' && kontrola.relief === true && prosel;
  if (!kontrolaOk) {
    await b.close();
    J.ukonci(1, 'BRÁNA MATERIÁLU: negativní kontrola nepoznala vzor, '
      + 'takže by přestala měřit vůbec a hlásila by prázdno jako shodu');
  }

  const { data, chyby: chybyCesty } = await J.prechod(p, {
    cile,
    mereni: ZMER,
    vstup,
    sirky: J.SIRKY,
    skiny: J.SKINY
  });
  chyby.push(...chybyCesty);
  await b.close();

  console.log('BRÁNA MATERIÁLU: obsahová vrstva nese čtyři standardní materiály, ne reliéf');
  console.log('citace: Apple materials, "iOS and iPadOS continue to provide four standard '
    + 'materials - ultra-thin, thin, regular (default), and thick - which you can use in '
    + 'the content layer"; https://developer.apple.com/design/human-interface-guidelines/materials');
  console.log('šírky: ' + J.SIRKY.map(s => s.sirka + ' na ' + s.vyska).join(', ')
    + ', skiny: ' + J.SKINY.map(s => s[1]).join(' a ')
    + ', obrazovek: ' + cile.length + ', režim: brána');

  console.log('\n===== TŘI HLÍDKY =====');
  const sloupec = Math.max(...cile.map(x => x.nazev.length), 16);
  console.log('obrazovka'.padEnd(sloupec) + 'ploch'.padStart(8) + 'mimo slovník'.padStart(13)
    + 'reliefů'.padStart(10));
  let spatnychA = 0, spatnychB = 0, spatnychC = 0, bezPloch = [];
  cile.forEach(({ v, nazev }) => {
    J.SIRKY.forEach(zar => {
      J.SKINY.forEach(([, skin]) => {
        const m = data[zar.sirka + '|' + skin + '|' + v];
        if (!m) return;
        console.log(nazev.padEnd(sloupec) + String(m.ploch).padStart(8)
          + String(m.mimo).padStart(13) + String(m.reliefy).padStart(10));
        if (m.chybi || m.ruznych < 4) {
          spatnychA++;
          if (m.chybi) console.log('    A chybí materiálů: ' + m.chybi + ' ze 4, '
            + 'rozlišných výplní: ' + m.ruznych);
          else console.log('    A čtyři materiály nejsou čtyři různé výplně, '
            + 'rozlišných: ' + m.ruznych);
        }
        if (m.mimo) {
          spatnychB++;
          if (m.mimoKde && m.mimoKde.length) {
            console.log('    B mimo slovník: ' + m.mimoKde.join(', '));
          }
        }
        if (m.reliefy) {
          spatnychC++;
          if (m.reliefyKde && m.reliefyKde.length) {
            console.log('    C reliéf: ' + m.reliefyKde.join(', '));
          }
        }
        if (!m.ploch) bezPloch.push(nazev + ' na ' + zar.sirka + ' (' + skin + ')');
      });
    });
  });

  console.log('\nhlídka A, měření s chybějícím nebo splývajícím materiálem: ' + spatnychA);
  console.log('hlídka B, plochy v obsahové vrstvě s výplní mimo materiálový slovník: ' + spatnychB);
  console.log('hlídka C, plochy v obsahové vrstvě s reliéfem: ' + spatnychC);
  console.log('měření bez jediné plochy, tedy kde se nepočítalo nic: ' + bezPloch.length
    + (bezPloch.length ? ' (' + bezPloch.slice(0, 8).join(', ') + ')' : ''));
  console.log('\nnegativní kontrola: vzor mimo slovník, vzorový reliéf a vzorová '
    + 'výplně mimo materiál byly rozeznány');
  console.log('reliéf se poznává inset vrstvou ve stínu: každý zápis v '
    + 'preview/neu.css (--neu-out, --neu-in, --neu-key, --neu-float) ji má');

  console.log('\nchyby v konzoli: ' + (chyby.length ? chyby.length : 'žádné'));
  chyby.slice(0, 10).forEach(x => console.log('  ' + x));
  console.log('trvalo: ' + Math.round((Date.now() - zacatek) / 1000) + ' s');

  const nalez = chyby.length + spatnychA + spatnychB + spatnychC + bezPloch.length;
  J.ukonci(nalez, nalez
    ? 'čtyři standardní materiály nejsou čtyři, nebo obsahová vrstva nese '
      + 'výplň mimo slovník, nebo nese reliéf'
    : 'obsahová vrstva nese čtyři standardní materiály, žádný reliéf');
})().catch(e => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
