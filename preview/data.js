/* ============================================================
   Etalon, data.

   Deset entit z docs/04-plan.md, uložené na zařízení a nikam neodesílané.
   Zásada 3 z konceptu: moje data zůstávají moje. Žádný server, žádný účet,
   žádná analytika. Když spadne internet, appka funguje dál.

   Kronika se neukládá zvlášť, skládá se dotazem přes ostatní tabulky
   podle data. Stejně tak Panel, Kasa a Výkaz: nedrží žádná vlastní čísla,
   všechno se počítá ze záznamů, plateb a zakázek.

   Osivo je vázané na dnešek, ne na pevné datum. Appka je proto živá
   i za rok: zakázka rozdělaná dneska je rozdělaná i zítra.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  var KLIC = 'etalon-data';
  var VERZE = 1;

  // ============================================================
  // ČAS. Jedno místo, odkud se bere dnešek, aby se dal posunout.
  // ============================================================

  var DEN = 86400000;

  function dnes() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function posun(datum, dnu) {
    return new Date(datum.getTime() + dnu * DEN);
  }

  /** Datum jako YYYY-MM-DD. Ukládá se takhle, ne jako čas v milisekundách,
      aby se soubor s daty dal přečíst očima. */
  function den(d) {
    return d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }

  function zDne(s) {
    var c = String(s).split('-');
    return new Date(+c[0], +c[1] - 1, +c[2]);
  }

  /** Pondělí toho týdne, do kterého datum spadá. */
  function pondeli(d) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var w = (x.getDay() + 6) % 7;
    return posun(x, -w);
  }

  function stejnyMesic(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  }

  // ============================================================
  // FÁZE ZAKÁZKY. Přesně ty moje, viz docs/02-moduly.md.
  // ============================================================

  var FAZE = ['poptávka', 'hovor', 'nabídka', 'záloha', 'stavba',
              'předání', 'doplaceno', 'péče'];

  /** Od téhle fáze dál je práce hotová a dá se fakturovat. */
  var FAZE_PREDANO = FAZE.indexOf('předání');

  // Stopky jsou pryč (viz 08-cim-nahradit-cas.md), takže z pěti kategorií
  // zbyly dvě. Rozlišení, které něco mění, je jediné: počítá se ta hodina
  // do fakturace, nebo je to režie? Zbytek byl třídění pro třídění.
  var KATEGORIE = ['zakázka', 'režie'];

  // ============================================================
  // OSIVO
  // Konzistentní s náhledem: 023 Galochrom ve stavbě, 024 MedicalStore
  // v nabídce, 025 Ippa Caffe po hovoru, 019 v péči, 026 poptávka.
  // ============================================================

  function osivo() {
    var d0 = dnes();
    var zacatekMesice = new Date(d0.getFullYear(), d0.getMonth(), 1);
    var po = pondeli(d0);

    var klienti = [
      { id: 'k1', jmeno: 'Galochrom', ico: '27082541', kontakt: 'pavel@galochrom.cz',
        odkud: 'doporučení', mesto: 'Brno', poznamka: 'Rozhoduje majitel, mailem odpovídá do hodiny.',
        prvni: den(posun(d0, -96)) },
      { id: 'k2', jmeno: 'MedicalStore', ico: '04455211', kontakt: 'nakup@medicalstore.cz',
        odkud: 'formulář na webu', mesto: 'Praha', poznamka: 'Chtějí AI akvizici, rozpočet zatím neřekli.',
        prvni: den(posun(d0, -34)) },
      { id: 'k3', jmeno: 'Ippa Caffe', ico: '19274830', kontakt: 'tereza@ippacaffe.cz',
        odkud: 'osobně', mesto: 'Brno', poznamka: 'Malý web, rychlé rozhodování, platí hned.',
        prvni: den(posun(d0, -12)) },
      { id: 'k4', jmeno: 'Autoservis Topinka', ico: '63482910', kontakt: 'topinka@autotopinka.cz',
        odkud: 'doporučení', mesto: 'Kuřim', poznamka: 'Web běží, jednou za čtvrt roku drobná úprava.',
        prvni: den(posun(d0, -420)) },
      { id: 'k5', jmeno: 'Ergosenc', ico: '08812774', kontakt: 'info@ergosenc.cz',
        odkud: 'LinkedIn', mesto: 'Olomouc', poznamka: 'Zatím jen poptávka, nekvalifikováno.',
        prvni: den(posun(d0, -5)) }
    ];

    var zakazky = [
      {
        id: 'z023', cislo: '023', klient: 'k1', nazev: 'Akviziční pipeline',
        typ: 'Automatizace', faze: 4, cenaTyp: 'pevná', cena: 86000, zaloha: 43000,
        termin: den(posun(d0, 12)), odhad: 60,
        dalsiKrok: 'Poslat náhled ke schválení.',
        odkazy: [
          { nazev: 'Repozitář', kam: 'github' },
          { nazev: 'Náhled', kam: 'vercel' }
        ],
        checklist: 'web',
        historie: [
          { faze: 0, kdy: den(posun(d0, -96)) },
          { faze: 1, kdy: den(posun(d0, -89)) },
          { faze: 2, kdy: den(posun(d0, -81)) },
          { faze: 3, kdy: den(posun(d0, -66)) },
          { faze: 4, kdy: den(posun(d0, -41)) }
        ]
      },
      {
        id: 'z024', cislo: '024', klient: 'k2', nazev: 'AI akvizice',
        typ: 'Agent', faze: 2, cenaTyp: 'pevná', cena: 64000, zaloha: 0,
        termin: den(posun(d0, 38)), odhad: 44,
        dalsiKrok: 'Připomenout nabídku, leží 7 dní.',
        odkazy: [],
        checklist: 'agent',
        historie: [
          { faze: 0, kdy: den(posun(d0, -34)) },
          { faze: 1, kdy: den(posun(d0, -21)) },
          { faze: 2, kdy: den(posun(d0, -7)) }
        ]
      },
      {
        id: 'z025', cislo: '025', klient: 'k3', nazev: 'Web',
        typ: 'Web', faze: 1, cenaTyp: 'pevná', cena: 24000, zaloha: 0,
        termin: den(posun(d0, 54)), odhad: 18,
        dalsiKrok: 'Sepsat rozsah z hovoru a poslat nabídku.',
        odkazy: [],
        checklist: 'web',
        historie: [
          { faze: 0, kdy: den(posun(d0, -12)) },
          { faze: 1, kdy: den(posun(d0, -1)) }
        ]
      },
      {
        id: 'z019', cislo: '019', klient: 'k4', nazev: 'Web',
        typ: 'Web', faze: 7, cenaTyp: 'pevná', cena: 38000, zaloha: 19000,
        termin: den(posun(d0, -180)), odhad: 26,
        dalsiKrok: 'Čtvrtletní kontrola, nic nehoří.',
        // Nula znamená, že paušál není sjednaný. Je to nejtučnější řádek
        // z 08-cim-nahradit-cas.md: dva klienti po pěti tisících měsíčně
        // jsou 120 000 Kč jistého ročně, tedy víc než celá úspora appky.
        pausal: 0,
        odkazy: [{ nazev: 'Web', kam: 'safari' }],
        checklist: 'web',
        historie: [
          { faze: 0, kdy: den(posun(d0, -420)) },
          { faze: 4, kdy: den(posun(d0, -300)) },
          { faze: 6, kdy: den(posun(d0, -190)) },
          { faze: 7, kdy: den(posun(d0, -180)) }
        ]
      },
      {
        // Hotová práce, která čeká na vystavení. Bez ní by osivo nikdy
        // neprošlo cestu Výkaz, podklad k faktuře, Kasa, a zkouška by
        // hlásila "nic k fakturaci". Etapa dvě z 07-dodelani.md stojí
        // právě na téhle cestě, tak musí být čím ji projít.
        id: 'z020', cislo: '020', klient: 'k4', nazev: 'Úprava webu',
        typ: 'Web', faze: 5, cenaTyp: 'hodinová', cena: 0, zaloha: 0,
        termin: den(posun(d0, -2)), odhad: 6,
        dalsiKrok: 'Vystavit fakturu, práce je předaná.',
        odkazy: [], checklist: 'web',
        historie: [
          { faze: 0, kdy: den(posun(d0, -21)) },
          { faze: 4, kdy: den(posun(d0, -14)) },
          { faze: 5, kdy: den(posun(d0, -2)) }
        ]
      },
      {
        id: 'z026', cislo: '026', klient: 'k5', nazev: 'Poptávka',
        typ: 'Audit', faze: 0, cenaTyp: 'hodinová', cena: 0, zaloha: 0,
        termin: '', odhad: 0,
        dalsiKrok: 'Kvalifikovat, nebo slušně odmítnout.',
        odkazy: [],
        checklist: 'audit',
        historie: [{ faze: 0, kdy: den(posun(d0, -5)) }]
      }
    ];

    // Záznamy času. Rozložené tak, aby tenhle týden vyšlo kolem 31,5 hodiny
    // a měsíc dával čísla, která sedí na Panel a na Kasu.
    var zaznamy = [];
    var poradi = 0;
    function zapisCas(datum, zakazka, minuty, kategorie, popis, fakt, hotovo) {
      zaznamy.push({
        id: 'c' + (++poradi),
        zakazka: zakazka,
        den: den(datum),
        zacatek: 9 * 60 + (poradi * 37) % 300,
        minuty: minuty,
        kategorie: kategorie,
        popis: popis,
        fakturovatelne: fakt !== false,
        fakturovano: hotovo === true
      });
    }

    // Tenhle týden, den po dni od pondělí po dnešek.
    var tydenPlan = [
      [z(4, 55), z(1, 5)],
      [z(5, 10), z(0, 50)],
      [z(4, 45), z(1, 15)],
      [z(4, 50), z(1, 10)],
      [z(2, 30), z(0, 30)],
      [z(0, 0), z(0, 0)],
      [z(1, 50), z(0, 30)]
    ];
    function z(h, m) { return h * 60 + m; }

    var dnuVTydnu = Math.floor((d0 - po) / DEN);
    for (var i = 0; i <= dnuVTydnu; i++) {
      var dd = posun(po, i);
      var plan = tydenPlan[i] || [0, 0];
      if (plan[0] > 0) {
        zapisCas(dd, i % 3 === 1 ? 'z024' : 'z023', plan[0], 'zakázka',
                 i % 3 === 1 ? 'Rozpis nabídky' : 'Stavba pipeline');
      }
      if (plan[1] > 0) {
        zapisCas(dd, null, plan[1], 'režie', 'Mail a papíry', false);
      }
    }

    // Zbytek měsíce zpětně, aby výkaz nebyl prázdný a součty byly poctivé.
    for (var j = 1; j <= 26; j++) {
      var dz = posun(po, -j);
      if (dz < zacatekMesice) break;
      var vikend = dz.getDay() === 0 || dz.getDay() === 6;
      if (vikend) continue;
      zapisCas(dz, j % 4 === 0 ? 'z024' : 'z023', 240 + (j * 23) % 180, 'zakázka',
               'Stavba pipeline');
      if (j % 3 === 0) zapisCas(dz, null, 45, 'obchod', 'Hovor a poznámky', false);
    }

    // Minulé měsíce, jen souhrnně, kvůli ročnímu přehledu a limitu DPH.
    // Zásuvka. Doplacené zakázky mizí z ponku, ale zůstávají v hledání
    // a ve statistikách, protože z nich se počítá obrat, průměrná zakázka
    // i limit pro plátcovství DPH. Jedna na každý uplynulý měsíc.
    var archivniNazvy = ['Import objednávek', 'Školení k AI Actu', 'Web na míru',
                         'Napojení skladu', 'Audit procesů', 'Reklamy, správa',
                         'Chatbot na web', 'Rozpis směn', 'Export do CRM',
                         'Web na míru', 'Automat na faktury'];
    var platbyArchiv = [];
    for (var m = 1; m <= 11; m++) {
      var stred = new Date(d0.getFullYear(), d0.getMonth() - m, 14);
      var minutArchiv = 60 * (58 + (m * 13) % 34);
      var idA = 'z' + String(19 - m).padStart(3, '0');
      var cenaA = Math.round(minutArchiv / 60 * 1200 / 1000) * 1000;
      zakazky.push({
        id: idA, cislo: String(19 - m).padStart(3, '0'),
        klient: klienti[m % 4].id,
        nazev: archivniNazvy[m - 1],
        typ: m % 3 === 0 ? 'Automatizace' : (m % 3 === 1 ? 'Web' : 'Školení'),
        faze: 6, cenaTyp: 'pevná', cena: cenaA, zaloha: Math.round(cenaA / 2),
        termin: den(posun(stred, 8)), odhad: Math.round(minutArchiv / 60),
        dalsiKrok: '', odkazy: [], checklist: 'web',
        historie: [
          { faze: 0, kdy: den(posun(stred, -34)) },
          { faze: 4, kdy: den(posun(stred, -14)) },
          { faze: 6, kdy: den(posun(stred, 8)) }
        ]
      });
      zapisCas(stred, idA, minutArchiv, 'zakázka', 'Stavba', true, true);
      platbyArchiv.push({
        id: 'pa' + m, zakazka: idA,
        cislo: posun(stred, 8).getFullYear() + '/' + String(120 - m * 3).padStart(3, '0'),
        castka: cenaA, druh: 'doplatek',
        vystaveno: den(posun(stred, 8)), splatnost: den(posun(stred, 22)),
        zaplaceno: den(posun(stred, 16))
      });
    }

    // Dorovnání na odpracovaný čas, který zakázka podle svého stáří má mít.
    // Bez tohohle by zakázka založená před třemi měsíci vypadala jako nová,
    // protože smyčky výš sahají jen do začátku tohohle měsíce.
    var doted = { z023: 38.5 * 60, z024: 9 * 60, z025: 1.5 * 60, z020: 6 * 60 };
    Object.keys(doted).forEach(function (id) {
      var uz = zaznamy.reduce(function (a, c) {
        return c.zakazka === id ? a + c.minuty : a;
      }, 0);
      var chybi = doted[id] - uz;
      if (chybi < 30) return;
      var kdy = zakazky.filter(function (x) { return x.id === id; })[0].historie[0].kdy;
      // Rozdělaná a předaná práce zůstává nevyfakturovaná, ostatní je
      // dávno na faktuře. Bez toho rozdílu by Panel neměl co ukázat
      // v čísle K faktuře a Výkaz by neměl co vystavit.
      var uzNaFakture = ['z023', 'z020'].indexOf(id) < 0;
      zapisCas(posun(zDne(kdy), 3), id, chybi, 'zakázka', 'Práce před tímhle měsícem',
               true, uzNaFakture);
    });

    var platby = [
      { id: 'p1', zakazka: 'z023', cislo: '2024/018', castka: 43000, druh: 'záloha',
        vystaveno: den(posun(d0, -66)), splatnost: den(posun(d0, -52)),
        zaplaceno: den(posun(d0, -60)) },
      { id: 'p2', zakazka: 'z019', cislo: '2024/021', castka: 26400, druh: 'doplatek',
        vystaveno: den(zacatekMesice), splatnost: den(posun(zacatekMesice, 14)),
        zaplaceno: den(posun(zacatekMesice, 6)) },
      { id: 'p3', zakazka: 'z023', cislo: '', castka: 43000, druh: 'doplatek',
        vystaveno: '', splatnost: den(posun(d0, 26)), zaplaceno: null },
      { id: 'p4', zakazka: 'z019', cislo: '2024/019', castka: 11600, druh: 'doplatek',
        vystaveno: den(posun(d0, -22)), splatnost: den(posun(d0, -8)), zaplaceno: null }
    ].concat(platbyArchiv);

    var nabidky = [
      { id: 'n1', klient: 'k2', zakazka: 'z024', cena: 64000, stav: 'odeslaná',
        odeslano: den(posun(d0, -7)), odpoved: null, duvod: '',
        polozky: [
          { nazev: 'Analýza a rozsah', mnozstvi: 1, cena: 12000 },
          { nazev: 'Stavba agenta', mnozstvi: 1, cena: 42000 },
          { nazev: 'Zaškolení', mnozstvi: 1, cena: 10000 }
        ] },
      { id: 'n2', klient: 'k3', zakazka: 'z025', cena: 24000, stav: 'rozepsaná',
        odeslano: '', odpoved: null, duvod: '',
        polozky: [{ nazev: 'Web na míru', mnozstvi: 1, cena: 24000 }] },
      { id: 'n3', klient: 'k1', zakazka: 'z023', cena: 86000, stav: 'přijatá',
        odeslano: den(posun(d0, -81)), odpoved: den(posun(d0, -70)), duvod: '',
        polozky: [{ nazev: 'Akviziční pipeline', mnozstvi: 1, cena: 86000 }] },
      { id: 'n4', klient: 'k5', zakazka: null, cena: 18000, stav: 'odmítnutá',
        odeslano: den(posun(d0, -140)), odpoved: den(posun(d0, -128)),
        duvod: 'cena', polozky: [{ nazev: 'Technický audit', mnozstvi: 1, cena: 18000 }] }
    ];

    var zapisy = [
      { id: 'w1', text: 'Scoring do pipeline', prepis: 'Do pipeline přidat scoring leadů podle oboru a velikosti firmy.',
        zdroj: 'hlas', vazba: null, navrh: 'z023', zarazeno: false, cas: posun(d0, 0).getTime() - 2 * 3600000 },
      { id: 'w2', text: 'Ozvat se v pátek', prepis: 'Ergosenc se chtěl ozvat sám, ale radši zavolat v pátek dopoledne.',
        zdroj: 'hlas', vazba: null, navrh: 'z026', zarazeno: false, cas: posun(d0, 0).getTime() - 4 * 3600000 },
      { id: 'w3', text: 'Fotky z provozu', prepis: 'Tereza pošle fotky z kavárny, půjdou na web místo stocku.',
        zdroj: 'sdílení', vazba: null, navrh: 'z025', zarazeno: false, cas: posun(d0, -1).getTime() + 16 * 3600000 },
      { id: 'w4', text: 'Rozsah pipeline', prepis: 'Rozsah: import leadů, obohacení z ARES, scoring, export do CRM.',
        zdroj: 'hovor', vazba: 'z023', navrh: null, zarazeno: true, cas: posun(d0, -7).getTime() }
    ];

    var sliby = [
      { id: 's1', text: 'Poslat náhled Galochromu', komu: 'k1',
        termin: den(posun(d0, 1)), splneno: false },
      { id: 's2', text: 'Připomenout nabídku MedicalStore', komu: 'k2',
        termin: den(d0), splneno: false },
      { id: 's3', text: 'Podklad k faktuře 024', komu: null,
        termin: den(d0), splneno: false },
      { id: 's4', text: 'Poslat rozpis hodin za červenec', komu: 'k4',
        termin: den(posun(d0, -3)), splneno: true }
    ];

    var rozhodnuti = [
      { id: 'r1', zakazka: 'z023', co: 'Middleware místo migrace',
        proc: 'Klient nechce sahat do CRM, které používá obchod denně. Middleware jde nasadit bez výpadku a dá se vypnout.',
        zavrzeno: 'Přímá migrace dat do nového CRM.', datum: den(posun(d0, -58)) },
      { id: 'r2', zakazka: 'z024', co: 'Vlastní scoring, ne hotové řešení',
        proc: 'Hotová služba počítá skóre z dat, která nemáme. Vlastní pravidla jsou hloupá, ale vysvětlitelná.',
        zavrzeno: 'Nákup skóre od třetí strany.', datum: den(posun(d0, -18)) },
      { id: 'r3', zakazka: null, co: 'Fixní cena u webů, hodinovka u agentů',
        proc: 'U webu znám rozsah dopředu. U agenta se rozsah mění po prvním týdnu, fixní cena tam vždycky prodělá.',
        zavrzeno: 'Fixní cena na všechno.', datum: den(posun(d0, -120)) }
    ];

    var checklisty = [
      { id: 'web', nazev: 'Spuštění webu', polozky: [
        { text: 'Přesměrování ze staré adresy', done: true },
        { text: 'Certifikát a doména', done: true },
        { text: 'Měření návštěvnosti', done: true },
        { text: 'Formulář posílá kam má', done: false },
        { text: 'Záloha a přístupy předané', done: false }
      ] },
      { id: 'agent', nazev: 'Nasazení agenta', polozky: [
        { text: 'Rozsah písemně odsouhlasený', done: true },
        { text: 'Testovací data od klienta', done: true },
        { text: 'Limity a náklady na tokeny', done: false },
        { text: 'Zaškolení obsluhy', done: false },
        { text: 'Co dělat, když agent selže', done: false }
      ] },
      { id: 'audit', nazev: 'Technický audit', polozky: [
        { text: 'Přístupy do systémů', done: false },
        { text: 'Rozhovor s obsluhou', done: false },
        { text: 'Zpráva a doporučení', done: false }
      ] }
    ];

    var cenik = [
      { id: 'c1', nazev: 'Konzultace', cena: 1800, jednotka: 'hodina' },
      { id: 'c2', nazev: 'Web', cena: 24000, jednotka: 'od' },
      { id: 'c3', nazev: 'Automatizace a agenti', cena: 48000, jednotka: 'od' },
      { id: 'c4', nazev: 'Reklamy, správa', cena: 9000, jednotka: 'měsíc' },
      { id: 'c5', nazev: 'Školení', cena: 18000, jednotka: 'den' },
      { id: 'c6', nazev: 'Technický audit', cena: 18000, jednotka: 'od' }
    ];

    var naklady = [
      { id: 'x1', nazev: 'Vercel', castka: 480, perioda: 'měsíc' },
      { id: 'x2', nazev: 'Adobe', castka: 690, perioda: 'měsíc' },
      { id: 'x3', nazev: 'Apple Developer', castka: 200, perioda: 'měsíc' },
      { id: 'x4', nazev: 'Doména a mail', castka: 150, perioda: 'měsíc' },
      { id: 'x5', nazev: 'Účetní', castka: 1200, perioda: 'měsíc' }
    ];




    return {
      verze: VERZE,
      zalozeno: den(d0),
      nastaveni: {
        sazba: 1200,
        // Odtok peněz. Bez těchhle tří polí se runway spočítat nedá, viz
        // 08-cim-nahradit-cas.md. Zůstatek se přepisuje ručně jednou za čas,
        // protože appka nemá a nebude mít přístup k bankovnímu účtu.
        zustatek: 0,
        zustatekKdy: '',
        osobniOdber: 45000,
        // Paušální daň je pevná částka, ne procento. Zálohy na daň
        // a pojistné jsou procento z příjmu. Tvar odtoku je jiný,
        // tak se to musí rozlišit, ne odhadnout.
        danovyRezim: 'pausalni',
        pausalniDan: 9984,
        rezerva: 30,
        limitDPH: 2000000,
        limitDPHihned: 2536500,
        skin: 'auto',
        zvuk: false,
        plochy: false,
        zamek: true,
        tydenniStrop: 45,
        probuzeno: '',
        uvidel: false,
        svetlo: true,
        mikrofon: false,
        sloty: ['zakazky', 'vyhled', 'kasa', 'hromadka'],
        vypnute: []
      },
      klienti: klienti,
      zakazky: zakazky,
      zaznamy: zaznamy,
      platby: platby,
      nabidky: nabidky,
      zapisy: zapisy,
      sliby: sliby,
      rozhodnuti: rozhodnuti,
      checklisty: checklisty,
      cenik: cenik,
      naklady: naklady
    };
  }

  // ============================================================
  // ÚLOŽIŠTĚ
  //
  // IndexedDB, jak žádá 07-dodelani.md. Data musí přežít zavření
  // prohlížeče, restart telefonu i přechod do letadla.
  //
  // V paměti je jedna kopie, ze které se čte okamžitě, protože obrazovky
  // se kreslí synchronně. Zápis jde do IndexedDB opožděně, aby držení
  // stopek nebo psaní do pole neznamenalo transakci na každý znak.
  //
  // Když IndexedDB není (soukromé okno, otevření z disku v některých
  // prohlížečích), spadne se na localStorage. Appka musí fungovat i tam,
  // jen s menším stropem na velikost.
  // ============================================================

  var db = null;
  var posluchaci = [];
  var idb = null;
  var zapisCeka = null;
  var pripojeno = false;

  var DB_JMENO = 'etalon';
  var SKLAD = 'stav';

  function otevriIDB(hotovo) {
    if (!window.indexedDB) { hotovo(null); return; }
    var zadost;
    try { zadost = indexedDB.open(DB_JMENO, VERZE); } catch (e) { hotovo(null); return; }
    zadost.onupgradeneeded = function (e) {
      var d = e.target.result;
      if (!d.objectStoreNames.contains(SKLAD)) d.createObjectStore(SKLAD);
    };
    zadost.onsuccess = function () { hotovo(zadost.result); };
    zadost.onerror = function () { hotovo(null); };
    zadost.onblocked = function () { hotovo(null); };
  }

  function ctiIDB(hotovo) {
    if (!idb) { hotovo(null); return; }
    try {
      var t = idb.transaction(SKLAD, 'readonly');
      var z = t.objectStore(SKLAD).get(KLIC);
      z.onsuccess = function () { hotovo(z.result || null); };
      z.onerror = function () { hotovo(null); };
    } catch (e) { hotovo(null); }
  }

  function pisIDB(data) {
    if (!idb) return false;
    try {
      var t = idb.transaction(SKLAD, 'readwrite');
      t.objectStore(SKLAD).put(data, KLIC);
      return true;
    } catch (e) { return false; }
  }

  function zLocalStorage() {
    try {
      var syrove = localStorage.getItem(KLIC);
      return syrove ? JSON.parse(syrove) : null;
    } catch (e) { return null; }
  }

  function doLocalStorage(data) {
    try { localStorage.setItem(KLIC, JSON.stringify(data)); } catch (e) {}
  }

  /** Převod starých dat na aktuální model. Když se model změní, a změní se,
      musí se stará data převést, ne zahodit. Každý krok je samostatný,
      aby šlo přeskočit několik verzí najednou. */
  var MIGRACE = {
    // 1: první tvar. Zatím není odkud migrovat, ale rámec musí stát dřív,
    // než ho bude potřeba, jinak se první změna modelu udělá zahozením dat.
  };

  function migruj(x) {
    if (!x || !x.zakazky) return null;
    var od = x.verze || 0;
    for (var v = od + 1; v <= VERZE; v++) {
      if (MIGRACE[v]) x = MIGRACE[v](x);
    }
    x.verze = VERZE;
    // Nastavení se doplňuje, ne přepisuje: uživatel si mohl přenastavit
    // sazbu a nová verze mu ji nesmí vrátit na výchozí.
    var vychozi = osivo().nastaveni;
    Object.keys(vychozi).forEach(function (k) {
      if (x.nastaveni[k] === undefined) x.nastaveni[k] = vychozi[k];
    });
    return x;
  }

  /** Připojení k úložišti. Než doběhne, appka ukazuje, že přístroj hledá
      signál. Volá se jednou, na začátku. */
  function pripoj(hotovo) {
    if (pripojeno) { hotovo(db); return; }
    otevriIDB(function (spojeni) {
      idb = spojeni;
      ctiIDB(function (data) {
        var x = migruj(data);
        // Když IndexedDB nic nemá, platí to, co se přečetlo z localStorage
        // při startu, a rovnou se to do IndexedDB zapíše.
        if (x) db = x;
        pripojeno = true;
        if (!x) uloz();
        hotovo(db);
      });
    });
  }

  function uloz() {
    // Do IndexedDB opožděně, do localStorage taky. Druhá kopie je záloha
    // pro případ, že IndexedDB spadne nebo se prohlížeč přepne do režimu,
    // kde ji nemá. Je to pár kilobajtů, stojí to za to.
    clearTimeout(zapisCeka);
    zapisCeka = setTimeout(function () {
      if (!pisIDB(db)) doLocalStorage(db);
      else doLocalStorage(db);
    }, 120);
  }

  /** Jediná cesta, jak se data mění. Uloží a řekne to obrazovkám. */
  function zmen(fn) {
    var vysledek = fn ? fn(db) : null;
    uloz();
    posluchaci.forEach(function (f) { f(db); });
    return vysledek;
  }

  function pri(zmena) { posluchaci.push(zmena); }

  function znovu() {
    db = osivo();
    zmen();
  }

  /** Prázdný stav. Podle doktríny je prázdno stav, ne chyba, takže se
      musí dát vyzkoušet: nula zakázek, nula záznamů, nula plateb. */
  function vycisti() {
    db = osivo();
    db.klienti = [];
    db.zakazky = [];
    db.zaznamy = [];
    db.platby = [];
    db.nabidky = [];
    db.zapisy = [];
    db.sliby = [];
    db.rozhodnuti = [];
    zmen();
  }

  // ============================================================
  // MODULY
  //
  // Mapa z 01-koncept.md, zkrácená podle škrtů v 07-dodelani.md.
  // Monitor, Mozek, Kronika, Šuplík a Kroužek jsou vědomě venku:
  // nemají s jádrem nic společného a sólo projekt umře na rozsah,
  // ne na složitost. Zbývá jádro, tedy zakázky, čas, peníze, zápis
  // a klienti. Pět věcí místo dvanácti.
  //
  // Pořadí je pořadí v hlavní nabídce.
  //
  // Ikona je rytina, tedy jedna linka bez vlastní hloubky. Celá sada leží
  // na jedné mřížce: živá plocha 3,5 až 20,5 z 24, tah 1.5, zakulacené
  // konce i rohy. Dřív byla každá ikona nakreslená zvlášť a bylo to vidět,
  // jedna přetékala přes okraj, druhá se krčila uprostřed. Optický objem
  // je vyrovnaný, ne matematický: kruhové značky jsou o kousek větší než
  // hranaté, jinak by vedle nich vypadaly menší.
  // ============================================================

  var MODULY = [
    { jm: 'Zakázky', kam: 'zakazky',
      ico: '<path d="M3.5 8.5h17v11h-17z"/><path d="M9 8.5V6h6v2.5"/><path d="M3.5 13h17"/>' },
    // Výhled sedí v liště na místě, kde býval Čas. Důvod je v
    // 08-cim-nahradit-cas.md: výkyvy příjmů jsou hlavní bolest,
    // odpracované hodiny jsou podklad, ne otázka, na kterou se denně kouká.
    { jm: 'Výhled', kam: 'vyhled',
      ico: '<path d="M3.5 20.5h17"/><path d="M4 16l4.5-4.5 3.5 3 5.5-7"/><path d="M13.5 7.5h4v4"/>' },
    { jm: 'Kasa', kam: 'kasa',
      ico: '<path d="M3.5 7.5h17v11h-17z"/><path d="M3.5 11.5h17"/><path d="M7 15.5h3.5"/>' },
    { jm: 'Zápis', kam: 'hromadka',
      ico: '<path d="M12 3.5a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-5 0V6a2.5 2.5 0 0 1 2.5-2.5z"/><path d="M6.5 11.5a5.5 5.5 0 0 0 11 0"/><path d="M12 17v3.5"/>' },
    { jm: 'Kartotéka', kam: 'klienti',
      ico: '<path d="M3.5 10.5h17v10h-17z"/><path d="M3.5 10.5l2.5-4h12l2.5 4"/><path d="M9.5 14h5"/>' },
    { jm: 'Nabídky', kam: 'nabidky',
      ico: '<path d="M20.5 12.5l-8 8-9-9v-8h8z"/><circle cx="7.5" cy="7.5" r="1.5"/>' },
    { jm: 'Sliby', kam: 'sliby',
      ico: '<path d="M5.5 3.5h13v17l-6.5-3.5-6.5 3.5z"/><path d="M9 10l2.5 2.5 4-4"/>' },
    // Termíny jsou povinnosti s datem a dozorem, ze kterých plyne
    // nabídka školení nebo auditu. Není to feed, je to tabulka.
    { jm: 'Termíny', kam: 'terminy',
      ico: '<path d="M3.5 6.5h17v14h-17z"/><path d="M3.5 11h17"/><path d="M8 3.5v4M16 3.5v4"/><path d="M7.5 15h3"/>' },
    // Zbytek modulu Čas. Stopky, kategorie a Live Activity jsou pryč,
    // zůstal výkaz s ručním zápisem, protože na hodinách visí skutečná
    // hodinová sazba, podklad k faktuře a odhad z minulosti v Sazebníku.
    { jm: 'Výkaz', kam: 'vykaz',
      ico: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5h4"/>' },
    { jm: 'Nastavení', kam: 'nastaveni',
      ico: '<path d="M3.5 8h6M14.5 8h6M3.5 16h4M12.5 16h8"/><circle cx="12" cy="8" r="2.5"/><circle cx="10" cy="16" r="2.5"/>' }
  ];

  // ============================================================
  // FORMÁTY. Česky, s pevnou mezerou v tisících.
  // ============================================================

  var MESICE = ['ledna', 'února', 'března', 'dubna', 'května', 'června',
                'července', 'srpna', 'září', 'října', 'listopadu', 'prosince'];
  var MESICE_1 = ['Leden', 'Únor', 'Březen', 'Duben', 'Květen', 'Červen',
                  'Červenec', 'Srpen', 'Září', 'Říjen', 'Listopad', 'Prosinec'];
  var MESICE_3 = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  var DNY = ['Neděle', 'Pondělí', 'Úterý', 'Středa', 'Čtvrtek', 'Pátek', 'Sobota'];
  var DNY_2 = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];

  function cislo(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function hodiny(minut) {
    var h = minut / 60;
    return (Math.round(h * 10) / 10).toFixed(1).replace('.', ',');
  }

  function trvani(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var v = s % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') +
           ':' + String(v).padStart(2, '0');
  }

  function datum(s) {
    if (!s) return '';
    var d = zDne(s);
    return d.getDate() + '. ' + MESICE[d.getMonth()];
  }

  function datumKratce(s) {
    if (!s) return '';
    var d = zDne(s);
    return d.getDate() + '. ' + (d.getMonth() + 1) + '.';
  }

  /** Počet dní česky. Jeden den, dva dny, pět dní. */
  function dnu(n) {
    if (n === 1) return '1 den';
    if (n < 5) return n + ' dny';
    return n + ' dní';
  }

  /** Jak dávno to bylo. Sedmý pád, tedy před jedním dnem, před dvěma dny. */
  function predDny(n) {
    if (n === 0) return 'dnes';
    if (n === 1) return 'včera';
    return 'před ' + n + ' dny';
  }

  /** Kolik dní zbývá, česky a bez čísla, když je to dnes nebo zítra. */
  function zbyva(s) {
    if (!s) return '';
    var r = Math.round((zDne(s) - dnes()) / DEN);
    if (r === 0) return 'dnes';
    if (r === 1) return 'zítra';
    if (r > 0) return 'za ' + dnu(r);
    return predDny(-r);
  }

  function pred(ms) {
    var r = Date.now() - ms;
    var h = Math.floor(r / 3600000);
    if (h < 1) return 'před ' + Math.max(1, Math.floor(r / 60000)) + ' min';
    if (h < 24) return 'před ' + h + ' h';
    return predDny(Math.floor(h / 24));
  }

  // ============================================================
  // DOTAZY. Nic se nikde neukládá podruhé, všechno se počítá.
  // ============================================================

  function zakazka(id) {
    return db.zakazky.filter(function (z) { return z.id === id; })[0] || null;
  }

  function klient(id) {
    return db.klienti.filter(function (k) { return k.id === id; })[0] || null;
  }

  function jmenoKlienta(id) {
    var k = klient(id);
    return k ? k.jmeno : '';
  }

  function popisZakazky(z) {
    if (!z) return '';
    return z.nazev + ', ' + FAZE[z.faze];
  }

  /** Součet minut ze záznamů, které projdou filtrem. */
  function minuty(filtr) {
    return db.zaznamy.reduce(function (a, c) {
      return filtr(c) ? a + c.minuty : a;
    }, 0);
  }

  function minutyZakazky(id) {
    return minuty(function (c) { return c.zakazka === id; });
  }

  function minutyDne(d) {
    var s = den(d);
    return minuty(function (c) { return c.den === s; });
  }

  function minutyTydne(odkdy) {
    var od = odkdy || pondeli(dnes());
    var do_ = posun(od, 7);
    return minuty(function (c) {
      var x = zDne(c.den);
      return x >= od && x < do_;
    });
  }

  function minutyMesice(datumVMesici) {
    var m = datumVMesici || dnes();
    return minuty(function (c) { return stejnyMesic(zDne(c.den), m); });
  }

  function minutyPlacene(od, do_) {
    return minuty(function (c) {
      var x = zDne(c.den);
      return c.fakturovatelne && x >= od && x < do_;
    });
  }

  /** Kolik už je u zakázky vystaveno, ať zaplaceno nebo ne. */
  function vystaveno(id) {
    return db.platby.reduce(function (a, p) {
      return (p.zakazka === id && p.vystaveno) ? a + p.castka : a;
    }, 0);
  }

  function nevyfakturovaneMinuty(id) {
    return db.zaznamy.reduce(function (a, c) {
      return (c.zakazka === id && c.fakturovatelne && !c.fakturovano) ? a + c.minuty : a;
    }, 0);
  }

  /** Co se dá vystavit hned. U hodinovky odpracovaný čas, u pevné ceny
      až od předání, protože dřív není co fakturovat. Záloha je výjimka,
      ta se vystavuje ručně při posunu do fáze záloha. */
  function kFakturaci(z) {
    if (z.cenaTyp === 'hodinová') {
      return Math.round(nevyfakturovaneMinuty(z.id) / 60 * db.nastaveni.sazba);
    }
    if (z.faze < FAZE_PREDANO) return 0;
    return Math.max(0, z.cena - vystaveno(z.id));
  }

  /** Hodnota odvedené práce, která ještě není na faktuře. Tohle je číslo
      Nefakt. na Panelu: u pevné ceny roste s odpracovanými hodinami, ale
      nikdy nepřeleze to, co ze zakázky zbývá vystavit. */
  function rozpracovano(z) {
    var zbyvaVystavit = Math.max(0, z.cena - vystaveno(z.id));
    if (z.cenaTyp === 'hodinová') return kFakturaci(z);
    if (z.faze >= FAZE_PREDANO) return zbyvaVystavit;
    if (z.faze < 4) return 0;
    var prace = Math.round(nevyfakturovaneMinuty(z.id) / 60 * db.nastaveni.sazba);
    return Math.min(prace, zbyvaVystavit);
  }

  /** Rozdělaná práce na ponku. Doplacené jde do zásuvky, péče zůstává
      na stole, ale potlačená, protože už se na ní nic nedělá. */
  function zive() {
    return db.zakazky.filter(function (z) { return z.faze < 6; });
  }

  function vPeci() {
    return db.zakazky.filter(function (z) { return z.faze === 7; });
  }

  function archiv() {
    return db.zakazky.filter(function (z) { return z.faze === 6; })
      .sort(function (a, b) { return b.cislo.localeCompare(a.cislo); });
  }

  function penize(kdy) {
    var m = kdy || dnes();
    var zaplaceno = 0, fakturovano = 0, poSplatnosti = 0, ceka = 0;
    db.platby.forEach(function (p) {
      if (p.zaplaceno && stejnyMesic(zDne(p.zaplaceno), m)) zaplaceno += p.castka;
      if (p.vystaveno && stejnyMesic(zDne(p.vystaveno), m)) fakturovano += p.castka;
      if (!p.zaplaceno && p.vystaveno) {
        ceka += p.castka;
        if (zDne(p.splatnost) < dnes()) poSplatnosti += p.castka;
      }
    });
    var nefakturovano = db.zakazky.reduce(function (a, z) { return a + rozpracovano(z); }, 0);
    return {
      hotovo: zaplaceno + nefakturovano,
      zaplaceno: zaplaceno,
      fakturovano: fakturovano,
      nefakturovano: nefakturovano,
      poSplatnosti: poSplatnosti,
      ceka: ceka,
      rezerva: Math.round(zaplaceno * db.nastaveni.rezerva / 100),
      naklady: db.naklady.reduce(function (a, n) { return a + n.castka; }, 0)
    };
  }

  /** Obrat proti limitu pro plátcovství DPH. Od 1. 1. 2025 se počítá
      za kalendářní rok, ne za klouzavých dvanáct měsíců. Hranice jsou dvě:
      2 000 000 Kč znamená plátcovství od dalšího roku, 2 536 500 Kč
      okamžitě. U nepláce je to jediné číslo, které se musí hlídat
      průběžně, a nikdo ho průběžně nepočítá. */
  function obratRok() {
    var rok = dnes().getFullYear();
    var obrat = db.platby.reduce(function (p, x) {
      return (x.zaplaceno && zDne(x.zaplaceno).getFullYear() === rok) ? p + x.castka : p;
    }, 0);
    var limit = db.nastaveni.limitDPH;
    var ihned = db.nastaveni.limitDPHihned;
    return {
      obrat: obrat,
      limit: limit,
      ihned: ihned,
      rok: rok,
      podil: Math.min(1, obrat / limit),
      prekrocen: obrat > limit,
      prekrocenIhned: obrat > ihned,
      zbyva: Math.max(0, limit - obrat)
    };
  }

  /** Dvanáct měsíců zpátky, pro roční přehled v Kase. */
  function rok() {
    var d0 = dnes();
    var out = [];
    for (var i = 11; i >= 0; i--) {
      var m = new Date(d0.getFullYear(), d0.getMonth() - i, 1);
      var min = minuty(function (c) { return stejnyMesic(zDne(c.den), m); });
      var pl = db.platby.reduce(function (a, p) {
        return (p.zaplaceno && stejnyMesic(zDne(p.zaplaceno), m)) ? a + p.castka : a;
      }, 0);
      out.push({
        mesic: m,
        popisek: MESICE_3[m.getMonth()],
        nazev: MESICE_1[m.getMonth()],
        minuty: min,
        castka: pl || Math.round(min / 60 * db.nastaveni.sazba)
      });
    }
    return out;
  }

  /** Co je nasmlouvané a ještě nevyfakturované, po měsících dopředu. */
  /** Předpověď příjmů. Dřív brala celý doplatek, účtovala ho k termínu
      a dívala se tři měsíce. Všechno tři bylo špatně: nabídka není
      zaplacená zakázka, termín není den platby, a tři měsíce jsou míň
      než jeden obchodní cyklus. Teď je to prvních šest měsíců výhledu. */
  function predpoved() {
    return vyhled().mesice.slice(0, 6).map(function (m) {
      return {
        mesic: m.mesic, nazev: m.nazev,
        castka: m.prijem, jiste: m.jiste, vazene: m.vazene
      };
    });
  }

  function sedmDni() {
    var po = pondeli(dnes());
    var out = [];
    for (var i = 0; i < 7; i++) {
      var d = posun(po, i);
      if (d > dnes()) break;
      out.push({
        datum: d,
        popisek: DNY_2[d.getDay()],
        minuty: minutyDne(d),
        dnes: den(d) === den(dnes())
      });
    }
    return out;
  }

  /** Co hoří. Termín do 24 hodin, faktura po splatnosti, spadlá služba.
      Nic jiného. Tři důvody, kvůli kterým smí appka zazvonit. */
  function hori() {
    var out = [];
    db.platby.forEach(function (p) {
      if (!p.zaplaceno && p.vystaveno && zDne(p.splatnost) < dnes()) {
        out.push({ druh: 'peníze', text: 'Faktura ' + p.cislo + ' po splatnosti',
                   kam: 'kasa' });
      }
    });
    db.sliby.forEach(function (s) {
      if (s.splneno) return;
      var r = Math.round((zDne(s.termin) - dnes()) / DEN);
      if (r <= 1) out.push({ druh: 'slib', text: s.text + ' ' + zbyva(s.termin),
                             kam: 'zakazky' });
    });
    db.nabidky.forEach(function (n) {
      if (n.stav !== 'odeslaná' || !n.odeslano) return;
      var dnuBezOdpovedi = Math.round((dnes() - zDne(n.odeslano)) / DEN);
      if (dnuBezOdpovedi >= 7) {
        out.push({ druh: 'ticho', text: 'Nabídka ' + jmenoKlienta(n.klient) +
                   ' čeká ' + dnu(dnuBezOdpovedi), kam: 'nabidky' });
      }
    });
    return out;
  }

  /** Dnešek na Panelu. Sliby na dnešek a co čeká na hromádce. */
  function dnesek() {
    var out = [];
    db.sliby.forEach(function (s) {
      if (!s.splneno && s.termin === den(dnes())) {
        out.push({ text: s.text, hodnota: 'dnes', slib: s.id });
      }
    });
    return out;
  }

  function nezarazene() {
    return db.zapisy.filter(function (z) { return !z.zarazeno; });
  }

  /** Hledání přes všechno. Zakázky, klienti, zápisy, rozhodnutí, nabídky. */
  function hledej(dotaz) {
    var q = (dotaz || '').trim().toLowerCase();
    if (!q) return [];
    function sedi(s) { return String(s || '').toLowerCase().indexOf(q) >= 0; }
    var out = [];
    db.zakazky.forEach(function (z) {
      if (sedi(z.nazev) || sedi(jmenoKlienta(z.klient)) || sedi(z.cislo) || sedi(z.typ)) {
        out.push({ skupina: 'Zakázky', nadpis: z.cislo + ' ' + jmenoKlienta(z.klient),
                   pod: popisZakazky(z), strana: z.cenaTyp === 'pevná' ? cislo(z.cena) : '',
                   kam: 'zakazka', id: z.id });
      }
    });
    db.klienti.forEach(function (k) {
      if (sedi(k.jmeno) || sedi(k.ico) || sedi(k.mesto) || sedi(k.poznamka)) {
        var pocet = db.zakazky.filter(function (z) { return z.klient === k.id; }).length;
        var m = db.zaznamy.reduce(function (a, c) {
          var z = c.zakazka ? zakazka(c.zakazka) : null;
          return (z && z.klient === k.id) ? a + c.minuty : a;
        }, 0);
        out.push({ skupina: 'Klienti', nadpis: k.jmeno,
                   pod: pocet + (pocet === 1 ? ' zakázka, ' : ' zakázky, ') + hodiny(m) + ' hodiny',
                   kam: 'klient', id: k.id });
      }
    });
    db.zapisy.forEach(function (w) {
      if (sedi(w.text) || sedi(w.prepis)) {
        out.push({ skupina: 'Zápisy', nadpis: w.text,
                   pod: 'z ' + w.zdroj + ', ' + pred(w.cas),
                   kam: 'hromadka', id: w.id });
      }
    });
    db.rozhodnuti.forEach(function (r) {
      if (sedi(r.co) || sedi(r.proc) || sedi(r.zavrzeno)) {
        out.push({ skupina: 'Rozhodnutí', nadpis: r.co,
                   pod: datum(r.datum), kam: 'rozhodnuti', id: r.id });
      }
    });
    db.nabidky.forEach(function (n) {
      if (sedi(jmenoKlienta(n.klient)) || sedi(n.stav)) {
        out.push({ skupina: 'Nabídky', nadpis: jmenoKlienta(n.klient),
                   pod: n.stav + ', ' + cislo(n.cena) + ' Kč',
                   kam: 'nabidky', id: n.id });
      }
    });
    return out;
  }

  /** Zdraví zakázky. Odhad hodin proti skutečnosti a reálná hodinovka. */
  function zdravi(z) {
    var m = minutyZakazky(z.id);
    var h = m / 60;
    var odhad = z.odhad || 0;
    var realna = h > 0 && z.cenaTyp === 'pevná' ? Math.round(z.cena / h) : db.nastaveni.sazba;
    return {
      hodin: h,
      odhad: odhad,
      pretizeno: odhad > 0 && h > odhad,
      podil: odhad > 0 ? Math.min(1.4, h / odhad) : 0,
      sazba: realna,
      podSazbou: realna < db.nastaveni.sazba * 0.8
    };
  }

  /** Jak dlouho zakázka ležela ve které fázi. Po roce z toho vznikne číslo. */
  function historieFazi(z) {
    var h = (z.historie || []).slice().sort(function (a, b) {
      return zDne(a.kdy) - zDne(b.kdy);
    });
    return h.map(function (r, i) {
      var konec = h[i + 1] ? zDne(h[i + 1].kdy) : dnes();
      return {
        faze: FAZE[r.faze],
        kdy: r.kdy,
        dnu: Math.max(0, Math.round((konec - zDne(r.kdy)) / DEN))
      };
    });
  }

  // ============================================================
  // VÝHLED
  //
  // Předvídatelnost příjmů. Podle 05-vyzkum.md je to hlavní bolest
  // freelancerů (63,20 procenta), podle 08-cim-nahradit-cas.md
  // nejpodceněnější kus návrhu. Celé se to počítá z dat, která už
  // v appce leží, plus ze tří ručních polí v nastavení.
  //
  // Nic z toho nechodí na síť. Je to jediný modul bez výjimky ze zásad.
  // ============================================================

  /** Pravděpodobnost, že zakázka v dané fázi skončí doplacená.
      Výchozí čísla jsou slabá, jsou z blogů dodavatelů CRM. Jediné
      tvrdší je 34 procent u nabídek (Proposify, 742 137 nabídek),
      a i to platí pro jejich uživatele, ne pro české konzultanty.
      Proto se nahradí vlastní historií, jakmile jí bude dost. */
  var VAHY_VYCHOZI = [0.10, 0.25, 0.40, 1.00, 1.00, 1.00, 1.00, 1.00];

  /** Váhy fází, a poctivě.
      Naivní výpočet "kolik zakázek z fáze došlo do doplaceno" dává
      u poptávky přes sedmdesát procent, což je nesmysl. Je to výběrové
      zkreslení: poptávka, ze které nic nebylo, se jako zakázka nikdy
      nezaložila, takže v datech chybí. Počítat konverzi z toho, co
      přežilo, znamená lhát si do výhledu směrem nahoru, a to je ta
      nejhorší chyba, jakou tenhle modul může udělat.

      Poctivě se dá změřit jediná fáze: nabídka. U ní se odmítnutí
      zapisuje (nabidky[].stav a duvod), takže je vidět i to, co nevyšlo.
      Zbytek zůstává na výchozích vahách, dokud nebude co měřit. */
  function konverze() {
    var v = VAHY_VYCHOZI.map(function (vaha) {
      return { vaha: vaha, vlastni: false, vzorek: 0, duvod: 'prohrané poptávky se nezapisují' };
    });
    var odpovezene = db.nabidky.filter(function (n) {
      return n.stav === 'přijatá' || n.stav === 'odmítnutá';
    });
    if (odpovezene.length >= 5) {
      var prijate = odpovezene.filter(function (n) { return n.stav === 'přijatá'; }).length;
      v[2] = { vaha: prijate / odpovezene.length, vlastni: true,
               vzorek: odpovezene.length, duvod: '' };
    } else {
      v[2].duvod = 'zatím ' + odpovezene.length + ' z 5 odpovězených nabídek';
    }
    return v;
  }

  /** Skutečná doba do zaplacení, medián. Splatnost je slib, tohle je
      skutečnost, a rozdíl mezi nimi posouvá celý výhled. */
  function dobaDoZaplaceni() {
    var dny = db.platby.filter(function (p) { return p.zaplaceno && p.vystaveno; })
      .map(function (p) {
        return Math.round((zDne(p.zaplaceno) - zDne(p.vystaveno)) / DEN);
      }).sort(function (a, b) { return a - b; });
    if (!dny.length) return { dnu: 14, vzorek: 0 };
    return { dnu: dny[Math.floor(dny.length / 2)], vzorek: dny.length };
  }

  /** Kdy peníze opravdu přistanou. U vystavené faktury splatnost plus
      naměřené zpoždění, u nasmlouvané práce termín plus splatnost. */
  function ocekavanaPlatba(polozka) {
    var zpozdeni = Math.max(0, dobaDoZaplaceni().dnu - 14);
    if (polozka.splatnost) return posun(zDne(polozka.splatnost), zpozdeni);
    if (polozka.termin) return posun(zDne(polozka.termin), 14 + zpozdeni);
    return posun(dnes(), 60);
  }

  /** Co se očekává, po položkách, s vahou podle fáze. Jisté je to,
      co je vystavené nebo zálohované, zbytek je vážený. */
  function pipeline() {
    var v = konverze();
    var out = [];
    db.platby.forEach(function (p) {
      if (p.zaplaceno || !p.vystaveno) return;
      out.push({
        druh: 'faktura', id: p.id, nazev: 'Faktura ' + p.cislo,
        klient: jmenoKlienta((zakazka(p.zakazka) || {}).klient),
        castka: p.castka, vaha: 1, vazene: p.castka,
        kdy: ocekavanaPlatba(p), jiste: true
      });
    });
    db.zakazky.forEach(function (z) {
      if (z.faze >= 6) return;
      var zbyva = Math.max(0, z.cena - vystaveno(z.id));
      if (zbyva <= 0) return;
      var vaha = v[z.faze].vaha;
      out.push({
        druh: 'zakazka', id: z.id, nazev: z.cislo + ' ' + z.nazev,
        klient: jmenoKlienta(z.klient), faze: FAZE[z.faze],
        castka: zbyva, vaha: vaha, vazene: Math.round(zbyva * vaha),
        kdy: ocekavanaPlatba(z), jiste: z.faze >= 3
      });
    });
    // Paušály z péče. Jistý příjem, který se opakuje, tedy přesně to,
    // co výkyvy příjmů srovnává.
    db.zakazky.forEach(function (z) {
      if (z.faze !== 7 || !z.pausal) return;
      for (var m = 1; m <= 12; m++) {
        out.push({
          druh: 'pausal', id: z.id + '-' + m, nazev: 'Paušál ' + z.nazev,
          klient: jmenoKlienta(z.klient), castka: z.pausal, vaha: 1,
          vazene: z.pausal, kdy: posun(dnes(), m * 30), jiste: true
        });
      }
    });
    return out.sort(function (a, b) { return a.kdy - b.kdy; });
  }

  /** Kolik peněz za měsíc odteče. Provoz, osobní odběr a daň.
      Daň je pevná částka u paušálního režimu a procento u záloh,
      protože tvar odtoku je v obou případech jiný. */
  function odtok() {
    var n = db.nastaveni;
    var provoz = db.naklady.reduce(function (a, x) { return a + x.castka; }, 0);
    var dan = n.danovyRezim === 'pausalni'
      ? n.pausalniDan
      : Math.round(penize().zaplaceno * n.rezerva / 100);
    return {
      provoz: provoz,
      odber: n.osobniOdber,
      dan: dan,
      celkem: provoz + n.osobniOdber + dan
    };
  }

  /** Dvanáct měsíců dopředu. Runway se nepočítá jako hotovost dělená
      odtokem, protože příjem není nula. Počítá se simulací po měsících
      a runway je první měsíc, kdy zůstatek klesne pod nulu.

      Bez vyplněného zůstatku se runway nepočítá vůbec. Nula na účtu je
      výchozí hodnota, ne stav účtu, a simulace z ní vyrobí runway nula
      týdnů a díru hned v prvním měsíci, což je vymyšlený údaj. Proto
      runway, datum i díra zůstanou null a maZustatek řekne proč.
      Měsíce se vracejí i tak: příjem, odtok a to, kdy příjem odtok
      nepokryje, jsou známé i bez stavu účtu. */
  function vyhled() {
    var d0 = dnes();
    var o = odtok();
    var p = pipeline();
    var mesice = [];
    var maZustatek = !!db.nastaveni.zustatek;
    var zustatek = db.nastaveni.zustatek || 0;
    var runway = null;
    var prvniDira = null;
    var prusecik = null;

    for (var i = 0; i < 12; i++) {
      var m = new Date(d0.getFullYear(), d0.getMonth() + i, 1);
      var konec = new Date(d0.getFullYear(), d0.getMonth() + i + 1, 1);
      var jiste = 0, vazene = 0;
      p.forEach(function (x) {
        if (x.kdy < m || x.kdy >= konec) return;
        if (x.jiste) jiste += x.castka;
        else vazene += x.vazene;
      });
      var zacatek = zustatek;
      zustatek = zustatek + jiste + vazene - o.celkem;
      if (maZustatek && runway === null && zustatek < 0) {
        runway = i;
        prvniDira = { mesic: m, nazev: MESICE_1[m.getMonth()], chybi: Math.abs(zustatek) };
        // Den, kdy účet protne nulu. Uvnitř měsíce se změna rozloží
        // rovnoměrně, takže se den dá dopočítat trojčlenkou. Bez toho by
        // runway skákal po celých měsících a změna odtoku, třeba jiný
        // daňový režim, by se v něm neprojevila vůbec: pár tisíc měsíčně
        // hranici měsíce neposune, ale datum posune o dny.
        var pokles = zacatek - zustatek;
        var podil = pokles > 0 ? Math.max(0, zacatek) / pokles : 0;
        var vMesici = Math.round((konec - m) / DEN);
        prusecik = posun(m, Math.round(podil * vMesici));
        // Peníze nemůžou dojít včera. Když vyjde den za dneškem, je
        // runway nula a je to poctivá odpověď, ne chyba výpočtu.
        if (prusecik < d0) prusecik = d0;
      }
      mesice.push({
        mesic: m, nazev: MESICE_1[m.getMonth()], popisek: MESICE_3[m.getMonth()],
        jiste: jiste, vazene: vazene, prijem: jiste + vazene,
        odtok: o.celkem,
        // Simulovaný zůstatek je bez počátečního stavu účtu jen součet
        // rozdílů, ne peníze. Radši nic než číslo, které se dá vypsat.
        zustatek: maZustatek ? zustatek : null,
        podOdtokem: jiste + vazene < o.celkem
      });
    }

    // Runway v týdnech, počítaná ode dneška po den, kdy účet protne nulu.
    // Když do roka nedojdou, je odpověď "přes rok", ne vymyšlené číslo.
    var dnu = prusecik === null ? null : Math.max(0, Math.round((prusecik - d0) / DEN));
    var tydnu = dnu === null ? null : Math.round(dnu / 7);
    return {
      mesice: mesice,
      odtok: o,
      runwayMesicu: runway,
      runwayDnu: dnu,
      runwayTydnu: tydnu,
      doKdy: prusecik,
      prvniDira: prvniDira,
      jisteCelkem: p.reduce(function (a, x) { return x.jiste ? a + x.castka : a; }, 0),
      vazeneCelkem: p.reduce(function (a, x) { return x.jiste ? a : a + x.vazene; }, 0),
      pipeline: p,
      dobaDoZaplaceni: dobaDoZaplaceni(),
      maZustatek: !!db.nastaveni.zustatek
    };
  }

  /** První týden dopředu, na který není nasmlouvaná ani jedna hodina.
      Varuje dřív než sezónnost a nepotřebuje k tomu roky historie. */
  function prvniVolnyTyden() {
    var po = pondeli(dnes());
    for (var t = 0; t < 26; t++) {
      var od = posun(po, t * 7);
      var doKdy = posun(od, 7);
      var neco = db.zakazky.some(function (z) {
        if (z.faze >= 6 || !z.termin) return false;
        var kdy = zDne(z.termin);
        return kdy >= od && kdy < doKdy;
      });
      if (!neco && t > 0) return { tyden: t, od: od };
    }
    return null;
  }

  /** Kolik jistého příjmu chodí každý měsíc bez ohledu na nové zakázky. */
  function pausalniPrijem() {
    return db.zakazky.reduce(function (a, z) {
      return (z.faze === 7 && z.pausal) ? a + z.pausal : a;
    }, 0);
  }

  /** Zakázky v péči bez paušálu. Nejlevnější příležitost, kterou appka zná. */
  function peceBezPausalu() {
    return db.zakazky.filter(function (z) { return z.faze === 7 && !z.pausal; });
  }

  // ============================================================
  // TERMÍNOVNÍK POVINNOSTÍ
  //
  // Patnáct řádků ručně, nula infrastruktury. Podle
  // 08-cim-nahradit-cas.md jediná položka celé rešerše, která má datum,
  // dozorový orgán i fakturovatelný výstup. Není to feed, je to tabulka,
  // a proto se needituje ze sítě, ale tady v kódu.
  // ============================================================

  var POVINNOSTI = [
    { kdy: '2025-02-02', co: 'AI Act, článek 4: gramotnost v oblasti AI',
      koho: 'každý provozovatel systému AI, bez ohledu na velikost',
      dozor: 'ČTÚ', prodam: 'Školení AI gramotnosti pro celý tým, půldenní.' },
    { kdy: '2026-08-02', co: 'AI Act, článek 50: povinnost transparentnosti',
      koho: 'kdo nasazuje chatboty a generovaný obsah',
      dozor: 'ČTÚ', prodam: 'Audit označení výstupů a úprava chatbotů.' },
    { kdy: '2025-06-28', co: 'Přístupnost, zákon 424/2023 Sb. a EAA',
      koho: 'e-shopy a poskytovatelé služeb',
      dozor: 'ČOI', prodam: 'Audit přístupnosti webu a náprava.' },
    { kdy: '2025-11-01', co: 'NIS2, nový zákon o kybernetické bezpečnosti',
      koho: 'tisíce firem, které o tom neví',
      dozor: 'NÚKIB', prodam: 'Vstupní posouzení, jestli se jich to týká.' },
    { kdy: '2026-01-01', co: 'Novela zákona o účetnictví, 316/2025 Sb.',
      koho: 'účetní jednotky',
      dozor: '', prodam: 'Úprava napojení na účetní systém.' },
    { kdy: '2027-12-02', co: 'AI Act: vysoce rizikové systémy, první vlna',
      koho: 'provozovatele vysoce rizikových systémů',
      dozor: 'ČTÚ', prodam: 'Zatím nic, je to daleko. Neprodávej naléhavost, která není.' },
    { kdy: '2028-08-02', co: 'AI Act: vysoce rizikové systémy, druhá vlna',
      koho: 'tamtéž',
      dozor: 'ČTÚ', prodam: 'Zatím nic.' }
  ];

  /** Povinnosti seřazené podle toho, jak jsou naléhavé. Co už platí,
      je nahoře, protože z toho plyne práce teď. */
  function terminovnik() {
    var d0 = dnes();
    return POVINNOSTI.map(function (p) {
      var kdy = zDne(p.kdy);
      var dnu = Math.round((kdy - d0) / DEN);
      return {
        kdy: p.kdy, co: p.co, koho: p.koho, dozor: p.dozor, prodam: p.prodam,
        dnu: dnu,
        plati: dnu <= 0,
        blizi: dnu > 0 && dnu <= 180,
        stav: dnu <= 0 ? 'platí' : (dnu <= 180 ? 'blíží se' : 'daleko')
      };
    }).sort(function (a, b) {
      if (a.plati !== b.plati) return a.plati ? -1 : 1;
      return a.plati ? zDne(b.kdy) - zDne(a.kdy) : zDne(a.kdy) - zDne(b.kdy);
    });
  }

  // ============================================================
  // ÚKONY. Všechno, co appka umí udělat s daty.
  // ============================================================

  function novaId(prefix) {
    return prefix + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
  }




  function pridejZaznam(zakazkaId, minut, kategorie, popis, datumDne) {
    zmen(function (d) {
      d.zaznamy.push({
        id: novaId('c'),
        zakazka: zakazkaId || null,
        den: datumDne || den(dnes()),
        zacatek: 9 * 60,
        minuty: minut,
        kategorie: kategorie || 'zakázka',
        popis: popis || '',
        fakturovatelne: kategorie !== 'režie',
        fakturovano: false
      });
    });
  }

  function novaZakazka(pole) {
    return zmen(function (d) {
      var cisla = d.zakazky.map(function (z) { return parseInt(z.cislo, 10) || 0; });
      var next = String(Math.max.apply(null, cisla.concat([0])) + 1).padStart(3, '0');
      var id = novaId('z');
      d.zakazky.unshift({
        id: id,
        cislo: next,
        klient: pole.klient,
        nazev: pole.nazev || 'Bez názvu',
        typ: pole.typ || 'Web',
        faze: 0,
        cenaTyp: pole.cenaTyp || 'pevná',
        cena: pole.cena || 0,
        zaloha: 0,
        termin: pole.termin || '',
        odhad: pole.odhad || 0,
        dalsiKrok: pole.dalsiKrok || 'Ozvat se a domluvit hovor.',
        odkazy: [],
        checklist: (pole.typ || 'web').toLowerCase().indexOf('agent') >= 0 ? 'agent' : 'web',
        historie: [{ faze: 0, kdy: den(dnes()) }]
      });
      return id;
    });
  }

  function posunFazi(id, smer) {
    return zmen(function (d) {
      var z = d.zakazky.filter(function (x) { return x.id === id; })[0];
      if (!z) return null;
      var nova = Math.min(FAZE.length - 1, Math.max(0, z.faze + smer));
      if (nova === z.faze) return null;
      z.faze = nova;
      z.historie = z.historie || [];
      z.historie.push({ faze: nova, kdy: den(dnes()) });
      return FAZE[nova];
    });
  }

  function novyZapis(text, zdroj) {
    return zmen(function (d) {
      var id = novaId('w');
      // Návrh zařazení: appka hádá podle jména klienta nebo zakázky v textu.
      var t = (text || '').toLowerCase();
      var navrh = null;
      d.zakazky.forEach(function (z) {
        var k = klient(z.klient);
        if (k && t.indexOf(k.jmeno.toLowerCase()) >= 0) navrh = z.id;
        if (t.indexOf(z.nazev.toLowerCase()) >= 0) navrh = z.id;
      });
      if (!navrh) {
        var posledni = d.zaznamy[d.zaznamy.length - 1];
        navrh = (posledni && posledni.zakazka) || null;
      }
      d.zapisy.unshift({
        id: id,
        text: (text || 'Zápis').split('\n')[0].slice(0, 46),
        prepis: text || '',
        zdroj: zdroj || 'hlas',
        vazba: null,
        navrh: navrh,
        zarazeno: false,
        cas: Date.now()
      });
      return id;
    });
  }

  function zarad(idZapisu, zakazkaId) {
    zmen(function (d) {
      d.zapisy.forEach(function (w) {
        if (w.id !== idZapisu) return;
        w.vazba = zakazkaId || w.navrh;
        w.zarazeno = true;
      });
    });
  }

  function zaradVse() {
    return zmen(function (d) {
      var n = 0;
      d.zapisy.forEach(function (w) {
        if (w.zarazeno) return;
        w.vazba = w.navrh;
        w.zarazeno = true;
        n++;
      });
      return n;
    });
  }

  function odskrtni(checklistId, index) {
    zmen(function (d) {
      var c = d.checklisty.filter(function (x) { return x.id === checklistId; })[0];
      if (c && c.polozky[index]) c.polozky[index].done = !c.polozky[index].done;
    });
  }

  function splnSlib(id) {
    zmen(function (d) {
      d.sliby.forEach(function (s) { if (s.id === id) s.splneno = !s.splneno; });
    });
  }

  /** Podklad k faktuře. Z hodin nebo z fáze zakázky složí položkový rozpis. */
  function fakturuj(zakazkaId) {
    return zmen(function (d) {
      var z = d.zakazky.filter(function (x) { return x.id === zakazkaId; })[0];
      if (!z) return null;
      var castka = kFakturaci(z);
      if (castka <= 0) return null;
      var cisla = d.platby.map(function (p) {
        return parseInt(String(p.cislo).split('/')[1], 10) || 0;
      });
      var poradi = Math.max.apply(null, cisla.concat([0])) + 1;
      d.platby.push({
        id: novaId('p'),
        zakazka: z.id,
        cislo: new Date().getFullYear() + '/' + String(poradi).padStart(3, '0'),
        castka: castka,
        druh: z.zaloha > 0 ? 'doplatek' : 'záloha',
        vystaveno: den(dnes()),
        splatnost: den(posun(dnes(), 14)),
        zaplaceno: null
      });
      d.zaznamy.forEach(function (c) {
        if (c.zakazka === z.id) c.fakturovano = true;
      });
      return castka;
    });
  }

  function zaplat(id) {
    zmen(function (d) {
      d.platby.forEach(function (p) {
        if (p.id === id) p.zaplaceno = p.zaplaceno ? null : den(dnes());
      });
    });
  }

  function nastav(klic, hodnota) {
    zmen(function (d) { d.nastaveni[klic] = hodnota; });
  }

  function prepniModul(jmeno) {
    zmen(function (d) {
      var i = d.nastaveni.vypnute.indexOf(jmeno);
      if (i >= 0) d.nastaveni.vypnute.splice(i, 1);
      else d.nastaveni.vypnute.push(jmeno);
    });
  }

  /** Export všech dat do jednoho souboru, aby nebyly rukojmím appky. */
  function export_() {
    return JSON.stringify(db, null, 1);
  }

  function import_(text) {
    var x = JSON.parse(text);
    if (!x || !x.zakazky) throw new Error('tohle nejsou data Etalonu');
    db = x;
    db.verze = VERZE;
    zmen();
  }

  // ============================================================
  // Rychlý start. IndexedDB je asynchronní a čekat na ni znamená skoro
  // vteřinu prázdné obrazovky. localStorage je synchronní, takže se
  // z něj poslední známý stav přečte hned a appka má co kreslit dřív,
  // než se úložiště vůbec otevře. IndexedDB je pak autorita a případný
  // rozdíl se dorovná překreslením, které uživatel nepozná.
  db = migruj(zLocalStorage()) || osivo();

  window.Etalon.data = {
    get db() { return db; },
    FAZE: FAZE, KATEGORIE: KATEGORIE, MODULY: MODULY, MESICE: MESICE, MESICE_1: MESICE_1,
    MESICE_3: MESICE_3, DNY: DNY, DNY_2: DNY_2,

    dnes: dnes, den: den, zDne: zDne, posun: posun, pondeli: pondeli,
    stejnyMesic: stejnyMesic, DEN: DEN,

    cislo: cislo, hodiny: hodiny, trvani: trvani, datum: datum,
    datumKratce: datumKratce, zbyva: zbyva, pred: pred,
    dnu: dnu, predDny: predDny,

    zakazka: zakazka, klient: klient, jmenoKlienta: jmenoKlienta,
    popisZakazky: popisZakazky, zive: zive, vPeci: vPeci, archiv: archiv,
    minuty: minuty, minutyZakazky: minutyZakazky, minutyDne: minutyDne,
    minutyTydne: minutyTydne, minutyMesice: minutyMesice, minutyPlacene: minutyPlacene,
    kFakturaci: kFakturaci, rozpracovano: rozpracovano, penize: penize, obratRok: obratRok, rok: rok,
    predpoved: predpoved, vyhled: vyhled, pipeline: pipeline, odtok: odtok,
    konverze: konverze, dobaDoZaplaceni: dobaDoZaplaceni, ocekavanaPlatba: ocekavanaPlatba,
    prvniVolnyTyden: prvniVolnyTyden, pausalniPrijem: pausalniPrijem,
    peceBezPausalu: peceBezPausalu, terminovnik: terminovnik, sedmDni: sedmDni, hori: hori, dnesek: dnesek,
    nezarazene: nezarazene, hledej: hledej, zdravi: zdravi,
    historieFazi: historieFazi,

    pridejZaznam: pridejZaznam, novaZakazka: novaZakazka, posunFazi: posunFazi,
    novyZapis: novyZapis, zarad: zarad, zaradVse: zaradVse, odskrtni: odskrtni,
    splnSlib: splnSlib, fakturuj: fakturuj, zaplat: zaplat,
    nastav: nastav, prepniModul: prepniModul,

    zmen: zmen, pri: pri, znovu: znovu, vycisti: vycisti,
    uloz: uloz, pripoj: pripoj,
    export: export_, import: import_
  };
})();
