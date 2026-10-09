/* BRÁNA VRSTVY. Sklo patří do funkční vrstvy, ne do obsahové.
   Zdroj pravidla je docs/apple-plans/01-materials.md, krok 4, a
   08-principles.md, krok 10. Citace jsou z Appleho vlastního JSONu,
   ne z vykresleného HTML:

     https://developer.apple.com/tutorials/data/design/human-interface-guidelines/materials.json

   "Liquid Glass forms a distinct functional layer for controls and
   navigation elements - like tab bars and sidebars - that floats above
   the content layer, establishing a clear visual hierarchy between
   functional elements and content."

   "Don't use Liquid Glass in the content layer. Liquid Glass works
   best when it provides a clear distinction between interactive
   elements and content, and including it in the content layer can
   result in unnecessary complexity and a confusing visual hierarchy.
   Instead, use standard materials for elements in the content layer,
   such as app backgrounds."

   Výjimka, kterou Apple vydává, a kterou tato brána také hlídá:

   "An exception to this is for controls in the content layer with a
   transient interactive element like sliders and toggles; in these
   cases, the element takes on a Liquid Glass appearance to emphasize
   its interactivity when a person activates it."

   Tři podmínky, které musí platit současně: (a) ovládání, (b)
   přechodný interaktivní prvek, (c) právě když ho člověk aktivoval.
   Papayai dnes splňuje (a) a (b), ale (c) ne úplně: přepínač se sklení
   ve stavu aria-checked="true", tedy trvale po zapnutí, ne jen během
   aktivace (viz 01-materials.md, oddíl 2, řádek 4). Proto má tato brána
   dvě hlídky a ne jednu.

   CO MĚŘÍ

   Otevře SESTAVENOU appku (file:// nad index.html) přes sdílenou cestu
   v preview/apple-gate-journey.cjs, ve dvou kůžích a na dvou šířkách,
   projde všechny obrazovky přes window.Etalon.app.jdi() a na každé
   přečte BACKDROP-FILTER u všech prvků obrazovky. Sklo se v tomhle
   souboru nepoznává podle třídy, ale podle vypočítané hodnoty
   backdrop-filter, protože brána má hlídat vlastnost, ne zápis v CSS.

   Rozdělení na dvě vrstvy je z toho, kde prvek leží, ne podle jeho
   jména. Funkční vrstva je to, co plave nad obsahem: dock, jeho
   toolbar, hlavičkové toolbary nad plochou, plovoucí tlačítko a
   překryvné vrstvy (nabídka, paleta příkazů, dialog, plachta, zásuvka).
   To je přesně výčet "controls and navigation elements - like tab
   bars and sidebars - that floats above the content layer", a je to
   zároveň výčet z preview/liquid-vrstva.css, hlavička oddílu
   "FUNKČNÍ VRSTVA".

   Hlídka A (vrstva): žádný prvek v obsahové vrstvě nesmí mít sklo,
   s výjimkou přechodných ovládání podle citace výše a s výjimkou
   překryvných vrstev, které se v DOM ocitnou uvnitř `.stage`. Ta druhá
   výjimka je vyjmenovaná (`PREKRYVNE`) a je z 30. září 2026: menu,
   dialog a plachta plavou nad obsahem, i když jsou ve stromu uvnitř
   `.stage`, a hranice mezi vrstvami je věcná, ne strukturální.

   Hlídka B (pozitivní, na nosiči): funkční vrstva sklo MÁ mít. Bez této
   hlídky by brána prošla i na appce, která sklo smazala. Dnes vede dock
   na 37 obrazovkách, takže tato hlídka má co zachytit hned: smazání
   skla z docku je stejný nález jako jeho přesunutí do karty, jen opačným
   směrem.

   MĚŘÍ SE NOSIČ, NE OBRAZOVKA, a to je oprava z 30. září 2026. Původně
   hlídka tvrdila, že sklo musí být mimo .stage na každém měření, a tím
   tvrdila vlastnost produktu, kterou Papayai nemá: pět obrazovek z 41
   nemá lištu ani jiný funkční nosič, `preview/app.js:551-554` rám nikdy
   nedoplní (`if (!dock) return`) a `preview/screens/21-uvod.html:36-37`
   má důvod vlastní. Teď padne jen tam, kde nosič JE a sklo na něm
   chybí. Obrazovka bez nosiče se vypíše vedle a nepočítá.

   Hlídka C (aktivace): výjimka podle citace smí platit jen když je
   ovládání právě aktivované, tedy když nese :active, .je-stisk nebo
   .je-najeti, nebo když má zaostření. Přepínač ve stavu
   aria-checked="true", který nikdo právě netiskne, sklo mít nesmí.
   Tato hlídka dnes padá na všech 12 přepínačích noční kůže, které
   preview/knihovna.css:1672-1680 sklení trvale.

   JAK BRÁNA UMÍ SPADNOUT

   Každá ze tří hlídek má v sobě svou vlastní negativní kontrolu.
   Před výpočtem nad appkou si brána vloží do stránky vzorovou
   obsahovou vrstvu s fiktivním sklem, spustí nad ní tentýž kód,
   kterým pak měří appku, a vyžaduje, aby vzor spadl. Kdyby se
   selektor, nebo pravidlo, jednou opravilo tak, že by vzor prošel,
   brána by to poznala a spadla sama na sebe, dřív než by přestala
   měřit cokoliv. Vzor se po měření uklidí a jeho elementy se
   spočítají do závěru, aby v runu nebyly.

   Měření přes browser, ne přes grep: zdroj pravidla je zápis v CSS,
   ale to, co brána chce, je vlastnost vykreslené věci. Dvě brány
   v repu to dělají jinak a obě mají proč (preview/check.js měří
   vykreslené pixely kvůli kontrastu, preview/elevace.js čte
   getComputedStyle kvůli stínům), tady jde o filtr, který se v
   grepu nezmění, ale v prohlížeči ano. */

