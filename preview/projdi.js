/* Průchod živou appkou. Otevře index.html, projde všechny pohledy,
   na každém počká, změří přetečení a uloží snímek. Cokoli, co spadne
   do konzole, je chyba a skript to vypíše.

   Průchody jsou dva a každý se ptá na něco jiného:

     s ukázkou   appka s nasazenými daty z preview/ukazka.js. Zkouší
                 úkony, tedy co appka doopravdy dělá: zápis hodin,
                 fakturaci, hledání, posun fáze. Bez dat by nebylo
                 nad čím počítat.
     prázdná     appka tak, jak se otevře po instalaci, bez jediného
                 řádku dat. Tenhle stav uživatel uvidí jako první
                 a do teď se nezkoušel, protože osivo v appce bývalo
                 vždycky. Hledá se v něm dělení nulou a čtení
                 z prázdného pole.

   Ukázková data v appce nejsou a nebudou, appka je ostrá. Průchod si
   je proto nasazuje sám, do localStorage, ještě než stránka spustí
   svoje skripty. Appka čte úložiště při startu synchronně, takže data
   stojí dřív, než se vykreslí první obrazovka.

   Appka kreslí hned z toho, co se přečte synchronně, a IndexedDB jen
   dorovná. Průchod proto čeká na window.Etalon.app, ne na úložiště,
   a rovnou si změří, za jak dlouho je appka použitelná.

   Seznam pohledů musí sedět s OBRAZOVKY v preview/build.py. Pohled
   stopky neexistuje, modul Čas se rozpadl na Runway a ruční Timesheet,
   viz docs/08-cim-nahradit-cas.md.

   Použití:  python3 preview/build.py && node preview/projdi.js
             node preview/projdi.js noc        (tmavý skin)
             node preview/projdi.js den panel  (jen jedna obrazovka)  */

'use strict';

const fs = require('fs');
const path = require('path');
const { chromium } = require('/opt/node22/lib/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const OUT = process.env.ETALON_OUT || '/tmp/etalon-dev';
const skin = process.argv[2] === 'noc' ? 'skin-noc' : 'skin-den';
const jen = process.argv[3] || null;

const ADRESA = 'file://' + path.join(root, 'index.html');
const UKAZKA = path.join(__dirname, 'ukazka.js');

const POHLEDY = [
  'uvod', 'panel', 'tyden', 'nabidka', 'zakazky', 'zakazka', 'nova', 'vyhled',
  'scenarios', 'vykaz', 'kasa', 'kasa-rok', 'faktura', 'zapis', 'hromadka',
  'hledani', 'klienti', 'klient', 'nabidky', 'sliby', 'terminy', 'revize',
  'radar', 'outreach', 'board', 'report', 'ukony', 'data', 'nastaveni', 'rejstrik'
];

// Klíč úložiště se čte ze zdroje data.js, ne opisuje. Kdyby se
// přejmenoval, nasazení ukázky by jinak tiše minulo cíl a průchod by
// zkoušel úkony nad prázdnou appkou.
const KLIC = (fs.readFileSync(path.join(__dirname, 'data.js'), 'utf8')
  .match(/var KLIC = '([^']+)'/) || [])[1] || null;

// Tabulky, které v čerstvě nainstalované appce plné být smějí. Je to
// nářadí, ne obsah: šablony checklistů a ceník říkají, jak přístroj
// počítá, ne co se v něm stalo. Cokoli jiného musí být na nule.
const NARADI = ['checklisty', 'cenik'];

// Jména z ukázkové databáze. V prázdné appce nesmí být vidět ani jedno,
// jinak ukázka někudy prosákla zpátky do sestavení. Hledá se bez ohledu
// na velikost písmen: nadpisy jsou verzálkami z CSS a innerText je vrací
// tak, jak stojí na displeji, tedy velké.
const UKAZKOVE = /Galochrom|MedicalStore|Ippa Caffe|Autoservis Topinka|Ergosenc/i;

// Co na displeji prozradí výpočet nad prázdnem. NaN a Infinity jsou
// dělení nulou, undefined a [object Object] je čtení z prázdného pole.
// Hranice slova tam musí být, jinak by NAN uvnitř slova financování
// hlásilo poplach pokaždé.
const NESMYSL = /\b(NaN|Infinity|undefined)\b|\[object [A-Za-z]/i;

/** Nové okno se sběrem chyb a s měřením, kdy je appka použitelná.
    Každé okno je vlastní kontext, takže úložiště jednoho průchodu
    nepřeteče do druhého. Prázdný průchod na téhle izolaci stojí:
    kdyby po sobě ukázka nechala data, neměřilo by se prázdno. */
async function okno(b, chyby) {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true
  });

  p.on('pageerror', e => chyby.push('CHYBA: ' + e.message));
  p.on('console', m => {
    if (m.type() === 'error' && !/service|sw\.js|manifest|favicon|icon/i.test(m.text())) {
      chyby.push('KONZOLE: ' + m.text());
    }
  });

  // Kdy je appka použitelná, tedy kdy na displeji stojí vykreslená
  // obrazovka s textem. Měří se od navigace, uvnitř stránky, aby se do
  // čísla nepočítalo, jak dlouho trvá Playwrightu se zeptat. Appka nesmí
  // čekat na IndexedDB, tohle je to číslo, které to hlídá.
  await p.addInitScript(() => {
    window.__pouzitelna = null;
    var hledej = function () {
      var el = document.querySelector('.view.on .screen');
      if (el && el.innerText.trim().length >= 12) {
        window.__pouzitelna = Math.round(performance.now());
        return;
      }
      requestAnimationFrame(hledej);
    };
    requestAnimationFrame(hledej);
  });

  return p;
}

