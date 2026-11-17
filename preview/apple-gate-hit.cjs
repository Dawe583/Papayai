/* BRÁNA CÍLE DOTYKU. Appleho vlastní minimální laťka 28 x 28 bodů.
   Zdroj pravidla je docs/apple-plans/06-components.md, krok 4, a
   05-accessibility.md, oddíl 3.7 a krok 9. Citace z Appleho vlastního
   JSONu:

     https://developer.apple.com/tutorials/data/design/human-interface-guidelines/buttons.json
     https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json

   Buttons: "As a general rule, a button needs a hit region of at least
   44x44 pt - in visionOS, 60x60 pt - to ensure that people can select
   it easily, whether they use a fingertip, a pointer, their eyes, or a
   remote."

   accessibility, oddíl Mobility: "Offer sufficiently sized controls.
   Controls that are too small are hard for many people to interact
   with and select. Strive to meet the recommended minimum control
   size for each platform to ensure controls and menus are comfortable
   for all when tapping and clicking. Platform Default control size
   Minimum control size iOS, iPadOS 44x44 pt 28x28 pt"

   PROČ DVĚ LAŤKY A PROČ TATO BRÁNA HLÍDÍ JEN MENŠÍ

   Citace z Buttons dává 44, což je VÝCHOZÍ velikost. Tabulka v
   accessibility dává dvě čísla: 44x44 pt jako výchozí a 28x28 pt
   jako MINIMUM. 05-accessibility.md oddíl 3.7 píše doslova, že repo
   má jedinou laťku, 44 bodů, a že "Druhá laťka Apple, minimum
   28 x 28, se v repu neměří nikde". Tato brána měří právě tuhle
   druhou a neopakuje první: 44 drží preview/kompozice.js (pravidlo
   6, dotyk) a preview/skeu-test.js, a kdyby je tady měřila ještě
   jednou, by dva soubory hlásily jeden nález pod dvěma jmény. To je
   přesně ta vada, kterou v srpnu opravovalo sjednocení seznamů do
   jednoho souboru (viz hlavička preview/elevace.js, oddíl "SHODA
   TELEFONU A STOLU").

   DVĚ VĚCI, KTERÉ SE NESMÍ ZAMĚNIT

     Výchozí laťka 44 je to, čemu má ovládání být. Minimum 28 je to,
     pod čím už ovládání není ovládáním. Rozdíl je patnáct setin
     palce a je to rozdíl mezi "stiskalo by se to" a "nestisklo by
     se to".

     Kresba a cíl jsou dvě různé věci. Ovládání může kreslit 20bodovou
     kuličku a mít 44bodový cíl, to je správně a tak to dělá
     preview/knihovna.css u .q-vypinac (rámeček 40 na 24, cíl 44
     pseudoprvkem). Proto se tady měří cíl, tedy rámeček PLUS
     klikací pseudoprvek, který lehké ovládání zvětšuje, stejně jako
     to dělá rozmerCile v preview/kompozice.js:1195. Kdyby se měřila
     jen kresba, brána by hlásila vadu na každém malém přepínači, který
     je v repu správně udělaný.

   KDO SE MĚŘÍ

   Rodina, kterou Apple v citaci jmenuje a kterou vyjmenovává i
   06-components.md, krok 4: tlačítka, přepínače, zaškrtávátka,
   rádiová tlačítka a segmenty. Odkaz na stažení souboru se neměří:
   05-accessibility.md oddíl 7.2, bod 4, píše, že "odkaz je odkaz" a
   že je to otevřená otázka pro vlastníka, ne rozhodnutí brány. Kdo
   se neměří a proč, je vypsáno v MIMO_KONTROLA níž.

   JAK BRÁNA UMÍ SPADNOUT

   Negativní kontrola: brána si vloží do stránky čtyři vzorová
   ovládání o rozměrech 20x20, 40x24, 40x40 a 44x44 a vyžaduje, aby spadla
   přesně ta pod 28, tedy první dvě, a ne ty dvě zbývající. Druhá
   kontrola je na kresbě: vzor s kresbou 20 bodů a cílem 44 bodů musí
   projít, protože malá kresba s velkým cílem je správná. */

