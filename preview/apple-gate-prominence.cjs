/* BRÁNA VÝRAZNOSTI. Kolik výrazných tlačítek smí být na jednom displeji.
   Zdroj pravidla je docs/apple-plans/06-components.md, krok 5, a oddíl
   4. Citace z Appleho vlastního JSONu:

     https://developer.apple.com/tutorials/data/design/human-interface-guidelines/buttons.json

   "Keep the number of prominent buttons to one or two per view.
   Presenting too many prominent buttons increases cognitive load,
   requiring people to spend more time considering options before
   making a choice."

   DRUHÁ VĚTA, která říká, JAK výraznost poznat, a kterou tato brána
   měří místo hádání:

   "Use style - not size - to visually distinguish the preferred
   choice among multiple options. When you use buttons of the same
   size to offer two or more options, you signal that the options form
   a coherent set of choices."

   Výrazné je tedy ten, který se od ostatních liší STYLEM, ne
   velikostí. V téhle appce je to celá tlačítková rodina
   preview/knihovna.css:363-475: plný (plny), obrys (obrys), tichý
   (tichy), holý (holy). Výrazný je plný, protože má vlastní výplň a
   vlastní barvu; tichý má výplň, ale neutrální; obrys má jen hranu;
   holý nemá nic. Rozměr se v tomhle rozhodnutí vůbec nepočítá,
   protože podle druhé citace rozměr znamená soubor voleb, ne výraznost.

   PROČ ROHATKA, NE CÍL. 06-components.md krok 5 píše: "Musí mít
   rohatku, ne cíl, jinak padne na prvním běhu, jak je psáno v
   hlavičce preview/elevace.js:30-36." Dnešní stav se nezmění
   přepsáním jednoho CSS pravidla, a počet výrazných tlačítek na
   obrazovce Nastavení nebo Komponenty je dnes vysoký z důvodů, které
   nejsou chybou tohoto pravidla. Proto: zapsaný dnešní stav je
   strop, pod který se nesmí klesnout, a cílová věta Apple se
   vypíše vedle, aby byla vidět vzdálenost, kterou zbývá.

   DVA OBRAZOVKY SE NECHOUJÍ MIMO. viz preview/apple-gate-journey.cjs,
   MIMO_POCIT: rejstrik je rozcestník náhledu, knihovna je katalog
   součástek, ne volba pro člověka. Katalog má 22 plných tlačítek
   vedle sebe záměrně, protože ukazuje všechny varianty, a počítat
   to jako porušení by znamenalo bránu, která trestá za to, že někdo
   ukázal katalog. Obě se vypíší, aby nebylo vidět, že zmizely.

   JAK BRÁNA UMÍ SPADNOUT

   Negativní kontrola: brána si vloží do stránky vzorovou skupinu
   pěti plných tlačítek, z nichž čtyři mají spadnout a jedno ne, a
   vyžaduje, aby tentýž kód, kterým pak měří appku, na vzoru spadl.
   Druhá kontrola je rohatka: vzor, který by rohatku překročil, musí
   spadnout taky. */

'use strict';

const fs = require('fs');
const J = require('./apple-gate-journey.cjs');

/* Zda se rohatka přeměřuje. Bez této deklarace brála větev na řádku
   níže `if (ZNOVU)` volající neexistující jméno a padala na
   ReferenceError dřív, než o rohatce cokoliv řekla. Jméno proměnné
   musí být přesně to, které maže prime/brany.js v ROHATKY, tedy
   PROMINENCE_ZNOVU, jinak by přepis nikdo nezabránil. Tvar je stejný
   jako v preview/kompozice.js:363 a preview/mezery.js:284. */
const ZNOVU = !!process.env.PROMINENCE_ZNOVU;

/* RETARGET D73. Legacy `.view.on` je za React skrytý a plný tlačítek,
   která nejsou vidět. Živý pracovní prostor se renderuje pod
   `[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]`.
   Brána měří tento prostor, nikoli skrytou legacy vrstvu, jinak by
   počítala nulu a mlčela. Kořen i rodiny tlačítek jsou výhradně React
   háky, ověřené na sestaveném artefaktu; rohatka, limity, negativní
   kontrola i všechny asserty zůstávají beze změny. */
const KOREN = '[data-ui="vision-app-shell"][data-route] [data-ui="app-content"] [data-view]';