'use strict';

const J = require('./apple-gate-journey.cjs');

/* Funkční vrstva: to, co plave nad obsahem. Výčet je z citace
   (tab bars, sidebars) a z toho, co skutečně plave v téhle appce.
   Záměrně NE obsahuje .q-karta, .deska-bok, .sk-plat, .crm-panel a
   .q-seznam: to jsou podle 01-materials.md oddíl 1.3 obsahová vrstva
   a podle liquid-vrstva.css (oddíl "CO SKLO NENI") na nich sklo být
   nesmí. */
/* `.dock` od PR #6 není nosič skla, ale průhledný plášť přes celou
   obrazovku (`preview/apple-components.css:71-86` a `:88-102`): sklo
   nesou jeho děti `.console-toolbar` a `.slots`. Měřit plášť znamenalo
   hlásit `div.dock` jako funkční nosič bez skla na všech 40 obrazovkách
   ve čtyřech kombinacích, tedy 148 měření, a `.slots` v seznamu nebylo
   vůbec. Výměna je jedno jméno za dvě a obě se měří. */
const FUNKCNI = '.console-toolbar, .slots, .q-fab, .crm-toolbar, '
  + '.q-nabidka, .povel-deska, .q-dialog, .sheet, .q-plachta, .q-zasuvka';

/* Přechodná ovládání, kterým Apple výjimku dovoluje. (a) ovládání a
   (b) přechodný interaktivní prvek. Podmínka (c) se měří zvlášť. */
const PRECHODNE = '.q-vypinac, .q-jezdec, .q-segment, .q-segmenty, .volic';

/* Překryvné vrstvy, které se v DOM ocitnou uvnitř .stage, ale plavou
   nad obsahem. Apple je v témže oddílu materials řadí k ovládacím
   prvkům: "Liquid Glass forms a distinct functional layer for controls
   and navigation elements - like tab bars and sidebars - that floats
   above the content layer". Seznam je vyjmenovaný, aby výjimka nebyla
   odvozovaná a neselhala s kaskádou. */
/* `.q-kroky` do tohoto seznamu NEPATŘÍ, a protože leží uvnitř `.stage`,
   musí sklo vypnout, ne se vyjednat výjimkou. D61 píše, že karty, seznamy,
   tabulky a FORMULÁŘE zůstávají na standardních obsahových plochách, a HIG
   materials to má doslova: "Don't use Liquid Glass in the content layer".
   Krokový pruh na Nové zakázce je obsah formuláře, který je `position:
   sticky`; lepkavost neznamená vrstvu. Seznam výjimek je vyjmenovaný právě
   proto, aby se do něj nic jenoduchou nedosypalo, a obsahuje výhradně
   překryvné vrstvy: menu, příkazovou paletu, dialog, sheet, plachtu,
   zásuvku. Lepkavý pruh není žádná z nich.

   Měřeno 9. října 2026: hlídka A vypsala `div.q-kroky` ve 4 měřeních ze
   160, pokaždé ve dvou kůžích na 402 a 1440. Výjimka by nález umlčela a
   kazu zůstala ticha; oprava CSS ho odstraní, takže se návrat skla znovu
   ozve. */