/** Ukázková data do stránky, dřív než se vykreslí první obrazovka.

    Data se čtou z preview/ukazka.js z disku a spouštějí se ve stránce,
    protože ukázka je vázaná na dnešek a musí se dopočítat až tam.
    Nasazují se do localStorage: appka z něj čte při startu synchronně,
    takže první obrazovka už je kreslí. Kdyby se data podstrčila až po
    spuštění, průchod by nafotil prázdné obrazovky.

    Do IndexedDB se nesahá. Ta je v čerstvém okně prázdná a appka si ji
    z nasazených dat dorovná sama při prvním uložení. */
async function nasadUkazku(p, chyby) {
  if (!fs.existsSync(UKAZKA)) {
    chyby.push('CHYBA: preview/ukazka.js chybí, ukázková data se nemají odkud vzít');
    return;
  }
  if (!KLIC) {
    chyby.push('CHYBA: klíč úložiště se v data.js nenašel, ukázka se nemá kam nasadit');
    return;
  }
  await p.addInitScript({ path: UKAZKA });
  await p.addInitScript(klic => {
    window.__osivo = null;
    try {
      if (typeof window.Etalon.ukazka !== 'function') {
        window.__osivo = 'ukazka.js se načetl, ale window.Etalon.ukazka nevystavil';
        return;
      }
      localStorage.setItem(klic, JSON.stringify(window.Etalon.ukazka()));
    } catch (e) {
      window.__osivo = 'nasazení ukázky selhalo: ' + e.message;
    }
  }, KLIC);
}

/** Úvod a zámek jsou při prvním spuštění přes celou obrazovku a stojí
    v cestě všemu ostatnímu, tak se odklidí. Skin se nastavuje ručně,
    protože průchod nefotí to, co má prohlížeč zrovna za režim. */
async function odkliz(p, jakySkin) {
  await p.evaluate(s => {
    window.Etalon.data.nastav('uvidel', true);
    const z = document.getElementById('zamek');
    if (z) z.classList.remove('on');
    document.body.className = 'app ' + s;
  }, jakySkin);
  await p.waitForTimeout(300);
}

/** Pohledy tak, jak je zná sestavená appka. Čte se to z DOM, ne ze
    seznamu nahoře, aby prázdný průchod nemohl minout obrazovku, která
    do appky přibyla a do POHLEDY se ji nikdo nedopsal. */
function pohledyVAppce(p) {
  return p.evaluate(() =>
    [...document.querySelectorAll('.view[data-view]')].map(v => v.dataset.view));
}

// ============================================================
// PRÁZDNÁ APPKA
//
// Nejcennější zkouška v celém souboru. Appka se od přestěhování ukázky
// otevírá prázdná, tedy ve stavu, ve kterém ji uživatel po instalaci
// uvidí jako první, a ve kterém ji do teď nikdo neprošel. Osivo bývalo
// vždycky plné, takže se v prázdnu mohlo klidně schovávat dělení nulou
// nebo sáhnutí na první prvek pole, které žádný nemá.
//
// Chyba se tu nepozná pádem. Modul, který spadne, appku nepoloží: rám
// ho odchytí, obrazovce dá třídu rozbite a chybu pošle do konzole.
// Proto se hlásí obojí, konzole i třída, a k tomu obsah displeje: NaN
// a undefined nespadnou nikde, jen se tiše vytisknou jako údaj.
// ============================================================

