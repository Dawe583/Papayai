/* ============================================================
   Etalon, ukázková data.

   Appka se nasazuje prázdná, jako čerstvě vybalený přístroj. Ukázková
   databáze proto nebydlí v data.js, ale tady, a do sestavení appky se
   nevkládá vůbec: v /index.html po ní nesmí zůstat ani řádek. Hlídá to
   kontrola v preview/build.py.

   Kdo data potřebuje, načte si tenhle soubor. Galerie v /nahled si ho
   bere pokaždé, protože referenční list se na prázdných obrazovkách
   posoudit nedá, a stejně tak zkoušky, které zkoušejí úkony nad daty.

   Soubor nic nespouští a nikam nezapisuje, jen vystaví
   window.Etalon.ukazka a čeká, až si o data někdo řekne. Zápis do
   úložiště by byl nebezpečný: galerie i appka bydlí na stejném původu
   a sdílejí jedno localStorage, takže by ukázka přepsala skutečná data
   v telefonu.

   Data jsou vázaná na dnešek, ne na pevné datum, takže ukázka
   nezestárne: zakázka rozdělaná dneska je rozdělaná i za rok.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  // Číslo verze musí sedět s VERZE v data.js. Kdyby zaostalo, pustila by
  // se nad nasazenou ukázkou migrace a přepsala by ji.
  var VERZE = 3;

  // ============================================================
  // ČAS. Opsané z data.js schválně. Ukázka se načítá i tam, kde datová
  // vrstva appky vůbec není, tak se na ni nesmí spoléhat.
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

  /** Datum jako YYYY-MM-DD, aby se soubor s daty dal přečíst očima. */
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

  /** Ceny "od" podle dsak.tech. Nová kopie při každém volání, aby úprava
      ceníku v nasazené ukázce nepřepsala výchozí hodnoty. */
  function cenikOd() {
    return {
      'Web': 12000,
      'Automatizace': 25000,
      'Agent': 25000,
      'Audit': 0,
      'Školení': 12000,
      'Reklamy': 15000
    };
  }

  // ============================================================
  // UKÁZKOVÁ DATABÁZE
  // Konzistentní s náhledem: 023 Galochrom ve stavbě, 024 MedicalStore
  // v nabídce, 025 Ippa Caffe po hovoru, 019 v péči, 026 poptávka.
  //
  // Tvar musí sedět s prázdnou databází z osivo() v data.js, klíč po
  // klíči, jinak by nasazená ukázka byla něco jiného než appka.
  // ============================================================

  function ukazka() {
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
      // Odložené nálezy Revize, klíč je id nálezu. Drží se datum
      // a částka při odložení, protože nález se smí vrátit dřív než za
      // devadesát dní jedině tehdy, když mezitím vyrostl.
      odlozeneNalezy: {},
      // Radar. Nálezy Lovce se neukládají, ty jsou cizí a bydlí v paměti
      // (window.Etalon.zvenku). Tady je jen moje rozhodnutí o nich:
      // co jsem přijal a co schoval, klíč je id nálezu. Kopie cizího
      // souboru v telefonu by stárla a nikdo by ji neopravil.
      radar: { prijate: {}, schovane: {} },
      nastaveni: {
        sazba: 1200,
        cenik: cenikOd(),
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

  window.Etalon.ukazka = ukazka;
})();