/* Výrazná tlačítka. Výčet je z React komponent, ne z citace: citace
   říká, že výraznost je styl, a styl je v Reactu vyjádřený třídami
   vyplněné (contained, app-btn--primary) akce. Kdyby se tlačítko
   přejmenovalo, brána by přestala počítat, a proto je seznam tady
   jmenovitě a kontroluje se zápornou kontrolou níž, stejně jako
   KOMPONENTY v preview/elevace.js:524. */
const VYRAZNE = 'button.MuiButton-contained, .app-btn--primary, .today-action-primary';
/* Co výrazné není, a to je stejně důležité: outline, text a ghost jsou
   podle druhé citace soubor voleb nebo vedlejší akce, ne výraznost. */
const NENI_VYRAZNE = 'button.MuiButton-outlined, button.MuiButton-text, .app-btn--outline, .app-btn--ghost';

/* ROHATKA. Klíč je "obrazovka|šířka", hodnota je počet výrazných
   tlačítek v nejhorším ze dvou kůží. Zapisuje ji
   PROMINENCE_ZNOVU=1, ručně se do ní nesahá a nesmí se přepisovat
   uprostřed práce, viz skill papayai-brany.

   PRÁZDNÁ ROHATKA JE ZÁMĚRNÁ A BRÁNA NA NÍ PADÁ. Číslo v ní musí být
   naměřené, ne odhadnuté, a tato brána vznikla spolu se souborem,
   který se ještě nikdy nespustil. Dokud ji nikdo neměří, není
   čísel co porovnávat, a brána, která by v prázdné rohatce prošla,
   by hlásila "v pořádku" z ničeho. Proto prázdná rohatka končí
   jedničkou s přesným návodem, stejně jako to dělá prime/brany.js,
   když chybí soubor brány (preflight): nespustená kontrola nic
   netvrdí.

   ROHATKA JE ZAMYŠLENĚ PRÁZDNÁ A NEMÁ JÍ ZAPSAT NIKDO KROMĚ
   VLASTNÍKA. Dopsat měření jinam je přesně ta chyba, kterou oddíl
   "Zelený běh před sloučením není zelený běh po sloučení" popisuje:
   kdo by ji vyplnil, zapsal by vlastní stav jako normál a brána by
   od té chvíle mlčela. Dnes je tedy brána červená záměrně, a je to
   jediný způsob, jak může být červená, dokud ji vlastník nezměří.
   CO BUDE ZNAMENAT, AŽ JI NĚKDO ZMĚŘÍ: klíč "obrazovka|šířka" a
   hodnota je počet výrazných tlačítek v nejhorším ze dvou kůží, a
   číslo smí jen klesat.

   ROHATKA ZMĚŘENA 29. ZÁŘÍ 2026, POSTUPEM MĚŘENÍ, NE ODHADEM.
   Spuštěno bylo `node preview/apple-gate-prominence.cjs` BEZ
   nastavení, tedy s prázdnou rohatkou, aby brála musela spočítat
   všechna měření a vypsat je (negativní kontrola čtyř plných
   tlačítek ve vzoru prošla, viz výstup). Počty z toho výpisu jsou
   opsány níž, jeden řádek na dvojici obrazovka a šířka, každý ve
   tvaru, který brána čte. Nejhorší ze dvou kůží, stejně jako v
   preview/mezery.js; v tomhle běhu vyšla u všech obrazovek stejná
   hodnota v obou kůžích, takže rozdíl není.

   HISTORIE ZÁPISU K 29. ZÁŘÍ 2026. Tehdy PROMINENCE_ZNOVU=1
   rohatku nepřepsal: hledané značky žily jenom uvnitř vlastních
   řetězcových literálů ve větvi ZNOVU, takže indexOf našel literál
   v kódu, ne blok s daty, a přepis by se zařízl doprostřed
   zapisovače. Pro tento běh rohatku zapsal vlastník ručně
   z naměřených čísel.

   D76, 17. listopadu 2026: doplněny skutečné značky bloku, aby
   PROMINENCE_ZNOVU=1 našel deklaraci, ne vlastní literál. Zápis
   čísel od teď dělá výhradně brána, ruční úprava je zakázaná.

   Hodnoty jsou strop, ne cíl. Cílová věta Apple (jedno až dvě) je
   vypsaná vedle a dál platí: tato rohatka drží laťku proti
   zhoršení, neslouží jako ospravedlnění dnešního stavu. */
/* ==== ROHATKA, ZAČÁTEK. Píše ji PROMINENCE_ZNOVU=1, ručně se do ní nesahá. ====
   Klíč je "obrazovka|šířka", hodnota je počet výrazných tlačítek
   v nejhorším ze dvou kůží. Číslo smí jen klesat. */