async function prazdnaAppka(b) {
  const chyby = [];
  const potize = [];
  const p = await okno(b, chyby);
  await p.goto(ADRESA);

  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 15000 })
    .catch(() => potize.push('appka nenaběhla, window.Etalon.app chybí'));
  await p.waitForFunction(() => window.__pouzitelna !== null, null, { timeout: 15000 })
    .catch(() => potize.push('displej zůstal prázdný, první obrazovka se nevykreslila'));
  await p.waitForSelector('#start', { state: 'detached', timeout: 15000 })
    .catch(() => potize.push('ukazatel .start nezmizel, úložiště se neozvalo'));

  const pouzitelna = await p.evaluate(() => window.__pouzitelna);

  // Že je appka doopravdy prázdná. Bez tohohle by se dal celý průchod
  // odbýt tím, že se data odněkud přece jen vzala, a zkouška by měřila
  // něco jiného, než co se tvrdí v jejím nadpisu.
  const stav = await p.evaluate(naradi => {
    const d = window.Etalon.data.db;
    const plne = Object.keys(d)
      .filter(k => Array.isArray(d[k]) && d[k].length && naradi.indexOf(k) < 0)
      .map(k => k + ' ' + d[k].length);
    return { plne: plne, klienti: (d.klienti || []).length, zakazky: (d.zakazky || []).length };
  }, NARADI);
  if (stav.plne.length) {
    potize.push('appka není prázdná, data drží: ' + stav.plne.join(', '));
  }

  await odkliz(p, skin);

  // Výpočty nad prázdnou databází. Berou se všechny funkce datové
  // vrstvy, které se obejdou bez argumentu, protože ty se na obrazovkách
  // volají samy od sebe. Hlídá se pád i tichý nesmysl: NaN se nikde
  // neohlásí, jen se vytiskne jako částka.
  const vypocty = await p.evaluate(() => {
    const D = window.Etalon.data;
    const spatne = [];
    const najdi = (x, cesta, hloubka) => {
      if (hloubka > 6 || x === null || x === undefined) return null;
      if (typeof x === 'number') return Number.isFinite(x) ? null : cesta + ' = ' + x;
      if (typeof x !== 'object') return null;
      for (const k of Object.keys(x)) {
        const r = najdi(x[k], cesta + '.' + k, hloubka + 1);
        if (r) return r;
      }
      return null;
    };
    let kolik = 0;
    Object.keys(D).forEach(k => {
      const f = D[k];
      // Jen funkce bez argumentu. Ostatní se ptají na konkrétní zakázku
      // nebo klienta, a ti v prázdné appce nejsou, takže by se zkoušelo
      // něco jiného, než co se na prázdné obrazovce doopravdy počítá.
      if (typeof f !== 'function' || f.length !== 0) return;
      kolik++;
      try {
        const nesmysl = najdi(f(), k + '()', 0);
        if (nesmysl) spatne.push('výpočet nad prázdnem dal nesmysl: ' + nesmysl);
      } catch (e) {
        spatne.push('výpočet ' + k + '() nad prázdnem spadl: ' + e.message);
      }
    });
    return { kolik: kolik, spatne: spatne };
  });
  vypocty.spatne.forEach(x => potize.push(x));

  // Detaily bez id. V prázdné appce se na ně dá dojít z odkazu, který
  // po smazaném řádku zůstal, a musí to skončit prázdným stavem, ne
  // rozbitou obrazovkou.
  for (const v of ['zakazka', 'klient']) {
    await p.evaluate(v => window.Etalon.app.jdi(v, 'takova-neexistuje'), v);
    await p.waitForTimeout(260);
    const zle = await p.evaluate(() =>
      !!document.querySelector('.view.on.rozbite'));
    if (zle) potize.push('detail ' + v + ' s neznámým id se rozbil');
  }

  // Všechny pohledy, jeden po druhém, tak jak je zná sestavená appka.
  const pohledy = await pohledyVAppce(p);
  if (!pohledy.length) potize.push('v appce není jediný pohled, sestavení je rozbité');

  const nezname = pohledy.filter(v => POHLEDY.indexOf(v) < 0);
  const zmizele = POHLEDY.filter(v => pohledy.indexOf(v) < 0);

  for (const v of pohledy) {
    await p.evaluate(v => window.Etalon.app.jdi(v), v);
    await p.waitForTimeout(260);

    const m = await p.evaluate(() => {
      const el = document.querySelector('.view.on');
      if (!el) return null;
      const s = el.querySelector('.screen');
      if (!s) return { bezObrazovky: true };
      const t = s.innerText.replace(/\s+/g, ' ').trim();
      return { rozbite: el.classList.contains('rozbite'), text: t };
    });

    if (!m) { potize.push('pohled ' + v + ' se nevykreslil, žádná obrazovka není na displeji'); continue; }
    if (m.bezObrazovky) { potize.push('pohled ' + v + ' je bez .screen, obrazovka chybí'); continue; }
    if (m.rozbite) { potize.push('pohled ' + v + ' se rozbil při kreslení, viz chybu v konzoli'); continue; }
    // Prázdná appka není prázdná obrazovka. Každý pohled má nadpis
    // a prázdný stav, který řekne, co s tím, takže holý displej je vada.
    if (m.text.length < 12) { potize.push('pohled ' + v + ' zůstal holý, prázdný stav chybí'); }
    const nesmysl = m.text.match(NESMYSL);
    if (nesmysl) potize.push('pohled ' + v + ' píše na displej ' + nesmysl[0]);
    const ukazkove = m.text.match(UKAZKOVE);
    if (ukazkove) potize.push('pohled ' + v + ' ukazuje ukázková data (' + ukazkove[0] + '), appka není ostrá');

    await p.screenshot({ path: path.join(OUT, 'prazdna-' + v + '-' + skin.slice(5) + '.png') });
  }

  await p.close();
  return { pohledu: pohledy.length, vypoctu: vypocty.kolik, pouzitelna, potize, chyby, nezname, zmizele };
}