'use strict';

const J = require('./apple-gate-journey.cjs');

/* Laťky z citace. Výchozí je 44, minimum je 28, a tato brána drží
   minimum. Čísla jsou od Apple, ne z repozitáře. */
const VYCHOZI = 44;
const MINIMUM = 28;
const TOLERANCE = 0.5;

/* Rodina ovládání, kterou Apple v citaci jmenuje. */
const RODINA = 'button, input, select, textarea, summary, '
  + '[role="button"], [role="tab"], [role="switch"], [role="checkbox"], '
  + '[role="radio"], [role="menuitem"], [role="slider"], .q-segment';

/* Co se neměří a proč. Ne se to vynechává schválně: 05-accessibility.md
   oddíl 7.2, bod 4, nechává na vlastníkovi, zda odkaz ke stažení
   souboru je ovládání. Zde se to vypíše, aby nebylo vidět, že to
   chybí. */
const MIMO_KONTROLA = [
  ['a[href]', 'odkaz, ne ovládání; 05-accessibility.md 7.2 bod 4 nechává na vlastníkovi'],
  ['svg', 'zobrazení stavu s aria-label, ne ovládání; totéž místo']
];

/* Měření jedné obrazovky. Běží v prohlížeči, takže si nesmí sáhnout
   na nic z Node a všechno si nese ve vstupu. */
const ZMER = (vstup) => {
  /* RETARGET D73. Legacy .view.on je za Reactem skryta a jeji ovladace
     nejsou videt: na sestavenem artefaktu build-react-apple melo 41
     obrazovek krat 2 sirky krat 2 skiny, tedy 164 mereni, nula ovladani,
     zatimco zivy pracovni prostor pod
     [data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]
     ovladani obsahuje. Navigace (AppBar, Drawer, tabbar) je mimo
     app-content a do mereni nepatri, stejne jako v apple-gate-material.cjs.
     ZMER se serializuje do prohlizece, proto je koren literal, ne konstanta. */
  /* Legacy .view.on je az posledni fallback pro synteticky DOM regresniho
     testu (apple-hit-role-test.cjs): ten vklada <div class="view on"> pres
     p.setContent a React root tam chybi, takze prvni querySelector vratil
     null, ZMER vratil null a p.evaluate spadl (10 x Cannot read properties
     of null). V produkci ma React root prednost, .view.on se nevybere. */
  const view = document.querySelector(vstup.koren
    || '[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]')
    || document.querySelector('.view.on');
  if (!view) return null;

  const znacka = el => el.tagName.toLowerCase() +
    (typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/)[0] : '');

  const videt = el => {
    const r = el.getBoundingClientRect();
    // Nula je nepritomna geometrie, nikoli velikostni laťka. I 1px cil zustava.
    if (!(r.width > 0 && r.height > 0)) return false;
    let n = el;
    while (n && n.nodeType === 1) {
      const s = getComputedStyle(n);
      if (n.hidden || n.inert || n.tagName === 'TEMPLATE' || s.display === 'none'
        || s.visibility === 'hidden' || s.visibility === 'collapse'
        || s.contentVisibility === 'hidden') return false;
      if (n.tagName === 'DETAILS' && !n.open) {
        const summary = [...n.children].find(c => c.tagName === 'SUMMARY');
        if (!summary || !summary.contains(el)) return false;
      }
      n = n.parentElement;
    }
    return true;
  };

  /* Cíl, ne kresba. Rámeček PLUS klikací pseudoprvek, který lehké
     ovládání zvětšuje bez toho, aby rozdělilo řádek. Vzor z
     preview/kompozice.js:1195, funkce rozmerCile. */
  const rozmer = el => {
    const r = el.getBoundingClientRect();
    let w = r.width, h = r.height;
    ['::before', '::after'].forEach(pseudo => {
      const s = getComputedStyle(el, pseudo);
      if (s.display === 'none' || s.visibility === 'hidden') return;
      if (s.pointerEvents === 'none' || s.content === 'none') return;
      const pw = parseFloat(s.width), ph = parseFloat(s.height);
      if (isFinite(pw)) w = Math.max(w, pw);
      if (isFinite(ph)) h = Math.max(h, ph);
    });
    return { w, h };
  };

  // .volic je obal segmentu, ne dalsi cil. Vnorene skutecne ovladani se
  // nesmi ztratit jen proto, ze jeho predkem je jine ovladani nebo obal.
  const cile = [...view.querySelectorAll(vstup.rodina)].filter(videt);

  const podMin = [];
  const podVychozi = [];
  const merene = [];
  cile.forEach(el => {
    const r = rozmer(el);
    const popis = znacka(el) + (el.id ? '#' + el.id : '')
      + ' ' + Math.round(r.w) + 'x' + Math.round(r.h);
    merene.push({ id: el.id, popis: znacka(el), w: r.w, h: r.h });
    if (r.w < vstup.minimum - vstup.tolerance || r.h < vstup.minimum - vstup.tolerance) {
      podMin.push(popis);
    } else if (r.w < vstup.vychozi - vstup.tolerance || r.h < vstup.vychozi - vstup.tolerance) {
      podVychozi.push(popis);
    }
  });

  return {
    cile: cile.length, merene,
    podMin: podMin.length,
    podMinKde: podMin.slice(0, 10),
    podVychozi: podVychozi.length,
    podVychoziKde: podVychozi.slice(0, 6)
  };
};