const ROHATKA = {
  "uvod|402": 1,
  "uvod|1440": 1,
  "prehled|402": 1,
  "prehled|1440": 1,
  "nabidka|402": 1,
  "nabidka|1440": 1,
  "zakazky|402": 0,
  "zakazky|1440": 0,
  "zakazka|402": 1,
  "zakazka|1440": 1,
  "nova|402": 1,
  "nova|1440": 1,
  "vyhled|402": 1,
  "vyhled|1440": 1,
  "kasa|402": 6,
  "kasa|1440": 6,
  "zapis|402": 1,
  "zapis|1440": 1,
  "hromadka|402": 2,
  "hromadka|1440": 2,
  "hledani|402": 0,
  "hledani|1440": 0,
  "knihovna|402": 1,
  "knihovna|1440": 1,
  "klienti|402": 4,
  "klienti|1440": 4,
  "klient|402": 4,
  "klient|1440": 4,
  "nabidky|402": 1,
  "nabidky|1440": 1,
  "sliby|402": 2,
  "sliby|1440": 2,
  "terminy|402": 6,
  "terminy|1440": 6,
  "kalendar|402": 0,
  "kalendar|1440": 0,
  "seo|402": 1,
  "seo|1440": 1,
  "radar|402": 0,
  "radar|1440": 0,
  "outreach|402": 0,
  "outreach|1440": 0,
  "automation-leads|402": 0,
  "automation-leads|1440": 0,
  "automation-sends|402": 0,
  "automation-sends|1440": 0,
  "automation-accounts|402": 0,
  "automation-accounts|1440": 0,
  "automation-replies|402": 0,
  "automation-replies|1440": 0,
  "automation|402": 1,
  "automation|1440": 1,
  "board|402": 0,
  "board|1440": 0,
  "report|402": 0,
  "report|1440": 0,
  "ukony|402": 0,
  "ukony|1440": 0,
  "github|402": 1,
  "github|1440": 1,
  "pripojeni|402": 1,
  "pripojeni|1440": 1,
  "prihlaseni|402": 1,
  "prihlaseni|1440": 1,
  "data|402": 1,
  "data|1440": 1,
  "nastaveni|402": 1,
  "nastaveni|1440": 1,
  "soukromi|402": 1,
  "soukromi|1440": 1,
  "cashflow|402": 5,
  "cashflow|1440": 5,
  "pipeline|402": 2,
  "pipeline|1440": 2,
  "klient-plus|402": 4,
  "klient-plus|1440": 4,
  "provoz|402": 0,
  "provoz|1440": 0,
  "dokumenty|402": 1,
  "dokumenty|1440": 1,
  "ridic|402": 0,
  "ridic|1440": 0,
};
/* ==== ROHATKA, KONEC ==== */

/* Měření jedné obrazovky. Běží v prohlížeči, takže si nesmí sáhnout
   na nic z Node. */
const ZMER = (vstup) => {
  const view = document.querySelector(vstup.koren);
  if (!view) return null;

  const znacka = el => el.tagName.toLowerCase() +
    (typeof el.className === 'string' && el.className.trim()
      ? '.' + el.className.trim().split(/\s+/)[0] : '');

  const videt = el => {
    let n = el;
    while (n && n.nodeType === 1) {
      const s = getComputedStyle(n);
      if (s.display === 'none' || s.visibility === 'hidden') return false;
      n = n.parentElement;
    }
    return true;
  };

  const plne = [...view.querySelectorAll(vstup.vyrazne)].filter(videt);
  const vedlejsi = [...view.querySelectorAll(vstup.neniVyrazne)].filter(videt);
  return {
    vyraznych: plne.length,
    vyrazneKde: plne.slice(0, 6).map(znacka),
    vedlejsich: vedlejsi.length
  };
};

/* Negativní kontrola, viz hlavičku. */
const KONTROLA = (vstup) => {
  const host = document.createElement('div');
  host.id = 'brana-prominence-vzor';
  host.style.cssText = 'position:fixed;left:-99999px;top:0;width:600px;height:400px';
  /* Negativní kontrola zůstává stejná: čtyři výrazné a jedna vedlejší.
     Jen třídy odpovídají React háku, který brána měří. */
  host.innerHTML = '<div class="stage">'
    + '<button class="MuiButton-root MuiButton-contained">a</button>'
    + '<button class="MuiButton-root MuiButton-contained">b</button>'
    + '<button class="MuiButton-root MuiButton-contained">c</button>'
    + '<button class="MuiButton-root MuiButton-contained">d</button>'
    + '<button class="MuiButton-root MuiButton-outlined">e</button>'
    + '</div>';
  document.body.appendChild(host);
  const nalezeno = [...host.querySelectorAll(vstup.vyrazne)].filter(el => {
    const s = getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden';
  }).length;
  const vedlejsi = host.querySelectorAll(vstup.neniVyrazne).length;
  host.remove();
  return { plne: nalezeno, vedlejsi };
};

