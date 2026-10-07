/* ============================================================
   KOKONUT UI, chování. window.Etalon.kokonut

   CO TO JE. Dvaadvacet rodin přenesených z Kokonut UI
   (kokonut-labs/kokonutui, MIT, motion 12.23.25, Tailwind 4.3) do
   vanilla JS. Balíček v repozitáři není a nebude (docs/20-upgrade.md,
   oddíl 2): přenáší se pocit, ne kód, a u každé rodiny stojí, ze
   kterého souboru a které verze je.

   OBRAZOVKA SÁZÍ JEN ZNAČKY. Fragment v preview/screens sází třídy
   a data atributy, chování si rodina navěsí sama: app.js volá
   Etalon.kokonut.navesit(pohled) po každém vykresli() a po nájezdu,
   vždycky za stráží (if (window.Etalon.kokonut)), takže rám jede
   i s prázdným tímhle souborem. Modul s živými daty smí zavolat funkci
   přímo, taky za stráží.

   NAVĚŠUJE SE JEDNOU. Každý prvek dostane příznak do dataset a druhé
   volání navesit() ho přeskočí; app.js překresluje obrazovku při každé
   změně dat, takže bez příznaku by se posluchače násobily.

   POHYB JE V CSS, TADY JSOU JEN STAVY. Doby a křivky drží pohyb.css
   a preview/kokonut.css; tenhle soubor přehazuje třídy a dopisuje
   proměnné (--i, --kx, --ky, --v). Výjimka je jediná: kde se počítá
   poloha z rozměru (stoh, střídač, tečky), tam se hodnota nastavuje
   stylem, protože ji CSS spočítat neumí.

   ŽÁDNÁ SÍŤ. Podobizny jsou iniciály, ne DiceBear; předloha volá
   api.dicebear.com a appka nesmí ven.
   ============================================================ */