// ============================================================
// PRŮCHOD S UKÁZKOU
// ============================================================

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();

  const chyby = [];
  const p = await okno(b, chyby);
  await nasadUkazku(p, chyby);
  await p.goto(ADRESA);

  // Rám stojí hned, kreslí se z toho, co data.js přečetlo synchronně.
  await p.waitForFunction(() => !!(window.Etalon && window.Etalon.app), null, { timeout: 15000 })
    .catch(() => chyby.push('CHYBA: appka nenaběhla, window.Etalon.app chybí'));
  await p.waitForFunction(() => window.__pouzitelna !== null, null, { timeout: 15000 })
    .catch(() => chyby.push('CHYBA: displej zůstal prázdný, obrazovka se nevykreslila'));
  const pouzitelna = await p.evaluate(() => window.__pouzitelna);

  // Ukazatel .start je jediné načítání v celé appce a odchází sám.
  // Dorovnání z IndexedDB přijde až po něm, takže tohle není start.
  await p.waitForSelector('#start', { state: 'detached', timeout: 15000 })
    .catch(() => chyby.push('CHYBA: ukazatel .start nezmizel, úložiště se neozvalo'));

  // Nasazení se musí potvrdit. Kdyby ukázka nedorazila, průchod by dál
  // běžel nad prázdnou appkou a úkony by padaly na "nemám nad čím
  // počítat", což vypadá jako vada appky, a přitom je to vada průchodu.
  const nasazeno = await p.evaluate(() => ({
    zakazky: window.Etalon.data.db.zakazky.length,
    klienti: window.Etalon.data.db.klienti.length,
    zaznamy: window.Etalon.data.db.zaznamy.length,
    chyba: window.__osivo || null
  }));
  if (nasazeno.chyba) chyby.push('CHYBA: ' + nasazeno.chyba);
  if (!nasazeno.zakazky) {
    chyby.push('CHYBA: ukázka se nenasadila, appka běží prázdná a úkony nemají nad čím počítat');
  }

  await odkliz(p, skin);

  // Detaily se bez id kreslí jako prázdno, což je správně, ale nezkouší
  // se tím nic. Průchod jim proto podstrčí první živou zakázku a klienta.
  const ARG = await p.evaluate(() => {
    const D = window.Etalon.data;
    return {
      zakazka: (D.zive()[0] || D.db.zakazky[0] || {}).id || null,
      klient: (D.db.klienti[0] || {}).id || null
    };
  });

  const radky = [];
  for (const v of POHLEDY) {
    if (jen && v !== jen) continue;
    await p.evaluate(([v, id]) => window.Etalon.app.jdi(v, id), [v, ARG[v] || null]);
    await p.waitForTimeout(420);

    const m = await p.evaluate(() => {
      const el = document.querySelector('.view.on .screen');
      if (!el) return null;
      const stage = el.querySelector('.stage');
      const dock = el.querySelector('.dock');
      const raised = [...el.querySelectorAll('.obj, .instrument, .pill, .flap, .groove, .field, .card, .jar, .krytka')]
        .filter(n => !n.closest('.dock'))
        .map(n => { const r = n.getBoundingClientRect(); return r.width * r.height; })
        .reduce((a, c) => a + c, 0);
      const r = el.getBoundingClientRect();
      let clear = null;
      if (stage) {
        const kids = [...stage.children].filter(n => n.getBoundingClientRect().height > 0);
        const last = kids[kids.length - 1];
        if (last) clear = Math.round(stage.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom);
      }
      return {
        preteceni: stage ? Math.max(0, stage.scrollHeight - stage.clientHeight) : 0,
        nadListou: dock ? clear : null,
        vystoupleProc: Math.round(100 * raised / (r.width * r.height)),
        prazdne: el.innerText.trim().length < 12,
        rozbite: el.closest('.view').classList.contains('rozbite')
      };
    });

    if (m) {
      radky.push({ pohled: v, ...m });
      await p.screenshot({ path: path.join(OUT, 'app-' + v + '-' + skin.slice(5) + '.png') });
    } else {
      chyby.push('CHYBA: pohled ' + v + ' se nezobrazil');
    }
  }

  // Zkouška úkonů: co appka doopravdy dělá, ne jen jak vypadá.
  const ukony = [];
  async function zkus(popis, fn) {
    try {
      const r = await p.evaluate(fn);
      ukony.push((r === false ? 'SELHALO ' : 'ok      ') + popis + (r && r !== true ? ' -> ' + r : ''));
    } catch (e) {
      ukony.push('SELHALO ' + popis + ' -> ' + e.message);
    }
  }

  // Čas se neměří, dopisuje se. Zkouška je proto zápis hodin, ne stopky.
  await zkus('ruční zápis hodin přidá záznam', () => {
    const D = window.Etalon.data;
    const z = D.zive()[0];
    const pred = D.db.zaznamy.length;
    const predMin = D.minutyZakazky(z.id);
    D.pridejZaznam(z.id, 90, 'zakázka', 'zkouška');
    const zapsany = D.db.zaznamy[D.db.zaznamy.length - 1];
    return D.db.zaznamy.length === pred + 1 &&
      D.minutyZakazky(z.id) === predMin + 90 &&
      zapsany.den === D.den(D.dnes())
      ? 'zapsáno 90 min na ' + z.cislo : false;
  });

  // Runway je hlavní číslo stejnojmenné obrazovky. Bez zůstatku se nesmí spočítat,
  // s vyplněným zůstatkem musí být dvanáct měsíců a odpověď.
  await zkus('vyhled() vrátí dvanáct měsíců a runway', () => {
    const D = window.Etalon.data;
    const puvodni = D.db.nastaveni.zustatek;

    D.nastav('zustatek', 0);
    const bez = D.vyhled();
    if (bez.maZustatek || bez.runwayTydnu !== null || bez.runwayMesicu !== null) {
      D.nastav('zustatek', puvodni);
      return false;
    }

    D.nastav('zustatek', 120000);
    const s = D.vyhled();
    D.nastav('zustatek', puvodni);
    if (s.mesice.length !== 12 || !s.maZustatek) return false;
    // Runway je buď číslo týdnů s datem, nebo poctivé null ve významu
    // "do roka peníze nedojdou". Nula bez zůstatku by byla lež.
    const zna = s.runwayTydnu !== null;
    if (zna && !(s.doKdy instanceof Date)) return false;
    if (!zna && s.doKdy !== null) return false;
    return '12 měsíců, runway ' + (zna ? s.runwayTydnu + ' týdnů' : 'přes rok');
  });

  await zkus('terminovnik() vrátí povinnosti a aspoň jedna platí', () => {
    const D = window.Etalon.data;
    const t = D.terminovnik();
    const plati = t.filter(x => x.plati);
    if (!t.length || !plati.length) return false;
    // Co platí, musí stát nahoře: z toho plyne práce teď.
    if (!t[0].plati) return false;
    const uplny = t.every(x => x.co && x.koho && x.prodam && x.kdy);
    return uplny ? t.length + ' povinností, platí ' + plati.length : false;
  });

  await zkus('sjednaný paušál se projeví v pausalniPrijem()', () => {
    const D = window.Etalon.data;
    const z = D.peceBezPausalu()[0];
    if (!z) return false;
    const pred = D.pausalniPrijem();
    const predPipeline = D.pipeline().filter(x => x.druh === 'pausal').length;
    // Stejná cesta, jakou jde karta klienta v 40-obchod.js.
    D.zmen(d => { d.zakazky.forEach(x => { if (x.id === z.id) x.pausal = 5000; }); });
    const po = D.pausalniPrijem();
    const poPipeline = D.pipeline().filter(x => x.druh === 'pausal').length;
    return po === pred + 5000 && poPipeline === predPipeline + 12
      ? po + ' Kč měsíčně, ' + poPipeline + ' plateb v pipeline' : false;
  });

  await zkus('predpoved() vrací šest měsíců a odděluje jisté od vážených', () => {
    const D = window.Etalon.data;
    const m = D.predpoved();
    if (m.length !== 6) return false;
    const sedi = m.every(x => x.castka === x.jiste + x.vazene && x.nazev && x.mesic);
    if (!sedi) return false;
    const jiste = m.reduce((a, x) => a + x.jiste, 0);
    const vazene = m.reduce((a, x) => a + x.vazene, 0);
    return '6 měsíců, jisté ' + jiste + ' a vážené ' + vazene;
  });

  await zkus('nová zakázka vznikne a dostane číslo', () => {
    const D = window.Etalon.data;
    const id = D.novaZakazka({ klient: D.db.klienti[0].id, nazev: 'Zkouška', typ: 'Web', cena: 12000, odhad: 8 });
    const z = D.zakazka(id);
    return z && z.cislo ? 'číslo ' + z.cislo : false;
  });

  await zkus('posun fáze zapíše historii', () => {
    const D = window.Etalon.data;
    const z = D.zive()[0];
    const pred = (z.historie || []).length;
    const nova = D.posunFazi(z.id, 1);
    return nova && D.zakazka(z.id).historie.length === pred + 1 ? nova : false;
  });

  await zkus('zápis se zařadí z Inboxu', () => {
    const D = window.Etalon.data;
    D.novyZapis('Galochrom potřebuje scoring', 'psaní');
    const n = D.zaradVse();
    return D.nezarazene().length === 0 ? 'zařazeno ' + n : false;
  });

  await zkus('fakturace vytvoří platbu', () => {
    const D = window.Etalon.data;
    const z = D.db.zakazky.filter(x => D.kFakturaci(x) > 0)[0];
    if (!z) return 'nic k fakturaci, přeskočeno';
    const pred = D.db.platby.length;
    const c = D.fakturuj(z.id);
    return D.db.platby.length === pred + 1 && c > 0 ? c + ' Kč' : false;
  });

  await zkus('hledání najde zakázku i klienta', () => {
    const r = window.Etalon.data.hledej('galo');
    return r.length >= 2 ? r.length + ' nálezů' : false;
  });

  await zkus('QR platba se spočítá', () => {
    const m = window.Etalon.qr.mrizka('SPD*1.0*ACC:CZ6508000000192000145399*AM:1000.00*CC:CZK');
    return m && m.length >= 21 ? m.length + ' modulů' : false;
  });

  await zkus('export a import projdou tam a zpátky', () => {
    const D = window.Etalon.data;
    const pred = D.db.zakazky.length;
    D.import(D.export());
    return D.db.zakazky.length === pred ? pred + ' zakázek' : false;
  });

  await zkus('vypnutý modul zmizí z nabídky', () => {
    const D = window.Etalon.data;
    D.prepniModul('Promises');
    const skryto = D.db.nastaveni.vypnute.indexOf('Promises') >= 0;
    D.prepniModul('Promises');
    return skryto;
  });

  await zkus('plochý režim zahodí stíny', () => {
    document.body.classList.add('plochy');
    const el = document.querySelector('.view.on .pill') || document.querySelector('.medallion');
    const s = el ? getComputedStyle(el).boxShadow : 'none';
    document.body.classList.remove('plochy');
    return s === 'none';
  });

  // Tři zkoušky na Runway jako obrazovku, ne jako výpočet. Číslo bez
  // stavu účtu je nejdražší lež, jakou umí appka vyrobit: vypadá jako
  // údaj a rozhoduje se podle ní o penězích.
  await zkus('Runway bez zůstatku pošle do nastavení místo čísla', () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    const puvodni = D.db.nastaveni.zustatek;
    D.nastav('zustatek', 0);
    A.jdi('vyhled');
    const el = document.querySelector('.view[data-view="vyhled"]');
    const q = k => el.querySelector('[data-p="' + k + '"]');
    const vidim = el.innerText;
    const cesta = q('vyzva').querySelector('[data-go="nastaveni"]');
    D.nastav('zustatek', puvodni);
    if (q('vyzva').hidden || !q('runway').hidden || !cesta) return false;
    // Na displeji nesmí stát runway ani nula týdnů, jen výzva.
    if (/týdn|přes rok/i.test(vidim)) return false;
    return 'výzva a cesta do nastavení';
  });

  await zkus('vyplněný zůstatek přepočítá Runway hned', () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    D.nastav('zustatek', 0);
    A.jdi('nastaveni');
    const nast = document.querySelector('.view[data-view="nastaveni"]');
    const pole = nast.querySelector('[data-pole="zustatek"]');
    pole.value = '180 000';
    pole.dispatchEvent(new Event('change', { bubbles: true }));
    if (D.db.nastaveni.zustatek !== 180000) return false;
    A.jdi('vyhled');
    const el = document.querySelector('.view[data-view="vyhled"]');
    const q = k => el.querySelector('[data-p="' + k + '"]');
    if (!q('vyzva').hidden || q('runway').hidden) return false;
    const kdy = q('doKdy').textContent;
    return /^do /.test(kdy) ? D.vyhled().runwayTydnu + ' týdnů, ' + kdy : false;
  });

  await zkus('daňový režim změní odtok i runway', () => {
    const D = window.Etalon.data;
    D.nastav('zustatek', 180000);
    const snap = () => {
      const v = D.vyhled();
      return { odtok: v.odtok.celkem, dnu: v.runwayDnu, kdy: v.doKdy && v.doKdy.getTime() };
    };
    const byl = D.db.nastaveni.danovyRezim;
    const a = snap();
    D.nastav('danovyRezim', byl === 'pausalni' ? 'zalohy' : 'pausalni');
    const b = snap();
    D.nastav('danovyRezim', byl);
    if (a.odtok === b.odtok) return false;
    if (a.dnu === null || b.dnu === null) return false;
    if (a.dnu === b.dnu || a.kdy === b.kdy) return false;
    return 'odtok ' + a.odtok + ' na ' + b.odtok + ', runway ' + a.dnu + ' na ' + b.dnu + ' dní';
  });

  // Audit je jediný modul, který se celý ovládá přes cizí obrazovku:
  // rytý řádek na Runway, detail nálezu v plachtě, odložení. Zkouší se
  // proto celá cesta, ne jen výpočet. Rozejít se to umí přesně na těch
  // švech, protože každý konec drží jiný soubor.
  await zkus('z Runway na nález a odložení ho schová', async () => {
    const D = window.Etalon.data;
    const A = window.Etalon.app;
    const pockej = () => new Promise(r => setTimeout(r, 220));

    A.jdi('vyhled');
    await pockej();
    const radek = document.querySelector('[data-p="revize-radek"] [data-go="revize"]');
    if (!radek) return false;
    const napis = radek.textContent.replace(/\s+/g, ' ').trim();
    radek.click();
    await pockej();
    if (!document.querySelector('.view.on[data-view="revize"]')) return false;

    const pred = D.nalezy();
    const rada = document.querySelectorAll('.view.on [data-akce="nalez"]');
    if (!rada.length || rada.length !== pred.length) return false;
    const id = rada[0].dataset.id;
    rada[0].click();
    await pockej();

    const plachta = document.querySelector('.plocha.on');
    if (!plachta) return false;
    // Jediný vystouplý předmět v celém Auditu je tlačítko akce, a je až
    // tady, o vrstvu výš než seznam.
    if (plachta.querySelectorAll('.pill').length !== 1) return false;
    const odloz = plachta.querySelector('[data-akce="odloz"]');
    if (!odloz) return false;
    odloz.click();
    await pockej();

    const po = D.nalezy();
    if (po.some(n => n.id === id)) return false;
    if (po.length !== pred.length - 1) return false;
    if (!D.db.odlozeneNalezy[id]) return false;
    // Odložený nález se dá pořád otevřít, jinak by odložení nešlo vzít
    // zpátky.
    if (!D.nalez(id)) return false;
    // Počítají se jen viditelné řádky. Když se odloží poslední nález,
    // schová se celý obsazený stav i s číslem, ale uzly v něm zůstanou
    // ležet, a querySelectorAll o schované nic neví.
    const zbylo = [...document.querySelectorAll('.view.on [data-akce="nalez"]')]
      .filter(n => n.getBoundingClientRect().height > 0).length;
    if (zbylo !== po.length) return false;

    // Uklidit po sobě, ať se s tím nepočítá jinde v průchodu.
    D.zmen(d => { delete d.odlozeneNalezy[id]; });
    return napis + ', odloženo ' + id + ', zbylo ' + zbylo;
  });

  await p.close();

  // Prázdná appka. Zkouší se až tady, v čerstvém okně, protože ukázka
  // z prvního průchodu leží v jeho úložišti a do prázdna nesmí.
  // Při zkoušení jedné obrazovky se přeskakuje, to je práce na minutu
  // a prázdný průchod by ji protáhl na dvě.
  const prazdna = jen ? null : await prazdnaAppka(b);

  await b.close();

  // Přiznané výjimky. Obojí je výjimka z metafory, ne z pohodlnosti,
  // a je popsaná v hlavičce příslušného fragmentu.
  const VYJIMKY = {
    klienti: 'krabice s kartami, karty jsou otisky do panelu',
    rejstrik: 'rozcestník náhledu, 22 řádků se nemá vejít na displej'
  };

  const sirka = Math.max(...radky.map(r => r.pohled.length), 14);
  console.log('pohled'.padEnd(sirka) + '  pretec  nadListou  vystoupleProc');
  let spatne = 0;
  radky.forEach(r => {
    const vyjimka = VYJIMKY[r.pohled];
    const bad = r.rozbite || (!vyjimka && (r.vystoupleProc > 18 || r.prazdne));
    if (bad) spatne++;
    console.log(
      r.pohled.padEnd(sirka) +
      String(r.preteceni).padStart(8) +
      String(r.nadListou === null ? '.' : r.nadListou).padStart(11) +
      String(r.vystoupleProc).padStart(15) +
      (bad ? '   <<<' + (r.rozbite ? ' rozbitá' : '') + (r.prazdne ? ' prázdná' : '')
           : (vyjimka ? '   výjimka: ' + vyjimka : ''))
    );
  });
  const roluje = radky.filter(r => r.preteceni > 0 && !VYJIMKY[r.pohled]);
  if (roluje.length) {
    console.log('\nRoluje se na: ' + roluje.map(r => r.pohled + ' (+' + r.preteceni + ')').join(', '));
    console.log('To není chyba. Plocha appky roluje schválně, protože seznamy rostou');
    console.log('s daty a dynamický typ zvětšuje písmo. Vejít se musí galerie, ne appka.');
  }

  console.log('');
  console.log('ukázka nasazená do appky: ' + nasazeno.zakazky + ' zakázek, ' +
              nasazeno.klienti + ' klientů, ' + nasazeno.zaznamy + ' záznamů času');
  console.log('');
  ukony.forEach(u => console.log(u));

  // Prázdná appka má vlastní odstavec, protože je to vlastní otázka:
  // ne jestli appka umí počítat, ale jestli se dá vůbec otevřít, když
  // v ní ještě nic není.
  let prazdnePotize = 0;
  if (prazdna) {
    prazdnePotize = prazdna.potize.length + prazdna.chyby.length;
    console.log('\nPRÁZDNÁ APPKA, tak jak se otevře po instalaci:');
    console.log('  pohledů projito ' + prazdna.pohledu +
                ', výpočtů nad prázdnem ' + prazdna.vypoctu +
                ', použitelná za ' + prazdna.pouzitelna + ' ms');
    if (prazdna.zmizele.length) {
      console.log('  pohledy ze seznamu POHLEDY, které v appce nejsou: ' + prazdna.zmizele.join(', '));
    }
    if (prazdna.nezname.length) {
      console.log('  pohledy v appce, které hlavní průchod nezkouší: ' + prazdna.nezname.join(', '));
    }
    if (prazdnePotize) {
      prazdna.potize.forEach(x => console.log('  POTÍŽ: ' + x));
      prazdna.chyby.forEach(x => console.log('  ' + x));
    } else {
      console.log('  bez chyby v konzoli, každý pohled se vykreslil a nic nepočítá s prázdnem');
    }
  }

  console.log('');
  if (chyby.length) {
    console.log('CHYBY:');
    chyby.slice(0, 20).forEach(c => console.log('  ' + c));
  }
  const selhalo = ukony.filter(u => u.startsWith('SELHALO')).length;
  // Použitelná znamená vykreslená obrazovka s obsahem, ne doběhlé úložiště.
  // Kdyby se čekalo na IndexedDB, bylo by tu skoro o vteřinu víc.
  console.log('použitelná za ' + pouzitelna + ' ms od otevření');
  console.log('obrazovek ' + radky.length + ', k opravě ' + spatne +
              ', úkonů selhalo ' + selhalo + ', chyb ' + chyby.length +
              (prazdna ? ', v prázdné appce potíží ' + prazdnePotize : ''));
  console.log('snímky v ' + OUT);
  process.exit(chyby.length || selhalo || spatne || prazdnePotize ? 1 : 0);
})();
