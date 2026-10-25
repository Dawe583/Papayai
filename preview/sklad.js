/* ============================================================
   Papayai, sklad: data do Supabase a zpátky. Kroky 14 a 16 z okruhu
   Databáze, položka 8 z docs/16-backlog.md.

   Sourozenec preview/gh.js a preview/ucet.js, psaný stejně schválně:
   síť a fronta, ani jedna řádka, která by kreslila. Obrazovka nad tímhle
   souborem je preview/moduly/74-ucet.js, znamení preview/screens/
   34-prihlaseni.html.

   ROZHODNUTÍ, ZE KTERÉHO TO CELÉ PLYNE. Supabase je zdroj pravdy a
   IndexedDB zůstává plnohodnotnou místní kopií, takže appka jede dál i bez
   signálu. Je to potvrzené rozhodnutí z backlogu a nediskutuje se znovu.
   Prakticky to znamená, že se nikdy nečeká na server: zápis jde do dat
   okamžitě, do fronty spadne id, a odesílá se, až to jde.

   ============================================================
   MAPOVÁNÍ KOLEKCÍ NA TABULKY
   Opsané z tvaru, jaký záznamy v kódu DOOPRAVDY mají, ne z domněnky.
   Kde se tvar liší, je rozdíl vypsaný ve třetím sloupci a převod stojí
   v PREVOD níž.

   kolekce      tabulka      rozdíl proti tvaru v prohlížeči
   ------------------------------------------------------------
   klienti      klienti      sloupec zdrojUrl se v databázi jmenuje
                             zdrojurl, viz PAST S VELKÝMI PÍSMENY
   zakazky      zakazky      dalsiKrok -> dalsikrok; klient a termin
                             prázdné jdou jako NULL (cizí klíč a datum
                             prázdný řetězec neunesou); checklist je
                             v appce ŘETĚZEC s id šablony, sloupec je
                             jsonb s výchozím [], řetězec jsonb unese;
                             sloupec cenatyp se nevyplňuje, pole zaniklo
                             migrací 9
   platby       platby       zakazka prázdná jde jako NULL
   sliby        sliby        splneno je v appce PRAVDA/NEPRAVDA, sloupec
                             je datum, viz SLIBY níž
   zapisy       zapisy       cas je v appce milisekunda (Date.now()),
                             sloupec je timestamptz
   nabidky      nabidky      tabulka má jen id, kdo a data; zbytek
                             záznamu (klient, zakazka, cena, stav,
                             odeslano, odpoved, duvod, polozky) jde do
                             data jsonb, viz rozhodnutí 7 migrace 0001
   naklady      naklady      tabulka má jen id a data; nazev, castka
                             a perioda jdou do data jsonb
   rozhodnuti   rozhodnuti   tabulka má jen id a data; zakazka, co, proc,
                             zavrzeno a datum jdou do data jsonb
   checklisty   checklisty   beze zbytku, tvar sedí (migrace 0003)
   schuzky      schuzky      den je date, klient a cas jdou do data
                            jsonb (migrace 0013), protože sloupce
                            nemají a tvar se ještě ustálí
   sekvence     sekvence     klient, sablona a start mají sloupce,
                            kroky běhu jdou do data jsonb (migrace 0013)
   ------------------------------------------------------------
   nastavení    firma        jediný řádek id = 1. Firemní klíče
   (firemní                  zustatek, zustatekKdy, osobniOdber,
   část)                     danovyRezim, pausalniDan, rezerva a limitDPH
                             mají sloupce, jen malými písmeny;
                             limitDPHihned sloupec NEDOSTANE a jde do
                             firma.data.limitDPHihned, viz PAST S
                             limitDPHihned. Klíč tydenniStrop, který
                             zadání kroku 14 jmenuje, v datech neexistuje:
                             smazala ho migrace 10 s evidencí hodin.
                             Hodinovku škrtl David 20. srpna, maže ji
                             migrace 11 a její sloupec ve firmě ruší
                             migrace 0004; nahoru ani dolů proto
                             nechodí
   cenik        firma.cenik  pole položek ceníku, sloupec je jsonb
                             s výchozím [], tedy pole
   nastaveni    firma.data   mapa typ práce na cenu "od". Je to druhý
   .cenik       .cenikOd     ceník téhož jména a do sloupce cenik nemůže,
                             tam leží pole
   odlozene     firma.data   mapa id nálezu na { kdy, castka }
   Nalezy       .odlozene
                Nalezy
   radar        firma.data   { prijate, schovane }
                .radar
   nastaveni    profily      jen řádek PŘIHLÁŠENÉHO člověka, viz PROFILY
   .lide                     níž. Klíč jm se ve sloupci jmenuje jmeno,
                             klíč id se jmenuje clovek
   seoData      seodata      jeden řádek s id 'hlavni' a celou kolekcí
                            v JSONB sloupci data (migrace 0013).
                            Není to pole záznamů, takže nejede přes
                            KOLEKCE_NAHORU ani PREVOD: má vlastní
                            cestu jako firma, viz SEO DATA níž
   ------------------------------------------------------------
   NAHORU NEJDE VŮBEC:
   přístrojová část nastavení (skin, zvuk, plochy, zamek, svetlo,
   mikrofon, sloty, vypnute, probuzeno, uvidel, naselUpravy, ja),
   db.github (snímek patří tokenu na přístroji, viz hlavička gh.js)
   a db.zaznamy (evidence hodin zanikla migrací 10).
   Tabulky tym a nalezy se JEN ČTOU, appka do nich nikdy nepíše: píše
   do nich sběr svým vlastním klíčem a RLS z migrace 0001 to vynucuje.
   ============================================================

   PAST S VELKÝMI PÍSMENY VE JMÉNECH SLOUPCŮ. Migrace 0001 zakládá
   sloupce nezauvozovkované, tedy "zdrojUrl text", a PostgreSQL takové
   jméno sklopí na malá písmena. Sloupec se doopravdy jmenuje zdrojurl,
   a PostgREST porovnává klíče v JSONu se jmény sloupců přesně: klíč
   zdrojUrl by vrátil chybu. Týká se to devíti jmen: zdrojUrl, dalsiKrok,
   cenaTyp, zustatekKdy, osobniOdber, danovyRezim, pausalniDan, limitDPH
   a limitDPHihned. Schéma se tím nepřepisuje, protože v databázi UŽ BĚŽÍ;
   sklad se mu přizpůsobuje a rozdíl je zapsaný tady.

   NENÍ TO ÚVAHA, JE TO ZMĚŘENÉ na ostrém projektu 19. srpna, veřejným
   klíčem a bez přihlášení:
     GET /rest/v1/klienti?select=zdrojUrl  vrací 400 a hlášku
       'column klienti.zdrojUrl does not exist' s nápovědou
       'Perhaps you meant to reference the column "klienti.zdrojurl"'
     GET /rest/v1/klienti?select=zdrojurl  vrací 200 a prázdné pole
   Stejnou cestou se ověřilo všech jedenáct tabulek, do kterých sklad
   píše, sloupec po sloupci: klienti, zakazky, platby, sliby, zapisy,
   nabidky, naklady, rozhodnuti, checklisty, firma a profily vracejí
   nepřihlášenému 200 s prázdným polem, tedy RLS drží, a zápis vrací 401
   'new row violates row-level security policy'. RPC dalsi_cislo_faktury
   vrací nepřihlášenému 401 'permission denied for function'.

   PAST S limitDPHihned. Migrace 0001 mu dala sloupec boolean, nejspíš
   podle jména: "ihned" zní jako přepínač. V kódu je to ale ČÁSTKA,
   2 536 500 Kč, druhý limit obratu, po jehož překročení je člověk
   plátcem DPH okamžitě místo od dalšího roku (obratRok() v data.js
   porovnává obrat > ihned). Do boolean sloupce se to poslat nedá, takže
   hodnota jde do firma.data.limitDPHihned a sloupec zůstává nedotčený.
   Až se schéma bude měnit, patří tam numeric a hodnota se přestěhuje;
   psát schéma tady se nesmí, migrace 0001 až 0003 na ostrém projektu
   už běží.

   SLIBY. V appce je splneno PRAVDA nebo NEPRAVDA a den splnění drží
   vedlejší klíč splnenoKdy, který splnSlib() dopisuje. Sloupec je datum.
   Nahoru jde datum (splnenoKdy, a když chybí, dnešek) a do data jsonb
   se přidává PŮVODNÍ dvojice splneno a splnenoKdy. Je to jediné místo,
   kde se hodnota ukládá dvakrát, a má to důvod: sloupec musí zůstat
   datem, aby se nad ním dalo v SQL ptát, a slib splněný bez zapsaného
   dne (takový v datech je, přišel z importu) by se převodem přes datum
   vrátil dolů jako nesplněný. Ztratit odškrtnutý slib je horší než
   jeden klíč navíc v jsonb.

   PROFILY. Nahoru jde jedině řádek přihlášeného člověka. Klíč tabulky
   je uid, cizí klíč do auth.users, a uid ostatních lidí appka nezná ani
   znát nemá: nikdo jí ho neřekl a hádat se nedá. Dolů se čtou všechny
   řádky a doplňují se do nastaveni.lide podle sloupce clovek. Znamená to,
   že si jméno na GitHubu u kolegy nepřepíšu; přepíše si ho sám, ze svého
   přístroje, a mně to přijde dolů.

   PAST, KTERÁ TU STÁVALA, JE ZAVŘENÁ. Do vlny, která zrušila demo
   přepínač identity, neříkalo nastaveni.ja "kdo jsem přihlášený", ale
   "kdo u přístroje zrovna sedí", a ty dvě věci se rozcházely běžně:
   David půjčil telefon Maxovi a Max si přepnul medailon. Bez ošetření
   by se odeslala dvojice Davidovo uid a clovek 'max', tedy rozbitý most
   mezi Supabase a appkou; podle sloupce clovek přitom hledá adresu
   přihlášení mail_pro_prezdivku() z migrace 0002, takže by se David
   příště nepřihlásil svým jménem. Dnes se "kdo u přístroje sedí" čte
   z přihlášené relace (data.ja), takže se od přihlášeného účtu rozejít
   nemůže, ale hlídka zůstává: profil se odesílá JEDINĚ tehdy, když se
   řádek pro moje uid už stáhl a jeho clovek se rovná tomu operátorovi;
   jinak se mlčí.
   Dokud se profily ani jednou nestáhly, položka ve frontě počká, protože
   srovnání jde nejdřív nahoru a hned nato dolů, takže se to dozví
   v dalším kole.

   ŘÁDKY V profily NEZAKLÁDÁ APPKA. Kdo nemá řádek, ten se z appky
   nezaloží: uid vydává Supabase při zakládání účtu a účty se zakládají
   mimo appku (veřejná registrace je vypnutá, říká to i obrazovka
   Přihlášení). Je to totéž rozdělení jako u tabulek tym a nalezy, jen
   mírnější: profily se čtou i zapisují, ale zakládají se jinde.

  KONFLIKTY OSOBNÍCH ZÁZNAMŮ: compare-and-swap přes sloupec verze.
  Každý PATCH a měkké smazání vyžaduje verzi načtenou při posledním
  stažení. Server změní řádek jen při shodě a současně zapíše další verzi.
  Neshoda vrátí prázdný výsledek nebo HTTP 409; fronta zůstane uložená
  a přístroj konflikt nesmí slepě opakovat. Devatenáct osobních tabulek
  používá tuhle cestu; firemní nastavení, profil a SEO jsou oddělené.

   ČÍSLA DOKLADŮ. Číslo faktury vydává RPC dalsi_cislo_faktury ze
   sekvence v databázi, ne maximum plus jedna v prohlížeči. DŮSLEDEK:
   FAKTUROVAT BEZ SIGNÁLU PŘESTALO JÍT. Je to záměr z backlogu, ne
   nedopatření: jediné číslo dokladu dvakrát je účetní problém, faktura
   vystavená o hodinu později není. Zbytek appky offline zůstává celý.

   TICHO. Když window.Etalon.ucet chybí (sestavení bez ucet.js) nebo když
   token() vrátí prázdno, sklad neposílá nic a NIC NEHLÁSÍ. Nepřihlášený
   přístroj je legitimní stav, ne chyba, a hláška o nefungující
   synchronizaci na obrazovce někoho, kdo se nikdy přihlásit nechtěl, je
   šum. Odmítnutá odpověď serveru (ne mrtvá síť) se vypisuje do konzole,
   protože zaseknutá fronta, po které nikde není ani stopa, je horší.

   ============================================================
   CO JE ZMĚŘENÉ A CO NENÍ. Bez tohohle odstavce by se dalo číst, že
   synchronizace jede, a ona zatím jen stojí připravená.

   ZMĚŘENO PROTI OSTRÉMU SERVERU (19. srpna, veřejný klíč, bez
   přihlášení): existence všech jedenácti tabulek a jmen jejich sloupců,
   RLS na čtení i na zápis, odmítnutí RPC na číslo faktury, tvar hlavičky
   content-range u přesného počtu a filtr zmeneno=gte. Viz PAST S
   VELKÝMI PÍSMENY výš.

   ZMĚŘENO NAD SESTAVENOU APPKOU s napodobeninou serveru ve stránce,
   39 zkoušek: pořadí odesílání proti cizím klíčům, převody všech devíti
   kolekcí i firmy a profilu, měkké mazání, náhrobky, chování bez signálu
   a po návratu, přežití fronty přes restart prohlížeče, číslo faktury
   z RPC, záloha před stažením dolů, nabídka tří cest na obrazovce
   a samočinné odeslání do půl minuty.

   ZMĚŘENO NENÍ, A PROTO JE BRÁNA V app.js POŘÁD false: jediný zápis
   PŘIHLÁŠENÝM účtem proti ostrému Supabase. K tomu je potřeba heslo
   a to do repozitáře nepatří. Napodobenina není Supabase: nedokazuje
   chování upsertu s hlavičkou Prefer, ani že spouštěč dotkni_se přepíše
   zmeneno, ani skutečné politiky RLS pro přihlášeného. Až tenhle jeden
   krok proběhne na Davidově přístroji, přepne se BRANA na true a nic
   jiného se měnit nemusí.
   ============================================================ */

