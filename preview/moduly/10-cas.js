/* ============================================================
   Etalon, zakázky. Co z modulu zbylo po škrtu evidence hodin.

   Čtyři obrazovky: Panel, Jobs, Detail zakázky a Nová zakázka. Týdenní
   pohled a Timesheet zanikly celé, protože nesly jedině zapsaný čas,
   a s nimi odešel i zápis hodin ze všech tří míst, kde stál: z pole
   na Panelu, z řádku ve výkazu a z vysunuté plochy na detailu zakázky.
   Nikdo z týmu nebude do faktury zapisovat hodiny ani je účtovat.

   Jméno souboru zůstalo. Přejmenovat modul znamená sáhnout i do docs
   a do grafu repozitáře, což je práce na jiný krok, ne přílepek k téhle.

   Dvě pravidla, která tenhle soubor drží:

   1. Prázdno je stav, ne chyba. Každý seznam má napsané, co s tím, když
      v něm nic není. První spuštění vypadá stejně dobře jako sté.
   2. Nic se tu nepočítá dvakrát. Čísla se berou z data.js, tenhle soubor
      je jen kreslí. Když nesedí, chyba je v datech, ne v obrazovce.

   Kresli() se smí spustit kolikrát chce a musí skončit vždycky stejně.
   Proto se obsah skládá do řetězce a zapisuje se, jen když se změnil:
   překreslování naslepo by shodilo rozepsané pole a stisk pod prstem.
   ============================================================ */

window.Etalon = window.Etalon || {};
window.Etalon.obrazovky = window.Etalon.obrazovky || {};

