/* BRÁNA SKLA NA SKLE. Sklo nesmí ležet na skle.
   Zdroj pravidla je docs/apple-plans/01-materials.md, krok 5, a oddíl
   1.11. Citace z Appleho vlastního JSONu:

     https://developer.apple.com/tutorials/data/design/human-interface-guidelines/materials.json

   "Liquid Glass forms a distinct functional layer for controls and
   navigation elements - like tab bars and sidebars - that floats above
   the content layer, establishing a clear visual hierarchy between
   functional elements and content."

   "Use Liquid Glass effects sparingly. [...] Limit these effects to
   the most important functional elements in your app."

   POZOR, CO TU NENI. 01-materials.md oddíl 1.11 píše doslova, že HIG
   zákaz skla na skle nevydává: "HIG to neřeší. Žádná věta na stránce
   materials nezakazuje pokládat sklo na sklo. Zákaz plyne ze dvou
   citací, které spolu dávají smysl." Tato brána to přebírá a nedává
   si za Appleho nic, co nevydal. Dvě skleněné plochy v sobě nejsou
   dvě vrstvy, jsou dvě instance téže vrstvy a obsah pod nimi zhasne.
   Týž závazek má už preview/liquid-vrstva.css, oddíl "SKLO NA SKLE,
   DRUHÝ PRVEK", kde stojí: "Sklo, které leží na skle, není vrstva,
   je to chyba."

   CO MĚŘÍ

   Otevře SESTAVENOU appku (file:// nad index.html) přes sdílenou cestu
   v preview/apple-gate-journey.cjs, ve dvou kůžích a na dvou šířkách,
   se sklem zapnutým, projde všechny obrazovky přes
   window.Etalon.app.jdi() a na každé najde všechny prvky, které mají
   vypočítaný backdrop-filter, a u každého se podívá do řetězce
   předků. Když některý předek má taky sklo, je to nález, protože
   skleněný prvek uvnitř skleněného je dvě instance téže vrstvy.

   MĚŘÍ SE I SKRYTÉ PRVKY. Účetní menu (q-ucet-nabidka) je v markupu
   s atributem hidden, takže kdyby brána počítala jen viditelné, přehlédla
   by přesně to, co 01-materials.md krok 5 popisuje: 37 prvků
   q-ucet-nabidka uvnitř skleněného docku. Sklo na skle je chyba
   struktury, ne chyba okamžiku, kdy je menu zrovna otevřené. Počet
   se proto dělí na viditelné a skryté a obě čísla se vypíší; padá
   součet.

   JAK BRÁNA UMÍ SPADNOUT

   Negativní kontrola: brána si vloží do stránky vzor se sklem uvnitř
   skla, spustí nad ним tentýž kód, kterým pak měří appku, a vyžaduje,
   aby vzor spadl. Kdyby se pravidlo jednou opravilo tak, že by
   hledalo jen viditelné prvky, vzor by prošel a brána by spadla na
   vlastní kontrole, dřív než by přestala měřit cokoliv. */

'use strict';

const J = require('./apple-gate-journey.cjs');

/* Měření jedné obrazovky. Běží v prohlížeči, takže si nesmí sáhnout
   na nic z Node. */
const ZMER = () => {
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

  const naSkle = [];
  let skle = 0;
  const vse = view.querySelectorAll('*');
  for (let i = 0; i < vse.length; i++) {
    const el = vse[i];
    if (!nese(el)) continue;
    skle++;
    /* Řetěz předků se hledá až k obrazovce, ne k dokumentu: plachta
       a dialog jsou mimo .view.on a jejich předci nejsou součástí
       této obrazovky. */
    let n = el.parentElement, nad = null;
    while (n && n !== view && n.nodeType === 1) {
      if (nese(n)) { nad = n; break; }
      n = n.parentElement;
    }
    if (!nad) continue;
    naSkle.push({
      znacka: znacka(el),
      nad: znacka(nad),
      viditelne: videt(el) && videt(nad)
    });
  }

  return {
    skle,
    naSkle: naSkle.length,
    naSkleViditelne: naSkle.filter(s => s.viditelne).length,
    naSkleKde: naSkle.slice(0, 8).map(s => s.znacka + ' v ' + s.nad)
  };
};