/* Negativní kontrola, viz hlavičku. */
async function KONTROLA(p) {
  await p.evaluate(() => {
  const host = document.createElement('div');
  host.id = 'brana-hit-vzor';
  host.style.cssText = 'position:fixed;left:-99999px;top:0;width:600px;height:400px';
  /* Čtyři velikosti: dvě pod minimem, dvě nad. */
  host.innerHTML = '<div>'
    + '<button id="vz-20" style="all:unset;display:inline-block;width:20px;height:20px"></button>'
    + '<button id="vz-24" style="all:unset;display:inline-block;width:40px;height:24px"></button>'
    + '<button id="vz-40" style="all:unset;display:inline-block;width:40px;height:40px"></button>'
    + '<button id="vz-44" style="all:unset;display:inline-block;width:44px;height:44px"></button>'
    /* Kresba 20 bodů, cíl 44 pseudoprvkem: tohle musí projít. */
    + '<button id="vz-cil" style="all:unset;display:inline-block;width:20px;height:20px;position:relative"></button>'
    + '</div>';

  /* Klikací pseudoprvek se nedá napsat inline stylem, protože musí být
     na :before. Jeden style tag na host stačí. */
  const styl = document.createElement('style');
  styl.id = 'brana-hit-styl';
  styl.textContent = '#brana-hit-vzor button::before,#brana-hit-vzor button::after{content:none!important}'
    + '#brana-hit-vzor #vz-cil::before{content:""!important;position:absolute;left:-12px;'
    + 'top:-12px;width:44px;height:44px;pointer-events:auto}';
  document.head.appendChild(styl);
  document.body.appendChild(host);

  });
  try {
    // Stejna funkce, selektor a prahy jako produkcni pruchod, zadny druhy vzorec.
    const m = await p.evaluate(ZMER, { koren: '#brana-hit-vzor', rodina: RODINA,
      minimum: MINIMUM, vychozi: VYCHOZI, tolerance: TOLERANCE });
    return m.cile === 5 && m.podMin === 2
      && m.podMinKde.some(x => x.includes('#vz-20 '))
      && m.podMinKde.some(x => x.includes('#vz-24 '))
      && m.merene.some(x => x.id === 'vz-cil' && x.w === 44 && x.h === 44);
  } finally {
    await p.evaluate(() => {
      document.getElementById('brana-hit-vzor')?.remove();
      document.getElementById('brana-hit-styl')?.remove();
    });
  }
}