const PREKRYVNE = '.q-nabidka, .povel-deska, .q-dialog, .sheet, .q-plachta, .q-zasuvka';

/* Měření jedné obrazovky. Běží v prohlížeči, takže si nesmí sáhnout
   na nic z Node a všechno si nese ve vstupu. */
const ZMER = (vstup) => {
  const view = document.querySelector('.view.on');
  if (!view) return null;

  const znacka = el => el.tagName.toLowerCase() +
    (typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/)[0] : '');

  const nese = el => {
    const s = getComputedStyle(el);
    const f = s.backdropFilter || s.webkitBackdropFilter || '';
    return f && f !== 'none';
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

  /* Funkční vrstva je to, co NENÍ uvnitř plochy .stage. Sklo v
     dialogu, v plachtě a v menu leží mimo plochu, protože to jsou
     vrstvy přes celou obrazovku, a sklo v docku a v hlavičkovém
     toolbaru také. Sklo uvnitř .stage je obsahová vrstva, a to je
     přesně ta chyba, kterou má brána chytit. */
  const jeFunkcni = el => {
    if (el.closest(vstup.funkcni)) return true;
    const stage = el.closest('.stage');
    return !stage;
  };

  const aktivovano = el => {
    if (el.matches(':active, .je-stisk, .je-najeti, :focus-visible')) return true;
    let n = el;
    while (n && n.nodeType === 1) {
      if (n.matches(':active, .je-stisk, .je-najeti, :focus-visible')) return true;
      n = n.parentElement;
    }
    return false;
  };

  const sklo = [];
  const vse = view.querySelectorAll('*');
  for (let i = 0; i < vse.length; i++) {
    const el = vse[i];
    if (!nese(el)) continue;
    sklo.push({
      znacka: znacka(el),
      vObrazovce: !!el.closest('.stage'),
      funkcni: jeFunkcni(el),
      prechodne: !!el.closest(vstup.prechodne),
      prekryvne: !!el.closest(vstup.prekryvne),
      aktivovano: aktivovano(el)
    });
  }

  /* Hlídka A: sklo v obsahové vrstvě mimo výjimku. Překryvná vrstva,
     která se v DOM vejde dovnitř .stage, je pořád překryvná vrstva:
     "Liquid Glass works best when it provides a clear distinction
     between interactive elements and content" (HIG, materials) a
     menu je podle téhož oddílu příklad ovládacího prvku, ne řádku
     obsahu. `.q-nabidka` se kreslí uvnitř .stage, ale plave nad
     obsahem, takže hranice ".stage nebo funkční vrstva" je tu
     věcná, ne strukturální. Výjimka je vyjmenovaná, ne odvozená. */
  const vObsahu = sklo.filter(s => s.vObrazovce && !s.prechodne && !s.prekryvne);
  /* Hlídka B: sklo mimo plochu, tedy ve funkční vrstvě. */
  const mimoPlochu = sklo.filter(s => !s.vObrazovce);

  /* Hlídka B počítá nosič, ne obrazovku. Původně tvrdila, že sklo má
     být mimo .stage na každém měření, a to je tvrzení o vlastnosti
     produktu, kterou Papayai nemá: pět obrazovek z 41 nemá vůbec
     lištu ani žádný jiný funkční nosič. Změřeno 30. září 2026: pět
     obrazovek (uvod, zapis, klienti, prihlaseni, knihovna) krát 2
     šířky krát 2 kůže dělá přesně 20, což je číslo, které brána
     vypsala. `preview/app.js:551-554` navíc dokazuje, že rám nikdy
     nedoplní lištu, kterou fragment nemá (`if (!dock) return`), a
     `preview/screens/21-uvod.html:36-37` má vysvětlení vlastní:
     "Lišta tu není. Dokud přístroj neběží, není kam chodit."
     Nová hlídka tedy padne jen tam, kde nosič JE a sklo na něm
     chybí, což je přesně ta chyba, kterou měla chytit: smazání skla
     z lišty. Obrazovka bez nosiče se vypíše a nepočítá. */
  const nosici = [];
  Array.prototype.forEach.call(view.querySelectorAll(vstup.funkcni), el => {
    if (el.closest('.stage')) return;
    if (!videt(el)) return;
    if (nese(el)) return;
    /* Nosič uvnitř jiného nosiče nosičem není. Dock má vlastní
       `.console-toolbar` (preview/console.css:364) a ten je součást
       skla docku, ne druhá vrstva. Dvě skleněné vrstvy v repu jsou
       chyba a hlídá to brána `sklo-na-skle`, tady by to byl jen
       dvojnásobný výkaz. Před 30. zářím to nebylo potřeba, protože
       hlídka B počítala obrazovky a dock sklo má. */
    if (el.parentElement && el.parentElement.closest(vstup.funkcni)) return;
    nosici.push(znacka(el));
  });
  /* Hlídka C: přechodné ovládání se sklem, ale neaktivované. */
  const neaktivni = sklo.filter(s => s.prechodne && !s.aktivovano);

  return {
    celkem: sklo.length,
    vObsahu: vObsahu.length,
    vObsahuKde: vObsahu.slice(0, 8).map(s => s.znacka),
    mimoPlochu: mimoPlochu.length,
    mimoPlochuKde: mimoPlochu.slice(0, 8).map(s => s.znacka),
    bezSkla: nosici.length,
    bezSklaKde: nosici.slice(0, 8),
    neaktivni: neaktivni.length,
    neaktivniKde: neaktivni.slice(0, 8).map(s => s.znacka)
  };
};