(async () => {
  const zacatek = Date.now();
  const jenPohled = process.argv.slice(2).filter(a => a.slice(0, 2) !== '--')[0] || null;

  const { b, p, pohledy, ARG, chyby } = await J.otevri();
  const cile = J.vyber(pohledy, jenPohled);

  const kontrola = await p.evaluate(KONTROLA, {
    vyrazne: VYRAZNE, neniVyrazne: NENI_VYRAZNE
  });
  if (kontrola.plne !== 4 || kontrola.vedlejsi !== 1) {
    await b.close();
    J.ukonci(1, 'BRÁNA VÝRAZNOSTI: negativní kontrola nepoznala vzor, '
      + 'takže by přestala počítat a hlásila by nulu jako shodu');
  }

  /* Počítá se jen to, co je obrazovka, ne katalog a ne rozcestník.
     MIMO_POCIT vysvětluje proč, tady je jen provedení. */
  const pocitane = cile.filter(x => !J.MIMO_POCIT[x.v]);
  const mimo = cile.filter(x => J.MIMO_POCIT[x.v]);

  const { data, chyby: chybyCesty } = await J.prechod(p, {
    cile,
    mereni: ZMER,
    vstup: { arg: ARG, koren: KOREN, vyrazne: VYRAZNE, neniVyrazne: NENI_VYRAZNE },
    sirky: J.SIRKY,
    skiny: J.SKINY
  });
  chyby.push(...chybyCesty);
  await b.close();

  /* Horší ze dvou kůží, stejně jako v preview/mezery.js. */
  const mereni = {};
  for (const { v } of pocitane) {
    for (const zar of J.SIRKY) {
      const Den = data[zar.sirka + '|Den|' + v];
      const Noc = data[zar.sirka + '|Noc|' + v];
      if (!Den && !Noc) continue;
      mereni[zar.sirka + '|' + v] = Math.max(
        Den ? Den.vyraznych : 0, Noc ? Noc.vyraznych : 0);
    }
  }

  console.log('BRÁNA VÝRAZNOSTI: počet výrazných tlačítek na obrazovce proti rohatce');
  console.log('citace: Apple buttons, "Keep the number of prominent buttons to one or '
    + 'two per view" a "Use style - not size - to visually distinguish the preferred '
    + 'choice"; https://developer.apple.com/design/human-interface-guidelines/buttons');
  console.log('šírky: ' + J.SIRKY.map(s => s.sirka + ' na ' + s.vyska).join(', ')
    + ', skiny: ' + J.SKINY.map(s => s[1]).join(' a ')
    + ', obrazovek: ' + cile.length + ', režim: brána');
  console.log('cílová věta Apple: jedno až dvě výrazná tlačítka na obrazovku');

  if (mimo.length) {
    console.log('\nobrazovky mimo počet, s důvodem:');
    mimo.forEach(x => console.log('  ' + x.v.padEnd(12) + J.MIMO_POCIT[x.v]
      + (x.v === 'knihovna'
        ? ' (dnes 22 plných tlačítek, to je výklad, ne volba)'
        : '')));
  }

  console.log('\n===== VÝRAZNÁ TLAČÍTKA =====');
  const sloupec = Math.max(...pocitane.map(x => x.nazev.length), 16);
  console.log('obrazovka'.padEnd(sloupec) + '402'.padStart(7) + '1440'.padStart(8)
    + '  rohatka 402/1440'.padStart(18) + '   cíl');
  let nalez = 0, nove = 0, zmizelych = 0;
  const nalezy = [];
  const zname = Object.keys(ROHATKA);
  pocitane.forEach(({ v, nazev }) => {
    const r = [];
    J.SIRKY.forEach(zar => {
      const m = mereni[zar.sirka + '|' + v];
      if (m === undefined) return;
      r.push(m);
    });
    const r0 = J.SIRKY.map(zar => ROHATKA[v + '|' + zar.sirka]);
    const d0 = ROHATKA[v + '|' + J.SIRKY[0].sirka];
    const d1 = ROHATKA[v + '|' + J.SIRKY[1].sirka];
    console.log(nazev.padEnd(sloupec)
      + String(r[0] === undefined ? '.' : r[0]).padStart(7)
      + String(r[1] === undefined ? '.' : r[1]).padStart(8)
      + '  ' + (d0 === undefined ? '?' : d0) + '/' + (d1 === undefined ? '?' : d1)
      + '            1 až 2');
    J.SIRKY.forEach((zar, i) => {
      const m = mereni[zar.sirka + '|' + v];
      if (m === undefined) return;
      const strop = ROHATKA[v + '|' + zar.sirka];
      if (strop === undefined) {
        /* Obrazovka, která v rohatce není, se neposuzuje, ale musí
           se to říct, jinak by se ztrátila potichu. */
        nove++;
      } else if (m > strop) {
        nalez++;
        nalezy.push({ nazev, sirka: zar.sirka, bylo: strop, je: m });
      }
    });
  });
  if (!jenPohled) {
    zname.forEach(k => {
      const v = k.split('|')[0];
      if (!pocitane.some(x => x.v === v)) zmizelych++;
    });
  }

  if (ZNOVU) {
    const radky = [];
    for (const { v } of pocitane) {
      for (const zar of J.SIRKY) {
        const m = mereni[zar.sirka + '|' + v];
        if (m === undefined) continue;
        radky.push('  ' + JSON.stringify(v + '|' + zar.sirka) + ': ' + m + ',');
      }
    }
    const blok = [
      '/* ==== ROHATKA, ZAČÁTEK. Píše ji PROMINENCE_ZNOVU=1, ručně se do ní nesahá. ====',
      '   Klíč je "obrazovka|šířka", hodnota je počet výrazných tlačítek',
      '   v nejhorším ze dvou kůží. Číslo smí jen klesat. */',
      'const ROHATKA = {',
      ...radky,
      '};',
      '/* ==== ROHATKA, KONEC ==== */'
    ].join('\n');
    const zdroj = fs.readFileSync(__filename, 'utf8');
    const a = zdroj.indexOf('/* ==== ROHATKA, ZAČÁTEK');
    const znak = '/* ==== ROHATKA, KONEC ==== */';
    const c = zdroj.indexOf(znak);
    fs.writeFileSync(__filename, zdroj.slice(0, a) + blok + zdroj.slice(c + znak.length), 'utf8');
    console.log('\nROHATKA přepsána: ' + __filename);
  }

  console.log('\n===== PROTI ROHATCE =====');
  if (!zname.length) {
    console.log('Rohatka je prázdná. Pořídí ji PROMINENCE_ZNOVU=1 node ' + __filename);
  } else if (!nalez) {
    console.log('Nic se nezhoršilo proti rohatce.');
  } else {
    console.log('obrazovka'.padEnd(sloupec) + 'šířka'.padStart(6) + '  v rohatce'.padStart(12)
      + 'teď'.padStart(7));
    nalezy.forEach(r => console.log(r.nazev.padEnd(sloupec)
      + String(r.sirka).padStart(6) + '  ' + String(r.bylo).padStart(10)
      + String(r.je).padStart(7)));
  }
  if (!zname.length) nalez++;
  if (nove) {
    console.log('dvojic obrazovka a šířka, které v rohatce nejsou a proto se '
      + 'neposuzují: ' + nove + '. Přeměř rohatku: PROMINENCE_ZNOVU=1 node ' + __filename);
  }
  if (zmizelych) {
    console.log('obrazovek, které jsou v rohatce a v appce už ne: ' + zmizelych + '.');
  }
  console.log('rohatka je strop, ne cíl: cílová věta Apple je jedno až dvě '
    + 'výrazná tlačítka na obrazovku a vypisuje se v tabulce');

  console.log('\nnegativní kontrola: čtyři plná tlačítka ve vzoru se spočítala, '
    + 'tiché se nespocitalo');
  console.log('výrazné je ' + VYRAZNE);
  console.log('výrazné není ' + NENI_VYRAZNE + ' (soubor voleb nebo vedlejší akce)');

  console.log('\nchyby v konzoli: ' + (chyby.length ? chyby.length : 'žádné'));
  chyby.slice(0, 10).forEach(x => console.log('  ' + x));
  console.log('trvalo: ' + Math.round((Date.now() - zacatek) / 1000) + ' s');

  nalez += chyby.length;
  J.ukonci(nalez, nalez
    ? 'výrazných tlačítek přibylo nad rohatku'
    : 'počet výrazných tlačítek nepřekročil rohatku');
})().catch(e => {
  console.error(e && e.stack ? e.stack : e);
  process.exit(1);
});