(function () {
  'use strict';

  var Etalon = window.Etalon || (window.Etalon = {});

  /* ---------- pomůcky ---------- */

  function P() { return window.Etalon.pohyb || {}; }

  /** Navěsit jen jednou. Vrací true, když se to má udělat teď. */
  function jednou(el, klic) {
    var k = 'k1' + klic;
    if (el.dataset[k]) return false;
    el.dataset[k] = '1';
    return true;
  }

  function cti(el, jmeno, vychozi) {
    var v = el.getAttribute(jmeno);
    if (v === null || v === '') return vychozi;
    var c = Number(v);
    return isNaN(c) ? vychozi : c;
  }

  function ctiPole(el, jmeno) {
    var v = el.getAttribute(jmeno);
    if (!v) return [];
    try {
      var p = JSON.parse(v);
      return Array.isArray(p) ? p : [];
    } catch (e) { return []; }
  }

  /** Ukazatel, který umí najet. Na dotyku najetí není a doktrína ho
     nesmí předstírat (03-design.md, Najetí jen pod hover:hover). */
  function maUkazatel() {
    return !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  }

  function vystrel(el, jmeno, detail) {
    el.dispatchEvent(new CustomEvent(jmeno, { bubbles: true, detail: detail || {} }));
  }

  /* Předlosovaná sada 48 hodnot pro sloupky hlasu. Náhoda za běhu by
     dala na telefonu jiný tvar než na stole a preview/shoda.js měří
     tvar na bod. Sada je jednou spočítaná sinusovka se dvěma
     frekvencemi, tedy tvar, který vypadá jako hlas a přitom je stejný
     všude. */
  var VLNA = (function () {
    var a = [];
    for (var i = 0; i < 48; i++) {
      var v = 0.30 + 0.34 * Math.abs(Math.sin(i * 0.41)) + 0.30 * Math.abs(Math.sin(i * 0.13 + 1.1));
      a.push(Math.min(1, Math.round(v * 100) / 100));
    }
    return a;
  })();


  /* ============================================================
     PSACÍ POLE. Kokonut UI ai-input-search.tsx 1.0.0, ai-prompt.tsx 1.0.0

     Samorostoucí výška: scrollHeight mezi data-min a data-max.
     Enter odešle, Shift+Enter nový řádek; obrazovka poslouchá událost
     'q-odeslano' a nic nevolá. */
  function psaciPole(el) {
    var vstup = el.querySelector('.q-psaci-pole-vstup');
    if (!vstup) return;
    var min = cti(el, 'data-min', 52);
    var max = cti(el, 'data-max', 200);

    function srovnej() {
      vstup.style.height = 'auto';
      var h = Math.max(min, Math.min(max, vstup.scrollHeight));
      vstup.style.height = h + 'px';
      vstup.style.overflowY = vstup.scrollHeight > max ? 'auto' : 'hidden';
    }

    function odesli() {
      var text = vstup.value.trim();
      if (!text) return;
      vystrel(el, 'q-odeslano', {
        text: text,
        rezim: el.getAttribute('data-rezim') || '',
        kdo: el.getAttribute('data-kdo') || ''
      });
      vstup.value = '';
      srovnej();
      stav();
    }

    /* Odeslat se zpřístupní, až je co odeslat. Je to informace, ne
       ozdoba: vypnuté tlačítko říká, že se nic nestane. */
    function stav() {
      var tl = el.querySelector('.q-psaci-pole-odeslat');
      if (tl) tl.disabled = !vstup.value.trim();
    }

    vstup.addEventListener('input', function () { srovnej(); stav(); });
    vstup.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); odesli(); }
    });
    var tl = el.querySelector('.q-psaci-pole-odeslat');
    if (tl) tl.addEventListener('click', function (e) { e.preventDefault(); odesli(); });

    /* Pilulka režimu. aria-pressed nese stav, data-rezim ho vystrkuje
       ven, aby ho obrazovka přečetla z jednoho místa. */
    [].slice.call(el.querySelectorAll('.q-psaci-pole-pilulka')).forEach(function (p) {
      p.addEventListener('click', function () {
        var zap = p.getAttribute('aria-pressed') !== 'true';
        p.setAttribute('aria-pressed', zap ? 'true' : 'false');
        if (zap) el.setAttribute('data-rezim', p.getAttribute('data-rezim') || '');
        else el.removeAttribute('data-rezim');
      });
    });

    /* Volič lidí (varianta .s-volicem). Nabídku otevírá soucastky.js
       přes data-otevre; tady se jen zapíše, kdo byl vybrán. */
    var volic = el.querySelector('.q-psaci-pole-volic');
    if (volic) {
      /* STRÁŽ PRÁZDNÉHO SELEKTORU. Prázdný řetězec není platný selektor:
         document.querySelector('') hodí SyntaxError, obal té rodiny ho
         spolkne i se zbytkem navěšování, takže volič bez data-otevre
         (knihovna.html, ukázka bez nabídky) tiše rozbil celé psací pole
         pod sebou. Naměřeno: 1 výskyt, po opravě 0. */
      var sel = volic.getAttribute('data-otevre');
      var cil = sel ? document.querySelector(sel) : null;
      if (cil) {
        cil.addEventListener('click', function (e) {
          var polozka = e.target.closest ? e.target.closest('[data-kdo]') : null;
          if (!polozka) return;
          var jmeno = polozka.getAttribute('data-kdo');
          el.setAttribute('data-kdo', jmeno);
          var slot = volic.querySelector('.jmeno');
          if (slot) slot.textContent = jmeno;
        });
      }
    }

    srovnej();
    stav();
  }


  /* ============================================================
     DENÍK ČEKÁNÍ. Kokonut UI ai-loading.tsx 1.0.0

     Vrací řízení {dalsi, hotovo, zrus}. Řádky se posouvají o 28 bodů
     transformem, ne scrollTopem: scrollTop se nepřechází a smooth má
     v prohlížeči vlastní dobu, kterou doktrína nekontroluje.

     IntersectionObserver zastaví interval mimo obraz (riziko 1: smyčky
     pod ohybem jinak jedou naprázdno). */
  function denik(el, kroky, volby) {
    volby = volby || {};
    var interval = volby.interval || 2000;
    var seznam = el.querySelector('.q-denik-cekani-radky');
    var stav = el.querySelector('.q-denik-cekani-stav');
    var okno = el.querySelector('.q-denik-cekani-okno');
    var i = 0;
    var casovac = null;
    var vidim = true;

    function pridej(text) {
      if (!seznam) return;
      var li = document.createElement('li');
      var c = document.createElement('span');
      c.className = 'cislo';
      c.textContent = String(seznam.children.length + 1);
      var t = document.createElement('span');
      t.className = 'text';
      t.textContent = text;
      li.appendChild(c);
      li.appendChild(t);
      seznam.appendChild(li);
      /* Okno ukáže tři řádky; od čtvrtého se posouvá celý sloupec. */
      var posun = Math.max(0, seznam.children.length - 3);
      seznam.style.setProperty('--denik-y', String(posun));
      if (stav) stav.textContent = text;
    }

    function tik() {
      if (!vidim) return;
      if (i >= kroky.length) { zrus(); return; }
      pridej(kroky[i++]);
    }

    function zrus() {
      if (casovac) { window.clearInterval(casovac); casovac = null; }
    }

    if (window.IntersectionObserver && okno) {
      new IntersectionObserver(function (zaznamy) {
        vidim = zaznamy[0] && zaznamy[0].isIntersecting;
      }, { rootMargin: '100px' }).observe(okno);
    }

    tik();
    casovac = window.setInterval(tik, interval);

    return {
      dalsi: function (text) { pridej(text); },
      hotovo: function () { zrus(); el.setAttribute('data-stav', 'hotovo'); },
      zrus: zrus
    };
  }


  /* ============================================================
     MYSLÍCÍ TEXT. Kokonut UI ai-text-loading.tsx 1.0.0

     Střídá věty z data-mysli. Příchod 225 ms, odchod 195: příchod je
     pomalejší než odchod (03-design.md, Doby). */
  function mysli(el) {
    var vety = ctiPole(el, 'data-mysli');
    var interval = cti(el, 'data-interval', 1500);
    var i = 0;
    var casovac = null;
    if (!vety.length) return { start: function () {}, stop: function () {} };

    function ukaz(text) {
      el.classList.remove('prichazi');
      el.textContent = text;
      // Vynucené přeteklení stylu, aby se animace pustila znovu.
      void el.offsetWidth;
      el.classList.add('prichazi');
    }

    /* SMYČKA BĚŽÍ, JEN KDYŽ JE PRVEK VIDĚT.

       2. září, opravář, odložený návrh stavitele Reportu. Rodina si
       po navěšení pouštěla setInterval a sama ho nezastavila, ani na
       prvku se značkou hidden. Značka data-mysli přitom stojí natvrdo
       ve fragmentu preview/screens/15-faktura.html (data-p=cekamMysli,
       hidden), takže po prvním otevření faktury by věta přepisovala
       text schovaného prvku napořád, tedy 40 zápisů do DOM za minutu
       mimo jakékoli čekání; doktrína dovoluje smyčku jen u čekání
       a brána preview/projdi.js čeká na klidný DOM (na Radaru se na
       téže rodině zasekla a po čtrnácti minutách nevydala řádku, viz
       preview/moduly/90-radar.js).

       Řeší to týž strážce, jaký má deník čekání o kus výš:
       IntersectionObserver. Přání se drží zvlášť (chten) od běhu
       (casovac), takže start() z modulu platí dál i tehdy, když prvek
       zrovna není vidět, a smyčka se sama rozjede, jakmile se ukáže.
       Prvek s hidden nemá plochu, takže ho pozorovatel hlásí jako
       neprotínající a smyčka stojí. Bez IntersectionObserveru se
       chování nemění, jen se pohlídá hidden. */
    var chten = false;
    var vidim = true;

    function vidno() {
      if (el.hidden) return false;
      if (!vidim) return false;
      return !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length);
    }

    function pust() {
      if (casovac || !vidno()) return;
      ukaz(vety[i % vety.length]);
      casovac = window.setInterval(function () {
        i++;
        ukaz(vety[i % vety.length]);
      }, interval);
    }

    function utni() {
      if (casovac) { window.clearInterval(casovac); casovac = null; }
    }

    function start() { chten = true; pust(); }
    function stop() { chten = false; utni(); }

    if (window.IntersectionObserver) {
      new IntersectionObserver(function (zaznamy) {
        vidim = !!(zaznamy[0] && zaznamy[0].isIntersecting);
        if (vidim && chten) pust();
        else if (!vidim) utni();
      }, { rootMargin: '100px' }).observe(el);
    }

    start();
    return { start: start, stop: stop };
  }


  /* ============================================================
     STŘÍDAČ SLOV. Kokonut UI dynamic-text.tsx 1.0.0

     Projede slova JEDNOU a zastaví na posledním (P1: smyčka bez
     sdělení se nezavádí). Okno dostane pevnou šířku podle nejdelšího
     slova, aby se text kolem něj nehýbal (vkus H3). */
  function stridac(el) {
    var slova = ctiPole(el, 'data-stridac');
    var interval = cti(el, 'data-interval', 900);
    if (!slova.length) return;
    var okno = el.querySelector('.q-stridac-okno');
    var slot = el.querySelector('.q-stridac-slovo');
    if (!slot) return;
    if (!okno) {
      okno = document.createElement('span');
      okno.className = 'q-stridac-okno';
      slot.parentNode.insertBefore(okno, slot);
      okno.appendChild(slot);
    }

    /* Změř nejdelší slovo. Měří se ve stejném písmu jako slot, tedy
       v něm samotném, ne v pomocném prvku s jinou vahou.

       MĚŘÍ SE VÍCKRÁT, DOKUD NEVYJDE NENULA. Rodina se navěšuje ve
       chvíli, kdy její obrazovka ještě není .view.on, tedy je celá
       display: none, a v ní vrací getBoundingClientRect nulu; okno by
       zůstalo na auto a slova by nadpisem kolem sebe hýbala (vkus H3,
       přesně to, čemu má pevná šířka zabránit). Tři pokusy po snímku
       stačí: obrazovka se ukáže v témže kole vykreslení. */
    function zmerOkno(pokus) {
      var puvodni = slot.textContent;
      var nej = 0;
      slova.forEach(function (s2) {
        slot.textContent = s2;
        // Slot je display:block, takže jeho box už může mít šířku
        // okna, ne textu. Range změří samotný nerozlomený nápis.
        var rozsah = document.createRange();
        rozsah.selectNodeContents(slot);
        nej = Math.max(nej, rozsah.getBoundingClientRect().width);
      });
      slot.textContent = puvodni;
      if (nej) { okno.style.setProperty('--stridac-w', Math.ceil(nej) + 'px'); return; }
      if (pokus < 3 && window.requestAnimationFrame) {
        window.requestAnimationFrame(function () { zmerOkno(pokus + 1); });
      }
    }
    zmerOkno(0);
    // Webfont může dorazit až za prvním nenulovým měřením.
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { if (el.isConnected) zmerOkno(0); });
    }

    var i = 0;
    slot.textContent = slova[0];
    slot.classList.add('prichazi');
    var casovac = window.setInterval(function () {
      i++;
      if (i >= slova.length) { window.clearInterval(casovac); return; }
      slot.classList.remove('prichazi');
      slot.classList.add('odchazi');
      window.setTimeout(function () {
        slot.classList.remove('odchazi');
        slot.textContent = slova[i];
        void slot.offsetWidth;
        slot.classList.add('prichazi');
      }, 195);
    }, interval);
  }


  /* ============================================================
     PSACÍ STROJ. Kokonut UI type-writer.tsx 1.0.0

     Vrací Promise. Je to PŘÍJEZD DAT, ne animace, takže smí trvat déle
     než strop 0,45 s: slovo o osmi znacích dojede za 400 ms. Mazání
     a smyčka z předlohy jsou pryč. */
  function pise(el, text, volby) {
    volby = volby || {};
    var naZnak = volby.naZnak || 50;
    var rozptyl = volby.rozptyl == null ? 0.4 : volby.rozptyl;
    var slot = el.querySelector('.q-psaci-stroj-text');
    if (!slot) {
      slot = document.createElement('span');
      slot.className = 'q-psaci-stroj-text';
      el.insertBefore(slot, el.firstChild);
    }
    if (!el.querySelector('.q-psaci-stroj-kurzor')) {
      var k = document.createElement('i');
      k.className = 'q-psaci-stroj-kurzor';
      el.appendChild(k);
    }
    slot.textContent = '';
    el.classList.add('pise');
    var i = 0;
    return new Promise(function (hotovo) {
      function krok() {
        if (i >= text.length) {
          el.classList.remove('pise');
          hotovo();
          return;
        }
        slot.textContent += text.charAt(i++);
        window.setTimeout(krok, naZnak * (1 - rozptyl / 2 + Math.random() * rozptyl));
      }
      krok();
    });
  }


  /* ============================================================
     PŘEKLOP. Kokonut UI card-flip.tsx 1.0.0

     Otočka ťuknutím, ne najetím: na dotyku najetí není. Řádky zadní
     strany dostanou --i, po kterém se řadí příchod v CSS. */
  function preklop(el) {
    var radky = [].slice.call(el.querySelectorAll('.q-preklop-radek'));
    radky.forEach(function (r, i) { r.style.setProperty('--i', String(i)); });
    el.addEventListener('click', function () {
      var zap = el.getAttribute('aria-pressed') !== 'true';
      el.setAttribute('aria-pressed', zap ? 'true' : 'false');
    });
  }


  /* ============================================================
     STOH KARET. Kokonut UI card-stack.tsx 1.1.0

     Složeno x = i krát 10 minus (n minus 1) krát 5, y = i krát 2,
     rotace i krát 1,5. Rozloženo se rozvržení PŘESKLÁDÁ podle šířky
     plochy: pod 480 body svisle (překryv 40), jinak do stran (karta
     240, překryv 180). Počet karet se nemění (brána shody počítá
     viditelné, ne rozvržení). */
  function stoh(el) {
    var karty = [].slice.call(el.querySelectorAll('.q-stoh-karta'));
    var n = karty.length;
    if (!n) return;

    function poloz() {
      var rozlozeno = el.getAttribute('aria-expanded') === 'true';
      var siroko = el.getBoundingClientRect().width >= 480;
      karty.forEach(function (k, i) {
        var x = 0, y = 0, r = 0;
        if (!rozlozeno) {
          x = i * 10 - (n - 1) * 5;
          y = i * 2;
          r = i * 1.5;
        } else if (siroko) {
          // Do stran: karta 240, překryv 180, tedy krok 60.
          x = i * 60 - (n - 1) * 30;
          y = 0;
        } else {
          // Svisle: překryv 40, tedy krok (výška karty minus 40).
          y = i * (karty[0].offsetHeight - 40);
        }
        k.style.setProperty('--kx', x + 'px');
        k.style.setProperty('--ky', y + 'px');
        k.style.setProperty('--kr', r + 'deg');
        k.style.setProperty('--i', String(i));
        k.style.zIndex = String(n - i);
      });
      // Obal musí povyrůst, jinak rozložený stoh přeteče přes sousedy.
      //
      // KLIDOVOU VÝŠKU SE NEMĚŘÍ, ta patří deklaraci v
      // preview/kokonut.css:764 (min-height: 210px). Karty jsou
      // position: absolute, takže jediný zdroj čísla je
      // karty[0].offsetHeight, a ten je nula, dokud stoh není
      // vykreslený; měřením v klidu by se jen přepsala deklarace
      // naměřenou hodnotou, která je navíc pod ní.
      //
      // NAMĚŘENO, ne odhadnuto. app.js volá Etalon.kokonut.navesit()
      // po každém vykreslení a obrazovka složená mimo dohled má
      // všechny rozměry nula, takže tenhle řádek na skrytém prvku
      // zapisoval style="min-height: 12px" (0 + 12) a inline zápis
      // je nad vším z tabulky stylů, takže min-height 210 z rodiny
      // už ho nepřebil. Naměřeno na sestavené appce, obrazovka
      // knihovna, 320 / 375 / 402 bodů, pokaždé stejně: 248x12,
      // 303x12 a 330x12 bodů, tedy pod sestkou, která by prošla i
      // výjimkou 24 bodů.
      //
      // MĚŘÍ SE JEN ROZLOŽENÝ STOH, a ten lze rozbalit jedině
      // ťuknutím, tedy když je stoh na obrazovce a má rozměr.
      if (!rozlozeno) {
        el.style.minHeight = '';
        return;
      }
      var h = karty[0].offsetHeight;
      if (!h) { el.style.minHeight = ''; return; }
      el.style.minHeight = (siroko ? h + 12 : h + (n - 1) * (h - 40)) + 'px';
    }

    el.addEventListener('click', function () {
      el.setAttribute('aria-expanded', el.getAttribute('aria-expanded') === 'true' ? 'false' : 'true');
      poloz();
    });
    poloz();
  }


  /* ============================================================
     KOLOTOČ. Kokonut UI carousel-cards.tsx 1.0.0

     Šipky posouvají o 256 bodů, tedy o kus (240) plus mezeru (16).
     Putovní tabindex po kusech dělá soucastky.js podle data-putovni. */
  function kolotoc(el) {
    var pas = el.querySelector('.q-kolotoc-pas');
    if (!pas) return;
    [].slice.call(el.querySelectorAll('.q-kolotoc-sipka')).forEach(function (s) {
      s.addEventListener('click', function () {
        var smer = cti(s, 'data-smer', 1);
        pas.scrollBy({ left: smer * 256, behavior: 'smooth' });
      });
    });
  }


  /* ============================================================
     PŘEVOD. Kokonut UI currency-transfer.tsx 1.0.0

     Vrací {hotovo()}. Prstenec se točí jen ve stavu bezi, hotovo
     přepne stav a nakreslí fajfku (pathLength za 0,4 s). */
  function prevod(el, data) {
    data = data || {};
    function napln(smer, d) {
      var blok = el.querySelector('.q-prevod-blok[data-smer="' + smer + '"]');
      if (!blok || !d) return;
      var c = blok.querySelector('.castka');
      var u = blok.querySelector('.ucet');
      if (c) c.textContent = d.castka == null ? '' : String(d.castka);
      if (u) u.textContent = d.ucet || d.nazev || '';
    }
    napln('from', data.od);
    napln('to', data.kam);
    var t = el.querySelector('.q-prevod-titulek');
    if (t && data.popisek) t.textContent = data.popisek;
    var id = el.querySelector('.q-prevod-id');
    if (id && data.id) id.textContent = data.id;
    if (!el.getAttribute('data-stav')) el.setAttribute('data-stav', 'bezi');

    return {
      hotovo: function () { el.setAttribute('data-stav', 'hotovo'); }
    };
  }


  /* ============================================================
     NAHRÁNÍ SOUBORU. Kokonut UI file-upload.tsx 1.0.0

     Skutečný FileReader, postup podle přečtených bajtů (předloha
     simuluje po 5 procentech). Chyba se hlásí slovem s předponou
     Error:, ne jen barvou. */
  function nahrani(el) {
    var plocha = el.querySelector('.q-nahrani-plocha');
    var vstup = el.querySelector('input[type="file"]');
    var chyba = el.querySelector('.q-nahrani-chyba');
    var tlacitko = el.querySelector('.q-nahrani-plocha .q-btn');
    var max = cti(el, 'data-max', 5242880);
    var typy = (el.getAttribute('data-typy') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!plocha) return;

    function stav(s) { plocha.setAttribute('data-stav', s); }

    function rekni(text) {
      if (!chyba) return;
      if (!text) { chyba.hidden = true; chyba.textContent = ''; return; }
      chyba.hidden = false;
      chyba.textContent = 'Error: ' + text;
      window.setTimeout(function () { chyba.hidden = true; stav('klid'); }, 3000);
    }

    function nacti(soubor) {
      if (!soubor) return;
      if (soubor.size > max) { stav('chyba'); rekni('the file is larger than ' + Math.round(max / 1048576) + ' MB'); return; }
      if (typy.length && !typy.some(function (t) { return soubor.name.toLowerCase().indexOf(t.toLowerCase()) === soubor.name.length - t.length; })) {
        stav('chyba'); rekni('this is not a ' + typy.join(' or ') + ' file'); return;
      }
      stav('nahravani');
      rekni('');
      var cist = new FileReader();
      cist.onprogress = function (e) {
        if (!e.lengthComputable) return;
        var prstenec = el.querySelector('.q-nahrani-prstenec .postup');
        if (prstenec) prstenec.style.setProperty('--postup', String(e.loaded / e.total));
      };
      cist.onload = function () {
        var prstenec = el.querySelector('.q-nahrani-prstenec .postup');
        if (prstenec) prstenec.style.setProperty('--postup', '1');
        stav('klid');
        vystrel(el, 'q-nahrano', { file: soubor, text: String(cist.result) });
      };
      cist.onerror = function () { stav('chyba'); rekni('the file could not be read'); };
      cist.readAsText(soubor);
    }

    ['dragenter', 'dragover'].forEach(function (j) {
      plocha.addEventListener(j, function (e) { e.preventDefault(); stav('tazeni'); });
    });
    ['dragleave', 'dragend'].forEach(function (j) {
      plocha.addEventListener(j, function () { stav('klid'); });
    });
    plocha.addEventListener('drop', function (e) {
      e.preventDefault();
      stav('klid');
      if (e.dataTransfer && e.dataTransfer.files) nacti(e.dataTransfer.files[0]);
    });
    if (tlacitko && vstup) {
      tlacitko.addEventListener('click', function (e) { e.preventDefault(); vstup.click(); });
      vstup.addEventListener('change', function () {
        nacti(vstup.files && vstup.files[0]);
        vstup.value = '';
      });
    }
  }


  /* ============================================================
     VOLBA PODOBIZNY. Kokonut UI avatar-picker.tsx 2.0.0 */
  function podobiznaVolba(el) {
    var jeviste = el.querySelector('.q-podobizna-volba-jeviste .q-avatar');
    var pole = el.querySelector('.q-pole-vstup');
    var pocet = el.querySelector('.q-podobizna-volba-pocet');
    var nahledy = [].slice.call(el.querySelectorAll('.q-podobizna-volba-nahled'));

    function spocti() {
      if (!pole || !pocet) return;
      pocet.textContent = pole.value.length + '/' + (pole.getAttribute('maxlength') || 20);
    }

    nahledy.forEach(function (n) {
      n.addEventListener('click', function () {
        nahledy.forEach(function (x) { x.setAttribute('aria-pressed', x === n ? 'true' : 'false'); });
        var znak = n.getAttribute('data-podobizna') || '';
        el.setAttribute('data-podobizna', znak);
        if (jeviste) { jeviste.textContent = znak; jeviste.setAttribute('data-podobizna', znak); }
      });
    });
    if (pole) pole.addEventListener('input', spocti);
    el.addEventListener('submit', function (e) {
      e.preventDefault();
      vystrel(el, 'q-podobizna', {
        podobizna: el.getAttribute('data-podobizna') || '',
        jmeno: pole ? pole.value.trim() : ''
      });
    });
    spocti();
  }

  /* VOLIČ ČLOVĚKA Z SEZNAMU LIDI. Doplňuje nabídku [data-kdo] podle
     D.lide(), tedy podle lidí, kteří v přístroji opravdu jsou.

     PROČ TO NENÍ VE ZNAmení. Znamení psalo natvrdo Max, David a Oliver a
     nikdo je nepřekresloval, takže appka nabízela tři člověky, kterých
     v přístroji není, a volba na nich psala do záznamu kdo: 'max',
     kterého filtr Já neukáže, protože identita je uid účtu.

     TVAR SE BERE Z POSLEDNÍ POLOŽKY, která je volba bez člověka
     (Anyone, resp. Nobody) a zůstává, jak byla. Na Detailu zakázky je
     to .q-chip a v psacím poli .q-nabidka-polozka; dva kusy znamení
     nejsou tentýž prvek a nesmí se rozjet. Obsluha kliknutí je navěšená
     na celou obrazovku přes closest('[data-kdo]'), takže klon posluchače
     nepotřebuje.

     KLÍČ. V Základní klíči je id, protože data drží id (tak to má
     Detail zakázky i Nová zakázka). Hromádka si bere jméno, protože její
     psací pole si zvolenou hodnotu cpát do popisku a zapisZPole() pak
     hledá jméno v seznamu; 'jmeno' je tedy výslovně ta druhá doba. */
  function naplnKdo(host, klic) {
    if (!host) return;
    var D = window.Etalon && window.Etalon.data;
    if (!D || typeof D.lide !== 'function' || typeof D.jmenoCloveka !== 'function') return;
    var vse = [].slice.call(host.querySelectorAll('[data-kdo]'));
    if (!vse.length) return;
    var posledni = vse[vse.length - 1];
    var lide = D.lide();
    var hodnota = function (c) { return klic === 'jmeno' ? D.jmenoCloveka(c.id) : c.id; };
    var chtene = vse.slice(0, -1);
    if (chtene.length === lide.length && chtene.every(function (b, i) {
      return b.dataset.kdo === hodnota(lide[i]) && b.textContent === D.jmenoCloveka(lide[i].id);
    })) return;
    vse.forEach(function (b) { if (b !== posledni) host.removeChild(b); });
    lide.forEach(function (c) {
      var b = posledni.cloneNode(true);
      b.setAttribute('data-kdo', hodnota(c));
      b.textContent = D.jmenoCloveka(c.id);
      b.classList.remove('akcent');
      b.setAttribute('aria-pressed', 'false');
      b.removeAttribute('aria-checked');
      host.insertBefore(b, posledni);
    });
  }

  /* ============================================================
     ŘADA SDÍLENÍ. Kokonut UI social-button.tsx 1.0.0

     Na dotyku se rozkládá ťuknutím, pod hover:hover najetím. */
  function sdileni(el) {
    var kusy = [].slice.call(el.querySelectorAll('.q-sdileni-kus'));
    kusy.forEach(function (k, i) { k.style.setProperty('--i', String(i)); });
    // Řada má pevnou šířku n krát 44, takže má každý kus cíl podle Apple HIG.
    // Píše se do --sirka, ne do style.width: zavřená řada musí mít
    // šířku nula, aby se nepočítala do scrollWidth desky (viz oddíl
    // ZAVŘENÁ ŘADA MÁ NULOVOU ŠÍŘKU v kokonut.css), a inline width by
    // to pravidlo přebil.
    var rada = el.querySelector('.q-sdileni-rada');
    if (rada) rada.style.setProperty('--sirka', (kusy.length * 44) + 'px');

    /* Strana odkrytí se MĚŘÍ, ne hádá. Řada je široká n krát 44 a leží
       absolutně od levé hrany spouštěče; na Reportu spouštěč stojí
       u pravé hrany desky, takže řada tekla 52 bodů za obsahovou hranu
       plochy (naměřeno na 1440, řada 1332 az 1492 při hraně 1440) a
       brána preview/stul.js to hlásila jako přetečení na všech pěti
       stolních šířkách v obou skinech. Měří se proti nejbližší
       ořezávající schránce (.stage má overflow-x: hidden), a když se
       řada doprava nevejde, odkryje se doleva. */
    function srovnejStranu() {
      if (!rada) return;
      var schranka = el.closest('.stage') || el.closest('.plocha, .sheet') ||
        document.documentElement;
      var rs = schranka.getBoundingClientRect();
      var prava = rs.left + (schranka.clientWidth || rs.width);
      var re = el.getBoundingClientRect();
      var sirka = kusy.length * 44;
      // Vejde se doprava od levé hrany spouštěče? Osm bodů rezervy je
      // odsazení plochy, aby řada nesedla přesně na hranu.
      el.classList.toggle('vlevo', re.left + sirka > prava - 8);
    }

    /* ZAVŘENÁ ŘADA NENÍ V TABULÁTORU.

       2. září, opravář, odložený návrh stavitele Reportu. Řada se
       odkrývá clipem, ale kusy zůstávaly zaostřitelné i zavřené:
       naměřeno na Reportu, 1440, aria-expanded false, tabIndex kusů
       0, -1, -1, -1 (nula na prvním sází putovní tabindex ze
       soucastky.js podle data-putovni=vodorovne). Tabulátor tak
       zastavil na tlačítku PDF, které nebylo ani vidět, ani kliknout
       (řada má pointer-events: none a šířku 0). Po zásahu je zavřená
       řada -1, -1, -1, -1 a otevřená se vrátí k putovnímu 0 na tom
       kusu, který zaostření naposled držel.

       Otevření z klávesnice (click bez ukazatele, e.detail === 0)
       posune zaostření na kus: hlavní tlačítko po otevření zmizí
       (opacity 0, pointer-events none), takže by zaostření zůstalo
       na neviditelném prvku. Escape řadu zavře a zaostření vrátí,
       jak to dělá q-nabidka v preview/soucastky.js. */
    var aktivni = 0;
    kusy.forEach(function (k, i) {
      k.addEventListener('focus', function () { aktivni = i; });
    });

    function srovnejTabulator(zap) {
      kusy.forEach(function (k, i) {
        k.tabIndex = zap ? (i === aktivni ? 0 : -1) : -1;
      });
    }

    function otevri(zap) {
      if (zap) srovnejStranu();
      el.setAttribute('aria-expanded', zap ? 'true' : 'false');
      srovnejTabulator(zap);
    }

    var hlavni = el.querySelector('.q-sdileni-hlavni');
    if (maUkazatel()) {
      el.addEventListener('mouseenter', function () { otevri(true); });
      el.addEventListener('mouseleave', function () { otevri(false); });
    }
    if (hlavni) {
      hlavni.addEventListener('click', function (e) {
        e.preventDefault();
        var zap = el.getAttribute('aria-expanded') !== 'true';
        otevri(zap);
        if (zap && !e.detail && kusy[aktivni]) kusy[aktivni].focus();
      });
    }
    kusy.forEach(function (k) {
      k.addEventListener('click', function () {
        vystrel(el, 'q-sdileni', { akce: k.getAttribute('data-akce') || '' });
        otevri(false);
        if (hlavni) hlavni.focus();
      });
    });
    srovnejTabulator(el.getAttribute('aria-expanded') === 'true');
  }


  /* ============================================================
     LIŠTA NÁSTROJŮ. Kokonut UI toolbar.tsx 1.0.0

     Sousedé se posouvají FLIPem přes P.presun (za stráží: pohyb.js
     staví jiné kolo). Bez něj se prostě přeskočí, protože popisek už
     v DOM stojí a rozvržení sedí. */
  function nastroje(el) {
    var kusy = [].slice.call(el.querySelectorAll('.q-nastroje-kus'));
    function presun(fn) {
      var p = P();
      if (typeof p.presun === 'function') p.presun(el, fn);
      else fn();
    }
    kusy.forEach(function (k) {
      k.addEventListener('click', function () {
        presun(function () {
          kusy.forEach(function (x) { x.setAttribute('aria-pressed', x === k ? 'true' : 'false'); });
        });
        vystrel(el, 'q-nastroj', { nastroj: k.getAttribute('data-nastroj') || '', zapnuto: true });
      });
    });
    [].slice.call(el.querySelectorAll('.q-nastroje-prepinac')).forEach(function (p) {
      p.addEventListener('click', function () {
        var zap = p.getAttribute('aria-pressed') !== 'true';
        p.setAttribute('aria-pressed', zap ? 'true' : 'false');
        vystrel(el, 'q-nastroj', { nastroj: p.getAttribute('data-nastroj') || '', zapnuto: zap });
      });
    });
  }


  /* ============================================================
     VOLIČ TÝMU. Kokonut UI team-selector.tsx 3.0.0

     Na dorazu se netiskne nic a řada se zatřese (P.zamitni), číslo se
     mění přes P.zmena. Obojí za stráží. */
  function tymVolic(el) {
    var lide = ctiPole(el, 'data-lide');
    var min = cti(el, 'data-min', 1);
    var rada = el.querySelector('.q-tym-volic-rada');
    var vystup = el.querySelector('.q-tym-volic-pocet');
    var n = Math.max(min, Math.min(lide.length, cti(el, 'data-pocet', Math.min(2, lide.length))));

    function kresli(smer) {
      if (!rada) return;
      rada.textContent = '';
      lide.slice(0, n).forEach(function (jmeno, i) {
        var a = document.createElement('span');
        a.className = 'q-avatar';
        a.textContent = jmeno.charAt(0).toUpperCase();
        a.title = jmeno;
        a.style.zIndex = String(lide.length - i);
        if (smer > 0 && i === n - 1) a.classList.add('prichazi');
        rada.appendChild(a);
      });
      var p = P();
      if (vystup) {
        if (typeof p.zmena === 'function') p.zmena(vystup, String(n));
        else vystup.textContent = String(n);
      }
      var jednotka = el.querySelector('.q-tym-volic-jednotka');
      if (jednotka) jednotka.textContent = n === 1 ? 'person' : 'people';
      vystrel(el, 'q-tym', { lide: lide.slice(0, n) });
    }

    [].slice.call(el.querySelectorAll('[data-krok]')).forEach(function (b) {
      b.addEventListener('click', function () {
        var krok = cti(b, 'data-krok', 1);
        var novy = n + krok;
        if (novy < min || novy > lide.length) {
          var p = P();
          if (typeof p.zamitni === 'function') p.zamitni(el.querySelector('.q-tym-volic-ovladani') || el);
          return;
        }
        n = novy;
        kresli(krok);
        srovnejVypnuto();
      });
    });

    function srovnejVypnuto() {
      [].slice.call(el.querySelectorAll('[data-krok]')).forEach(function (b) {
        var krok = cti(b, 'data-krok', 1);
        b.disabled = (n + krok) < min || (n + krok) > lide.length;
      });
    }

    kresli(0);
    srovnejVypnuto();
  }


  /* ============================================================
     REFLEKTOROVÉ DLAŽDICE. Kokonut UI spotlight-cards.tsx 2.0.0

     Náklon do 4 stupňů jen pod hover:hover a pointer:fine, počítaný
     v rAF (jinak by pointermove přepisoval styl šedesátkrát za snímek).
     data-naklon="0" vypne náklon a nechá jen svit a linku. */
  /* POSLUCHAČI VISÍ NA HOSTITELI, NE NA DLAŽDICÍCH.

     2. září, opravář, nález kritika stolu. Původní zápis věšel
     mouseenter na každou dlaždici zvlášť, jenže dlaždice si některé
     obrazovky překreslují po navěšení (preview/moduly/97-pravidla.js
     staví seznam pravidel z dat), a překreslený uzel posluchače
     nemá. Naměřeno na 1440, kůže plochy: na Automatizaci zůstala po
     najetí třída na q-reflektor-dlazdice beze změny a krytí ::before
     na 0, kdežto na Úkonech a v Nabídce se táž rodina přepnula na
     je-najeti a ::before šlo z 0 na 1, tedy 1 obrazovka ze 3 bez
     odezvy. Po zásahu svítí všechny tři (::before 0 na 1).

     Delegace jde přes pointerover a pointerout, ne mouseenter:
     enter a leave nebublají, takže se na hostiteli nedají zachytit.
     Přechod mezi dvěma dlaždicemi vydá pointerout z jedné a
     pointerover do druhé, tak se stará zhasne a nová se rozsvítí. */
  function reflektor(el) {
    var naklon = cti(el, 'data-naklon', 4);

    function dlazdiceZ(e) {
      var c = e.target && e.target.closest ? e.target.closest('.q-reflektor-dlazdice') : null;
      return c && el.contains(c) ? c : null;
    }

    function zhasni(d) {
      d.classList.remove('je-najeti');
      d.style.removeProperty('--naklon-x');
      d.style.removeProperty('--naklon-y');
    }

    el.addEventListener('pointerover', function (e) {
      var d = dlazdiceZ(e);
      if (!d) return;
      // Pohyb uvnitř téže dlaždice bublá taky; ten se přeskočí.
      var z = e.relatedTarget && e.relatedTarget.closest
        ? e.relatedTarget.closest('.q-reflektor-dlazdice') : null;
      if (z === d) return;
      if (z) zhasni(z);
      d.classList.add('je-najeti');
      el.classList.add('mirim');
    });

    el.addEventListener('pointerout', function (e) {
      var d = dlazdiceZ(e);
      if (!d) return;
      var kam = e.relatedTarget && e.relatedTarget.closest
        ? e.relatedTarget.closest('.q-reflektor-dlazdice') : null;
      if (kam === d) return;
      zhasni(d);
      if (!kam) el.classList.remove('mirim');
    });

    if (!naklon || !maUkazatel()) return;
    var ceka = false;
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var d = dlazdiceZ(e);
      if (!d) return;
      var r = d.getBoundingClientRect();
      var mx = (e.clientX - r.left) / r.width;
      var my = (e.clientY - r.top) / r.height;
      if (ceka) return;
      ceka = true;
      window.requestAnimationFrame(function () {
        ceka = false;
        d.style.setProperty('--naklon-x', ((0.5 - my) * 2 * naklon).toFixed(2) + 'deg');
        d.style.setProperty('--naklon-y', ((mx - 0.5) * 2 * naklon).toFixed(2) + 'deg');
      });
    });
  }


  /* ============================================================
     POLE TEČEK. Kokonut UI mouse-effect-card.tsx

     NULOVÁ HUSTOTA POD OBSAHEM. Tečka se negeneruje tam, kde leží
     prvek z data-tecky-vynech: preview/check.js hledá nejtmavší pixel
     pod textem a tečka pod písmenem by ho posunula. Prořídnutí
     k okrajům je z předlohy (edgeFactor), jen obráceně: předloha řídne
     u kraje, appka řídne u obsahu.

     Odtlačování jen pod hover:hover a pointer:fine (na dotyku by se
     zaseklo na posledním doteku). */
  function tecky(el) {
    var krok = cti(el, 'data-krok', 16);
    var rodic = el.parentNode;
    if (!rodic) return;
    var vynech = el.getAttribute('data-tecky-vynech') || rodic.getAttribute('data-tecky-vynech') || '';

    function kresli() {
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      var zakazane = [];
      if (vynech) {
        [].slice.call(rodic.querySelectorAll(vynech)).forEach(function (o) {
          var b = o.getBoundingClientRect();
          zakazane.push({ x1: b.left - r.left - 8, y1: b.top - r.top - 8, x2: b.right - r.left + 8, y2: b.bottom - r.top + 8 });
        });
      }
      var kus = [];
      for (var y = krok / 2; y < r.height; y += krok) {
        for (var x = krok / 2; x < r.width; x += krok) {
          var uvnitr = false;
          for (var i = 0; i < zakazane.length; i++) {
            var z = zakazane[i];
            if (x >= z.x1 && x <= z.x2 && y >= z.y1 && y <= z.y2) { uvnitr = true; break; }
          }
          if (uvnitr) continue;
          // Prořídnutí k okrajům plochy: 0,3 az 0,5 krytí z předlohy.
          var o = [0.3, 0.4, 0.5][(Math.round(y / krok) + Math.round(x / krok)) % 3];
          kus.push('<i style="left:' + Math.round(x) + 'px;top:' + Math.round(y) + 'px;--o:' + o + '"></i>');
        }
      }
      el.innerHTML = kus.join('');
      return true;
    }

    /* TŘI POKUSY PO SNÍMKU, JAK TO UŽ UMÍ STŘÍDAČ SLOV.

       2. září, opravář, odložený návrh stavitele Systému. navesit()
       z app.js běží uvnitř vykresli(), tedy ve chvíli, kdy .view ještě
       nemá .on a je celá display: none; getBoundingClientRect v ní
       vrací nulu, kresli() se otočí na prázdno a jednou() si prvek
       odškrtne, takže se už nikdy nezopakuje. Naměřeno na sestavené
       appce: pole teček na obrazovce Knihovny mělo 0 teček, kdežto na
       Úvodu 190 a na Přihlášení 144, protože ty dvě byly zrovna vidět.

       Tři pokusy po snímku pokryjí obrazovku, na kterou se zrovna jde
       (ukáže se v témže kole vykreslení, týž postup jako zmerOkno()
       ve střídači slov o kus výš). Obrazovku, na kterou přijde řada
       až za minutu, nepokryjí, a přesně tak vypadla Knihovna: 0 teček
       proti 190 na Úvodu. Zbytek proto dokreslí ResizeObserver na
       rodiči, který se z nuly rozbalí přesně ve chvíli, kdy obrazovka
       dostane .on. IntersectionObserver se tu nehodí: ten mluví
       o průniku s oknem, a pole teček Knihovny leží hluboko pod
       ohybem (naměřeno: rodič 338 na 210 bodů, ale mimo okno 402 na
       874), takže by mlčel i na odkryté obrazovce. Kreslí se jednou,
       pak se pozorovatel odpojí. */
    function kresliAzPujde(pokus) {
      if (kresli()) return true;
      if (pokus < 3 && window.requestAnimationFrame) {
        window.requestAnimationFrame(function () { kresliAzPujde(pokus + 1); });
      }
      return false;
    }

    if (!kresliAzPujde(0) && window.ResizeObserver) {
      var hlidka = new ResizeObserver(function () {
        if (kresli()) hlidka.disconnect();
      });
      hlidka.observe(rodic);
    }

    if (!maUkazatel()) return;
    var body = null;
    var ceka = false;
    rodic.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      if (!body) body = [].slice.call(el.children);
      var r = el.getBoundingClientRect();
      var mx = e.clientX - r.left;
      var my = e.clientY - r.top;
      if (ceka) return;
      ceka = true;
      window.requestAnimationFrame(function () {
        ceka = false;
        body.forEach(function (t) {
          var tx = t.offsetLeft;
          var ty = t.offsetTop;
          var dx = tx - mx;
          var dy = ty - my;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d > 80 || d === 0) { t.style.removeProperty('--dx'); t.style.removeProperty('--dy'); return; }
          var sila = (1 - d / 80) * 20;
          t.style.setProperty('--dx', (dx / d * sila).toFixed(1) + 'px');
          t.style.setProperty('--dy', (dy / d * sila).toFixed(1) + 'px');
        });
      });
    });
    rodic.addEventListener('pointerleave', function () {
      if (!body) return;
      body.forEach(function (t) { t.style.removeProperty('--dx'); t.style.removeProperty('--dy'); });
    });
  }


  /* ============================================================
     KRESBA PRÁZDNÉHO STAVU. Kokonut UI background-paths.tsx 1.0.0

     Dvanáct sinusových cest v jednom tónu. Rozměr je v bodech
     (240 na 96 z viewBoxu), ne v procentech: kresba se nepočítá
     z šířky obalu. */
  function prazdnoKresba(svg) {
    var w = 240, h = 96;
    var cesty = [];
    for (var i = 0; i < 12; i++) {
      var faze = i * 0.2;
      var amp = 18 - i * 0.7;
      var d = [];
      for (var x = -w / 2; x <= w / 2; x += 10) {
        var t = x / w;
        var y = Math.sin(t * 3 * Math.PI + faze) * amp
              + Math.cos(t * 4 * Math.PI + faze) * amp * 0.4
              + Math.sin(t * 2 * Math.PI - faze) * amp * 0.3
              + (i - 5.5) * 3;
        d.push((d.length ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1));
      }
      cesty.push('<path d="' + d.join(' ') + '" stroke-width="' + (1 + i * 0.08).toFixed(2) + '"/>');
    }
    svg.innerHTML = cesty.join('');
  }


  /* ============================================================
     ZEM S PAPRSKY. Kokonut UI beams-background.tsx 1.0.0

     Dvanáct pruhů jednoho tónu, krytí strop 0,10 (data-kryti), canvas
     s blur 15 z CSS. rAF jede JEN když je dokument viditelný a JEN ve
     skle: v kůži Surface je jeden zdroj světla, tak se plátno schová.
     MutationObserver hlídá třídu na body, protože kůže se přepíná za
     běhu z Nastavení.

     Předloha má 30 pruhů; 12 je strop výkonu (riziko 1: 8 ms na snímek
     v klidu na telefonu). */
  function paprsky(el) {
    var ctx = el.getContext && el.getContext('2d');
    if (!ctx) return;
    var kryti = cti(el, 'data-kryti', 0.10);
    var pruhy = [];
    var bezi = false;
    var pozadavek = 0;

    function rozmer() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      el.width = Math.round(r.width * dpr);
      el.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    }

    function novy(i, w, h) {
      return {
        x: Math.random() * w * 1.5 - w * 0.25,
        y: h + Math.random() * h,
        w: 30 + Math.random() * 60,
        d: h * 2.5,
        uhel: -35 + Math.random() * 10,
        v: 0.6 + Math.random() * 1.2,
        o: 0.5 + Math.random() * 0.5,
        f: Math.random() * Math.PI * 2,
        fv: 0.02 + Math.random() * 0.03
      };
    }

    function noc() { return document.body.classList.contains('skin-noc'); }

    function snimek() {
      pozadavek = 0;
      if (!bezi) return;
      var r = el.getBoundingClientRect();
      var w = r.width, h = r.height;
      ctx.clearRect(0, 0, w, h);
      var sytost = noc() ? 30 : 40;
      var svetlost = noc() ? 40 : 70;
      for (var i = 0; i < pruhy.length; i++) {
        var p = pruhy[i];
        p.y -= p.v;
        p.f += p.fv;
        if (p.y + p.d < -h) pruhy[i] = novy(i, w, h);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.uhel * Math.PI / 180);
        var g = ctx.createLinearGradient(0, 0, 0, p.d);
        var a = kryti * p.o * (0.8 + Math.sin(p.f) * 0.2);
        var barva = 'hsla(210, ' + sytost + '%, ' + svetlost + '%, ';
        g.addColorStop(0, barva + '0)');
        g.addColorStop(0.1, barva + (a * 0.5).toFixed(3) + ')');
        g.addColorStop(0.4, barva + a.toFixed(3) + ')');
        g.addColorStop(0.6, barva + a.toFixed(3) + ')');
        g.addColorStop(0.9, barva + (a * 0.5).toFixed(3) + ')');
        g.addColorStop(1, barva + '0)');
        ctx.fillStyle = g;
        ctx.fillRect(-p.w / 2, 0, p.w, p.d);
        ctx.restore();
      }
      pozadavek = window.requestAnimationFrame(snimek);
    }

    function pust() {
      if (bezi) return;
      if (document.body.classList.contains('skin-den') || document.body.classList.contains('skin-noc')) return;
      if (document.visibilityState !== 'visible') return;
      if (!rozmer()) return;
      var r = el.getBoundingClientRect();
      if (!pruhy.length) {
        for (var i = 0; i < 12; i++) {
          var p = novy(i, r.width, r.height);
          p.y = Math.random() * r.height * 2;
          pruhy.push(p);
        }
      }
      el.hidden = false;
      bezi = true;
      pozadavek = window.requestAnimationFrame(snimek);
    }

    function stuj() {
      bezi = false;
      if (pozadavek) { window.cancelAnimationFrame(pozadavek); pozadavek = 0; }
    }

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') pust();
      else stuj();
    });
    if (window.MutationObserver) {
      new MutationObserver(function () {
        if (document.body.classList.contains('skin-den') || document.body.classList.contains('skin-noc')) { stuj(); el.hidden = true; }
        else pust();
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    }
    pust();
  }


  /* ============================================================
     HLAS. Kokonut UI ai-voice.tsx 1.0.0

     Nahrazuje P.vlna na Zápisu, ta zůstává jako záloha. Sada 48 hodnot
     je předlosovaná (viz VLNA nahoře): shoda.js měří tvar na bod. */
  function hlas(el) {
    var sloupky = [].slice.call(el.querySelectorAll('.q-hlas-sloupek'));
    sloupky.forEach(function (s, i) {
      s.style.setProperty('--i', String(i));
      s.style.setProperty('--v', String(VLNA[i % VLNA.length]));
    });
    var cas = el.querySelector('.q-hlas-cas');
    var veta = el.querySelector('.q-hlas-veta');
    var od = 0;
    var casovac = null;

    function tik() {
      if (!cas) return;
      var s = Math.floor((Date.now() - od) / 1000);
      cas.textContent = ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2);
    }

    return {
      start: function () {
        el.classList.add('nahrava');
        if (veta) veta.textContent = 'Listening';
        od = Date.now();
        tik();
        casovac = window.setInterval(tik, 1000);
      },
      stop: function () {
        el.classList.remove('nahrava');
        if (veta) veta.textContent = 'Stopped';
        if (casovac) { window.clearInterval(casovac); casovac = null; }
      }
    };
  }


  /* ============================================================
     NAVĚŠENÍ. Jediné místo, které zná mapu značka na rodinu. */
  var MAPA = [
    ['[data-psaci-pole]', 'psaciPole', psaciPole],
    ['[data-mysli]', 'mysli', function (el) { mysli(el); }],
    ['[data-stridac]', 'stridac', stridac],
    ['[data-preklop]', 'preklop', preklop],
    ['[data-stoh]', 'stoh', stoh],
    ['[data-kolotoc]', 'kolotoc', kolotoc],
    ['[data-prevod]', 'prevod', function (el) { prevod(el, null); }],
    ['[data-nahrani]', 'nahrani', nahrani],
    ['[data-podobizna-volba]', 'podobizna', podobiznaVolba],
    ['[data-sdileni]', 'sdileni', sdileni],
    ['[data-nastroje]', 'nastroje', nastroje],
    ['[data-tym-volic]', 'tymVolic', tymVolic],
    ['[data-reflektor]', 'reflektor', reflektor],
    ['[data-tecky]', 'tecky', tecky],
    ['.q-prazdno-kresba', 'prazdno', prazdnoKresba],
    ['[data-zem-paprsky], canvas.q-zem-paprsky', 'paprsky', paprsky],
    ['[data-hlas]', 'hlas', function (el) { hlas(el); }]
  ];

  /* Sdílecí řada je vnořená do vysunuté plochy. Escape ji zavře dřív,
     než dokumentový správce vrstev obslouží stejné Escape a zavře celou
     plochu pod ní. */
  window.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' && e.key !== 'Esc') return;
    var sdileni = e.target && e.target.closest
      ? e.target.closest('.q-sdileni[aria-expanded="true"]') : null;
    if (!sdileni) return;
    e.preventDefault();
    e.stopPropagation();
    sdileni.setAttribute('aria-expanded', 'false');
    sdileni.querySelectorAll('.q-sdileni-kus').forEach(function (tlacitko) {
      tlacitko.tabIndex = -1;
    });
    var hlavni = sdileni.querySelector('.q-sdileni-hlavni');
    if (hlavni) hlavni.focus();
  }, true);

  /* Deník čekání se sám nespouští: kroky zná modul, ne značka. Značka
     data-denik-cekani je tu proto, aby ho obrazovka našla, a chování
     dá Etalon.kokonut.denik(el, kroky). Totéž psací stroj a převod
     s daty. */

  function navesit(koren) {
    koren = koren || document;
    if (!koren.querySelectorAll) return;
    MAPA.forEach(function (r) {
      var prvky = [].slice.call(koren.querySelectorAll(r[0]));
      if (koren.nodeType === 1 && koren.matches && koren.matches(r[0])) prvky.unshift(koren);
      prvky.forEach(function (el) {
        if (!jednou(el, r[1])) return;
        try { r[2](el); } catch (e) { if (window.console) console.error('kokonut ' + r[1], e); }
      });
    });
  }

  Etalon.kokonut = {
    navesit: navesit,
    denik: denik,
    mysli: mysli,
    stridac: stridac,
    pise: pise,
    prevod: prevod,
    hlas: hlas,
    paprsky: paprsky,
    naplnKdo: naplnKdo
  };

  /* Pult (preview/knihovna.html) appku nemá, tak si navěšení pustí sám
     po načtení. V appce to dělá app.js po každém vykresli(). */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { navesit(document); });
  } else {
    navesit(document);
  }
})();