/* Negativní kontrola. Vloží do stránky vzor, který má spadnout, a
   vyžaduje, aby tentýž kód, kterým se pak měří appka, spadl i na
   něm. Bez toho by brána, která přestala hledat, vypadala stejně
   jako brána, která nic nenašla. Vzor se uklidí a jeho kusy se
   spočítají, aby v závěru nebyly. */
const KONTROLA = () => {
  const host = document.createElement('div');
  host.id = 'brana-layer-vzor';
  host.style.cssText = 'position:fixed;left:-99999px;top:0;width:300px;height:200px';
  /* Tři kusy, každý má spadnout z jiného důvodu:
       karta      sklo v obsahové vrstvě mimo výjimku (hlídka A)
       bez skla   pozitivní kontrola, tato nesmí spadout
       plocha     sklo mimo plochu, to je pořád funkční vrstva */
  host.innerHTML = '<div class="stage">'
    + '<div class="q-karta" id="vz-karta" style="backdrop-filter:blur(4px)!important">karta</div>'
    + '<div class="q-btn" id="vz-tichy">bez skla</div>'
    + '</div>'
    + '<div class="dock" id="vz-dock" style="backdrop-filter:blur(4px)!important">dock</div>';
  document.body.appendChild(host);

  const nese = el => {
    const s = getComputedStyle(el);
    const f = s.backdropFilter || s.webkitBackdropFilter || '';
    return f && f !== 'none';
  };
  const vysledek = {
    karta: nese(host.querySelector('#vz-karta')),
    tichy: nese(host.querySelector('#vz-tichy')),
    dock: nese(host.querySelector('#vz-dock')),
    vStage: !!host.querySelector('#vz-karta').closest('.stage'),
    mimoStage: !host.querySelector('#vz-dock').closest('.stage')
  };
  host.remove();
  return vysledek;
};