window.Etalon = window.Etalon || {};

(function () {
  'use strict';

  function U() { return window.Etalon.ucet || null; }
  function D() { return window.Etalon.data || null; }

  // Lhůta stejná jako v ucet.js a ze stejného důvodu: spojení, které se
  // ani neodmítne, ani neodpoví, by frontu zaseklo napořád.
  var LHUTA = 20000;

  // Nejvýš tolik řádků v jednom dotazu. Jeden nafouklý dotaz se dá
  // odmítnout na bráně a celá fronta pak stojí; po dávkách projde aspoň
  // část a zbytek zůstane ve frontě.
  var DAVKA = 200;

  // Odesílá se nejvýš jednou za tolik, viz zadání kroku 14. Stahuje se
  // řidčeji: cizí změna smí přijít o pár minut později, moje vlastní ne.
  //
  // TŘI VTEŘINY, NE TŘICET, OD VLNY 13. Do vlny 12 měla appka vlastní
  // kopii dat na disku, takže třicetivteřinové okno nic neohrožovalo:
  // co se nestihlo odeslat, leželo v IndexedDB a odešlo příště. Od
  // vlny 13 je jediná trvalá kopie databáze, a nezavřená karta je
  // jediné, co drží změnu naživu. Tik se proto zkrátil na nejmenší
  // hodnotu, která ještě dovolí psát: kdo píše do políčka, uloží za
  // sezení desítky změn a každá by jinak byla jeden požadavek.
  //
  // Fronta se stejně slévá: tik odešle, co v ní právě stojí, tedy
  // rychlé psaní skončí jedním požadavkem za tři vteřiny, ne jedním
  // za písmeno. Kdyby se šlo ještě níž, začne se posílat půl věty.
  var TIK = 3000;
  var STAHOVAT_PO = 300000;

  // Záloha před stažením databáze dolů. Do vlny 12 ležela v localStorage
  // pod etalon-sklad-zaloha. Od vlny 13 na disk obsah nesmí, a záloha
  // celého přístroje je obsah ze všeho nejvíc, takže bydlí v paměti
  // okna a s oknem zmizí.
  //
  // Slib obrazovky se tím zkrátil, ne zrušil: couvnout jde do konce
  // sezení, ne po restartu. Je to poctivá cena za to, že po appce
  // nezůstane na disku ani jeden zákazník, a hlavně: to, co se stažením
  // přepisuje, přišlo z databáze, takže původní stav je pořád nahoře.
  var zalohaVPameti = null;

  // ============================================================
  // NÁŘADÍ NA TVARY
  // ============================================================

  function retez(v) {
    return (v === undefined || v === null) ? '' : String(v);
  }

  /** Datum pro sloupec typu date. Prázdno je NULL, ne prázdný řetězec:
      ten datum neunese a PostgREST na něm vrátí 400. */
  function den(v) {
    var s = retez(v).trim();
    return s ? s : null;
  }

  function cislo(v) {
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  /** Cizí klíč. Prázdno je NULL: prázdný řetězec by hledal řádek s id ''
      a cizí klíč by to odmítl. */
  function odkaz(v) {
    var s = retez(v).trim();
    return s ? s : null;
  }

  function objekt(v) {
    return (v && typeof v === 'object' && !Array.isArray(v)) ? v : {};
  }

  /** Co se do sloupců nevešlo. Jde do data jsonb, aby pole, které někdo
      v appce přidá zítra, nezmizelo cestou nahoru. */
  function zbytek(z, klice) {
    var out = {};
    Object.keys(z || {}).forEach(function (k) {
      if (klice.indexOf(k) < 0) out[k] = z[k];
    });
    return out;
  }

  /** Doplnění klíčů z data jsonb zpátky do záznamu. Přepisuje schválně:
      jediné, co ve sloupci i v data leží současně, je splneno u slibů,
      a tam je pravda ta v data, viz SLIBY v hlavičce. */
  function sData(z, data) {
    var d = objekt(data);
    Object.keys(d).forEach(function (k) { z[k] = d[k]; });
    return z;
  }

  function dnesText() {
    var d = D();
    return d ? d.den(d.dnes()) : '';
  }

  // ============================================================
  // PŘEVOD KOLEKCÍ NA ŘÁDKY A ZPÁTKY
  //
  // Každá kolekce má nahoru() a dolu(). Píše se to takhle dlouho
  // schválně: obecný převod přes seznam jmen by byl kratší a nešlo by
  // z něj přečíst, co se kde liší, a rozdílů je devět.
  // ============================================================

  // Sloupec web z migrace 0012 je ověřený na serveru 8. 9. 2026.
  // Staré řádky mohou mít web pouze v data, proto čtení drží fallback.
  // Štítky a rozšíření CRM zůstávají v JSONB beze ztráty.
  var K_KLIENTI = ['id', 'jmeno', 'ico', 'kontakt', 'odkud', 'mesto',
                   'poznamka', 'prvni', 'zdroj', 'stav', 'zdrojUrl', 'web'];
  var K_ZAKAZKY = ['id', 'cislo', 'klient', 'nazev', 'typ', 'faze', 'cena',
                   'zaloha', 'termin', 'odhad', 'dalsiKrok', 'odkazy',
                   'checklist', 'historie', 'kdo'];
  var K_PLATBY = ['id', 'zakazka', 'cislo', 'castka', 'druh', 'vystaveno',
                  'splatnost', 'zaplaceno'];
  var K_SLIBY = ['id', 'text', 'komu', 'termin', 'splneno', 'kdo'];
  var K_ZAPISY = ['id', 'text', 'prepis', 'zdroj', 'vazba', 'navrh',
                  'zarazeno', 'cas', 'kdo'];
  var K_CHECKLISTY = ['id', 'nazev', 'polozky'];
  var K_SCHUZKY = ['id', 'den', 'nazev', 'kde'];
  var K_SEKVENCE = ['id', 'klient', 'sablona', 'nazev', 'start'];

  var PREVOD = {
    klienti: {
      nahoru: function (z) {
        return {
          id: z.id,
          jmeno: retez(z.jmeno),
          ico: retez(z.ico),
          kontakt: retez(z.kontakt),
          odkud: retez(z.odkud),
          mesto: retez(z.mesto),
          poznamka: retez(z.poznamka),
          prvni: den(z.prvni),
          zdroj: retez(z.zdroj),
          stav: retez(z.stav),
          // Malé u, viz PAST S VELKÝMI PÍSMENY v hlavičce.
          zdrojurl: retez(z.zdrojUrl),
          web: retez(z.web),
          data: zbytek(z, K_KLIENTI),
          smazano: false
        };
      },
      dolu: function (r) {
        var klient = sData({
          id: r.id,
          jmeno: retez(r.jmeno),
          ico: retez(r.ico),
          kontakt: retez(r.kontakt),
          odkud: retez(r.odkud),
          mesto: retez(r.mesto),
          poznamka: retez(r.poznamka),
          prvni: retez(r.prvni),
          zdroj: retez(r.zdroj),
          stav: retez(r.stav),
          zdrojUrl: retez(r.zdrojurl),
          web: retez(r.web)
        }, r.data);
        if (r.web || !objekt(r.data).web) klient.web = retez(r.web);
        return klient;
      }
    },

    zakazky: {
      nahoru: function (z) {
        return {
          id: z.id,
          cislo: retez(z.cislo),
          // Cizí klíč do klienti. Smazání karty klienta v appce zakázku
          // odváže (z.klient = ''), takže tady nikdy nestojí id, které
          // v klientech není; prázdno se převádí na NULL.
          klient: odkaz(z.klient),
          nazev: retez(z.nazev),
          typ: retez(z.typ),
          faze: cislo(z.faze),
          cena: cislo(z.cena),
          zaloha: cislo(z.zaloha),
          termin: den(z.termin),
          odhad: cislo(z.odhad),
          dalsikrok: retez(z.dalsiKrok),
          odkazy: Array.isArray(z.odkazy) ? z.odkazy : [],
          // Řetězec s id šablony, ne pole. Výchozí hodnota sloupce je []
          // a je proti kódu špatně, ale jsonb řetězec unese a opravovat
          // schéma odsud se nesmí, viz komentář v migraci 0003.
          checklist: retez(z.checklist),
          historie: Array.isArray(z.historie) ? z.historie : [],
          kdo: retez(z.kdo),
          data: zbytek(z, K_ZAKAZKY),
          smazano: false
        };
      },
      dolu: function (r) {
        return sData({
          id: r.id,
          cislo: retez(r.cislo),
          klient: retez(r.klient),
          nazev: retez(r.nazev),
          typ: retez(r.typ),
          faze: Number(r.faze) || 0,
          cena: Number(r.cena) || 0,
          zaloha: Number(r.zaloha) || 0,
          termin: retez(r.termin),
          odhad: Number(r.odhad) || 0,
          dalsiKrok: retez(r.dalsikrok),
          odkazy: Array.isArray(r.odkazy) ? r.odkazy : [],
          checklist: typeof r.checklist === 'string' ? r.checklist : '',
          historie: Array.isArray(r.historie) ? r.historie : [],
          kdo: retez(r.kdo)
        }, r.data);
      }
    },

    platby: {
      nahoru: function (z) {
        return {
          id: z.id,
          zakazka: odkaz(z.zakazka),
          cislo: retez(z.cislo),
          castka: cislo(z.castka),
          druh: retez(z.druh),
          vystaveno: den(z.vystaveno),
          splatnost: den(z.splatnost),
          zaplaceno: den(z.zaplaceno),
          data: zbytek(z, K_PLATBY),
          smazano: false
        };
      },
      dolu: function (r) {
        return sData({
          id: r.id,
          zakazka: r.zakazka || null,
          cislo: retez(r.cislo),
          castka: Number(r.castka) || 0,
          druh: retez(r.druh),
          vystaveno: retez(r.vystaveno),
          splatnost: retez(r.splatnost),
          // null, ne prázdný řetězec: nezaplaceno je v datech appky
          // psané jako null a zaplat() to tak čte.
          zaplaceno: r.zaplaceno || null
        }, r.data);
      }
    },

    sliby: {
      nahoru: function (z) {
        var doplneno = zbytek(z, K_SLIBY);
        // Původní dvojice do jsonb, viz SLIBY v hlavičce. Bez ní by se
        // slib splněný bez zapsaného dne vrátil dolů jako nesplněný.
        doplneno.splneno = !!z.splneno;
        return {
          id: z.id,
          text: retez(z.text),
          komu: retez(z.komu),
          termin: den(z.termin),
          splneno: z.splneno ? (den(z.splnenoKdy) || dnesText()) : null,
          kdo: retez(z.kdo),
          data: doplneno,
          smazano: false
        };
      },
      dolu: function (r) {
        return sData({
          id: r.id,
          text: retez(r.text),
          komu: r.komu || null,
          termin: retez(r.termin),
          splneno: !!r.splneno,
          splnenoKdy: retez(r.splneno),
          kdo: retez(r.kdo)
        }, r.data);
      }
    },

    zapisy: {
      nahoru: function (z) {
        var ms = Number(z.cas);
        return {
          id: z.id,
          text: retez(z.text),
          prepis: retez(z.prepis),
          zdroj: retez(z.zdroj),
          vazba: retez(z.vazba),
          navrh: retez(z.navrh),
          zarazeno: !!z.zarazeno,
          // Milisekunda na timestamptz. Cesta tam a zpátky je přesná na
          // milisekundu, ISO 8601 ji nese celou.
          cas: isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : null,
          kdo: retez(z.kdo),
          data: zbytek(z, K_ZAPISY),
          smazano: false
        };
      },
      dolu: function (r) {
        var ms = r.cas ? Date.parse(r.cas) : 0;
        return sData({
          id: r.id,
          text: retez(r.text),
          prepis: retez(r.prepis),
          zdroj: retez(r.zdroj),
          vazba: r.vazba || null,
          navrh: r.navrh || null,
          zarazeno: !!r.zarazeno,
          cas: isFinite(ms) ? ms : 0,
          kdo: retez(r.kdo)
        }, r.data);
      }
    },

    // Tři tabulky, kterým se tvar z kódu doložit nedal, takže mají jen
    // id (a nabídky navíc kdo) a zbytek leží v data jsonb. Rozhodnutí 7
    // z hlavičky migrace 0001. Až se tvar ustálí, dostanou sloupce
    // a tenhle převod se rozepíše jako ostatní.
    nabidky: {
      nahoru: function (z) {
        return {
          id: z.id, kdo: retez(z.kdo),
          data: zbytek(z, ['id', 'kdo']), smazano: false
        };
      },
      dolu: function (r) { return sData({ id: r.id, kdo: retez(r.kdo) }, r.data); }
    },

    naklady: {
      nahoru: function (z) {
        return { id: z.id, data: zbytek(z, ['id']), smazano: false };
      },
      dolu: function (r) { return sData({ id: r.id }, r.data); }
    },

    rozhodnuti: {
      nahoru: function (z) {
        return { id: z.id, data: zbytek(z, ['id']), smazano: false };
      },
      dolu: function (r) { return sData({ id: r.id }, r.data); }
    },

    checklisty: {
      nahoru: function (z) {
        return {
          id: z.id,
          nazev: retez(z.nazev),
          polozky: Array.isArray(z.polozky) ? z.polozky : [],
          data: zbytek(z, K_CHECKLISTY),
          smazano: false
        };
      },
      dolu: function (r) {
        return sData({
          id: r.id,
          nazev: retez(r.nazev),
          polozky: Array.isArray(r.polozky) ? r.polozky : []
        }, r.data);
      }
    },

    // Vlna 17. Obě kolekce mají sloupce jen na to, co se dotazuje
    // v SQL (klient, den, start), zbytek záznamu jde do data jsonb
    // jako u nabídek: tvar se ještě může hnout a jsonb ho unese
    // beze ztráty. Kdyby se jednou rozepsal jako klienti, patří
    // sem převod po klíčích a výčet v K_SCHUZKY.
    schuzky: {
      nahoru: function (z) {
        return {
          id: z.id,
          den: den(z.den),
          nazev: retez(z.nazev),
          kde: retez(z.kde),
          data: zbytek(z, K_SCHUZKY),
          smazano: false
        };
      },
      dolu: function (r) {
        return sData({
          id: r.id,
          den: retez(r.den),
          nazev: retez(r.nazev),
          kde: retez(r.kde)
        }, r.data);
      }
    },

    sekvence: {
      nahoru: function (z) {
        return {
          id: z.id,
          klient: odkaz(z.klient),
          sablona: retez(z.sablona),
          nazev: retez(z.nazev),
          start: den(z.start),
          data: zbytek(z, K_SEKVENCE),
          smazano: false
        };
      },
      dolu: function (r) {
        return sData({
          id: r.id,
          klient: r.klient || null,
          sablona: retez(r.sablona),
          nazev: retez(r.nazev),
          start: retez(r.start)
        }, r.data);
      }
    }
  };

  /* SEDM BUSINESS KOLEKCI SE PREVADI STROJEM, NE RUCNE.

     PREVOD vys je mapa rucne psanych prevodniku a kazdy z nich je
     nekolik desitek radku. Pro sedm kolekci z vlny 15 (kontakty,
     smlouvy, majetek, ukoly, cesty, predplatne, objednavky) by to bylo
     dalsich asi 350 radku, ktere neříkají nic, co uz nestoji jinde:
     data.js drzi SLOUPCE_NAHORU, tedy pro kazdou kolekci seznam
     sloupcu s typem, a je to TYZ seznam, proti kteremu se overovaly
     migrace 0007 a 0008. Druha kopie toho seznamu tady by se s prvni
     rozesla v den, kdy nekdo prida sloupec, a rozesla by se TISE:
     chybejici sloupec se neodesle a nikde to nespadne.

     DOKUD TU TY PREVODNIKY NEBYLY, prihlaseny pristroj na
     PREVOD[kolekce].nahoru SPADL, protoze KOLEKCE_NAHORU uz tech sedm
     jmen obsahuje. Zaznam se sice zapsal do fronty, ale neodesel.

     Popis sloupce je {s: jmeno sloupce, p: jmeno pole v appce kdyz se
     lisi, t: typ}. Typ rika, cim se hodnota projde: cislo, den, odkaz
     (cizi klic, prazdny retezec je null), ano (boolean), text.

     Male pismeno ve jmene sloupce je zamer, ne preklep: viz PAST
     S VELKYMI PISMENY v hlavicce souboru. Postgres jmena bez uvozovek
     sklada na mala pismena, takze se sloupec musi hledat malym.

     Rucne psane prevodniky vys se timhle NEPREPISUJI: bezi jen pro
     jmena, ktera v SLOUPCE_NAHORU stoji, a tam zadna stara kolekce
     neni. */
  (function stroj() {
    var popisy = (D() && D().SLOUPCE_NAHORU) || {};
    /* Prazdno tady znamena, ze sklad.js bezel driv nez data.js. Dnes
       to nenastane (sestaveni je sklada v poradi data.js, sklad.js, viz
       preview/build.py), ale kdyby to nekdo prehodil, sedm kolekci by
       zustalo bez prevodniku a odesilani by spadlo az u uzivatele.
       Mlceni je tu ta horsi varianta, tak se to rekne nahlas. */
    if (!Object.keys(popisy).length) {
      console.error('sklad.js: SLOUPCE_NAHORU nejsou k dispozici, sedm ' +
        'business kolekci zustane bez prevodniku. Poradi skriptu v build.py.');
      return;
    }
    function nahoruHodnota(v, t) {
      if (t === 'cislo') return cislo(v);
      if (t === 'den') return den(v);
      if (t === 'odkaz') return odkaz(v);
      if (t === 'ano') return !!v;
      return retez(v);
    }
    function doluHodnota(v, t) {
      if (t === 'cislo') return Number(v) || 0;
      if (t === 'ano') return !!v;
      return (v === null || v === undefined) ? '' : v;
    }
    Object.keys(popisy).forEach(function (kolekce) {
      var popis = popisy[kolekce];
      // Klice, ktere maji svuj sloupec. Zbytek pole zaznamu jde do
      // data, at appka nesmaze, cemu server nerozumi.
      var klice = ['id', 'verze'].concat(popis.map(function (x) { return x.p || x.s; }));
      PREVOD[kolekce] = {
        nahoru: function (z) {
          var r = { id: z.id, verze: Number.isInteger(z.verze) ? z.verze : 0,
            data: zbytek(z, klice), smazano: false };
          popis.forEach(function (x) {
            r[x.s.toLowerCase()] = nahoruHodnota(z[x.p || x.s], x.t);
          });
          return r;
        },
        dolu: function (r) {
          var z = { id: r.id };
          popis.forEach(function (x) {
            z[x.p || x.s] = doluHodnota(r[x.s.toLowerCase()], x.t);
          });
          z = sData(z, r.data);
          z.verze = Number.isInteger(r.verze) ? r.verze : 0;
          return z;
        }
      };
    });
  })();

  // li_* is a shared queue protocol. Its JSON and array columns must remain
  // SQL columns; flattening them into data made the helper lose message text.
  var liServer = Object.create(null);
  var LI_NAVIC = {
    li_accounts: ['segments'],
    li_targets: ['keywords', 'regions', 'nace_prefixes', 'countries'],
    li_companies: [], li_leads: [], li_jobs: ['payload']
  };
  var LI_CTENI = ['created_at', 'zmeneno', 'owner_user_id', 'worker_seen_at',
    'worker_status', 'claim_token', 'lease_expires_at', 'started_at', 'finished_at',
    'attempts', 'last_error', 'invited_at', 'accepted_at', 'last_msg_at', 'replied_at',
    'reserved_at', 'delivery_started_at', 'checkpoint_until', 'dispatch_started_at', 'dispatch_outcome'];
  Object.keys(LI_NAVIC).forEach(function (kolekce) {
    var popis = D().SLOUPCE_NAHORU[kolekce];
    var sloupce = popis.map(function (x) { return x.s; }).concat(LI_NAVIC[kolekce]);
    PREVOD[kolekce] = {
      nahoru: function (z) {
        var r = { id: z.id, data: Object.assign({}, objekt(z.data)), smazano: false };
        popis.forEach(function (x) {
          var v = z[x.s];
          // Preserve SQL defaults on new rows.
          if (v === undefined) return;
          r[x.s] = x.t === 'ano' ? !!v : x.t === 'cislo' ? cislo(v) :
            (x.t === 'den' || x.t === 'odkaz') ? odkaz(v) : retez(v);
        });
        LI_NAVIC[kolekce].forEach(function (k) {
          if (z[k] !== undefined) r[k] = k === 'payload' ? objekt(z[k]) :
            (Array.isArray(z[k]) ? z[k].map(String) : []);
        });
        Object.keys(z).forEach(function (k) {
          if (['id', 'data', 'smazano'].concat(sloupce, LI_CTENI).indexOf(k) < 0) r.data[k] = z[k];
        });
        return r;
      },
      dolu: function (r) {
        var z = { id: r.id, data: Object.assign({}, objekt(r.data)) };
        // Recover the nested data shape written by the old generic converter.
        if (z.data.data && typeof z.data.data === 'object') {
          z.data = Object.assign({}, z.data, z.data.data); delete z.data.data;
        }
        sloupce.concat(LI_CTENI).forEach(function (k) {
          if (r[k] !== undefined) z[k] = r[k];
        });
        LI_NAVIC[kolekce].forEach(function (k) {
          if (z.data[k] !== undefined && (z[k] === undefined ||
              (k === 'payload' && !Object.keys(objekt(z[k])).length))) z[k] = z.data[k];
          delete z.data[k];
        });
        liServer[kolekce + '/' + r.id] = JSON.parse(JSON.stringify(r));
        return z;
      }
    };
  });


  // Verze patří do SQL sloupce, ne do jsonb `data`. Jeden wrapper pokrývá
  // všech 19 osobních převodníků včetně ručně psaných a generovaných.
  D().KOLEKCE_NAHORU.forEach(function (kolekce) {
    var prevod = PREVOD[kolekce];
    var nahoru = prevod.nahoru;
    var dolu = prevod.dolu;
    prevod.nahoru = function (z) {
      var radek = nahoru(z);
      radek.verze = Number.isInteger(z.verze) ? z.verze : 0;
      if (radek.data && Object.prototype.hasOwnProperty.call(radek.data, 'verze')) {
        delete radek.data.verze;
      }
      return radek;
    };
    prevod.dolu = function (r) {
      var zaznam = dolu(r);
      zaznam.verze = Number.isInteger(r.verze) ? r.verze : 0;
      return zaznam;
    };
  });

  /** Firemní řádek. Jeden jediný, id = 1, viz migrace 0001. */
  function firmaNahoru(d) {
    var n = objekt(d.nastaveni);
    return {
      id: 1,
      zustatek: cislo(n.zustatek),
      zustatekkdy: den(n.zustatekKdy),
      osobniodber: cislo(n.osobniOdber),
      danovyrezim: retez(n.danovyRezim),
      pausalnidan: cislo(n.pausalniDan),
      rezerva: cislo(n.rezerva),
      limitdph: cislo(n.limitDPH),
      limitdphihnedcastka: cislo(n.limitDPHihned),
      // Sloupec dphplatce stoji ve firme od migrace 0009 a do teto vlny
      // ho nikdo nevyplnil, protoze prepinac rezimu DPH byl jen na
      // displeji. Od vlny 16 se z nej pocita odvod i runway, takze musi
      // jit nahoru: jinak by mel kazdy pristroj vlastni danovy rezim.
      dphplatce: !!n.dphPlatce,
      // limitdphihned se nevyplňuje, sloupec je boolean a hodnota je
      // částka. Viz PAST S limitDPHihned v hlavičce.
      cenik: Array.isArray(d.cenik) ? d.cenik : [],
      data: {
        odlozeneNalezy: objekt(d.odlozeneNalezy),
        radar: objekt(d.radar),
        cenikOd: objekt(n.cenik),
        limitDPHihned: cislo(n.limitDPHihned),
        // Sazba a obdobi vlastni sloupec nemaji (migrace 0009 pridala
        // jen dphplatce), tak jdou do data. Pridavat kvuli dvema
        // hodnotam dva sloupce by byla migrace navic za nic.
        dphSazba: cislo(n.dphSazba),
        dphObdobi: retez(n.dphObdobi),
        vypnutaPravidla: Array.isArray(n.vypnutaPravidla) ? n.vypnutaPravidla.slice() : []
      }
    };
  }

  /** Firemní řádek do dat. Sahá VÝHRADNĚ na firemní klíče: kdyby sáhl
      na celé nastavení, přepsal by si Max Davidovi vzhled a lištu, což
      je přesně to, co zakazuje rozhodnutí 5 migrace 0001. */
  function firmaDolu(d, r) {
    var n = d.nastaveni = objekt(d.nastaveni);
    var data = objekt(r.data);
    function dej(klic, hodnota) {
      if (hodnota !== null && hodnota !== undefined) n[klic] = hodnota;
    }
    dej('zustatek', cislo(r.zustatek));
    if (r.zustatekkdy !== undefined) n.zustatekKdy = retez(r.zustatekkdy);
    dej('osobniOdber', cislo(r.osobniodber));
    if (r.danovyrezim) n.danovyRezim = retez(r.danovyrezim);
    dej('pausalniDan', cislo(r.pausalnidan));
    dej('rezerva', cislo(r.rezerva));
    dej('limitDPH', cislo(r.limitdph));
    if (r.limitdphihnedcastka !== undefined && r.limitdphihnedcastka !== null) {
      dej('limitDPHihned', cislo(r.limitdphihnedcastka));
    } else {
      dej('limitDPHihned', cislo(data.limitDPHihned));
    }
    // Rezim DPH ma vlastni sloupec, sazba a obdobi jsou v data.
    // undefined znamena "server o tom nic nerika", a to se nesmi
    // prepsat na false: prepinac by se pri kazdem stazeni sam vypnul.
    if (r.dphplatce !== undefined && r.dphplatce !== null) n.dphPlatce = !!r.dphplatce;
    if (data.dphSazba) n.dphSazba = cislo(data.dphSazba);
    if (data.dphObdobi) n.dphObdobi = retez(data.dphObdobi);
    if (Array.isArray(data.vypnutaPravidla)) n.vypnutaPravidla = data.vypnutaPravidla.slice();
    if (Array.isArray(r.cenik)) d.cenik = r.cenik;
    if (data.cenikOd) n.cenik = objekt(data.cenikOd);
    if (data.odlozeneNalezy) d.odlozeneNalezy = objekt(data.odlozeneNalezy);
    if (data.radar) {
      var rr = objekt(data.radar);
      d.radar = { prijate: objekt(rr.prijate), schovane: objekt(rr.schovane) };
    }
  }

  // ============================================================
  // SEO DATA, vlna 17
  //
  // Jeden řádek seodata s id 'hlavni' a celou kolekcí v JSONB sloupci
  // data (migrace 0013). Cesta je stejná jako firma: jeden objekt,
  // ne pole záznamů, takže nejede přes KOLEKCE_NAHORU ani PREVOD.
  // Data.js drží frontu pod kolekcí 'seoData' s id 'hlavni' (otiskSeo
  // proti stínu _seo), tady se jen odesílá a stahuje.
  //
  // Tvar db.seoData se smí lišit: prázdné osivo drží [], radar prvním
  // zápisem udělá objekt. JSONB sloupec unese obojí, takže se nic
  // nenormalizuje a putuje tam a zpátky přesně to, co v přístroji leží.
  // ============================================================

  function seoNahoru(d) {
    return { id: 'hlavni', data: (d && d.seoData) || {}, smazano: false };
  }

  function seoDolu(d, r) {
    d.seoData = (r && r.data !== undefined && r.data !== null) ? r.data : {};
  }

  // Kdo jsem podle databáze, tedy sloupec clovek u řádku s mým uid.
  // undefined znamená "profily se ještě ani jednou nestáhly", prázdný
  // řetězec "stáhly a řádek pro moje uid tam není". Rozdíl je podstatný:
  // v prvním případě se čeká, ve druhém se mlčí natrvalo. Neukládá se,
  // po restartu se to zjistí prvním stažením.
  var mujClovek;

  /** Můj profil nahoru. Jen můj, a jen když je jistota, že u přístroje
      sedí ten, komu profil patří. Proč tahle podmínka, stojí v oddílu
      PROFILY v hlavičce; bez ní se rozbije přihlášení přezdívkou. */
  function profilNahoru(d) {
    var u = U();
    var uid = u ? u.kdo().uid : '';
    if (!uid) return null;
    var n = objekt(d.nastaveni);
    // Kdo jsem = přihlášený operátor. data.ja() čte relaci z ucet.js,
    // nikdy uložené nastaveni.ja: demo přepínač identity je pryč, takže
    // "kdo u přístroje sedí" a "kdo je přihlášený" se nemůžou rozejít
    // a past z hlavičky se tím zavírá.
    var kdo = D() ? D().ja() : '';
    if (!mujClovek || mujClovek !== kdo) return null;
    var muj = null;
    (Array.isArray(n.lide) ? n.lide : []).forEach(function (c) {
      if (c && c.id === kdo) muj = c;
    });
    if (!muj) return null;
    // jm v appce, jmeno ve sloupci; id v appce, clovek ve sloupci.
    return { uid: uid, clovek: retez(muj.id), jmeno: retez(muj.jm), gh: retez(muj.gh) };
  }

  /** Profily dolů. Doplňuje se do seznamu lidí podle sloupce clovek,
      nikdy se nic nemaže: člověk, který v databázi profil ještě nemá,
      v appce být musí, jinak by mu zmizely zakázky z pohledu Všichni. */
  function profilyDolu(d, radky) {
    var n = d.nastaveni = objekt(d.nastaveni);
    // Zjištění, kdo jsem podle databáze. Zapisuje se i tehdy, když se
    // v seznamu lidí nic nemění: je to jediné místo, kde se to dá zjistit,
    // a stojí na tom, jestli se smí odeslat profil nahoru.
    var u = U();
    var uid = u ? u.kdo().uid : '';
    mujClovek = '';
    radky.forEach(function (r) {
      if (r && uid && r.uid === uid) mujClovek = retez(r.clovek);
    });
    if (!Array.isArray(n.lide)) return;
    radky.forEach(function (r) {
      if (!r || !r.clovek) return;
      var byl = null;
      n.lide.forEach(function (c) { if (c && c.id === r.clovek) byl = c; });
      if (!byl) { n.lide.push({ id: r.clovek, jm: retez(r.jmeno), gh: retez(r.gh) }); return; }
      if (r.jmeno) byl.jm = retez(r.jmeno);
      byl.gh = retez(r.gh);
    });
  }

  // ============================================================
  // SÍŤ
  // ============================================================

  /** Běží appka po síti? Jen file: je mimo síť, jak v ucet.js.

      Vlastní schéma obalu (papayai://local) síť má: změřeno
      25. září 2026 na simulátoru iPad Pro 11, stránka podaná pod
      vlastním schématem bez potíží načetla report z Supabase. Tato
      závora do téhož dne synci dat v obalu na iOS vypínala. */
  function poSiti() {
    return location.protocol !== 'file:';
  }

  /** Je přístroj svázaný s databází? Ptá se trezoru, ne sítě.

      Ptá se i na adresu a klíč, ne jenom na token. Sestavení, ve kterém
      ucet.js je, ale tyhle dvě funkce nemá, je legitimní stav (starší
      soubor, sloučení, které je zahodilo) a sklad na něm musí MLČET,
      ne spadnout uprostřed prvního dotazu. Zápis do dat by to nepoložilo,
      ten na skladu nevisí a frontu si plní data.js sama, ale položilo by
      to fakturaci a nabídku prvního srovnání, a to bez jediného slova
      o tom proč. */
  function vazany() {
    var u = U();
    if (!u || typeof u.adresa !== 'function' || typeof u.klic !== 'function') return false;
    return !!(u.mam() && u.token());
  }

  function chybaSite(e) {
    var x = new Error(e && e.name === 'AbortError'
      ? 'Server se neozval do dvaceti vteřin.'
      : 'Na server se nedá dosáhnout.');
    x.sit = true;
    return x;
  }

  /** Jeden dotaz na PostgREST. Splní se { stav, telo, hlavicky }, odmítne
      se jedině chybou sítě nebo lhůty (ta nese .sit = true). Odpověď
      serveru, i odmítavá, je splnění: rozdíl mezi "nedosáhl jsem" a
      "server mě odmítl" drží celé chování bez signálu, stejně jako
      v ucet.js. */
  var relaceGenerace = 0, pozadavky = new Set();
  function epoch() {
    var u = U();
    return String(u && u.epoch ? u.epoch() : '') + ':' + relaceGenerace;
  }
  function hlidejRelaci(zacatek) {
    if (epoch() !== zacatek) {
      var e = new Error('Session changed. Pending operation was cancelled.');
      e.kod = 'session_changed';
      e.sit = true;
      throw e;
    }
  }
  function resetRelace() {
    relaceGenerace++;
    pozadavky.forEach(function (r) { r.abort(); });
    pozadavky.clear();
    bezi = false;
    prvniBezi = false;
    posledniStazeni = 0;
    posledniPotiz = '';
    mujClovek = undefined;
    zalohaVPameti = null;
    doruceni = 'idle';
    odesilani = null;
  }

  function dotaz(zpusob, cesta, telo, navic) {
    var zacatek = epoch();
    var u = U();
    if (!u) return Promise.reject(chybaSite(null));
    var hlavy = {
      apikey: u.klic(),
      Authorization: 'Bearer ' + u.token(),
      'Content-Type': 'application/json'
    };
    if (navic) Object.keys(navic).forEach(function (k) { hlavy[k] = navic[k]; });

    var rizeni = new AbortController();
    pozadavky.add(rizeni);
    var casovac = setTimeout(function () { rizeni.abort(); }, LHUTA);
    var volba = {
      method: zpusob,
      headers: hlavy,
      signal: rizeni.signal,
      cache: 'no-store',
      redirect: 'error'
    };
    if (telo !== undefined && telo !== null) volba.body = JSON.stringify(telo);

    return fetch(u.adresa() + cesta, volba).then(function (o) {
      clearTimeout(casovac);
      return o.text().then(function (syrove) {
        pozadavky.delete(rizeni);
        hlidejRelaci(zacatek);
        var t = null;
        try { t = syrove ? JSON.parse(syrove) : null; } catch (e) { t = null; }
        return { stav: o.status, ok: o.ok, telo: t, hlavicky: o.headers };
      }, function (e) {
        pozadavky.delete(rizeni);
        hlidejRelaci(zacatek);
        // Headers are not an ACK. A lost body is a transport failure; the
        // existing write guard must retain unknown_commit and refuse replay.
        throw chybaSite(e);
      });
    }, function (e) {
      clearTimeout(casovac);
      pozadavky.delete(rizeni);
      hlidejRelaci(zacatek);
      throw chybaSite(e);
    });
  }

  /** Dotaz, který si po vypršelém přístupovém tokenu jednou sáhne pro
      nový. Token platí hodinu, appka běží dýl, a bez tohohle by se fronta
      po hodině zasekla na 401 a nikdo by nevěděl proč. */
  function sPodpisem(zpusob, cesta, telo, navic, ocekavane) {
    var zacatek = epoch();
    var radky = Array.isArray(telo) ? telo : ocekavane;
    var klic = cesta.split('?')[0] === '/rest/v1/profily' ? 'uid' : 'id';
    var ids = radky && radky.map(function (r) { return String(r[klic]); });
    function nejiste() {
      var e = new Error('Save outcome is unknown. Keep this tab open and verify the server record before retrying.');
      e.kod = 'unknown_commit';
      doruceni = 'unknown';
      posledniPotiz = e.message;
      return e;
    }
    if (ids && doruceni === 'unknown') return Promise.reject(nejiste());
    return dotaz(zpusob, cesta, telo, navic).then(function (o) {
      hlidejRelaci(zacatek);
      if (o.stav !== 401) return o;
      hlidejRelaci(zacatek);
      var u = U();
      if (!u || typeof u.obnov !== 'function') return o;
      return u.obnov().then(function (v) {
        hlidejRelaci(zacatek);
        if (v !== 'ok') return o;
        return dotaz(zpusob, cesta, telo, navic);
      });
    }).then(function (o) {
      hlidejRelaci(zacatek);
      if (o.stav === 409 || (ids && o.ok && /[?&]verze=eq\./.test(cesta) && (!Array.isArray(o.telo) || !o.telo.length))) {
        var e = new Error('This record changed on another device. Copy local changes before reloading.');
        e.kod = 'konflikt';
        e.stav = 409;
        doruceni = 'conflict';
        throw e;
      }
      if (ids && o.ok) {
        var prijate = Array.isArray(o.telo) ? o.telo.map(function (r) { return r && String(r[klic]); }) : [];
        if (prijate.length !== ids.length || new Set(prijate).size !== ids.length ||
            ids.some(function (id) { return prijate.indexOf(id) < 0; })) throw nejiste();
      }
      return o;
    }, function (e) {
      hlidejRelaci(zacatek);
      // A transport failure cannot tell whether PostgREST committed. Never
      // replay a blind upsert: another device may already have edited it.
      if (ids && e && e.sit) throw nejiste();
      throw e;
    });
  }

  /** Sliby jeden za druhým. Naráz by to bylo rychlejší, jenže cizí klíče
      vyžadují pořadí (klient dřív než jeho zakázka) a souběžné dávky ho
      nedrží. Týž vzor jako poRade() v gh.js. */
  function poRade(pole, prace) {
    var ven = [], zacatek = epoch();
    return pole.reduce(function (retez_, kus, i) {
      return retez_.then(function () {
        hlidejRelaci(zacatek);
        return prace(kus, i).then(function (v) { hlidejRelaci(zacatek); ven.push(v); });
      });
    }, Promise.resolve()).then(function () { hlidejRelaci(zacatek); return ven; });
  }

  function naDavky(pole) {
    var out = [];
    for (var i = 0; i < pole.length; i += DAVKA) out.push(pole.slice(i, i + DAVKA));
    return out;
  }

  /** Česká věta z odmítnuté odpovědi. Serverová hláška se člověku
      neopisuje, stejné pravidlo jako v ucet.js. Ani konzole nesmí
      dostat celé tělo; diagnostika drží jen řízený text a HTTP stav. */
  function vetaZeStavu(o, co) {
    if (o.stav === 401 || o.stav === 403) {
      return 'Databáze přihlášení odmítla. Přihlas se znovu.';
    }
    if (o.stav === 409) return 'Server odmítl ' + co + ': záznam se srazil s jiným.';
    if (o.stav >= 500) return 'Server má potíže. Zkusí se to za chvíli znovu.';
    return 'Server odmítl ' + co + ' (' + o.stav + ').';
  }

  // ============================================================
  // ODESLÁNÍ FRONTY
  // ============================================================

  var bezi = false;
  var posledniStazeni = 0;
  var posledniPotiz = '';
  var doruceni = 'idle';
  var odesilani = null;
  var posledniOdeslana = null;
  function potiz() { return posledniPotiz; }

  /** Řádky pro položky fronty jedné kolekce. Vrací { radky, hotove },
      kde hotove jsou položky, které se do dotazu dostaly. Záznam, který
      mezitím v datech zmizel bez náhrobku, řádek nedostane, ale z fronty
      se uklidí taky: jinak by v ní stál napořád a fronta by se nikdy
      nevyprázdnila. */
  function radkyPro(kolekce, polozky) {
    var d = D();
    var prevod = PREVOD[kolekce];
    var mapa = {};
    (Array.isArray(d.db[kolekce]) ? d.db[kolekce] : []).forEach(function (z) {
      if (z && z.id) mapa[z.id] = z;
    });
    var radky = [];
    var hotove = [];
    polozky.forEach(function (p) {
      var z = mapa[p.id];
      if (z) radky.push(prevod.nahoru(z));
      hotove.push(p);
    });
    return { radky: radky, hotove: hotove };
  }

  /** Odeslání jedné kolekce: nejdřív zápisy, pak náhrobky. */
  function posliKolekci(kolekce, polozky) {
    var zive = polozky.filter(function (p) { return !p.smazano; });
    var mrtve = polozky.filter(function (p) { return !!p.smazano; });
    var pripravene = radkyPro(kolekce, zive);
    var poslane = [];
    var polozkaPodleId = Object.create(null);
    pripravene.hotove.forEach(function (p) { polozkaPodleId[p.id] = p; });
    function potvrzVerzi(p, radek) {
      if (!radek || !Number.isInteger(radek.verze)) {
        var e = new Error('Server did not return the record version. Keep this tab open and verify the record before retrying.');
        e.kod = 'unknown_commit';
        doruceni = 'unknown';
        posledniPotiz = e.message;
        throw e;
      }
      p.serverVerze = radek.verze;
    }

    function zapis() {
      if (LI_NAVIC[kolekce]) {
        return poRade(pripravene.radky, function (radek) {
          var key = kolekce + '/' + radek.id;
          var puvodni = liServer[key];
          var zmeny = {};
          Object.keys(radek).forEach(function (k) {
            if (k !== 'id' && (!puvodni || JSON.stringify(radek[k]) !== JSON.stringify(puvodni[k]))) zmeny[k] = radek[k];
          });
          if (puvodni && !Object.keys(zmeny).length) {
            poslane.push(polozkaPodleId[radek.id]);
            return Promise.resolve(true);
          }
          var cesta = '/rest/v1/' + kolekce;
          if (puvodni) {
            cesta += '?id=eq.' + encodeURIComponent(radek.id);
            if (puvodni.zmeneno) cesta += '&zmeneno=eq.' + encodeURIComponent(puvodni.zmeneno);
            if (puvodni.verze !== undefined) cesta += '&verze=eq.' + encodeURIComponent(puvodni.verze);
          }
          return sPodpisem(puvodni ? 'PATCH' : 'POST', cesta,
            puvodni ? zmeny : radek, { Prefer: 'return=representation' }).then(function (o) {
            // A helper heartbeat changes the row version every minute. Rebase once
            // only if those two presence fields were the sole concurrent change.
            if (o.ok && Array.isArray(o.telo) && !o.telo.length && puvodni && kolekce === 'li_accounts') {
              var zaznam = '/rest/v1/li_accounts?id=eq.' + encodeURIComponent(radek.id);
              return sPodpisem('GET', zaznam + '&select=*', null).then(function (cteni) {
                if (!cteni.ok) throw pojmenuj(cteni, kolekce);
                var aktualni = Array.isArray(cteni.telo) && cteni.telo.length === 1 && cteni.telo[0];
                var ignoruj = ['zmeneno', 'worker_seen_at', 'worker_status'];
                var klice = Object.keys(Object.assign({}, puvodni, aktualni || {}));
                var jenPritomnost = aktualni && aktualni.zmeneno && klice.every(function (k) {
                  return ignoruj.indexOf(k) >= 0 || JSON.stringify(aktualni[k]) === JSON.stringify(puvodni[k]);
                });
                if (!jenPritomnost) return o;
                return sPodpisem('PATCH', zaznam + '&zmeneno=eq.' + encodeURIComponent(aktualni.zmeneno),
                  zmeny, { Prefer: 'return=representation' });
              });
            }
            return o;
          }).then(function (o) {
            if (!o.ok) throw pojmenuj(o, kolekce);
            if (!Array.isArray(o.telo) || o.telo.length !== 1) {
              throw new Error('Automation changed on another device. Reload the current record before saving.');
            }
            liServer[key] = JSON.parse(JSON.stringify(o.telo[0]));
            poslane.push(polozkaPodleId[radek.id]);
            return true;
          });
        });
      }
      var podleId = Object.create(null);
      pripravene.radky.forEach(function (radek) { podleId[radek.id] = radek; });
      var upravy = zive.filter(function (p) { return !p.nove; });
      var nove = zive.filter(function (p) { return !!p.nove; });

      function konfliktVerze() {
        var e = new Error('This record changed on another device. Copy local changes before reloading.');
        e.kod = 'konflikt';
        e.stav = 409;
        return e;
      }

      return poRade(upravy, function (p) {
        var radek = Object.assign({}, podleId[p.id]);
        if (!podleId[p.id]) throw konfliktVerze();
        var ocekavana = p.ocekavanaVerze === undefined ? 0 : p.ocekavanaVerze;
        radek.verze = p.verze === undefined ? ocekavana + 1 : p.verze;
        var cesta = '/rest/v1/' + kolekce + '?id=eq.' + encodeURIComponent(p.id) +
          '&verze=eq.' + encodeURIComponent(ocekavana);
        return sPodpisem('PATCH', cesta, radek, { Prefer: 'return=representation' }, [{ id: p.id }]).then(function (o) {
          if (!o.ok) throw pojmenuj(o, kolekce);
          potvrzVerzi(p, o.telo[0]);
          poslane.push(p);
          return true;
        });
      }).then(function () {
        return poRade(naDavky(nove.map(function (p) { return podleId[p.id]; })), function (davka) {
          return sPodpisem('POST', '/rest/v1/' + kolekce, davka, {
            Prefer: 'return=representation'
          }, davka).then(function (o) {
            if (!o.ok) throw pojmenuj(o, kolekce);
            var ids = davka.map(function (r) { return String(r.id); });
            nove.filter(function (p) { return ids.indexOf(String(p.id)) >= 0; }).forEach(function (p) {
              var radek = o.telo.find(function (x) { return String(x.id) === String(p.id); });
              potvrzVerzi(p, radek);
              poslane.push(p);
            });
            return true;
          });
        });
      }).then(function () { return true; });
    }

    function nahrobky() {
      if (!mrtve.length) return Promise.resolve(true);
      return poRade(mrtve, function (polozka) {
        // Měkké mazání zůstává CAS zápisem. Smazaný řádek nemůže
        // přepsat novější verzi z druhého zařízení.
        var ocekavana = polozka.ocekavanaVerze === undefined ? 0 : polozka.ocekavanaVerze;
        var cesta = '/rest/v1/' + kolekce + '?id=eq.' + encodeURIComponent(polozka.id) +
          '&verze=eq.' + encodeURIComponent(ocekavana);
        return sPodpisem('PATCH', cesta, {
          smazano: true,
          verze: polozka.verze === undefined ? ocekavana + 1 : polozka.verze
        }, { Prefer: 'return=representation' }, [{ id: polozka.id }]).then(function (o) {
          if (!o.ok) throw pojmenuj(o, kolekce);
          potvrzVerzi(polozka, o.telo[0]);
          poslane.push(polozka);
          return true;
        });
      });
    }

      return zapis().then(function () {
        return nahrobky();
      }).then(function () {
        return poslane;
      }, function (e) {
        // Úspěšné řádky se potvrzují jednotlivě; konflikt ponechá jen
        // neodeslaný zbytek fronty k ručnímu vyřešení.
        e.poslane = poslane;
        throw e;
      });
  }

  function bezpecnyStav(e) {
    var s = e && e.stav;
    return { status: Number.isInteger(s) && s >= 100 && s <= 599 ? s : null };
  }

  function pojmenuj(o, co) {
    var e = new Error(vetaZeStavu(o, co));
    e.stav = o.stav;
    return e;
  }

  /** Odeslání celé fronty. Splní se { poslano, zbylo, veta } a NIKDY se
      neodmítne: fronta, která spadne, je fronta, kterou nikdo nepošle. */
  function vysledekOdeslani(poslano, veta) {
    var zbylo = D() ? D().fronta().length : 0;
    if (doruceni !== 'unknown') doruceni = veta ? 'failed' : zbylo ? 'pending' : poslano ? 'acknowledged' : 'idle';
    return { poslano: poslano, zbylo: zbylo, veta: veta || '', delivery: doruceni };
  }

  function odesli() {
    if (odesilani) return odesilani;
    var beh = odesliFrontu().then(function (v) {
      if (odesilani === beh) odesilani = null;
      return v;
    }, function (e) {
      if (odesilani === beh) odesilani = null;
      throw e;
    });
    odesilani = beh;
    return beh;
  }

  function odesliFrontu() {
    var d = D();
    if (!d || !vazany()) return Promise.resolve({ poslano: 0, zbylo: d ? d.fronta().length : 0, veta: '', delivery: 'read-only' });
    if (doruceni === 'unknown') return Promise.resolve(vysledekOdeslani(0, posledniPotiz));
    var zacatek = epoch();
    // DO PRVNÍHO ROZHODNUTÍ NEODEJDE ANI ŘÁDEK. Závora stojí tady, ne
    // jen v tiku: kdyby seděla jen tam, stačilo by jedno zavolání
    // odesli() odjinud a přístroj by odeslal svoje data dřív, než se
    // člověk podíval, co v databázi vůbec je. Změřeno, že to není
    // teoretická obava: bez tohohle řádku odeslala zkouška zakázku
    // ještě před nabídkou a server ji odmítl na cizí klíč, protože
    // klient nahoře ještě nebyl.
    if (!d.skladStav().kdy) return Promise.resolve(vysledekOdeslani(0, ''));
    if (!poSiti() || navigator.onLine === false) {
      return Promise.resolve(vysledekOdeslani(0, ''));
    }

    // Kopie fronty. Během odesílání může přibýt další změna a ta se
    // pošle až v dalším kole, ne uprostřed tohohle.
    var fronta = d.fronta().slice();
    if (!fronta.length) return Promise.resolve(vysledekOdeslani(0, ''));
    var otisk = JSON.stringify(fronta.map(function (p) {
      return p.kolekce + ':' + p.id + ':' + (p.smazano ? 1 : 0) + ':' + (p.nove ? 1 : 0) +
        ':' + p.verze + ':' + p.ocekavanaVerze;
    }).sort());
    if (posledniOdeslana && posledniOdeslana === otisk) return Promise.resolve(vysledekOdeslani(0, ''));
    doruceni = 'saving';
    var poradi = ['profily', 'firma', 'seoData'].concat(d.KOLEKCE_NAHORU);
    var poslano = 0;
    var veta = '';

    function jednaKolekce(kolekce) {
      hlidejRelaci(zacatek);
      var moje = fronta.filter(function (p) { return p && p.kolekce === kolekce; });
      if (!moje.length) return Promise.resolve(true);

      if (kolekce === 'firma') {
        return sPodpisem('POST', '/rest/v1/firma', [firmaNahoru(d.db)], {
          Prefer: 'resolution=merge-duplicates,return=representation'
        }).then(function (o) {
          if (!o.ok) throw pojmenuj(o, 'firemní nastavení');
          d.frontaUber(moje);
          poslano += moje.length;
          return true;
        });
      }

      if (kolekce === 'seoData') {
        return sPodpisem('POST', '/rest/v1/seodata', [seoNahoru(d.db)], {
          Prefer: 'resolution=merge-duplicates,return=representation'
        }).then(function (o) {
          if (!o.ok) throw pojmenuj(o, 'SEO');
          d.frontaUber(moje);
          poslano += moje.length;
          return true;
        });
      }

      if (kolekce === 'profily') {
        // Dokud se profily ani jednou nestáhly, položka POČKÁ ve frontě:
        // srovnání jde nejdřív nahoru a hned nato dolů, takže se v dalším
        // kole bude vědět, komu profil patří. Zahodit ji hned by znamenalo
        // ztratit změnu jména na GitHubu jen proto, že se to zapsalo dřív,
        // než appka poprvé stáhla.
        if (mujClovek === undefined) return Promise.resolve(true);
        var radek = profilNahoru(d.db);
        // Profil, který podle databáze není můj, se z fronty jen uklidí.
        // Není co poslat a nechat to tam znamená frontu, která se nikdy
        // nevyprázdní. Proč se to neposílá, stojí v oddílu PROFILY.
        if (!radek) { d.frontaUber(moje); return Promise.resolve(true); }
        return sPodpisem('POST', '/rest/v1/profily', [radek], {
          Prefer: 'resolution=merge-duplicates,return=representation'
        }).then(function (o) {
          if (!o.ok) throw pojmenuj(o, 'profil');
          d.frontaUber(moje);
          poslano += moje.length;
          return true;
        });
      }

      return posliKolekci(kolekce, moje).then(function (hotove) {
        d.frontaUber(hotove);
        poslano += hotove.length;
        return true;
      });
    }

    return poRade(poradi, function (kolekce) {
      return jednaKolekce(kolekce).then(null, function (e) {
        if (e && e.poslane && e.poslane.length) {
          d.frontaUber(e.poslane);
          poslano += e.poslane.length;
        }
        // Chyba sítě je ticho: fronta roste dál a zkusí se to za chvíli.
        // Odmítnutí serveru je věta, protože to samo neodejde.
        if (!(e && e.sit)) veta = veta || (e && e.message) || '';
        throw e;
      });
    }).then(function () {
      posledniOdeslana = otisk;
      hlidejRelaci(zacatek);
      return vysledekOdeslani(poslano, '');
    }, function (e) {
      posledniOdeslana = null;
      if (epoch() !== zacatek) return { poslano: 0, zbylo: 0, veta: '', delivery: 'cancelled' };
      posledniPotiz = veta;
      // Odmítnutí serveru se vypisuje do konzole. Na displej nejde,
      // protože synchronizace je tichá a hláška uprostřed práce by
      // říkala něco, s čím člověk stejně nic neudělá; jenže fronta,
      // která se zasekla a nikde po ní není ani stopa, je horší.
      // Prázdný .catch, který mlčel i o rozbitém sw.js, tuhle appku
      // jednou stál offline režim, viz preview/app.js.
      if (veta && window.console) {
        console.error('sklad: fronta se nedoposlala, zbývá ' + d.fronta().length +
          ' položek. ' + veta, bezpecnyStav(e));
      }
      var vysledek = vysledekOdeslani(poslano, veta);
      if (e && e.kod === 'konflikt') {
        doruceni = 'conflict';
        vysledek.delivery = doruceni;
      }
      return vysledek;
    });
  }

  // ============================================================
  // STAŽENÍ
  // ============================================================

  /** Řádky jedné tabulky změněné od značky. Prázdná značka znamená
      všechno, tedy první stažení.

      PTÁ SE gte, NE gt, a stojí to jeden zbytečně stažený řádek za každé
      stažení. Důvod je věcný: kdyby se ptalo ostře, stačilo by, aby server
      zapsal řádek v tomtéž okamžiku, jaký si appka odnese jako značku,
      a ten řádek by dolů nepřišel NIKDY. Řádek stažený dvakrát je
      totožný a nic nezmění, řádek nestažený nikdy je ztracená práce. */
  function ctiTabulku(tabulka) {
    // ponytail: full reads avoid transaction-start timestamps skipping late
    // commits. Use a server change-feed only if measured read cost requires it.
    // An immutable PK keeps updates from moving rows between pages. This is
    // eventual reconciliation, not a cross-request database snapshot.
    var klic = tabulka === 'profily' ? 'uid' : 'id';
    var cesta = '/rest/v1/' + tabulka + '?select=*&order=' + klic + '.asc';
    var vse = [], videne = new Set(), posledni, stranek = 0;
    function stranka() {
      if (++stranek > 10000) throw new Error('Database read exceeded its page limit: ' + tabulka);
      var pokracovani = posledni === undefined ? '' :
        '&' + klic + '=gt.' + encodeURIComponent(String(posledni));
      return sPodpisem('GET', cesta + pokracovani + '&limit=' + DAVKA,
        null, { Prefer: 'count=exact' }).then(function (o) {
        if (!o.ok) throw pojmenuj(o, tabulka);
        if (!Array.isArray(o.telo)) throw new Error('Invalid database response: ' + tabulka);
        if (!o.telo.length) return vse;
        o.telo.forEach(function (r) {
          var id = r && r[klic];
          if ((typeof id !== 'string' && typeof id !== 'number') || videne.has(id)) {
            throw new Error('Database page did not advance: ' + tabulka);
          }
          videne.add(id);
        });
        vse = vse.concat(o.telo);
        posledni = o.telo[o.telo.length - 1][klic];
        // A short page is not EOF: PostgREST may cap below DAVKA. Neither
        // Content-Range nor a moving total constitutes a stable snapshot.
        return stranka();
      });
    }
    return stranka();
  }

  /** Zapsání stažených řádků do dat.

      Zapisuje se JEDNÍM voláním zmen(fn, true) za celé stažení. Tiché
      proto, aby se to, co právě přišlo shora, nevrátilo frontou zpátky
      nahoru: dvě zařízení by si pak tytéž řádky přeposílala donekonečna. */
  function zapisStazene(sklizen) {
    var d = D();
    var pocet = 0;
    // Co ve frontě ještě čeká, to se stažením NEPŘEPISUJE. Moje neodeslaná
    // změna je pozdější než cokoli, co teď přišlo dolů: až odejde, vyhraje
    // podle téhož pravidla, jako vyhrává všechno ostatní. Bez tohohle by
    // stačilo, aby stažení doběhlo v tu vteřinu, co člověk dopsal větu do
    // zápisu, a věta by mu zmizela pod rukama.
    var ceka = {};
    d.fronta().forEach(function (p) { if (p) ceka[p.kolekce + '/' + p.id] = true; });

    d.zmen(function (db) {
      d.KOLEKCE_NAHORU.forEach(function (kolekce) {
        var radky = sklizen[kolekce] || [];
        if (!radky.length) return;
        if (!Array.isArray(db[kolekce])) db[kolekce] = [];
        var kde = {};
        db[kolekce].forEach(function (z, i) { if (z && z.id) kde[z.id] = i; });
        var mazat = {};
        radky.forEach(function (r) {
          if (!r || !r.id) return;
          if (ceka[kolekce + '/' + r.id]) return;
          pocet++;
          if (r.smazano) {
            // Měkké mazání v databázi, tvrdé v přístroji. Je to vědomé:
            // měkké mazání lokálně by znamenalo dopsat podmínku "a není
            // smazaný" do všech 167 míst, kde se devět kolekcí čte
            // (změřeno regulárním výrazem přes preview/).
            if (kde[r.id] !== undefined) mazat[r.id] = true;
            return;
          }
          var novy = PREVOD[kolekce].dolu(r);
          if (kde[r.id] !== undefined) db[kolekce][kde[r.id]] = novy;
          else db[kolekce].push(novy);
        });
        if (Object.keys(mazat).length) {
          db[kolekce] = db[kolekce].filter(function (z) {
            return !(z && mazat[z.id]);
          });
        }
      });
      if (sklizen.firma && sklizen.firma.length && !ceka['firma/1']) {
        firmaDolu(db, sklizen.firma[0]);
        pocet++;
      }
      // seoData: jen řádek s id hlavni a jen když ho tento přístroj
      // právě nemá rozepsaný ve frontě. Ta tatáž závora jako u kolekcí.
      if (Array.isArray(sklizen.seodata)) {
        var seoRadek = sklizen.seodata.filter(function (r) {
          return r && r.id === 'hlavni' && !r.smazano;
        })[0];
        if (seoRadek && !ceka['seoData/hlavni']) {
          seoDolu(db, seoRadek);
          pocet++;
        }
      }
      if (sklizen.profily && sklizen.profily.length) {
        profilyDolu(db, sklizen.profily);
        pocet++;
      }
    }, true);
    return pocet;
  }

  /* ============================================================
     ZBYTEK PO VYMYŠLENÉM OSIVU SE DOBÍRÁ PO STAŽENÍ

     CO SE NAMĚŘILO. Osivo, které data.js vracelo do commitu a1eb281,
     vyrábělo smyčkou o jedenácti otáčkách jedenáct archivních plateb
     pa1 az pa11 a jedenáct archivních zakázek z008 az z018. Migrace 8
     v data.js mazala vymyšlené osivo podle přesných id a v poli platby
     má napsáno jenom p1 az p4, takže těch jedenáct plateb v ní chybí.
     Kdo appku instaloval dřív, měl je v přístroji a prvním srovnáním je
     poslal do Supabase. David 31. srpna: jedenáct plateb, které nikdy
     nezadal. Celý rozklad drží data.js, oddíl OSIVO_ZBYTEK.

     PROČ TO NEJDE UDĚLAT MIGRACÍ V data.js. Migrace běží při startu nad
     tím, co leží v přístroji, a od vlny 13 tam neleží nic: data přijdou
     až tímhle stažením, tedy PO migraci. Krok 12 proto dobírá jen data
     z ruky a starou místní kopii; řádky, které leží v databázi, umí
     dobrat jedině tohle místo.

     PROČ TO MUSÍ BÝT AŽ ZA zapisStazene(). Ten zapisuje TIŠE, tedy tak,
     aby se stažené nevrátilo zpátky nahoru, a rovnou si srovná stín.
     Vymazání hned za ním je proti tomu srovnanému stínu rozdíl, spadne
     do fronty jako náhrobek a odejde jako PATCH smazano = true. Řádek
     tedy zmizí CELÉMU TÝMU, ne jen tady. Kdyby se mazalo dřív nebo
     tiše, zmizel by jen z displeje a příští stažení by ho vrátilo.

     PROČ SE TO SMÍ UDĚLAT BEZ PTANÍ. Maže se podle uzavřeného seznamu
     dvaadvaceti id, ne podle obsahu. Skutečná id vyrábí novaId() jako
     prefix + Date.now().toString(36) + tři číslice, tedy dvanáct znaků
     s písmeny; 'pa1' ani 'z008' tak vzniknout nemůže a jediný kód, který
     je kdy vyrobil, je smazané osivo. Přístroj, který osivo nikdy
     neviděl, tady nemá co smazat a funkce se mlčky vrátí. Záloha se
     přesto odkládá na polici v paměti okna, viz vymetOsivo().
     ============================================================ */
  function uklidOsivo(d) {
    if (!d || typeof d.vymetOsivo !== 'function') return 0;
    var kolik = d.vymetOsivo();
    if (kolik && window.console) {
      console.info('sklad: zbytek vymyšleného osiva, ' + kolik +
        ' záznamů označeno ke smazání pro celý tým (data.js, OSIVO_ZBYTEK).');
    }
    return kolik;
  }

  /** Nejvyšší zmeneno ze všeho, co přišlo. Značka pro příští stažení se
      bere ZE SERVERU, ne z hodin v telefonu: kdyby se brala odsud,
      přeskočila by appka s napřed jdoucími hodinami cizí změnu. */
  function nejvyssi(sklizen, dosud) {
    var nej = dosud || '';
    Object.keys(sklizen).forEach(function (k) {
      (sklizen[k] || []).forEach(function (r) {
        var z = r && r.zmeneno;
        if (typeof z === 'string' && z > nej) nej = z;
      });
    });
    return nej;
  }

  /** Stažení změn od poslední značky. Splní se { stazeno, veta }, nikdy
      se neodmítne. */
  function stahni(vsechno) {
    var d = D();
    if (!d || !vazany()) return Promise.resolve({ stazeno: 0, veta: '' });
    // Táž závora jako u odesílání. Úplné stažení (vsechno) ji obchází
    // schválně: to je právě ta část, kterou si člověk objednal volbou
    // Odeslat přístroj nahoru, tedy rozhodnutí, ne obcházení.
    if (!vsechno && !d.skladStav().kdy) return Promise.resolve({ stazeno: 0, veta: '' });
    if (!poSiti() || navigator.onLine === false) {
      return Promise.resolve({ stazeno: 0, veta: '' });
    }
    var znacka = vsechno ? '' : d.skladStav().znacka;
    var tabulky = ['firma', 'profily', 'seodata'].concat(d.KOLEKCE_NAHORU);
    var sklizen = {};
    var veta = '';

    // BUD SE STAHNE VSECHNO, OR NIC. Zamer, ne nehoda: poRade nese
    // celou frontu tabulek jednim odmitnutim a zapisStazene (ktery ho
    // vola) je az na konci, takze stazeni, ktere se zastavi napolo,
    // NEZAPISE NIC.
    //
    // Casti padesat dve polovice by vypadaly jinak nez celek, ale
    // stejne: tri ucty a nula leadu je na obrazovce presne to same, co
    // prazdna fronta, a clovek by usoudil, ze neni co delat. Ticha
    // polovice je horsi nez zadna data a chyba, kterou uvidi, a proto
    // tahle aplikace nikdy nesmi udelat to prvni. Stejne to plati pro
    // stahniVse() niz, ktery ma tuhle trasu taky.
    //
    // OBE VERTE JSOU FAIL-CLOSED, NE DVAKRAT ZKOUSENE. ctiTabulku()
    // niz hodi pri odmitnuti i pri nectitelnem tele, a stejne tak
    // pole() v 96-lautomation.js na cizi strane: "nevim" nikdy
    // nespadne na "nic nebylo". To je cela opora tohoto rozhodnuti,
    // takze kdyby se to nekdy zmenilo na "prazdny seznam", tohle
    // prestane platit a rozhodnutie se musi prehodnotit.
    return poRade(tabulky, function (t) {
      return ctiTabulku(t, znacka).then(function (radky) {
        sklizen[t] = radky;
        return true;
      });
    }).then(function () {
      var pocet = zapisStazene(sklizen);
      uklidOsivo(d);
      d.skladZapis(new Date().toISOString(), nejvyssi(sklizen, znacka));
      posledniStazeni = Date.now();
      return { stazeno: pocet, veta: '' };
    }, function (e) {
      if (!(e && e.sit)) {
        veta = (e && e.message) || '';
        posledniPotiz = veta;
        if (window.console) console.error('sklad: stažení se nepovedlo. ' + veta, bezpecnyStav(e));
      }
      return { stazeno: 0, veta: veta };
    });
  }

  /** Odeslat a hned nato stáhnout. Pořadí je závazné, viz KONFLIKTY
      v hlavičce: kdo pošle a pak stáhne, ten poslední zápis vyhrál.

      Když server odeslání ODMÍTNE (ne když spadne síť), stažení se
      vynechá. Stáhnout přes záznam, který se nahoru nedostal, znamená
      přepsat ho cizí, starší podobou a vydávat to za srovnání. */
  function srovnej() {
    if (bezi) return Promise.resolve({ poslano: 0, stazeno: 0, veta: '', delivery: 'pending' });
    var d = D();
    if (!d || !vazany()) return Promise.resolve({ poslano: 0, stazeno: 0, veta: '', delivery: 'read-only' });
    var zacatek = epoch();
    bezi = true;
    if (doruceni !== 'unknown') posledniPotiz = '';
    function zruseno() { return { poslano: 0, stazeno: 0, veta: '', delivery: 'cancelled' }; }
    return odesli().then(function (a) {
      if (epoch() !== zacatek) return zruseno();
      if (a.veta) {
        bezi = false;
        return { poslano: a.poslano, stazeno: 0, veta: a.veta, delivery: a.delivery };
      }
      return stahni(false).then(function (b) {
        if (epoch() !== zacatek) return zruseno();
        bezi = false;
        return { poslano: a.poslano, stazeno: b.stazeno, veta: b.veta, delivery: a.delivery };
      });
    }, function () {
      if (epoch() !== zacatek) return zruseno();
      bezi = false;
      return { poslano: 0, stazeno: 0, veta: '', delivery: 'failed' };
    });
  }

  // ============================================================
  // PRVNÍ SROVNÁNÍ PO PŘIHLÁŠENÍ
  //
  // Backlog, položka 8, podmínka 5: první běh je jednosměrný, s RUČNÍM
  // potvrzením, žádné automatické slučování. Dokud člověk nevybere,
  // sklad neodešle ani nestáhne ani řádek.
  //
  // Prázdný přístroj a prázdná databáze nabídku nedostanou vůbec.
  // Prázdno je hlavní stav a ptát se nad ním, co s ničím, je otázka bez
  // obsahu; přístroj se rovnou označí za srovnaný a jede se dál.
  // ============================================================

  /** Kolik řádků leží v databázi. Počítá se hlavičkou Range a
      Prefer: count=exact, tedy bez stahování řádků samotných. */
  function spocitej(tabulka) {
    return sPodpisem('GET', '/rest/v1/' + tabulka + '?select=id&smazano=is.false',
      null, { Prefer: 'count=exact', Range: '0-0' }
    ).then(function (o) {
      if (!o.ok) throw pojmenuj(o, tabulka);
      var h = o.hlavicky && o.hlavicky.get ? o.hlavicky.get('content-range') : '';
      var m = /\/(\d+)\s*$/.exec(String(h || ''));
      return m ? Number(m[1]) : 0;
    });
  }

  function vPristroji() {
    var d = D();
    if (!d) return 0;
    var n = 0;
    d.KOLEKCE_NAHORU.forEach(function (k) {
      n += (Array.isArray(d.db[k]) ? d.db[k] : []).length;
    });
    return n;
  }

  /** Podklad pro nabídku tří cest. Splní se objektem, nebo null, když se
      ptát není na co (prázdno na obou stranách, nebo přístroj už
      srovnaný, nebo není signál). */
  function prvniNabidka() {
    var d = D();
    if (!d || !vazany()) return Promise.resolve(null);
    if (d.skladStav().kdy) return Promise.resolve(null);
    if (!poSiti() || navigator.onLine === false) return Promise.resolve(null);

    var doma = vPristroji();

    // OD VLNY 13 SE PTÁ, JEN KDYŽ JE OPRAVDU O ČEM. Přístroj po startu
    // nedrží nic (data.js, oddíl DATA NA DISK UŽ NEJDOU), takže volba
    // "co s místní kopií" se skoro vždy nemá čeho týkat: žádná místní
    // kopie není. Ptát se na ni při každém spuštění by byla otázka bez
    // obsahu, a nejhorší odpověď na ni, tedy Odeslat přístroj nahoru,
    // by databázi přepsala prázdnem.
    //
    // Prázdný přístroj se proto rovnou stáhne. Je to bezpečné z definice:
    // stahuje se do prázdna, tedy není co přepsat.
    if (!doma) {
      return stahni(true).then(function (v) {
        // PRVNI STAŽENÍ MUSÍ BÝT POZNATELNÉ. Tady se ještě nikdy
        // nestahovalo, takže stažení je jediný zdroj dat a prázdné
        // zadání je jediné, co za ním stojí. Dřív tady chyba prošla
        // do null a null znamená "není o čem rozhodovat", takže
        // volající pustil člověka do appky, kde je prázdný seznam
        // k nerozlišení od "žádné účty".
        //
        // ROZHODUJE ZNAČKA, NE VĚTA. stahni() nikdy neodmítne a u
        // síťové poruchy vrátí prázdnou větu schválně (viz jeho
        // vlastní odstavec), takže "veta je prázdná" nedokazuje nic.
        // Dokazuje to d.skladStav().kdy, kterou stahni() píše AŽ na
        // konci, tedy až po tom, co se zapsalo: prázdná značka po
        // stažení znamená, že se nestahovalo vůbec.
        if (d.skladStav().kdy) return null;
        throw new Error(v.veta || 'Data se nestahovala. Na server se nedá dosáhnout.');
      });
    }

    return poRade(d.KOLEKCE_NAHORU, function (t) { return spocitej(t); })
      .then(function (pocty) {
        var nahore = pocty.reduce(function (a, b) { return a + b; }, 0);
        return { nahore: nahore, vPristroji: doma, kdy: '' };
      }, function () { return null; });
  }

  /** Odeslat přístroj nahoru. Vezme VŠECHNO, co v přístroji leží, ne jen
      frontu: fronta se přihlášenému začíná plnit až od prvního zápisu po
      přihlášení a data v přístroji jsou starší. Serverové řádky se
      stejným id se přepíšou. */
  function odesliVse() {
    var d = D();
    if (!d || !vazany()) return Promise.resolve({ poslano: 0, veta: 'Nejsi přihlášený.' });
    if (!poSiti() || navigator.onLine === false) {
      return Promise.resolve({ poslano: 0, veta: 'Na server se nedá dosáhnout.' });
    }
    var poradi = ['profily', 'firma', 'seoData'].concat(d.KOLEKCE_NAHORU);
    var poslano = 0;
    var veta = '';
    var puvodniFronta = d.fronta().slice();

    return poRade(poradi, function (kolekce) {
      if (kolekce === 'firma') {
        return sPodpisem('POST', '/rest/v1/firma', [firmaNahoru(d.db)], {
          Prefer: 'resolution=merge-duplicates,return=representation'
        }).then(function (o) {
          if (!o.ok) throw pojmenuj(o, 'firemní nastavení');
          return true;
        });
      }
      if (kolekce === 'seoData') {
        return sPodpisem('POST', '/rest/v1/seodata', [seoNahoru(d.db)], {
          Prefer: 'resolution=merge-duplicates,return=representation'
        }).then(function (o) {
          if (!o.ok) throw pojmenuj(o, 'SEO');
          return true;
        });
      }
      if (kolekce === 'profily') {
        var radek = profilNahoru(d.db);
        if (!radek) return Promise.resolve(true);
        return sPodpisem('POST', '/rest/v1/profily', [radek], {
          Prefer: 'resolution=merge-duplicates,return=representation'
        }).then(function (o) {
          if (!o.ok) throw pojmenuj(o, 'profil');
          return true;
        });
      }
      var vse = (Array.isArray(d.db[kolekce]) ? d.db[kolekce] : [])
        .filter(function (z) { return z && z.id; });
      if (!vse.length) return Promise.resolve(true);
      var davky = naDavky(vse.map(function (z) { return PREVOD[kolekce].nahoru(z); }));
      return poRade(davky, function (davka) {
        return sPodpisem('POST', '/rest/v1/' + kolekce, davka, {
          Prefer: 'resolution=merge-duplicates,return=representation'
        }).then(function (o) {
          if (!o.ok) throw pojmenuj(o, kolekce);
          poslano += davka.length;
          return true;
        });
      }).then(function () { return true; });
    }).then(function () {
      // Fronta i stín se srovnají: od téhle chvíle je "co je v přístroji"
      // a "co je nahoře" totéž a fronta se plní jen dalšími změnami.
      d.frontaUber(puvodniFronta);
      d.stinZnovu();
      // Značka se zapisuje HNED po odeslání, ne až po stažení pod ním.
      // Odeslání je to, co si člověk objednal, a to už proběhlo; kdyby
      // se čekalo na stažení a to spadlo na síť, zůstal by přístroj
      // navěky "nesrovnaný" a nabídka by se ptala na něco, co je hotové.
      // Prázdná značka znamená "příště stáhni všechno", takže se tím
      // nemůže nic přeskočit.
      d.skladZapis(new Date().toISOString(), '');
      return stahni(true).then(function () {
        return { poslano: poslano, veta: '' };
      });
    }, function (e) {
      veta = (e && e.sit) ? 'Na server se nedá dosáhnout.' : ((e && e.message) || 'Nepovedlo se.');
      return { poslano: poslano, veta: veta };
    });
  }

  /** Stáhnout databázi dolů. PŘED tím se odkládá záloha celého přístroje
      do paměti okna, přesně jako to dělá migrace osiva na polici
      v data.js: obrazovka slibuje, že nikomu nezmizí místní data, a slib
      bez zálohy je jen věta.

      Nahrazují se JEN kolekce, které jdou nahoru, plus firemní nastavení
      a lidé. Nastavení přístroje, snímek z GitHubu a vzhled zůstávají:
      stahují se data, ne přístroj. */
  function stahniVse() {
    var d = D();
    if (!d || !vazany()) return Promise.resolve({ stazeno: 0, veta: 'Nejsi přihlášený.' });
    if (!poSiti() || navigator.onLine === false) {
      return Promise.resolve({ stazeno: 0, veta: 'Na server se nedá dosáhnout.' });
    }

    try {
      zalohaVPameti = {
        kdy: new Date().toISOString(),
        duvod: 'stažení databáze dolů při prvním srovnání',
        data: JSON.parse(d.export())
      };
    } catch (e) {
      // Vlastní data se nepovedlo přečíst. Zálohu nemít A PŘESTO přepsat
      // data by byl přesně ten slib, který obrazovka dát nesmí, takže se
      // stažení zastaví a řekne se to.
      return Promise.resolve({ stazeno: 0,
        veta: 'Zálohu se nepovedlo uložit, takže se nic nepřepisuje.' });
    }

    var tabulky = ['firma', 'profily', 'seodata'].concat(d.KOLEKCE_NAHORU);
    var sklizen = {};

    return poRade(tabulky, function (t) {
      return ctiTabulku(t, '').then(function (radky) { sklizen[t] = radky; return true; });
    }).then(function () {
      var pocet = 0;
      d.zmen(function (db) {
        d.KOLEKCE_NAHORU.forEach(function (kolekce) {
          var radky = (sklizen[kolekce] || []).filter(function (r) { return r && !r.smazano; });
          db[kolekce] = radky.map(function (r) { return PREVOD[kolekce].dolu(r); });
          pocet += radky.length;
        });
        if (sklizen.firma && sklizen.firma.length) firmaDolu(db, sklizen.firma[0]);
        if (Array.isArray(sklizen.seodata)) {
          var seoRadek = sklizen.seodata.filter(function (r) {
            return r && r.id === 'hlavni' && !r.smazano;
          })[0];
          if (seoRadek) { seoDolu(db, seoRadek); pocet++; }
        }
        if (sklizen.profily && sklizen.profily.length) profilyDolu(db, sklizen.profily);
      }, true);
      // Fronta jde pryč celá: co v ní stálo, popisovalo data, která
      // právě přestala existovat.
      d.frontaUber(d.fronta().slice());
      d.stinZnovu();
      // Až ZA stinZnovu(), ne před ním: teprve proti srovnanému stínu je
      // vymazání rozdíl, který spadne do fronty jako náhrobek. Před ním
      // by se smazalo jen na displeji, viz oddíl ZBYTEK PO VYMYŠLENÉM
      // OSIVU výš.
      uklidOsivo(d);
      d.skladZapis(new Date().toISOString(), nejvyssi(sklizen, ''));
      posledniStazeni = Date.now();
      return { stazeno: pocet, veta: '' };
    }, function (e) {
      return { stazeno: 0,
        veta: (e && e.sit) ? 'Na server se nedá dosáhnout.' : ((e && e.message) || 'Nepovedlo se.') };
    });
  }

  /** Nechat být. Nedělá nic a značku nezapisuje, takže se nabídka při
      příštím spuštění objeví znovu. Je to celý úkon a je to schválně
      celý úkon: rozhodnutí odložit je taky rozhodnutí a nesmí se tvářit
      jako to, že se nic nestalo. */
  function nechejByt() { return true; }

  /** Záloha, kterou uložilo stažení dolů. Vrací { kdy, text }, kde text
      je přesně to, co jde podat D.import(), tedy tvar zálohy z obrazovky
      Data: dá se načíst zpátky týmž způsobem jako soubor z disku.
      Prázdný text znamená, že žádná záloha není. */
  function zaloha() {
    try {
      var x = zalohaVPameti;
      if (!x || !x.data) return { kdy: '', text: '' };
      return { kdy: retez(x.kdy), text: JSON.stringify(x.data) };
    } catch (e) { return { kdy: '', text: '' }; }
  }

  // ============================================================
  // ČÍSLO DOKLADU
  // ============================================================

  /** Další číslo faktury ze sekvence v databázi. Volá se hotovo(cislo,
      veta): číslo a prázdná věta znamená vydáno, prázdné číslo a prázdná
      věta znamená "spočítej si ho sám, tenhle přístroj k databázi
      přihlášený není", a věta znamená, že to nejde.

      Bez signálu se doklad nevystaví. Je to záměr, viz ČÍSLA DOKLADŮ
      v hlavičce, a věta to říká rovnou, aby si to člověk nevysvětlil jako
      vadu appky. */
  function cisloFaktury(hotovo) {
    function dej(c, v) { if (typeof hotovo === 'function') hotovo(c, v); }
    if (!vazany()) { dej('', ''); return; }
    if (!poSiti() || navigator.onLine === false) {
      dej('', 'Číslo faktury vydává databáze a na server se teď nedá dosáhnout. ' +
        'Vystav ji, až bude signál.');
      return;
    }
    sPodpisem('POST', '/rest/v1/rpc/dalsi_cislo_faktury', {}, null).then(function (o) {
      if (!o.ok) {
        dej('', 'Databáze číslo faktury nevydala (' + o.stav + '). Zkus to znovu.');
        return;
      }
      var c = typeof o.telo === 'string' ? o.telo : '';
      if (!c) { dej('', 'Databáze vrátila číslo faktury, kterému appka nerozumí.'); return; }
      dej(c, '');
    }, function () {
      dej('', 'Číslo faktury vydává databáze a na server se teď nedá dosáhnout. ' +
        'Vystav ji, až bude signál.');
    });
  }

  // ============================================================
  // KDY SE TO SAMO ROZBĚHNE
  //
  // Při návratu online, při spuštění appky a nejvýš jednou za 30 s, viz
  // krok 14. Stahuje se řidčeji, jednou za pět minut: moje vlastní změna
  // musí být nahoře hned, cizí smí přijít o pár minut později, a jedenáct
  // dotazů každou půlminutu je zbytečný nápor.
  //
  // ROZBĚHNE SE STAŽENÍM. Značka kdy je po každém spuštění prázdná,
  // protože od vlny 13 nepřežije restart nic. Prázdná značka proto
  // neznamená "čekej na volbu", ale "stáhni si databázi". Podmínka
  // z kroku 16, tedy že bez volby nesmí odejít ani řádek, platí dál:
  // odesílá se pořád až po tom, co se stáhlo, a stažení do prázdna
  // nemá co přepsat.
  // ============================================================

  /* PRVNÍ STAŽENÍ PO SPUŠTĚNÍ, OD VLNY 13. Do vlny 12 značka kdy přežila
     restart v místní kopii dat, takže se první srovnání rozhodovalo
     jednou za život přístroje. Od vlny 13 na disku nic není, značka je
     po každém spuštění prázdná, a kdyby tik na prázdnou značku dál jen
     mlčky couval, appka by se nesrovnala nikdy a ukazovala by prázdno.

     Stahuje se do prázdného přístroje, takže není co přepsat a není se
     na co ptát. Když stažení spadne, závora se pustí a příští tik to
     zkusí znovu; opakuje se to potichu, protože jediná porucha, kterou
     to může potkat, je síť, a tu appka hlásí jinde. */
  var prvniBezi = false;

  function prvniStazeni() {
    if (prvniBezi) return;
    prvniBezi = true;
    bezi = true;
    var zacatek = epoch();
    var pusti = function () { if (epoch() === zacatek) { bezi = false; prvniBezi = false; } };
    stahni(true).then(pusti, pusti);
  }

  function tik() {
    var d = D();
    if (!d || bezi || !vazany()) return;
    // CAS konflikt se neopakuje potichu každých pár sekund. Člověk může
    // ručně zkusit sync znovu po zkopírování nebo opravě místních dat.
    if (doruceni === 'conflict') return;
    // Dokud nedoběhl pripoj(), se skladem se nezačíná: rozehraná
    // záchrana staré místní kopie by se stažením potkala a jedna
    // z nich by tu druhou přepsala.
    if (d.usazeno && !d.usazeno()) return;
    if (!poSiti() || navigator.onLine === false) return;
    if (!d.skladStav().kdy) { prvniStazeni(); return; }
    if (d.fronta().length) { srovnej(); return; }
    if (Date.now() - posledniStazeni <= STAHOVAT_PO) return;
    // Samotné stažení si závoru musí nasadit samo: srovnej() ji drží,
    // tahle větev jde kolem něj.
    bezi = true;
    var zacatek = epoch();
    var pusti = function () { if (epoch() === zacatek) bezi = false; };
    stahni(false).then(pusti, pusti);
  }

  setInterval(tik, TIK);
  window.addEventListener('online', function () { setTimeout(tik, 1200); });

  // Při spuštění appky, a od vlny 13 co nejdřív. Do vlny 12 se tu čekalo
  // dvě a půl vteřiny naslepo, protože doběhnutí pripoj() a obnovRelaci()
  // nešlo odchytit událostí. Na pripoj() se teď dá zeptat (d.usazeno()),
  // takže se hádat nemusí; zbývá obnovRelaci(), a to je jediný důvod,
  // proč se vůbec ještě čeká.
  //
  // ŠEST SET MILISEKUND, NE DVĚ A PŮL VTEŘINY. Do vlny 12 měl přístroj
  // vlastní kopii dat, takže se během čekání kreslila appka plná zakázek
  // a na stažení nikdo nekoukal. Od vlny 13 je do prvního stažení appka
  // PRÁZDNÁ, a dvě a půl vteřiny prázdné obrazovky je vada, ne opatrnost.
  // Když se první pokus netrefí do obnovené relace, tik za tři vteřiny
  // to zkusí znovu a nic se neztratí.
  setTimeout(tik, 600);

  window.Etalon.sklad = {
    // stav
    vazany: vazany, poSiti: poSiti, potiz: potiz, resetRelace: resetRelace,
    doruceni: function () { return doruceni; },
    stav: function () {
      var d = D();
      return {
        vazany: vazany(),
        fronta: d ? d.fronta().length : 0,
        kdy: d ? d.skladStav().kdy : '',
        bezi: bezi
      };
    },
    // fronta
    odesli: odesli, stahni: stahni, srovnej: srovnej,
    // první srovnání
    prvniNabidka: prvniNabidka, odesliVse: odesliVse, stahniVse: stahniVse,
    nechejByt: nechejByt, zaloha: zaloha,
    // doklady
    cisloFaktury: cisloFaktury
  };
}());