async function main() {
  const zacatek = Date.now();
  const jenPohled = process.argv.slice(2).filter(a => a.slice(0, 2) !== '--')[0] || null;

  const { b, p, pohledy, ARG, chyby } = await J.otevri();
  const cile = J.vyber(pohledy, jenPohled);
  const vstup = { rodina: RODINA, minimum: MINIMUM, vychozi: VYCHOZI, tolerance: TOLERANCE, arg: ARG };

  const kontrolaOk = await KONTROLA(p);
  if (!kontrolaOk) {
    await b.close();
    J.ukonci(1, 'BRÁNA CÍLE DOTYKU: negativní kontrola nepoznala vzor, '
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

  console.log('BRÁNA CÍLE DOTYKU: žádné ovládání pod Apple minimum ' + MINIMUM
    + ' x ' + MINIMUM + ' bodů');
  console.log('citace: Apple accessibility, oddíl Mobility, "Platform Default control '
    + 'size Minimum control size iOS, iPadOS 44x44 pt 28x28 pt"; '
    + 'https://developer.apple.com/design/human-interface-guidelines/accessibility');
  console.log('výchozí laťka ' + VYCHOZI + ' se tady neměří: drží ji preview/kompozice.js '
    + 'pravidlo 6 a preview/skeu-test.js, aby jeden nález neměl dvě jména');
  console.log('šírky: ' + J.SIRKY.map(s => s.sirka + ' na ' + s.vyska).join(', ')
    + ', skiny: ' + J.SKINY.map(s => s[1]).join(' a ')
    + ', obrazovek: ' + cile.length + ', režim: brána');
  console.log('měří se CÍL, tedy rámeček plus klikací pseudoprvek, ne kresba');

  console.log('\n===== CÍLE POD MINIMEM =====');
  const sloupec = Math.max(...cile.map(x => x.nazev.length), 16);
  console.log('obrazovka'.padEnd(sloupec) + 'ovladačů'.padStart(10)
    + 'pod ' + MINIMUM + ' na ' + MINIMUM + ' pod ' + VYCHOZI + ' (jen hlášeno)');
  let nalez = 0, bezCilu = [];
  cile.forEach(({ v, nazev }) => {
    J.SIRKY.forEach(zar => {
      ['Den', 'Noc'].forEach(skin => {
        const m = data[zar.sirka + '|' + skin + '|' + v];
        if (!m) return;
        console.log(nazev.padEnd(sloupec) + String(m.cile).padStart(10)
          + String(m.podMin).padStart(9) + String(m.podVychozi).padStart(13));
        if (m.podMin) {
          nalez += m.podMin;
          if (m.podMinKde && m.podMinKde.length) {
            console.log('    pod ' + MINIMUM + ': ' + m.podMinKde.join(', '));
          }
        }
        if (!m.cile) bezCilu.push(nazev + ' na ' + zar.sirka + ' (' + skin + ')');
      });
    });
  });

  console.log('\nnálezů pod Apple minimum ' + MINIMUM + ': ' + nalez);
  console.log('měření bez jediného ovládání: ' + bezCilu.length
    + (bezCilu.length ? ' (' + bezCilu.slice(0, 8).join(', ') + ')' : ''));
  console.log('\nco se neměří a proč:');
  MIMO_KONTROLA.forEach(x => console.log('  ' + x[0].padEnd(10) + x[1]));
  console.log('\nnegativní kontrola: vzor 20x20 a 40x24 spadl, vzor 40x40 a 44x44 '
    + 'prošel, vzor s kresbou 20 bodů a cílem 44 bodů prošel');
  console.log('rodina: ' + RODINA);

  console.log('\nchyby v konzoli: ' + (chyby.length ? chyby.length : 'žádné'));
  chyby.slice(0, 10).forEach(x => console.log('  ' + x));
  console.log('trvalo: ' + Math.round((Date.now() - zacatek) / 1000) + ' s');

  nalez += chyby.length + bezCilu.length;
  J.ukonci(nalez, nalez
    ? 'ovládání pod Apple minimum ' + MINIMUM + ' x ' + MINIMUM + ' bodů, '
      + 'nebo se nepočítalo nic'
    : 'žádné ovládání není pod Apple minimum ' + MINIMUM + ' x ' + MINIMUM + ' bodů');
}

module.exports = { ZMER, KONTROLA, RODINA, MINIMUM, VYCHOZI, TOLERANCE };
if (require.main === module) main().catch(e => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