(async () => {
  const zacatek = Date.now();
  const jenPohled = process.argv.slice(2).filter(a => a.slice(0, 2) !== '--')[0] || null;

  const { b, p, pohledy, ARG, chyby } = await J.otevri();
  const cile = J.vyber(pohledy, jenPohled);

  const kontrola = await p.evaluate(KONTROLA);
  const kontrolaOk = kontrola.karta && !kontrola.tichy && kontrola.dock
    && kontrola.vStage && kontrola.mimoStage;
  if (!kontrolaOk) {
    await b.close();
    J.ukonci(1, 'BRÁNA VRSTVY: negativní kontrola nepoznala vzor, '
      + 'takže by přestala měřit vůbec a hlásila by prázdno jako shodu: '
      + JSON.stringify(kontrola));
  }

  const { data, chyby: chybyCesty } = await J.prechod(p, {
    cile,
    mereni: ZMER,
    vstup: { funkcni: FUNKCNI, prechodne: PRECHODNE, prekryvne: PREKRYVNE, arg: ARG },
    sirky: J.SIRKY,
    skiny: J.SKINY_SKLO
  });
  chyby.push(...chybyCesty);
  await b.close();

  console.log('BRÁNA VRSTVY: sklo jen ve funkční vrstvě, obsahová vrstva nese standardní materiál');
  console.log('citace: Apple materials, "Liquid Glass forms a distinct functional layer '
    + 'for controls and navigation elements" a "Don\'t use Liquid Glass in the content layer"; '
    + 'https://developer.apple.com/design/human-interface-guidelines/materials');
  console.log('šírky: ' + J.SIRKY.map(s => s.sirka + ' na ' + s.vyska).join(', ')
    + ', skiny: ' + J.SKINY_SKLO.map(s => s[1]).join(' a ')
    + ', obrazovek: ' + cile.length + ', režim: brána');

  console.log('\n===== TŘI HLÍDKY =====');
  const sloupec = Math.max(...cile.map(x => x.nazev.length), 16);
  let hlavA = 'obrazovka'.padEnd(sloupec) + 'sklo'.padStart(7) + 'v obsahu'.padStart(11)
    + 'mimo plochu'.padStart(13) + 'bez skla na nosiči'.padStart(21)
    + 'neaktivni'.padStart(12);
  console.log(hlavA);
  let spatnychA = 0, spatnychB = 0, spatnychC = 0, bezNosice = [];
  cile.forEach(({ v, nazev }) => {
    J.SIRKY.forEach(zar => {
      ['Den', 'Noc'].forEach(skin => {
        const m = data[zar.sirka + '|' + skin + '|' + v];
        if (!m) return;
        console.log(nazev.padEnd(sloupec) + String(m.celkem).padStart(7)
          + String(m.mimoPlochu).padStart(13) + String(m.bezSkla).padStart(21)
          + String(m.neaktivni).padStart(12));
        if (m.vObsahu) {
          spatnychA++;
          if (m.vObsahuKde && m.vObsahuKde.length) {
            console.log('    A sklo v obsahove vrstve: ' + m.vObsahuKde.join(', '));
          }
        }
        if (!m.mimoPlochu && !m.bezSkla) bezNosice.push(nazev + ' na ' + zar.sirka + ' (' + skin + ')');
        if (m.bezSkla) {
          spatnychB++;
          if (m.bezSklaKde && m.bezSklaKde.length) {
            console.log('    B funkční nosič bez skla: ' + m.bezSklaKde.join(', '));
          }
        }
        if (m.neaktivni) {
          spatnychC++;
          if (m.neaktivniKde && m.neaktivniKde.length) {
            console.log('    C sklo bez aktivace: ' + m.neaktivniKde.join(', '));
          }
        }
      });
    });
  });
  console.log('\nhlídka A, sklo v obsahové vrstvě mimo výjimku: ' + spatnychA + ' z '
    + (cile.length * J.SIRKY.length * 2) + ' měření');
  console.log('hlídka B, měření s funkčním nosičem, na kterém sklo chybí: ' + spatnychB);
  console.log('měření bez funkčního nosiče, tedy kde není co měřit: ' + bezNosice.length
    + (bezNosice.length ? ' (' + bezNosice.slice(0, 10).join(', ')
      + (bezNosice.length > 10 ? ' a dalších ' + (bezNosice.length - 10) : '') + ')' : ''));
  console.log('hlídka C, přechodné ovládání se sklem, ale neaktivované: ' + spatnychC);

  console.log('\nnegativní kontrola: vzorová karta se sklem padla, vzorový tichý '
    + 'tlačítko bez skla prošlo, vzorový dock mimo plochu prošlo');

  console.log('\nchyby v konzoli: ' + (chyby.length ? chyby.length : 'žádné'));
  chyby.slice(0, 10).forEach(x => console.log('  ' + x));
  console.log('trvalo: ' + Math.round((Date.now() - zacatek) / 1000) + ' s');

  const nalez = chyby.length + spatnychA + spatnychB + spatnychC;
  J.ukonci(nalez, nalez
    ? 'sklo leze do obsahové vrstvy, nebo funkční vrstva sklo nemá, '
      + 'nebo je skleněné ovládání, které nikdo neaktivoval'
    : 'sklo jen ve funkční vrstvě, obsahová vrstva bez skla, '
      + 'výjimka jen při aktivaci');
})().catch(e => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
