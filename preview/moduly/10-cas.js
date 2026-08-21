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

  /** Číslo se směrem. Nepřepisuje se celé, přestaví se jen ta část zápisu,
      která se opravdu změnila, a dosedne podle toho, jestli hodnota roste
      nebo klesá. Číslo, které zůstalo, se nehne, a to je tady důležitější
      než pohyb sám: kresli() běží při každé změně dat. */
  function pisCislo(el, klic, text) {
    var x = p(el, klic);
    if (x) P.zmena(x, text);
    return x;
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
  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function velke(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }

  /** Počet česky. Jeden zápis, dva zápisy, pět zápisů. */
  function kusy(n, jeden, dva, pet) {
    if (n === 1) return n + ' ' + jeden;
    if (n >= 2 && n <= 4) return n + ' ' + dva;
    return n + ' ' + pet;
  }

  function cislo(n) { return D.cislo(n || 0); }

  /** Prázdný stav se značkou vlastního modulu. Třetí parametr kam je
      nepovinný: značka se bere doslova z D.MODULY, jen se zvětší,
      takže je to týž aparát jako v nabídce a liště. */
  function prazdno(nadpis, veta, kam) {
    var m = D.MODULY.filter(function (x) { return x.kam === kam; })[0] || {};
    return '<div class="prazdno">' +
      (m.ico ? '<svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true">' +
        m.ico + '</svg>' : '') +
      '<b>' + esc(nadpis) + '</b>' + esc(veta) + '</div>';
  }

  function radek(k, v, atr) {
    return '<div class="row"' + (atr || '') + '><span class="k">' + k +
      '</span><span class="v">' + v + '</span></div>';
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
    if (x.value !== hodnota) x.value = hodnota;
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
    return '<div class="' + tridy + '" data-go="zakazka" data-id="' + esc(z.id) + '">' +
      '<div><div class="txt">' + esc(z.cislo + ' ' + D.jmenoKlienta(z.klient)) + '</div>' +
      '<div class="sub">' + esc(pod) + '</div></div>' +
      // Cena se píše jen u toho, co na stole opravdu leží. Péče je
      // doplacená a poptávka ještě není zakázka, tam by číslo lhalo.
      (z.cena && z.faze < 6 ? '<span class="side txt tab">' + cislo(z.cena) + '</span>' : '') +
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
    '<button class="seg" type="button" data-akce="kdo" data-kdo="ja">Já</button>' +
    '<button class="seg" type="button" data-akce="kdo" data-kdo="vsichni">Všichni</button>';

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

  O.zakazky = {
    sestav: function (el) {
      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce="kdo"]');
        if (!b) return;
        D.nastavFiltr('zakazky', b.dataset.kdo);
        Z.cvak('kov');
        projev();
      });
    },

    kresli: function (el) {
      // Filtr se ptá celého ponku, ne toho vyfiltrovaného, viz komentář
      // u kresliFiltr výš.
      var vseZive = D.zive();
      var vsePece = D.vPeci();
      var zive = D.podleFiltru('zakazky', vseZive);
      var pece = D.podleFiltru('zakazky', vsePece);
      var soucet = zive.reduce(function (a, z) { return a + (z.cena || 0); }, 0);
      // Jednotka Kč stojí ve značkách jako .unit vedle hlavního čísla,
      // takže se do odometru píše jen číslo. Dřív se posílalo dohromady
      // a válce odometru se točily i na písmenech.
      pisTise(el, 'soucet', cislo(soucet));
      kresliFiltr(el, D.jsouCizi(vseZive.concat(vsePece)));

      // Prázdno mluví řečí téhle obrazovky. Nahoře stojí Na stole, tak se
      // i tady leží na stole. Ponk je zavržené jméno appky z 01-koncept.md,
      // ne slovo, kterému má rozumět někdo mimo dílnu.
      seznam(p(el, 'seznam'), zive.concat(pece).map(function (z) {
        return { klic: z.id, kod: polozkaZakazky(z) };
      }), prazdno('Na stole nic neleží',
        'Založ první zakázku. Bez ní se nedá nic vyfakturovat.',
        'zakazky'));

      var archiv = D.archiv();
      var zasuvka = p(el, 'zasuvka');
      if (zasuvka) zasuvka.hidden = archiv.length === 0;
      pis(el, 'zasuvkaPopis', 'Zásuvka, ' +
        kusy(archiv.length, 'doplacená', 'doplacené', 'doplacených'));
      // Táž hromada, dvě jména podle tvaru. Na telefonu je to zásuvka
      // a popisek mluví o ní, na desce je to obyčejný seznam pod lepivým
      // nadpisem a slovo zásuvka by tam lhalo: nic se netahá.
      pis(el, 'archivPopis', 'Doplacené, ' + archiv.length);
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
    A().rekni('Uloženo');
  }

  /** Fáze a její historie. Na panel patří stav, ne log, takže se historie
      vysune do plochy spolu s posunem. Obojí je o tomtéž pásku. */
  function plochaFazi() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var telo = A().plachta('Fáze zakázky ' + esc(z.cislo),
      '<div class="list tight" data-faze></div>' +
      '<div class="rule bleed mt4"></div>' +
      '<span class="lbl mt3">Jak dlouho kde ležela</span>' +
      '<div class="list tight" data-hist></div>');
    if (!telo) return;

    var volba = telo.querySelector('[data-faze]');
    volba.innerHTML = D.FAZE.map(function (f, i) {
      return radek(esc(velke(f)), i === z.faze ? 'teď' : '', ' data-i="' + i + '"');
    }).join('');

    var historie = telo.querySelector('[data-hist]');
    var hist = D.historieFazi(z);
    historie.innerHTML = hist.length
      ? hist.map(function (h) {
          return radek(esc(velke(h.faze)), esc(D.datum(h.kdy) + ', ' + D.dnu(h.dnu)));
        }).join('')
      : prazdno('Zatím nic', 'Historie se zapisuje při každém posunu fáze.',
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
      if (cil === z.faze) return;
      var nova = D.posunFazi(z.id, cil - z.faze);
      Z.cvak('kov');
      if (nova) A().rekni('Fáze ' + nova);
    });
  }

  /** Kontrolní seznam z Mozku. Odškrtává se, takže potřebuje místo,
      a to na kartě není. Na kartě zůstane počet, tedy stav. */
  function plochaSeznamu() {
    var z = zakazkaVDetailu();
    if (!z) return;
    var c = seznamZakazky(z);
    var telo = A().plachta(c ? esc(c.nazev) : 'Kontrolní seznam',
      '<div data-body></div>');
    if (!telo) return;
    var telo2 = telo.querySelector('[data-body]');

    function nakresli() {
      telo2.innerHTML = (c && c.polozky.length)
        ? c.polozky.map(function (x, i) {
            return '<div class="chk' + (x.done ? ' done' : '') + '" data-i="' + i + '">' +
              '<i class="box"></i><span>' + esc(x.text) + '</span></div>';
          }).join('')
        : prazdno('Žádný seznam', 'Pro tenhle typ práce zatím není co odškrtávat.',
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
      D.odskrtni(c.id, i);
      Z.cvak('guma');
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
      d.platby = (d.platby || []).filter(function (p) {
        if (!p || p.zakazka !== id) return true;
        if (p.zaplaceno) { p.zakazka = null; odvazanoPlateb++; return true; }
        smazanoPlateb++;
        return false;
      });

      // Nabídky, sliby a zápisy se jen odvazují. Nabídka je historie
      // obchodu, slib se dal člověku a zápis je surová myšlenka.
      ['nabidky', 'sliby', 'zapisy'].forEach(function (druh) {
        if (!Array.isArray(d[druh])) return;
        d[druh].forEach(function (x) { if (x && x.zakazka === id) x.zakazka = null; });
      });
    });
    Z.cvak('mechanika');
    // Co se stalo s penězi, se říká nahlas. Tiché smazání faktury je
    // přesně ta věc, kterou člověk objeví až za měsíc na Cash.
    var veta = 'Zakázka ' + popis + ' smazána';
    if (smazanoPlateb) {
      veta += ', s ní ' + smazanoPlateb + ' ' +
        (smazanoPlateb === 1 ? 'nezaplacená faktura' :
         smazanoPlateb < 5 ? 'nezaplacené faktury' : 'nezaplacených faktur');
    }
    if (odvazanoPlateb) {
      veta += ', zaplacené zůstávají v Cash';
    }
    A().rekni(veta);
    A().zpet();
  }

  // ============================================================
  // POTVRZENÍ NEVRATNÉ AKCE
  //
  // Sklopná krytka nad spínačem byla skeuomorfní předmět a doktrína ji
  // 20. srpna nahradila dialogem (docs/03-design.md, "Co se stalo se
  // starými předměty"), stejně jako na Nastavení a na Datech. Dialog
  // stojí ve fragmentu obrazovky mimo plochu, tady je jen jeho chování.
  // ============================================================

  function zavriSmazani(el) {
    var z = el.querySelector('[data-p="potvrzeni"]');
    if (!z || z.hidden) return;
    z.hidden = true;
  }

  function otevriSmazani(el) {
    var z = el.querySelector('[data-p="potvrzeni"]');
    if (!z) return false;
    z.hidden = false;
    Z.cvak('mechanika');
    // Zaostření patří do dialogu, jinak by klávesnice zůstala stát na
    // tlačítku pod závěsem, tedy na něčem, co už není vidět.
    var zpet = z.querySelector('[data-akce="smazZpet"]');
    if (zpet) { try { zpet.focus(); } catch (e) {} }
    return true;
  }

  O.zakazka = {
    sestav: function (el) {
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
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'faze') plochaFazi();
        if (akce === 'checklist') plochaSeznamu();
        // Podklad k faktuře pro tuhle zakázku. Obrazovka faktura si ho
        // složí sama z toho, co na zakázce je, tedy z ceny, záloh a už
        // vystavených faktur. Hodiny do toho nevstupují.
        if (akce === 'fakturovat') {
          var zf = zakazkaVDetailu();
          if (zf) A().jdi('faktura', zf.id);
        }
        if (akce === 'smaz') {
          // Dialog místo okamžitého smazání. Když ho obrazovka nemá,
          // maže se rovnou: tichý úkon, který se nedá potvrdit, je horší
          // než úkon bez potvrzení.
          if (otevriSmazani(el)) return;
          smazZakazku();
        }
        if (akce === 'smazOpravdu') {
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
      ['telo', 'cara', 'bok'].forEach(function (klic) {
        var x = p(el, klic);
        if (x) x.hidden = !z;
      });
      if (chybi) chybi.hidden = !!z;
      if (!z) { pis(el, 'hlavicka', 'Zakázka'); return; }

      pis(el, 'hlavicka', 'Zakázka ' + z.cislo + ', ' + D.jmenoKlienta(z.klient));
      vloz(el, 'nazev', z.nazev);
      // Kolikátá fáze to je, ukazuje pásek vedle. Popisek nese jméno.
      pis(el, 'faze', velke(D.FAZE[z.faze]));
      kresliPasek(p(el, 'pasek'), z.faze);

      pis(el, 'zaplacenoLbl', 'Zaplaceno ' + cislo(zaplacenoZa(z.id)));
      vloz(el, 'cena', z.cena ? cislo(z.cena) : '');
      pis(el, 'terminLbl', z.termin ? 'Termín, ' + D.zbyva(z.termin) : 'Termín, není');
      vloz(el, 'termin', z.termin || '');
      // Odhad je holé číslo bez jednotky. Vedle něj stával řádek
      // Hodiny, 40,0 z a pod ním kolik zakázka vydělá za hodinu; obojí
      // stálo výhradně na zapsaných hodinách a odešlo s nimi. Pole Cena zůstává živé
      // a je to jediná cesta, jak částku po migraci ručně opravit.
      vloz(el, 'odhad', z.odhad ? String(z.odhad) : '');

      var c = seznamZakazky(z);
      pis(el, 'seznam', c
        ? 'Seznam ' + c.polozky.filter(function (x) { return x.done; }).length +
          ' z ' + c.polozky.length
        : 'Seznam není');

      vloz(el, 'krok', z.dalsiKrok || '');

      // Potvrzení smazání se při každém vstupu zavře. Otevřený dialog
      // je rozdělaný úkon, ne stav zakázky.
      var potvrzeni = el.querySelector('[data-p="potvrzeni"]');
      if (potvrzeni) potvrzeni.hidden = true;
    }
  };

  // ============================================================
  // NOVÁ ZAKÁZKA
  // Formulář, který zakázku opravdu založí. Klient se najde podle jména,
  // nebo se založí nový, aby se kvůli první zakázce nemuselo nikam chodit.
  // ============================================================

  var TYPY = ['Web', 'Automatizace', 'Agent', 'Audit', 'Školení'];

  function hintKlienta(el) {
    var pole = el.querySelector('[data-pole="klient"]');
    var v = (pole ? pole.value : '').trim().toLowerCase();
    var pocet = D.db.klienti.length;
    var zna = D.db.klienti.some(function (k) { return k.jmeno.toLowerCase() === v; });
    if (!v) {
      pis(el, 'klientHint', pocet
        ? 'Vybrat ze známých, ' + kusy(pocet, 'klient', 'klienti', 'klientů')
        : 'Zatím žádný klient, založí se nový');
      return;
    }
    pis(el, 'klientHint', zna ? 'Známý klient' : 'Nový klient, založí se');
  }

  function najdiKlienta(jmeno) {
    var q = jmeno.trim().toLowerCase();
    var k = D.db.klienti.filter(function (x) { return x.jmeno.toLowerCase() === q; })[0];
    if (k) return k.id;
    return D.zmen(function (d) {
      var id = 'k' + Date.now().toString(36);
      d.klienti.push({
        id: id, jmeno: jmeno.trim(), ico: '', kontakt: '', odkud: 'ručně',
        mesto: '', poznamka: '', prvni: D.den(D.dnes())
      });
      return id;
    });
  }

  function zalozZakazku(el) {
    function pole(n) { return el.querySelector('[data-pole="' + n + '"]'); }
    var klient = pole('klient');
    var nazev = pole('nazev');
    if (!klient.value.trim()) { odmitni(klient, 'Bez klienta to nejde'); return; }
    if (!nazev.value.trim()) { odmitni(nazev, 'Napiš, co to je'); return; }

    var id = D.novaZakazka({
      klient: najdiKlienta(klient.value),
      nazev: nazev.value.trim(),
      typ: p(el, 'typ').textContent.trim(),
      cena: zPole(pole('cena').value),
      odhad: zPole(pole('odhad').value),
      termin: pole('termin').value || ''
    });

    el.querySelectorAll('[data-pole]').forEach(function (x) { x.value = ''; });
    Z.cvak('cedule');
    A().rekni('Zakázka ' + D.zakazka(id).cislo + ' založena');
    A().jdi('zakazka', id);
  }

  O.nova = {
    sestav: function (el) {
      // Vyplněný formulář ve fragmentu je návrhová pravda pro galerii.
      // V appce se otevírá prázdný, jinak by jedno ťuknutí založilo
      // zakázku pro cizího klienta.
      el.querySelectorAll('[data-pole]').forEach(function (x) { x.value = ''; });

      el.addEventListener('input', function (e) {
        if (e.target.closest('[data-pole="klient"]')) hintKlienta(el);
      });

      el.addEventListener('click', function (e) {
        var b = e.target.closest('[data-akce]');
        if (!b) return;
        var akce = b.dataset.akce;
        if (akce === 'zaloz') { zalozZakazku(el); return; }
        if (akce === 'typ') {
          A().vyber('Typ práce', TYPY.map(function (t) { return { nadpis: t }; }),
            function (v) { pis(el, 'typ', v.nadpis); Z.cvak('kov'); });
          return;
        }
        if (akce === 'klient') {
          if (!D.db.klienti.length) { A().rekni('Zatím tu není žádný klient'); return; }
          A().vyber('Klient', D.db.klienti.map(function (k) {
            return { nadpis: esc(k.jmeno), pod: esc(k.mesto || ''), jmeno: k.jmeno };
          }), function (v) {
            el.querySelector('[data-pole="klient"]').value = v.jmeno;
            hintKlienta(el);
          });
        }
      });
    },

    kresli: function (el) {
      hintKlienta(el);
    }
  };
})();