/* Negativní kontrola, viz hlavičku. Vzor má dvě skleněné plochy v sobě
   a jednu samostatnou, která prošít musí.

   DŮVOD, PROČ JE VZOR .q-dialog A NE .q-nabidka. Původně tu bylo
   .q-nabidka v .dock, protože to byl skutečný nález, který brána hlídá.
   Ten nález je ale dnes vyřešen v samotném CSS: preview/liquid-vrstva.css
   :234-241 dává .q-nabidka Uvnitř skla plnou plochu místo skla, a to
   `backdrop-filter: none !important`, což přebije i inline styl vzoru.
   Kontrola tedy přestala poznat svůj vzor a brána padla, místo aby
   hlásila nález. Vzor musí být dvojice, kterou to pravidlo NECHOŘE,
   jinak negativní kontrola měří něco, co už v aplikaci neexistuje.
   .q-dialog v .dock dnes nese sklo v obou a kontrola ho pozná. */
const KONTROLA = () => {
  const host = document.createElement('div');
  host.id = 'brana-skle-vzor';
  host.style.cssText = 'position:fixed;left:-99999px;top:0;width:300px;height:200px';
  host.innerHTML = '<div class="dock" id="vz-dock" style="backdrop-filter:blur(4px)">'
    + '<div class="q-dialog" id="vz-menu" style="backdrop-filter:blur(4px)">menu</div>'
    + '</div>'
    + '<div class="q-btn" id="vz-tichy">bez skla</div>';
  document.body.appendChild(host);

  const nese = el => {
    const s = getComputedStyle(el);
    const f = s.backdropFilter || s.webkitBackdropFilter || '';
    return f && f !== 'none';
  };
  const vysledek = {
    dock: nese(host.querySelector('#vz-dock')),
    menu: nese(host.querySelector('#vz-menu')),
    tichy: nese(host.querySelector('#vz-tichy')),
    nad: !!host.querySelector('#vz-menu').closest('.dock')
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
  const kontrolaOk = kontrola.dock && kontrola.menu && !kontrola.tichy && kontrola.nad;
  if (!kontrolaOk) {
    await b.close();
    J.ukonci(1, 'BRÁNA SKLA NA SKLE: negativní kontrola nepoznala vzor, '
      + 'takže by přestala měřit vůbec a hlásila by prázdno jako shodu');
  }

  const { data, chyby: chybyCesty } = await J.prechod(p, {
    cile,
    mereni: ZMER,
    vstup: { arg: ARG },
    sirky: J.SIRKY,
    skiny: J.SKINY_SKLO
  });
  chyby.push(...chybyCesty);
  await b.close();

  console.log('BRÁNA SKLA NA SKLE: skleněný prvek nesmí mít skleněného předka');
  console.log('pravidlo není doslovná věta HIG, ale plyne z materials 1.2 a 1.5 '
    + '(01-materials.md oddíl 1.11: "HIG to neřeší"); '
    + 'https://developer.apple.com/design/human-interface-guidelines/materials');
  console.log('šírky: ' + J.SIRKY.map(s => s.sirka + ' na ' + s.vyska).join(', ')
    + ', skiny: ' + J.SKINY_SKLO.map(s => s[1]).join(' a ')
    + ', obrazovek: ' + cile.length + ', režim: brána, sklo zapnuté');

  console.log('\n===== SKLO NA SKLE =====');
  const sloupec = Math.max(...cile.map(x => x.nazev.length), 16);
  console.log('obrazovka'.padEnd(sloupec) + 'skle'.padStart(8)
    + 'na skle'.padStart(9) + 'viditelných'.padStart(13));
  let nalez = 0, bezSkla = [];
  const mistnosti = [];
  cile.forEach(({ v, nazev }) => {
    J.SIRKY.forEach(zar => {
      ['Den', 'Noc'].forEach(skin => {
        const m = data[zar.sirka + '|' + skin + '|' + v];
        if (!m) return;
        console.log(nazev.padEnd(sloupec) + String(m.skle).padStart(8)
          + String(m.naSkle).padStart(9) + String(m.naSkleViditelne).padStart(13));
        if (m.naSkle) {
          nalez += m.naSkle;
          if (m.naSkleKde && m.naSkleKde.length) {
            mistnosti.push({ nazev, sirka: zar.sirka, skin, kde: m.naSkleKde });
          }
        }
        if (!m.skle) bezSkla.push(nazev + ' na ' + zar.sirka + ' (' + skin + ')');
      });
    });
  });

  console.log('\nnálezů skla na skle: ' + nalez);
  if (mistnosti.length) {
    console.log('obrazovka'.padEnd(sloupec) + 'šířka'.padStart(6) + 'kde');
    mistnosti.slice(0, 20).forEach(r => console.log(r.nazev.padEnd(sloupec)
      + String(r.sirka).padStart(6) + '  ' + r.kde.join(', ')));
    if (mistnosti.length > 20) console.log('  a dalších ' + (mistnosti.length - 20) + '.');
  }
  console.log('měření bez jediné kusu skla, tedy kde se sklo neplatilo: ' + bezSkla.length
    + (bezSkla.length ? ' (' + bezSkla.slice(0, 8).join(', ') + ')' : ''));
  console.log('\nnegativní kontrola: vzorové sklo ve skle padlo, vzorový tlačítko '
    + 'bez skla prošlo');
  console.log('měří se i skryté kusy: skleněné menu uvnitř skleněné lišty je '
    + 'chyba struktury, i když je zrovna zavřené');

  console.log('\nchyby v konzoli: ' + (chyby.length ? chyby.length : 'žádné'));
  chyby.slice(0, 10).forEach(x => console.log('  ' + x));
  console.log('trvalo: ' + Math.round((Date.now() - zacatek) / 1000) + ' s');

  /* OBRAZOVKA BEZ FUNKČNÍ VRSTVY NENÍ NÁLEZ, A BRÁNA TO MUSÍ ŘÍCT
     JINAK NEŽ MLČÍ. 30. září 2026: dvanáct měření bez jediného kusu
     skla, to je celkem čtyři na Úvodu a čtyři na Zachycení, se přičítalo
     do nálezů stejně jako sklo na skle, a brána byla červená s nulovým
     počtem nálezů. Stejnou chybu měla hlídka B brány `layer` a ta je
     spravená z 30. září 2026 (`preview/apple-gate-layer.cjs`, nosič
     místo obrazovky); tady se to neopravilo.

     Úvod a Zachycení nemají lištu ani jiný nosič, takže sklo na nich
     není co porovnávat. To se vypíše vedle, ale nepočítá. **Aby
     nespadla brána, která přestala měřit vůbec**, zůstává podmínka na
     úrovni běhu: aspoň jedno měření musí sklo vidět, jinak je to
     nález o sobě. */
  const mereno = Object.values(data).filter(Boolean).filter(m => m.skle);
  if (!mereno.length) {
    console.log('\n  žádné měření nevidělo sklo, brána tedy neměřila vůbec');
    nalez += 1;
  }
  nalez += chyby.length;
  J.ukonci(nalez, nalez
    ? 'sklo leží na skle, nebo se sklo vůbec neplatilo a brána neměřila'
    : 'žádný skleněný prvek nemá skleněného předka, '
      + 'měření bez skla: ' + bezSkla.length);
})().catch(e => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