(function () {
  'use strict';

  var D = window.Etalon.data;
  var O = window.Etalon.obrazovky;

  // Pohyb a zvuk jsou volitelné vrstvy. V sestavení jsou vždycky, ale
  // obrazovka se o ně nesmí opřít: bez nich má číslo naskočit, ne zmizet.
  // Náhrady proto končí ve stejném stavu jako pohyb, jen okamžitě.
  var P = window.Etalon.pohyb || {
    odometr: function (el, t) { if (el) el.textContent = t; },
    cislo: function (el, t) { if (el) el.textContent = t; },
    zmena: function (el, t) { if (el) el.textContent = t; },
    kontrolka: function (el, sviti) { if (el) el.classList.toggle('off', !sviti); },
    rucicka: function () {},
    zamitni: function () {},
    najezd: function () {},
    lamely: function () {},
    bezPohybu: function () { return true; }
  };
  var Z = window.Etalon.zvuk || { cvak: function () {} };

  // Rám se skládá až za moduly, takže se hledá při každém použití.
  function A() { return window.Etalon.app; }

  /** Překreslení celé appky. Změna filtru se musí projevit hned tam,
      odkud se přepnul, a zároveň všude, kde se týž seznam počítá. */
  function projev() { var a = A(); if (a) a.prekresli(); }

  // ============================================================
  // NÁŘADÍ
  // ============================================================

  function p(el, klic) { return el.querySelector('[data-p="' + klic + '"]'); }

  function pis(el, klic, text) {
    var x = p(el, klic);
    if (x && x.textContent !== text) x.textContent = text;
    return x;
  }

  // ============================================================
  // OZNAM SMÁZÁNÍ A JEHO ZPĚT
  //
  // Do vlny 20 tady nebylo kam se vrátit. smazZakazku() na konci volal
  // A().zpet(), což je NÁVRAT V HISTORII (app.js, funkce zpet), ne
  // zrušení úkonu, a jméno to dělalo z obou jednu věc. Zakázka zmizela,
  // v hlášce stálo "Job 001 deleted" a nedalo se s ní nic dělat.
  //
  // APPLE, undo-and-redo, dvě věty, obě se tady drží:
  //   "Let people undo multiple times. Avoid placing unnecessary limits
  //    on the number of times people can undo or redo."
  //   "Show the results of an undo or redo. Sometimes, the most recent
  //    action that people want to undo affects content or an area
  //    that's no longer visible. In cases like this, it's crucial to
  //    highlight the result of each undo and redo to keep people from
  //    thinking that the action had no effect."
  //
  // PRVNÍ VĚTA ŘÍKÁ, ŽE STAV NENÍ JEDNO POLE. Je to hromádka, protože
  // dvě zakázky smazané za sebou mají být vratné obě: Undo vrací tu
  // poslední.
  //
  // DRUHÁ ŘÍKÁ, ŽE SE UKAZUJE VÝSLEDEK. Výsledkem je, že řádek zmizí
  // ze seznamu, takže Undo patří na seznam, ne na detail, který už
  // neexistuje. Oznámení proto kreslí O.zakazky, tedy ta obrazovka,
  // na kterou A().zpet() stejně odvede, a drží ho, dokud nezhasne
  // okno, i když se mezitím člověk podívá jinam a vrátí se.
  //
  // SRADNOU SE NEMĚNÍ. data.js doFronty() dá do fronty náhrobek a
  // sklad.js pošle nahoru PATCH se smazano: true; Undo naopak zapíše
  // zakázku znovu a nahoru jde POST s resolution=merge-duplicates,
  // který v sobě nese smazano: false (sklad.js, zakazky.nahoru).
  // Když se Undo stihne před odesláním, zápis do fronty vůbec nevznikne;
  // když až po, řádek se znovu objeví. Nejde o dvě pravdy, jde o dvě
  // okamžiky téhož stavu, a brána ui02-ack Undo necvaká, takže její
  // tvrzení o náhrobku zůstává stejné.
  // ============================================================

  var OZNAM_VIDET = 6000;
  var OZNAM_ODCHOD = 195;
  var vratitZakazky = [];
  var casovacOznamu = null;
  var casovacUklidu = null;

  /** Hluboká kopie záznamu. Záznamy jsou prosté JSON a jdou do
      databáze, takže JSON je jedno a pravdivé; ruční opis klíčů by
      zapomněl na pole, která přibyla v některé z devatenácti vln. */
  function kopie(x) { return x ? JSON.parse(JSON.stringify(x)) : x; }

  function hostVratit() {
    return document.querySelector('.view.on [data-p="toastSmaz"]');
  }

  function schovejVratit() {
    var x = hostVratit();
    if (!x) return;
    x.classList.remove('odchazi');
    x.hidden = true;
  }
  /** Odhlaseni vyprrazdni stoh, casovace a oznameni. Stejny krok bezi
      pri prihlaseni jineho uctu, takze Undo z cehoz uctu nesmije prezit
      do dalsiho. Hleda se host bez omezeni na .view.on, protoze po
      odhlaseni uz obrazovka zakazek neni ta viditelna a oznameni by se
      jinak vratilo az s dalsim prechodem. */
  function vyprazdniVratit() {
    vratitZakazky.length = 0;
    clearTimeout(casovacOznamu);
    clearTimeout(casovacUklidu);
    window.dispatchEvent(new Event('papayai:jobs-state-changed'));
    var x = document.querySelector('[data-p="toastSmaz"]');
    if (!x) return;
    x.classList.remove('odchazi');
    x.hidden = true;
  }

  if (window.Etalon.ucet && window.Etalon.ucet.priRelaci) {
    window.Etalon.ucet.priRelaci(vyprazdniVratit);
  }


  /** Oznámení s cestou zpátky na obrazovce, na kterou se člověk právě
      vrátil. Změna hidden spouští příchod znovu, protože se mění
      display; jinak by druhé oznámení jen přepsalo to první pod ruka. */
  function ukazVratit(veta) {
    var x = hostVratit();
    if (!x) return false;
    var t = x.querySelector('[data-p="toastSmazText"]');
    if (t && t.textContent !== veta) t.textContent = veta;
    if (x.hidden) {
      x.classList.remove('odchazi');
      x.hidden = true;
      void x.offsetWidth;
      x.hidden = false;
    }
    return true;
  }

  function vetaVratit() {
    var n = vratitZakazky.length;
    if (n === 1) return 'One job deleted, Undo brings it back';
    return n + ' jobs deleted, Undo brings back the last of them';
  }

  function casujVratit() {
    clearTimeout(casovacOznamu);
    clearTimeout(casovacUklidu);
    casovacOznamu = setTimeout(function () {
      vratitZakazky.length = 0;
      window.dispatchEvent(new Event('papayai:jobs-state-changed'));
      var x = hostVratit();
      if (!x) return;
      x.classList.add('odchazi');
      casovacUklidu = setTimeout(schovejVratit, OZNAM_ODCHOD);
    }, OZNAM_VIDET);
  }

  /** Zpět na detailu chybělo, tady je na seznamu. Vrátí zakázku, její
      neplacené faktury i vazby, které smazání odvázalo, a řekne to
      nahlas pro odečítač. */
  function vratZakazku() {
    var stav = vratitZakazky.pop();
    if (!stav) return;
    clearTimeout(casovacOznamu);
    clearTimeout(casovacUklidu);
    schovejVratit();
    D.zmen(function (d) {
      if (!Array.isArray(d.zakazky)) d.zakazky = [];
      if (!d.zakazky.some(function (x) { return x && x.id === stav.id; })) {
        d.zakazky.push(stav.zakazka);
      }
      if (Array.isArray(d.platby)) {
        stav.platby.forEach(function (r) {
          if (d.platby.some(function (x) { return x && x.id === r.platba.id; })) return;
          d.platby.splice(Math.min(r.poradi, d.platby.length), 0, r.platba);
        });
        stav.odvazane.forEach(function (pid) {
          d.platby.forEach(function (x) {
            if (x && x.id === pid && x.zakazka === null) x.zakazka = stav.id;
          });
        });
      }
      stav.vazby.forEach(function (v) {
        var rada = d[v.druh];
        if (!Array.isArray(rada)) return;
        rada.forEach(function (x) { if (x && x.id === v.id && x.zakazka === null) x.zakazka = stav.id; });
      });
    });
    Z.cvak('kov');
    A().rekni('Job ' + stav.popis + ' back');
  }

  /** Číslo bez směru, tedy zápis, u kterého nahoru a dolů nic neznamená.
      Změněný kus dosedne shora jako číslice na vodoměru. */
  function pisTise(el, klic, text) {
    var x = p(el, klic);
    if (x) P.cislo(x, text);
    return x;
  }

  // ============================================================
  // SEZNAM, KTERÝ VÍ, CO V NĚM PŘIBYLO
  //
  // Seznamy se skládají jedním zápisem, protože přepisovat DOM po řádcích
  // při každé změně dat by zahodilo rozepsané pole i stisk pod prstem.
  // Zápis ale sám o sobě nic neřekne o tom, co je nové, takže si k němu
  // seznam drží klíče řádků: nová položka se pak do výpisu zasune a
  // zbytek stojí.
  // ============================================================

  // Kolik řádků smí přibýt po jednom. Když se seznam vymění celý, není to
  // přírůstek, ale jiný obsah, a ten přijíždí jako deska, viz najezd().
  var PRIRUSTKU = 3;

  function seznam(host, radky, prazdneKod) {
    if (!host) return;
    var kod = radky.map(function (r) { return r.kod; }).join('') || prazdneKod || '';
    if (host.dataset.slozeno === kod) return;

    // Poprvé se nic nezasouvá. V ploše do té chvíle leží obsah z fragmentu,
    // tedy návrhová pravda, a ta se vyměňuje celá.
    var prvni = host.dataset.klice === undefined;
    var stare = host.dataset.klice ? host.dataset.klice.split('\n') : [];
    var nove = radky.map(function (r) { return r.klic; });

    host.innerHTML = kod;
    host.dataset.slozeno = kod;
    host.dataset.klice = nove.join('\n');
    if (prvni || P.bezPohybu()) return;

    var pribylo = [];
    var zustalo = 0;
    nove.forEach(function (klic, i) {
      if (stare.indexOf(klic) < 0) pribylo.push(i);
      else zustalo++;
    });
    if (!pribylo.length || pribylo.length > PRIRUSTKU) return;
    // Vyměnily se všechny řádky, tedy je to jiný obsah, ne přírůstek.
    if (!zustalo && stare.length) return;
    pribylo.forEach(function (i) { zasun(host.children[i]); });
  }

  /** Nová položka se do seznamu zasune shora. Třídu si nasazuje modul,
      takže si ji musí i sundat: výplň animace by na řádku zůstala ležet
      a příští přírůstek by se nespustil. */
  function zasun(radek) {
    if (!radek || P.bezPohybu()) return;
    radek.classList.add('prirustek');
    setTimeout(function () { radek.classList.remove('prirustek'); }, 380);
  }

  /** Odškrtnutí. Rámeček se zaplní a cvakne, jako razítko. Nasazuje se až
      po překreslení seznamu, tedy na nově složený řádek: ten starý v tu
      chvíli už není v dokumentu. */
  function razitko(radek) {
    if (!radek) return;
    radek.classList.add('prave');
    setTimeout(function () { radek.classList.remove('prave'); }, 320);
  }

  /** Jména klientů a názvy zakázek píše uživatel, takže se do značek
      nesmí dostat syrová. */
  var esc = window.Etalon.esc;

  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  function cislo(n) { return D.cislo(n || 0); }

  /** Prázdný stav se značkou vlastního modulu. Třetí parametr kam je
      nepovinný: značka se bere doslova z D.MODULY, jen se zvětší,
      takže je to týž aparát jako v nabídce a liště.

      Prázdno je obsah existujícího seznamu nebo vysunuté desky, ne další
      zapuštěná studna. Třída neu-card-well tu dříve vytvořila plochu
      uvnitř plochy a na Jobs nesoustředný pár r18 pad0 nad r12. Materiál
      i odsazení proto nese rodič podle pravidel .list > .prazdno.

      Čtvrtý parametr akce je nepovinný a je to kód, ne text: tlačítko
      uvnitř prázdna patří tomu stavu, ne seznamu, a schová se s ním.
      Dostává ho prázdno, které znamená "ještě nezačalo", tedy stav, kde
      první věc zapíše člověk; prázdno, které znamená "je čistě", akci
      nemá. Krok 8 z docs/apple-plans/09-patterns.md:810. */
  var PRVNI_ZAKAZKA = '<div class="center mt3">' +
    '<button class="q-btn tichy" type="button" data-go="nova">New job</button></div>';

  function prazdno(nadpis, veta, kam, akce) {
    var m = D.MODULY.filter(function (x) { return x.kam === kam; })[0] || {};
    return '<div class="prazdno">' +
      (m.ico ? '<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
        m.ico + '</svg>' : '') +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + (akce || '') + '</div>';
  }

  function radek(k, v, atr) {
    return '<div class="row"' + (atr || '') + '><span class="k">' + k +
      '</span><span class="v">' + v + '</span></div>';
  }

  /* KRESBA Z bklit ZA STRÁŽÍ (preview/kresby.js, Etalon.kresby = K2).
     Tři věci naráz, a všechny tři jsou naměřené, ne opatrnické:

     1. K2 staví jiné kolo, takže bez něj musí obrazovka vzniknout
        a brány projít. Když chybí, v hostiteli zůstane obsah
        z fragmentu, tedy návrhová pravda.
     2. Hostitel musí po nakreslení dostat data-kresba-hotovo. K2
        nasazuje v pripravHosta() atribut data-kresba a app.js volá
        K2.navesit(el) AŽ ZA kresli(), takže by navěšení našlo živý
        hostitel bez příznaku, nenašlo v něm data-data a překreslilo
        ho na prázdno. Příznak je jediné, co tomu brání.
     3. Otisk dat brání překreslení naslepo. kresli() běží při každé
        změně dat a nová kresba by pokaždé znovu přehrála příchod
        (trychtýř 280 ms kaskády), což na stojícím obrazu vypadá jako
        porucha. */
  function kresba(host, jmeno, data, volby) {
    var K2 = window.Etalon.kresby;
    if (!host) return false;
    if (!K2 || typeof K2[jmeno] !== 'function') return false;
    var otisk = jmeno + '|' + JSON.stringify(data);
    if (host.dataset.otisk === otisk) return true;
    host.dataset.otisk = otisk;
    K2[jmeno](host, data, volby || {});
    host.setAttribute('data-kresba-hotovo', '1');
    return true;
  }

  /** Číslo z pole, do kterého se píše rukou. Mezery v tisících a tečky
      se ignorují, protože se částky opisují z faktury tak, jak jsou. */
  function zPole(v) {
    var c = String(v || '').replace(/[^0-9]/g, '');
    return c ? parseInt(c, 10) : 0;
  }

  /** Do pole, do kterého se právě píše, se nesahá. Kresli() běží při každé
      změně dat a hodnota by uprostřed psaní uskočila zpátky. */
  function vloz(el, pole, hodnota) {
    var x = el.querySelector('[data-pole="' + pole + '"]');
    if (!x || x === document.activeElement) return;
    if (x.value === hodnota) return;
    x.value = hodnota;
    // ROSTOUCÍ POLE SE MUSÍ DOZVĚDĚT, ŽE DO NĚJ NĚKDO ZAPSAL. Obsluha
    // q-pole-auto v soucastky.js počítá výšku i počítadlo při události
    // input, tedy při psaní rukou. Zápis z modulu žádnou nepošle, takže
    // by načtená věta na dva řádky zůstala v poli vysokém na jeden
    // a počítadlo by hlásilo 0. Událost se posílá jen tam, kde ta
    // obsluha opravdu je.
    if (x.closest && x.closest('[data-auto]')) {
      try { x.dispatchEvent(new Event('input', { bubbles: true })); }
      catch (chyba) { /* starý prohlížeč: pole zůstane na jednom řádku */ }
    }
  }

  /** Zamítnutí. Prvek zavrtí hlavou, ozve se chyba a řekne se proč.
      Tiché nic by znamenalo, že appka neví, co se stalo. */
  function odmitni(x, veta) {
    P.zamitni(x);
    Z.cvak('chyba');
    if (A()) A().rekni(veta);
    if (x && x.focus) x.focus();
  }

  /** Id zakázky, na kterou se dívám. Rám ho drží v arg, ale při studeném
      startu z odkazu se obrazovka může kreslit dřív, než rám vznikne,
      takže se sáhne i do adresy. */
  function argument() {
    var a = A();
    if (a) return a.arg;
    return (location.hash || '').replace('#', '').split(':')[1] || null;
  }

  /** Zakázka jednou řádkou. Když se název kryje s fází, píše se jednou:
      poptávka jménem Poptávka nemá být Poptávka, poptávka. */
  function popisPrace(z) {
    var faze = D.FAZE[z.faze];
    return z.nazev.toLowerCase() === faze ? velke(faze) : z.nazev + ', ' + faze;
  }

  // ============================================================
  // PANEL ZANIKL
  //
  // Sloučení obrazovek na jedenáct (docs/16-backlog.md, položka 12).
  // Panel a Cash nesly totéž hlavní číslo z téže funkce: tady stálo
  // hlavni(p(el, 'mesic'), cislo(pen.hotovo)) a v 20-penize.js
  // hlavniCislo(el, p.hotovo), obojí nad D.penize(). Domovskou obrazovkou
  // je Cash a datum, kontrolka i údaj K faktuře se přestěhovaly k ní.
  //
  // Odešly s ním dvě funkce, probudit() a hlavni(): protočení počítadla
  // při prvním otevření dne patřilo odometru Panelu, kdežto Cash má
  // klapky a ty si dosednutí řeší samy v P.klapky().
  //
  // Dnešek, tedy sliby na dnešek a čekající Inbox, sem NEPATŘÍ a podle
  // mapy sloučení jde do Pending. Do té chvíle ho nekreslí žádná
  // obrazovka; data pro něj drží dál D.dnesek() a D.nezarazene().

  // ============================================================
  // ZAKÁZKY
  // Ponk, tedy rozdělaná práce. Doplacené jdou do zásuvky, péče zůstává
  // na stole, ale potlačená.
  // ============================================================

  /** Řádek zakázky na ponku.

      Přetížení, tedy prohnutá police a k ní text "46 z 44 hodin", je
      pryč. Stálo výhradně na zapsaných hodinách proti odhadu a s evidencí
      hodin nemá z čeho vzniknout. Funkce zdravi(), která ho počítala,
      odešla s datovou vrstvou. */
  function polozkaZakazky(z) {
    var pod = popisPrace(z);
    var tridy = 'item' + (z.faze === 7 || z.faze === 0 ? ' muted' : '');
    return '<div class="' + tridy + '" data-go="zakazka" data-id="' + esc(z.id) + '" data-kontext>' +
      // Třída k je značka pro sdílený prvek: app.js hledá při odchodu
      // na detail .k nebo .q-karta-hlava uvnitř stisknutého řádku
      // a přehraje P.stehuj na .title cílové obrazovky (340 ms).
      // Řádek ponku ji do 2. září neměl, takže z něj titulek nejel.
      // Sazbu nemění: .list > .row .k na .item nesahá (etalon.css:2361),
      // přibývá jen text-wrap: pretty v Surface (vkus T2).
      '<div><div class="txt k">' + esc(z.cislo + ' ' + D.jmenoKlienta(z.klient)) + '</div>' +
      '<div class="sub">' + esc(pod) + '</div>' +
      '<div class="neu-rady">' + neuChipsZakazky(z) + '</div></div>' +
      // Cena se píše jen u toho, co na stole opravdu leží. Péče je
      // doplacená a poptávka ještě není zakázka, tam by číslo lhalo.
      (z.cena && z.faze < 6 ? '<span class="side txt tab">' + cislo(z.cena) + '</span>' : '') +
      mistniNabidka(z) +
      '</div>';
  }

  /* WORKSPACE: jeden radek nese vlastnika, stav, prioritu, termin,
     klienta a blokery. Nic se neuklada, vse je odvozene ze stavajicich
     dat: stav z faze a terminu, priorita z blizkosti terminu, blokery
     z prosleho terminu a z otevrenych slibu téhož klienta. Zadny time
     tracking, ten v datech neni a nevymysli se. */
  function jePoTerminu(z) {
    return !!(z && z.termin && z.termin < D.den(D.dnes()));
  }
  function stavPrace(z) {
    if (!z) return { klic: 'archiv', label: 'Archived' };
    if (z.faze === 6 || z.faze === 7) return { klic: 'archiv', label: 'Archived' };
    if (jePoTerminu(z)) return { klic: 'blokovano', label: 'Blocked' };
    if (z.faze <= 2) return { klic: 'plan', label: 'Planned' };
    if (z.faze <= 4) return { klic: 'aktivni', label: 'Active' };
    return { klic: 'dodano', label: 'Delivered' };
  }
  function prioritaPrace(z) {
    if (!z || !z.termin) return 'Normal';
    if (jePoTerminu(z)) return 'High';
    var dnu = Math.round((D.zDne(z.termin) - D.dnes()) / D.DEN);
    if (dnu <= 7) return 'Soon';
    return 'Normal';
  }
  function otevreneSlibyKlienta(klientId) {
    if (!klientId) return 0;
    return D.db.sliby.filter(function (s) {
      return s && !s.splneno && s.komu === klientId;
    }).length;
  }
  function blokeryPrace(z) {
    var out = [];
    if (!z) return out;
    if (jePoTerminu(z)) out.push('Past deadline');
    if (!z.termin && z.faze < 5) out.push('No deadline');
    var n = otevreneSlibyKlienta(z.klient);
    if (n) out.push(n + (n === 1 ? ' open promise' : ' open promises'));
    return out;
  }
  function neuChip(t) { return '<span class="neu-chip">' + esc(t) + '</span>'; }
  function neuChipsZakazky(z) {
    var st = stavPrace(z);
    var vlastnik = D.jmenoCloveka(z.kdo) || 'Anyone';
    var klient = D.jmenoKlienta(z.klient) || 'No client';
    var termin = z.termin ? D.zbyva(z.termin) : 'No deadline';
    var kod = neuChip(st.label) + neuChip(vlastnik) +
      neuChip(prioritaPrace(z)) + neuChip(termin) + neuChip(klient);
    blokeryPrace(z).forEach(function (b) { kod += neuChip(b); });
    return kod;
  }
  function kodWorkSouhrnu(z) {
    var st = stavPrace(z);
    var vlastnik = D.jmenoCloveka(z.kdo) || 'Anyone';
    var klient = D.jmenoKlienta(z.klient) || 'No client';
    var termin = z.termin ? (z.termin + ', ' + D.zbyva(z.termin)) : 'No deadline';
    return neuChip('Owner ' + vlastnik) + neuChip(st.label) +
      neuChip('Priority ' + prioritaPrace(z)) + neuChip(termin) +
      neuChip('Client ' + klient);
  }
  function kodWorkBlokeru(z) {
    var b = blokeryPrace(z);
    if (!b.length) return neuChip('No blockers');
    return b.map(neuChip).join('');
  }

  /* MÍSTNÍ NABÍDKA NA ŘÁDKU ZAKÁZKY (q-kontext, knihovna.css:4038;
     přepis @radix-ui/react-context-menu 2.2.17, chování v soucastky.js
     pod značkou data-kontext, dlouhý stisk jede přes P.drzeni).

     PROČ VŮBEC. Na stole appka pravé tlačítko do dneška nechávala
     prohlížeči, na telefonu byl dlouhý stisk na řádku hluchý. Obojí
     pokryje jedna rodina a všechny tři úkony v ní už v appce jsou:
     Open je táž cesta jako ťuknutí, Move on volá D.posunFazi jako pásek
     na detailu a Repeat sází tutéž předlohu jako Repeat na detailu.

     POLOŽKA, KTERÁ BY NIC NEUDĚLALA, SE NEKRESLÍ. Doplacená zakázka
     a péče se dál posunout nedají (poslední fáze), takže mají nabídku
     o řádek kratší; ztlumená položka, která po ťuknutí zavrtí hlavou,
     by z nabídky udělala hádanku. */
  function mistniNabidka(z) {
    var dal = z.faze + 1 < D.FAZE.length
      ? '<button class="q-nabidka-polozka" type="button" role="menuitem"' +
        ' data-akce="mistniDal" data-id="' + esc(z.id) + '">Move on to ' +
        esc(D.FAZE[z.faze + 1]) + '</button><hr class="q-delitko">'
      : '';
    return '<div class="q-nabidka q-kontext" role="menu" aria-label="' +
      esc((z.cislo || 'Job') + ' actions') + '" data-putovni="svisle"' +
      ' data-putovni-prvek=".q-nabidka-polozka" hidden>' +
      '<button class="q-nabidka-polozka" type="button" role="menuitem"' +
      ' data-akce="mistniOtevri" data-id="' + esc(z.id) + '">Open</button>' +
      dal +
      '<button class="q-nabidka-polozka" type="button" role="menuitem"' +
      ' data-akce="mistniZnovu" data-id="' + esc(z.id) + '">Repeat as a new job</button>' +
      '</div>';
  }

  /* FILTR JÁ A VŠICHNI NAD PONKEM.

     Do dneška tu byl prázdný slot a v komentáři fragmentu slib, že "až
     modul začne psát do data-p=filtr a číst D.filtr('zakazky') nad polem
     z.kdo, filtr se rozsvítí sám". Tohle je ta chvíle. Aparát je týž jako
     v Inboxu a ve Slibech, tedy D.filtr, D.nastavFiltr a D.podleFiltru
     nad kolekcí zakázek, a nic vlastního se tu nepočítá.

     Kreslí se jedině tehdy, když na ponku leží práce víc lidí. Ptá se na
     to celý seznam živých zakázek, ne ten vyfiltrovaný: jinak by filtr
     zmizel v tu chvíli, kdy by se jím schovala poslední cizí zakázka,
     a nebylo by se čím vrátit zpátky. V čerstvě vybaleném přístroji je
     člověk jeden, slot zůstane prázdný a .volic:empty ho složí na nulu.

     Poloha se do značek nepíše natvrdo, přehazuje se třídou a jezdcem,
     aby přepnutí nesmazalo tlačítko, které se právě stisklo, a nespadlo
     z něj zaostření klávesnice. Táž věta jako u voliče osob v Boardu. */
  var KOD_FILTRU =
    '<i class="jezdec" aria-hidden="true"></i>' +
    '<button class="seg" type="button" data-akce="kdo" data-kdo="ja">Mine</button>' +
    '<button class="seg" type="button" data-akce="kdo" data-kdo="vsichni">Everyone</button>';

  function kresliFiltr(el, kresli) {
    var host = p(el, 'filtr');
    if (!host) return;
    var kod = kresli ? KOD_FILTRU : '';
    if (host.dataset.slozeno !== kod) {
      host.innerHTML = kod;
      host.dataset.slozeno = kod;
    }
    var vse = host.querySelectorAll('[data-kdo]');
    var ted = D.filtr('zakazky');
    var kde = 0;
    [].forEach.call(vse, function (b, i) {
      var on = b.dataset.kdo === ted;
      if (on) kde = i;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    // Geometrie drážky pro jezdce: kolik segmentů a pod kterým stojí.
    host.style.setProperty('--segu', String(vse.length || 2));
    host.style.setProperty('--seg', String(kde));
  }

  /* FILTR FÁZÍ JAKO ŠTÍTKY (q-filtry, knihovna.css:4105; MUI Chip 9.3.1
     v přepínacím režimu nad ToggleGroup 1.1.19).

     CO ŘEŠÍ. Volič Mine a Everyone v boku říká, ČÍ práce je na ponku
     vidět. Kterou fází práce prochází, se do dneška filtrovat nedalo
     vůbec: na osmi řádcích se nabídky hledaly čtením. Štítky to udělají
     jedním ťuknutím a hlavně po nich zůstane VIDĚT, co je zapnuté,
     což je celý důvod, proč se filtr nesází do plachty.

     ŠTÍTKY JSOU JEN Z ŽIVÝCH FÁZÍ. Sází se pouze ta fáze, ve které
     opravdu něco leží, a s počtem, takže i vypnutý štítek nese údaj.
     Fáze, která zmizela, si s sebou bere i svoje zapnutí: přepínač na
     prázdno je šum a mlčky zapnutý filtr, který nemá štítek, je past.

     MÉNĚ NEŽ DVĚ FÁZE ZNAMENÁ ŽÁDNÝ FILTR. Nad jedinou fází není co
     přepínat, tak se celý blok schová. Pata s Clear all se ukazuje
     teprve tehdy, když je něco zapnuté; tlačítko, které nic nemaže,
     by bylo třetí ovladač bez úkolu.

     Stav drží modul, ne data: který štítek je zmáčknutý, je poloha ruky
     nad ponkem, ne vlastnost zakázky, a po zavření appky se má ponk
     otevřít celý. Je to táž úvaha, jakou nese rozbalená karta
     v kartotéce. */
  var fazeFiltr = {};

  function fazeZapnute() {
    return Object.keys(fazeFiltr).filter(function (k) { return fazeFiltr[k]; });
  }

  /** Kolik zakázek leží v které fázi. Počítá se z toho, co je na ponku
      po filtru Mine a Everyone, ne z celé databáze: počet ve štítku musí
      sedět na seznam pod ním. */
  function poctyFazi(zakazky) {
    var pocty = {};
    zakazky.forEach(function (z) {
      var i = Math.max(0, Math.min(D.FAZE.length - 1, z.faze | 0));
      pocty[i] = (pocty[i] || 0) + 1;
    });
    return pocty;
  }

  /** Ponk zúžený na zapnuté fáze. Bez zapnutého štítku se nefiltruje
      vůbec, tedy prázdný výběr znamená všechno, ne nic. */
  function podleFazi(zakazky) {
    var on = fazeZapnute();
    if (!on.length) return zakazky;
    return zakazky.filter(function (z) {
      return fazeFiltr[Math.max(0, Math.min(D.FAZE.length - 1, z.faze | 0))];
    });
  }

  function kresliFazoveFiltry(el, zakazky) {
    var blok = p(el, 'jbFiltry');
    var rada = p(el, 'jbFiltryRada');
    if (!blok || !rada) return;
    var pocty = poctyFazi(zakazky);
    var faze = Object.keys(pocty).map(Number).sort(function (a, b) { return a - b; });

    // Zapnutá fáze, která z ponku zmizela, se odepíná. Jinak by seznam
    // zůstal prázdný a nebylo by na co ťuknout, aby se vrátil.
    Object.keys(fazeFiltr).forEach(function (k) {
      if (!pocty[k]) delete fazeFiltr[k];
    });

    blok.hidden = faze.length < 2;
    if (blok.hidden) {
      fazeFiltr = {};
      slozeni(rada, '');
      return;
    }
    var kod = faze.map(function (i) {
      var on = !!fazeFiltr[i];
      return '<button class="q-chip klik' + (on ? ' akcent' : '') + '" type="button"' +
        ' data-akce="faze" data-faze="' + i + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
        (on ? '<i class="tecka"></i>' : '') +
        esc(velke(D.FAZE[i]) + ' ' + pocty[i]) + '</button>';
    }).join('');
    slozeni(rada, kod);

    var kolik = fazeZapnute().length;
    var pata = p(el, 'jbFiltryPata');
    if (pata) pata.hidden = kolik === 0;
    pis(el, 'jbFiltryStav', kolik ? D.kusy(kolik, 'filter') + ' on.' : '');
  }

  // ============================================================
  // BOKY
  //
  // Rozhodnutí 1 z docs/20-upgrade.md: ČELO bere dvě dráhy a každý
  // .deska-bok jednu, takže na 1920 stojí pět sloupců a žádný z nich
  // nesmí zůstat prázdný. Do boku patří kontext k hlavnímu čtení, ne
  // výplň, a nic se v něm nepočítá podruhé: jsou to tytéž funkce
  // z data.js, jen přečtené z druhé strany.
  // ============================================================

  // Kolik řádků se do dráhy o 270 bodech vejde, aniž by z boku byl druhý
  // seznam. Tři jsou tolik, kolik unese jeden pohled.
  var BOK_STROP = 3;

  // Delší jméno se ustřihne. Zalomené na tři řádky by z dvojice udělalo
  // odstavec a bok by přerostl seznam, ke kterému patří.
  var JMENO_STROP = 24;

  function zkrat(text) {
    var t = String(text || '').trim();
    return t.length > JMENO_STROP ? t.slice(0, JMENO_STROP - 1).trim() + '\u2026' : t;
  }

  function hodnota(v, tab) {
    return '<span class="' + (tab ? 'tab' : 'muted') + '">' + esc(v) + '</span>';
  }

  /** Zapíše obsah, jen když se opravdu změnil. Kresli() běží při každé
      změně dat a přepis naslepo by rozjel příchod řádků znovu.

      Slot se předává hotový, ne jménem. Je to kvůli bez_ukazky()
      v build.py: ta pozná psaný slot podle jména v zápisu, takže obal
      s proměnným klíčem by ukázkový obsah propustil do ostré appky. */
  function slozeni(host, kod) {
    if (!host || host.dataset.slozeno === kod) return host;
    host.innerHTML = kod;
    host.dataset.slozeno = kod;
    return host;
  }

  /** Rozpad ponku podle fáze. Fáze, ve které nic neleží, se nevypisuje:
      osm řádků s nulami je tabulka konstant, ne stav ponku.
      Zůstává jako záloha pro sestavení bez kresby (viz bokFaziKresba). */
  function bokFazi(zive, pece) {
    var pocty = [], ceny = [];
    D.FAZE.forEach(function () { pocty.push(0); ceny.push(0); });
    zive.concat(pece).forEach(function (z) {
      pocty[z.faze]++;
      ceny[z.faze] += z.cena || 0;
    });
    var kod = '';
    D.FAZE.forEach(function (f, i) {
      if (!pocty[i]) return;
      kod += radek(esc(velke(f) + ' ' + pocty[i]), hodnota(cislo(ceny[i]), !!ceny[i]));
    });
    return kod || radek(hodnota('Nothing on the bench', false), '');
  }

  /** Data trychtýře fází (bklit funnel-chart.tsx, @bklitui/ui 0.0.0;
      kreslí K2.trychtyr).

      HODNOTA JE KUMULATIVNÍ, tedy kolik práce došlo AŽ SEM, ne kolik
      jí ve fázi zrovna leží. Bez toho by trychtýř nebyl trychtýř:
      na dnešní hromádce leží 0, 0, 1, 0, 1, 0, 0, 1, tedy první fáze
      nula a K2.trychtyr počítá poměry z první hodnoty (prvni || 1),
      takže by z osmi segmentů vyšly tři plné a pět prázdných a věta
      "první fáze 100 %" by neplatila. Kumulativně vyjde 3, 3, 3, 2,
      2, 1, 1, 1, tedy klesající tvar, a první fáze je 100 % vždycky.

      Kč nejde do hodnoty, ale do popisu: hodnota trychtýře je jedna
      veličina na všech osmi segmentech (počet), a přimíchat do ní
      korunu by znamenalo dvě stupnice v jednom tvaru. V bublině
      a v legendě stojí obojí. */
  function fazeTrychtyr(zive, pece) {
    var pocty = [], ceny = [];
    D.FAZE.forEach(function () { pocty.push(0); ceny.push(0); });
    zive.concat(pece).forEach(function (z) {
      var i = Math.max(0, Math.min(D.FAZE.length - 1, z.faze | 0));
      pocty[i]++;
      ceny[i] += z.cena || 0;
    });
    var dosud = 0;
    var faze = [];
    for (var i = D.FAZE.length - 1; i >= 0; i--) {
      dosud += pocty[i];
      faze[i] = {
        jmeno: velke(D.FAZE[i]),
        hodnota: dosud,
        popis: D.kusy(pocty[i], 'job') + ' here' +
          (ceny[i] ? ', ' + cislo(ceny[i]) + ' K\u010d' : '')
      };
    }
    return { faze: faze };
  }

  /** Trychtýř, nebo tři řádky. Když kresby.js chybí nebo hromádka je
      prázdná, zůstane v boku dnešní seznam: prázdný trychtýř je tvar
      bez obsahu, kdežto věta "Nothing on the bench" je stav. */
  function bokFaziKresba(host, zive, pece) {
    if (!host) return;
    var data = fazeTrychtyr(zive, pece);
    var kolik = data.faze.length ? data.faze[0].hodnota : 0;
    if (kolik > 0 && kresba(host, 'trychtyr', data, { jednotka: 'jobs' })) return;
    // Záloha: hostitel se vrací do podoby seznamu. Příznaky po kresbě
    // se musí smazat, jinak by navěšení příště sáhlo do prázdna.
    host.removeAttribute('data-kresba');
    host.removeAttribute('data-kresba-hotovo');
    delete host.dataset.otisk;
    host.classList.remove('graf-host');
    if (!host.classList.contains('list')) host.className = 'list tight';
    slozeni(host, bokFazi(zive, pece));
  }

  /** Nejbližší termíny. Jen živá práce s termínem: doplacená zakázka
      termín pořád má, ale nikoho už nehoní. */
  function bokTerminu(zive) {
    var s = zive.filter(function (z) { return !!z.termin; }).sort(function (a, b) {
      return a.termin < b.termin ? -1 : 1;
    });
    if (!s.length) return radek(hodnota('No deadlines set', false), '');
    return s.slice(0, BOK_STROP).map(function (z) {
      return radek(esc(z.cislo + ' ' + zkrat(z.nazev)), hodnota(D.zbyva(z.termin), false),
                   ' data-go="zakazka" data-id="' + esc(z.id) + '"');
    }).join('');
  }

  /* FILTR PŘEROVNÁ, NEPŘEPÍŠE (motion.dev/docs/react-layout-animations,
     Motion 12.23; P.prerovnej v pohyb.js, oddíl PLYNULÝ PŘESUN).

     Do 2. září přepnutí Mine a Everyone jenom zavolalo prekresli()
     a seznam se vyměnil skokem: na dnešní hromádce zmizí nebo přibude
     pět řádků z osmi (402: 8 řádků nad Everyone, 3 nad Mine) a oko
     nemá jak poznat, jestli se seznam zúžil, nebo je to jiný seznam.
     FLIP to rozliší: řádek, který zůstal, DOJEDE ze staré polohy na
     novou, a jen ten, který opravdu přibyl, přijede.

     Měří se ČELO i BOKY naráz, protože táž změna hne oběma (rozpad
     podle fáze i nejbližší termíny čtou týž filtr) a dvojí měření by
     si vynutilo dva přepočty rozvržení. Volba jenPoloha: řádky mají
     na obou šířkách touž výšku, takže se přehrává jen posun.

     Všechno za stráží: bez pohyb.js se prostě překreslí, jako dřív. */
  function prerovnejPonk(el) {
    var seznam = p(el, 'seznam');
    var faze = p(el, 'jbFaze');
    var terminy = p(el, 'jbTerminy');
    var hosty = [seznam, faze, terminy].filter(function (x) { return !!x; });
    if (!hosty.length || typeof P.prerovnej !== 'function') { projev(); return; }
    P.prerovnej(hosty, projev, { rodina: 'plachta', jenPoloha: true });
  }

  /** Úkony místní nabídky. Všechny tři už v appce jsou, tady se jen
      pouštějí z druhého místa: Open je cesta rámu, Move on je táž
      funkce, jakou volá pásek fází na detailu, a Repeat sází tutéž
      předlohu jako Repeat na detailu. Zakázka, která mezitím zmizela,
      neudělá nic: nabídka se otevřela nad řádkem, který už neplatí. */
  function mistniUkon(akce, id) {
    var z = D.zakazka(id);
    if (!z) return;
    var a = A();
    if (akce === 'mistniOtevri') {
      Z.cvak('kov');
      if (a) a.jdi('zakazka', z.id);
      return;
    }
    if (akce === 'mistniDal') {
      var nova = D.posunFazi(z.id, 1);
      if (!nova) return;
      Z.cvak('cedule');
      if (a) a.rekni('Moved on to ' + nova);
      return;
    }
    if (akce === 'mistniZnovu') {
      predloha = predlohaZe(z);
      Z.cvak('kov');
      if (a) a.jdi('nova');
    }
  }

  O.zakazky = {
    ctiModel: function () {
      function zaznam(z) {
        return {
          id: z.id,
          code: String(z.cislo || ''),
          name: String(z.nazev || 'Job'),
          client: D.jmenoKlienta(z.klient) || 'No client',
          price: z.cena || 0,
          phaseIndex: z.faze | 0,
          phase: velke(D.FAZE[z.faze] || 'Unknown'),
          nextPhase: z.faze + 1 < D.FAZE.length ? velke(D.FAZE[z.faze + 1]) : null,
          owner: D.jmenoCloveka(z.kdo) || 'Anyone',
          deadline: z.termin || '',
          deadlineLabel: z.termin ? D.datum(z.termin) : 'No deadline',
          relativeDeadline: z.termin ? D.zbyva(z.termin) : 'No deadline',
          status: stavPrace(z).label,
          priority: prioritaPrace(z),
          blockers: blokeryPrace(z)
        };
      }
      var vseZive = D.zive();
      var vsePece = D.vPeci();
      var zive = D.podleFiltru('zakazky', vseZive);
      var pece = D.podleFiltru('zakazky', vsePece);
      var ponk = zive.concat(pece);
      var pocty = poctyFazi(ponk);
      var faze = Object.keys(pocty).map(Number).sort(function (a, b) { return a - b; });
      var vybrane = podleFazi(ponk);
      var archiv = D.archiv();
      var nejbliz = zive.filter(function (z) { return !!z.termin; }).sort(function (a, b) {
        return a.termin < b.termin ? -1 : (a.termin > b.termin ? 1 : 0);
      }).slice(0, BOK_STROP);
      return {
        ownerFilter: D.filtr('zakazky'),
        showOwnerFilter: D.jsouCizi(vseZive.concat(vsePece)),
        activeCount: zive.length,
        careCount: pece.length,
        archiveCount: archiv.length,
        totalValue: zive.reduce(function (sum, z) { return sum + (z.cena || 0); }, 0),
        availableCount: ponk.length,
        phaseFilterCount: fazeZapnute().length,
        phases: faze.map(function (i) {
          return {
            index: i,
            label: velke(D.FAZE[i]),
            count: pocty[i],
            selected: !!fazeFiltr[i]
          };
        }),
        jobs: vybrane.map(zaznam),
        upcoming: nejbliz.map(zaznam),
        archive: archiv.map(zaznam),
        types: TYPY.map(function (typ) {
          return { key: typ, label: typSlovem(typ), description: TYP_VETA[typ] || '' };
        }),
        undo: vratitZakazky.length ? { text: vetaVratit(), count: vratitZakazky.length } : null
      };
    },
    nastavVlastnika: function (kdo) {
      D.nastavFiltr('zakazky', kdo);
      Z.cvak('kov');
      projev();
    },
    prepnoutFazi: function (index) {
      var i = Number(index);
      if (!Number.isInteger(i) || i < 0 || i >= D.FAZE.length) return false;
      if (fazeFiltr[i]) delete fazeFiltr[i]; else fazeFiltr[i] = true;
      Z.cvak('kov');
      return true;
    },
    vymazatFaze: function () {
      fazeFiltr = {};
      Z.cvak('guma');
    },
    provedAkci: function (akce, id) {
      mistniUkon(akce, id);
    },
    vratZakazku: vratZakazku,
    nastavNovyTyp: function (typ) {
      if (TYPY.indexOf(typ) >= 0) novyTyp = typ;
    },
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        // Řádek katalogu odchází na Novou zakázku přes data-go, tedy
        // obsluhou v app.js. Tenhle posluchač sedí na obrazovce, takže
        // běží dřív než ona, a jen si po cestě zapamatuje typ.
        var kat = e.target.closest('[data-go="nova"][data-typ]');
        if (kat) { novyTyp = kat.dataset.typ || null; return; }
        // MÍSTNÍ NABÍDKA. Položka nabídky leží uvnitř řádku, který nese
        // data-go, takže se ťuknutí musí zastavit tady: bez toho by
        // obsluha rámu v app.js odešla na detail zakázky a úkon by se
        // provedl do prázdna.
        var m = e.target.closest('[data-akce^="mistni"]');
        if (m) {
          e.stopPropagation();
          mistniUkon(m.dataset.akce, m.dataset.id);
          return;
        }
        // ŤUKNUTÍ, KTERÉ ZAVÍRÁ OTEVŘENOU NABÍDKU, UŽ NIKAM NEODCHÁZÍ.
        //
        // Klik po dlouhém stisku řeší od vlny 16 soucastky.js sám
        // (zahodPristiKlik), takže tahle zábrana kvůli němu tady nestojí.
        // Zůstává kvůli DRUHÉMU ťuknutí: nabídka visí a člověk ťukne do
        // téhož řádku, aby ji zavřel. Vrstva se zavírá na pointerdown
        // a click za ním nepolyká, a řádek Ponku nese data-go.
        // NAMĚŘENO na sestavené appce (Playwright, dotykové pointer
        // události, dlouhý stisk 650 ms nad prvním řádkem Ponku a pak
        // krátké ťuknutí do téhož řádku): s touhle zábranou zůstane
        // pohled "zakazky", bez ní se přepne na "zakazka:z001". Nabídka
        // se v obou případech zavře. Zavírací ťuknutí, které navíc
        // otevře detail, je úkon, o který nikdo nežádal.
        //
        // Karty Klientů (40-obchod.js) touž zábranu mít nemusí a od
        // vlny 16 ji nemají: karta data-go nenese, takže zavíracímu
        // ťuknutí není kam odejít. Rozdíl je v obrazovce, ne v rodině.
        var oblast = e.target.closest('[data-kontext]');
        if (oblast) {
          var men = oblast.querySelector('.q-kontext');
          if (men && !men.hidden) { e.stopPropagation(); return; }
        }
        // Štítek fáze. Přepíná se v modulu, ne značkou data-prepinac:
        // aria-pressed sází kresliFazoveFiltry podle stavu, a dvojí
        // přepínání téhož atributu by se rozešlo při prvním překreslení.
        var st = e.target.closest('[data-akce="faze"]');
        if (st) {
          var i = st.dataset.faze;
          if (fazeFiltr[i]) delete fazeFiltr[i]; else fazeFiltr[i] = true;
          Z.cvak('kov');
          prerovnejPonk(el);
          return;
        }
        if (e.target.closest('[data-akce="fazeVse"]')) {
          fazeFiltr = {};
          Z.cvak('guma');
          prerovnejPonk(el);
          return;
        }
        // UNDO v oznámení pod seznamem. Stojí PŘED vším ostatním,
        // protože tenhle posluchač běží dřív než obsluha rámu a
        // tlačítko Undo není data-go, takže by bez téhle větve spadlo
        // do cizí větve kdo a nic by neudělalo.
        var vrat = e.target.closest('[data-akce="smazVratit"]');
        if (vrat) { e.stopPropagation(); vratZakazku(); return; }
        var b = e.target.closest('[data-akce="kdo"]');
        if (!b) return;
        D.nastavFiltr('zakazky', b.dataset.kdo);
        Z.cvak('kov');
        prerovnejPonk(el);
      });
    },

    kresli: function (el) {
      // Oznámení o vrácení žije ve stavu modulu, ne v kresbě: když
      // člověk po smazání odejde jinam a za chvíli se na Jobs vrátí,
      // Undo je pořád tady, dokud neskončí jeho okno. Kresli běží
      // při každé změně dat, takže se tady jen připomene, že stav
      // žije, a vlastní odkrytí má na sobě ukazVratit.
      if (vratitZakazky.length) ukazVratit(vetaVratit());
      // Filtr se ptá celého ponku, ne toho vyfiltrovaného, viz komentář
      // u kresliFiltr výš.
      var vseZive = D.zive();
      var vsePece = D.vPeci();
      var zive = D.podleFiltru('zakazky', vseZive);
      var pece = D.podleFiltru('zakazky', vsePece);
      // Štítky fází se ptají celého ponku po filtru osob, seznam pod
      // nimi až toho zúženého: počet ve štítku musí sedět na to, co se
      // po ťuknutí objeví.
      var naPonku = zive.concat(pece);
      kresliFazoveFiltry(el, naPonku);
      var vybrane = podleFazi(naPonku);
      var zuzeno = vybrane.length !== naPonku.length;
      // Součet je hodnota VŠEHO, co leží na ponku, ne toho, co je zrovna
      // vidět: štítek je pohled, ne stav dílny. Kdyby se sčítalo po
      // filtru, hlavní číslo obrazovky by se měnilo ťuknutím do štítku
      // a nikdo by nevěděl, které z těch čísel je to pravé.
      var soucet = zive.reduce(function (a, z) { return a + (z.cena || 0); }, 0);
      // Jednotka Kč stojí ve značkách jako .unit vedle hlavního čísla,
      // takže se do odometru píše jen číslo. Dřív se posílalo dohromady
      // a válce odometru se točily i na písmenech.
      pisTise(el, 'soucet', cislo(soucet));
      kresliFiltr(el, D.jsouCizi(vseZive.concat(vsePece)));
      // Prázdno mluví řečí téhle obrazovky. Nahoře stojí Na stole, tak se
      // i tady leží na stole. Ponk je zavržené jméno appky z 01-koncept.md,
      // ne slovo, kterému má rozumět někdo mimo dílnu.
      // Prázdno mluví o tom, PROČ je prázdno. Zúžený ponk bez řádků není
      // prázdná dílna, je to zapnutý štítek, a věta na to musí umět
      // ukázat, jinak vypadá jako ztracená práce.
      seznam(p(el, 'seznam'), vybrane.map(function (z) {
        return { klic: z.id, kod: polozkaZakazky(z) };
      }), zuzeno
        ? prazdno('Nothing in that phase',
                  'Turn a chip off above and the bench comes back.',
                  'zakazky')
        // Rozdíl mezi dvěma prázdny je v tom, zda se do stavu dá
        // zakázka. Zúžený štítek je čistota s vypnutým filtrem a jeho
        // akce je ten štítek nad seznamem, ne další tlačítko pod větou.
        // Prázdná dílna je "ještě nezačalo" (krok 8 z
        // docs/apple-plans/09-patterns.md:810) a první zakázku tu člověk
        // založí sám, takže tlačítko v nájezdu patří k němu. Akcentní
        // New job v BOKu (04-zakazky.html:659) zůstává jediné vystoupené
        // tlačítko na obrazovce; tohle je tichá druhá cesta.
        : prazdno('Nothing on the bench',
                  'Start the first job. Nothing gets invoiced without one.',
                  'zakazky', PRVNI_ZAKAZKA));

      var archiv = D.archiv();
      var zasuvka = p(el, 'zasuvka');
      if (zasuvka) zasuvka.hidden = archiv.length === 0;
      pis(el, 'zasuvkaPopis', 'Drawer, ' + D.kusy(archiv.length, 'paid job'));
      // Táž hromada, dvě jména podle tvaru. Na telefonu je to zásuvka
      // a popisek mluví o ní, na desce je to obyčejný seznam pod lepivým
      // nadpisem a slovo zásuvka by tam lhalo: nic se netahá.
      pis(el, 'archivPopis', 'Paid, ' + archiv.length);
      bokFaziKresba(p(el, 'jbFaze'), zive, pece);
      slozeni(p(el, 'jbTerminy'), bokTerminu(zive));

      seznam(p(el, 'archiv'), archiv.map(function (z) {
        return {
          klic: z.id,
          kod: radek(esc(z.cislo + ' ' + z.nazev), cislo(z.cena),
                     ' data-go="zakazka" data-id="' + esc(z.id) + '"')
        };
      }));
    }
  };

  // ============================================================
  // DETAIL ZAKÁZKY
  // Karta práce. Co je spočítané, stojí u popisku, co se dá změnit,
  // stojí jako hodnota a jde přepsat rovnou tady.
  // ============================================================

  function zakazkaVDetailu() { return D.zakazka(argument()); }

  /** Fázový pásek. Dílky se přebarvují, ne přestavují: splněný dílek se
      pak rozsvítí přechodem z pohyb.css, tedy jako když se naplní komora,
      a při příchodu obrazovky se pásek zaplní zleva, o což se stará
      najezd(). Přestavěný pásek by obojí zahodil a fáze by přeskočila. */
  function kresliPasek(host, faze) {
    if (!host) return;
    if (host.childElementCount !== D.FAZE.length) {
      host.textContent = '';
      D.FAZE.forEach(function () { host.appendChild(document.createElement('i')); });
    }
    [].forEach.call(host.children, function (dilek, i) {
      var trida = i < faze ? 'done' : (i === faze ? 'now' : '');
      if (dilek.className !== trida) dilek.className = trida;
    });
  }

  function zaplacenoZa(id) {
    return D.db.platby.reduce(function (a, x) {
      return (x.zakazka === id && x.zaplaceno) ? a + x.castka : a;
    }, 0);
  }

  function seznamZakazky(z) {
    return D.db.checklisty.filter(function (c) { return c.id === z.checklist; })[0] || null;
  }

  function ulozPole(pole, hodnota) {
    var z = zakazkaVDetailu();
    if (!z) return;
    var id = z.id;
    D.zmen(function (d) {
      var x = d.zakazky.filter(function (y) { return y.id === id; })[0];
      if (!x) return;
      // Název je jediné pole, které nesmí zůstat prázdné: bez něj by
      // zakázka zmizela ze seznamu jako bezejmenný řádek.
      if (pole === 'nazev') x.nazev = hodnota.trim() || x.nazev;
      if (pole === 'cena') x.cena = zPole(hodnota);
      if (pole === 'odhad') x.odhad = zPole(hodnota);
      if (pole === 'termin') x.termin = hodnota || '';
      if (pole === 'krok') x.dalsiKrok = hodnota.trim();
    });
    Z.cvak('cedule');
    A().rekni('Saved');
  }

  /** Označení chipu ve voliči WHO. Stojí zvlášť, protože voliče jsou od
      26. srpna dva: na Detailu zakázky ukazuje, komu je zakázka
      přiřazená, na Nové zakázce, komu se přiřadí (docs/28-main-dodelani.md,
      oddíl 3.2). Zadání říká přenést volič beze změny tvaru, a tvar drží
      i tahle funkce: dvě kopie téhož cyklu by se rozešly při první
      opravě jedné z nich. */
  function oznacKdo(host, ted) {
    if (!host) return;
    ted = ted || '';
    var chipsy = host.querySelectorAll('[data-kdo]');
    for (var i = 0; i < chipsy.length; i++) {
      var c = chipsy[i];
      var je = (c.dataset.kdo === ted) || (!ted && c.dataset.kdo === '');
      c.classList.toggle('akcent', je);
      c.setAttribute('aria-pressed', je ? 'true' : 'false');
    }
  }
  function nastavVlastnikaZakazky(kdo) {
    var z = zakazkaVDetailu();
    if (!z) return false;
    var id = z.id;
    D.zmen(function (d) {
      var x = d.zakazky.filter(function (y) { return y.id === id; })[0];
      if (x) x.kdo = kdo;
    });
    Z.cvak('tik');
    projev();
    return true;
  }

  /** Knihovna, pokud v sestavení je. Sestavení bez kokonut.js je
      legitimní stav (viz sklad.js, vazany()), proto je tu závora a ne
      přímý dotaz. */
  function K() { return window.Etalon.kokonut || { naplnKdo: function () {} }; }

  /** WHO volič na Detailu. Chipy nakreslí kokonut.naplnKdo() z lidí
      v datech, protože znamení psalo natvrdo Max, David a Oliver, a
      označí toho, komu je zakázka přiřazená; prázdno = Anyone. */
  function kresliKdo(el, z) {
    var host = p(el, 'jbKdo');
    K().naplnKdo(host);
    oznacKdo(host, z.kdo || '');
  }

  /** Fáze a její historie. Na panel patří stav, ne log, takže se historie
      vysune do plochy spolu s posunem. Obojí je o tomtéž pásku. */
  /* POSUN FÁZE JE JEDEN DĚJ, NE TŘI ZMĚNY TŘÍD (motion.dev/docs/animate,
     oddíl Timeline sequences, Motion 12.23; P.sled v pohyb.js).

     Do 2. září se po volbě fáze překreslil pásek a štítek naráz: osm
     dílků vyměnilo třídu v témž snímku a nebylo poznat, který z nich
     se právě naplnil. Sled to rozpojí do tří kroků s relativním časem:
     naplněný dílek doskočí (280 ms), sousední .now se rozsvítí at '<',
     tedy zároveň s ním, a štítek fáze přijede at '-100', tedy 100 ms
     před koncem doskoku. Součet 180 + 225 = 405 ms, pod stropem 420.

     Jen dopředu. Vrácení fáze je oprava překlepu, ne postup, a
     razítko na opravě by ji oslavovalo.

     Za stráží: bez P.sled se jen překreslí, jako dřív. */
  function sledFaze(el, odkud, kam) {
    if (!el || kam <= odkud) return;
    if (typeof P.sled !== 'function' || P.bezPohybu()) return;
    var pasek = p(el, 'pasek');
    var chip = p(el, 'faze');
    if (!pasek || pasek.children.length <= kam) return;
    var naplneny = pasek.children[kam - 1];
    var novy = pasek.children[kam];
    var kroky = [];
    if (naplneny) {
      kroky.push([naplneny,
        [{ transform: 'scale(1)' }, { transform: 'scale(1.26)', offset: 0.45 },
         { transform: 'scale(1)' }],
        { doba: 280 }]);
    }
    if (novy) kroky.push([novy, [{ opacity: 0.2 }, { opacity: 1 }], { at: '<', doba: 250 }]);
    if (chip) {
      kroky.push([chip,
        [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
        { at: '-100', doba: 225 }]);
    }
    if (kroky.length) P.sled(kroky);
  }
  function zmenFazi(cil, el) {
    var z = zakazkaVDetailu();
    var target = Number(cil);
    if (!z || !Number.isInteger(target) || target < 0 ||
        target >= D.FAZE.length || target === z.faze) return null;
    var odkud = z.faze;
    var nova = D.posunFazi(z.id, target - z.faze);
    Z.cvak('kov');
    var a = A();
    if (nova && a) {
      a.rekni('Phase ' + nova);
      if (el) setTimeout(function () { sledFaze(el, odkud, target); }, 0);
    }
    return nova;
  }

  function plochaFazi(el) {
    var z = zakazkaVDetailu();
    if (!z) return;
    var telo = A().plachta('Phases of job ' + z.cislo,
      '<div class="list tight" data-faze></div>' +
      '<div class="rule bleed mt4"></div>' +
      '<span class="lbl mt3">How long in each phase</span>' +
      '<div class="list tight" data-hist></div>');
    if (!telo) return;

    var volba = telo.querySelector('[data-faze]');
    volba.innerHTML = D.FAZE.map(function (f, i) {
      return radek(esc(velke(f)), i === z.faze ? 'now' : '', ' data-i="' + i + '"');
    }).join('');

    var historie = telo.querySelector('[data-hist]');
    var hist = D.historieFazi(z);
    historie.innerHTML = hist.length
      ? hist.map(function (h) {
          return radek(esc(velke(h.faze)), esc(D.datum(h.kdy) + ', ' + D.dnu(h.dnu)));
        }).join('')
      : prazdno('Nothing yet', 'History is written on every phase change.',
                'zakazky');

    // Vysunutá deska nepřijede s hotovým obsahem. Řádky na ni dosednou po
    // sobě, jak jede ven, jako když se na vytaženou desku sesype štos.
    P.lamely(volba);
    P.lamely(historie);

    volba.addEventListener('click', function (e) {
      var r = e.target.closest('[data-i]');
      if (!r) return;
      var cil = Number(r.dataset.i);
      A().zavriPlochu();
      zmenFazi(cil, el);
    });
  }

  /** Kontrolní seznam z Mozku. Odškrtává se, takže potřebuje místo,
      a to na kartě není. Na kartě zůstane počet, tedy stav. */
  function prepniPolozkuChecklistu(index) {
    var z = zakazkaVDetailu();
    var c = z && seznamZakazky(z);
    if (!c || !Array.isArray(c.polozky) || !c.polozky[index]) return false;
    D.odskrtni(c.id, index);
    Z.cvak('guma');
    return true;
  }
  function plochaSeznamu() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var c = seznamZakazky(z);
    var telo = A().plachta(c ? c.nazev : 'Checklist',
      '<div data-body></div>');
    if (!telo) return;
    var telo2 = telo.querySelector('[data-body]');

    function nakresli() {
      telo2.innerHTML = (c && c.polozky.length)
        ? c.polozky.map(function (x, i) {
            // HÁČEK JAKO KRESLENÁ CESTA (motion.dev/docs/svg, Motion
            // 12.23; pathLength="1" a kreslení v pohyb.css, značka
            // podle etalon.css:3922). Do 2. září se háček skládal ze
            // dvou ramen ::after, tedy z border-right a border-bottom,
            // které rostou animací šířky a výšky, což je právě to, co
            // vkus P2 zakazuje: dvě vlastnosti rozvržení místo jedné
            // cesty. Cesta se kreslí posunem čárkování za 0,2 s na
            // --snap a dosedne uvnitř razítka (0,32 s). ::after se
            // nekreslí, etalon ho pod .box:has(.hacek) vypíná.
            return '<div class="chk' + (x.done ? ' done' : '') + '" data-i="' + i + '">' +
              '<i class="box"><svg class="hacek" viewBox="0 0 12 12" aria-hidden="true">' +
              '<path d="M2 6.5l2.8 2.8L10 3.5" pathLength="1"/></svg></i>' +
              '<span>' + esc(x.text) + '</span></div>';
          }).join('')
        : prazdno('No checklist', 'Nothing to tick for this kind of work.',
                  'zakazky');
    }
    nakresli();
    // Položky dosednou po sobě, jak deska jede ven. Jen při otevření:
    // po odškrtnutí se hýbe rámeček, ne celý seznam.
    P.lamely(telo2);

    telo2.addEventListener('click', function (e) {
      var r = e.target.closest('[data-i]');
      if (!r || !c) return;
      var i = Number(r.dataset.i);
      if (!prepniPolozkuChecklistu(i)) return;
      nakresli();
      razitko(telo2.children[i]);
    });
  }

  function smazZakazku() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var id = z.id;
    var popis = z.cislo;
    var smazanoPlateb = 0;
    var odvazanoPlateb = 0;
    // Stav PŘED zápisem, aby se to dalo vrátit. Hluboká kopie zakázky
    // je nutná, protože zmen() vyhodí ten objekt, který byl v datech,
    // a ten by bez kopie ukazoval na starý obsah. Platby a vazby se
    // neodstraňují, jen odvazují, takže se pamatují pořadí a id, ne
    // celé kusy, a vracejí se na své místo. Viz OZNAM SMÁZÁNÍ výš.
    var stav = { id: id, popis: popis, zakazka: kopie(z), platby: [], odvazane: [], vazby: [] };
    D.zmen(function (d) {
      d.zakazky = d.zakazky.filter(function (x) { return x.id !== id; });
      // Platby se do téhle chvíle nechávaly ležet úplně, a byla to vada.
      // penize() prochází db.platby bez ptaní, jestli zakázka ještě
      // existuje, takže po smazané zakázce zůstaly faktury, které dál
      // plnily Panel. Poznalo se to na Davidově přístroji: hodiny 0,0
      // a K faktuře 0, protože zakázky i záznamy byly pryč, ale
      // Tento měsíc a Po lhůtě dál svítily z osiřelých plateb.
      //
      // Dělí se to podle toho, jestli se ta věc stala:
      //   ZAPLACENÁ faktura je fakt. Peníze přišly, i když zakázka
      //   zmizela, takže zůstává a jen se odváže.
      //   NEZAPLACENÁ je závazek, který se váže na práci. Když práce
      //   zmizí, zmizí i on, jinak by v Po lhůtě strašila pohledávka
      //   za něco, co v přístroji není, a nešla by odstranit: appka
      //   fakturu smazat neumí.
      d.platby = (d.platby || []).filter(function (p, poradi) {
        if (!p || p.zakazka !== id) return true;
        if (p.zaplaceno) { p.zakazka = null; stav.odvazane.push(p.id); odvazanoPlateb++; return true; }
        stav.platby.push({ poradi: poradi, platba: p });
        smazanoPlateb++;
        return false;
      });

      // Nabídky, sliby a zápisy se jen odvazují. Nabídka je historie
      // obchodu, slib se dal člověku a zápis je surová myšlenka.
      ['nabidky', 'sliby', 'zapisy'].forEach(function (druh) {
        if (!Array.isArray(d[druh])) return;
        d[druh].forEach(function (x) {
          if (!x || x.zakazka !== id) return;
          stav.vazby.push({ druh: druh, id: x.id });
          x.zakazka = null;
        });
      });
    });
    Z.cvak('mechanika');
    // Co se stalo s penězi, se říká nahlas. Tiché smazání faktury je
    // přesně ta věc, kterou člověk objeví až za měsíc na Cash.
    var veta = 'Job ' + popis + ' deleted';
    if (smazanoPlateb) {
      veta += ', with it ' + D.kusy(smazanoPlateb, 'unpaid invoice');
    }
    if (odvazanoPlateb) {
      veta += ', paid ones stay in Cash';
    }
    A().rekni(veta);
    // Stav jde do hromádky ještě PŘED odchodem, aby ho vzalo
    // A().zpet() s sebou na seznam, kde je Undo. Pořadí je tady
    // podstatné: kdyby se ukazovalo až po zpet(), host by hledal na
    // obrazovce, která se teprve překresluje.
    vratitZakazky.push(stav);
    A().zpet();
    ukazVratit(vetaVratit());
    casujVratit();
  }

  // ============================================================
  // OPAKOVANÁ ZAKÁZKA
  //
  // Druhá zakázka pro téhož klienta je skoro vždycky ta první znovu:
  // týž člověk, týž druh práce, podobná cena. Do dneška se to celé
  // opisovalo rukou z jedné obrazovky na druhou, tedy čtyři pole a dva
  // voliče, a nejdražší chyba z toho opisování je překlep v ceně.
  //
  // CO SE PŘENÁŠÍ A CO NE. Přenáší se klient, název, druh práce, cena,
  // odhad a přiřazený člověk, tedy všechno, co je o TÉ PRÁCI.
  // Nepřenáší se termín. Je to jediné pole, které mluví o kalendáři,
  // ne o práci, a opsané datum by bylo buď dávno za námi, nebo by
  // rovnou vyrobilo zpožděnou zakázku. Datum se doplňuje vědomě, proto
  // se pole nechává prázdné a řekne se to nahlas v hlášce na formuláři.
  //
  // NIC SE NEZAKLÁDÁ NA POZADÍ. Ťuk otevře formulář předvyplněný, ne
  // hotovou zakázku: kdo si to rozmyslí, odejde zpátky a v datech po
  // něm nic nezůstane. Zakládá pořád jenom tlačítko Create.
  // ============================================================

  /* Zakázka, ze které se opisuje. Modulová proměnná vedle novaKdo a
     novyTyp a ze stejného důvodu: je to stav jednoho přechodu mezi
     dvěma obrazovkami, ne vlastnost zakázky. Spotřebuje se jednou,
     v kresli() Nové zakázky, aby další příchod na formulář začínal
     načisto. */
  var predloha = null;

  /* Odkud se opsalo, dokud je na formuláři co číst, tedy označení
     zdrojové zakázky nebo přijaté nabídky. Drží hlášku nad
     formulářem; predloha sama se spotřebuje hned při rozbalení, tahle
     proměnná musí přežít až do založení. Uklízí se sama, viz
     nasadPredlohu(). */
  var predlohaZ = null;

  /** Co se ze zakázky opisuje. Jedno místo pro obě cesty k opakování,
      tedy pro tlačítko na detailu i pro povel v paletě: dvě kopie
      téhož výčtu polí by se rozešly při prvním přidaném poli. */
  function predlohaZe(z) {
    return {
      popis: 'job ' + z.cislo,
      klient: D.jmenoKlienta(z.klient),
      nazev: z.nazev,
      typ: z.typ || '',
      cena: z.cena || 0,
      odhad: z.odhad || 0,
      // undefined a prázdný řetězec se u kdo liší, viz novaKdo níž:
      // prázdno je platná volba (Anyone), null znamená nevybráno.
      kdo: (z.kdo === undefined || z.kdo === null) ? null : z.kdo
    };
  }

  function opakujZakazku() {
    var z = zakazkaVDetailu();
    if (!z) return;
    predloha = predlohaZe(z);
    Z.cvak('kov');
    A().jdi('nova');
  }

  /** Předvyplněný formulář pro cizí moduly.

      PROČ TO STOJÍ ZA VEŘEJNÉ JMÉNO. Zakázka nevzniká jen ze zakázky.
      Vzniká hlavně z přijaté nabídky, a ta bydlí v jiném souboru
      (40-obchod.js). Bez tohohle vstupu by si obchod musel sáhnout na
      predlohu uvnitř tohohle modulu, nebo by si musel založit vlastní
      cestu na formulář, a byly by dvě.

      SMLOUVA JE ÚZKÁ SCHVÁLNĚ. Bere se šest polí a nic víc; termín se
      nepřenáší nikdy a odkud kdo pole vzal, není věc tohohle souboru.
      popis je jediné, co se od volajícího chce navíc: jde do hlášky nad
      formulářem a odpovídá na otázku, odkud se ty hodnoty vzaly, tedy
      jestli je zdrojem jiná zakázka, nebo přijatá nabídka.

      NIC SE NEZAKLÁDÁ. Otevře se formulář, zakládá pořád jenom Create,
      takže volající nemůže cizím voláním vyrobit zakázku. */
  window.Etalon.formular = window.Etalon.formular || {};
  window.Etalon.formular.novaZakazka = function (pole) {
    if (!pole) return;
    predloha = {
      popis: String(pole.popis || 'somewhere else'),
      klient: String(pole.klient || ''),
      nazev: String(pole.nazev || ''),
      typ: String(pole.typ || ''),
      cena: pole.cena || 0,
      odhad: pole.odhad || 0,
      kdo: (pole.kdo === undefined || pole.kdo === null) ? null : pole.kdo
    };
    var a = A();
    if (a) a.jdi('nova');
  };

  // ============================================================
  // TEMPO, TEDY KDY TO DOOPRAVDY SKONČÍ
  //
  // Termín na zakázce je slib. Tohle je odhad z toho, jak dlouho trvaly
  // minulé zakázky, tedy druhé číslo k témuž datu, a jediné, které
  // appka umí spočítat sama.
  //
  // JAK SE POČÍTÁ. Pro každou fázi se z historie všech zakázek vezme
  // medián doby pobytu a sečtou se mediány fází, které téhle zakázce
  // ještě zbývají do předání. Od mediánu té fáze, ve které zakázka leží
  // teď, se odečte, kolik v ní už proležela: kdo je v build osmnáctý
  // den a medián je dvacet, má před sebou dva dny, ne dvacet.
  //
  // TŘI VĚCI, KTERÉ SE DĚLAJÍ SCHVÁLNĚ TAKHLE:
  //
  //   1. MEDIÁN, NE PRŮMĚR. Jedna zakázka, která ležela v nabídce půl
  //      roku, posune průměr o měsíc a odhad začne lhát u všech
  //      ostatních. Medián ji pustí k slovu jako jeden hlas z mnoha.
  //   2. JEN UKONČENÉ POBYTY. Fáze, ve které zakázka leží teď, pořád
  //      roste, takže by každý den zdražovala vlastní odhad. Bere se
  //      proto jen pobyt, který má zapsaný konec, tedy takový, po
  //      kterém v historii následuje další záznam. Je to táž zásada,
  //      jakou používá R7 v preview/data.js.
  //   3. JEN POSLEDNÍ ROK. Pobyt starší než 365 dní se zahazuje, znovu
  //      stejně jako v R7: appka má popsat, jak se pracuje dneska, ne
  //      jak se pracovalo předloni.
  //
  // KDYŽ NENÍ Z ČEHO POČÍTAT, ODHAD SE NEVYROBÍ. Práh je pět ukončených
  // pobytů dohromady, tedy tentýž vzorek, jakým si data.js pouští
  // vlastní váhy fází (konverze(), "so far N of 5") a pravidlo R7.
  // Pod prahem se místo čísla napíše, kolik pobytů ještě chybí; číslo
  // ze dvou zakázek by vypadalo stejně sebejistě jako číslo ze sta
  // a to je horší než prázdno.
  // ============================================================

  // Kolik ukončených pobytů musí být v datech, než se odhad vysloví.
  var TEMPO_VZOREK = 5;

  // Jak staré pobyty se ještě počítají. Rok, stejně jako R7.
  var TEMPO_STARI = 365;

  /** Medián. Vlastní, protože data.js svůj nevystavuje ven. */
  function median(pole) {
    if (!pole.length) return 0;
    var s = pole.slice().sort(function (a, b) { return a - b; });
    // Proměnná se nejmenuje p schválně: p() je v tomhle souboru hledač
    // slotů a stín nad ním je past pro toho, kdo sem přijde opravovat.
    var stred = Math.floor(s.length / 2);
    return s.length % 2 ? s[stred] : Math.round((s[stred - 1] + s[stred]) / 2);
  }

  /** Ukončené pobyty ve fázích, přes všechny zakázky.
      Vrací pole polí: na indexu fáze leží délky pobytů ve dnech. */
  function pobytyVeFazich() {
    var out = [];
    D.FAZE.forEach(function () { out.push([]); });
    D.db.zakazky.forEach(function (z) {
      var h = (z.historie || []).slice().sort(function (a, b) {
        return D.zDne(a.kdy) - D.zDne(b.kdy);
      });
      for (var i = 0; i < h.length - 1; i++) {
        var konec = D.zDne(h[i + 1].kdy);
        if (Math.round((D.dnes() - konec) / D.DEN) > TEMPO_STARI) continue;
        var dnu = Math.round((konec - D.zDne(h[i].kdy)) / D.DEN);
        if (dnu < 0 || !out[h[i].faze]) continue;
        out[h[i].faze].push(dnu);
      }
    });
    return out;
  }

  /** Odhad, kdy zakázka dojde k předání.

      Vrací null tam, kde odhad nedává smysl: u předané a doplacené
      práce (ta už dorazila) a u zakázky bez historie. Jinak vrací
      { dnu, kdy, vzorek, hrube }, kde hrube říká, že se aspoň jedna
      zbývající fáze musela nahradit celkovým mediánem, protože pro ni
      samotnou žádný pobyt zapsaný není. */
  function tempoZakazky(z) {
    // Předání je cíl, tak se za ním nepočítá. Po něm už zakázka nečeká
    // na práci, ale na peníze, a to je jiný modul (Cash).
    var cil = D.FAZE.indexOf('handover');
    if (!z || z.faze >= cil) return null;

    var pobyty = pobytyVeFazich();
    var vsechny = [];
    pobyty.forEach(function (jedna) { vsechny = vsechny.concat(jedna); });
    if (vsechny.length < TEMPO_VZOREK) {
      return { chybi: TEMPO_VZOREK - vsechny.length, vzorek: vsechny.length };
    }
    var celkovy = median(vsechny);

    // Kolik dní zakázka leží ve své současné fázi. Poslední záznam
    // historie je vstup do ní, takže se počítá od něj; bez historie se
    // bere nula, což odhad jen prodlouží, tedy chybuje na tu bezpečnou
    // stranu.
    var h = (z.historie || []).slice().sort(function (a, b) {
      return D.zDne(a.kdy) - D.zDne(b.kdy);
    });
    var vstup = h.length ? h[h.length - 1].kdy : null;
    var uz = vstup
      ? Math.max(0, Math.round((D.dnes() - D.zDne(vstup)) / D.DEN))
      : 0;

    var dnu = 0;
    var hrube = false;
    for (var f = z.faze; f < cil; f++) {
      var m = pobyty[f].length ? median(pobyty[f]) : celkovy;
      if (!pobyty[f].length) hrube = true;
      dnu += (f === z.faze) ? Math.max(0, m - uz) : m;
    }
    return {
      dnu: dnu,
      kdy: D.den(D.posun(D.dnes(), dnu)),
      vzorek: vsechny.length,
      hrube: hrube
    };
  }

  function modelTempa(z) {
    var t = tempoZakazky(z);
    if (!t) return { stav: 'hotovo', typicky: 'nothing, it is ' + D.FAZE[z.faze] };
    if (t.chybi !== undefined) {
      return {
        stav: 'vzorek',
        typicky: 'no history yet',
        vzorek: t.vzorek + ' of ' + TEMPO_VZOREK + ' phase stays'
      };
    }
    var typicky = t.dnu === 0
      ? 'any day now'
      : D.dnu(t.dnu) + (t.hrube ? ', rough' : '');
    var lhuta = 'no deadline set';
    var pozde = false;
    if (z.termin) {
      var skluz = Math.round((D.zDne(t.kdy) - D.zDne(z.termin)) / D.DEN);
      pozde = skluz > 0;
      lhuta = pozde
        ? D.dnu(skluz) + ' late'
        : (skluz === 0 ? 'right on it' : D.dnu(-skluz) + ' spare');
    }
    return {
      stav: 'odhad',
      typicky: typicky,
      pristani: D.datumKratce(t.kdy),
      lhuta: lhuta,
      pozde: pozde
    };
  }

  /** Tempo jako tři řádky boku. Odpovídá na tři otázky v tomhle pořadí:
      kolik práce ještě zbývá, kdy to podle historie dopadne a jestli se
      to vejde do slíbeného termínu. Poslední řádek je jediný důvod, proč
      první dva stojí za kreslení. */
  function bokTempa(z) {
    var t = modelTempa(z);
    if (t.stav === 'hotovo') {
      return radek('Typically left', hodnota(t.typicky, false));
    }
    if (t.stav === 'vzorek') {
      return radek('Typically left', hodnota(t.typicky, false)) +
        radek('Sample', hodnota(t.vzorek, false));
    }
    var kod = radek('Typically left', hodnota(t.typicky, true)) +
      radek('Lands about', hodnota(t.pristani, true));
    return kod + radek('Against deadline', t.pozde
      ? '<span class="q-chip mala pozor">' + esc(t.lhuta) + '</span>'
      : hodnota(t.lhuta, !!z.termin));
  }


  /** Jak dlouho zakázka ležela ve které fázi. Je to táž historie, kterou
      ukazuje plachta pásku, jen zkrácená na poslední tři kroky: v boku
      je to kontext, v plachtě celý log. */
  function bokHistorie(z) {
    var h = D.historieFazi(z);
    if (!h.length) return radek(hodnota('Nothing yet', false), '');
    return h.slice(-BOK_STROP).reverse().map(function (r) {
      return radek(esc(velke(r.faze)), hodnota(D.dnu(r.dnu), false));
    }).join('');
  }

  function modelKlienta(z) {
    var k = D.klient(z.klient);
    if (!k) return null;
    var jeho = {};
    D.db.zakazky.forEach(function (x) { if (x.klient === k.id) jeho[x.id] = true; });
    var utratil = D.db.platby.reduce(function (a, x) {
      return (x.zaplaceno && jeho[x.zakazka]) ? a + x.castka : a;
    }, 0);
    return {
      id: k.id,
      jmeno: k.jmeno,
      kontakt: k.kontakt || 'not set',
      utratil: utratil,
      zakazek: Object.keys(jeho).length
    };
  }

  /** Kdo si to objednal. Odpověď na otázku, kvůli které se z detailu
      chodí zpátky do kartotéky: co u mě ten člověk utratil, kolik toho
      spolu máme a kam se mu píše. Utraceno je ze zaplacených faktur,
      ne z cen zakázek: cena je dohoda, zaplaceno je fakt. */
  function bokKlienta(z) {
    var k = modelKlienta(z);
    if (!k) return radek(hodnota('No client on this job', false), '');
    return radek(esc(zkrat(k.jmeno)), hodnota('open', false),
                 ' data-go="klient" data-id="' + esc(k.id) + '"') +
      radek('Spent', hodnota(cislo(k.utratil), true)) +
      radek('Jobs', hodnota(String(k.zakazek), true)) +
      radek('Contact', hodnota(k.kontakt, false));
  }

  // ============================================================
  // POTVRZENÍ NEVRATNÉ AKCE
  //
  // Sklopná krytka nad spínačem byla skeuomorfní předmět a doktrína ji
  // 20. srpna nahradila dialogem (docs/03-design.md, "Co se stalo se
  // starými předměty"), stejně jako na Nastavení a na Datech. Dialog
  // stojí ve fragmentu obrazovky mimo plochu, tady je jen jeho chování.
  // ============================================================

  /* POTVRZENÍ JE VRSTVA (preview/soucastky.js, vrstva() ve stohu vrstev,
     :380 a :226). Dřív si ho tenhle modul otevíral a zavíral sám, dvěma
     přiřazeními k hidden, a Escape o něm nevěděl vůbec: jediný posluchač
     Escape v appce je app.js:2264 a ten zavírá vysunutou plochu, jinak
     krok zpět. Stisk při otevřeném potvrzení tedy neudělal nic s dialogem
     a místo toho odvedl člověka zpět do seznamu, kde dialog zůstal ležet
     (naměřeno v bráně ui02-ack: hidden false, obrazovka zakazky).
     Vrchol stohu v soucastky.js poslouchá Escape v zachytávací fázi a
     událost zastaví, takže k posluchači v app.js vůbec nedojde a krok zpět
     se nestane. Jedno stisknutí, jedno zavření.

     MIMO: FALSE JE ZÁMĚR. Dialog, který maže, se neuzavírá ťuknutím
     vedle: člověk mířil na řádek pod závěsem, ne na zrušení cizího úkonu.
     Tlačítko Cancel, držení na mazání a teď Escape, to jsou tři cesty ven.

     PAST NA ZAOSTŘENÍ přijde z téže rodiny: Tab se v dialogu točí a
     zaostření se po zavření vrátí na tlačítko, které dialog otevřelo. */
  var potvrzeniVrstvy = new WeakMap();

  function vrstvaPotvrzeni(z) {
    var uz = potvrzeniVrstvy.get(z);
    if (uz !== undefined) return uz;
    var K = window.Etalon && window.Etalon.soucastky;
    // Bez soucastky.js (brány nad zdroji) dialog funguje dál, jen bez
    // Escape a bez pasti, tedy přesně jako před touto opravou.
    uz = (K && typeof K.vrstva === 'function') ? K.vrstva(z, { mimo: false }) : null;
    potvrzeniVrstvy.set(z, uz);
    return uz;
  }

  function zavriSmazani(el) {
    var z = el.querySelector('[data-p="potvrzeni"]');
    if (!z || z.hidden) return;
    var v = vrstvaPotvrzeni(z);
    if (v) v.zavri('ruc');
    // Závěs se schová hned: .q-dialog-zaves nemá v knihovna.css žádný
    // přechod, takže vrstva má dobu odchodu nulu a stejně to dělal
    // dialog na zakázce před vrstvou.
    z.hidden = true;
  }

  function otevriSmazani(el) {
    var z = el.querySelector('[data-p="potvrzeni"]');
    if (!z) return false;
    var v = vrstvaPotvrzeni(z);
    if (v) {
      v.otevri();
      Z.cvak('mechanika');
      return true;
    }
    z.hidden = false;
    Z.cvak('mechanika');
    // Zaostření patří do dialogu, jinak by klávesnice zůstala stát na
    // tlačítku pod závěsem, tedy na něčem, co už není vidět.
    var zpet = z.querySelector('[data-akce="smazZpet"]');
    if (zpet) { try { zpet.focus(); } catch (e) {} }
    return true;
  }

  /* SMAZÁNÍ SE DRŽÍ, NEŤUKÁ (Kokonut UI hold-button.tsx 1.0.0;
     P.drzeni v pohyb.js). Navěšuje se jednou při sestavení: dialog
     se jen odkrývá, značky se nepřepisují, takže druhé navěšení by
     jen zdvojilo posluchače. Bez pohyb.js se nic nenaváže a klikací
     větev výš zůstane jedinou cestou, tedy dnešní chování. */
  function nasadDrzeniSmazani(el) {
    var b = el.querySelector('.q-btn.drzeni[data-akce="smazOpravdu"]');
    if (!b || typeof P.drzeni !== 'function') return;
    var prah = parseInt(b.getAttribute('data-drzeni'), 10) || 420;
    P.drzeni(b, prah, function () {
      zavriSmazani(el);
      smazZakazku();
    });
  }

  O.zakazka = {
    ctiModel: function () {
      var z = zakazkaVDetailu();
      if (!z) return null;
      var klient = modelKlienta(z);
      var seznam = seznamZakazky(z);
      var lidi = D.lide().map(function (clovek) {
        return { id: clovek.id, jmeno: D.jmenoCloveka(clovek.id) };
      });
      if (z.kdo && !lidi.some(function (clovek) { return clovek.id === z.kdo; })) {
        lidi.push({ id: z.kdo, jmeno: D.jmenoCloveka(z.kdo) });
      }
      return {
        id: z.id,
        code: String(z.cislo || ''),
        name: String(z.nazev || ''),
        type: typSlovem(z.typ || ''),
        client: klient,
        clientName: klient ? klient.jmeno : 'No client',
        phaseIndex: z.faze,
        phase: velke(D.FAZE[z.faze] || 'Unknown'),
        phases: D.FAZE.map(function (faze, index) {
          return { index: index, name: velke(faze) };
        }),
        progress: D.FAZE.length > 1 ? z.faze / (D.FAZE.length - 1) * 100 : 0,
        ownerId: z.kdo || '',
        ownerName: D.jmenoCloveka(z.kdo) || 'Anyone',
        owners: lidi,
        price: z.cena || 0,
        estimate: z.odhad || 0,
        deadline: z.termin || '',
        deadlineLabel: z.termin ? D.datum(z.termin) : 'No deadline',
        relativeDeadline: z.termin ? D.zbyva(z.termin) : 'No deadline',
        nextStep: z.dalsiKrok || '',
        paid: zaplacenoZa(z.id),
        toInvoice: D.kFakturaci(z),
        checklist: seznam ? {
          id: seznam.id,
          name: seznam.nazev,
          items: seznam.polozky.map(function (item, index) {
            return { index: index, text: item.text, done: !!item.done };
          }),
          complete: seznam.polozky.filter(function (item) { return item.done; }).length
        } : null,
        history: D.historieFazi(z).map(function (item) {
          return {
            phase: velke(item.faze),
            date: D.datum(item.kdy),
            duration: D.dnu(item.dnu)
          };
        }),
        pace: modelTempa(z),
        status: stavPrace(z).label,
        priority: prioritaPrace(z),
        blockers: blokeryPrace(z)
      };
    },
    ulozPole: ulozPole,
    nastavVlastnika: nastavVlastnikaZakazky,
    nastavFazi: function (faze) {
      return zmenFazi(faze, null);
    },
    prepniPolozkuChecklistu: prepniPolozkuChecklistu,
    opakuj: opakujZakazku,
    smazPoPotvrzeni: smazZakazku,
    fakturovat: function () {
      var z = zakazkaVDetailu();
      if (z) A().jdi('faktura', z.id);
    },
    sestav: function (el) {
      nasadDrzeniSmazani(el);
      el.addEventListener('change', function (e) {
        var x = e.target.closest('[data-pole]');
        if (x) ulozPole(x.dataset.pole, x.value);
      });
      // Datum v řádku seznamu nemá ikonu kalendáře, na to tam není místo.
      // Otvírá ho celé pole, což je stejně to, kam prst míří.
      el.addEventListener('click', function (e) {
        var d = e.target.closest('input[type="date"]');
        if (d && d.showPicker) { try { d.showPicker(); } catch (chyba) {} }
      });
      el.addEventListener('click', function (e) {
        // WHO, vlna 8 (docs/27-vlna8.md, oddíl 3). Ťuk na člena týmu
        // přiřadí zakázku; hodnota jde do z.kdo, tutéž čte filtr
        // Já/Všichni na Jobs a píše synchronizace do sloupce kdo.
        var kdo = e.target.closest('[data-kdo]');
        if (kdo && kdo.dataset.kdo !== undefined) {
          nastavVlastnikaZakazky(kdo.dataset.kdo);
          return;
        }
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'faze') plochaFazi(el);
        if (akce === 'checklist') plochaSeznamu();
        // Opakovaná zakázka. Otevře předvyplněný formulář, nezakládá nic,
        // viz oddíl OPAKOVANÁ ZAKÁZKA výš.
        if (akce === 'opakuj') { opakujZakazku(); return; }
        // Podklad k faktuře pro tuhle zakázku. Obrazovka faktura si ho
        // složí sama z toho, co na zakázce je, tedy z ceny, záloh a už
        // vystavených faktur. Hodiny do toho nevstupují.
        if (akce === 'fakturovat') O.zakazka.fakturovat();
        if (akce === 'smaz') {
          // Dialog místo okamžitého smazání. Když ho obrazovka nemá,
          // maže se rovnou: tichý úkon, který se nedá potvrdit, je horší
          // než úkon bez potvrzení.
          if (otevriSmazani(el)) return;
          smazZakazku();
        }
        if (akce === 'smazOpravdu') {
          // Tlačítko s držením (q-btn.drzeni) si úkon spouští samo přes
          // P.drzeni po 420 ms, viz nasadDrzeniSmazani(). Kliknutí,
          // které po puštění prstu přijde tak jako tak, tady musí
          // propadnout, jinak by se zakázka smazala i po ťuknutí,
          // tedy přesně po tom gestu, které mělo držení nahradit.
          if (b.classList.contains('drzeni')) return;
          zavriSmazani(el);
          smazZakazku();
        }
        if (akce === 'smazZpet') zavriSmazani(el);
      });
    },

    kresli: function (el) {
      var z = zakazkaVDetailu();
      var chybi = p(el, 'chybi');
      // Obrazovka se rozpadla na dvě dráhy a čáru mezi hlavičkou a nimi,
      // takže se schovávají tři kusy místo jednoho. Kdyby se schovávalo
      // jen tělo, zůstala by nad prázdným stavem viset čára a v druhé
      // dráze prázdná pole smazané zakázky.
      ['telo', 'cara', 'bok', 'bokFaze', 'bokKdo'].forEach(function (klic) {
        var x = p(el, klic);
        if (x) x.hidden = !z;
      });
      if (chybi) chybi.hidden = !!z;
      if (!z) { pis(el, 'hlavicka', 'Job'); return; }

      /* NADPIS PO SLOVECH (motion.dev/docs/split-text, Motion 12.23;
         P.slova v pohyb.js). Titulek detailu je jediné místo obrazovky,
         kde má text vlastní pohyb, a NENÍ to .title: uvnitř .title
         stojí input (data-pole="nazev") a P.slova skládá text ze span
         uzlů, takže by pole rozebrala na kusy a přepsala hodnotu, do
         které se dá psát. Nadpisem obrazovky je v tomhle tvaru řádek
         hlavičky nad rytou čárou, tedy číslo zakázky a jméno klienta.
         P.slova sama pozná, že se text nezměnil (data-slova), takže se
         smí volat při každém kresli(); víceřádkový titulek přeskočí. */
      pis(el, 'hlavicka', 'Job ' + z.cislo + ', ' + D.jmenoKlienta(z.klient));
      if (typeof P.slova === 'function') P.slova(p(el, 'hlavicka'));
      vloz(el, 'nazev', z.nazev);
      // Kolikátá fáze to je, ukazuje pásek vedle. Popisek nese jméno.
      pis(el, 'faze', velke(D.FAZE[z.faze]));
      kresliPasek(p(el, 'pasek'), z.faze);

      pis(el, 'zaplacenoLbl', 'Paid ' + cislo(zaplacenoZa(z.id)));
      vloz(el, 'cena', z.cena ? cislo(z.cena) : '');
      pis(el, 'terminLbl', z.termin ? 'Due ' + D.zbyva(z.termin) : 'No deadline');
      vloz(el, 'termin', z.termin || '');
      // Odhad je holé číslo bez jednotky. Vedle něj stával řádek
      // Hodiny, 40,0 z a pod ním kolik zakázka vydělá za hodinu; obojí
      // stálo výhradně na zapsaných hodinách a odešlo s nimi. Pole Cena zůstává živé
      // a je to jediná cesta, jak částku po migraci ručně opravit.
      vloz(el, 'odhad', z.odhad ? String(z.odhad) : '');

      var c = seznamZakazky(z);
      pis(el, 'seznam', c
        ? 'Checklist ' + c.polozky.filter(function (x) { return x.done; }).length +
          ' of ' + c.polozky.length
        : 'No checklist');

      vloz(el, 'krok', z.dalsiKrok || '');

      slozeni(p(el, 'jbTempo'), bokTempa(z));
      slozeni(p(el, 'jbHistorie'), bokHistorie(z));
      slozeni(p(el, 'jbKlient'), bokKlienta(z));
      kresliKdo(el, z);
      slozeni(p(el, 'workSouhrn'), kodWorkSouhrnu(z));
      slozeni(p(el, 'workBlokery'), kodWorkBlokeru(z));

      // Potvrzení smazání se při každém vstupu zavře. Otevřený dialog
      // je rozdělaný úkon, ne stav zakázky. Vrcholu stohu vrstev se řekne
      // o zavření tady, aby o dialogu nezapomněl dřív, než ho znovu potká
      // další Escape.
      var potvrzeni = el.querySelector('[data-p="potvrzeni"]');
      if (potvrzeni) {
        var vPot = vrstvaPotvrzeni(potvrzeni);
        if (vPot) vPot.zavri('kresli');
        potvrzeni.hidden = true;
      }
    }
  };

  // ============================================================
  // NOVÁ ZAKÁZKA
  // Formulář, který zakázku opravdu založí. Klient se najde podle jména,
  // nebo se založí nový, aby se kvůli první zakázce nemuselo nikam chodit.
  // ============================================================

  // App development přibyl 23. srpna (David: "do služeb co fakturujeme
  // přidej app development"). Klíč 'App', slovo drží TYP_EN v 40-obchod.js
  // a ceníková položka c7 (Tvorba aplikací, 96 000 od).
  var TYPY = ['Web', 'App', 'Automatizace', 'Agent', 'LeadGen', 'Reklamy',
    'Audit', 'Školení'];

  /** Věta ke každému typu práce, tedy katalog toho, co umíme, slovy.
      SLOVNÍK JE ČÍSELNÍK JAKO TYPY, tak stojí vedle nich a ne ve
      fragmentu: fragment 06 nese jedinou větu, tu k výchozímu typu, a sám
      se nepřepisuje, takže dokud věty bydlely jen tam, ukazoval formulář
      po přepnutí typu pořád větu k Automatizaci.
      Tytéž věty vypisuje katalog na Jobs (screens/04-zakazky.html); tam
      jsou napsané ve značkách, protože je to obsah obrazovky, kdežto
      tady je to hodnota k jednomu klíči.
      Anglicky, protože displej appky je anglický. */
  var TYP_VETA = {
    'Web': 'A site or a landing page, from the first sketch to going live.',
    'App': 'A phone or desktop app, priced only once its scope is known.',
    'Automatizace': 'Tools someone already uses, tied together so a routine job runs itself.',
    'Agent': 'An assistant that answers and sorts on its own, inside limits agreed upfront.',
    'LeadGen': 'Finding companies that fit the client and writing the first message to them.',
    'Reklamy': 'Campaigns run month to month, with a report on what they brought in.',
    'Audit': 'A read of what the client runs today, ending in a written recommendation.',
    'Školení': 'A day with the people who will use it, so it keeps running without me.'
  };

  /** Typ práce je KLÍČ, ne text. Ukládá se do zakázky a čte ho ceník
      (nastaveni.cenik) i odhad služby v data.js, takže se nepřekládá,
      jen se překládá jeho popisek. Slovník drží 40-obchod.js; bere se
      až za běhu, protože moduly se skládají v pořadí souborů a ten leží
      za tímhle. Když by tam nebyl, propadne klíč beze změny a obrazovka
      pořád funguje. */
  function typSlovem(klic) {
    var sl = window.Etalon.slovnik;
    return sl && sl.typ ? sl.typ(klic) : klic;
  }

  /** Vybraný klíč leží v atributu, popisek v textu. Do dneška se klíč
      četl z textu tlačítka a to šlo jen do chvíle, než se popisek
      přeložil. */
  function nastavTyp(el, klic) {
    var x = p(el, 'typ');
    if (!x) return;
    x.dataset.typ = klic;
    var slovo = typSlovem(klic);
    if (x.textContent !== slovo) x.textContent = slovo;
    // Nápověda pod voličem patří k vybranému typu, ne k tomu, co zbylo
    // ve značkách po galerii. Bez tohohle řádku ukazoval formulář větu
    // k výchozímu typu i po přepnutí; je to jediná věc, kterou fragment
    // 06 nechává na modulu, a stojí to v jeho hlavičce.
    pis(el, 'typHint', TYP_VETA[klic] || '');
  }

  function typZPole(el) {
    var x = p(el, 'typ');
    if (!x) return TYPY[0];
    return (x.dataset.typ || x.textContent || '').trim() || TYPY[0];
  }

  function textHintKlienta(jmeno) {
    var v = String(jmeno || '').trim().toLowerCase();
    var pocet = D.db.klienti.length;
    var zna = D.db.klienti.some(function (k) { return k.jmeno.toLowerCase() === v; });
    if (!v) return pocet
      ? 'Pick a known one, ' + D.kusy(pocet, 'client')
      : 'No clients yet, a new one is created';
    return zna ? 'Known client' : 'New client, will be created';
  }

  function hintKlienta(el) {
    var pole = el.querySelector('[data-pole="klient"]');
    pis(el, 'klientHint', textHintKlienta(pole ? pole.value : ''));
  }

  function najdiKlienta(jmeno) {
    var q = jmeno.trim().toLowerCase();
    var k = D.db.klienti.filter(function (x) { return x.jmeno.toLowerCase() === q; })[0];
    if (k) return k.id;
    // Karta vzniká jedinou cestou, D.novyKlient() (vlna 18, C3). Do té
    // doby tu vznikal třetí tvar karty: id 'k' + Date.now() bez náhodné
    // části a záznam bez stavu, webu a štítků. grep klienti.push nad
    // sestavením dával 4 místa, po přepojení 2, obě v data.js.
    return D.novyKlient({ jmeno: jmeno.trim() });
  }

  /** Komu se nová zakázka přiřadí. Volič WHO na Nové zakázce nemá kam
      zapisovat, protože zakázka ještě není, tak se rozhodnutí drží tady
      a použije se až při Create.

      null NENÍ totéž co prázdný řetězec: prázdno je platná volba (chip
      Anyone), null znamená, že člověk zatím nevybral nic a platí výchozí
      D.ja(). Kdyby se výchozí stav držel prázdnem, ťuk na Anyone by se
      nedal odlišit od nedotčeného formuláře a zakázka by spadla zpátky
      na mě. */
  var novaKdo = null;
  /* Typ, na který se ťuklo v katalogu na Jobs, než se odešlo na Novou
     zakázku. Modulová proměnná vedle novaKdo a ze stejného důvodu: je to
     stav jednoho přechodu mezi obrazovkami, ne vlastnost zakázky.
     Bez ní otevře ťuk na řádek katalogu formulář s výchozím typem, ne
     s tím, na který se ťuklo, a data-typ v katalogu by nikdo nečetl. */
  var novyTyp = null;

  /** Zámek proti dvojkliku, viz zalozZakazku. Stojí do přestavby
      formuláře, ne do návratu na obrazovku: příchod na Novou zakázku
      bez sestavení by zámek ponechal zavřený. */
  var zaloziSe = false;
  var novaEl = null;

  function novaHodnoty(el) {
    function hodnota(nazev) {
      var pole = el ? el.querySelector('[data-pole="' + nazev + '"]') : null;
      return pole ? String(pole.value || '') : '';
    }
    return {
      client: hodnota('klient'),
      name: hodnota('nazev'),
      type: el ? typZPole(el) : 'Automatizace',
      price: hodnota('cena'),
      estimate: hodnota('odhad'),
      deadline: hodnota('termin'),
      nextStep: hodnota('krok'),
      ownerId: novaKdo === null ? D.ja() : novaKdo
    };
  }

  function validujNovouZakazku(values) {
    if (!String(values.client || '').trim()) {
      return { field: 'client', message: 'A client is required' };
    }
    if (!String(values.name || '').trim()) {
      return { field: 'name', message: 'Say what it is' };
    }
    return null;
  }

  function zalozZakazku(el, values) {
    var data = values || novaHodnoty(el);
    var chyba = validujNovouZakazku(data);
    if (chyba) {
      if (values) {
        Z.cvak('chyba');
        if (A()) A().rekni(chyba.message);
      } else {
        var pole = el && el.querySelector('[data-pole="' +
          (chyba.field === 'client' ? 'klient' : 'nazev') + '"]');
        if (pole) odmitni(pole, chyba.message);
        else if (A()) A().rekni(chyba.message);
      }
      return { error: chyba.field, message: chyba.message };
    }

    // ZÁMEK PROTI DVOJKLIKU. data.js nemá vlastní zámek a dva ťuky
    // za sebou by založily dvě zakázky se stejným názvem, klientem i
    // cenou; druhá by byla cizí práce, kterou nikdo nezadával.
    if (zaloziSe) return { duplicita: true };
    zaloziSe = true;

    var id = D.novaZakazka({
      klient: najdiKlienta(String(data.client).trim()),
      nazev: String(data.name).trim(),
      typ: data.type || TYPY[0],
      cena: zPole(data.price),
      odhad: zPole(data.estimate),
      termin: data.deadline || '',
      dalsiKrok: String(data.nextStep || '').trim()
    });

    var vlastnikVybran = values
      ? Object.prototype.hasOwnProperty.call(values, 'ownerId') && values.ownerId != null
      : novaKdo !== null;
    var vlastnik = values
      ? (vlastnikVybran ? data.ownerId : D.ja())
      : (novaKdo === null ? D.ja() : novaKdo);
    if (vlastnikVybran && vlastnik !== D.ja()) {
      D.zmen(function (d) {
        var x = d.zakazky.filter(function (y) { return y.id === id; })[0];
        if (x) x.kdo = vlastnik;
      });
    }

    if (el) {
      el.querySelectorAll('[data-pole]').forEach(function (x) { x.value = ''; });
      var hlaskaPredlohy = p(el, 'predloha');
      if (hlaskaPredlohy) hlaskaPredlohy.hidden = true;
      nastavTyp(el, 'Automatizace');
      kresliVolicKdo(el, D.ja());
      novaKrok = 0;
      kresliKroky(el);
    }
    predloha = null;
    predlohaZ = null;
    novaKdo = null;
    novyTyp = null;
    // Jeden nebo dva zápisy přes D.zmen() synchronně překreslí formulář;
    // O.nova.kresli() tím zámek znovu otevře. Zavřeme ho po posledním.
    zaloziSe = true;
    Z.cvak('cedule');
    A().rekni('Job ' + D.zakazka(id).cislo + ' created');
    A().jdi('zakazka', id);
    return { id: id };
  }

  /** Ceník ze Settings. Není to nabídka appky, je to moje vlastní spodní
      hranice: nula znamená nevyplněno, ne zadarmo, a tak se to i píše.
      Vymyslet za člověka cenu by šlo rovnou do nabídky klientovi, a to je
      nejdražší chyba, kterou tahle appka umí (data.js, cenikOd). */
  function modelCeniku() {
    var cenik = (D.db.nastaveni && D.db.nastaveni.cenik) || {};
    return TYPY.filter(function (t) { return !!cenik[t]; }).map(function (t) {
      return { key: t, label: typSlovem(t), amount: cenik[t] };
    });
  }

  function bokCeniku() {
    var ceny = modelCeniku();
    // Nevyplněný řádek se nevypisuje. Pět řádek se slovem "not set" je
    // výplň, ne ceník, a prázdno je stav.
    return ceny.length
      ? ceny.map(function (c) { return radek(esc(c.label), hodnota(cislo(c.amount), true)); }).join('')
      : radek(hodnota('Set your prices in Settings', false), '');
  }

  function modelPoslednich() {
    return D.db.zakazky.filter(function (z) { return z.cena > 0; })
      .slice().sort(function (a, b) { return b.cislo.localeCompare(a.cislo); })
      .slice(0, BOK_STROP).map(function (z) {
        return { id: z.id, number: z.cislo, name: zkrat(z.nazev), amount: z.cena };
      });
  }

  function bokPoslednich() {
    var vse = modelPoslednich();
    if (!vse.length) return radek(hodnota('No prices yet', false), '');
    return vse.map(function (z) {
      return radek(esc(z.number + ' ' + z.name), hodnota(cislo(z.amount), true));
    }).join('');
  }

  function modelPonku() {
    var zive = D.zive();
    var termin = zive.filter(function (z) { return !!z.termin; })
      .sort(function (a, b) { return a.termin < b.termin ? -1 : 1; })[0];
    return {
      count: zive.length,
      agreed: zive.reduce(function (a, z) { return a + (z.cena || 0); }, 0),
      nextDeadline: termin ? D.zbyva(termin.termin) : 'none'
    };
  }

  function bokPonku() {
    var model = modelPonku();
    return radek('Live jobs', hodnota(String(model.count), true)) +
      radek('Agreed', hodnota(cislo(model.agreed), true)) +
      radek('Next deadline', hodnota(model.nextDeadline, false));
  }

  /** Rozbalení předlohy do formuláře a hláška nad ním.

      Hláška se neuklízí posluchačem, uklízí se stavem: patří k
      vyplněnému formuláři, takže jakmile jsou klient i název prázdné,
      není co hlásit. Prázdný formulář totiž není opis ničeho, ať se na
      něj přišlo odkudkoli, a tahle jedna podmínka nahradí posluchače na
      všech cestách, kterými se sem dá vejít (tlačítko New job, řádek
      katalogu, paleta povelů, adresa v odkazu). */
  function nasadPredlohu(el) {
    if (predloha) {
      var pr = predloha;
      predloha = null;
      predlohaZ = pr.popis;
      vloz(el, 'klient', pr.klient);
      vloz(el, 'nazev', pr.nazev);
      vloz(el, 'cena', pr.cena ? cislo(pr.cena) : '');
      vloz(el, 'odhad', pr.odhad ? String(pr.odhad) : '');
      // Termín se schválně nepřenáší, viz oddíl OPAKOVANÁ ZAKÁZKA.
      // Vypisuje se prázdno, ne že se pole vynechá: po minulém
      // rozdělaném formuláři by v něm zůstalo cizí datum.
      vloz(el, 'termin', '');
      // Typ se předává týmž kanálem jako z katalogu na Jobs, tedy přes
      // novyTyp, aby ho spotřeboval jediný řádek v kresli() a nevznikly
      // dvě cesty k témuž voliči.
      if (pr.typ) novyTyp = pr.typ;
      novaKdo = pr.kdo;
    }

    var klient = el.querySelector('[data-pole="klient"]');
    var nazev = el.querySelector('[data-pole="nazev"]');
    if (predlohaZ &&
        !(klient && klient.value.trim()) &&
        !(nazev && nazev.value.trim())) {
      predlohaZ = null;
    }
    var host = p(el, 'predloha');
    if (host) host.hidden = !predlohaZ;
    if (predlohaZ) pis(el, 'predlohaZdroj', predlohaZ);
  }

  /* VOLIČ WHO V PATĚ PSACÍHO POLE (Kokonut UI ai-prompt.tsx 1.0.0,
     varianta .s-volicem; rodina q-psaci-pole v preview/kokonut.css).

     Do 2. září tu stály čtyři chipy .q-chip.mala.klik v řádce a sám
     fragment u nich přiznával vědomou vadu: cíl dotyku 24 bodů proti
     laťce 44 (03-design.md, Přístupnost bod 9). Volič v patě má 44
     z min-height patičky a stojí u pole, do kterého se píše první
     krok, tedy u téže věty, ke které se ptáme "a kdo".

     Jméno se ukazuje, klíč se ukládá: kokonut.js zapisuje do data-kdo
     na kořen to, co stojí v data-kdo položky nabídky, tedy id člověka
     z D.lide(), prázdno = nikdo. Do popisku se překládá přes
     D.jmenoCloveka, aby se nezobrazovalo id. Nabídku kreslí
     kokonut.naplnKdo() ze stejného seznamu, tady kvůli .q-nabidka-polozka.

     Prázdný klíč je Anyone, ne chybějící volba: null by znamenalo, že
     se volič nekreslí. */
  function kresliVolicKdo(el, kdo) {
    var pole = p(el, 'nzPoznamka');
    if (!pole) return;
    kdo = kdo || '';
    if (pole.getAttribute('data-kdo') !== kdo) pole.setAttribute('data-kdo', kdo);
    var slot = pole.querySelector('.q-psaci-pole-volic .jmeno');
    var jmeno = kdo ? D.jmenoCloveka(kdo) : 'Anyone';
    if (slot && slot.textContent !== jmeno) slot.textContent = jmeno;
    var nabidka = p(el, 'nzKdo');
    if (!nabidka) return;
    K().naplnKdo(nabidka);
    [].forEach.call(nabidka.querySelectorAll('[data-kdo]'), function (b) {
      var je = (b.dataset.kdo || '') === kdo;
      b.setAttribute('aria-checked', je ? 'true' : 'false');
    });
  }

  /* KROKOVNÍK NOVÉ ZAKÁZKY SE POSOUVÁ SÁM, 2. září, opravář dráhy
     obchod (motion.dev/docs/animate, oddíl Timeline sequences,
     Motion 12.23; P.sled v pohyb.js, rodina .q-kroky z knihovna.css).

     PROČ. Krokovník .q-kroky na 06-nova-zakazka.html byla STATICKÁ mapa
     formuláře: tři kroky, první měl třídu ted a O.nova do něj nikdy
     nesahala. Změřeno grepem přes celý modul před zásahem: 0 zápisů do
     .q-krok a 0 do .q-krok-spojka, takže ukazatel stál na kroku 1 i ve
     chvíli, kdy byl formulář vyplněný celý a zbývalo jen ťuknout na
     Create. Po zásahu se krok počítá z polí a mění se s každým znakem.

     KDE JE HRANICE. Krok 1 je "co to je": dokud chybí klient nebo název,
     není o čem mluvit. Krok 2 je "za kolik": cena je jediné pole, které
     rozhoduje o penězích, odhad a termín jsou volitelné. Krok 3 je
     "založit", tedy stav, ve kterém tlačítko opravdu něco udělá. Je to
     táž trojice, kterou fragment popisuje slovy, jen dopočítaná.

     ČAS. Znak dokončeného kroku doskočí 280 ms, spojka se dokreslí
     zároveň (at '<') scaleX z 0 na 1 od levého konce a nový krok přijede
     100 ms před koncem doskoku (at '-100'), tedy 280 + 125 = 405 ms,
     pod stropem 0,45 s z doktríny. Animuje se jen transform a opacity
     (vkus P2). Zpátky se nic nepřehrává: smazané pole je oprava, ne
     postup, a razítko na opravě by ji oslavovalo (týž důvod jako
     u sledFaze výš).

     Za stráží: bez P.sled nebo pod prefers-reduced-motion se třídy jen
     přehodí, tedy beze změny významu. */
  var KROK_DOSKOK = 280;

  function krokFormulare(el, values) {
    var data = values || novaHodnoty(el);
    if (!String(data.client || '').trim() || !String(data.name || '').trim()) return 1;
    if (!String(data.price || '').trim()) return 2;
    return 3;
  }

  function sledKroku(host, odkud, kam) {
    if (typeof P.sled !== 'function' || P.bezPohybu()) return;
    var kroky = [].filter.call(host.children, function (c) {
      return c.classList && c.classList.contains('q-krok');
    });
    var spojky = [].filter.call(host.children, function (c) {
      return c.classList && c.classList.contains('q-krok-spojka');
    });
    var hotovy = kroky[odkud - 1];
    var novy = kroky[kam - 1];
    var spojka = spojky[odkud - 1];
    var osa = [];
    if (hotovy && hotovy.querySelector('.q-krok-znak')) {
      osa.push([hotovy.querySelector('.q-krok-znak'),
        [{ transform: 'scale(1)' }, { transform: 'scale(1.22)', offset: 0.45 },
         { transform: 'scale(1)' }],
        { doba: KROK_DOSKOK }]);
    }
    if (spojka) {
      osa.push([spojka,
        [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
        { at: '<', doba: 250 }]);
    }
    if (novy) {
      osa.push([novy,
        [{ opacity: 0.35, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
        { at: '-100', doba: 225 }]);
    }
    if (osa.length) P.sled(osa);
  }

  var novaKrok = 0;

  function kresliKroky(el) {
    var host = p(el, 'nzKroky');
    if (!host) return;
    var kam = krokFormulare(el);
    var kroky = [].filter.call(host.children, function (c) {
      return c.classList && c.classList.contains('q-krok');
    });
    if (!kroky.length) return;
    kroky.forEach(function (k, i) {
      k.classList.toggle('hotovo', (i + 1) < kam);
      k.classList.toggle('ted', (i + 1) === kam);
    });
    var odkud = novaKrok;
    novaKrok = kam;
    // Spojka se kreslí od levého konce, protože postup jde zleva doprava;
    // bez transform-origin by rostla ze středu a vypadalo by to jako
    // rozevření, ne jako cesta.
    var spojky = host.querySelectorAll('.q-krok-spojka');
    for (var i = 0; i < spojky.length; i++) spojky[i].style.transformOrigin = 'left center';
    if (odkud && kam > odkud) sledKroku(host, odkud, kam);
  }

  O.nova = {
    ctiModel: function () {
      var values = novaHodnoty(novaEl);
      return {
        values: values,
        types: TYPY.map(function (key) {
          return { key: key, label: typSlovem(key), description: TYP_VETA[key] };
        }),
        clients: D.db.klienti.map(function (client) {
          return { id: client.id, name: client.jmeno, city: client.mesto || '' };
        }),
        owners: D.lide().map(function (person) {
          return { id: person.id, name: D.jmenoCloveka(person.id) };
        }),
        clientHint: textHintKlienta(values.client),
        copiedFrom: predlohaZ || '',
        priceList: modelCeniku(),
        recentJobs: modelPoslednich(),
        bench: modelPonku(),
        estimate: { min: 0, max: 999, step: 5 },
        step: krokFormulare(novaEl, values),
        work: modelNovaWork(values.deadline, values.ownerId)
      };
    },

    ctiFormular: function (values) {
      var data = values || novaHodnoty(novaEl);
      return {
        clientHint: textHintKlienta(data.client),
        step: krokFormulare(novaEl, data),
        estimateValue: zPole(data.estimate),
        work: modelNovaWork(data.deadline, data.ownerId)
      };
    },

    synchronizuj: function (values) {
      if (!novaEl || !values) return;
      var pole = {
        client: 'klient',
        name: 'nazev',
        price: 'cena',
        estimate: 'odhad',
        deadline: 'termin',
        nextStep: 'krok'
      };
      Object.keys(pole).forEach(function (key) {
        var field = novaEl.querySelector('[data-pole="' + pole[key] + '"]');
        var value = values[key] == null ? '' : String(values[key]);
        if (field && field.value !== value) field.value = value;
      });
      var type = values.type || 'Automatizace';
      var typeField = p(novaEl, 'typ');
      if (typeField && typeField.dataset.typ !== type) nastavTyp(novaEl, type);
      if (Object.prototype.hasOwnProperty.call(values, 'ownerId')) {
        var owner = values.ownerId == null ? D.ja() : String(values.ownerId);
        var selected = owner === D.ja() ? null : owner;
        if (novaKdo !== selected) {
          novaKdo = selected;
          kresliVolicKdo(novaEl, owner);
        }
      }
    },

    posunOdhad: function (hodnota, smer) {
      return Math.max(0, Math.min(999, zPole(hodnota) + (smer < 0 ? -5 : 5)));
    },

    vytvor: function (values) {
      return zalozZakazku(novaEl, values);
    },
    sestav: function (el) {
      novaEl = el;
      // Vyplněný formulář ve fragmentu je návrhová pravda pro galerii.
      // V appce se otevírá prázdný, jinak by jedno ťuknutí založilo
      // zakázku pro cizího klienta.
      el.querySelectorAll('[data-pole]').forEach(function (x) { x.value = ''; });
      // Volič WHO patří ke stejnému úklidu. Fragment žádný chip označený
      // nemá, stejně jako na Detailu; označí ho až kresli() podle novaKdo,
      // a ten musí po sestavení stát na výchozí hodnotě.
      novaKdo = null;

      // Krok formuláře se přepočítá na KAŽDÝ znak, ne jen na poli klienta:
      // hranice mezi kroky leží na klientovi, názvu a ceně, tedy na třech
      // polích. Přepočet je tři čtení hodnoty a tři přepnutí třídy, takže
      // se vejde do psaní bez odkladu.
      el.addEventListener('input', function (e) {
        if (e.target.closest('[data-pole="klient"]')) hintKlienta(el);
        if (e.target.closest('[data-pole]')) kresliKroky(el);
      });

      // Prázdný formulář stojí na kroku jedna a nemá co přehrávat, takže
      // se počitadlo vynuluje: první sled patří prvnímu opravdovému
      // postupu, ne příchodu na obrazovku.
      novaKrok = 0;

      el.addEventListener('click', function (e) {
        // WHO. Týž ťuk jako na Detailu zakázky, jen bez zápisu: tam se
        // mění hotová zakázka, tady se teprve zakládá, takže volba čeká
        // v novaKdo do Create. Chip stojí před výčtem akcí, protože
        // vlastní data-akce nemá; nese jen data-kdo, přesně jako na
        // Detailu.
        var kdo = e.target.closest('.q-nabidka-polozka[data-kdo]');
        if (kdo && kdo.dataset.kdo !== undefined) {
          novaKdo = kdo.dataset.kdo;
          kresliVolicKdo(el, novaKdo);
          // A JEŠTĚ JEDNOU O SNÍMEK POZDĚJI. Volič psacího pole si po
          // ťuknutí do nabídky přepisuje popisek sám (kokonut.js,
          // psaciPole: slot.textContent = data-kdo položky), a jeho
          // posluchač se navěšuje AŽ ZA sestavením obrazovky, takže
          // běží po tomhle. Bez odloženého zápisu by ve voliči zůstalo
          // holé id ("oliver") místo jména ("Oliver"). Klíč v data-kdo
          // přepisuje na tutéž hodnotu, takže se nic nerozejde.
          setTimeout(function () { kresliVolicKdo(el, novaKdo); }, 0);
          Z.cvak('tik');
          return;
        }
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'zaloz') { zalozZakazku(el); return; }
        if (akce === 'typ') {
          // Vybírá se KLÍČ, ukazuje se slovo. Klíč jde do zakázky a odtud
          // do ceníku (nastaveni.cenik) i do odhadu služby v data.js,
          // takže uložit místo něj anglický popisek by rozbilo obojí.
          // Podřádek nese větu z katalogu: teprve tím je katalog vidět
          // i v samotném vybírání, ne až po volbě v nápovědě pod polem.
          A().vyber('Kind of work', TYPY.map(function (t) {
            return { nadpis: typSlovem(t), pod: TYP_VETA[t], klic: t };
          }), function (v) { nastavTyp(el, v.klic); Z.cvak('kov'); });
          return;
        }
        if (akce === 'klient') {
          if (!D.db.klienti.length) { A().rekni('No clients yet'); return; }
          A().vyber('Client', D.db.klienti.map(function (k) {
            return { nadpis: k.jmeno, pod: k.mesto || '', jmeno: k.jmeno };
          }), function (v) {
            el.querySelector('[data-pole="klient"]').value = v.jmeno;
            hintKlienta(el);
            // Volič píše do pole programově, a to událost input nevystřelí,
            // takže by krokovník po výběru klienta ze seznamu zůstal stát.
            kresliKroky(el);
          });
        }
      });
    },

    kresli: function (el) {
      novaEl = el;
      // Předloha se rozbaluje jako první, tedy dřív než hintKlienta:
      // nápověda pod polem klienta má odpovídat tomu, co v poli po
      // rozbalení opravdu stojí, ne tomu, co v něm bylo předtím.
      nasadPredlohu(el);
      // Zámek proti dvojkliku patří k návštěvě formuláře, ne k jeho
      // sestavení: sestavení běží jednou za život obrazovky
      // (app.js, sestavene), takže zámek zavřený v sestavení by už se
      // nikdy neotevřel. Kreslení běží při každém vstupu na obrazovku,
      // a to je přesně ten okamžik, kdy začíná nový pokus.
      zaloziSe = false;
      hintKlienta(el);
      // Popisek typu se skládá z klíče, ne z toho, co ve značkách zbylo
      // po galerii: v appce se pole vyprazdňují a bez tohohle by na
      // tlačítku po startu nestálo nic.
      // Typ z katalogu vyhrává nad tím, co stojí ve značkách: kdo ťukl
      // na řádek "LeadGen", chce zakládat LeadGen. Spotřebuje se jednou,
      // aby další příchod na formulář začínal načisto.
      nastavTyp(el, novyTyp || typZPole(el));
      novyTyp = null;
      // Volič WHO. Nedotčený formulář ukazuje D.ja(), tedy přesně tu
      // hodnotu, kterou zakázce dá D.novaZakazka(), když se do ní nesáhne
      // (data.js, "Zakázku vede ten, kdo ji zakládá"). Výchozí hodnota
      // obou voličů je tím táž, jak žádá docs/28-main-dodelani.md, 3.2.
      kresliVolicKdo(el, novaKdo === null ? D.ja() : novaKdo);
      kresliKroky(el);
      slozeni(p(el, 'nzCenik'), bokCeniku());
      slozeni(p(el, 'nzPosledni'), bokPoslednich());
      slozeni(p(el, 'nzPonk'), bokPonku());
      slozeni(p(el, 'novaWork'), kodNovaWork(el));
    }
  };

  /* Nova zakazka je rezim vytvoreni tehoz workspace: vlastnik z volice,
     stav vzdy Planned, priorita z prave psaneho terminu. Zadna nova data,
     jen jina rec o tom, co ve formulari stoji. */
  function modelNovaWork(termin, kdo) {
    if (kdo === undefined) kdo = novaKdo === null ? D.ja() : novaKdo;
    var priorita = 'Normal';
    if (termin) {
      if (termin < D.den(D.dnes())) priorita = 'High';
      else {
        var dnu = Math.round((D.zDne(termin) - D.dnes()) / D.DEN);
        if (dnu <= 7) priorita = 'Soon';
      }
    }
    return {
      ownerId: kdo,
      owner: D.jmenoCloveka(kdo) || 'Anyone',
      status: 'Planned',
      priority: priorita
    };
  }

  function kodNovaWork(el) {
    var pole = el ? el.querySelector('[data-pole="termin"]') : null;
    var work = modelNovaWork(pole ? String(pole.value || '') : '');
    return '<span class="nova-work-metric"><span>Owner</span><strong>' + esc(work.owner) +
      '</strong></span><span class="nova-work-metric"><span>Status</span><strong>' + work.status +
      '</strong></span><span class="nova-work-metric"><span>Priority</span><strong>' +
      esc(work.priority) + '</strong></span>';
  }

  // ============================================================
  // OPAKOVÁNÍ Z PALETY POVELŮ
  //
  // Tlačítko Repeat je na detailu zakázky, tedy dvě ťuknutí od ponku.
  // Opakovaná práce se ale zadává v tom stavu, kdy člověk ví, co chce,
  // a hledá jen tu minulou zakázku, takže patří i pod Cmd K.
  //
  // ZDROJ SI PŘIDÁVÁ TENHLE MODUL, NE PALETA. Předloha je stav tohohle
  // souboru (viz oddíl OPAKOVANÁ ZAKÁZKA) a paleta se stojí PŘED moduly
  // v sestavení, takže by o ní nemohla vědět, aniž by si sáhla dovnitř.
  // Přesně na tenhle případ má povel.js rozhraní pridejZdroj
  // (preview/povel.js, oddíl ZDROJE).
  //
  // NABÍZÍ SE JEN TO, Z ČEHO SE DÁ OPSAT. Zakázka bez klienta (zbyla po
  // smazané kartě) by vyrobila formulář s prázdným povinným polem,
  // a povel, po kterém se stejně musí doplňovat to hlavní, není zkratka.
  // ============================================================

  if (window.Etalon.povel && window.Etalon.povel.pridejZdroj) {
    window.Etalon.povel.pridejZdroj(function () {
      if (!D || !D.db || !D.db.zakazky) return [];
      var out = [];
      D.db.zakazky.forEach(function (z) {
        var jmeno = z.klient ? D.jmenoKlienta(z.klient) : '';
        if (!jmeno) return;
        out.push({
          klic: 'do:opakuj:' + z.id,
          skupina: 'Do',
          nazev: 'Repeat ' + z.cislo + ' ' + jmeno,
          pod: z.nazev + (z.cena ? ', ' + cislo(z.cena) : ''),
          alias: [z.nazev, 'copy', 'again', jmeno],
          spust: function () {
            predloha = predlohaZe(z);
            A().jdi('nova');
          }
        });
      });
      return out;
    });
  }
})();
